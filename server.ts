const dev = !process.argv.includes('--prod');
if (!dev) Object.assign(process.env, { NODE_ENV: 'production' });

// Imported after NODE_ENV is set, because Next.js reads it at load time.
const { default: next } = await import('next');
const { default: express } = await import('express');
const { createApi } = await import('./src/server/http/api');
const { recover } = await import('./src/server/ingestion/worker');

const port = Number(process.env.PORT ?? 3000);
const web = next({ dev });
await web.prepare();
const handlePage = web.getRequestHandler();

const server = express();
server.disable('x-powered-by');
// Behind a hosting proxy, rate limits must see the real client address.
if (process.env.TRUST_PROXY) server.set('trust proxy', Number(process.env.TRUST_PROXY));
server.use('/api/v1', createApi());
server.use((req, res) => handlePage(req, res));
server.listen(port, () => {
  console.log(`ViralLens running on http://localhost:${port}`);
  void recover();
});

export {};
