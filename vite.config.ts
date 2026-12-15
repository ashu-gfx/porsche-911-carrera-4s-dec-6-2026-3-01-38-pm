import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.bin'],
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'custom-model-persistence',
        apply: 'serve',
        configureServer(server) {
          const ALLOWED_MODELS = new Set(['porsche-911', 'mustang-65']);
          const ALLOWED_EXT = /\.(glb|gltf|bin|png|jpg|jpeg|webp)$/i;
          const MODELS_ROOT = path.resolve(__dirname, 'src/assets/models');

          const readJsonBody = (req: import('http').IncomingMessage) =>
            new Promise<Record<string, unknown>>((resolve, reject) => {
              const chunks: Buffer[] = [];
              let total = 0;
              req.on('data', (c: Buffer) => {
                total += c.length;
                if (total > 20 * 1024 * 1024) {
                  reject(new Error('JSON body too large'));
                  req.destroy();
                  return;
                }
                chunks.push(c);
              });
              req.on('end', () => {
                try {
                  const text = Buffer.concat(chunks).toString('utf8');
                  resolve(text ? JSON.parse(text) : {});
                } catch (e) {
                  reject(e);
                }
              });
              req.on('error', reject);
            });

          const readRawBody = (req: import('http').IncomingMessage) =>
            new Promise<Buffer>((resolve, reject) => {
              const chunks: Buffer[] = [];
              let total = 0;
              req.on('data', (c: Buffer) => {
                total += c.length;
                if (total > 25 * 1024 * 1024) {
                  reject(new Error('Chunk too large'));
                  req.destroy();
                  return;
                }
                chunks.push(c);
              });
              req.on('end', () => resolve(Buffer.concat(chunks)));
              req.on('error', reject);
            });

          // Inspect what default code models currently live on disk
          server.middlewares.use('/api/model-sync/status', (req, res, next) => {
            if (req.method !== 'GET') return next();
            try {
              const result: Record<string, {
                entryFileName: string | null;
                yawOffsetDeg: number;
                files: { name: string; size: number }[];
                updatedAt: number;
              }> = {};

              for (const modelId of ALLOWED_MODELS) {
                const dir = path.join(MODELS_ROOT, modelId);
                const files: { name: string; size: number }[] = [];
                let entryFileName: string | null = null;
                let yawOffsetDeg = 0;
                let updatedAt = 0;

                if (fs.existsSync(dir)) {
                  const metaPath = path.join(dir, 'model.json');
                  if (fs.existsSync(metaPath)) {
                    try {
                      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
                      if (typeof meta.entryFileName === 'string') entryFileName = meta.entryFileName;
                      if (typeof meta.yawOffsetDeg === 'number') yawOffsetDeg = meta.yawOffsetDeg;
                      if (typeof meta.updatedAt === 'number') updatedAt = meta.updatedAt;
                    } catch {
                      // Ignore invalid meta
                    }
                  }

                  for (const entry of fs.readdirSync(dir)) {
                    if (entry === 'README.txt' || entry === 'model.json') continue;
                    const full = path.join(dir, entry);
                    const stat = fs.statSync(full);
                    if (stat.isFile() && ALLOWED_EXT.test(entry)) {
                      files.push({ name: entry, size: stat.size });
                    }
                  }

                  if (!entryFileName) {
                    const glb = files.find((f) => /\.glb$/i.test(f.name));
                    const gltf = files.find((f) => /\.gltf$/i.test(f.name));
                    entryFileName = glb?.name || gltf?.name || null;
                  }
                }

                result[modelId] = { entryFileName, yawOffsetDeg, files, updatedAt };
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });

          // Prepare target directory & write model.json before chunked uploads
          server.middlewares.use('/api/model-sync/begin', async (req, res, next) => {
            if (req.method !== 'POST') return next();
            try {
              const payload = await readJsonBody(req);
              const modelId = String(payload?.modelId || '');
              if (!ALLOWED_MODELS.has(modelId)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Invalid modelId' }));
                return;
              }
              const targetDir = path.join(MODELS_ROOT, modelId);
              fs.mkdirSync(targetDir, { recursive: true });

              for (const entry of fs.readdirSync(targetDir)) {
                if (entry !== 'README.txt') {
                  fs.rmSync(path.join(targetDir, entry), { recursive: true, force: true });
                }
              }

              const meta = {
                entryFileName: String(payload?.entryFileName || ''),
                yawOffsetDeg: Number(payload?.yawOffsetDeg || 0),
                updatedAt: Number(payload?.updatedAt || Date.now()),
              };
              fs.writeFileSync(
                path.join(targetDir, 'model.json'),
                JSON.stringify(meta, null, 2)
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });

          // Write or append a raw binary chunk (bypasses Cloud Run 32MB body cap & base64 bloat)
          server.middlewares.use('/api/model-sync/chunk', async (req, res, next) => {
            if (req.method !== 'POST') return next();
            try {
              const modelId = String(req.headers['x-model-id'] || '');
              const rawName = decodeURIComponent(String(req.headers['x-file-name'] || ''));
              const baseName = path.basename(rawName);
              const append = String(req.headers['x-append'] || '0') === '1';

              if (!ALLOWED_MODELS.has(modelId) || !baseName || !ALLOWED_EXT.test(baseName)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Invalid chunk parameters' }));
                return;
              }

              const targetDir = path.join(MODELS_ROOT, modelId);
              fs.mkdirSync(targetDir, { recursive: true });
              const buf = await readRawBody(req);
              const dest = path.join(targetDir, baseName);

              if (append) {
                fs.appendFileSync(dest, buf);
              } else {
                fs.writeFileSync(dest, buf);
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, file: baseName, bytes: buf.length }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });

          // Update orientation metadata without re-uploading binary files
          server.middlewares.use('/api/model-sync/meta', async (req, res, next) => {
            if (req.method !== 'POST') return next();
            try {
              const payload = await readJsonBody(req);
              const modelId = String(payload?.modelId || '');
              if (!ALLOWED_MODELS.has(modelId)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Invalid modelId' }));
                return;
              }
              const metaPath = path.join(MODELS_ROOT, modelId, 'model.json');
              if (fs.existsSync(metaPath)) {
                const existing = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
                existing.yawOffsetDeg = Number(payload?.yawOffsetDeg ?? existing.yawOffsetDeg ?? 0);
                fs.writeFileSync(metaPath, JSON.stringify(existing, null, 2));
              }
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });

          server.middlewares.use('/api/save-custom-model', (req, res, next) => {
            if (req.method !== 'POST') return next();
            const chunks: Buffer[] = [];
            let totalBytes = 0;
            const MAX_BYTES = 120 * 1024 * 1024; // 120MB cap

            req.on('data', (chunk: Buffer) => {
              totalBytes += chunk.length;
              if (totalBytes > MAX_BYTES) {
                res.statusCode = 413;
                res.end(JSON.stringify({ error: 'Payload too large' }));
                req.destroy();
                return;
              }
              chunks.push(chunk);
            });

            req.on('end', () => {
              try {
                const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                const modelId = String(payload?.modelId || '');
                if (!ALLOWED_MODELS.has(modelId)) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: 'Invalid modelId' }));
                  return;
                }
                const targetDir = path.join(MODELS_ROOT, modelId);
                fs.mkdirSync(targetDir, { recursive: true });

                for (const entry of fs.readdirSync(targetDir)) {
                  if (entry !== 'README.txt') {
                    fs.rmSync(path.join(targetDir, entry), { recursive: true, force: true });
                  }
                }

                const files = Array.isArray(payload?.files) ? payload.files : [];
                const saved: string[] = [];
                for (const item of files) {
                  const baseName = path.basename(String(item?.name || ''));
                  if (!baseName || !ALLOWED_EXT.test(baseName)) continue;
                  const buf = Buffer.from(String(item?.base64 || ''), 'base64');
                  fs.writeFileSync(path.join(targetDir, baseName), buf);
                  saved.push(baseName);
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ ok: true, saved, folder: `src/assets/models/${modelId}` }));
              } catch (err) {
                res.statusCode = 500;
                res.end(JSON.stringify({ error: String(err) }));
              }
            });
          });

          server.middlewares.use('/api/clear-custom-model', (req, res, next) => {
            if (req.method !== 'POST') return next();
            const chunks: Buffer[] = [];
            req.on('data', (c: Buffer) => chunks.push(c));
            req.on('end', () => {
              try {
                const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                const modelId = String(payload?.modelId || '');
                if (!ALLOWED_MODELS.has(modelId)) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: 'Invalid modelId' }));
                  return;
                }
                const targetDir = path.join(MODELS_ROOT, modelId);
                if (fs.existsSync(targetDir)) {
                  for (const entry of fs.readdirSync(targetDir)) {
                    if (entry !== 'README.txt') {
                      fs.rmSync(path.join(targetDir, entry), { recursive: true, force: true });
                    }
                  }
                }
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ ok: true }));
              } catch (err) {
                res.statusCode = 500;
                res.end(JSON.stringify({ error: String(err) }));
              }
            });
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
