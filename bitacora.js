// bitacora.js — Bitácora de LEVEL: check-in del día, libros, podcasts y roadmap del semestre.
// Módulo aparte para no tocar index.html. Se carga DESPUÉS del módulo principal:
//   <script type="module" src="./bitacora.js"></script>
// Los datos viven fuera de users/{uid} porque la app guarda ese doc completo y pisaría lo que escriba Claude:
//   users/{uid}/checkins/{AAAA-MM-DD} (incluye pasos/kcal/ejercicio/movilidad del reloj)   y   users/{uid}/bitacora/{objetivos|libros|podcasts|roadmap}
// Claude lee y escribe lo mismo con ~/.claude/skills/buenos-dias/nivel.py (mismas llaves que PREGUNTAS).
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, runTransaction, deleteField, collection, query, where, getDocs, documentId } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { manana, fechaDe, vigente as vigenteEn, tuDia, conectar, medir, avanceTxt, urlSegura, podcastsEscuchados, siguientePodcast, llaveObj, marcar } from "./dia.js"; // «Tu día»: users/{uid}/dias/{AAAA-MM-DD}

// num: se guarda el número de la opción (1 = la primera), para ver tendencias. multi: lista de textos.
// Sin lo que ya dice la app (18 dic): el sueño es el hábito «Dormir 8 horas» y los negocios, los objetivos que palomeas en
// «Tu día». Los check-ins viejos conservan sueno/negocios; ya no se preguntan.
const PREGUNTAS = [
  { k: "animo", q: "¿Cómo te sentiste hoy?", num: 1, ops: ["😞 Mal", "😕 Regular", "🙂 Bien", "😄 Muy bien", "🔥 Imparable"] },
  { k: "energia", q: "¿Cuánta energía tuviste?", num: 1, ops: ["Agotado", "Baja", "Normal", "Alta", "A tope"] },
  { k: "enfoque", q: "¿Cuánto tiempo estuviste enfocado?", num: 1, ops: ["Casi nada", "A ratos", "La mitad del día", "Casi todo el día"] },
  { k: "freno", q: "¿Qué te frenó más?", ops: ["Nada", "Cansancio", "Celular / redes", "Un imprevisto", "No sabía qué hacer", "El ánimo"] },
];
// Números del reloj Huawei: a mano o con el Atajo del iPhone (Salud → …/LEVEL/?pasos=8123&kcal=450). Enteros con tope.
// meta = la del día (17 dic 2026, plan de 4 días de gym + box); nivel.py tiene la misma lista para «buenas noches».
const RELOJ = [
  { k: "pasos", t: "Pasos", max: 100000, meta: 8000 },
  { k: "kcal", t: "Calorías activas", max: 10000, meta: 600 },
  { k: "ejercicio", t: "Min de ejercicio", max: 1440, meta: 60 },
  { k: "movilidad", t: "Min de movilidad", max: 1440, meta: 10 },
];
const miles = n => n.toLocaleString("es-MX");
const cumple = (c, r) => (entero(c?.[r.k], r.max) ?? -1) >= r.meta;
// El Atajo puede mandar «452.6» o «8,123»: se quitan comas de miles y se redondea.
const entero = (v, max) => { const s = String(v ?? "").trim().replace(/,(?=\d{3}(\D|$))/g, ""), n = Math.round(Number(s)); return s && Number.isFinite(n) && n >= 0 && n <= max ? Math.abs(n) : null; };
const ROT = [
  { r: "A", area: "Negocios", pod: "My First Million" },
  { r: "B", area: "Creadores", pod: "The Colin and Samir Show" },
  { r: "C", area: "IA", pod: "The AI Daily Brief" },
];
const TABS = [["hoy", "Check-in"], ["libros", "Libros"], ["podcasts", "Podcasts"], ["roadmap", "Roadmap"]]; // la semana y el mes viven en «Tu día»

let db, uid = null, tab = "hoy", dia = 0, cache = {}, borrar = null, vuelta = 0, filaObj = Promise.resolve(), pendientes = 0;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fecha = (off = 0) => { const d = new Date(); d.setDate(d.getDate() - off); return d.toLocaleDateString("en-CA"); };
const dias = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const corta = f => new Date(f + "T12:00").toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
const id = () => Date.now().toString(36);

const ref = name => name === "checkin" ? doc(db, "users", uid, "checkins", fecha(dia)) : doc(db, "users", uid, "bitacora", name);
async function leer(name) {
  const v = vuelta, s = await getDoc(ref(name)), d = s.exists() ? s.data() : {};
  if (v === vuelta) cache[name] = d; // una carga que ya se descartó no toca lo que usan los botones en pantalla
  return d;
}
async function cambiar(name, fn, r = ref(name)) { // leer-modificar-escribir en transacción: Claude puede escribir el mismo doc
  await runTransaction(db, async t => {
    const s = await t.get(r);
    const d = s.exists() ? s.data() : {};
    fn(d);
    t.set(r, d);
    cache[name] = d;
  });
}

// ── Hoy ──
async function vistaHoy(el) {
  const c = await leer("checkin");
  el.innerHTML = `
    <div class="bt-row bt-dias">${["Hoy", "Ayer"].map((t, i) => `<button class="bt-chip${dia === i ? " on" : ""}" data-dia="${i}">${t} · ${corta(fecha(i))}</button>`).join("")}</div>
    ${c.hora ? `<p class="bt-sub">Ya contestado (${c.fuente === "claude" ? "con Claude" : "en la app"}). Puedes cambiarlo.</p>` : ""}
    <form id="btCheck">
      ${PREGUNTAS.map(p => `<fieldset class="bt-panel"><legend>${p.q}</legend><div class="bt-ops">${p.ops.map((o, i) => {
        const on = p.multi ? (c[p.k] || []).includes(o) : p.num ? c[p.k] === i + 1 : c[p.k] === o;
        return `<label class="bt-op"><input type="${p.multi ? "checkbox" : "radio"}" name="${p.k}" value="${p.num ? i + 1 : esc(o)}"${on ? " checked" : ""}><span>${esc(o)}</span></label>`;
      }).join("")}</div></fieldset>`).join("")}
      <fieldset class="bt-panel"><legend>Del reloj</legend><div class="bt-nums">${RELOJ.map(r =>
        `<label><span class="bt-sub">${r.t} · meta ${miles(r.meta)}${cumple(c, r) ? " ✓" : ""}</span><input type="number" inputmode="numeric" min="0" max="${r.max}" step="1" name="${r.k}" value="${entero(c[r.k], r.max) ?? ""}"></label>`).join("")}</div></fieldset>
      <label class="bt-panel bt-field"><span class="bt-legend">Lo mejor del día (opcional)</span><input name="mejor" maxlength="200" value="${esc(c.mejor)}"></label>
      <button class="bt-cta" type="submit">Guardar mi día</button>
    </form>`;
}
async function guardarHoy(form) {
  const f = new FormData(form), d = { fuente: "app", hora: new Date().toISOString(), mejor: f.get("mejor").trim() };
  for (const p of PREGUNTAS) {
    if (p.multi) d[p.k] = f.getAll(p.k);
    else if (f.get(p.k)) d[p.k] = p.num ? Number(f.get(p.k)) : f.get(p.k);
  }
  for (const r of RELOJ) { // solo lo que se tocó (el Atajo pudo guardar números nuevos con el formulario abierto); vaciarlo lo borra
    const el = form.elements[r.k], n = entero(el.value, r.max);
    if (el.value === el.defaultValue) continue;
    if (n !== null) d[r.k] = n; else if (!el.value.trim()) d[r.k] = deleteField();
  }
  await setDoc(ref("checkin"), d, { merge: true });
  aviso("Día guardado ✓");
}
// El Atajo abre la app con ?pasos=…&kcal=…: con tu OK se guarda en el check-in de HOY (solo esos números).
// Pregunta antes porque cualquiera puede armar ese link. La URL se limpia ANTES de preguntar: un segundo aviso de sesión no repite.
async function importarReloj() {
  const q = new URLSearchParams(location.search), d = {};
  for (const r of RELOJ) { const n = entero(q.get(r.k), r.max); if (n !== null) d[r.k] = n; }
  if (!RELOJ.some(r => q.has(r.k))) return;
  RELOJ.forEach(r => q.delete(r.k));
  const resto = q.toString();
  history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
  const txt = RELOJ.filter(r => r.k in d).map(r => `${d[r.k]} ${r.t.toLowerCase()}`).join(" · ");
  if (!txt || !confirm(`¿Guardar en tu día de hoy los números del reloj?\n${txt}`)) return;
  try { await setDoc(doc(db, "users", uid, "checkins", fecha()), d, { merge: true }); }
  catch { return aviso("No se pudo guardar el reloj. Vuelve a abrir el Atajo."); }
  aviso("Reloj guardado ✓ " + txt);
}

