/* ================================================================== */
/* v4.13 · Línea de trabajo automática                                 */
/* Reserva online con huecos → señal del 50 % (factura de anticipo) →  */
/* servicio → factura final al entregar → reseña. Márgenes y agenda.   */
/* ================================================================== */

const RES_DEF = {
  horario: { 1: [9, 18], 2: [9, 18], 3: [9, 18], 4: [9, 18], 5: [9, 18], 6: [9, 14], 0: null },
  eurHora: 55, minHoras: 2, maxHoras: 9, margenMin: 30, antelacionH: 24, retencionH: 24, dias: 45,
  bloqueados: [], autoFactura: true, resenaUrl: '', costeHora: 0, activa: true
};
function resCfg_() { const c = Object.assign({}, RES_DEF, jprop_('RESERVAS', {})); c.horario = Object.assign({}, RES_DEF.horario, c.horario || {}); return c; }
function resCfgSave_(d, u) {
  admin_(u);
  const c = resCfg_(), x = d.cfg || {};
  if (x.horario) { const h = {}; [0, 1, 2, 3, 4, 5, 6].forEach(k => { const v = x.horario[k]; h[k] = Array.isArray(v) && v.length === 2 && Number(v[1]) > Number(v[0]) ? [Math.max(5, Math.min(23, Number(v[0]))), Math.max(6, Math.min(24, Number(v[1])))] : null; }); c.horario = h; }
  ['eurHora', 'minHoras', 'maxHoras', 'margenMin', 'costeHora'].forEach(k => { if (x[k] !== undefined && x[k] !== '') c[k] = Math.max(0, Number(x[k]) || 0); });
  if (x.bloqueados) c.bloqueados = (Array.isArray(x.bloqueados) ? x.bloqueados : []).map(dayOk_).filter(Boolean).filter(v => v >= day_()).sort().slice(0, 120);
  if (x.autoFactura !== undefined) c.autoFactura = !!x.autoFactura;
  if (x.activa !== undefined) c.activa = !!x.activa;
  if (x.resenaUrl !== undefined) { const r = clean_(x.resenaUrl, 300); if (r && !/^https:\/\//.test(r)) fail_('El enlace de reseñas debe empezar por https://'); c.resenaUrl = r; }
  if (!(c.maxHoras >= c.minHoras)) fail_('La duración máxima debe ser mayor que la mínima.');
  props_().setProperty('RESERVAS', JSON.stringify(c));
  return c;
}

/* ---------- Duración y huecos ---------- */

/** Horas estimadas: por importe (€/hora de trabajo), +1 h si es a domicilio. Dirección puede fijarlas a mano. */
function horasDe_(s, cfg) {
  if (Number(s.horas) > 0) return Number(s.horas);
  const bruto = bruto_(s.lineas) || Number(s.total) || 0;
  let h = Math.ceil((bruto / (cfg.eurHora || 55)) * 2) / 2;
  if (Number(s.sel && s.sel.w) === 1) h += 1;
  return Math.max(cfg.minHoras, Math.min(cfg.maxHoras, h || cfg.minHoras));
}
function dt_(dia, h) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return Utilities.parseDate(dia + ' ' + ('0' + hh).slice(-2) + ':' + ('0' + mm).slice(-2), APP.zona, 'yyyy-MM-dd HH:mm'); }
function hTxt_(h) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return ('0' + hh).slice(-2) + ':' + ('0' + mm).slice(-2); }
function resActiva_(s, now) { const r = s.reserva; return !!(r && r.dia && (s.estado === 'Programada' || (r.hasta && Date.parse(r.hasta) > now)) && ['Cancelada', 'Rechazada', 'Hecha'].indexOf(s.estado) < 0); }
/** Ocupación de un día en horas [inicio, fin], con el margen entre servicios. */
function ocupado_(dia, cfg, sols, excepto, now) {
  const L = [], m = (cfg.margenMin || 0) / 60;
  sols.forEach(s => {
    if (s.id === excepto) return;
    if (resActiva_(s, now) && s.reserva.dia === dia) L.push([Number(s.reserva.hora) - m, Number(s.reserva.hora) + Number(s.reserva.horas) + m]);
    else if (s.estado === 'Programada' && dd_(s.dia) === dia && !(s.reserva && s.reserva.dia)) L.push([0, 24]);   // citas antiguas sin hora: día completo
  });
  try {
    const cal = cal_();
    if (cal) cal.getEvents(dt_(dia, 0), dt_(dia, 23.99)).forEach(ev => {
      if (ev.isAllDayEvent() || /^(Servicio|Seguimiento) · /.test(ev.getTitle())) return;
      const a = ev.getStartTime(), b = ev.getEndTime();
      const ha = Number(Utilities.formatDate(a, APP.zona, 'H')) + Number(Utilities.formatDate(a, APP.zona, 'm')) / 60;
      const hb = Utilities.formatDate(b, APP.zona, 'yyyy-MM-dd') > dia ? 24 : Number(Utilities.formatDate(b, APP.zona, 'H')) + Number(Utilities.formatDate(b, APP.zona, 'm')) / 60;
      L.push([ha - m, hb + m]);
    });
  } catch (e) { console.error(e); }
  return L;
}
function huecos_(s, cfg, desde, ndias) {
  const now = Date.now(), sols = read_('Solicitudes'), horas = horasDe_(s, cfg), out = [];
  for (let i = 0; i < ndias && out.length < 21; i++) {
    const dia = shift_(desde, i), dow = new Date(dia + 'T12:00:00Z').getUTCDay(), h = cfg.horario[dow];
    if (!h || cfg.bloqueados.indexOf(dia) >= 0) continue;
    const occ = ocupado_(dia, cfg, sols, s.id, now), libres = [];
    for (let t = h[0]; t + horas <= h[1] + 1e-9; t += 1) {
      if (dt_(dia, t).getTime() < now + cfg.antelacionH * 36e5) continue;
      if (occ.some(o => t < o[1] && t + horas > o[0])) continue;
      libres.push(hTxt_(t));
    }
    if (libres.length) out.push({ dia: dia, horas: libres });
  }
  return { horas: horas, dias: out };
}

