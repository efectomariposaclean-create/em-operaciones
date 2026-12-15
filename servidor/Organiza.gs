/* ================================================================== */
/* v4.30 · Organización de dirección                                   */
/*  · Mi día: horario, calendario, viajes, preparar reuniones,         */
/*    bloque de captación y reparto automático de Pendientes           */
/*  · El calendario se marca solo: «Trabajando en casa» y los viajes   */
/*  · Automatismos fuera de horario: bienvenida con horario, avisos    */
/*    urgentes de empresas, recordatorios, reactivación, captación     */
/*    nocturna con borradores y cierre del día                         */
/*  · Dinero, Herramientas y créditos, Objetivos y Contenido           */
/* ================================================================== */

Object.assign(SCHEMA, {
  Borradores:   ['id', 'tipo', 'ref', 'nombre', 'email', 'asunto', 'texto', 'estado', 'motivo', 'creado', 'resuelto', 'por', 'grupo', 'web', 'historial', 'puntos', 'pdf', 'intentos'],
  Automatico:   ['id', 'fecha', 'tipo', 'texto', 'ref', 'urgente', 'visto', 'enlace'],
  Herramientas: ['id', 'nombre', 'categoria', 'uso', 'coste', 'periodo', 'proximoCobro', 'creditos', 'porUnidad', 'unidad', 'web', 'activa', 'notas', 'actualizado'],
  Contenido:    ['id', 'fecha', 'hora', 'red', 'formato', 'titulo', 'texto', 'estado', 'enlace', 'actualizado']
});

/* Herramientas y Contenido también los escribe la revisión diaria (desde fuera de la app): se leen sin caché */
Object.assign(NOCACHE, { Herramientas: 1, Contenido: 1, Borradores: 1 });   // Borradores también los prepara Claude desde fuera

const PLAN_DEF = { lv: ['09:15', '16:00'], fs: ['09:00', '14:00'], captacion: 90, prep: 45, margen: 10, base: 'San Martín de la Vega, Madrid', solMin: 20, viajeDef: 30 };
const PLAN_TAG = '[EM-AUTO]';
const AUTO_SYS = { id: 'auto', rol: 'admin', nombre: 'Aurora (automático)' };
const HER_PERIODOS = ['Mensual', 'Anual', 'Por uso', 'Gratis'];
const DIN_GRUPOS = [
  ['Producto', ['Productos']],
  ['Maquinaria y material', ['Material', 'Maquinaria', 'Herramientas']],
  ['Gasolina y transporte', ['Combustible', 'Vehículo', 'Peajes y parking']],
  ['Publicidad', ['Publicidad']],
  ['Software y suscripciones', ['Software', 'Teléfono e internet']],
  ['Cuota de autónomo y seguros', ['Seguridad Social', 'Seguros']],
  ['Gestoría', ['Gestoría']],
  ['Otros', []]
];

function orgSolo_(u) { admin_(u); if (!u || u.rol !== 'admin') fail_('Solo dirección.'); }
function plCfg_() { const c = Object.assign({}, PLAN_DEF, jprop_('PLAN_CFG', {})); return c; }

