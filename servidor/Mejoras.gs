/* ================================================================== */
/* v4.12 · Panel de dirección, empresa (reuniones y carpeta),          */
/* marketing, presupuesto en PDF, área más viva e informe de Aurora     */
/* ================================================================== */

/* ---------- 1. Panel de dirección ---------- */

/** Usuarios del área, semáforo de conexiones, Aurora de la semana y lo pendiente de hoy. */
function dirPanel_(d, u) {
  admin_(u);
  const now = Date.now(), hoy = day_(), mes = hoy.slice(0, 7), D30 = 30 * 864e5;
  const clients = read_('Clientes');
  const accs = read_('Cuentas').filter(a => a.activo !== false);
  const cuentas = accs.map(a => ({
    id: a.id, nombre: a.nombre || '', email: a.email || '', telefono: a.telefono || '',
    tipo: a.colab ? 'colaborador' : (a.tipo || 'particular'),
    cliente: a.cliente ? ((clientById_(clients, a.cliente) || {}).nombre || '') : '', clienteId: a.cliente || '',
    creado: a.creado || '', ultimo: a.ultimo || '', procedencia: procLabel_(a.procedencia), origen: clean_(a.procedencia, 200),
    ofertas: !!a.ofertas, pendiente: !a.hash, enlazar: !!a.enlazar, empresaNombre: a.empresaNombre || '', cif: a.cif || ''
  })).sort((x, y) => String(y.creado).localeCompare(String(x.creado)));
  const proc = {};
  cuentas.forEach(c => { proc[c.procedencia] = (proc[c.procedencia] || 0) + 1; });
  const resumen = {
    total: cuentas.length,
    nuevasMes: cuentas.filter(c => String(c.creado).slice(0, 7) === mes).length,
    activas30: cuentas.filter(c => c.ultimo && now - Date.parse(c.ultimo) < D30).length,
    pendientes: cuentas.filter(c => c.pendiente).length,
    conServicio: cuentas.filter(c => c.clienteId).length,
    ofertas: cuentas.filter(c => c.ofertas).length,
    colaboradores: cuentas.filter(c => c.tipo === 'colaborador').length,
    procedencia: proc
  };
  // Aurora (últimos 7 días)
  const desde = new Date(now - 7 * 864e5).toISOString();
  const asis = read_('Asistente').filter(x => String(x.fecha) >= desde && !/^prueba/.test(String(x.sesion || '')));
  const ses = {}; asis.forEach(x => ses[x.sesion] = 1);
  const brisa = {
    preguntas: asis.length, conversaciones: Object.keys(ses).length,
    presupuestos: asis.filter(x => x.accion === 'presupuesto').length,
    errores: asis.filter(x => x.accion === 'error').length,
    ultimas: asis.slice(-5).reverse().map(x => ({ fecha: x.fecha, pregunta: clean_(x.pregunta, 160) }))
  };
  // Hoy
  const sols = read_('Solicitudes');
  const hoyO = {
    nuevas: sols.filter(s => s.estado === 'Recibida').length,
    porProgramar: sols.filter(s => s.estado === 'Aceptada').length,
    programadasHoy: sols.filter(s => s.estado === 'Programada' && dd_(s.dia) === hoy).length
  };
  return { cuentas: cuentas, resumen: resumen, conexiones: conexiones_(), brisa: brisa, hoy: hoyO, informe: jprop_('ASIS_INFORME', null) };
}

