// dia.js — lógica de «Tu día», sin Firebase (se prueba con node test_dia.mjs).
// users/{uid}/dias/{AAAA-MM-DD} = {principal?, primera?, claude: [{area, texto, done}], yo: [{texto, done}]}
//   claude: lo escribe «buenas noches» (nivel.py guardar, solo sus campos) · yo: lo agrega Javier el día anterior desde la app.
export const fechaDe = (d = new Date()) => d.toLocaleDateString("en-CA");
const dia12 = f => new Date(f + "T12:00");
export const manana = f => { const d = dia12(f); d.setDate(d.getDate() + 1); return fechaDe(d); };
export const esDomingo = f => dia12(f).getDay() === 0;
export const finDeMes = f => manana(f).endsWith("-01");
// El id del periodo es SIEMPRE el nombre de su campo (sem-…/mes-…): con eso se guarda; un `id` escrito a mano que no
// coincida haría que los guardados no encuentren nada.
export const vigente = (o, tipo, f) => { const e = Object.entries(o || {}).find(([, p]) => p?.tipo === tipo && p.desde <= f && f <= p.hasta); return e ? { ...e[1], id: e[0] } : null; };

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
  const grupo = a => de(a) || (grupos.push({ area: a, sem: [], mes: [], hoy: [] }), grupos[grupos.length - 1]);
  for (const s of semana?.items || []) grupo(s.area).sem.push(s);
  for (const m of mes?.items || []) grupo(m.area).mes.push(m);
  const sueltos = [];
  for (const x of items) (x.area && de(x.area) ? de(x.area).hoy : sueltos).push(x);
  return { grupos: [...grupos.filter(g => g.hoy.length), ...grupos.filter(g => !g.hoy.length)], sueltos };
}

// Medidas (opcional) de un objetivo de la semana o del mes, contadas solo dentro de su periodo (p):
//   {habitos: ["Meditar"], meta: 7, nombre?} = días con alguno de esos hábitos marcado en LEVEL (habitos = {fecha: [nombres]});
//   {clave: "nivel", meta: 4, nombre?}       = objetivos del día hechos con esa clave y la misma área (dias = {fecha: [objetivos]}).
// Sin `manual`, la casilla se marca sola cuando todas llegan a su meta; con `manual: true` (tiene una parte que no se
// mide, p. ej. un examen) solo enseña el avance. Sin datos (hábitos sin cargar o dias = null porque falló la consulta),
// n = null («…») y no se decide ni se guarda nada.
export function medir(x, p, habitos, dias) {
  if (!x?.medidas?.length || !p) return null;
  const en = f => p.desde <= f && f <= p.hasta, k = llave(x.area);
  const ms = x.medidas.map(m => ({ ...m, n: m.habitos
    ? habitos ? Object.entries(habitos).filter(([f, l]) => en(f) && (l || []).some(h => m.habitos.some(n => llave(n) === llave(h)))).length : null
    : dias ? Object.entries(dias).filter(([f]) => en(f)).reduce((s, [, l]) => s + (l || []).filter(o => o.done && o.clave === m.clave && llave(o.area) === k).length, 0) : null }));
  return { ms, listo: !x.manual && ms.every(m => m.n !== null && m.n >= m.meta) };
}
// Link de un objetivo (p. ej. un podcast): solo https y sin comillas ni espacios, para que no pueda volverse javascript: ni salirse del href.
export const urlSegura = u => typeof u === "string" && /^https:\/\/[^\s"'<>`]+$/.test(u) ? u : "";
// «Podcasts escuchados» del roadmap = podcasts (área Podcast) palomeados en las semanas, por la fecha en que se palomearon
// (`hecho`; los palomeados antes de guardarla cuentan el último día de su semana). La pestaña Podcasts ya no suma: ahí se
// apunta la idea de un episodio que ya se palomeó, y sumarla lo contaría dos veces.
// Palomea o despalomea un objetivo. Guarda la fecha (hecho) solo cuando pasa de pendiente a hecho, así no se pierde la fecha original.
// En automático es el día en que la app lo nota: dentro del periodo, porque solo se sincronizan la semana y el mes vigentes.
export const marcar = (x, done, hoy) => { if (done && !x.done) x.hecho = hoy; if (!done) delete x.hecho; x.done = done; };
export const podcastsHechos =(obj, desde, hasta) => Object.values(obj || {}).filter(p => p?.tipo === "semana")
  .flatMap(p => (p.items || []).filter(x => x.area === "Podcast" && x.done).map(x => x.hecho || p.hasta))
  .filter(f => desde <= f && f <= hasta).length;
export const avanceTxt = a => a.ms.map(m => `${m.nombre || (m.habitos ? m.habitos[0] : m.clave)} ${m.n ?? "…"}/${m.meta}`).join(" · ");
