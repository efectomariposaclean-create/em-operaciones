/* ================================================================== */
/* v4.15 · Equipo (ficha, tareas, documentos, permisos), empresas que  */
/* se dan de alta solas, marketing con gráficas y revisión, agenda     */
/* limpia con pendientes y asistente de dirección en cualquier página  */
/* ================================================================== */

const EQ_ROLES = ['Dueño', 'Socio', 'Administración', 'Empleado'];
const EQ_CARPETAS = ['Contratos', 'Nóminas', 'Carné y DNI', 'Otros'];

/* ---------- Equipo ---------- */
function eqFolder_(w) {
  const root = folderNamed_(DriveApp.getFolderById(props_().getProperty('ROOT')), 'Equipo');
  return folderNamed_(root, String(w.nombre || w.id).replace(/[\\\/]/g, '-') + ' · ' + w.id);
}
function horasDe2_(uid, desde, hasta) {
  let ms = 0, dias = 0;
  read_('Jornadas').filter(j => j.usuario === uid && j.dia >= desde && j.dia <= hasta && j.inicio).forEach(j => {
    const fin = j.fin ? Date.parse(j.fin) : Date.now();
    let t = fin - Date.parse(j.inicio);
    (j.descansos || []).forEach(b => { if (b.start && b.end) t -= Date.parse(b.end) - Date.parse(b.start); });
    ms += Math.max(0, t); dias++;
  });
  return { horas: Math.round(ms / 36e5 * 10) / 10, dias: dias };
}
/** Ficha de una persona: datos, horas, tareas y permisos (los documentos se cargan aparte). */
function equipoFicha_(d, u) {
  admin_(u);
  const w = read_('Usuarios').find(x => x.id === d.id);
  if (!w) fail_('Persona no encontrada.');
  const hoy = day_(), lunes = shift_(hoy, -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7)), mes = hoy.slice(0, 8) + '01';
  const ant = (() => { const x = new Date(mes + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() - 1); return x.toISOString().slice(0, 10); })();
  const sem = horasDe2_(w.id, lunes, hoy), m = horasDe2_(w.id, mes, hoy), ma = horasDe2_(w.id, ant, shift_(mes, -1));
  const abierta = read_('Jornadas').some(j => j.usuario === w.id && !j.fin && j.inicio);
  const T = read_('Tareas').filter(t => t.para === w.id).sort((a, b) => String(a.estado === 'Hecha').localeCompare(String(b.estado === 'Hecha')) || String(a.fecha || '9').localeCompare(String(b.fecha || '9')));
  return {
    id: w.id, nombre: w.nombre, rol: w.rol, eqRol: w.eqRol || (w.rol === 'admin' ? 'Dueño' : w.rol === 'cliente' ? '' : 'Empleado'), telefono: w.telefono || '', email: w.email || '', carnet: w.carnet || '', perm: w.perm || {}, horasContrato: Number(w.horas) || 0,
    horas: { semana: sem.horas, mes: m.horas, mesAnterior: ma.horas, diasMes: m.dias, trabajandoAhora: abierta },
    tareas: T.slice(0, 60)
  };
}
function userExtra_(d, u) {
  admin_(u);
  return locked_(() => {
    const w = read_('Usuarios').find(x => x.id === d.id);
    if (!w) fail_('Persona no encontrada.');
    if (d.eqRol !== undefined) w.eqRol = EQ_ROLES.indexOf(d.eqRol) >= 0 ? d.eqRol : '';
    if (d.carnet !== undefined) w.carnet = dayOk_(d.carnet) || '';
    if (d.telefono !== undefined) w.telefono = clean_(d.telefono, 30);
    if (d.email !== undefined) { const e = clean_(d.email, 120).toLowerCase(); if (e && !mailOk_(e)) fail_('Correo no válido.'); w.email = e; }
    if (d.perm) w.perm = { corregir: !!d.perm.corregir, tareas: d.perm.tareas !== false };
    update_('Usuarios', w);
    return equipoFicha_(d, u);
  });
}
function equipoDocs_(d, u) {
  admin_(u);
  const w = read_('Usuarios').find(x => x.id === d.id);
  if (!w) fail_('Persona no encontrada.');
  const f = locked_(() => eqFolder_(w));
  return { url: f.getUrl(), carpetas: EQ_CARPETAS.map(n => { const sf = folderNamed_(f, n), L = [], it = sf.getFiles(); while (it.hasNext() && L.length < 40) { const x = it.next(); L.push({ id: x.getId(), nombre: x.getName(), url: x.getUrl(), fecha: x.getLastUpdated().toISOString() }); } L.sort((a, b) => b.fecha.localeCompare(a.fecha)); return { nombre: n, url: sf.getUrl(), archivos: L }; }) };
}
function equipoSubir_(d, u) {
  admin_(u);
  const w = read_('Usuarios').find(x => x.id === d.id);
  if (!w) fail_('Persona no encontrada.');
  const n = EQ_CARPETAS.indexOf(d.carpeta) >= 0 ? d.carpeta : 'Otros';
  const m = String(d.data || '').match(/^data:([\w.+\-\/]+);base64,(.+)$/);
  if (!m) fail_('Archivo no válido.');
  if (m[2].length > 14e6) fail_('El archivo es muy grande (máximo unos 10 MB).');
  const f = folderNamed_(locked_(() => eqFolder_(w)), n).createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], clean_(d.nombre, 120).replace(/[\\\/]/g, '-') || 'Documento'));
  return { id: f.getId() };
}
/** Cada persona ve sus propios contratos, nóminas y carné (solo lectura). */
function misDocs_(d, u) {
  if (u.rol === 'cliente') fail_('Sin permiso.');
  const f = locked_(() => eqFolder_(u));
  return EQ_CARPETAS.map(n => { const sf = folderNamed_(f, n), L = [], it = sf.getFiles(); while (it.hasNext() && L.length < 40) { const x = it.next(); L.push({ id: x.getId(), nombre: x.getName(), fecha: x.getLastUpdated().toISOString() }); } L.sort((a, b) => b.fecha.localeCompare(a.fecha)); return { nombre: n, archivos: L }; });
}
function misDocGet_(d, u) {
  if (u.rol === 'cliente') fail_('Sin permiso.');
  const f = eqFolder_(u), id = clean_(d.id, 80);
  const ok = EQ_CARPETAS.some(n => { const it = folderNamed_(f, n).getFiles(); while (it.hasNext()) if (it.next().getId() === id) return true; return false; });
  if (!ok) fail_('Documento no encontrado.');
  const b = DriveApp.getFileById(id).getBlob();
  if (b.getBytes().length > 15e6) fail_('El documento es muy grande para descargarlo aquí.');
  return { name: b.getName(), data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* ---------- Tareas ---------- */
function tareasList_(d, u) {
  if (u.rol === 'cliente') fail_('Sin permiso.');
  const L = read_('Tareas'), users = read_('Usuarios');
  const nom = id => (users.find(x => x.id === id) || {}).nombre || '';
  const out = (u.rol === 'admin' && d.todas ? L : L.filter(t => t.para === u.id)).filter(t => t.estado !== 'Hecha' || (t.hecha && Date.now() - Date.parse(t.hecha) < 7 * 864e5));
  return out.sort((a, b) => String(a.estado === 'Hecha').localeCompare(String(b.estado === 'Hecha')) || String(a.fecha || '9').localeCompare(String(b.fecha || '9'))).slice(0, 100).map(t => Object.assign({}, t, { paraNombre: nom(t.para), porNombre: nom(t.por) }));
}
function tareaSave_(d, u) {
  if (u.rol === 'cliente') fail_('Sin permiso.');
  return locked_(() => {
    const L = read_('Tareas'), x = d.t || {};
    let t = x.id ? L.find(y => y.id === x.id) : null;
    if (u.rol !== 'admin') {   // el equipo solo marca sus tareas como hechas (o las reabre)
      if (!t || t.para !== u.id) fail_('Sin permiso.');
      t.estado = x.estado === 'Hecha' ? 'Hecha' : 'Pendiente'; t.hecha = t.estado === 'Hecha' ? iso_() : '';
      update_('Tareas', t);
      if (t.estado === 'Hecha' && t.por && t.por !== u.id) { const a = read_('Usuarios').find(y => y.id === t.por); if (a && a.email) pmail_(a.email, '✓ ' + u.nombre + ' ha hecho: ' + t.titulo, 'Tarea hecha', ['<b>' + esc_(u.nombre) + '</b> ha marcado como hecha la tarea <b>' + esc_(t.titulo) + '</b>.'], 'Abrir la app', APP.appUrl + '#/equipo'); }
      return { ok: true };
    }
    if (d.borrar) { if (t) delRow_('Tareas', t.id); return { ok: true }; }
    if (t && x.titulo === undefined && x.estado) { t.estado = x.estado === 'Hecha' ? 'Hecha' : 'Pendiente'; t.hecha = t.estado === 'Hecha' ? (t.hecha || iso_()) : ''; update_('Tareas', t); return { ok: true }; }
    const para = read_('Usuarios').find(y => y.id === x.para && !y.baja && y.rol !== 'cliente');
    if (!para) fail_('Elige para quién es la tarea.');
    const titulo = clean_(x.titulo, 160); if (!titulo) fail_('Escribe la tarea.');
    const nuevo = !t;
    if (!t) t = { id: 'tk-' + uid_().slice(0, 8), creado: iso_(), por: u.id, estado: 'Pendiente', hecha: '' };
    Object.assign(t, { para: para.id, titulo: titulo, detalle: clean_(x.detalle, 1500), fecha: dayOk_(x.fecha) || '', servicio: clean_(x.servicio, 40), cliente: clean_(x.cliente, 40), tipo: ['Limpieza', 'Llamada', 'Recado', 'Otra'].indexOf(x.tipo) >= 0 ? x.tipo : 'Otra' });
    if (x.estado) { t.estado = x.estado === 'Hecha' ? 'Hecha' : 'Pendiente'; t.hecha = t.estado === 'Hecha' ? (t.hecha || iso_()) : ''; }
    if (nuevo) insert_('Tareas', t); else update_('Tareas', t);
    if (nuevo && para.id !== u.id && para.email) pmail_(para.email, 'Nueva tarea: ' + titulo, 'Tienes una tarea nueva', ['<b>' + esc_(titulo) + '</b>' + (t.fecha ? ' · para el ' + t.fecha.split('-').reverse().join('/') : ''), t.detalle ? esc_(t.detalle).replace(/\n/g, '<br>') : ''].filter(Boolean), 'Abrir la app', APP.appUrl + '#/inicio');
    return { ok: true, id: t.id };
  });
}

/* ---------- Empresas que se dan de alta solas ---------- */
function cuentaEnlazar_(d, u) {
  admin_(u);
  return locked_(() => {
    const a = read_('Cuentas').find(x => x.id === d.id);
    if (!a) fail_('Cuenta no encontrada.');
    if (d.rechazar) { a.enlazar = false; update_('Cuentas', a); return { ok: true }; }
    let c = d.cliente ? read_('Clientes').find(x => x.id === d.cliente) : null;
    if (!c) {
      c = { id: 'c-' + uid_().slice(0, 8), nombre: a.empresaNombre || a.nombre, tipo: 'empresa', protocolo: 'general', tipos: TIPOS_GENERAL, contacto: a.nombre, telefono: a.telefono || '', email: a.email, revisor: '', carpeta: '', activo: true, creado: iso_(), avisos: true, nif: a.cif || '', direccion: '', ritmo: '', ultimo: '', crm: { notas: [] }, tarifa: {} };
      insert_('Clientes', c);
    }
    const w = { id: 'u-' + uid_().slice(0, 8), nombre: a.nombre, rol: 'cliente', pin: '', acceso: [c.id], horas: 0, activo: true, tokenV: 1, empresa: c.nombre, creado: iso_(), email: a.email, telefono: a.telefono || '', baja: '', permiso: 'responsable' };
    insert_('Usuarios', w);
    a.tipo = 'empresa'; a.cliente = c.id; a.usuario = w.id; a.rol = 'responsable'; a.enlazar = false;
    update_('Cuentas', a);
    pmail_(a.email, 'Ya tienes acceso a ' + c.nombre, 'Vuestro portal de empresa está listo', ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', 'Hemos enlazado tu cuenta con <b>' + esc_(c.nombre) + '</b>. Desde tu área verás vuestros vehículos en directo, fotos, incidencias, albaranes y facturas.'], 'Entrar en mi área', clientUrl_() + '#area');
    return { ok: true, cliente: c.id };
  });
}

/* ---------- Marketing: fotos a la carpeta, descartes, gráficas y revisión ---------- */
function mktMarks_() { return jprop_('MKT_IDEAS', {}); }
function mktIdea_(d, u) {
  admin_(u);
  const sid = clean_(d.servicio, 40), M = mktMarks_();
  if (d.accion === 'descartar') { M[sid] = 'd'; props_().setProperty('MKT_IDEAS', JSON.stringify(mktPrune_(M))); return { ok: true }; }
  if (d.accion === 'recuperar') { delete M[sid]; props_().setProperty('MKT_IDEAS', JSON.stringify(M)); return { ok: true }; }
  const s = read_('Servicios').find(x => x.id === sid);
  if (!s) fail_('Servicio no encontrado.');
  const ids = (Array.isArray(d.ids) ? d.ids : []).slice(0, 20);
  const fs = read_('Fotos').filter(f => f.servicio === sid && f.archivo && (!ids.length || ids.indexOf(f.id) >= 0));
  if (!fs.length) fail_('No hay fotos para guardar (se guardan 30 días tras el servicio).');
  const root = folderNamed_(folderNamed_(DriveApp.getFolderById(props_().getProperty('ROOT')), 'Marketing'), 'Antes y después');
  const name = day_(s.cerrado || s.creado) + ' · ' + [s.vehiculo, s.marca, s.modelo].filter(Boolean).join(' ') + ' · ' + (s.tipo || '');
  const dest = folderNamed_(root, name.replace(/[\\\/]/g, '-'));
  let n = 0;
  fs.forEach(f => { try { DriveApp.getFileById(f.archivo).makeCopy((f.tipo || 'Foto') + ' · ' + f.id + '.jpg', dest); n++; } catch (e) { console.error(e); } });
  M[sid] = 'g'; props_().setProperty('MKT_IDEAS', JSON.stringify(mktPrune_(M)));
  return { ok: true, n: n, url: dest.getUrl(), carpeta: root.getUrl() };
}
function mktPrune_(M) { const k = Object.keys(M); if (k.length > 400) k.slice(0, k.length - 400).forEach(x => delete M[x]); return M; }
/** Datos para las gráficas de Marketing. */
function mktStats_(d, u) {
  admin_(u);
  const hoy = day_(), lunes = shift_(hoy, -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const pubs = read_('Publicaciones').filter(p => p.estado === 'Publicada');
  const semanas = []; for (let i = 7; i >= 0; i--) { const a = shift_(lunes, -7 * i), b = shift_(a, 6); semanas.push({ desde: a, n: pubs.filter(p => dd_(p.fecha) >= a && dd_(p.fecha) <= b).length }); }
  const redes = {}; pubs.filter(p => dd_(p.fecha) >= shift_(hoy, -90)).forEach(p => redes[p.red] = (redes[p.red] || 0) + 1);
  const d90 = new Date(Date.now() - 90 * 864e5).toISOString();
  const sols = read_('Solicitudes').filter(s => String(s.fecha) >= d90);
  const canal = t => { t = String(t || ''); const m = t.match(/Nos conoci[oó] por:\s*([^·(]+)/i); if (m) return m[1].trim(); if (/Invitado por/.test(t)) return 'Invitación de cliente'; if (/Colaborador/i.test(t)) return 'Colaborador'; const c = (t.match(/Canal:\s*([A-Z0-9_-]+)/i) || [])[1]; return c ? ({ WEB: 'Web', APP: 'App', IG: 'Instagram', INSTAGRAM: 'Instagram', GOOGLE: 'Google', QR: 'QR', WA: 'WhatsApp' }[c.toUpperCase()] || c) : 'Web'; };
  const proc = {}; sols.forEach(s => { const k = canal(s.procedencia); const o = proc[k] || (proc[k] = { canal: k, solicitudes: 0, contratadas: 0, importe: 0 }); o.solicitudes++; if (['Aceptada', 'Programada', 'Hecha'].indexOf(s.estado) >= 0) { o.contratadas++; o.importe += Number(s.total) || 0; } });
  const ofertas = read_('Ofertas').slice(-6).reverse().map(o => ({ titulo: o.titulo, pct: Number(o.pct) || 0, enviada: o.enviada || '', n: Number(o.n) || 0, activa: o.activa !== false && (!o.hasta || dd_(o.hasta) >= hoy) }));
  const accs = read_('Cuentas').filter(a => a.activo !== false);
  const M = mktMarks_();
  return {
    semanas: semanas, redes: redes, procedencia: Object.keys(proc).map(k => proc[k]).sort((a, b) => b.solicitudes - a.solicitudes),
    ofertas: ofertas, suscritos: accs.filter(a => a.ofertas).length, cuentas: accs.length,
    fotosGuardadas: Object.keys(M).filter(k => M[k] === 'g').length, objetivo: Number(props_().getProperty('MKT_OBJ') || 3),
    revision: jprop_('MKT_REV', null)
  };
}
/** Revisión de cómo va el marketing, solo cuando Enrique pulsa el botón. */
function mktRevision_(d, u) {
  admin_(u);
  const st = mktStats_(d, u);
  const pubs = read_('Publicaciones').slice(-30).map(p => ({ fecha: dd_(p.fecha), red: p.red, estado: p.estado, texto: clean_(p.texto, 160) }));
  const sys = 'Eres el director de marketing de Efecto Mariposa Clean & Care (limpieza móvil de autocaravanas, campers, caravanas y coches en la Comunidad de Madrid; negocio pequeño y familiar; web con presupuesto en 1 minuto y asistente Brisa; programa Invita y gana y colaboradores). ' +
    'Revisa los datos y di a Enrique, con franqueza y en español de España, cómo va su marketing. Devuelve SOLO JSON {"nota":0-10,"titular":"una frase","bien":["2-4 cosas que van bien"],"mejorar":["2-4 cosas a mejorar con datos"],"acciones":["3-5 acciones concretas para las próximas 2 semanas, con red y día si aplica"]}. ' +
    'No inventes cifras: usa solo las del JSON. Si faltan datos, dilo y propone cómo medirlos.';
  const r = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: JSON.stringify({ hoy: day_(), estadisticas: Object.assign({}, st, { revision: undefined }), ultimasPublicaciones: pubs }) }] }], generationConfig: { temperature: 0.3, responseMimeType: 'application/json' } });
  if (!r) fail_('Pon la clave de Google en Inteligencia artificial.');
  if (r.code === 429) fail_(IA_LIMITE);
  if (r.code >= 300 || !r.text) fail_('Google no ha respondido. ' + (props_().getProperty('IA_ERR') || ''));
  const j = iaJson_(r.text) || {};
  const arr = (x, n) => (Array.isArray(x) ? x : []).slice(0, n).map(v => clean_(v, 300)).filter(Boolean);
  const o = { fecha: iso_(), nota: Math.max(0, Math.min(10, Number(j.nota) || 0)), titular: clean_(j.titular, 240), bien: arr(j.bien, 4), mejorar: arr(j.mejorar, 4), acciones: arr(j.acciones, 5) };
  if (!o.titular && !o.bien.length && !o.acciones.length) fail_('La IA no ha devuelto una revisión clara. Pulsa otra vez en un momento.');
  props_().setProperty('MKT_REV', JSON.stringify(o));
  return o;
}