/* ---------- Horas locales (Madrid) sin depender de la zona del servidor ---------- */
function hm2m_(s) { const m = String(s || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function m2hm_(m) { m = Math.max(0, Math.round(m)); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
function locDate_(day, min) {
  const g = new Date(day + 'T00:00:00Z'); g.setUTCMinutes(min);
  const loc = hm2m_(Utilities.formatDate(g, APP.zona, 'HH:mm'));
  let diff = loc - min; if (diff > 720) diff -= 1440; if (diff < -720) diff += 1440;
  return new Date(g.getTime() - diff * 60000);
}
function locMin_(d) { return hm2m_(Utilities.formatDate(d, APP.zona, 'HH:mm')); }
function plDow_(day) { return new Date(day + 'T12:00:00Z').getUTCDay(); }
function plLab_(day) { const w = plDow_(day); return w >= 1 && w <= 5; }
function plNextLab_(day) { let d = shift_(day, 1); while (!plLab_(d)) d = shift_(d, 1); return d; }
function plPrevLab_(day) { let d = shift_(day, -1); while (!plLab_(d)) d = shift_(d, -1); return d; }
function plVentana_(day, cfg) { const w = plLab_(day) ? cfg.lv : cfg.fs; return [hm2m_(w[0]), hm2m_(w[1])]; }
function plN_(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }

/* ---------- Calendario ---------- */
/** Eventos del calendario de Efecto Mariposa entre dos días (incluidos), recortados por día. */
function plEventos_(from, to) {
  const cal = cal_(); if (!cal) return [];
  let evs = [];
  try { evs = cal.getEvents(locDate_(from, 0), locDate_(shift_(to, 1), 0)); } catch (e) { console.error(e); return []; }
  const out = [];
  evs.forEach(e => {
    let titulo = '', desc = '', lugar = '', all = false, a, b;
    try { titulo = e.getTitle() || ''; desc = e.getDescription() || ''; lugar = (e.getLocation && e.getLocation()) || ''; all = e.isAllDayEvent(); a = e.getStartTime(); b = e.getEndTime(); } catch (x) { return; }
    const auto = desc.indexOf(PLAN_TAG) >= 0;
    const dia = all ? Utilities.formatDate(a, 'UTC', 'yyyy-MM-dd') : day_(a);
    if (dia < from || dia > to) return;
    const ini = all ? 0 : locMin_(a);
    let fin = all ? 1440 : (day_(b) > dia ? 1440 : locMin_(b));
    if (fin <= ini) fin = Math.min(1440, ini + 60);
    if (!lugar) { const m = desc.match(/Lugar:\s*([^\n]+)/i); if (m) lugar = m[1].trim(); }
    const servicio = /^servicio\b|limpieza/i.test(titulo);
    const reunion = !servicio && (/reuni|visita|presentaci|cita|entrevista|meeting|llamada con/i.test(titulo));
    const pm = desc.match(/\[preparar\s+(\d{1,3})\]/i);
    // «Oficina en casa» (o cualquier evento marcado como Disponible) es tu horario de trabajo en casa, no una cita
    let libre = false; try { libre = e.getTransparency && String(e.getTransparency()) === String(CalendarApp.EventTransparency.TRANSPARENT); } catch (x) {}
    const casa = libre || /oficina en casa|trabajando en casa|teletrabajo/i.test(titulo);
    out.push({ casa: casa, id: e.getId(), titulo: titulo, dia: dia, ini: ini, fin: fin, todoDia: all, lugar: lugar, auto: auto, servicio: servicio, reunion: reunion, prep: /\[sin preparar\]/i.test(desc) ? 0 : (pm ? Number(pm[1]) : null) });
  });
  let fam = []; try { fam = famEventos_(from, to); } catch (e) { console.error(e); }
  return out.concat(fam).sort((x, y) => x.dia < y.dia ? -1 : x.dia > y.dia ? 1 : x.ini - y.ini);
}
/** Minutos de viaje desde la base hasta el lugar (Google Maps, guardado 60 días). */
function plViaje_(lugar, cfg) {
  const l = plN_(lugar); if (!l) return { min: 0 };
  if (/a domicilio|en casa del cliente/.test(l)) return { min: cfg.viajeDef, estimado: true };
  if (/nuestra base|^base\b|san martin de la vega/.test(l) && !/alcala|madrid capital|getafe|pinto|valdemoro/.test(l.replace(/san martin de la vega/, ''))) return { min: 0 };
  if (/online|meet|zoom|teams|videollamada|telefono|llamada/.test(l)) return { min: 0 };
  const cache = jprop_('PLAN_VIAJES', {}), k = l.slice(0, 120);
  if (cache[k] && Date.now() - cache[k].t < 60 * 864e5) return { min: cache[k].m };
  let min = null;
  try {
    const r = Maps.newDirectionFinder().setOrigin(cfg.base).setDestination(lugar).setMode(Maps.DirectionFinder.Mode.DRIVING).getDirections();
    const s = r && r.routes && r.routes[0] && r.routes[0].legs[0].duration.value;
    if (s) min = Math.max(5, Math.ceil(s / 60 / 5) * 5);
  } catch (e) { console.error(e); }
  if (min == null) return { min: cfg.viajeDef, estimado: true };
  cache[k] = { m: min, t: Date.now() };
  const keys = Object.keys(cache); if (keys.length > 200) keys.sort((a, b) => cache[a].t - cache[b].t).slice(0, keys.length - 200).forEach(x => delete cache[x]);
  props_().setProperty('PLAN_VIAJES', JSON.stringify(cache));
  return { min: min };
}
/** Intervalos ocupados y «fuera de casa» de un día. */
function plOcupado_(day, evs, cfg) {
  const fijos = [], fuera = [], busy = [];
  evs.filter(e => e.dia === day && e.fam && e.ocupa && e.todoDia && e.bloqueaDia).forEach(() => busy.push([0, 1440]));
  evs.filter(e => e.dia === day && !e.auto && !e.todoDia && !e.casa && (!e.fam || e.ocupa)).forEach(e => {
    const v = e.lugar ? plViaje_(e.lugar, cfg) : { min: 0 };
    const ida = v.min ? v.min + cfg.margen : 0;
    fijos.push({ tipo: e.fam ? 'familia' : e.servicio ? 'servicio' : e.reunion ? 'reunion' : 'evento', titulo: e.titulo, detalle: e.fam ? FAM_QUIEN[e.quien] : undefined, aviso: e.fam && e.quien === '?' ? true : undefined, ini: e.ini, fin: e.fin, lugar: e.lugar, id: e.id, viaje: v.min, estimado: !!v.estimado });
    if (v.min) {
      fijos.push({ tipo: 'viaje', titulo: 'Ida · ' + e.titulo, ini: e.ini - ida, fin: e.ini, viaje: v.min, estimado: !!v.estimado });
      fijos.push({ tipo: 'viaje', titulo: 'Vuelta · ' + e.titulo, ini: e.fin, fin: e.fin + v.min, viaje: v.min, estimado: !!v.estimado });
      fuera.push([e.ini - ida, e.fin + v.min]);
    }
    busy.push([e.ini - ida, e.fin + v.min]);
  });
  return { fijos: fijos.sort((a, b) => a.ini - b.ini), fuera: plMerge_(fuera), busy: plMerge_(busy) };
}
function plMerge_(L) {
  const s = L.map(x => [Math.max(0, x[0]), Math.min(1440, x[1])]).filter(x => x[1] > x[0]).sort((a, b) => a[0] - b[0]), out = [];
  s.forEach(x => { const l = out[out.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else out.push(x.slice()); });
  return out;
}
function plRestar_(w0, w1, busy) {
  let libres = [[w0, w1]];
  busy.forEach(b => { libres = libres.reduce((acc, f) => { if (b[1] <= f[0] || b[0] >= f[1]) acc.push(f); else { if (b[0] > f[0]) acc.push([f[0], b[0]]); if (b[1] < f[1]) acc.push([b[1], f[1]]); } return acc; }, []); });
  return libres.filter(f => f[1] - f[0] >= 10);
}

/* ---------- Mi día ---------- */
const PRIO_ORD = { Alta: 0, Media: 1, Baja: 2 };
function plQuien_(u) { return u && u.nombre && /mar[ií]a/i.test(u.nombre) ? 'María' : 'Enrique'; }
function plSolPend_() {
  return read_('Solicitudes').filter(s => {
    if (['Hecha', 'Rechazada', 'Cancelada'].indexOf(s.estado) >= 0) return false;
    if (s.estado === 'Recibida') return true;
    const ult = (s.chat || []).slice(-1)[0];
    return ult && ult.de === 'cliente';
  });
}
/** Plan de un día: bloques fijos (reuniones, servicios, viajes) y reparto de lo que hay que hacer. */
function planDia_(day, u, opt) {
  opt = opt || {};
  const cfg = plCfg_(), lab = plLab_(day);
  const evs = opt.evs || plEventos_(day, shift_(day, 8));
  // Tu «Oficina en casa» de ese día es tu jornada (si la acortas, el plan también se acorta)
  let w = plVentana_(day, cfg);
  const casas = evs.filter(e => e.dia === day && e.casa && !e.auto && !e.fam && !e.todoDia);
  if (casas.length) w = [Math.min.apply(null, casas.map(e => e.ini)), Math.max.apply(null, casas.map(e => e.fin))];
  const festivo = evs.some(e => e.dia === day && e.fam && e.ocupa && e.todoDia && e.bloqueaDia);
  const oc = plOcupado_(day, evs, cfg);
  const quien = plQuien_(u);
  const pen = (opt.pen || penRead_()).filter(t => !t.quien || t.quien === quien);
  const items = [], esHoy = day <= day_();
  // 1) Responder solicitudes y mensajes de clientes
  const sols = esHoy ? (opt.sols || plSolPend_()) : [];
  if (sols.length) items.push({ tipo: 'solicitudes', titulo: 'Responder ' + sols.length + (sols.length > 1 ? ' solicitudes y mensajes' : ' solicitud o mensaje'), min: Math.min(60, cfg.solMin + 5 * (sols.length - 1)), prioridad: 'Alta', enlace: '#/solicitudes' });
  // 2) El día de una reunión: repasar lo preparado antes de salir
  evs.filter(e => e.reunion && !e.auto && !e.casa && !e.todoDia && e.dia === day && e.prep !== 0).forEach(e => {
    items.push({ tipo: 'prep', titulo: 'Repasar antes de salir: ' + e.titulo, detalle: 'Lo que preparaste ayer · reunión a las ' + m2hm_(e.ini), min: 15, prioridad: 'Alta', ref: e.id, enlace: '#/agenda', antesDe: e.ini });
  });
  // 3) Preparar reuniones (el día laborable anterior)
  evs.filter(e => e.reunion && !e.auto && !e.casa && !e.todoDia && e.dia > day && e.prep !== 0 && plPrevLab_(e.dia) === day).forEach(e => {
    items.push({ tipo: 'prep', titulo: 'Preparar: ' + e.titulo, detalle: plDiaTxt_(e.dia) + ' a las ' + m2hm_(e.ini) + (e.lugar ? ' · ' + e.lugar : ''), min: e.prep || cfg.prep, prioridad: 'Alta', ref: e.id, enlace: '#/agenda' });
  });
  // 4) Captación (solo laborables)
  let capt = null;
  if (lab && cfg.captacion > 0) {
    let nb = 0; try { nb = read_('Borradores').filter(b => b.estado === 'Pendiente' && b.tipo !== 'Solicitud').length; } catch (e) {}
    const seg = read_('Contactos').filter(c => !c.cliente && c.proxFecha && c.proxFecha <= day && ['Ganado', 'Perdido', 'Archivado', 'Dormido'].indexOf(c.fase) < 0).length;
    capt = ({ tipo: 'captacion', titulo: 'Captación de clientes', detalle: [nb ? nb + ' correos para revisar' : '', seg ? seg + ' seguimientos de hoy' : ''].filter(Boolean).join(' · ') || 'Buscar empresas, llamar y escribir', min: cfg.captacion, flexMin: Math.min(45, cfg.captacion), prioridad: 'Alta', enlace: '#/captacion' });
  }
  // 4) Pendientes: atrasadas y de hoy; en fin de semana solo las importantes que se han retrasado
  // Las atrasadas solo cuentan hoy; los días que vienen, solo lo que está apuntado para ese día
  const tareas = pen.filter(t => t.dia && (esHoy ? t.dia <= day : t.dia === day) && (!t.hecho || String(t.actualizado || '').slice(0, 10) === day && t.dia === day))
    .filter(t => lab || (t.prioridad === 'Alta' && t.dia < day) || t.dia === day)
    .sort((a, b) => (a.hecho ? 1 : 0) - (b.hecho ? 1 : 0) || (a.dia < day ? 0 : 1) - (b.dia < day ? 0 : 1) || PRIO_ORD[a.prioridad || 'Media'] - PRIO_ORD[b.prioridad || 'Media'] || (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0));
  // Orden: primero las tareas importantes, luego la captación (se acorta si hace falta) y después el resto
  const tItem = t => ({ tipo: 'tarea', titulo: t.tarea, detalle: [t.area, t.donde].filter(Boolean).join(' · '), min: Number(t.min) || 30, prioridad: t.prioridad || 'Media', ref: t.id, hecho: !!t.hecho, atrasada: t.dia < day, aplazada: Number(t.aplazada) || 0 });
  tareas.filter(t => t.prioridad === 'Alta').forEach(t => items.push(tItem(t)));
  if (capt) items.push(capt);
  tareas.filter(t => t.prioridad !== 'Alta').forEach(t => items.push(tItem(t)));
  // 5) Si sobra tiempo: «cuando pueda» importantes
  if (lab && esHoy) pen.filter(t => !t.hecho && !t.dia && (t.prioridad || 'Media') !== 'Baja').sort((a, b) => PRIO_ORD[a.prioridad || 'Media'] - PRIO_ORD[b.prioridad || 'Media']).slice(0, 4)
    .forEach(t => items.push({ tipo: 'tarea', titulo: t.tarea, detalle: 'Si te sobra tiempo', min: Number(t.min) || 30, prioridad: t.prioridad || 'Media', ref: t.id, opcional: true }));

  const hayFijos = oc.fijos.some(f => f.ini < w[1] && f.fin > w[0]);
  const descanso = festivo || (!lab && !hayFijos && !items.some(i => i.tipo === 'tarea' || i.tipo === 'solicitudes'));
  // Hoy se planifica desde ahora: lo que no hiciste por la mañana se recoloca en lo que queda de jornada
  const ahoraM = opt.ahora != null ? Math.ceil(opt.ahora / 5) * 5 : (day === day_() ? Math.ceil(locMin_(new Date()) / 5) * 5 : null);
  const desde = ahoraM != null ? Math.max(w[0], ahoraM) : w[0];
  let libres = plRestar_(desde, w[1], oc.busy);
  const hechosHoy = items.filter(i => i.tipo === 'tarea' && i.hecho);
  if (ahoraM != null) { for (let k = items.length - 1; k >= 0; k--) if (items[k].tipo === 'tarea' && items[k].hecho) items.splice(k, 1); }
  const colocados = [], nocabe = [];
  if (festivo) items.forEach(it => { if (!it.opcional && it.tipo === 'tarea') nocabe.push(Object.assign({}, it, { pasa: plNextLab_(day) })); });
  if (!descanso) items.forEach(it0 => {
    let it = it0;
    let i = it.antesDe != null ? libres.findIndex(f => f[0] < it.antesDe && Math.min(f[1], it.antesDe) - f[0] >= it.min) : -1;
    if (i < 0) i = libres.findIndex(f => f[1] - f[0] >= it.min);
    if (i < 0 && it.flexMin) {   // la captación se acorta si el día viene apretado (mínimo 45 min)
      let best = -1; libres.forEach((f, k) => { if (f[1] - f[0] >= it.flexMin && (best < 0 || f[1] - f[0] > libres[best][1] - libres[best][0])) best = k; });
      if (best >= 0) { i = best; it = Object.assign({}, it, { min: libres[best][1] - libres[best][0], detalle: (it.detalle ? it.detalle + ' · ' : '') + 'hoy, más corta' }); }
    }
    if (i < 0) { if (!it.opcional) nocabe.push(Object.assign({}, it, { pasa: it.tipo === 'tarea' ? plNextLab_(day) : '' })); return; }
    const f = libres[i];
    colocados.push(Object.assign({}, it, { ini: f[0], fin: f[0] + it.min }));
    f[0] += it.min; if (f[1] - f[0] < 10) libres.splice(i, 1);
  });
  const bloques = oc.fijos.concat(colocados).sort((a, b) => a.ini - b.ini);
  const enVent = (a, b) => Math.max(0, Math.min(b, w[1]) - Math.max(a, w[0]));
  const ocupado = oc.busy.reduce((t, x) => t + enVent(x[0], x[1]), 0), planificado = colocados.reduce((t, x) => t + x.min, 0);
  return {
    dia: day, laborable: lab, descanso: descanso, ventana: [m2hm_(w[0]), m2hm_(w[1])], v0: w[0], v1: w[1],
    bloques: bloques.map(b => Object.assign(b, { h0: m2hm_(b.ini), h1: m2hm_(b.fin) })),
    fuera: oc.fuera.map(x => [m2hm_(x[0]), m2hm_(x[1])]),
    nocabe: nocabe,
    libres: libres.map(x => [m2hm_(x[0]), m2hm_(x[1])]),
    min: { jornada: w[1] - w[0], ocupado: ocupado, planificado: planificado, libre: Math.max(0, w[1] - w[0] - ocupado - planificado), fuera: oc.fuera.reduce((t, x) => t + (x[1] - x[0]), 0) },
    todoDia: evs.filter(e => e.dia === day && e.todoDia && !e.auto && !e.casa && (!e.fam || e.ocupa) && !/^seguimiento\b/i.test(e.titulo)).map(e => e.fam ? '🏡 ' + e.titulo : e.titulo),
    festivo: festivo, desde: m2hm_(desde),
    hechos: (ahoraM != null ? hechosHoy : []).map(i => ({ titulo: i.titulo, ref: i.ref })),
    avisos: evs.filter(e => e.dia === day && e.fam && e.quien === '?').map(e => ({ titulo: e.titulo, hora: e.todoDia ? 'todo el día' : m2hm_(e.ini) + '–' + m2hm_(e.fin), texto: '¿Quién va? No pone si es [Enrique], [María] o [Los dos]: lo cuento como que vas tú. Cámbialo en la app de casa si no.' }))
  };
}
function plDiaTxt_(day) { const n = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][plDow_(day)]; return n + ' ' + Number(day.slice(8)) + '/' + Number(day.slice(5, 7)); }

/** Marca el calendario: «Trabajando en casa» en el horario y los viajes de ida y vuelta. */
function calSync_(dias) {
  const cal = cal_(); if (!cal) return { ok: false };
  const cfg = plCfg_(), hoy = day_(), n = Math.max(1, Math.min(14, dias || 7)), fin = shift_(hoy, n - 1);
  const evs = plEventos_(hoy, fin), sigs = jprop_('PLAN_SIG', {}), nuevo = {};
  let creados = 0, borrados = 0;
  for (let i = 0; i < n; i++) {
    const day = shift_(hoy, i), oc = plOcupado_(day, evs, cfg), want = [];
    const hayCasa = evs.some(e => e.dia === day && e.casa && !e.auto);   // ya tienes tu «Oficina en casa»: no se duplica
    const fest = evs.some(e => e.dia === day && e.fam && e.ocupa && e.todoDia && e.bloqueaDia);   // festivo familiar: ese día no se trabaja
    if (plLab_(day) && !hayCasa && !fest) { const w = plVentana_(day, cfg); plRestar_(w[0], w[1], oc.fuera).forEach(s => want.push({ t: '🏠 Trabajando en casa · Efecto Mariposa', a: s[0], b: s[1] })); }
    oc.fijos.filter(f => f.tipo === 'viaje').forEach(f => want.push({ t: '🚗 ' + f.titulo, a: f.ini, b: f.fin }));
    const sig = JSON.stringify(want), mios = evs.filter(e => e.dia === day && e.auto);
    nuevo[day] = sig;
    if (sigs[day] === sig && mios.length === want.length) continue;
    mios.forEach(e => { try { const x = cal.getEventById(e.id); if (x) { x.deleteEvent(); borrados++; } } catch (er) {} });
    want.forEach(x => {
      try {
        const ev = cal.createEvent(x.t, locDate_(day, Math.max(0, x.a)), locDate_(day, Math.min(1440, x.b)), { description: PLAN_TAG + ' Lo crea EM Operaciones y se recalcula solo. Para cambiar tu horario: app › Mi día › Ajustes.' });
        try { ev.setColor(CalendarApp.EventColor.GRAY); } catch (er) {}
        creados++;
      } catch (er) { console.error(er); }
    });
  }
  props_().setProperty('PLAN_SIG', JSON.stringify(nuevo));
  return { ok: true, creados: creados, borrados: borrados };
}

/* ---------- Acciones de Mi día ---------- */
function miDia_(d, u) {
  orgSolo_(u);
  const day = dayOk_(d.dia) || day_();
  const plan = planDia_(day, u);
  const out = { plan: plan, cfg: plCfg_() };
  if (d.resumen) out.hoy = hoyResumen_(u);
  return out;
}
function miSemana_(d, u) {
  orgSolo_(u);
  const from = dayOk_(d.desde) || day_(), evs = plEventos_(from, shift_(from, 14)), pen = penRead_(), sols = plSolPend_();
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const day = shift_(from, i), p = planDia_(day, u, { evs: evs, pen: pen, sols: i === 0 ? sols : [] });
    dias.push({ dia: day, laborable: p.laborable, descanso: p.descanso, min: p.min, nocabe: p.nocabe.length, fijos: p.bloques.filter(b => ['reunion', 'servicio', 'evento', 'familia'].indexOf(b.tipo) >= 0).map(b => ({ titulo: b.titulo, h0: b.h0, h1: b.h1, tipo: b.tipo })), tareas: p.bloques.filter(b => b.tipo === 'tarea').length });
  }
  return { dias: dias };
}
function planCfgSave_(d, u) {
  orgSolo_(u);
  const c = plCfg_(), hm = x => /^\d{2}:\d{2}$/.test(x || '') ? x : null;
  ['lv', 'fs'].forEach(k => { if (Array.isArray(d[k]) && hm(d[k][0]) && hm(d[k][1]) && d[k][0] < d[k][1]) c[k] = [d[k][0], d[k][1]]; });
  ['captacion', 'prep', 'margen', 'solMin', 'viajeDef'].forEach(k => { if (d[k] !== undefined) c[k] = Math.max(0, Math.min(480, Math.round(Number(d[k]) || 0))); });
  if (d.base !== undefined && clean_(d.base, 160)) c.base = clean_(d.base, 160);
  props_().setProperty('PLAN_CFG', JSON.stringify(c));
  props_().deleteProperty('PLAN_SIG');
  let sync = null; try { sync = calSync_(7); } catch (e) { console.error(e); }
  return { cfg: c, sync: sync };
}
function calSyncAhora_(d, u) { orgSolo_(u); props_().deleteProperty('PLAN_SIG'); return calSync_(7); }

/* ---------- Registro de automatismos ---------- */
function autoLog_(tipo, texto, ref, urgente, enlace) {
  try { insert_('Automatico', { id: 'a' + uid_().slice(0, 8), fecha: iso_(), tipo: tipo, texto: clean_(texto, 400), ref: ref || '', urgente: !!urgente, visto: '', enlace: enlace || '' }); } catch (e) { console.error(e); }
}
function autoHecho_(ref) { try { return read_('Automatico').some(a => a.ref === ref); } catch (e) { return false; } }
function hoyResumen_(u) {
  const desde = (() => { const p = props_().getProperty('AUTO_VISTO_' + u.id); return p && Date.now() - Date.parse(p) < 7 * 864e5 ? p : new Date(Date.now() - 864e5).toISOString(); })();
  const log = read_('Automatico');
  const nuevos = log.filter(a => String(a.fecha) > desde).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const urg = log.filter(a => (a.urgente === true || a.urgente === 'TRUE') && !a.visto).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const cuenta = {}; nuevos.forEach(a => { cuenta[a.tipo] = (cuenta[a.tipo] || 0) + 1; });
  let bor = []; try { bor = read_('Borradores').filter(b => b.estado === 'Pendiente'); } catch (e) {}
  const hoy = day_(), en7 = shift_(hoy, 7);
  let cobros = []; try { cobros = herRead_().filter(h => h.activa && h.proximoCobro && h.proximoCobro >= hoy && h.proximoCobro <= en7 && Number(h.coste) > 0).map(h => ({ nombre: h.nombre, dia: h.proximoCobro, coste: Number(h.coste) })); } catch (e) {}
  let pocos = []; try { pocos = herRead_().filter(h => h.activa && h.unidadesQuedan != null && h.unidadesQuedan <= 3).map(h => ({ nombre: h.nombre, quedan: h.unidadesQuedan, unidad: h.unidad })); } catch (e) {}
  const mes = hoy.slice(0, 7), F = read_('Facturas').filter(f => f.estado !== 'Anulada' && String(f.fecha).slice(0, 7) === mes);
  const G = read_('Contabilidad').filter(m => m.tipo === 'Gasto' && String(m.fecha).slice(0, 7) === mes);
  const plan27 = objPlan_(hoy.slice(0, 4)), objMes = plan27 ? plan27[Number(hoy.slice(5, 7)) - 1] : null;
  return {
    desde: desde, cuenta: cuenta, items: nuevos.slice(0, 25).map(a => ({ fecha: a.fecha, tipo: a.tipo, texto: a.texto, urgente: a.urgente === true || a.urgente === 'TRUE', enlace: a.enlace })),
    urgentes: urg.slice(0, 10).map(a => ({ id: a.id, fecha: a.fecha, texto: a.texto, enlace: a.enlace })),
    borradores: { captacion: bor.filter(b => b.tipo !== 'Solicitud').length, solicitudes: bor.filter(b => b.tipo === 'Solicitud').length },
    cobros: cobros, pocosCreditos: pocos,
    mes: { ingresos: r2_(F.reduce((t, f) => t + (Number(f.imponible) || 0), 0)), gastos: r2_(G.reduce((t, m) => t + (Number(m.imponible) || Number(m.total) || 0), 0)), objetivo: objMes ? objMes.objetivo : 0 }
  };
}
function hoyVisto_(d, u) {
  orgSolo_(u);
  props_().setProperty('AUTO_VISTO_' + u.id, iso_());
  if (d.urgentes) locked_(() => { read_('Automatico').filter(a => (a.urgente === true || a.urgente === 'TRUE') && !a.visto && (d.urgentes === true || (Array.isArray(d.urgentes) && d.urgentes.indexOf(a.id) >= 0))).forEach(a => { a.visto = iso_(); update_('Automatico', a); }); });
  return { ok: true };
}

/* ---------- Horario de atención en los correos automáticos ---------- */
function atencionAbierta_(t) {
  const cfg = plCfg_(), d = t || new Date(), day = day_(d), m = locMin_(d), w = plDow_(day);
  if (w === 0) return false;
  const v = w === 6 ? cfg.fs : cfg.lv;
  return m >= hm2m_(v[0]) && m < hm2m_(v[1]);
}
function proximaAtencion_(t) {
  const cfg = plCfg_(), d = t || new Date(), hoy = day_(d), m = locMin_(d);
  for (let i = 0; i < 8; i++) {
    const day = shift_(hoy, i), w = plDow_(day); if (w === 0) continue;
    const v = w === 6 ? cfg.fs : cfg.lv;
    if (i === 0 && m >= hm2m_(v[0])) continue;
    const h = v[0].replace(/^0/, '');
    return (i === 0 ? 'hoy' : i === 1 ? 'mañana' : 'el ' + ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][w]) + ' a partir de las ' + h;
  }
  return 'en cuanto abramos';
}
function horarioLinea_(t) {
  const cfg = plCfg_(), h = x => x.replace(/^0/, '');
  const base = '🕘 Nuestro horario de atención es de lunes a viernes de ' + h(cfg.lv[0]) + ' a ' + h(cfg.lv[1]) + ' y los sábados de ' + h(cfg.fs[0]) + ' a ' + h(cfg.fs[1]) + '.';
  return base + (atencionAbierta_(t) ? ' Te respondemos en un rato.' : ' Te escribimos <b>' + proximaAtencion_(t) + '</b>. Mientras, en tu enlace puedes resolver dudas con Aurora, nuestra asistente.');
}
if (typeof pmail_ === 'function') {
  const _pmail30 = pmail_;
  pmail_ = function (to, subject, title, lines, button, link, badge, att) {
    if (/^Hemos recibido tu solicitud/.test(String(subject || '')) && Array.isArray(lines)) lines = lines.concat([horarioLinea_()]);
    return _pmail30(to, subject, title, lines, button, link, badge, att);
  };
}

/* ---------- Automatismos de cada hora ---------- */
const SOL_EMPRESA_RE = /^(Información · (Flota de empresa|Coche de empresa|Camión|Cabeza tractora|Autobús)|Empresa · )/;
function autoHora_() {
  const h = Number(Utilities.formatDate(new Date(), APP.zona, 'H')), hoy = day_(), lab = plLab_(hoy);
  const paso = (n, f) => { try { f(); } catch (e) { console.error(n, e); } };
  paso('gastos de fuera', () => bump_('Contabilidad'));   // los gastos que deja la revisión diaria se ven en menos de una hora
  if (h >= 5 && h <= 23) paso('calendario', () => calSync_(7));
  paso('urgentes', autoUrgentes_);
  paso('borradores de solicitudes', () => autoBorradoresSol_(3));
  if (h >= 10 && h <= 19) paso('recordatorio de presupuestos', autoRecordatorios_);
  if (lab && h >= 10 && h <= 18) paso('reactivación', autoReactivar_);
  // Captación nocturna en dos pasos (cada uno en su hora, para no pasar del tiempo máximo): 1) buscar empresas, 2) estudiar su web y preparar los correos
  if (h >= 2 && h <= 7) {
    if (props_().getProperty('CAPT_NOCHE') !== hoy) { props_().setProperty('CAPT_NOCHE', hoy); paso('captación: búsqueda', captacionBuscar_); }
    else if (props_().getProperty('CAPT_BOR') !== hoy) { props_().setProperty('CAPT_BOR', hoy); paso('captación: correos', captacionCorreos_); }
  }
  if (h >= 7 && props_().getProperty('HER_DIA') !== hoy) { props_().setProperty('HER_DIA', hoy); paso('herramientas', autoHerramientas_); }
  const fin = hm2m_((lab ? plCfg_().lv : plCfg_().fs)[1]);
  if (h * 60 >= fin && plDow_(hoy) !== 0 && props_().getProperty('PLAN_CIERRE') !== hoy) { props_().setProperty('PLAN_CIERRE', hoy); paso('cierre del día', () => cierreDia_(hoy)); }
  flushMail_();
}
/** Empresas y flotas nuevas: correo URGENTE y punto rojo en la app. */
function autoUrgentes_() {
  const ult = props_().getProperty('AUTO_URG_ULT') || new Date(Date.now() - 2 * 36e5).toISOString(), ahora = iso_();
  const hits = [];
  read_('Solicitudes').filter(s => String(s.fecha) > ult && (SOL_EMPRESA_RE.test(s.resumen || '') || (s.sel && s.sel.empresa)))
    .forEach(s => hits.push({ ref: 'urg:' + s.id, texto: (s.sel && s.sel.empresa ? 'Pedido de empresa: ' : 'Empresa o flota pide información: ') + (s.nombre || '') + ' · ' + (s.resumen || '') + (s.telefono ? ' · ' + s.telefono : ''), enlace: '#/solicitud/' + s.id }));
  read_('Contactos').filter(c => String(c.creado) > ult && /empresa/i.test(c.tipo || '') && ['Web', 'App'].indexOf(c.origen) >= 0)
    .forEach(c => hits.push({ ref: 'urg:' + c.id, texto: 'Empresa nueva desde la web: ' + c.nombre + (c.telefono ? ' · ' + c.telefono : ''), enlace: '#/contacto/' + c.id }));
  read_('Cuentas').filter(a => String(a.creado) > ult && (a.tipo === 'empresa' || (a.colabSol && a.colabSol.estado === 'Pendiente')))
    .forEach(a => hits.push({ ref: 'urg:' + a.id, texto: (a.tipo === 'empresa' ? 'Cuenta de empresa nueva: ' : 'Solicitud de colaborador: ') + (a.empresaNombre || a.nombre) + ' · ' + a.email, enlace: '#/clientes' }));
  hits.filter(x => !autoHecho_(x.ref)).forEach(x => {
    autoLog_('Urgente', x.texto, x.ref, true, x.enlace);
    pmail_(ownerMail_(), '🔴 URGENTE · ' + x.texto.slice(0, 90), 'Ha entrado una empresa', [esc_(x.texto), 'Las empresas y flotas se atienden aunque sea fuera de horario. En la app lo tienes marcado en rojo.'], 'Abrir en la app', APP.appUrl + x.enlace, 'Urgente');
  });
  props_().setProperty('AUTO_URG_ULT', ahora);
}
/** Presupuesto revisado sin respuesta del cliente en 3 días: recordatorio amable (una vez). */
function autoRecordatorios_() {
  const lim = Date.now() - 3 * 864e5;
  read_('Solicitudes').filter(s => s.estado === 'Presupuesto revisado' && s.revisado && Date.parse(s.revisado) < lim && Date.parse(s.revisado) > Date.now() - 30 * 864e5 && mailOk_(s.email || ''))
    .forEach(s => {
      const ref = 'recP:' + s.id; if (autoHecho_(ref)) return;
      const resp = (s.chat || []).some(m => m.de === 'cliente' && String(m.at) > String(s.revisado)); if (resp) return;
      pmail_(s.email, '¿Te ayudamos a reservar? · ' + s.numero, 'Tu presupuesto sigue reservado', ['Hola, ' + esc_(String(s.nombre || '').split(' ')[0]) + ':', 'Hace unos días te enviamos tu presupuesto para <b>' + esc_(s.resumen || 'tu vehículo') + '</b>. ¿Te ha surgido alguna duda?', 'Si te encaja, eliges el día en tu enlace en un minuto. Y si prefieres hablarlo, respóndenos a este correo o escríbenos al 614 065 526.'], 'Ver mi presupuesto', clientUrl_() + '#s=' + s.token, s.numero);
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Recordatorio automático enviado por correo (3 días sin respuesta).' }]);
      locked_(() => { const x = read_('Solicitudes').find(y => y.id === s.id); if (x) { x.chat = s.chat; x.actualizado = iso_(); update_('Solicitudes', x); } });
      autoLog_('Recordatorio', 'Recordatorio de presupuesto a ' + s.nombre + ' (' + s.numero + ')', ref, false, '#/solicitud/' + s.id);
    });
}
/** Particulares que llevan 6 meses sin venir: oferta para volver (una vez por semestre, máx. 10 al día). */
function autoReactivar_() {
  if (props_().getProperty('REACT_DIA') === day_()) return;
  props_().setProperty('REACT_DIA', day_());
  const S = read_('Servicios'), sols = read_('Solicitudes'), ult = {};
  S.filter(s => s.cerrado).forEach(s => { const t = Date.parse(s.cerrado); if (!ult[s.cliente] || t > ult[s.cliente]) ult[s.cliente] = t; });
  let n = 0;
  read_('Clientes').filter(c => c.tipo === 'particular' && c.activo !== false && ult[c.id]).forEach(c => {
    if (n >= 10) return;
    const dias = (Date.now() - ult[c.id]) / 864e5; if (dias < 180 || dias > 240) return;
    const ref = 'react:' + c.id + ':' + new Date(ult[c.id]).toISOString().slice(0, 10); if (autoHecho_(ref)) return;
    const sol = sols.filter(x => x.cliente === c.id && mailOk_(x.email || '')).slice(-1)[0], mail = (sol && sol.email) || emailsOf_(c)[0];
    if (!mail) return;
    pmail_(mail, 'Han pasado 6 meses: ¿lo dejamos otra vez como nuevo?', 'Toca mantenimiento', ['Hola, ' + esc_(String((sol && sol.nombre) || c.nombre).split(' ')[0]) + ':', 'Hace unos 6 meses dejamos tu vehículo como nuevo. Es buen momento para un mantenimiento: así no se acumula la suciedad y el interior se conserva mejor.', 'Pide tu presupuesto en un minuto y, si tienes un bono, úsalo desde tu área.', '<span style="color:#8a9ba4;font-size:12px">Si no quieres recibir estos avisos, responde «BAJA» y no te escribiremos más.</span>'], 'Pedir presupuesto', clientUrl_() + '#nuevo', 'Mantenimiento');
    autoLog_('Reactivación', 'Oferta de mantenimiento a ' + c.nombre + ' (6 meses sin venir)', ref, false, '#/ficha/' + c.id);
    n++;
  });
}
/** Borrador de respuesta comercial para solicitudes nuevas (lo revisas y lo envías tú). */
function autoBorradoresSol_(max) {
  if (!props_().getProperty('CLAUDE_KEY')) return 0;
  const B = read_('Borradores'), hechos = {}; B.forEach(b => { if (b.tipo === 'Solicitud') hechos[b.ref] = 1; });
  const L = read_('Solicitudes').filter(s => s.estado === 'Recibida' && !hechos[s.id] && Date.now() - Date.parse(s.fecha) < 3 * 864e5).slice(0, max || 3);
  L.forEach(s => {
    const ctx = { nombre: s.nombre, resumen: s.resumen, vehiculo: s.vehiculo, lugar: P_PLACES[Number(s.sel && s.sel.w)] || '', total: s.total, diaPreferido: s.propuesto || '', mensajes: (s.chat || []).slice(-6).map(m => m.de + ': ' + clean_(m.texto, 300)), empresa: SOL_EMPRESA_RE.test(s.resumen || '') };
    const sys = 'Eres Enrique, dueño de Efecto Mariposa Clean (limpieza profesional de autocaravanas, campers, caravanas, coches y furgonetas en la Comunidad de Madrid). Escribe la PRIMERA respuesta a esta solicitud, en español de España, cercana, profesional y breve (4-7 frases). ' +
      'Agradece, confirma lo que pide, resuelve lo que pregunte, y propone el siguiente paso claro: elegir día en su enlace (la reserva se confirma con una señal del 50 %) o, si es una empresa/flota, una llamada corta para conocer el volumen. No inventes precios distintos del total indicado; si el total es 0, di que preparas un precio a medida. No pongas asunto ni firma larga: termina con «Un saludo, Enrique». Devuelve SOLO JSON {"texto":"..."}.';
    let r = null; try { r = claudeFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify(ctx) }] }], generationConfig: { responseMimeType: 'application/json' }, _rapido: true }); } catch (e) {}
    const j = r && r.text ? iaJson_(r.text) : null;
    if (!j || !j.texto) return;
    insert_('Borradores', { id: 'b' + uid_().slice(0, 8), tipo: 'Solicitud', ref: s.id, nombre: s.nombre, email: s.email, asunto: 'Respuesta a ' + s.numero, texto: clean_(j.texto, 3000), estado: 'Pendiente', motivo: s.resumen || '', creado: iso_(), resuelto: '', por: '' });
  });
  return L.length;
}
/** Al terminar la jornada, lo que no se ha hecho pasa al siguiente día laborable. */
function cierreDia_(hoy) {
  const sig = plNextLab_(hoy);
  const n = locked_(() => {
    const sh = penSheet_(), L = penRead_().filter(t => !t.hecho && t.dia && t.dia <= hoy && (!t.quien || t.quien === 'Enrique' || t.quien === 'María'));
    L.forEach(t => { t.dia = sig; t.aplazada = (Number(t.aplazada) || 0) + 1; sh.getRange(t.fila, 1, 1, PEN_COLS.length).setValues([penRow_(t)]); });
    return L.length;
  });
  if (n) autoLog_('Cierre', n + (n > 1 ? ' tareas pasan' : ' tarea pasa') + ' al ' + plDiaTxt_(sig) + '.', 'cierre:' + hoy, false, '#/pendientes');
  return n;
}
/** Herramientas: avisos de cobro (5 días antes) y avanza la fecha de las ya cobradas. */
function autoHerramientas_() {
  const hoy = day_(), en5 = shift_(hoy, 5);
  locked_(() => read_('Herramientas').forEach(h => {
    if (h.activa === false || h.activa === 'FALSE' || !h.proximoCobro) return;
    let d = dayOk_(h.proximoCobro), cambia = false;
    while (d && d < hoy && (h.periodo === 'Mensual' || h.periodo === 'Anual')) { d = herSumar_(d, h.periodo); cambia = true; }
    if (cambia) { h.proximoCobro = d; h.actualizado = iso_(); update_('Herramientas', h); }
    if (d && d >= hoy && d <= en5 && Number(h.coste) > 0) {
      const ref = 'cobro:' + h.id + ':' + d; if (!autoHecho_(ref)) autoLog_('Cobro', h.nombre + ': cobro de ' + eurP_(Number(h.coste)) + ' el ' + plDiaTxt_(d) + '.', ref, false, '#/herramientas');
    }
  }));
}
function herSumar_(d, periodo) { const x = new Date(d + 'T12:00:00Z'); if (periodo === 'Anual') x.setUTCFullYear(x.getUTCFullYear() + 1); else x.setUTCMonth(x.getUTCMonth() + 1); return x.toISOString().slice(0, 10); }

