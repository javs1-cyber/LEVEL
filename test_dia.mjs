// Prueba de la lógica de «Tu día» (dia.js): node test_dia.mjs
import assert from "node:assert/strict";
import { tuDia, conectar, medir, avanceTxt, esDomingo, finDeMes, manana, urlSegura, podcastsEscuchados, siguientePodcast, marcar } from "./dia.js";

// La pestaña recomienda el siguiente podcast de la semana: ni palomeado ni ya registrado.
const semS = { id: "sem-2026-12-28", items: [{ area: "Podcast", texto: "A", done: false }, { area: "Podcast", texto: "B", done: false }, { area: "Libro", texto: "L", done: false }] };
assert.equal(siguientePodcast(semS, [])?.texto, "A");
assert.equal(siguientePodcast(semS, [{ obj: "sem-2026-12-28|Podcast|A" }])?.texto, "B"); // A ya registrado
assert.equal(siguientePodcast({ ...semS, items: [{ ...semS.items[0], done: true }, semS.items[1]] }, [{ obj: "sem-2026-12-28|Podcast|B" }]), undefined);
assert.equal(siguientePodcast(null, []), undefined);
const podcastsHechos = (obj, desde, hasta) => podcastsEscuchados(obj, [], desde, hasta);

// Pestaña Podcasts: los registros sueltos suman (como antes); uno ligado a un podcast de la semana cuenta una vez aunque se palomee.
const semP = { "sem-2026-12-28": { tipo: "semana", desde: "2026-12-28", hasta: "2027-01-03", items: [{ area: "Podcast", texto: "MFM — año (vie)", done: true, hecho: "2027-01-01" }, { area: "Podcast", texto: "MFM — IA (mar)", done: false }] } };
const log = [{ fecha: "2027-01-01", obj: "sem-2026-12-28|Podcast|MFM — año (vie)" }, { fecha: "2027-01-02", obj: "sem-2026-12-28|Podcast|MFM — IA (mar)" },
  { fecha: "2026-12-30", rot: "A" }, { fecha: "2026-11-15", rot: "B" }];
assert.equal(podcastsEscuchados({}, log.slice(2, 3), "2026-12-01", "2027-05-31"), 1); // como en main: 1 registro = 1
assert.equal(podcastsEscuchados(semP, log, "2026-12-01", "2027-05-31"), 3); // año (palomeado + registrado) = 1, IA (solo registrado) = 1, A = 1; nov fuera
// Palomeado el 31 dic y registrado el 1 ene: cuenta una vez, en el semestre del 31 dic (la fecha más temprana).
const cruce = { "sem-2026-12-28": { tipo: "semana", desde: "2026-12-28", hasta: "2027-01-03", items: [{ area: "Podcast", texto: "x", done: true, hecho: "2026-12-31" }] } };
const logCruce = [{ fecha: "2027-01-01", obj: "sem-2026-12-28|Podcast|x" }];
assert.deepEqual([podcastsEscuchados(cruce, logCruce, "2026-06-01", "2026-12-31"), podcastsEscuchados(cruce, logCruce, "2027-01-01", "2027-06-30")], [1, 0]);
assert.deepEqual([podcastsEscuchados({}, logCruce, "2026-06-01", "2026-12-31"), podcastsEscuchados({}, logCruce, "2027-01-01", "2027-06-30")], [0, 1]); // sin palomear: su registro

// marcar: la fecha se guarda al pasar a hecho (a mano o en automático), no se mueve si ya estaba hecho, y se borra al despalomear.
const ob = { area: "Podcast", done: false };
marcar(ob, true, "2026-12-29"); assert.deepEqual(ob, { area: "Podcast", done: true, hecho: "2026-12-29" });
marcar(ob, true, "2027-01-02"); assert.equal(ob.hecho, "2026-12-29"); // otra sincronización con la meta ya cumplida
marcar(ob, false, "2027-01-02"); assert.deepEqual(ob, { area: "Podcast", done: false });
const auto = { area: "Podcast", done: false, medidas: [{ clave: "x", meta: 1 }] }; // se cumple solo el 29 dic, en la semana 28 dic–3 ene
marcar(auto, true, "2026-12-29");
assert.equal(podcastsHechos({ s: { tipo: "semana", desde: "2026-12-28", hasta: "2027-01-03", items: [auto] } }, "2026-06-01", "2026-12-31"), 1);

