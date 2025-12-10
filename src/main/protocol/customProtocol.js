// src/main/protocol/customProtocol.js
// Custom protocol registration and handler for serving static files

const { protocol, app } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

/**
 * Register custom protocol schemes as privileged (must be called before app.ready)
 */
function registerProtocolSchemes() {
  if (!app.isPackaged) {
    protocol.registerSchemesAsPrivileged([
      {
        scheme: 'app',
        privileges: {
          standard: true,
          secure: true,
          supportFetchAPI: true,
          corsEnabled: true,
        },
      },
    ]);
  }
}

/**
 * Register custom protocol handler for serving static Next.js files in production
 */
function registerProtocolHandler() {
  if (app.isPackaged) {
    protocol.handle('app', (request) => {
      const outDir = path.join(__dirname, '..', '..', '..', 'apps', 'dashboard', 'out');
      let urlPath = new URL(request.url).pathname;

      // Handle root path
      if (urlPath === '/' || urlPath === '') {
        return new Response(fs.readFileSync(path.join(outDir, 'index.html')), {
          headers: { 'Content-Type': 'text/html' },
        });
      }

      // Remove leading slash
      urlPath = urlPath.replace(/^\//, '');

      // Determine the actual file path
      let filePath = path.join(outDir, urlPath);

      // If it's a directory request (no extension), serve index.html
      if (!path.extname(urlPath)) {
        const indexPath = path.join(filePath, 'index.html');
        if (fs.existsSync(indexPath)) {
          filePath = indexPath;
        } else {
          // Try with .html extension
          const htmlPath = filePath + '.html';
          if (fs.existsSync(htmlPath)) {
            filePath = htmlPath;
          }
        }
      }

      // Determine content type
      const ext = path.extname(filePath).toLowerCase();
      const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
        '.ttf': 'font/ttf',
        '.txt': 'text/plain',
      };

      const contentType = mimeTypes[ext] || 'application/octet-stream';

      try {
        const data = fs.readFileSync(filePath);
        return new Response(data, {
          headers: { 'Content-Type': contentType },
        });
      } catch (err) {
        console.error('[Protocol] Failed to serve:', filePath, err);
        return new Response('Not Found', { status: 404 });
      }
    });
  }
}

module.exports = {
  registerProtocolSchemes,
  registerProtocolHandler,
};
