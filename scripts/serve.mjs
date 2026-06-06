import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const siteConfig = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'site-config.json'), 'utf8')
);

const port = process.env.PORT || 8080;
const basePath = siteConfig.basePath; // e.g. "/website"
const rootDir = path.join(path.resolve(repoRoot, siteConfig.outputDir), basePath);

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  let reqPath;
  try {
    reqPath = decodeURIComponent(req.url.split('?')[0]);
  } catch (e) {
    reqPath = req.url.split('?')[0];
  }

  // Only serve files under the config-defined basePath
  if (!reqPath.startsWith(basePath)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain');
    res.end('Not Found (Outside Base Path)');
    return;
  }

  // Remove the basePath prefix to resolve the path inside outputDir
  let relativePath = reqPath.slice(basePath.length);
  if (relativePath === '' || relativePath === '/') {
    relativePath = '/index.html';
  }

  let resolvedPath = null;
  const pathDirect = path.join(rootDir, relativePath);

  // 1. Try $uri (as file, or as directory containing index.html)
  if (fs.existsSync(pathDirect)) {
    const stat = fs.statSync(pathDirect);
    if (stat.isFile()) {
      resolvedPath = pathDirect;
    } else if (stat.isDirectory()) {
      const pathIndex = path.join(pathDirect, 'index.html');
      if (fs.existsSync(pathIndex) && fs.statSync(pathIndex).isFile()) {
        resolvedPath = pathIndex;
      }
    }
  }

  // 2. Try $uri.html (fallback for extensionless paths)
  if (!resolvedPath && !path.extname(relativePath)) {
    const pathHtml = pathDirect + '.html';
    if (fs.existsSync(pathHtml) && fs.statSync(pathHtml).isFile()) {
      resolvedPath = pathHtml;
    }
  }

  if (!resolvedPath) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain');
    res.end(`404 Not Found: ${req.url}`);
    return;
  }

  fs.readFile(resolvedPath, (err, data) => {
    if (err) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain');
      res.end(`404 Not Found: ${req.url}`);
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.end(data);
  });
});

server.listen(port, () => {
  console.info(`Static server running at http://localhost:${port}${basePath}`);
});