// ── Libros ──
const ESTADOS = { leyendo: "Leyendo", cola: "En cola", terminado: "Terminados" };
async function vistaLibros(el) {
  const items = (await leer("libros")).items || [];
  el.innerHTML = `
    <form id="btLibro" class="bt-panel bt-form">
      <span class="bt-legend">Agregar libro</span>
      <input name="titulo" placeholder="Título" required maxlength="120">
      <input name="autor" placeholder="Autor (opcional)" maxlength="80">
      <button class="bt-cta" type="submit">Agregar</button>
    </form>
    ${Object.entries(ESTADOS).map(([e, t]) => {
      const l = items.filter(x => x.estado === e);
      return l.length ? `<h3 class="bt-plate">${t} · ${l.length}</h3>` + l.map(x => `
        <div class="bt-panel bt-item">
          <div><b>${esc(x.titulo)}</b>${x.autor ? ` <span class="bt-sub">· ${esc(x.autor)}</span>` : ""}
            ${x.fin ? `<div class="bt-sub">Terminado el ${corta(x.fin)}</div>` : x.inicio ? `<div class="bt-sub">Desde el ${corta(x.inicio)}</div>` : ""}
            ${x.idea ? `<div class="bt-idea">💡 ${esc(x.idea)}</div>` : ""}</div>
          <div class="bt-acts">
            ${e === "cola" ? `<button data-libro="empezar" data-id="${x.id}">Empezar</button>` : ""}
            ${e === "leyendo" ? `<button data-libro="terminar" data-id="${x.id}">Terminar</button>` : ""}
            <button data-libro="quitar" data-id="${x.id}">${borrar === x.id ? "¿Seguro?" : "Quitar"}</button>
          </div>
          ${e === "leyendo" ? `<form class="bt-fin hidden" data-fin="${x.id}"><input name="idea" placeholder="La idea que te quedas" required maxlength="200"><button class="bt-cta">Guardar</button></form>` : ""}
        </div>`).join("") : "";
    }).join("") || `<p class="bt-sub">Todavía no hay libros. Agrega el que estás leyendo.</p>`}`;
}

// ── Podcasts ──
function turno(items) {
  const ult = items.find(x => x.rot && x.rot !== "-");
  const sig = ROT[ult ? (ROT.findIndex(x => x.r === ult.rot) + 1) % ROT.length : 0];
  const cuando = !items.length || dias(items[0].fecha, fecha()) >= 2 ? "hoy" : corta(fecha(-(2 - dias(items[0].fecha, fecha()))));
  return { sig, cuando };
}
async function vistaPodcasts(el) {
  const [pod, obj] = await Promise.all([leer("podcasts"), leer("objetivos")]);
  const items = pod.items || [], { sig, cuando } = turno(items);
  // Los podcasts de la semana (links que manda Javier) van primero: registrarlos con «obj» los cuenta una vez aunque también se palomeen.
  const sem = vigenteEn(obj, "semana", fecha()), deSem = (sem?.items || []).filter(x => x.area === "Podcast"), toca = siguientePodcast(sem, items);
  el.innerHTML = `
    ${toca ? `<div class="bt-panel bt-turno"><span class="bt-legend">Esta semana</span><b>${esc(toca.texto)}</b>${escuchar(toca)}</div>`
      : `<div class="bt-panel bt-turno"><span class="bt-legend">Te toca ${cuando === "hoy" ? "hoy" : "el " + cuando}</span>
      <b>${sig.r} · ${sig.area}</b><span class="bt-sub">${sig.pod}</span></div>`}
    <form id="btPod" class="bt-panel bt-form">
      <span class="bt-legend">Registrar uno que escuchaste</span>
      <select name="rot">${deSem.map(x => `<option value="o:${esc(llaveObj(sem.id, x))}"${x === toca ? " selected" : ""}>Esta semana · ${esc(x.texto)}</option>`).join("")}${ROT.map(x => `<option value="${x.r}"${!toca && x.r === sig.r ? " selected" : ""}>${x.r} · ${x.area} — ${x.pod}</option>`).join("")}<option value="-">Otro</option></select>
      <input name="podcast" placeholder="Podcast (si es otro)" maxlength="80">
      <input name="episodio" placeholder="${deSem.length ? "Episodio (no hace falta si es de esta semana)" : "Episodio"}" maxlength="160">
      <input name="idea" placeholder="Una idea que vas a aplicar" maxlength="200">
      <button class="bt-cta" type="submit">Guardar</button>
    </form>
    ${items.length ? `<h3 class="bt-plate">Escuchados · ${items.length}</h3>` : ""}
    ${items.slice(0, 20).map(x => `<div class="bt-panel bt-item"><div><b>${esc(x.episodio)}</b>
      <div class="bt-sub">${corta(x.fecha)} · ${esc(x.rot !== "-" ? x.rot + " · " : "")}${esc(x.podcast)}</div>
      ${x.idea ? `<div class="bt-idea">💡 ${esc(x.idea)}</div>` : ""}</div></div>`).join("")}`;
}

// ── Objetivos ──
// users/{uid}/bitacora/objetivos: un campo por periodo («sem-AAAA-MM-DD» o «mes-AAAA-MM») = {id, tipo, desde, hasta, reto?, items: [{area, texto, done}]}.
// Un campo por periodo para que Claude cargue semanas futuras sin pisar las casillas de la actual. La vista elige el periodo de hoy.
// ── Roadmap ──
async function vistaRoadmap(el) {
  const [r, lib, pod, obj] = await Promise.all([leer("roadmap"), leer("libros"), leer("podcasts"), leer("objetivos")]);
  if (!r.metas) { el.innerHTML = `<p class="bt-sub">Todavía no hay roadmap del semestre. Claude lo carga en «buenas noches».</p>`; return; }
  const hoy = fecha(), total = dias(r.desde, r.hasta) || 1, pasa = Math.min(1, Math.max(0, dias(r.desde, hoy) / total));
  const auto = { libros: (lib.items || []).filter(x => x.estado === "terminado" && x.fin >= r.desde).length,
                 podcasts: podcastsEscuchados(obj, pod.items, r.desde, r.hasta) };
  el.innerHTML = `
    <div class="bt-panel"><span class="bt-legend">${esc(r.fase)} · ${corta(r.desde)} → ${corta(r.hasta)}</span>
      <div class="bt-bar"><i style="width:${pasa * 100}%"></i></div><span class="bt-sub">Va el ${Math.round(pasa * 100)} % del semestre · faltan ${Math.max(0, dias(hoy, r.hasta))} días</span></div>
    <h3 class="bt-plate">Metas</h3>
    ${r.metas.map(m => {
      const act = m.auto ? auto[m.auto] ?? 0 : Number(m.actual) || 0, p = Math.min(1, act / (m.meta || 1));
      const atras = pasa - p > 0.1 && !m.fecha; // margen de 10 puntos para no alarmar al inicio
      return `<div class="bt-panel bt-meta${p >= 1 ? " done" : ""}">
        <div class="bt-mh"><span>${esc(m.emoji || "")} ${esc(m.texto)}</span>
          ${m.auto ? `<b>${act}/${m.meta}</b>` : `<button data-meta="${m.id}" aria-label="Actualizar ${esc(m.texto)}">${act}/${m.meta} ${esc(m.unidad || "")}</button>`}</div>
        <div class="bt-bar"><i style="width:${p * 100}%"></i><s style="left:${pasa * 100}%" title="Dónde deberías ir"></s></div>
        ${m.fecha ? `<span class="bt-sub">Para el ${corta(m.fecha)}</span>` : atras ? `<span class="bt-sub bt-warn">Vas abajo del ritmo del semestre</span>` : ""}
      </div>`;
    }).join("")}
    ${(r.hitos || []).length ? `<h3 class="bt-plate">Hitos</h3>` + [...r.hitos].sort((a, b) => a.fecha < b.fecha ? -1 : 1).map(h => `
      <label class="bt-panel bt-hito${h.done ? " done" : ""}${!h.done && h.fecha < hoy ? " late" : ""}">
        <input type="checkbox" data-hito="${esc(h.fecha + "|" + h.texto)}"${h.done ? " checked" : ""}>
        <span><span class="bt-sub">${corta(h.fecha)}</span> ${esc(h.texto)}</span></label>`).join("") : ""}`;
}

