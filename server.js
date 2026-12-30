import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = await realpath(fileURLToPath(new URL('./www/', import.meta.url)));
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml'};
const prefix = process.env.BASE_PATH || '/';
if (!prefix.startsWith('/') || !prefix.endsWith('/') || prefix.includes('..')) throw new Error('BASE_PATH must start and end with /');
const server = http.createServer(async (req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','camera=(self), microphone=(self), fullscreen=(self)');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  try {
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    const url = new URL(req.url,'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    if (!pathname.startsWith(prefix)) {res.writeHead(404).end();return;}
    const relative = pathname.slice(prefix.length) || 'index.html';
    const target = await realpath(path.resolve(root,relative));
    if (!target.startsWith(root + path.sep)) {res.writeHead(403).end();return;}
    const info = await stat(target);
    if (!info.isFile()) {res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':types[path.extname(target)] || 'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache'});
    if(req.method==='HEAD')res.end();else createReadStream(target).on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end();}
});
server.listen(Number(process.env.PORT || 8080),process.env.HOST || '127.0.0.1',()=>console.log('Maia Teleprompter http://'+(process.env.HOST||'127.0.0.1')+':'+(process.env.PORT||8080)+prefix));
