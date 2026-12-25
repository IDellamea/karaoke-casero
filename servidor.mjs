// Servidor local del karaoke (solo accesible desde esta compu)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { exec } from 'node:child_process';
import { leerCanales, normalizar, agregar, quitar, actualizarTodo } from './canales.mjs';
const PUERTO = Number(process.env.PORT) || 4870, URL_APP = `http://localhost:${PUERTO}`;
const ORIGENES = [URL_APP, `http://127.0.0.1:${PUERTO}`];
const ARCHIVOS = { '/': ['index.html', 'text/html'], '/voz': ['voz.html', 'text/html'], '/voz-worklet.js': ['voz-worklet.js', 'text/javascript'], '/canciones.json': ['canciones.json', 'application/json'] };

const buscar = (o, k, r = []) => {
  if (o && typeof o === 'object') for (const [a, b] of Object.entries(o)) a === k ? r.push(b) : buscar(b, k, r);
  return r;
};
async function buscarYoutube(q) {
  const u = 'https://www.youtube.com/results?hl=es&gl=AR&search_query=' + encodeURIComponent(q + ' letra');
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-AR,es' }, signal: AbortSignal.timeout(10000) });
  const m = (await r.text()).match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error('YouTube no devolvió resultados');
  const l = buscar(JSON.parse(m[1]), 'videoRenderer').filter(v => v.videoId && v.lengthText).slice(0, 24).map(v => ({
    id: v.videoId, titulo: v.title?.runs?.map(x => x.text).join('') || '', dur: v.lengthText.simpleText || '',
    canal: v.ownerText?.runs?.[0]?.text || '', vistas: 0, fecha: '' }));
  // Descarta los videos que YouTube no deja ver dentro de otra página
  const sirve = await Promise.all(l.map(t => fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + t.id),
    { signal: AbortSignal.timeout(4000) }).then(r => ![401, 403, 404].includes(r.status), () => true)));
  return l.filter((_, i) => sirve[i]);
}
const srv = createServer(async (req, res) => {
  let u;
  try { u = new URL(req.url, URL_APP); } catch { res.writeHead(400); return res.end(); }
  const enviar = (c, t, b) => { res.writeHead(c, { 'Content-Type': t + '; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'strict-origin-when-cross-origin' }); res.end(b); };
  try {
    if (u.pathname === '/api/buscar') {
      const q = (u.searchParams.get('q') || '').trim().slice(0, 100);
      return enviar(200, 'application/json', JSON.stringify(q ? await buscarYoutube(q) : []));
    }
    if (u.pathname === '/api/canales') {
      const json = (c, o) => enviar(c, 'application/json', JSON.stringify(o));
      if (req.method === 'GET') return json(200, await leerCanales());
      // Solo la propia página puede hacer cambios
      if (req.method !== 'POST' || !ORIGENES.includes(req.headers.origin)) return json(403, { error: 'No permitido' });
      let cuerpo = '';
      for await (const p of req) if ((cuerpo += p).length > 2000) return json(413, { error: 'Demasiado largo' });
      try {
        const { accion, canal } = JSON.parse(cuerpo);
        if (accion === 'actualizar') return json(200, await actualizarTodo());
        if (accion === 'quitar') { await quitar(canal); return json(200, {}); }
        const id = normalizar(canal);
        if (!id) return json(400, { error: 'Pegá el enlace de un canal, por ejemplo youtube.com/@FansMusic' });
        return json(200, await agregar(id));
      } catch (e) { console.error(e); return json(400, { error: e.name === 'TimeoutError' || e.message === 'fetch failed' ? 'No se pudo conectar con YouTube. Revisá internet.' : e.message }); }
    }
    const a = ARCHIVOS[u.pathname];
    if (!a) return enviar(404, 'text/plain', 'No existe');
    enviar(200, a[1], await readFile(new URL(a[0], import.meta.url)));
  } catch (e) { console.error(e.message); enviar(502, 'application/json', '{"error":true}'); }
});
const abrir = () => process.argv.includes('--abrir') && exec(process.platform === 'win32' ? `start "" "${URL_APP}"` : process.platform === 'darwin' ? `open "${URL_APP}"` : `xdg-open "${URL_APP}"`);
srv.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('El karaoke ya estaba abierto.'); abrir(); } else throw e; });
// La primera vez todavía no hay temas: los trae de los canales de canales.json
const hayTemas = await readFile(new URL('canciones.json', import.meta.url), 'utf8').then(t => JSON.parse(t).length > 0, () => false);
if (!hayTemas) {
  console.log('Trayendo los temas de los canales, tarda unos segundos...');
  (await actualizarTodo()).fallos.forEach(f => console.log('No se pudo traer', f));
}
srv.listen(PUERTO, '127.0.0.1', () => { console.log(`Karaoke en ${URL_APP}\nNo cierres esta ventana mientras lo uses.`); abrir(); });
