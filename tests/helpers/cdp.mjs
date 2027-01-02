import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
    '.json': 'application/json'
};

export function findChromium() {
    const candidates = [];
    if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
    const cacheRoot = join(process.env.HOME || '', '.cache', 'ms-playwright');
    try {
        for (const entry of readdirSync(cacheRoot)) {
            if (entry.startsWith('chromium_headless_shell-')) {
                const base = join(cacheRoot, entry, 'chrome-headless-shell-linux64');
                candidates.push(join(base, 'chrome-headless-shell'));
            } else if (entry.startsWith('chromium-')) {
                const base = join(cacheRoot, entry, 'chrome-linux64');
                candidates.push(join(base, 'chrome'));
                candidates.push(join(base, 'headless_shell'));
            }
        }
    } catch {
        // cache directory missing
    }
    return candidates.find(candidate => existsSync(candidate)) || null;
}

export async function startStaticServer(rootDir) {
    const server = createServer(async (request, response) => {
        try {
            const url = new URL(request.url, 'http://127.0.0.1');
            let filePath = normalize(decodeURIComponent(url.pathname));
            if (filePath === '/' || filePath === '\\') filePath = '/index.html';
            const resolved = join(rootDir, filePath.replace(/^([/\\])+/, ''));
            if (!resolved.startsWith(rootDir)) {
                response.writeHead(403);
                response.end('forbidden');
                return;
            }
            const body = await readFile(resolved);
            response.writeHead(200, { 'content-type': MIME[extname(resolved)] || 'application/octet-stream' });
            response.end(body);
        } catch {
            response.writeHead(404);
            response.end('not found');
        }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    return {
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise(resolve => server.close(resolve))
    };
}

function freePort() {
    return new Promise(resolve => {
        const probe = net.createServer();
        probe.listen(0, '127.0.0.1', () => {
            const { port } = probe.address();
            probe.close(() => resolve(port));
        });
    });
}

export async function launchBrowser() {
    const executablePath = findChromium();
    if (!executablePath) throw new Error('No Chromium executable found');
    const port = await freePort();
    const profileDir = mkdtempSync(join(tmpdir(), 'arc-cdp-'));
    const proc = spawn(executablePath, [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--disable-background-networking',
        '--disable-sync',
        '--no-first-run',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${profileDir}`,
        'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    let stderr = '';
    proc.stderr.on('data', chunk => { stderr += chunk.toString(); });

    const endpoint = `http://127.0.0.1:${port}`;
    let version = null;
    for (let attempt = 0; attempt < 100; attempt++) {
        try {
            const response = await fetch(`${endpoint}/json/version`);
            if (response.ok) {
                version = await response.json();
                break;
            }
        } catch {
            // not ready yet
        }
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (!version) {
        proc.kill('SIGKILL');
        throw new Error(`Chromium did not start: ${stderr.slice(0, 500)}`);
    }

    const targetResponse = await fetch(`${endpoint}/json/new?about:blank`, { method: 'PUT' });
    const target = await targetResponse.json();
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('error', reject, { once: true });
    });

    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();
    socket.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        if (message.id) {
            const entry = pending.get(message.id);
            if (!entry) return;
            pending.delete(message.id);
            if (message.error) entry.reject(new Error(message.error.message));
            else entry.resolve(message.result);
            return;
        }
        const list = listeners.get(message.method) || [];
        [...list].forEach(fn => fn(message.params));
    });

    function send(method, params = {}) {
        return new Promise((resolve, reject) => {
            const id = nextId++;
            pending.set(id, { resolve, reject });
            socket.send(JSON.stringify({ id, method, params }));
        });
    }

    function on(method, fn) {
        if (!listeners.has(method)) listeners.set(method, []);
        listeners.get(method).push(fn);
        return () => {
            const list = listeners.get(method);
            if (!list) return;
            const index = list.indexOf(fn);
            if (index !== -1) list.splice(index, 1);
        };
    }

    async function evaluate(expression) {
        const result = await send('Runtime.evaluate', {
            expression,
            awaitPromise: true,
            returnByValue: true
        });
        if (result.exceptionDetails) {
            throw new Error(`Evaluation failed: ${result.exceptionDetails.exception?.description || result.exceptionDetails.text}`);
        }
        return result.result.value;
    }

    async function setViewport(width, height) {
        await send('Emulation.setDeviceMetricsOverride', {
            width,
            height,
            deviceScaleFactor: 1,
            mobile: false
        });
    }

    async function navigate(url) {
        let unsubscribe = () => {};
        let timer = null;
        const loaded = new Promise(resolve => {
            unsubscribe = on('Page.loadEventFired', () => {
                clearTimeout(timer);
                unsubscribe();
                resolve();
            });
            timer = setTimeout(() => {
                unsubscribe();
                resolve();
            }, 10000);
        });

        const result = await send('Page.navigate', { url });
        if (result && result.loaderId) {
            // Full document load: resolves via Page.loadEventFired (or safety timeout)
            await loaded;
        } else {
            // Same-document / hash-only navigation: no load event fires
            clearTimeout(timer);
            unsubscribe();
        }

        for (let attempt = 0; attempt < 100; attempt++) {
            if (await evaluate(`document.readyState === 'complete'`)) break;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
        await new Promise(resolve => setTimeout(resolve, 80));
    }

    async function mouseMove(x, y) {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
        await evaluate(`new Promise(resolve => requestAnimationFrame(resolve))`);
    }

    function waitForEvent(method, timeout = 8000) {
        return new Promise((resolve, reject) => {
            let settled = false;
            let unsubscribe = () => {};
            const timer = setTimeout(() => {
                settled = true;
                unsubscribe();
                reject(new Error(`Timed out waiting for ${method}`));
            }, timeout);
            unsubscribe = on(method, params => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                unsubscribe();
                resolve(params);
            });
        });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['https://*'] });

    async function close() {
        try { socket.close(); } catch { /* ignore */ }
        try { proc.kill('SIGKILL'); } catch { /* ignore */ }
        try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* ignore */ }
    }

    return { send, on, evaluate, setViewport, navigate, mouseMove, waitForEvent, close };
}