/* ---------- Borradores (captación y respuestas) ---------- */
function borList_(d, u) {
  orgSolo_(u);
  const L = read_('Borradores').sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
  const C = read_('Contactos');
  const pend = L.filter(b => b.estado === 'Pendiente').map(b => { const c = b.tipo !== 'Solicitud' ? C.find(x => x.id === b.ref) : null; return Object.assign({}, b, c ? { telefono: c.telefono, ubicacion: c.ubicacion, fase: c.fase, prioridad: c.prioridad } : {}); });
  const ult = props_().getProperty('BUSQ_ULT');
  pend.forEach(b => { b.puntos = String(b.puntos || '').split('|').filter(Boolean); const g = CAPT_GRUPOS[b.grupo]; b.grupoNombre = g ? g.nombre : ''; b.pdfOk = !!(g && capPdfs_()[b.grupo]); b.webUrl = g ? CAPT_WEB + g.web : ''; });
  return { pendientes: pend, hechos: L.filter(b => b.estado === 'Enviado' || b.estado === 'Descartado' || b.estado === 'Omitido').slice(0, 40), ultimaBusqueda: ult ? JSON.parse(ult) : null, objetivo: capObjetivo_(),
    embudo: { nuevas: C.filter(c => !c.cliente && c.fase === 'Nuevo').length, contactadas: C.filter(c => !c.cliente && c.fase === 'Contactado').length, presupuesto: C.filter(c => !c.cliente && c.fase === 'Presupuesto enviado').length, ganadas: C.filter(c => c.fase === 'Ganado').length } };
}
function borSend_(d, u) {
  orgSolo_(u);
  const b0 = read_('Borradores').find(x => x.id === d.id); if (!b0) fail_('Ese borrador ya no existe.');
  if (b0.estado !== 'Pendiente') fail_('Este borrador ya está ' + String(b0.estado).toLowerCase() + '.');
  const texto = clean_(d.texto !== undefined ? d.texto : b0.texto, 4000), asunto = clean_(d.asunto !== undefined ? d.asunto : b0.asunto, 160);
  if (!texto) fail_('El correo está vacío.');
  if (b0.tipo === 'Solicitud') {
    solMsg_({ id: b0.ref, texto: texto.slice(0, 1000) }, u);
  } else {
    const email = clean_(d.email || b0.email, 120).toLowerCase(); if (!mailOk_(email)) fail_('Correo de destino no válido.');
    const gr = CAPT_GRUPOS[b0.grupo], pdfId = d.pdf && gr ? (capPdfs_()[b0.grupo] || '') : '';
    let att = null; if (pdfId) { try { att = DriveApp.getFileById(pdfId).getBlob(); } catch (e) { fail_('No encuentro la presentación en PDF de este grupo en Drive.'); } }
    pmail_(email, asunto, asunto, capCuerpo_(texto, b0), gr ? 'Ver cómo trabajamos' : '', gr ? CAPT_WEB + gr.web : '', 'Efecto Mariposa', att);
    d._pdf = !!att;
    locked_(() => {
      const c = read_('Contactos').find(x => x.id === b0.ref); if (!c) return;
      if (c.fase === 'Nuevo' || c.fase === 'Dormido') c.fase = 'Contactado';
      c.notas = (c.notas || []).concat([note_(u, 'Correo ' + (b0.tipo === 'Reintento' ? 'de reintento' : 'de presentación') + ' enviado desde la app: «' + asunto + '»' + (d._pdf ? ' (con la presentación en PDF)' : '') + '.', 'Email')]);
      c.proxAccion = 'Llamar si no responde al correo'; c.proxFecha = shift_(day_(), 7); c.revisar = false; c.actualizado = iso_();
      try { c.evento = calFollow_(c.evento, c.proxFecha, c.proxAccion, c.nombre, c.telefono); } catch (e) {}
      update_('Contactos', c);
    });
  }
  return locked_(() => { const b = read_('Borradores').find(x => x.id === d.id); b.estado = 'Enviado'; b.texto = texto; b.asunto = asunto; b.resuelto = iso_(); b.por = u.nombre; if (d._pdf) b.pdf = 'Sí'; update_('Borradores', b); return b; });
}
function borDescartar_(d, u) {
  orgSolo_(u);
  return locked_(() => { const b = read_('Borradores').find(x => x.id === d.id); if (!b) fail_('Ese borrador ya no existe.'); b.estado = 'Descartado'; b.motivo = clean_(d.motivo, 200) || b.motivo; b.resuelto = iso_(); b.por = u.nombre; update_('Borradores', b); return b; });
}
function borGenerar_(d, u) { orgSolo_(u); if (!props_().getProperty('CLAUDE_KEY')) fail_('Falta la clave de Claude (Inteligencia artificial › Motor de Aurora).'); return borradoresCaptacion_(Math.max(1, Math.min(10, Number(d.n) || 5))); }

/* ---------- Herramientas y créditos ---------- */
function herRead_() {
  return read_('Herramientas').filter(h => h.nombre).map(h => {
    const coste = Number(h.coste) || 0, porU = Number(h.porUnidad) || 0, cred = h.creditos === '' || h.creditos == null ? null : Number(h.creditos);
    return Object.assign({}, h, { activa: !(h.activa === false || h.activa === 'FALSE'), coste: coste, costeMes: h.periodo === 'Anual' ? r2_(coste / 12) : h.periodo === 'Mensual' ? coste : 0, creditos: cred, porUnidad: porU, unidadesQuedan: cred != null && porU > 0 ? Math.floor(cred / porU) : null, proximoCobro: dayOk_(h.proximoCobro) || '' });
  });
}
function herList_(d, u) {
  orgSolo_(u);
  const L = herRead_(), act = L.filter(h => h.activa);
  return { herramientas: L, totalMes: r2_(act.reduce((t, h) => t + h.costeMes, 0)), totalAnio: r2_(act.reduce((t, h) => t + h.costeMes * 12, 0)) };
}
function herSave_(d, u) {
  orgSolo_(u);
  const nombre = clean_(d.nombre, 80); if (!nombre && !d.id) fail_('Escribe el nombre de la herramienta.');
  return locked_(() => {
    const prev = d.id ? read_('Herramientas').find(x => x.id === d.id) : null;
    if (d.id && !prev) fail_('Esa herramienta ya no existe.');
    const h = Object.assign({}, prev || { id: 'h' + uid_().slice(0, 8), activa: true });
    if (d.nombre !== undefined) h.nombre = nombre || h.nombre;
    ['categoria', 'uso', 'unidad', 'web', 'notas'].forEach(k => { if (d[k] !== undefined) h[k] = clean_(d[k], k === 'notas' ? 600 : 160); });
    if (d.coste !== undefined) h.coste = money_(d.coste);
    if (d.periodo !== undefined) h.periodo = HER_PERIODOS.indexOf(d.periodo) >= 0 ? d.periodo : 'Mensual';
    if (d.proximoCobro !== undefined) h.proximoCobro = dayOk_(d.proximoCobro) || '';
    if (d.creditos !== undefined) h.creditos = d.creditos === '' || d.creditos == null ? '' : Math.max(0, Number(String(d.creditos).replace(',', '.')) || 0);
    if (d.porUnidad !== undefined) h.porUnidad = Math.max(0, Number(String(d.porUnidad).replace(',', '.')) || 0);
    if (d.activa !== undefined) h.activa = !!d.activa;
    h.actualizado = iso_();
    if (prev) update_('Herramientas', h); else insert_('Herramientas', h);
    return herRead_().find(x => x.id === h.id);
  });
}

