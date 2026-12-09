/* ================================================================== */
/* v4.14 · Invita y gana (clientes), avatar y rescate de Brisa         */
/* ================================================================== */

const INV_PREMIO = 10, INV_MINIMO = 150;
function refCode_(a, all) {
  if (a.ref) return a.ref;
  const base = String(a.nombre || 'AMIGO').split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) || 'AMIGO';
  const used = {}; (all || read_('Cuentas')).forEach(x => { if (x.ref) used[x.ref] = 1; });
  let c = base + '10', i = 0;
  while (used[c]) c = base + (11 + (++i * 7) % 89);
  return c;
}
function refFind_(code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c ? read_('Cuentas').find(a => a.ref === c && a.activo !== false) || null : null;
}
function saldoVale_(acc) { return read_('Monedero').find(m => m.tipo === 'regalo' && m.cuenta === acc.id && m.nombre === 'Saldo por invitar' && m.activo !== false) || null; }
/** Área: mi enlace, mi QR, mi saldo y a quién he invitado. */
function cInvita_(d, u, req) {
  const a0 = csession_(req);
  const a = locked_(() => { const x = read_('Cuentas').find(y => y.id === a0.id); if (!x.ref) { x.ref = refCode_(x); update_('Cuentas', x); } return x; });
  const v = saldoVale_(a);
  const sols = read_('Solicitudes').filter(s => s.invita === a.ref);
  return {
    codigo: a.ref, enlace: clientUrl_() + '?ref=' + a.ref, premio: INV_PREMIO, minimo: INV_MINIMO, colab: !!a.colab,
    saldo: v ? Number(v.saldo) || 0 : 0, vale: v ? v.codigo : '',
    historial: (v ? v.movs || [] : []).filter(m => Number(m.imp) > 0).slice(-20).reverse().map(m => ({ at: m.at, texto: m.texto, imp: Number(m.imp) || 0 })),
    pendientes: sols.filter(s => !s.invitaPagado && ['Rechazada', 'Cancelada'].indexOf(s.estado) < 0).map(s => ({ nombre: String(s.nombre || '').split(' ')[0], estado: s.estado === 'Hecha' ? 'Hecha' : 'En marcha' }))
  };
}
/** Al terminar el primer servicio del invitado (≥150 € con IVA): 10 € al monedero de quien invitó. Se llama dentro del bloqueo. */
function invitaPremio_(s) {
  if (!s.invita || s.invitaPagado || Number(s.total) < INV_MINIMO) return;
  const a = read_('Cuentas').find(x => x.ref === s.invita && x.activo !== false);
  if (!a || a.email === s.email || (s.cuenta && s.cuenta === a.id) || a.colab) return;
  const previas = read_('Solicitudes').filter(x => x.id !== s.id && x.estado === 'Hecha' && ((s.email && x.email === s.email) || (s.cliente && x.cliente === s.cliente)));
  if (previas.length) return;
  let v = saldoVale_(a);
  const nombre = String(s.nombre || '').split(' ')[0];
  const mov = { at: iso_(), texto: '¡Gracias por recomendarnos! ' + nombre + ' ha hecho su primera limpieza.', imp: INV_PREMIO };
  if (!v) {
    v = { id: 'w-' + uid_().slice(0, 8), tipo: 'regalo', cliente: a.cliente || '', cuenta: a.id, nombre: 'Saldo por invitar', codigo: giftCode_(read_('Monedero')), visitas: 0, usadas: 0, saldo: INV_PREMIO, inicial: INV_PREMIO, caduca: shift_(day_(), 365), para: a.nombre, de: 'Efecto Mariposa', email: a.email, notas: 'Invita y gana', movs: [mov], activo: true, creado: iso_() };
    insert_('Monedero', v);
  } else {
    v.saldo = r2_(Number(v.saldo || 0) + INV_PREMIO); v.inicial = r2_(Number(v.inicial || 0) + INV_PREMIO); v.caduca = shift_(day_(), 365);
    v.movs = (v.movs || []).concat([mov]);
    update_('Monedero', v);
  }
  s.invitaPagado = iso_();
  pmail_(a.email, '🦋 ¡Gracias por recomendarnos! Tienes ' + INV_PREMIO + ' € en tu monedero', '¡Gracias por compartir Efecto Mariposa!',
    ['Hola, ' + esc_(String(a.nombre || '').split(' ')[0]) + ':', '<b>' + esc_(nombre) + '</b> ha hecho su primera limpieza con nosotros gracias a ti. Te hemos añadido <b>' + INV_PREMIO + ' €</b> a tu monedero.', 'Ahora tienes <b>' + eurP_(v.saldo) + '</b> para tu próxima limpieza. Se descuenta solo con tu código <b>' + esc_(v.codigo) + '</b>.', 'Sigue compartiendo tu enlace: cada amigo que haga su primera limpieza desde ' + INV_MINIMO + ' € te suma otros ' + INV_PREMIO + ' €.'],
    'Ver mi monedero', clientUrl_() + '#area');
}

