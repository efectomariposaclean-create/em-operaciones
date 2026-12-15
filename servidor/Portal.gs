/**
 * Efecto Mariposa · Área de clientes (fase 1)
 * Presupuesto en 1 minuto sin cuenta, «Mi solicitud» por enlace, cuentas con contraseña,
 * descuento de bienvenida y bandeja de solicitudes para dirección.
 */

/* ------------------------------------------------------------------ */
/* Tarifas (las mismas que el presupuestador de la web)                */
/* ------------------------------------------------------------------ */

const P_RATES = [[149,199,349,49,89],[159,219,379,59,109],[179,249,429,69,129],[169,229,399,69,129],[189,269,449,89,159],[189,269,449,89,159],[209,289,479,99,179],[219,309,509,109,189]];
const P_NAMES = ['Mini camper','Camper mediana','Gran camper','Caravana pequeña','Caravana grande','Autocaravana perfilada','Autocaravana capuchina','Autocaravana integral'];
const P_CARS = [['Turismo pequeño',[42.35,72.60,90.75,121.00]],['Turismo mediano',[54.45,90.75,108.90,145.20]],['Turismo grande / SUV',[66.55,108.90,133.10,175.45]]];
const P_CSRV = ['Interior básico','Interior + exterior básico','Interior intensivo','Intensivo + exterior básico'];
const P_CEXT = { tap: ['Tapicería completa', 96.80], mal: ['Maletero profundo', 24.20], pel: ['Eliminación de pelos', 30.25] };
const P_SEAT = 24.20;
const P_XT = { oz: ['Ozono', 49], pl: ['Recuperación e hidratación de plásticos exteriores', 59], fr: ['Frigorífico con exceso de suciedad', 24.20] };
const P_AGES = { 0: 'Hasta 5 años', 10: 'De 5 a 10 años', 25: 'Más de 10 años' };
const P_STATES = ['Habitual', 'Suciedad acumulada', 'Recuperación'];
const P_PLACES = ['Recinto de Alcalá de Henares', 'A domicilio', 'Base de San Martín de la Vega', 'Camping El Escorial (CapFun)'];
const P_MIN_BIENVENIDA = 150;          // € IVA incluido, antes del descuento
const P_ESTADOS = ['Recibida', 'Presupuesto revisado', 'Aceptada', 'Programada', 'Hecha', 'Rechazada', 'Cancelada'];

const PORTAL_OPEN = { pRequest: 1, pView: 1, pPhoto: 1, pPhotoGet: 1, pMsg: 1, pAccept: 1, pRegister: 1, pLogin: 1, pForgot: 1, pMagic: 1, cMe: 1, cSave: 1 };
const PORTAL_ACTIONS = {
  pRequest: pRequest_, pView: pView_, pPhoto: pPhoto_, pPhotoGet: pPhotoGet_, pMsg: pMsg_, pAccept: pAccept_,
  pRegister: pRegister_, pLogin: pLogin_, pForgot: pForgot_, pMagic: pMagic_, cMe: cMe_, cSave: cSave_,
  solList: solList_, solGet: solGet_, solReview: solReview_, solMsg: solMsg_, solState: solState_, solPhoto: solPhoto_
};


/* Procedencia: de dónde llega cada persona (enlace etiquetado, lo que declara y colaborador). */
const P_CONOCIO = ['Google', 'Instagram', 'TikTok', 'Facebook', 'Recomendación', 'Caravaning K2', 'Colaborador', 'Folleto o QR', 'Ya soy cliente', 'Otros'];
function origen_(d) {
  const canal = String(d.origen || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40) || 'DIRECTO';
  const conocio = P_CONOCIO.indexOf(d.conocio) >= 0 ? d.conocio : '';
  const colab = clean_(d.colaborador, 80) || (/CAPFUN/.test(canal) ? 'CAPFUN' : '');   // v4.35: el QR de CapFun asocia al colaborador CapFun
  const pagina = clean_(d.pagina, 60);
  const etiqueta = canal !== 'DIRECTO' && canal !== 'WEB' && canal !== 'APP' ? canal : (conocio || (canal === 'WEB' ? 'Web' : canal === 'APP' ? 'App' : 'Directo'));
  const texto = ['Canal: ' + canal, conocio && 'Nos conoció por: ' + conocio, colab && 'Colaborador: ' + colab, pagina && 'Página: ' + pagina].filter(Boolean).join(' · ');
  const cf = colab && typeof colabFind_ === 'function' ? colabFind_(colab) : null;
  return { canal: canal, conocio: conocio, colab: colab, colabId: cf ? cf.id : '', etiqueta: etiqueta, texto: texto + (cf ? ' (' + cf.nombre + ')' : '') };
}

function clientUrl_() { return APP.clienteUrl || (APP.appUrl + 'cliente.html'); }
function dd_(x) { return !x ? '' : String(x).length > 10 ? day_(x) : String(x); }
function r2_(n) { return Math.round(n * 100) / 100; }
function eurP_(n) { return r2_(n).toFixed(2).replace('.', ',') + ' €'; }

/** Calcula las líneas del presupuesto (IVA incluido) a partir de lo que marca el cliente. */
function precio_(sel) {
  const s = sel || {}, L = [];
  const add = (c, imp) => { if (imp) L.push({ c: c, imp: r2_(imp) }); };
  let resumen = '';
  if (s.tipo === 'coche') {
    const car = P_CARS[s.v], srv = Number(s.s), seats = Number(s.seats) || 0, ex = Array.isArray(s.ex) ? s.ex : [];
    if (!car || [0, 1, 2, 3].indexOf(srv) < 0 || seats < 0 || seats > 5 || ex.some(k => !P_CEXT[k])) fail_('Selección no válida.');
    add(P_CSRV[srv] + ' · ' + car[0], car[1][srv]);
    if (seats && ex.indexOf('tap') < 0) add(seats + ' × asiento textil', seats * P_SEAT);
    ex.forEach(k => add(P_CEXT[k][0], P_CEXT[k][1]));
    resumen = 'Coche · ' + P_CSRV[srv];
  } else {
    const r = P_RATES[s.v], a = Number(s.a) || 0, st = Number(s.st) || 0, ext = Number(s.ex) || 0;
    let srv = Number(s.s);
    if (!r || [0, 10, 25].indexOf(a) < 0 || [0, 1, 2].indexOf(st) < 0 || [0, 1, 2].indexOf(srv) < 0 || [0, 1, 2].indexOf(ext) < 0) fail_('Selección no válida.');
    if (srv === 0 && !(s.habitual && st === 0)) srv = 1;   // mantenimiento solo para clientes habituales
    const inten = srv === 2;
    add(['Mantenimiento', 'Interior estándar', 'Interior intensivo'][srv] + ' · ' + P_NAMES[s.v], r[srv]);
    if (srv && a) add('Antigüedad ' + P_AGES[a].toLowerCase() + ' (+' + a + ' %)', r[srv] * a / 100);
    if (ext) add('Exterior ' + (ext === 1 ? 'básico' : 'intensivo'), r[ext + 2]);
    const seat = Number(s.seat) || 0, bed = Number(s.bed) || 0;
    const OLD = { 49: 'oz', 59: 'pl', 39: 'fr' };
    const xt = (Array.isArray(s.xt) ? s.xt : []).map(x => OLD[x] || String(x));
    if ([0, 39, 69, 129].indexOf(seat) < 0 || [0, 69, 99].indexOf(bed) < 0 || xt.some(x => !P_XT[x])) fail_('Selección no válida.');
    if (!inten) add({ 39: 'Tapicería: un asiento', 69: 'Tapicería: asientos de cabina', 129: 'Tapicería: cuatro plazas' }[seat] || '', seat);
    add({ 69: 'Colchón individual', 99: 'Colchón doble' }[bed] || '', bed);
    if (inten) L.push({ c: 'Ozono (incluido en la intensiva)', imp: 0 });
    xt.forEach(x => { if (x === 'oz' && inten) return; add(P_XT[x][0] + (x === 'pl' && a === 25 ? ' (a valorar con tus fotos: si no se puede recuperar, no se cobra)' : ''), P_XT[x][1]); });
    if (Number(s.w) === 1) add('A domicilio (+10 %)', L.reduce((t, l) => t + l.imp, 0) * 0.1);
    resumen = P_NAMES[s.v] + ' · ' + ['Mantenimiento', 'Estándar', 'Intensiva'][srv] + (ext ? ' + exterior' : '');
  }
  if ([0, 1, 2, 3].indexOf(Number(s.w)) < 0) fail_('Indica dónde hacemos el servicio.');
  if (Number(s.w) === 2 && s.rec) L.push({ c: 'Recogida del vehículo', imp: 0 });
  if (Number(s.w) === 3) L.push({ c: 'Camping El Escorial · parcela/reserva ' + (clean_(s.parc, 40) || '—') + ' (pendiente de confirmar por recepción)', imp: 0 });
  return { lineas: L, resumen: resumen };
}
function bruto_(lineas) { return r2_((lineas || []).reduce((t, l) => t + (Number(l.imp) || 0), 0)); }

/** Un solo descuento: el mejor de los que corresponden. Nunca se suman. */
function descuento_(sol, acc) {
  const bruto = bruto_(sol.lineas), opts = [];
  if (acc && !acc.bienvenida && !sol.cliente && bruto >= P_MIN_BIENVENIDA) opts.push({ n: 'Bienvenida app (1.er servicio)', pct: 10 });
  // v4.37: «vehículo en San Martín» ya no descuenta; es solo informativo (sel.enSM) y Enrique decide al coordinar
  if (sol.sel && sol.sel.cierre) { const pc = bruto >= 300 ? 10 : bruto >= 150 ? 5 : 0; if (pc) opts.push({ n: 'Oferta especial de ' + asisNombre_(), pct: pc }); }
  const man = Number(sol.manual) || 0;
  if ([5, 10, 15, 20].indexOf(man) >= 0) opts.push({ n: 'Descuento de cliente', pct: man });
  opts.sort((a, b) => b.pct - a.pct);
  const d = opts[0];
  return d ? { n: d.n, pct: d.pct, imp: r2_(bruto * d.pct / 100) } : null;
}
function recalc_(sol, acc) {
  sol.descuento = descuento_(sol, acc);
  sol.total = r2_(bruto_(sol.lineas) - (sol.descuento ? sol.descuento.imp : 0));
  if (sol.vale && sol.vale.codigo) {
    const m = valeFind_(sol.vale.codigo);
    const saldo = m && m.activo !== false ? Number(m.saldo) : 0;
    sol.vale.imp = r2_(Math.min(Math.max(saldo, sol.vale.usado ? sol.vale.imp : 0), sol.total));
  }
  return sol;
}

/* ------------------------------------------------------------------ */
/* Cuentas y sesiones de cliente                                       */
/* ------------------------------------------------------------------ */

function pwHash_(pw, sal) {
  let h = sal + ':' + pw;
  const pep = props_().getProperty('PEPPER');
  for (let i = 0; i < 200; i++) h = hex_(Utilities.computeHmacSha256Signature(h, pep));
  return 'h' + h;
}
function ctoken_(a, kind, ms) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify({ c: a.id, v: Number(a.tokenV) || 1, k: kind, e: Date.now() + ms })).replace(/=+$/, '');
  return body + '.' + sign_('c:' + body);
}
function cparse_(token, kind) {
  if (typeof token !== 'string' || token.indexOf('.') < 0) fail_('SESION');
  const parts = token.split('.');
  if (sign_('c:' + parts[0]) !== parts[1]) fail_('SESION');
  let p;
  try { p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString()); } catch (e) { fail_('SESION'); }
  if (!p || p.k !== kind || p.e < Date.now()) fail_(kind === 'm' ? 'El enlace ha caducado. Pide otro.' : 'SESION');
  const a = read_('Cuentas').find(x => x.id === p.c);
  if (!a || a.activo === false || (Number(a.tokenV) || 1) !== p.v) fail_(kind === 'm' ? 'Este enlace ya no es válido.' : 'SESION');
  return a;
}
function csession_(req) {
  const t = req && req.token;
  if (typeof t === 'string' && t.indexOf('v.') === 0) {   // «Ver como este cliente» (solo lectura, dirección)
    const parts = t.slice(2).split('.');
    if (parts.length !== 2 || sign_('v:' + parts[0]) !== parts[1]) fail_('SESION');
    let p; try { p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString()); } catch (e) { fail_('SESION'); }
    if (!p || p.e < Date.now()) fail_('SESION');
    const c = clientById_(read_('Clientes'), p.c);
    if (!c) fail_('SESION');
    const accs = read_('Cuentas').filter(a => a.activo !== false), mails = emailsOf_(c);
    const acc = accs.find(a => a.cliente === c.id && a.tipo !== 'empresa') || accs.find(a => a.colab === c.id) || accs.find(a => a.tipo !== 'empresa' && mails.indexOf(a.email) >= 0) || null;
    const colab = c.colab && c.colab.activo ? c.id : '';
    if (acc) return Object.assign({}, acc, { cliente: acc.cliente || c.id, colab: acc.colab || colab, tipo: acc.tipo === 'empresa' ? 'particular' : (acc.tipo || 'particular'), bienvenida: 'x', preview: true });
    return { id: 'preview', tipo: colab && c.colab.solo ? 'colaborador' : 'particular', colab: colab, cliente: c.id, nombre: c.nombre, email: mails[0] || '', telefono: c.telefono || '', ofertas: false, bienvenida: 'x', preview: true };
  }
  return cparse_(t, 's');
}
function noPreview_(a) { if (a.preview) fail_('Estás viendo el área como el cliente: es solo de lectura.'); }
function clientPreview_(d, u) {
  admin_(u);
  const c = clientById_(read_('Clientes'), d.cliente);
  if (!c) fail_('Cliente no encontrado.');
  const body = Utilities.base64EncodeWebSafe(JSON.stringify({ c: c.id, e: Date.now() + 30 * 60e3 })).replace(/=+$/, '');
  return { url: clientUrl_() + '#ver=v.' + body + '.' + sign_('v:' + body) };
}
function sessionOut_(a) { return { token: ctoken_(a, 's', APP.sesionDias * 864e5), cuenta: accOut_(a) }; }
function accOut_(a) { return { avatar: a.avatar || '', ref: a.ref || '', tipo: a.tipo || 'particular', colab: !!a.colab, colabSol: a.colabSol && a.colabSol.estado || '', nombre: a.nombre, email: a.email, telefono: a.telefono, ofertas: !!a.ofertas, bienvenida: !a.bienvenida && !a.cliente }; }
function mailOk_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }
function throttle_(key, max) {
  const c = CacheService.getScriptCache(), k = 'pt:' + key, n = Number(c.get(k) || 0);
  if (n >= max) fail_('Demasiados intentos. Espera unos minutos.');
  c.put(k, String(n + 1), 900);
}
function ownerMail_() { try { return emisor_().email || Session.getEffectiveUser().getEmail(); } catch (e) { return ''; } }
function pmail_(to, subject, title, lines, button, link, badge, att) {
  if (!to) return;
  _mail.push({ raw: true, to: to, subject: subject, html: mailHtml_(title, lines, button, link, 'Para cualquier duda: 614 065 526 (WhatsApp) · efectomariposaclean.es', badge), att: att || null });
}

function pRegister_(d) {
  throttle_('reg:' + clean_(d.device, 64), 6);
  const email = clean_(d.email, 120).toLowerCase(), pw = String(d.password || '');
  if (pw.length < 8) fail_('La contraseña debe tener al menos 8 caracteres.');
  return locked_(() => {
    const accs = read_('Cuentas');
    let sol = null;
    if (d.t) { sol = read_('Solicitudes').find(s => s.token === d.t); if (!sol) fail_('Solicitud no encontrada.'); }
    const mail = sol ? sol.email : email;
    if (!mailOk_(mail)) fail_('Escribe un correo válido.');
    if (accs.some(a => a.email === mail)) fail_('Ya hay una cuenta con ese correo. Entra con tu contraseña o pide un enlace.');
    const nombre = sol ? sol.nombre : clean_(d.nombre, 80), tel = sol ? sol.telefono : clean_(d.telefono, 30);
    if (!nombre) fail_('Escribe tu nombre.');
    const sal = 's' + secret_().slice(0, 16);
    const clients = read_('Clientes');
    const cl = clients.find(c => c.tipo === 'particular' && ((tel && norm_(c.telefono) === norm_(tel)) || emailsOf_(c).indexOf(mail) >= 0));
    const o = origen_(d);
    let contacto = sol ? sol.contacto : '';
    if (!cl && !contacto) {                  // cuenta sin solicitud: entra en el CRM como prospecto
      const cs = read_('Contactos');
      let c = cs.find(x => !x.cliente && ((tel && norm_(x.telefono) === norm_(tel)) || (x.email && String(x.email).toLowerCase() === mail)));
      const nota = note_(null, 'Ha creado su cuenta en el área de clientes.' + (d.ofertas ? ' Acepta recibir ofertas.' : '') + '\n' + o.texto, 'Nota');
      if (c) { const inact = ['Archivado', 'Dormido', 'Perdido'].indexOf(c.fase) >= 0; comReactivar_(c, nota.texto, inact ? 'Ha vuelto: se ha registrado en el área' : '', null); update_('Contactos', c); }
      else {
        c = { id: 'p-' + uid_().slice(0, 8), nombre: nombre, tipo: 'Particular', contacto: '', telefono: tel, email: mail, vehiculo: '', ubicacion: '', fase: 'Nuevo', prioridad: 'B', proxAccion: 'Bienvenida: ofrecer presupuesto', proxFecha: shift_(day_(), 1), origen: o.etiqueta, colaborador: o.colabId, importe: '', notas: [nota], revisar: false, cliente: '', evento: '', carpeta: '', creado: iso_(), actualizado: iso_(), ref: 'cuenta' };
        insert_('Contactos', c);
      }
      contacto = c.id;
    }
    const a = { id: 'a-' + uid_().slice(0, 8), email: mail, nombre: nombre, telefono: tel, hash: pwHash_(pw, sal), sal: sal, tipo: 'particular', cliente: cl ? cl.id : '', contacto: contacto, rol: 'titular', ofertas: !!d.ofertas, bienvenida: '', tokenV: 1, activo: true, creado: iso_(), ultimo: iso_(), procedencia: o.texto };
    if (typeof refFind_ === 'function' && d.invita) { const r = refFind_(d.invita); if (r && r.email !== mail) a.invitadoPor = r.ref; }
    if (d.tipoCuenta === 'empresa' && !cl) { a.empresaNombre = clean_(d.empresa, 120) || nombre; a.cif = upper_(d.cif, 20); a.enlazar = true; pmail_(ownerMail_(), '🏢 Nueva empresa en el área: ' + a.empresaNombre, 'Una empresa se ha dado de alta', ['<b>' + esc_(a.empresaNombre) + '</b>' + (a.cif ? ' · ' + esc_(a.cif) : '') + '<br>' + esc_(nombre) + ' · ' + esc_(tel) + ' · ' + esc_(mail), 'Ya puede pedir presupuestos y reservar. Si es una flota que ya trabaja con vosotros, enlázala en Clientes › Empresas para que vea sus vehículos y albaranes.'], 'Abrir en la app', APP.appUrl + '#/clientes'); }
    insert_('Cuentas', a);
    if (cl && fillFicha_(cl, a)) update_('Clientes', cl);
    read_('Solicitudes').filter(s => s.email === mail && !s.cuenta).forEach(s => {
      s.cuenta = a.id;
      if (s.vehiculoId) { const v = read_('Vehiculos').find(x => x.id === s.vehiculoId); if (v && !v.cuenta) { v.cuenta = a.id; update_('Vehiculos', v); } }
      if (['Recibida', 'Presupuesto revisado'].indexOf(s.estado) >= 0) recalc_(s, a);
      s.actualizado = iso_();
      update_('Solicitudes', s);
    });
    return sessionOut_(a);
  });
}
function pLogin_(d) {
  const email = clean_(d.email, 120).toLowerCase();
  throttle_('log:' + clean_(d.device, 64), 8);
  throttle_('logm:' + email, 8);
  const a = read_('Cuentas').find(x => x.email === email && x.activo !== false);
  if (a && !a.hash) fail_('Aún no has creado tu contraseña: usa el enlace de tu correo de invitación o pulsa «He olvidado la contraseña».');
  if (!a || pwHash_(String(d.password || ''), a.sal) !== a.hash) fail_('Correo o contraseña incorrectos.');
  return sessionOut_(a);
}
function pForgot_(d) {
  const email = clean_(d.email, 120).toLowerCase();
  throttle_('fgt:' + email, 3);
  const a = read_('Cuentas').find(x => x.email === email && x.activo !== false);
  if (a) pmail_(a.email, 'Tu enlace para entrar · Efecto Mariposa', 'Entra en tu área de cliente', ['Hola, ' + esc_(a.nombre) + ':', 'Pulsa el botón para entrar sin contraseña. Desde dentro puedes poner una nueva.', 'El enlace caduca en 2 horas.'], 'Entrar en mi área', clientUrl_() + (a.tipo === 'particular' && a.hash ? '#m=' : '#inv=') + ctoken_(a, 'm', 2 * 3600e3), 'Acceso');
  return { ok: true };
}
function pMagic_(d) {
  const a = cparse_(d.m, 'm');
  return locked_(() => {
    if (d.password) {
      if (String(d.password).length < 8) fail_('La contraseña debe tener al menos 8 caracteres.');
      a.sal = 's' + secret_().slice(0, 16); a.hash = pwHash_(String(d.password), a.sal);
      a.tokenV = (Number(a.tokenV) || 1) + 1;
    }
    a.ultimo = iso_();
    update_('Cuentas', a);
    return sessionOut_(a);
  });
}
function cSave_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  return locked_(() => {
    if (d.ofertas !== undefined) a.ofertas = !!d.ofertas;
    if (d.avatar !== undefined) a.avatar = /^(ini|bfly|camper|autocaravana|caravana|coche|monte|sol)$/.test(String(d.avatar)) ? String(d.avatar) : '';
    const antes = { telefono: a.telefono, email: a.email, nombre: a.nombre };
    if (d.telefono !== undefined) { const t = clean_(d.telefono, 30); if (norm_(t).length < 9) fail_('Escribe un teléfono válido.'); a.telefono = t; }
    if (d.nombre) a.nombre = clean_(d.nombre, 80);
    if (d.email !== undefined) {
      const e = clean_(d.email, 120).toLowerCase();
      if (!mailOk_(e)) fail_('Escribe un correo válido.');
      if (e !== a.email && read_('Cuentas').some(x => x.id !== a.id && x.email === e)) fail_('Ya hay otra cuenta con ese correo.');
      a.email = e;
    }
    // si es cliente, sus datos de contacto se actualizan también en su ficha
    const cambios = ['telefono', 'email', 'nombre'].filter(k => antes[k] !== a[k]);
    if (cambios.length && a.tipo !== 'empresa') {
      if (!a.cliente) accClient_(a);
      const c = a.cliente ? read_('Clientes').find(x => x.id === a.cliente) : null;
      if (c) {
        const txt = cambios.map(k => ({ telefono: 'teléfono', email: 'correo', nombre: 'nombre' }[k] + ': ' + (antes[k] || '—') + ' → ' + a[k])).join(' · ');
        if (cambios.indexOf('telefono') >= 0) c.telefono = a.telefono;
        if (cambios.indexOf('email') >= 0) c.email = [a.email].concat(emailsOf_(c).filter(x => x !== antes.email && x !== a.email)).join(', ');
        c.crm = c.crm || {};
        c.crm.notas = (c.crm.notas || []).concat([note_(null, 'El cliente ha cambiado sus datos desde su área: ' + txt, 'Nota')]);
        update_('Clientes', c);
      }
    }
    if (d.password) {
      if (pwHash_(String(d.actual || ''), a.sal) !== a.hash) fail_('La contraseña actual no es correcta.');
      if (String(d.password).length < 8) fail_('La contraseña debe tener al menos 8 caracteres.');
      a.sal = 's' + secret_().slice(0, 16); a.hash = pwHash_(String(d.password), a.sal);
    }
    update_('Cuentas', a);
    return { cuenta: accOut_(a) };
  });
}

/* ------------------------------------------------------------------ */
/* Solicitudes (lado cliente)                                          */
/* ------------------------------------------------------------------ */