/** «Canal: WEB · Nos conoció por: Instagram» → «Instagram». */
function procLabel_(t) {
  t = String(t || '');
  if (/invitaci/i.test(t)) return 'Invitación';
  const m = t.match(/Nos conoci[oó] por:\s*([^·(]+)/i); if (m) return m[1].trim();
  if (/Colaborador:/i.test(t)) return 'Colaborador';
  const c = (t.match(/Canal:\s*([A-Z0-9_-]+)/i) || [])[1] || (t ? '' : 'Web');
  if (!c) return t.slice(0, 24) || 'Web';
  const k = c.toUpperCase();
  return { WEB: 'Web', APP: 'App', DIRECTO: 'Directo', IG: 'Instagram', INSTAGRAM: 'Instagram', FB: 'Facebook', GOOGLE: 'Google', GMB: 'Google', QR: 'QR', WA: 'WhatsApp', WHATSAPP: 'WhatsApp', BRISA: 'Aurora' }[k] || (k.charAt(0) + k.slice(1).toLowerCase()).replace(/[_-]/g, ' ');
}
function conexiones_() {
  const C = [], p = props_().getProperties(), now = Date.now();
  const add = (k, nombre, estado, texto, ir) => C.push({ k: k, nombre: nombre, estado: estado, texto: texto, ir: ir || '' });
  add('servidor', 'Servidor (Apps Script)', typeof EM_FIN !== 'undefined' && EM_FIN === APP.version ? 'ok' : 'bad', typeof EM_FIN !== 'undefined' && EM_FIN === APP.version ? 'Versión ' + APP.version + ' completa' : 'El código pegado está incompleto: vuelve a pegar el archivo entero', 'sistema');
  add('datos', 'Base de datos (Hojas)', p.SCHEMA_V === SCHEMA_V ? 'ok' : 'warn', p.SCHEMA_V === SCHEMA_V ? 'Al día' : 'Se pondrá al día con la próxima acción', 'sistema');
  if (!p.IA_KEY && !p.CLAUDE_KEY) add('ia', 'Inteligencia artificial (Google)', 'warn', 'Sin clave: Aurora y tu asistente están apagados', 'ia');
  else if (p.IA_ERR) add('ia', 'Inteligencia artificial (Google)', /límite/.test(p.IA_ERR) ? 'warn' : 'bad', p.IA_ERR, 'ia');
  else add('ia', 'Inteligencia artificial (Google)', 'ok', 'Funcionando' + (now < Number(p.IA_LITE_HASTA || 0) ? ' con el modelo ligero (límite del principal)' : ''), 'ia');
  const nB = Number(p['ASIS_N_' + day_()] || 0);
  add('brisa', 'Aurora (web y área)', !p.IA_KEY && !p.CLAUDE_KEY ? 'warn' : p.ASIS_ERR ? 'warn' : 'ok', !p.IA_KEY && !p.CLAUDE_KEY ? 'Apagada hasta poner la clave' : (p.ASIS_ERR ? 'Último fallo: ' + String(p.ASIS_ERR).slice(0, 120) : 'Activa') + ' · ' + nB + ' mensajes hoy', 'ia');
  try {
    const used = DriveApp.getStorageUsed(), lim = DriveApp.getStorageLimit(), pct = lim ? Math.round(100 * used / lim) : 0;
    add('drive', 'Google Drive', pct > 90 ? 'bad' : pct > 75 ? 'warn' : 'ok', pct + ' % ocupado (' + (used / 1073741824).toFixed(1) + ' de ' + (lim / 1073741824).toFixed(0) + ' GB)');
  } catch (e) { add('drive', 'Google Drive', 'bad', 'Sin acceso a Drive'); }
  try { add('calendar', 'Google Calendar', cal_() ? 'ok' : 'bad', cal_() ? 'Conectado: citas y seguimientos' : 'Sin acceso al calendario', 'agenda'); } catch (e) { add('calendar', 'Google Calendar', 'bad', 'Sin acceso al calendario', 'agenda'); }
  try { const q = MailApp.getRemainingDailyQuota(); add('correo', 'Correo (Gmail)', q < 10 ? 'bad' : q < 30 ? 'warn' : 'ok', 'Quedan ' + q + ' envíos hoy'); } catch (e) { add('correo', 'Correo (Gmail)', 'bad', 'Sin permiso para enviar correos'); }
  const bk = p.LAST_BACKUP ? (now - Date.parse(p.LAST_BACKUP)) / 36e5 : 999;
  add('copias', 'Copias de seguridad', bk <= 30 ? 'ok' : bk <= 54 ? 'warn' : 'bad', p.LAST_BACKUP ? 'Última: ' + Utilities.formatDate(new Date(p.LAST_BACKUP), APP.zona, 'dd/MM HH:mm') : 'Aún no se ha hecho ninguna', 'sistema');
  try {
    const have = {}; ScriptApp.getProjectTriggers().forEach(t => have[t.getHandlerFunction()] = 1);
    const need = [['copiaDiaria', 'copia nocturna'], ['archivarMensual', 'archivo mensual'], ['tareasPortal', 'avisos y recordatorios'], ['limpiarFotos', 'limpieza de fotos']];
    const miss = need.filter(n => !have[n[0]]).map(n => n[1]);
    add('tareas', 'Tareas automáticas', miss.length ? 'warn' : 'ok', miss.length ? 'Faltan: ' + miss.join(', ') + '. Ejecuta «instalarTareas» en Apps Script' : 'Todas en marcha');
  } catch (e) { add('tareas', 'Tareas automáticas', 'warn', 'No se han podido comprobar'); }
  return C;
}
/** Vuelve a crear las tareas automáticas que falten (ejecutar desde el editor si el panel lo pide). */
function instalarTareas() {
  const have = {}; ScriptApp.getProjectTriggers().forEach(t => have[t.getHandlerFunction()] = 1);
  if (!have.copiaDiaria) ScriptApp.newTrigger('copiaDiaria').timeBased().everyDays(1).atHour(3).inTimezone(APP.zona).create();
  if (!have.archivarMensual) ScriptApp.newTrigger('archivarMensual').timeBased().onMonthDay(1).atHour(4).inTimezone(APP.zona).create();
  if (!have.tareasPortal) ScriptApp.newTrigger('tareasPortal').timeBased().everyHours(1).create();
  if (!have.limpiarFotos) ScriptApp.newTrigger('limpiarFotos').timeBased().everyDays(1).atHour(4).create();
  console.log('Tareas automáticas revisadas. Ya puedes cerrar el editor.');
  return 'OK';
}

/* ---------- 2. Empresa: carpeta y reuniones ---------- */

const SUBCARPETAS = ['Reuniones', 'Propuestas', 'Publicidad y fotos', 'Contratos y documentos'];
function cliCarpeta_(d, u) {
  admin_(u);
  const f = locked_(() => clientFolder_(clean_(d.id, 40)));
  return {
    url: f.getUrl(),
    carpetas: SUBCARPETAS.map(n => {
      const sf = folderNamed_(f, n), L = [], it = sf.getFiles();
      while (it.hasNext() && L.length < 40) { const x = it.next(); L.push({ id: x.getId(), nombre: x.getName(), url: x.getUrl(), fecha: x.getLastUpdated().toISOString(), tipo: x.getMimeType() }); }
      L.sort((a, b) => b.fecha.localeCompare(a.fecha));
      return { nombre: n, url: sf.getUrl(), archivos: L };
    })
  };
}
function cliSubir_(d, u) {
  admin_(u);
  const n = SUBCARPETAS.indexOf(d.carpeta) >= 0 ? d.carpeta : SUBCARPETAS[3];
  const m = String(d.data || '').match(/^data:([\w.+\-\/]+);base64,(.+)$/);
  if (!m) fail_('Archivo no válido.');
  if (m[2].length > 14e6) fail_('El archivo es muy grande (máximo unos 10 MB).');
  const name = clean_(d.nombre, 120).replace(/[\\\/]/g, '-') || 'Documento';
  const f = folderNamed_(locked_(() => clientFolder_(clean_(d.id, 40))), n).createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name));
  return { id: f.getId(), url: f.getUrl() };
}
function reunionPdf_(c, r) {
  const fila = (t, x) => x ? '<div class="bx"><b>' + esc_(t) + '</b><br>' + esc_(x).replace(/\n/g, '<br>') + '</div>' : '';
  const html = docHtml_({ tipo: r.estado === 'Hecha' ? 'ACTA DE REUNIÓN' : 'REUNIÓN', numero: '', meta: [['Fecha', r.fecha.split('-').reverse().join('/') + (r.hora ? ' · ' + r.hora : '')], ['Asunto', r.titulo], ['Asistentes', r.con], ['Lugar', r.lugar]], para: { nombre: c.nombre, nif: c.nif, direccion: c.direccion, contacto: c.contacto }, cols: [], filas: [], bloques: [fila('Orden del día', r.orden), fila('Acta y acuerdos', r.acta), fila('Próximos pasos', r.pasos)] });
  return pdf_(html, 'Reunión ' + r.fecha + ' · ' + r.titulo);
}
function reunionSave_(d, u) {
  admin_(u);
  return locked_(() => {
    const c = read_('Clientes').find(x => x.id === d.cliente);
    if (!c) fail_('Cliente no encontrado.');
    c.crm = c.crm || {}; const L = c.crm.reuniones = c.crm.reuniones || [];
    let r = d.r && d.r.id ? L.find(x => x.id === d.r.id) : null;
    if (d.borrar) {
      if (r) { calFollow2_(r, null, c); trash_(r.archivo); L.splice(L.indexOf(r), 1); update_('Clientes', c); }
      return { reuniones: L };
    }
    const x = d.r || {};
    const fecha = dayOk_(x.fecha); if (!fecha) fail_('Pon la fecha de la reunión.');
    if (!r) { r = { id: 'r-' + uid_().slice(0, 8), creado: iso_() }; L.push(r); }
    const antes = r.estado;
    Object.assign(r, { fecha: fecha, hora: /^\d{2}:\d{2}$/.test(x.hora || '') ? x.hora : '', titulo: clean_(x.titulo, 120) || 'Reunión', con: clean_(x.con, 200), lugar: clean_(x.lugar, 160), orden: clean_(x.orden, 4000), acta: clean_(x.acta, 6000), pasos: clean_(x.pasos, 2000), estado: x.estado === 'Hecha' ? 'Hecha' : 'Prevista' });
    r.evento = calFollow2_(r, r.estado === 'Prevista' ? fecha : null, c);
    try {
      const folder = folderNamed_(clientFolder_(c.id), 'Reuniones');
      r.archivo = saveDoc_(folder, 'Reunión ' + r.fecha + ' · ' + r.titulo.replace(/[\\\/]/g, '-') + '.pdf', reunionPdf_(c, r), r.archivo).getId();
    } catch (e) { console.error(e); }
    if (r.estado === 'Hecha' && antes !== 'Hecha') {
      c.crm.notas = (c.crm.notas || []).concat([note_(u, 'Reunión «' + r.titulo + '»' + (r.acta ? ': ' + r.acta.slice(0, 600) : '') + (r.pasos ? '\nPróximos pasos: ' + r.pasos.slice(0, 400) : ''), 'Reunión')]);
    }
    L.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    update_('Clientes', c);
    return { reuniones: L, reunion: r };
  });
}
function calFollow2_(r, fecha, c) {
  const cal = cal_(); if (!cal) return r.evento || '';
  try {
    const ev = r.evento ? cal.getEventById(r.evento) : null;
    if (ev) ev.deleteEvent();
    if (!fecha) return '';
    const desc = 'Reunión con ' + c.nombre + (r.con ? ' (' + r.con + ')' : '') + (r.orden ? '\n\nOrden del día:\n' + r.orden : '') + '\n\nCreado desde EM Operaciones.';
    let n;
    if (r.hora) { const s = new Date(fecha + 'T' + r.hora + ':00'); n = cal.createEvent('Reunión · ' + c.nombre + ': ' + r.titulo, s, new Date(s.getTime() + 36e5), { description: desc, location: r.lugar || '' }); }
    else n = cal.createAllDayEvent('Reunión · ' + c.nombre + ': ' + r.titulo, new Date(fecha + 'T12:00:00Z'), { description: desc, location: r.lugar || '' });
    try { n.setColor(CalendarApp.EventColor.BLUE); } catch (e) {}
    return n.getId();
  } catch (e) { console.error(e); return ''; }
}
/** Prepara la reunión con IA: resumen del cliente, orden del día y propuestas para vender más. */
function reunionIa_(d, u) {
  admin_(u);
  const c = read_('Clientes').find(x => x.id === d.cliente);
  if (!c) fail_('Cliente no encontrado.');
  const y = day_().slice(0, 4);
  const servs = read_('Servicios').filter(s => s.cliente === c.id).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
  const facs = read_('Facturas').filter(f => f.cliente === c.id && f.estado !== 'Anulada');
  const ctx = {
    cliente: { nombre: c.nombre, tipo: c.tipo, contacto: c.contacto, ritmoDias: c.ritmo || '', colaborador: !!c.colab },
    servicios: { total: servs.length, ultimos: servs.slice(0, 15).map(s => ({ fecha: day_(s.creado), vehiculo: s.vehiculo, tipo: s.tipo, matricula: s.matricula })) },
    facturacion: { esteAno: r2_(facs.filter(f => String(f.fecha).slice(0, 4) === y).reduce((n, f) => n + (Number(f.imponible) || 0), 0)), anoAnterior: r2_(facs.filter(f => String(f.fecha).slice(0, 4) === String(Number(y) - 1)).reduce((n, f) => n + (Number(f.imponible) || 0), 0)), pendienteCobro: r2_(facs.reduce((n, f) => n + Math.max(0, (Number(f.total) || 0) - (f.cobros || []).reduce((t, x) => t + (Number(x.imp) || 0), 0)), 0)) },
    notas: ((c.crm || {}).notas || []).slice(-15).map(n => (n.at || '').slice(0, 10) + ' · ' + n.texto),
    reunionesAnteriores: ((c.crm || {}).reuniones || []).slice(0, 4).map(r => r.fecha + ' · ' + r.titulo + (r.acta ? ': ' + r.acta.slice(0, 300) : ''))
  };
  const sys = 'Eres el director comercial de Efecto Mariposa Clean & Care (limpieza móvil profesional de autocaravanas, campers, caravanas y vehículos de empresa en la Comunidad de Madrid; servicios: interior, exterior, ozono, tapicerías; bonos con descuento; programa de colaboradores con comisión). ' +
    'Preparas a Enrique, el dueño, para una reunión con un cliente. Sé concreto, práctico y en español de España. ' +
    'Devuelve SOLO JSON {"orden":"orden del día en 4-7 puntos con guiones","claves":"lo que tiene que saber del cliente en 3-5 guiones (historial, facturación, puntos sensibles)","propuestas":"2-4 propuestas para aumentar el servicio sin bajar precios (bono, frecuencia, extras, flota, colaborador)","preguntas":"3-5 preguntas para hacerle"}. ' +
    'No inventes datos que no estén en el JSON.';
  const r = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: 'Reunión: ' + clean_(d.titulo, 120) + '\n' + JSON.stringify(ctx) }] }], generationConfig: { temperature: 0.4, responseMimeType: 'application/json' } });
  if (!r) fail_('Pon la clave de Google en Inteligencia artificial.');
  if (r.code === 429) fail_(IA_LIMITE);
  if (r.code >= 300 || !r.text) fail_('Google no ha respondido. ' + (props_().getProperty('IA_ERR') || ''));
  const j = iaJson_(r.text) || { orden: r.text };
  const t = x => clean_(Array.isArray(x) ? x.map(v => '- ' + v).join('\n') : x, 2500);
  return { orden: t(j.orden), claves: t(j.claves), propuestas: t(j.propuestas), preguntas: t(j.preguntas) };
}