// ── Pantalla ──
const VISTAS = { hoy: vistaHoy, libros: vistaLibros, podcasts: vistaPodcasts, roadmap: vistaRoadmap };
async function pintar() {
  $("#btTabs").innerHTML = TABS.map(([k, t]) => `<button class="bt-chip${tab === k ? " on" : ""}" data-tab="${k}" aria-pressed="${tab === k}">${t}</button>`).join("");
  // Se arma fuera de pantalla y solo se pone si nadie pidió otra vista mientras cargaba (otra pestaña, Hoy/Ayer):
  // una lectura lenta no tapa lo que el usuario ya está viendo o escribiendo.
  const yo = ++vuelta, el = document.createElement("div");
  try { await VISTAS[tab](el); }
  catch (e) {
    console.error("Bitácora", e);
    el.innerHTML = `<p class="bt-sub bt-warn">${e.code === "permission-denied" ? "Firestore no deja guardar la Bitácora todavía: faltan las reglas para users/{uid}/…" : "No se pudo cargar. Revisa tu conexión."}</p>`;
  }
  if (yo === vuelta) $("#btBody").replaceChildren(...el.childNodes);
}
function aviso(t) { const a = $("#btAviso"); a.textContent = t; a.classList.add("on"); setTimeout(() => a.classList.remove("on"), 1800); }
const abrir = () => { $("#bt").classList.remove("hidden"); document.body.style.overflow = "hidden"; pintar(); };
const cerrar = () => { $("#bt").classList.add("hidden"); if (!tdAbierto()) document.body.style.overflow = ""; };

// Los guardados de casillas van en fila, en el orden de los clics: así siempre gana el último, aunque la conexión sea lenta.
// Cuando ya no queda nada en fila se repinta «Tu día» con lo guardado (si falló, la casilla regresa), o solo su círculo
// si está cerrada. Devuelve si ESTE guardado salió bien.
async function enFila(fn, callado = false) { // callado: guardado de fondo que Javier no tocó (sin aviso si falla)
  pendientes++;
  let ok = true;
  await (filaObj = filaObj.then(async () => { try { await fn(); } catch (err) { ok = false; console.error("Bitácora", err); if (!callado) aviso("No se pudo guardar"); } }));
  if (!--pendientes) {
    if (uid) refrescarTd();
  }
  return ok;
}
function marcarObjetivo(b) {
  // Se busca por área y texto, no por posición: Claude puede reescribir la lista mientras la pestaña está abierta.
  // La referencia se fija al hacer clic (es de esta cuenta), y el clic cancela cualquier repintado de «Tu día» que siga cargando.
  const [pid, area, ...t] = b.dataset.obj.split("|"), texto = t.join("|"), done = b.checked, r = ref("objetivos");
  tdVuelta++;
  return enFila(async () => {
    let hallado = false;
    await cambiar("objetivos", d => { const x = (d[pid]?.items || []).find(x => x.area === area && x.texto === texto); if (x) { marcar(x, done, fecha()); hallado = true; } }, r); // hecho: el roadmap cuenta podcasts por esa fecha
    if (!hallado) aviso("Ese objetivo cambió: aquí está la lista nueva");
  });
}

async function onClick(e) {
  const b = e.target.closest("button, input[data-hito]"); if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; borrar = null; return pintar(); }
  if (b.dataset.dia) { dia = Number(b.dataset.dia); return pintar(); }
  if (b.dataset.libro) {
    const accion = b.dataset.libro, x = (cache.libros.items || []).find(i => i.id === b.dataset.id);
    if (accion === "terminar") return $(`[data-fin="${x.id}"]`).classList.toggle("hidden");
    if (accion === "quitar" && borrar !== x.id) { borrar = x.id; return pintar(); }
    await cambiar("libros", d => {
      d.items = d.items || [];
      if (accion === "quitar") d.items = d.items.filter(i => i.id !== x.id);
      else { const i = d.items.find(i => i.id === x.id); if (i) { i.estado = "leyendo"; i.inicio = fecha(); } }
    });
    borrar = null; return pintar();
  }
  if (b.dataset.meta) {
    const m = cache.roadmap.metas.find(m => m.id === b.dataset.meta);
    const v = prompt(`${m.texto}: ¿cuánto llevas? (meta ${m.meta} ${m.unidad || ""})`, m.actual ?? 0);
    if (v === null || isNaN(Number(v))) return;
    await cambiar("roadmap", d => { const t = d.metas.find(t => t.id === m.id); if (t) t.actual = Number(v); });
    return pintar();
  }
  if (b.dataset.hito) {
    const [f, ...t] = b.dataset.hito.split("|"), texto = t.join("|"), done = b.checked;
    await cambiar("roadmap", d => { const h = (d.hitos || []).find(h => h.fecha === f && h.texto === texto); if (h) h.done = done; });
    return pintar();
  }
}
async function onSubmit(e) {
  e.preventDefault();
  const f = e.target, v = n => (f.elements[n]?.value || "").trim();
  try {
    if (f.id === "btCheck") await guardarHoy(f);
    else if (f.id === "btLibro") await cambiar("libros", d => {
      d.items = d.items || [];
      const leyendo = d.items.some(i => i.estado === "leyendo");
      d.items.unshift({ id: id(), titulo: v("titulo"), autor: v("autor"), estado: leyendo ? "cola" : "leyendo", ...(leyendo ? {} : { inicio: fecha() }) });
    });
    else if (f.dataset.fin) await cambiar("libros", d => {
      const i = (d.items || []).find(i => i.id === f.dataset.fin);
      if (i) Object.assign(i, { estado: "terminado", fin: fecha(), idea: v("idea") });
    });
    else if (f.id === "btPod") {
      const o = v("rot").startsWith("o:") ? v("rot").slice(2) : ""; // o = periodo|área|texto del podcast de la semana
      if (!o && !v("episodio")) return aviso("Escribe qué episodio escuchaste");
      await cambiar("podcasts", d => {
        const r = ROT.find(x => x.r === v("rot"));
        (d.items = d.items || []).unshift({ id: id(), fecha: fecha(), rot: o ? "-" : v("rot"), podcast: o ? "Esta semana" : v("podcast") || r?.pod || "Otro",
          episodio: v("episodio") || o.split("|").slice(2).join("|"), idea: v("idea"), ...(o ? { obj: o } : {}) });
      });
    }
    if (f.id !== "btCheck") aviso("Guardado ✓");
    pintar();
  } catch (err) { console.error("Bitácora", err); aviso(err.code === "permission-denied" ? "Faltan las reglas de Firestore" : "No se pudo guardar"); }
}