/* ---------- Dinero ---------- */
function dinGrupo_(cat) { const g = DIN_GRUPOS.find(x => x[1].indexOf(cat) >= 0); return g ? g[0] : 'Otros'; }
function dinTrim_(fecha) { return Math.floor((Number(String(fecha).slice(5, 7)) - 1) / 3) + 1; }
function dinero_(d, u) {
  orgSolo_(u);
  const hoy = day_(), anio = String(d.anio || hoy.slice(0, 4)).slice(0, 4);
  const F = read_('Facturas').filter(f => f.estado !== 'Anulada' && String(f.fecha).slice(0, 4) === anio);
  const G = read_('Contabilidad').filter(m => m.tipo === 'Gasto' && String(m.fecha).slice(0, 4) === anio);
  const cls = read_('Clientes');
  const ing = Array(12).fill(0), gas = Array(12).fill(0);
  F.forEach(f => { ing[Number(String(f.fecha).slice(5, 7)) - 1] += Number(f.imponible) || 0; });
  const base = m => Number(m.imponible) || (Number(m.total) || 0) / (1 + (Number(m.ivaPct) || 0) / 100);
  G.forEach(m => { gas[Number(String(m.fecha).slice(5, 7)) - 1] += base(m); });
  const meses = ing.map((x, i) => ({ mes: i + 1, ingresos: r2_(x), gastos: r2_(gas[i]), beneficio: r2_(x - gas[i]) }));
  const tIng = r2_(ing.reduce((a, b) => a + b, 0)), tGas = r2_(gas.reduce((a, b) => a + b, 0));
  // De dónde viene el dinero
  const fuentes = {};
  F.forEach(f => { const c = cls.find(x => x.id === f.cliente); const k = !c || c.tipo === 'particular' || c.nombre === PARTICULARES ? 'Particulares' : c.nombre; fuentes[k] = (fuentes[k] || 0) + (Number(f.imponible) || 0); });
  let fu = Object.keys(fuentes).map(k => ({ nombre: k, importe: r2_(fuentes[k]) })).sort((a, b) => b.importe - a.importe);
  if (fu.length > 6) { const resto = fu.slice(5).reduce((t, x) => t + x.importe, 0); fu = fu.slice(0, 5).concat([{ nombre: 'Otras empresas', importe: r2_(resto) }]); }
  // En qué se va
  const grupos = {}; DIN_GRUPOS.forEach(g => grupos[g[0]] = 0);
  G.forEach(m => { grupos[dinGrupo_(m.categoria)] += base(m); });
  const gastosGrupo = DIN_GRUPOS.map(g => ({ nombre: g[0], importe: r2_(grupos[g[0]]) })).filter(x => x.importe > 0).sort((a, b) => b.importe - a.importe);
  // IVA del trimestre en curso (o el último del año elegido)
  const tq = anio === hoy.slice(0, 4) ? dinTrim_(hoy) : 4;
  const repercutido = r2_(F.filter(f => dinTrim_(f.fecha) === tq).reduce((t, f) => t + (Number(f.iva) || 0), 0));
  const soportado = r2_(G.filter(m => dinTrim_(m.fecha) === tq && m.deducible !== 'No').reduce((t, m) => t + (m.ivaDed !== '' && m.ivaDed != null ? Number(m.ivaDed) || 0 : Number(m.iva) || 0), 0));
  const plazo = { 1: anio + '-04-20', 2: anio + '-07-20', 3: anio + '-10-20', 4: (Number(anio) + 1) + '-01-30' }[tq];
  // Pendiente de cobro
  const todasF = read_('Facturas').filter(f => f.estado !== 'Anulada');
  const pendCobro = r2_(todasF.reduce((t, f) => t + Math.max(0, (Number(f.total) || 0) - (f.cobros || []).reduce((s, c) => s + (Number(c.importe) || 0), 0)), 0));
  const porRevisar = read_('Contabilidad').filter(m => m.tipo === 'Gasto' && m.deducible === 'Pendiente').length;
  const plan = objPlan_(anio);
  return { anio: anio, meses: meses, ingresos: tIng, gastos: tGas, beneficio: r2_(tIng - tGas), margen: tIng ? Math.round((tIng - tGas) / tIng * 100) : null,
    fuentes: fu, gastosGrupo: gastosGrupo, iva: { trimestre: tq, repercutido: repercutido, soportado: soportado, aPagar: r2_(repercutido - soportado), plazo: plazo },
    pendienteCobro: pendCobro, porRevisar: porRevisar, objetivoAnual: plan ? plan.reduce((t, m) => t + m.objetivo, 0) : 0, objetivos: plan ? plan.map(m => m.objetivo) : null,
    lectura: dinLectura_(meses, anio, hoy, gastosGrupo, plan), ia: props_().getProperty('DIN_IA_' + anio) ? JSON.parse(props_().getProperty('DIN_IA_' + anio)) : null };
}
function dinLectura_(meses, anio, hoy, grupos, plan) {
  const out = [], mesN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const hasta = anio === hoy.slice(0, 4) ? Number(hoy.slice(5, 7)) : 12, L = meses.slice(0, hasta), con = L.filter(m => m.ingresos > 0);
  if (!con.length) return ['Aún no hay facturas este año.'];
  const mejor = con.slice().sort((a, b) => b.ingresos - a.ingresos)[0];
  out.push('Tu mejor mes fue ' + mesN[mejor.mes - 1] + ', con ' + eurP_(mejor.ingresos) + ' facturados (sin IVA).');
  const media = con.reduce((t, m) => t + m.ingresos, 0) / con.length;
  out.push('Facturas de media ' + eurP_(r2_(media)) + ' al mes.');
  const neg = L.filter(m => m.beneficio < 0 && (m.ingresos || m.gastos));
  out.push(neg.length ? neg.length + (neg.length > 1 ? ' meses' : ' mes') + ' en negativo: ' + neg.map(m => mesN[m.mes - 1]).join(', ') + '.' : 'Ningún mes en negativo.');
  if (hasta >= 2) { const a = L[hasta - 1], b = L[hasta - 2]; if (b.ingresos > 0) { const p = Math.round((a.ingresos - b.ingresos) / b.ingresos * 100); out.push(mesN[a.mes - 1].replace(/^./, c => c.toUpperCase()) + ' va ' + (p >= 0 ? '+' : '') + p + ' % frente a ' + mesN[b.mes - 1] + '.'); } }
  if (grupos.length) out.push('Donde más se va el dinero: ' + grupos[0].nombre.toLowerCase() + ' (' + eurP_(grupos[0].importe) + ').');
  if (plan) { const obj = plan.slice(0, hasta).reduce((t, m) => t + m.objetivo, 0), real = L.reduce((t, m) => t + m.ingresos, 0); if (obj) out.push('Frente al objetivo acumulado vas al ' + Math.round(real / obj * 100) + ' %.'); }
  return out;
}
function dineroIa_(d, u) {
  orgSolo_(u);
  if (!iaOn_()) fail_('Activa la inteligencia artificial para pedir la lectura a Aurora.');
  const x = dinero_(d, u);
  const sys = 'Eres el asesor financiero de Efecto Mariposa Clean (autónomo, limpieza móvil de vehículos en Madrid). Con estos números del año, escribe una lectura MUY breve para Enrique: 4 viñetas de máximo 18 palabras cada una (qué va bien, qué preocupa, una acción concreta para este mes y cómo va frente al objetivo). Español de España, directo. Devuelve SOLO JSON {"vinetas":["..."]}.';
  const r = claudeFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify({ anio: x.anio, meses: x.meses, ingresos: x.ingresos, gastos: x.gastos, margen: x.margen, fuentes: x.fuentes, gastos_por_grupo: x.gastosGrupo, iva: x.iva, objetivos: x.objetivos, hoy: day_() }) }] }], generationConfig: { responseMimeType: 'application/json' }, _rapido: true });
  const j = r && r.text ? iaJson_(r.text) : null;
  if (!j || !Array.isArray(j.vinetas)) fail_('Aurora no ha podido leer los números ahora. Prueba en un rato.');
  const o = { fecha: iso_(), vinetas: j.vinetas.slice(0, 5).map(v => clean_(v, 200)) };
  props_().setProperty('DIN_IA_' + x.anio, JSON.stringify(o));
  return o;
}

/* ---------- Objetivos ---------- */
function objPlan_(anio) { const p = jprop_('OBJ_PLAN_' + anio, null); return Array.isArray(p) && p.length === 12 ? p : null; }
function objMetas_() { return Object.assign({ empresas: 2, partDia: 1, colaboradores: 10, usuarios: 150 }, jprop_('OBJ_METAS', {})); }
function objPanel_(d, u) {
  orgSolo_(u);
  const hoy = day_(), anio = String(d.anio || (hoy < '2027-01-01' ? '2027' : hoy.slice(0, 4))).slice(0, 4);
  const plan = objPlan_(anio) || Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, temporada: '', objetivo: 0, k2: 0, part: 0, flota: 0, minimo: 0 }));
  const F = read_('Facturas').filter(f => f.estado !== 'Anulada' && String(f.fecha).slice(0, 4) === anio);
  const cls = read_('Clientes'), S = read_('Servicios').filter(s => String(s.creado).slice(0, 4) === anio);
  const tipoDe = id => { const c = cls.find(x => x.id === id); if (!c || c.tipo === 'particular' || c.nombre === PARTICULARES) return 'part'; return /k2/i.test(c.nombre) ? 'k2' : 'flota'; };
  const real = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, facturado: 0, k2: 0, part: 0, flota: 0 }));
  F.forEach(f => { real[Number(String(f.fecha).slice(5, 7)) - 1].facturado += Number(f.imponible) || 0; });
  S.forEach(s => { real[Number(String(s.creado).slice(5, 7)) - 1][tipoDe(s.cliente)]++; });
  real.forEach(r => r.facturado = r2_(r.facturado));
  const metas = objMetas_(), mesActual = hoy.slice(0, 4) === anio ? Number(hoy.slice(5, 7)) : (hoy.slice(0, 4) > anio ? 12 : 0);
  // días laborables transcurridos del mes actual
  let lab = 0; if (mesActual) { const m0 = anio + '-' + ('0' + mesActual).slice(-2) + '-01'; for (let x = m0; x <= hoy && x.slice(0, 7) === m0.slice(0, 7); x = shift_(x, 1)) if (plLab_(x)) lab++; }
  const partMes = mesActual ? real[mesActual - 1].part : 0;
  const empNuevas = cls.filter(c => c.tipo !== 'particular' && c.nombre !== PARTICULARES && String(c.creado).slice(0, 4) === anio).length;
  let colab = 0; try { colab = cls.filter(c => c.colab && c.colab.activo !== false).length + read_('Cuentas').filter(a => a.colab && a.activo !== false && !a.cliente).length; } catch (e) {}
  const usuarios = read_('Cuentas').filter(a => a.activo !== false).length;
  return { anio: anio, plan: plan, real: real, mesActual: mesActual,
    totalObjetivo: plan.reduce((t, m) => t + (Number(m.objetivo) || 0), 0), totalReal: r2_(real.reduce((t, m) => t + m.facturado, 0)),
    metas: [
      { k: 'empresas', titulo: 'Empresas nuevas en ' + anio, real: empNuevas, meta: metas.empresas },
      { k: 'partDia', titulo: 'Servicios de particulares al día (este mes)', real: lab ? Math.round(partMes / lab * 10) / 10 : 0, meta: metas.partDia },
      { k: 'colaboradores', titulo: 'Colaboradores activos', real: colab, meta: metas.colaboradores },
      { k: 'usuarios', titulo: 'Usuarios del área de clientes', real: usuarios, meta: metas.usuarios }
    ] };
}
function objMetasSave_(d, u) {
  orgSolo_(u);
  const m = objMetas_(); ['empresas', 'partDia', 'colaboradores', 'usuarios'].forEach(k => { if (d[k] !== undefined) m[k] = Math.max(0, Number(String(d[k]).replace(',', '.')) || 0); });
  props_().setProperty('OBJ_METAS', JSON.stringify(m));
  if (Array.isArray(d.plan) && d.plan.length === 12 && /^\d{4}$/.test(String(d.anio))) {
    const prev = objPlan_(d.anio) || [];
    props_().setProperty('OBJ_PLAN_' + d.anio, JSON.stringify(d.plan.map((x, i) => Object.assign({}, prev[i] || { mes: i + 1 }, { objetivo: Math.max(0, Math.round(Number(x.objetivo) || 0)) }))));
  }
  return objPanel_({ anio: d.anio }, u);
}

/* ---------- Contenido (lo rellena la revisión diaria con Metricool) ---------- */
function contenido_(d, u) {
  orgSolo_(u);
  const from = dayOk_(d.desde) || day_(), to = shift_(from, Math.max(1, Math.min(31, Number(d.dias) || 7)) - 1);
  const L = read_('Contenido').map(c => Object.assign({}, c, { fecha: dayOk_(c.fecha) || String(c.fecha).slice(0, 10) })).filter(c => c.fecha >= from && c.fecha <= to).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  let pub = []; try { pub = read_('Publicaciones').filter(p => String(p.fecha).slice(0, 10) >= from && String(p.fecha).slice(0, 10) <= to).map(p => ({ id: p.id, fecha: String(p.fecha).slice(0, 10), hora: '', red: p.red, formato: 'App', titulo: clean_(p.texto, 80), texto: p.texto, estado: p.estado })); } catch (e) {}
  const ult = read_('Contenido').map(c => String(c.actualizado || '')).sort().pop() || '';
  return { desde: from, hasta: to, items: L.concat(pub), actualizado: ult };
}

/* ---------- Migración y alta de tareas automáticas ---------- */
function organizaMigrate_() {
  try { ['Contactos', 'Borradores', 'Solicitudes'].forEach(bump_); } catch (e) {}   // v4.34: refresca lo que se cambió desde fuera de la app
  try { penSheet_(); penHeader_(); } catch (e) { console.error(e); }
  if (typeof obj27Seed_ === 'function' && !props_().getProperty('OBJ_PLAN_2027')) { try { props_().setProperty('OBJ_PLAN_2027', JSON.stringify(obj27Seed_())); } catch (e) { console.error(e); } }
  if (typeof herSeed_ === 'function' && !props_().getProperty('HER_SEED')) { try { const L = herSeed_(); if (L.length && sheet_('Herramientas').getLastRow() < 2) insertMany_('Herramientas', L.map(h => Object.assign({ id: 'h' + uid_().slice(0, 8), activa: true, actualizado: iso_() }, h))); props_().setProperty('HER_SEED', iso_()); } catch (e) { console.error(e); } }
}

/* Cada hora, además de lo de siempre: automatismos de dirección */
if (typeof tareasPortal === 'function') {
  const _tp30 = tareasPortal;
  tareasPortal = function () { const r = _tp30(); try { autoHora_(); } catch (e) { console.error(e); } return r; };
}
/* Al guardar una cita en la agenda, se recalcula el calendario (viajes y casa) */
if (typeof agendaSave_ === 'function') {
  const _ags30 = agendaSave_;
  agendaSave_ = function (d, u) { const r = _ags30(d, u); try { props_().deleteProperty('PLAN_SIG'); calSync_(7); } catch (e) { console.error(e); } return r; };
  if (typeof CRM_ACTIONS !== 'undefined' && CRM_ACTIONS.agendaSave) CRM_ACTIONS.agendaSave = agendaSave_;
  if (ACTIONS.agendaSave) ACTIONS.agendaSave = agendaSave_;
  if (typeof PORTAL_ACTIONS !== 'undefined' && PORTAL_ACTIONS.agendaSave) PORTAL_ACTIONS.agendaSave = agendaSave_;
}

Object.assign(PORTAL_ACTIONS, {
  miDia: miDia_, miSemana: miSemana_, planCfgSave: planCfgSave_, calSyncAhora: calSyncAhora_, hoyVisto: hoyVisto_,
  borList: borList_, borSend: borSend_, borDescartar: borDescartar_, borGenerar: borGenerar_,
  herList: herList_, herSave: herSave_, dinero: dinero_, dineroIa: dineroIa_,
  objPanel: objPanel_, objMetasSave: objMetasSave_, contenido: contenido_
});

