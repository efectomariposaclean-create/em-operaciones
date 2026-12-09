/* ================================================================== */
/* v4.23 · Búsqueda activa de empresas con IA (botón, máx. 20) y       */
/* resumen del día para dirección                                      */
/* ================================================================== */
const BUSQ_SECTORES = [
  'empresas de alquiler de autocaravanas y campers',
  'concesionarios y talleres de caravaning, autocaravanas y campers',
  'campings, áreas y parkings de autocaravanas',
  'empresas con flota de furgonetas (reformas, obras, instaladores, fontanería, electricidad)',
  'empresas de mudanzas y transporte con camiones o furgonetas',
  'empresas con coches de empresa para sus empleados (comerciales, servicios técnicos, mantenimiento)',
  'ambulancias privadas, transporte sanitario y vehículos de clínicas',
  'empresas de reparto, mensajería y logística de última milla',
  'autoescuelas y empresas de alquiler de coches y furgonetas',
  'empresas de limpieza, jardinería y mantenimiento con furgonetas propias'
];
/** Busca en internet hasta 20 empresas nuevas de la Comunidad de Madrid con vehículos y las deja en Comercial › Por revisar. */
function buscarEmpresas_(d, u) {
  admin_(u);
  if (!props_().getProperty('CLAUDE_KEY')) fail_('La búsqueda de empresas necesita la clave de Claude (Inteligencia artificial › Motor de Aurora).');
  const objetivo = Math.max(5, Math.min(20, Number(d.n) || 20)), t0 = Date.now();
  let pos = Number(props_().getProperty('BUSQ_POS') || 0);
  const sect = Array.isArray(d.sectores) && d.sectores.length ? d.sectores.map(x => clean_(x, 120)).filter(Boolean).slice(0, 6) : null;
  const zona = clean_(d.zona, 80) || 'Comunidad de Madrid (prioridad a menos de 1 hora de San Martín de la Vega: sur de Madrid, Getafe, Pinto, Valdemoro, Parla, Fuenlabrada, Leganés, Aranjuez, Arganda, Rivas, Alcalá de Henares, Madrid capital)';
  const existentes = read_('Contactos').concat(read_('Clientes'));
  const nuevos = [], vistos = [], log = [];
  let rondas = 0, busquedas = 0;
  while (nuevos.length < objetivo && rondas < 5 && Date.now() - t0 < 230000) {
    const sector = sect ? sect[rondas % sect.length] : BUSQ_SECTORES[(pos + rondas) % BUSQ_SECTORES.length];
    rondas++;
    const pedir = Math.min(8, objetivo - nuevos.length + 2);
    const evitar = existentes.filter(c => /empresa/i.test(c.tipo || 'empresa')).slice(-120).map(c => c.nombre).concat(vistos).slice(-150);
    const sys = 'Eres el investigador comercial de Efecto Mariposa Clean & Care, empresa de limpieza profesional de vehículos (autocaravanas, campers, caravanas, coches, furgonetas, camiones) con base en San Martín de la Vega (Madrid), que va a domicilio o a la sede del cliente. Busca en internet empresas REALES y en activo. ' +
      'Para cada una necesitas teléfono o correo públicos (de su web oficial, Google Maps o directorios); si no encuentras ninguno de los dos, descártala. No inventes nada: si un dato no aparece, déjalo vacío. ' +
      'Devuelve SOLO JSON {"empresas":[{"nombre":"","sector":"","municipio":"","web":"","telefono":"","email":"","vehiculos":"qué vehículos tienen y cuántos aprox. si se sabe","resumen":"1-2 frases de qué hacen","propuesta":"qué les ofrecemos primero: limpieza puntual, mantenimiento trimestral/anual de la flota, limpieza de cabinas, o colaboración (solo si son del sector caravaning y pueden recomendarnos)","empezar":"llamar|correo","porque":"por qué empezar así, 1 frase","prioridad":"A|B"}]}. ' +
      'Prioridad A si tienen varios vehículos o encajan muy bien. Primero se propone limpieza; la colaboración, después.';
    const q = 'Encuentra ' + pedir + ' empresas del tipo «' + sector + '» en ' + zona + '. No repitas ninguna de estas: ' + evitar.join('; ').slice(0, 3500);
    let r;
    try {
      r = claudeFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: q }] }], generationConfig: { responseMimeType: 'application/json' }, _tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4, user_location: { type: 'approximate', city: 'Madrid', region: 'Madrid', country: 'ES', timezone: 'Europe/Madrid' } }] });
    } catch (e) { log.push(String(e)); break; }
    if (!r || r.code >= 300 || !r.text) { log.push((props_().getProperty('IA_ERR') || 'sin respuesta')); if (r && (r.code === 401 || r.code === 400)) break; continue; }
    busquedas += r.busquedas || 0;
    const j = iaJson_(r.text) || {};
    (Array.isArray(j.empresas) ? j.empresas : []).forEach(e => {
      if (nuevos.length >= objetivo || !e || !e.nombre) return;
      const tel = String(e.telefono || '').replace(/[^\d+ ]/g, '').trim(), mail = String(e.email || '').trim().toLowerCase();
      if (!/\d{9}/.test(tel.replace(/\D/g, '')) && !/@/.test(mail)) return;
      const o = { nombre: clean_(e.nombre, 120), tipo: 'Empresa', telefono: tel, email: /@/.test(mail) ? clean_(mail, 120) : '' };
      vistos.push(o.nombre);
      if (existentes.some(c => mismaFicha_(o, c)) || nuevos.some(c => mismaFicha_(o, c))) return;
      const emp = e.empezar === 'correo' ? 'correo' : 'llamar';
      const txt = ['🔎 Encontrada con Aurora (' + clean_(e.sector || sector, 80) + ').', clean_(e.resumen, 300), e.vehiculos ? 'Vehículos: ' + clean_(e.vehiculos, 160) : '', e.web ? 'Web: ' + clean_(e.web, 160) : '', 'Propuesta: ' + clean_(e.propuesta, 220), 'Empezar: ' + (emp === 'correo' ? 'correo de presentación' : 'llamada') + (e.porque ? ' — ' + clean_(e.porque, 200) : '')].filter(Boolean).join('\n');
      const c = { id: 'p-' + uid_().slice(0, 8), nombre: o.nombre, tipo: 'Empresa', contacto: '', telefono: o.telefono, email: o.email, vehiculo: clean_(e.vehiculos, 120), ubicacion: clean_(e.municipio, 80), fase: 'Nuevo', prioridad: e.prioridad === 'A' ? 'A' : 'B', proxAccion: emp === 'correo' ? 'Enviar correo de presentación' : 'Llamar para presentarnos', proxFecha: '', origen: 'Búsqueda IA', importe: '', notas: [note_(null, txt, 'Nota')], revisar: true, cliente: '', evento: '', carpeta: '', creado: iso_(), actualizado: iso_(), ref: 'ia:' + day_(), responsable: u.id };
      c._nuevaSiempre = true;
      insert_('Contactos', c);
      nuevos.push(c);
    });
  }
  props_().setProperty('BUSQ_POS', String((pos + rondas) % BUSQ_SECTORES.length));
  props_().setProperty('BUSQ_ULT', JSON.stringify({ fecha: iso_(), n: nuevos.length, busquedas: busquedas }));
  if (!nuevos.length && log.length) fail_('No he podido buscar ahora: ' + log[0]);
  return { n: nuevos.length, busquedas: busquedas, segundos: Math.round((Date.now() - t0) / 1000), empresas: nuevos.map(c => ({ id: c.id, nombre: c.nombre, ubicacion: c.ubicacion, telefono: c.telefono, email: c.email, prioridad: c.prioridad, proxAccion: c.proxAccion })) };
}

