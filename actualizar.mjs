// Trae los temas nuevos de todos los canales
import { actualizarTodo } from './canales.mjs';
const r = await actualizarTodo();
r.fallos.forEach(f => console.log('No se pudo actualizar', f));
console.log('Listo:', r.total, 'temas');