/* ---------- 2b. Marketing y redes ---------- */

function mktList_(d, u) {
  admin_(u);
  const desde = new Date(Date.now() - 45 * 864e5).toISOString();
  const pubs = read_('Publicaciones').sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const usados = Object.assign({}, typeof mktMarks_ === 'function' ? mktMarks_() : {}); pubs.forEach(p => { if (p.servicio) usados[p.servicio] = 1; });
  const fotos = read_('Fotos'), clients = read_('Clientes');
  const ideas = read_('Servicios').filter(s => s.cerrado && String(s.cerrado) >= desde && !usados[s.id]).map(s => {
    const fs = fotos.filter(f => f.servicio === s.id && !f.incidencia && f.archivo);
    const antes = fs.filter(f => f.tipo === 'Antes'), despues = fs.filter(f => f.tipo === 'Después');
    const c = clientById_(clients, s.cliente) || {};
    return { id: s.id, fecha: day_(s.cerrado), vehiculo: [s.vehiculo, s.marca, s.modelo].filter(Boolean).join(' · '), tipo: s.tipo, empresa: c.tipo === 'empresa' ? c.nombre : '', antes: antes.slice(0, 4).map(f => ({ id: f.id, tipo: f.tipo, visible: f.visible !== false })), despues: despues.slice(0, 4).map(f => ({ id: f.id, tipo: f.tipo, visible: f.visible !== false })) };
  }).filter(x => x.antes.length && x.despues.length).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 20);
  return {
    pubs: pubs.slice(0, 120).map(p => ({ id: p.id, fecha: dd_(p.fecha), red: p.red, texto: p.texto, servicio: p.servicio || '', fotos: p.fotos || [], estado: p.estado || 'Idea', publicada: p.publicada || '' })),
    ideas: ideas,
    objetivo: Number(props_().getProperty('MKT_OBJ') || 3)
  };
}
function mktSave_(d, u) {
  admin_(u);
  if (d.objetivo !== undefined) { props_().setProperty('MKT_OBJ', String(Math.max(1, Math.min(14, Number(d.objetivo) || 3)))); return mktList_(d, u); }
  return locked_(() => {
    const L = read_('Publicaciones'), x = d.p || {};
    let p = x.id ? L.find(y => y.id === x.id) : null;
    if (d.borrar) { if (p) delRow_('Publicaciones', p.id); return { ok: true }; }
    const nuevo = !p;
    if (!p) p = { id: 'pb-' + uid_().slice(0, 8), creado: iso_() };
    const est = ['Idea', 'Programada', 'Publicada'].indexOf(x.estado) >= 0 ? x.estado : 'Idea';
    Object.assign(p, { fecha: dayOk_(x.fecha) || day_(), red: ['Instagram', 'Facebook', 'TikTok', 'Google', 'WhatsApp', 'Otra'].indexOf(x.red) >= 0 ? x.red : 'Instagram', texto: clean_(x.texto, 3000), servicio: clean_(x.servicio, 40), fotos: (Array.isArray(x.fotos) ? x.fotos : []).slice(0, 10).map(v => clean_(v, 60)), estado: est, publicada: est === 'Publicada' ? (p.publicada || iso_()) : '' });
    if (nuevo) insert_('Publicaciones', p); else update_('Publicaciones', p);
    return { id: p.id };
  });
}
/** Texto para redes con IA a partir de un servicio (antes/después) o de un tema libre. */
function mktIa_(d, u) {
  admin_(u);
  let ctx = '';
  if (d.servicio) {
    const s = read_('Servicios').find(x => x.id === d.servicio);
    if (s) ctx = 'Servicio real terminado el ' + day_(s.cerrado) + ': ' + [s.vehiculo, s.marca, s.modelo].filter(Boolean).join(' ') + ' · ' + s.tipo + (s.extras && s.extras.length ? ' · extras: ' + s.extras.join(', ') : '') + '. Hay fotos de antes y después.';
  }
  const red = ['Instagram', 'Facebook', 'TikTok', 'Google', 'WhatsApp'].indexOf(d.red) >= 0 ? d.red : 'Instagram';
  const sys = 'Eres el community manager de Efecto Mariposa Clean & Care: limpieza profesional y móvil de autocaravanas, campers, caravanas y coches en la Comunidad de Madrid (base en San Martín de la Vega, también a domicilio y en el recinto de Alcalá). Web: efectomariposaclean.es. ' +
    'Escribe en español de España, cercano y profesional, sin exagerar ni prometer imposibles. Nunca pongas nombres de clientes, matrículas ni precios exactos. ' +
    'Termina con una llamada a la acción suave (pedir presupuesto en 1 minuto en la web o hablar con Aurora, nuestra asistente). ' +
    'Devuelve SOLO JSON {"texto":"publicación lista para pegar, con 2-4 emojis y saltos de línea","hashtags":"8-12 hashtags locales y del sector","idea_foto":"qué foto o vídeo poner (antes/después, detalle, reel)"}. Adapta el tono y la longitud a ' + red + '.';
  const r = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: (ctx || 'Tema: ' + clean_(d.tema, 400) || 'Consejo de mantenimiento de autocaravanas') + (d.tema && ctx ? '\nEnfoque: ' + clean_(d.tema, 300) : '') }] }], generationConfig: { temperature: 0.8, responseMimeType: 'application/json' } });
  if (!r) fail_('Pon la clave de Google en Inteligencia artificial.');
  if (r.code === 429) fail_(IA_LIMITE);
  if (r.code >= 300 || !r.text) fail_('Google no ha respondido. ' + (props_().getProperty('IA_ERR') || ''));
  const j = iaJson_(r.text) || { texto: r.text };
  return { texto: clean_(j.texto, 2500) + (j.hashtags ? '\n\n' + clean_(j.hashtags, 400) : ''), idea: clean_(j.idea_foto, 300) };
}
/** Fotos de un servicio en buena calidad para descargarlas y publicarlas. */
function mktFotos_(d, u) {
  admin_(u);
  const ids = (Array.isArray(d.ids) ? d.ids : []).slice(0, 8);
  const fs = read_('Fotos').filter(f => ids.indexOf(f.id) >= 0 && f.archivo);
  return fs.map(f => { try { const b = DriveApp.getFileById(f.archivo).getBlob(); return { id: f.id, tipo: f.tipo, name: f.tipo + '-' + f.id + '.jpg', data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) }; } catch (e) { return null; } }).filter(Boolean);
}

