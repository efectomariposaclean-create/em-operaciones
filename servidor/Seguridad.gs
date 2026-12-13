/* ================================================================== */
/* v4.28 · Seguridad                                                   */
/*  · Dirección: verificación en dos pasos (código al correo) en       */
/*    dispositivos nuevos y aviso por correo de cada dispositivo nuevo */
/*  · Bloqueos más duros contra quien prueba PIN y aviso de ataques    */
/*  · PIN de 8 cifras para dirección y sesión de dirección más corta   */
/*  · Cerrar sesión en todos los dispositivos                          */
/*  · Registro de actividad visible en el CRM                          */
/*  · Contraseñas de clientes: se rechazan las demasiado fáciles       */
/*  · Copia de seguridad semanal aparte                                */
/* ================================================================== */
const SEG = { devMax: 6, globalMax: 60, globalAviso: 25, bloqueoSeg: 1800, otpMin: 10, otpIntentos: 5, dispMax: 8, adminDias: 7, semanales: 8 };
function segOwner_() { try { return Session.getEffectiveUser().getEmail() || ''; } catch (e) { return ''; } }
function segDev_(d) { return hex_(Utilities.computeHmacSha256Signature('dev:' + String(d || ''), props_().getProperty('PEPPER'))).slice(0, 24); }
function segQuien_(ua) {
  ua = String(ua || '');
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'dispositivo';
  const nav = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'navegador';
  return nav + ' en ' + so;
}
function segMail_(to, asunto, lineas) {
  to = to || segOwner_(); if (!to) return false;
  try { MailApp.sendEmail({ to: to, subject: '🔒 ' + asunto + ' · EM Operaciones', name: 'Efecto Mariposa', htmlBody: mailHtml_(asunto, lineas, '', '', 'Si no has sido tú, entra en Ajustes › Seguridad y pulsa «Cerrar sesión en todos los dispositivos», y cambia tu PIN.', 'Seguridad') }); return true; }
  catch (e) { console.error(e); return false; }
}
function segDisp_(uid) { try { return JSON.parse(props_().getProperty('DISP_' + uid) || '[]'); } catch (e) { return []; } }
function segDispSave_(uid, L) { props_().setProperty('DISP_' + uid, JSON.stringify(L.slice(-SEG.dispMax))); }
function segMask_(e) { e = String(e || ''); const i = e.indexOf('@'); return i < 2 ? e : e.slice(0, 2) + '•••' + e.slice(i); }

/* Sesión de dirección más corta (7 días); el resto como siempre */
const _token28 = token_;
token_ = function (u) {
  if (u && u.rol === 'admin') {
    const body = Utilities.base64EncodeWebSafe(JSON.stringify({ u: u.id, v: Number(u.tokenV) || 1, e: Date.now() + SEG.adminDias * 864e5 })).replace(/=+$/, '');
    return body + '.' + sign_(body);
  }
  return _token28(u);
};

