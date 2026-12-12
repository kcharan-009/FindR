import express, { type RequestHandler, type Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { loadEnv } from '../config/env';
import * as repo from '../documents/repository';
import * as service from '../documents/service';
import { HttpError } from './errors';
import { perUser } from './limits';

const idParam = z.uuid();
const parseId = (value: unknown): string => {
  const parsed = idParam.safeParse(value);
  if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid document ID');
  return parsed.data;
};
const userId = (req: express.Request): string => {
  if (!req.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  return req.user.id;
};

let uploader: ReturnType<typeof multer> | undefined;

/** Reads one file field named "file" into memory, within the size limit. */
const receiveFile: RequestHandler = (req, res, next) => {
  uploader ??= multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: loadEnv().MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 5 },
  });
  uploader.single('file')(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const tooBig = error.code === 'LIMIT_FILE_SIZE';
      next(
        new HttpError(
          tooBig ? 413 : 400,
          tooBig ? 'FILE_TOO_LARGE' : 'INVALID_UPLOAD',
          tooBig ? `Files can be at most ${loadEnv().MAX_UPLOAD_MB} MB` : 'Send one file in the "file" field',
        ),
      );
      return;
    }
    if (error) next(error);
    else if (!req.file) next(new HttpError(400, 'INVALID_UPLOAD', 'Send one file in the "file" field'));
    else next();
  });
};

const toUpload = (req: express.Request): service.UploadedFile => ({
  buffer: req.file!.buffer,
  originalName: req.file!.originalname,
});

const renameBody = z.object({ title: z.string().trim().min(1).max(200) });

export function documentsRouter(): Router {
  const router = express.Router();

  router.post('/', perUser(10), receiveFile, async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.slice(0, 200) : undefined;
    res.status(202).json(await service.uploadDocument(userId(req), toUpload(req), title));
  });

  router.get('/', async (req, res) => {
    res.json({ items: await repo.listDocuments(userId(req)) });
  });

  router.get('/:id', async (req, res) => {
    const doc = await repo.getDocument(userId(req), parseId(req.params.id));
    if (!doc) throw new HttpError(404, 'NOT_FOUND', 'Document not found');
    res.json(doc);
  });

  router.patch('/:id', async (req, res) => {
    const body = renameBody.safeParse(req.body);
    if (!body.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Title must be 1 to 200 characters');
    const id = parseId(req.params.id);
    if (!(await repo.renameDocument(userId(req), id, body.data.title)))
      throw new HttpError(404, 'NOT_FOUND', 'Document not found');
    res.json(await repo.getDocument(userId(req), id));
  });

  router.post('/:id/versions', perUser(10), receiveFile, async (req, res) => {
    res.status(202).json(await service.uploadVersion(userId(req), parseId(req.params.id), toUpload(req)));
  });

  router.get('/:id/file', async (req, res) => {
    res.json(await service.fileUrl(userId(req), parseId(req.params.id)));
  });

  router.delete('/:id', async (req, res) => {
    await service.removeDocument(userId(req), parseId(req.params.id));
    res.status(204).end();
  });

  return router;
}