/* ---------- Cliente: ver huecos, reservar, avisar pago, cambiar ---------- */

function resOut_(s) {
  const r = s.reserva || null, cfg = resCfg_(), now = Date.now();
  const ini = r && r.dia ? dt_(r.dia, Number(r.hora)).getTime() : 0;
  return {
    activa: cfg.activa, reserva: r && resActiva_(s, now) ? { dia: r.dia, hora: hTxt_(Number(r.hora)), horas: r.horas, hasta: r.hasta || '', pagada: !!(s.senal && s.senal.cobrada), avisada: r.avisada || '' } : null,
    senal: r2_(Number(s.total) / 2), resto: r2_(Number(s.total) - r2_(Number(s.total) / 2)), pago: pagoInfo_(),
    puedeCambiar: !!(r && resActiva_(s, now) && (!ini || ini - now > 24 * 36e5)), menos24: !!(ini && ini - now <= 24 * 36e5 && ini > now),
    senalPagada: !!(s.senal && s.senal.cobrada), factura: s.senal && s.senal.numero ? s.senal.numero : ''
  };
}
function pSlots_(d) {
  const s = solByToken_(d.t), cfg = resCfg_();
  if (typeof campBlock_ === 'function') campBlock_(s);
  if (!cfg.activa) fail_('Ahora mismo reservamos por teléfono: llámanos al 614 065 526.');
  if (['Recibida', 'Presupuesto revisado', 'Aceptada', 'Programada'].indexOf(s.estado) < 0) fail_('Esta solicitud ya no admite reservas.');
  if (s.bono) fail_('Las visitas con bono las coordinamos contigo.');
  return Object.assign(huecos_(s, cfg, day_(), cfg.dias), { res: resOut_(s) });
}
function pReservar_(d) {
  const cfg = resCfg_();
  if (!cfg.activa) fail_('Ahora mismo reservamos por teléfono.');
  const dia = dayOk_(d.dia), m = String(d.hora || '').match(/^(\d{2}):(\d{2})$/);
  if (!dia || !m) fail_('Elige día y hora.');
  if (!d.acepto) fail_('Acepta las condiciones de la reserva.');
  const hora = Number(m[1]) + Number(m[2]) / 60;
  return locked_(() => {
    const s = solByToken_(d.t), now = Date.now();
    if (typeof campBlock_ === 'function') campBlock_(s);
    if (['Recibida', 'Presupuesto revisado', 'Aceptada', 'Programada'].indexOf(s.estado) < 0) fail_('Esta solicitud ya no admite reservas.');
    const prev = s.reserva && resActiva_(s, now) ? s.reserva : null;
    if (prev && prev.dia && dt_(prev.dia, Number(prev.hora)).getTime() - now <= 24 * 36e5) fail_('Faltan menos de 24 horas para tu cita: para cambiarla, llámanos al 614 065 526.');
    const libres = huecos_(s, cfg, dia, 1).dias[0];
    if (!libres || libres.horas.indexOf(hTxt_(hora)) < 0) fail_('Ese hueco acaba de ocuparse. Elige otro, por favor.');
    const pagada = !!(s.senal && s.senal.cobrada);
    s.reserva = { dia: dia, hora: hora, horas: horasDe_(s, cfg), at: iso_(), hasta: pagada ? '' : new Date(now + cfg.retencionH * 36e5).toISOString(), prev: prev ? '' : s.estado };
    s.propuesto = dia;
    if (pagada) {
      s.dia = dia; s.estado = 'Programada';
      s.evento = calService_(s.evento, dia, s);
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Cita cambiada al ' + dia.split('-').reverse().join('/') + ' a las ' + hTxt_(hora) + '.' }]);
      pmail_(ownerMail_(), '↺ ' + s.nombre + ' cambia su cita · ' + s.numero, 'Cambio de cita', ['<b>' + esc_(s.nombre) + '</b> pasa su servicio al <b>' + dia.split('-').reverse().join('/') + ' a las ' + hTxt_(hora) + '</b>.'], 'Ver solicitud', APP.appUrl + '#/solicitud/' + s.id);
    } else {
      if (s.estado !== 'Aceptada') s.estado = 'Aceptada';
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Día reservado: ' + dia.split('-').reverse().join('/') + ' a las ' + hTxt_(hora) + '. Queda confirmado al recibir la señal del 50 % (' + eurP_(Number(s.total) / 2) + ').' }]);
      pmail_(s.email, 'Tu día está guardado · falta la señal', 'Te guardamos el ' + dia.split('-').reverse().join('/') + ' a las ' + hTxt_(hora),
        ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', 'Hemos guardado tu hueco durante <b>' + cfg.retencionH + ' horas</b>. Para confirmarlo, envía la señal del <b>50 %: ' + eurP_(Number(s.total) / 2) + '</b>.', pagoTxt_(s), 'El otro 50 % lo pagas al terminar el servicio. Si no recibimos la señal a tiempo, el hueco se libera solo.'],
        'Ver mi reserva', clientUrl_() + '#s=' + s.token);
      pmail_(ownerMail_(), '📅 ' + s.nombre + ' reserva · ' + s.numero, 'Nueva reserva (pendiente de señal)', ['<b>' + esc_(s.nombre) + '</b> reserva el <b>' + dia.split('-').reverse().join('/') + ' a las ' + hTxt_(hora) + '</b> (' + s.reserva.horas + ' h estimadas).', 'Señal: <b>' + eurP_(Number(s.total) / 2) + '</b>. Cuando la recibas, márcala como cobrada en la app: se confirma la cita y sale la factura de la señal.'], 'Abrir solicitud', APP.appUrl + '#/solicitud/' + s.id);
    }
    s.actualizado = iso_();
    update_('Solicitudes', s);
    return Object.assign(solOut_(s), { res: resOut_(s) });
  });
}
function pagoTxt_(s) {
  const p = pagoInfo_();
  return 'Puedes pagar por ' + [p.bizum && '<b>Bizum al ' + esc_(p.bizum) + '</b>', p.iban && 'transferencia a <b>' + esc_(p.iban) + '</b> (' + esc_(p.titular) + ')'].filter(Boolean).join(' o por ') + '. Concepto: <b>' + esc_(s.numero) + '</b>.';
}
function pSenalAviso_(d) {
  return locked_(() => {
    const s = solByToken_(d.t);
    if (typeof campBlock_ === 'function') campBlock_(s);
    if (!s.reserva) fail_('Primero elige tu día.');
    s.reserva.avisada = iso_(); s.actualizado = iso_();
    s.chat = (s.chat || []).concat([{ at: iso_(), de: 'cliente', texto: 'He enviado la señal del 50 % (' + eurP_(Number(s.total) / 2) + ')' + (d.como ? ' por ' + clean_(d.como, 30) : '') + '.' }]);
    update_('Solicitudes', s);
    pmail_(ownerMail_(), '💶 ' + s.nombre + ' dice que ha pagado la señal · ' + s.numero, 'Comprueba la señal', ['<b>' + esc_(s.nombre) + '</b> dice que ha enviado <b>' + eurP_(Number(s.total) / 2) + '</b>' + (d.como ? ' por ' + esc_(d.como) : '') + '.', 'Compruébalo y márcala como cobrada en la app: se confirma la cita y la factura de la señal le llega sola.'], 'Abrir solicitud', APP.appUrl + '#/solicitud/' + s.id);
    return Object.assign(solOut_(s), { res: resOut_(s) });
  });
}
/** Cancelar desde el área: solo con más de 24 h de antelación. */
function pResCancelar_(d) {
  return locked_(() => {
    const s = solByToken_(d.t), r = s.reserva, now = Date.now();
    if (!r || !resActiva_(s, now)) fail_('No tienes ninguna reserva activa.');
    if (dt_(r.dia, Number(r.hora)).getTime() - now <= 24 * 36e5) fail_('Faltan menos de 24 horas: para cualquier cambio, llámanos al 614 065 526.');
    const pagada = !!(s.senal && s.senal.cobrada);
    if (s.evento) { try { const ev = cal_() && cal_().getEventById(s.evento); if (ev) ev.deleteEvent(); } catch (e) {} s.evento = ''; }
    s.reserva = null; s.dia = ''; s.propuesto = '';
    s.estado = pagada ? 'Aceptada' : (r.prev === 'Recibida' ? 'Recibida' : 'Presupuesto revisado');
    s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Reserva anulada por el cliente' + (pagada ? ': la señal queda a cuenta para el nuevo día.' : '.') }]);
    s.actualizado = iso_();
    update_('Solicitudes', s);
    pmail_(ownerMail_(), '✖ ' + s.nombre + ' anula su reserva · ' + s.numero, 'Reserva anulada', ['<b>' + esc_(s.nombre) + '</b> anula la cita del ' + r.dia.split('-').reverse().join('/') + ' a las ' + hTxt_(Number(r.hora)) + '.' + (pagada ? ' Tenía la señal pagada: queda a cuenta.' : '')], 'Abrir solicitud', APP.appUrl + '#/solicitud/' + s.id);
    return Object.assign(solOut_(s), { res: resOut_(s) });
  });
}