/* ---------- 3. Presupuesto en PDF y área más viva ---------- */

function presuPdf_(o) {
  const filas = o.lineas.map(l => [esc_(l.c), l.imp ? eurP_(l.imp) : 'Incluido']);
  const bruto = bruto_(o.lineas), total = r2_(o.total);
  const tot = [['Subtotal', eurP_(bruto)]];
  if (o.descuento && o.descuento.imp) tot.push([o.descuento.n + ' (−' + o.descuento.pct + ' %)', '−' + eurP_(o.descuento.imp)]);
  tot.push(['Total (IVA incluido)', eurP_(total), true], ['Base imponible', eurP_(total / 1.21)], ['IVA 21 %', eurP_(total - total / 1.21)]);
  const e = emisor_(), tels = ['614 065 526'].concat(String(e.telefono || '').split(/[\/,;·]+/).map(x => x.trim()).filter(x => x && x.replace(/\D/g, '') !== '614065526'));
  const pago = e.pago || 'Bizum o transferencia bancaria';
  const cond = '<div class="bx"><b>Condiciones</b><br>Precio con IVA incluido, válido durante 15 días. ' + (o.revisado ? 'Presupuesto revisado por Efecto Mariposa.' : 'Lo confirmamos al ver las fotos de tu vehículo: si algo no cuadra, te llamamos antes de nada.') +
    ' El descuento no se acumula con otras ofertas. Trabajamos con productos profesionales y personal propio.</div>' +
    '<div class="bx ok"><b>Cómo seguimos</b>' +
    '<table style="width:100%;border-collapse:collapse;margin-top:6px">' + [
      ['1', 'Aceptas el presupuesto', o.numero ? 'Desde tu área de clientes (Mis solicitudes · ' + esc_(o.numero) + ') o por WhatsApp.' : 'Pídelo en efectomariposaclean.es en 1 minuto o escríbenos por WhatsApp.'],
      ['2', 'Reserva: 50 % al aceptar', 'Con la señal del 50 % (' + eurP_(total / 2) + ') reservamos y coordinamos contigo el día y el lugar.'],
      ['3', 'Hacemos el servicio', 'Al terminar revisas el resultado y firmas la conformidad.'],
      ['4', 'Resto: 50 % al finalizar', 'Pagas el otro 50 % (' + eurP_(total - r2_(total / 2)) + ') al entregarte el vehículo.']
    ].map(x => '<tr><td style="width:22px;vertical-align:top;padding:4px 0"><b style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border:1px solid #1f7a55;border-radius:9px;color:#1f7a55;font-size:8.5px">' + x[0] + '</b></td><td style="padding:4px 0;font-size:9.5px"><b>' + x[1] + '.</b> ' + x[2] + '</td></tr>').join('') + '</table>' +
    '<div style="margin-top:6px;font-size:9px;color:#4d6470">Forma de pago: ' + esc_(pago) + '.</div></div>' +
    '<div class="bx wa" style="text-align:center"><b>¿Alguna duda?</b> Llámanos o escríbenos por WhatsApp: <b>' + tels.map(esc_).join('</b> · <b>') + '</b></div>';
  const html = docHtml_({ tipo: 'PRESUPUESTO', numero: o.numero || '', meta: [['Fecha', day_().split('-').reverse().join('/')], ['Válido hasta', day_(new Date(Date.now() + 15 * 864e5)).split('-').reverse().join('/')], ['Vehículo', o.vehiculo], ['Lugar', o.lugar]], para: { nombre: o.nombre || 'Presupuesto orientativo', contacto: o.contacto || '' }, cols: ['Concepto', 'Importe'], right: [1], filas: filas, totales: tot, bloques: [cond] });
  return pdfOut_('Presupuesto Efecto Mariposa' + (o.numero ? ' ' + o.numero : '') + '.pdf', pdf_(html, 'Presupuesto'));
}
/** Calculadora (web o área): PDF al momento con lo que ha marcado el cliente. */
function pQuotePdf_(d, u, req) {
  throttle_('qpdf:' + clean_(d.device, 64), 12);
  throttle_('qpdf:all', 300);
  let acc = null; try { acc = req && req.token ? csession_(req) : null; } catch (e) { acc = null; }
  const sel = Object.assign({}, d.sel || {});
  if (sel.ck !== undefined) { sel.cierre = cierreOk_(sel.ck); delete sel.ck; }
  const cid = acc ? accClient_(acc) : '';
  sel.habitual = !!cid;
  const p = precio_(sel);
  const sol = recalc_({ lineas: p.lineas, sel: sel, cliente: cid, manual: 0 }, acc);
  return presuPdf_({ lineas: p.lineas, descuento: sol.descuento, total: sol.total, vehiculo: sel.tipo === 'coche' ? (P_CARS[sel.v] || [''])[0] : P_NAMES[sel.v], lugar: P_PLACES[Number(sel.w)] || '', nombre: acc ? acc.nombre : clean_(d.nombre, 80), contacto: acc ? acc.email : '' });
}
/** Solicitud ya enviada (con número): PDF del presupuesto. */
function pSolPdf_(d) {
  const s = solByToken_(d.t);
  return presuPdf_({ numero: s.numero, lineas: s.lineas || [], descuento: s.descuento, total: s.total, vehiculo: [s.vehiculo, s.matricula].filter(Boolean).join(' · '), lugar: P_PLACES[Number(s.sel && s.sel.w)] || '', nombre: s.nombre, contacto: [s.telefono, s.email].filter(Boolean).join(' · '), revisado: !!s.revisado });
}
/** Área: antes/después de la última limpieza y aviso de «te toca». */
function cExtra_(d, u, req) {
  const a = csession_(req), cid = accClient_(a);
  if (!cid) return { ad: null, toca: null };
  const lim = new Date(Date.now() - RET_DIAS.particular * 864e5).toISOString();
  const s = read_('Servicios').filter(x => x.cliente === cid && x.cerrado && String(x.cerrado) >= lim).sort((x, y) => String(y.cerrado).localeCompare(String(x.cerrado)))[0];
  let ad = null;
  if (s) {
    const fs = read_('Fotos').filter(f => f.servicio === s.id && f.visible !== false && !f.incidencia);
    const pick = t => fs.find(f => f.tipo === t && (f.mini || f.archivo));
    const an = pick('Antes'), de = pick('Después');
    if (an && de) { const uri = f => dataUri_(f.mini || f.archivo); const A = uri(an), B = uri(de); if (A && B) ad = { fecha: day_(s.cerrado), vehiculo: [s.vehiculo, s.marca, s.modelo].filter(Boolean).join(' · '), tipo: s.tipo, antes: A, despues: B }; }
  }
  let toca = null;
  const c = clientById_(read_('Clientes'), cid);
  const rit = Number(c && c.ritmo) || 0;
  const ult = read_('Servicios').filter(x => x.cliente === cid && x.cerrado).map(x => day_(x.cerrado)).sort().pop();
  if (rit && ult) {
    const prox = day_(new Date(Date.parse(ult + 'T12:00:00Z') + rit * 864e5)), dias = Math.round((Date.parse(prox + 'T12:00:00Z') - Date.now()) / 864e5);
    const abierta = read_('Solicitudes').some(x => (x.cuenta === a.id || x.cliente === cid) && ['Recibida', 'Presupuesto revisado', 'Aceptada', 'Programada'].indexOf(x.estado) >= 0);
    if (dias <= 21 && !abierta) toca = { dias: dias, fecha: prox, ultima: ult };
  }
  return { ad: ad, toca: toca };
}