/* ---------- v4.31 · Captación a medida: grupos, web de cada empresa, Gmail y cantidad automática ---------- */
const CAPT_WEB = 'https://www.efectomariposaclean.es/';
const CAPT_GRUPOS = {
  alquiler: { nombre: 'Alquiler de autocaravanas y campers', web: 'limpieza-alquiler-autocaravanas.html', enfoque: 'limpieza entre alquileres, refuerzo en Semana Santa y verano sin contratar personal, ozono contra olores, preparación para venta; propuesta: limpieza de prueba en su base y después mantenimiento de la flota' },
  taller: { nombre: 'Talleres y concesionarios de caravaning', web: 'colaboradores.html', enfoque: 'COLABORACIÓN: que entreguen cada vehículo reparado, tras la ITV o el invernaje, además limpio; ellos lo ofrecen, nosotros lo hacemos y les damos comisión por cada servicio; sin ocupar su taller; propuesta: visita corta de 15 minutos' },
  ocasion: { nombre: 'Concesionarios y vehículos de ocasión', web: 'limpieza-concesionarios.html', enfoque: 'preparación de vehículos para fotos, exposición y entrega (interior a fondo, tapicerías, plásticos, ozono), mantenimiento del stock en campa y coches de cortesía; se venden antes; propuesta: preparar un vehículo de prueba de su stock' },
  camping: { nombre: 'Campings y parkings de autocaravanas', web: 'colaboradores.html', enfoque: 'COLABORACIÓN: servicio de limpieza para sus clientes en sus instalaciones, con agua y generador propios, sin coste ni gestión para el camping y con comisión por servicio; cartel y QR para sus clientes; propuesta: visita para enseñarles cómo funcionaría' },
  flota: { nombre: 'Flotas, transportes y mudanzas', web: 'flotas.html', enfoque: 'limpieza de cabinas de camión, tractora y furgoneta (caja de carga opcional) en su nave sin parar la flota, desinfección con ozono para vehículos compartidos, plan mensual o trimestral, control por matrícula; propuesta: prueba con varias cabinas' },
  servicio: { nombre: 'VTC, taxi, autoescuelas, renting y vehículos de servicio', web: 'limpieza-vtc-taxi.html', enfoque: 'limpieza interior y desinfección con ozono periódica de vehículos de uso intensivo, en su base, plan mensual o trimestral; mejores valoraciones e higiene demostrable; propuesta: limpieza de prueba de un vehículo' }
};
const MAIL_GEN = /^(gmail|hotmail|outlook|yahoo|icloud|live|msn|me|aol|protonmail|telefonica|movistar)\./i;
function capPdfs_() { return Object.assign({}, typeof capPdfsSeed_ === 'function' ? capPdfsSeed_() : {}, jprop_('CAPT_PDFS', {})); }
function capCfg_() { return Object.assign({ cap: 10, hasta: '2026-12-24', despues: 5 }, jprop_('CAPT_CFG', {})); }
/** Cuántos correos preparar esta noche: el tope menos lo que sigue sin revisar y menos si se acumulan las llamadas de seguimiento. */
function capObjetivo_() {
  const cfg = capCfg_(), hoy = day_(), tope = hoy <= cfg.hasta ? cfg.cap : cfg.despues;
  let pend = 0; try { pend = read_('Borradores').filter(b => b.estado === 'Pendiente' && b.tipo !== 'Solicitud').length; } catch (e) {}
  const venc = read_('Contactos').filter(c => !c.cliente && ['Contactado', 'Presupuesto enviado'].indexOf(c.fase) >= 0 && c.proxFecha && c.proxFecha < hoy).length;
  return { n: Math.max(0, tope - pend - Math.floor(venc / 5)), tope: tope, pendientes: pend, vencidos: venc };
}
function capDominios_(c) {
  const out = [];
  String(c.email || '').split(/[\s,;]+/).filter(x => /@/.test(x)).forEach(m => { const d = m.split('@')[1].toLowerCase(); if (MAIL_GEN.test(d)) out.push(m.toLowerCase()); else out.push(d); });
  const w = capWebDe_(c); if (w) { const d = w.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase(); if (d && out.indexOf(d) < 0 && !/facebook|instagram|google|wix|linktr/.test(d)) out.push(d); }
  return out.filter(Boolean).slice(0, 3);
}
function capWebDe_(c) { const t = (c.notas || []).map(n => n.texto || '').join(' '); const m = t.match(/Web:\s*(\S+)/i) || t.match(/(https?:\/\/[^\s)]+)/i); return m ? m[1].replace(/[.,;]+$/, '') : ''; }
/** ¿Hubo alguna vez correos con esta empresa? (enviados, recibidos o archivados) */
function capGmail_(c) {
  const dom = capDominios_(c); if (!dom.length) return { n: 0 };
  try {
    const q = '{' + dom.map(d => 'from:' + d + ' to:' + d).join(' ') + '} in:anywhere';
    const th = GmailApp.search(q, 0, 5);
    if (!th.length) return { n: 0 };
    const fechas = th.map(t => t.getLastMessageDate()).sort((a, b) => b - a);
    return { n: th.length, ultima: fechas[0].toISOString(), asuntos: th.slice(0, 3).map(t => clean_(t.getFirstMessageSubject(), 90)) };
  } catch (e) { console.error('Gmail', e); return { n: 0, error: true }; }
}
function capWebTexto_(url) {
  if (!url) return '';
  try {
    const r = UrlFetchApp.fetch(/^https?:/.test(url) ? url : 'https://' + url, { muteHttpExceptions: true, followRedirects: true, validateHttpsCertificates: false });
    if (r.getResponseCode() >= 400) return '';
    return String(r.getContentText()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1500);
  } catch (e) { return ''; }
}
function capHistorial_(c, g) {
  const notas = (c.notas || []).slice(-4).map(n => String(n.fecha || n.at || '').slice(0, 10) + ': ' + clean_(n.texto, 160)).join(' · ');
  return [g && g.n ? g.n + ' correo(s) en Gmail, el último el ' + String(g.ultima).slice(0, 10) + (g.asuntos && g.asuntos.length ? ' («' + g.asuntos[0] + '»)' : '') : '', 'Fase: ' + (c.fase || '—'), notas].filter(Boolean).join(' · ');
}
/** Correos a medida: primero empresas nunca contactadas (comprobado en el CRM y en Gmail); reintentos solo tras 6 meses sin respuesta. */
function borradoresCaptacion_(max) {
  max = Math.max(0, Number(max) || 0); if (!max) return { nuevos: 0, reintentos: 0, omitidos: 0 };
  const t0 = Date.now(), B = read_('Borradores'), ya = {}, reciente = {};
  B.forEach(b => { if (b.tipo === 'Solicitud') return; ya[b.ref] = 1; if (Date.now() - Date.parse(b.creado) < 180 * 864e5) reciente[b.ref] = 1; });
  const C = read_('Contactos').filter(c => !c.cliente && /empresa/i.test(c.tipo || 'Empresa') && mailOk_(String(c.email || '').split(/[\s,;]+/)[0]));
  const cand = C.filter(c => c.fase === 'Nuevo' && !ya[c.id]).sort((a, b) => (a.prioridad === 'A' ? 0 : 1) - (b.prioridad === 'A' ? 0 : 1) || String(b.creado).localeCompare(String(a.creado)));
  const lote = [], omitidos = [], viejosGmail = [];
  for (let i = 0; i < cand.length && lote.length < max && i < max * 3 && Date.now() - t0 < 120000; i++) {
    const c = cand[i], g = capGmail_(c);
    if (g.n) {
      if (Date.now() - Date.parse(g.ultima) > 180 * 864e5) viejosGmail.push({ c: c, g: g });
      else omitidos.push({ c: c, g: g });
      continue;
    }
    lote.push({ c: c, tipo: 'Captación', g: null });
  }
  let hueco = Math.max(0, Math.min(2, max - lote.length));
  viejosGmail.slice(0, hueco).forEach(x => lote.push({ c: x.c, tipo: 'Reintento', g: x.g }));
  hueco = Math.max(0, Math.min(2, max - lote.length));
  if (hueco) C.filter(c => ['Contactado', 'Presupuesto enviado', 'Dormido'].indexOf(c.fase) >= 0 && !reciente[c.id] && Date.now() - Date.parse(c.actualizado || c.creado) > 180 * 864e5 && !lote.some(x => x.c.id === c.id)).slice(0, hueco)
    .forEach(c => lote.push({ c: c, tipo: 'Reintento', g: capGmail_(c) }));
  // Las que ya tienen correos recientes en Gmail no se tratan como nuevas: quedan apuntadas para no volver a mirarlas
  if (omitidos.length) {
    insertMany_('Borradores', omitidos.map(x => ({ id: 'b' + uid_().slice(0, 8), tipo: 'Captación', ref: x.c.id, nombre: x.c.nombre, email: String(x.c.email).split(/[\s,;]+/)[0], asunto: '', texto: '', estado: 'Omitido', motivo: 'Ya hay correos con esta empresa (último: ' + String(x.g.ultima).slice(0, 10) + ')', creado: iso_(), resuelto: iso_(), por: 'Aurora', grupo: '', web: '', historial: capHistorial_(x.c, x.g), puntos: '', pdf: '' })));
    locked_(() => omitidos.forEach(x => { const c = read_('Contactos').find(y => y.id === x.c.id); if (!c) return; c.notas = (c.notas || []).concat([note_(AUTO_SYS, '📬 Aurora ha visto en Gmail correos con esta empresa (último el ' + String(x.g.ultima).slice(0, 10) + '). No se le prepara correo nuevo: revisa la conversación.', 'Nota')]); c.revisar = true; c.actualizado = iso_(); update_('Contactos', c); }));
  }
  if (!lote.length) return { nuevos: 0, reintentos: 0, omitidos: omitidos.length };
  const ctx = lote.map((x, i) => ({ i: i, tipo: x.tipo, empresa: x.c.nombre, municipio: x.c.ubicacion, vehiculos: x.c.vehiculo, notas: (x.c.notas || []).slice(-3).map(n => clean_(n.texto, 400)).join(' | '), web: Date.now() - t0 < 200000 ? capWebTexto_(capWebDe_(x.c)) : '', historial: x.tipo === 'Reintento' ? capHistorial_(x.c, x.g) : '' }));
  const grupos = Object.keys(CAPT_GRUPOS).map(k => k + ' = ' + CAPT_GRUPOS[k].nombre + ' → ' + CAPT_GRUPOS[k].enfoque).join('\n');
  const sys = 'Eres Enrique, dueño de Efecto Mariposa Clean: limpieza profesional de vehículos (autocaravanas, campers, caravanas, coches, furgonetas, camiones) en la Comunidad de Madrid, en la sede del cliente o en nuestra base de San Martín de la Vega, con equipo propio (agua y generador), checklist por vehículo, fotos y albarán digital. ' +
    'Para cada empresa: 1) lee lo que hacen (notas y texto de su web) y elige UN grupo de esta lista:\n' + grupos + '\n2) Escribe un correo personalizado de verdad, en español de España, de usted/vosotros según el tono de la empresa (si dudas, «vosotros» cercano), 5-8 frases, sin precios y sin adjuntos ni enlaces dentro del texto. Menciona algo concreto de su negocio que demuestre que lo conoces. Usa el enfoque de su grupo y el siguiente paso propuesto. ' +
    'Termina ofreciendo: «Si os resulta útil, os envío nuestra presentación en PDF.» y después «Un saludo,\\nEnrique · Efecto Mariposa Clean · 614 065 526». Última línea: «Si no os interesa recibir más información, respondedme y no volveré a escribiros.» ' +
    'Para tipo «Reintento» lee el historial: no repitas lo de la otra vez, no reproches, cuenta brevemente una novedad del año (área de clientes y empresas, albarán con fotos, bonos de mantenimiento, programa de colaboradores) y sé más corto. ' +
    '3) «puntos»: 3 frases muy cortas (máx. 9 palabras) con lo que gana esa empresa, para un recuadro visual. 4) «resumen»: a qué se dedican, en una línea. ' +
    'Devuelve SOLO JSON {"correos":[{"i":0,"grupo":"alquiler","asunto":"...","texto":"...","puntos":["...","...","..."],"resumen":"..."}]}.';
  let r = null; try { r = claudeFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify(ctx) }] }], generationConfig: { responseMimeType: 'application/json' } }); } catch (e) { console.error(e); }
  const j = r && r.text ? iaJson_(r.text) : null, L = j && Array.isArray(j.correos) ? j.correos : [];
  const filas = [];
  L.forEach(m => {
    const x = lote[Number(m.i)]; if (!x || !m.texto) return;
    const grupo = CAPT_GRUPOS[m.grupo] ? m.grupo : 'flota';
    filas.push({ id: 'b' + uid_().slice(0, 8), tipo: x.tipo, ref: x.c.id, nombre: x.c.nombre, email: String(x.c.email).split(/[\s,;]+/)[0], asunto: clean_(m.asunto, 160) || 'Limpieza de vuestros vehículos en 2027', texto: clean_(m.texto, 4000), estado: 'Pendiente', motivo: clean_(m.resumen, 200) || x.c.ubicacion || '', creado: iso_(), resuelto: '', por: '', grupo: grupo, web: capWebDe_(x.c), historial: x.tipo === 'Reintento' ? capHistorial_(x.c, x.g) : '', puntos: (Array.isArray(m.puntos) ? m.puntos : []).slice(0, 3).map(p => clean_(p, 80).replace(/\|/g, '/')).join('|'), pdf: '' });
  });
  if (filas.length) insertMany_('Borradores', filas);
  return { nuevos: filas.filter(f => f.tipo === 'Captación').length, reintentos: filas.filter(f => f.tipo === 'Reintento').length, omitidos: omitidos.length };
}
/** Cuerpo del correo: el texto, un recuadro visual con lo que ganan y, abajo, el botón a la página de su sector en tu web. */
function capCuerpo_(texto, b) {
  const parr = String(texto).split(/\n{2,}/).map(p => esc_(p).replace(/\n/g, '<br>'));
  const pts = String(b.puntos || '').split('|').filter(Boolean);
  if (!pts.length) return parr;
  const caja = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 4px;background:#f4efe4;border-left:4px solid #1d5b36;border-radius:8px"><tr><td style="padding:12px 14px">' +
    '<div style="font-size:13px;font-weight:700;color:#1d5b36;margin-bottom:6px">Lo que ganáis con nosotros</div>' +
    pts.map(p => '<div style="font-size:14px;color:#24323c;margin:4px 0"><span style="color:#ac812e;font-weight:700">✓</span>&nbsp; ' + esc_(p) + '</div>').join('') + '</td></tr></table>';
  // el recuadro va antes de la despedida
  const k = parr.findIndex(p => /^Si os resulta útil|^Un saludo/i.test(p.replace(/<[^>]+>/g, '')));
  if (k > 0) parr.splice(k, 0, caja); else parr.push(caja);
  return parr;
}
function captacionBuscar_() {
  if (!props_().getProperty('CLAUDE_KEY')) { autoLog_('Captación', 'Captación nocturna sin hacer: falta la clave de Claude.', 'capt:' + day_(), false, '#/ia'); return; }
  const o = capObjetivo_(); props_().setProperty('CAPT_OBJ', JSON.stringify(o));
  if (!o.n) return;
  try { const r = buscarEmpresas_({ n: Math.max(5, o.n + 2) }, AUTO_SYS); props_().setProperty('CAPT_ENC', String(r.n || 0)); } catch (e) { console.error(e); }
}
function captacionCorreos_() {
  if (!props_().getProperty('CLAUDE_KEY')) return;
  const o = jprop_('CAPT_OBJ', null) || capObjetivo_();
  const r = borradoresCaptacion_(o.n);
  const enc = Number(props_().getProperty('CAPT_ENC') || 0); props_().deleteProperty('CAPT_ENC');
  autoLog_('Captación', o.n ? 'Esta noche: ' + (r.nuevos + r.reintentos) + ' correos preparados' + (r.reintentos ? ' (' + r.reintentos + ' reintento' + (r.reintentos > 1 ? 's' : '') + ')' : '') + ', ' + enc + ' empresas nuevas encontradas' + (r.omitidos ? ' y ' + r.omitidos + ' descartadas por tener ya correos contigo' : '') + '. Tope ' + o.tope + (o.pendientes ? ', ' + o.pendientes + ' sin revisar' : '') + '.'
    : 'Esta noche no se han preparado correos: tienes ' + o.pendientes + ' sin revisar' + (o.vencidos ? ' y ' + o.vencidos + ' seguimientos atrasados' : '') + '.', 'capt:' + day_(), false, '#/captacion');
}
function captacionNoche_() { captacionBuscar_(); captacionCorreos_(); }
function capCfgSave_(d, u) {
  orgSolo_(u);
  const c = capCfg_(); ['cap', 'despues'].forEach(k => { if (d[k] !== undefined) c[k] = Math.max(0, Math.min(20, Math.round(Number(d[k]) || 0))); });
  if (d.hasta !== undefined) c.hasta = dayOk_(d.hasta) || c.hasta;
  props_().setProperty('CAPT_CFG', JSON.stringify(c));
  return { cfg: c, objetivo: capObjetivo_() };
}

Object.assign(PORTAL_ACTIONS, { capCfgSave: capCfgSave_ });

