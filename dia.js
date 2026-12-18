// dia.js — lógica de «Tu día», sin Firebase (se prueba con node test_dia.mjs).
// users/{uid}/dias/{AAAA-MM-DD} = {principal?, primera?, claude: [{area, texto, done}], yo: [{texto, done}]}
//   claude: lo escribe «buenas noches» (nivel.py guardar, solo sus campos) · yo: lo agrega Javier el día anterior desde la app.
export const fechaDe = (d = new Date()) => d.toLocaleDateString("en-CA");
const dia12 = f => new Date(f + "T12:00");
export const manana = f => { const d = dia12(f); d.setDate(d.getDate() + 1); return fechaDe(d); };
export const esDomingo = f => dia12(f).getDay() === 0;
export const finDeMes = f => manana(f).endsWith("-01");
export const vigente = (o, tipo, f) => Object.values(o || {}).find(p => p?.tipo === tipo && p.desde <= f && f <= p.hasta) || null;

// Qué muestra la ventana hoy y cuánto falta. Solo objetivos (los hábitos tienen su lista): los del día, y la semana y el
// mes vigentes (semana/mes) para conectarlos. Para abrirla sola cuentan los del día, más la semana en domingo y el mes
// en su último día (sem/mes): si la semana contara diario, la ventana saldría toda la semana.
export function tuDia(f, dia, objetivos) {
  const items = ["claude", "yo"].flatMap(lista => (dia?.[lista] || []).map(x => ({ ...x, lista })));
  const semana = vigente(objetivos, "semana", f), mesV = vigente(objetivos, "mes", f);
  const sem = esDomingo(f) ? semana : null, mes = finDeMes(f) ? mesV : null;
  const faltan = [items, sem?.items || [], mes?.items || []].reduce((n, l) => n + l.filter(x => !x.done).length, 0);
  return { items, semana, mesV, sem, mes, faltan, hechos: items.filter(x => x.done).length, total: items.length };
}

// Cómo se conectan: cada objetivo de hoy cuelga del de la semana con su misma área, y ese del objetivo del mes (el plan
// de vida). Un área sin objetivo de la semana pero con uno del mes también hace grupo; sin área o sin pareja = suelto.
// Primero las áreas que tienen algo para hoy, luego el resto en el orden de la semana.
const llave = a => (a || "").trim().toLowerCase();
export function conectar(items, semana, mes) {
  const ms = mes?.items || [], delMes = a => ms.find(m => llave(m.area) === llave(a)) || null;
  const grupos = [];
  for (const s of semana?.items || []) if (!grupos.some(g => llave(g.area) === llave(s.area))) grupos.push({ area: s.area, sem: [], mes: delMes(s.area), hoy: [] });
  for (const s of semana?.items || []) grupos.find(g => llave(g.area) === llave(s.area)).sem.push(s);
  const sueltos = [];
  for (const x of items) {
    let g = x.area && grupos.find(g => llave(g.area) === llave(x.area));
    if (!g && x.area && delMes(x.area)) grupos.push(g = { area: x.area, sem: [], mes: delMes(x.area), hoy: [] });
    if (g) g.hoy.push(x); else sueltos.push(x);
  }
  return { grupos: [...grupos.filter(g => g.hoy.length), ...grupos.filter(g => !g.hoy.length)], sueltos };
}
