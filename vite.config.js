import { resolve } from 'path';
import fs from 'fs';
import { defineConfig } from 'vite';

const DATA_FILE = resolve(__dirname, 'data', 'catalog.json');
const ORDERS_FILE = resolve(__dirname, 'data', 'orders.json');
const UPLOADS_DIR = resolve(__dirname, 'uploads');

// Ensure data folder and uploads folder exist
if (!fs.existsSync(resolve(__dirname, 'data'))) {
  fs.mkdirSync(resolve(__dirname, 'data'), { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function readCatalogData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Error reading catalog file:', err);
  }
  return { categories: [], products: [] };
}

function writeCatalogData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing catalog file:', err);
    return false;
  }
}

function readOrdersData() {
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const raw = fs.readFileSync(ORDERS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Error reading orders file:', err);
  }
  return [];
}

function writeOrdersData(orders) {
  try {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing orders file:', err);
    return false;
  }
}

function catalogApiPlugin() {
  return {
    name: 'catalog-api-backend',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Serve uploaded and video files statically with byte-range support
        if (req.url && (req.url.startsWith('/uploads/') || req.url.startsWith('/videos/'))) {
          let filePath = resolve(__dirname, '.' + decodeURIComponent(req.url.split('?')[0]));
          if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
            filePath = resolve(__dirname, 'public' + decodeURIComponent(req.url.split('?')[0]));
          }
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const ext = filePath.split('.').pop().toLowerCase();
            const mimeTypes = {
              jpg: 'image/jpeg',
              jpeg: 'image/jpeg',
              png: 'image/png',
              webp: 'image/webp',
              gif: 'image/gif',
              mp4: 'video/mp4'
            };
            const stat = fs.statSync(filePath);
            const fileSize = stat.size;
            const range = req.headers.range;

            if (range && ext === 'mp4') {
              const parts = range.replace(/bytes=/, "").split("-");
              const start = parseInt(parts[0], 10);
              const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
              const chunksize = (end - start) + 1;
              const file = fs.createReadStream(filePath, { start, end });
              const head = {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunksize,
                'Content-Type': 'video/mp4',
              };
              res.writeHead(206, head);
              return file.pipe(res);
            } else {
              res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
              res.setHeader('Accept-Ranges', 'bytes');
              res.setHeader('Content-Length', fileSize);
              return fs.createReadStream(filePath).pipe(res);
            }
          }
        }

        // REST API Endpoints
        if (req.url && req.url.startsWith('/api/')) {
          res.setHeader('Content-Type', 'application/json');

          // GET /api/catalog
          if (req.method === 'GET' && req.url === '/api/catalog') {
            const data = readCatalogData();
            return res.end(JSON.stringify(data));
          }

          // GET /api/orders
          if (req.method === 'GET' && req.url === '/api/orders') {
            const orders = readOrdersData();
            return res.end(JSON.stringify({ orders }));
          }

          // GET /api/highlight-config
          if (req.method === 'GET' && req.url === '/api/highlight-config') {
            const data = readCatalogData();
            return res.end(JSON.stringify(data.highlightConfig || null));
          }

          // POST requests with body parsing
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                const parsed = body ? JSON.parse(body) : {};

                if (req.url === '/api/orders') {
                  const orders = Array.isArray(parsed.orders) ? parsed.orders : (Array.isArray(parsed) ? parsed : []);
                  writeOrdersData(orders);
                  return res.end(JSON.stringify({ success: true, count: orders.length }));
                }

                if (req.url === '/api/highlight-config') {
                  const current = readCatalogData();
                  current.highlightConfig = parsed.highlightConfig || parsed;
                  writeCatalogData(current);
                  return res.end(JSON.stringify({ success: true, highlightConfig: current.highlightConfig }));
                }

                if (req.url === '/api/products') {
                  const current = readCatalogData();
                  current.products = parsed.products || [];
                  writeCatalogData(current);
                  return res.end(JSON.stringify({ success: true, products: current.products }));
                }

                if (req.url === '/api/categories') {
                  const current = readCatalogData();
                  current.categories = parsed.categories || [];
                  writeCatalogData(current);
                  return res.end(JSON.stringify({ success: true, categories: current.categories }));
                }

                if (req.url === '/api/upload') {
                  const { filename, dataUrl } = parsed;
                  if (!dataUrl) {
                    res.statusCode = 400;
                    return res.end(JSON.stringify({ error: 'Missing dataUrl' }));
                  }

                  const matches = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
                  if (!matches) {
                    res.statusCode = 400;
                    return res.end(JSON.stringify({ error: 'Invalid data URL format' }));
                  }

                  const ext = matches[1].split('/')[1] || 'jpg';
                  const cleanExt = ext === 'jpeg' ? 'jpg' : ext;
                  const safeName = (filename || 'upload')
                    .replace(/[^a-zA-Z0-9_-]/g, '_')
                    .substring(0, 30);
                  const newFilename = `${Date.now()}_${safeName}.${cleanExt}`;
                  const diskPath = resolve(UPLOADS_DIR, newFilename);

                  const buffer = Buffer.from(matches[2], 'base64');
                  fs.writeFileSync(diskPath, buffer);

                  const publicUrl = `/uploads/${newFilename}`;
                  return res.end(JSON.stringify({ success: true, url: publicUrl }));
                }

                res.statusCode = 404;
                return res.end(JSON.stringify({ error: 'Not found' }));
              } catch (e) {
                res.statusCode = 500;
                return res.end(JSON.stringify({ error: e.message }));
              }
            });
            return;
          }
        }

        next();
      });
    }
  };
}

function copyStaticAssetsPlugin() {
  return {
    name: 'copy-static-assets',
    closeBundle() {
      const distDir = resolve(__dirname, 'dist');
      
      const copyDir = (sourceName, destName) => {
        const source = resolve(__dirname, sourceName);
        const dest = resolve(distDir, destName || sourceName);
        if (fs.existsSync(source)) {
          if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
          }
          const files = fs.readdirSync(source);
          let count = 0;
          for (const file of files) {
            const srcPath = resolve(source, file);
            const destPath = resolve(dest, file);
            if (fs.statSync(srcPath).isFile() && !fs.existsSync(destPath)) {
              fs.copyFileSync(srcPath, destPath);
              count++;
            }
          }
          if (count > 0) {
            console.log(`Copied ${count} files to dist/${destName || sourceName}/`);
          }
        }
      };

      // Copy story videos
      copyDir('public/videos', 'videos');
      copyDir('uploads', 'uploads');
    }
  };
}

export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [catalogApiPlugin(), copyStaticAssetsPlugin()],
  server: {
    port: 5173,
    host: true,
    open: false,
    allowedHosts: true
  },
  publicDir: false,
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html'),
        track: resolve(__dirname, 'track.html')
      }
    }
  }
});
