import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extname, resolve, sep } from 'node:path';
import { handleCatalog } from './lib/catalog-routes.mjs';
import { handleOrderStatus } from './lib/order-status.mjs';
import { handleSharedOrders } from './lib/order-ledger.mjs';
import { allowedHost, createSetupHandler, publicProtocol } from './lib/setup-routes.mjs';

const root = fileURLToPath(new URL('./public/', import.meta.url));
const mime = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.mobileconfig': 'application/x-apple-aspen-config'
}));
const routes = new Map();
for (const entry of await readdir(root, { recursive:true, withFileTypes:true })) {
  if (!entry.isFile() || !mime.has(extname(entry.name))) continue;
  const file = resolve(entry.parentPath, entry.name);
  const route = '/' + file.slice(root.length).split(sep).join('/');
  if (!route.includes('/.')) routes.set(route, file);
}
routes.set('/', routes.get('/index.html'));
const envFile = fileURLToPath(new URL('./.env', import.meta.url));
const tlsReady = Boolean(process.env.TLS_CERT_FILE?.trim() && process.env.TLS_KEY_FILE?.trim());

export async function saveCatalogKey(key) {
  let text = '';
  try { text = await readFile(envFile, 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const line = 'BLUECART_API_KEY=' + key;
  const next = /^BLUECART_API_KEY=.*$/m.test(text)
    ? text.replace(/^BLUECART_API_KEY=.*$/m, line)
    : (text && !text.endsWith('\n') ? text + '\n' : text) + line + '\n';
  await writeFile(envFile, next, { mode: 0o600 });
}

const handleSetup = createSetupHandler({ env: process.env, saveCatalogKey, tlsReady });

function publicHosts() {
  const names = [];
  if (process.env.PUBLIC_HOST) names.push(process.env.PUBLIC_HOST);
  const external = process.env.RENDER_EXTERNAL_URL;
  if (external) {
    try { names.push(new URL(external).host); }
    catch { /* Ignore a malformed host URL. */ }
  }
  return names.join(',');
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 524288) throw Object.assign(new Error('BODY_TOO_LARGE'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function makeServer() {
  return createHttpServer(handleRequest);
}

export function makeSecureServer(tls) {
  return createHttpsServer(tls, handleRequest);
}

async function handleRequest(request, response) {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    const fail = (status, message) => {
      response.writeHead(status, {'Content-Type': 'text/plain; charset=utf-8'});
      response.end(message);
    };
    try {
      const host = request.headers.host, port = request.socket.localPort;
      const secure = publicProtocol(request.socket.encrypted === true, request.headers['x-forwarded-proto']) === 'https';
      if (!allowedHost(host, port, request.socket.localAddress, publicHosts())) return fail(403, 'Use the address shown at startup.');
      const base = (secure ? 'https://' : 'http://') + host;
      if (['/api/setup/status', '/api/setup/catalog-key', '/api/auth/google', '/api/auth/login'].includes(new URL(request.url, base).pathname)) {
        let body;
        if (request.method === 'POST') {
          try { body = await readBody(request); }
          catch (error) { return fail(error.status || 400, 'The setup request could not be read.'); }
        } else if (!['GET', 'HEAD'].includes(request.method)) return fail(405, 'Use GET or POST.');
        const headers = new Headers();
        for (const h of ['origin', 'sec-fetch-site', 'content-type']) if (request.headers[h]) headers.set(h, request.headers[h]);
        const result = await handleSetup(new Request(new URL(request.url, base), { method: request.method, headers, body: request.method === 'POST' ? body : undefined }));
        response.writeHead(result.status, Object.fromEntries(result.headers));
        response.end(request.method === 'HEAD' ? undefined : Buffer.from(await result.arrayBuffer()));
        return;
      }
      if (new URL(request.url, base).pathname === '/api/orders') {
        let body;
        if (request.method === 'POST') {
          try { body = await readBody(request); }
          catch (error) { return fail(error.status || 400, 'The order list could not be read.'); }
        } else if (!['GET', 'HEAD'].includes(request.method)) return fail(405, 'Use GET or POST.');
        const headers = new Headers();
        for (const h of ['origin', 'sec-fetch-site', 'authorization', 'content-type']) if (request.headers[h]) headers.set(h, request.headers[h]);
        const result = await handleSharedOrders(new Request(new URL(request.url, base), { method: request.method, headers, body: request.method === 'POST' ? body : undefined }));
        response.writeHead(result.status, Object.fromEntries(result.headers));
        response.end(request.method === 'HEAD' ? undefined : Buffer.from(await result.arrayBuffer()));
        return;
      }
      if (!['GET','HEAD'].includes(request.method)) return fail(405,'Read-only endpoint.');
      const url = new URL(request.url, base);
      if (url.origin !== base) return fail(400,'Invalid destination.');
      if (url.pathname === '/api/orders/status') {
        const headers = new Headers();
        for (const h of ['origin', 'sec-fetch-site']) if (request.headers[h]) headers.set(h, request.headers[h]);
        const result = await handleOrderStatus(new Request(url, { method: request.method, headers }));
        response.writeHead(result.status, Object.fromEntries(result.headers));
        response.end(request.method === 'HEAD' ? undefined : Buffer.from(await result.arrayBuffer()));
        return;
      }
      if (url.pathname.startsWith('/api/catalog/')) {
        if (request.method !== 'GET') return fail(405,'Use GET.');
        const cancel = new AbortController();
        response.once('close', () => { if (!response.writableEnded) cancel.abort(); });
        const headers = new Headers();
        for (const h of ['origin', 'sec-fetch-site']) if (request.headers[h]) headers.set(h,request.headers[h]);
        const result = await handleCatalog(new Request(url, {headers, signal: cancel.signal}));
        response.writeHead(result.status, Object.fromEntries(result.headers));
        response.end(Buffer.from(await result.arrayBuffer()));
        return;
      }
      const file = routes.get(url.pathname);
      if (!file) return fail(404,'File not found.');
      const bytes = await readFile(file);
      response.writeHead(200,{'Content-Type':mime.get(extname(file)), 'Content-Length':bytes.length});
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch {
      if (!response.headersSent) fail(500,'Request could not be completed.');
      else response.end();
    }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT || 4178);
  const listenHost = process.env.HOST?.trim() || '127.0.0.1';
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PORT must be 1024–65535.');
  if (!/^[A-Za-z0-9.:-]+$/.test(listenHost)) throw new Error('HOST must be a hostname or IP address.');
  const certFile = process.env.TLS_CERT_FILE?.trim();
  const keyFile = process.env.TLS_KEY_FILE?.trim();
  if (Boolean(certFile) !== Boolean(keyFile)) throw new Error('Set both TLS_CERT_FILE and TLS_KEY_FILE.');
  const tls = certFile ? { cert: await readFile(certFile), key: await readFile(keyFile) } : null;
  const server = makeServer();
  const shownHost = listenHost === '0.0.0.0' ? '127.0.0.1' : listenHost;
  server.listen(port, listenHost, () => {
    console.log('Driver Kit is running at http://' + shownHost + ':' + port + '/');
  });
  const tlsPort = Number(process.env.TLS_PORT || 4179);
  if (tls) {
    if (!Number.isInteger(tlsPort) || tlsPort < 1024 || tlsPort > 65535 || tlsPort === port) throw new Error('TLS_PORT must be 1024–65535 and different from PORT.');
    makeSecureServer(tls).listen(tlsPort, listenHost, () => {
      console.log('Live camera is at https://' + shownHost + ':' + tlsPort + '/');
    });
  }
  console.log(process.env.BLUECART_API_KEY?.trim() ? 'Live catalog key configured.' : 'Using the bundled product references. No live pricing key configured.');
  console.log(process.env.GOOGLE_CLIENT_ID?.trim() ? 'Google Sign-In client configured.' : 'Google Sign-In is not connected. Local driver profiles remain available.');
  console.log('Payments and retailer verification are pending.');
}