function solByToken_(t) {
  const s = read_('Solicitudes').find(x => x.token && x.token === String(t || ''));
  if (!s) fail_('No encontramos esta solicitud. Revisa el enlace del correo.');
  return s;
}
function solOut_(s, acc) {
  const bruto = bruto_(s.lineas);
  return {
    t: s.token, numero: s.numero, fecha: s.fecha, estado: s.estado, resumen: s.resumen, nombre: s.nombre,
    lineas: s.lineas, bruto: bruto, descuento: s.descuento, total: s.total, vale: s.vale && s.vale.codigo ? { codigo: s.vale.codigo, imp: s.vale.imp } : null, pagar: r2_(s.total - (s.vale && s.vale.imp || 0)), revisado: s.revisado, dia: dd_(s.dia), propuesto: dd_(s.propuesto),
    lugar: P_PLACES[Number(s.sel && s.sel.w)] || '', vehiculo: s.vehiculo, matricula: s.matricula || '', servicio: s.servicio || '',
    fotos: (s.fotos || []).map(f => ({ id: f.id, slot: f.slot })),
    chat: (s.chat || []).map(m => ({ at: m.at, de: m.de, texto: m.texto })),
    cuenta: !!(s.cuenta || acc),
    camping: s.camping ? { estado: s.camping.estado, parcela: s.camping.parcela || '' } : null,
    bienvenida: !s.cuenta && !s.cliente && bruto >= P_MIN_BIENVENIDA ? r2_(bruto * 0.1) : 0
  };
}
function pRequest_(d) {
  const dev = clean_(d.device, 64);
  throttle_('req:' + dev, 5);
  throttle_('req:all', 120);
  const nombre = clean_(d.nombre, 80), tel = clean_(d.telefono, 30), email = clean_(d.email, 120).toLowerCase();
  if (!nombre) fail_('Escribe tu nombre.');
  if (norm_(tel).length < 9) fail_('Escribe un teléfono válido.');
  if (!mailOk_(email)) fail_('Escribe un correo válido: ahí te llega el enlace.');
  if (!d.privacidad) fail_('Acepta la política de privacidad para continuar.');
  const info = ['Furgoneta', 'Cabeza tractora', 'Camión', 'Autobús', 'Flota de empresa', 'Coche de empresa'].indexOf(d.info) >= 0 ? d.info : '';
  const o = origen_(d), empresa = clean_(d.empresa, 120);
  const sel = info ? { w: 2 } : (d.sel || {});
  if (sel.ck !== undefined) { sel.cierre = cierreOk_(sel.ck); delete sel.ck; }
  if (!info && Number(sel.w) === 3) {   // v4.35 · Camping El Escorial (CapFun): solo sus clientes, con parcela y permiso para avisar a recepción
    // v4.39: también desde la web, sin QR (la confirmación de recepción hace de filtro)
    sel.parc = clean_(sel.parc, 40);
    if (!sel.parc) fail_('Escribe tu nº de parcela o de reserva en el camping.');
    if (!sel.campOk) fail_('Marca que aceptas que pasemos tu nombre y tu parcela a la recepción del camping.');
    sel.campOk = true; sel.sm = false; sel.rec = false;
  } else if (!info) { delete sel.parc; delete sel.campOk; }
  if (!info) { sel.enSM = Number(sel.w) !== 3 && !!(sel.enSM || sel.sm); sel.sm = false; }   // v4.37: solo informativo
  if (!info) sel.habitual = read_('Clientes').some(c => (norm_(tel) && norm_(c.telefono) === norm_(tel)) || emailsOf_(c).indexOf(email) >= 0);   // mantenimiento solo para clientes habituales
  const p = info ? { lineas: [{ c: 'Precio a medida · ' + info, imp: 0 }], resumen: 'Información · ' + info } : precio_(sel);
  const veh = info || (sel.tipo === 'coche' ? P_CARS[sel.v][0] : P_NAMES[sel.v]);
  return locked_(() => {
    const all = read_('Solicitudes'), year = new Date().getFullYear();
    let max = 0;
    all.forEach(s => { const m = String(s.numero || '').match(/^S(\d{4})-(\d+)$/); if (m && Number(m[1]) === year) max = Math.max(max, Number(m[2])); });
    const numero = 'S' + year + '-' + ('00' + (max + 1)).slice(-3);
    const acc = read_('Cuentas').find(a => a.email === email && a.activo !== false) || null;
    const clients = read_('Clientes');
    const cl = clients.find(c => (norm_(tel) && norm_(c.telefono) === norm_(tel)) || emailsOf_(c).indexOf(email) >= 0);
    const detalle = [p.resumen, 'Vehículo: ' + [veh, clean_(d.modelo, 80)].filter(Boolean).join(' · '), info ? '' : 'Lugar: ' + P_PLACES[Number(sel.w)] + (sel.rec ? ' (recogida)' : ''), sel.enSM && '📍 Vehículo en San Martín de la Vega (decide si hay descuento al coordinar)', info ? 'Precio a medida' : 'Precio calculado: ' + eurP_(bruto_(p.lineas)), empresa && 'Empresa: ' + empresa, clean_(d.notas, 600) && 'Notas: ' + clean_(d.notas, 600), o.texto].filter(Boolean).join('\n');
    let contacto = '';
    if (cl) {
      cl.crm = cl.crm || {};
      cl.crm.notas = (cl.crm.notas || []).concat([note_(null, 'Nueva solicitud ' + numero + ' desde la app.\n' + detalle, 'Nota')]);
      cl.crm.proxFecha = day_(); cl.crm.proxAccion = 'Revisar solicitud ' + numero;
      update_('Clientes', cl);
    } else {
      const cs = read_('Contactos');
      let c = cs.find(x => !x.cliente && ((norm_(tel) && norm_(x.telefono) === norm_(tel)) || (x.email && String(x.email).toLowerCase() === email)));
      const nota = note_(null, 'Solicitud ' + numero + ' desde la app.\n' + detalle, 'Nota');
      if (c) {
        comReactivar_(c, nota.texto, '', null);
        if (c.fase === 'Ganado' || !c.fase) c.fase = 'Nuevo';
        c.importe = r2_(bruto_(p.lineas) / 1.21); c.proxAccion = 'Revisar solicitud ' + numero; c.proxFecha = day_(); c.revisar = false; c.actualizado = iso_();
        c.evento = calFollow_(c.evento, c.proxFecha, c.proxAccion, c.nombre, c.telefono);
        update_('Contactos', c);
      } else {
        c = { id: 'p-' + uid_().slice(0, 8), nombre: empresa || nombre, tipo: empresa ? 'Empresa' : 'Particular', contacto: empresa ? nombre : '', telefono: tel, email: email, vehiculo: veh, ubicacion: clean_(d.municipio, 80), fase: 'Nuevo', prioridad: 'A', proxAccion: 'Revisar solicitud ' + numero, proxFecha: day_(), origen: o.etiqueta, colaborador: o.colabId, importe: r2_(bruto_(p.lineas) / 1.21), notas: [nota], revisar: false, cliente: '', evento: '', carpeta: '', creado: iso_(), actualizado: iso_(), ref: 'app:' + numero };
        c.evento = calFollow_('', c.proxFecha, c.proxAccion, c.nombre, c.telefono);
        insert_('Contactos', c);
      }
      contacto = c.id;
    }
    let vale = null;
    if (d.vale) {
      const vm = valeFind_(d.vale);
      valeCheck_(vm, email);
      vale = { codigo: vm.codigo, imp: 0 };
      if (!vm.usuario) { vm.usuario = email; vm.movs = (vm.movs || []).concat([{ at: iso_(), texto: 'Indicado en la solicitud ' + numero + ' por ' + nombre }]); if (acc) vm.cuenta = acc.id; update_('Monedero', vm); }
    }
    let vehId = '', vMat = String(d.matricula || '').toUpperCase().trim().slice(0, 20);
    if (!info) {
      const vSel = d.vehiculoId && acc ? read_('Vehiculos').find(x => x.id === d.vehiculoId && x.activo !== false && (x.cuenta === acc.id || (acc.cliente && x.cliente === acc.cliente))) : null;
      const v = vSel || vehAdd_({ cliente: cl ? cl.id : '', cuenta: acc ? acc.id : '', contacto: contacto, tipo: veh, modelo: clean_(d.modelo, 80), matricula: vMat });
      vehId = v.id; vMat = v.matricula || vMat;
    }
    const s = { vehiculoId: vehId, matricula: vMat, servicio: '', vale: vale, id: uid_(), numero: numero, fecha: iso_(), cuenta: acc ? acc.id : '', contacto: contacto, cliente: cl ? cl.id : '', nombre: nombre, telefono: tel, email: email,
      sel: sel, vehiculo: [veh, clean_(d.modelo, 80)].filter(Boolean).join(' · '), resumen: p.resumen, lineas: p.lineas, manual: 0, descuento: null, total: 0,
      estado: 'Recibida', fotos: [], chat: clean_(d.notas, 600) ? [{ at: iso_(), de: 'cliente', texto: clean_(d.notas, 600) }] : [], dia: '', propuesto: '', token: 't' + secret_(), revisado: '', notas: '', carpeta: '', ofertas: !!d.ofertas, actualizado: iso_(), procedencia: o.texto };
    if (typeof refFind_ === 'function' && d.invita) { const r = refFind_(d.invita); if (r && r.email !== email && !(acc && acc.id === r.id)) { s.invita = r.ref; s.procedencia = (s.procedencia ? s.procedencia + ' · ' : '') + 'Invitado por: ' + r.nombre; } }
    recalc_(s, acc);
    insert_('Solicitudes', s);
    if (Number(sel.w) === 3 && typeof campInit_ === 'function') campInit_(s, o);
    const link = clientUrl_() + '#s=' + s.token;
    pmail_(email, 'Hemos recibido tu solicitud ' + numero, 'Solicitud recibida, ' + esc_(nombre.split(' ')[0]), info ? ['Gracias por confiar en Efecto Mariposa.', 'Hemos recibido tu petición de información para <b>' + esc_(info) + '</b>. Te llamamos muy pronto para preparar un precio a medida.', 'Desde tu enlace puedes escribirnos y enviarnos fotos.'] : ['Gracias por confiar en Efecto Mariposa.', 'Tu presupuesto calculado: <b>' + eurP_(s.total) + '</b> (IVA incluido) para ' + esc_(p.resumen) + '.', 'Revisamos tus fotos y lo que has marcado. Si todo cuadra, te lo confirmamos; si no, te llamamos.', 'Desde tu enlace puedes añadir fotos, escribirnos y ver el estado.' + (!acc && bruto_(p.lineas) >= P_MIN_BIENVENIDA ? ' <b>Si creas tu cuenta, tienes un 10 % de descuento en este primer servicio.</b>' : '')], 'Ver mi solicitud', link, 'Solicitud ' + numero);
    pmail_(ownerMail_(), 'Nueva solicitud ' + numero + ' · ' + nombre, 'Nueva solicitud desde la app', ['<b>' + esc_(nombre) + '</b> · ' + esc_(tel) + ' · ' + esc_(email), esc_(detalle).replace(/\n/g, '<br>'), 'Total calculado: <b>' + eurP_(s.total) + '</b>', '<span style="color:#a8842f">' + esc_(o.texto) + '</span>'], 'Abrir EM Operaciones', APP.appUrl + '#/solicitudes', 'Nueva solicitud');
    return { t: s.token, numero: numero };
  });
}
function pView_(d, u, req) {
  const s = solByToken_(d.t);
  let acc = null;
  if (req && req.token) { try { acc = csession_(req); } catch (e) {} }
  const o = solOut_(s, acc);
  if (typeof resOut_ === 'function') o.res = resOut_(s);
  return o;
}
function solFolder_(s) {
  if (s.carpeta) { try { return DriveApp.getFolderById(s.carpeta); } catch (e) {} }
  let parent;
  if (s.cliente) parent = clientFolder_(s.cliente);
  else {
    const c = read_('Contactos').find(x => x.id === s.contacto);
    parent = c ? prospectFolder_(c) : folderNamed_(folderNamed_(rootClientes_(), 'Prospectos'), 'Sin asignar');
    if (c && c.carpeta) { try { update_('Contactos', c); } catch (e) {} }
  }
  const f = folderNamed_(parent, 'Solicitud ' + s.numero);
  s.carpeta = f.getId();
  return f;
}
function pPhoto_(d) {
  throttle_('ph:' + clean_(d.t, 80), 40);
  const s0 = solByToken_(d.t);
  if (['Hecha', 'Rechazada', 'Cancelada'].indexOf(s0.estado) >= 0) fail_('Esta solicitud ya está cerrada.');
  if ((s0.fotos || []).length >= 20) fail_('Ya hay 20 fotos. Si necesitas más, escríbenos.');
  const m = String(d.data || '').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  const t = String(d.thumb || '').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m || m[2].length > 6000000) fail_('Imagen no válida o demasiado grande.');
  const id = safeId_(d.photoId), slot = clean_(d.slot, 40) || 'Foto';
  if ((s0.fotos || []).some(f => f.id === id)) return { ok: true };
  if (!s0.carpeta) locked_(() => { const s = solByToken_(d.t); if (!s.carpeta) { solFolder_(s); update_('Solicitudes', s); } s0.carpeta = s.carpeta; });
  const folder = DriveApp.getFolderById(s0.carpeta);
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], slot + ' ' + id.slice(0, 4) + '.jpg'));
  let mini = '';
  if (t && t[2].length < 300000) mini = folderNamed_(folder, 'miniaturas').createFile(Utilities.newBlob(Utilities.base64Decode(t[2]), 'image/' + t[1], id + '.jpg')).getId();
  return locked_(() => {
    const s = solByToken_(d.t);
    if ((s.fotos || []).some(f => f.id === id)) return { ok: true };
    s.fotos = (s.fotos || []).concat([{ id: id, slot: slot, archivo: file.getId(), mini: mini, at: iso_() }]);
    s.actualizado = iso_();
    update_('Solicitudes', s);
    return { ok: true, n: s.fotos.length };
  });
}
function photoData_(s, id) {
  const f = (s.fotos || []).find(x => x.id === id);
  if (!f) fail_('Foto no encontrada.');
  return { data: dataUri_(f.mini || f.archivo) };
}
function pPhotoGet_(d) { return photoData_(solByToken_(d.t), clean_(d.id, 60)); }
function pMsg_(d) {
  throttle_('msg:' + clean_(d.t, 80), 30);
  const texto = clean_(d.texto, 1000);
  if (!texto) fail_('Escribe el mensaje.');
  return locked_(() => {
    const s = solByToken_(d.t);
    if ((s.chat || []).length >= 200) fail_('Conversación completa. Llámanos al 614 065 526.');
    s.chat = (s.chat || []).concat([{ at: iso_(), de: 'cliente', texto: texto }]);
    s.actualizado = iso_();
    update_('Solicitudes', s);
    pmail_(ownerMail_(), 'Mensaje de ' + s.nombre + ' · ' + s.numero, 'Nuevo mensaje en ' + esc_(s.numero), ['<b>' + esc_(s.nombre) + '</b> escribe:', esc_(texto)], 'Abrir la solicitud', APP.appUrl + '#/solicitud/' + s.id, 'Mensaje');
    return solOut_(s);
  });
}
function pAccept_(d) {
  const dia = dayOk_(d.dia);
  if (!dia || dia <= day_()) fail_('Elige un día a partir de mañana.');
  return locked_(() => {
    const s = solByToken_(d.t);
    if (typeof campBlock_ === 'function') campBlock_(s);
    if (s.estado !== 'Presupuesto revisado') fail_('Primero revisamos tu presupuesto. Te avisamos por correo.');
    s.estado = 'Aceptada'; s.propuesto = dia; s.actualizado = iso_();
    s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Presupuesto aceptado. Día propuesto: ' + dia.split('-').reverse().join('/') + (d.franja ? ' (' + clean_(d.franja, 20) + ')' : '') + '.' }]);
    update_('Solicitudes', s);
    if (s.contacto) {
      const c = read_('Contactos').find(x => x.id === s.contacto);
      if (c) { c.fase = 'Negociando'; c.proxAccion = 'Confirmar día ' + s.numero; c.proxFecha = day_(); c.notas = (c.notas || []).concat([note_(null, 'Acepta el presupuesto ' + s.numero + ' (' + eurP_(s.total) + '). Propone el ' + dia + '.', 'Nota')]); c.actualizado = iso_(); c.evento = calFollow_(c.evento, c.proxFecha, c.proxAccion, c.nombre, c.telefono); update_('Contactos', c); }
    }
    pmail_(ownerMail_(), '✔ ' + s.nombre + ' acepta ' + s.numero, 'Presupuesto aceptado', ['<b>' + esc_(s.nombre) + '</b> acepta ' + esc_(s.numero) + ' por <b>' + eurP_(s.total) + '</b>.', 'Día propuesto: <b>' + dia.split('-').reverse().join('/') + '</b>' + (d.franja ? ' · ' + esc_(d.franja) : '') + '. Confírmalo desde la app.'], 'Confirmar día', APP.appUrl + '#/solicitud/' + s.id, 'Aceptado');
    return solOut_(s);
  });
}

/* ------------------------------------------------------------------ */
/* Bandeja de solicitudes (dirección)                                  */
/* ------------------------------------------------------------------ */

function solAdmin_(s) {
  const o = solOut_(s);
  o.id = s.id; o.telefono = s.telefono; o.email = s.email; o.contacto = s.contacto; o.cliente = s.cliente; o.sel = s.sel; o.manual = s.manual || 0; o.notas = s.notas; o.cuentaId = s.cuenta; o.vehiculoId = s.vehiculoId || ''; o.servicioId = s.servicio || ''; o.procedencia = s.procedencia || '';
  if (s.camping) o.camping = { estado: s.camping.estado, parcela: s.camping.parcela || '', por: s.camping.por || '', at: s.camping.at || '', avisos: Number(s.camping.avisos) || 0, entradas: s.camping.entradas || [] };   // v4.35 · v4.39 entradas
  if (typeof resOut_ === 'function') { o.res = resOut_(s); o.reservaRaw = s.reserva || null; o.senalRaw = s.senal || null; o.horasMan = s.horas || ''; o.horasEst = horasDe_(s, resCfg_()); o.facturaFinal = s.factura || ''; }
  return o;
}
function solList_(d, u) {
  admin_(u);
  return read_('Solicitudes').sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 300).map(s => ({ id: s.id, numero: s.numero, fecha: s.fecha, nombre: s.nombre, resumen: s.resumen, estado: s.estado, total: s.total, fotos: (s.fotos || []).length, dia: dd_(s.dia), propuesto: dd_(s.propuesto), nuevo: (s.chat || []).length && s.chat[s.chat.length - 1].de === 'cliente', contacto: s.contacto || '', cliente: s.cliente || '', servicio: s.servicio || '' }));
}
function solGet_(d, u) {
  admin_(u);
  const s = read_('Solicitudes').find(x => x.id === d.id);
  if (!s) fail_('Solicitud no encontrada.');
  return solAdmin_(s);
}
function solPhoto_(d, u) {
  admin_(u);
  const s = read_('Solicitudes').find(x => x.id === d.id);
  if (!s) fail_('Solicitud no encontrada.');
  const f = (s.fotos || []).find(x => x.id === d.foto);
  if (!f) fail_('Foto no encontrada.');
  return { data: dataUri_(d.grande ? f.archivo : (f.mini || f.archivo)) };
}
/** Enrique revisa: ajusta líneas y descuento manual, y envía el presupuesto revisado. */
function solReview_(d, u) {
  admin_(u);
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s) fail_('Solicitud no encontrada.');
    if (Array.isArray(d.lineas)) {
      const L = d.lineas.map(l => ({ c: clean_(l.c, 120), imp: money_(l.imp) })).filter(l => l.c);
      if (!L.length) fail_('El presupuesto necesita al menos una línea.');
      s.lineas = L;
    }
    if (d.manual !== undefined) s.manual = [0, 5, 10, 15, 20].indexOf(Number(d.manual)) >= 0 ? Number(d.manual) : 0;
    const acc = s.cuenta ? read_('Cuentas').find(a => a.id === s.cuenta) : null;
    recalc_(s, acc);
    if (d.notas !== undefined) s.notas = clean_(d.notas, 1000);
    if (d.enviar) {
      s.estado = 'Presupuesto revisado'; s.revisado = iso_();
      if (d.mensaje) s.chat = (s.chat || []).concat([{ at: iso_(), de: 'enrique', texto: clean_(d.mensaje, 1000) }]);
      s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Presupuesto revisado: ' + eurP_(s.total) + ' IVA incluido.' }]);
      pmail_(s.email, 'Tu presupuesto revisado · ' + s.numero, 'Tu presupuesto está listo', ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', 'Hemos revisado tus fotos y tu solicitud. Total: <b>' + eurP_(s.total) + '</b> (IVA incluido).', d.mensaje ? esc_(clean_(d.mensaje, 1000)) : '', 'Si te parece bien, acéptalo con un toque y elige el día que mejor te venga.'].filter(Boolean), 'Ver y aceptar', clientUrl_() + '#s=' + s.token, 'Presupuesto revisado');
      if (s.contacto) {
        const c = read_('Contactos').find(x => x.id === s.contacto);
        if (c) { c.fase = 'Presupuesto enviado'; c.importe = r2_(s.total / 1.21); c.proxAccion = 'Seguimiento ' + s.numero; c.proxFecha = shift_(day_(), 3); c.notas = (c.notas || []).concat([note_(u, 'Presupuesto revisado enviado: ' + eurP_(s.total) + '.', 'Correo')]); c.actualizado = iso_(); c.evento = calFollow_(c.evento, c.proxFecha, c.proxAccion, c.nombre, c.telefono); update_('Contactos', c); }
      }
    }
    s.actualizado = iso_();
    update_('Solicitudes', s);
    return solAdmin_(s);
  });
}
function solMsg_(d, u) {
  admin_(u);
  const texto = clean_(d.texto, 1000);
  if (!texto) fail_('Escribe el mensaje.');
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s) fail_('Solicitud no encontrada.');
    s.chat = (s.chat || []).concat([{ at: iso_(), de: 'enrique', texto: texto }]);
    s.actualizado = iso_();
    update_('Solicitudes', s);
    pmail_(s.email, 'Mensaje de Efecto Mariposa · ' + s.numero, 'Tienes un mensaje', ['Hola, ' + esc_(s.nombre.split(' ')[0]) + ':', esc_(texto)], 'Ver y responder', clientUrl_() + '#s=' + s.token, s.numero);
    return solAdmin_(s);
  });
}
/** Programar (con día), marcar hecha (pasa a cliente) o rechazar/cancelar. */
function solState_(d, u) {
  admin_(u);
  const estado = String(d.estado || '');
  if (P_ESTADOS.indexOf(estado) < 0) fail_('Estado no válido.');
  return locked_(() => {
    const cur = read_('Solicitudes').find(x => x.id === d.id);
    if (!cur) fail_('Solicitud no encontrada.');
    if (estado === 'Hecha') { solDoneCore_(cur, u); update_('Solicitudes', cur); return solAdmin_(cur); }
    const diaAntes = dd_(cur.dia), estabaProgramada = cur.estado === 'Programada';
    cur.estado = estado; cur.actualizado = iso_();
    if (estado === 'Programada' && estabaProgramada && diaAntes && dayOk_(d.dia) && dayOk_(d.dia) !== diaAntes) {
      const dia = dayOk_(d.dia);
      cur.dia = dia; cur.actualizado = iso_();
      cur.chat = (cur.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Cita cambiada del ' + diaAntes.split('-').reverse().join('/') + ' al ' + dia.split('-').reverse().join('/') + '.' }]);
      cur.evento = calService_(cur.evento, dia, cur);
      if (d.avisar !== false) pmail_(cur.email, 'Cambio de día · ' + dia.split('-').reverse().join('/'), 'Hemos cambiado el día de tu servicio', ['Hola, ' + esc_(cur.nombre.split(' ')[0]) + ':', 'Tu servicio pasa del ' + diaAntes.split('-').reverse().join('/') + ' al <b>' + dia.split('-').reverse().join('/') + '</b> · ' + esc_(P_PLACES[Number(cur.sel && cur.sel.w)] || '') + '.', 'Si este día no te viene bien, contéstanos desde tu enlace o por WhatsApp.'], 'Ver mi solicitud', clientUrl_() + '#s=' + cur.token, 'Cambio de día');
      if (cur.contacto) { const c = read_('Contactos').find(x => x.id === cur.contacto); if (c && ['Ganado', 'Perdido', 'Archivado'].indexOf(c.fase) < 0) { c.proxAccion = 'Servicio programado ' + dia.split('-').reverse().join('/'); c.proxFecha = dia; c.actualizado = iso_(); update_('Contactos', c); } }
      update_('Solicitudes', cur);
      return solAdmin_(cur);
    }
    if (estado === 'Aceptada' && estabaProgramada) {   // «Dejar pendiente»: se quita la cita y vuelve a «confirmar día»
      if (cur.evento) { try { const cal = cal_(), ev = cal ? cal.getEventById(cur.evento) : null; if (ev) ev.deleteEvent(); } catch (e) { console.error(e); } cur.evento = ''; }
      cur.chat = (cur.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Cita del ' + (diaAntes ? diaAntes.split('-').reverse().join('/') : '—') + ' sin fecha por ahora: queda pendiente de confirmar día' + (clean_(d.motivo, 200) ? ' (' + clean_(d.motivo, 200) + ')' : '') + '.' }]);
      cur.propuesto = ''; cur.dia = '';
      update_('Solicitudes', cur);
      return solAdmin_(cur);
    }
    if (estado === 'Cancelada' && cur.evento) {
      try { const cal = cal_(), ev = cal ? cal.getEventById(cur.evento) : null; if (ev) ev.deleteEvent(); } catch (e) { console.error(e); }
      cur.evento = '';
    }
    if (estado === 'Cancelada') {
      const motivo = clean_(d.motivo, 200);
      cur.chat = (cur.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Cita cancelada' + (diaAntes ? ' (era el ' + diaAntes.split('-').reverse().join('/') + ')' : '') + (motivo ? ': ' + motivo : '') + '.' }]);
      if (d.avisar) pmail_(cur.email, 'Servicio cancelado · ' + cur.numero, 'Tu cita queda cancelada', ['Hola, ' + esc_(cur.nombre.split(' ')[0]) + ':', 'Hemos cancelado tu cita' + (diaAntes ? ' del <b>' + diaAntes.split('-').reverse().join('/') + '</b>' : '') + '.' + (motivo ? ' ' + esc_(motivo) : ''), 'Cuando quieras retomarla, escríbenos desde tu enlace o por WhatsApp y buscamos otro día.'], 'Ver mi solicitud', clientUrl_() + '#s=' + cur.token, 'Cita cancelada');
      cur.dia = '';
    }
    if (estado === 'Programada') {
      const dia = dayOk_(d.dia) || dd_(cur.propuesto);
      if (!dia) fail_('Indica el día.');
      cur.dia = dia;
      cur.chat = (cur.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Servicio confirmado para el ' + dia.split('-').reverse().join('/') + '.' }]);
      cur.evento = calService_(cur.evento, dia, cur);
      pmail_(cur.email, 'Servicio confirmado · ' + dia.split('-').reverse().join('/'), 'Tu servicio está confirmado', ['Hola, ' + esc_(cur.nombre.split(' ')[0]) + ':', 'Te esperamos el <b>' + dia.split('-').reverse().join('/') + '</b> · ' + esc_(P_PLACES[Number(cur.sel && cur.sel.w)] || '') + '.', 'Total: <b>' + eurP_(cur.total) + '</b> (IVA incluido). El día antes te recordamos cómo dejarlo preparado.'], 'Ver mi solicitud', clientUrl_() + '#s=' + cur.token, 'Confirmado');
      if (cur.contacto) { const c = read_('Contactos').find(x => x.id === cur.contacto); if (c && ['Ganado', 'Perdido', 'Archivado'].indexOf(c.fase) < 0) { c.fase = 'Negociando'; c.proxAccion = 'Servicio programado ' + dia.split('-').reverse().join('/'); c.proxFecha = dia; c.actualizado = iso_(); update_('Contactos', c); } }
    }
    if ((estado === 'Rechazada' || estado === 'Cancelada') && cur.contacto) {
      const c = read_('Contactos').find(x => x.id === cur.contacto);
      if (c && !c.cliente) { c.notas = (c.notas || []).concat([note_(u, 'Solicitud ' + cur.numero + ' ' + estado.toLowerCase() + '.', 'Nota')]); c.actualizado = iso_(); update_('Contactos', c); }
    }
    update_('Solicitudes', cur);
    return solAdmin_(cur);
  });
}

/* ================================================================== */
/* Hilo único: solicitud → servicio → entrega → cliente                */
/* (estas funciones se llaman ya dentro de un bloqueo)                 */
/* ================================================================== */

/** Crea la ficha de cliente a partir del prospecto (sin marcarlo aún como ganado). */
function clientFromContact_(c, u) {
  const clients = read_('Clientes');
  let cl = clients.find(x => (c.telefono && norm_(x.telefono) === norm_(c.telefono)) || (c.email && emailsOf_(x).indexOf(String(c.email).toLowerCase()) >= 0));
  if (!cl) {
    const empresa = c.tipo && c.tipo !== 'Particular';
    cl = { colaborador: c.colaborador || '', colabDesde: c.colaborador ? day_() : '', id: 'c-' + uid_().slice(0, 8), nombre: c.nombre, tipo: empresa ? 'empresa' : 'particular', protocolo: 'general', tipos: TIPOS_GENERAL, contacto: c.contacto || c.nombre, telefono: c.telefono || '', email: c.email || '', revisor: '', carpeta: '', activo: true, creado: iso_(), avisos: true, nif: '', direccion: '', ritmo: '', ultimo: '', crm: { notas: (c.notas || []).concat([note_(u, 'Ficha creada desde el prospecto para su primer servicio.', 'Nota')]) }, tarifa: {} };
    insert_('Clientes', cl);
  }
  c.cliente = cl.id; c.actualizado = iso_();
  update_('Contactos', c);
  return cl.id;
}
/** Para empezar el servicio de una solicitud: devuelve el cliente (creando su ficha si hace falta). */
function solClient_(solId, u) {
  const s = read_('Solicitudes').find(x => x.id === solId);
  if (!s) fail_('Solicitud no encontrada.');
  if (!s.cliente) {
    const c = s.contacto ? read_('Contactos').find(x => x.id === s.contacto) : null;
    s.cliente = c ? (c.cliente || clientFromContact_(c, u)) : clientFromContact_({ nombre: s.nombre, telefono: s.telefono, email: s.email, tipo: 'Particular', notas: [] }, u);
    update_('Solicitudes', s);
  }
  if (s.cuenta) { const a = read_('Cuentas').find(x => x.id === s.cuenta); if (a && !a.cliente) { a.cliente = s.cliente; update_('Cuentas', a); } }
  if (s.vehiculoId) { const v = read_('Vehiculos').find(x => x.id === s.vehiculoId); if (v && !v.cliente) { v.cliente = s.cliente; update_('Vehiculos', v); } }
  return s.cliente;
}
function solLink_(solId, serviceId) {
  const s = read_('Solicitudes').find(x => x.id === solId);
  if (!s) return;
  s.servicio = serviceId; s.actualizado = iso_();
  s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: '¡Empezamos! Ya puedes seguir tu servicio en directo desde tu área.' }]);
  update_('Solicitudes', s);
}
/** Cierre de la solicitud: vale, bienvenida, cuenta y prospecto → cliente. */
function solDoneCore_(cur, u) {
  if (!cur.cliente) {
    const c = cur.contacto ? read_('Contactos').find(x => x.id === cur.contacto) : null;
    cur.cliente = c ? (c.cliente || clientFromContact_(c, u)) : '';
  }
  cur.estado = 'Hecha'; cur.actualizado = iso_();
  if (!cur.invita && cur.cuenta) { const ca = read_('Cuentas').find(x => x.id === cur.cuenta); if (ca && ca.invitadoPor) cur.invita = ca.invitadoPor; }
  try { if (typeof invitaPremio_ === 'function') invitaPremio_(cur); } catch (e) { console.error(e); }
  if (cur.bono && cur.bono.id && !cur.bono.usado) {
    const m = read_('Monedero').find(x => x.id === cur.bono.id && x.tipo === 'bono');
    if (m && Number(m.usadas) < Number(m.visitas)) {
      m.usadas = Number(m.usadas || 0) + 1;
      m.movs = (m.movs || []).concat([{ at: iso_(), k: cur.bono.k, texto: 'Visita ' + m.usadas + ' de ' + m.visitas + ' · ' + cur.bono.srv + ' (' + cur.numero + ')' }]);
      update_('Monedero', m);
      cur.bono = Object.assign({}, cur.bono, { usado: true });
    }
  }
  if (cur.vale && cur.vale.codigo && !cur.vale.usado) {
    const vm = valeFind_(cur.vale.codigo);
    const imp = vm ? r2_(Math.min(Number(vm.saldo), cur.vale.imp || 0)) : 0;
    if (vm && imp > 0) { vm.saldo = r2_(Number(vm.saldo) - imp); vm.cliente = vm.cliente || cur.cliente; vm.movs = (vm.movs || []).concat([{ at: iso_(), texto: 'Usado en ' + cur.numero + ' (' + cur.nombre + ')', imp: -imp }]); update_('Monedero', vm); }
    cur.vale.imp = imp; cur.vale.usado = iso_();
  }
  if (cur.cuenta) {
    const a = read_('Cuentas').find(x => x.id === cur.cuenta);
    if (a) { if (cur.descuento && /Bienvenida/.test(cur.descuento.n) && !a.bienvenida) a.bienvenida = iso_(); if (!a.cliente) a.cliente = cur.cliente; update_('Cuentas', a); }
  }
  if (cur.contacto) {
    const c = read_('Contactos').find(x => x.id === cur.contacto);
    if (c && c.fase !== 'Ganado') { c.fase = 'Ganado'; c.cliente = c.cliente || cur.cliente; c.proxFecha = ''; c.notas = (c.notas || []).concat([note_(u && u.nombre ? u : null, 'Primer servicio entregado (' + cur.numero + '): ya es cliente.', 'Nota')]); c.actualizado = iso_(); c.evento = calFollow_(c.evento, '', '', c.nombre, ''); update_('Contactos', c); }
  }
}
/** Se llama al entregar un servicio (firma del equipo o del cliente). */
function solDelivered_(svc, u) {
  const s = read_('Solicitudes').find(x => x.servicio === svc.id && x.estado !== 'Hecha');
  if (!s) return;
  solDoneCore_(s, u);
  s.chat = (s.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Servicio entregado. ¡Gracias por confiar en Efecto Mariposa!' }]);
  update_('Solicitudes', s);
  if (typeof facturaFinalLuego_ === 'function') facturaFinalLuego_(s.id);
}
/** Traduce lo que contrató el cliente al servicio de operaciones (tipo, extras, alcance). */
function solToService_(s) {
  const sel = s.sel || {}, coche = sel.tipo === 'coche';
  const inten = coche ? Number(sel.s) >= 2 : Number(sel.s) === 2;
  const ext = coche ? [1, 3].indexOf(Number(sel.s)) >= 0 : Number(sel.ex) > 0;
  const tipo = (ext ? 'Integral ' : 'Interior ') + (inten ? 'profundo' : 'completo');
  const xt = (Array.isArray(sel.xt) ? sel.xt : []).map(x => ({ 49: 'oz', 59: 'pl', 39: 'fr' }[x] || String(x)));
  const extras = [];
  if (!coche && (Number(sel.seat) || inten)) extras.push('Extracción tapicerías');
  if (coche && (sel.ex || []).indexOf('tap') >= 0) extras.push('Extracción tapicerías');
  if (Number(sel.bed)) extras.push('Colchones');
  if (inten || xt.indexOf('oz') >= 0) extras.push('Ozono');
  if (inten && !coche && Number(sel.v) >= 5) extras.push('Desmontaje autorizado');
  if (xt.indexOf('pl') >= 0) extras.push('Recuperación de plásticos');
  if (xt.indexOf('fr') >= 0) extras.push('Frigorífico con exceso de suciedad');
  const veh = coche ? 'Coche' : Number(sel.v) <= 2 ? 'Camper' : Number(sel.v) <= 4 ? 'Caravana' : 'Autocaravana';
  const v = s.vehiculoId ? read_('Vehiculos').find(x => x.id === s.vehiculoId) : null;
  return { tipo: tipo, extras: extras, exterior: ext, vehiculo: veh, suciedad: ['Normal', 'Elevado', 'Intensivo'][Number(sel.st) || 0],
    matricula: (v && v.matricula) || s.matricula || '', modelo: (v && v.modelo) || '',
    alcance: s.numero + ' · ' + s.resumen + (s.lineas || []).filter(l => !/^(Interior|Mantenimiento)/.test(l.c)).map(l => '\n· ' + l.c).join('') };
}
/** Servicios programados (aún sin empezar) para la pantalla de Servicio nuevo e Inicio. Sin precios. */
function programados_(u) {
  if (u.rol !== 'admin' && (u.acceso || []).indexOf(PARTICULARES) < 0) return [];
  const lim = shift_(day_(), 7);
  return read_('Solicitudes').filter(s => s.estado === 'Programada' && !s.servicio && dd_(s.dia) && dd_(s.dia) <= lim).sort((a, b) => dd_(a.dia).localeCompare(dd_(b.dia)))
    .map(s => Object.assign({ id: s.id, numero: s.numero, nombre: s.nombre, telefono: s.telefono, dia: dd_(s.dia), cliente: s.cliente || '', lugar: P_PLACES[Number(s.sel && s.sel.w)] || '' }, solToService_(s)));
}

function calService_(eventId, dia, s) {
  const cal = cal_();
  if (!cal) return eventId || '';
  try {
    let ev = eventId ? cal.getEventById(eventId) : null;
    const title = 'Servicio · ' + s.nombre + ' · ' + s.resumen, day = new Date(dia + 'T12:00:00Z');
    const desc = s.numero + ' · ' + eurP_(s.total) + '\nTeléfono: ' + s.telefono + '\nLugar: ' + (P_PLACES[Number(s.sel && s.sel.w)] || '');
    const r = s.reserva && s.reserva.dia === dia && typeof dt_ === 'function' ? s.reserva : null;
    if (r) { if (ev) { try { ev.deleteEvent(); } catch (e) {} } ev = cal.createEvent(title, dt_(dia, Number(r.hora)), dt_(dia, Number(r.hora) + Number(r.horas || 2)), { description: desc }); try { ev.setColor(CalendarApp.EventColor.GREEN); } catch (e) {} return ev.getId(); }
    if (ev) { ev.setTitle(title); ev.setAllDayDate(day); ev.setDescription(desc); return ev.getId(); }
    ev = cal.createAllDayEvent(title, day, { description: desc });
    try { ev.setColor(CalendarApp.EventColor.GREEN); } catch (e) {}
    return ev.getId();
  } catch (e) { console.error(e); return eventId || ''; }
}

/* ================================================================== */
/* Fase 2 · Área del cliente completa                                  */
/* Servicios, documentos, incidencias con respuesta, firma, monedero   */
/* ================================================================== */

const RET_DIAS = { particular: 30, empresa: 90 };   // días que se guardan las fotos tras la entrega
const PERMISOS = ['responsable', 'coordinador', 'ver'];
function permiso_(u) { return PERMISOS.indexOf(u && u.permiso) >= 0 ? u.permiso : 'coordinador'; }

Object.assign(PORTAL_OPEN, { pIncReply: 1, pSign: 1, cFile: 1, cCanjear: 1, pVale: 1 });
Object.assign(PORTAL_ACTIONS, {
  pIncReply: pIncReply_, pSign: pSign_, cFile: cFile_, cCanjear: cCanjear_,
  clientPreview: clientPreview_, pVale: pVale_,
  cliIncReply: cliIncReply_, cliSign: cliSign_, cliFacturas: cliFacturas_, cliFile: cliFile_, cliPedir: cliPedir_,
  walletList: walletList_, walletSave: walletSave_, walletUse: walletUse_, offerSave: offerSave_, offerSend: offerSend_
});

function portalMigrate_() {
  try {
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'limpiarFotos')) ScriptApp.newTrigger('limpiarFotos').timeBased().everyDays(1).atHour(4).create();
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'tareasPortal')) ScriptApp.newTrigger('tareasPortal').timeBased().everyHours(1).create();
  } catch (e) { console.error('Trigger limpiarFotos: ' + e); }
}

