import { Readable } from 'node:stream';
import { defineConfig, loadEnv } from 'vite';
import { createDirectorHandler } from './server/director.ts';

export default defineConfig(({ mode }) => {
  const handler = createDirectorHandler({ ...loadEnv(mode, process.cwd(), 'SNOOPOP_AI_'), ...process.env });
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/phaser/')) return 'phaser';
          },
        },
      },
    },
    plugins: [{
      name: 'snoopop-director',
      configureServer(server) {
        server.middlewares.use('/api/morning-scenario', async (request, response, next) => {
          try {
            const input = new Request(`http://${request.headers.host}/api/morning-scenario`, {
              method: request.method,
              headers: Object.entries(request.headers).flatMap(([key, value]) =>
                Array.isArray(value) ? value.map(item => [key, item]) : value === undefined ? [] : [[key, value]]),
              ...(request.method === 'POST' ? { body: Readable.toWeb(request), duplex: 'half' } : {}),
            });
            const result = await handler(input);
            response.writeHead(result.status, Object.fromEntries(result.headers));
            response.end(await result.text());
          } catch (error) {
            next(error);
          }
        });
      },
    }],
  };
});