/* ---------- Brisa: rescate por Enrique ---------- */
function asisRescate_(sid, msgs, req, motivo, extra) {
  const c = CacheService.getScriptCache(), k = 'resc:' + sid;
  if (c.get(k) && !extra) return;
  c.put(k, '1', 3600);
  let a = null; try { a = req && req.token ? csession_(req) : null; } catch (e) {}
  const quien = a ? esc_(a.nombre) + ' · ' + esc_(a.telefono || '') + ' · ' + esc_(a.email) : (extra && extra.telefono ? esc_(extra.nombre || 'Sin nombre') + ' · ' + esc_(extra.telefono) : 'Visitante sin cuenta');
  const conv = (msgs || []).slice(-10).map(m => '<b>' + (m.r === 'a' || m.r === 'model' ? esc_(asisNombre_()) : 'Cliente') + ':</b> ' + esc_(String(m.t || '').slice(0, 400))).join('<br>');
  pmail_(ownerMail_(), '🛟 Rescate de ' + asisNombre_() + ': ' + (extra && extra.telefono ? 'te piden que llames' : motivo), 'Un cliente necesita que le atiendas',
    ['<b>Quién:</b> ' + quien, '<b>Motivo:</b> ' + esc_(extra && extra.telefono ? 'Pide que le llames' : motivo), conv ? '<b>Conversación:</b><br>' + conv : ''].filter(Boolean),
    a && a.telefono ? 'Abrir WhatsApp' : 'Ver preguntas', a && a.telefono ? 'https://wa.me/34' + String(a.telefono).replace(/\D/g, '').replace(/^34/, '') : APP.appUrl + '#/ia');
}
/** Botón «Que me llame» del chat. */
function pAsisLlamar_(d, u, req) {
  throttle_('llamar:' + clean_(d.sid, 40), 3);
  let a = null; try { a = req && req.token ? csession_(req) : null; } catch (e) {}
  const tel = a ? a.telefono : clean_(d.telefono, 30);
  if (norm_(tel).length < 9) fail_('Déjanos un teléfono para llamarte.');
  asisRescate_(clean_(d.sid, 40) || 'anon', Array.isArray(d.msgs) ? d.msgs : [], req, 'Pide que le llames', { telefono: tel, nombre: a ? a.nombre : clean_(d.nombre, 60) });
  return { ok: true };
}

/** Botón o frase «Quiero hablar con Enrique» del chat. */
function pAsisRescate_(d, u, req) {
  throttle_('resc:' + clean_(d.sid, 40), 4);
  asisRescate_(clean_(d.sid, 40) || 'anon', Array.isArray(d.msgs) ? d.msgs.slice(-10).map(m => ({ r: m.r === 'a' ? 'a' : 'u', t: clean_(m.t, 400) })) : [], req, 'Pide hablar con Enrique');
  return { ok: true };
}
Object.assign(PORTAL_OPEN, { cInvita: 1, pAsisLlamar: 1, pAsisRescate: 1 });
Object.assign(PORTAL_ACTIONS, { cInvita: cInvita_, pAsisLlamar: pAsisLlamar_, pAsisRescate: pAsisRescate_ });

var EM_FIN = '4.14.0';