/* Entrada con PIN: bloqueos, aviso de ataques y dos pasos para dirección */
function login28_(d) {
  const cache = CacheService.getScriptCache();
  const dev = 'a:' + clean_(d.device, 64).replace(/[^A-Za-z0-9-]/g, '');
  const devCount = Number(cache.get(dev) || 0), allCount = Number(cache.get('a:all') || 0);
  if (devCount >= SEG.devMax) fail_('Demasiados intentos desde este dispositivo. Espera 30 minutos.');
  if (allCount >= SEG.globalMax) fail_('Acceso bloqueado temporalmente por seguridad. Prueba en 30 minutos.');
  const pin = String(d.pin || '');
  const u = /^\d{6,8}$/.test(pin) ? read_('Usuarios').find(x => x.activo && x.pin === pinHash_(pin)) : null;
  if (!u) {
    cache.put(dev, String(devCount + 1), SEG.bloqueoSeg);
    cache.put('a:all', String(allCount + 1), SEG.bloqueoSeg);
    if (allCount + 1 === SEG.globalAviso && !cache.get('a:avisado')) {
      cache.put('a:avisado', '1', 3600);
      segMail_('', 'Muchos intentos fallidos de PIN', ['En la última media hora ha habido ' + (allCount + 1) + ' intentos de entrar con un PIN incorrecto.', 'Si no habéis sido vosotros, alguien está probando PIN. El sistema bloquea solo al llegar a ' + SEG.globalMax + '.', 'Último intento: ' + segQuien_(d.ua) + '.']);
    }
    fail_('PIN incorrecto.');
  }
  if (u.rol === 'cliente') fail_('Las empresas entran ahora con su correo y contraseña en el área de clientes.');
  let nuevo = false;
  if (u.rol === 'admin' && props_().getProperty('SEG_SIN_2PASOS') !== '1') {
    const dh = segDev_(d.device), L = segDisp_(u.id);
    if (!L.some(x => x.d === dh)) {
      const kOtp = 'otp:' + u.id + ':' + dh, kF = 'otpf:' + u.id + ':' + dh;
      if (d.codigo) {
        const fallos = Number(cache.get(kF) || 0);
        if (fallos >= SEG.otpIntentos) fail_('Demasiados códigos incorrectos. Pide uno nuevo en unos minutos.');
        if (String(d.codigo).replace(/\D/g, '') !== cache.get(kOtp)) { cache.put(kF, String(fallos + 1), 900); fail_('Código incorrecto o caducado.'); }
        cache.remove(kOtp); cache.remove(kF);
        L.push({ d: dh, q: segQuien_(d.ua), f: iso_() }); segDispSave_(u.id, L); nuevo = true;
      } else {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        cache.put(kOtp, code, SEG.otpMin * 60);
        const to = u.email || segOwner_();
        const ok = segMail_(to, 'Tu código para entrar: ' + code, ['Hola, ' + String(u.nombre || '').split(' ')[0] + '. Alguien (seguramente tú) está entrando en EM Operaciones con tu PIN desde un dispositivo nuevo: ' + segQuien_(d.ua) + '.', 'Tu código es: <b style="font-size:26px;letter-spacing:4px">' + code + '</b>', 'Caduca en ' + SEG.otpMin + ' minutos. No se lo des a nadie: nadie de Efecto Mariposa te lo pedirá nunca.']);
        if (ok) { cache.remove(dev); return { otp: true, destino: segMask_(to) }; }
        log_(u, '', 'entrada sin código: no se pudo enviar el correo');
      }
    }
  }
  cache.remove(dev);
  log_(u, '', 'entrada · ' + segQuien_(d.ua) + (nuevo ? ' (dispositivo nuevo, verificado con código)' : ''));
  if (nuevo) segMail_(u.email || segOwner_(), 'Nuevo dispositivo con acceso de dirección', ['Se ha entrado como ' + u.nombre + ' desde ' + segQuien_(d.ua) + ' el ' + Utilities.formatDate(new Date(), APP.zona, 'dd/MM/yyyy HH:mm') + '.', 'Si has sido tú, no tienes que hacer nada.']);
  return { token: token_(u), pinCorto: u.rol === 'admin' && pin.length < 8 };
}

/* PIN de dirección: 8 cifras */
function changePin28_(d, u) {
  if (u.rol === 'admin' && !/^\d{8}$/.test(String(d.pin || ''))) fail_('Para dirección el PIN debe tener 8 números.');
  const r = changePin_(d, u);
  segMail_(u.email || '', 'Has cambiado tu PIN', ['El PIN de ' + u.nombre + ' se ha cambiado ahora. Las demás sesiones se han cerrado.']);
  return r;
}