/** Resumen de lo que ha pasado desde la última vez (o 24 h) para el Inicio de dirección. */
function resumenDia_(d, u) {
  admin_(u);
  const ahora = Date.now(), desdeISO = (() => { const p = props_().getProperty('RESUMEN_VISTO_' + u.id); return p && ahora - Date.parse(p) < 7 * 864e5 ? p : new Date(ahora - 864e5).toISOString(); })();
  const nuevo = x => x && String(x) > desdeISO;
  const R = {};
  const C = read_('Contactos'), Cl = read_('Clientes'), S = read_('Servicios'), Sol = read_('Solicitudes'), I = read_('Incidencias'), F = read_('Facturas');
  R.prospectos = C.filter(c => nuevo(c.creado) && !c.cliente);
  R.buscados = R.prospectos.filter(c => c.origen === 'Búsqueda IA').length;
  R.vueltos = C.filter(c => nuevo(c.reactivado)).map(c => c.nombre);
  R.solicitudes = Sol.filter(s => nuevo(s.fecha)).map(s => (s.nombre || '') + ' · ' + (s.resumen || ''));
  R.serviciosNuevos = S.filter(s => nuevo(s.creado)).length;
  R.serviciosHechos = S.filter(s => nuevo(s.cerrado)).map(s => ((Cl.find(c => c.id === s.cliente) || {}).nombre || '') + ' · ' + (s.matricula || s.vehiculo || ''));
  R.incidencias = I.filter(i => nuevo(i.fecha) && !i.resuelta).map(i => i.tipo + ': ' + String(i.texto || '').slice(0, 60));
  R.facturado = F.filter(f => nuevo(f.fecha + 'T23:59:59Z') && f.estado !== 'Anulada').reduce((t, f) => t + (Number(f.total) || 0), 0);
  R.cuentas = read_('Cuentas').filter(a => nuevo(a.creado)).length;
  let jornadas = []; try { const us = read_('Usuarios'); jornadas = read_('Jornadas').filter(j => nuevo(j.inicio)).map(j => ((us.find(x => x.id === j.usuario) || {}).nombre || '') + ' ' + String(j.inicio).slice(11, 16) + (j.fin ? '-' + String(j.fin).slice(11, 16) : '')); } catch (e) {}
  R.jornadas = jornadas;
  let tareas = []; try { tareas = read_('Tareas').filter(t => nuevo(t.hecha)).map(t => t.titulo); } catch (e) {}
  R.tareasHechas = tareas;
  R.hoy = { pendientesComercial: C.filter(c => !c.cliente && c.proxFecha && c.proxFecha <= day_() && ['Ganado', 'Perdido', 'Archivado'].indexOf(c.fase) < 0).length, porRevisar: C.filter(c => c.revisar && !c.cliente).length };
  const total = R.prospectos.length + R.vueltos.length + R.solicitudes.length + R.serviciosNuevos + R.serviciosHechos.length + R.incidencias.length + R.cuentas + R.jornadas.length + R.tareasHechas.length;
  if (d.visto) props_().setProperty('RESUMEN_VISTO_' + u.id, iso_());
  return { desde: desdeISO, movimiento: total > 0 || R.facturado > 0, prospectos: R.prospectos.slice(0, 8).map(c => c.nombre), nProspectos: R.prospectos.length, buscados: R.buscados, vueltos: R.vueltos, solicitudes: R.solicitudes.slice(0, 8), serviciosNuevos: R.serviciosNuevos, serviciosHechos: R.serviciosHechos.slice(0, 8), incidencias: R.incidencias.slice(0, 6), facturado: Math.round(R.facturado * 100) / 100, cuentas: R.cuentas, jornadas: R.jornadas.slice(0, 8), tareasHechas: R.tareasHechas.slice(0, 8), hoy: R.hoy };
}
Object.assign(PORTAL_ACTIONS, { buscarEmpresas: buscarEmpresas_, resumenDia: resumenDia_ });