/* ---------- Agenda: pendientes (llamadas, correos, seguimientos y tareas) ---------- */
function agendaPendientes_(d, u) {
  admin_(u);
  const hoy = day_(), hasta = shift_(hoy, 14), L = [];
  read_('Contactos').filter(c => c.proxFecha && dd_(c.proxFecha) <= hasta && ['Archivado', 'Convertido', 'Perdido', 'Ganado'].indexOf(c.fase) < 0 && !c.cliente).forEach(c => L.push({ kind: 'contacto', id: c.id, nombre: c.nombre, accion: c.proxAccion || 'Seguimiento', fecha: dd_(c.proxFecha), tel: c.telefono || '', fase: c.fase }));
  read_('Clientes').filter(c => c.activo !== false && c.crm && c.crm.proxFecha && dd_(c.crm.proxFecha) <= hasta).forEach(c => L.push({ kind: 'cliente', id: c.id, nombre: c.nombre, accion: c.crm.proxAccion || 'Seguimiento', fecha: dd_(c.crm.proxFecha), tel: c.telefono || '' }));
  read_('Tareas').filter(t => t.estado !== 'Hecha' && (t.para === u.id || t.por === u.id)).forEach(t => { const w = read_('Usuarios').find(x => x.id === t.para) || {}; L.push({ kind: 'tarea', id: t.id, nombre: t.para === u.id ? 'Tú' : w.nombre, accion: t.titulo, fecha: t.fecha || '', tipo: t.tipo }); });
  L.sort((a, b) => String(a.fecha || '9').localeCompare(String(b.fecha || '9')));
  return { hoy: hoy, items: L.slice(0, 250) };
}

