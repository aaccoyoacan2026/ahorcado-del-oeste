/**
 * AHORCADO — servidor de sala para jugar en red local (cero dependencias).
 *
 * Rol:
 *  - Sirve los archivos estáticos de /public
 *  - Guarda el estado de cada sala en memoria y lo sincroniza por SSE
 *  - La lógica del juego vive en public/js/motor.js (la misma que usa el modo nube)
 *
 * Uso:  node server.js [puerto]        (por omisión 3500)
 *
 * Para jugar por internet no hace falta este archivo: la versión estática de
 * /public funciona en Firebase Hosting o GitHub Pages usando Firebase Realtime
 * Database como sincronización (ver DESPLIEGUE.md).
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const Motor = require('./public/js/motor.js');

const PORT = Number(process.argv[2] || process.env.PORT || 3500);
const PUBLIC_DIR = path.join(__dirname, 'public');

/* ------------------------------------------------------------------ *
 * Salas
 * ------------------------------------------------------------------ */

const salas = new Map();

function getSala(code) {
  const key = Motor.normalizarCodigo(code);
  if (!salas.has(key)) {
    const sala = Motor.nuevaSala(key);
    sala.clientes = new Set();
    salas.set(key, sala);
  }
  return salas.get(key);
}

/* ------------------------------------------------------------------ *
 * SSE
 * ------------------------------------------------------------------ */

function emitir(sala) {
  sala.seq = (sala.seq || 0) + 1;
  for (const c of sala.clientes) {
    const payload = JSON.stringify({ tipo: 'estado', estado: Motor.estadoPublico(sala, c.rol === 'control') });
    try {
      c.res.write(`data: ${payload}\n\n`);
    } catch (e) {
      sala.clientes.delete(c);
    }
  }
}

function suscribir(req, res, sala, rol) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 2000\n\n');
  const cliente = { res, rol };
  sala.clientes.add(cliente);
  res.write(`data: ${JSON.stringify({ tipo: 'estado', estado: Motor.estadoPublico(sala, rol === 'control') })}\n\n`);

  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch (e) { /* ignore */ }
  }, 20000);

  req.on('close', () => {
    clearInterval(ping);
    sala.clientes.delete(cliente);
  });
}

/* ------------------------------------------------------------------ *
 * HTTP
 * ------------------------------------------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

function servirEstatico(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end('Prohibido');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado: ' + rel);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/eventos') {
    const sala = getSala(url.searchParams.get('sala'));
    suscribir(req, res, sala, url.searchParams.get('rol') === 'control' ? 'control' : 'pantalla');
    return;
  }

  if (url.pathname === '/api/info') {
    return json(res, 200, { modo: 'local', ip: ipsLocales(), puerto: PORT, salas: [...salas.keys()] });
  }

  if (url.pathname === '/api/accion' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => {
      body += c;
      if (body.length > 20000) req.destroy();
    });
    req.on('end', () => {
      let d;
      try { d = JSON.parse(body || '{}'); } catch (e) { return json(res, 400, { error: 'JSON inválido' }); }
      const sala = getSala(d.sala);
      const r = Motor.aplicar(sala, d.accion, d);
      if (r.error) return json(res, 200, { ok: false, error: r.error, estado: Motor.estadoPublico(sala, true) });
      emitir(sala);
      return json(res, 200, { ok: true, estado: Motor.estadoPublico(sala, true) });
    });
    return;
  }

  servirEstatico(req, res, url.pathname);
});

function ipsLocales() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const nombre of Object.keys(ifaces)) {
    for (const i of ifaces[nombre] || []) {
      if (i.family === 'IPv4' && !i.internal) out.push(i.address);
    }
  }
  return out;
}

server.listen(PORT, () => {
  const ips = ipsLocales();
  const linea = '='.repeat(58);
  console.log('\n' + linea);
  console.log('  🤠  AHORCADO DEL OESTE  —  servidor local listo');
  console.log(linea);
  console.log('  Pantalla (proyector / TV):');
  console.log(`     http://localhost:${PORT}/pantalla.html?sala=MESA1`);
  ips.forEach((ip) => console.log(`     http://${ip}:${PORT}/pantalla.html?sala=MESA1`));
  console.log('\n  Control (celular, misma red Wi-Fi):');
  ips.forEach((ip) => console.log(`     http://${ip}:${PORT}/control.html?sala=MESA1`));
  if (!ips.length) console.log('     (no se detectó IP de red local)');
  console.log('\n  Ctrl+C para detener.');
  console.log(linea + '\n');
});