/* ================================================================== */
/* v4.24 · Rol COMERCIAL: cartera propia, coordinación con limpieza,   */
/* objetivos, comisiones y Aurora comercial                            */
/* ================================================================== */
/** Acciones de trabajo comercial que un comercial puede usar (siempre filtradas a su cartera). */
const COM_ACCIONES = { crmSync: 1, contactSave: 1, contactNote: 1, contactConvert: 1, clientCrm: 1, noteEdit: 1, quoteSave: 1, quoteState: 1, docFile: 1, comRegistro: 1, cliCadencia: 1 };
function comDe_(c, kind) { return kind === 'cliente' ? ((c && c.crm) || {}).responsable || '' : (c && c.responsable) || ''; }
function comCheck_(u, kind, id) {
  if (!u || u.rol !== 'comercial' || !id) return;
  const c = read_(kind === 'cliente' ? 'Clientes' : 'Contactos').find(x => x.id === id);
  if (!c) return;
  if (comDe_(c, kind) !== u.id) fail_('Esta ficha la lleva otra persona. Pídesela a Enrique si la necesitas.');
}
(function () {
  const W = (map, name, chk) => { const f = map[name]; if (!f) return; map[name] = function (d, u, req) { if (u && u.rol === 'comercial') chk(d || {}, u); return f(d, u, req); }; };
  const C = typeof CRM_ACTIONS !== 'undefined' ? CRM_ACTIONS : {};
  W(C, 'contactSave', (d, u) => { if (d.id) comCheck_(u, 'contacto', d.id); d.responsable = u.id; });
  W(C, 'contactNote', (d, u) => comCheck_(u, 'contacto', d.id));
  W(C, 'contactConvert', (d, u) => comCheck_(u, 'contacto', d.id));
  W(C, 'clientCrm', (d, u) => { comCheck_(u, 'cliente', d.id); delete d.tarifa; delete d.ritmo; });
  W(C, 'noteEdit', (d, u) => comCheck_(u, d.kind === 'cliente' ? 'cliente' : 'contacto', d.id));
  W(C, 'quoteSave', (d, u) => { if (d.cliente) comCheck_(u, 'cliente', d.cliente); if (d.contacto) comCheck_(u, 'contacto', d.contacto); if (d.id) { const q = read_('Presupuestos').find(x => x.id === d.id); if (q) { if (q.cliente) comCheck_(u, 'cliente', q.cliente); if (q.contacto) comCheck_(u, 'contacto', q.contacto); } } });
  W(C, 'quoteState', (d, u) => { const q = read_('Presupuestos').find(x => x.id === d.id); if (q) { if (q.cliente) comCheck_(u, 'cliente', q.cliente); if (q.contacto) comCheck_(u, 'contacto', q.contacto); } });
  W(PORTAL_ACTIONS, 'comRegistro', (d, u) => { if (d.cliente) comCheck_(u, 'cliente', d.cliente); else comCheck_(u, 'contacto', d.id); });
  W(PORTAL_ACTIONS, 'cliCadencia', (d, u) => comCheck_(u, 'cliente', d.id));
  // Sincronización: el comercial solo recibe su cartera, sin contabilidad ni datos bancarios
  const sync0 = C.crmSync;
  if (sync0) C.crmSync = function (d, u, req) {
    const r = sync0(d, u, req);
    if (!u || u.rol !== 'comercial') return r;
    const mios = new Set(r.clientes.filter(c => (c.crm || {}).responsable === u.id).map(c => c.id));
    r.contactos = r.contactos.filter(c => c.responsable === u.id || (c.cliente && mios.has(c.cliente)));
    const misCon = new Set(r.contactos.map(c => c.id));
    r.clientes = r.clientes.filter(c => mios.has(c.id));
    r.facturas = r.facturas.filter(f => mios.has(f.cliente));
    r.presupuestos = r.presupuestos.filter(q => mios.has(q.cliente) || misCon.has(q.contacto));
    r.contabilidad = [];
    r.emisor = Object.assign({}, r.emisor, { iban: '', nif: r.emisor.nif });
    r.comercial = true;
    return r;
  };
  // Al marcar «Confirmar cita» como hecha, la reserva queda confirmada para el limpiador
  const ts0 = PORTAL_ACTIONS.tareaSave;
  if (ts0) PORTAL_ACTIONS.tareaSave = function (d, u, req) {
    const r = ts0(d, u, req);
    try {
      const t0 = d && d.t; if (t0 && t0.id && t0.estado === 'Hecha') {
        const t = read_('Tareas').find(x => x.id === t0.id);
        if (t && /^sol:/.test(t.servicio || '')) { const s = read_('Solicitudes').find(x => x.id === t.servicio.slice(4)); if (s && s.reserva) { s.reserva.confirmada = iso_(); s.reserva.confirmadaPor = u.nombre; update_('Solicitudes', s); } }
      }
    } catch (e) { console.error(e); }
    return r;
  };
})();
/** Dirección: asignar fichas (clientes o prospectos) a una persona. */
function asignarCartera_(d, u) {
  admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.');
  const quien = clean_(d.responsable, 60), ids = (Array.isArray(d.ids) ? d.ids : [d.id]).filter(Boolean).slice(0, 500);
  if (quien && !read_('Usuarios').some(x => x.id === quien)) fail_('Persona no encontrada.');
  return locked_(() => {
    let n = 0;
    if (d.kind === 'cliente') read_('Clientes').filter(c => ids.indexOf(c.id) >= 0).forEach(c => { c.crm = c.crm || {}; c.crm.responsable = quien; update_('Clientes', c); n++; });
    else read_('Contactos').filter(c => ids.indexOf(c.id) >= 0).forEach(c => { c.responsable = quien; update_('Contactos', c); n++; });
    return { n: n };
  });
}
/** Quién debe hacer la tarea comercial de un cliente: su comercial o, si no hay, dirección. */
function quienCom_(cl, users) {
  const r = (cl && cl.crm || {}).responsable, x = users.find(y => y.id === r && y.activo !== false && !y.baja);
  if (x) return x;
  return users.find(y => y.rol === 'admin' && y.eqRol === 'Dueño' && !y.baja) || users.find(y => y.rol === 'admin' && !y.baja);
}
/** Cada día: «Confirmar cita de mañana» y «¿Qué tal ha ido?» para el comercial de cada cliente. */
function tareasCoordinacion_() {
  const hoy = day_(), man = shift_(hoy, 1), ayer = shift_(hoy, -1);
  const users = read_('Usuarios'), cls = read_('Clientes'), T = read_('Tareas');
  const crear = (para, titulo, detalle, servicio, cliente) => {
    if (!para || T.some(t => t.para === para.id && t.titulo === titulo && t.fecha === hoy)) return;
    const t = { id: uid_(), para: para.id, titulo: titulo, detalle: detalle, fecha: hoy, servicio: servicio || '', cliente: cliente || '', tipo: 'Llamada', estado: 'Pendiente', creado: iso_(), por: 'Sistema', hecha: '' };
    insert_('Tareas', t); T.push(t);
  };
  read_('Solicitudes').filter(s => s.reserva && s.reserva.dia === man && !s.reserva.confirmada && s.estado !== 'Cancelada').forEach(s => {
    const cl = cls.find(c => c.id === s.cliente) || {};
    crear(quienCom_(cl, users), 'Confirmar cita de mañana · ' + (cl.nombre || s.nombre), [typeof hTxt_ === 'function' ? 'Hora: ' + hTxt_(Number(s.reserva.hora)) : '', cl.direccion ? 'Dirección: ' + cl.direccion : 'Pide la dirección exacta', s.vehiculo ? 'Vehículo: ' + s.vehiculo : '', s.resumen ? 'Trabajo: ' + s.resumen : '', 'Llama, confirma hora, dirección y acceso (agua/luz, aparcamiento) y márcala como hecha: al limpiador le saldrá «Confirmada».'].filter(Boolean).join('\n'), 'sol:' + s.id, s.cliente);
  });
  read_('Servicios').filter(s => s.cerrado && day_(s.cerrado) === ayer).forEach(s => {
    const cl = cls.find(c => c.id === s.cliente) || {};
    if (cl.tipo === 'empresa' && /k2|albatros/i.test(cl.nombre || '')) return;
    crear(quienCom_(cl, users), '¿Qué tal ha ido? · ' + (cl.nombre || ''), 'Llamada de posventa: ' + [s.matricula, s.vehiculo, s.tipo].filter(Boolean).join(' · ') + '. Pregunta si está contento, pide reseña si lo está y ofrece el próximo mantenimiento.', '', s.cliente);
  });
}
/* Se engancha a las tareas diarias que ya existen */
const _tCom0 = typeof tareasComercial_ === 'function' ? tareasComercial_ : null;
tareasComercial_ = function () { if (_tCom0) _tCom0(); try { tareasCoordinacion_(); } catch (e) { console.error(e); } };