/* ---------- Asistente de dirección: contexto extra y normas ---------- */
function dirExtra_(pagina) {
  const hoy = day_(), mes = hoy.slice(0, 7), num = x => Math.round((Number(x) || 0) * 100) / 100;
  const mov = read_('Contabilidad').filter(m => m.tipo !== 'Anulado' && String(m.fecha).slice(0, 7) === mes);
  const g = mov.filter(m => m.tipo === 'Gasto');
  const vistos = {}, dup = [];
  mov.forEach(m => { const k = [String(m.fecha).slice(0, 10), num(m.total), String(m.proveedor || m.concepto).toLowerCase().slice(0, 20)].join('|'); if (vistos[k]) dup.push(m.concepto + ' ' + num(m.total) + ' € (' + String(m.fecha).slice(0, 10) + ')'); vistos[k] = 1; });
  const conta = {
    mes: mes, movimientos: mov.length, gastos: g.length,
    gastosSinJustificante: g.filter(m => !m.justificante).map(m => (m.concepto || m.proveedor) + ' ' + num(m.total) + ' €').slice(0, 15),
    gastosSinCategoria: g.filter(m => !m.categoria || m.categoria === 'Otros').map(m => (m.concepto || m.proveedor) + ' ' + num(m.total) + ' €').slice(0, 15),
    posiblesDuplicados: dup.slice(0, 10),
    ivaSoportadoMes: num(g.reduce((t, m) => t + (Number(m.iva) || 0), 0)),
    ingresosApuntados: num(mov.filter(m => m.tipo === 'Ingreso').reduce((t, m) => t + (Number(m.total) || 0), 0)),
    facturadoMes: num(read_('Facturas').filter(f => f.estado !== 'Anulada' && String(f.fecha).slice(0, 7) === mes).reduce((t, f) => t + (Number(f.total) || 0), 0)),
    revisadoMes: !!props_().getProperty('ACC_REV_' + mes)
  };
  const inc = read_('Incidencias').filter(i => !i.resuelta).slice(-20).map(i => ({ tipo: i.tipo, texto: clean_(i.texto, 140), fecha: String(i.fecha).slice(0, 10), bloqueante: !!i.bloqueante }));
  const users = read_('Usuarios').filter(w => !w.baja && w.rol !== 'cliente');
  const lunes = shift_(hoy, -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const equipo = users.map(w => ({ nombre: w.nombre, rol: w.eqRol || w.rol, horasSemana: horasDe2_(w.id, lunes, hoy).horas, tareasPendientes: read_('Tareas').filter(t => t.para === w.id && t.estado !== 'Hecha').length }));
  let stock = [];
  try { stock = read_('Articulos').filter(a => typeof low_ === 'function' ? low_(a) : (a.minimo !== '' && a.minimo != null && Number(a.cantidad) <= Number(a.minimo))).map(a => a.nombre).slice(0, 15); } catch (e) {}
  const pend = read_('Cuentas').filter(a => a.enlazar).map(a => (a.empresaNombre || a.nombre) + ' · ' + a.email);
  return { paginaActual: clean_(pagina, 40) || '', contabilidadDelMes: conta, incidenciasAbiertas: inc, equipo: equipo, stockBajo: stock, empresasPendientesDeEnlazar: pend, normasDeEnrique: props_().getProperty('DIR_NORMAS') || '' };
}
function dirNorma_(d, u) {
  admin_(u);
  const t = clean_(d.texto, 400); if (!t) fail_('Escribe la norma.');
  const cur = props_().getProperty('DIR_NORMAS') || '';
  const nuevo = (cur ? cur + '\n' : '') + '- ' + t;
  if (nuevo.length > 4000) fail_('Ya hay muchas normas: borra alguna en Inteligencia artificial.');
  props_().setProperty('DIR_NORMAS', nuevo);
  return { normas: nuevo };
}

Object.assign(PORTAL_ACTIONS, {
  equipoFicha: equipoFicha_, userExtra: userExtra_, equipoDocs: equipoDocs_, equipoSubir: equipoSubir_, misDocs: misDocs_, misDocGet: misDocGet_,
  tareasList: tareasList_, tareaSave: tareaSave_, cuentaEnlazar: cuentaEnlazar_,
  mktIdea: mktIdea_, mktStats: mktStats_, mktRevision: mktRevision_, agendaPendientes: agendaPendientes_, dirNorma: dirNorma_
});

var EM_FIN = '4.15.0';