/* ---------- v4.32 · Llamadas preparadas: guion, hora propuesta en tu bloque de captación y resultado en un toque ---------- */
function capCfg32_() { const c = capCfg_(); return Object.assign({ correos: 5, llamadas: 5, llamadasDesde: '2026-12-16' }, c); }
function capObjetivo32_() {
  const cfg = capCfg32_(), hoy = day_();
  let B = []; try { B = read_('Borradores'); } catch (e) {}
  const pendC = B.filter(b => b.estado === 'Pendiente' && (b.tipo === 'Captación' || b.tipo === 'Reintento')).length;
  const pendL = B.filter(b => b.tipo === 'Llamada' && b.estado === 'Pendiente').length;
  const atrasL = B.filter(b => b.tipo === 'Llamada' && b.estado === 'Programada' && String(b.asunto || '').slice(0, 10) < hoy).length;   // llamadas que se quedaron sin hacer
  const venc = read_('Contactos').filter(c => !c.cliente && ['Contactado', 'Presupuesto enviado'].indexOf(c.fase) >= 0 && c.proxFecha && c.proxFecha < hoy).length;
  const resta = Math.floor(venc / 5);
  return { n: Math.max(0, cfg.correos - pendC - resta), nl: Math.max(0, cfg.llamadas - pendL - atrasL - resta), correos: cfg.correos, llamadas: cfg.llamadas, pendientes: pendC, pendientesLl: pendL + atrasL, vencidos: venc, desde: cfg.llamadasDesde, tope: cfg.correos };
}
capObjetivo_ = capObjetivo32_;
/** Hora propuesta para una llamada: dentro de tu bloque de captación (después de 25 min para los correos), a partir del día que empiezas a llamar. */
function llamHueco_(ocupadas) {
  const cfg = capCfg32_(), hoy = day_();
  let d = hoy < cfg.llamadasDesde ? cfg.llamadasDesde : hoy;
  if (d === hoy && locMin_(new Date()) > hm2m_(plCfg_().lv[1]) - 60) d = plNextLab_(d);   // hoy ya no da tiempo
  if (!plLab_(d)) d = plNextLab_(d);
  for (let k = 0; k < 10; k++, d = plNextLab_(d)) {
    let ini = hm2m_(plCfg_().lv[0]) + 60;
    try { const p = planDia_(d, { nombre: 'Enrique' }); const b = p.bloques.find(x => x.tipo === 'captacion'); if (b) ini = b.ini + 25; } catch (e) {}
    const ya = (ocupadas || []).filter(x => x.dia === d).length;
    if (ya < 6) return { dia: d, hora: m2hm_(ini + ya * 12) };
  }
  return { dia: plNextLab_(day_()), hora: '10:00' };
}
function llamOcupadas_() { return read_('Borradores').filter(b => b.tipo === 'Llamada' && b.estado === 'Programada').map(b => { const m = String(b.asunto || '').match(/(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/); return m ? { dia: m[1], hora: m[2] } : null; }).filter(Boolean); }
/** Tarjetas de llamada para las empresas que solo tienen teléfono. */
function llamadasCaptacion_(max) {
  max = Math.max(0, Number(max) || 0); if (!max) return { llamadas: 0, omitidos: 0 };
  const ya = {}; read_('Borradores').forEach(b => { if (b.tipo !== 'Solicitud') ya[b.ref] = 1; });
  const cand = read_('Contactos').filter(c => !c.cliente && c.fase === 'Nuevo' && !ya[c.id] && /empresa/i.test(c.tipo || 'Empresa') && !mailOk_(String(c.email || '').split(/[\s,;]+/)[0]) && /\d{9}/.test(String(c.telefono || '').replace(/\D/g, '')))
    .sort((a, b) => (a.prioridad === 'A' ? 0 : 1) - (b.prioridad === 'A' ? 0 : 1) || String(b.creado).localeCompare(String(a.creado))).slice(0, max);
  if (!cand.length) return { llamadas: 0, omitidos: 0 };
  const grupos = Object.keys(CAPT_GRUPOS).map(k => k + ' = ' + CAPT_GRUPOS[k].nombre + ' → ' + CAPT_GRUPOS[k].enfoque).join('\n');
  const ctx = cand.map((c, i) => ({ i: i, empresa: c.nombre, municipio: c.ubicacion, vehiculos: c.vehiculo, notas: (c.notas || []).slice(-3).map(n => clean_(n.texto, 400)).join(' | '), web: capWebTexto_(capWebDe_(c)) }));
  const sys = 'Eres el asesor comercial de Enrique, dueño de Efecto Mariposa Clean (limpieza profesional de vehículos en la Comunidad de Madrid, en la sede del cliente, con equipo, agua y generador propios, checklist, fotos y albarán digital). Enrique va a LLAMAR por teléfono a estas empresas. ' +
    'Para cada una: 1) elige UN grupo:\n' + grupos + '\n2) «guion»: guion de llamada en español de España, natural, en 4 partes cortas separadas por saltos de línea: «Saludo:» (quién soy y por qué llamo, 1 frase, mencionando algo concreto de su negocio), «Pregunta:» (1-2 preguntas para saber si encaja, por ejemplo cuántos vehículos tienen o quién se encarga hoy de la limpieza), «Propuesta:» (lo que les ofrecemos según su grupo, sin precios) y «Cierre:» (pedir visita o prueba, o su correo para mandar la presentación). Máximo 90 palabras en total. ' +
    '3) «puntos»: 3 ventajas muy cortas (máx. 9 palabras). 4) «resumen»: a qué se dedican, en una línea. Devuelve SOLO JSON {"llamadas":[{"i":0,"grupo":"taller","guion":"...","puntos":["...","...","..."],"resumen":"..."}]}.';
  let r = null; try { r = claudeFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify(ctx) }] }], generationConfig: { responseMimeType: 'application/json' } }); } catch (e) { console.error(e); }
  const j = r && r.text ? iaJson_(r.text) : null, L = j && Array.isArray(j.llamadas) ? j.llamadas : [];
  const filas = [];
  L.forEach(m => { const c = cand[Number(m.i)]; if (!c || !m.guion) return; filas.push({ id: 'b' + uid_().slice(0, 8), tipo: 'Llamada', ref: c.id, nombre: c.nombre, email: '', asunto: '', texto: clean_(m.guion, 1500), estado: 'Pendiente', motivo: clean_(m.resumen, 200) || c.ubicacion || '', creado: iso_(), resuelto: '', por: '', grupo: CAPT_GRUPOS[m.grupo] ? m.grupo : 'flota', web: capWebDe_(c), historial: '', puntos: (Array.isArray(m.puntos) ? m.puntos : []).slice(0, 3).map(p => clean_(p, 80).replace(/\|/g, '/')).join('|'), pdf: '', intentos: 0 }); });
  if (filas.length) { insertMany_('Borradores', filas); capRevisado_(filas.map(f => f.ref)); }
  return { llamadas: filas.length, omitidos: 0 };
}
/** Lo que ya tiene su acción preparada en Captación deja de salir como «Por revisar» en Comercial. */
function capRevisado_(ids) {
  if (!ids || !ids.length) return;
  locked_(() => read_('Contactos').filter(c => ids.indexOf(c.id) >= 0 && (c.revisar === true || c.revisar === 'TRUE')).forEach(c => { c.revisar = false; c.actualizado = iso_(); update_('Contactos', c); }));
}
const _borCap32 = borradoresCaptacion_;
borradoresCaptacion_ = function (max) { const r = _borCap32(max); try { capRevisado_(read_('Borradores').filter(b => b.estado === 'Pendiente' && b.tipo !== 'Solicitud' && Date.now() - Date.parse(b.creado) < 36e5).map(b => b.ref)); } catch (e) {} return r; };
const _capCorreos32 = captacionCorreos_;
captacionCorreos_ = function () {
  _capCorreos32();
  if (!props_().getProperty('CLAUDE_KEY')) return;
  const o = capObjetivo32_(), r = llamadasCaptacion_(o.nl);
  if (r.llamadas) autoLog_('Captación', '📞 ' + r.llamadas + (r.llamadas > 1 ? ' llamadas preparadas' : ' llamada preparada') + ' con su guion (empresas sin correo).', 'capl:' + day_(), false, '#/captacion');
};
captacionBuscar_ = (function (orig) { return function () {
  if (!props_().getProperty('CLAUDE_KEY')) return orig();
  const o = capObjetivo32_(); props_().setProperty('CAPT_OBJ', JSON.stringify(o));
  const n = o.n + o.nl; if (!n) return;
  try { const r = buscarEmpresas_({ n: Math.max(5, Math.min(20, n + 2)) }, AUTO_SYS); props_().setProperty('CAPT_ENC', String(r.n || 0)); } catch (e) { console.error(e); }
}; })(captacionBuscar_);
/** De día también: si faltan llamadas preparadas y hay empresas con solo teléfono, las prepara (una vez al día). */
const _autoHora32 = autoHora_;
autoHora_ = function () {
  _autoHora32();
  const h = Number(Utilities.formatDate(new Date(), APP.zona, 'H'));
  if (h >= 8 && h <= 20 && props_().getProperty('CAPT_LLAM') !== day_() && props_().getProperty('CLAUDE_KEY')) {
    props_().setProperty('CAPT_LLAM', day_());
    try { const o = capObjetivo32_(); llamadasCaptacion_(o.nl); } catch (e) { console.error(e); }
  }
};
/** Programar la llamada (a la hora propuesta o la elegida): sale en Mi día dentro de tu captación. */
function llamProgramar_(d, u) {
  orgSolo_(u);
  return locked_(() => {
    const b = read_('Borradores').find(x => x.id === d.id); if (!b || b.tipo !== 'Llamada') fail_('Esa llamada ya no existe.');
    const sug = llamHueco_(llamOcupadas_()), dia = dayOk_(d.dia) || sug.dia, hora = /^\d{2}:\d{2}$/.test(d.hora || '') ? d.hora : sug.hora;
    b.estado = 'Programada'; b.asunto = dia + ' ' + hora; b.resuelto = iso_(); b.por = u.nombre; update_('Borradores', b);
    const c = read_('Contactos').find(x => x.id === b.ref);
    if (c) { c.proxAccion = 'Llamar a las ' + hora + ' (guion en Captación)'; c.proxFecha = dia; c.revisar = false; c.actualizado = iso_(); update_('Contactos', c); }
    return { id: b.id, dia: dia, hora: hora };
  });
}
/** Resultado de la llamada en un toque. */
function llamResultado_(d, u) {
  orgSolo_(u);
  const res = String(d.resultado || '');
  if (['nocontesta', 'interesa', 'info', 'nointeresa'].indexOf(res) < 0) fail_('Elige cómo ha ido la llamada.');
  return locked_(() => {
    const b = read_('Borradores').find(x => x.id === d.id); if (!b || b.tipo !== 'Llamada') fail_('Esa llamada ya no existe.');
    const c = read_('Contactos').find(x => x.id === b.ref); if (!c) fail_('No encuentro la empresa en Comercial.');
    const nota = clean_(d.nota, 600), out = { resultado: res };
    b.intentos = (Number(b.intentos) || 0) + (res === 'nocontesta' ? 1 : 0);
    if (res === 'nocontesta') {
      if (b.intentos >= 3) { c.fase = 'Dormido'; c.proxAccion = ''; c.proxFecha = ''; b.estado = 'Hecho'; b.motivo = 'Sin respuesta tras 3 llamadas'; c.notas = (c.notas || []).concat([note_(u, '📞 Tercera llamada sin respuesta: queda dormida.' + (nota ? ' ' + nota : ''), 'Llamada')]); }
      else { let dia = plNextLab_(plNextLab_(day_())); const s = llamHueco_(llamOcupadas_().filter(x => x.dia === dia)); const hora = s.dia === dia ? s.hora : '10:00'; b.estado = 'Programada'; b.asunto = dia + ' ' + hora; c.proxAccion = 'Volver a llamar a las ' + hora + ' (intento ' + (b.intentos + 1) + ')'; c.proxFecha = dia; c.notas = (c.notas || []).concat([note_(u, '📞 No contesta (intento ' + b.intentos + '). Se vuelve a llamar el ' + plDiaTxt_(dia) + '.' + (nota ? ' ' + nota : ''), 'Llamada')]); out.dia = dia; out.hora = hora; }
    } else if (res === 'interesa') {
      const dia = dayOk_(d.dia) || plNextLab_(day_()), hora = /^\d{2}:\d{2}$/.test(d.hora || '') ? d.hora : '';
      c.fase = 'Contactado'; c.proxAccion = 'Reunión o visita' + (hora ? ' a las ' + hora : ''); c.proxFecha = dia; b.estado = 'Hecho'; b.motivo = 'Interesado';
      c.notas = (c.notas || []).concat([note_(u, '📞 Le interesa. Reunión o visita el ' + plDiaTxt_(dia) + (hora ? ' a las ' + hora : '') + '.' + (nota ? ' ' + nota : ''), 'Llamada')]);
      try { c.evento = calFollow_(c.evento, dia, c.proxAccion, c.nombre, c.telefono); } catch (e) {}
      out.dia = dia;
    } else if (res === 'info') {
      const email = clean_(d.email, 120).toLowerCase(); if (!mailOk_(email)) fail_('Escribe el correo que te han dado.');
      c.email = email; c.fase = 'Contactado'; c.proxAccion = 'Llamar si no responde al correo'; c.proxFecha = shift_(day_(), 7); b.estado = 'Hecho'; b.motivo = 'Pide información por correo';
      c.notas = (c.notas || []).concat([note_(u, '📞 Pide información por correo (' + email + '). Correo con la presentación preparado en Captación.' + (nota ? ' ' + nota : ''), 'Llamada')]);
      const g = CAPT_GRUPOS[b.grupo] || CAPT_GRUPOS.flota, quien = clean_(d.contacto, 60);
      const texto = 'Hola' + (quien ? ', ' + quien : '') + ':\n\nGracias por atenderme hace un momento por teléfono. Como os comentaba, soy Enrique, de Efecto Mariposa Clean: hacemos limpieza profesional de vehículos en la Comunidad de Madrid, en vuestras instalaciones, con equipo propio, fotos y albarán digital de cada servicio.\n\nOs adjunto nuestra presentación para ' + g.nombre.toLowerCase() + ', donde veréis cómo trabajamos y cómo empezaríamos.\n\nCuando la hayáis visto, me decís y concretamos ' + (b.grupo === 'taller' || b.grupo === 'camping' ? 'una visita corta para explicaros la colaboración' : 'una prueba sin compromiso') + '.\n\nUn saludo,\nEnrique · Efecto Mariposa Clean · 614 065 526';
      const nb = { id: 'b' + uid_().slice(0, 8), tipo: 'Captación', ref: c.id, nombre: c.nombre, email: email, asunto: 'La presentación que os comenté por teléfono · Efecto Mariposa', texto: texto, estado: 'Pendiente', motivo: b.motivo === 'Pide información por correo' ? (b.historial || 'Lo pidieron por teléfono') : '', creado: iso_(), resuelto: '', por: '', grupo: b.grupo, web: b.web, historial: '📞 Lo pidieron por teléfono el ' + plDiaTxt_(day_()) + '.', puntos: b.puntos, pdf: 'Sugerido', intentos: 0 };
      insert_('Borradores', nb); out.borrador = nb.id;
    } else {
      c.fase = 'Perdido'; c.proxAccion = ''; c.proxFecha = ''; b.estado = 'Hecho'; b.motivo = 'No le interesa';
      c.notas = (c.notas || []).concat([note_(u, '📞 No le interesa.' + (nota ? ' Motivo: ' + nota : ''), 'Llamada')]);
    }
    c.revisar = false; c.actualizado = iso_(); update_('Contactos', c);
    b.resuelto = iso_(); b.por = u.nombre; update_('Borradores', b);
    return out;
  });
}
function llamDescartar_(d, u) {
  orgSolo_(u);
  return locked_(() => {
    const b = read_('Borradores').find(x => x.id === d.id); if (!b) fail_('Esa tarjeta ya no existe.');
    b.estado = 'Descartado'; b.motivo = clean_(d.motivo, 200) || 'No es nuestro perfil'; b.resuelto = iso_(); b.por = u.nombre; update_('Borradores', b);
    const c = read_('Contactos').find(x => x.id === b.ref);
    if (c) { c.fase = 'Archivado'; c.revisar = false; c.notas = (c.notas || []).concat([note_(u, 'Descartada en Captación: ' + b.motivo + '.', 'Nota')]); c.actualizado = iso_(); update_('Contactos', c); }
    return b;
  });
}
/* Lista de Captación con llamadas, su hora propuesta y las de hoy */
const _borList32 = borList_;
borList_ = function (d, u) {
  const r = _borList32(d, u), B = read_('Borradores'), C = read_('Contactos'), ocup = llamOcupadas_(), hoy = day_();
  const deco = b => { const c = C.find(x => x.id === b.ref) || {}; const g = CAPT_GRUPOS[b.grupo]; return Object.assign({}, b, { telefono: c.telefono, ubicacion: c.ubicacion, puntos: String(b.puntos || '').split('|').filter(Boolean), grupoNombre: g ? g.nombre : '', webUrl: g ? CAPT_WEB + g.web : '' }); };
  const sug = []; r.llamadas = B.filter(b => b.tipo === 'Llamada' && b.estado === 'Pendiente').map(b => { const s = llamHueco_(ocup.concat(sug)); sug.push(s); return Object.assign(deco(b), { sugerencia: s }); });
  r.programadas = B.filter(b => b.tipo === 'Llamada' && b.estado === 'Programada').map(b => { const m = String(b.asunto).match(/(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/) || []; return Object.assign(deco(b), { dia: m[1] || '', hora: m[2] || '' }); }).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  r.pendientes = r.pendientes.filter(b => b.tipo !== 'Llamada');
  r.hechos = B.filter(b => ['Enviado', 'Descartado', 'Omitido', 'Hecho'].indexOf(b.estado) >= 0).sort((a, b) => String(b.resuelto || b.creado).localeCompare(String(a.resuelto || a.creado))).slice(0, 40);
  r.objetivo = capObjetivo32_(); r.hoy = hoy;
  return r;
};
/* Mi día: el bloque de captación dice cuántos correos y llamadas tocan hoy */
const _planDia32 = planDia_;
planDia_ = function (day, u, opt) {
  const p = _planDia32(day, u, opt);
  try {
    const cap = p.bloques.find(b => b.tipo === 'captacion'); if (!cap) return p;
    const B = read_('Borradores'), nc = B.filter(b => b.estado === 'Pendiente' && (b.tipo === 'Captación' || b.tipo === 'Reintento')).length;
    const ll = B.filter(b => b.tipo === 'Llamada' && b.estado === 'Programada' && String(b.asunto).slice(0, 10) === day).map(b => String(b.asunto).slice(11) + ' ' + b.nombre).sort();
    cap.detalle = [nc ? '✉️ ' + nc + ' correos' : '', ll.length ? '📞 ' + ll.length + ' llamadas: ' + ll.join(' · ') : ''].filter(Boolean).join(' · ') || cap.detalle;
  } catch (e) {}
  return p;
};
function capCfgSave32_(d, u) {
  orgSolo_(u);
  const c = capCfg32_(); ['correos', 'llamadas'].forEach(k => { if (d[k] !== undefined) c[k] = Math.max(0, Math.min(20, Math.round(Number(d[k]) || 0))); });
  if (d.llamadasDesde !== undefined) c.llamadasDesde = dayOk_(d.llamadasDesde) || c.llamadasDesde;
  props_().setProperty('CAPT_CFG', JSON.stringify(c));
  return { cfg: c, objetivo: capObjetivo32_() };
}
Object.assign(PORTAL_ACTIONS, { llamProgramar: llamProgramar_, llamResultado: llamResultado_, llamDescartar: llamDescartar_, capCfgSave: capCfgSave32_, borList: borList_ });

/* =====================================================================
   v4.33 · Calendario «Familia Mariposa» (solo lectura)
   Lee las citas familiares para saber cuándo estás ocupado. Nunca escribe en él
   ni copia sus citas: en el calendario de empresa solo pone la ida y la vuelta [EM-AUTO].
   ===================================================================== */
const FAM_QUIEN = { enrique: 'Vas tú', dos: 'Vais los dos', familia: 'Toda la familia', maria: 'Va María', '?': '⚠️ Sin decir quién va' };
function famCalId_() { const p = props_().getProperty('FAM_CAL'); if (p) return p; try { return famCalSeed_(); } catch (e) { return ''; } }
function famCal_() {
  const id = famCalId_(); if (!id) return null;
  let c = null; try { c = CalendarApp.getCalendarById(id); } catch (e) {}
  if (!c) { try { c = CalendarApp.subscribeToCalendar(id, { hidden: true, selected: false }); } catch (e) { console.error('Calendario familiar no accesible', e); } }
  return c;
}
/** Quién va, según la etiqueta del principio del título: [Enrique], [María], [Los dos], [Familia], [¿Quién?] */
function famQuien_(titulo) {
  const m = String(titulo || '').match(/^\s*\[\s*([^\]]*?)\s*\]\s*/);
  if (!m) return { quien: '?', limpio: String(titulo || '').trim() };
  const k = plN_(m[1]).replace(/[¿?]/g, '').trim();
  const quien = /^enrique|^kike|^quique/.test(k) ? 'enrique' : /^los dos|^ambos/.test(k) ? 'dos' : /^familia|^todos/.test(k) ? 'familia' : /^maria/.test(k) ? 'maria' : '?';
  return { quien: quien, limpio: String(titulo).slice(m[0].length).trim() || String(titulo).trim() };
}
function famEventos_(from, to) {
  const cal = famCal_(); if (!cal) return [];
  let evs = []; try { evs = cal.getEvents(locDate_(from, 0), locDate_(shift_(to, 1), 0)); } catch (e) { console.error(e); return []; }
  const out = [];
  evs.forEach(e => {
    let titulo = '', lugar = '', all = false, a, b;
    try { titulo = e.getTitle() || ''; lugar = (e.getLocation && e.getLocation()) || ''; all = e.isAllDayEvent(); a = e.getStartTime(); b = e.getEndTime(); } catch (x) { return; }
    const q = famQuien_(titulo);
    const ocupa = q.quien !== 'maria';
    const bloqueaDia = all && /festivo|no trabajo/i.test(plN_(titulo));
    // Una cita de varios días se reparte por cada día
    const d0 = all ? Utilities.formatDate(a, 'UTC', 'yyyy-MM-dd') : day_(a);
    const d1 = all ? shift_(Utilities.formatDate(b, 'UTC', 'yyyy-MM-dd'), -1) : day_(new Date(b.getTime() - 1));
    for (let d = d0 < from ? from : d0; d <= d1 && d <= to; d = shift_(d, 1)) {
      const ini = all || d > d0 ? 0 : locMin_(a);
      let fin = all || d < day_(b) ? 1440 : locMin_(b);
      if (fin <= ini) fin = Math.min(1440, ini + 60);
      out.push({ fam: true, quien: q.quien, ocupa: ocupa, bloqueaDia: bloqueaDia, casa: false, auto: false, servicio: false, reunion: false, prep: 0,
        id: 'fam:' + e.getId(), titulo: q.limpio, dia: d, ini: ini, fin: fin, todoDia: all, lugar: lugar });
    }
  });
  return out;
}
/* Avisos de citas sin «quién va» (una vez por cita y día) */
const _calSync33 = calSync_;
calSync_ = function (dias) {
  const r = _calSync33(dias);
  try {
    const hoy = day_();
    famEventos_(hoy, shift_(hoy, 7)).filter(e => e.quien === '?').forEach(e => {
      const ref = 'famq:' + e.id + ':' + e.dia; if (autoHecho_(ref)) return;
      autoLog_('Familia', '¿Quién va a «' + e.titulo + '» (' + plDiaTxt_(e.dia) + (e.todoDia ? '' : ' a las ' + m2hm_(e.ini)) + ')? Lo cuento como que vas tú hasta que lo cambies en la app de casa.', ref, false, '#/midia');
    });
  } catch (e) { console.error(e); }
  return r;
};