/* Cerrar sesión en todos los dispositivos (uno mismo, o dirección a cualquier persona del equipo) */
function cerrarTodo_(d, u) {
  const id = d.id && u.rol === 'admin' ? d.id : u.id;
  return locked_(() => {
    const x = read_('Usuarios').find(y => y.id === id); if (!x) fail_('No encontrado.');
    x.tokenV = (Number(x.tokenV) || 1) + 1; update_('Usuarios', x);
    props_().deleteProperty('DISP_' + id);
    log_(u, '', 'cerrar sesión en todos los dispositivos · ' + x.nombre);
    return { ok: true, yo: id === u.id };
  });
}

/* Panel de seguridad: actividad reciente, dispositivos de confianza y estado */
function seguridad_(d, u) {
  admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.');
  const us = read_('Usuarios'), nom = id => (us.find(x => x.id === id) || {}).nombre || '—';
  const act = read_('Actividad').slice(-150).reverse().map(a => ({ f: a.fecha, q: nom(a.usuario), a: a.accion }));
  const cache = CacheService.getScriptCache();
  return {
    actividad: act,
    dispositivos: segDisp_(u.id).map(x => ({ q: x.q, f: x.f })),
    fallos: Number(cache.get('a:all') || 0), bloqueo: SEG.globalMax,
    ultimaCopia: props_().getProperty('LAST_BACKUP') || '', ultimaSemanal: props_().getProperty('LAST_WEEKLY') || '',
    pinCorto: false,
    equipo: us.filter(x => x.activo && x.rol !== 'cliente').map(x => ({ id: x.id, nombre: x.nombre, rol: x.rol }))
  };
}

/* Contraseñas de clientes: fuera las demasiado fáciles */
const SEG_MALAS = ['12345678', '123456789', '1234567890', 'password', 'contraseña', 'contrasena', 'qwertyui', 'qwerty123', '11111111', '00000000', '12341234', 'abcd1234', 'abc12345', 'iloveyou', 'password1', 'mariposa', 'efectomariposa', 'autocaravana', 'caravana'];
function segPw_(pw, email) {
  if (!pw) return;
  const p = String(pw), low = p.toLowerCase();
  if (p.length < 8) fail_('La contraseña debe tener al menos 8 caracteres.');
  if (SEG_MALAS.indexOf(low) >= 0 || /^(.)\1+$/.test(p) || (email && low.indexOf(String(email).split('@')[0].toLowerCase()) >= 0 && String(email).split('@')[0].length >= 4)) fail_('Esa contraseña es demasiado fácil de adivinar. Elige otra (mezcla palabras y números).');
}
['pRegister', 'pMagic', 'cSave'].forEach(k => { const f = PORTAL_ACTIONS[k]; if (typeof f === 'function') PORTAL_ACTIONS[k] = function (d, u, req) { if (d && d.password) segPw_(d.password, d.email); return f(d, u, req); }; });

/* Copia semanal aparte (los domingos), además de la diaria */
const _copia28 = copiaDiaria;
copiaDiaria = function () {
  _copia28();
  try {
    if (new Date().getDay() !== 0 && props_().getProperty('LAST_WEEKLY')) return;
    const base = DriveApp.getFolderById(props_().getProperty('COPIAS'));
    let fid = props_().getProperty('COPIAS_SEM'), folder = null;
    try { if (fid) folder = DriveApp.getFolderById(fid); } catch (e) { folder = null; }
    if (!folder) { folder = base.createFolder('Copias semanales (no borrar)'); props_().setProperty('COPIAS_SEM', folder.getId()); }
    DriveApp.getFileById(props_().getProperty('DB')).makeCopy('Semanal ' + Utilities.formatDate(new Date(), APP.zona, 'yyyy-MM-dd'), folder);
    const files = []; const it = folder.getFiles(); while (it.hasNext()) files.push(it.next());
    files.sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(SEG.semanales).forEach(f => f.setTrashed(true));
    props_().setProperty('LAST_WEEKLY', iso_());
  } catch (e) { console.error(e); }
};

ACTIONS.login = login28_;
ACTIONS.changePin = changePin28_;
Object.assign(ACTIONS, { cerrarTodo: cerrarTodo_, seguridad: seguridad_ });

var EM_FIN = '4.28.0';