/** Objetivos semanales y % de comisión de un comercial (los pone dirección). */
function comObjetivos_(uid) { try { return Object.assign({ llamadas: 40, reuniones: 3, presupuestos: 5, cierres: 2, pct: 0 }, JSON.parse(props_().getProperty('COMOBJ_' + uid) || '{}')); } catch (e) { return { llamadas: 40, reuniones: 3, presupuestos: 5, cierres: 2, pct: 0 }; } }
function comObjetivosSave_(d, u) {
  admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.');
  const o = {}; ['llamadas', 'reuniones', 'presupuestos', 'cierres'].forEach(k => o[k] = Math.max(0, Math.min(999, Math.round(Number(d[k]) || 0))));
  o.pct = Math.max(0, Math.min(50, Number(String(d.pct || 0).replace(',', '.')) || 0));
  props_().setProperty('COMOBJ_' + clean_(d.id, 60), JSON.stringify(o));
  return misNumeros_({ id: d.id }, u);
}
/** Números del comercial: lo hecho esta semana frente a sus objetivos, y su comisión. */
function misNumeros_(d, u) {
  if (!u || u.rol === 'cliente') fail_('Sin permiso.');
  const uid = u.rol === 'admin' && d.id ? clean_(d.id, 60) : u.id;
  const who = read_('Usuarios').find(x => x.id === uid) || u;
  const hoy = day_(), dow = (new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7, lunes = shift_(hoy, -dow), mes = hoy.slice(0, 7), ano = hoy.slice(0, 4);
  const cls = read_('Clientes').filter(c => (c.crm || {}).responsable === uid), ids = new Set(cls.map(c => c.id));
  const cons = read_('Contactos').filter(c => c.responsable === uid);
  const notas = cons.reduce((L, c) => L.concat(c.notas || []), []).concat(cls.reduce((L, c) => L.concat((c.crm || {}).notas || []), [])).filter(n => n.by === who.nombre && String(n.at).slice(0, 10) >= lunes);
  const hecho = {
    llamadas: notas.filter(n => n.canal === 'Llamada').length,
    reuniones: notas.filter(n => n.resultado === 'reunion').length,
    presupuestos: read_('Presupuestos').filter(q => String(q.fecha) >= lunes && (ids.has(q.cliente) || cons.some(c => c.id === q.contacto))).length,
    cierres: cons.filter(c => c.fase === 'Ganado' && String(c.actualizado).slice(0, 10) >= lunes).length
  };
  const obj = comObjetivos_(uid);
  const F = read_('Facturas').filter(f => ids.has(f.cliente) && f.estado !== 'Anulada');
  const base = (L) => Math.round(L.reduce((t, f) => t + (Number(f.imponible) || 0), 0) * 100) / 100;
  const fm = F.filter(f => String(f.fecha).slice(0, 7) === mes), fa = F.filter(f => String(f.fecha).slice(0, 4) === ano);
  const cobr = L => L.filter(f => /cobrad|pagad/i.test(f.estado || ''));
  return { nombre: who.nombre, desde: lunes, objetivos: obj, hecho: hecho, cartera: { clientes: cls.length, prospectos: cons.filter(c => !c.cliente && ['Perdido', 'Archivado'].indexOf(c.fase) < 0).length }, comision: { pct: obj.pct, mesBase: base(fm), mesCobrado: base(cobr(fm)), anoBase: base(fa), anoCobrado: base(cobr(fa)), mes: Math.round(base(cobr(fm)) * obj.pct) / 100, ano: Math.round(base(cobr(fa)) * obj.pct) / 100 } };
}
/** Aurora comercial: ayuda a preparar llamadas y objeciones con SU cartera; prioriza llamar. */
function comAi_(d, u) {
  if (!u || (u.rol !== 'comercial' && u.rol !== 'admin')) fail_('Sin permiso.');
  if (!iaOn_()) fail_('La inteligencia artificial no está activada.');
  let H = []; (Array.isArray(d.msgs) ? d.msgs : []).slice(-12).forEach(m => { const r = m.r === 'a' ? 'model' : 'user', t = clean_(m.t, 1500); if (!t) return; const l = H[H.length - 1]; if (l && l.r === r) l.t += '\n' + t; else H.push({ r: r, t: t }); });
  while (H.length && H[0].r !== 'user') H.shift();
  if (!H.length || H[H.length - 1].r !== 'user') fail_('Escribe tu pregunta.');
  const cut = (x, n) => String(x || '').slice(0, n);
  const cons = read_('Contactos').filter(c => c.responsable === u.id && !c.cliente && ['Perdido', 'Archivado'].indexOf(c.fase) < 0).slice(0, 120).map(c => ({ kind: 'contacto', id: c.id, n: c.nombre, tipo: c.tipo, tel: c.telefono, fase: c.fase, prox: c.proxAccion, fecha: c.proxFecha, ult: (c.notas || []).slice(-2).map(x => cut(x.at, 10) + ' ' + x.canal + ': ' + cut(x.texto, 140)) }));
  const cls = read_('Clientes').filter(c => (c.crm || {}).responsable === u.id).slice(0, 120).map(c => ({ kind: 'cliente', id: c.id, n: c.nombre, tipo: c.tipo, tel: c.telefono, prox: (c.crm || {}).proxAccion, fecha: (c.crm || {}).proxFecha, ult: ((c.crm || {}).notas || []).slice(-2).map(x => cut(x.at, 10) + ' ' + x.canal + ': ' + cut(x.texto, 140)) }));
  const num = misNumeros_({}, u);
  const sys = 'Eres Aurora, la jefa de ventas de Efecto Mariposa Clean & Care (limpieza de autocaravanas, campers, caravanas, coches, furgonetas y flotas en la Comunidad de Madrid). Ayudas a ' + String(u.nombre || '').split(' ')[0] + ', comercial, con SU cartera. Español de España, directa y breve (máx. 6 frases o lista corta). ' +
    'Cómo trabajamos: la LLAMADA es la herramienta principal para seguimiento, confirmaciones y posventa; el correo solo para clientes nuevos, empresas, presentaciones y ofertas; WhatsApp para recordatorios cortos. Si te pide redactar muchos correos de seguimiento, recuérdale que llame. ' +
    'No le hagas todo el trabajo: dale el enfoque, 2-3 frases clave para la llamada y la respuesta a la objeción, y que hable él. Prioriza: citas de mañana por confirmar, presupuestos sin respuesta, seguimientos vencidos, empresas con flota. ' +
    'Primero se vende limpieza o mantenimiento; la colaboración después. Nunca inventes precios ni descuentos: los presupuestos se hacen en la app. Lo que no sea de su cartera o sea un conflicto, a Enrique. ' +
    'Puedes PROPONER acciones (las confirma con un botón): {"tipo":"proxima","kind":"contacto|cliente","id":"...","nombre":"...","accion":"...","fecha":"AAAA-MM-DD"} · {"tipo":"nota","kind":"contacto|cliente","id":"...","nombre":"...","texto":"...","canal":"Llamada|WhatsApp|Email|Visita|Nota"} · {"tipo":"whatsapp","telefono":"...","nombre":"...","texto":"..."}. Usa solo ids exactos. ' +
    'Devuelve SOLO JSON {"texto":"...","acciones":[]}.\n=== SUS NÚMEROS ESTA SEMANA ===\n' + JSON.stringify({ objetivos: num.objetivos, hecho: num.hecho }) + '\n=== SU CARTERA ===\n' + JSON.stringify(cons.concat(cls)) + '\nHoy es ' + day_() + '.';
  const r = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: H.map(m => ({ role: m.r, parts: [{ text: m.t }] })), generationConfig: { responseMimeType: 'application/json' }, _rapido: true });
  if (!r || r.code >= 300 || !r.text) fail_('Ahora no puedo contestar. ' + (props_().getProperty('IA_ERR') || ''));
  const j = iaJson_(r.text) || { texto: r.text, acciones: [] };
  const okIds = new Set(cons.map(c => c.id).concat(cls.map(c => c.id)));
  const acciones = (Array.isArray(j.acciones) ? j.acciones : []).filter(a => a && (a.tipo === 'whatsapp' || ((a.tipo === 'nota' || a.tipo === 'proxima') && okIds.has(a.id)))).slice(0, 6).map(a => { const o = { tipo: a.tipo }; ['kind', 'id', 'nombre', 'texto', 'canal', 'accion', 'telefono'].forEach(k => { if (a[k] !== undefined) o[k] = clean_(a[k], 1000); }); if (a.fecha) o.fecha = dayOk_(a.fecha); return o; });
  return { texto: clean_(j.texto, 3000) || '…', acciones: acciones };
}
Object.assign(PORTAL_ACTIONS, { asignarCartera: asignarCartera_, comObjetivosSave: comObjetivosSave_, misNumeros: misNumeros_, comAi: comAi_ });