/* ---------- Dirección: señal cobrada, liberar, duración ---------- */

const SISTEMA = { id: 'sistema', nombre: 'Sistema', rol: 'admin' };
function solSenal_(d, u) {
  admin_(u);
  const s0 = read_('Solicitudes').find(x => x.id === d.id);
  if (!s0) fail_('Solicitud no encontrada.');
  if (s0.senal && s0.senal.cobrada) fail_('La señal ya está cobrada (' + (s0.senal.numero || '') + ').');
  const total = Number(s0.total) || 0;
  if (!(total > 0)) fail_('La solicitud no tiene importe.');
  // 1) Cliente (si aún era prospecto)
  const cid = locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s.cliente) { const c = s.contacto ? read_('Contactos').find(x => x.id === s.contacto) : null; s.cliente = c ? (c.cliente || clientFromContact_(c, u)) : ''; if (!s.cliente) s.cliente = clienteDeSol_(s); update_('Solicitudes', s); }
    return s.cliente;
  });
  // 2) Factura de anticipo (señal) ya cobrada
  const senal = r2_(total / 2), base = r2_(senal / 1.21), baseTotal = r2_(total / 1.21);
  const f = invoiceSave_({ cliente: cid, lineas: [{ concepto: 'Señal del 50 % · ' + s0.numero + ' · ' + s0.resumen + (s0.reserva && s0.reserva.dia ? ' (servicio el ' + s0.reserva.dia.split('-').reverse().join('/') + ')' : ''), cantidad: 1, precio: base }], ivaPct: 21, cuadrar: senal, esAnticipo: true, totalBase: baseTotal, notas: 'Anticipo del presupuesto ' + s0.numero + '. El 50 % restante se factura al terminar el servicio.' }, u);
  invoicePay_({ id: f.id, importe: senal, metodo: clean_(d.metodo, 40) || 'Bizum', fecha: day_() }, u);
  // 3) Cita confirmada
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    s.senal = { cobrada: iso_(), imp: senal, metodo: clean_(d.metodo, 40) || 'Bizum', factura: f.id, numero: f.numero };
    const r = s.reserva;
    if (r && r.dia) {
      r.hasta = ''; s.dia = r.dia; s.estado = 'Programada';
      s.evento = calService_(s.evento, r.dia, s);
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Señal recibida (' + eurP_(senal) + ', factura ' + f.numero + '). Cita confirmada: ' + r.dia.split('-').reverse().join('/') + ' a las ' + hTxt_(Number(r.hora)) + '.' }]);
    } else {
      s.estado = s.estado === 'Programada' ? s.estado : 'Aceptada';
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Señal recibida (' + eurP_(senal) + ', factura ' + f.numero + ').' }]);
    }
    s.actualizado = iso_();
    update_('Solicitudes', s);
    const pdf = DriveApp.getFileById(f.archivo).getBlob().setName('Factura ' + f.numero + '.pdf');
    pmail_(s.email, (r && r.dia ? 'Cita confirmada · ' + r.dia.split('-').reverse().join('/') : 'Señal recibida') + ' · ' + s.numero, r && r.dia ? '¡Tu cita está confirmada!' : 'Hemos recibido tu señal',
      ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', 'Hemos recibido tu señal de <b>' + eurP_(senal) + '</b>. Te adjuntamos la factura <b>' + esc_(f.numero) + '</b>; también la tienes en tu área.'].concat(r && r.dia ? ['Te esperamos el <b>' + r.dia.split('-').reverse().join('/') + ' a las ' + hTxt_(Number(r.hora)) + '</b> · ' + esc_(P_PLACES[Number(s.sel && s.sel.w)] || '') + '.', 'El día antes te recordamos cómo dejarlo preparado. El otro 50 % (' + eurP_(total - senal) + ') se paga al terminar.'] : []),
      'Ver mi reserva', clientUrl_() + '#s=' + s.token, '', pdf);
    return solAdmin_(s);
  });
}
/** Si la solicitud no tiene ni cliente ni prospecto (raro), crea la ficha con sus datos. */
function clienteDeSol_(s) {
  const c = { id: 'c-' + uid_().slice(0, 8), nombre: s.nombre, tipo: 'particular', protocolo: 'general', tipos: TIPOS_GENERAL, contacto: s.nombre, telefono: s.telefono || '', email: s.email || '', revisor: '', carpeta: '', activo: true, creado: iso_(), avisos: true, nif: '', direccion: '', ritmo: '', ultimo: '', crm: { notas: [] }, tarifa: {} };
  insert_('Clientes', c);
  return c.id;
}
function solReserva_(d, u) {
  admin_(u);
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s) fail_('Solicitud no encontrada.');
    if (d.horas !== undefined) { const h = Number(d.horas); s.horas = h > 0 ? Math.min(12, Math.round(h * 2) / 2) : ''; if (s.reserva && !(s.senal && s.senal.cobrada)) s.reserva.horas = horasDe_(s, resCfg_()); }
    if (d.liberar && s.reserva) {
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Hueco del ' + s.reserva.dia.split('-').reverse().join('/') + ' liberado.' }]);
      if (s.estado === 'Aceptada' && !(s.senal && s.senal.cobrada)) s.estado = s.reserva.prev === 'Recibida' ? 'Recibida' : 'Presupuesto revisado';
      s.reserva = null; s.propuesto = '';
    }
    s.actualizado = iso_();
    update_('Solicitudes', s);
    return solAdmin_(s);
  });
}