// ── Tu día ──
// Ventana con los objetivos de hoy (los de «buenas noches» + los que agregaste ayer), tus hábitos, la semana en domingo,
// el mes en su último día y «Para mañana». Sale sola cada vez que abres la app mientras falte algún objetivo por marcar,
// y el círculo de abajo a la izquierda la abre y la cierra cuando quieras.
const refDia = f => doc(db, "users", uid, "dias", f);
let td = null, tdVuelta = 0, ocultaDesde = 0, tdBorrar = null;
// Casillas cuyo guardado sigue en fila (se respetan al repintar, p. ej. al tocar un hábito) y objetivos para mañana
// que no se pudieron guardar (se quedan visibles con «Reintentar» aunque ya estés escribiendo otro).
let tdMarcas = {}, tdFallidos = [];
// Un guardado que falló (p. ej. sin señal): la casilla regresa a lo que hay en la base aunque no se pueda recargar.
const soltarMarca = (k, v) => { if (tdMarcas[k] === v) { delete tdMarcas[k]; pintarTd(); } }; // si ya hubo otro toque, manda ese
// Si la ventana quedó abierta de un día a otro, nada se escribe con las fechas viejas: se recarga el día nuevo.
const otroDia = () => { if (td.f === fecha()) return false; tdBorrar = null; aviso("Ya es otro día: aquí está tu día nuevo"); refrescarTd(); return true; };
const tdAbierto = () => !$("#td").classList.contains("hidden");
async function cargarDia() {
  const f = fecha(), m = manana(f), lee = async r => { const s = await getDoc(r); return s.exists() ? s.data() : {}; };
  const [dia, diaM, obj] = await Promise.all([lee(refDia(f)), lee(refDia(m)), lee(ref("objetivos"))]);
  const t = tuDia(f, dia, obj), ps = [t.semana, t.mesV].filter(Boolean);
  const rango = ps.length ? await diasEntre(ps.map(p => p.desde).sort()[0], ps.map(p => p.hasta).sort().reverse()[0]) : {};
  return { f, m, dia, diaM, rango, obj, semM: vigenteEn(obj, "semana", m), ...t };
}
// Los objetivos del día de todo el periodo (semana y mes), para contar las medidas con clave. Una sola consulta.
// Si la consulta falla, «Tu día» carga igual; las medidas con clave quedan en «…» (null) y no se guardan.
async function diasEntre(desde, hasta) {
  try {
    const s = await getDocs(query(collection(db, "users", uid, "dias"), where(documentId(), ">=", desde), where(documentId(), "<=", hasta)));
    const o = {}; s.forEach(d => { const x = d.data(); o[d.id] = [...(x.claude || []), ...(x.yo || [])]; });
    return o;
  } catch (err) { console.error("Tu día: días del periodo", err); return null; }
}
// Lo de hoy con lo que acabas de palomear aunque siga guardándose.
const conMarca = (k, x) => k in tdMarcas ? { ...x, done: tdMarcas[k] } : x;
const hoyMarcados = () => td.items.map(x => conMarca("d" + x.lista + "|" + (x.area || "") + "|" + x.texto, x));
const per = p => p && { ...p, items: (p.items || []).map(x => conMarca("o" + p.id + "|" + x.area + "|" + x.texto, x)) };
// Avance de los objetivos de la semana y del mes que tienen medidas: hábitos en vivo de index.html (los de hoy también)
// y objetivos del día del periodo. Llave = periodo|área|texto.
function avances(hoy) {
  const porDia = window.levelListo === uid && window.habitosPorDia ? window.habitosPorDia() : null, hab = porDia && {};
  if (porDia) for (const [k, l] of Object.entries(porDia)) hab[fechaDe(new Date(k))] = l;
  const dias = td.rango && { ...td.rango, [td.f]: hoy }, r = new Map();
  for (const p of [td.semana, td.mesV]) for (const x of p?.items || []) { const a = medir(x, p, hab, dias); if (a) r.set(p.id + "|" + x.area + "|" + x.texto, a); }
  return r;
}
// Lo medido se guarda en la base (done y avance) para que la Bitácora, «buenas noches» y nivel.py lo vean igual.
// Freno contra bucles: cada objetivo recuerda el último valor que se intentó guardar y no lo repite (si falló o no se
// encontró, no se reintenta en cada recarga; si el valor cambia, p. ej. al desmarcar, sí se guarda). Se limpia al
// cambiar de cuenta.
const ultimoIntento = new Map();
function sincronizar() {
  if (!td || td.f !== fecha() || pendientes) return;
  const av = avances(hoyMarcados()), cambios = [];
  for (const p of [td.semana, td.mesV]) for (const x of p?.items || []) {
    const a = av.get(p.id + "|" + x.area + "|" + x.texto);
    if (!a || a.ms.some(m => m.n === null)) continue;
    const avance = a.ms.map(m => m.n), done = x.manual ? !!x.done : a.listo;
    if (!!x.done === done && JSON.stringify(x.avance || []) === JSON.stringify(avance)) continue;
    const ik = p.id + "|" + x.area + "|" + x.texto, v = JSON.stringify([done, avance]);
    if (ultimoIntento.get(ik) === v) continue;
    ultimoIntento.set(ik, v); cambios.push({ pid: p.id, area: x.area, texto: x.texto, done, avance });
  }
  if (!cambios.length) return;
  const r = ref("objetivos");
  enFila(() => cambiar("objetivos", d => { for (const c of cambios) // todos los que coincidan (dos iguales se quedan iguales)
    for (const x of (d[c.pid]?.items || []).filter(x => x.area === c.area && x.texto === c.texto)) { if (!x.manual) marcar(x, c.done, fecha()); x.avance = c.avance; }
  }, r), true);
}

