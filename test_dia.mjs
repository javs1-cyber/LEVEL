// Prueba de la lógica de «Tu día» (dia.js): node test_dia.mjs
import assert from "node:assert/strict";
import { tuDia, conectar, esDomingo, finDeMes, manana } from "./dia.js";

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

console.log("test_dia OK");