/* ---------- Factura final automática al entregar ---------- */

let _post = [];
/** Lo llama solDelivered_ (dentro del bloqueo): la factura se hace al terminar la petición, fuera del bloqueo. */
function facturaFinalLuego_(solId) { _post.push(() => facturaFinal_(solId)); }
function facturaFinal_(solId) {
  const cfg = resCfg_(); if (!cfg.autoFactura) return null;
  const s = read_('Solicitudes').find(x => x.id === solId);
  if (!s || s.factura || s.bono || !s.cliente || !(Number(s.total) > 0)) return null;
  const lineas = (s.lineas || []).filter(l => Number(l.imp) > 0).map((l, i) => ({ concepto: l.c + (i ? '' : ' · ' + s.numero), cantidad: 1, precio: r2_(Number(l.imp) / 1.21), servicio: i ? '' : (s.servicio || ''), ref: i ? '' : (s.matricula || '') }));
  if (s.descuento && s.descuento.imp) lineas.push({ concepto: s.descuento.n + ' (−' + s.descuento.pct + ' %)', cantidad: 1, precio: -r2_(Number(s.descuento.imp) / 1.21) });
  let cuadrar = r2_(Number(s.total)), anticipoDe = '';
  if (s.senal && s.senal.factura) {
    lineas.push({ concepto: 'Anticipo ya facturado (factura ' + s.senal.numero + ')', cantidad: 1, precio: -r2_(Number(s.senal.imp) / 1.21) });
    cuadrar = r2_(Number(s.total) - Number(s.senal.imp)); anticipoDe = s.senal.factura;
  }
  // Que la base cuadre al céntimo con el total (los redondeos por línea no deben desviar la factura)
  const objetivo = r2_(cuadrar / 1.21), sumB = r2_(lineas.reduce((n, l) => n + l.precio, 0));
  if (Math.abs(objetivo - sumB) >= 0.005 && lineas.length) lineas[0].precio = r2_(lineas[0].precio + objetivo - sumB);
  const f = invoiceSave_({ cliente: s.cliente, lineas: lineas, ivaPct: 21, cuadrar: cuadrar, anticipoDe: anticipoDe, notas: 'Servicio ' + s.numero + ' entregado el ' + day_().split('-').reverse().join('/') + '.' + (anticipoDe ? ' Se descuenta la señal ya pagada.' : '') }, SISTEMA);
  locked_(() => { const x = read_('Solicitudes').find(y => y.id === solId); x.factura = f.id; x.chat = (x.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Factura ' + f.numero + ' emitida: ' + eurP_(f.total) + ' pendiente de pago.' }]); update_('Solicitudes', x); });
  const pdf = DriveApp.getFileById(f.archivo).getBlob().setName('Factura ' + f.numero + '.pdf');
  if (s.email) pmail_(s.email, 'Tu factura ' + f.numero + ' · Efecto Mariposa', '¡Gracias! Aquí tienes tu factura',
    ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', 'Hemos terminado tu servicio ' + esc_(s.numero) + '. Te adjuntamos la factura <b>' + esc_(f.numero) + '</b> por <b>' + eurP_(f.total) + '</b>' + (anticipoDe ? ' (el 50 % restante: la señal ya está descontada)' : '') + '.', pagoTxt_(s), 'También la tienes siempre en tu área de clientes, en Documentos.'],
    'Abrir mi área', clientUrl_() + '#area', '', pdf);
  pmail_(ownerMail_(), '🧾 Factura ' + f.numero + ' emitida sola · ' + s.nombre, 'Factura automática', ['Servicio ' + esc_(s.numero) + ' entregado: factura <b>' + esc_(f.numero) + '</b> por <b>' + eurP_(f.total) + '</b> enviada a ' + esc_(s.email || 'sin correo') + '.', 'Cuando cobres el resto, márcala como cobrada.'], 'Ver facturas', APP.appUrl + '#/facturas');
  flushMail_();
  return f;
}

/* ---------- Tareas de cada hora: liberar huecos, víspera y reseñas ---------- */

function tareasReservas_() {
  const now = Date.now(), cfg = resCfg_(), h = Number(Utilities.formatDate(new Date(), APP.zona, 'H'));
  const manana = shift_(day_(), 1), ayer = shift_(day_(), -1);
  locked_(() => {
    read_('Solicitudes').forEach(s => {
      const r = s.reserva;
      // Hueco retenido sin señal: se libera
      if (r && r.hasta && Date.parse(r.hasta) <= now && !(s.senal && s.senal.cobrada) && s.estado === 'Aceptada') {
        s.estado = r.prev === 'Recibida' ? 'Recibida' : 'Presupuesto revisado';
        s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'No hemos recibido la señal a tiempo: el hueco del ' + r.dia.split('-').reverse().join('/') + ' se ha liberado. Puedes reservar otro día cuando quieras.' }]);
        s.reserva = null; s.propuesto = ''; s.actualizado = iso_();
        update_('Solicitudes', s);
        pmail_(s.email, 'Tu hueco se ha liberado · ' + s.numero, 'Tu reserva ha caducado', ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', 'No nos ha llegado la señal y hemos liberado el hueco. Si aún te interesa, elige otro día en un minuto.'], 'Reservar otro día', clientUrl_() + '#s=' + s.token);
      }
      // Víspera (a partir de las 17 h): recordatorio con cómo dejarlo preparado
      if (s.estado === 'Programada' && dd_(s.dia) === manana && !s.recordado && h >= 17 && s.email) {
        const hora = r && r.dia === manana ? ' a las ' + hTxt_(Number(r.hora)) : '';
        pmail_(s.email, 'Mañana' + hora + ' vamos con tu vehículo', 'Mañana' + hora + ' nos vemos',
          ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', 'Te recordamos tu servicio <b>' + esc_(s.resumen) + '</b> mañana' + hora + ' · ' + esc_(P_PLACES[Number(s.sel && s.sel.w)] || '') + '.',
            '<b>Para que quede perfecto:</b><br>• Retira objetos personales, ropa y comida del interior.<br>• Vacía la nevera y deja los armarios accesibles.<br>• Si es a domicilio, dinos dónde hay toma de agua y luz.<br>• Deja las llaves y, si puedes, una persona para la entrega.',
            'Para cualquier cambio: <b>614 065 526</b> (WhatsApp).'], 'Ver mi reserva', clientUrl_() + '#s=' + s.token);
        s.recordado = iso_(); update_('Solicitudes', s);
      }
    });
  });
  // Reseña: el día siguiente a la entrega, desde las 11 h
  if (cfg.resenaUrl && h >= 11) {
    const clients = read_('Clientes'), sols = read_('Solicitudes'), pedidos = {};
    read_('Servicios').forEach(x => { if (x.resena) pedidos[x.cliente] = Math.max(pedidos[x.cliente] || 0, Date.parse(x.resena)); });
    read_('Servicios').filter(x => x.cerrado && day_(x.cerrado) === ayer && !x.resena).forEach(x => {
      const c = clientById_(clients, x.cliente); if (!c || c.tipo !== 'particular') return;
      const sol = sols.find(y => y.servicio === x.id), mail = (sol && sol.email) || String(c.email || '').split(/[\s,;]+/)[0];
      const sk = (pedidos[x.cliente] || 0) > now - 120 * 864e5;
      locked_(() => { const y = read_('Servicios').find(z => z.id === x.id); if (y && !y.resena) { y.resena = iso_(); update_('Servicios', y); } });
      if (sk || !mailOk_(mail || '')) return;
      pmail_(mail, '¿Qué tal ha quedado tu ' + String(x.vehiculo || 'vehículo').toLowerCase() + '?', '¿Nos ayudas con 30 segundos?',
        ['Hola, ' + esc_(String((sol && sol.nombre) || c.nombre).split(' ')[0]) + ':', 'Ayer dejamos listo tu ' + esc_(String(x.vehiculo || 'vehículo').toLowerCase()) + '. Somos un negocio familiar y tu opinión en Google nos ayuda muchísimo a que otras personas nos encuentren.', 'Si algo no te ha gustado, cuéntanoslo antes a nosotros y lo arreglamos.'],
        '⭐ Dejar mi opinión', cfg.resenaUrl);
    });
  }
  flushMail_();
}