// ── Contratos (sección Contratos de index.html) ──
// Los objetivos de la semana y del mes son los contratos del plan 2030: nombre de misión, en qué consiste (mision),
// XP, a qué meta lleva (rumbo) y categoría (cat). Se palomean aquí o en «Tu día» (o solos, si se miden).
const diaAntes = f => { const d = new Date(f + "T12:00"); d.setDate(d.getDate() - 1); return fechaDe(d); };
function pintarContratos() {
  const el = document.getElementById("mlogCards");
  if (!el || !uid || window.levelListo !== uid) return;
  if (!td) { el.innerHTML = `<div class="mlog-empty"><div class="mlog-empty-sub">Cargando tus contratos…</div></div>`; return; }
  const av = avances(hoyMarcados());
  const card = (p, x, tipo) => {
    const a = av.get(p.id + "|" + x.area + "|" + x.texto), auto = a && !x.manual, done = auto ? a.listo : !!x.done;
    const pct = a ? a.ms.reduce((s, m) => s + Math.min(1, (m.n || 0) / m.meta), 0) / a.ms.length : done ? 1 : 0;
    const data = `data-obj="${esc(p.id + "|" + x.area + "|" + x.texto)}"`;
    return `<div class="mlog-card${done ? " done" : ""}">
      <div class="mlog-card-header"><span class="lbl mlog-card-type">Contrato ${tipo} · ${esc(x.area)}</span><span class="mlog-card-timer">${done ? "Cumplido" : "vence " + corta(p.hasta)}</span></div>
      <div class="mlog-active-name">${esc(x.nombre || x.texto)}</div>
      ${x.mision ? `<p class="ct-mision">${esc(x.mision)}</p>` : ""}${escuchar(x)}
      ${x.nombre ? `<div class="ct-dato">Objetivo: ${esc(x.texto)}</div>` : ""}
      ${a ? `<div class="mlog-progress-bar ct-barra"><div class="mlog-progress-fill" style="width:${Math.round(pct * 100)}%"></div></div><div class="ct-dato">Avance: ${esc(avanceTxt(a))}</div>` : ""}
      <div class="mlog-active-meta">${Number(x.xp) > 0 ? `<span class="mlog-xp-chip">${done ? "" : "+"}${Number(x.xp)} XP${done ? " ganados" : ""}</span>` : ""}${x.rumbo ? `<span class="ct-rumbo">→ ${esc(x.rumbo)}</span>` : ""}</div>
      ${auto ? `<div class="ct-dato">${done ? "✓ Cumplido" : "Se cumple solo al llegar a la meta"}</div>`
        : `<label class="ct-check"><input type="checkbox" ${data}${done ? " checked" : ""}><span>${done ? "Cumplido" : "Marcar como cumplido"}</span></label>`}
    </div>`;
  };
  const sec = (titulo, p, tipo) => {
    const ps = per(p), n = ps?.items?.length || 0, hechos = ps ? ps.items.filter(x => { const a = av.get(ps.id + "|" + x.area + "|" + x.texto); return a && !x.manual ? a.listo : x.done; }).length : 0;
    return `<div class="mlog-sub"><span class="lbl">${titulo}${ps ? ` · ${hechos}/${n} · ${corta(ps.desde)} → ${corta(ps.hasta)}` : ""}</span></div>`
      + (ps ? ps.items.map(x => card(ps, x, tipo)).join("") : `<div class="mlog-empty"><div class="mlog-empty-text">Sin contratos</div><div class="mlog-empty-sub">Claude los carga en la revisión del domingo.</div></div>`);
  };
  el.innerHTML = sec("Contratos de la semana", td.semana, "semanal") + `<div class="mlog-div"></div>` + sec("Contratos del mes", td.mesV, "mensual");
}
window.pintarContratos = pintarContratos;
// Paga (o quita, si se desmarca) el XP de cada contrato según lo GUARDADO (no lo que sigue en fila). index.html lleva la
// cuenta en S.contratosPagados para pagar una sola vez. Semana y mes vigentes, y los que acaban de cerrar (Claude los
// cierra al día siguiente). Solo pagan los que tienen xp.
function pagar() {
  if (!td || pendientes || window.levelListo !== uid || !window.pagarContrato) return;
  const ps = [td.semana, td.mesV, td.semana && vigenteEn(td.obj, "semana", diaAntes(td.semana.desde)), td.mesV && vigenteEn(td.obj, "mes", diaAntes(td.mesV.desde))];
  const nuevos = [];
  for (const p of ps.filter(Boolean)) {
    const con = (p.items || []).filter(x => Number(x.xp) > 0), hay = new Set(con.map(x => p.id + "|" + x.area + "|" + x.texto));
    // Un contrato pagado que Claude renombró o quitó devuelve su XP (el nuevo paga aparte): así nunca paga doble.
    for (const k of window.contratosDe?.(p.id + "|") || []) if (!hay.has(k)) window.pagarContrato(k, 0, "", false);
    for (const x of con) if (window.pagarContrato(p.id + "|" + x.area + "|" + x.texto, Number(x.xp), x.cat || "habilidades", !!x.done) && x.done) nuevos.push(x);
  }
  if (nuevos.length) aviso(nuevos.length === 1 ? `🏆 Contrato cumplido: ${nuevos[0].nombre || nuevos[0].texto} · +${nuevos[0].xp} XP`
    : `🏆 ${nuevos.length} contratos cumplidos · +${nuevos.reduce((s, x) => s + x.xp, 0)} XP`);
}
async function refrescarTd(abrirSiFalta = false) {
  const yo = ++tdVuelta, u = uid;
  let d;
  try { d = await cargarDia(); } catch (err) {
    console.error("Tu día", err);
    if (yo === tdVuelta && tdAbierto() && !td) $("#tdBody").innerHTML = `<p class="bt-sub bt-warn">No se pudo cargar. Revisa tu conexión y vuelve a tocar el círculo.</p>`;
    return;
  }
  if (yo !== tdVuelta || u !== uid) return; // un clic o un cambio de cuenta mientras cargaba: esta carga ya no vale
  td = d;
  if (!pendientes) tdMarcas = {}; // ya no queda nada en fila: lo de la base es lo bueno
  if (abrirSiFalta && td.faltan && !tdAbierto() && $("#bt").classList.contains("hidden")) abrirTd(); else pintarTd(); // no encima de la Bitácora
  sincronizar(); pagar();
}
function pintarFab() {
  const fab = $("#tdFab"), abierto = tdAbierto(), t = td || { hechos: 0, total: 0, faltan: 0 };
  const p = t.total ? t.hechos / t.total : 0, C = 2 * Math.PI * 25;
  fab.classList.toggle("tdf-pulso", !!t.faltan && !abierto);
  fab.setAttribute("aria-expanded", abierto);
  fab.setAttribute("aria-label", abierto ? "Cerrar Tu día" : `Tu día: ${t.hechos} de ${t.total} objetivos`);
  fab.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" class="tdf-fondo"/>
    <circle cx="30" cy="30" r="25" class="tdf-anillo" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/></svg>
    <b>${abierto ? "✕" : t.total ? `${t.hechos}/${t.total}` : "Hoy"}</b>`;
}
// nota = a qué se conecta (la semana de un objetivo de hoy, el mes de uno de la semana): no se tacha al marcarlo.
// Un link dentro del <label> no palomea la casilla al tocarlo (contenido interactivo).
function escuchar(x) { return urlSegura(x.url) ? ` <a class="td-link" href="${esc(x.url)}" target="_blank" rel="noopener">▶ Escuchar</a>` : ""; }
const casilla = (data, x, etiqueta, nota) => `<label class="bt-panel bt-hito${x.done ? " done" : ""}">
  <input type="checkbox" ${data}${x.done ? " checked" : ""}><span>${etiqueta ? `<span class="bt-sub">${esc(etiqueta)}</span> ` : ""}${esc(x.texto)}${escuchar(x)}${[nota].flat().filter(Boolean).map(n => `<span class="bt-sub td-nota">${esc(n)}</span>`).join("")}</span></label>`;
function pintarTd() {
  pintarFab(); pintarContratos();
  if (!tdAbierto()) return;
  const el = $("#tdBody");
  if (!td) { el.innerHTML = `<p class="bt-sub">Cargando…</p>`; return; }
  const yoM = td.diaM.yo || [];
  const items = hoyMarcados(), hechos = items.filter(x => x.done).length, av = avances(items);
  const semana = per(td.semana), mesP = per(td.mesV), { grupos, sueltos } = conectar(items, semana, mesP);
  const semN = semana?.items?.length || 0;
  // Dos apartados: HOY (cada uno dice a qué objetivo de la semana ayuda) y SEMANA (cada uno dice su objetivo del mes).
  // El mes es contexto (el plan de vida); su último día sale su propio apartado para marcarlo.
  // Lo que tiene medidas se marca solo (casilla bloqueada) y enseña su avance, p. ej. «Meditar 3/7»; con `manual`, solo el avance.
  const dobj = x => `data-dobj="${esc(x.lista + "|" + (x.area || "") + "|" + x.texto)}"`;
  const avDe = (p, x) => av.get(p.id + "|" + x.area + "|" + x.texto);
  const oobj = (p, x) => { const a = avDe(p, x); return `data-obj="${esc(p.id + "|" + x.area + "|" + x.texto)}"` + (a && !x.manual ? ` disabled title="Se marca solo al llegar a la meta"` : ""); };
  const conAv = (p, x) => { const a = avDe(p, x); return a && !x.manual ? { ...x, done: a.listo } : x; };
  const deMesTxt = x => { const a = avDe(mesP, x); return x.texto + (a ? ` (${avanceTxt(a)})` : ""); };
  const textos = l => [...new Set(l.map(x => x.texto))].join(" · "), grupoDe = x => grupos.find(g => g.sem.includes(x) || g.hoy.includes(x));
  const deHoy = x => { const g = grupoDe(x), et = x.lista === "yo" ? "Tuyo" + (x.area ? " · " + x.area : "") : x.area;
    return casilla(dobj(x), x, et, !g ? "" : g.sem.length ? "↳ Semana: " + textos(g.sem) : "↳ Mes: " + g.mes.map(deMesTxt).join(" · ")); };
  const hoyL = [...grupos.flatMap(g => g.hoy), ...sueltos], soloMes = grupos.filter(g => !g.sem.length && g.mes.length);
  const mesN = mesP?.items?.length || 0, mesH = mesP ? mesP.items.filter(x => conAv(mesP, x).done).length : 0;
  const semHv = semana ? semana.items.filter(x => conAv(semana, x).done).length : 0;
  // «Para mañana» se liga a un objetivo de la semana: guarda su área y, si se mide con objetivos del día, su clave.
  const opcM = (td.semM?.items || []).map(x => ({ v: x.area + "|" + (x.medidas?.find(m => m.clave)?.clave || ""), t: x.area + " · " + x.texto }));
  // Se repinta entera: se guardan lo que llevaba escrito para mañana (texto y área) y el foco (VoiceOver / teclado), y se reponen después.
  const borrador = $("#tdMan input", el)?.value || "", areaB = $("#tdMan select", el)?.value || "";
  const a = el.contains(document.activeElement) ? document.activeElement : null;
  const k = a && (["texto", "area"].includes(a.name) ? a.name : ["dobj", "obj", "quitar", "reintentar"].find(k => a.dataset[k] !== undefined)), v = k && a.dataset[k];
  el.innerHTML = `
    <p class="bt-sub" style="margin:-4px 0 12px">${corta(td.f)}</p>
    ${td.dia.principal ? `<div class="bt-panel"><span class="bt-legend">🎯 Lo principal</span><b>${esc(td.dia.principal)}</b>
      ${td.dia.primera ? `<div class="bt-sub">Primera acción: ${esc(td.dia.primera)}</div>` : ""}</div>` : ""}
    <h3 class="bt-plate">Hoy · ${hechos}/${td.total}</h3>
    ${hoyL.map(deHoy).join("") || `<p class="bt-sub">Hoy todavía no hay objetivos. Los planeamos en «buenas noches» o aquí con Claude, y abajo puedes agregar los tuyos para mañana.</p>`}
    <h3 class="bt-plate">Semana · ${semHv}/${semN}</h3>
    ${semana ? `<p class="bt-sub" style="margin:-4px 0 8px">${corta(semana.desde)} → ${corta(semana.hasta)}</p>
      ${semana.items.map(x => { const g = grupoDe(x), a = avDe(semana, x);
        return casilla(oobj(semana, x), conAv(semana, x), x.area, [x.nombre && `Contrato: ${x.nombre}${Number(x.xp) > 0 ? ` · +${Number(x.xp)} XP` : ""}`, a && "Avance: " + avanceTxt(a), !td.mes && g.mes.length && "Mes: " + g.mes.map(deMesTxt).join(" · ")]); }).join("")}`
      : `<p class="bt-sub">No hay objetivos de esta semana. Los cargamos en la revisión del domingo.</p>`}
    ${!td.mes && soloMes.length ? `<div class="bt-panel"><span class="bt-legend">Del mes, sin objetivo esta semana</span>
      ${soloMes.map(g => `<div class="bt-sub"><b>${esc(g.area)}</b> · ${esc(g.mes.map(deMesTxt).join(" · "))}</div>`).join("")}</div>` : ""}
    ${td.mes ? `<h3 class="bt-plate">Mes · ${mesH}/${mesN}</h3>${mesP.items.map(x => { const a = avDe(mesP, x); return casilla(oobj(mesP, x), conAv(mesP, x), x.area, a && "Avance: " + avanceTxt(a)); }).join("")}` : ""}
    <h3 class="bt-plate">Para mañana</h3>
    <form id="tdMan" class="bt-panel bt-form"><span class="bt-legend">${corta(td.m)} · se suma a lo que planeemos en «buenas noches»</span>
      <input name="texto" placeholder="Ej. Llamar a Rubens" required maxlength="120">
      ${opcM.length ? `<select name="area" aria-label="A qué objetivo de la semana ayuda"><option value="">Sin objetivo de la semana</option>${opcM.map(o => `<option value="${esc(o.v)}">${esc(o.t.length > 60 ? o.t.slice(0, 59) + "…" : o.t)}</option>`).join("")}</select>` : ""}
      <button class="bt-cta" type="submit">Agregar</button></form>
    ${tdFallidos.map(x => `<div class="bt-panel bt-item"><div><span class="bt-sub bt-warn">No se guardó</span> ${esc(x.texto)}</div><div class="bt-acts"><button type="button" data-reintentar="${esc(x.texto)}">Reintentar</button></div></div>`).join("")}
    ${yoM.map(x => `<div class="bt-panel bt-item"><div>${x.area ? `<span class="bt-sub">${esc(x.area)}</span> ` : ""}${esc(x.texto)}</div><div class="bt-acts"><button type="button" data-quitar="${esc(x.texto)}">${tdBorrar === x.texto ? "¿Seguro?" : "Quitar"}</button></div></div>`).join("")}
    <button class="bt-cta" type="button" data-cerrar style="margin-top:16px">Empezar el día</button>`;
  if (borrador) $("#tdMan input", el).value = borrador;
  if (areaB && $("#tdMan select", el)) $("#tdMan select", el).value = areaB;
  if (k) (["texto", "area"].includes(k) ? $(`#tdMan [name=${k}]`, el) : [...el.querySelectorAll(`[data-${k}]`)].find(e => e.dataset[k] === v))?.focus({ preventScroll: true });
}
function abrirTd() {
  $("#td").classList.remove("hidden"); document.body.style.overflow = "hidden";
  pintarTd(); $("#td .td-wrap").focus({ preventScroll: true });
}
function cerrarTd() {
  if (!tdAbierto()) return;
  $("#td").classList.add("hidden"); if ($("#bt").classList.contains("hidden")) document.body.style.overflow = "";
  pintarFab(); $("#tdFab").focus({ preventScroll: true });
  dispatchEvent(new Event("td:cerrado")); // index.html retoma un gesto que esperaba (la subida de nivel)
}
async function onClickTd(e) {
  const b = e.target.closest("button, input[data-obj], input[data-dobj]"); if (!b) return;
  if (b.dataset.cerrar !== undefined) return cerrarTd();
  if (!td || otroDia()) return; // antes de guardar cualquier casilla: con el día viejo, la semana o el mes serían los de antes
  if (b.dataset.reintentar) { const x = tdFallidos.find(x => x.texto === b.dataset.reintentar); if (!x) return; tdFallidos = tdFallidos.filter(y => y !== x); pintarTd(); return guardarManana(x.texto, x.area, x.clave); }
  if (b.dataset.obj) { const k = "o" + b.dataset.obj, v = b.checked; tdMarcas[k] = v; return marcarObjetivo(b).then(ok => ok || soltarMarca(k, v)); }
  const f = td.f, m = td.m;
  if (b.dataset.dobj) {
    // Por lista, área y texto: Claude puede repetir un texto en dos negocios.
    const [lista, area, ...t] = b.dataset.dobj.split("|"), texto = t.join("|"), done = b.checked, r = refDia(f);
    tdMarcas["d" + b.dataset.dobj] = done;
    tdVuelta++;
    let hallado = false;
    const ok = await enFila(() => cambiar("dia", d => { const x = (d[lista] || []).find(x => (x.area || "") === area && x.texto === texto); if (x) { x.done = done; hallado = true; } }, r));
    if (!ok) return soltarMarca("d" + b.dataset.dobj, done);
    if (!hallado) aviso("Ese objetivo cambió: aquí está la lista nueva");
    return;
  }
  if (b.dataset.quitar) {
    const texto = b.dataset.quitar, r = refDia(m);
    if (tdBorrar !== texto) { tdBorrar = texto; return pintarTd(); } // primer toque: «¿Seguro?»; el segundo borra
    tdBorrar = null;
    tdVuelta++;
    return enFila(() => cambiar("diaM", d => { d.yo = (d.yo || []).filter(x => x.texto !== texto); }, r));
  }
}
async function onSubmitTd(e) {
  e.preventDefault();
  if (!td || otroDia()) return; // lo escrito se queda en el campo para el «mañana» nuevo
  const f = e.target, texto = (f.elements.texto?.value || "").trim(), [area = "", clave = ""] = (f.elements.area?.value || "").split("|");
  if (!texto) return;
  f.elements.texto.value = ""; if (f.elements.area) f.elements.area.value = ""; // antes del repintado, que repone lo que haya escrito
  guardarManana(texto, area, clave);
}
// area/clave = a qué objetivo de la semana ayuda (así se conecta y, si se mide con objetivos del día, suma); vacía = suelto.
async function guardarManana(texto, area = "", clave = "") {
  const r = refDia(td.m), u = uid;
  tdVuelta++;
  const ok = await enFila(() => cambiar("diaM", d => { d.yo = d.yo || []; if (!d.yo.some(x => x.texto === texto)) d.yo.push({ texto, ...(area && { area }), ...(clave && { clave }), done: false }); }, r));
  if (u !== uid) return; // cambió la cuenta mientras guardaba: nada de esta sesión se muestra en la otra
  if (ok) return aviso("Agregado para mañana ✓");
  const i = $("#tdMan input"), sel = $("#tdMan select");
  if (i && !i.value) { i.value = texto; if (sel) sel.value = area + "|" + clave; } // el campo está libre: regresa ahí para reintentar
  else { tdFallidos.push({ texto, area, clave }); pintarTd(); }                     // ya escribías otro: se queda abajo con «Reintentar»
}