/* ================================================================== */
/* v4.25 · Quién limpia cada servicio, acuerdos con empresas y         */
/* presupuesto guiado (mismo cálculo que la web)                       */
/* ================================================================== */
/** Dirección: asigna quién limpia un servicio o una reserva (y le da acceso a ese cliente). */
function asignarLimpieza_(d, u) {
  admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.');
  const us = read_('Usuarios'), ids = (Array.isArray(d.ids) ? d.ids : []).filter(id => us.some(x => x.id === id && x.rol !== 'cliente')).slice(0, 6);
  return locked_(() => {
    const sh = d.solicitud ? 'Solicitudes' : 'Servicios', x = read_(sh).find(y => y.id === (d.solicitud || d.servicio));
    if (!x) fail_('No encontrado.');
    x.limpia = ids; update_(sh, x);
    if (x.cliente) ids.forEach(id => { const w = us.find(y => y.id === id); if (w && w.rol !== 'admin') { const a = Array.isArray(w.acceso) ? w.acceso : []; if (a.indexOf(x.cliente) < 0) { w.acceso = a.concat([x.cliente]); update_('Usuarios', w); } } });
    return { limpia: ids, nombres: ids.map(id => (us.find(y => y.id === id) || {}).nombre) };
  });
}
/** Equipo de un servicio/reserva: comercial (del cliente) y quién limpia. */
function equipoDe_(d, u) {
  staff_(u);
  const us = read_('Usuarios'), nom = id => (us.find(y => y.id === id) || {}).nombre || '';
  const x = read_(d.solicitud ? 'Solicitudes' : 'Servicios').find(y => y.id === (d.solicitud || d.servicio));
  if (!x) fail_('No encontrado.');
  const cl = read_('Clientes').find(c => c.id === x.cliente) || {};
  const com = (cl.crm || {}).responsable;
  return { comercial: com ? nom(com) : 'Dirección', comercialId: com || '', limpia: (Array.isArray(x.limpia) ? x.limpia : []).map(id => ({ id: id, nombre: nom(id) })), equipo: u.rol === 'admin' ? us.filter(y => !y.baja && y.rol !== 'cliente' && y.activo !== false).map(y => ({ id: y.id, nombre: y.nombre, rol: y.rol })) : [] };
}
/** Acuerdo con una empresa (precio pactado, qué incluye, extras, fechas). Lo edita dirección; lo ven sus comerciales. */
function acuerdoSave_(d, u) {
  admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.');
  return locked_(() => {
    const c = read_('Clientes').find(x => x.id === d.id); if (!c) fail_('Cliente no encontrado.');
    c.crm = c.crm || {};
    const a = d.acuerdo || {};
    c.crm.acuerdo = { precio: clean_(a.precio, 300), incluye: clean_(a.incluye, 800), aparte: clean_(a.aparte, 600), condiciones: clean_(a.condiciones, 800), desde: dayOk_(a.desde), revisar: dayOk_(a.revisar), actualizado: iso_(), por: u.nombre };
    if (!c.crm.acuerdo.precio && !c.crm.acuerdo.incluye && !c.crm.acuerdo.condiciones) delete c.crm.acuerdo;
    update_('Clientes', c);
    return c.crm.acuerdo || null;
  });
}
/** Presupuesto guiado: las respuestas del cliente (como en la web) → presupuesto en PDF archivado en su ficha. */
function presuGuiado_(d, u) {
  admin_(u);
  if (u.rol === 'comercial') { if (d.cliente) comCheck_(u, 'cliente', d.cliente); if (d.contacto) comCheck_(u, 'contacto', d.contacto); }
  const sel = d.sel || {};
  const r = precio_(sel);
  const lineas = r.lineas.map(l => ({ concepto: l.c, cantidad: 1, precio: Math.round(l.imp / 1.21 * 100) / 100 }));
  { const bruto = Math.round(r.lineas.reduce((t, l) => t + l.imp, 0) * 100) / 100, big = lineas.reduce((m, l) => l.precio > m.precio ? l : m, lineas[0] || { precio: 0 });
    for (let k = 0; k < 4 && big; k++) { const net = lineas.reduce((t, l) => t + l.precio, 0), dif = Math.round((bruto - Math.round(net * 121) / 100) * 100); if (!dif) break; big.precio = Math.round((big.precio + (dif > 0 ? 0.01 : -0.01)) * 100) / 100; } }
  const man = Number(d.descuento) || 0;
  if ([5, 10, 15, 20].indexOf(man) >= 0) { const base = lineas.reduce((t, l) => t + l.precio, 0); lineas.push({ concepto: 'Descuento ' + man + ' %', cantidad: 1, precio: -Math.round(base * man) / 100 }); }
  if (!lineas.some(l => l.precio > 0)) fail_('Elige al menos un servicio.');
  const notas = [clean_(d.notas, 600), r.resumen ? 'Resumen: ' + r.resumen : ''].filter(Boolean).join('\n');
  return quoteSave_({ cliente: d.cliente || '', contacto: d.contacto || '', lineas: lineas, ivaPct: 21, notas: notas, validez: 15 }, u);
}
Object.assign(PORTAL_ACTIONS, { asignarLimpieza: asignarLimpieza_, equipoDe: equipoDe_, acuerdoSave: acuerdoSave_, presuGuiado: presuGuiado_ });
COM_ACCIONES.presuGuiado = 1;