/* ---------- Margen por servicio ---------- */

/** Margen del mes: ingreso de cada servicio − mano de obra (horas × coste/hora) − productos y combustible repartidos. */
function margenes_(d, u) {
  admin_(u);
  const cfg = resCfg_(), mes = /^\d{4}-\d{2}$/.test(String(d.mes || '')) ? d.mes : day_().slice(0, 7);
  const servs = read_('Servicios').filter(s => s.cerrado && day_(s.cerrado).slice(0, 7) === mes);
  const tiempos = read_('Tiempos'), facs = read_('Facturas').filter(f => f.estado !== 'Anulada'), sols = read_('Solicitudes'), clients = read_('Clientes');
  const horasDeS = id => tiempos.filter(t => t.servicio === id && t.tipo === 'Trabajo' && t.usuario !== 'MAQUINA' && t.fin).reduce((n, t) => n + Math.max(0, Date.parse(t.fin) - Date.parse(t.inicio)) / 36e5, 0);
  const gastos = read_('Contabilidad').filter(m => String(m.fecha).slice(0, 7) === mes && m.tipo === 'Gasto');
  const sum = re => r2_(gastos.filter(m => re.test(m.categoria || '')).reduce((n, m) => n + (Number(m.imponible) || r2_((Number(m.total) || 0) / (1 + (Number(m.ivaPct) || 0) / 100))), 0));
  const prod = sum(/^(Productos|Material)$/), comb = sum(/^(Combustible|Peajes y parking)$/);
  const filas = servs.map(s => {
    let ingreso = 0, fuente = '';
    facs.forEach(f => (f.lineas || []).forEach(l => { if (l.servicio === s.id) ingreso += (Number(l.cantidad) || 1) * (Number(l.precio) || 0); }));
    if (ingreso) fuente = 'factura';
    if (!ingreso) { const so = sols.find(x => x.servicio === s.id); if (so && Number(so.total)) { ingreso = Number(so.total) / 1.21; fuente = 'presupuesto'; } }
    if (!ingreso) { const c = clientById_(clients, s.cliente); const t = c && c.tarifa && Number(c.tarifa[s.tipo]); if (t) { ingreso = t; fuente = 'tarifa'; } }
    return { id: s.id, fecha: day_(s.cerrado), cliente: (clientById_(clients, s.cliente) || {}).nombre || '', vehiculo: s.vehiculo, tipo: s.tipo, matricula: s.matricula || s.chasis, horas: Math.round(horasDeS(s.id) * 10) / 10, ingreso: r2_(ingreso), fuente: fuente };
  });
  const hTot = filas.reduce((n, x) => n + x.horas, 0) || 0, nS = filas.length || 1;
  filas.forEach(x => {
    x.productos = r2_(hTot ? prod * x.horas / hTot : prod / nS);
    x.desplaz = r2_(comb / nS);
    x.manoObra = r2_(x.horas * (cfg.costeHora || 0));
    x.coste = r2_(x.productos + x.desplaz + x.manoObra);
    x.margen = r2_(x.ingreso - x.coste);
    x.pct = x.ingreso ? Math.round(100 * x.margen / x.ingreso) : null;
  });
  const porTipo = {};
  filas.forEach(x => { const k = x.tipo || 'Otro', t = porTipo[k] || (porTipo[k] = { tipo: k, n: 0, ingreso: 0, coste: 0, horas: 0 }); t.n++; t.ingreso += x.ingreso; t.coste += x.coste; t.horas += x.horas; });
  const tipos = Object.keys(porTipo).map(k => { const t = porTipo[k]; return { tipo: k, n: t.n, ingreso: r2_(t.ingreso), coste: r2_(t.coste), margen: r2_(t.ingreso - t.coste), pct: t.ingreso ? Math.round(100 * (t.ingreso - t.coste) / t.ingreso) : null, eurHora: t.horas ? r2_((t.ingreso - t.coste) / t.horas) : null }; }).sort((a, b) => b.ingreso - a.ingreso);
  const ing = r2_(filas.reduce((n, x) => n + x.ingreso, 0)), cos = r2_(filas.reduce((n, x) => n + x.coste, 0));
  return { mes: mes, filas: filas.sort((a, b) => b.fecha.localeCompare(a.fecha)), tipos: tipos, total: { servicios: filas.length, horas: Math.round(hTot * 10) / 10, ingreso: ing, coste: cos, margen: r2_(ing - cos), pct: ing ? Math.round(100 * (ing - cos) / ing) : null, productos: prod, combustible: comb, costeHora: cfg.costeHora || 0 } };
}