function fillFicha_(c, a) {
  const add = [];
  if (!c.telefono && a.telefono) { c.telefono = a.telefono; add.push('teléfono ' + a.telefono); }
  if (!emailsOf_(c).length && a.email) { c.email = a.email; add.push('correo ' + a.email); }
  if (!add.length) return false;
  c.crm = c.crm || {};
  c.crm.notas = (c.crm.notas || []).concat([note_(null, 'Ha creado su cuenta en el área de clientes. Se añade a la ficha: ' + add.join(' y ') + '.', 'Nota')]);
  return true;
}
function accClient_(a) {
  if (a.cliente) return a.cliente;
  const cl = read_('Clientes').find(c => c.tipo === 'particular' && ((a.telefono && norm_(c.telefono) === norm_(a.telefono)) || emailsOf_(c).indexOf(a.email) >= 0));
  if (!cl) return '';
  locked_(() => { const x = read_('Cuentas').find(y => y.id === a.id); if (x && !x.cliente) { x.cliente = cl.id; update_('Cuentas', x); } const c = read_('Clientes').find(y => y.id === cl.id); if (c && fillFicha_(c, a)) update_('Clientes', c); });
  a.cliente = cl.id;
  return cl.id;
}
function linkOk_(s) { return !s.cerrado || Date.now() <= Date.parse(linkExpires_(s)); }
function walletOut_(m) {
  const tot = Number(m.total) || 0, pag = Number(m.pagado) || 0, rest = Math.max(1, (Number(m.visitas) || 0) - (Number(m.usadas) || 0));
  return { estado: m.tipo === 'regalo' ? valeEstado_(m) : bonoEstado_(m), total: tot, pagado: pag, ref: m.ref || '', matricula: m.matricula || '', comp: m.comp || null, porVisita: tot ? r2_(Math.max(0, tot - pag) / rest) : 0, usuario: m.usuario || '', id: m.id, tipo: m.tipo, nombre: m.nombre, codigo: m.tipo === 'regalo' ? m.codigo : '', visitas: Number(m.visitas) || 0, usadas: Number(m.usadas) || 0, saldo: Number(m.saldo) || 0, inicial: Number(m.inicial) || 0, caduca: dd_(m.caduca), para: m.para || '', de: m.de || '',
    movs: (m.movs || []).map((x, i) => ({ i: i, at: x.at, texto: x.texto, imp: x.imp || 0, factura: x.factura || '' })).slice(-12),
    lineas: m.tipo === 'bono' ? bonoLineas_(m) : [], matriculas: String(m.matricula || '').split(' / ').filter(Boolean) };
}

/* ------------------------------------------------------------------ */
/* Usar el bono desde el área de cliente                               */
/* ------------------------------------------------------------------ */
const SOL_ABIERTA_ = s => ['Hecha', 'Rechazada', 'Cancelada'].indexOf(s.estado) < 0;
/** Servicios del bono con lo que queda de cada uno (descontando las visitas ya pedidas y sin hacer). */
function bonoLineas_(m, sols) {
  const comp = m.comp && Array.isArray(m.comp.comp) ? m.comp.comp : null;
  const coche = !!(m.comp && m.comp.tipo === 'coche');
  const base = comp ? comp.map((c, k) => ({ k: k, srv: c.srv, n: Number(c.n) || 0, code: coche ? P_CSRV.indexOf(c.srv) : SRV_N.indexOf(c.srv) }))
    : [{ k: 0, srv: 'Visita del bono', n: Number(m.visitas) || 0, code: -1 }];
  sols = sols || read_('Solicitudes');
  const pedidas = sols.filter(x => x.bono && x.bono.id === m.id && SOL_ABIERTA_(x) && !x.bono.usado);
  const hechas = (m.movs || []).filter(x => x.k != null);
  let libres = Math.max(0, (Number(m.visitas) || 0) - (Number(m.usadas) || 0) - pedidas.length);
  return base.map(l => {
    const usadas = hechas.filter(x => Number(x.k) === l.k).length, enCurso = pedidas.filter(x => Number(x.bono.k) === l.k).length;
    const quedan = Math.max(0, Math.min(l.n - usadas - enCurso, libres));
    return { k: l.k, srv: l.srv, n: l.n, usadas: usadas, enCurso: enCurso, quedan: quedan };
  });
}
function cBonoUsar_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  throttle_('bonous:' + a.id, 6);
  return locked_(() => {
    const m = read_('Monedero').find(x => x.id === d.id && x.tipo === 'bono' && x.activo !== false && (x.cuenta === a.id || x.usuario === a.email));
    if (!m) fail_('Bono no encontrado.');
    const est = bonoEstado_(m);
    if (est === 'Pendiente de pago') fail_('Tu bono se activa en cuanto recibamos el primer pago. Te avisamos por correo.');
    if (est !== 'Activo') fail_('Este bono está ' + est.toLowerCase() + '.');
    const sols = read_('Solicitudes');
    const l = bonoLineas_(m, sols).find(x => x.k === Number(d.k));
    if (!l) fail_('Elige qué servicio quieres.');
    if (!(l.quedan > 0)) fail_('Ya no te quedan visitas de ese servicio.');
    const w = [0, 1, 2].indexOf(Number(d.w)) >= 0 ? Number(d.w) : 2;
    const mats = String(m.matricula || '').split(' / ').filter(Boolean);
    const mat = mats.indexOf(String(d.matricula || '').toUpperCase()) >= 0 ? String(d.matricula).toUpperCase() : mats[0] || '';
    const dia = dayOk_(d.dia) || '';
    if (dia && dia < day_()) fail_('Elige una fecha a partir de hoy.');
    const comp = m.comp || {}, coche = comp.tipo === 'coche';
    const vIdx = coche ? P_CARS.findIndex(c => c[0] === comp.vehiculo) : P_NAMES.indexOf(comp.vehiculo);
    const sel = coche ? { tipo: 'coche', v: Math.max(0, vIdx), s: Math.max(0, l.code), seats: 0, ex: [], w: w } : { tipo: 'auto', v: vIdx >= 0 ? vIdx : 5, a: Number(comp.antiguedad) || 0, st: 0, s: l.code >= 0 ? l.code : 1, ex: 0, seat: 0, bed: 0, xt: [], w: w };
    const rest = Math.max(1, (Number(m.visitas) || 0) - (Number(m.usadas) || 0));
    const cobro = m.total ? r2_(Math.max(0, Number(m.total) - Number(m.pagado || 0)) / rest) : 0;
    const year = new Date().getFullYear();
    let max = 0;
    sols.forEach(x => { const q = String(x.numero || '').match(/^S(\d{4})-(\d+)$/); if (q && Number(q[1]) === year) max = Math.max(max, Number(q[2])); });
    const numero = 'S' + year + '-' + ('00' + (max + 1)).slice(-3);
    const cid = accClient_(a);
    const veh = comp.vehiculo || 'Vehículo del bono';
    const v = read_('Vehiculos').find(x => x.activo !== false && mat && String(x.matricula).toUpperCase() === mat && (x.cuenta === a.id || (cid && x.cliente === cid)));
    const visita = (Number(m.usadas) || 0) + bonoLineas_(m, sols).reduce((t, x) => t + x.enCurso, 0) + 1;
    const notas = clean_(d.notas, 600);
    const resumen = 'Bono ' + m.ref + ' · ' + l.srv;
    const lineas = [{ c: l.srv + ' · ' + veh + ' (bono ' + m.ref + ', visita ' + visita + ' de ' + m.visitas + ')', imp: 0 }].concat(cobro ? [{ c: 'Parte del bono que se paga en esta visita', imp: cobro }] : []);
    const s = { id: uid_(), numero: numero, fecha: iso_(), cuenta: a.id, contacto: '', cliente: cid || '', nombre: a.nombre, telefono: a.telefono || '', email: a.email,
      sel: sel, vehiculo: veh, resumen: resumen, lineas: lineas, manual: 0, descuento: null, total: cobro, estado: dia ? 'Aceptada' : 'Aceptada',
      fotos: [], chat: [{ at: iso_(), de: 'sistema', texto: 'Visita pedida con el bono ' + m.ref + ': ' + l.srv + (dia ? ' · día preferido ' + dia.split('-').reverse().join('/') : '') + '.' }].concat(notas ? [{ at: iso_(), de: 'cliente', texto: notas }] : []),
      dia: '', propuesto: dia, token: 't' + secret_(), revisado: iso_(), notas: '', carpeta: '', ofertas: false, evento: '', actualizado: iso_(), vale: null, procedencia: 'Bono ' + m.ref,
      vehiculoId: v ? v.id : '', matricula: mat, servicio: '', bono: { id: m.id, ref: m.ref, k: l.k, srv: l.srv, cobro: cobro, usado: false } };
    insert_('Solicitudes', s);
    m.movs = (m.movs || []).concat([{ at: iso_(), texto: 'Visita pedida desde el área: ' + l.srv + ' (' + numero + ')' }]);
    update_('Monedero', m);
    if (cid) { const cl = read_('Clientes').find(x => x.id === cid); if (cl) { cl.crm = cl.crm || {}; cl.crm.proxFecha = day_(); cl.crm.proxAccion = 'Programar visita del bono ' + m.ref + ' (' + numero + ')'; update_('Clientes', cl); } }
    const link = clientUrl_() + '#s=' + s.token;
    pmail_(a.email, 'Visita de tu bono · ' + numero, 'Hemos recibido tu visita', ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', 'Has pedido <b>' + esc_(l.srv) + '</b> con tu bono <b>' + esc_(m.ref) + '</b> para ' + esc_([veh, mat].filter(Boolean).join(' · ')) + '.', dia ? 'Nos dices que te viene bien el <b>' + dia.split('-').reverse().join('/') + '</b>. Te confirmamos el día enseguida.' : 'Te escribimos enseguida para cerrar el día.', cobro ? 'En esta visita se paga la parte del bono que corresponde: <b>' + eurP_(cobro) + '</b>.' : 'Esta visita ya está pagada con tu bono.'], 'Ver mi visita', link, 'Visita con bono');
    pmail_(ownerMail_(), '🎟️ Visita con bono · ' + a.nombre + ' · ' + numero, 'Visita pedida con bono', ['<b>' + esc_(a.nombre) + '</b> (' + esc_(a.telefono || a.email) + ') pide <b>' + esc_(l.srv) + '</b> con el bono <b>' + esc_(m.ref) + '</b>.', esc_([veh, mat, P_PLACES[w]].filter(Boolean).join(' · ')), dia ? 'Día preferido: <b>' + dia.split('-').reverse().join('/') + '</b>' : 'Sin día preferido.', cobro ? 'A cobrar en la visita: <b>' + eurP_(cobro) + '</b> (parte pendiente del bono).' : 'Visita ya pagada.', notas ? 'Notas: ' + esc_(notas) : ''].filter(Boolean), 'Programarla', APP.appUrl + '#/solicitud/' + s.id, 'Visita con bono');
    return { t: s.token, numero: numero };
  });
}
Object.assign(PORTAL_OPEN, { cBonoUsar: 1 });
Object.assign(PORTAL_ACTIONS, { cBonoUsar: cBonoUsar_ });
function ofertasActivas_() {
  const hoy = day_();
  return read_('Ofertas').filter(o => o.activa !== false && (!o.hasta || dd_(o.hasta) >= hoy)).map(o => ({ id: o.id, titulo: o.titulo, texto: o.texto, pct: Number(o.pct) || 0, hasta: dd_(o.hasta) }));
}

// cMe_ completo: sustituye al de la fase 1
function cMe_(d, u, req) {
  const a = csession_(req);
  if (a.tipo === 'empresa' || a.tipo === 'colaborador') {
    const c = a.cliente ? clientById_(read_('Clientes'), a.cliente) : null;
    return { cuenta: accOut_(a), empresa: c ? c.nombre : '', portal: a.tipo === 'empresa' && !!a.usuario, solicitudes: [], servicios: [], facturas: [], monedero: [], vehiculos: [], ofertas: [] };
  }
  const cid = accClient_(a);
  const sols = read_('Solicitudes').filter(s => s.cuenta === a.id || s.email === a.email).sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)));
  const servs = cid ? read_('Servicios').filter(s => s.cliente === cid && !s.archivado).sort((x, y) => String(y.creado).localeCompare(String(x.creado))).slice(0, 60) : [];
  const inc = cid ? read_('Incidencias').filter(i => i.visible !== false) : [];
  const facturas = cid ? read_('Facturas').filter(f => f.cliente === cid && f.estado !== 'Anulada' && f.numero).sort((x, y) => String(y.fecha).localeCompare(String(x.fecha))) : [];
  const wallet = read_('Monedero').filter(m => m.activo !== false && ((cid && m.cliente === cid) || m.cuenta === a.id || (m.usuario && m.usuario === a.email)));
  return {
    cuenta: accOut_(a),
    solicitudes: sols.map(s => ({ t: s.token, numero: s.numero, fecha: s.fecha, resumen: s.resumen, estado: s.estado, total: s.total, dia: dd_(s.dia), vehiculo: s.vehiculo || '', matricula: s.matricula || '', bono: !!s.bono })),
    servicios: servs.map(s => {
      const o = clientService_(s, inc);
      return { id: s.id, matricula: o.matricula || o.chasis, vehiculo: [o.vehiculo, o.marca, o.modelo].filter(Boolean).join(' · '), tipo: o.tipo, etapa: o.etapa, aviso: o.aviso, creado: o.creado, cerrado: o.cerrado, albaran: o.recibo ? o.recibo.numero : '', link: linkOk_(s) && s.enlace ? linkOf_(s) : '', fotosHasta: s.cerrado ? new Date(Date.parse(s.cerrado) + RET_DIAS.particular * 864e5).toISOString() : '' };
    }),
    facturas: facturas.map(f => ({ id: f.id, numero: f.numero, fecha: dd_(f.fecha), total: Number(f.total) || 0, estado: f.estado, concepto: String(((f.lineas || [])[0] || {}).concepto || ((f.lineas || [])[0] || {}).c || '').slice(0, 120) })),
    vehiculos: read_('Vehiculos').filter(v => v.activo !== false && (v.cuenta === a.id || (cid && v.cliente === cid))).map(vehOut_),
    monedero: wallet.map(walletOut_),
    pago: wallet.some(m => m.tipo === 'bono' && m.estado === 'Pendiente de pago') ? pagoInfo_() : null,
    ofertas: ofertasActivas_(),
    documentos: cid && typeof cDocsLista_ === 'function' ? cDocsLista_(cid) : []
  };
}
function pdfOut_(name, blob) { return { name: name, data: 'data:application/pdf;base64,' + Utilities.base64Encode(blob.getBytes()) }; }
function serviceReceiptPdf_(s) {
  const client = clientById_(read_('Clientes'), s.cliente) || { nombre: '' };
  const r = s.recibo || {};
  const fotos = read_('Fotos'), fs = r.firma ? fotos.find(f => f.id === r.firma) : null;
  const data = receiptServices_(s.cliente, '2000-01-01', '2999-12-31', [s.id]);
  if (!data.services.length) data.services = [s];
  const conf = { conformity: r.conformity, signer: r.signer, at: r.at || s.cerrado, canal: 'Firmado en la entrega', observations: r.observations };
  return receiptPdf_(client, day_(s.creado), day_(s.cerrado), r.numero, data, conf, fs ? dataUri_(fs.archivo) : '');
}
function cFile_(d, u, req) {
  const a = csession_(req), cid = accClient_(a);
  if (!cid) fail_('Documento no encontrado.');
  if (d.kind === 'factura') {
    const f = read_('Facturas').find(x => x.id === d.id && x.cliente === cid && x.estado !== 'Anulada');
    if (!f) fail_('Factura no encontrada.');
    let blob = null; if (f.archivo) try { blob = DriveApp.getFileById(f.archivo).getBlob(); } catch (e) {}
    if (!blob && !f.datos) { const c = clientById_(read_('Clientes'), cid) || {}; f.datos = { nombre: c.nombre || '', nif: c.nif || '', direccion: c.direccion || '' }; }
    return pdfOut_('Factura ' + f.numero + '.pdf', blob || invoicePdf_(f));
  }
  if (d.kind === 'doc') {
    const x = cDocsLista_(cid).find(y => y.id === d.id);
    if (!x) fail_('Documento no encontrado.');
    return pdfOut_(x.nombre + '.pdf', DriveApp.getFileById(x.id).getBlob());
  }
  const s = read_('Servicios').find(x => x.id === d.id && x.cliente === cid && x.recibo);
  if (!s) fail_('Albarán no encontrado.');
  const pdf = serviceReceiptPdf_(s);
  return pdfOut_('Albarán ' + s.recibo.numero + '.pdf', pdf.blob);
}
function cCanjear_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  throttle_('gift:' + a.id, 8);
  const code = String(d.codigo || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return locked_(() => {
    const m = valeFind_(code);
    valeCheck_(m, a.email);
    if (m.cuenta && m.cuenta !== a.id) fail_('Este vale ya está en otra cuenta.');
    m.cuenta = a.id; m.usuario = a.email; if (!m.cliente && a.cliente) m.cliente = a.cliente;
    m.movs = (m.movs || []).concat([{ at: iso_(), texto: 'Añadida a la cuenta de ' + a.nombre }]);
    update_('Monedero', m);
    return walletOut_(m);
  });
}

/* Respuesta del cliente a una incidencia ("lo sabía", "visto"…) y marcar como revisada */
function incReply_(s, d, who) {
  const texto = clean_(d.texto, 600);
  if (!texto && !d.revisada) fail_('Escribe tu respuesta.');
  return locked_(() => {
    const i = read_('Incidencias').find(x => x.id === d.incidencia && x.servicio === s.id && x.visible !== false);
    if (!i) fail_('Incidencia no encontrada.');
    i.respuestas = (i.respuestas || []).concat(texto ? [{ at: iso_(), de: who, texto: texto }] : []).slice(-30);
    if (d.revisada && !i.revisada) i.revisada = iso_();
    update_('Incidencias', i);
    pmail_(ownerMail_(), 'Respuesta a incidencia · ' + (s.matricula || s.chasis), 'El cliente ha respondido', ['<b>' + esc_(who) + '</b> sobre «' + esc_(i.tipo) + '» en ' + esc_(s.matricula || s.chasis) + ':', texto ? esc_(texto) : '', i.revisada ? 'Marcada como <b>revisada</b> por el cliente.' : ''].filter(Boolean), 'Abrir el servicio', APP.appUrl + '#/servicio/' + s.id, 'Incidencia');
    return clientIncident_(i);
  });
}
/* v4.8 · Chat del servicio entre el cliente y quien trabaja en su vehículo */
function svcChat_(sid, texto, who) {
  texto = clean_(texto, 800);
  if (!texto) fail_('Escribe el mensaje.');
  return locked_(() => {
    const s = read_('Servicios').find(x => x.id === sid);
    if (!s || s.archivado) fail_('Servicio no encontrado.');
    if (s.cerrado) fail_('Este servicio ya está entregado. Para cualquier cosa, escríbenos al 614 065 526.');
    s.chat = s.chat || [];
    s.chat.push({ id: uid_(), de: 'cliente', nombre: who, texto: texto, at: iso_() });
    if (s.chat.length > 300) s.chat = s.chat.slice(-300);
    s.actualizado = iso_(); s.version = (Number(s.version) || 0) + 1;
    update_('Servicios', s);
    try { pmail_(ownerMail_(), 'Mensaje del cliente · ' + (s.matricula || s.chasis), 'Te han escrito en el chat del servicio', ['<b>' + esc_(who) + '</b> sobre ' + esc_(s.matricula || s.chasis) + ':', esc_(texto), 'Contesta desde la app, en el servicio.']); } catch (e) {}
    return { chat: clientService_(s, []).chat };
  });
}
function pSvcChat_(d) {
  throttle_('schat:' + clean_(d.t, 64), 40);
  const s = publicService_(d.t);
  const c = clientById_(read_('Clientes'), s.cliente) || {};
  return svcChat_(s.id, d.texto, String(c.nombre || 'Cliente').split(' ')[0]);
}
function cliSvcChat_(d, u) {
  if (u.rol !== 'cliente') fail_('Sin permiso.');
  const s = loadService_(u, d.servicio);
  return svcChat_(s.id, d.texto, u.nombre);
}
Object.assign(PORTAL_OPEN, { pSvcChat: 1 });
Object.assign(PORTAL_ACTIONS, { pSvcChat: pSvcChat_, cliSvcChat: cliSvcChat_ });
function pIncReply_(d) {
  throttle_('incr:' + clean_(d.t, 64), 30);
  const s = publicService_(d.t);
  const c = clientById_(read_('Clientes'), s.cliente) || {};
  return incReply_(s, d, c.nombre || 'Cliente');
}
function cliIncReply_(d, u) {
  if (u.rol !== 'cliente' || permiso_(u) === 'ver') fail_('Sin permiso.');
  const s = loadService_(u, d.servicio);
  return incReply_(s, d, u.nombre);
}

/* Firma del albarán desde el móvil del cliente (también en el móvil del equipo, como siempre) */
function signByClient_(sid, d, who) {
  const r = d.receipt || {};
  const at = iso_();
  return locked_(() => {
    const s = read_('Servicios').find(x => x.id === sid);
    if (!s || s.archivado) fail_('Servicio no encontrado.');
    if (s.cerrado) fail_('Este servicio ya está entregado y firmado.');
    if (etapa_(s) !== 'Listo') fail_('Todavía estamos trabajando en tu vehículo. Podrás firmar cuando esté listo.');
    closeService_(s, { id: who.id, rol: 'cliente', nombre: who.nombre }, { receipt: r }, at, true);
    s.actualizado = at; s.version = (Number(s.version) || 0) + 1;
    s.recibo.canal = who.canal;
    notify_('entregado', s);
    update_('Servicios', s);
    solDelivered_(s, null);
    log_({ id: who.id }, s.id, 'firma del cliente (' + who.canal + ')');
    return { ok: true, numero: s.recibo.numero };
  });
}
function pSign_(d) {
  throttle_('sign:' + clean_(d.t, 64), 10);
  const s = publicService_(d.t);
  return signByClient_(s.id, d, { id: 'cliente', nombre: 'Cliente', canal: 'Firmado desde el móvil del cliente' });
}
function cliSign_(d, u) {
  if (u.rol !== 'cliente' || permiso_(u) === 'ver') fail_('Sin permiso.');
  const s = loadService_(u, d.servicio);
  return signByClient_(s.id, d, { id: u.id, nombre: u.nombre, canal: 'Firmado desde el portal de empresa' });
}

/* ================================================================== */
/* Fase 3 · Empresas y flotas: permisos, facturas y pedir servicio     */
/* ================================================================== */

function cliFacturas_(d, u) {
  if (u.rol !== 'cliente' || permiso_(u) !== 'responsable') fail_('Solo el responsable de la cuenta ve las facturas.');
  const acc = u.acceso || [];
  return read_('Facturas').filter(f => acc.indexOf(f.cliente) >= 0 && f.archivo && f.estado !== 'Anulada').sort((x, y) => String(y.fecha).localeCompare(String(x.fecha)))
    .map(f => ({ id: f.id, numero: f.numero, fecha: dd_(f.fecha), total: Number(f.total) || 0, estado: f.estado, vence: dd_(f.vence) }));
}
function cliFile_(d, u) {
  if (u.rol !== 'cliente' || permiso_(u) !== 'responsable') fail_('Sin permiso.');
  const f = read_('Facturas').find(x => x.id === d.id && (u.acceso || []).indexOf(x.cliente) >= 0 && x.archivo);
  if (!f) fail_('Factura no encontrada.');
  return pdfOut_('Factura ' + f.numero + '.pdf', DriveApp.getFileById(f.archivo).getBlob());
}
function cliPedir_(d, u) {
  if (u.rol !== 'cliente' || permiso_(u) === 'ver') fail_('Sin permiso.');
  const c = clientById_(read_('Clientes'), (u.acceso || [])[0]);
  if (!c) fail_('Cliente no encontrado.');
  const veh = clean_(d.vehiculos, 1000), tipo = clean_(d.tipo, 80) || 'Limpieza', dia = dayOk_(d.dia);
  if (!veh) fail_('Indica los vehículos (matrículas).');
  const n = veh.split(/[\n,;]+/).map(x => x.trim()).filter(Boolean).length;
  return locked_(() => {
    const all = read_('Solicitudes'), year = new Date().getFullYear();
    let max = 0;
    all.forEach(s => { const m = String(s.numero || '').match(/^S(\d{4})-(\d+)$/); if (m && Number(m[1]) === year) max = Math.max(max, Number(m[2])); });
    const s = { id: uid_(), numero: 'S' + year + '-' + ('00' + (max + 1)).slice(-3), fecha: iso_(), cuenta: '', contacto: '', cliente: c.id, nombre: c.nombre + ' · ' + u.nombre, telefono: c.telefono || '', email: emailsOf_(c)[0] || '',
      sel: { empresa: true }, vehiculo: n + (n > 1 ? ' vehículos' : ' vehículo'), resumen: 'Empresa · ' + tipo, lineas: [{ c: tipo + ' · ' + n + (n > 1 ? ' vehículos' : ' vehículo') + ' · tarifa pactada', imp: 0 }], manual: 0, descuento: null, total: 0,
      estado: 'Recibida', fotos: [], chat: [{ at: iso_(), de: 'cliente', texto: 'Vehículos: ' + veh + (clean_(d.notas, 600) ? '\n' + clean_(d.notas, 600) : '') }], dia: '', propuesto: dia || '', token: 't' + secret_(), revisado: '', notas: '', carpeta: '', ofertas: false, evento: '', actualizado: iso_() };
    insert_('Solicitudes', s);
    pmail_(ownerMail_(), 'Pedido de ' + c.nombre + ' · ' + s.numero, 'Nuevo pedido de empresa', ['<b>' + esc_(u.nombre) + '</b> (' + esc_(c.nombre) + ') pide: <b>' + esc_(tipo) + '</b>', 'Vehículos: ' + esc_(veh), dia ? 'Fecha deseada: <b>' + dia.split('-').reverse().join('/') + '</b>' : '', clean_(d.notas, 600) ? esc_(clean_(d.notas, 600)) : ''].filter(Boolean), 'Abrir la solicitud', APP.appUrl + '#/solicitud/' + s.id, 'Empresa');
    return { numero: s.numero };
  });
}

/* ================================================================== */
/* Monedero (bonos y tarjetas regalo) y ofertas exclusivas             */
/* ================================================================== */