/* ---------- 4. Informe semanal de Aurora ---------- */

function brisaInforme_(d, u) {
  admin_(u);
  if (d && d.generar) return informeBrisa_(true);
  return jprop_('ASIS_INFORME', null);
}
function informeBrisa_(force) {
  const now = Date.now(), desde = new Date(now - 7 * 864e5).toISOString();
  const L = read_('Asistente').filter(x => String(x.fecha) >= desde && !/^prueba/.test(String(x.sesion || '')));
  const base = { fecha: iso_(), n: L.length, conversaciones: Object.keys(L.reduce((o, x) => { o[x.sesion] = 1; return o; }, {})).length };
  if (L.length < 3) { const o = Object.assign(base, { resumen: 'Esta semana casi no ha habido conversaciones con Aurora: todavía no hay suficiente para sacar conclusiones.', temas: [], perdidas: [], normas: [], ideas: [] }); props_().setProperty('ASIS_INFORME', JSON.stringify(o)); return o; }
  const txt = L.slice(-120).map(x => '[' + String(x.fecha).slice(0, 10) + ' · ' + (x.accion || '-') + '] P: ' + clean_(x.pregunta, 220) + ' | R: ' + clean_(x.respuesta, 260)).join('\n');
  const sys = 'Eres el jefe de ventas de Efecto Mariposa Clean & Care y revisas las conversaciones de la semana de Aurora, la asistente comercial de la web. ' +
    'Normas actuales que le ha puesto Enrique: ' + (props_().getProperty('ASIS_EXTRA') || '(ninguna)') + '. ' +
    'Devuelve SOLO JSON {"resumen":"2-3 frases para Enrique","temas":[{"tema":"...","n":0}],"perdidas":["momentos en que se pudo perder una venta y por qué"],"normas":["norma nueva y concreta para Aurora, en imperativo, máximo 25 palabras"],"ideas":["mejora para la web, precios o servicios que piden los clientes"]}. ' +
    'Máximo 5 temas, 4 pérdidas, 5 normas y 4 ideas. No repitas normas que ya existen. En español de España.';
  const r = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: txt }] }], generationConfig: { temperature: 0.3, responseMimeType: 'application/json' } });
  if (!r || r.code >= 300 || !r.text) { if (force) fail_(r && r.code === 429 ? IA_LIMITE : 'Google no ha respondido. ' + (props_().getProperty('IA_ERR') || '')); return null; }
  const j = iaJson_(r.text) || {};
  const arr = (x, n, m) => (Array.isArray(x) ? x : []).slice(0, n).map(v => clean_(typeof v === 'string' ? v : (v && v.tema) || '', m)).filter(Boolean);
  const o = Object.assign(base, { resumen: clean_(j.resumen, 600), temas: (Array.isArray(j.temas) ? j.temas : []).slice(0, 5).map(t => ({ tema: clean_(t && t.tema || t, 80), n: Number(t && t.n) || 0 })), perdidas: arr(j.perdidas, 4, 240), normas: arr(j.normas, 5, 200), ideas: arr(j.ideas, 4, 240) });
  props_().setProperty('ASIS_INFORME', JSON.stringify(o));
  return o;
}
/** Se llama cada hora desde tareasPortal: el lunes a partir de las 9 genera el informe y te lo manda. */
function tareasMejoras_() {
  const now = new Date(), dow = Number(Utilities.formatDate(now, APP.zona, 'u')), h = Number(Utilities.formatDate(now, APP.zona, 'H'));
  const k = 'ASIS_INF_' + Utilities.formatDate(now, APP.zona, 'YYYY-ww');
  if (dow !== 1 || h < 9 || props_().getProperty(k) || !iaOn_()) return;
  props_().setProperty(k, '1');
  const o = informeBrisa_(false);
  if (!o || !o.n) return;
  pmail_(ownerMail_(), 'Informe semanal de ' + asisNombre_() + ': ' + o.n + ' preguntas', 'Lo que han preguntado los clientes esta semana',
    [o.resumen].concat(o.normas.length ? ['<b>Normas que te propongo para ' + esc_(asisNombre_()) + ':</b><br>' + o.normas.map(x => '• ' + esc_(x)).join('<br>')] : []).concat(o.ideas.length ? ['<b>Ideas:</b><br>' + o.ideas.map(x => '• ' + esc_(x)).join('<br>')] : []),
    'Revisarlas en la app', APP.appUrl + '#/ia');
}

Object.assign(PORTAL_OPEN, { pQuotePdf: 1, pSolPdf: 1, cExtra: 1 });
Object.assign(PORTAL_ACTIONS, {
  dirPanel: dirPanel_, cliCarpeta: cliCarpeta_, cliSubir: cliSubir_, reunionSave: reunionSave_, reunionIa: reunionIa_,
  mktList: mktList_, mktSave: mktSave_, mktIa: mktIa_, mktFotos: mktFotos_,
  pQuotePdf: pQuotePdf_, pSolPdf: pSolPdf_, cExtra: cExtra_, brisaInforme: brisaInforme_
});