/* ---------- Agenda de hoy y mañana (con ruta y WhatsApp) ---------- */

function agendaDia_(d, u) {
  admin_(u);
  const hoy = day_(), man = shift_(hoy, 1), clients = read_('Clientes');
  const dir = s => { const c = s.cliente ? clientById_(clients, s.cliente) : null; const w = Number(s.sel && s.sel.w); if (w === 2) return 'San Martín de la Vega, Madrid'; if (w === 0) return 'Alcalá de Henares, Madrid'; const m = String(s.notas && typeof s.notas === 'string' ? s.notas : '').match(/Municipio:\s*([^·\n]+)/i); return (c && c.direccion) || (m && m[1].trim()) || ''; };
  const L = read_('Solicitudes').filter(s => s.estado === 'Programada' && [hoy, man].indexOf(dd_(s.dia)) >= 0).map(s => ({
    id: s.id, numero: s.numero, dia: dd_(s.dia), hora: s.reserva && s.reserva.dia === dd_(s.dia) ? hTxt_(Number(s.reserva.hora)) : '', horas: s.reserva ? s.reserva.horas : '', nombre: s.nombre, telefono: s.telefono, resumen: s.resumen,
    lugar: P_PLACES[Number(s.sel && s.sel.w)] || '', direccion: dir(s), senal: !!(s.senal && s.senal.cobrada), resto: r2_(Number(s.total) - (s.senal && s.senal.cobrada ? Number(s.senal.imp) : 0)), recordado: !!s.recordado
  })).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  return { hoy: hoy, manana: man, citas: L, base: 'San Martín de la Vega, Madrid' };
}

Object.assign(PORTAL_OPEN, { pSlots: 1, pReservar: 1, pSenalAviso: 1, pResCancelar: 1 });
Object.assign(PORTAL_ACTIONS, {
  pSlots: pSlots_, pReservar: pReservar_, pSenalAviso: pSenalAviso_, pResCancelar: pResCancelar_,
  resCfg: (d, u) => { admin_(u); return resCfg_(); }, resCfgSave: resCfgSave_, solSenal: solSenal_, solReserva: solReserva_,
  margenes: margenes_, agendaDia: agendaDia_
});