/* ================================================================== */
/* v4.26 · Ficha de empresa: números, previsión, vehículos, notas      */
/* para el equipo y consejo de Aurora                                  */
/* ================================================================== */
function empresaDatos_(id) {
  const c = read_('Clientes').find(x => x.id === id); if (!c) fail_('Cliente no encontrado.');
  const hoy = day_(), y = hoy.slice(0, 4);
  const fs = read_('Facturas').filter(f => f.cliente === id && f.estado !== 'Anulada' && !f.anticipo);
  const base = f => Number(f.imponible) || 0;
  const tot = fs.reduce((t, f) => t + base(f), 0), anio = fs.filter(f => String(f.fecha).slice(0, 4) === y).reduce((t, f) => t + base(f), 0);
  const sv = read_('Servicios').filter(s => s.cliente === id && !s.archivado).map(s => ({ d: String(s.creado || '').slice(0, 10), m: String(s.matricula || s.chasis || '').toUpperCase().replace(/\s+/g, ''), v: [s.marca, s.modelo].filter(Boolean).join(' ') || s.vehiculo || '', t: s.tipo || '' })).filter(s => s.d).sort((a, b) => a.d < b.d ? -1 : 1);
  const n = sv.length, primero = n ? sv[0].d : '', ultimo = n ? sv[n - 1].d : '';
  const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  const meses = n ? Math.max(1, dias(primero, hoy) / 30.4) : 0, alMes = n ? Math.round(n / meses * 10) / 10 : 0;
  const dUlt = ultimo ? dias(ultimo, hoy) : null;
  const diasCon = Array.from(new Set(sv.map(s => s.d))), gaps = []; for (let i = 1; i < diasCon.length; i++) gaps.push(dias(diasCon[i - 1], diasCon[i]));
  gaps.sort((a, b) => a - b); const habitual = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
  const mes = Number(hoy.slice(5, 7)), baja = [11, 12, 1, 2].indexOf(mes) >= 0, alta = mes >= 5 && mes <= 9;
  let aviso = '';
  if (n && dUlt != null && habitual && dUlt > Math.max(21, habitual * 2.5)) aviso = 'Lleva ' + dUlt + ' días sin pedir (' + (habitual <= 2 ? 'normalmente piden casi a diario' : 'lo normal en ellos: cada ' + habitual + ' días') + ').' + (baja ? ' Es temporada baja: puede ser normal, buen momento para un detalle o una llamada sin vender.' : ' Llámale para ver qué pasa.');
  else if (baja && n) aviso = 'Temporada baja: menos servicios es normal. Buen momento para cuidarle: llamada, detalle o proponer algo para preparar la temporada.';
  const vmap = {}; sv.forEach(s => { if (!s.m) return; const k = s.m; vmap[k] = vmap[k] || { matricula: k, vehiculo: s.v, veces: 0, ultimo: '' }; vmap[k].veces++; vmap[k].ultimo = s.d; if (s.v) vmap[k].vehiculo = s.v; });
  const vehiculos = Object.keys(vmap).map(k => vmap[k]).sort((a, b) => a.ultimo < b.ultimo ? 1 : -1);
  const pend = read_('Facturas').filter(f => f.cliente === id && f.estado !== 'Anulada' && f.estado !== 'Cobrada').reduce((t, f) => t + (Number(f.total) || 0) - (Array.isArray(f.cobros) ? f.cobros : []).reduce((x, k) => x + (Number(k.importe) || 0), 0), 0);
  return { c: c, pendiente: r2_(Math.max(0, pend)), facturado: r2_(tot), facturadoAnio: r2_(anio), facturas: fs.length, servicios: n, primero: primero, ultimo: ultimo, diasSinServicio: dUlt, alMes: alMes, alAnio: Math.round(alMes * 12), previsionAnio: n ? r2_(tot / meses * 12) : 0, medio: fs.length ? r2_(tot / Math.max(1, n || fs.length)) : 0, habitual: habitual, temporada: baja ? 'baja' : alta ? 'alta' : 'media', aviso: aviso, vehiculos: vehiculos.slice(0, 300), nVehiculos: vehiculos.length };
}
function fichaEmpresa_(d, u) {
  admin_(u); if (u.rol === 'comercial') comCheck_(u, 'cliente', d.id);
  const r = empresaDatos_(d.id), crm = r.c.crm || {};
  delete r.c;
  r.acuerdo = crm.acuerdo || null; r.notasEquipo = crm.notasEquipo || '';
  return r;
}
function notasEquipoSave_(d, u) {
  admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.');
  return locked_(() => { const c = read_('Clientes').find(x => x.id === d.id); if (!c) fail_('Cliente no encontrado.'); c.crm = c.crm || {}; c.crm.notasEquipo = clean_(d.texto, 2000); update_('Clientes', c); return c.crm.notasEquipo; });
}
/** Aurora aconseja qué hacer con una empresa (acuerdo, números, temporada, colaboración). */
function consejoEmpresa_(d, u) {
  admin_(u); if (u.rol === 'comercial') comCheck_(u, 'cliente', d.id);
  if (!iaOn_()) fail_('La inteligencia artificial no está activada.');
  const r = empresaDatos_(d.id), c = r.c, crm = c.crm || {};
  const notas = (crm.notas || []).slice(-8).map(n => String(n.at || '').slice(0, 10) + ' · ' + String(n.texto || '').slice(0, 300));
  const ctx = { empresa: c.nombre, acuerdo: crm.acuerdo || 'sin acuerdo guardado', tarifaFlota: c.tarifa || {}, colaboracion: c.colab && c.colab.activo ? { pct: c.colab.pct, desde: c.colab.desde } : 'no es colaborador', facturadoSinIva: r.facturado, esteAnio: r.facturadoAnio, servicios: r.servicios, desde: r.primero, ultimo: r.ultimo, diasSinServicio: r.diasSinServicio, mediaAlMes: r.alMes, habitualCadaDias: r.habitual, previsionAnualSinIva: r.previsionAnio, vehiculosDistintos: r.nVehiculos, temporada: r.temporada, proximaAccion: crm.proxAccion || '', notasRecientes: notas };
  const sys = 'Eres Aurora, asesora comercial de Efecto Mariposa Clean & Care (limpieza de autocaravanas, caravanas, campers y flotas en la Comunidad de Madrid). Te consulta ' + String(u.nombre || '').split(' ')[0] + ' sobre UNA empresa cliente recurrente. ' +
    'Reglas de la casa: las empresas tienen precio fijo pactado y los extras no pactados se cobran aparte; no hay descuentos por volumen, solo se premia si traen clientes (colaboración con comisión). El precio pactado no se baja a cambio de nada; las subidas se plantean en la fecha de revisión y con argumentos (volumen, costes, calidad). ' +
    'A las empresas NO se les recomienda "el próximo servicio": piden según su volumen. Se las cuida: llamada en temporada baja, detalle, revisar que todo va bien, proponer preparación de temporada (alta de mayo a septiembre), colaboración para que manden particulares. ' +
    'Si te pregunta si subir o ajustar el precio, razona con sus números (servicios al mes, facturación, previsión) y da una recomendación concreta y prudente, con el riesgo de perder el cliente. Nunca inventes datos que no estén abajo. ' +
    'Responde en español, cercano y al grano: máximo 8 líneas, con 2-4 viñetas de acciones concretas para las próximas semanas.\n=== DATOS ===\n' + JSON.stringify(ctx) + '\nHoy es ' + day_() + '.';
  const q = clean_(d.pregunta, 800) || '¿Qué me recomiendas hacer ahora con esta empresa?';
  const out = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: q }] }], _rapido: true });
  if (!out || out.code >= 300 || !out.text) fail_('Ahora no puedo contestar. ' + (props_().getProperty('IA_ERR') || ''));
  return { texto: clean_(out.text, 3000) };
}
/* El equipo ve las notas de la empresa al abrir el servicio */
const _equipoDe26 = equipoDe_;
equipoDe_ = function (d, u) {
  const r = _equipoDe26(d, u);
  try { const x = read_(d.solicitud ? 'Solicitudes' : 'Servicios').find(y => y.id === (d.solicitud || d.servicio)); const cl = x && read_('Clientes').find(c => c.id === x.cliente); r.notasEquipo = cl && cl.crm && cl.crm.notasEquipo || ''; } catch (e) {}
  return r;
};
/* Aurora del equipo también conoce esas notas */
if (typeof equipoAi_ === 'function') {
  const _eqAi26 = equipoAi_;
  equipoAi_ = function (d, u) {
    try {
      const acc = Array.isArray(u.acceso) ? u.acceso : [], cls = read_('Clientes').filter(c => (u.rol === 'admin' || acc.indexOf(c.id) >= 0) && c.crm && c.crm.notasEquipo);
      if (cls.length && Array.isArray(d.msgs) && d.msgs.length) {
        const extra = 'Notas de empresa a tener en cuenta: ' + cls.slice(0, 15).map(c => c.nombre + ': ' + String(c.crm.notasEquipo).slice(0, 400)).join(' | ');
        d = Object.assign({}, d, { msgs: d.msgs.slice(0, -1).concat([Object.assign({}, d.msgs[d.msgs.length - 1], { t: String(d.msgs[d.msgs.length - 1].t || '') + '\n\n(' + extra + ')' })]) });
      }
    } catch (e) {}
    return _eqAi26(d, u);
  };
}
Object.assign(PORTAL_ACTIONS, { fichaEmpresa: fichaEmpresa_, notasEquipoSave: notasEquipoSave_, consejoEmpresa: consejoEmpresa_, equipoDe: equipoDe_ });
if (typeof PORTAL_ACTIONS.equipoAi === 'function' && typeof equipoAi_ === 'function') PORTAL_ACTIONS.equipoAi = equipoAi_;
COM_ACCIONES.fichaEmpresa = 1; COM_ACCIONES.consejoEmpresa = 1;



var EM_FIN = '4.26.0';