// Roadmap: cuentan los podcasts palomeados por la fecha en que se palomearon; no los pendientes, ni otras áreas, ni meses.
const pods = { "sem-2026-12-28": { tipo: "semana", desde: "2026-12-28", hasta: "2027-01-03", items: [
    { area: "Podcast", texto: "a", done: true, hecho: "2026-12-29" }, { area: "Podcast", texto: "b", done: true, hecho: "2027-01-01" },
    { area: "Podcast", texto: "c", done: false }, { area: "Libro", texto: "d", done: true, hecho: "2027-01-01" }] },
  "sem-2027-01-04": { tipo: "semana", desde: "2027-01-04", hasta: "2027-01-10", items: [{ area: "Podcast", texto: "e", done: true }] }, // sin hecho: el fin de su semana
  "mes-2027-01": { tipo: "mes", desde: "2027-01-01", hasta: "2027-01-31", items: [{ area: "Podcast", texto: "f", done: true }] } };
assert.equal(podcastsHechos(pods, "2026-12-01", "2027-05-31"), 3);
assert.equal(podcastsHechos(pods, "2027-01-01", "2027-06-30"), 2); // semestre que empieza a media semana: cuenta el del 1 ene, no el del 29 dic
assert.equal(podcastsHechos(pods, "2026-06-01", "2026-12-31"), 1); // y el del 29 dic cuenta en el semestre anterior, no en los dos
assert.equal(podcastsHechos(null, "2026-12-01", "2027-05-31"), 0);

// Links de objetivos (podcasts): solo https limpio.
assert.equal(urlSegura("https://youtu.be/YdjjKdAgkpk"), "https://youtu.be/YdjjKdAgkpk");
for (const u of ["javascript:alert(1)", "http://youtu.be/x", 'https://a.com/" onmouseover="x', "https://a.com/ x", " https://a.com", undefined, 42])
  assert.equal(urlSegura(u), "", String(u));

const obj = {
  "sem-2026-12-14": { id: "sem-2026-12-14", tipo: "semana", desde: "2026-12-14", hasta: "2026-12-20", items: [{ area: "Polanco", texto: "3 altas", done: false }, { area: "Físico", texto: "handstand", done: true }] },
  "mes-2026-12": { id: "mes-2026-12", tipo: "mes", desde: "2026-12-01", hasta: "2026-12-31", items: [{ area: "Chino", texto: "HSK 2", done: false }] },
};
const dia = { claude: [{ area: "Seprosoc", texto: "checador", done: true }, { area: "Polanco", texto: "deck", done: false }], yo: [{ texto: "llamar a Rubens", done: false }] };

assert.equal(esDomingo("2026-12-20"), true);
assert.equal(esDomingo("2026-12-17"), false);
assert.equal(finDeMes("2026-12-31"), true);
assert.equal(finDeMes("2027-02-28"), true);
assert.equal(finDeMes("2028-02-28"), false); // bisiesto
assert.equal(manana("2026-12-31"), "2027-01-01");

// Entre semana: solo cuentan los del día (claude + yo); semana y mes no salen.
let t = tuDia("2026-12-17", dia, obj);
assert.deepEqual([t.hechos, t.total, t.faltan, t.sem, t.mes], [1, 3, 2, null, null]);
assert.deepEqual(t.items.map(x => x.lista), ["claude", "claude", "yo"]);

// Domingo: se suman los pendientes de la semana vigente.
t = tuDia("2026-12-20", dia, obj);
assert.equal(t.sem.id, "sem-2026-12-14");
assert.equal(t.faltan, 3);

// Último día del mes: se suman los del mes (y no los de una semana que no está vigente).
t = tuDia("2026-12-31", dia, obj);
assert.deepEqual([t.sem, t.mes.id, t.faltan], [null, "mes-2026-12", 3]);

// Todo marcado = no hay que abrir la ventana; sin datos tampoco.
t = tuDia("2026-12-17", { claude: [{ texto: "a", done: true }], yo: [] }, obj);
assert.equal(t.faltan, 0);
t = tuDia("2026-12-17", undefined, undefined);
assert.deepEqual([t.total, t.faltan], [0, 0]);

// Semana y mes vigentes siempre van (para conectarlos), aunque entre semana no cuenten para abrir la ventana.
t = tuDia("2026-12-17", dia, obj);
assert.deepEqual([t.semana.id, t.mesV.id, t.sem], ["sem-2026-12-14", "mes-2026-12", null]);

