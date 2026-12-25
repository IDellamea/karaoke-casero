// Canales y temas: lo usan el servidor y actualizar.mjs
import { readFile, writeFile, rename } from 'node:fs/promises';
const H = { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-AR,es' };
const ruta = n => new URL(n, import.meta.url);
const leer = async n => { try { return JSON.parse(await readFile(ruta(n), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
const guardar = async (n, d) => { await writeFile(ruta(n + '.tmp'), JSON.stringify(d)); await rename(ruta(n + '.tmp'), ruta(n)); };
export const leerCanales = () => leer('canales.json');

// Acepta @Canal o un enlace de YouTube al canal
export function normalizar(texto) {
  let t = String(texto || '').trim();
  try { t = decodeURIComponent(t); } catch {}
  const m = t.match(/^(?:(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/)?(@[\p{L}\p{N}._·-]+|channel\/UC[\w-]{22}|(?:c|user)\/[\p{L}\p{N}._-]+)(?:[\/?#].*)?$/u);
  return m ? m[1] : null;
}
const vistas = t => {
  const m = (t || '').replace(/\u00a0/g, ' ').match(/([\d.,]+)\s*(mil(?:lones)?|[MKB])?\b/i);
  if (!m) return 0;
  const u = (m[2] || '').toLowerCase();
  if (!u) return +m[1].replace(/[.,]/g, '');
  const n = +m[1].replace(/\.(?=\d{3})/g, '').replace(',', '.');
  return Math.round(n * (u === 'mil' || u === 'k' ? 1e3 : u === 'b' ? 1e9 : 1e6));
};
const buscar = (o, k, r = []) => {
  if (o && typeof o === 'object') for (const [a, b] of Object.entries(o)) a === k ? r.push(b) : buscar(b, k, r);
  return r;
};

async function traerCanal(canal) {
  const temas = new Map();
  const pag = await fetch(`https://www.youtube.com/${canal}/videos`, { headers: H, signal: AbortSignal.timeout(15000) });
  if (pag.status === 404) throw new Error('Ese canal no existe. Revisá el enlace.');
  if (!pag.ok) throw new Error('YouTube respondió ' + pag.status);
  const html = await pag.text();
const key = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)[1];
const ver = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)[1];
let data = JSON.parse(html.match(/var ytInitialData = (\{.*?\});<\/script>/s)[1]);
for (let p = 1; ; p++) {
  const antes = temas.size;
  const items = buscar(data, 'richItemRenderer');
  for (const it of items) {
    const l = buscar(it, 'lockupViewModel')[0];
    if (!l?.contentId) continue;
    const meta = l.metadata?.lockupMetadataViewModel;
    const partes = buscar(meta?.metadata, 'metadataParts').flat().map(x => x.text?.content).filter(Boolean);
    const dur = buscar(l.contentImage, 'text').find(x => typeof x === 'string' && /^\d+(:\d\d)+$/.test(x)) || '';
    const acc = buscar(meta?.metadata, 'metadataParts').flat().map(x => x.accessibilityLabel || '');
    const v = acc.find(x => /vista|visualiz|view/i.test(x)) || partes[0] || '';
    temas.set(l.contentId, { id: l.contentId, titulo: meta?.title?.content || '', canal, vistas: vistas(v), fecha: acc.find(x => /hace|ago/i.test(x)) || partes.find(x => /hace|ago/i.test(x)) || '', dur });
  }
  // Solo la continuación de la grilla (el panel "Acerca de" también trae una)
  const conts = buscar(data, 'continuationItemRenderer').flatMap(c => buscar(c, 'continuationCommand')).map(c => c.token).filter(Boolean);
  if (!items.length || !conts.length || temas.size === antes) break;
  const r = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${key}`, {
    method: 'POST', signal: AbortSignal.timeout(15000), headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: ver, hl: 'es', gl: 'AR' } }, continuation: conts[0] }) });
  if (!r.ok) { throw new Error('YouTube respondió ' + r.status); }
  data = await r.json();
}
  if (!temas.size) throw new Error('Ese canal no tiene videos para mostrar.');
  const nombre = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"') || canal;
  return { nombre, temas: [...temas.values()] };
}

// Los cambios van de a uno, para que no se pisen
let turno = Promise.resolve();
const enTurno = f => (turno = turno.catch(() => {}).then(f));

export const agregar = canal => enTurno(async () => {
  const canales = await leerCanales();
  if (canales.some(c => c.id.toLowerCase() === canal.toLowerCase())) throw new Error('Ese canal ya está agregado.');
  const { nombre, temas } = await traerCanal(canal);
  const previos = await leer('canciones.json'), ids = new Set(previos.map(t => t.id));
  const nuevos = temas.filter(t => !ids.has(t.id));
  if (!nuevos.length) throw new Error('Ese canal ya está agregado.');
  await guardar('canciones.json', [...previos, ...nuevos]);
  await guardar('canales.json', [...canales, { id: canal, nombre }]);
  return { nombre, cantidad: nuevos.length };
});
export const quitar = canal => enTurno(async () => {
  await guardar('canales.json', (await leerCanales()).filter(c => c.id !== canal));
  await guardar('canciones.json', (await leer('canciones.json')).filter(t => t.canal !== canal));
});
export const actualizarTodo = () => enTurno(async () => {
  const canales = await leerCanales(), previos = await leer('canciones.json'), fallos = [];
  const listas = await Promise.all(canales.map(async c => {
    try { const r = await traerCanal(c.id); c.nombre = r.nombre; return r.temas; }
    catch (e) { fallos.push(`${c.nombre}: ${e.message}`); return previos.filter(t => t.canal === c.id); } // si falla, quedan los que había
  }));
  const temas = listas.flat();
  await guardar('canciones.json', temas); await guardar('canales.json', canales);
  return { total: temas.length, fallos };
});
