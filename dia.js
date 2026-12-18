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

// Cómo se conectan: cada objetivo de hoy cuelga del de la semana con su misma área, y ese de los del mes (el plan de
// vida). Un área que solo tiene objetivo del mes también sale (así no hace falta otra pantalla). Hoy sin pareja = suelto.
// Primero las áreas que tienen algo para hoy, luego el resto en el orden de la semana y del mes.
const llave = a => (a || "").trim().toLowerCase();
export function conectar(items, semana, mes) {
  const grupos = [], de = a => grupos.find(g => llave(g.area) === llave(a));
  const grupo = a => de(a) || (grupos.push({ area: a, sem: [], mes: [], hoy: [] }), grupos.at(-1));
  for (const s of semana?.items || []) grupo(s.area).sem.push(s);
  for (const m of mes?.items || []) grupo(m.area).mes.push(m);
  const sueltos = [];
  for (const x of items) (x.area && de(x.area) ? de(x.area).hoy : sueltos).push(x);
  return { grupos: [...grupos.filter(g => g.hoy.length), ...grupos.filter(g => !g.hoy.length)], sueltos };
}
