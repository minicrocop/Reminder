const http = require('node:http');

const { getDefaultConfig } = require('expo/metro-config');

const API_PORT = Number(process.env.PORT ?? 8787);

function isAccountApiPath(url = '') {
  const path = url.split('?')[0];
  return (
    path === '/health' ||
    path === '/auth' ||
    path.startsWith('/auth/') ||
    path === '/reminders' ||
    path.startsWith('/reminders/') ||
    path === '/groups' ||
    path.startsWith('/groups/') ||
    path === '/completions' ||
    path.startsWith('/completions/')
  );
}

function proxyAccountApi(req, res) {
  const headers = { ...req.headers, host: `127.0.0.1:${API_PORT}` };
  const upstream = http.request(
    {
      hostname: '127.0.0.1',
      port: API_PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (apiRes) => {
      res.writeHead(apiRes.statusCode ?? 502, apiRes.headers);
      apiRes.pipe(res);
    }
  );

  upstream.on('error', () => {
    if (res.headersSent) {
      res.end();
      return;
    }
    const payload = JSON.stringify({ error: 'Could not reach the reminders server' });
    res.writeHead(502, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(payload),
    });
    res.end(payload);
  });

  req.pipe(upstream);
}

const config = getDefaultConfig(__dirname);
const upstreamEnhance = config.server.enhanceMiddleware;

config.server.enhanceMiddleware = (middleware, server) => {
  const metroMiddleware = upstreamEnhance ? upstreamEnhance(middleware, server) : middleware;
  return (req, res, next) => {
    if (isAccountApiPath(req.url)) {
      proxyAccountApi(req, res);
      return;
    }
    return metroMiddleware(req, res, next);
  };
};

module.exports = config;