function montar() {
  document.head.insertAdjacentHTML("beforeend", `<style>
#bt,#btFab{--b-night:var(--bg,#1d1d25);--b-panel:var(--panel,#201e2a);--b-panel2:var(--panel-2,#2a2737);--b-ink:var(--bg-deep,#15151b);
  --b-gilt:var(--neon,#9d6bff);--b-text:var(--text,#f1eefa);--b-dust:var(--dust,#a7a2bb);--b-acc:var(--neon,#9d6bff);--b-ok:var(--neon-hi,#d3bcff)}
#btFab{position:fixed;right:16px;bottom:16px;z-index:900;min-width:44px;min-height:44px;padding:10px 14px;background:var(--b-panel);color:var(--b-text);
  border:2px solid var(--b-ink);outline:1px solid var(--b-gilt);outline-offset:-5px;font:700 13px/1 var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;
  text-transform:uppercase;box-shadow:0 3px 0 var(--b-ink);cursor:pointer;clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px)}
#btFab:active,#bt button:active{transform:translateY(1px)}
#bt{position:fixed;inset:0;z-index:950;overflow-y:auto;color:var(--b-text);background:radial-gradient(ellipse at center,var(--b-panel2) 0%,var(--b-night) 70%);
  font:15px/1.45 var(--f-body,'Inter',system-ui,sans-serif)}
#bt.hidden,#btFab.hidden,#bt .hidden{display:none}
:is(#bt,#td) .bt-wrap{max-width:480px;margin:0 auto;padding:0 16px 96px}
:is(#bt,#td) .bt-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 -16px 12px;
  position:sticky;top:0;z-index:2;padding:calc(10px + env(safe-area-inset-top)) 16px 10px;background:var(--b-night);border-bottom:1px solid var(--b-ink)}
/* app de pantalla completa (viewport-fit=cover): el título y la ✕ bajan de la barra del iPhone y se quedan arriba al hacer scroll */
:is(#bt,#td) h2{margin:0;font:28px/1 var(--f-display,'Jersey 15',system-ui);color:var(--b-acc)}
:is(#bt,#td) button,:is(#bt,#td) input,:is(#bt,#td) select{font:inherit;color:inherit}
:is(#bt,#td) :focus-visible{outline:2px solid var(--b-gilt);outline-offset:2px}
:is(#bt,#td) .bt-x{min-width:44px;min-height:44px;background:none;border:0;font-size:24px;cursor:pointer;color:var(--b-dust)}
:is(#bt,#td) .bt-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
:is(#bt,#td) .bt-chip{min-height:44px;padding:0 12px;background:var(--b-panel);border:2px solid var(--b-ink);color:var(--b-dust);cursor:pointer;
  font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;text-transform:uppercase}
:is(#bt,#td) .bt-chip.on{color:var(--b-text);outline:1px solid var(--b-acc);outline-offset:-5px}
:is(#bt,#td) .bt-panel{display:block;background:var(--b-panel);border:2px solid var(--b-ink);outline:1px solid color-mix(in srgb,var(--b-gilt) 45%,transparent);outline-offset:-5px;
  padding:12px 16px;margin:0 0 8px;box-shadow:0 3px 0 var(--b-ink);clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px)}
:is(#bt,#td) legend,:is(#bt,#td) .bt-legend{display:block;font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;text-transform:uppercase;color:var(--b-gilt);margin-bottom:8px;padding:0}
:is(#bt,#td) fieldset{min-width:0}
:is(#bt,#td) legend{float:left;width:100%}
:is(#bt,#td) .bt-ops{clear:both}
:is(#bt,#td) .bt-ops{display:flex;flex-wrap:wrap;gap:8px}
:is(#bt,#td) .bt-nums{clear:both;display:grid;grid-template-columns:1fr 1fr;gap:0 8px}
:is(#bt,#td) .bt-nums input{font-variant-numeric:tabular-nums}
:is(#bt,#td) .bt-op{position:relative}
:is(#bt,#td) .bt-op input{position:absolute;opacity:0;inset:0}
:is(#bt,#td) .bt-op span{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;background:var(--b-panel2);border:2px solid var(--b-ink);cursor:pointer}
:is(#bt,#td) .bt-op input:checked+span{outline:2px solid var(--b-acc);outline-offset:-4px;box-shadow:0 0 10px color-mix(in srgb,var(--b-acc) 50%,transparent)}
:is(#bt,#td) .bt-op input:focus-visible+span{outline:2px solid var(--b-gilt)}
:is(#bt,#td) input:not([type]),:is(#bt,#td) input[name],:is(#bt,#td) select{width:100%;box-sizing:border-box;min-height:44px;padding:0 12px;margin:0 0 8px;background:var(--b-panel2);border:2px solid var(--b-ink)}
:is(#bt,#td) .bt-op input,:is(#bt,#td) .bt-hito input{width:auto;min-height:0;margin:0}
:is(#bt,#td) .bt-cta{width:100%;min-height:44px;background:var(--b-acc);color:var(--b-ink);border:2px solid var(--b-ink);box-shadow:0 3px 0 var(--b-ink);cursor:pointer;
  font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;text-transform:uppercase}
:is(#bt,#td) .bt-sub{color:var(--b-dust);font-size:13px}
:is(#bt,#td) .bt-warn{color:var(--b-acc)}
:is(#bt,#td) .bt-idea{margin-top:4px;font-size:13px}
:is(#bt,#td) .bt-plate{text-align:center;margin:16px 0 8px;font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.2em;text-transform:uppercase;color:var(--b-gilt)}
:is(#bt,#td) .bt-plate::before,:is(#bt,#td) .bt-plate::after{content:"◆";margin:0 8px;font-size:8px;vertical-align:middle}
:is(#bt,#td) .bt-item{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px}
:is(#bt,#td) .bt-item>div:first-child{flex:1;min-width:0}
:is(#bt,#td) .bt-acts{display:flex;gap:4px;align-items:flex-start}
:is(#bt,#td) .bt-acts button,:is(#bt,#td) .bt-mh button{min-height:44px;padding:0 10px;background:var(--b-panel2);border:2px solid var(--b-ink);cursor:pointer;font-variant-numeric:tabular-nums}
:is(#bt,#td) .bt-fin{width:100%}
:is(#bt,#td) .bt-turno b{display:block;font:28px/1.1 var(--f-display,'Jersey 15',system-ui);color:var(--b-acc)}
:is(#bt,#td) .bt-mh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
:is(#bt,#td) .bt-mh b{font-variant-numeric:tabular-nums;color:var(--b-acc)}
:is(#bt,#td) .bt-bar{position:relative;height:10px;background:var(--b-panel2);border:2px solid var(--b-ink);margin:4px 0}
:is(#bt,#td) .bt-bar i{position:absolute;inset:0 auto 0 0;background:var(--b-acc)}
:is(#bt,#td) .bt-bar s{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--b-gilt)}
:is(#bt,#td) .bt-meta.done,:is(#bt,#td) .bt-hito.done{outline-color:var(--b-ok)}
:is(#bt,#td) .bt-hito{display:flex;gap:12px;align-items:center;min-height:44px;cursor:pointer}
:is(#bt,#td) .bt-hito.done>span{opacity:.6;text-decoration:line-through}
:is(#bt,#td) .bt-hito.late{outline-color:var(--b-acc)}
#td,#tdFab{--b-night:var(--bg,#1d1d25);--b-panel:var(--panel,#201e2a);--b-panel2:var(--panel-2,#2a2737);--b-ink:var(--bg-deep,#15151b);
  --b-gilt:var(--neon,#9d6bff);--b-text:var(--text,#f1eefa);--b-dust:var(--dust,#a7a2bb);--b-acc:var(--neon,#9d6bff);--b-ok:var(--neon-hi,#d3bcff)}
#tdFab{position:fixed;left:16px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:935;width:60px;height:60px;padding:0;border:0;border-radius:50%;
  background:var(--b-panel);color:var(--b-text);cursor:pointer;box-shadow:0 0 0 2px var(--b-ink),0 0 16px color-mix(in srgb,var(--b-acc) 45%,transparent)}
#tdFab svg{position:absolute;inset:0;transform:rotate(-90deg)}
#tdFab circle{fill:none;stroke-width:5}
#tdFab .tdf-fondo{stroke:var(--b-panel2)}
#tdFab .tdf-anillo{stroke:var(--b-acc);stroke-linecap:round;transition:stroke-dashoffset .4s ease-out}
#tdFab b{position:relative;font:700 15px/1 var(--f-ui,'Rajdhani',system-ui);font-variant-numeric:tabular-nums;letter-spacing:.04em}
#tdFab:focus-visible{outline:2px solid var(--b-gilt);outline-offset:3px}
#tdFab.tdf-pulso{animation:tdPulso 1.8s ease-in-out infinite}
@keyframes tdPulso{50%{box-shadow:0 0 0 2px var(--b-ink),0 0 0 9px color-mix(in srgb,var(--b-acc) 25%,transparent),0 0 22px color-mix(in srgb,var(--b-acc) 70%,transparent)}}
#td{position:fixed;inset:0;z-index:930;overflow-y:auto;color:var(--b-text);background:radial-gradient(ellipse at bottom left,var(--b-panel2) 0%,var(--b-night) 75%);
  font:15px/1.45 var(--f-body,'Inter',system-ui,sans-serif);transform-origin:46px calc(100% - 106px);animation:tdAbre .22s ease-out}
@keyframes tdAbre{from{opacity:0;transform:scale(.25)}}
#td.hidden,#tdFab.hidden{display:none}
#td .td-wrap{max-width:480px;margin:0 auto;padding:0 16px 168px;outline:none}
#mlogCards .ct-mision{margin:6px 0 4px;color:var(--text,#f1eefa);font-size:14px;line-height:1.4}
#mlogCards .ct-dato{color:var(--dust,#a7a2bb);font-size:12px;margin:4px 0}
#mlogCards .ct-barra{margin:6px 0 2px}
#mlogCards .ct-rumbo{color:var(--dust,#a7a2bb);font-size:12px}
#mlogCards .ct-check{display:flex;align-items:center;gap:10px;min-height:44px;margin-top:6px;cursor:pointer}
#mlogCards .ct-check input{width:20px;height:20px;accent-color:var(--neon,#9d6bff)}
#td .td-nota{display:inline-block;width:100%;margin-top:2px} /* inline-block: el tachado del objetivo hecho no le llega */
.td-link{display:inline-block;padding:6px 4px;color:var(--neon,#9d6bff);font-weight:600;text-decoration:none} /* inline-block: tampoco se tacha */
@media (prefers-reduced-motion:reduce){#tdFab.tdf-pulso,#td{animation:none}#tdFab .tdf-anillo{transition:none}}
#btAviso{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:960;padding:8px 16px;background:var(--b-ink,#0b0913);color:var(--b-ok,#8fe3cf);opacity:0;transition:opacity .2s ease-out;pointer-events:none}
#btAviso.on{opacity:1}
@media (prefers-reduced-motion:reduce){#btAviso{transition:none}}
</style>`);
  document.body.insertAdjacentHTML("beforeend", `
    <button id="btFab" class="hidden" type="button" aria-label="Abrir la Bitácora"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>Bitácora</button>
    <div id="bt" class="hidden" role="dialog" aria-modal="true" aria-labelledby="btTitle"><div class="bt-wrap">
      <div class="bt-top"><h2 id="btTitle">Bitácora</h2><button class="bt-x" type="button" aria-label="Cerrar">✕</button></div>
      <div class="bt-row" id="btTabs" role="group" aria-label="Secciones"></div>
      <div id="btBody"></div>
    </div></div>
    <div id="td" class="hidden" role="dialog" aria-modal="true" aria-labelledby="tdTitle"><div class="td-wrap" tabindex="-1">
      <div class="bt-top"><h2 id="tdTitle">Tu día</h2></div>
      <div id="tdBody"></div>
    </div></div>
    <button id="tdFab" class="hidden" type="button" aria-controls="td" aria-expanded="false"></button>
    <div id="btAviso" role="status" aria-live="polite"></div>`);
  $("#btFab").onclick = abrir;
  $("#bt .bt-x").onclick = cerrar;
  $("#tdFab").onclick = () => { if (tdAbierto()) cerrarTd(); else { abrirTd(); refrescarTd(); } };
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!$("#bt").classList.contains("hidden")) cerrar(); else cerrarTd();
  });
  $("#bt").addEventListener("click", onClick);
  $("#bt").addEventListener("submit", onSubmit);
  $("#td").addEventListener("click", onClickTd);
  $("#td").addEventListener("submit", onSubmitTd);
  // Sale sola al abrir la app (cuando index.html ya cargó tus hábitos) y al volver después de 10 min o de otro día.
  addEventListener("level:listo", () => { if (uid && window.levelListo === uid) refrescarTd(true); });
  document.getElementById("mlogCards")?.addEventListener("click", onClickTd); // palomear un contrato = palomear el objetivo
  // index.html avisa cada vez que guarda (p. ej. al marcar «Meditar»): se recuenta la semana y el mes sin volver a leer.
  let tHab; addEventListener("level:habitos", () => { if (!td || window.levelListo !== uid) return; pintarTd(); clearTimeout(tHab); tHab = setTimeout(sincronizar, 2000); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { ocultaDesde = Date.now(); return; }
    if (uid && window.levelListo === uid && (Date.now() - ocultaDesde > 6e5 || td?.f !== fecha())) refrescarTd(true);
  });
}

function arrancar(intentos = 0) {
  let app;
  try { app = getApp(); } catch { return intentos < 50 && setTimeout(() => arrancar(intentos + 1), 100); } // el módulo principal aún no inicializa
  db = getFirestore(app);
  montar();
  onAuthStateChanged(getAuth(app), u => {
    uid = u?.uid || null; cache = {}; td = null; tdVuelta++; tdBorrar = null; tdMarcas = {}; tdFallidos = []; ultimoIntento.clear(); const mc = document.getElementById("mlogCards"); if (mc) mc.innerHTML = ""; // nada de la cuenta anterior
    $("#tdBody").innerHTML = ""; // lo de la cuenta anterior (incluido un borrador de «Para mañana») no pasa a la nueva
    $("#btFab").classList.toggle("hidden", !uid);
    $("#tdFab").classList.toggle("hidden", !uid);
    if (!uid) { cerrar(); cerrarTd(); return; }
    importarReloj(); pintarFab();
    if (window.levelListo === uid) refrescarTd(true); // index.html ya había cargado antes de que este módulo arrancara
  });
}
arrancar();
window.abrirBitacora = abrir; // para que el rediseño ponga el botón donde quiera