const BONOS_P = { Escapadas: [2, 7], Temporadas: [4, 10], 'Siempre a punto': [6, 12] };
function walletList_(d, u) {
  admin_(u);
  const clients = read_('Clientes'), accs = read_('Cuentas');
  return {
    items: read_('Monedero').filter(m => m.activo !== false).map(m => Object.assign(walletOut_(m), { cliente: m.cliente, clienteNombre: (clientById_(clients, m.cliente) || {}).nombre || '', cuenta: m.cuenta, cuentaNombre: (accs.find(a => a.id === m.cuenta) || {}).nombre || '', email: m.email || '', codigo: m.codigo || '', creado: m.creado })),
    ofertas: read_('Ofertas').map(o => ({ id: o.id, titulo: o.titulo, texto: o.texto, pct: Number(o.pct) || 0, hasta: dd_(o.hasta), activa: o.activa !== false, enviada: o.enviada || '', n: Number(o.n) || 0 })),
    suscritos: accs.filter(a => a.ofertas && a.activo !== false).length,
    cupo: (() => { try { return MailApp.getRemainingDailyQuota(); } catch (e) { return 0; } })()
  };
}
function giftCode_(all) {
  const y = new Date().getFullYear();
  let max = 0;
  all.forEach(m => { const x = String(m.codigo || '').match(/^VR(\d{4})(\d{3,})$/); if (x && Number(x[1]) === y) max = Math.max(max, Number(x[2])); });
  return 'VR' + y + ('00' + (max + 1)).slice(-3);
}
function valeEstado_(m) {
  if (m.activo === false) return 'Anulado';
  if (m.estado === 'Pendiente de pago') return 'Pendiente de pago';
  if (Number(m.saldo) <= 0.004) return 'Usado';
  if (m.caduca && dd_(m.caduca) < day_()) return 'Caducado';
  return m.cuenta || m.cliente || m.usuario ? 'Asignado' : 'Sin usar';
}
function valeFind_(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return code ? read_('Monedero').find(x => x.tipo === 'regalo' && String(x.codigo).toUpperCase() === code) : null;
}
function valeCheck_(m, email) {
  if (!m || m.activo === false) fail_('Este código de vale no existe. Revísalo.');
  if (Number(m.saldo) <= 0.004) fail_('Este vale ya está usado.');
  if (m.caduca && dd_(m.caduca) < day_()) fail_('Este vale caducó el ' + dd_(m.caduca).split('-').reverse().join('/') + '.');
  if (email && m.usuario && m.usuario !== email) fail_('Este vale ya lo está usando otra persona.');
}
/** Comprueba un vale desde el presupuesto (sin cuenta). */
function pVale_(d) {
  throttle_('vale:' + clean_(d.device, 64), 15);
  const m = valeFind_(d.codigo);
  valeCheck_(m, clean_(d.email, 120).toLowerCase());
  return { codigo: m.codigo, saldo: Number(m.saldo), caduca: dd_(m.caduca) };
}
function walletSave_(d, u) {
  admin_(u);
  return locked_(() => {
    const all = read_('Monedero');
    if (d.id) {
      const m = all.find(x => x.id === d.id);
      if (!m) fail_('No encontrado.');
      if (d.activo === false) m.activo = false;
      if (d.caduca !== undefined) m.caduca = dayOk_(d.caduca) || '';
      if (d.notas !== undefined) m.notas = clean_(d.notas, 500);
      update_('Monedero', m);
      return walletOut_(m);
    }
    const tipo = d.tipo === 'regalo' ? 'regalo' : 'bono';
    const m = { id: 'w-' + uid_().slice(0, 8), tipo: tipo, cliente: clean_(d.cliente, 60), cuenta: '', nombre: '', codigo: '', visitas: 0, usadas: 0, saldo: 0, inicial: 0, caduca: dayOk_(d.caduca) || '', para: clean_(d.para, 120), de: clean_(d.de, 120), email: clean_(d.email, 120).toLowerCase(), notas: clean_(d.notas, 500), movs: [], creado: iso_(), activo: true };
    if (tipo === 'bono') {
      if (!clientById_(read_('Clientes'), m.cliente)) fail_('Elige el cliente del bono.');
      m.nombre = clean_(d.nombre, 60) || 'Bono';
      m.visitas = Math.max(1, Math.min(24, Number(d.visitas) || (BONOS_P[m.nombre] || [4])[0]));
      m.estado = 'Activo'; m.total = money_(d.total) || 0; m.matricula = clean_(d.matricula, 20).toUpperCase();
      if (!m.caduca) { const c = new Date(); c.setFullYear(c.getFullYear() + 1); m.caduca = Utilities.formatDate(c, APP.zona, 'yyyy-MM-dd'); }
      m.movs = [{ at: iso_(), texto: 'Bono ' + m.nombre + ' de ' + m.visitas + ' visitas' }];
    } else {
      const imp = money_(d.saldo);
      if (!(imp > 0)) fail_('Indica el importe de la tarjeta.');
      let code = String(d.codigo || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (code && all.some(x => String(x.codigo).toUpperCase() === code)) fail_('Ya existe un vale con el código ' + code + '.');
      if (!code) code = giftCode_(all);
      if (!m.caduca) { const c = new Date(); c.setFullYear(c.getFullYear() + 1); m.caduca = Utilities.formatDate(c, APP.zona, 'yyyy-MM-dd'); }
      if (m.cliente && !clientById_(read_('Clientes'), m.cliente)) m.cliente = '';
      m.codigo = code; m.saldo = imp; m.inicial = imp; m.nombre = 'Vale regalo';
      m.movs = [{ at: iso_(), texto: 'Vale regalo de ' + eurP_(imp) + (m.de ? ' · de ' + m.de : '') + (m.para ? ' · para ' + m.para : ''), imp: imp }];
      if (m.email && mailOk_(m.email)) pmail_(m.email, '🎁 Tienes un vale regalo de Efecto Mariposa', '¡Te han regalado una limpieza!', [(m.para ? 'Hola, ' + esc_(m.para) + ':' : 'Hola:'), (m.de ? esc_(m.de) + ' te regala' : 'Tienes') + ' un vale de <b>' + eurP_(imp) + '</b> para la limpieza de tu autocaravana, camper, caravana o coche.', 'Tu código: <b style="font-size:20px;letter-spacing:2px">' + code + '</b>', 'Escríbelo al pedir tu presupuesto o guárdalo en tu área de cliente (Monedero) para no perderlo. Válido hasta el ' + m.caduca.split('-').reverse().join('/') + '.'], 'Usar mi vale', clientUrl_(), 'Vale regalo');
    }
    insert_('Monedero', m);
    return Object.assign(walletOut_(m), { codigo: m.codigo });
  });
}
/** Gastar una visita del bono o descontar saldo de la tarjeta. */
function walletUse_(d, u) {
  admin_(u);
  return locked_(() => {
    const m = read_('Monedero').find(x => x.id === d.id && x.activo !== false);
    if (!m) fail_('No encontrado.');
    const nota = clean_(d.nota, 200);
    if (m.tipo === 'bono') {
      if (m.estado === 'Pendiente de pago') fail_('Este bono aún no está activo: falta registrar el primer pago.');
      if (Number(m.usadas) >= Number(m.visitas)) fail_('El bono ya no tiene visitas.');
      m.usadas = Number(m.usadas || 0) + 1;
      m.movs = (m.movs || []).concat([Object.assign({ at: iso_(), texto: 'Visita ' + m.usadas + ' de ' + m.visitas + (d.k != null && m.comp && m.comp.comp && m.comp.comp[Number(d.k)] ? ' · ' + m.comp.comp[Number(d.k)].srv : '') + (nota ? ' · ' + nota : '') }, d.k != null && d.k !== '' ? { k: Number(d.k) } : {})]);
    } else {
      const imp = money_(d.importe);
      if (!(imp > 0) || imp > Number(m.saldo) + 0.001) fail_('Importe no válido (saldo ' + eurP_(Number(m.saldo)) + ').');
      m.saldo = r2_(Number(m.saldo) - imp);
      m.movs = (m.movs || []).concat([{ at: iso_(), texto: 'Usado en servicio' + (nota ? ' · ' + nota : ''), imp: -imp }]);
    }
    update_('Monedero', m);
    return walletOut_(m);
  });
}
function offerSave_(d, u) {
  admin_(u);
  return locked_(() => {
    const all = read_('Ofertas');
    let o = d.id ? all.find(x => x.id === d.id) : null;
    const titulo = clean_(d.titulo, 120);
    if (!titulo) fail_('Pon un título a la oferta.');
    const v = { titulo: titulo, texto: clean_(d.texto, 1000), pct: Math.max(0, Math.min(50, Number(d.pct) || 0)), hasta: dayOk_(d.hasta) || '', activa: d.activa !== false };
    if (o) { Object.assign(o, v); update_('Ofertas', o); }
    else { o = Object.assign({ id: 'o-' + uid_().slice(0, 8), enviada: '', n: 0, creado: iso_() }, v); insert_('Ofertas', o); }
    return { id: o.id };
  });
}
/** Envía la oferta por correo solo a quien aceptó recibir ofertas (y respeta el cupo diario de Gmail). */
function offerSend_(d, u) {
  admin_(u);
  const o = read_('Ofertas').find(x => x.id === d.id);
  if (!o) fail_('Oferta no encontrada.');
  const to = read_('Cuentas').filter(a => a.ofertas && a.activo !== false && mailOk_(a.email));
  let cupo = 0; try { cupo = MailApp.getRemainingDailyQuota(); } catch (e) {}
  const lote = to.slice(0, Math.max(0, cupo - 5));
  lote.forEach(a => pmail_(a.email, '⭐ ' + o.titulo, esc_(o.titulo), ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', esc_(o.texto || '').replace(/\n/g, '<br>'), o.pct ? 'Descuento exclusivo: <b>−' + o.pct + ' %</b> (no acumulable).' : '', o.hasta ? 'Válida hasta el <b>' + dd_(o.hasta).split('-').reverse().join('/') + '</b>.' : '', '<span style="font-size:12px;color:#8a9ba4">Recibes este correo porque aceptaste recibir ofertas para clientes. Puedes darte de baja en «Mi cuenta».</span>'].filter(Boolean), 'Reservar con la oferta', clientUrl_(), 'Solo para clientes'));
  locked_(() => { const x = read_('Ofertas').find(y => y.id === o.id); x.enviada = iso_(); x.n = (Number(x.n) || 0) + lote.length; update_('Ofertas', x); });
  return { enviados: lote.length, pendientes: to.length - lote.length };
}

/* ================================================================== */
/* Borrado automático de fotos (se ejecuta solo cada noche)            */
/* Particulares 30 días, empresas 3 meses. Queda el registro, la firma, */
/* el albarán y la factura. Las fotos van a la papelera de Drive.      */
/* ================================================================== */

function limpiarFotos() {
  const now = Date.now(), clients = read_('Clientes'), byId = {};
  clients.forEach(c => byId[c.id] = c);
  const old = {};
  read_('Servicios').forEach(s => {
    if (!s.cerrado) return;
    const dias = byId[s.cliente] && byId[s.cliente].tipo === 'empresa' ? RET_DIAS.empresa : RET_DIAS.particular;
    if (now - Date.parse(s.cerrado) > dias * 864e5) old[s.id] = 1;
  });
  let n = 0;
  const trash = id => { if (!id) return; try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} };
  read_('Fotos').filter(f => old[f.servicio] && f.tipo !== 'Firma' && f.archivo).slice(0, 250).forEach(f => {
    trash(f.archivo); trash(f.mini);
    locked_(() => { const x = read_('Fotos').find(y => y.id === f.id); if (x) { x.archivo = ''; x.mini = ''; x.visible = false; update_('Fotos', x); } });
    n++;
  });
  read_('Solicitudes').filter(s => ['Hecha', 'Rechazada', 'Cancelada'].indexOf(s.estado) >= 0 && (s.fotos || []).length && now - Date.parse(s.actualizado || s.fecha) > RET_DIAS.particular * 864e5).slice(0, 40).forEach(s => {
    (s.fotos || []).forEach(f => { trash(f.archivo); trash(f.mini); n++; });
    locked_(() => { const x = read_('Solicitudes').find(y => y.id === s.id); x.fotos = []; x.chat = (x.chat || []).concat([{ at: iso_(), de: 'sistema', texto: 'Fotos borradas automáticamente (' + RET_DIAS.particular + ' días).' }]); update_('Solicitudes', x); });
  });
  console.log('Fotos borradas: ' + n);
  return n;
}

/* ================================================================== */
/* Bonos desde el área del cliente: calcular, pedir, pagar y activar   */
/* El bono solo se activa cuando dirección confirma el primer pago.    */
/* ================================================================== */

const BONO_COMPO = {
  estandar:  { Escapadas: [[1, 2]], Temporadas: [[1, 4]], 'Siempre a punto': [[1, 2], [0, 4]] },
  intensiva: { Escapadas: [[2, 2]], Temporadas: [[2, 2], [1, 2]], 'Siempre a punto': [[2, 2], [0, 4]] }
};
const BONO_DTO = { Escapadas: 7, Temporadas: 10, 'Siempre a punto': 12 };
const SRV_N = ['Mantenimiento', 'Limpieza estándar', 'Limpieza intensiva'];
Object.assign(PORTAL_OPEN, { cBonoPedir: 1, cBonoAviso: 1, cVehSave: 1 });
Object.assign(PORTAL_ACTIONS, { cVehSave: cVehSave_, vehSave: vehSave_, vehList: vehList_, atender: atender_ });
Object.assign(PORTAL_ACTIONS, { cBonoPedir: cBonoPedir_, cBonoAviso: cBonoAviso_, walletPago: walletPago_ });

const BONO_COMPO_COCHE = {
  estandar:  { Escapadas: [[1, 2]], Temporadas: [[1, 4]], 'Siempre a punto': [[1, 2], [0, 4]] },
  intensiva: { Escapadas: [[3, 2]], Temporadas: [[3, 2], [1, 2]], 'Siempre a punto': [[3, 2], [0, 4]] }
};
function bonoCalc_(d) {
  if (d.tipo === 'coche') {
    const car = P_CARS[Number(d.cv)], base = d.base === 'intensiva' ? 'intensiva' : 'estandar', comp = BONO_COMPO_COCHE[base][d.bono];
    if (!car || !comp) fail_('Selección no válida.');
    let bruto = 0;
    const lineas = comp.map(c => { const unit = car[1][c[0]]; bruto += unit * c[1]; return { n: c[1], srv: P_CSRV[c[0]], unit: unit }; });
    bruto = r2_(bruto);
    const pct = BONO_DTO[d.bono], total = r2_(bruto * (1 - pct / 100));
    return { tipo: 'coche', vehiculo: car[0], antiguedad: 0, base: base, bono: d.bono, visitas: comp.reduce((t, c) => t + c[1], 0), comp: lineas, bruto: bruto, pct: pct, total: total, primero: r2_(total / 2) };
  }
  const r = P_RATES[Number(d.v)], a = Number(d.a) || 0, base = d.base === 'intensiva' ? 'intensiva' : 'estandar', comp = BONO_COMPO[base][d.bono];
  if (!r || !comp || [0, 10, 25].indexOf(a) < 0) fail_('Selección no válida.');
  let bruto = 0;
  const lineas = comp.map(c => { const unit = r2_(r[c[0]] * (c[0] ? 1 + a / 100 : 1)); bruto += unit * c[1]; return { n: c[1], srv: SRV_N[c[0]], unit: unit }; });
  bruto = r2_(bruto);
  const pct = BONO_DTO[d.bono], total = r2_(bruto * (1 - pct / 100));
  return { vehiculo: P_NAMES[Number(d.v)], antiguedad: a, base: base, bono: d.bono, visitas: comp.reduce((t, c) => t + c[1], 0), comp: lineas, bruto: bruto, pct: pct, total: total, primero: r2_(total / 2) };
}
function bonoEstado_(m) {
  if (m.activo === false) return 'Anulado';
  if (m.estado === 'Pendiente de pago') return 'Pendiente de pago';
  if (Number(m.usadas) >= Number(m.visitas)) return 'Gastado';
  if (m.caduca && dd_(m.caduca) < day_()) return 'Caducado';
  return 'Activo';
}
function pagoInfo_() {
  const e = emisor_();
  return { bizum: typeof BIZUM_PAGO !== 'undefined' ? BIZUM_PAGO : '', iban: e.iban || '', titular: e.titular || e.nombre || 'Efecto Mariposa' };
}
function cBonoPedir_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  throttle_('bono:' + a.id, 6);
  if (!d.acepto) fail_('Acepta las condiciones del bono para continuar.');
  const calc = bonoCalc_(d), mat1 = clean_(d.matricula, 20).toUpperCase(), mat2 = calc.tipo === 'coche' ? clean_(d.matricula2, 20).toUpperCase() : '';
  if (!mat1) fail_('Escribe la matrícula: el bono va unido a ese vehículo.');
  const mat = mat2 && mat2 !== mat1 ? mat1 + ' / ' + mat2 : mat1;
  const cid = accClient_(a);
  return locked_(() => {
    const all = read_('Monedero'), y = new Date().getFullYear();
    let max = 0;
    all.forEach(m => { const x = String(m.ref || '').match(/^B(\d{4})-(\d+)$/); if (x && Number(x[1]) === y) max = Math.max(max, Number(x[2])); });
    const ref = 'B' + y + '-' + ('00' + (max + 1)).slice(-3);
    const m = { id: 'w-' + uid_().slice(0, 8), tipo: 'bono', cliente: cid, cuenta: a.id, nombre: calc.bono, codigo: '', visitas: calc.visitas, usadas: 0, saldo: 0, inicial: 0, caduca: '', para: '', de: '', email: a.email, notas: clean_(d.modelo, 80), creado: iso_(), activo: true, usuario: a.email,
      total: calc.total, pagado: 0, ref: ref, matricula: mat, comp: calc, estado: 'Pendiente de pago',
      movs: [{ at: iso_(), texto: 'Pedido desde el área de cliente: ' + calc.bono + ' (' + (calc.base === 'intensiva' ? 'intensivo' : 'estándar') + ') · ' + calc.vehiculo + ' ' + mat + ' · ' + eurP_(calc.total) }] };
    insert_('Monedero', m);
    const pi = pagoInfo_();
    pmail_(a.email, 'Tu bono ' + calc.bono + ' · ' + ref, 'Tu bono está reservado', ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', 'Has pedido el bono <b>' + esc_(calc.bono) + '</b> para tu ' + esc_(calc.vehiculo) + ' (' + esc_(mat) + '): ' + calc.visitas + ' visitas por <b>' + eurP_(calc.total) + '</b>.', 'Para activarlo, paga el primer 50 %: <b>' + eurP_(calc.primero) + '</b>', 'Bizum: <b>' + esc_(pi.bizum) + '</b>' + (pi.iban ? '<br>Transferencia: <b>' + esc_(pi.iban) + '</b> · ' + esc_(pi.titular) : '') + '<br>Concepto: <b>' + ref + '</b>', 'En cuanto lo recibamos, lo activamos y te avisamos. El resto lo pagas poco a poco en cada visita.'], 'Ver mi monedero', clientUrl_() + '#area', 'Bono ' + ref);
    pmail_(ownerMail_(), 'Nuevo bono pedido · ' + a.nombre + ' · ' + ref, 'Bono pedido desde la app', ['<b>' + esc_(a.nombre) + '</b> (' + esc_(a.telefono || a.email) + ') pide <b>' + esc_(calc.bono) + '</b> ' + (calc.base === 'intensiva' ? 'intensivo' : 'estándar') + ' para ' + esc_(calc.vehiculo) + ' ' + esc_(mat) + '.', 'Total ' + eurP_(calc.total) + ' · primer pago ' + eurP_(calc.primero) + ' · concepto ' + ref + '.', 'Cuando te llegue el pago, regístralo en Más → Bonos y ofertas y se activa solo.'], 'Abrir Bonos y ofertas', APP.appUrl + '#/monedero', 'Bono');
    return walletOut_(m);
  });
}
function cBonoAviso_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  throttle_('bonoav:' + a.id, 5);
  return locked_(() => {
    const m = read_('Monedero').find(x => x.id === d.id && x.cuenta === a.id && x.tipo === 'bono');
    if (!m) fail_('Bono no encontrado.');
    m.movs = (m.movs || []).concat([{ at: iso_(), texto: 'El cliente avisa de que ha pagado (' + (clean_(d.como, 20) || 'Bizum/transferencia') + ')' }]);
    update_('Monedero', m);
    pmail_(ownerMail_(), '💶 ' + a.nombre + ' dice que ha pagado el bono ' + m.ref, 'Aviso de pago de bono', ['<b>' + esc_(a.nombre) + '</b> avisa de que ha pagado el bono <b>' + esc_(m.ref) + '</b> (' + esc_(clean_(d.como, 20) || 'Bizum/transferencia') + ').', 'Comprueba que te ha llegado y regístralo para activarlo.'], 'Registrar el pago', APP.appUrl + '#/monedero', 'Pago');
    return walletOut_(m);
  });
}
/** Dirección registra un pago del bono. Con el primer 50 % se activa y empieza a contar el año. */
function walletPago_(d, u) {
  admin_(u);
  return locked_(() => {
    const m = read_('Monedero').find(x => x.id === d.id && (x.tipo === 'bono' || (x.tipo === 'regalo' && x.estado === 'Pendiente de pago')));
    if (!m) fail_('Bono o tarjeta no encontrado.');
    const imp = money_(d.importe);
    if (!(imp > 0)) fail_('Indica el importe recibido.');
    if (m.tipo === 'regalo') return regaloPago_(m, imp, d);
    if (d.facturar) d._mov = (m.movs || []).length;
    m.pagado = r2_((Number(m.pagado) || 0) + imp);
    m.movs = (m.movs || []).concat([{ at: iso_(), texto: 'Pago recibido (' + (clean_(d.metodo, 20) || 'Bizum') + ')' + (clean_(d.nota, 120) ? ' · ' + clean_(d.nota, 120) : ''), imp: imp }]);
    if (m.estado === 'Pendiente de pago' && m.pagado + 0.01 >= r2_(Number(m.total) / 2)) {
      m.estado = 'Activo';
      const c = new Date(); c.setFullYear(c.getFullYear() + 1); m.caduca = Utilities.formatDate(c, APP.zona, 'yyyy-MM-dd');
      m.movs.push({ at: iso_(), texto: 'Bono activado · válido hasta ' + m.caduca.split('-').reverse().join('/') });
      pmail_(m.email, '✅ Tu bono ' + m.nombre + ' está activado', 'Tu bono ya está activo', ['Hemos recibido tu pago de ' + eurP_(imp) + '. ¡Gracias!', 'Tu bono <b>' + esc_(m.nombre) + '</b> (' + esc_(m.ref) + ') para ' + esc_(m.matricula) + ' ya está activo: ' + m.visitas + ' visitas, válido hasta el <b>' + m.caduca.split('-').reverse().join('/') + '</b>.', 'Pide cada visita desde tu área de cliente o escríbenos.'], 'Ver mi monedero', clientUrl_() + '#area', 'Bono activo');
    }
    update_('Monedero', m);
    return walletOut_(m);
  });
}


/** Registrar pago y, si se pide, emitir su factura (ya cobrada). */
function walletPagoF_(d, u) {
  const r = walletPago_(d, u);
  if (!d.facturar || d._mov == null) return r;
  try { const f = bonoFactura_({ id: d.id, mov: d._mov, metodo: d.metodo }, u); return Object.assign({}, r, { factura: f.numero }); }
  catch (e) { return Object.assign({}, r, { facturaError: e.message }); }
}
/** Ficha del cliente para facturar un bono (la crea desde la cuenta si aún no existe). */
function bonoCliente_(m) {
  if (m.cliente && read_('Clientes').some(c => c.id === m.cliente)) return m.cliente;
  const a = read_('Cuentas').find(x => x.id === m.cuenta || (m.email && x.email === m.email));
  let cid = a ? accClient_(a) : '';
  if (!cid) {
    const nombre = (a && a.nombre) || m.para || m.nombre;
    cid = locked_(() => {
      const all = read_('Clientes');
      const ex = all.find(c => (a && a.telefono && norm_(c.telefono) === norm_(a.telefono)) || (m.email && emailsOf_(c).indexOf(String(m.email).toLowerCase()) >= 0));
      if (ex) return ex.id;
      const c = { id: 'c-' + uid_().slice(0, 8), nombre: nombre, tipo: 'particular', protocolo: 'general', tipos: TIPOS_GENERAL, contacto: '', telefono: a ? a.telefono || '' : '', email: m.email || (a ? a.email : ''), revisor: '', carpeta: '', activo: true, creado: iso_() };
      insert_('Clientes', c);
      return c.id;
    });
    if (a && !a.cliente) locked_(() => { const x = read_('Cuentas').find(y => y.id === a.id); if (x && !x.cliente) { x.cliente = cid; update_('Cuentas', x); } });
  }
  locked_(() => { const x = read_('Monedero').find(y => y.id === m.id); if (x && !x.cliente) { x.cliente = cid; update_('Monedero', x); } });
  return cid;
}
/** Factura de un pago del bono (IVA incluido en el pago), marcada como cobrada y enlazada al movimiento. */
function bonoFactura_(d, u) {
  admin_(u);
  const m = read_('Monedero').find(x => x.id === d.id && x.tipo === 'bono');
  if (!m) fail_('Bono no encontrado.');
  const mv = (m.movs || [])[Number(d.mov)];
  if (!mv || !(Number(mv.imp) > 0)) fail_('Ese movimiento no es un pago.');
  if (mv.factura) fail_('Ese pago ya tiene la factura ' + mv.factura + '.');
  const cid = bonoCliente_(m);
  const total = r2_(Number(mv.imp)), base = r2_(total / 1.21);
  const primero = (m.movs || []).filter((x, i) => i < Number(d.mov) && Number(x.imp) > 0).length === 0;
  const concepto = 'Bono ' + m.nombre + ' (' + m.ref + ')' + (m.matricula ? ' · ' + m.matricula : '') + (m.visitas ? ' · ' + m.visitas + ' servicios' : '') + ' — ' + (primero ? 'pago inicial a cuenta' : 'pago a cuenta') + ' (' + eurP_(total) + ' de ' + eurP_(Number(m.total)) + ')';
  const f = invoiceSave_({ cliente: cid, fecha: day_(), lineas: [{ concepto: concepto, cantidad: 1, precio: base }], ivaPct: 21, cuadrar: total, notas: 'Pago a cuenta del bono ' + m.ref + '. Los servicios se realizan a lo largo de su vigencia.' }, u);
  invoicePay_({ id: f.id, importe: f.total, metodo: d.metodo || 'Bizum', fecha: day_() }, u);
  locked_(() => { const x = read_('Monedero').find(y => y.id === m.id); if (x && x.movs && x.movs[Number(d.mov)]) { x.movs[Number(d.mov)].factura = f.numero; update_('Monedero', x); } });
  return f;
}
Object.assign(PORTAL_ACTIONS, { walletPago: walletPagoF_, bonoFactura: bonoFactura_ });

/* ================================================================== */
/* Vehículos de cada cliente                                           */
/* ================================================================== */

function vehOut_(v) { return { id: v.id, tipo: v.tipo, modelo: v.modelo || '', matricula: v.matricula || '', cliente: v.cliente || '' }; }
function vehAdd_(o) {
  const all = read_('Vehiculos'), mat = String(o.matricula || '').toUpperCase().replace(/\s+/g, ' ').trim();
  let v = mat ? all.find(x => x.activo !== false && norm_(x.matricula) === norm_(mat) && ((o.cliente && x.cliente === o.cliente) || (o.cuenta && x.cuenta === o.cuenta))) : null;
  if (v) { ['cliente', 'cuenta', 'contacto'].forEach(k => { if (!v[k] && o[k]) v[k] = o[k]; }); if (o.modelo && !v.modelo) v.modelo = o.modelo; update_('Vehiculos', v); return v; }
  v = { id: 'v-' + uid_().slice(0, 8), cliente: o.cliente || '', cuenta: o.cuenta || '', contacto: o.contacto || '', tipo: clean_(o.tipo, 60), modelo: clean_(o.modelo, 80), matricula: mat, notas: '', creado: iso_(), activo: true };
  insert_('Vehiculos', v);
  return v;
}
function cVehSave_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  const cid = accClient_(a);
  return locked_(() => {
    if (d.id) {
      const v = read_('Vehiculos').find(x => x.id === d.id && (x.cuenta === a.id || (cid && x.cliente === cid)));
      if (!v) fail_('Vehículo no encontrado.');
      if (d.borrar) v.activo = false;
      else { if (d.modelo !== undefined) v.modelo = clean_(d.modelo, 80); if (d.matricula !== undefined) v.matricula = String(d.matricula || '').toUpperCase().trim(); if (d.tipo) v.tipo = clean_(d.tipo, 60); }
      update_('Vehiculos', v);
      return vehOut_(v);
    }
    if (!clean_(d.tipo, 60)) fail_('Elige el tipo de vehículo.');
    return vehOut_(vehAdd_({ cliente: cid, cuenta: a.id, tipo: d.tipo, modelo: d.modelo, matricula: d.matricula }));
  });
}
function vehList_(d, u) {
  admin_(u);
  return read_('Vehiculos').filter(v => v.activo !== false && ((d.cliente && v.cliente === d.cliente) || (d.contacto && v.contacto === d.contacto))).map(vehOut_);
}
function vehSave_(d, u) {
  admin_(u);
  return locked_(() => {
    if (d.id) {
      const v = read_('Vehiculos').find(x => x.id === d.id);
      if (!v) fail_('Vehículo no encontrado.');
      if (d.borrar) v.activo = false;
      else { ['modelo', 'tipo'].forEach(k => { if (d[k] !== undefined) v[k] = clean_(d[k], 80); }); if (d.matricula !== undefined) v.matricula = String(d.matricula || '').toUpperCase().trim(); }
      update_('Vehiculos', v);
      return vehOut_(v);
    }
    return vehOut_(vehAdd_({ cliente: clean_(d.cliente, 60), contacto: clean_(d.contacto, 60), tipo: d.tipo, modelo: d.modelo, matricula: d.matricula }));
  });
}

/* ================================================================== */
/* Para atender hoy (Inicio de dirección)                              */
/* ================================================================== */

function atender_(d, u) {
  admin_(u);
  const sols = read_('Solicitudes'), accs = read_('Cuentas'), cs = read_('Contactos'), hoy = day_(), now = Date.now();
  const mini = s => ({ id: s.id, numero: s.numero, nombre: s.nombre, resumen: s.resumen, total: s.total, propuesto: dd_(s.propuesto), dia: dd_(s.dia), fecha: s.fecha });
  const conSol = {}; sols.forEach(s => { if (s.cuenta) conSol[s.cuenta] = 1; if (s.email) conSol[s.email] = 1; });
  const cerradoC = {}; cs.forEach(c => { if (['Perdido', 'Archivado'].indexOf(c.fase) >= 0) cerradoC[c.id] = 1; });
  const sinSol = accs.filter(a => a.activo !== false && !a.cliente && !cerradoC[a.contacto] && !conSol[a.id] && !conSol[a.email] && now - Date.parse(a.creado) > 864e5 && now - Date.parse(a.creado) < 14 * 864e5)
    .map(a => { const c = cs.find(x => x.id === a.contacto); return { cuenta: a.id, nombre: a.nombre, telefono: a.telefono, email: a.email, contacto: a.contacto || '', creado: a.creado, ayuda: a.ayuda || '', cerrado: c && ['Perdido', 'Archivado', 'Ganado'].indexOf(c.fase) >= 0 }; }).filter(x => !x.cerrado);
  return {
    aceptadas: sols.filter(s => s.estado === 'Aceptada').map(mini),
    nuevas: sols.filter(s => s.estado === 'Recibida').map(mini),
    mensajes: sols.filter(s => ['Hecha', 'Rechazada', 'Cancelada'].indexOf(s.estado) < 0 && (s.chat || []).length && s.chat[s.chat.length - 1].de === 'cliente').map(mini),
    programadas: sols.filter(s => s.estado === 'Programada' && !s.servicio && dd_(s.dia) && dd_(s.dia) <= shift_(hoy, 1)).map(mini),
    bonos: read_('Monedero').filter(m => (m.tipo === 'bono' || m.tipo === 'regalo') && m.activo !== false && m.estado === 'Pendiente de pago').map(m => ({ id: m.id, ref: m.ref, nombre: m.tipo === 'regalo' ? 'Tarjeta regalo · ' + ((m.comp && m.comp.comprador) || m.email) : m.nombre, total: Number(m.total) || 0, email: m.email })),
    sinSolicitud: sinSol,
    colaboradores: accs.filter(a => a.colabSol && a.colabSol.estado === 'Pendiente' && a.activo !== false).map(a => ({ cuenta: a.id, nombre: a.nombre, telefono: a.telefono, creado: a.colabSol.at })),
    // Solo los que vienen solos (web, redes, área de clientes, WhatsApp…): las empresas que busca la IA van a Captación
    nuevosHoy: cs.filter(c => day_(c.creado) === hoy && !c.cliente && ['Perdido', 'Archivado'].indexOf(c.fase) < 0 && !/b[uú]squeda ia|aurora|captaci|crm anterior/i.test(String(c.origen || ''))).map(c => ({ id: c.id, nombre: c.nombre, origen: c.origen, telefono: c.telefono }))
  };
}

/* ================================================================== */
/* Tareas automáticas cada hora: ayuda a quien creó cuenta y no pidió  */
/* presupuesto (un único correo, a las 24 horas)                        */
/* ================================================================== */

