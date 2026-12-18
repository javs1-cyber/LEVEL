// dia.js — lógica de «Tu día», sin Firebase (se prueba con node test_dia.mjs).
// users/{uid}/dias/{AAAA-MM-DD} = {principal?, primera?, claude: [{area, texto, done}], yo: [{texto, done}]}
//   claude: lo escribe «buenas noches» (nivel.py guardar, solo sus campos) · yo: lo agrega Javier el día anterior desde la app.
export const fechaDe = (d = new Date()) => d.toLocaleDateString("en-CA");
const dia12 = f => new Date(f + "T12:00");
export const manana = f => { const d = dia12(f); d.setDate(d.getDate() + 1); return fechaDe(d); };
export const esDomingo = f => dia12(f).getDay() === 0;
export const finDeMes = f => manana(f).endsWith("-01");
export const vigente = (o, tipo, f) => Object.values(o || {}).find(p => p?.tipo === tipo && p.desde <= f && f <= p.hasta) || null;

// Qué muestra la ventana hoy y cuánto falta: los del día, más la semana en domingo y el mes en su último día.
// Los hábitos no cuentan aquí: si contaran, la ventana saldría todo el día.
export function tuDia(f, dia, objetivos) {
  const items = ["claude", "yo"].flatMap(lista => (dia?.[lista] || []).map(x => ({ ...x, lista })));
  const sem = esDomingo(f) ? vigente(objetivos, "semana", f) : null;
  const mes = finDeMes(f) ? vigente(objetivos, "mes", f) : null;
  const faltan = [items, sem?.items || [], mes?.items || []].reduce((n, l) => n + l.filter(x => !x.done).length, 0);
  return { items, sem, mes, faltan, hechos: items.filter(x => x.done).length, total: items.length };
}