/* =====================================================================
   v4.35 · Camping El Escorial · CapFun
   Lugar propio (w=3) solo para sus clientes, confirmación de recepción con
   enlace de un solo uso, bloqueo hasta confirmar y colaborador con liquidación anual.
   ===================================================================== */
const CAMP_LUGAR = 3;
const CAPFUN_COND = [
  ['Qué es', 'Efecto Mariposa Clean ofrece a los clientes del Camping El Escorial la limpieza de su autocaravana, camper o caravana dentro del camping: el interior en su parcela y el exterior en el lavadero del camping.'],
  ['Quién puede pedirlo', 'Solo clientes alojados en el camping. Recepción confirma que lo son antes de que puedan reservar. Si no lo son, no se hace el servicio dentro del camping.'],
  ['Cuánto ganáis', 'El 20 % de la base imponible (sin IVA) de cada servicio hecho y cobrado dentro del camping a clientes que lleguen por vuestro QR, enlace o código CAPFUN, sin límite de tiempo.'],
  ['Cuándo se liquida', 'Se acumula todo el año, del 1 de diciembre al 30 de noviembre (el primer periodo, desde el alta hasta el 30 de noviembre de 2027). Al cierre os enviamos el resumen y nos enviáis una sola factura por ese importe.'],
  ['Datos de los clientes', 'Para confirmar si es cliente solo os pasamos su nombre y primer apellido, su parcela o reserva, el tipo de vehículo y la fecha deseada. En vuestra área veis los servicios con fecha, vehículo e importe, sin datos personales.'],
  ['Precios', 'Los mismos que en efectomariposaclean.es, sin recargo por desplazamiento. No se pueden prometer precios ni descuentos que no estén publicados.']
];
function campMail_() { return props_().getProperty('CAPFUN_EMAIL') || ownerMail_(); }
function capfun_() { try { return colabFind_('CAPFUN'); } catch (e) { return null; } }
function nombre2_(n) { return String(n || '').trim().split(/\s+/).slice(0, 2).join(' '); }
function campBlock_(s) {
  if (!s || !s.camping || s.camping.estado === 'si') return;
  fail_(s.camping.estado === 'no'
    ? 'El camping nos indica que no estás alojado con ellos, así que dentro del camping no podemos hacerlo. Pide un presupuesto nuevo eligiendo otro lugar.'
    : 'Esperando la confirmación del camping: en cuanto recepción confirme que eres cliente, podrás aceptar, reservar y pagar la señal.');
}
function campLink_(k, r) { return clientUrl_() + '#camp=' + k + (r ? '.' + r : ''); }
function campEnviar_(s) {
  const c = s.camping, fecha = dd_(s.propuesto) || dd_(s.dia);
  const btn = (txt, url, bg, fg) => '<a href="' + url + '" style="display:inline-block;padding:13px 20px;margin:4px 8px 4px 0;background-color:' + bg + ';color:' + fg + ';text-decoration:none;font-weight:bold;font-size:15px;border-radius:10px">' + txt + '</a>';
  const fila = (k, v) => '<tr><td style="padding:6px 10px 6px 0;color:#5f7480;font-size:14px;white-space:nowrap">' + k + '</td><td style="padding:6px 0;font-size:15px;font-weight:bold;color:#102d48">' + esc_(v) + '</td></tr>';
  pmail_(campMail_(), (c.avisos ? 'Recordatorio · ' : '') + '¿Es cliente del camping? · ' + s.numero, '¿Es cliente del Camping El Escorial?', [
    'Un cliente ha pedido la limpieza de su vehículo dentro del camping. Antes de que pueda reservar, necesitamos que recepción confirme que está alojado con vosotros.',
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">' + fila('Solicitud', s.numero) + fila('Nombre', nombre2_(s.nombre)) + fila('Parcela o reserva', c.parcela) + fila('Vehículo', String(s.vehiculo || '').split(' · ')[0]) + fila('Fecha deseada', fecha ? fecha.split('-').reverse().join('/') : 'Aún sin fecha') + '</table>',
    btn('Sí, es cliente del camping', campLink_(c.k, 'si'), '#176447', '#ffffff') + btn('No es cliente', campLink_(c.k, 'no'), '#eef2f4', '#16303f'),
    '<span style="font-size:12.5px;color:#5f7480">Cada enlace sirve una sola vez. Al pulsarlo se abre una página de Efecto Mariposa Clean donde confirmas con un toque.' + (props_().getProperty('CAMP_RECEP_K') ? ' También podéis verlas todas en vuestro <a href="' + campPanelUrl_() + '" style="color:#176447">panel de recepción</a>.' : '') + '</span>'
  ], '', '', 'Camping El Escorial');
  c.avisos = (Number(c.avisos) || 0) + 1; c.ultimo = iso_();
}
/** Al crear la solicitud del camping (dentro del bloqueo de pRequest_). */
function campInit_(s, o) {
  s.camping = { estado: 'pendiente', parcela: clean_(s.sel && s.sel.parc, 40), k: secret_(), creado: iso_(), avisos: 0, ultimo: '', por: '', at: '' };
  s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Pendiente de confirmar por la recepción del Camping El Escorial (parcela o reserva ' + s.camping.parcela + '). Te avisamos en cuanto respondan.' }]);
  const k = (o && (/CAPFUN/.test(o.canal || '') || /^CAPFUN$/i.test(o.colab || ''))) ? capfun_() : null;   // v4.39: la comisión solo si viene por su QR o su código
  if (k) {
    try { const c = s.contacto && read_('Contactos').find(x => x.id === s.contacto); if (c && !c.colaborador) { c.colaborador = k.id; update_('Contactos', c); } } catch (e) { console.error(e); }
    try { const cl = s.cliente && read_('Clientes').find(x => x.id === s.cliente); if (cl && !cl.colaborador && cl.id !== k.id) { cl.colaborador = k.id; cl.colabDesde = day_(); update_('Clientes', cl); } } catch (e) { console.error(e); }
  }
  campEnviar_(s);
  update_('Solicitudes', s);
}
/** Respuesta del camping (enlace, área de colaborador o a mano desde el CRM). */
function campResp_(s, ok, por) {
  const antes = s.camping.estado;
  s.camping = Object.assign({}, s.camping, { estado: ok ? 'si' : 'no', por: por, at: iso_() });
  s.lineas = (s.lineas || []).map(l => /^Camping El Escorial · parcela/.test(l.c) ? Object.assign({}, l, { c: l.c.replace(/ \((pendiente de confirmar|confirmado|no confirmado) por recepción\)$/, '') + (ok ? ' (confirmado por recepción)' : ' (no confirmado por recepción)') }) : l);
  s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: ok ? 'El Camping El Escorial confirma que eres cliente: ya puedes aceptar tu presupuesto y reservar día.' : 'El Camping El Escorial no nos confirma que estés alojado, así que dentro del camping no podemos hacerlo. Puedes pedir un presupuesto nuevo en otro lugar.' }]);
  s.actualizado = iso_();
  update_('Solicitudes', s);
  if (antes === s.camping.estado) return;
  const link = clientUrl_() + '#s=' + s.token, n1 = esc_(String(s.nombre).split(' ')[0]);
  if (ok) pmail_(s.email, 'Confirmado por el camping · ' + s.numero, '¡Listo! El camping ha confirmado', ['Hola, ' + n1 + ':', 'La recepción del Camping El Escorial confirma que estás alojado con ellos. Ya puedes <b>aceptar tu presupuesto y reservar día</b> desde tu solicitud.', 'Haremos el interior en tu parcela y el exterior en el lavadero del camping.'], 'Ver mi solicitud', link, 'Camping El Escorial');
  else pmail_(s.email, 'Tu solicitud ' + s.numero + ' · Camping El Escorial', 'No podemos hacerlo dentro del camping', ['Hola, ' + n1 + ':', 'La recepción del Camping El Escorial no nos confirma que estés alojado con ellos, así que <b>dentro del camping no podemos hacer el servicio</b>.', 'Si quieres, pide un presupuesto nuevo eligiendo otro lugar: a domicilio o en nuestra base.'], 'Pedir otro presupuesto', clientUrl_() + '#presupuesto', 'Camping El Escorial');
  pmail_(ownerMail_(), '🏕️ Camping ' + (ok ? 'confirma' : 'NO confirma') + ' · ' + s.nombre + ' · ' + s.numero, ok ? 'El camping confirma al cliente' : 'El camping no confirma al cliente', ['<b>' + esc_(s.nombre) + '</b> · parcela ' + esc_(s.camping.parcela) + ' · ' + esc_(s.numero), 'Respondido por: ' + esc_(por) + '.', ok ? 'Ya puede aceptar, reservar y pagar la señal.' : 'Le hemos avisado de que elija otro lugar.'], 'Abrir solicitud', APP.appUrl + '#/solicitud/' + s.id, 'Camping');
  autoLog_('Camping', (ok ? 'El camping confirma a ' : 'El camping NO confirma a ') + s.nombre + ' (' + s.numero + ', parcela ' + s.camping.parcela + ') · ' + por, 'camp:' + s.id + ':' + s.camping.estado, !ok, '#/solicitud/' + s.id);
}
function campByK_(k) {
  k = String(k || '').replace(/[^a-zA-Z0-9]/g, '');
  const s = k && read_('Solicitudes').find(x => x.camping && x.camping.k === k);
  if (!s) fail_('Este enlace no es válido. Si tenéis dudas, llamadnos al 614 065 526.');
  return s;
}
function campOut_(s) {
  const c = s.camping, fecha = dd_(s.propuesto) || dd_(s.dia);
  return { numero: s.numero, nombre: nombre2_(s.nombre), parcela: c.parcela, vehiculo: String(s.vehiculo || '').split(' · ')[0], fecha: fecha, estado: c.estado, por: c.estado === 'pendiente' ? '' : c.por, at: c.at || '' };
}
function pCamp_(d) { throttle_('camp:' + String(d.k || '').slice(0, 12), 30); return campOut_(campByK_(d.k)); }
function pCampResp_(d) {
  throttle_('campr:' + String(d.k || '').slice(0, 12), 10);
  return locked_(() => {
    const s = campByK_(d.k);
    if (s.camping.estado !== 'pendiente') return Object.assign(campOut_(s), { ya: true });   // un solo uso
    campResp_(s, !!d.ok, 'Recepción del camping' + (clean_(d.quien, 60) ? ' · ' + clean_(d.quien, 60) : ''));
    return campOut_(s);
  });
}
function cCampResp_(d, u, req) {
  const a = csession_(req); noPreview_(a);
  const k = capfun_();
  if (!k || a.colab !== k.id) fail_('Solo el camping puede confirmar a sus clientes.');
  return locked_(() => {
    const s = campByK_(d.k);
    if (s.camping.estado !== 'pendiente') return Object.assign(campOut_(s), { ya: true });
    campResp_(s, !!d.ok, 'Área de colaborador · ' + a.nombre);
    return campOut_(s);
  });
}
function campConfirmar_(d, u) {
  admin_(u);
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s || !s.camping) fail_('Esta solicitud no es del camping.');
    campResp_(s, !!d.ok, 'EM Operaciones · ' + u.nombre);
    return { camping: s.camping };
  });
}
function campReenviar_(d, u) {
  admin_(u);
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s || !s.camping || s.camping.estado !== 'pendiente') fail_('No hay nada pendiente de confirmar.');
    campEnviar_(s); update_('Solicitudes', s);
    return { camping: s.camping, a: campMail_() };
  });
}
function campCfg_(d, u) { admin_(u); return { email: props_().getProperty('CAPFUN_EMAIL') || '', defecto: ownerMail_() }; }
function campCfgSave_(d, u) {
  admin_(u);
  const e = clean_(d.email, 120).toLowerCase();
  if (e && !mailOk_(e)) fail_('Escribe un correo válido o déjalo vacío.');
  if (e) props_().setProperty('CAPFUN_EMAIL', e); else props_().deleteProperty('CAPFUN_EMAIL');
  return campCfg_(d, u);
}
/** Recordatorio a recepción cada 24 h sin respuesta (máximo 3 recordatorios). */
function campRecordar_() {
  const now = Date.now();
  read_('Solicitudes').filter(s => s.camping && s.camping.estado === 'pendiente' && ['Cancelada', 'Rechazada', 'Hecha'].indexOf(s.estado) < 0 && (Number(s.camping.avisos) || 0) < 4 && now - new Date(s.camping.ultimo || s.camping.creado).getTime() >= 24 * 36e5).forEach(s0 => {
    locked_(() => {
      const s = read_('Solicitudes').find(x => x.id === s0.id);
      if (!s || !s.camping || s.camping.estado !== 'pendiente') return;
      campEnviar_(s); update_('Solicitudes', s);
      autoLog_('Camping', 'Recordatorio enviado a recepción del camping: ' + s.nombre + ' (' + s.numero + ') sigue sin confirmar.', 'campr:' + s.id + ':' + s.camping.avisos, false, '#/solicitud/' + s.id);
    });
  });
}
const _autoHora35 = autoHora_;
autoHora_ = function () { const r = _autoHora35.apply(this, arguments); try { campRecordar_(); } catch (e) { console.error(e); } return r; };