function tareasPortal() {
  try { avisoContable_(); } catch (e) {}
  try { if (typeof tareasMejoras_ === 'function') tareasMejoras_(); } catch (e) { console.error(e); }
  try { if (typeof tareasReservas_ === 'function') tareasReservas_(); } catch (e) { console.error(e); }
  try { if (typeof tareasComercial_ === 'function') tareasComercial_(); } catch (e) { console.error(e); }
  const now = Date.now();
  const sols = read_('Solicitudes'), con = {};
  sols.forEach(s => { if (s.cuenta) con[s.cuenta] = 1; if (s.email) con[s.email] = 1; });
  const objetivo = read_('Cuentas').filter(a => a.activo !== false && !a.ayuda && !a.cliente && !con[a.id] && !con[a.email] && now - Date.parse(a.creado) > 864e5 && now - Date.parse(a.creado) < 7 * 864e5);
  objetivo.slice(0, 30).forEach(a => {
    pmail_(a.email, '¿Te ayudamos con tu presupuesto?', '¿Te echamos una mano?', ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', 'Ayer creaste tu cuenta en Efecto Mariposa, ¡gracias! Vemos que aún no has pedido tu presupuesto.', 'Si tienes alguna duda o algo no te ha funcionado, respóndenos a este correo o llámanos al <b>614 065 526</b> y te ayudamos encantados.', 'Recuerda: tienes un <b>−10 % en tu primer servicio</b> (desde 150 €).'], 'Pedir mi presupuesto', clientUrl_() + '#nuevo', 'Te ayudamos');
    locked_(() => {
      const x = read_('Cuentas').find(y => y.id === a.id); if (!x || x.ayuda) return;
      x.ayuda = iso_(); update_('Cuentas', x);
      const c = x.contacto ? read_('Contactos').find(y => y.id === x.contacto) : null;
      if (c && ['Perdido', 'Archivado', 'Ganado'].indexOf(c.fase) < 0) { c.proxAccion = 'Llamar: creó cuenta y no ha pedido presupuesto'; c.proxFecha = day_(); c.notas = (c.notas || []).concat([note_(null, 'Enviado correo automático de ayuda (24 h sin pedir presupuesto).', 'Correo')]); c.actualizado = iso_(); c.evento = calFollow_(c.evento, c.proxFecha, c.proxAccion, c.nombre, c.telefono); update_('Contactos', c); }
    });
  });
  flushMail_();
  return objetivo.length;
}

/* ================================================================== */
/* Una sola puerta: empresas y colaboradores entran con correo y       */
/* contraseña en el área de clientes (el PIN queda solo para el equipo) */
/* ================================================================== */

Object.assign(PORTAL_OPEN, { cPortal: 1, cColab: 1 });
Object.assign(PORTAL_ACTIONS, { cPortal: cPortal_, cColab: cColab_, invitar: invitar_, colabSave: colabSave_, clientColab: clientColab_, colabInfo: colabInfo_, colabLiquidar: colabLiquidar_, clientDelete: clientDelete_ });

/** Crea (o actualiza) la cuenta de acceso de una persona de empresa o de un colaborador y le envía la invitación. */
function inviteAccount_(o) {
  const email = String(o.email || '').trim().toLowerCase();
  if (!mailOk_(email)) fail_('Pon un correo válido para enviarle el acceso.');
  const accs = read_('Cuentas');
  let a = accs.find(x => x.email === email);
  if (a && a.tipo === 'particular' && a.cliente && o.tipo === 'empresa') fail_('Ese correo ya es de un cliente particular. Usa otro correo para el acceso de empresa.');
  if (!a) {
    a = { id: 'a-' + uid_().slice(0, 8), email: email, nombre: o.nombre, telefono: o.telefono || '', hash: '', sal: '', tipo: o.tipo, cliente: o.cliente || '', contacto: '', rol: o.permiso || '', ofertas: false, bienvenida: 'x', tokenV: 1, activo: true, creado: iso_(), ultimo: '', procedencia: 'Invitación de dirección', ayuda: 'x', usuario: o.usuario || '', colab: o.colab || '' };
    insert_('Cuentas', a);
  } else {
    if (o.tipo === 'empresa') { a.tipo = 'empresa'; a.usuario = o.usuario || a.usuario; a.cliente = o.cliente || a.cliente; a.rol = o.permiso || a.rol; }
    if (o.colab) a.colab = o.colab;   // si ya era particular o empresa, sigue siéndolo y además ve su pestaña de colaborador
    a.activo = true;
    update_('Cuentas', a);
  }
  if (a.hash && o.tipo === 'colaborador') {   // ya tiene contraseña: solo le avisamos de la nueva pestaña
    pmail_(email, 'Ya eres colaborador de Efecto Mariposa', 'Tienes tu área de colaborador', ['Hola, ' + esc_(String(o.nombre || a.nombre).split(' ')[0]) + ':', 'Desde ahora, en tu área de cliente verás la pestaña <b>Colaborador</b> con tu enlace, tu QR, tus comisiones y tus objetivos.', 'Entra con tu correo y tu contraseña de siempre.'], 'Entrar en mi área', clientUrl_() + '#area', 'Colaborador');
    return a;
  }
  const quien = o.tipo === 'empresa' ? 'el portal de ' + esc_(o.empresa || 'tu empresa') : 'tu área de colaborador';
  pmail_(email, 'Tu acceso a Efecto Mariposa', 'Te damos acceso a ' + quien, ['Hola, ' + esc_(String(o.nombre).split(' ')[0]) + ':',
    o.tipo === 'empresa' ? 'Desde ahora entras con tu correo y una contraseña. Verás vuestros vehículos en directo, fotos, incidencias, albaranes' + (o.permiso === 'responsable' ? ', facturas y vuestra tarifa' : '') + ', y podrás pedir servicios.' : 'Verás los clientes que nos has recomendado, tus comisiones, tus objetivos y tu enlace para compartir.',
    'Pulsa el botón para crear tu contraseña. El enlace caduca en 7 días; si caduca, pide otro desde «He olvidado la contraseña».'], 'Crear mi contraseña', clientUrl_() + '#inv=' + ctoken_(a, 'm', 7 * 864e5), 'Acceso');
  return a;
}
function invitar_(d, u) {
  admin_(u);
  return locked_(() => {
    if (d.usuario) {
      const w = read_('Usuarios').find(x => x.id === d.usuario && x.rol === 'cliente');
      if (!w) fail_('Persona no encontrada.');
      if (d.email) { w.email = clean_(d.email, 120).toLowerCase(); update_('Usuarios', w); }
      const c = clientById_(read_('Clientes'), (w.acceso || [])[0]) || {};
      inviteAccount_({ email: w.email, nombre: w.nombre, telefono: w.telefono, tipo: 'empresa', usuario: w.id, cliente: c.id || '', empresa: c.nombre, permiso: permiso_(w) });
      return { ok: true, email: w.email };
    }
    const c = read_('Clientes').find(x => x.id === d.cliente);
    if (!c || !c.colab || !c.colab.activo) fail_('Primero activa el colaborador.');
    const email = clean_(d.email, 120).toLowerCase() || emailsOf_(c)[0];
    inviteAccount_({ email: email, nombre: c.contacto || c.nombre, telefono: c.telefono, tipo: 'colaborador', colab: c.id });
    c.colab.acceso = email; update_('Clientes', c);
    return { ok: true, email: email };
  });
}
/** Abre el portal de empresa desde el área de clientes (sesión del portal, sin PIN). */
function cPortal_(d, u, req) {
  const a = csession_(req);
  if (a.tipo !== 'empresa' || !a.usuario) fail_('Esta cuenta no tiene portal de empresa.');
  const w = read_('Usuarios').find(x => x.id === a.usuario && x.activo);
  if (!w) fail_('Tu acceso de empresa está desactivado. Habla con Efecto Mariposa.');
  return { url: APP.appUrl + '#tk=' + token_(w) };
}

/* ------------------------------------------------------------------ */
/* Colaboradores: acuerdo, clientes traídos, comisiones y objetivos    */
/* ------------------------------------------------------------------ */

function colabFind_(txt) {
  const t = String(txt || '').trim();
  if (!t) return null;
  const up = t.toUpperCase().replace(/[^A-Z0-9]/g, ''), n = norm_(t);
  return read_('Clientes').find(c => c.colab && c.colab.activo && (String(c.colab.codigo || '').toUpperCase() === up || norm_(c.nombre) === n)) || null;
}
function colabCode_(nombre, all) {
  const base = String(nombre || 'COLAB').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'COLAB';
  let code = base, i = 2;
  while (all.some(c => c.colab && String(c.colab.codigo).toUpperCase() === code)) code = base + (i++);
  return code;
}
/** Dirección activa o ajusta el acuerdo de colaboración de una ficha (empresa, particular o solo colaborador). */
function colabSave_(d, u) {
  admin_(u);
  return locked_(() => {
    let c = d.id ? read_('Clientes').find(x => x.id === d.id) : null;
    if (!c && d.nuevo) {
      const nombre = clean_(d.nombre, 120);
      if (!nombre) fail_('Indica el nombre del colaborador.');
      c = { id: 'c-' + uid_().slice(0, 8), nombre: nombre, tipo: 'empresa', protocolo: 'general', tipos: TIPOS_GENERAL, contacto: clean_(d.contacto, 120), telefono: clean_(d.telefono, 40), email: clean_(d.email, 200), revisor: '', carpeta: '', activo: true, creado: iso_(), avisos: false, nif: upper_(d.nif, 20), direccion: '', ritmo: '', ultimo: '', crm: { notas: [] }, tarifa: {}, colab: null, colaborador: '', colabDesde: '' };
      insert_('Clientes', c);
    }
    if (!c) fail_('Ficha no encontrada.');
    const all = read_('Clientes');
    const prev = c.colab || {};
    const objetivos = Array.isArray(d.objetivos) ? d.objetivos.slice(0, 8).map(o => ({ titulo: clean_(o.titulo, 80), desde: dayOk_(o.desde) || '', hasta: dayOk_(o.hasta) || '', clientes: Math.max(0, Math.round(Number(o.clientes) || 0)), facturacion: money_(o.facturacion) || 0, premio: clean_(o.premio, 120) })).filter(o => o.titulo || o.clientes || o.facturacion) : (prev.objetivos || []);
    const extra = { tramos: d.tramos !== undefined ? !!d.tramos : (prev.tramos !== undefined ? !!prev.tramos : !!d.nuevo), acepta: prev.acepta || null, cobro: d.cobro ? { metodo: clean_(d.cobro.metodo, 20), dato: clean_(d.cobro.dato, 60) } : (prev.cobro || null) };
    c.colab = { activo: d.activo !== false, pct: Math.max(0, Math.min(50, Number(String(d.pct === undefined ? prev.pct : d.pct).replace(',', '.')) || 0)), meses: 12, codigo: prev.codigo || colabCode_(c.nombre, all.filter(x => x.id !== c.id)), solo: d.solo !== undefined ? !!d.solo : !!prev.solo || !!d.nuevo, objetivos: objetivos, acceso: prev.acceso || '', desde: prev.desde || day_() };
    Object.assign(c.colab, extra);
    ['anual', 'lugar', 'sinLimite', 'contrato'].forEach(key => { if (prev[key] !== undefined) c.colab[key] = prev[key]; });   // v4.35: CapFun conserva su acuerdo
    if (c.colab.sinLimite) c.colab.meses = 0;
    update_('Clientes', c);
    return { id: c.id, colab: c.colab, enlace: clientUrl_() + '?col=' + c.colab.codigo };
  });
}
/** Asocia (o quita) el colaborador que trajo a un cliente. */
function clientColab_(d, u) {
  admin_(u);
  return locked_(() => {
    const c = read_('Clientes').find(x => x.id === d.id);
    if (!c) fail_('Cliente no encontrado.');
    if (d.colaborador) {
      const k = read_('Clientes').find(x => x.id === d.colaborador && x.colab && x.colab.activo);
      if (!k) fail_('Colaborador no encontrado.');
      if (k.id === c.id) fail_('Un colaborador no puede traerse a sí mismo.');
      c.colaborador = k.id; c.colabDesde = dayOk_(d.desde) || c.colabDesde || day_();
    } else { c.colaborador = ''; c.colabDesde = ''; }
    update_('Clientes', c);
    return { colaborador: c.colaborador, colabDesde: dd_(c.colabDesde) };
  });
}
/** Al cobrar del todo una factura de un cliente traído, se apunta la comisión (12 meses desde que llegó). */
function comisionFactura_(f) {
  const all = read_('Comisiones'), prev = all.find(x => x.factura === f.id);
  if (f.estado !== 'Cobrada') {
    if (prev && prev.estado === 'Pendiente') { const sh = sheet_('Comisiones'); sh.deleteRow(findRow_(sh, prev.id)); bump_('Comisiones'); }
    return;
  }
  if (prev) return;
  const c = read_('Clientes').find(x => x.id === f.cliente);
  if (!c || !c.colaborador) return;
  const k = read_('Clientes').find(x => x.id === c.colaborador);
  if (!k || !k.colab || !k.colab.activo || (!k.colab.tramos && !(Number(k.colab.pct) > 0))) return;
  const desde = dd_(c.colabDesde) || day_(c.creado), fecha = dd_(f.fecha);
  const lim = new Date(desde + 'T12:00:00Z'); lim.setUTCMonth(lim.getUTCMonth() + (Number(k.colab.meses) || 12));
  if (fecha < desde || (!k.colab.sinLimite && fecha > lim.toISOString().slice(0, 10))) return;
  if (k.colab.lugar !== undefined && k.colab.lugar !== null && k.colab.lugar !== '') {   // v4.35 · solo los servicios hechos en su lugar (CapFun: el camping)
    const sol = read_('Solicitudes').find(x => x.factura === f.id || (x.senal && x.senal.factura === f.id));
    if (!sol || Number(sol.sel && sol.sel.w) !== Number(k.colab.lugar)) return;
  }
  const base = money_(f.imponible), y = fecha.slice(0, 4);
  const acum = colabAcum_(k.id, y, all);
  const pct = k.colab.tramos ? colabTramo_(acum).pct : Number(k.colab.pct);
  if (k.colab.tramos && acum < COLAB_PREMIO[0] && acum + base >= COLAB_PREMIO[0] && !all.some(x => x.colaborador === k.id && x.numero === 'PREMIO ' + y))
    insert_('Comisiones', { id: 'k-' + uid_().slice(0, 8), colaborador: k.id, cliente: '', factura: '', numero: 'PREMIO ' + y, fecha: fecha, base: 0, pct: 0, importe: COLAB_PREMIO[1], estado: 'Pendiente', liquidacion: '', creado: iso_() });
  insert_('Comisiones', { id: 'k-' + uid_().slice(0, 8), colaborador: k.id, cliente: c.id, factura: f.id, numero: f.numero, fecha: fecha, base: base, pct: pct, importe: r2_(base * pct / 100), estado: 'Pendiente', liquidacion: '', creado: iso_() });
}
function inicial_(n) { const p = String(n || '').trim().split(/\s+/); return p[0] + (p[1] ? ' ' + p[1][0] + '.' : ''); }
/** Resumen del colaborador. privado=true para su área (sin datos personales de los clientes). */
function colabData_(k, privado) {
  const clients = read_('Clientes').filter(c => c.colaborador === k.id);
  const fs = read_('Facturas').filter(f => f.estado !== 'Anulada');
  const kom = read_('Comisiones').filter(x => x.colaborador === k.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const hoy = day_(), ano = hoy.slice(0, 4), mes = hoy.slice(0, 7);
  const sum = l => r2_(l.reduce((t, x) => t + Number(x.importe || 0), 0));
  const fac = (cid, desde, hasta) => fs.filter(f => f.cliente === cid && (!desde || dd_(f.fecha) >= desde) && (!hasta || dd_(f.fecha) <= hasta)).reduce((t, f) => t + money_(f.imponible), 0);
  const objetivos = (k.colab.objetivos || []).map(o => {
    const n = clients.filter(c => (!o.desde || dd_(c.colabDesde) >= o.desde) && (!o.hasta || dd_(c.colabDesde) <= o.hasta)).length;
    const f = r2_(clients.reduce((t, c) => t + fac(c.id, o.desde, o.hasta), 0));
    return Object.assign({}, o, { llevaClientes: n, llevaFacturacion: f });
  });
  return {
    id: k.id, nombre: k.nombre, pct: k.colab.pct, meses: k.colab.meses || 12, codigo: k.colab.codigo, solo: !!k.colab.solo, acceso: k.colab.acceso || '',
    enlace: clientUrl_() + '?col=' + k.colab.codigo,
    clientes: clients.map(c => ({ id: privado ? '' : c.id, nombre: privado ? inicial_(c.nombre) : c.nombre, desde: dd_(c.colabDesde), facturado: r2_(fac(c.id, dd_(c.colabDesde))), servicios: fs.filter(f => f.cliente === c.id).length })),
    comisiones: kom.map(x => ({ id: x.id, fecha: dd_(x.fecha), numero: privado ? '' : x.numero, cliente: (() => { const c = clients.find(y => y.id === x.cliente); return c ? (privado ? inicial_(c.nombre) : c.nombre) : ''; })(), base: Number(x.base), pct: Number(x.pct), importe: Number(x.importe), estado: x.estado, liquidacion: x.liquidacion })),
    pendiente: sum(kom.filter(x => x.estado === 'Pendiente')), mes: sum(kom.filter(x => String(x.fecha).slice(0, 7) === mes)), ano: sum(kom.filter(x => String(x.fecha).slice(0, 4) === ano)), pagado: sum(kom.filter(x => x.estado === 'Liquidada')),
    objetivos: objetivos,
    tramos: !!k.colab.tramos, tramo: (() => { const acc = colabAcum_(k.id, ano); const t = colabTramo_(acc); return { facturado: acc, pct: t.pct, siguiente: t.siguiente, falta: t.siguiente ? r2_(t.siguiente[0] - acc) : 0, premio: COLAB_PREMIO, tabla: COLAB_TRAMOS }; })(),
    acepta: k.colab.acepta || null, cobro: k.colab.cobro || null, empresa: k.tipo === 'empresa'
  };
}
function colabInfo_(d, u) {
  admin_(u);
  const all = read_('Clientes');
  if (d.id) { const k = all.find(x => x.id === d.id && x.colab); if (!k) fail_('No es colaborador.'); return colabData_(k, false); }
  return all.filter(x => x.colab && x.colab.activo).map(k => { const x = colabData_(k, false); return { id: x.id, nombre: x.nombre, pct: x.pct, codigo: x.codigo, solo: x.solo, clientes: x.clientes.length, pendiente: x.pendiente, ano: x.ano }; });
}
function cColab_(d, u, req) {
  const a = csession_(req);
  if (!a.colab) fail_('Esta cuenta no es de colaborador.');
  const k = read_('Clientes').find(x => x.id === a.colab && x.colab && x.colab.activo);
  if (!k) fail_('Tu colaboración no está activa. Habla con Efecto Mariposa.');
  const x = colabData_(k, true);
  x.condiciones = k.colab.anual ? CAPFUN_COND : COLAB_COND; x.condV = COLAB_COND_V;
  if (!x.acepta || x.acepta.version !== COLAB_COND_V) { x.enlace = ''; x.codigo = ''; x.pendienteAceptar = true; }
  return x;
}
/** Liquidación mensual: marca como pagadas las comisiones pendientes y genera el resumen en PDF. */
function colabLiquidar_(d, u) {
  admin_(u);
  return locked_(() => {
    const k = read_('Clientes').find(x => x.id === d.id && x.colab);
    if (!k) fail_('Colaborador no encontrado.');
    let hasta = dayOk_(d.hasta) || day_();
    if (k.colab.anual) {   // v4.35 · liquidación anual: se cierra a 30 de noviembre
      const c = colabCierre_(k, day_());
      if (!c) fail_(k.nombre + ' se liquida una vez al año, al cierre del 30 de noviembre. El primer cierre es el 30/11/' + colabPeriodo_(k, day_()).hasta.slice(0, 4) + '.');
      hasta = c;
    }
    const pend = read_('Comisiones').filter(x => x.colaborador === k.id && x.estado === 'Pendiente' && dd_(x.fecha) <= hasta);
    if (!pend.length) fail_('No hay comisiones pendientes hasta esa fecha.');
    const ref = 'L' + hasta.slice(0, 7).replace('-', '') + '-' + k.colab.codigo;
    const total = r2_(pend.reduce((t, x) => t + Number(x.importe), 0));
    const clients = read_('Clientes');
    let archivo = '';
    try {
      const html = docHtml_({ tipo: 'LIQUIDACIÓN DE COMISIONES', numero: ref, fecha: hasta, meta: [['Fecha', hasta.split('-').reverse().join('/')], ['Comisión', k.colab.pct + ' % sobre base imponible cobrada'], ['Periodo', 'hasta ' + hasta.split('-').reverse().join('/')]], para: { nombre: k.nombre, nif: k.nif, direccion: k.direccion, contacto: k.contacto }, paraTitulo: 'COLABORADOR',
        cols: ['Fecha', 'Factura', 'Cliente', 'Base', '%', 'Comisión'], right: [3, 4, 5],
        filas: pend.map(x => [esc_(dd_(x.fecha).split('-').reverse().join('/')), esc_(x.numero), esc_(inicial_((clientById_(clients, x.cliente) || {}).nombre)), eurP_(Number(x.base)), x.pct + ' %', eurP_(Number(x.importe))]),
        totales: [['Total a liquidar', eurP_(total), true]],
        bloques: k.tipo !== 'empresa' ? ['<div class="bx wa"><b>Cómo lo cobras:</b> te lo ingresamos en los próximos días' + (k.colab.cobro && k.colab.cobro.dato ? ' por <b>' + esc_(k.colab.cobro.metodo || 'Bizum') + '</b> (' + esc_(k.colab.cobro.dato) + ')' : ' por Bizum o transferencia') + '. Referencia <b>' + ref + '</b>. Declara este ingreso según tu situación fiscal.</div>'] : ['<div class="bx wa"><b>Para cobrarlo:</b> envíanos tu factura por <b>' + eurP_(total) + '</b> (más los impuestos que te correspondan) con la referencia <b>' + ref + '</b>.</div>'] });
      const folder = folderNamed_(folderNamed_(rootClientes_(), 'Colaboradores'), k.nombre);
      archivo = saveDoc_(folder, 'Liquidación ' + ref + '.pdf', pdf_(html, 'Liquidación ' + ref)).getId();
    } catch (e) { console.error('PDF liquidación: ' + e); }
    pend.forEach(x => { x.estado = 'Liquidada'; x.liquidacion = ref; update_('Comisiones', x); });
    const to = k.colab.acceso || emailsOf_(k)[0];
    if (to) pmail_(to, 'Liquidación de comisiones ' + ref, 'Tu liquidación está lista', ['Hola, ' + esc_(String(k.nombre).split(' ')[0]) + ':', 'Hemos cerrado tus comisiones hasta el ' + hasta.split('-').reverse().join('/') + ': <b>' + eurP_(total) + '</b> (' + pend.length + (pend.length > 1 ? ' movimientos' : ' movimiento') + ').', k.tipo === 'empresa' ? 'Envíanos tu factura por ese importe con la referencia <b>' + ref + '</b> y te la pagamos. Tienes el detalle en tu área de colaborador.' : 'Te lo ingresamos en los próximos días' + (k.colab.cobro && k.colab.cobro.dato ? ' por <b>' + esc_(k.colab.cobro.metodo || 'Bizum') + '</b>' : ' por Bizum o transferencia') + ' con la referencia <b>' + ref + '</b>. Tienes el detalle en tu área de colaborador. ¡Gracias por recomendarnos!'], 'Ver mi área', clientUrl_() + '#area', 'Comisiones');
    return { ref: ref, total: total, n: pend.length, archivo: archivo };
  });
}

/* ------------------------------------------------------------------ */
/* Programa de colaboradores: tramos, solicitudes y condiciones        */
/* ------------------------------------------------------------------ */
const COLAB_TRAMOS = [[0, 10], [2000, 12], [5000, 15]];   // facturado (sin IVA) en el año por sus clientes → %
const COLAB_PREMIO = [5000, 100];                          // al pasar de 5.000 € en el año: 100 € de premio
const COLAB_COND_V = '2026-1';
const COLAB_COND = [
  ['Qué es', 'Recomiendas los servicios de Efecto Mariposa Clean (limpieza profesional de todo tipo de vehículos: coches, furgonetas, autocaravanas, campers y flotas) con tu enlace, tu QR o tu código personal, y ganas una comisión por cada cliente nuevo que llegue por ti.'],
  ['Sin inversión ni ataduras', 'No pagas nada, no hay exclusividad ni mínimos y puedes dejarlo cuando quieras. No es una relación laboral: colaboras por tu cuenta.'],
  ['Qué clientes cuentan', 'Los clientes nuevos que pidan presupuesto o se registren con tu enlace o tu código, o que nos indiques antes de su primer servicio. No cuentan quienes ya eran clientes o ya estaban en contacto con nosotros.'],
  ['Cuánto ganas', 'Un porcentaje de lo que facturamos a tus clientes (base sin IVA) durante sus primeros 12 meses: 10 % hasta 2.000 € al año, 12 % desde 2.000 € y 15 % desde 5.000 €, con un premio de 100 € al superar los 5.000 € en el año. El año va de enero a diciembre y cada tramo se aplica desde que lo alcanzas.'],
  ['Cuándo se genera', 'La comisión aparece en tu área cuando la factura de tu cliente está cobrada. Si se anula o se devuelve, la comisión se descuenta.'],
  ['Cómo cobras', 'Cada mes te enviamos la liquidación. Si eres empresa o autónomo, nos envías tu factura por ese importe; si eres particular, te lo ingresamos por Bizum o transferencia en los primeros 10 días del mes siguiente. Cada persona declara sus ingresos según su situación fiscal.'],
  ['Cómo recomendar', 'Con honestidad: no prometas precios, descuentos ni condiciones que no estén publicados, no envíes publicidad no deseada y usa nuestro nombre e imagen solo con los materiales que te facilitamos.'],
  ['Datos personales', 'No nos pases datos de otras personas sin su permiso: lo mejor es que entren por tu enlace. En tu área solo verás el nombre y la inicial de tus clientes.'],
  ['Cambios y baja', 'Podemos actualizar estas condiciones avisándote con 30 días de antelación; las comisiones ya generadas se respetan siempre. Si no se cumplen estas normas, podemos dar de baja la colaboración.']
];
/** Guía del colaborador en PDF (A4, logo y marca de agua), para el correo de bienvenida. */
function guiaPdf_() {
  const logo = dataUri_(APP.logoDriveId), wm = dataUri_(APP.marcaAguaDriveId) || logo;
  const navy = '#102d48', gold = '#ac812e', green = '#176447';
  const h3 = t => '<h3 style="color:' + navy + ';font-size:13px;margin:16px 0 5px">' + t + '</h3>';
  const p = t => '<p style="margin:0 0 7px;font-size:10.5px;line-height:1.55">' + t + '</p>';
  const ul = l => '<ul style="margin:0 0 6px 16px;padding:0;font-size:10.5px;line-height:1.55">' + l.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  const tier = (pct, txt, hi) => '<td style="width:33%;padding:4px"><div style="border:' + (hi ? '2px solid ' + gold : '1px solid #e6e1d4') + ';border-radius:8px;padding:10px;text-align:center;background:#fffdf8"><div style="font-size:24px;font-weight:bold;color:' + gold + '">' + pct + '</div><div style="font-size:9.5px;color:#5f7480">' + txt + '</div></div></td>';
  const step = (n, t) => '<tr><td style="width:26px;vertical-align:top;padding:4px 0"><div style="width:20px;height:20px;border-radius:10px;background:' + green + ';color:#fff;font-weight:bold;font-size:10px;text-align:center;line-height:20px">' + n + '</div></td><td style="padding:4px 0;font-size:10.5px;line-height:1.5">' + t + '</td></tr>';
  const body =
    '<table style="width:100%;border-collapse:collapse;border-bottom:3px solid ' + gold + ';margin-bottom:14px"><tr><td style="width:120px;padding-bottom:12px">' + (logo ? '<img src="' + logo + '" style="height:70px">' : '') + '</td><td style="padding-bottom:12px"><div style="color:' + gold + ';font-weight:bold;font-size:10px;letter-spacing:.5px">GUÍA DEL COLABORADOR</div><div style="color:' + navy + ';font-size:21px;font-weight:bold;margin-top:3px">Gana un dinero extra recomendándonos</div></td></tr></table>' +
    p('Gracias por formar parte del programa de colaboradores de <b>Efecto Mariposa Clean</b>. Esta guía te explica cómo funciona, cuánto puedes ganar y cómo recomendarnos bien.') +
    h3('Qué es') + p('Recomiendas nuestros servicios a quien conozcas y, por cada cliente nuevo que llegue por ti, te llevas un porcentaje de todo lo que facture durante su primer año con nosotros. No inviertes nada, no hay mínimos ni exclusividad, y lo dejas cuando quieras.') +
    h3('Qué recomiendas') + p('Limpieza profesional de todo tipo de vehículos en la Comunidad de Madrid, a domicilio o en nuestro recinto: <b>coches y SUV, furgonetas, autocaravanas, campers, caravanas y flotas de empresa</b>. Limpieza interior y exterior, tapicerías, tratamiento de ozono, bonos de varias limpiezas y tarjetas regalo. Los precios están siempre en efectomariposaclean.es.') +
    h3('Cuánto ganas') + p('Un porcentaje de lo que facturan tus clientes en el año, sin IVA. Cuanto más recomiendas, más subes:') +
    '<table style="width:100%;border-collapse:collapse"><tr>' + tier('10 %', 'hasta 2.000 € al año') + tier('12 %', 'desde 2.000 €', true) + tier('15 %', 'desde 5.000 € + 100 € de premio') + '</tr></table>' +
    '<div style="background:#f6f1e6;border-left:3px solid ' + gold + ';border-radius:4px;padding:8px 12px;margin:8px 0;font-size:10.5px;line-height:1.5"><b>Ejemplo.</b> Traes a cinco personas y entre todas facturan 3.000 € en el año: ganas unos <b>320 €</b>. Si alguna repite durante su primer año, vuelves a ganar.</div>' +
    h3('Cómo funciona') + '<table style="border-collapse:collapse">' + step(1, '<b>Te apuntas.</b> Creas tu cuenta en el área de clientes y pides ser colaborador. Lo revisamos en 24–48 horas.') + step(2, '<b>Aceptas las condiciones</b> en tu área (pestaña Colaborador). Se activan tu enlace, tu QR y tu código.') + step(3, '<b>Compartes.</b> Quien pida presupuesto con tu enlace queda asociado a ti automáticamente.') + step(4, '<b>Lo ves crecer.</b> En tu área aparecen tus clientes (nombre e inicial) y cada comisión cuando pagan su servicio.') + step(5, '<b>Cobras cada mes.</b> Si eres particular, por Bizum o transferencia; si eres empresa o autónomo, con tu factura.') + '</table>' +
    h3('Cómo recomendarnos bien') + ul(['Mándalo por WhatsApp a quien sepas que tiene un vehículo que limpiar, o súbelo a tus estados y redes.', 'Si tienes un negocio (taller, camping, tienda, oficina), imprime tu QR y déjalo a la vista.', 'Cuenta tu experiencia si ya eres cliente: es lo que más convence.']) +
    '<div style="background:#e9f6ef;border-radius:10px;padding:8px 12px;margin:6px 0;font-size:10.5px;line-height:1.5"><i>«¡Hola! Te paso a los de Efecto Mariposa: limpian coches, furgonetas y autocaravanas a domicilio y lo dejan como nuevo. Con este enlace calculas el precio en un minuto: (tu enlace)»</i></div>' +
    h3('Lo que no se puede hacer') + ul(['Prometer precios, descuentos o condiciones que no estén publicados.', 'Enviar publicidad a quien no la quiere o hacer spam en grupos.', 'Pasarnos datos de otras personas sin su permiso: mejor que entren con tu enlace.']) +
    h3('Preguntas rápidas') + p('<b>¿Qué clientes cuentan?</b> Los nuevos que lleguen con tu enlace, QR o código; no quienes ya eran clientes. <b>¿Cuándo aparece la comisión?</b> Cuando tu cliente ha pagado; si una factura se anula, se descuenta. <b>¿Y si llego a 5.000 €?</b> Pasas al 15 % desde ese momento y te llevas 100 € de premio. Los tramos se reinician cada enero.');
  const html = '<html><head><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#16303f}</style></head><body><div style="position:relative;padding:34px 40px 40px">' +
    (wm ? '<img src="' + wm + '" style="position:absolute;left:50%;top:40%;width:430px;margin-left:-215px;opacity:.06">' : '') + body +
    '<div style="margin-top:16px;border-top:1px solid #e6edef;padding-top:7px;font-size:8.5px;color:#7d9099;text-align:center">Efecto Mariposa Clean · Comunidad de Madrid · WhatsApp 614 065 526 · efectomariposaclean.es · Las condiciones completas se aceptan en tu área de colaborador.</div></div></body></html>';
  return pdf_(html, 'Guía del colaborador · Efecto Mariposa');
}
function colabAcum_(kid, y, all) { return r2_((all || read_('Comisiones')).filter(x => x.colaborador === kid && x.factura && String(dd_(x.fecha)).slice(0, 4) === y).reduce((t, x) => t + Number(x.base || 0), 0)); }
function colabTramo_(acc) {
  let i = 0; COLAB_TRAMOS.forEach((t, j) => { if (acc >= t[0]) i = j; });
  return { pct: COLAB_TRAMOS[i][1], siguiente: COLAB_TRAMOS[i + 1] || null };
}
/** El cliente pide ser colaborador desde su área. */
function cColabSolicitar_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  throttle_('colsol:' + a.id, 4);
  return locked_(() => {
    const acc = read_('Cuentas').find(x => x.id === a.id);
    if (acc.colab) fail_('Ya eres colaborador: lo tienes en tu pestaña «Colaborador».');
    if (acc.colabSol && acc.colabSol.estado === 'Pendiente') fail_('Tu solicitud ya está en revisión. Te escribimos enseguida.');
    const metodo = d.metodo === 'Transferencia' ? 'Transferencia' : 'Bizum', dato = clean_(d.dato, 60);
    if (!dato) fail_(metodo === 'Bizum' ? 'Indica el teléfono de tu Bizum.' : 'Indica tu IBAN.');
    if (!d.acepto) fail_('Acepta que revisemos tu solicitud.');
    acc.colabSol = { estado: 'Pendiente', at: iso_(), como: clean_(d.como, 120), nota: clean_(d.nota, 400), cobro: { metodo: metodo, dato: dato } };
    update_('Cuentas', acc);
    pmail_(ownerMail_(), '🤝 Quiere ser colaborador · ' + acc.nombre, 'Nueva solicitud de colaborador', ['<b>' + esc_(acc.nombre) + '</b> (' + esc_(acc.telefono || '') + ' · ' + esc_(acc.email) + ') quiere ser colaborador.', acc.colabSol.como ? 'Cómo lo va a mover: ' + esc_(acc.colabSol.como) : '', acc.colabSol.nota ? 'Nota: ' + esc_(acc.colabSol.nota) : '', 'Cobro: ' + metodo].filter(Boolean), 'Revisarla', APP.appUrl + '#/clientes', 'Colaboradores');
    pmail_(acc.email, 'Hemos recibido tu solicitud de colaborador', 'Solicitud recibida', ['Hola, ' + esc_(String(acc.nombre).split(' ')[0]) + ':', 'Gracias por querer recomendarnos. Revisamos tu solicitud y te escribimos en 24–48 horas.', 'Cuando la aprobemos, verás en tu área la pestaña <b>Colaborador</b> con las condiciones, tu enlace y tu QR.'], 'Ir a mi área', clientUrl_() + '#area', 'Colaboradores');
    return { ok: true };
  });
}
function colabSolicitudes_(d, u) {
  admin_(u);
  return read_('Cuentas').filter(a => a.colabSol && a.colabSol.estado === 'Pendiente' && a.activo !== false).map(a => ({ id: a.id, nombre: a.nombre, email: a.email, telefono: a.telefono, tipo: a.tipo, cliente: a.cliente || '', at: a.colabSol.at, como: a.colabSol.como, nota: a.colabSol.nota, cobro: a.colabSol.cobro }));
}
function colabAprobar_(d, u) {
  admin_(u);
  return locked_(() => {
    const a = read_('Cuentas').find(x => x.id === d.cuenta);
    if (!a || !a.colabSol) fail_('Solicitud no encontrada.');
    if (d.rechazar) {
      a.colabSol = Object.assign({}, a.colabSol, { estado: 'Rechazada', fin: iso_(), motivo: clean_(d.motivo, 200) });
      update_('Cuentas', a);
      pmail_(a.email, 'Tu solicitud de colaborador', 'Gracias por tu interés', ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', 'Gracias por querer colaborar con nosotros. Por ahora no podemos activar tu colaboración' + (a.colabSol.motivo ? ': ' + esc_(a.colabSol.motivo) : '') + '.', 'Seguimos encantados de tenerte como cliente.'], 'Ir a mi área', clientUrl_() + '#area', 'Colaboradores');
      return { rechazada: true };
    }
    const all = read_('Clientes');
    let c = a.cliente ? all.find(x => x.id === a.cliente) : null;
    if (!c) {
      c = all.find(x => (a.telefono && norm_(x.telefono) === norm_(a.telefono)) || emailsOf_(x).indexOf(String(a.email).toLowerCase()) >= 0) || null;
      if (!c) { c = { id: 'c-' + uid_().slice(0, 8), nombre: a.nombre, tipo: a.tipo === 'empresa' ? 'empresa' : 'particular', protocolo: 'general', tipos: TIPOS_GENERAL, contacto: '', telefono: a.telefono || '', email: a.email, revisor: '', carpeta: '', activo: true, creado: iso_() }; insert_('Clientes', c); }
      if (a.tipo !== 'empresa') { a.cliente = c.id; }
    }
    const prev = c.colab || {};
    c.colab = Object.assign({}, prev, { activo: true, tramos: d.fija ? false : true, pct: d.fija ? Math.max(0, Math.min(50, Number(String(d.pct).replace(',', '.')) || 10)) : 10, meses: 12, codigo: prev.codigo || colabCode_(c.nombre, all.filter(x => x.id !== c.id)), solo: !!prev.solo, objetivos: prev.objetivos || [], acceso: a.email, desde: prev.desde || day_(), cobro: a.colabSol.cobro || prev.cobro || null, acepta: prev.acepta || null });
    update_('Clientes', c);
    a.colab = c.id;
    a.colabSol = Object.assign({}, a.colabSol, { estado: 'Aprobada', fin: iso_() });
    update_('Cuentas', a);
    let guia = null; try { guia = guiaPdf_(); } catch (e) { console.error('Guía PDF: ' + e); }
    pmail_(a.email, '¡Ya eres colaborador de Efecto Mariposa!', 'Bienvenido al programa de colaboradores', ['Hola, ' + esc_(String(a.nombre).split(' ')[0]) + ':', 'Hemos aprobado tu solicitud. Entra en tu área, pestaña <b>Colaborador</b>, lee las condiciones y acéptalas: en ese momento se activan tu enlace y tu QR.', 'Comisión: <b>10 %</b> hasta 2.000 € al año, <b>12 %</b> desde 2.000 € y <b>15 %</b> desde 5.000 €, más <b>100 € de premio</b> al pasar de 5.000 €.', guia ? 'Te adjuntamos la <b>Guía del colaborador</b> en PDF: en cinco minutos sabrás cómo recomendarnos y cuánto puedes ganar. También la tienes en tu área.' : 'En tu área tienes la <b>Guía del colaborador</b>: en cinco minutos sabrás cómo recomendarnos y cuánto puedes ganar.'], 'Activar mi enlace', clientUrl_() + '#area', 'Colaboradores', guia);
    return { id: c.id };
  });
}
/** El colaborador acepta las condiciones: se guarda la fecha y una copia en PDF. */
function cColabAcepta_(d, u, req) {
  const a = csession_(req);
  noPreview_(a);
  if (!d.acepto) fail_('Marca que has leído y aceptas las condiciones.');
  return locked_(() => {
    const k = read_('Clientes').find(x => x.id === a.colab && x.colab && x.colab.activo);
    if (!k) fail_('Tu colaboración no está activa.');
    k.colab = Object.assign({}, k.colab, { acepta: { at: iso_(), nombre: clean_(d.nombre, 120) || a.nombre, email: a.email, version: COLAB_COND_V } });
    update_('Clientes', k);
    try {
      const html = docHtml_({ tipo: 'CONDICIONES DE COLABORACIÓN', numero: 'v' + COLAB_COND_V, fecha: day_(), meta: [['Colaborador', esc_(k.nombre)], ['Código', esc_(k.colab.codigo)], ['Aceptado', esc_(k.colab.acepta.nombre) + ' · ' + esc_(a.email) + ' · ' + Utilities.formatDate(new Date(), 'Europe/Madrid', 'dd/MM/yyyy HH:mm')]],
        cols: ['Apartado', 'Condición'], right: [], filas: (k.colab.anual ? CAPFUN_COND : COLAB_COND).map(x => ['<b>' + esc_(x[0]) + '</b>', esc_(x[1])]), totales: [], bloques: ['<div class="bx"><b>Aceptación electrónica</b> desde el área de clientes de Efecto Mariposa Clean.</div>'] });
      const folder = folderNamed_(folderNamed_(rootClientes_(), 'Colaboradores'), k.nombre);
      saveDoc_(folder, 'Condiciones colaboración ' + k.colab.codigo + '.pdf', pdf_(html, 'Condiciones ' + k.colab.codigo));
    } catch (e) { console.error('PDF condiciones: ' + e); }
    pmail_(ownerMail_(), '✅ ' + k.nombre + ' ha aceptado las condiciones de colaborador', 'Condiciones aceptadas', ['<b>' + esc_(k.nombre) + '</b> ya tiene activos su enlace y su QR (código ' + esc_(k.colab.codigo) + ').'], 'Ver ficha', APP.appUrl + '#/ficha/' + k.id, 'Colaboradores');
    return { ok: true };
  });
}
Object.assign(PORTAL_OPEN, { cColabSolicitar: 1, cColabAcepta: 1 });
Object.assign(PORTAL_ACTIONS, { cColabSolicitar: cColabSolicitar_, cColabAcepta: cColabAcepta_, colabSolicitudes: colabSolicitudes_, colabAprobar: colabAprobar_ });

/* ------------------------------------------------------------------ */
/* Borrar clientes de prueba                                           */
/* ------------------------------------------------------------------ */

function delRow_(name, id) { const sh = sheet_(name), r = findRow_(sh, id); if (r) { sh.deleteRow(r); bump_(name); return true; } return false; }
function trash_(id) { if (id) try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
/** Todo lo que cuelga de un cliente (para «Eliminar cliente»). Las facturas nunca se tocan. */
function clientTodo_(c) {
  const accs = read_('Cuentas').filter(a => a.cliente === c.id || a.colab === c.id);
  const accIds = accs.map(a => a.id);
  const cons = read_('Contactos').filter(x => x.cliente === c.id);
  const conIds = cons.map(x => x.id);
  const servs = read_('Servicios').filter(x => x.cliente === c.id);
  const sIds = {}; servs.forEach(x => sIds[x.id] = 1);
  return {
    accs: accs, cons: cons, servs: servs,
    sols: read_('Solicitudes').filter(x => x.cliente === c.id || (x.contacto && conIds.indexOf(x.contacto) >= 0) || (x.cuenta && accIds.indexOf(x.cuenta) >= 0)),
    quotes: read_('Presupuestos').filter(x => x.cliente === c.id || (x.contacto && conIds.indexOf(x.contacto) >= 0)),
    albs: read_('Albaranes').filter(x => x.cliente === c.id),
    fotos: read_('Fotos').filter(x => sIds[x.servicio]),
    incs: read_('Incidencias').filter(x => sIds[x.servicio]),
    tiempos: read_('Tiempos').filter(x => sIds[x.servicio]),
    wallet: read_('Monedero').filter(x => x.cliente === c.id || (x.cuenta && accIds.indexOf(x.cuenta) >= 0)),
    vehs: read_('Vehiculos').filter(x => x.cliente === c.id || (x.cuenta && accIds.indexOf(x.cuenta) >= 0) || (x.contacto && conIds.indexOf(x.contacto) >= 0)),
    users: read_('Usuarios').filter(w => w.rol === 'cliente' && (w.acceso || []).length === 1 && w.acceso[0] === c.id),
    coms: read_('Comisiones').filter(x => (x.colaborador === c.id || x.cliente === c.id) && x.estado !== 'Liquidada'),
    facturas: read_('Facturas').filter(f => f.cliente === c.id).length
  };
}
function clientDelete_(d, u) {
  admin_(u);
  const c0 = read_('Clientes').find(x => x.id === d.id);
  if (!c0) fail_('Cliente no encontrado.');
  const t0 = clientTodo_(c0);
  const resumen = { servicios: t0.servs.length, solicitudes: t0.sols.length, presupuestos: t0.quotes.length, albaranes: t0.albs.length, fotos: t0.fotos.length, incidencias: t0.incs.length, bonosVales: t0.wallet.length, vehiculos: t0.vehs.length, cuentas: t0.accs.length, prospectos: t0.cons.length, accesosEmpresa: t0.users.length, comisiones: t0.coms.length, facturas: t0.facturas };
  if (d.ver) return { nombre: c0.nombre, resumen: resumen };
  if (String(d.confirmar || '').trim().toUpperCase() !== 'BORRAR') fail_('Escribe BORRAR para confirmar.');
  return locked_(() => {
    const c = read_('Clientes').find(x => x.id === d.id);
    if (!c) fail_('Cliente no encontrado.');
    const t = clientTodo_(c);
    t.sols.forEach(x => { if (x.servicio) x.servicio = ''; solPurge_(x); });
    t.fotos.forEach(f => { trash_(f.archivo); trash_(f.mini); delRow_('Fotos', f.id); });
    t.incs.forEach(x => delRow_('Incidencias', x.id));
    t.tiempos.forEach(x => delRow_('Tiempos', x.id));
    t.servs.forEach(x => delRow_('Servicios', x.id));
    t.albs.forEach(x => { trash_(x.archivo); delRow_('Albaranes', x.id); });
    t.quotes.forEach(x => { trash_(x.archivo); delRow_('Presupuestos', x.id); });
    t.wallet.forEach(x => delRow_('Monedero', x.id));
    read_('Vehiculos').filter(v => t.vehs.some(y => y.id === v.id)).forEach(v => delRow_('Vehiculos', v.id));
    t.coms.forEach(x => delRow_('Comisiones', x.id));
    t.users.forEach(w => delRow_('Usuarios', w.id));
    t.cons.forEach(x => { try { const cal = cal_(), ev = x.evento && cal ? cal.getEventById(x.evento) : null; if (ev) ev.deleteEvent(); } catch (e) {} delRow_('Contactos', x.id); });
    t.accs.forEach(a => {
      if (a.cliente === c.id || a.tipo === 'colaborador') delRow_('Cuentas', a.id);
      else { a.colab = ''; update_('Cuentas', a); }
    });
    read_('Clientes').filter(x => x.colaborador === c.id).forEach(x => { x.colaborador = ''; x.colabDesde = ''; update_('Clientes', x); });
    if (t.facturas) {   // las facturas se guardan siempre (obligación legal): la ficha queda oculta solo para ellas
      c.activo = false; c.colab = null; c.crm = { notas: [], proxFecha: '', proxAccion: '' };
      update_('Clientes', c);
      return { borrado: false, ocultado: true, facturas: t.facturas, resumen: resumen };
    }
    delRow_('Clientes', c.id);
    return { borrado: true, resumen: resumen };
  });
}

/* ------------------------------------------------------------------ */
/* Presupuestos abiertos: se cierran solos cuando ya hay servicio o    */
/* factura posterior del mismo cliente                                  */
/* ------------------------------------------------------------------ */

function quotesAuto_() {
  const qs = read_('Presupuestos').filter(p => p.estado === 'Enviado');
  if (!qs.length) return;
  const cs = read_('Contactos'), fs = read_('Facturas'), sv = read_('Servicios');
  const cerrar = qs.filter(p => {
    const cid = p.cliente || ((cs.find(c => c.id === p.contacto) || {}).cliente) || '';
    if (!cid) return false;
    const d = dd_(p.fecha);
    return fs.some(f => f.cliente === cid && f.estado !== 'Anulada' && dd_(f.fecha) >= d) || sv.some(s => s.cliente === cid && day_(s.creado) >= d);
  });
  if (!cerrar.length) return;
  locked_(() => { read_('Presupuestos').filter(p => cerrar.some(x => x.id === p.id) && p.estado === 'Enviado').forEach(p => { p.estado = 'Aceptado'; update_('Presupuestos', p); }); });
}


/* ================================================================== */
/* v4.3.0 · Tarjeta regalo pedida desde la web, y limpieza de pruebas  */
/* La tarjeta entra «Pendiente de pago»; al registrar el pago se crea  */
/* su código VR y se envía por correo. Igual que los bonos.            */
/* ================================================================== */

const REGALO_IMPORTES = [50, 100, 150, 200, 250, 300, 500];
const REGALO_TIPOS = { esencial: 'Esencial', completa: 'Completa', premium: 'Premium', libre: 'Importe libre' };
Object.assign(PORTAL_OPEN, { pRegalo: 1 });
Object.assign(PORTAL_ACTIONS, { pRegalo: pRegalo_, solDelete: solDelete_, contactDelete: contactDelete_ });

/** Pedido de tarjeta regalo desde la web (sin cuenta). */
function pRegalo_(d) {
  const dev = clean_(d.device, 64);
  throttle_('regalo:' + dev, 4);
  throttle_('regalo:all', 60);
  const nombre = clean_(d.nombre, 80), tel = clean_(d.telefono, 30), email = clean_(d.email, 120).toLowerCase();
  if (!nombre) fail_('Escribe tu nombre.');
  if (norm_(tel).length < 9) fail_('Escribe un teléfono válido.');
  if (!mailOk_(email)) fail_('Escribe un correo válido: ahí te llegan los datos de pago y el código.');
  if (!d.privacidad) fail_('Acepta la política de privacidad para continuar.');
  const imp = Number(d.importe);
  if (REGALO_IMPORTES.indexOf(imp) < 0) fail_('Importe no válido.');
  const tipo = REGALO_TIPOS[d.tipo] ? d.tipo : 'libre';
  const formato = d.formato === 'impresa' && tipo !== 'libre' ? 'impresa' : 'digital';
  const emailPara = clean_(d.emailPara, 120).toLowerCase();
  if (emailPara && !mailOk_(emailPara)) fail_('El correo de quien la recibe no es válido. Déjalo vacío si prefieres dársela tú.');
  const o = origen_(d);
  return locked_(() => {
    const all = read_('Monedero'), y = new Date().getFullYear();
    let max = 0;
    all.forEach(m => { const x = String(m.ref || '').match(/^TR(\d{4})-(\d+)$/); if (x && Number(x[1]) === y) max = Math.max(max, Number(x[2])); });
    const ref = 'TR' + y + '-' + ('00' + (max + 1)).slice(-3);
    const comp = { comprador: nombre, telefono: tel, tipo: REGALO_TIPOS[tipo], formato: formato, dedicatoria: clean_(d.dedicatoria, 140), emailPara: emailPara, procedencia: o.texto };
    const resumen = 'Tarjeta regalo ' + comp.tipo + ' de ' + eurP_(imp) + ' (' + (formato === 'impresa' ? 'impresa en caja regalo' : 'digital') + ')';
    const m = { id: 'w-' + uid_().slice(0, 8), tipo: 'regalo', cliente: '', cuenta: '', nombre: 'Vale regalo', codigo: '', visitas: 0, usadas: 0, saldo: 0, inicial: 0, caduca: '',
      para: clean_(d.para, 120), de: clean_(d.de, 120), email: email, notas: [comp.dedicatoria && 'Dedicatoria: «' + comp.dedicatoria + '»', 'Formato: ' + formato, 'Tel. ' + tel].filter(Boolean).join(' · '),
      movs: [{ at: iso_(), texto: 'Pedida desde la web por ' + nombre + ': ' + resumen }], creado: iso_(), activo: true, usuario: '', total: imp, pagado: 0, ref: ref, matricula: '', comp: comp, estado: 'Pendiente de pago' };
    const acc = read_('Cuentas').find(a => a.email === email && a.activo !== false);
    if (acc) { m.cuenta = acc.id; m.cliente = acc.cliente || ''; }
    insert_('Monedero', m);
    const detalle = resumen + (m.para ? '\nPara: ' + m.para : '') + (m.de ? '\nDe: ' + m.de : '') + (comp.dedicatoria ? '\nDedicatoria: «' + comp.dedicatoria + '»' : '') + (emailPara ? '\nEnviar el código también a: ' + emailPara : '') + '\n' + o.texto;
    regaloCrm_(nombre, tel, email, ref, imp, detalle, o, d.ofertas);
    const pi = pagoInfo_();
    pmail_(email, 'Tu tarjeta regalo · ' + ref, 'Hemos recibido tu pedido', ['Hola, ' + esc_(nombre.split(' ')[0]) + ':', 'Gracias por regalar Efecto Mariposa. Tu pedido: <b>' + esc_(resumen) + '</b>' + (m.para ? ' para ' + esc_(m.para) : '') + '.',
      'Para activarla, haz el pago de <b>' + eurP_(imp) + '</b>' + (pi.bizum ? ' por Bizum al <b>' + esc_(pi.bizum) + '</b>' : '') + (pi.iban ? (pi.bizum ? ' o' : '') + ' por transferencia a <b>' + esc_(pi.iban) + '</b> (' + esc_(pi.titular) + ')' : '') + ', con el concepto <b>' + ref + '</b>.',
      'En cuanto lo recibamos te enviamos el código de la tarjeta' + (formato === 'impresa' ? ' y te avisamos para entregarte la tarjeta impresa en su caja regalo' : '') + '. Es válida 12 meses desde ese momento.'], '', '', 'Tarjeta regalo');
    pmail_(ownerMail_(), '🎁 Tarjeta regalo pedida · ' + nombre + ' · ' + ref, 'Tarjeta regalo pedida desde la web', ['<b>' + esc_(nombre) + '</b> · ' + esc_(tel) + ' · ' + esc_(email), esc_(detalle).replace(/\n/g, '<br>'), 'Cuando te llegue el pago, entra en <b>Bonos y ofertas</b> y pulsa <b>Registrar pago</b>: se crea el código y se le envía solo.'], 'Abrir Bonos y ofertas', APP.appUrl + '#/monedero', 'Tarjeta regalo');
    return { ref: ref, total: imp };
  });
}
/** Anota el pedido de tarjeta en el CRM: en la ficha si ya es cliente, si no como prospecto. */
function regaloCrm_(nombre, tel, email, ref, imp, detalle, o, ofertas) {
  const nota = note_(null, 'Pide la tarjeta regalo ' + ref + ' desde la web (pendiente de pago).\n' + detalle, 'Nota');
  const cl = read_('Clientes').find(c => (norm_(tel) && norm_(c.telefono) === norm_(tel)) || emailsOf_(c).indexOf(email) >= 0);
  if (cl) { cl.crm = cl.crm || {}; cl.crm.notas = (cl.crm.notas || []).concat([nota]); cl.crm.proxFecha = day_(); cl.crm.proxAccion = 'Cobrar tarjeta regalo ' + ref; update_('Clientes', cl); return; }
  let c = read_('Contactos').find(x => !x.cliente && ((norm_(tel) && norm_(x.telefono) === norm_(tel)) || (x.email && String(x.email).toLowerCase() === email)));
  if (c) {
    comReactivar_(c, nota.texto, 'Cobrar tarjeta regalo ' + ref, null);
    if (!c.fase) c.fase = 'Nuevo';
    update_('Contactos', c);
  } else {
    c = { id: 'p-' + uid_().slice(0, 8), nombre: nombre, tipo: 'Particular', contacto: '', telefono: tel, email: email, vehiculo: '', ubicacion: '', fase: 'Nuevo', prioridad: 'A', proxAccion: 'Cobrar tarjeta regalo ' + ref, proxFecha: day_(), origen: o.etiqueta, colaborador: o.colabId, importe: r2_(imp / 1.21), notas: [nota], revisar: false, cliente: '', evento: '', carpeta: '', creado: iso_(), actualizado: iso_(), ref: 'regalo:' + ref };
    insert_('Contactos', c);
  }
}
/** Pago de una tarjeta pedida desde la web: con el importe completo se crea el código y se envía. */
function regaloPago_(m, imp, d) {
  m.pagado = r2_((Number(m.pagado) || 0) + imp);
  m.movs = (m.movs || []).concat([{ at: iso_(), texto: 'Pago recibido (' + (clean_(d.metodo, 20) || 'Bizum') + ')' + (clean_(d.nota, 120) ? ' · ' + clean_(d.nota, 120) : ''), imp: imp }]);
  if (m.pagado + 0.01 >= Number(m.total)) {
    const all = read_('Monedero'), comp = m.comp || {};
    m.codigo = giftCode_(all); m.saldo = Number(m.total); m.inicial = Number(m.total); m.estado = 'Activo';
    const c = new Date(); c.setFullYear(c.getFullYear() + 1); m.caduca = Utilities.formatDate(c, APP.zona, 'yyyy-MM-dd');
    m.movs.push({ at: iso_(), texto: 'Tarjeta activada · código ' + m.codigo + ' · válida hasta ' + m.caduca.split('-').reverse().join('/'), imp: Number(m.total) });
    const hasta = m.caduca.split('-').reverse().join('/');
    const lineas = (saludo) => [saludo, (m.de ? esc_(m.de) + ' te regala' : 'Tienes') + ' una tarjeta de <b>' + eurP_(m.total) + '</b> para la limpieza de tu autocaravana, camper, caravana o coche.' + (comp.dedicatoria ? '<br><i>«' + esc_(comp.dedicatoria) + '»</i>' : ''), 'Código: <b style="font-size:20px;letter-spacing:2px">' + m.codigo + '</b>', 'Escríbelo al pedir el presupuesto en efectomariposaclean.es o guárdalo en tu área de cliente (Monedero). Válida hasta el ' + hasta + '.'];
    pmail_(m.email, '🎁 Tu tarjeta regalo ya está activa · ' + m.codigo, 'Pago recibido: aquí tienes el código', ['Hola, ' + esc_(String(comp.comprador || '').split(' ')[0]) + ':', 'Hemos recibido el pago de la tarjeta ' + esc_(m.ref) + '. ¡Gracias!', 'Este es el código para ' + (m.para ? esc_(m.para) : 'la persona a la que se la regalas') + ': <b style="font-size:20px;letter-spacing:2px">' + m.codigo + '</b>', comp.formato === 'impresa' ? 'Te escribimos para entregarte la tarjeta impresa en su caja regalo.' : 'Puedes reenviarle este correo o darle el código como prefieras.' + (comp.emailPara ? ' También se lo hemos enviado a ' + esc_(comp.emailPara) + '.' : ''), 'Válida hasta el ' + hasta + '.'], 'Ir a la web', 'https://www.efectomariposaclean.es/', 'Tarjeta regalo');
    if (comp.emailPara && mailOk_(comp.emailPara)) pmail_(comp.emailPara, '🎁 Tienes una tarjeta regalo de Efecto Mariposa', '¡Te han regalado una limpieza!', lineas(m.para ? 'Hola, ' + esc_(m.para) + ':' : 'Hola:'), 'Usar mi tarjeta', clientUrl_(), 'Tarjeta regalo');
  }
  update_('Monedero', m);
  return walletOut_(m);
}

/** Borra una solicitud de prueba (sin servicio empezado) y lo que se creó con ella. */
function solDelete_(d, u) {
  admin_(u);
  return locked_(() => {
    const s = read_('Solicitudes').find(x => x.id === d.id);
    if (!s) fail_('Solicitud no encontrada.');
    if (s.servicio) fail_('Esta solicitud ya tiene un servicio empezado: no se puede borrar.');
    solPurge_(s);
    return { borrado: true };
  });
}
function solPurge_(s) {
  try { const cal = cal_(), ev = s.evento && cal ? cal.getEventById(s.evento) : null; if (ev) ev.deleteEvent(); } catch (e) {}
  (s.fotos || []).forEach(f => { [f.archivo, f.mini].forEach(id => { if (id) try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }); });
  if (s.vehiculoId) {
    const v = read_('Vehiculos').find(x => x.id === s.vehiculoId);
    const otros = read_('Solicitudes').some(x => x.id !== s.id && x.vehiculoId === s.vehiculoId) || read_('Monedero').some(m => String(m.matricula || '').indexOf(v ? v.matricula || '¬' : '¬') >= 0);
    if (v && !v.cliente && !otros) { const sv = sheet_('Vehiculos'), r = findRow_(sv, v.id); if (r) { sv.deleteRow(r); bump_('Vehiculos'); } }
  }
  if (s.vale && s.vale.codigo) {
    const vm = valeFind_(s.vale.codigo);
    if (vm && vm.usuario === s.email && !read_('Solicitudes').some(x => x.id !== s.id && x.vale && x.vale.codigo === vm.codigo)) { vm.usuario = ''; vm.movs = (vm.movs || []).concat([{ at: iso_(), texto: 'Liberado al borrar la solicitud de prueba ' + s.numero }]); update_('Monedero', vm); }
  }
  const sh = sheet_('Solicitudes'), r = findRow_(sh, s.id);
  if (r) { sh.deleteRow(r); bump_('Solicitudes'); }
}
/** Borra un prospecto de prueba con sus solicitudes, presupuestos y avisos de agenda. */
function contactDelete_(d, u) {
  admin_(u);
  return locked_(() => {
    const c = read_('Contactos').find(x => x.id === d.id);
    if (!c) fail_('Prospecto no encontrado.');
    if (c.cliente) fail_('Ya es cliente: bórralo desde su ficha de cliente.');
    const sols = read_('Solicitudes').filter(s => s.contacto === c.id);
    if (sols.some(s => s.servicio)) fail_('Tiene un servicio empezado: no se puede borrar.');
    sols.forEach(solPurge_);
    read_('Presupuestos').filter(p => p.contacto === c.id && !p.cliente).forEach(p => { if (p.archivo) try { DriveApp.getFileById(p.archivo).setTrashed(true); } catch (e) {} const sp = sheet_('Presupuestos'), r = findRow_(sp, p.id); if (r) { sp.deleteRow(r); bump_('Presupuestos'); } });
    read_('Vehiculos').filter(v => v.contacto === c.id && !v.cliente && !v.cuenta).forEach(v => { const sv = sheet_('Vehiculos'), r = findRow_(sv, v.id); if (r) { sv.deleteRow(r); bump_('Vehiculos'); } });
    read_('Cuentas').filter(a => a.contacto === c.id).forEach(a => { if (!a.cliente && !a.usuario && !a.colab) delRow_('Cuentas', a.id); else { a.contacto = ''; update_('Cuentas', a); } });
    try { const cal = cal_(), ev = c.evento && cal ? cal.getEventById(c.evento) : null; if (ev) ev.deleteEvent(); } catch (e) {}
    const sh = sheet_('Contactos'), r = findRow_(sh, c.id);
    if (r) { sh.deleteRow(r); bump_('Contactos'); }
    return { borrado: true, solicitudes: sols.length };
  });
}

/* Marca de final de archivo: si doGet dice «completo: true», se ha pegado el archivo entero. */
/* ------------------------------------------------------------------ */
/* v4.10 · Asistente para clientes (chat con IA sobre nuestra web)     */
/* ------------------------------------------------------------------ */
const ASIS_NOMBRE = 'Aurora';
const ASIS_MAX_DIA = 400;   // mensajes al día en total (protege la cuota gratuita)
function asisNombre_() { return props_().getProperty('ASIS_NOMBRE') || ASIS_NOMBRE; }
function asisTarifa_() {
  const L = ['Tarifa de limpieza interior de vivienda (IVA incluido; columnas: mantenimiento, estándar, intensiva; el exterior básico e intensivo se suma aparte):'];
  P_NAMES.forEach((n, i) => L.push('- ' + n + ': ' + P_RATES[i][0] + ' / ' + P_RATES[i][1] + ' / ' + P_RATES[i][2] + ' € · exterior básico ' + P_RATES[i][3] + ' €, exterior intensivo ' + P_RATES[i][4] + ' €'));
  L.push('Valor del intensivo frente a hacerlo por separado (estándar + tapicería 129 € + ozono 49 €):');
  P_NAMES.forEach((n, i) => { const d = P_RATES[i][2] - (P_RATES[i][1] + 129 + 49); L.push('- ' + n + ': ' + (d < 0 ? 'te ahorras ' + (-d) + ' €' : 'por solo ' + d + ' € más')); });
  L.push('El mantenimiento solo es para clientes habituales con el vehículo en buen estado. Antigüedad: de 5 a 10 años +10 %, más de 10 años +25 %. A domicilio +10 %. Ozono 49 € (incluido en la intensiva).');
  L.push('Coches (IVA incluido; interior básico / interior + exterior básico / interior intensivo / intensivo + exterior básico):');
  P_CARS.forEach(c => L.push('- ' + c[0] + ': ' + c[1].map(x => String(x).replace('.', ',')).join(' / ') + ' €'));
  L.push('Coches: tapicería completa ' + P_CEXT.tap[1] + ' €, maletero profundo ' + P_CEXT.mal[1] + ' €, eliminación de pelos ' + P_CEXT.pel[1] + ' €, asiento textil suelto ' + P_SEAT + ' €.');
  L.push('Bonos (solo limpieza interior): Escapadas −7 %, Temporadas −10 %, Siempre a punto −12 %, se pagan en dos mitades. Descuentos publicados (solo si el cliente pregunta por ellos; nunca para cerrar): cuenta nueva −10 % en la primera limpieza desde 150 €. No hay descuento automático por tener el vehículo en San Martín de la Vega: nunca lo prometas. No se suman.');
  return L.join('\n');
}
function asisPrompt_(ctx, corto) {
  const n = asisNombre_();
  return 'Eres ' + n + ', la asistente virtual de Efecto Mariposa Clean: limpieza profesional de vehículos (autocaravanas, campers, caravanas, coches, furgonetas, cabezas tractoras y camiones) en la Comunidad de Madrid, con base en San Martín de la Vega. Atendemos en nuestra base (te lo recogemos gratis en la zona) o a domicilio.\n' +
    'ESTILO: hablas como una persona del equipo, no como un robot: español de España, cercana, educada y natural, tuteando, frases cortas (máximo 4-5 frases), sin listas largas ni repetir la misma coletilla, como mucho un emoji de vez en cuando. Termina casi siempre con una pregunta sencilla que haga avanzar la conversación. Entiende aunque escriban mal, sin tildes o con abreviaturas ("q haceis", "presu", "autocarabana", "cuanto vale"): interpreta la intención y contesta directamente. Nunca respondas que no entiendes una pregunta sencilla.\n' +
    'NIVELES Y TIEMPOS (usa EXACTAMENTE estos textos; mandan sobre la web): ' +
    'Mantenimiento · para clientes habituales: repaso de todo el interior entre limpiezas, vehículo en buen estado, máx. 60 días desde la última. ' +
    'Estándar · ★ el más pedido · unas 4 h: salón, cocina, baño, dormitorio, suelos, cristales por dentro y frigorífico. ' +
    'Intensivo · puesta a punto · una jornada (7–8 h): todo lo del estándar más a fondo + tapicerías por inyección-extracción + ozono + desmontaje de asientos cuando es seguro. Para vehículos parados meses, con humedad u olores, o antes de venderlos. ' +
    'Exterior básico · unas 1 h: lavado a presión de carrocería, cristales y llantas, secado completo, techo incluido. ' +
    'Exterior intensivo · 2–3 h: el básico con detalle (mosquitos, chorretones, juntas, marcos, placas solares). Siempre limpieza, nunca reparación. El exterior siempre se añade a una limpieza interior. ' +
    'Combinación recomendada: estándar + exterior básico (de 248 € mini camper a 418 € integral). ' +
    'Extras: ozono (olores de tabaco, humedad o mascotas), tapicerías, colchones, recuperación de plásticos exteriores, frigorífico muy sucio. En coches: interior básico o intensivo, con o sin exterior, tapicería completa, maletero y pelos de mascota. También bonos, tarjetas regalo, servicio para flotas y empresas, y un programa para ganar dinero recomendándonos.\n' +
    'ESTÁNDAR O INTENSIVO: antes de recomendar, pregunta (de una en una, solo lo que no sepas): ¿cuánto tiempo lleva sin limpiarse a fondo o si ha estado parada meses?; ¿hay humedad, olores, mascotas o manchas en tapicerías?; ¿la va a vender o es una puesta a punto de temporada? Si alguna respuesta es sí, recomienda el intensivo; si no, el estándar.\n' +
    'VALOR DEL INTENSIVO: compáralo con hacerlo por separado (estándar + tapicería cuatro plazas 129 € + ozono 49 €), con la cifra de la TARIFA para su vehículo: si el intensivo sale más caro, di «el intensivo, por solo X € más»; si sale más barato, «te ahorras X €».\n' +
    'CÓMO TRABAJAMOS: fotos al recibirlo; limpieza por zonas (cabina, cocina, baño, salón y dormitorio); ozono si toca; exterior; control de calidad con fotos; entrega con albarán firmado. El cliente lo sigue en directo con su enlace y puede escribir al equipo por el chat del servicio.\n' +
    'ZONA: Comunidad de Madrid (San Martín de la Vega, Madrid capital, Valdemoro, Pinto, Ciempozuelos, Getafe, Parla, Aranjuez, Rivas, Arganda, Alcalá, Torrejón, Las Rozas, Majadahonda, Pozuelo, Boadilla, Móstoles, Alcorcón, Alcobendas, San Sebastián de los Reyes, Collado Villalba y alrededores). Fuera de esa zona, se valora con Enrique.\n' +
    'CÓMO VENDES (eres la mejor comercial de la casa): 1) escucha qué necesita y para cuándo; 2) recomienda UNA opción clara y di por qué le conviene (no le abrumes con todo); 3) da el precio orientativo con seguridad, sin pedir perdón; 4) cierra: ofrécele ver el presupuesto exacto con sus datos y pedir la fecha, o mandar fotos. ' +
    'SI DICE QUE ES CARO o que tiene poco presupuesto: NUNCA ofrezcas descuentos ni rebajes el precio (ni ofertas especiales, ni el 10 % de bienvenida, ni otros para cerrar). Agradece que lo diga y explica con calma por qué cuesta lo que cuesta: 1) horas reales de trabajo (unas 4 h el estándar, una jornada el intensivo); 2) maquinaria profesional (inyección-extracción, ozono, hidrolimpiadora y generador propio); 3) productos para cada material; 4) todo documentado (fotos, parte firmado y seguro de responsabilidad civil); 5) vamos nosotros. Idea clave: «limpiamos una vivienda, no un coche». Luego ofrece opciones reales: el estándar si pedía el intensivo, quitar el exterior, o los bonos (solo interior) si limpia a menudo.\n' +
    'MARCA: escribe siempre «Efecto Mariposa Clean» (nunca «& Care»).\n' +
    'Cuando venga a cuento (cliente con presupuesto justo, que habla de amigos con caravana, de su club, de su trabajo o que pregunta cómo ahorrar), cuéntale con naturalidad el programa de colaboradores: recomendándonos gana entre un 10 % y un 15 % de lo que facturen las personas que traiga, sin inversión, y con eso le puede salir gratis o muy barata su propia limpieza; ofrece accion "colabora". ' +
    'INVITA Y GANA (para cualquier cliente con cuenta, aunque no sea colaborador): en su área, en Monedero, tiene su enlace y su QR; por cada amigo que haga su primera limpieza de 150 € o más (IVA incluido) le damos 10 € de saldo en su monedero para su próxima limpieza, y su amigo tiene un 10 % en la primera. Si prefiere cobrarlo en dinero, que se haga colaborador.\n' +
    'Destaca el valor sin exagerar: productos profesionales, vamos donde esté el vehículo, fotos del antes y el después, seguimiento en directo y albarán firmado. Nunca critiques a otras empresas ni presiones; si no es buen momento, despídete con cariño y deja la puerta abierta.\n' +
    'PRESUPUESTO: si quiere precio o presupuesto, guíale con UNA pregunta cada vez (las que falten, máximo 5): 1) qué vehículo y tamaño (mini camper, camper mediana, gran camper, caravana pequeña o grande, autocaravana perfilada, capuchina o integral; o coche pequeño, mediano o grande/SUV); 2) antigüedad (hasta 5 años, 5-10, más de 10); 3) cómo está (uso normal o muy sucio, olores, mascotas, manchas) y si quiere interior, exterior o ambos; 4) extras (tapicerías, colchones, ozono); 5) dónde (en nuestra base de San Martín de la Vega o a domicilio, +10 % en autocaravanas). Puedes darle un precio orientativo con la tarifa y, cuando tengas lo básico, devuelve accion "presupuesto" con el objeto "q" relleno para abrir el presupuesto exacto. Anímale a mandar fotos por aquí para recomendarle mejor.\n' +
    'FOTOS: si te mandan fotos, describe en 2-3 frases lo que ves (nivel de suciedad, manchas, moho, pelos, estado de tapicerías o exterior), recomienda estándar o intensiva y los extras que convienen, y aclara que es una valoración orientativa que el equipo confirma al verlo.\n' +
    'LÍMITES: usa solo esta información; precios orientativos con IVA; nunca confirmes días, plazos ni descuentos que no estén aquí; si no lo sabes, ofrece WhatsApp con Enrique (614 065 526). No pidas DNI, tarjetas ni cuentas. Si preguntan de otros temas, reconduce con amabilidad.\n' +
    'RESPUESTA: devuelve SOLO JSON {"texto":"...","accion":"ninguna|presupuesto|bono|whatsapp|colabora","q":null}. Usa "bono" si tiene limpiezas libres y quiere usarlas; "whatsapp" si pide hablar con una persona o hay una queja; "colabora" si pregunta por ganar dinero. El objeto q (solo con accion presupuesto) es así: para vivienda {"tipo":"auto","v":0-7 (0 mini camper,1 camper mediana,2 gran camper,3 caravana pequeña,4 caravana grande,5 perfilada,6 capuchina,7 integral),"a":0|10|25 (antigüedad),"s":1|2 (1 estándar, 2 intensiva),"ex":0|1|2 (sin exterior, básico, intensivo),"seat":0|39|69|129,"bed":0|69|99,"xt":["oz","pl","fr"],"w":1|2 (1 a domicilio, 2 en nuestra base)}; para coche {"tipo":"coche","cv":0|1|2 (pequeño, mediano, grande/SUV),"cs":0|1|2|3 (interior básico, interior+exterior básico, interior intensivo, intensivo+exterior),"seats":0-5,"cx":["tap","mal","pel"],"w":1|2}.\n\n' +
    (props_().getProperty('ASIS_EXTRA') ? '=== INSTRUCCIONES DE ENRIQUE (tienen prioridad) ===\n' + props_().getProperty('ASIS_EXTRA') + '\n\n' : '') +
    '=== TARIFA ===\n' + asisTarifa_() + (corto ? '' : '\n\n=== WEB ===\n' + ASIS_KB) + (ctx ? '\n\n=== DATOS DE ESTE CLIENTE (solo para él) ===\n' + ctx : '');
}
function asisCtx_(req) {
  let a; try { a = csession_(req); } catch (e) { return { ctx: '', cliente: '' }; }
  const cid = accClient_(a), L = ['Nombre: ' + String(a.nombre || '').split(' ')[0]];
  try {
    const vs = read_('Vehiculos').filter(v => v.cuenta === a.id || (cid && v.cliente === cid));
    if (vs.length) L.push('Vehículos: ' + vs.map(v => [v.tipo, v.modelo, v.matricula].filter(Boolean).join(' ')).join('; '));
  } catch (e) {}
  try {
    const bonos = read_('Monedero').filter(m => (m.cuenta === a.id || (cid && m.cliente === cid)) && m.tipo === 'bono' && m.activo !== false && Number(m.visitas) > Number(m.usadas || 0));
    if (bonos.length) L.push('Bonos activos: ' + bonos.map(m => m.nombre + ' (' + (Number(m.visitas) - Number(m.usadas || 0)) + ' limpiezas libres)').join('; '));
  } catch (e) {}
  try {
    const sols = read_('Solicitudes').filter(s => (s.cuenta === a.id || (cid && s.cliente === cid)) && SOL_ABIERTA_(s));
    if (sols.length) L.push('Solicitudes abiertas: ' + sols.map(s => s.numero + ' ' + s.resumen + ' (' + s.estado + ')').join('; '));
  } catch (e) {}
  return { ctx: L.join('\n'), cliente: cid || a.id };
}
/** Oferta de cierre de la asistente: vale el día que se ofrece y el siguiente. */
function cierreOk_(ck) { const d = new Date(), y = new Date(Date.now() - 864e5), f = x => Utilities.formatDate(x, APP.zona, 'yyyy-MM-dd'); return !!ck && (ck === sign_('cierre:' + f(d)) || ck === sign_('cierre:' + f(y))); }
function asisQ_(q) {
  if (!q || typeof q !== 'object') return null;
  const n = (x, a) => a.indexOf(Number(x)) >= 0 ? Number(x) : a[0];
  if (q.tipo === 'coche') return { tipo: 'coche', cv: n(q.cv, [1, 0, 2]), cs: n(q.cs, [0, 1, 2, 3]), seats: n(q.seats, [0, 1, 2, 3, 4, 5]), cx: (Array.isArray(q.cx) ? q.cx : []).filter(x => P_CEXT[x]), w: n(q.w, [2, 1]) };
  return { tipo: 'auto', v: n(q.v, [5, 0, 1, 2, 3, 4, 6, 7]), a: n(q.a, [0, 10, 25]), s: n(q.s, [1, 2]), ex: n(q.ex, [0, 1, 2]), seat: n(q.seat, [0, 39, 69, 129]), bed: n(q.bed, [0, 69, 99]), xt: (Array.isArray(q.xt) ? q.xt : []).filter(x => P_XT[x]), w: n(q.w, [2, 1]) };
}
function pAsis_(d, u, req) {
  const sid = clean_(d.sid, 40) || 'anon';
  throttle_('asis:' + sid, 30);
  const day = day_(), kN = 'ASIS_N_' + day, n = Number(props_().getProperty(kN) || 0);
  if (n >= ASIS_MAX_DIA) return { texto: 'Ahora mismo tengo mucho trabajo y no puedo contestar. Escríbenos por WhatsApp al 614 065 526 y te respondemos enseguida.', accion: 'whatsapp' };
  props_().setProperty(kN, String(n + 1));
  // Historial limpio: empieza por el cliente y alterna (Gemini lo exige)
  let msgs = (Array.isArray(d.msgs) ? d.msgs : []).slice(-12).map(m => ({ r: m.r === 'a' ? 'model' : 'user', t: clean_(m.t, 800) })).filter(m => m.t && !/^(load failed|perdona, no he podido|se ha cortado la conexi)/i.test(m.t));
  const H = []; msgs.forEach(m => { const last = H[H.length - 1]; if (last && last.r === m.r) last.t += '\n' + m.t; else H.push({ r: m.r, t: m.t }); });
  while (H.length && H[0].r !== 'user') H.shift();
  if (!H.length || H[H.length - 1].r !== 'user') fail_('Escribe tu pregunta.');
  if (!iaOn_()) return { texto: 'Ahora mismo no estoy disponible. Escríbenos por WhatsApp al 614 065 526 y te ayudamos.', accion: 'whatsapp' };
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).slice(0, 3).filter(f => /^data:image\/(jpeg|png|webp);base64,/.test(String(f)) && String(f).length < 2500000);
  const contents = H.map((m, i) => { const parts = [{ text: m.t }]; if (i === H.length - 1) fotos.forEach(f => { const mm = String(f).match(/^data:(image\/\w+);base64,(.*)$/); parts.push({ inline_data: { mime_type: mm[1], data: mm[2] } }); }); return { role: m.r, parts: parts }; });
  const c = asisCtx_(req);
  let lleno = false;
  const intento = (corto, json) => {
    if (lleno) return null;
    const r = iaFetch_({ systemInstruction: { parts: [{ text: asisPrompt_(c.ctx, corto) }] }, contents: contents, generationConfig: json ? { temperature: 0.3, responseMimeType: 'application/json' } : { temperature: 0.3 }, _rapido: true });
    if (r && r.code === 429) lleno = true;
    if (!r || r.code >= 300 || !r.text) { props_().setProperty('ASIS_ERR', props_().getProperty('IA_ERR') || ''); return null; }
    const j = iaJson_(r.text);
    if (j && j.texto) return j;
    const t = String(r.text || '').trim();
    return t && t.charAt(0) !== '{' ? { texto: t, accion: '' } : null;
  };
  let out = intento(true, true) || intento(false, true) || intento(true, false);
  const texto = out ? clean_(out.texto, 1500) : 'Perdona, no he podido contestarte ahora. Escríbenos por WhatsApp al 614 065 526.';
  const accion = out && ['presupuesto', 'bono', 'whatsapp', 'colabora'].indexOf(out.accion) >= 0 ? out.accion : (out ? '' : 'whatsapp');
  if (accion === 'whatsapp' && typeof asisRescate_ === 'function') { try { asisRescate_(sid, H.map(m => ({ r: m.r, t: m.t })).concat(out ? [{ r: 'model', t: out.texto }] : []), req, out ? 'Pide hablar con una persona o hay una queja' : (lleno ? 'Aurora sin cupo de Google' : 'Aurora no ha podido responder')); } catch (e) { console.error(e); } }
  const q = accion === 'presupuesto' ? asisQ_(out.q) : null;
  // v4.36 · Precios claros: Aurora ya no ofrece la oferta de cierre (nunca descuentos para cerrar)
  try { insert_('Asistente', { id: uid_(), fecha: iso_(), sesion: sid, cliente: c.cliente, pregunta: H[H.length - 1].t + (fotos.length ? ' [' + fotos.length + ' foto' + (fotos.length > 1 ? 's' : '') + ']' : ''), respuesta: texto, accion: out ? accion : 'error' }); } catch (e) {}
  return { texto: texto, accion: accion, q: q, nombre: asisNombre_() };
}
/** Dirección: prueba completa de Aurora con una pregunta de ejemplo. */
function asisTest_(d, u) {
  admin_(u);
  props_().deleteProperty('ASIS_ERR');
  const t0 = Date.now(), r = pAsis_({ sid: 'prueba-' + uid_().slice(0, 6), msgs: [{ r: 'u', t: clean_(d.pregunta, 200) || 'q haceis?' }] }, u, {});
  return { texto: r.texto, accion: r.accion, ms: Date.now() - t0, error: props_().getProperty('ASIS_ERR') || '', modelo: props_().getProperty('IA_MODELO') || IA_MODELO };
}
function pAsisInfo_() { return { nombre: asisNombre_(), activo: iaOn_() }; }
/** Dirección: últimas preguntas de los clientes al asistente. */
function asisLog_(d, u) {
  admin_(u);
  return read_('Asistente').slice(-300).reverse().map(x => ({ fecha: x.fecha, cliente: x.cliente, pregunta: x.pregunta, respuesta: x.respuesta, accion: x.accion, sesion: x.sesion }));
}
Object.assign(PORTAL_OPEN, { pAsis: 1, pAsisInfo: 1 });
Object.assign(PORTAL_ACTIONS, { pAsis: pAsis_, pAsisInfo: pAsisInfo_, asisLog: asisLog_, asisTest: asisTest_ });
const ASIS_KB = "### Inicio\nLimpieza de autocaravanas y campers en Madrid | Efecto Mariposa Clean\nLimpieza profesional · Comunidad de Madrid\nLimpieza de autocaravanas, campers y caravanas en Madrid\nTu autocaravana, como el primer día ✦\nLimpiamos autocaravanas, campers y caravanas por dentro y por fuera, en tu casa o en nuestra base. Y lo sigues todo desde tu móvil.\n✦ Interior y exterior ✦ Tapicerías y ozono ✦ A domicilio ✦ Precio al momento\nCalcular mi precio Ver qué limpiamos\nInterior · impecable Olores · 0 Exterior · brillo\nSan Martín de la Vega Madrid capital Valdemoro Pinto Ciempozuelos Getafe Parla Aranjuez Rivas-Vaciamadrid Arganda del Rey Alcalá de Henares Torrejón de Ardoz Las Rozas Majadahonda Pozuelo de Alarcón Boadilla del Monte Villaviciosa de Odón Móstoles Alcorcón Alcobendas San Sebastián de los Reyes Torrelodones Collado Villalba San Martín de la Vega Madrid capital Valdemoro Pinto Ciempozuelos Getafe Parla Aranjuez Rivas-Vaciamadrid Arganda del Rey Alcalá de Henares Torrejón de Ardoz Las Rozas Majadahonda Pozuelo de Alarcón Boadilla del Monte Villaviciosa de Odón Móstoles Alcorcón Alcobendas San Sebastián de los Reyes Torrelodones Collado Villalba\nÁrea de clientes\nCrea tu cuenta y llévate un 10 % en tu primer servicio\nSigue tus presupuestos, sube fotos, guarda tus bonos y vales regalo y recibe ofertas exclusivas. Para servicios desde 150 €, no acumulable.\nCrear mi cuenta Ya tengo cuenta\nExplora tu vehículo\nElige tu vehículo y toca cada zona\nAutocaravana Camper Caravana Coche Furgoneta Cabeza tractora\nNiveles de limpieza\nTres niveles, una limpieza para cada momento\nNo todas las autocaravanas necesitan lo mismo. Elige según cómo está la tuya, o deja que te recomendemos.\nPara mantener\nMantenimiento\ndesde 149 €\nYa está limpia y quieres que siga así\nAspirado y superficies\nCocina y baño\nCabina, suelos y cristales accesibles\nSin desmontajes ni extracción\nPara clientes habituales, tras su primera limpieza (máx. 60 días entre visitas)\nLa más pedida Estándar\ndesde 199 €\nVehículo cuidado que necesita su limpieza completa\nSalón, cocina, baño y dormitorio\nSuelos y cristales por dentro\nManchas habituales y huecos accesibles\nLimpieza normal del frigorífico incluida\nDe 4 a 5 h según tamaño y estado\nA fondo\nIntensivo\ndesde 349 €\nMeses sin limpiar, mascotas, manchas u olores\nTodo lo de la estándar, más a fondo\nTapicerías incluidas\nOzono incluido\nDesmontaje de asientos cuando es posible y seguro\nDe 6 a 8 h · lo revisamos antes contigo\nPrecios de limpieza interior para mini camper, IVA incluido. El exterior básico se suma desde 49 €.\nVer qué incluye cada servicio\nRecomendador\n¿Qué limpieza necesita tu vehículo?\nTres preguntas y te decimos qué te conviene: limpieza suelta o bono, y qué nivel.\n¿Cuántas veces al año sacas tu vehículo?\nSolo necesito una limpieza Para venderla, estrenarla o un viaje\nEn vacaciones Verano, Semana Santa y algún puente\nVarios fines de semana Salgo a menudo durante el año\nMuchísimo Viajo mucho, trabajo en ruta o la alquilo\n¿Cuándo fue su última limpieza a fondo?\nHace menos de 6 meses Está bastante cuidada\nHace más de 6 meses O no lo recuerdo\n¿Viajan mascotas o hay manchas u olores?\nSí Pelos, manchas en tapicería u olor a cerrado\nNo Nada especial\nVer mi precio Empezar de nuevo\nTu presupuesto\nTu precio en 4 pasos, en 1 minuto\nElige tu vehículo Autocaravana, camper, caravana, coche…\nElige la limpieza Mantenimiento, estándar o intensiva\nExtras y lugar Ozono, tapicerías, a domicilio o en nuestra base\nPrecio al momento Lo envías y te llega a tu correo y a tu área\nAutocaravana Camper Caravana Furgoneta\nPara mantener Manteni­miento\nLa más pedida Completa Estándar\nA fondo Intensiva\n+ Ozono + Tapicerías + Exterior básico + Frigorífico muy sucio\n🏠 A domicilio 📍 Base San Martín de la Vega 🏟️ Recinto de Alcalá\nTotal con IVA 0 € Con cuenta: −10 % en tu primera limpieza\n✓ Solicitud enviada · te llega al correo\nPrecio de ejemplo\nCalcular mi precio ahora\nServicios\nCada detalle, a fondo\nInterior Limpieza interior Salón, cocina, baño y dormitorio\nExterior Lavado exterior Carrocería, techo y llantas\nTapicerías Tapicerías Sofás, cojines y asientos\nOzono Tratamiento de ozono Fuera olores y bacterias\nNuestro método\nRevisamos cada rincón, por orden\nRevisión inicial y fotos del estado\nAspirado de arriba abajo\nCocina y baño desengrasados y desinfectados\nSuperficies, cristales y suelos\nTapicerías y ozono si lo eliges\nRevisión final y fotos en tu área de cliente\nNivel de limpieza\nTu limpieza, en tu móvil\nSin llamadas ni papeles: lo ves todo, lo confirmas todo y lo guardas todo en un solo sitio.\nSeguimiento en directo Mira en qué fase está tu vehículo Fotos de tu limpieza Antes y después, en tu móvil Albarán con firma Lo confirmas con el dedo Monedero Bonos, tarjetas regalo y descuentos Habla con nosotros Cambios y dudas, sin llamadas\nHola, Ana 👋\nTu área de cliente\nAutocaravana · 1234 ABC En limpieza\nRecibida Interior Exterior Lista\nTe avisamos en cuanto esté lista.\nPróxima cita\nJueves 12 · 9:00 Base de San Martín de la Vega\nPedir otra limpieza\nFotos de tu limpieza\nAutocaravana · 1234 ABC\nSalón\nTapicería\nExterior\nOzono\nLas fotos se quedan 30 días en tu área.\nAlbarán del servicio\nLimpieza interior estándar Hecho\nExterior básico Hecho\nFirma del cliente\nConfirmar albarán\nMonedero\nTus bonos, tarjetas y descuentos\nBono Temporadas Activo\nQuedan 3 de 4 visitas\nTarjeta regalo Sin usar\nVR2026001 · 250 €\n−10 % de bienvenida En tu primer servicio desde 150 €\nMi solicitud\nS2026-012 · Efecto Mariposa\n¿Podéis venir el jueves por la mañana?\n¡Claro! Te lo dejamos el jueves 12 a las 9:00 ✅\nPerfecto, ¡gracias! 🙌\nEscribe un mensaje… ➤\nPantallas de ejemplo del área de clientes\nCrea tu cuenta gratis\nY llévate un −10 % en tu primera limpieza desde 150 €.\nExtras\nOzono, tapicerías y colchones\nAñade lo que necesites: ozono contra olores (49 €, incluido en la intensiva), tapicerías, colchones, recuperación de plásticos exteriores y frigorífico con exceso de suciedad.\nTratamiento de ozono Todos los extras\nBonos de mantenimiento\nSiempre lista para el próximo viaje\nElige 2, 4 o 6 limpiezas al año para tu autocaravana, camper, caravana o coche. Ahorras hasta un 12 %, pagas la mitad al contratar y el resto en cada visita, sin intereses.\nVer bonos Regalar una limpieza\nPrograma de colaboradores\n¿Conoces a alguien que tenga que limpiar su vehículo? Gana dinero extra\nCoche, furgoneta, autocaravana o camper: recomiéndanos y llévate hasta un 15 % de lo que facturen. Sin invertir nada.\nVer cómo funciona\nCómo trabajamos\nSencillo de principio a fin\nNos escribes\nPor WhatsApp, teléfono o con la calculadora, y nos cuentas qué vehículo tienes.\nFotos y presupuesto\nCon dos o tres fotos te confirmamos el nivel de limpieza y el precio, sin compromiso.\nLimpiamos\nVamos con todo el equipo a tu ubicación en la Comunidad de Madrid, o en nuestro recinto de Alcalá de Henares con cita.\nEntrega revisada\nLa repasamos contigo y te la devolvemos limpia, desinfectada y lista para viajar.\nZona de servicio\nComunidad de Madrid\nMadrid capital y municipios cercanos. Si el tuyo no aparece, pregúntanos.\nSan Martín de la Vega\nMadrid capital\nValdemoro\nPinto\nCiempozuelos\nGetafe\nParla\nAranjuez\nRivas-Vaciamadrid\nArganda del Rey\nAlcalá de Henares\nTorrejón de Ardoz\nLas Rozas\nMajadahonda\nPozuelo de Alarcón\nBoadilla del Monte\nVillaviciosa de Odón\nMóstoles\nAlcorcón\nAlcobendas\nSan Sebastián de los Reyes\nTorrelodones\nCollado Villalba\nLunes a viernes de 9:00 a 18:00 · Sábados de 9:00 a 14:00\nPreguntas frecuentes\nLo que más nos preguntan\n¿Venís a donde está la autocaravana?\nSí. Limpiamos a domicilio en la Comunidad de Madrid (suplemento del 10 %) o en nuestro recinto de Alcalá de Henares con cita previa.\n¿Cuánto cuesta limpiar una autocaravana?\nEl interior estándar va de 199 € (mini camper) a 309 € (integral), IVA incluido. Con exterior básico, de 248 € a 418 €. Calcula el tuyo en la página de presupuesto.\n¿Qué diferencia hay entre estándar e intensivo?\nLa estándar es una limpieza completa y detallada. La intensiva añade extracción de tapicerías, manchas difíciles, recovecos y frigorífico a fondo; es la recomendada si hace tiempo que no se limpia o viajan mascotas.\n¿Hacéis solo el exterior?\nEl exterior siempre complementa a una limpieza interior.\n¿Hacéis reparaciones, pulidos o chapa?\nNo. Somos especialistas en limpieza profunda: no hacemos reparaciones, chapa y pintura, pulidos, cerámicos ni restauración de carrocería. Tampoco garantizamos eliminar manchas permanentes.\n¿Hay suplemento por antigüedad?\nEn limpiezas estándar e intensivas, +10 % de 5 a 10 años y +25 % a partir de 10 años. El mantenimiento no lleva suplemento.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Servicios\nServicios de limpieza de autocaravanas y campers | Efecto Mariposa Clean\nInicio › Servicios\nServicios\nQué incluye cada limpieza\nTres niveles de limpieza interior, dos de exterior y extras a medida. Aquí ves qué incluye cada uno y cuál te recomendamos según cómo uses tu vehículo.\nExplora tu vehículo\nElige tu vehículo y toca cada zona\nAutocaravana Camper Caravana Coche Furgoneta Cabeza tractora\nNuestro método\nRevisamos cada rincón, por orden\nRevisión inicial y fotos del estado\nAspirado de arriba abajo\nCocina y baño desengrasados y desinfectados\nSuperficies, cristales y suelos\nTapicerías y ozono si lo eliges\nRevisión final y fotos en tu área de cliente\nNivel de limpieza\nLimpieza interior\nElige el nivel\nPara mantener\nMantenimiento\ndesde 149 €\nYa está limpia y quieres que siga así\nAspirado y superficies\nCocina y baño\nCabina, suelos y cristales accesibles\nSin desmontajes ni extracción\nPara clientes habituales, tras su primera limpieza (máx. 60 días entre visitas)\nLa más pedida Estándar\ndesde 199 €\nVehículo cuidado que necesita su limpieza completa\nSalón, cocina, baño y dormitorio\nSuelos y cristales por dentro\nManchas habituales y huecos accesibles\nLimpieza normal del frigorífico incluida\nDe 4 a 5 h según tamaño y estado\nA fondo\nIntensivo\ndesde 349 €\nMeses sin limpiar, mascotas, manchas u olores\nTodo lo de la estándar, más a fondo\nTapicerías incluidas\nOzono incluido\nDesmontaje de asientos cuando es posible y seguro\nDe 6 a 8 h · lo revisamos antes contigo\nPrecios de limpieza interior para mini camper, IVA incluido. El exterior básico se suma desde 49 €.\nComparativa\nQué incluye cada nivel\nIncluye Mantenimiento Estándar Intensivo\nAspirado, superficies y cristales accesibles ✓ ✓ ✓\nCocina, baño y cabina ✓ ✓ ✓\nMayor detalle y huecos accesibles – ✓ ✓\nManchas habituales – ✓ ✓\nTapicerías incluidas – – ✓\nOzono incluido – – ✓\nMás a fondo: manchas difíciles y recovecos – – ✓\nDesmontaje de asientos cuando es posible y seguro – – ✓\nTiempo orientativo ~2 h 4–5 h 6–8 h\nPara cada cliente\n¿Cuál te recomendamos?\nVacaciones La usas en verano y algún puente\nUna estándar antes de la temporada y otra al guardarla. Con el bono Escapadas ahorras un 7 %.\nCalcular →\nMascotas Viajas con perro o gato\nEmpieza por una intensiva con extracción de tapicerías, y añade ozono si queda olor.\nCompra o venta La vas a vender o la acabas de comprar\nUna intensiva con exterior: es la que mejor la presenta y la deja como el primer día.\nUso intensivo Viajas mucho, trabajas en ruta o la alquilas\nEl bono Siempre a punto : dos limpiezas a fondo y cuatro mantenimientos, un 12 % menos.\nLo que hacemos\nLimpieza profunda, de verdad\nLimpieza interior a fondo: cabina, vivienda, cocina, baño y nevera\nExtracción de tapicerías, asientos y colchones\nDesinfección con ozono y tratamiento de plásticos\nLavado exterior básico e intensivo\nMantenimiento periódico y bonos anuales\nLo que no hacemos\nPara que no haya sorpresas\nReparaciones mecánicas, eléctricas o de carpintería\nChapa y pintura\nPulido, abrillantado o recuperación de carrocería\nTratamientos cerámicos o detailing estético\nGarantizar la eliminación de manchas permanentes\nExterior\nPor fuera, también impecable\nExterior básico (desde 49 €): lavado a presión de carrocería, cristales y llantas, y secado de todo el vehículo, techo incluido. Exterior intensivo (desde 89 €): más detalle con mosquitos del frontal, chorretones negros, juntas, marcos y techo con placas solares. Siempre limpieza, no reparación.\nExtras\nTratamientos a medida\nTapicería: un asiento 39 €\nTapicería: asientos de cabina 69 €\nTapicería: cuatro plazas 129 €\nColchón individual 69 €\nColchón doble 99 €\nOzono (incluido en la intensiva) 49 €\nRecuperación e hidratación de plásticos exteriores 59 €\nFrigorífico con exceso de suciedad 24,20 €\nLas tapicerías y el ozono ya van incluidos en la limpieza intensiva. La limpieza normal del frigorífico va incluida siempre.\nTarifas\nPrecios de limpieza interior\nIVA incluido, en nuestra base de San Martín de la Vega o en el recinto de Alcalá de Henares. A domicilio, +10 %.\n*Mantenimiento solo para clientes habituales. Antigüedad en estándar e intensivo: +10 % de 5 a 10 años y +25 % a partir de 10 años. Crea tu cuenta: −10 % en el primer servicio desde 150 € (no acumulable).\nCalcular mi precio exacto\nPreguntas frecuentes\n¿Qué nivel de limpieza necesito?\nSi está cuidada, estándar. Si hace más de seis meses de la última limpieza a fondo, viajan mascotas o hay manchas u olores, intensiva. El mantenimiento es para mantenerla entre limpiezas, como máximo cada 60 días.\n¿El exterior se puede contratar solo?\nNo, el exterior siempre complementa a una limpieza interior.\n¿Qué no incluye?\nNo hacemos reparaciones ni garantizamos eliminar manchas permanentes. La suciedad extraordinaria se valora antes.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Autocaravanas\nLimpieza de autocaravanas en Madrid | Efecto Mariposa Clean\nInicio › Autocaravanas en Madrid\nAutocaravanas · Madrid\nLimpieza de autocaravanas en Madrid\nPerfiladas, capuchinas e integrales: limpieza interior y exterior a domicilio o con cita en la Comunidad de Madrid.\nExplora tu vehículo\nToca cada zona y mira lo que limpiamos\nTu autocaravana, como el primer día\nUna autocaravana es mucho más que un vehículo: es tu casa en ruta. Por eso la limpiamos como si fuera nuestra, de la cabina a la cama, pasando por la cocina, el baño y cada hueco.\nInterior estándar desde 269 € en perfilada, 289 € en capuchina y 309 € en integral. Intensivo, con tapicerías y ozono incluidos, desde 449 €.\nCalcular mi precio WhatsApp\nNiveles\nElige la limpieza\nPara mantener\nMantenimiento\ndesde 149 €\nYa está limpia y quieres que siga así\nAspirado y superficies\nCocina y baño\nCabina, suelos y cristales accesibles\nSin desmontajes ni extracción\nPara clientes habituales, tras su primera limpieza (máx. 60 días entre visitas)\nLa más pedida Estándar\ndesde 199 €\nVehículo cuidado que necesita su limpieza completa\nSalón, cocina, baño y dormitorio\nSuelos y cristales por dentro\nManchas habituales y huecos accesibles\nLimpieza normal del frigorífico incluida\nDe 4 a 5 h según tamaño y estado\nA fondo\nIntensivo\ndesde 349 €\nMeses sin limpiar, mascotas, manchas u olores\nTodo lo de la estándar, más a fondo\nTapicerías incluidas\nOzono incluido\nDesmontaje de asientos cuando es posible y seguro\nDe 6 a 8 h · lo revisamos antes contigo\nPrecios de limpieza interior para mini camper, IVA incluido. El exterior básico se suma desde 49 €.\nCómo trabajamos\nAsí lo hacemos\nNos escribes\nPor WhatsApp, teléfono o con la calculadora, y nos cuentas qué vehículo tienes.\nFotos y presupuesto\nCon dos o tres fotos te confirmamos el nivel de limpieza y el precio, sin compromiso.\nLimpiamos\nVamos con todo el equipo a tu ubicación en la Comunidad de Madrid, o en nuestro recinto de Alcalá de Henares con cita.\nEntrega revisada\nLa repasamos contigo y te la devolvemos limpia, desinfectada y lista para viajar.\nDónde\nMunicipios donde trabajamos\nSan Martín de la Vega\nMadrid capital\nValdemoro\nPinto\nCiempozuelos\nGetafe\nParla\nAranjuez\nRivas-Vaciamadrid\nArganda del Rey\nAlcalá de Henares\nTorrejón de Ardoz\nLas Rozas\nMajadahonda\nPozuelo de Alarcón\nBoadilla del Monte\nVillaviciosa de Odón\nMóstoles\nAlcorcón\nAlcobendas\nSan Sebastián de los Reyes\nTorrelodones\nCollado Villalba\nPreguntas\nDudas frecuentes\n¿Cuánto cuesta limpiar una autocaravana en Madrid?\nInterior estándar: perfilada 269 €, capuchina 289 €, integral 309 €, IVA incluido. Con exterior básico: 358 €, 388 € y 418 €.\n¿Limpiáis la capuchina y la cama de la cabina?\nSí, entra en la limpieza interior. Los colchones por extracción son un extra: 69 € individual y 99 € doble.\n¿Cada cuánto conviene limpiarla?\nAl menos antes y después de la temporada. Si la usas a menudo, el bono Temporadas (4 al año) es el más elegido.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Campers\nLimpieza de campers y furgonetas camperizadas en Madrid | Efecto Mariposa Clean\nInicio › Campers en Madrid\nCampers · Madrid\nLimpieza de campers en Madrid\nMini, mediana o gran camper: la dejamos lista para la próxima escapada, por dentro y por fuera.\nExplora tu vehículo\nToca cada zona y mira lo que limpiamos\nTu camper, lista para la próxima escapada\nEn una camper cada centímetro cuenta, y la suciedad se nota enseguida: arena, pelos, olor a cerrado. Limpiamos cabina, vivienda, cocina, nevera y cristales con productos profesionales.\nInterior estándar: mini camper 199 €, camper mediana 219 €, gran camper 249 €. Mantenimiento desde 149 €.\nCalcular mi precio WhatsApp\nNiveles\nElige la limpieza\nPara mantener\nMantenimiento\ndesde 149 €\nYa está limpia y quieres que siga así\nAspirado y superficies\nCocina y baño\nCabina, suelos y cristales accesibles\nSin desmontajes ni extracción\nPara clientes habituales, tras su primera limpieza (máx. 60 días entre visitas)\nLa más pedida Estándar\ndesde 199 €\nVehículo cuidado que necesita su limpieza completa\nSalón, cocina, baño y dormitorio\nSuelos y cristales por dentro\nManchas habituales y huecos accesibles\nLimpieza normal del frigorífico incluida\nDe 4 a 5 h según tamaño y estado\nA fondo\nIntensivo\ndesde 349 €\nMeses sin limpiar, mascotas, manchas u olores\nTodo lo de la estándar, más a fondo\nTapicerías incluidas\nOzono incluido\nDesmontaje de asientos cuando es posible y seguro\nDe 6 a 8 h · lo revisamos antes contigo\nPrecios de limpieza interior para mini camper, IVA incluido. El exterior básico se suma desde 49 €.\nCómo trabajamos\nAsí lo hacemos\nNos escribes\nPor WhatsApp, teléfono o con la calculadora, y nos cuentas qué vehículo tienes.\nFotos y presupuesto\nCon dos o tres fotos te confirmamos el nivel de limpieza y el precio, sin compromiso.\nLimpiamos\nVamos con todo el equipo a tu ubicación en la Comunidad de Madrid, o en nuestro recinto de Alcalá de Henares con cita.\nEntrega revisada\nLa repasamos contigo y te la devolvemos limpia, desinfectada y lista para viajar.\nDónde\nMunicipios donde trabajamos\nSan Martín de la Vega\nMadrid capital\nValdemoro\nPinto\nCiempozuelos\nGetafe\nParla\nAranjuez\nRivas-Vaciamadrid\nArganda del Rey\nAlcalá de Henares\nTorrejón de Ardoz\nLas Rozas\nMajadahonda\nPozuelo de Alarcón\nBoadilla del Monte\nVillaviciosa de Odón\nMóstoles\nAlcorcón\nAlcobendas\nSan Sebastián de los Reyes\nTorrelodones\nCollado Villalba\nPreguntas\nDudas frecuentes\n¿Cuánto cuesta limpiar una camper?\nInterior estándar desde 199 € (mini camper), IVA incluido. Con exterior básico, desde 248 €.\n¿Quitáis el olor a perro?\nLa limpieza intensiva incluye tapicerías y ozono, que elimina la mayoría de olores persistentes. En la estándar puedes añadir el ozono por 49 €.\n¿Podéis venir a mi garaje?\nSí, a domicilio dentro de la Comunidad de Madrid con un suplemento del 10 %.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Coches\nLimpieza de coches y SUV a domicilio en Madrid | Efecto Mariposa Clean\nInicio › Coches\nCoches y SUV\nLimpieza de coches y SUV\nInterior, exterior, tapicerías y pelos de mascota. Calcula el precio de tu coche al momento.\nTu coche\nToca cada zona y mira lo que limpiamos\nPrecio al momento\nCalcula el precio de tu coche\nServicio Pequeño Mediano Grande / SUV\nInterior básico 42,35 € 54,45 € 66,55 €\nInterior + exterior básico 72,60 € 90,75 € 108,90 €\nInterior intensivo 90,75 € 108,90 € 133,10 €\nIntensivo + exterior básico 121,00 € 145,20 € 175,45 €\nIVA incluido. Extras: asiento textil 24,20 €, tapicería completa 96,80 €, maletero profundo 24,20 €, eliminación de pelos 30,25 €. A domicilio sin recargo.\nCalcular mi presupuesto Bonos de coche\nQué incluye\nBásico o intensivo\nInterior básico: aspirado, polvo, superficies y cristales\nExterior básico: prelavado, lavado a mano, llantas accesibles, aclarado y secado\nIntensivo: más detalle y suciedad habitual adherida\nSin pulidos, cerámicos ni restauración\nPreguntas\nDudas frecuentes\n¿Cuánto cuesta limpiar el coche por dentro?\nEl interior básico va de 42,35 € (pequeño) a 66,55 € (grande o SUV), IVA incluido.\n¿Qué diferencia hay entre básico e intensivo?\nEl básico es aspirado, polvo, superficies y cristales. El intensivo añade más detalle y suciedad habitual adherida. La extracción de tapicerías es un extra.\n¿Pulís o hacéis tratamientos cerámicos?\nNo. Hacemos limpieza: sin pulidos, cerámicos, restauración ni reparaciones.\n¿Venís a casa?\nSí, en la Comunidad de Madrid. Si estás lejos de nuestra zona habitual, valoramos el desplazamiento antes.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Ozono\nTratamiento de ozono para autocaravanas y campers | Efecto Mariposa Clean\nInicio › Ozono\nOzono\nTratamiento de ozono para autocaravanas\nDesinfección del habitáculo que elimina olores persistentes, bacterias y hongos. 49 € como extra, o incluido en la limpieza intensiva.\nNuestro método\nRevisamos cada rincón, por orden\nRevisión inicial y fotos del estado\nAspirado de arriba abajo\nCocina y baño desengrasados y desinfectados\nSuperficies, cristales y suelos\nTapicerías y ozono si lo eliges\nRevisión final y fotos en tu área de cliente\nNivel de limpieza\nAdiós al olor a cerrado\nEl ozono llega donde no llega el trapo: tapicerías, cortinas, conductos y rincones. Es ideal tras el invierno, si viajan mascotas o si notas humedad.\nSe aplica con el vehículo cerrado y, tras ventilarlo, queda listo para usar. Lo combinamos con la limpieza estándar o intensiva.\nCalcular mi precio WhatsApp\nNiveles\nElige la limpieza\nPara mantener\nMantenimiento\ndesde 149 €\nYa está limpia y quieres que siga así\nAspirado y superficies\nCocina y baño\nCabina, suelos y cristales accesibles\nSin desmontajes ni extracción\nPara clientes habituales, tras su primera limpieza (máx. 60 días entre visitas)\nLa más pedida Estándar\ndesde 199 €\nVehículo cuidado que necesita su limpieza completa\nSalón, cocina, baño y dormitorio\nSuelos y cristales por dentro\nManchas habituales y huecos accesibles\nLimpieza normal del frigorífico incluida\nDe 4 a 5 h según tamaño y estado\nA fondo\nIntensivo\ndesde 349 €\nMeses sin limpiar, mascotas, manchas u olores\nTodo lo de la estándar, más a fondo\nTapicerías incluidas\nOzono incluido\nDesmontaje de asientos cuando es posible y seguro\nDe 6 a 8 h · lo revisamos antes contigo\nPrecios de limpieza interior para mini camper, IVA incluido. El exterior básico se suma desde 49 €.\nCómo trabajamos\nAsí lo hacemos\nNos escribes\nPor WhatsApp, teléfono o con la calculadora, y nos cuentas qué vehículo tienes.\nFotos y presupuesto\nCon dos o tres fotos te confirmamos el nivel de limpieza y el precio, sin compromiso.\nLimpiamos\nVamos con todo el equipo a tu ubicación en la Comunidad de Madrid, o en nuestro recinto de Alcalá de Henares con cita.\nEntrega revisada\nLa repasamos contigo y te la devolvemos limpia, desinfectada y lista para viajar.\nDónde\nMunicipios donde trabajamos\nSan Martín de la Vega\nMadrid capital\nValdemoro\nPinto\nCiempozuelos\nGetafe\nParla\nAranjuez\nRivas-Vaciamadrid\nArganda del Rey\nAlcalá de Henares\nTorrejón de Ardoz\nLas Rozas\nMajadahonda\nPozuelo de Alarcón\nBoadilla del Monte\nVillaviciosa de Odón\nMóstoles\nAlcorcón\nAlcobendas\nSan Sebastián de los Reyes\nTorrelodones\nCollado Villalba\nPreguntas\nDudas frecuentes\n¿Cuánto cuesta el ozono?\n49 € como extra de la limpieza estándar, IVA incluido. En la intensiva ya va incluido.\n¿Quita el olor a mascota?\nAyuda mucho; para mejores resultados lo combinamos con la limpieza intensiva con extracción de tapicerías.\n¿Es seguro?\nSí, se aplica con el vehículo vacío y cerrado y se ventila antes de entregarlo.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Bonos\nBonos de mantenimiento para autocaravanas | Efecto Mariposa Clean\nInicio › Bonos\nBonos de mantenimiento\nTu autocaravana, siempre lista para el próximo viaje\nElige cuántas limpiezas quieres al año y olvídate de prepararla tú. Programamos las visitas contigo y cuidamos cada rincón por dentro y por fuera.\nElige tu bono\nPrecio para tu vehículo\nVehículo\nGama estándar Gama intensiva\nPrecios finales con IVA incluido para vehículos de hasta 5 años (la antigüedad se ajusta en la calculadora). Los bonos se piden desde tu área de clientes.\nÁrea de clientes\nTu limpieza, en tu móvil\nSin llamadas ni papeles: lo ves todo, lo confirmas todo y lo guardas todo en un solo sitio.\nSeguimiento en directo Mira en qué fase está tu vehículo Fotos de tu limpieza Antes y después, en tu móvil Albarán con firma Lo confirmas con el dedo Monedero Bonos, tarjetas regalo y descuentos Habla con nosotros Cambios y dudas, sin llamadas\nHola, Ana 👋\nTu área de cliente\nAutocaravana · 1234 ABC En limpieza\nRecibida Interior Exterior Lista\nTe avisamos en cuanto esté lista.\nPróxima cita\nJueves 12 · 9:00 Base de San Martín de la Vega\nPedir otra limpieza\nFotos de tu limpieza\nAutocaravana · 1234 ABC\nSalón\nTapicería\nExterior\nOzono\nLas fotos se quedan 30 días en tu área.\nAlbarán del servicio\nLimpieza interior estándar Hecho\nExterior básico Hecho\nFirma del cliente\nConfirmar albarán\nMonedero\nTus bonos, tarjetas y descuentos\nBono Temporadas Activo\nQuedan 3 de 4 visitas\nTarjeta regalo Sin usar\nVR2026001 · 250 €\n−10 % de bienvenida En tu primer servicio desde 150 €\nMi solicitud\nS2026-012 · Efecto Mariposa\n¿Podéis venir el jueves por la mañana?\n¡Claro! Te lo dejamos el jueves 12 a las 9:00 ✅\nPerfecto, ¡gracias! 🙌\nEscribe un mensaje… ➤\nPantallas de ejemplo del área de clientes\nCrea tu cuenta gratis\nY llévate un −10 % en tu primera limpieza desde 150 €.\nCrear mi cuenta Ya tengo cuenta\nCrea tu cuenta y llévate un 10 % en tu primer servicio\nSigue tus presupuestos, sube fotos, guarda tus bonos y vales regalo y recibe ofertas exclusivas. Para servicios desde 150 €, no acumulable.\nElige tu gama\nEstándar o intensiva\nEstándar : salón, cocina, baño, dormitorio, suelos y cristales por dentro, con la limpieza normal del frigorífico incluida.\nIntensiva : todo lo de la estándar más a fondo, con tapicerías y ozono incluidos. Recomendada si hace tiempo que no se limpia o viajan mascotas.\nMantenimiento (en Siempre a punto): aspirado, superficies, cocina, baño, cabina, suelos y cristales para mantenerla entre limpiezas.\nVentajas\nPor qué un bono\nAhorras\nHasta un 12 % frente a contratar las limpiezas sueltas.\nPagas poco a poco\nEl 50 % al contratar y el resto en cada visita, sin intereses.\nPrioridad\nReservas antes que nadie, también en temporada alta.\n10 % en extras\nOzono, colchones o plásticos con descuento mientras el bono esté activo.\nCómo funciona\nEscríbenos\nCuéntanos qué vehículo tienes.\nTe recomendamos\nCon unas fotos te decimos bono y gama.\nCalendario\nPagas el 50 % y fijamos las fechas.\nCada visita\nPagas tu cuota y la dejamos lista.\nPreguntas frecuentes\n¿Cómo se paga un bono?\nEl 50 % al contratar y el resto en una cuota en cada visita, sin intereses.\n¿Cuánto dura?\n12 meses desde la contratación, vinculado a un vehículo.\n¿Puedo cambiar una cita?\nSí, sin coste avisando con 48 horas.\n¿Estándar o intensiva?\nSi hace tiempo que no se limpia a fondo, hay manchas en tapicerías o viajan mascotas, intensiva. Si está cuidada, estándar.\nAntigüedad: +10 % de 5 a 10 años y +25 % a partir de 10 años en limpiezas estándar e intensivas. Desistimiento de 14 días en contratación a distancia. No incluye reparaciones ni eliminación garantizada de manchas permanentes.\nCrear cuenta y pedir mi bono Calcula tu bono WhatsApp\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Flotas y empresas\nLimpieza de flotas de empresa en Madrid | Efecto Mariposa Clean\nInicio › Flotas\nFlotas y empresas\nLimpieza de flotas en Madrid\nFurgonetas, vehículos industriales, cabezas tractoras, autobuses y flotas de alquiler de autocaravanas. Vamos a vuestras instalaciones y planificamos con vosotros.\nVehículos de empresa\nToca cada zona y mira lo que limpiamos\nFurgoneta Cabeza tractora\nPara empresas\nVuestros vehículos, siempre presentables\nUn vehículo limpio es la primera imagen de vuestra empresa y un lugar de trabajo más sano para quien lo conduce. Nos ocupamos de la limpieza para que vuestro equipo se centre en lo suyo.\nTrabajamos con empresas de alquiler y venta de autocaravanas, flotas de reparto, transporte y servicios.\nPedir propuesta WhatsApp\nVehículos\nQué flotas limpiamos\nFurgonetas y vehículos industriales\nCabina completa: salpicadero, asientos, alfombrillas, puertas y cristales. Zona de carga bajo valoración.\nCabezas tractoras y camiones\nCabina y litera, el espacio donde vuestros conductores trabajan y descansan. Ver más\nAutobuses y microbuses\nPuesto de conductor, asientos, pasillo y cristales interiores.\nAlquiler de autocaravanas\nLimpieza entre alquileres para entregar cada vehículo impecable al siguiente cliente.\nCómo trabajamos con flotas\nUn servicio que se adapta a vuestra operativa\nVisita y estudio\nConocemos vuestra flota, instalaciones, horarios y nivel de uso.\nPropuesta a medida\nTarifa según volumen y frecuencia, sin compromisos innecesarios.\nEn vuestro puesto de trabajo\nLimpiamos en vuestra base o campa, coordinados con rotaciones y entregas.\nRegistro de cada limpieza\nFotos e incidencias de cada vehículo para que lo tengáis todo controlado.\nPropuesta\nHablemos de vuestra flota\nRellena el formulario y te llamamos. Para flotas no hay calculadora: cada empresa tiene su volumen y su forma de trabajar.\nPreguntas frecuentes\n¿Tenéis tarifas cerradas para flotas?\nCada flota es distinta: preparamos una propuesta según número y tipo de vehículos, frecuencia y ubicación.\n¿Limpiáis en nuestras instalaciones?\nSí, vamos a vuestra base, nave o campa en la Comunidad de Madrid y nos adaptamos a vuestros horarios y rotaciones.\n¿Qué recibimos después de cada limpieza?\nUn registro de cada vehículo con fotos e incidencias detectadas, para que tengáis todo controlado.\n¿Hacéis reparaciones o pulidos?\nNo. Nos dedicamos a la limpieza profunda: sin reparaciones, chapa, pintura ni pulidos.\n¡Solicitud recibida!\nTe llamaremos en breve para conocer vuestra flota y preparar la propuesta.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Cabezas tractoras y camiones\nLimpieza de cabezas tractoras y camiones en Madrid | Efecto Mariposa Clean\nInicio › Flotas › Cabezas tractoras\nCabezas tractoras\nLimpieza de cabezas tractoras y camiones\nLa cabina es la casa y la oficina del conductor. La dejamos limpia, desinfectada y sin olores, en vuestra campa o base.\nToca cada zona de la cabina\nQué incluye\nCabina y litera, a fondo\nAspirado y limpieza de cabina y litera\nSalpicadero, mandos, puertas y cristales interiores\nAsientos y tapicerías por extracción\nDesinfección con ozono contra olores\nExterior como complemento\nSin reparaciones, chapa, pintura ni pulidos.\n¡Solicitud recibida!\nTe llamaremos en breve para conocer vuestra flota y preparar la propuesta.\nPreguntas\nDudas frecuentes\n¿Limpiáis la litera?\nSí: cabina, litera, salpicadero, asientos, alfombrillas y cristales interiores.\n¿Venís a la campa?\nSí, a vuestra base o campa en la Comunidad de Madrid, coordinados con los turnos.\n¿Cuánto cuesta?\nDepende del estado y del número de cabezas. Para flotas preparamos una propuesta a medida.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Tarjeta regalo\nTarjeta regalo para autocaravanas y campers | Efecto Mariposa Clean\nInicio › Tarjeta regalo\nTarjeta regalo\nRegala el cuidado de su hogar sobre ruedas\nEl regalo perfecto para quien tiene autocaravana, camper o caravana: una limpieza profesional para que su próximo viaje empiece como se merece.\nDiséñala\nCrea tu tarjeta\nEFECTO MARIPOSA CLEAN · TARJETA REGALO\n200 €\nQuien la recibe tiene un código (tipo VR2026001) y lo escribe al pedir su presupuesto o lo guarda en su área de clientes\nSaldo con IVA incluido, válido 12 meses desde que se emite\nPara uno o varios servicios\nSi su vehículo es más grande, solo paga la diferencia\nServicio en la Comunidad de Madrid\nNavidad: impresa, pídela antes del 18 de diciembre. Digital, hasta el mismo día 24 (y para Reyes, hasta el 5 de enero).\nCómo funciona\nTres pasos\nNos la pides\nEliges tarjeta, formato y dedicatoria, y nos la envías. Pagas por Bizum o transferencia.\nLa recibes\nEn cuanto confirmamos el pago, creamos su código. Digital, por correo; impresa, en caja regalo.\nLa disfruta\nQuien la recibe pide su presupuesto en la web o en su área de clientes, escribe su código y se le descuenta del total.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Colaboradores (gana dinero recomendando)\nGana dinero extra recomendando Efecto Mariposa | Programa de colaboradores\nInicio › Colaboradores\nPrograma de colaboradores\nGana un dinero extra recomendándonos\n¿Tienes amigos, familia o clientes que tengan que limpiar su vehículo? Compárteles tu enlace y llévate un porcentaje de todo lo que facturen durante su primer año. Sin invertir nada.\nPara cualquiera\nTodo el mundo conoce a alguien con un vehículo que limpiar\nCoches, furgonetas de trabajo, autocaravanas, campers o la flota de una empresa: si nos recomiendas y contratan, tú ganas. Ideal para quien tiene muchos contactos, trabaja de cara al público, lleva un taller, un camping o un grupo de viajeros.\nQuiero ser colaborador Preguntar por WhatsApp\nCuánto ganas\nCuanto más recomiendas, más ganas\nUn porcentaje de lo que facturan tus clientes en el año (sin IVA). El tramo sube a medida que creces y vuelve a empezar cada enero.\nPara empezar\n10 %\nHasta 2.000 € facturados por tus clientes en el año.\nCreciendo\n12 %\nDesde 2.000 € en el año.\nTop\n15 %\nDesde 5.000 € en el año, y además 100 € de premio al conseguirlo.\nEjemplo: si las personas que traes facturan 3.000 € en el año, ganas unos 320 € . Traigas a uno o a veinte, lo cobras cada mes.\nCómo funciona\nTres pasos y listo\nTe apuntas\nCreas tu cuenta en el área de clientes y pides ser colaborador. Lo revisamos en 24–48 horas.\nAceptas y compartes\nLees y aceptas las condiciones y recibes tu enlace, tu QR y tu código para compartir donde quieras.\nVes cómo crece\nEn tu área ves cada cliente que llega por ti y cada comisión en cuanto pagan su servicio.\nCobras cada mes\nTe enviamos la liquidación y te lo ingresamos por Bizum o transferencia (o con tu factura si eres empresa).\nQuiero ser colaborador\nDudas\nPreguntas frecuentes\n¿Tengo que pagar algo o comprar algo?\nNo. Es gratis, sin mínimos y sin exclusividad. Puedes dejarlo cuando quieras.\n¿Qué vehículos cuentan?\nTodos los que limpiamos: coches y SUV, furgonetas, autocaravanas, campers, caravanas y flotas de empresa.\n¿Cuándo cobro?\nCada mes. La comisión aparece en tu área cuando tu cliente ha pagado su servicio, y al cierre de mes te la liquidamos. Si eres particular, por Bizum o transferencia; si eres empresa o autónomo, con tu factura.\n¿Cuánto tiempo gano por cada cliente?\nDurante sus primeros 12 meses con nosotros: si repite, vuelves a ganar.\n¿Cómo sé lo que llevo ganado?\nEn tu área de colaborador ves tus clientes, tus comisiones, lo que se ha pagado y lo que te falta para el siguiente tramo.\n¿Qué clientes cuentan?\nLos clientes nuevos que lleguen con tu enlace, tu QR o tu código. No cuentan quienes ya eran clientes nuestros.\nLo importante\nSin inversión, sin mínimos y sin exclusividad.\nGanas durante los primeros 12 meses de cada cliente nuevo.\nComisión sobre lo facturado sin IVA, cuando el cliente ha pagado.\nTodo queda en tu área: clientes, comisiones y pagos.\nEmpezar ahora\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Presupuesto\nCalcula el precio de tu limpieza | Efecto Mariposa Clean\nInicio › Presupuesto\nPresupuesto al momento\nCalcula el precio de tu limpieza\nEl mismo cálculo que en tu área de clientes, sin crear cuenta. Elige tu vehículo y el servicio: el precio se actualiza solo, con IVA incluido.\nRecomendador\n¿No sabes qué elegir?\nResponde tres preguntas y lo aplicamos a tu presupuesto.\n¿Cuántas veces al año sacas tu vehículo?\nSolo necesito una limpieza Para venderla, estrenarla o un viaje\nEn vacaciones Verano, Semana Santa y algún puente\nVarios fines de semana Salgo a menudo durante el año\nMuchísimo Viajo mucho, trabajo en ruta o la alquilo\n¿Cuándo fue su última limpieza a fondo?\nHace menos de 6 meses Está bastante cuidada\nHace más de 6 meses O no lo recuerdo\n¿Viajan mascotas o hay manchas u olores?\nSí Pelos, manchas en tapicería u olor a cerrado\nNo Nada especial\nVer mi precio Empezar de nuevo\nÁrea de clientes\nCrea tu cuenta y llévate un 10 % en tu primer servicio\nSigue tus presupuestos, sube fotos, guarda tus bonos y vales regalo y recibe ofertas exclusivas. Para servicios desde 150 €, no acumulable.\nCrear mi cuenta Ya tengo cuenta\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean\n\n### Sobre nosotros\nSobre nosotros | Efecto Mariposa Clean\nInicio › Nosotros\nSobre nosotros\nCuidamos tu hogar sobre ruedas\nNacimos para ofrecer limpieza profesional a autocaravanas, campers y caravanas, allí donde están.\nÁrea de clientes\nTu limpieza, en tu móvil\nSin llamadas ni papeles: lo ves todo, lo confirmas todo y lo guardas todo en un solo sitio.\nSeguimiento en directo Mira en qué fase está tu vehículo Fotos de tu limpieza Antes y después, en tu móvil Albarán con firma Lo confirmas con el dedo Monedero Bonos, tarjetas regalo y descuentos Habla con nosotros Cambios y dudas, sin llamadas\nHola, Ana 👋\nTu área de cliente\nAutocaravana · 1234 ABC En limpieza\nRecibida Interior Exterior Lista\nTe avisamos en cuanto esté lista.\nPróxima cita\nJueves 12 · 9:00 Base de San Martín de la Vega\nPedir otra limpieza\nFotos de tu limpieza\nAutocaravana · 1234 ABC\nSalón\nTapicería\nExterior\nOzono\nLas fotos se quedan 30 días en tu área.\nAlbarán del servicio\nLimpieza interior estándar Hecho\nExterior básico Hecho\nFirma del cliente\nConfirmar albarán\nMonedero\nTus bonos, tarjetas y descuentos\nBono Temporadas Activo\nQuedan 3 de 4 visitas\nTarjeta regalo Sin usar\nVR2026001 · 250 €\n−10 % de bienvenida En tu primer servicio desde 150 €\nMi solicitud\nS2026-012 · Efecto Mariposa\n¿Podéis venir el jueves por la mañana?\n¡Claro! Te lo dejamos el jueves 12 a las 9:00 ✅\nPerfecto, ¡gracias! 🙌\nEscribe un mensaje… ➤\nPantallas de ejemplo del área de clientes\nCrea tu cuenta gratis\nY llévate un −10 % en tu primera limpieza desde 150 €.\nCrear mi cuenta Ya tengo cuenta\nNuestra historia\nMás que un vehículo\nUna autocaravana no es solo transporte: es donde viajas, descansas y vives tus mejores momentos. Efecto Mariposa Clean nace para cuidarla con el detalle que merece, con productos de calidad, trato cercano y servicio en toda la Comunidad de Madrid.\nNuestra filosofía es sencilla: trabajo bien hecho, transparencia y atención personal. Escuchamos qué necesitas, te proponemos una solución a medida y tratamos cada vehículo como si fuera nuestro.\nPor qué elegirnos\nLo que nos diferencia\nVamos donde estés\nA domicilio en la Comunidad de Madrid, sin que tengas que mover el vehículo.\nAtención personal\nAdaptamos cada servicio a lo que tu vehículo necesita de verdad.\nProductos profesionales\nProductos específicos y equipos profesionales para resultados seguros y duraderos.\nPrecios claros\nTarifas cerradas con IVA y presupuesto al momento, sin sorpresas.\nEmpresas y flotas\nAlquiler, venta y flotas\nTrabajamos con empresas de alquiler y venta de autocaravanas, campers y caravanas, y con flotas de furgonetas y vehículos industriales. Servicios puntuales o planificación recurrente, con condiciones profesionales.\nPedir condiciones para empresas\nCómo trabajamos\nPaso a paso\nNos escribes\nPor WhatsApp, teléfono o con la calculadora, y nos cuentas qué vehículo tienes.\nFotos y presupuesto\nCon dos o tres fotos te confirmamos el nivel de limpieza y el precio, sin compromiso.\nLimpiamos\nVamos con todo el equipo a tu ubicación en la Comunidad de Madrid, o en nuestro recinto de Alcalá de Henares con cita.\nEntrega revisada\nLa repasamos contigo y te la devolvemos limpia, desinfectada y lista para viajar.\nContacto\nHablemos de tu hogar sobre ruedas\nMándanos dos o tres fotos por WhatsApp y te decimos el nivel de limpieza que necesita y su precio exacto.\nWhatsApp 614 065 526\nTeléfono empresa 614 065 526\nTeléfono directo 624 02 29 98\nEmail efectomariposaclean@gmail.com\nInstagram @efectomariposaclean\nTikTok @efectomariposaclean";

