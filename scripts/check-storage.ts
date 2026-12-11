import { randomUUID } from 'node:crypto';
import { storage } from '../src/server/storage/storage';

const path = `healthcheck/${randomUUID()}.pdf`;
const data = new TextEncoder().encode('%PDF-1.4 storage check');
await storage.upload(path, data);
console.log('upload ok, exists:', await storage.exists(path));
console.log('download ok, bytes:', (await storage.download(path)).length);
console.log('signed url ok:', (await storage.signedUrl(path, 60)).startsWith('https://'));
await storage.remove([path]);
console.log('deleted, exists:', await storage.exists(path));