// Conectar: hoy → semana (misma área, sin importar mayúsculas) → mes; las áreas con algo de hoy van primero y las
// que solo tienen objetivo del mes también salen (con todos sus objetivos del mes).
const sem2 = { items: [{ area: "Seprosoc", texto: "4 días de checadas" }, { area: "Polanco", texto: "cita" }, { area: "Polanco", texto: "5 negocios" }, { area: "Físico", texto: "6 de gym" }] };
const mes2 = { items: [{ area: "Polanco", texto: "propuesta" }, { area: "Libro", texto: "4 libros" }, { area: "Libro", texto: "resumen" }, { area: "Voz", texto: "episodio 0" }] };
const hoy2 = [{ area: "polanco ", texto: "ir a la cita", lista: "claude" }, { area: "Libro", texto: "leer 30 págs", lista: "claude" },
  { texto: "llamar a Rubens", lista: "yo" }, { area: "Otra", texto: "x", lista: "claude" }];
const c = conectar(hoy2, sem2, mes2);
assert.deepEqual(c.grupos.map(g => [g.area, g.sem.length, g.mes.length, g.hoy.length]),
  [["Polanco", 2, 1, 1], ["Libro", 0, 2, 1], ["Seprosoc", 1, 0, 0], ["Físico", 1, 0, 0], ["Voz", 0, 1, 0]]);
assert.deepEqual(c.sueltos.map(x => x.texto), ["llamar a Rubens", "x"]);
assert.deepEqual(conectar([], null, null), { grupos: [], sueltos: [] });

// Medidas: hábitos por días (cualquiera de la lista cuenta 1 por día) y objetivos del día con clave, solo en el periodo.
const P = { desde: "2026-12-14", hasta: "2026-12-20" };
const hab = { "2026-12-13": ["Meditar"], "2026-12-14": ["Meditar", "Entrenamiento"], "2026-12-15": ["meditar "], "2026-12-16": [],
  "2026-12-17": ["Flashcards Mandarin", "Pagina Caracter"] };
const med = { area: "Mente", texto: "Meditar 7 de 7", medidas: [{ habitos: ["Meditar"], meta: 7 }] };
let a = medir(med, P, hab, {});
assert.deepEqual([a.ms[0].n, a.listo, avanceTxt(a)], [2, false, "Meditar 2/7"]); // el 13 es de la semana pasada
a = medir({ ...med, medidas: [{ habitos: ["Meditar"], meta: 2 }] }, P, hab, {});
assert.equal(a.listo, true);
a = medir({ area: "学习", texto: "7 de 7", medidas: [{ habitos: ["Flashcards Mandarin", "Pagina Caracter"], meta: 7, nombre: "chino" }] }, P, hab, {});
assert.equal(avanceTxt(a), "chino 1/7"); // dos hábitos de chino el mismo día = 1 día
a = medir(med, P, null, {}); // index.html aún no carga los hábitos
assert.deepEqual([a.ms[0].n, a.listo, avanceTxt(a)], [null, false, "Meditar …/7"]);
const dias3 = { "2026-12-15": [{ area: "Tremble", texto: "Nivel 5", clave: "nivel", done: true }, { area: "Tremble", texto: "Nivel 6", clave: "nivel", done: false }],
  "2026-12-18": [{ area: "tremble", texto: "Nivel 6", clave: "nivel", done: true }, { area: "Polanco", texto: "x", clave: "nivel", done: true }],
  "2026-12-22": [{ area: "Tremble", texto: "Nivel 7", clave: "nivel", done: true }] };
a = medir({ area: "Tremble", texto: "4 niveles", medidas: [{ clave: "nivel", meta: 2 }] }, P, hab, dias3);
assert.deepEqual([a.ms[0].n, a.listo], [2, true]); // otra área y otra semana no cuentan
a = medir({ area: "Tremble", texto: "4 niveles", manual: true, medidas: [{ clave: "nivel", meta: 2 }] }, P, hab, dias3);
assert.equal(a.listo, false); // manual: solo enseña el avance
assert.equal(medir({ area: "X", texto: "sin medidas" }, P, hab, dias3), null);
a = medir({ area: "Tremble", texto: "4 niveles", medidas: [{ clave: "nivel", meta: 2 }] }, P, hab, null); // falló la consulta de los días
assert.deepEqual([a.ms[0].n, a.listo], [null, false]);

// El id sale del nombre del campo aunque el periodo traiga otro o ninguno.
assert.equal(tuDia("2026-12-17", {}, { "sem-2026-12-14": { ...obj["sem-2026-12-14"], id: "otro" } }).semana.id, "sem-2026-12-14");
const { id: _sin, ...sinId } = obj["sem-2026-12-14"];
assert.equal(tuDia("2026-12-17", {}, { "sem-2026-12-14": sinId }).semana.id, "sem-2026-12-14");

console.log("test_dia OK");
