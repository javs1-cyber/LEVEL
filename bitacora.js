// bitacora.js — Bitácora de LEVEL: check-in del día, libros, podcasts y roadmap del semestre.
// Módulo aparte para no tocar index.html. Se carga DESPUÉS del módulo principal:
//   <script type="module" src="./bitacora.js"></script>
// Los datos viven fuera de users/{uid} porque la app guarda ese doc completo y pisaría lo que escriba Claude:
//   users/{uid}/checkins/{AAAA-MM-DD} (incluye pasos/kcal/ejercicio/movilidad del reloj)   y   users/{uid}/bitacora/{objetivos|libros|podcasts|roadmap}
// Claude lee y escribe lo mismo con ~/.claude/skills/buenos-dias/nivel.py (mismas llaves que PREGUNTAS).
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, runTransaction, deleteField } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// num: se guarda el número de la opción (1 = la primera), para ver tendencias. multi: lista de textos.
const PREGUNTAS = [
  { k: "animo", q: "¿Cómo te sentiste hoy?", num: 1, ops: ["😞 Mal", "😕 Regular", "🙂 Bien", "😄 Muy bien", "🔥 Imparable"] },
  { k: "energia", q: "¿Cuánta energía tuviste?", num: 1, ops: ["Agotado", "Baja", "Normal", "Alta", "A tope"] },
  { k: "sueno", q: "¿Cómo dormiste anoche?", num: 1, ops: ["Mal (menos de 6 h)", "Regular (6–7 h)", "Bien (7–8 h)", "Muy bien (8 h o más)"] },
  { k: "enfoque", q: "¿Cuánto tiempo estuviste enfocado?", num: 1, ops: ["Casi nada", "A ratos", "La mitad del día", "Casi todo el día"] },
  { k: "negocios", q: "¿En cuáles negocios avanzaste?", multi: 1, ops: ["Seprosoc", "Polanco", "Abi y Pipo", "Tremble"] },
  { k: "freno", q: "¿Qué te frenó más?", ops: ["Nada", "Cansancio", "Celular / redes", "Un imprevisto", "No sabía qué hacer", "El ánimo"] },
];
// Números del reloj Huawei: a mano o con el Atajo del iPhone (Salud → …/LEVEL/?pasos=8123&kcal=450). Enteros con tope.
const RELOJ = [
  { k: "pasos", t: "Pasos", max: 100000 },
  { k: "kcal", t: "Calorías activas", max: 10000 },
  { k: "ejercicio", t: "Min de ejercicio", max: 1440 },
  { k: "movilidad", t: "Min de movilidad", max: 1440 },
];
// El Atajo puede mandar «452.6» o «8,123»: se quitan comas de miles y se redondea.
const entero = (v, max) => { const s = String(v ?? "").trim().replace(/,(?=\d{3}(\D|$))/g, ""), n = Math.round(Number(s)); return s && Number.isFinite(n) && n >= 0 && n <= max ? Math.abs(n) : null; };
const ROT = [
  { r: "A", area: "Negocios", pod: "My First Million" },
  { r: "B", area: "Creadores", pod: "The Colin and Samir Show" },
  { r: "C", area: "IA", pod: "The AI Daily Brief" },
];
const TABS = [["hoy", "Hoy"], ["objetivos", "Objetivos"], ["libros", "Libros"], ["podcasts", "Podcasts"], ["roadmap", "Roadmap"]];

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
        `<label><span class="bt-sub">${r.t}</span><input type="number" inputmode="numeric" min="0" max="${r.max}" step="1" name="${r.k}" value="${entero(c[r.k], r.max) ?? ""}"></label>`).join("")}</div></fieldset>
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
  const items = (await leer("podcasts")).items || [];
  const { sig, cuando } = turno(items);
  el.innerHTML = `
    <div class="bt-panel bt-turno"><span class="bt-legend">Te toca ${cuando === "hoy" ? "hoy" : "el " + cuando}</span>
      <b>${sig.r} · ${sig.area}</b><span class="bt-sub">${sig.pod}</span></div>
    <form id="btPod" class="bt-panel bt-form">
      <span class="bt-legend">Registrar uno que escuchaste</span>
      <select name="rot">${ROT.map(x => `<option value="${x.r}"${x.r === sig.r ? " selected" : ""}>${x.r} · ${x.area} — ${x.pod}</option>`).join("")}<option value="-">Otro</option></select>
      <input name="podcast" placeholder="Podcast (si es otro)" maxlength="80">
      <input name="episodio" placeholder="Episodio" required maxlength="160">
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
const vigente = (o, tipo) => Object.values(o).find(p => p?.tipo === tipo && p.desde <= fecha() && fecha() <= p.hasta);
function periodo(p, titulo) {
  if (!p) return "";
  const items = p.items || [], n = items.filter(x => x.done).length;
  return `<h3 class="bt-plate">${titulo} · ${n}/${items.length}</h3>
    <div class="bt-panel"><span class="bt-sub">${corta(p.desde)} → ${corta(p.hasta)}</span><div class="bt-bar"><i style="width:${n / (items.length || 1) * 100}%"></i></div>
      ${p.reto ? `<span class="bt-legend" style="margin:8px 0 0">Reto del mes</span><b>${esc(p.reto)}</b>` : ""}</div>
    ${items.map(x => `<label class="bt-panel bt-hito${x.done ? " done" : ""}">
      <input type="checkbox" data-obj="${esc(p.id + "|" + x.area + "|" + x.texto)}"${x.done ? " checked" : ""}>
      <span><span class="bt-sub">${esc(x.area)}</span> ${esc(x.texto)}</span></label>`).join("")}`;
}
async function vistaObjetivos(el) {
  const o = await leer("objetivos"), sem = vigente(o, "semana"), mes = vigente(o, "mes");
  el.innerHTML = sem || mes ? periodo(sem, "Esta semana") + periodo(mes, "Este mes")
    : `<p class="bt-sub">Todavía no hay objetivos para estas fechas. Claude los carga en la revisión del domingo.</p>`;
}

// ── Roadmap ──
async function vistaRoadmap(el) {
  const [r, lib, pod] = await Promise.all([leer("roadmap"), leer("libros"), leer("podcasts")]);
  if (!r.metas) { el.innerHTML = `<p class="bt-sub">Todavía no hay roadmap del semestre. Claude lo carga en «buenas noches».</p>`; return; }
  const hoy = fecha(), total = dias(r.desde, r.hasta) || 1, pasa = Math.min(1, Math.max(0, dias(r.desde, hoy) / total));
  const auto = { libros: (lib.items || []).filter(x => x.estado === "terminado" && x.fin >= r.desde).length,
                 podcasts: (pod.items || []).filter(x => x.fecha >= r.desde).length };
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
const VISTAS = { hoy: vistaHoy, objetivos: vistaObjetivos, libros: vistaLibros, podcasts: vistaPodcasts, roadmap: vistaRoadmap };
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
const cerrar = () => { $("#bt").classList.add("hidden"); document.body.style.overflow = ""; };

async function onClick(e) {
  const b = e.target.closest("button, input[data-hito], input[data-obj]"); if (!b) return;
  if (b.dataset.obj) {
    // Se busca por área y texto, no por posición: Claude puede reescribir la lista mientras la pestaña está abierta.
    const [pid, area, ...t] = b.dataset.obj.split("|"), texto = t.join("|"), done = b.checked;
    // Los guardados van en fila, en el orden de los clics: así siempre gana el último, aunque la conexión sea lenta.
    // La referencia se fija al hacer clic (es de esta cuenta), y el clic cancela cualquier repintado que siga cargando.
    const r = ref("objetivos");
    if (tab === "objetivos") vuelta++; // si ya eligió otra pestaña que sigue cargando, esa carga no se cancela
    pendientes++;
    const mio = filaObj = filaObj.then(async () => {
      try {
        let hallado = false;
        await cambiar("objetivos", d => { const x = (d[pid]?.items || []).find(x => x.area === area && x.texto === texto); if (x) { x.done = done; hallado = true; } }, r);
        if (!hallado) aviso("Ese objetivo cambió: aquí está la lista nueva");
      } catch (err) { console.error("Bitácora", err); aviso("No se pudo guardar"); }
    });
    await mio;
    // Repinta con lo guardado cuando ya no queda nada en fila (si falló, la casilla regresa); no si ya cambió de pestaña.
    if (--pendientes === 0 && tab === "objetivos") pintar();
    return;
  }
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
    else if (f.id === "btPod") await cambiar("podcasts", d => {
      const r = ROT.find(x => x.r === v("rot"));
      (d.items = d.items || []).unshift({ id: id(), fecha: fecha(), rot: v("rot"), podcast: v("podcast") || r?.pod || "Otro", episodio: v("episodio"), idea: v("idea") });
    });
    if (f.id !== "btCheck") aviso("Guardado ✓");
    pintar();
  } catch (err) { console.error("Bitácora", err); aviso(err.code === "permission-denied" ? "Faltan las reglas de Firestore" : "No se pudo guardar"); }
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
#bt .bt-wrap{max-width:480px;margin:0 auto;padding:16px 16px 96px}
#bt .bt-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
#bt h2{margin:0;font:28px/1 var(--f-display,'Jersey 15',system-ui);color:var(--b-acc)}
#bt button,#bt input,#bt select{font:inherit;color:inherit}
#bt :focus-visible{outline:2px solid var(--b-gilt);outline-offset:2px}
#bt .bt-x{min-width:44px;min-height:44px;background:none;border:0;font-size:24px;cursor:pointer;color:var(--b-dust)}
#bt .bt-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
#bt .bt-chip{min-height:44px;padding:0 12px;background:var(--b-panel);border:2px solid var(--b-ink);color:var(--b-dust);cursor:pointer;
  font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;text-transform:uppercase}
#bt .bt-chip.on{color:var(--b-text);outline:1px solid var(--b-acc);outline-offset:-5px}
#bt .bt-panel{display:block;background:var(--b-panel);border:2px solid var(--b-ink);outline:1px solid color-mix(in srgb,var(--b-gilt) 45%,transparent);outline-offset:-5px;
  padding:12px 16px;margin:0 0 8px;box-shadow:0 3px 0 var(--b-ink);clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px)}
#bt legend,#bt .bt-legend{display:block;font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;text-transform:uppercase;color:var(--b-gilt);margin-bottom:8px;padding:0}
#bt fieldset{min-width:0}
#bt legend{float:left;width:100%}
#bt .bt-ops{clear:both}
#bt .bt-ops{display:flex;flex-wrap:wrap;gap:8px}
#bt .bt-nums{clear:both;display:grid;grid-template-columns:1fr 1fr;gap:0 8px}
#bt .bt-nums input{font-variant-numeric:tabular-nums}
#bt .bt-op{position:relative}
#bt .bt-op input{position:absolute;opacity:0;inset:0}
#bt .bt-op span{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;background:var(--b-panel2);border:2px solid var(--b-ink);cursor:pointer}
#bt .bt-op input:checked+span{outline:2px solid var(--b-acc);outline-offset:-4px;box-shadow:0 0 10px color-mix(in srgb,var(--b-acc) 50%,transparent)}
#bt .bt-op input:focus-visible+span{outline:2px solid var(--b-gilt)}
#bt input:not([type]),#bt input[name],#bt select{width:100%;box-sizing:border-box;min-height:44px;padding:0 12px;margin:0 0 8px;background:var(--b-panel2);border:2px solid var(--b-ink)}
#bt .bt-op input,#bt .bt-hito input{width:auto;min-height:0;margin:0}
#bt .bt-cta{width:100%;min-height:44px;background:var(--b-acc);color:var(--b-ink);border:2px solid var(--b-ink);box-shadow:0 3px 0 var(--b-ink);cursor:pointer;
  font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.14em;text-transform:uppercase}
#bt .bt-sub{color:var(--b-dust);font-size:13px}
#bt .bt-warn{color:var(--b-acc)}
#bt .bt-idea{margin-top:4px;font-size:13px}
#bt .bt-plate{text-align:center;margin:16px 0 8px;font:13px var(--f-ui,'Rajdhani',system-ui);letter-spacing:.2em;text-transform:uppercase;color:var(--b-gilt)}
#bt .bt-plate::before,#bt .bt-plate::after{content:"◆";margin:0 8px;font-size:8px;vertical-align:middle}
#bt .bt-item{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px}
#bt .bt-item>div:first-child{flex:1;min-width:0}
#bt .bt-acts{display:flex;gap:4px;align-items:flex-start}
#bt .bt-acts button,#bt .bt-mh button{min-height:44px;padding:0 10px;background:var(--b-panel2);border:2px solid var(--b-ink);cursor:pointer;font-variant-numeric:tabular-nums}
#bt .bt-fin{width:100%}
#bt .bt-turno b{display:block;font:28px/1.1 var(--f-display,'Jersey 15',system-ui);color:var(--b-acc)}
#bt .bt-mh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
#bt .bt-mh b{font-variant-numeric:tabular-nums;color:var(--b-acc)}
#bt .bt-bar{position:relative;height:10px;background:var(--b-panel2);border:2px solid var(--b-ink);margin:4px 0}
#bt .bt-bar i{position:absolute;inset:0 auto 0 0;background:var(--b-acc)}
#bt .bt-bar s{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--b-gilt)}
#bt .bt-meta.done,#bt .bt-hito.done{outline-color:var(--b-ok)}
#bt .bt-hito{display:flex;gap:12px;align-items:center;min-height:44px;cursor:pointer}
#bt .bt-hito.done>span{opacity:.6;text-decoration:line-through}
#bt .bt-hito.late{outline-color:var(--b-acc)}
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
    <div id="btAviso" role="status" aria-live="polite"></div>`);
  $("#btFab").onclick = abrir;
  $("#bt .bt-x").onclick = cerrar;
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#bt").classList.contains("hidden")) cerrar(); });
  $("#bt").addEventListener("click", onClick);
  $("#bt").addEventListener("submit", onSubmit);
}

function arrancar(intentos = 0) {
  let app;
  try { app = getApp(); } catch { return intentos < 50 && setTimeout(() => arrancar(intentos + 1), 100); } // el módulo principal aún no inicializa
  db = getFirestore(app);
  montar();
  onAuthStateChanged(getAuth(app), u => {
    uid = u?.uid || null; cache = {};
    $("#btFab").classList.toggle("hidden", !uid);
    if (!uid) cerrar(); else importarReloj();
  });
}
arrancar();
window.abrirBitacora = abrir; // para que el rediseño ponga el botón donde quiera