/* Liquidación anual del colaborador: periodo del 1/12 al 30/11 */
function colabPeriodo_(k, hoy) {
  const y = Number(hoy.slice(0, 4)), hasta = hoy <= y + '-11-30' ? y + '-11-30' : (y + 1) + '-11-30';
  const ini = (Number(hasta.slice(0, 4)) - 1) + '-12-01', alta = dd_(k.colab && k.colab.desde) || ini;
  return { desde: alta > ini ? alta : ini, hasta: hasta };
}
function colabCierre_(k, hoy) {
  const y = Number(hoy.slice(0, 4)), c = hoy >= y + '-11-30' ? y + '-11-30' : (y - 1) + '-11-30';
  return c >= (dd_(k.colab && k.colab.desde) || '0000') ? c : null;
}
const _colabData35 = colabData_;
colabData_ = function (k, privado) {
  const x = _colabData35(k, privado);
  if (!k.colab || !k.colab.anual) return x;
  const per = colabPeriodo_(k, day_()), sols = read_('Solicitudes');
  const kom = read_('Comisiones').filter(c => c.colaborador === k.id && dd_(c.fecha) >= per.desde && dd_(c.fecha) <= per.hasta);
  const meses = []; for (let m = per.desde.slice(0, 7); m <= per.hasta.slice(0, 7); m = (Number(m.slice(5)) === 12 ? (Number(m.slice(0, 4)) + 1) + '-01' : m.slice(0, 5) + ('0' + (Number(m.slice(5)) + 1)).slice(-2))) meses.push({ mes: m, importe: r2_(kom.filter(c => String(dd_(c.fecha)).slice(0, 7) === m).reduce((t, c) => t + Number(c.importe || 0), 0)) });
  Object.assign(x, {
    anual: true, lugar: 'Camping El Escorial', periodo: per, meses: meses,
    acumulado: r2_(kom.reduce((t, c) => t + Number(c.importe || 0), 0)),
    servicios: kom.filter(c => c.factura).map(c => { const s = sols.find(y => y.factura === c.factura || (y.senal && y.senal.factura === c.factura)); return { fecha: dd_(c.fecha), vehiculo: s ? String(s.vehiculo || '').split(' · ')[0] : '', base: Number(c.base), importe: Number(c.importe), estado: c.estado }; }),
    confirmaciones: []   // v4.36: las confirmaciones van solo al panel de recepción (sin dinero)
  });
  if (privado) { x.clientes = []; x.comisiones = (x.comisiones || []).map(c => Object.assign({}, c, { cliente: '', numero: '' })); }
  return x;
};

/* Instalación: colaborador CapFun, marca sin «& Care» y hora de llamadas como texto */
const _organizaMigrate35 = organizaMigrate_;
organizaMigrate_ = function () {
  try { _organizaMigrate35(); } catch (e) { console.error(e); }
  try {
    if (!read_('Clientes').some(c => c.colab && String(c.colab.codigo || '').toUpperCase() === 'CAPFUN') && typeof capfunSeed_ === 'function') {
      const sd = capfunSeed_();
      insert_('Clientes', { id: sd.id, nombre: sd.nombre, tipo: sd.tipo, protocolo: 'general', tipos: TIPOS_GENERAL, contacto: sd.contacto, telefono: sd.telefono, email: sd.email, revisor: '', carpeta: '', activo: true, creado: iso_(), avisos: false, nif: '', direccion: '', ritmo: '', ultimo: '', crm: { notas: [] }, tarifa: {},
        colab: { activo: true, pct: 20, meses: 0, codigo: 'CAPFUN', solo: true, objetivos: [], acceso: '', desde: day_(), tramos: false, acepta: null, cobro: null, anual: true, lugar: CAMP_LUGAR, sinLimite: true }, colaborador: '', colabDesde: '' });
    }
  } catch (e) { console.error('CapFun: ' + e); }
  try {
    read_('Borradores').filter(b => b.estado === 'Pendiente' && /& Care/.test(String(b.texto || '') + String(b.asunto || ''))).forEach(b => { b.texto = String(b.texto || '').replace(/ ?& Care/g, ''); b.asunto = String(b.asunto || '').replace(/ ?& Care/g, ''); update_('Borradores', b); });
    const em = jprop_('EMISOR', null); if (em && /& Care/.test(em.nombre || '')) { em.nombre = String(em.nombre).replace(/ ?& Care/g, ''); props_().setProperty('EMISOR', JSON.stringify(em)); }
  } catch (e) { console.error('Marca: ' + e); }
  try { const sh = sheet_('Borradores'); const col = SCHEMA.Borradores.indexOf('asunto') + 1; if (sh && col > 0) sh.getRange(1, col, sh.getMaxRows(), 1).setNumberFormat('@'); } catch (e) { console.error('Formato asunto: ' + e); }
};

Object.assign(PORTAL_ACTIONS, { pCamp: pCamp_, pCampResp: pCampResp_, cCampResp: cCampResp_, campConfirmar: campConfirmar_, campReenviar: campReenviar_, campCfg: campCfg_, campCfgSave: campCfgSave_ });
Object.assign(PORTAL_OPEN, { pCamp: 1, pCampResp: 1, cCampResp: 1 });

/* =====================================================================
   v4.36 · Panel de recepción del camping (enlace privado, sin dinero)
   Separado del área de dirección de CapFun: aquí solo se confirma quién es cliente.
   ===================================================================== */
function campPanelUrl_() { return clientUrl_() + '#recep=' + props_().getProperty('CAMP_RECEP_K'); }
function campPanelK_(k) {
  const ok = props_().getProperty('CAMP_RECEP_K');
  if (!ok || String(k || '') !== ok) fail_('Este enlace de recepción ya no es válido. Pide el nuevo a Efecto Mariposa Clean (614 065 526).');
}
function pCampPanel_(d) {
  throttle_('recep:' + String(d.p || '').slice(0, 10), 60);
  campPanelK_(d.p);
  const sols = read_('Solicitudes').filter(s => s.camping && ['Cancelada', 'Rechazada'].indexOf(s.estado) < 0);
  const pend = sols.filter(s => s.camping.estado === 'pendiente' && s.estado !== 'Hecha').map(s => Object.assign({ k: s.camping.k }, campOut_(s)));
  const hechas = sols.filter(s => s.camping.estado !== 'pendiente').sort((a, b) => String(b.camping.at).localeCompare(String(a.camping.at))).slice(0, 15).map(s => campOut_(s));
  return { pendientes: pend, recientes: hechas };   // sin precios, teléfonos ni correos
}
function pCampPanelResp_(d) {
  throttle_('recepr:' + String(d.p || '').slice(0, 10), 30);
  campPanelK_(d.p);
  return locked_(() => {
    const s = campByK_(d.k);
    if (s.camping.estado !== 'pendiente') return Object.assign(campOut_(s), { ya: true });
    campResp_(s, !!d.ok, 'Recepción del camping' + (clean_(d.quien, 60) ? ' · ' + clean_(d.quien, 60) : ''));
    return campOut_(s);
  });
}
function campPanel_(d, u) {
  admin_(u);
  if (d.nuevo || !props_().getProperty('CAMP_RECEP_K')) props_().setProperty('CAMP_RECEP_K', 'r' + secret_().slice(0, 28));   // el anterior deja de valer
  return { url: campPanelUrl_() };
}
Object.assign(PORTAL_ACTIONS, { pCampPanel: pCampPanel_, pCampPanelResp: pCampPanelResp_, campPanel: campPanel_ });
Object.assign(PORTAL_OPEN, { pCampPanel: 1, pCampPanelResp: 1 });

/* =====================================================================
   v4.38 · Área de dirección de CapFun: su acuerdo y el control del acceso de recepción
   ===================================================================== */
function campRecientes_() {
  return read_('Solicitudes').filter(s => s.camping && s.camping.estado !== 'pendiente').sort((a, b) => String(b.camping.at).localeCompare(String(a.camping.at))).slice(0, 10)
    .map(s => ({ parcela: s.camping.parcela, estado: s.camping.estado, por: s.camping.por || '', at: s.camping.at || '' }));   // sin nombres ni importes
}
function cCampPanel_(d, u, req) {
  const a = csession_(req), k = capfun_();
  if (!k || a.colab !== k.id) fail_('Solo la dirección del camping gestiona el acceso de recepción.');
  if (d.nuevo) { noPreview_(a); props_().setProperty('CAMP_RECEP_K', 'r' + secret_().slice(0, 28)); }
  else if (!props_().getProperty('CAMP_RECEP_K')) props_().setProperty('CAMP_RECEP_K', 'r' + secret_().slice(0, 28));
  return { url: campPanelUrl_(), recientes: campRecientes_(), pendientes: read_('Solicitudes').filter(s => s.camping && s.camping.estado === 'pendiente' && ['Cancelada', 'Rechazada', 'Hecha'].indexOf(s.estado) < 0).length };
}
const _cColab38 = cColab_;
cColab_ = function (d, u, req) {
  const x = _cColab38(d, u, req);
  const k = capfun_();
  if (k && x.id === k.id) { x.acuerdo = true; x.contrato = (k.colab && k.colab.contrato) || ''; x.condicionesAcuerdo = CAPFUN_COND; }
  return x;
};
const _campCfg38 = campCfg_;
campCfg_ = function (d, u) { const r = _campCfg38(d, u); const k = capfun_(); r.contrato = (k && k.colab && k.colab.contrato) || ''; return r; };
const _campCfgSave38 = campCfgSave_;
campCfgSave_ = function (d, u) {
  if (d.contrato !== undefined) {
    admin_(u);
    const url = clean_(d.contrato, 300);
    if (url && !/^https:\/\//.test(url)) fail_('Pega el enlace completo del contrato (empieza por https://).');
    locked_(() => { const k = capfun_(); if (!k) fail_('No encuentro a CapFun.'); k.colab = Object.assign({}, k.colab, { contrato: url }); update_('Clientes', k); });
  }
  return d.email !== undefined ? _campCfgSave38(d, u) : campCfg_(d, u);
};
Object.assign(PORTAL_ACTIONS, { cCampPanel: cCampPanel_, cColab: cColab_, campCfg: campCfg_, campCfgSave: campCfgSave_ });
Object.assign(PORTAL_OPEN, { cCampPanel: 1 });

/* =====================================================================
   v4.39 · Control del camping: servicios, quién va de nuestro equipo y registro de entrada y salida
   ===================================================================== */
function campNombres_(ids, us) {
  return (Array.isArray(ids) ? ids : []).map(id => { const w = us.find(x => x.id === id); if (!w) return ''; const p = String(w.nombre || '').trim().split(/\s+/); return p[0] + (p[1] ? ' ' + p[1][0] + '.' : ''); }).filter(Boolean);
}
function campCuando_(s) {
  if (s.reserva && s.reserva.dia) return { dia: dd_(s.reserva.dia), hora: s.reserva.hora !== undefined && s.reserva.hora !== '' ? hTxt_(Number(s.reserva.hora)) : '' };
  if (s.dia) return { dia: dd_(s.dia), hora: '' };
  return { dia: dd_(s.propuesto) || '', hora: '' };
}
function campEstado_(s) {
  const c = s.camping, e = c.entradas || [], dentro = e.length && !e[e.length - 1].sale;
  if (c.estado === 'pendiente') return ['pend', 'Pendiente de confirmar'];
  if (c.estado === 'no') return ['no', 'No es cliente'];
  if (s.estado === 'Hecha') return ['hecho', 'Hecho'];
  if (dentro) return ['dentro', 'Nuestro equipo está dentro'];
  return ['ok', 'Confirmado'];
}
function campServicios_() {
  const us = read_('Usuarios'), svs = read_('Servicios'), desde = shift_(day_(), -60);
  return read_('Solicitudes').filter(s => s.camping && ['Cancelada', 'Rechazada'].indexOf(s.estado) < 0 && String(dd_(s.fecha) || s.fecha) >= desde)
    .map(s => {
      const sv = s.servicio ? svs.find(x => x.id === s.servicio) : null, cu = campCuando_(s), st = campEstado_(s);
      return { k: s.camping.estado === 'pendiente' ? s.camping.k : '', numero: s.numero, nombre: nombre2_(s.nombre), parcela: s.camping.parcela, vehiculo: String(s.vehiculo || '').split(' · ')[0],
        dia: cu.dia, hora: cu.hora, estado: st[0], estadoTxt: st[1], equipo: campNombres_([].concat(s.limpia || [], sv && sv.limpia || []).filter((x, i, a) => a.indexOf(x) === i), us),
        entradas: (s.camping.entradas || []).map(x => ({ entra: x.entra, sale: x.sale || '', por: x.por || '' })) };
    })
    .sort((a, b) => (a.estado === 'pend' ? 0 : 1) - (b.estado === 'pend' ? 0 : 1) || String(b.dia || '9').localeCompare(String(a.dia || '9')));
}
const _pCampPanel39 = pCampPanel_;
pCampPanel_ = function (d) { const r = _pCampPanel39(d); r.servicios = campServicios_(); return r; };   // sin precios, teléfonos ni correos
/** Nuestro equipo marca la entrada y la salida del camping desde su app. */
function campSolDe_(d) {
  const all = read_('Solicitudes');
  const s = d.solicitud ? all.find(x => x.id === d.solicitud) : all.find(x => x.camping && x.servicio && x.servicio === d.servicio);
  return s && s.camping ? s : null;
}
function campServicio_(d, u) {
  staff_(u);
  const s = campSolDe_(d);
  if (!s) return { camping: false };
  return { camping: true, solicitud: s.id, numero: s.numero, parcela: s.camping.parcela, estado: s.camping.estado, entradas: s.camping.entradas || [] };
}
function campEntrada_(d, u) {
  staff_(u);
  return locked_(() => {
    const s = campSolDe_(d);
    if (!s) fail_('Este servicio no es del camping.');
    if (s.camping.estado !== 'si') fail_('Recepción todavía no ha confirmado a este cliente.');
    const e = s.camping.entradas = s.camping.entradas || [], last = e[e.length - 1], quien = String(u.nombre || '').trim();
    if (d.tipo === 'entra') { if (last && !last.sale) fail_('Ya consta que estáis dentro desde las ' + Utilities.formatDate(new Date(last.entra), APP.zona, 'HH:mm') + '.'); e.push({ entra: iso_(), sale: '', por: quien }); }
    else if (d.tipo === 'sale') { if (!last || last.sale) fail_('Primero marca la entrada.'); last.sale = iso_(); last.porSale = quien; }
    else fail_('Indica entrada o salida.');
    s.actualizado = iso_(); update_('Solicitudes', s);
    return { entradas: e };
  });
}
Object.assign(PORTAL_ACTIONS, { pCampPanel: pCampPanel_, campServicio: campServicio_, campEntrada: campEntrada_ });

var EM_FIN = '4.39.0';
