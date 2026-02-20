// src/services/nextServer.js
// Next.js standalone server wrapper for Electron

const { spawn } = require('node:child_process');
const path = require('node:path');
const net = require('node:net');
const { app } = require('electron');

/**
 * Check if a port is available
 * @param {number} port - Port to check
 * @returns {Promise<boolean>} - True if port is available
 */
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen(port, '127.0.0.1');
  });
}

/**
 * Find an available port starting from the preferred port
 * @param {number} preferredPort - Preferred port to start with
 * @param {number} maxAttempts - Maximum number of ports to try
 * @returns {Promise<number>} - Available port
 */
async function findAvailablePort(preferredPort, maxAttempts = 10) {
  for (let i = 0; i < maxAttempts; i++) {
    const port = preferredPort + i;
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`Could not find available port after ${maxAttempts} attempts`);
}

/**
 * NextServer - Manages Next.js standalone server as a child process
 */
class NextServer {
  constructor(config = {}) {
    this.preferredPort = config.preferredPort || 3001;
    this.port = null;
    this.process = null;
    this.ready = false;
    this.healthCheckUrl = null;
    this.startupTimeout = config.startupTimeout || 30000; // 30 seconds
  }

  /**
   * Get the path to the standalone server
   * @returns {string} - Path to server.js
   */
  _getServerPath() {
    if (app.isPackaged) {
      // Production: server is in resources/standalone/
      return path.join(process.resourcesPath, 'standalone', 'server.js');
    } else {
      // Development: server is in project directory
      return path.join(__dirname, '..', '..', 'apps', 'dashboard', '.next', 'standalone', 'server.js');
    }
  }

  /**
   * Get the path to static files
   * @returns {string} - Path to static directory
   */
  _getStaticPath() {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, 'static');
    } else {
      return path.join(__dirname, '..', '..', 'apps', 'dashboard', '.next', 'static');
    }
  }

  /**
   * Get the path to public files
   * @returns {string} - Path to public directory
   */
  _getPublicPath() {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, 'public');
    } else {
      return path.join(__dirname, '..', '..', 'apps', 'dashboard', 'public');
    }
  }

  /**
   * Wait for server to be ready by checking if port is accepting connections
   * @returns {Promise<void>}
   */
  async _waitForReady() {
    const startTime = Date.now();
    const pollInterval = 200; // ms

    while (Date.now() - startTime < this.startupTimeout) {
      // Check if port is accepting connections
      const isListening = await new Promise((resolve) => {
        const socket = new net.Socket();
        socket.setTimeout(1000);
        socket.once('connect', () => {
          socket.destroy();
          resolve(true);
        });
        socket.once('timeout', () => {
          socket.destroy();
          resolve(false);
        });
        socket.once('error', () => {
          socket.destroy();
          resolve(false);
        });
        socket.connect(this.port, '127.0.0.1');
      });

      if (isListening) {
        this.ready = true;
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    throw new Error(`Next.js server failed to start within ${this.startupTimeout}ms`);
  }

  /**
   * Start the Next.js standalone server
   * @returns {Promise<number>} - Port number the server is running on
   */
  async start() {
    if (this.process) {
      console.log('[NextServer] Server already running on port', this.port);
      return this.port;
    }

    // Find available port
    this.port = await findAvailablePort(this.preferredPort);
    if (this.port !== this.preferredPort) {
      console.log(`[NextServer] Port ${this.preferredPort} unavailable, using ${this.port}`);
    }

    this.healthCheckUrl = `http://127.0.0.1:${this.port}/api/health`;

    const serverPath = this._getServerPath();
    const staticPath = this._getStaticPath();
    const publicPath = this._getPublicPath();

    console.log('[NextServer] Starting server...');
    console.log('[NextServer] Server path:', serverPath);
    console.log('[NextServer] Static path:', staticPath);
    console.log('[NextServer] Public path:', publicPath);

    // Environment variables for the server
    const env = {
      ...process.env,
      PORT: String(this.port),
      HOSTNAME: '127.0.0.1',
      NODE_ENV: 'production',
    };

    // Debug: Log critical environment variables
    console.log('[NextServer] Environment check:');
    console.log('[NextServer] CLERK_SECRET_KEY:', env.CLERK_SECRET_KEY ? 'SET (' + env.CLERK_SECRET_KEY.substring(0, 10) + '...)' : 'NOT SET');
    console.log('[NextServer] NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:', env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? 'SET' : 'NOT SET');
    console.log('[NextServer] NEXT_PUBLIC_POSTHOG_KEY:', env.NEXT_PUBLIC_POSTHOG_KEY ? 'SET' : 'NOT SET');

    // Spawn the server process
    this.process = spawn('node', [serverPath], {
      env,
      cwd: path.dirname(serverPath),
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    // Log server output
    this.process.stdout.on('data', (data) => {
      console.log('[NextServer]', data.toString().trim());
    });

    this.process.stderr.on('data', (data) => {
      console.error('[NextServer ERROR]', data.toString().trim());
    });

    // Handle process exit
    this.process.on('exit', (code, signal) => {
      console.log(`[NextServer] Process exited with code ${code}, signal ${signal}`);
      this.process = null;
      this.ready = false;
    });

    this.process.on('error', (err) => {
      console.error('[NextServer] Process error:', err);
      this.process = null;
      this.ready = false;
    });

    // Wait for server to be ready
    await this._waitForReady();
    console.log(`[NextServer] Server ready on http://127.0.0.1:${this.port}`);

    return this.port;
  }

  /**
   * Stop the Next.js server
   * @returns {Promise<void>}
   */
  async stop() {
    return new Promise((resolve) => {
      if (!this.process) {
        console.log('[NextServer] No server process to stop');
        resolve();
        return;
      }

      console.log('[NextServer] Stopping server...');

      // Set up force kill timeout
      const forceKillTimeout = setTimeout(() => {
        if (this.process) {
          console.log('[NextServer] Force killing server...');
          this.process.kill('SIGKILL');
        }
      }, 5000);

      // Handle clean exit
      this.process.once('exit', () => {
        clearTimeout(forceKillTimeout);
        console.log('[NextServer] Server stopped');
        this.process = null;
        this.ready = false;
        resolve();
      });

      // Try graceful shutdown first
      this.process.kill('SIGTERM');
    });
  }

  /**
   * Get the current port
   * @returns {number|null}
   */
  getPort() {
    return this.port;
  }

  /**
   * Get the full server URL
   * @returns {string|null}
   */
  getUrl() {
    return this.port ? `http://127.0.0.1:${this.port}` : null;
  }

  /**
   * Check if server is ready
   * @returns {boolean}
   */
  isReady() {
    return this.ready;
  }
}

module.exports = NextServer;
