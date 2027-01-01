/* Sin zoom: la app no se amplía ni con los dedos, ni con doble toque, ni con Ctrl + rueda / Ctrl + / - en el ordenador */
(function () {
  const stop = e => { e.preventDefault(); };
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('gestureend', stop, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0', 'Add', 'Subtract'].indexOf(e.key) >= 0) e.preventDefault(); });
})();
/* Efecto Mariposa · Área de clientes (presupuesto en 1 minuto, Mi solicitud, cuenta) */
(function () {
'use strict';
const CFG = window.EM_CONFIG || {};
const APP = document.getElementById('app');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const eur = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
const LS = { get: (k, d) => { try { const v = localStorage.getItem('emc:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('emc:' + k, JSON.stringify(v)); } catch (e) {} }, del: k => { try { localStorage.removeItem('emc:' + k); } catch (e) {} } };
const device = LS.get('device') || (() => { const d = 'c' + Math.random().toString(36).slice(2) + Date.now().toString(36); LS.set('device', d); return d; })();
const S = { token: LS.get('token', ''), cuenta: LS.get('cuenta', null), q: LS.get('q', null), me: null };
const LOGO = 'icons/logo-header.png';
/* Procedencia: ?origen=QR-K2 en el enlace (se recuerda 30 días); si no, se deduce de la página de la que viene. */
const ORIGEN = (() => {
  let o = null;
  try { o = new URLSearchParams(location.search).get('origen'); } catch (e) {}
  o = o && String(o).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
  const prev = LS.get('origen', null), now = Date.now();
  if (o) { LS.set('origen', { v: o, t: now }); return o; }
  if (prev && now - prev.t < 30 * 864e5) return prev.v;
  const r = document.referrer || '';
  const v = /google\./.test(r) ? 'GOOGLE' : /instagram\./.test(r) ? 'INSTAGRAM' : /tiktok\./.test(r) ? 'TIKTOK' : /facebook\.|fb\./.test(r) ? 'FACEBOOK' : /efectomariposaclean/.test(r) ? 'WEB' : 'APP';
  LS.set('origen', { v: v, t: now });
  return v;
})();
/* Enlace de colaborador: ?col=CODIGO (se recuerda 30 días). */
const COLAB = (() => {
  let c = null;
  try { c = new URLSearchParams(location.search).get('col'); } catch (e) {}
  c = c && String(c).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30);
  const prev = LS.get('col', null), now = Date.now();
  if (c) { LS.set('col', { v: c, t: now }); return c; }
  return prev && now - prev.t < 30 * 864e5 ? prev.v : '';
})();
/* v4.35 · Clientes del Camping El Escorial (QR de CapFun): ?origen=CAPFUN o ?col=CAPFUN */
const CAMP = /CAPFUN/.test(ORIGEN || '') || COLAB === 'CAPFUN';
/* v4.42 · Sede del colaborador (camping, taller…): llega por su enlace o QR y se ofrece como lugar */
const SEDE_CODE = COLAB || (/^QR-./.test(ORIGEN || '') ? ORIGEN.slice(3) : CAMP ? 'CAPFUN' : '');
let SEDE = SEDE_CODE ? LS.get('sede:' + SEDE_CODE, CAMP ? { codigo: 'CAPFUN', nombre: 'Camping El Escorial', campo: 'Nº de parcela o de reserva en el camping', corto: 'parcela/reserva', nota: 'El interior en tu parcela y el exterior en el lavadero del camping.', confirmar: true } : null) : null;
/* v4.14 · Invitación de un cliente: ?ref=CODIGO (se recuerda 30 días). */
const INV = (() => {
  let c = null;
  try { c = new URLSearchParams(location.search).get('ref'); } catch (e) {}
  c = c && String(c).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
  const prev = LS.get('ref', null), now = Date.now();
  if (c) { LS.set('ref', { v: c, t: now }); return c; }
  return prev && now - prev.t < 30 * 864e5 ? prev.v : '';
})();
const CONOCIO = ['Google', 'Instagram', 'TikTok', 'Facebook', 'Recomendación', 'Caravaning K2', 'Colaborador', 'Folleto o QR', 'Ya soy cliente', 'Otros'];
const conocioSel = () => '<label class="f">¿Cómo nos has conocido?<select class="in" id="conocio"><option value="">Elige una opción</option>' + CONOCIO.map(x => '<option>' + x + '</option>').join('') + '</select></label><label class="f" id="colabw" hidden>Nombre o código del colaborador<input class="in" id="colab"></label>';
const conocioBind = () => { const s = $('#conocio'); if (!s) return; s.onchange = () => { $('#colabw').hidden = !/Colaborador|Recomendación/.test(s.value); }; if (COLAB && !s.value) { s.value = 'Colaborador'; $('#colab').value = COLAB; $('#colabw').hidden = false; } };
const procedencia = () => ({ invita: INV, origen: ORIGEN, conocio: ($('#conocio') || {}).value || '', colaborador: (($('#colab') || {}).value || '').trim() || COLAB });

async function api(action, data) {
  if (!CFG.API_URL) throw Error('La app aún no está conectada.');
  const r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data || {}, token: S.token }), redirect: 'follow' });
  const j = await r.json();
  if (!j.ok) { if (j.auth) { logout(true); } throw Error(j.auth ? 'Tu sesión ha caducado. Entra de nuevo.' : j.error); }
  return j.data;
}
function toast(m, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
function setSession(r) { S.preview = false; S.token = r.token; S.cuenta = r.cuenta; LS.set('token', r.token); LS.set('cuenta', r.cuenta); }
function logout(silent) { S.me = null; S.cx = null; S.token = ''; S.cuenta = null; LS.del('token'); LS.del('cuenta'); if (!silent) go(''); }
function go(h) { if (location.hash === '#' + h || (!h && !location.hash)) route(); else location.hash = h; }
function top(title, sub, back) { return '<div class="top">' + (back != null ? '<a class="ib" href="#' + back + '" aria-label="Volver">‹</a>' : '<img src="' + LOGO + '" alt="Efecto Mariposa">') + '<div class="tt"><small>' + esc(sub || '') + '</small><b>' + esc(title) + '</b></div>' + (S.token && back == null ? '<a class="avl" href="#perfil" aria-label="Mi perfil">' + avHtml(S.cuenta, 40) + '</a>' : '') + '</div>'; }
function busy(btn, on, txt) { if (!btn) return; if (on) { btn._t = btn.innerHTML; btn.disabled = true; btn.innerHTML = txt || 'Un momento…'; } else { btn.disabled = false; btn.innerHTML = btn._t; } }
const fday = d => d ? d.split('-').reverse().join('/') : '';
const tomorrow = () => { const d = new Date(Date.now() + 864e5); return d.toISOString().slice(0, 10); };

/* ---------------- v4.7 · Vehículos dibujados e iconos ---------------- */
const VSVG = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="vgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"></stop><stop offset=".55" stop-color="#e9eef1"></stop><stop offset="1" stop-color="#b9c6ce"></stop></linearGradient><linearGradient id="vgw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3d6d94"></stop><stop offset=".5" stop-color="#102d48"></stop><stop offset="1" stop-color="#071a2b"></stop></linearGradient><radialGradient id="vgt"><stop offset="0" stop-color="#d8dee2"></stop><stop offset=".45" stop-color="#8a98a1"></stop><stop offset=".5" stop-color="#1b252c"></stop><stop offset="1" stop-color="#0c1216"></stop></radialGradient><radialGradient id="vgg"><stop offset="0" stop-color="#1f7a58" stop-opacity=".55"></stop><stop offset="1" stop-color="#1f7a58" stop-opacity="0"></stop></radialGradient><symbol id="v-coche" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M10 44Q10 36 20 34L38 32 50 22Q54 20 60 20H80Q86 20 90 26L98 33Q110 35 112 42V48Q112 50 110 50H12Q10 50 10 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M42 32 52 24H66V32ZM70 24H82Q85 24 88 28L92 32H70Z" fill="url(#vgw)"></path><path d="M14 41H108" stroke="#ac812e" stroke-width="1.6"></path><path d="M104 38h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="30" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="92" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-suv" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M10 46V34Q10 30 16 30L30 28 40 16Q42 14 46 14H90Q96 14 98 18L104 28Q112 30 112 36V48Q112 50 110 50H12Q10 50 10 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M34 28 42 18H62V28ZM66 18H88Q92 18 94 22L98 28H66Z" fill="url(#vgw)"></path><path d="M44 12H92" stroke="#3a4a55" stroke-width="2" stroke-linecap="round"></path><path d="M14 40H108" stroke="#ac812e" stroke-width="1.6"></path><path d="M104 34h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="30" cy="50" r="9" fill="url(#vgt)"></circle><circle cx="92" cy="50" r="9" fill="url(#vgt)"></circle></symbol><symbol id="v-furgoneta" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M8 48V16Q8 10 14 10H84Q90 10 94 16L106 30Q112 32 112 38V48Q112 50 110 50H10Q8 50 8 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M86 16H92L102 30H86Z" fill="url(#vgw)"></path><path d="M60 14V46M84 14V46" stroke="#b5c2ca" stroke-width=".8"></path><path d="M10 38H110" stroke="#ac812e" stroke-width="1.6"></path><path d="M104 34h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="28" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="92" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-camper" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M30 9 35 2H84L89 9Z" fill="#ac812e"></path><path d="M10 48V20Q10 9 22 9H96Q108 9 110 21L112 40Q112 50 104 50H14Q10 50 10 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M16 15H102L106 27H16Z" fill="url(#vgw)"></path><path d="M44 15V27M72 15V27" stroke="#e9eef1" stroke-width="1.2"></path><path d="M12 38H110" stroke="#176447" stroke-width="3"></path><path d="M105 33h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="30" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="90" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-autocaravana" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="58" ry="7" fill="url(#vgg)"></ellipse><path d="M6 48V10Q6 4 12 4H86Q94 4 96 10L98 22 106 26Q114 30 114 38V48Q114 50 112 50H8Q6 50 6 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M98 24 106 28Q110 30 110 34H98Z" fill="url(#vgw)"></path><rect x="14" y="14" width="22" height="11" rx="2" fill="url(#vgw)"></rect><rect x="58" y="14" width="18" height="11" rx="2" fill="url(#vgw)"></rect><rect x="42" y="14" width="10" height="28" rx="1.5" fill="#dfe6ea" stroke="#9fb0ba" stroke-width=".6"></rect><path d="M8 34H40M54 34H112" stroke="#ac812e" stroke-width="1.6"></path><path d="M8 38H40M54 38H112" stroke="#102d48" stroke-width="1.6"></path><path d="M108 40h5" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="26" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="96" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-caravana" viewBox="0 0 120 64"><ellipse cx="58" cy="55" rx="54" ry="7" fill="url(#vgg)"></ellipse><path d="M106 40 118 46" stroke="#3a4a55" stroke-width="2.4" stroke-linecap="round"></path><path d="M10 46V18Q10 6 24 6H90Q104 6 106 20L108 40Q108 46 102 46H14Q10 46 10 46Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><rect x="18" y="14" width="26" height="12" rx="3" fill="url(#vgw)"></rect><rect x="74" y="14" width="22" height="12" rx="3" fill="url(#vgw)"></rect><rect x="52" y="14" width="12" height="28" rx="2" fill="#dfe6ea" stroke="#9fb0ba" stroke-width=".6"></rect><path d="M12 34H50M66 34H106" stroke="#ac812e" stroke-width="1.6"></path><circle cx="60" cy="48" r="8" fill="url(#vgt)"></circle></symbol></defs></svg>`;
document.body.insertAdjacentHTML('afterbegin', VSVG);
const VN = { coche: 'Coche', suv: 'SUV', furgoneta: 'Furgoneta', camper: 'Camper', autocaravana: 'Autocaravana', caravana: 'Caravana' };
const VK = s => { s = String(s || '').toLowerCase(); return /autocarav|perfilad|capuchin|integral/.test(s) ? 'autocaravana' : /camper/.test(s) ? 'camper' : /carava/.test(s) ? 'caravana' : /suv|grande/.test(s) ? 'suv' : /furgo/.test(s) ? 'furgoneta' : /coche|turismo/.test(s) ? 'coche' : ''; };
/* v4.27 · Fotos reales de los vehículos (si la foto existe se usa; si no, el dibujo de siempre) */
const VFOTOS = new Set(['mini-camper', 'camper-mediana', 'gran-camper', 'caravana-pequena', 'caravana-grande', 'perfilada', 'capuchina', 'integral', 'coche-pequeno', 'coche-mediano', 'suv', 'furgoneta']);   // se rellena al subir el banco de imágenes
const VFILE = { camper: 'camper-mediana', autocaravana: 'perfilada', caravana: 'caravana-pequena', coche: 'coche-mediano', suv: 'suv', furgoneta: 'furgoneta' };
const VAUTO = ['mini-camper', 'camper-mediana', 'gran-camper', 'caravana-pequena', 'caravana-grande', 'perfilada', 'capuchina', 'integral'], VCOCHE = ['coche-pequeno', 'coche-mediano', 'suv'];
const vFile = (k, f) => f || VFILE[k] || 'perfilada';
const VFK = s => { s = String(s || '').toLowerCase(); return /integral/.test(s) ? 'integral' : /capuchin/.test(s) ? 'capuchina' : /perfilad/.test(s) ? 'perfilada' : /mini\s*camper/.test(s) ? 'mini-camper' : /gran\s*camper/.test(s) ? 'gran-camper' : /caravana grande/.test(s) ? 'caravana-grande' : /coche peque/.test(s) ? 'coche-pequeno' : ''; };
const vehT = (t, cls) => veh(VK(t) || 'autocaravana', cls, VFK(t) || undefined);
const veh = (k, cls, f) => { const file = vFile(k, f); if (VFOTOS.has(file)) return '<img class="veh vph ' + (cls || '') + '" src="img/veh/' + file + '.webp" alt="' + (VN[k] || 'Vehículo') + '" loading="lazy" decoding="async">'; return '<svg class="veh ' + (cls || '') + '" viewBox="0 0 120 64" role="img" aria-label="' + (VN[k] || 'Vehículo') + '"><use href="#v-' + (VN[k] ? k : 'autocaravana') + '"></use></svg>'; };
const IC = { home: '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>', doc: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', hand: '<path d="M7 11V6a2 2 0 0 1 4 0v4M11 9V4a2 2 0 0 1 4 0v6M15 8a2 2 0 0 1 4 0v6a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-3-5a2 2 0 0 1 3-2l2 2"/>', ticket: '<path d="M3 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H3z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', arrow: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>' };
const ico = (n, s, c) => '<svg viewBox="0 0 24 24" width="' + (s || 22) + '" height="' + (s || 22) + '" fill="none" stroke="' + (c || 'currentColor') + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
const VTILES = ['coche', 'suv', 'furgoneta', 'camper', 'autocaravana', 'caravana'];
const vtiles = () => '<div class="vgrid">' + VTILES.map(k => '<button class="vt" data-vq="' + k + '">' + veh(k) + '<span>' + VN[k] + '</span></button>').join('') + '</div>';
function bindTiles() {
  $$('[data-vq]').forEach(b => b.onclick = () => {
    const k = b.dataset.vq;
    if (k === 'furgoneta') return go('info=Furgoneta');
    const q = defQ();
    if (k === 'coche' || k === 'suv') { q.tipo = 'coche'; q.cv = k === 'suv' ? 2 : 1; } else q.v = k === 'camper' ? 1 : k === 'caravana' ? 3 : 5;
    S.q = q; LS.set('q', q); go('presupuesto');
  });
}
const vrow = (k, title, sub, right, href, attrs) => '<' + (href ? 'a href="' + esc(href) + '"' : 'div') + ' class="vrow" ' + (attrs || '') + '><span class="vth">' + veh(k) + '</span><div class="g"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>' + (right ? '<div class="r">' + right + '</div>' : '') + '</' + (href ? 'a' : 'div') + '>';
const fdate = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00Z' : d) : null;
const fshort = d => { const x = fdate(d); return x ? x.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; };
let DOCF = 'todo';

/* ---------------- Tarifas (mismas que el servidor) ---------------- */
const RATES = [[149,199,349,49,89],[159,219,379,59,109],[179,249,429,69,129],[169,229,399,69,129],[189,269,449,89,159],[189,269,449,89,159],[209,289,479,99,179],[219,309,509,109,189]];
const NAMES = ['Mini camper','Camper mediana','Gran camper','Caravana pequeña','Caravana grande','Autocaravana perfilada','Autocaravana capuchina','Autocaravana integral'];
const CARS = [['Turismo pequeño',[42.35,72.60,90.75,121.00]],['Turismo mediano',[54.45,90.75,108.90,145.20]],['Turismo grande / SUV',[66.55,108.90,133.10,175.45]]];
const CSRV = [['Interior básico','Aspirado, salpicadero, plásticos interiores y cristales'],['Interior + exterior básico','Lo anterior y lavado exterior a presión con secado'],['Interior intensivo','Interior a fondo con detalle: movemos y abatimos asientos (sin desmontarlos)'],['Intensivo + exterior básico','Interior intensivo y lavado exterior']];
const CEXT = [['tap','Tapicería completa',96.80],['mal','Maletero profundo',24.20],['pel','Eliminación de pelos',30.25]];
const MIN_BIEN = 150;
const BONOS = { Escapadas: 7, Temporadas: 10, 'Siempre a punto': 12 };
const BCOMPO = { estandar: { Escapadas: [[1, 2]], Temporadas: [[1, 4]], 'Siempre a punto': [[1, 2], [0, 4]] }, intensiva: { Escapadas: [[2, 2]], Temporadas: [[2, 2], [1, 2]], 'Siempre a punto': [[2, 2], [0, 4]] } };
const BSRV = ['Mantenimiento de interior', 'Limpieza estándar de interior', 'Limpieza intensiva de interior'];
const BQ = { tipo: 'auto', v: 5, cv: 1, a: 0, base: 'estandar', bono: 'Temporadas' };
const BCOMPO_C = { estandar: { Escapadas: [[1, 2]], Temporadas: [[1, 4]], 'Siempre a punto': [[1, 2], [0, 4]] }, intensiva: { Escapadas: [[3, 2]], Temporadas: [[3, 2], [1, 2]], 'Siempre a punto': [[3, 2], [0, 4]] } };
function bonoCalcC(cv, base, bono) {
  const car = CARS[cv][1]; let bruto = 0;
  const comp = BCOMPO_C[base][bono].map(c => { bruto += car[c[0]] * c[1]; return { n: c[1], srv: CSRV[c[0]][0] }; });
  bruto = Math.round(bruto * 100) / 100;
  return { comp: comp, visitas: comp.reduce((t, c) => t + c.n, 0), bruto: bruto, pct: BONOS[bono], total: Math.round(bruto * (1 - BONOS[bono] / 100) * 100) / 100 };
}
const bcalc = k => BQ.tipo === 'coche' ? bonoCalcC(BQ.cv, BQ.base, k) : bonoCalc(BQ.v, BQ.a, BQ.base, k);
function bonoCalc(v, a, base, bono) {
  const r = RATES[v]; let bruto = 0;
  const comp = BCOMPO[base][bono].map(c => { const u = Math.round(r[c[0]] * (c[0] ? 1 + a / 100 : 1) * 100) / 100; bruto += u * c[1]; return { n: c[1], srv: BSRV[c[0]] }; });
  bruto = Math.round(bruto * 100) / 100;
  return { comp: comp, visitas: comp.reduce((t, c) => t + c.n, 0), bruto: bruto, pct: BONOS[bono], total: Math.round(bruto * (1 - BONOS[bono] / 100) * 100) / 100 };
}
const XT = [['oz', 'Ozono', 'Elimina olores (tabaco, humedad, mascotas). Ya va incluido en la intensiva.', 49], ['pl', 'Recuperación e hidratación de plásticos', 'Devuelve el color a los plásticos exteriores castigados por el sol.', 59], ['fr', 'Frigorífico con exceso de suciedad', 'Solo si hay grasa acumulada, el congelador huele mal o la nevera se puede desmontar (caravanas). La limpieza normal ya va incluida.', 24.20]];
const XTP = { oz: 49, pl: 59, fr: 24.20, 49: 49, 59: 59, 39: 24.20 };
const OTHER = ['Furgoneta','Cabeza tractora','Camión','Autobús'];

function habitual() { return !!(S.token && S.cuenta && S.cuenta.bienvenida === false); }
function defQ() { return { tipo: 'auto', v: 5, a: 0, st: 0, s: 1, ex: 0, seat: 0, bed: 0, xt: [], w: 2, rec: false, sm: false, cv: 1, cs: 1, seats: 0, cx: [] }; }
function calc(q) {
  let t = 0;
  if (q.tipo === 'coche') {
    t = CARS[q.cv][1][q.cs] + (q.cx.indexOf('tap') >= 0 ? 0 : q.seats * 24.20) + CEXT.reduce((s, x) => s + (q.cx.indexOf(x[0]) >= 0 ? x[2] : 0), 0);
  } else {
    const r = RATES[q.v], inten = q.s === 2;
    t = r[q.s] * (q.s ? 1 + q.a / 100 : 1) + (q.ex ? r[q.ex + 2] : 0) + (inten ? 0 : q.seat) + q.bed + q.xt.reduce((s, k) => s + (inten && (k === 'oz' || k === 49) ? 0 : XTP[k] || 0), 0);
    if (q.w === 1) t *= 1.1;   // el camping (w 3) va sin recargo
  }
  t = Math.round(t * 100) / 100;
  const acc = !!S.token, bien = (!acc || (S.cuenta && S.cuenta.bienvenida)) && t >= MIN_BIEN;
  const brisa = q.ck ? (t >= 300 ? 10 : t >= 150 ? 5 : 0) : 0;
  const pct = Math.max(acc && bien ? 10 : 0, brisa);   // v4.37: «en San Martín» ya no descuenta          // sin cuenta, el 10 % solo se enseña como ventaja
  return { bruto: t, pct: pct, brisa: brisa && brisa >= pct ? brisa : 0, desc: Math.round(t * pct) / 100, bien: bien, conCuenta: !acc && bien && brisa < 10 ? Math.round(t * 90) / 100 : 0 };
}
function selOf(q) {
  const cp = q.w === 3 ? { parc: String(q.parc || '').trim(), campOk: !!q.campOk, sede: (SEDE && SEDE.codigo) || q.sede || '' } : {};
  if (q.tipo === 'coche') return Object.assign({ tipo: 'coche', v: q.cv, s: q.cs, seats: q.cx.indexOf('tap') >= 0 ? 0 : q.seats, ex: q.cx.slice(), w: q.w, rec: q.w === 2 && q.rec, sm: false, enSM: q.w !== 3 && !!q.sm, ck: q.ck }, cp);
  return Object.assign({ tipo: 'auto', v: q.v, a: q.a, st: q.st, s: q.s, ex: q.ex, seat: q.s === 2 ? 0 : q.seat, bed: q.bed, xt: q.xt.map(k => ({ 49: 'oz', 59: 'pl', 39: 'fr' }[k] || k)).filter(k => !(q.s === 2 && k === 'oz')), w: q.w, rec: q.w === 2 && q.rec, sm: false, enSM: q.w !== 3 && !!q.sm, ck: q.ck }, cp);
}

/* ---------------- v4.12 · PDF al momento y área más viva ---------------- */
async function dlPdf(action, data) {
  toast('Preparando tu PDF…');
  try { const x = await api(action, data); const a = document.createElement('a'); a.href = x.data; a.download = x.name; document.body.appendChild(a); a.click(); a.remove(); toast('PDF descargado'); }
  catch (e) { toast(/desconocida/i.test(e.message) ? 'El PDF estará disponible muy pronto.' : e.message, true); }
}
async function cExtraLoad() {
  let x; try { x = S.cx || (S.cx = await api('cExtra', {})); } catch (e) { return; }
  const b = $('#cxa'); if (!b) return;
  let h = '';
  if (x.toca) h += '<a class="promo" href="#nuevo" style="text-decoration:none;display:block;background:linear-gradient(135deg,#102d48,#1d4a6e)"><h3>' + (x.toca.dias <= 0 ? '¡Ya le toca una limpieza!' : 'Te toca limpieza en unos ' + x.toca.dias + ' días') + '</h3><p style="color:#fff;opacity:.9">Tu última fue el ' + new Date(x.toca.ultima + 'T12:00:00Z').toLocaleDateString('es-ES') + '. Pide ahora y elige el día que mejor te venga.</p><span class="btn sm ghost">Pedir presupuesto ›</span></a>';
  if (x.ad) h += '<div class="card adw"><b style="color:var(--navy)">Así quedó tu ' + esc((x.ad.vehiculo || 'vehículo').split(' · ')[0].toLowerCase()) + '</b><div class="small muted">' + esc(x.ad.tipo) + ' · ' + new Date(x.ad.fecha + 'T12:00:00Z').toLocaleDateString('es-ES') + '</div>' +
    '<div class="ad" id="adc"><img src="' + x.ad.despues + '" alt="Después"><div class="adb" id="adb"><img src="' + x.ad.antes + '" alt="Antes"></div><span class="adl">Antes</span><span class="adr">Después</span><i class="adh" id="adh"></i></div><input type="range" min="0" max="100" value="50" id="adr" aria-label="Comparar antes y después" class="adrng"></div>';
  b.innerHTML = h;
  const r = $('#adr'); if (r) { const f = () => { $('#adb img').style.width = $('#adc').offsetWidth + 'px'; $('#adb').style.width = r.value + '%'; $('#adh').style.left = r.value + '%'; }; r.oninput = f; f(); }
}

/* ---------------- v4.13 · Reserva online con huecos y señal del 50 % ---------------- */
const FDL = d => new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
function resCard(s) {
  const R = s.res; if (!R || !R.activa || /^Bono /.test(s.resumen || '')) return '';
  if (['Hecha', 'Rechazada', 'Cancelada'].indexOf(s.estado) >= 0) return '';
  const r = R.reserva, P = R.pago || {};
  const pagoHtml = '<div class="lines" style="margin-top:8px">' + (P.bizum ? '<div><span>Bizum</span><b>' + esc(P.bizum) + '</b></div>' : '') + (P.iban ? '<div><span>Transferencia</span><b style="font-size:12.5px">' + esc(P.iban) + '</b></div>' : '') + '<div style="border:0"><span>Concepto</span><b>' + esc(s.numero) + '</b></div></div>';
  if (r && !r.pagada) return '<div class="card rsv w"><small class="rk">DÍA GUARDADO · FALTA LA SEÑAL</small><b class="rd">' + esc(FDL(r.dia)) + ' · ' + esc(r.hora) + '</b><span class="small muted">Unas ' + esc(String(r.horas).replace('.', ',')) + ' h de trabajo</span>' +
    '<p class="small" style="margin:10px 0 0">Para confirmarlo, envía la <b>señal del 50 %: ' + eur(R.senal) + '</b>' + (r.hasta ? ' antes del <b>' + new Date(r.hasta).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</b>' : '') + '. El otro 50 % (' + eur(R.resto) + ') al terminar.</p>' + pagoHtml +
    (r.avisada ? '<p class="note" style="margin-top:8px">Nos has avisado del pago: lo comprobamos y te confirmamos la cita con su factura.</p>' : '<button class="btn wide" id="rpay" style="margin-top:10px">Ya he enviado la señal</button>') +
    (R.puedeCambiar ? '<button class="btn sm ghost" id="rchg" style="margin-top:8px">Cambiar de día</button>' : '') + '</div>';
  if (r && r.pagada) return '<div class="card rsv ok"><small class="rk">✓ RESERVA CONFIRMADA</small><b class="rd">' + esc(FDL(r.dia)) + ' · ' + esc(r.hora) + '</b><span class="small muted">' + esc(s.lugar || '') + '</span>' +
    '<div class="lines" style="margin-top:8px"><div><span>Señal pagada' + (R.factura ? ' · factura ' + esc(R.factura) : '') + '</span><b>' + eur(R.senal) + '</b></div><div style="border:0"><span>A pagar al terminar</span><b>' + eur(R.resto) + '</b></div></div>' +
    (R.puedeCambiar ? '<div class="grid2" style="margin-top:8px"><button class="btn sm ghost" id="rchg">Cambiar de día</button><button class="btn sm ghost" id="rcan">Anular reserva</button></div>' : (R.menos24 ? '<p class="note" style="margin-top:8px">Falta menos de un día: para cualquier cambio, llámanos al <a href="tel:614065526">614 065 526</a>.</p>' : '')) + '</div>';
  return '<div class="card rsv"><small class="rk">RESERVA ONLINE</small><b class="rd">Elige tu día y hora</b><span class="small muted">Te enseñamos solo los huecos libres, según lo que dura tu servicio.</span><div id="rslots"><button class="btn wide" id="rsee" style="margin-top:10px">Ver días libres</button></div></div>';
}
function resBind(s, t) {
  const R = s.res; if (!R) return;
  let pick = null, H = null;
const otroDia = () => '<div class="small muted" style="margin-top:12px;line-height:1.45">¿Necesitas un día que no sale (festivo o algo urgente)? <a href="#" id="rotro">Pregúntanos aquí</a> o por <a href="https://wa.me/34614065526?text=' + encodeURIComponent('Hola, sobre mi presupuesto: ¿podría ser otro día? Me vendría bien el ') + '" target="_blank" rel="noopener">WhatsApp</a> y lo miramos.</div>';
  const otroGo = () => { const o = $('#rotro'); if (o) o.onclick = e => { e.preventDefault(); const x = $('#txt'); if (x) { x.value = 'Hola, ¿podría ser otro día? Me vendría bien el '; x.scrollIntoView({ behavior: 'smooth', block: 'center' }); x.focus(); } else window.open('https://wa.me/34614065526', '_blank'); }; };
  const slots = async () => {
    const box = $('#rslots'); if (!box) return;
    box.innerHTML = '<div class="spin" style="margin:14px auto"></div>';
    try { H = await api('pSlots', { t: t }); } catch (e) { box.innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; return; }
    if (!H.dias.length) { box.innerHTML = '<p class="small muted" style="margin-top:10px">Ahora mismo no hay huecos en las próximas semanas. Escríbenos por WhatsApp al 614 065 526 y lo buscamos contigo.</p>' + otroDia(); otroGo(); return; }
    pick = { dia: H.dias[0].dia, hora: '' }; draw();
  };
  const draw = () => {
    const box = $('#rslots'), d = H.dias.find(x => x.dia === pick.dia) || H.dias[0];
    box.innerHTML = '<div class="rdays">' + H.dias.map(x => { const f = new Date(x.dia + 'T12:00:00Z'); return '<button type="button" data-rd="' + x.dia + '" class="' + (x.dia === pick.dia ? 'on' : '') + '"><small>' + f.toLocaleDateString('es-ES', { weekday: 'short', timeZone: 'UTC' }) + '</small><b>' + f.getUTCDate() + '</b><small>' + f.toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' }) + '</small></button>'; }).join('') + '</div>' +
      '<div class="small muted" style="margin:10px 0 6px">Hora de inicio · unas ' + String(H.horas).replace('.', ',') + ' h de trabajo</div><div class="chips">' + d.horas.map(h => '<button class="chip' + (pick.hora === h ? ' on' : '') + '" data-rh="' + h + '">' + h + '</button>').join('') + '</div>' +
      (pick.hora ? '<div class="note" style="margin-top:10px"><b>' + esc(FDL(pick.dia)) + ' a las ' + pick.hora + '</b><br>• Te guardamos el hueco <b>24 h</b> hasta recibir la señal del <b>50 % (' + eur(H.res.senal) + ')</b>.<br>• El otro 50 % (' + eur(H.res.resto) + ') lo pagas al terminar.<br>• Puedes cambiar o anular hasta 24 h antes. Después, solo por teléfono.</div>' +
        '<label class="small" style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><input type="checkbox" id="racc"> Acepto estas condiciones de reserva</label><button class="btn wide" id="rgo" style="margin-top:10px">Reservar este hueco</button>' : '');
    box.insertAdjacentHTML('beforeend', otroDia()); otroGo();
    $$('[data-rd]').forEach(b => b.onclick = () => { pick = { dia: b.dataset.rd, hora: '' }; draw(); });
    $$('[data-rh]').forEach(b => b.onclick = () => { pick.hora = b.dataset.rh; draw(); const g = $('#rgo'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    const g = $('#rgo'); if (g) g.onclick = async () => { if (!$('#racc').checked) return toast('Marca que aceptas las condiciones.', true); busy(g, true); try { await api('pReservar', { t: t, dia: pick.dia, hora: pick.hora, acepto: true }); toast('¡Hueco guardado! Ahora la señal.'); S.me = null; viewSol(t); } catch (e) { busy(g, false); toast(e.message, true); if (/ocuparse/.test(e.message)) slots(); } };
  };
  const see = $('#rsee'); if (see) see.onclick = slots;
  const chg = $('#rchg'); if (chg) chg.onclick = () => { const c = document.querySelector('.rsv'); c.insertAdjacentHTML('beforeend', '<div id="rslots"></div>'); chg.remove(); slots(); };
  const pay = $('#rpay'); if (pay) pay.onclick = async () => { busy(pay, true); try { await api('pSenalAviso', { t: t, como: R.pago && R.pago.bizum ? 'Bizum o transferencia' : 'transferencia' }); toast('¡Gracias! Lo comprobamos enseguida.'); viewSol(t); } catch (e) { busy(pay, false); toast(e.message, true); } };
  const can = $('#rcan'); if (can) can.onclick = async () => { if (!confirm('¿Anular la reserva? La señal queda a cuenta para el día que elijas.')) return; busy(can, true); try { await api('pResCancelar', { t: t }); toast('Reserva anulada'); S.me = null; viewSol(t); } catch (e) { busy(can, false); toast(e.message, true); } };
}

/* ---------------- v4.14 · Área más moderna: avatar, menú con Aurora, «Todo a mano», invita y gana, instalar ---------------- */
Object.assign(IC, {
  bfly: '<path d="M12 7v12M12 9C9 4 4 4 4 8c0 3 4 4 8 3M12 9c3-5 8-5 8-1 0 3-4 4-8 3M12 13c-3 1-6 3-5 6 1 2 4 0 5-4M12 13c3 1 6 3 5 6-1 2-4 0-5-4"/>',
  gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
  wa: '<path d="M4 20l1.3-3.8A8 8 0 1 1 8 19z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8 15.8 6.2M8.2 13.2l7.6 4.6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>'
});
const AVS = {
  ini: ['linear-gradient(135deg,#1d4a6e,#102d48)', null], bfly: ['radial-gradient(circle at 30% 25%,#e2b964,#ac812e 70%)', 'bfly'],
  camper: ['linear-gradient(135deg,#dff1e8,#9fd6bd)', 'v:camper'], autocaravana: ['linear-gradient(135deg,#e6eef6,#b6c9db)', 'v:autocaravana'],
  caravana: ['linear-gradient(135deg,#f6ecd9,#e3c68e)', 'v:caravana'], coche: ['linear-gradient(135deg,#e9e4f6,#bfb2e6)', 'v:coche'],
  monte: ['linear-gradient(135deg,#dbeefc,#8cc4ea)', 'e:⛰️'], sol: ['linear-gradient(135deg,#fff1d6,#ffcf7a)', 'e:☀️']
};
function avInner(k, nombre, s) {
  const a = AVS[k] || AVS.ini, x = a[1];
  if (!x) { const p = String(nombre || '?').trim().split(/\s+/); return '<span style="font-size:' + Math.round(s * .38) + 'px;font-weight:800;color:#fff;letter-spacing:.5px">' + esc(((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase()) + '</span>'; }
  if (x === 'bfly') return ico('bfly', Math.round(s * .5), '#fff');
  if (x.indexOf('v:') === 0) return '<svg viewBox="0 0 120 64" width="' + Math.round(s * .82) + '" height="' + Math.round(s * .45) + '" aria-hidden="true"><use href="#v-' + x.slice(2) + '"/></svg>';
  return '<span style="font-size:' + Math.round(s * .45) + 'px">' + x.slice(2) + '</span>';
}
function avHtml(c, s, k) { c = c || {}; k = k || c.avatar || 'ini'; return '<span class="av" style="width:' + s + 'px;height:' + s + 'px;background:' + (AVS[k] || AVS.ini)[0] + '">' + avInner(k, c.nombre, s) + '</span>'; }
function navHtml(TABS, tab) {
  const b = t => '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + ico(t[2], 22) + '<span>' + t[1] + '</span></button>';
  return TABS.slice(0, 2).map(b).join('') + '<a class="bcen" href="#asis" aria-label="Pregunta a Aurora"><span>' + ico('bfly', 30, '#fff') + '</span><b>Aurora</b></a>' + TABS.slice(2).map(b).join('');
}
/* v4.43 · Saludo: en cuentas de empresa o colaborador, la persona de contacto (o el nombre completo de la empresa) */
function saludo(me) {
  const emp = me.esEmpresa || me.cuenta.tipo === 'empresa' || me.cuenta.tipo === 'colaborador';
  if (!emp) return 'Hola, ' + String(me.cuenta.nombre || '').split(' ')[0];
  return 'Hola, ' + (me.contacto ? me.contacto.split(' ')[0] : (me.empresa || me.cuenta.nombre));
}
function subArea(me) { const e = me.empresa || ''; return S.preview ? 'Vista de dirección' + (e ? ' · ' + e : ' · solo lectura') : (e || 'Mi área'); }
function todoAMano(me) {
  const res = me.solicitudes.find(x => ['Recibida', 'Presupuesto revisado', 'Aceptada', 'Programada'].indexOf(x.estado) >= 0 && !x.bono);
  const saldo = (me.monedero || []).filter(m => m.tipo === 'regalo').reduce((t, m) => t + (Number(m.saldo) || 0), 0);
  const A = [['spark', 'Presupuesto', 'en 1 minuto', '#nuevo', 'g'], ['cal', 'Reservar', res ? 'tu día y hora' : 'pide primero', res ? '#s=' + res.t : '#nuevo', 'b'], ['doc', 'Documentos', 'facturas y PDF', '#area', 'p', 'docs'], ].concat(me.esEmpresa ? (me.cuenta.colab ? [['hand', 'Colaborador', 'tu panel y accesos', '#area', 'o', 'colab']] : []) : [['gift', 'Invita y gana', '10 € por amigo', '#area', 'o', 'monedero']]).concat([['phone', 'Instalar app', 'en tu móvil', '#instalar', 'b'], ['wa', 'Hablar', 'Aurora o Enrique', '#asis', 'g']]);
  return '<section class="tam"><h2>Todo a mano</h2><div class="tamg">' + A.map(a => '<a class="tama" href="' + a[3] + '"' + (a[5] ? ' data-gotab="' + a[5] + '"' : '') + '><span class="ti ' + a[4] + '">' + ico(a[0], 20) + '</span><b>' + a[1] + '</b><small>' + a[2] + '</small></a>').join('') + '</div></section>' + (me.esEmpresa ? '' :
    '<a class="wstrip" href="#area" data-gotab="monedero"><span class="wi">' + ico('wallet', 24, '#fff') + '</span><div><small>TU MONEDERO</small><b>' + eur(saldo) + '</b></div><span class="wl">Invitar y ganar ›</span></a>');
}
function invitaHtml(x) {
  if (x.colab) return '<div class="card"><b style="color:var(--navy)">Eres colaborador 🤝</b><p class="small muted" style="margin:4px 0 0">Comparte tu enlace de colaborador (pestaña Colaborador): cobras tu comisión en dinero.</p></div>';
  const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=8&color=102d48&data=' + encodeURIComponent(x.enlace);
  return '<section class="invh"><small>INVITA Y GANA</small><h2>' + x.premio + ' € para ti por cada amigo que contrate</h2><p>Cuando haga su primera limpieza desde ' + x.minimo + ' € (IVA incluido). Y tu amigo, un 10 % en su primer servicio.</p>' +
    '<div class="invq"><img src="' + qr + '" alt="Tu código QR para invitar" width="150" height="150"><div class="invb"><a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Te recomiendo Efecto Mariposa para limpiar tu autocaravana o tu coche 🦋 Pide tu presupuesto en 1 minuto con mi enlace y tienes un 10 % en tu primera limpieza: ' + x.enlace) + '">' + ico('wa', 17) + ' WhatsApp</a><button class="btn sm glass" data-invcp="1">' + ico('copy', 17) + ' Copiar enlace</button>' + (navigator.share ? '<button class="btn sm glass" data-invsh="1">' + ico('share', 17) + ' Compartir</button>' : '') + '</div></div><p class="code">Tu código: <b>' + esc(x.codigo) + '</b></p></section>' +
    '<div class="card"><div class="isteps"><div><span>1</span><p><b>Comparte</b> tu QR o tu enlace.</p></div><div><span>2</span><p><b>Tu amigo pide</b> su presupuesto desde ahí.</p></div><div><span>3</span><p><b>Al terminar su primera limpieza</b> te llegan ' + x.premio + ' € al monedero con un mensaje de gracias.</p></div></div></div>' +
    '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="color:var(--navy)">Ganado invitando</b><b style="font-size:22px;color:var(--navy)">' + eur(x.saldo) + '</b></div>' +
    (x.historial.length ? x.historial.map(h => '<div class="ihist"><span>🦋</span><p>' + esc(h.texto) + '</p><b>+' + eur(h.imp) + '</b></div>').join('') : '<p class="small muted" style="margin:6px 0 0">Aún no hay premios. ¡Comparte tu enlace!</p>') +
    (x.pendientes.length ? '<p class="small muted" style="margin:8px 0 0">En camino: ' + x.pendientes.map(p => esc(p.nombre)).join(', ') + '.</p>' : '') +
    (x.vale ? '<p class="small muted" style="margin:8px 0 0">Se descuenta en tu próxima limpieza con el código <b>' + esc(x.vale) + '</b>. ¿Prefieres cobrarlo en dinero? <a href="#colabora">Hazte colaborador</a>.</p>' : '') + '</div>';
}
function perfilTop(me) {
  const k = me.cuenta.avatar || 'ini';
  return '<section class="ptop">' + avHtml(me.cuenta, 84) + '<b>' + esc(me.cuenta.nombre) + '</b><div class="roles"><span class="rc">Cliente</span>' + (me.cuenta.colab ? '<span class="rk">Colaborador</span>' : '<span class="rk">Invita y gana</span>') + '</div></section>' +
    '<div class="card"><b style="color:var(--navy)">Elige tu imagen</b><div class="avg">' + Object.keys(AVS).map(a => '<button type="button" data-av="' + a + '" class="' + (a === k ? 'on' : '') + '" aria-label="Imagen ' + a + '">' + avHtml(me.cuenta, 58, a) + '</button>').join('') + '</div></div>' +
    '<a class="card plink" href="#instalar">' + ico('phone', 22) + '<div><b>Instalar la app</b><span>Tenla en tu pantalla como cualquier app</span></div>' + ico('arrow', 16) + '</a>';
}
function areaBind(me, tab) {
  $$('[data-av]').forEach(b => b.onclick = async () => { const k = b.dataset.av; try { const r = await api('cSave', { avatar: k === 'ini' ? '' : k }); S.cuenta = Object.assign({}, S.cuenta, { avatar: k === 'ini' ? '' : k }); LS.set('cuenta', S.cuenta); S.me.cuenta.avatar = S.cuenta.avatar; void r; viewArea('cuenta', true); } catch (e) { toast(e.message, true); } });
  if (tab === 'monedero' && $('#invx')) (async () => {
    try { S.inv = await api('cInvita', {}); } catch (e) { return; }
    const b = $('#invx'); if (!b) return; b.innerHTML = invitaHtml(S.inv);
    const cp = $('[data-invcp]'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(S.inv.enlace); toast('Enlace copiado'); } catch (e) { toast(S.inv.enlace); } };
    const sh = $('[data-invsh]'); if (sh) sh.onclick = () => navigator.share({ title: 'Efecto Mariposa', text: 'Pide tu presupuesto de limpieza con mi enlace y tienes un 10 % en tu primera limpieza 🦋', url: S.inv.enlace }).catch(() => {});
  })();
}
/* Instalar como app (PWA) */
let INSTALL_EVT = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
function viewInstalar() {
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua), and = /android/i.test(ua);
  const sa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let dev = LS.get('instDev', ios ? 'ios' : and ? 'and' : 'pc');
  const draw = () => {
    const crios = /CriOS/i.test(ua), inapp = /FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(ua);
    const P = { ios: ['iPhone o iPad', inapp ? [['Estás dentro de otra app (WhatsApp, Instagram…). Pulsa los <b>tres puntos ⋯</b> o el icono de la brújula y elige <b>Abrir en Safari</b>.'], ['En Safari, pulsa <b>Compartir</b> (el cuadrado con la flecha ⬆️).'], ['Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>. 🦋']] : crios ? [['Estás en <b>Chrome</b>: no hace falta descargar nada de la App Store.'], ['Pulsa el botón <b>Compartir</b> ⬆️, arriba a la derecha en la barra de la dirección.'], ['Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>. Si no te sale, abre esta misma página en <b>Safari</b> y hazlo desde ahí. 🦋']] : [['Abre esta página en <b>Safari</b>. No hay que descargar nada de la App Store.'], ['Pulsa el botón <b>Compartir</b> (el cuadrado con la flecha ⬆️).'], ['Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>. ¡Ya tienes la mariposa en tu móvil! 🦋']]],
      and: ['Android', [['Abre esta página en <b>Chrome</b>.'], ['Pulsa <b>Instalar</b> aquí abajo, o el menú ⋮ → <b>Instalar aplicación</b>.'], ['Confirma: aparece el icono en tu pantalla de inicio.']]],
      pc: ['Ordenador', [['Abre esta página en <b>Chrome</b> o <b>Edge</b>.'], ['Pulsa <b>Instalar</b> aquí abajo, o el icono de instalar en la barra de direcciones.'], ['Se abre en su propia ventana y la tienes en el escritorio.']]] };
    const p = P[dev];
    APP.innerHTML = top('Instalar la app', 'Tu área en 10 segundos', S.token ? 'area' : '') + '<div class="pad">' +
      '<section class="insh"><div class="ilogo"><img src="icons/icon-192.png" alt="Icono de la app"></div><div><small>TU APP EN 10 SEGUNDOS</small><h2>Tenla en tu pantalla, como cualquier app</h2></div><p>Sin descargar nada de ninguna tienda. Se abre al instante con tu sesión iniciada.</p></section>' +
      (sa ? '<p class="note">✓ Ya la estás usando como app. ¡Perfecto!</p>' : '') +
      '<div class="idev">' + [['ios', 'phone', 'iPhone'], ['and', 'phone', 'Android'], ['pc', 'monitor', 'Ordenador']].map(d => '<button type="button" data-dev="' + d[0] + '" class="' + (d[0] === dev ? 'on' : '') + '">' + ico(d[1], 22) + '<b>' + d[2] + '</b></button>').join('') + '</div>' +
      '<div class="card"><b style="color:var(--navy)">En tu ' + p[0] + '</b>' + p[1].map((x, i) => '<div class="istep"><span>' + (i + 1) + '</span><p>' + x[0] + '</p></div>').join('') +
      (dev !== 'ios' ? '<button class="btn wide" id="instb" style="margin-top:12px">' + ico('down', 18) + ' Instalar ahora</button>' : '') + '</div>' +
      (S.token && !(S.cuenta && (S.cuenta.tipo === 'empresa' || S.cuenta.tipo === 'colaborador' || S.cuenta.colab)) ? '<a class="card plink" href="#area" data-gotab2="monedero">' + ico('gift', 22) + '<div><b>Pásasela a alguien</b><span>Con tu QR: si contrata, ganas 10 €</span></div>' + ico('arrow', 16) + '</a>' : '') + '</div>';
    $$('[data-dev]').forEach(b => b.onclick = () => { dev = b.dataset.dev; LS.set('instDev', dev); draw(); });
    const ib = $('#instb'); if (ib) ib.onclick = async () => { if (INSTALL_EVT) { INSTALL_EVT.prompt(); try { await INSTALL_EVT.userChoice; } catch (e) {} INSTALL_EVT = null; toast('¡Listo! Búscala en tu pantalla.'); } else toast(dev === 'and' ? 'Usa el menú ⋮ de Chrome → Instalar aplicación.' : 'Usa el icono de instalar de la barra de direcciones.', true); };
    $$('[data-gotab2]').forEach(a => a.onclick = e => { e.preventDefault(); LS.set('tab', 'monedero'); go('area'); });
  };
  draw();
}

/* ---------------- Inicio ---------------- */
function viewHome() {
  APP.innerHTML = '<div class="hero"><div class="lg"><img src="' + LOGO + '" alt="Efecto Mariposa"></div><h1>Tu área de cliente</h1><p>Presupuesto al momento, seguimiento de tu vehículo y tus documentos siempre a mano.</p></div>' +
    '<div class="pad lift">' +
    '<div class="card"><h2 style="font-size:17px;color:var(--navy)">¿Qué necesita tu vehículo?</h2><p class="small muted" style="margin:3px 0 12px">Elige y te damos el precio en 1 minuto, sin crear cuenta.</p>' + vtiles() +
    '<div class="small muted" style="margin:12px 2px 6px">¿Otro vehículo?</div><div class="chips">' + OTHER.filter(n => n !== 'Furgoneta').map(n => '<a class="chip" style="text-decoration:none" href="#info=' + encodeURIComponent(n) + '">' + esc(n) + '</a>').join('') + '</div></div>' +
    (S.token ? '<a class="btn navy" href="#area">Ir a mi área</a>' : '<div class="grid2"><a class="btn ghost" href="#entrar">Entrar</a><a class="btn ghost" href="#registro">Crear cuenta</a></div><p class="note">Crea tu cuenta y llévate un <b>10 % en tu primer servicio</b> (desde 150 €).</p>') +
    '<a class="note info" style="text-decoration:none;display:block" href="./"><b>¿Empresa o flota?</b> Entra con tu PIN en el portal de empresas ›</a>' +
    '</div>';
  bindTiles();
}

/* ---------------- Presupuesto en 1 minuto ---------------- */
/* v4.36 · Precios claros */
const PORQUE = ['<b>Horas reales de trabajo:</b> unas 4 h el estándar y una jornada el intensivo.', '<b>Maquinaria profesional:</b> inyección-extracción, generador de ozono, hidrolimpiadora y generador eléctrico propio.', '<b>Productos para cada material:</b> tejidos, metacrilato, siliconas y juntas.', '<b>Todo documentado:</b> fotos de antes y después y parte de trabajo firmado.', '<b>Vamos nosotros:</b> no mueves el vehículo ni pierdes el día.'];
const PORQUE_HTML = '<details class="qi pq"><summary>¿Por qué este precio?</summary><ol>' + PORQUE.map(x => '<li>' + x + '</li>').join('') + '</ol></details>';
function viewQuote() {
  const q = S.q || (S.q = defQ());
  if (SEDE && q.campSet !== SEDE.codigo) { q.w = 3; q.campSet = SEDE.codigo; q.sede = SEDE.codigo; q.sm = false; }   // llega por el enlace o el QR de una sede
  if (!SEDE && q.w === 3) q.w = 2;
  if (q.w === 3) q.sm = false;
  const save = () => { LS.set('q', q); draw(); };
  function draw() {
    const auto = q.tipo !== 'coche', C = calc(q);
    const vk = auto ? (q.v <= 2 ? 'camper' : q.v <= 4 ? 'caravana' : 'autocaravana') : (q.cv === 2 ? 'suv' : 'coche');
    let h = '<div class="stage">' + veh(vk, 'big', auto ? VAUTO[q.v] : VCOCHE[q.cv]) + '<b>' + esc(auto ? NAMES[q.v] : CARS[q.cv][0]) + '</b><span>Marca lo que necesitas y verás el precio al momento</span></div>' + '<div class="seg"><button data-tipo="auto" class="' + (auto ? 'on' : '') + '">Autocaravana · camper · caravana</button><button data-tipo="coche" class="' + (!auto ? 'on' : '') + '">Coche</button></div>';
    const chip = (k, val, label, price, on, dis) => '<button class="chip' + (on ? ' on' : '') + '" data-k="' + k + '" data-val="' + esc(JSON.stringify(val)) + '"' + (dis ? ' disabled' : '') + '>' + esc(label) + (price ? '<i>' + esc(price) + '</i>' : '') + '</button>';
    const xopt = (val, title, sub, price, on, dis) => '<button class="opt chk' + (on ? ' on' : '') + '" data-k="xt" data-val="' + esc(JSON.stringify(val)) + '"' + (dis ? ' disabled' : '') + '><span class="dot">' + (on ? '✓' : '') + '</span><span class="t"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span><span class="p">' + esc(price) + '</span></button>';
    const opt = (k, val, title, sub, price, on, dis) => '<button class="opt' + (on ? ' on' : '') + '" data-k="' + k + '" data-val="' + esc(JSON.stringify(val)) + '"' + (dis ? ' disabled' : '') + '><span class="dot"></span><span class="t"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span><span class="p">' + esc(price || '') + '</span></button>';
    if (auto) {
      const r = RATES[q.v], inten = q.s === 2;
      h += '<div class="h">Tu vehículo</div><div class="chips">' + NAMES.map((n, i) => chip('v', i, n, '', q.v === i)).join('') + '</div>';
      h += '<div class="h">Antigüedad</div><div class="chips">' + [[0, 'Hasta 5 años'], [10, 'De 5 a 10'], [25, 'Más de 10']].map(x => chip('a', x[0], x[1], '', q.a === x[0])).join('') + '</div>';
      h += '<div class="h">¿Cómo está por dentro?<small>Sé sincero: lo comprobamos con tus fotos y así no hay sorpresas.</small></div><div class="chips">' + ['Habitual', 'Suciedad acumulada', 'Recuperación'].map((n, i) => chip('st', i, n, '', q.st === i)).join('') + '</div>';
      /* v4.36 · Precios claros: estándar primero, qué incluye cada nivel y su valor (los precios no cambian) */
      const fx = 1 + q.a / 100, pStd = r[1] * fx, pInt = r[2] * fx, sep = pStd + 129 + 49, dif = Math.round(Math.abs(pInt - sep) * 100) / 100, carav = q.v === 3 || q.v === 4;
      const qi = t => '<details class="qi"><summary>¿Qué incluye?</summary><p>' + esc(t) + '</p></details>';
      h += '<div class="h">Limpieza interior</div>' +
        opt('s', 1, 'Estándar · ★ El más pedido · unas 4 h', 'Salón, cocina, baño, dormitorio, suelos y cristales por dentro, y frigorífico.', eur(pStd), q.s === 1) +
        qi('Salón, cocina, baño, dormitorio, suelos y cristales por dentro, y frigorífico. Unas 4 h: la limpieza completa que necesita la mayoría.') +
        opt('s', 2, 'Intensivo · Puesta a punto · 7–8 h', 'Todo lo del estándar más a fondo, con tapicerías, ozono y desmontaje de asientos.', eur(pInt), q.s === 2) +
        qi('Una jornada (7–8 h): todo lo del estándar más a fondo, con tapicerías por inyección-extracción, ozono y desmontaje de asientos cuando es seguro. Para vehículos parados meses, con humedad u olores, o antes de venderlos.' + (carav ? ' En caravanas: se desmonta lo que se puede mover.' : '')) +
        '<p class="valor">Por separado: estándar + tapicería + ozono = <b>' + eur(sep) + '</b>. ' + (pInt > sep ? 'El intensivo, por solo <b>' + eur(dif) + '</b> más: todo a fondo durante una jornada completa y desmontaje de asientos incluido.' : 'Con el intensivo te ahorras <b>' + eur(dif) + '</b> y lo tienes todo a fondo, con desmontaje de asientos incluido.') + '</p>' +
        opt('s', 0, 'Mantenimiento · para clientes habituales', 'Tras la primera limpieza, máx. 60 días desde la última, vehículo en buen estado.', eur(r[0]), q.s === 0, !habitual() || q.st !== 0) +
        qi('Repaso de todo el interior entre limpiezas, con el vehículo en buen estado y un máximo de 60 días desde la última.');
      h += '<div class="h">Exterior<small>Se añade a tu limpieza interior</small></div>' + opt('ex', 0, 'Sin exterior', 'Solo interior', '', q.ex === 0) +
        opt('ex', 1, 'Exterior básico · unas 1 h', 'Lavado a presión de carrocería, cristales y llantas, y secado completo, techo incluido.', eur(r[3]), q.ex === 1) +
        opt('ex', 2, 'Exterior intensivo · 2–3 h', 'Lo del básico con detalle: mosquitos, chorretones, juntas, marcos y placas solares. Siempre limpieza, no reparación.', eur(r[4]), q.ex === 2);
      h += '<div class="h">Tapicerías' + (inten ? '<small>Incluidas en la intensiva</small>' : '') + '</div>' + (inten ? '' : '<div class="chips">' + [[0, 'Ninguna'], [39, 'Un asiento'], [69, 'Asientos de cabina'], [129, 'Cuatro plazas']].map(x => chip('seat', x[0], x[1], x[0] ? eur(x[0]) : '', q.seat === x[0])).join('') + '</div>');
      h += '<div class="h">Colchones</div><div class="chips">' + [[0, 'Ninguno'], [69, 'Individual'], [99, 'Doble']].map(x => chip('bed', x[0], x[1], x[0] ? eur(x[0]) : '', q.bed === x[0])).join('') + '</div>';
      h += '<div class="h">Extras<small>Solo si los necesitas. Cada uno te dice cuándo tiene sentido.</small></div>' +
        XT.map(x => { const inc = inten && x[0] === 'oz', on = q.xt.indexOf(x[0]) >= 0 || inc; return xopt(x[0], x[1], x[0] === 'pl' && q.a === 25 ? x[2] + ' Tu vehículo tiene más de 10 años: lo valoramos con tus fotos y, si no se puede recuperar, no te lo cobramos.' : x[2], inc ? 'Incluido' : eur(x[3]), on, inc); }).join('');
    } else {
      const car = CARS[q.cv], tap = q.cx.indexOf('tap') >= 0;
      h += '<div class="h">Tamaño del coche</div><div class="chips">' + CARS.map((c, i) => chip('cv', i, c[0], '', q.cv === i)).join('') + '</div>';
      h += '<div class="h">Servicio</div>' + CSRV.map((x, i) => opt('cs', i, x[0], x[1], eur(car[1][i]), q.cs === i)).join('');
      h += '<div class="h">Asientos textiles<small>' + (tap ? 'Incluidos en la tapicería completa' : '24,20 € por asiento') + '</small></div>' + (tap ? '' : '<div class="chips">' + [0, 1, 2, 3, 4, 5].map(n => chip('seats', n, n ? n + (n > 1 ? ' asientos' : ' asiento') : 'Ninguno', '', q.seats === n)).join('') + '</div>');
      h += '<div class="h">Extras</div><div class="chips">' + CEXT.map(x => chip('cx', x[0], (q.cx.indexOf(x[0]) >= 0 ? '✓ ' : '+ ') + x[1], eur(x[2]), q.cx.indexOf(x[0]) >= 0)).join('') + '</div>';
    }
    h += '<div class="h">¿Dónde lo hacemos?</div>' +
      (SEDE ? opt('w', 3, SEDE.nombre, (SEDE.nota || 'Lo hacemos en sus instalaciones.') + (SEDE.confirmar ? ' Solo para sus clientes.' : ''), 'Sin recargo', q.w === 3) +
        (q.w === 3 ? '<div class="camp">' + (SEDE.campo ? '<label class="f">' + esc(SEDE.campo) + '<input class="in" id="parc" maxlength="40" value="' + esc(q.parc || '') + '"></label>' : '') +
          (SEDE.confirmar ? '<p class="note warn" style="margin:8px 0 0">Solo hacemos servicios en ' + esc(SEDE.nombre) + ' a sus clientes. Confirmarán que eres cliente antes de que puedas reservar. Si no lo eres, elige otro lugar.</p>' +
          '<label class="ck" style="margin-top:8px"><input type="checkbox" id="campok"' + (q.campOk ? ' checked' : '') + '> <span>Acepto que pasemos mi nombre y primer apellido, mi ' + esc(SEDE.corto || 'referencia') + ', el tipo de vehículo y la fecha a ' + esc(SEDE.nombre) + ' para confirmarlo.</span></label>' : '') + '</div>' : '') : '') +
      opt('w', 2, 'En nuestra base · San Martín de la Vega', q.rec ? 'Te lo recogemos (a 10-15 min: Valdemoro, Pinto, Ciempozuelos…). Vuelves tú a por él.' : 'Nos lo traes tú, o pide que te lo recojamos.', q.w === 2 && q.rec ? 'Recogida gratis' : '', q.w === 2) +
      (q.w === 2 ? '<div class="chips">' + chip('rec', false, 'Lo llevo yo', '', !q.rec) + chip('rec', true, 'Recogedlo vosotros', '', q.rec) + '</div>' : '') +
      opt('w', 0, 'Recinto de Alcalá de Henares', 'Nos vemos en el recinto el día acordado', '', q.w === 0) +
      opt('w', 1, 'A domicilio', 'Casa, parcela o nave. Si no hay agua o luz, llevamos generador y depósito (puede llevar suplemento).', auto ? '+10 %' : 'Sin recargo', q.w === 1) +
      (q.w === 3 ? '' : '<div class="chips" style="margin-top:4px">' + chip('sm', !q.sm, (q.sm ? '✓ ' : '+ ') + 'Mi vehículo está en San Martín de la Vega', '', q.sm) + '</div>') +
      '<p class="note warn" style="margin-top:8px">¿Varias limpiezas al año? Con un <b>bono</b> ahorras hasta un 12 % (Escapadas, Temporadas, Siempre a punto). Pregúntanos al enviar.</p>' + (q.tipo === 'coche' ? '' : PORQUE_HTML);
    const dtxt = C.brisa ? 'Oferta especial de Aurora −' + C.brisa + ' % (enviándolo hoy)' : C.conCuenta ? 'Con tu cuenta (−10 % en el 1.er servicio)' : C.pct === 10 ? 'Bienvenida: −10 % en tu primer servicio' : 'Desde 150 €: −10 % al crear tu cuenta';
    const damt = C.conCuenta ? eur(C.conCuenta) : C.pct ? '−' + eur(C.desc) : '';
    APP.innerHTML = top('Tu presupuesto en 1 minuto', 'Paso 1 de 3 · sin cuenta', '') + '<div class="pad">' + h + '</div>' +
      '<div class="bar"><div class="in2"><div class="dsc' + (C.pct || C.conCuenta ? ' on' : '') + '"><span>' + esc(dtxt) + '</span><b>' + damt + '</b></div><div class="row"><div class="tot"><small>Total IVA incluido</small><b>' + eur(C.bruto - C.desc) + '</b></div><a class="btn" href="#datos" id="qgo">Continuar</a></div><div class="small muted" style="font-size:10.5px;margin-top:3px">Lo revisamos con tus fotos y te llamamos si algo no cuadra. <button type="button" class="pdfl" id="qpdf">Descargar en PDF</button></div></div></div>';
    $$('[data-tipo]').forEach(b => b.onclick = () => { q.tipo = b.dataset.tipo; save(); });
    $('#qpdf').onclick = () => dlPdf('pQuotePdf', { sel: selOf(q), device: device });
    if ($('#parc')) $('#parc').oninput = e => { q.parc = e.target.value.slice(0, 40); LS.set('q', q); };
    if ($('#campok')) $('#campok').onchange = e => { q.campOk = e.target.checked; LS.set('q', q); };
    $('#qgo').onclick = e => {
      if (q.w !== 3) return;
      if (!SEDE) return;
      if (SEDE.campo && !String(q.parc || '').trim()) { e.preventDefault(); toast('Escribe tu ' + SEDE.campo.replace(/^Nº/, 'nº') + '.', true); const i = $('#parc'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } return; }
      if (SEDE.confirmar && !q.campOk) { e.preventDefault(); toast('Marca que aceptas que pasemos tus datos a ' + SEDE.nombre + '.', true); }
    };
    $$('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k, val = JSON.parse(b.dataset.val);
      if (k === 'xt' || k === 'cx') { const a = q[k], i = a.indexOf(val); if (i >= 0) a.splice(i, 1); else a.push(val); if (k === 'cx' && val === 'tap') q.seats = 0; }
      else if (k === 'st') { q.st = val; if (val && q.s === 0) q.s = 1; }
      else if (k === 'w') { q.w = val; if (val !== 2) q.rec = false; if (val === 3) q.sm = false; }
      else q[k] = val;
      const y = window.scrollY; save(); window.scrollTo(0, y);
    });
  }
  draw();
}

/* ---------------- Datos de contacto ---------------- */
async function viewData() {
  const q = S.q; if (!q) return go('');
  if (S.token && !S.me) { try { S.me = await api('cMe', {}); } catch (e) {} }
  const vehs = S.token && S.me ? (S.me.vehiculos || []) : [];
  const C = calc(q), a = S.cuenta || {}, d = LS.get('datos', {});
  APP.innerHTML = top('Tus datos', 'Paso 2 de 3', 'presupuesto') + '<div class="pad">' +
    '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><span class="small muted">Tu presupuesto</span><b style="font-size:18px;color:var(--navy)">' + eur(C.bruto - C.desc) + '</b></div>' + (C.pct ? '<div class="small" style="color:var(--green);text-align:right">Incluye −' + C.pct + ' %</div>' : '') + (C.conCuenta ? '<div class="small" style="color:var(--green);text-align:right">Con tu cuenta: ' + eur(C.conCuenta) + ' (te la ofrecemos al enviar)</div>' : '') + '</div>' +
    '<div class="card" style="display:flex;flex-direction:column;gap:10px">' +
    '<label class="f">Nombre y apellidos<input class="in" id="nombre" autocomplete="name" value="' + esc(a.nombre || d.nombre || '') + '"></label>' +
    '<label class="f">Teléfono<input class="in" id="tel" type="tel" autocomplete="tel" value="' + esc(a.telefono || d.telefono || '') + '"></label>' +
    '<label class="f">Correo · ahí te llega tu enlace<input class="in" id="email" type="email" autocomplete="email" value="' + esc(a.email || d.email || '') + '"' + (a.email ? ' readonly' : '') + '></label>' +
    '<label class="f">Municipio<input class="in" id="muni" value="' + esc(d.municipio || '') + '" placeholder="San Martín de la Vega"></label>' +
    (vehs.length ? '<label class="f">¿Para qué vehículo?<select class="in" id="vsel"><option value="">Otro vehículo</option>' + vehs.map(v => '<option value="' + esc(v.id) + '">' + esc([v.tipo, v.modelo, v.matricula].filter(Boolean).join(' · ')) + '</option>').join('') + '</select></label>' : '') +
    '<div id="vnew"><label class="f">Marca y modelo (opcional)<input class="in" id="modelo" placeholder="Adria Coral 670"></label>' +
    '<label class="f">Matrícula (opcional)<input class="in" id="vmat" placeholder="1234 ABC" style="text-transform:uppercase"></label><p class="small muted" style="margin-top:-4px">Si la pones, tu presupuesto, fotos y servicio quedan unidos a tu vehículo.</p></div>' +
    '<label class="f">¿Tienes un vale regalo? (opcional)<div style="display:flex;gap:8px;margin-top:5px"><input class="in" id="vale" placeholder="EM-XXXX-XXXX" style="margin:0;text-transform:uppercase" value="' + esc(LS.get('vale', '')) + '"><button type="button" class="btn sm ghost" id="valeb">Comprobar</button></div></label><div id="valei" class="small" style="color:var(--green)"></div>' +
    (S.token ? '' : conocioSel()) +
    '<label class="f">¿Algo que debamos saber?<textarea class="in" id="notas" placeholder="Manchas, olor a humedad, pelo de perro…"></textarea></label>' +
    '<label class="ck"><input type="checkbox" id="priv"> <span>He leído y acepto la política de privacidad. Usamos tus datos solo para gestionar tu presupuesto y tus servicios.</span></label>' +
    (S.token ? '' : '<label class="ck"><input type="checkbox" id="ofer"> <span>Quiero recibir ofertas exclusivas para clientes por correo.</span></label>') +
    '</div>' +
    '<div class="card"><details><summary>Cómo dejarlo preparado el día del servicio</summary><ul class="prep">' + (q.tipo === 'coche' ? ['Maletero y guantera vacíos', 'Sillitas de niño retiradas', 'Objetos de valor fuera', 'Llaves disponibles a la hora acordada'] : ['Depósitos de aguas grises y negras vaciados', 'Ropa, comida y objetos personales fuera', 'Nevera vacía y desconectada', '1,5 m libres alrededor y toldo recogido']).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p class="note" style="margin-top:6px">¿Sin agua ni luz? No pasa nada: llevamos generador y depósito propios. Según el servicio puede llevar un pequeño suplemento; te lo confirmamos antes.</p></details></div>' +
    '</div><div class="bar"><div class="in2"><button class="btn" id="send">Enviar y añadir fotos</button></div></div>';
  conocioBind();
  if ($('#vsel')) $('#vsel').onchange = () => { $('#vnew').hidden = !!$('#vsel').value; };
  if (S.me && $('#vale') && !$('#vale').value) { const g = (S.me.monedero || []).find(m => m.tipo === 'regalo' && Number(m.saldo) > 0 && m.codigo); if (g) { $('#vale').value = g.codigo; setTimeout(() => { const vb = $('#valeb'); if (vb) vb.click(); }, 50); } }
  $('#valeb').onclick = async () => { const c = $('#vale').value.trim(); if (!c) return; try { const r = await api('pVale', { codigo: c, email: $('#email').value.trim(), device: device }); $('#valei').style.color = 'var(--green)'; $('#valei').textContent = '✓ Vale ' + r.codigo + ' · saldo ' + eur(r.saldo) + ' · válido hasta el ' + fday(r.caduca) + '. Se descuenta del total.'; } catch (e) { $('#valei').style.color = 'var(--bad)'; $('#valei').textContent = e.message; } };
  $('#send').onclick = async () => {
    const v = id => $('#' + id) ? $('#' + id).value.trim() : '';
    const body = { nombre: v('nombre'), telefono: v('tel'), email: v('email'), municipio: v('muni'), modelo: v('modelo'), notas: v('notas'), privacidad: $('#priv').checked, ofertas: !!($('#ofer') && $('#ofer').checked), sel: selOf(q), device: device, vale: v('vale').toUpperCase(), vehiculoId: v('vsel'), matricula: v('vmat').toUpperCase(), ...procedencia() };
    LS.set('vale', '');
    if (!body.privacidad) return toast('Marca la casilla de privacidad para continuar.', true);
    LS.set('datos', { nombre: body.nombre, telefono: body.telefono, email: body.email, municipio: body.municipio });
    const b = $('#send'); busy(b, true, 'Enviando…');
    try {
      const r = await api('pRequest', body);
      LS.set('ultima', r.t); LS.del('q'); S.q = null;
      go('fotos=' + r.t);
    } catch (e) { busy(b, false); toast(e.message, true); }
  };
}

/* ---------------- Fotos ---------------- */
const SLOTS = { auto: [['Exterior', 'De frente o lateral'], ['Salón', 'Asientos y suelo'], ['Cocina', 'Encimera y fogones'], ['Baño', 'Plato y sanitario'], ['Dormitorio', 'Colchones'], ['Manchas', 'Lo que más te preocupa']], coche: [['Interior delantero', 'Asientos y salpicadero'], ['Interior trasero', 'Asientos y alfombrillas'], ['Maletero', 'Abierto'], ['Exterior', 'Un lateral completo']] };
function compress(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(Error('No se pudo leer la imagen.')); };
    img.src = url;
  });
}
function pick(cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && cb(i.files[0]); i.click(); }
async function upload(t, slot, file) {
  const data = await compress(file, 1600, 0.8), thumb = await compress(file, 360, 0.7);
  await api('pPhoto', { t: t, slot: slot, data: data, thumb: thumb, photoId: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) });
  return thumb;
}
async function viewPhotos(t) {
  APP.innerHTML = top('Fotos de tu vehículo', 'Paso 3 de 3', null) + '<div class="spin"></div>';
  let s; try { s = await api('pView', { t: t }); } catch (e) { return viewError(e.message); }
  const kind = /^Coche|Turismo/.test(s.resumen) ? 'coche' : 'auto', F = SLOTS[kind], got = {};
  (s.fotos || []).forEach(f => { got[f.slot] = got[f.slot] || 'old'; });
  function draw() {
    const n = F.filter(x => got[x[0]]).length;
    APP.innerHTML = top('Fotos de tu vehículo', 'Paso 3 de 3 · ' + s.numero, null) + '<div class="pad">' +
      '<p class="small" style="color:#33515c">Ninguna es obligatoria, pero con fotos el presupuesto sale exacto y no hay sorpresas. Pulsa cada hueco.</p>' +
      '<div class="grid2">' + F.map(x => { const g = got[x[0]]; return '<button class="slot' + (g ? ' done' : '') + '" data-slot="' + esc(x[0]) + '">' + (g && g !== 'old' && g !== 'up' ? '<img src="' + g + '" alt="">' : '') + (g === 'up' ? '<b>Subiendo…</b>' : '<b>' + esc(x[0]) + '</b><span>' + (g ? 'Foto añadida' : esc(x[1])) + '</span>') + (g && g !== 'up' ? '<span class="ok">✓</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<button class="btn ghost" id="more">+ Otra foto</button></div>' +
      '<div class="bar"><div class="in2"><a class="btn" href="#s=' + esc(t) + '">' + (n ? 'Listo, ver mi solicitud' : 'Seguir sin fotos') + '</a></div></div>';
    $$('[data-slot]').forEach(b => b.onclick = () => pick(async f => { const k = b.dataset.slot; got[k] = 'up'; draw(); try { got[k] = await upload(t, k, f); } catch (e) { delete got[k]; toast(e.message, true); } draw(); }));
    $('#more').onclick = () => pick(async f => { toast('Subiendo foto…'); try { await upload(t, 'Otra', f); toast('Foto añadida'); } catch (e) { toast(e.message, true); } });
  }
  draw();
}

/* ---------------- Mi solicitud ---------------- */
const STEPS = [['Recibida', 'Revisamos tus fotos y lo que has marcado'], ['Presupuesto revisado', 'Lo aceptas con un toque y propones día'], ['Aceptada', 'Te confirmamos el día'], ['Programada', 'Te esperamos el día acordado'], ['Hecha', '¡Gracias por confiar en nosotros!']];
async function viewSol(t) {
  APP.innerHTML = top('Mi solicitud', 'Cargando…', S.token ? 'area' : '') + '<div class="spin"></div>';
  let s; try { s = await api('pView', { t: t }); } catch (e) { return viewError(e.message); }
  LS.set('ultima', t);
  const esBono = /^Bono /.test(s.resumen || '');
  const STP = esBono ? [['Recibida', 'Visita pedida con tu bono'], ['Presupuesto revisado', 'Sin presupuesto: va con tu bono'], ['Aceptada', 'Te confirmamos el día'], ['Programada', 'Te esperamos el día acordado'], ['Hecha', 'Se descuenta la visita de tu bono']] : STEPS;
  const idx = STP.findIndex(x => x[0] === s.estado), closed = ['Rechazada', 'Cancelada'].indexOf(s.estado) >= 0;
  const chipCls = s.estado === 'Hecha' || s.estado === 'Programada' ? 'ok' : closed ? 'bad' : '';
  const lines = s.lineas.map(l => '<div><span>' + esc(l.c) + '</span><b>' + (l.imp ? eur(l.imp) : (s.camping && / · .* \((pendiente de confirmar|confirmado|no confirmado) por recepción\)$|^Camping El Escorial/.test(l.c)) ? eur(0) : esBono ? 'Incluido' : 'Gratis') + '</b></div>').join('') +
    (s.descuento ? '<div class="d"><span>' + esc(s.descuento.n) + ' (−' + s.descuento.pct + ' %)</span><b>−' + eur(s.descuento.imp) + '</b></div>' : '') +
    '<div class="small muted" style="border:0"><span>Base + IVA 21 %</span><span>' + eur(s.total / 1.21) + ' + ' + eur(s.total - s.total / 1.21) + '</span></div>' +
    '<div class="tt"><span>' + (esBono ? 'A pagar en la visita' : 'Total') + '</span><b>' + eur(s.total) + '</b></div>' +
    (s.vale && s.vale.imp ? '<div class="d" style="border:0;margin-top:6px"><span>🎁 Vale regalo ' + esc(s.vale.codigo) + '</span><b>−' + eur(s.vale.imp) + '</b></div><div style="border:0"><span><b>A pagar</b></span><b style="font-size:17px">' + eur(s.pagar) + '</b></div>' : '');
  let h = '<div class="card"><div class="stage" style="border:0;padding:0 0 6px">' + vehT(s.vehiculo + ' ' + s.resumen, 'big') + '</div><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><b style="color:var(--navy)">' + esc(s.resumen) + '</b><div class="small muted">' + esc(s.vehiculo) + (s.matricula ? ' · ' + esc(s.matricula) : '') + ' · ' + esc(s.lugar) + '</div></div><span class="st ' + chipCls + '">' + esc(s.estado) + '</span></div>' +
    (closed ? '' : '<div class="steps" style="margin-top:10px">' + STP.map((x, i) => '<div class="s ' + (i < idx || s.estado === 'Hecha' ? 'done' : i === idx ? 'now' : '') + '"><span class="k">' + (i < idx || s.estado === 'Hecha' ? '✓' : i + 1) + '</span><div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div></div>').join('') + '</div>') + '</div>';
  h += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="color:var(--navy)">' + (esBono ? 'Tu visita con bono' : s.revisado ? 'Presupuesto revisado' : 'Presupuesto calculado') + '</b><span class="small muted">' + esc(s.numero) + '</span></div><div class="lines">' + lines + '</div>' +
    '<p class="small muted" style="margin-top:8px">' + (esBono ? (s.total ? 'El importe es la parte del bono que se paga en esta visita.' : 'Esta visita ya está pagada con tu bono.') : s.revisado ? 'Revisado por Enrique. El descuento no se acumula con otras ofertas.' : 'Pendiente de revisión: lo confirmamos al ver tus fotos.') + '</p>' + (esBono ? '' : '<button class="btn sm ghost" id="spdf" style="margin-top:8px">' + ico('down', 15) + ' Descargar presupuesto en PDF</button>') + '</div>';
  const campEspera = s.camping && s.camping.estado !== 'si';
  if (s.camping) { const cn = esc(s.camping.nombre || 'Camping El Escorial'), cc = esc(s.camping.campo || 'parcela o reserva');
    h += s.camping.estado === 'si' ? '<p class="note ok">📍 <b>Confirmado por ' + cn + '.</b> Lo hacemos allí (' + cc + ' ' + esc(s.camping.parcela) + ').</p>'
    : s.camping.estado === 'no' ? '<div class="card"><b style="color:var(--bad)">No podemos hacerlo en ' + cn + '</b><p class="small" style="margin:6px 0 0">' + cn + ' no nos confirma que seas cliente suyo. Puedes pedir un presupuesto nuevo eligiendo otro lugar.</p><a class="btn sm" href="#presupuesto" style="margin-top:8px">Pedir otro presupuesto</a></div>'
    : '<div class="card campw"><b style="color:var(--navy)">⏳ Esperando la confirmación de ' + cn + '</b><p class="small" style="margin:6px 0 0">Confirmarán que eres cliente (' + cc + ' <b>' + esc(s.camping.parcela) + '</b>). Hasta entonces puedes ver tu presupuesto y subir fotos, pero aún no puedes aceptar, reservar día ni pagar la señal. Te avisamos por correo en cuanto respondan.</p></div>'; }
  if (!campEspera) h += resCard(s);
  if (!s.cuenta && s.bienvenida > 0 && !closed) h += '<div class="promo"><div class="badge">−10 %</div><h3>Crea tu cuenta y ahorra ' + eur(s.bienvenida) + '</h3><p>Ya tenemos tus datos: solo elige una contraseña. −10 % en tu primer servicio desde 150 €. No acumulable con otras ofertas.</p><input class="in" id="pw" type="password" autocomplete="new-password" placeholder="Contraseña (mín. 8 caracteres)"><label class="ck" style="color:#c9d6dc;margin-top:8px"><input type="checkbox" id="of"> <span>Quiero ofertas exclusivas por correo</span></label><button class="btn" id="reg" style="margin-top:8px">Crear mi cuenta</button></div>';
  if (s.estado === 'Presupuesto revisado' && !(s.res && s.res.activa) && !campEspera) h += '<div class="card"><b style="color:var(--navy)">¿Te parece bien? Acéptalo y propón día</b><div class="grid2" style="margin-top:8px"><label class="f">Día<input class="in" type="date" id="dia" min="' + tomorrow() + '"></label><label class="f">Franja<select class="in" id="fr"><option>Mañana</option><option>Tarde</option><option>Me da igual</option></select></label></div><button class="btn" id="acc" style="margin-top:10px">Aceptar presupuesto</button></div>';
  if (s.estado === 'Aceptada' && !(s.res && s.res.reserva)) h += '<p class="note">Has propuesto el <b>' + fday(s.propuesto) + '</b>. Te confirmamos el día muy pronto.</p>';
  if (s.estado === 'Programada' && !(s.res && s.res.reserva)) h += '<p class="note"><b>Servicio confirmado: ' + fday(s.dia) + '.</b> El día antes te recordamos cómo dejarlo preparado.</p>';
  h += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><b style="color:var(--navy)">Tus fotos</b>' + (closed || s.estado === 'Hecha' ? '' : '<a class="btn sm ghost" href="#fotos=' + esc(t) + '">+ Añadir</a>') + '</div>' +
    (s.fotos.length ? '<div class="grid2" style="margin-top:8px">' + s.fotos.map(f => '<div class="slot done" data-ph="' + esc(f.id) + '"><b>' + esc(f.slot) + '</b></div>').join('') + '</div>' : '<p class="small muted" style="margin-top:6px">Aún no has enviado fotos.</p>') + '</div>';
  h += '<div class="card"><b style="color:var(--navy)">Escríbenos</b><div class="chat" id="chat" style="margin-top:8px">' + (s.chat.length ? s.chat.map(m => '<div class="msg ' + (m.de === 'cliente' ? 'c' : m.de === 'sistema' ? 's' : 'e') + '">' + esc(m.texto) + '<small>' + (m.de === 'enrique' ? 'Enrique · ' : '') + new Date(m.at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</small></div>').join('') : '<p class="small muted">¿Alguna duda? Escríbenos aquí y te respondemos.</p>') + '</div>' +
    (closed ? '' : '<div style="display:flex;gap:8px;margin-top:8px"><input class="in" id="txt" placeholder="Escribe un mensaje" style="margin:0"><button class="btn sm" id="snd">Enviar</button></div>') + '</div>';
  h += '<p class="small muted center">¿Prefieres hablar? Llámanos al <a href="tel:614065526">614 065 526</a></p>';
  APP.innerHTML = top('Mi solicitud ' + s.numero, 'Hola, ' + s.nombre.split(' ')[0], S.token ? 'area' : '') + '<div class="pad">' + h + '</div>';
  const ch = $('#chat'); if (ch) ch.scrollTop = ch.scrollHeight;
  $$('[data-ph]').forEach(async el => { try { const r = await api('pPhotoGet', { t: t, id: el.dataset.ph }); if (r.data) { const i = document.createElement('img'); i.src = r.data; el.appendChild(i); } } catch (e) {} });
  if ($('#spdf')) $('#spdf').onclick = () => dlPdf('pSolPdf', { t: t });
  resBind(s, t);
  if ($('#reg')) $('#reg').onclick = async () => { const b = $('#reg'); busy(b, true); try { setSession(await api('pRegister', { t: t, password: $('#pw').value, ofertas: $('#of').checked, device: device, origen: ORIGEN, invita: INV })); toast('¡Cuenta creada! Descuento aplicado.'); viewSol(t); } catch (e) { busy(b, false); toast(e.message, true); } };
  if ($('#acc')) $('#acc').onclick = async () => { const dia = $('#dia').value; if (!dia) return toast('Elige un día.', true); const b = $('#acc'); busy(b, true); try { await api('pAccept', { t: t, dia: dia, franja: $('#fr').value }); toast('¡Aceptado! Te confirmamos el día.'); viewSol(t); } catch (e) { busy(b, false); toast(e.message, true); } };
  if ($('#snd')) { const send = async () => { const v = $('#txt').value.trim(); if (!v) return; const b = $('#snd'); busy(b, true, '…'); try { await api('pMsg', { t: t, texto: v }); viewSol(t); } catch (e) { busy(b, false); toast(e.message, true); } }; $('#snd').onclick = send; $('#txt').onkeydown = e => { if (e.key === 'Enter') send(); }; }
}

/* ---------------- Solicitar información (furgonetas, camiones…) ---------------- */
function viewInfo(tipo) {
  APP.innerHTML = top('Solicitar información', tipo, '') + '<div class="pad"><div class="card" style="display:flex;flex-direction:column;gap:10px"><p class="small" style="color:#33515c">Para <b>' + esc(tipo) + '</b> preparamos un precio a medida. Déjanos tus datos y te llamamos.</p>' +
    '<label class="f">Nombre o empresa<input class="in" id="n"></label><label class="f">Teléfono<input class="in" id="t" type="tel"></label><label class="f">Correo<input class="in" id="e" type="email"></label><label class="f">¿Cuántos vehículos y qué necesitas?<textarea class="in" id="x"></textarea></label>' +
    '<label class="ck"><input type="checkbox" id="p"> <span>Acepto la política de privacidad.</span></label><button class="btn navy" id="go">Enviar</button></div></div>';
  $('#go').onclick = async () => {
    if (!$('#p').checked) return toast('Marca la casilla de privacidad.', true);
    const b = $('#go'); busy(b, true);
    try { const r = await api('pRequest', { nombre: $('#n').value, telefono: $('#t').value, email: $('#e').value, privacidad: true, device: device, notas: $('#x').value, info: tipo, origen: ORIGEN }); go('s=' + r.t); }
    catch (e) { busy(b, false); toast(e.message, true); }
  };
}

/* ---------------- Cuenta ---------------- */
function viewLogin(mode) {
  const reg = mode === 'registro', fg = mode === 'olvido';
  APP.innerHTML = '<div class="hero" style="padding-bottom:48px"><div class="lg"><img src="' + LOGO + '" alt="Efecto Mariposa"></div><h1>' + (reg ? 'Crea tu cuenta' : fg ? 'Entrar sin contraseña' : 'Entra en tu área') + '</h1></div><div class="pad lift"><div class="card" style="display:flex;flex-direction:column;gap:10px">' +
    (reg ? '<div class="seg2t" role="group" aria-label="Tipo de cuenta"><button type="button" data-tc="particular" class="on">Particular</button><button type="button" data-tc="empresa">Empresa</button></div><div id="empf" style="display:none;flex-direction:column;gap:10px"><label class="f">Nombre de la empresa<input class="in" id="empn" autocomplete="organization"></label><label class="f">CIF (opcional)<input class="in" id="empc"></label></div><label class="f">' + 'Nombre y apellidos' + '<input class="in" id="nombre" autocomplete="name"></label><label class="f">Teléfono<input class="in" id="tel" type="tel"></label>' + conocioSel() : '') +
    '<label class="f">Correo<input class="in" id="email" type="email" autocomplete="email"></label>' +
    (fg ? '' : '<label class="f">Contraseña<input class="in" id="pw" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '"></label>') +
    (reg ? '<label class="ck"><input type="checkbox" id="priv"> <span>Acepto la política de privacidad.</span></label><label class="ck"><input type="checkbox" id="ofer"> <span>Quiero recibir ofertas exclusivas por correo.</span></label><p class="note"><b>−10 % en tu primer servicio</b> desde 150 €.</p>' : '') +
    '<button class="btn" id="go">' + (reg ? 'Crear mi cuenta' : fg ? 'Enviarme el enlace' : 'Entrar') + '</button>' +
    (reg || fg ? '<a class="small center" href="#entrar">Ya tengo cuenta</a>' : '<a class="small center" href="#olvido">He olvidado la contraseña</a><a class="small center" href="#registro">Crear cuenta</a>') +
    '</div><a class="small center" href="#">‹ Volver</a></div>';
  conocioBind();
  $$('[data-tc]').forEach(x => x.onclick = () => { $$('[data-tc]').forEach(y => y.classList.toggle('on', y === x)); $('#empf').style.display = x.dataset.tc === 'empresa' ? 'flex' : 'none'; const l = $('#nombre') && $('#nombre').parentNode; if (l && l.firstChild) l.firstChild.textContent = x.dataset.tc === 'empresa' ? 'Tu nombre (persona de contacto)' : 'Nombre y apellidos'; });
  $('#go').onclick = async () => {
    const b = $('#go'), v = id => ($('#' + id) || {}).value || '';
    busy(b, true);
    try {
      if (fg) { await api('pForgot', { email: v('email') }); busy(b, false); toast('Si el correo tiene cuenta, te llega un enlace en un minuto.'); return; }
      if (reg && !$('#priv').checked) { busy(b, false); return toast('Acepta la política de privacidad.', true); }
      const tc = (document.querySelector('[data-tc].on') || {}).dataset; if (reg && tc && tc.tc === 'empresa' && !$('#empn').value.trim()) { busy(b, false); return toast('Pon el nombre de la empresa.', true); }
      setSession(await api(reg ? 'pRegister' : 'pLogin', { email: v('email'), password: v('pw'), nombre: v('nombre'), telefono: v('tel'), ofertas: reg && $('#ofer').checked, device: device, ...(reg ? Object.assign(procedencia(), tc && tc.tc === 'empresa' ? { tipoCuenta: 'empresa', empresa: $('#empn').value, cif: $('#empc').value } : {}) : {}) }));
      if (LS.get('quiereColab', 0)) { LS.set('quiereColab', 0); go('colabora-form'); } else go('area');
    } catch (e) { busy(b, false); toast(e.message, true); }
  };
}
async function viewBonoUsar(id) {
  if (!S.token) return go('entrar');
  if (!S.me) { APP.innerHTML = '<div class="spin"></div>'; try { S.me = await api('cMe', {}); } catch (e) { return viewError(e.message); } }
  const m = (S.me.monedero || []).find(x => x.id === id);
  if (!m) return go('area');
  const ls = (m.lineas || []).filter(l => l.quedan > 0);
  const st = { k: ls.length === 1 ? ls[0].k : null, w: 2, mat: (m.matriculas || [])[0] || '' };
  const fday2 = d => d ? d.split('-').reverse().join('/') : '';
  const draw = () => {
    const libres = (m.lineas || []).reduce((t, l) => t + Math.max(0, l.quedan || 0), 0);
    APP.innerHTML = top('Usar mi bono', m.nombre + ' · ' + (m.ref || ''), 'area') + '<div class="pad">' +
      '<div class="stage">' + vehT((m.comp && m.comp.vehiculo) || m.nombre, 'big') + '<b>' + esc([(m.comp && m.comp.vehiculo), st.mat].filter(Boolean).join(' · ') || m.nombre) + '</b><em class="gch">' + libres + ' limpieza' + (libres === 1 ? '' : 's') + ' libre' + (libres === 1 ? '' : 's') + ' de ' + m.visitas + '</em></div>' +
      '<div class="card"><b style="color:var(--navy)">¿Qué servicio quieres?</b>' + (m.lineas || []).map(l => '<button class="opt' + (st.k === l.k ? ' on' : '') + '" data-k="' + l.k + '"' + (l.quedan > 0 ? '' : ' disabled style="opacity:.45"') + '><span class="dot"></span><span class="t"><b>' + esc(l.srv) + '</b><span>Te quedan ' + l.quedan + ' de ' + l.n + '</span></span></button>').join('') + '</div>' +
      ((m.matriculas || []).length > 1 ? '<div class="card"><b style="color:var(--navy)">¿Para qué vehículo?</b><div class="seg" style="margin-top:8px">' + m.matriculas.map(x => '<button data-mat="' + esc(x) + '" class="' + (st.mat === x ? 'on' : '') + '">' + esc(x) + '</button>').join('') + '</div></div>' : '') +
      '<div class="card"><b style="color:var(--navy)">¿Dónde?</b><div class="seg" style="margin-top:8px;flex-wrap:wrap">' + [[2, 'San Martín de la Vega'], [0, 'Alcalá de Henares'], [1, 'A domicilio']].map(x => '<button data-w="' + x[0] + '" class="' + (st.w === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<label class="f" style="margin-top:10px">¿Qué día te viene bien? (opcional)<input class="in" type="date" id="bud" min="' + tomorrow() + '" value="' + esc(st.dia || '') + '"></label>' +
      '<label class="f" style="margin-top:8px">Algo que debamos saber (opcional)<textarea class="in" id="bun" rows="2">' + esc(st.notas || '') + '</textarea></label></div>' +
      '<div class="lines"><div class="tt"><span>A pagar en esta visita</span><b>' + (m.porVisita ? eur(m.porVisita) : 'Nada, ya está pagada') + '</b></div></div>' +
      (m.porVisita ? '<p class="small muted">Es la parte del bono que queda repartida entre las visitas.</p>' : '') +
      '<button class="btn gold" id="bugo" style="margin-top:10px">Usar 1 limpieza del bono</button><p class="small muted center" style="margin-top:6px">Sin presupuesto: te confirmamos el día y listo. Matrícula ' + esc(st.mat || '—') + (m.caduca ? ' · bono válido hasta el ' + fday2(m.caduca) : '') + '.</p></div>';
    const keep = () => { st.dia = $('#bud').value; st.notas = $('#bun').value; };
    $$('[data-k]').forEach(b => b.onclick = () => { if (b.disabled) return; keep(); st.k = Number(b.dataset.k); draw(); });
    $$('[data-mat]').forEach(b => b.onclick = () => { keep(); st.mat = b.dataset.mat; draw(); });
    $$('[data-w]').forEach(b => b.onclick = () => { keep(); st.w = Number(b.dataset.w); draw(); });
    $('#bugo').onclick = async () => {
      keep();
      if (st.k == null) return toast('Elige qué servicio quieres.', true);
      const b = $('#bugo'); busy(b, true);
      if (S.preview) { busy(b, false); return toast('Vista de dirección: aquí el cliente pediría la visita.', true); }
      try { const r = await api('cBonoUsar', { id: m.id, k: st.k, w: st.w, matricula: st.mat, dia: st.dia, notas: st.notas }); S.me = null; toast('¡Visita pedida! Te confirmamos el día.'); go('s=' + r.t); }
      catch (e) { busy(b, false); toast(e.message, true); }
    };
  };
  draw();
}
/* v4.48.1b · Cuenta sin confirmar: el servidor le ha mandado un correo y hasta entonces no enseña sus datos (cMe → confirmar) */
function confirmaHtml(me) {
  return me.confirmar && !S.preview ? '<div class="card" style="display:flex;flex-direction:column;gap:8px"><b style="color:var(--navy);font-size:16px">📩 Confirma tu correo para ver lo tuyo</b><p class="small muted" style="margin:0">Te hemos mandado un correo a <b>' + esc(me.cuenta.email) + '</b>. Ábrelo, pulsa el botón y escribe tu contraseña (puede ser la misma). Así tus limpiezas, facturas y vales solo los ves tú. Solo se hace una vez.</p><button class="btn sm ghost" id="cfmas">No me llega: enviármelo otra vez</button></div>' : '';
}
function confirmaBind(me) {
  const b = $('#cfmas');
  if (b) b.onclick = async () => {
    busy(b, true);
    try { await api('pForgot', { email: me.cuenta.email }); busy(b, false); b.textContent = 'Enviado. Mira también en spam'; b.disabled = true; }
    catch (e) { busy(b, false); toast(e.message, true); }
  };
}
function viewInvite(m) {
  APP.innerHTML = top('Crea tu contraseña', 'Área de clientes', '') + '<div class="pad"><div class="card" style="display:flex;flex-direction:column;gap:10px"><p class="small muted" style="margin:0">Elige la contraseña con la que vas a entrar en tu área de Efecto Mariposa (mínimo 8 caracteres). Si ya tenías una, puedes poner la misma.</p>' +
    '<label class="f">Contraseña nueva<input class="in" type="password" id="ip" autocomplete="new-password"></label><label class="f">Repítela<input class="in" type="password" id="ip2" autocomplete="new-password"></label><button class="btn" id="igo">Guardar y entrar</button></div></div>';
  $('#igo').onclick = async () => {
    const b = $('#igo'), p = $('#ip').value;
    if (p.length < 8) return toast('Mínimo 8 caracteres.', true);
    if (p !== $('#ip2').value) return toast('Las dos contraseñas no coinciden.', true);
    busy(b, true);
    try { setSession(await api('pMagic', { m: m, password: p })); history.replaceState(null, '', location.pathname + '#area'); toast('¡Listo! Ya tienes tu contraseña.'); S.me = null; route(); }
    catch (e) { busy(b, false); toast(e.message, true); }
  };
}
/* v4.48 · Baja de avisos y ofertas desde el enlace del correo (un toque, y se puede deshacer) */
async function viewBaja(t) {
  APP.innerHTML = '<div class="spin"></div>';
  let r; try { r = await api('pBaja', { t: t, accion: 'ver' }); } catch (e) { return viewError(e.message); }
  const draw = () => {
    APP.innerHTML = top('Tus avisos', 'Efecto Mariposa Clean', '') + '<div class="pad"><div class="card" style="display:flex;flex-direction:column;gap:12px">' + (r.baja
      ? '<b style="color:var(--navy);font-size:17px">Hecho, no te escribiremos más para esto</b><p class="small muted" style="margin:0">Solo recibirás lo que tenga que ver con tus servicios: presupuestos, citas y facturas.</p><button class="btn ghost" id="bjg">Ha sido sin querer, quiero recibirlos</button>'
      : '<b style="color:var(--navy);font-size:17px">¿Quieres dejar de recibir avisos y ofertas?</b><p class="small muted" style="margin:0">Son solo unos pocos correos al año. Seguirás recibiendo lo de tus servicios: presupuestos, citas y facturas.</p><button class="btn" id="bjg">Sí, darme de baja</button><a class="btn ghost" href="#">No, me quedo</a>') + '</div></div>';
    $('#bjg').onclick = async () => { const b = $('#bjg'); busy(b, true); try { r = await api('pBaja', { t: t, accion: r.baja ? 'alta' : 'baja' }); draw(); } catch (e) { busy(b, false); toast(e.message, true); } };
  };
  draw();
}
async function viewMagic(m) {
  APP.innerHTML = '<div class="spin"></div>';
  try { setSession(await api('pMagic', { m: m })); history.replaceState(null, '', location.pathname + '#area'); toast('Has entrado. Puedes poner una contraseña nueva en «Mi cuenta».'); route(); }
  catch (e) { viewError(e.message); }
}
async function viewArea(tab, cached) {
  if (!S.token) return go('entrar');
  const entrada = !tab;   // al entrar al área (no al tocar una pestaña)
  tab = tab || LS.get('tab', 'inicio');
  if (!S.me) APP.innerHTML = top('Mi área', 'Efecto Mariposa', null) + '<div class="spin"></div>';
  if (!(cached && S.me)) { try { S.me = await api('cMe', {}); } catch (e) { if (!S.me) return viewError(e.message); } }
  const me = S.me;
  S.cuenta = me.cuenta; LS.set('cuenta', me.cuenta);
  // v4.42 · Cuentas solo de colaborador (sin servicios propios): al entrar se abre directamente su pestaña Colaborador
  const soloColab = !!me.cuenta.colab && !(me.solicitudes || []).length && !(me.servicios || []).length && !(me.facturas || []).length && !(me.monedero || []).length;
  if (entrada && soloColab) tab = 'colab';
  if (me.esEmpresa && tab === 'monedero') tab = 'inicio';
  if (!S.preview) LS.set('tab', tab);
  if ((me.cuenta.tipo === 'empresa' || me.cuenta.tipo === 'colaborador') && (!me.esEmpresa || tab === 'flota')) return viewBiz(me, tab);
  const chip = e => '<span class="st ' + (e === 'Hecha' || e === 'Programada' || e === 'Entregado' || e === 'Listo' ? 'ok' : /Rechaz|Cancel/.test(e) ? 'bad' : '') + '">' + esc(e) + '</span>';
  const fd = d => d ? new Date(d.length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('es-ES') : '';
  const TABS = (me.esEmpresa ? [['inicio', 'Inicio', 'home'], ['docs', 'Documentos', 'doc']].concat(me.portal ? [['flota', 'Mi flota', 'ticket']] : []) : [['inicio', 'Inicio', 'home'], ['docs', 'Documentos', 'doc'], ['monedero', 'Monedero', 'wallet']]).concat(me.cuenta.colab ? [['colab', 'Colaborador', 'hand']] : []).concat([['cuenta', 'Perfil', 'user']]);
  if (tab === 'colab' && !me.cuenta.colab) tab = 'inicio';
  let h = '';
  if (tab === 'colab') {
    h = '<div id="bizb"><div class="spin"></div></div>';
  } else if (tab === 'inicio') {
    const nombre = esc(me.cuenta.nombre.split(' ')[0]);
    const act = me.servicios.filter(x => !x.cerrado);
    const prox = me.solicitudes.filter(x => x.estado === 'Programada' || x.estado === 'Aceptada').sort((a, b) => String(a.dia || '9').localeCompare(String(b.dia || '9')))[0];
    const pend = me.solicitudes.filter(x => x.estado === 'Presupuesto revisado');
    const misV = me.vehiculos || [];
    const hero = (titulo, k, meta, href, cta) => '<section class="vhero"><h1>' + titulo + '</h1><div class="vs">' + veh(k, 'xl') + '</div><div class="vm">' + meta + '</div><a class="btn" href="' + esc(href) + '">' + cta + ' ' + ico('arrow', 16) + '</a></section>';
    if (act.length) {
      const x = act[0];
      h = hero('Estamos con tu vehículo', VK(x.vehiculo + ' ' + x.tipo) || 'autocaravana', '<span class="pill">● ' + esc(x.etapa === 'Listo' ? '¡Listo para entregar!' : x.etapa) + '</span><span>' + esc(x.matricula + ' · ' + x.tipo) + '</span>' + (x.aviso ? '<span>⚠️ Tienes un aviso</span>' : ''), x.link || '#area', 'Verlo en directo');
    } else if (prox) {
      h = hero(prox.estado === 'Programada' ? 'Tu próxima limpieza' : 'Pendiente de confirmar el día', VK(prox.vehiculo + ' ' + prox.resumen) || 'autocaravana', '<span class="pill' + (prox.estado === 'Programada' ? '' : ' w') + '">● ' + (prox.estado === 'Programada' ? 'Confirmada' : 'Te confirmamos el día') + '</span>' + (prox.matricula ? '<span>' + esc(prox.matricula) + '</span>' : '') + '<div class="vmr">' + (prox.dia ? '<span>' + ico('cal', 17, '#e2b964') + esc(fshort(prox.dia)) + '</span>' : '') + '<span>' + ico('spark', 17, '#e2b964') + esc(prox.resumen) + '</span></div>', '#s=' + prox.t, 'Ver detalle');
    } else if (me.esEmpresa && me.cuenta.colab) {   // v4.45 · el director ve primero su colaboración
      h = '<section class="vhero chome"><h1>Tu colaboración</h1><div class="vs">' + veh('autocaravana', 'xl') + '</div><div class="vm" id="cxhome"><span style="color:#c9d6dc;font-weight:500">Cargando tus números…</span></div><a class="btn" href="#area" data-gotab="colab">Ver mi panel ' + ico('arrow', 16) + '</a></section>';
    } else {
      h = hero('¿Qué necesita hoy tu vehículo?', VK(misV[0] && misV[0].tipo) || 'autocaravana', '<span style="color:#c9d6dc;font-weight:500">Precio al momento, sin compromiso.</span>', '#nuevo', 'Pedir presupuesto');
    }
    h += '<div id="cxa"></div>';
    h += act.slice(1).map(x => vrow(VK(x.vehiculo + ' ' + x.tipo), x.matricula + ' · ' + x.tipo, 'En curso: ' + x.etapa, '', x.link)).join('');
    h += pend.map(x => '<a class="pq" href="#s=' + esc(x.t) + '"><span class="vth">' + vehT(x.vehiculo + ' ' + x.resumen) + '</span><div class="g"><small>PRESUPUESTO LISTO</small><b>' + esc(x.resumen) + '</b></div><div class="r"><b>' + (x.total ? eur(x.total) : '') + '</b><span>Revisar ›</span></div></a>').join('');
    h += me.monedero.filter(m => m.tipo === 'bono' && (m.estado === 'Activo' || m.estado === 'Pendiente de pago')).map(m => {
      const libres = (m.lineas || []).reduce((t, l) => t + Math.max(0, l.quedan || 0), 0), activo = m.estado === 'Activo';
      return '<a class="goldc" href="' + (activo && libres ? '#bono=' + esc(m.id) : '#area') + '"' + (activo && libres ? '' : ' data-gotab="monedero"') + '><span class="gi">' + vehT((m.comp && m.comp.vehiculo) || m.nombre) + '</span><div class="g"><div class="gt"><b>Bono ' + esc(m.nombre) + '</b><em>' + (activo ? libres + ' libre' + (libres === 1 ? '' : 's') : 'Por activar') + '</em></div>' +
        '<div class="dots">' + Array.from({ length: m.visitas }, (_, i) => '<i class="' + (i < m.usadas ? 'on' : '') + '"></i>').join('') + '</div><span>' + (activo ? (libres ? 'Toca para usar una limpieza' : 'Ya has usado todas las visitas') : 'Paga el 50 % para activarlo') + '</span></div>' + ico('arrow', 18, '#ac812e') + '</a>';
    }).join('');
    h += '<div class="sec"><h2>' + (me.esEmpresa && me.cuenta.colab ? 'Presupuesto para ti o los tuyos' : 'Pide tu presupuesto') + '</h2><span>Elige tu vehículo</span></div>' + vtiles();
    h += me.ofertas.map(o => '<div class="promo" style="background:linear-gradient(135deg,#ac812e,#c99a3f)"><h3>' + esc(o.titulo) + (o.pct ? ' · −' + o.pct + ' %' : '') + '</h3><p style="color:#fff;opacity:.92">' + esc(o.texto) + (o.hasta ? ' Hasta el ' + fd(o.hasta) + '.' : '') + ' No acumulable.</p><a class="btn sm ghost" href="#nuevo">Reservar con la oferta</a></div>').join('') +
      (me.cuenta.bienvenida ? '<p class="note">Tienes un <b>−10 %</b> en tu primer servicio (desde 150 €).</p>' : '') +
      (!me.cuenta.colab && !S.preview ? (me.cuenta.colabSol === 'Pendiente' ? '<div class="card"><b style="color:var(--navy)">🤝 Tu solicitud de colaborador está en revisión</b><p class="small muted" style="margin:4px 0 0">Te escribimos en 24–48 horas.</p></div>' : '<a class="card" href="#colabora" style="display:block;text-decoration:none;border:2px solid #ac812e"><b style="color:var(--navy)">💶 Gana un dinero extra recomendándonos</b><p class="small muted" style="margin:4px 0 0">Sin inversión. Hasta un 15 % de lo que facturen las personas que traigas. Ver cómo funciona ›</p></a>') : '');
    const otras = me.solicitudes.filter(x => pend.indexOf(x) < 0);
    h += '<div class="sec"><h2>Mis solicitudes</h2></div>' + (otras.length ? otras.map(x => vrow(VK(x.vehiculo + ' ' + x.resumen), x.resumen, x.numero + ' · ' + fd(x.fecha) + (x.dia ? ' · día ' + fday(x.dia) : '') + (x.total ? ' · ' + eur(x.total) : ''), chip(x.estado), '#s=' + x.t)).join('') : '<p class="small muted">Aún no tienes solicitudes. Elige tu vehículo arriba y en un minuto tienes el precio.</p>');
    const hist = me.servicios.filter(x => x.cerrado);
    h += '<div class="sec"><h2>Historial</h2></div>' + (hist.length ? hist.map(x => vrow(VK(x.vehiculo + ' ' + x.tipo), fd(x.cerrado) + ' · ' + x.tipo, x.matricula + ' · ' + x.vehiculo + (x.albaran ? ' · albarán ' + x.albaran : '') + (x.link ? ' · fotos hasta el ' + fd(x.fotosHasta) : ''), chip('Entregado'), x.link)).join('') : '<p class="small muted">Aquí verás cada servicio con sus fotos (30 días) y su albarán.</p>');
  } else if (tab === 'docs') {
    const items = [];
    me.facturas.forEach(f => items.push({ d: f.fecha, k: VK(f.concepto), kind: 'f', t: 'Factura', num: f.numero, sub: f.concepto || 'Factura', amt: eur(f.total), st: f.estado, ok: /Pagad|Cobrad/.test(f.estado), file: 'factura', id: f.id }));
    me.servicios.filter(x => x.albaran).forEach(x => items.push({ d: x.cerrado, k: VK(x.vehiculo + ' ' + x.tipo), kind: 'a', t: 'Albarán', num: x.albaran, sub: x.matricula + ' · ' + x.tipo, amt: '', st: 'Firmado', ok: true, file: 'albaran', id: x.id }));
    me.solicitudes.filter(x => !x.bono && !/^Bono /.test(x.resumen || '')).forEach(x => items.push({ d: x.fecha, k: VK(x.vehiculo + ' ' + x.resumen), kind: 'p', t: 'Presupuesto', num: x.numero, sub: x.resumen, amt: x.total ? eur(x.total) : '', st: x.estado, ok: x.estado === 'Hecha' || x.estado === 'Programada', href: '#s=' + x.t }));
    const DET = { 'Contratos y documentos': 'Certificado / contrato', Propuestas: 'Propuesta', Reuniones: 'Reunión', 'Publicidad y fotos': 'Material y fotos', 'Recibidos del cliente': 'Enviado por ti' };
    (me.documentos || []).forEach(x => { const guia = !x.recibido && x.carpeta !== 'Publicidad y fotos' && /^gu[ií]a\b/i.test(String(x.nombre || '').trim());   // v4.45 · las guías, en su propia sección
      items.push({ d: x.fecha, k: 'autocaravana', kind: x.recibido ? 'r' : guia ? 'g' : x.carpeta === 'Publicidad y fotos' ? 'm' : 'c', t: x.recibido ? 'Enviado por ti' : guia ? 'Guía' : x.ext === 'png' || x.ext === 'jpg' ? 'Imagen' : 'Documento', num: '', sub: x.nombre, amt: '', st: guia ? 'Guía' : DET[x.carpeta] || x.carpeta, ok: true, file: 'doc', id: x.id, mio: !!x.recibido }); });
    items.sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
    const F = { todo: 'Todos', f: 'Facturas', a: 'Albaranes', p: 'Presupuestos', c: 'Certificados y contratos', g: 'Guías', m: 'Material y fotos', r: 'Enviados por ti' };
    const vis = items.filter(x => DOCF === 'todo' || x.kind === DOCF);
    const lastA = items.find(x => x.kind === 'a');
    h = (lastA ? '<section class="dhero"><div class="g"><small>ÚLTIMO ALBARÁN FIRMADO</small><b>' + esc(lastA.sub) + '</b><span>' + esc(fd(lastA.d)) + ' · Nº ' + esc(lastA.num) + '</span><button class="btn sm" data-file="albaran" data-id="' + esc(lastA.id) + '">Descargar albarán</button></div>' + veh(lastA.k || 'autocaravana', 'md') + '</section>' : '') +
      (S.preview ? '' : '<details class="card dsend"><summary><b style="color:var(--navy)">📎 Enviar un documento a Efecto Mariposa</b></summary><p class="small muted" style="margin:6px 0 8px">PDF, JPG, PNG o Word, hasta 10 MB. Nos llega al momento. Lo que envíes tú lo puedes borrar; lo que te mandamos nosotros se queda siempre.</p><label class="f">Archivo<input class="in" type="file" id="dsf" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,application/pdf,image/png,image/jpeg,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label><label class="f" style="margin-top:8px">Nota (opcional)<textarea class="in" id="dsn" rows="2" maxlength="500" placeholder="Ej.: factura de noviembre, datos para el contrato…"></textarea></label><button class="btn sm" id="dsb" style="margin-top:8px">Enviar documento</button></details>') +
      '<div class="fchips">' + Object.keys(F).filter(k => (k !== 'g' && k !== 'r') || items.some(x => x.kind === k)).map(k => '<button data-docf="' + k + '" class="' + (DOCF === k ? 'on' : '') + '">' + F[k] + (k === 'todo' ? '' : ' · ' + items.filter(x => x.kind === k).length) + '</button>').join('') + '</div>';
    let mes = '';
    h += vis.length ? vis.map(x => {
      const dd = fdate(x.d), m = dd ? dd.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : '';
      const head = m !== mes ? '<div class="mon">' + esc(m) + '</div>' : ''; mes = m;
      const right = (x.mio && !S.preview ? '<button class="ddel" data-ddel="' + esc(x.id) + '" aria-label="Borrar este documento" title="Borrar (solo lo que has enviado tú)">✕</button>' : '') + (x.amt ? '<b>' + esc(x.amt) + '</b>' : '') + (x.file ? '<span class="dl" aria-label="Descargar PDF">' + ico('down', 17) + '</span>' : '<span class="small" style="color:var(--green);font-weight:700">Ver ›</span>');
      return head + '<' + (x.href ? 'a href="' + esc(x.href) + '"' : 'div') + ' class="vrow"' + (x.file ? ' data-file="' + x.file + '" data-id="' + esc(x.id) + '"' : '') + '><span class="vth ' + x.kind + '">' + veh(x.k || 'autocaravana') + '</span><div class="g"><div><span class="kd ' + x.kind + '">' + x.t.toUpperCase() + '</span> <span class="small muted" style="display:inline">' + esc(x.num || '') + '</span></div><b>' + esc(x.sub) + '</b><span>' + esc(fd(x.d)) + ' · ' + esc(x.st || '') + '</span></div><div class="r">' + right + '</div></' + (x.href ? 'a' : 'div') + '>';
    }).join('') : '<div class="card center"><p class="small muted">' + (items.length ? 'No hay documentos de este tipo.' : 'Aquí tendrás tus facturas, los albaranes firmados y tus presupuestos.') + '</p></div>';
    h += '<p class="small muted center">Las fotos de cada servicio se guardan 30 días. Tus facturas (también las antiguas), albaranes, certificados y contratos quedan siempre aquí.</p>';
  } else if (tab === 'monedero') {
    const bonos = me.monedero.filter(m => m.tipo === 'bono'), gifts = me.monedero.filter(m => m.tipo === 'regalo');
    const pi = me.pago;
    const bonoCard = m => {
      const pend = m.estado === 'Pendiente de pago', off = m.estado === 'Gastado' || m.estado === 'Caducado' || m.estado === 'Anulado';
      const pctPag = m.total ? Math.min(100, Math.round(m.pagado / m.total * 100)) : 0;
      const usable = m.estado === 'Activo' && (m.lineas || []).some(l => l.quedan > 0);
      return '<div class="wcard bono' + (off ? ' off' : '') + '"' + (usable ? ' data-bono="' + esc(m.id) + '" style="cursor:pointer"' : '') + '><div class="wtop"><span>BONO ' + esc(m.ref || '') + '</span><span class="wst">' + esc(m.estado) + '</span></div>' +
        '<div class="whd"><span class="wv">' + vehT((m.comp && m.comp.vehiculo) || m.nombre) + '</span><div><div class="wname">' + esc(m.nombre) + ' · ' + m.visitas + ' visitas</div><div class="wsub">' + esc([m.comp && m.comp.vehiculo, m.matricula].filter(Boolean).join(' · ')) + (m.caduca ? ' · hasta el ' + fd(m.caduca) : '') + '</div></div></div>' +
        '<div class="wvis">' + Array.from({ length: m.visitas }, (_, i) => '<span class="' + (i < m.usadas ? 'on' : '') + '">' + (i < m.usadas ? '✓' : i + 1) + '</span>').join('') + '</div>' +
        ((m.lineas || []).length ? '<div class="wsub">' + m.lineas.map(l => l.srv + ': quedan ' + l.quedan + ' de ' + l.n + (l.enCurso ? ' (' + l.enCurso + ' pedida' + (l.enCurso > 1 ? 's' : '') + ')' : '')).join('<br>') + '</div>' : (m.comp ? '<div class="wsub">' + m.comp.comp.map(c => c.n + ' × ' + c.srv.toLowerCase()).join(' + ') + '</div>' : '')) +
        (usable ? '<div class="wuse">Usar el bono ›</div>' : pend ? '<div class="wuse" style="opacity:.6">Podrás usarlo en cuanto se active</div>' : '') +
        (m.total ? '<div class="wbar"><i style="width:' + pctPag + '%"></i></div><div class="wsub">Pagado ' + eur(m.pagado) + ' de ' + eur(m.total) + (!pend && m.pagado < m.total ? ' · ' + eur(m.porVisita) + ' en cada visita' : '') + '</div>' : '') +
        (pend && pi ? '<div class="wpay"><b>Para activarlo, paga ' + eur(m.total / 2) + '</b><br>Bizum: <b>' + esc(pi.bizum) + '</b>' + (pi.iban ? '<br>Transferencia: <b>' + esc(pi.iban) + '</b><br>' + esc(pi.titular) : '') + '<br>Concepto: <b>' + esc(m.ref) + '</b><button class="btn sm" data-paid="' + esc(m.id) + '" style="margin-top:8px;width:100%">Ya lo he pagado</button></div>' : '') + '</div>';
    };
    const libresT = bonos.filter(m => m.estado === 'Activo').reduce((t, m) => t + (m.lineas || []).reduce((u, l) => u + Math.max(0, l.quedan || 0), 0), 0);
    const saldoV = gifts.filter(m => m.estado !== 'Usado' && m.estado !== 'Caducado').reduce((t, m) => t + (Number(m.saldo) || 0), 0);
    const nAct = bonos.filter(m => m.estado === 'Activo').length;
    h = '<section class="wsum"><small>Tu monedero</small><div class="big">' + (nAct ? libresT + ' limpieza' + (libresT === 1 ? '' : 's') + ' libre' + (libresT === 1 ? '' : 's') : saldoV ? eur(saldoV) : 'Sin bonos activos') + '</div><span>' + [nAct ? nAct + ' bono' + (nAct > 1 ? 's' : '') + ' activo' + (nAct > 1 ? 's' : '') : '', saldoV ? eur(saldoV) + ' en vales regalo' : ''].filter(Boolean).join(' · ') + (nAct || saldoV ? '' : 'Ahorra hasta un 12 % con un bono') + '</span>' + veh(VK(bonos[0] && ((bonos[0].comp && bonos[0].comp.vehiculo) || bonos[0].nombre)) || 'autocaravana', 'wsv') + '<button class="btn sm" id="tobcalc">' + ico('plus', 16) + ' Comprar un bono</button></section>' +
      bonos.map(bonoCard).join('') +
      gifts.map(m => '<div class="wcard gift' + (m.estado === 'Usado' || m.estado === 'Caducado' ? ' off' : '') + '"><div class="wtop"><span>🎁 VALE REGALO</span><span class="wst">' + esc(m.estado === 'Asignado' ? 'Tuyo' : m.estado) + '</span></div><div class="wamt">' + eur(m.saldo) + '</div><div class="wcode">' + esc(m.codigo) + '</div><div class="wsub">' + (m.de ? 'De ' + esc(m.de) + ' · ' : '') + 'de ' + eur(m.inicial) + (m.caduca ? ' · válido hasta el ' + fd(m.caduca) : '') + '</div>' + (m.estado === 'Usado' ? '<div class="stamp">USADO</div>' : '') + '</div>').join('') +
      '<div class="card"><b style="color:var(--navy)">¿Tienes un vale regalo?</b><p class="small muted" style="margin-top:2px">Guárdalo aquí para no perderlo. Se descuenta del total cuando pidas tu servicio.</p><div style="display:flex;gap:8px;margin-top:8px"><input class="in" id="gc" placeholder="EM-XXXX-XXXX" style="margin:0;text-transform:uppercase"><button class="btn sm" id="gcb">Añadir</button></div></div>' +
      '<div class="card" id="bcalc"><b style="color:var(--navy);font-size:16px">Calcula tu bono</b><p class="small muted" style="margin:3px 0 8px">Varias limpiezas al año para tu vehículo, con descuento. Pagas el 50 % para activarlo y el resto poco a poco en cada visita.</p>' +
      '<div class="seg">' + [['auto', 'Autocaravana / camper'], ['coche', 'Coche']].map(x => '<button data-bt="' + x[0] + '" class="' + (BQ.tipo === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      (BQ.tipo === 'coche' ? '<label class="f">Tamaño del coche<select class="in" id="bcv">' + CARS.map((c, i) => '<option value="' + i + '"' + (i === BQ.cv ? ' selected' : '') + '>' + c[0] + '</option>').join('') + '</select></label>' :
      '<label class="f">Tu vehículo<select class="in" id="bv">' + NAMES.map((n, i) => '<option value="' + i + '"' + (i === BQ.v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
      '<div class="h">Antigüedad</div><div class="seg" id="ba">' + [[0, 'Hasta 5 años'], [10, '5 a 10'], [25, 'Más de 10']].map(x => '<button data-ba="' + x[0] + '" class="' + (BQ.a === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>') +
      '<div class="h">Tipo de limpieza</div><div class="seg">' + [['estandar', 'Estándar'], ['intensiva', 'Intensiva']].map(x => '<button data-bb="' + x[0] + '" class="' + (BQ.base === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<div class="h">Bono</div>' + Object.keys(BONOS).map(k => { const c = bcalc(k); return '<button class="opt' + (BQ.bono === k ? ' on' : '') + '" data-bk="' + esc(k) + '"><span class="dot"></span><span class="t"><b>' + esc(k) + ' · ' + c.visitas + ' visitas · −' + c.pct + ' %</b><span>' + esc(c.comp.map(x => x.n + ' × ' + x.srv.toLowerCase()).join(' + ')) + '</span></span><span class="p">' + eur(c.total) + '</span></button>'; }).join('') +
      (() => { const c = bcalc(BQ.bono); return '<div class="lines" style="margin-top:8px"><div><span>Precio sin bono</span><b style="text-decoration:line-through;color:var(--muted)">' + eur(c.bruto) + '</b></div><div class="d"><span>Te ahorras (−' + c.pct + ' %)</span><b>' + eur(c.bruto - c.total) + '</b></div><div class="tt"><span>Tu bono</span><b>' + eur(c.total) + '</b></div><div style="border:0"><span>Para activarlo (50 %)</span><b>' + eur(c.total / 2) + '</b></div></div>'; })() +
      '<label class="f" style="margin-top:8px">Matrícula del vehículo<input class="in" id="bm" placeholder="1234 ABC" style="text-transform:uppercase"></label>' +
      (BQ.tipo === 'coche' ? '<label class="f" style="margin-top:8px">Segundo coche (opcional)<input class="in" id="bm2" placeholder="Otra matrícula" style="text-transform:uppercase"></label><p class="small muted" style="margin-top:4px">Puedes compartir el bono entre dos coches tuyos. El precio se calcula con el más grande: elige arriba ese tamaño.</p>' : '') +
      '<details style="margin-top:8px"><summary>Condiciones del bono</summary><ul class="prep"><li>Va unido a <b>un vehículo</b> (su matrícula) y a ti. No se puede usar en otro vehículo ni pasar a otra persona.</li><li>Pagas el <b>50 % para activarlo</b> y el resto repartido en cada visita.</li><li>Es válido <b>12 meses</b> desde que se activa. Si al final te queda alguna visita, escríbenos y buscamos una solución. <b>No se devuelve el dinero.</b></li><li>El precio es para el vehículo en <b>estado habitual</b>. Si en la primera visita necesita una limpieza de recuperación, te avisamos del suplemento antes de empezar.</li><li>No se suma al −10 % de bienvenida ni a otras ofertas: el bono ya tiene su descuento.</li></ul></details>' +
      '<label class="ck" style="margin-top:8px"><input type="checkbox" id="bok"> <span>He leído y acepto las condiciones del bono.</span></label>' +
      '<button class="btn" id="bgo" style="margin-top:10px">Lo quiero</button></div>';
  } else {
    h = '<div class="card" style="display:flex;flex-direction:column;gap:10px"><b style="color:var(--navy)">Mis datos</b>' +
      '<label class="f">Nombre y apellidos<input class="in" id="dn" value="' + esc(me.cuenta.nombre) + '"></label>' +
      '<label class="f">Teléfono<input class="in" id="dt" type="tel" value="' + esc(me.cuenta.telefono || '') + '"></label>' +
      '<label class="f">Correo (con él entras)<input class="in" id="de" type="email" value="' + esc(me.cuenta.email) + '"></label>' +
      '<button class="btn sm" id="dsv">Guardar mis datos</button><p class="small muted" style="margin-top:-4px">Se actualizan también en nuestra ficha, para avisarte siempre donde toca.</p></div>' +
      '<div class="card"><b style="color:var(--navy)">Mis vehículos</b>' + ((me.vehiculos || []).length ? me.vehiculos.map(v => '<div class="li"><span class="vth">' + vehT(v.tipo) + '</span><div class="g"><b>' + esc(v.matricula || 'Sin matrícula') + '</b><span>' + esc([v.tipo, v.modelo].filter(Boolean).join(' · ')) + '</span></div><button class="ib" style="width:34px;height:34px" data-vdel="' + esc(v.id) + '" aria-label="Quitar">✕</button></div>').join('') : '<p class="small muted" style="margin-top:4px">Añade tus vehículos y pide presupuesto para cada uno en un toque.</p>') +
      '<details style="margin-top:8px"><summary>+ Añadir vehículo</summary><label class="f" style="margin-top:8px">Tipo<select class="in" id="vt">' + NAMES.concat(CARS.map(c => c[0])).map(n => '<option>' + n + '</option>').join('') + '</select></label><label class="f" style="margin-top:8px">Marca y modelo<input class="in" id="vm"></label><label class="f" style="margin-top:8px">Matrícula (opcional)<input class="in" id="vp" style="text-transform:uppercase"></label><button class="btn sm" id="vadd" style="margin-top:8px">Guardar vehículo</button></details></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px"><b style="color:var(--navy)">Preferencias</b>' +
      '<label class="ck"><input type="checkbox" id="of"' + (me.cuenta.ofertas ? ' checked' : '') + '> <span>Recibir ofertas exclusivas por correo</span></label>' +
      '<details><summary>Cambiar contraseña</summary><label class="f" style="margin-top:8px">Actual<input class="in" type="password" id="pa"></label><label class="f" style="margin-top:8px">Nueva<input class="in" type="password" id="pn" autocomplete="new-password"></label><button class="btn sm" id="pwb" style="margin-top:8px">Guardar</button></details>' +
      '<button class="btn ghost" id="out">Cerrar sesión</button></div><p class="small muted center">¿Dudas? Llámanos al <a href="tel:614065526">614 065 526</a></p>';
  }
  if (tab === 'inicio') h = h.replace('<div id="cxa"></div>', '<div id="cxa"></div>' + todoAMano(me));
  if (tab === 'monedero') h = '<div id="invx">' + (S.inv ? invitaHtml(S.inv) : '') + '</div>' + h;
  if (tab === 'cuenta') h = perfilTop(me) + h;
  APP.innerHTML = top(saludo(me), subArea(me), null) + '<div class="pad">' + (S.preview ? '<p class="note warn">👁️ Estás viendo el área tal como la ve este cliente. No se puede cambiar nada.</p>' : '') + confirmaHtml(me) + h + '</div><nav class="bnav">' + navHtml(TABS, tab) + '</nav>';
  confirmaBind(me);
  $$('[data-tab]').forEach(b => b.onclick = () => { window.scrollTo(0, 0); viewArea(b.dataset.tab); });
  $$('[data-gotab]').forEach(a => a.onclick = e => { e.preventDefault(); window.scrollTo(0, 0); viewArea(a.dataset.gotab, true); });
  $$('[data-docf]').forEach(b => b.onclick = () => { DOCF = b.dataset.docf; viewArea('docs', true); });
  $$('[data-ddel]').forEach(b => b.onclick = async e => {   // v4.45 · solo puede borrar lo que ha enviado él; lo nuestro no
    e.stopPropagation(); e.preventDefault();
    if (!confirm('¿Borrar este documento que nos enviaste? Ya no lo verás aquí.')) return;
    try { const r = await api('cDocBorrar', { id: b.dataset.ddel }); S.me.documentos = r.documentos; toast('Documento borrado'); viewArea('docs', true); } catch (er) { toast(er.message, true); }
  });
  if ($('#dsb')) $('#dsb').onclick = () => {   // v4.43 · el cliente nos envía un documento
    const f = ($('#dsf').files || [])[0], b = $('#dsb');
    if (!f) return toast('Elige un archivo.', true);
    if (!/\.(pdf|jpe?g|png|docx?)$/i.test(f.name)) return toast('Solo PDF, JPG, PNG o Word.', true);
    if (f.size > 10 * 1024 * 1024) return toast('El archivo pasa de 10 MB.', true);
    const rd = new FileReader(); busy(b, true, 'Enviando…');
    rd.onload = async () => { try { const r = await api('cDocSubir', { nombre: f.name, data: rd.result, nota: $('#dsn').value }); toast('¡Recibido! Ya lo tenemos.'); S.me.documentos = r.documentos; DOCF = 'todo'; viewArea('docs', true); } catch (e) { busy(b, false); toast(e.message, true); } };
    rd.onerror = () => { busy(b, false); toast('No he podido leer el archivo.', true); };
    rd.readAsDataURL(f);
  };
  if ($('#tobcalc')) $('#tobcalc').onclick = () => $('#bcalc').scrollIntoView({ behavior: 'smooth' });
  bindTiles(); if ($('#cxa')) cExtraLoad(); asisPos(); areaBind(me, tab);
  if (tab === 'colab') colabPanel($('#bizb'));
  if ($('#cxhome')) api('cColab', {}).then(x => { const b = $('#cxhome'); if (!b) return; const t = (x.embudo && x.embudo.total) || {};
    b.innerHTML = (x.pendienteAceptar ? '<span class="pill w">● Falta aceptar las condiciones</span>' : '<span class="pill">● Enlace activo</span>') +
      '<div class="vmr"><span>👀 <b>' + (t.visitas || 0) + '</b> visitas</span><span>📝 <b>' + (t.presupuestos || 0) + '</b> presupuestos</span><span>💶 <b>' + eur(x.ano || 0) + '</b> este año</span></div>' +
      (x.pendiente ? '<span>Pendiente de liquidar: <b>' + eur(x.pendiente) + '</b></span>' : ''); }).catch(() => { const b = $('#cxhome'); if (b) b.innerHTML = '<span>Tus visitas, presupuestos y comisiones, en tu panel.</span>'; });
  $$('[data-file]').forEach(el => el.onclick = async () => { toast('Preparando el PDF…'); try { const x = await api('cFile', { kind: el.dataset.file, id: el.dataset.id }); const a = document.createElement('a'); a.href = x.data; a.download = x.name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { toast(e.message, true); } });
  const redraw = () => { const y = window.scrollY; viewArea('monedero', true).then(() => window.scrollTo(0, y)); };
  if ($('#bv')) $('#bv').onchange = e => { BQ.v = Number(e.target.value); redraw(); };
  if ($('#bcv')) $('#bcv').onchange = e => { BQ.cv = Number(e.target.value); redraw(); };
  $$('[data-bt]').forEach(b => b.onclick = () => { BQ.tipo = b.dataset.bt; redraw(); });
  $$('[data-ba]').forEach(b => b.onclick = () => { BQ.a = Number(b.dataset.ba); redraw(); });
  $$('[data-bb]').forEach(b => b.onclick = () => { BQ.base = b.dataset.bb; redraw(); });
  $$('[data-bk]').forEach(b => b.onclick = () => { BQ.bono = b.dataset.bk; redraw(); });
  if ($('#bgo')) $('#bgo').onclick = async () => { const b = $('#bgo'); if (!$('#bok').checked) return toast('Acepta las condiciones del bono.', true); busy(b, true); try { await api('cBonoPedir', { tipo: BQ.tipo === 'coche' ? 'coche' : '', v: BQ.v, cv: BQ.cv, a: BQ.a, base: BQ.base, bono: BQ.bono, matricula: $('#bm').value, matricula2: ($('#bm2') || {}).value || '', acepto: true }); toast('¡Bono reservado! Te hemos enviado los datos de pago.'); S.me = null; window.scrollTo(0, 0); viewArea('monedero'); } catch (e) { busy(b, false); toast(e.message, true); } };
  $$('[data-bono]').forEach(el => el.onclick = () => go('bono=' + el.dataset.bono));
  $$('[data-paid]').forEach(b => b.onclick = async () => { busy(b, true); try { await api('cBonoAviso', { id: b.dataset.paid, como: 'Bizum/transferencia' }); toast('¡Gracias! Lo comprobamos y te avisamos al activarlo.'); busy(b, false); b.textContent = 'Aviso enviado ✓'; b.disabled = true; } catch (e) { busy(b, false); toast(e.message, true); } });
  if ($('#gcb')) $('#gcb').onclick = async () => { try { await api('cCanjear', { codigo: $('#gc').value }); toast('¡Vale añadido!'); viewArea('monedero'); } catch (e) { toast(e.message, true); } };
  if ($('#of')) $('#of').onchange = async e => { try { await api('cSave', { ofertas: e.target.checked }); toast('Guardado'); } catch (x) { toast(x.message, true); } };
  if ($('#vadd')) $('#vadd').onclick = async () => { try { await api('cVehSave', { tipo: $('#vt').value, modelo: $('#vm').value, matricula: $('#vp').value }); toast('Vehículo guardado'); S.me = null; viewArea('cuenta'); } catch (e) { toast(e.message, true); } };
  $$('[data-vdel]').forEach(b => b.onclick = async () => { if (!confirm('¿Quitar este vehículo?')) return; try { await api('cVehSave', { id: b.dataset.vdel, borrar: true }); S.me = null; viewArea('cuenta'); } catch (e) { toast(e.message, true); } });
  if ($('#dsv')) $('#dsv').onclick = async () => { try { const r = await api('cSave', { nombre: $('#dn').value.trim(), telefono: $('#dt').value.trim(), email: $('#de').value.trim() }); S.cuenta = r.cuenta; LS.set('cuenta', r.cuenta); toast('Datos guardados'); S.me = null; viewArea('cuenta'); } catch (x) { toast(x.message, true); } };
  if ($('#pwb')) $('#pwb').onclick = async () => { try { await api('cSave', { actual: $('#pa').value, password: $('#pn').value }); toast('Contraseña cambiada'); } catch (x) { toast(x.message, true); } };
  if ($('#out')) $('#out').onclick = () => { S.me = null; logout(); };
}
async function viewBiz(me, tab) {
  const esCol = !!me.cuenta.colab, TABS = [];
  if (me.esEmpresa) TABS.push(['inicio', 'Inicio'], ['docs', 'Documentos']);   // v4.42: también su parte de cliente
  if (me.portal) TABS.push(['flota', 'Mi flota']);
  if (esCol) TABS.push(['colab', 'Colaborador']);
  TABS.push(['cuenta', 'Cuenta']);
  if (!TABS.some(t => t[0] === tab)) tab = TABS[0][0];
  if (!S.preview) LS.set('tab', tab);
  let h = '';
  if (tab === 'flota') {
    h = '<div class="card center" style="display:flex;flex-direction:column;gap:10px"><b style="color:var(--navy);font-size:17px">' + esc(me.empresa || 'Tu empresa') + '</b><p class="small muted" style="margin:0">Vehículos, fotos, albaranes, incidencias' + (me.cuenta.tipo === 'empresa' ? ' y lo que tengas permitido' : '') + '. Se abre la app de vuestra flota.</p><button class="btn" id="bflota">Abrir mi flota</button></div>';
  } else if (tab === 'colab') {
    h = '<div class="spin"></div>';
  } else {
    h = '<div class="card" style="display:flex;flex-direction:column;gap:10px"><b style="color:var(--navy)">Mis datos</b>' +
      '<label class="f">Nombre<input class="in" id="dn" value="' + esc(me.cuenta.nombre) + '"></label>' +
      '<label class="f">Teléfono<input class="in" id="dt" type="tel" value="' + esc(me.cuenta.telefono || '') + '"></label>' +
      '<label class="f">Correo (con él entras)<input class="in" id="de" type="email" value="' + esc(me.cuenta.email) + '"></label>' +
      '<button class="btn sm" id="dsv">Guardar mis datos</button></div>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px"><details><summary>Cambiar contraseña</summary><label class="f" style="margin-top:8px">Actual<input class="in" type="password" id="pa"></label><label class="f" style="margin-top:8px">Nueva<input class="in" type="password" id="pn" autocomplete="new-password"></label><button class="btn sm" id="pwb" style="margin-top:8px">Guardar</button></details><button class="btn ghost" id="out">Cerrar sesión</button></div><p class="small muted center">¿Dudas? Llámanos al <a href="tel:614065526">614 065 526</a></p>';
  }
  APP.innerHTML = top(saludo(me), subArea(me), null) + '<div class="pad">' + confirmaHtml(me) + (TABS.length > 1 ? '<div class="seg">' + TABS.map(t => '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' : '') + '<div id="bizb">' + h + '</div></div>';
  confirmaBind(me);
  $$('[data-tab]').forEach(b => b.onclick = () => viewArea(b.dataset.tab, true));
  if ($('#bflota')) $('#bflota').onclick = async () => { const b = $('#bflota'); if (S.preview) return toast('En la vista previa no se abre la flota.', true); busy(b, true); try { const r = await api('cPortal', {}); location.href = 'index.html' + r.url.slice(r.url.indexOf('#')); } catch (e) { busy(b, false); toast(e.message, true); } };
  if ($('#dsv')) $('#dsv').onclick = async () => { try { const r = await api('cSave', Object.assign({ nombre: $('#dn').value.trim(), email: $('#de').value.trim() }, $('#dt').value.trim() ? { telefono: $('#dt').value.trim() } : {})); S.cuenta = r.cuenta; LS.set('cuenta', r.cuenta); toast('Datos guardados'); S.me = null; viewArea('cuenta'); } catch (x) { toast(x.message, true); } };
  if ($('#pwb')) $('#pwb').onclick = async () => { try { await api('cSave', { actual: $('#pa').value, password: $('#pn').value }); toast('Contraseña cambiada'); } catch (x) { toast(x.message, true); } };
  if ($('#out')) $('#out').onclick = () => { S.me = null; logout(); };
  if (tab === 'colab') colabPanel($('#bizb'));
}
async function colabPanel(box) {
  let x; try { x = await api('cColab', {}); } catch (e) { box.innerHTML = '<div class="card"><p class="small" style="color:var(--bad)">' + esc(e.message) + '</p></div>'; return; }
  const prevCond = x.pendienteAceptar && S.preview ? '<div class="card cfull" style="border-left:4px solid #a8842f"><b style="color:var(--navy)">👁️ Vista previa</b><p class="small" style="margin:4px 0 8px">Lo primero que verá al entrar es esta pantalla de condiciones para aceptarlas. Su enlace y su QR se activan al aceptar. Debajo tienes lo que verá después.</p><details class="qi"><summary>Ver las condiciones que aceptará</summary><ol>' + x.condiciones.map(c => '<li><b>' + esc(c[0]) + ':</b> ' + esc(c[1]) + '</li>').join('') + '</ol></details></div>' : '';
  if (x.pendienteAceptar && !S.preview) {
    box.innerHTML = '<div class="card"><b style="color:var(--navy);font-size:17px">Condiciones de colaboración</b><p class="small muted" style="margin:4px 0 0">Léelas y acéptalas para activar tu enlace y tu QR.</p>' + x.condiciones.map((c, i) => '<div class="cond"><b>' + (i + 1) + '. ' + esc(c[0]) + '</b><p class="small" style="margin:4px 0 0">' + esc(c[1]) + '</p></div>').join('') +
      '<label class="f" style="margin-top:12px">Tu nombre completo<input class="in" id="anom" value="' + esc(S.me && S.me.cuenta ? S.me.cuenta.nombre : '') + '"></label><label class="check" style="margin-top:10px"><input type="checkbox" id="aok"> He leído y acepto las condiciones de colaboración (versión ' + esc(x.condV) + ')</label><button class="btn" id="ago" style="margin-top:10px">Aceptar y activar mi enlace</button></div>';
    $('#ago', box).onclick = async () => { const b = $('#ago', box); if (S.preview) return toast('Vista de dirección: aquí el colaborador acepta.', true); busy(b, true); try { await api('cColabAcepta', { acepto: $('#aok', box).checked, nombre: $('#anom', box).value }); toast('¡Listo! Ya tienes tu enlace.'); colabPanel(box); } catch (e) { busy(b, false); toast(e.message, true); } };
    return;
  }
  const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=' + encodeURIComponent(x.enlace);
  const bar = (v, t) => '<div class="cbar"><i style="width:' + Math.min(100, Math.round(100 * v / t)) + '%"></i></div>';
  box.innerHTML = prevCond + (x.enlace || prevCond ? '' : '<p class="note cfull" style="margin-bottom:10px">Su enlace y su QR aparecerán aquí cuando acepte las condiciones.</p>') +
    (x.enlace ? '<div class="card cfull">' : '<div class="card" hidden>') + '<b style="color:var(--navy)">Tu enlace</b><p class="small muted" style="margin:2px 0 8px">Compártelo o enseña el QR. Quien pida presupuesto desde aquí queda asociado a ti.</p><div style="display:flex;gap:12px;align-items:center"><img src="' + qr + '" alt="QR" style="width:110px;height:110px;border-radius:10px;border:1px solid #e3e8ef"><div style="flex:1;min-width:0"><div class="small" style="word-break:break-all">' + esc(x.enlace) + '</div><button class="btn sm" id="ccp" style="margin-top:8px">Copiar enlace</button> <a class="btn sm ghost" href="' + qr + '" target="_blank" rel="noopener" style="margin-top:8px">Descargar QR</a></div></div><p class="small muted" style="margin-top:8px">Tu código: <b>' + esc(x.codigo) + '</b></p></div>' + embudoHtml(x.embudo) +
    (x.tramos ? '<div class="card"><b style="color:var(--navy)">Tu tramo este año: ' + x.tramo.pct + ' %</b><p class="small" style="margin:4px 0 0">Tus clientes llevan <b>' + eur(x.tramo.facturado) + '</b> facturados en ' + new Date().getFullYear() + ' (sin IVA).</p>' + (x.tramo.siguiente ? '<p class="small muted" style="margin:4px 0 0">Te faltan <b>' + eur(x.tramo.falta) + '</b> para pasar al <b>' + x.tramo.siguiente[1] + ' %</b>' + (x.tramo.siguiente[0] === x.tramo.premio[0] ? ' y ganar <b>' + eur(x.tramo.premio[1]) + ' de premio</b>' : '') + '.</p>' + bar(x.tramo.facturado, x.tramo.siguiente[0]) : '<p class="small" style="margin:4px 0 0">🏆 Estás en el tramo más alto.</p>') + '<div class="tr3" style="margin-top:10px">' + x.tramo.tabla.map(t => '<div' + (t[1] === x.tramo.pct ? ' style="background:#e6f4ec;border:2px solid #1f7a55"' : '') + '><b>' + t[1] + ' %</b><span class="small">' + (t[0] ? 'desde ' + eur(t[0]).replace(',00', '') : 'al empezar') + '</span></div>').join('') + '</div></div>' : '') +
    '<div class="card"><b style="color:var(--navy)">Tus comisiones' + (x.tramos ? '' : ' · ' + esc(x.pct) + ' %') + '</b><div class="lines" style="margin-top:6px"><div><span>Este mes</span><b>' + eur(x.mes) + '</b></div><div><span>Este año</span><b>' + eur(x.ano) + '</b></div><div class="d"><span>Pendiente de liquidar</span><b>' + eur(x.pendiente) + '</b></div><div style="border:0"><span>Ya pagado</span><b>' + eur(x.pagado) + '</b></div></div><p class="small muted" style="margin-top:6px">' + (x.anual ? 'Ganáis ' + (x.tramos ? 'vuestro porcentaje' : 'el ' + esc(x.pct) + ' %') + ' (sin IVA) de cada servicio hecho y cobrado' + (x.lugar ? ' en ' + esc(x.lugar) : ' a vuestros clientes') + '. Se acumula todo el año. Al cierre, a final de ' + esc(x.cierreMes || 'noviembre') + ', te enviamos el resumen y nos envías una sola factura.' : 'Ganas ' + (x.tramos ? 'tu porcentaje' : 'el ' + esc(x.pct) + ' %') + ' de lo que factura cada cliente que traes (sin IVA), durante sus primeros 12 meses. Cada mes te enviamos la liquidación' + (x.empresa ? ' y tú nos envías tu factura por ese importe.' : ' y te lo ingresamos' + (x.cobro ? ' por ' + esc(x.cobro.metodo) : '') + '.')) + '</p></div>' + (x.anual ? campColabHtml(x) : '') +
    (x.objetivos.length ? '<div class="card"><b style="color:var(--navy)">Tus objetivos</b>' + x.objetivos.map(o => '<div style="margin-top:10px"><b class="small">' + esc(o.titulo || 'Objetivo') + '</b>' + (o.premio ? '<span class="small muted"> · ' + esc(o.premio) + '</span>' : '') + (o.hasta ? '<div class="small muted">Hasta el ' + fday(o.hasta) + '</div>' : '') + (o.clientes ? '<div class="small" style="margin-top:4px">Clientes: ' + o.llevaClientes + ' de ' + o.clientes + '</div>' + bar(o.llevaClientes, o.clientes) : '') + (o.facturacion ? '<div class="small" style="margin-top:4px">Facturación: ' + eur(o.llevaFacturacion) + ' de ' + eur(Number(o.facturacion)) + '</div>' + bar(o.llevaFacturacion, Number(o.facturacion)) : '') + '</div>').join('') + '</div>' : '') +
    (x.anual ? '' : '<div class="card"><b style="color:var(--navy)">Clientes que has traído</b>') + (x.anual ? '' : x.clientes.length ? x.clientes.map(c => '<div class="li"><div class="g"><b>' + esc(c.nombre) + '</b><span>Desde el ' + fday(c.desde) + ' · ' + c.servicios + (c.servicios === 1 ? ' servicio' : ' servicios') + '</span></div></div>').join('') : '<p class="small muted" style="margin-top:4px">Aún ninguno. ¡Comparte tu enlace!</p>') + (x.anual ? '' : '</div>') +
    (x.acuerdo ? acuerdoHtml(x) + '<div class="card cfull" id="recepbox"><b style="color:var(--navy)">🔑 Accesos para tu equipo</b><div class="spin" style="margin:12px auto"></div></div>' : '<a class="card" href="#guia" style="display:block;text-decoration:none"><b style="color:var(--navy)">📘 Guía del colaborador</b><p class="small muted" style="margin:2px 0 0">Consejos para recomendarnos y un mensaje listo para WhatsApp.</p></a>') +
    (x.comisiones.length ? '<div class="card cfull"><b style="color:var(--navy)">Movimientos</b>' + x.comisiones.slice(0, 40).map(k => '<div class="li"><div class="g"><b>' + eur(k.importe) + '</b><span>' + fday(k.fecha) + ' · ' + esc(k.cliente) + ' · ' + esc(k.pct) + ' % de ' + eur(k.base) + '</span></div><span class="st ' + (k.estado === 'Liquidada' ? 'ok' : '') + '">' + esc(k.estado) + '</span></div>').join('') + '</div>' : '');
  $('#ccp', box).onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(x.enlace) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(x.enlace));
  box.classList.toggle('cgrid', !!x.acuerdo); document.body.classList.toggle('wcol', !!x.acuerdo);
  if (x.acuerdo) accPanel($('#recepbox', box));
}
/* v4.41 · Tu enlace en números: visitas → presupuestos → servicios → ganado, mes a mes */
function embudoHtml(e) {
  if (!e || !e.meses) return '';
  const mes = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' }).replace('.', '');
  const ser = [['visitas', '👀', 'Visitas a tu enlace', 'Personas que han abierto tu enlace o tu QR', '#7fa9c9'], ['presupuestos', '📝', 'Presupuestos pedidos', '', '#c9a24c'], ['servicios', '✅', 'Servicios hechos', 'Hechos y cobrados', '#1f7a55'], ['ganado', '💶', 'Has ganado', 'Tu comisión, sin IVA', '#16405f']];
  const conv = { presupuestos: e.conv.presupuestos !== null ? e.conv.presupuestos + ' % de las visitas' : '', servicios: e.conv.servicios !== null ? e.conv.servicios + ' % de los presupuestos' : '' };
  const tile = s => {
    const max = Math.max(1, ...e.meses.map(m => m[s[0]]));
    return '<div class="emb"><div class="emh"><span>' + s[1] + '</span><small>' + s[2] + '</small></div>' +
      '<b>' + (s[0] === 'ganado' ? eur(e.total.ganado) : e.total[s[0]]) + '</b><small class="emc">' + (conv[s[0]] || s[3]) + '</small>' +
      '<div class="emg">' + e.meses.map(m => '<i title="' + esc(mes(m.mes)) + ': ' + (s[0] === 'ganado' ? eur(m[s[0]]) : m[s[0]]) + '" style="height:' + (m[s[0]] ? Math.round(6 + 34 * m[s[0]] / max) : 3) + 'px;background:' + (m[s[0]] ? s[4] : '#e3e8ef') + (m.mes === e.mesActual ? ';outline:2px solid ' + s[4] + '33' : '') + '"></i>').join('') + '</div>' +
      '<div class="eml"><small>' + esc(mes(e.meses[0].mes)) + '</small><small>' + esc(mes(e.meses[e.meses.length - 1].mes)) + '</small></div></div>';
  };
  return '<div class="card cfull"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><b style="color:var(--navy)">📊 Tu enlace en números</b><span class="small muted">' + esc(mes(e.meses[0].mes)) + ' ' + e.meses[0].mes.slice(0, 4) + ' – ' + esc(mes(e.meses[11].mes)) + ' ' + e.meses[11].mes.slice(0, 4) + '</span></div>' +
    '<div class="embs">' + ser.map(tile).join('') + '</div>' +
    '<p class="small muted" style="margin:8px 0 0">De quien abre tu enlace a quien pide presupuesto, y de ahí a los servicios que se hacen. Cada barra es un mes.' + (e.desde ? ' Las visitas se cuentan desde el ' + fday(e.desde) + '.' : '') + '</p></div>';
}
/* v4.38 · Empresas con acuerdo propio (CapFun): su acuerdo y el acceso de recepción, que controla la dirección */
function acuerdoHtml(x) {
  const ac = x.acepta;
  return '<div class="card' + (x.anual ? '' : ' cfull') + '"><b style="color:var(--navy)">📄 Tu acuerdo de colaboración</b>' +
    '<p class="small" style="margin:6px 0 0">' + (ac ? 'Condiciones aceptadas por <b>' + esc(ac.nombre || '') + '</b> el ' + fday(String(ac.at).slice(0, 10)) + '.' : 'Pendiente de aceptar las condiciones.') + '</p>' +
    '<details class="qi" style="margin:8px 0 0"><summary>Ver las condiciones</summary><ol>' + (x.condicionesAcuerdo || []).map(c => '<li><b>' + esc(c[0]) + ':</b> ' + esc(c[1]) + '</li>').join('') + '</ol></details>' +
    '<div class="rbtn" style="margin-top:8px">' + (x.contrato ? '<a class="btn sm ghost" href="' + esc(x.contrato) + '" target="_blank" rel="noopener">📎 Contrato firmado</a>' : '') + (x.material ? '<a class="btn sm ghost" href="' + esc(x.material) + '" target="_blank" rel="noopener">🗂️ Material para descargar</a>' : '') + '</div>' +
    (x.contrato ? '' : '<p class="small muted" style="margin:8px 0 0">El contrato firmado aparecerá aquí.</p>') + (x.material ? '<p class="small muted" style="margin:6px 0 0">Cartel, QR e imágenes para vuestro negocio.</p>' : '') + '</div>';
}
/* v4.42 · Accesos para la gente del colaborador (recepción, jefe de taller, mecánico…): cada uno con sus permisos */
async function accPanel(el, r0) {
  if (!el) return;
  let r = r0; if (!r) { try { r = await api('cAccesos', {}); } catch (e) { el.innerHTML = '<b style="color:var(--navy)">🔑 Accesos para tu equipo</b><p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; return; } }
  const P = {}; r.permisos.forEach(p => P[p[0]] = p[1]);
  const run = async (b, d, msg) => { if (S.preview) return toast('Esta vista es solo para mirar. Los accesos los crea él desde su cuenta, o tú en el CRM: ficha › Colaborador › 🔑 Accesos.', true); busy(b, true); try { const n = await api('cAccesos', d); toast(msg); accPanel(el, n); } catch (e) { busy(b, false); toast(e.message, true); } };
  const mail = a => 'mailto:?subject=' + encodeURIComponent('Tu acceso · Efecto Mariposa Clean') + '&body=' + encodeURIComponent('Hola:\n\nEste es tu acceso (' + a.nombre + ') para ver los servicios de limpieza de Efecto Mariposa Clean. Guárdalo en favoritos:\n\n' + a.url + '\n\nNo hace falta contraseña. Si lo pierdes, pídeme uno nuevo.\n\nGracias.');
  el.innerHTML = '<div class="rcols"><div><b style="color:var(--navy)">🔑 Accesos para tu equipo</b>' +
    '<p class="small" style="margin:4px 0 8px">Tú decides quién entra y qué ve. Cada acceso es un enlace privado, sin contraseña. Si alguien deja de necesitarlo, cámbialo o bórralo y el anterior deja de funcionar.' + (r.pendientes ? ' Ahora mismo hay <b>' + r.pendientes + '</b> ' + (r.pendientes === 1 ? 'cliente esperando confirmación' : 'clientes esperando confirmación') + '.' : '') + '</p>' +
    (r.accesos.length ? r.accesos.map(a => '<div class="acc"><div class="rh"><b>' + esc(a.nombre) + '</b></div><div class="accp">' + a.permisos.map(p => '<span>' + esc(P[p] || p) + '</span>').join('') + '</div>' +
      '<div class="small" style="word-break:break-all;background:#f6f8f9;border-radius:10px;padding:8px 10px;margin-top:6px">' + esc(a.url) + '</div>' +
      '<div class="rbtn"><button class="btn sm" data-acp="' + esc(a.id) + '">Copiar enlace</button><a class="btn sm ghost" href="' + mail(a) + '">Enviar por correo</a><button class="btn sm ghost" data-acn="' + esc(a.id) + '">Cambiar enlace</button></div>' +
      '<details class="qi" style="margin:6px 0 0"><summary>Editar permisos o borrar</summary><div class="accf"><label class="f">Nombre<input class="in" data-acnom="' + esc(a.id) + '" value="' + esc(a.nombre) + '" maxlength="60"></label>' + r.permisos.map(p => '<label class="ck"><input type="checkbox" data-acper="' + esc(a.id) + '" value="' + esc(p[0]) + '"' + (a.permisos.indexOf(p[0]) >= 0 ? ' checked' : '') + '> <span>' + esc(p[1]) + '</span></label>').join('') +
      '<div class="rbtn"><button class="btn sm" data-acsv="' + esc(a.id) + '">Guardar</button><button class="btn sm ghost" data-acdel="' + esc(a.id) + '" style="color:var(--bad)">Borrar acceso</button></div></div></details></div>').join('') : '<p class="small muted">Todavía no hay accesos.</p>') +
    '<details class="qi" style="margin:10px 0 0"><summary>Crear un acceso nuevo</summary><div class="accf"><label class="f">Para quién<input class="in" id="acnn" maxlength="60" placeholder="Ej.: Recepción, Jefe de taller, Mecánicos"></label>' + r.permisos.map(p => '<label class="ck"><input type="checkbox" data-acnp value="' + esc(p[0]) + '"' + (p[0] !== 'dinero' && (p[0] !== 'confirmar' || (r.sede && r.sede.confirmar)) ? ' checked' : '') + '> <span>' + esc(p[1]) + '</span></label>').join('') + '<button class="btn sm" id="acnew" style="margin-top:6px">Crear acceso</button></div></details></div>' +
    '<div class="rlast"><b style="color:var(--navy);display:block">Últimas confirmaciones</b>' + (r.recientes.length ? r.recientes.map(c => '<div class="li"><div class="g"><b>' + esc(String((r.sede && r.sede.corto) || 'Ref.').replace(/^./, x => x.toUpperCase())) + ' ' + esc(c.parcela) + '</b><span>' + esc(c.por) + (c.at ? ' · ' + new Date(c.at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '</span></div><span class="st ' + (c.estado === 'si' ? 'ok' : '') + '">' + (c.estado === 'si' ? 'Cliente' : 'No cliente') + '</span></div>').join('') : '<p class="small muted" style="margin-top:4px">Todavía no hay ninguna.</p>') + '</div></div>';
  const find = id => r.accesos.find(a => a.id === id);
  $$('[data-acp]', el).forEach(b => b.onclick = () => { const u = find(b.dataset.acp).url; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(u)); });
  $$('[data-acn]', el).forEach(b => b.onclick = () => { if (!S.preview && !confirm('¿Cambiar este enlace? El actual dejará de funcionar y tendrás que pasar el nuevo.')) return; run(b, { op: 'cambiar', acceso: b.dataset.acn }, 'Enlace nuevo listo'); });
  $$('[data-acdel]', el).forEach(b => b.onclick = () => { if (!S.preview && !confirm('¿Borrar este acceso? Dejará de funcionar.')) return; run(b, { op: 'borrar', acceso: b.dataset.acdel }, 'Acceso borrado'); });
  $$('[data-acsv]', el).forEach(b => b.onclick = () => { const id = b.dataset.acsv; run(b, { op: 'editar', acceso: id, nombre: $('[data-acnom="' + id + '"]', el).value, permisos: $$('[data-acper="' + id + '"]', el).filter(c => c.checked).map(c => c.value) }, 'Guardado'); });
  if ($('#acnew', el)) $('#acnew', el).onclick = () => run($('#acnew', el), { op: 'nuevo', nombre: $('#acnn', el).value, permisos: $$('[data-acnp]', el).filter(c => c.checked).map(c => c.value) }, 'Acceso creado: cópialo y pásaselo');
}
async function recepPanel(el) {
  if (!el) return;
  let r; try { r = await api('cCampPanel', {}); } catch (e) { el.innerHTML = '<b style="color:var(--navy)">🛎️ Acceso de recepción</b><p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; return; }
  const asunto = 'Acceso de recepción · Efecto Mariposa Clean', cuerpo = 'Hola:\n\nEste es el enlace para confirmar qué clientes del camping han pedido la limpieza de su vehículo. Guárdalo en favoritos del ordenador de recepción:\n\n' + r.url + '\n\nSolo hay que pulsar «Sí, es cliente» o «No es cliente». No muestra ningún importe.\n\nGracias.';
  el.innerHTML = '<div class="rcols"><div><b style="color:var(--navy)">🛎️ Acceso de recepción</b>' +
    '<p class="small" style="margin:4px 0 8px">Tú decides quién confirma a los clientes. Comparte este enlace con recepción: solo ven a quién confirmar, <b>sin ningún importe</b>. Si alguien deja de necesitarlo, cámbialo y el anterior deja de funcionar.' + (r.pendientes ? ' Ahora mismo hay <b>' + r.pendientes + '</b> ' + (r.pendientes === 1 ? 'cliente esperando' : 'clientes esperando') + '.' : '') + '</p>' +
    '<div class="small" style="word-break:break-all;background:#f6f8f9;border-radius:10px;padding:8px 10px">' + esc(r.url) + '</div>' +
    '<div class="rbtn"><button class="btn sm" id="rcp">Copiar enlace</button><a class="btn sm ghost" id="rml" href="mailto:?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo.replace(/\\n/g, '\n')) + '">Enviar por correo</a>' +
    '<button class="btn sm ghost" id="rnw">Cambiar enlace</button></div></div>' +
    '<div class="rlast"><b style="color:var(--navy);display:block">Últimas confirmaciones</b>' + (r.recientes.length ? r.recientes.map(c => '<div class="li"><div class="g"><b>Parcela ' + esc(c.parcela) + '</b><span>' + esc(c.por) + (c.at ? ' · ' + new Date(c.at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '</span></div><span class="st ' + (c.estado === 'si' ? 'ok' : '') + '">' + (c.estado === 'si' ? 'Cliente' : 'No cliente') + '</span></div>').join('') : '<p class="small muted" style="margin-top:4px">Todavía no hay ninguna.</p>') + '</div></div>';
  $('#rcp', el).onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(r.url) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(r.url));
  $('#rnw', el).onclick = async () => {
    if (S.preview) return toast('Vista de dirección: aquí lo cambia el camping.', true);
    if (!confirm('¿Cambiar el enlace de recepción? El actual dejará de funcionar y tendrás que pasar el nuevo.')) return;
    const b = $('#rnw', el); busy(b, true); try { await api('cCampPanel', { nuevo: true }); toast('Enlace nuevo listo'); recepPanel(el); } catch (e) { busy(b, false); toast(e.message, true); }
  };
}
/* ---------------- v4.35 · Confirmación del Camping El Escorial ---------------- */
function campColabHtml(x) {
  const max = Math.max(1, ...x.meses.map(m => m.importe));
  const mes = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' }).replace('.', '');
  return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="color:var(--navy)">Acumulado del periodo</b><span class="small muted">' + fday(x.periodo.desde) + ' – ' + fday(x.periodo.hasta) + '</span></div>' +
    '<b style="display:block;font-size:28px;color:var(--navy);margin:4px 0 8px">' + eur(x.acumulado) + '</b>' +
    '<div class="cmes">' + x.meses.map(m => '<div title="' + esc(mes(m.mes)) + ': ' + eur(m.importe) + '"><i style="height:' + Math.round(4 + 56 * m.importe / max) + 'px"></i><small>' + esc(mes(m.mes)) + '</small></div>').join('') + '</div>' +
    '<p class="small muted" style="margin:8px 0 0">Al cierre, el 30 de noviembre, te enviamos el resumen y nos envías una sola factura.</p></div>' +
    '<div class="card"><b style="color:var(--navy)">Servicios del periodo</b>' + (x.servicios.length ? x.servicios.map(v => '<div class="li"><div class="g"><b>' + esc(v.vehiculo || 'Servicio') + '</b><span>' + fday(v.fecha) + ' · base ' + eur(v.base) + '</span></div><b>' + eur(v.importe) + '</b></div>').join('') : '<p class="small muted" style="margin-top:4px">Todavía no hay servicios hechos en el camping este periodo.</p>') + '</div>' +
    '';
}
async function viewRecep(p) {
  APP.innerHTML = top('Tu panel', 'Efecto Mariposa Clean', null) + '<div class="spin"></div>';
  let x; try { x = await api('pCampPanel', { p: p }); } catch (e) { return viewError(e.message); }
  const quien = LS.get('recepQuien', ''), hm = v => v ? new Date(v).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
  const dmy = v => v ? new Date(v).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }) : '';
  const pm = x.permisos || [], ver = pm.indexOf('servicios') >= 0, conf = !!x.confirmar, campo = String(x.campo || 'referencia').replace(/^./, c => c.toUpperCase());
  const S2 = x.servicios || [];
  const pend = S2.filter(c => c.estado === 'pend'), resto = S2.filter(c => c.estado !== 'pend');
  const ficha = c => '<div class="rsv2 ' + esc(c.estado) + '"><div class="rh"><b>' + esc(c.nombre) + '</b><span class="rst">' + esc(c.estadoTxt) + '</span></div>' +
    '<div class="rg"><div><small>Día y hora</small><b>' + (c.dia ? esc(fday(c.dia)) + (c.hora ? ' · ' + esc(c.hora) : '') : 'Por fijar') + '</b></div><div><small>' + esc(campo) + '</small><b>' + esc(c.parcela) + '</b></div><div><small>Vehículo</small><b>' + esc(c.vehiculo) + '</b></div>' + (ver ? '<div><small>De nuestro equipo va</small><b>' + (c.equipo.length ? esc(c.equipo.join(', ')) : 'Se asigna al fijar el día') + '</b></div>' : '') + '</div>' +
    (ver && c.entradas.length ? '<div class="rin">' + c.entradas.map(e => '<span>🟢 Entró ' + esc(dmy(e.entra)) + ' a las <b>' + esc(hm(e.entra)) + '</b>' + (e.sale ? ' · 🔴 salió a las <b>' + esc(hm(e.sale)) + '</b>' : ' · <b>sigue dentro</b>') + '</span>').join('') + '</div>' : '') +
    (conf && c.estado === 'pend' && c.k ? '<div class="grid2" style="margin-top:8px"><button class="btn sm" data-rs="' + esc(c.k) + '">Sí, es cliente</button><button class="btn sm ghost" data-rn="' + esc(c.k) + '">No es cliente</button></div>' : '') + '</div>';
  const N = x.numeros;
  APP.innerHTML = top(x.sede || x.empresa, esc(x.acceso || 'Tu panel'), null) + '<div class="pad">' +
    '<div class="card campc"><img src="' + LOGO + '" alt="" aria-hidden="true" class="cwm"><b style="color:var(--navy);font-size:17px">' + (x.servicios && (conf || ver) ? 'Servicios de limpieza en ' + esc(x.sede) : 'Tus números con Efecto Mariposa') + '</b><p class="small muted" style="margin:4px 0 ' + (conf ? '10px' : '0') + '">' +
      [conf ? 'Confirma solo a quien sea cliente vuestro: hasta entonces no puede reservar.' : '', ver ? 'Aquí ves quién de nuestro equipo va y a qué hora entra y sale.' : '', N ? 'También ves vuestras comisiones y cuánta gente llega por vuestro enlace.' : ''].filter(Boolean).join(' ') + '</p>' +
      (conf ? '<label class="f">Quién confirma (opcional)<input class="in" id="rq" maxlength="60" value="' + esc(quien) + '" placeholder="Tu nombre"></label>' : '') + '</div>' +
    (N ? embudoHtml(N.embudo).replace('card cfull', 'card') + '<div class="card"><b style="color:var(--navy)">Comisiones · ' + esc(N.pct) + ' %</b><div class="lines" style="margin-top:6px"><div><span>Este mes</span><b>' + eur(N.mes) + '</b></div><div><span>Este año</span><b>' + eur(N.ano) + '</b></div><div class="d"><span>Pendiente de liquidar</span><b>' + eur(N.pendiente) + '</b></div><div style="border:0"><span>Ya pagado</span><b>' + eur(N.pagado) + '</b></div></div></div>' : '') +
    (conf ? '<div class="card"><b style="color:var(--navy)">Pendientes de confirmar' + (pend.length ? ' (' + pend.length + ')' : '') + '</b>' + (pend.length ? pend.map(ficha).join('') : '<p class="small muted" style="margin-top:6px">Nadie esperando confirmación. ✓</p>') + '</div>' : '') +
    (conf || ver ? '<div class="card"><b style="color:var(--navy)">' + (ver ? 'Todos los servicios' : 'Ya respondidos') + '</b>' + ((conf ? resto : S2).length ? (conf ? resto : S2).map(ficha).join('') : '<p class="small muted" style="margin-top:6px">Todavía no hay servicios.</p>') + '</div>' : '') +
    '<button class="btn ghost wide" id="rref">Actualizar</button><p class="small muted center" style="margin:10px 0 20px">Efecto Mariposa Clean · 614 065 526</p></div>';
  document.body.classList.add('wcol', 'recep');   // v4.45 · pantalla limpia para el personal
  const av = APP.querySelector('.avl'); if (av) av.remove();
  $('#rref').onclick = () => viewRecep(p);
  $$('[data-rs],[data-rn]').forEach(b => b.onclick = async () => {
    const ok = !!b.dataset.rs, k = b.dataset.rs || b.dataset.rn, q = ($('#rq') || {}).value ? $('#rq').value.trim() : ''; LS.set('recepQuien', q);
    busy(b, true);
    try { await api('pCampPanelResp', { p: p, k: k, ok: ok, quien: q }); toast(ok ? 'Confirmado: ya puede reservar.' : 'Hecho: le avisamos de que elija otro lugar.'); viewRecep(p); } catch (e) { busy(b, false); toast(e.message, true); }
  });
}
async function viewCamp(arg) {
  const k = String(arg || '').split('.')[0], pre = String(arg || '').split('.')[1] || '';
  history.replaceState(null, '', location.pathname + '#camp=' + k);
  APP.innerHTML = top('Confirmación de cliente', 'Efecto Mariposa Clean', null) + '<div class="spin"></div>';
  let x; try { x = await api('pCamp', { k: k }); } catch (e) { return viewError(e.message); }
  const draw = (r) => {
    const fila = (a, b) => '<div><span>' + esc(a) + '</span><b>' + esc(b) + '</b></div>';
    let h = '<div class="card campc"><img src="' + LOGO + '" alt="" aria-hidden="true" class="cwm"><b style="color:var(--navy);font-size:18px">¿Es cliente de ' + esc(r.sede || 'Camping El Escorial') + '?</b>' +
      '<div class="lines" style="margin-top:10px">' + fila('Solicitud', r.numero) + fila('Nombre', r.nombre) + fila(String(r.campo || 'parcela o reserva').replace(/^./, c => c.toUpperCase()), r.parcela) + fila('Vehículo', r.vehiculo) + '<div style="border:0">' + '<span>Fecha deseada</span><b>' + esc(r.fecha ? fday(r.fecha) : 'Aún sin fecha') + '</b></div></div>';
    if (r.estado === 'pendiente') {
      h += '<label class="f" style="margin-top:12px">Tu nombre (opcional)<input class="in" id="cq" maxlength="60" placeholder="Quién confirma"></label>' +
        '<div class="grid2" style="margin-top:12px"><button class="btn' + (pre === 'no' ? ' ghost' : '') + '" id="csi">Sí, es cliente</button><button class="btn' + (pre === 'no' ? '' : ' ghost') + '" id="cno">No es cliente</button></div>' +
        '<p class="small muted" style="margin:10px 0 0">Solo vemos lo necesario para confirmarlo. Este enlace sirve una sola vez.</p>';
    } else {
      h += '<div class="note ' + (r.estado === 'si' ? 'ok' : 'warn') + '" style="margin-top:12px">' + (r.estado === 'si' ? '✓ <b>Confirmado como cliente.</b> Ya puede reservar.' : '✗ <b>Marcado como no cliente.</b> Le avisamos de que elija otro lugar.') + (r.at ? '<br><span class="small muted">' + esc(r.por || '') + ' · ' + new Date(r.at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</span>' : '') + '</div>' +
        (r.ya ? '<p class="small muted" style="margin:8px 0 0">Este enlace ya se había usado: no se ha cambiado nada.</p>' : '<p class="small" style="margin:8px 0 0">¡Gracias! Ya podéis cerrar esta página.</p>');
    }
    APP.innerHTML = top(r.sede || 'Camping El Escorial', 'Confirmación de cliente', null) + '<div class="pad">' + h + '</div><p class="small muted center" style="margin:8px 0 20px">Efecto Mariposa Clean · 614 065 526</p>';
    const go2 = async ok => { const b = $(ok ? '#csi' : '#cno'); busy(b, true); try { draw(await api('pCampResp', { k: k, ok: ok, quien: ($('#cq') || {}).value || '' })); } catch (e) { busy(b, false); toast(e.message, true); } };
    if ($('#csi')) $('#csi').onclick = () => go2(true);
    if ($('#cno')) $('#cno').onclick = () => go2(false);
  };
  draw(x);
}
const GUIA_WA = 'Te explico rápido: la limpieza estándar (unas 4 h) es la completa que necesita la mayoría: salón, cocina, baño, dormitorio, suelos, cristales por dentro y frigorífico. Si ha estado parada meses, tiene humedad u olores o la vas a vender, la intensiva es una puesta a punto de una jornada, con tapicerías, ozono y desmontaje de asientos. Vamos nosotros con maquinaria profesional y lo dejamos todo documentado con fotos y parte firmado. Calcula el precio exacto de tu vehículo aquí: efectomariposaclean.es/presupuesto.html';
function viewGuia() {
  const tier = (p, t, hi) => '<div' + (hi ? ' style="background:#e6f4ec;border:2px solid #1f7a55"' : '') + '><b>' + p + '</b><span class="small">' + t + '</span></div>';
  APP.innerHTML = top('Guía del colaborador', 'Programa de colaboradores', S.token ? 'area' : 'colabora') + '<div class="pad"><div class="card guia" style="position:relative;overflow:hidden">' +
    '<img src="' + LOGO + '" alt="" aria-hidden="true" style="position:absolute;left:50%;top:38%;width:70%;transform:translate(-50%,-50%);opacity:.06;pointer-events:none">' +
    '<div style="display:flex;gap:12px;align-items:center;border-bottom:3px solid #ac812e;padding-bottom:12px;margin-bottom:12px"><img src="' + LOGO + '" alt="Efecto Mariposa" style="width:72px"><div><small style="color:#ac812e;font-weight:700">GUÍA DEL COLABORADOR</small><b style="display:block;color:var(--navy);font-size:19px;line-height:1.2">Gana un dinero extra recomendándonos</b></div></div>' +
    '<p class="small">Recomiendas nuestros servicios y, por cada cliente nuevo que llegue por ti, te llevas un porcentaje de todo lo que facture durante su primer año. Sin inversión, sin mínimos ni exclusividad.</p>' +
    '<b style="color:var(--navy)">Qué recomiendas</b><p class="small">Limpieza profesional de coches y SUV, furgonetas, autocaravanas, campers, caravanas y flotas de empresa: interior, exterior, tapicerías, ozono, bonos y tarjetas regalo. Precios en efectomariposaclean.es.</p>' +
    '<b style="color:var(--navy)">Cuánto ganas</b><div class="tr3">' + tier('10 %', 'hasta 2.000 €') + tier('12 %', 'desde 2.000 €') + tier('15 %', 'desde 5.000 € + 100 €') + '</div><p class="small" style="margin-top:8px">Ejemplo: si tus clientes facturan 3.000 € en el año, ganas unos <b>320 €</b>.</p>' +
    '<b style="color:var(--navy)">Cómo funciona</b>' + [['Te apuntas', 'Pides ser colaborador y lo revisamos en 24–48 h.'], ['Aceptas las condiciones', 'En tu área: se activan tu enlace, tu QR y tu código.'], ['Compartes', 'Quien pida presupuesto con tu enlace queda asociado a ti.'], ['Lo ves crecer', 'Tus clientes y comisiones aparecen en tu área cuando pagan.'], ['Cobras cada mes', 'Particular: Bizum o transferencia. Empresa: con tu factura.']].map((x, i) => '<div class="step"><span>' + (i + 1) + '</span><div><b>' + x[0] + '</b><p class="small muted" style="margin:2px 0 0">' + x[1] + '</p></div></div>').join('') +
    '<b style="color:var(--navy);display:block;margin-top:12px">Cómo explicar nuestros precios</b>' +
    '<div class="niv"><div><b>Estándar · unas 4 h</b><span class="small">La limpieza completa que necesita la mayoría: salón, cocina, baño, dormitorio, suelos, cristales por dentro y frigorífico.</span></div><div><b>Intensivo · 7–8 h</b><span class="small">Puesta a punto de una jornada: tapicerías por inyección-extracción, ozono y desmontaje de asientos. Para parados meses, humedad, olores o antes de vender.</span></div><div><b>Mantenimiento</b><span class="small">Para clientes habituales, entre limpiezas (máx. 60 días).</span></div></div>' +
    '<p class="small" style="margin:8px 0 4px"><b>Por qué cuesta lo que cuesta:</b></p><ol class="small" style="margin:0 0 0 18px;padding:0">' + PORQUE.map(x => '<li>' + x + '</li>').join('') + '</ol>' +
    '<p class="small" style="margin:10px 0 4px"><b>La combinación que más recomendamos: estándar + exterior básico</b> (IVA incluido)</p><div class="combo">' + NAMES.map((n, i) => '<div><span>' + esc(n) + '</span><b>' + eur(RATES[i][1] + RATES[i][3]) + '</b></div>').join('') + '</div>' +
    '<p class="small" style="margin:10px 0 4px"><b>Mensaje listo para WhatsApp</b></p><p class="small" id="gwa" style="background:#e9f6ef;border-radius:12px;padding:10px 12px;margin:0"><i>' + esc(GUIA_WA) + '</i></p><button class="btn sm ghost" id="gwac" style="margin-top:6px">Copiar mensaje</button>' +
    '<p class="small" style="margin:10px 0 0;background:#fff4e5;border-radius:12px;padding:8px 12px">⚠️ <b>Regla:</b> nunca ofrecemos descuentos para cerrar. Se explica el valor.</p>' +
    '<b style="color:var(--navy);display:block;margin-top:12px">Cómo recomendarnos bien</b><ul class="small" style="margin:4px 0 0 18px;padding:0"><li>Por WhatsApp a quien tenga un vehículo que limpiar, o en tus estados y redes.</li><li>Si tienes un negocio, imprime tu QR y déjalo a la vista.</li><li>Cuenta tu experiencia si ya eres cliente.</li></ul>' +
    '<p class="small" style="background:#e9f6ef;border-radius:12px;padding:10px 12px;margin-top:8px"><i>«¡Hola! Te paso a los de Efecto Mariposa: limpian coches, furgonetas y autocaravanas a domicilio y lo dejan como nuevo. Con este enlace calculas el precio en un minuto: (tu enlace)»</i></p>' +
    '<b style="color:var(--navy)">Lo que no se puede hacer</b><ul class="small" style="margin:4px 0 0 18px;padding:0"><li>Prometer precios o descuentos que no estén publicados.</li><li>Enviar publicidad a quien no la quiere o hacer spam en grupos.</li><li>Pasarnos datos de otras personas sin su permiso.</li></ul>' +
    '<p class="small muted" style="margin-top:12px;border-top:1px solid #e3e8ef;padding-top:8px">Efecto Mariposa Clean · WhatsApp 614 065 526 · efectomariposaclean.es</p></div>' +
    '<button class="btn" id="gpr">Guardar en PDF o imprimir</button></div>';
  $('#gpr').onclick = () => window.print();
  $('#gwac').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(GUIA_WA) : Promise.reject()).then(() => toast('Mensaje copiado'), () => toast('Mantén pulsado el texto para copiarlo', true));
}
function viewColabora() {
  const me = S.me;
  APP.innerHTML = top('Gana un dinero extra', 'Programa de colaboradores', S.token ? 'area' : '') + '<div class="pad">' +
    '<div class="hero-col"><h2>Recomienda y gana dinero, sin invertir nada</h2><p>¿Tienes amigos, familia o clientes que tengan que limpiar su vehículo? Coche, furgoneta, autocaravana o camper: compárteles tu enlace. Por cada cliente que llegue por ti, te llevas un porcentaje de lo que facture durante su primer año.</p></div>' +
    '<div class="card"><b style="color:var(--navy)">Cuánto ganas</b><p class="small muted" style="margin:2px 0 0">Sobre lo que facturan tus clientes en el año, sin IVA:</p><div class="tr3"><div><b>10 %</b><span class="small">hasta 2.000 €</span></div><div><b>12 %</b><span class="small">desde 2.000 €</span></div><div><b>15 %</b><span class="small">desde 5.000 €</span></div></div><p class="small" style="margin-top:10px">🎁 Y <b>100 € de premio</b> al pasar de 5.000 € en el año.</p><p class="small muted">Ejemplo: si tus clientes facturan 3.000 € en el año, ganas unos <b>320 €</b>. Lo cobras <b>cada mes</b>, traigas a 1 o a 20.</p></div>' +
    '<div class="card"><b style="color:var(--navy)">Cómo funciona</b>' + [['Pídelo', 'Crea tu cuenta y solicita ser colaborador. Lo revisamos en 24–48 horas.'], ['Comparte', 'Te damos tu enlace y tu QR para que se lo pases a quien quieras: amigos, redes, tu trabajo, tu camping…'], ['Cobra', 'Cuando tu cliente paga su servicio, ves tu comisión en tu área. Cada mes te la pagamos.']].map((x, i) => '<div class="step"><span>' + (i + 1) + '</span><div><b>' + x[0] + '</b><p class="small muted" style="margin:2px 0 0">' + x[1] + '</p></div></div>').join('') + '</div>' +
    '<a class="card" href="#guia" style="display:block;text-decoration:none"><b style="color:var(--navy)">📘 Lee la guía del colaborador</b><p class="small muted" style="margin:2px 0 0">Cómo recomendarnos, qué decir y cuánto puedes ganar.</p></a><div class="card"><b style="color:var(--navy)">Lo importante</b><ul class="small" style="margin:6px 0 0 18px;padding:0"><li>Sin inversión, sin mínimos y sin exclusividad.</li><li>Cuentan los clientes nuevos que lleguen por tu enlace o tu código.</li><li>Ganas durante los primeros 12 meses de cada cliente.</li><li>Ves en tu área tus clientes, tus comisiones y lo que te falta para el siguiente tramo.</li></ul></div>' +
    (me && me.cuenta && me.cuenta.colab ? '<a class="btn" href="#area">Ir a mi área de colaborador</a>' : me && me.cuenta && me.cuenta.colabSol === 'Pendiente' ? '<div class="card center"><b>Tu solicitud ya está en revisión</b></div>' : '<button class="btn" id="cqq">Quiero ser colaborador</button>') + '<p class="small muted center" style="margin-top:8px">¿Dudas? Llámanos al <a href="tel:614065526">614 065 526</a></p></div>';
  const b = $('#cqq'); if (b) b.onclick = () => { if (S.token) return go('colabora-form'); LS.set('quiereColab', 1); toast('Primero crea tu cuenta (es un minuto).'); go('registro'); };
}
async function viewColabForm() {
  if (!S.token) { LS.set('quiereColab', 1); return go('registro'); }
  if (!S.me) { APP.innerHTML = '<div class="spin"></div>'; try { S.me = await api('cMe', {}); } catch (e) { return viewError(e.message); } }
  if (S.me.cuenta.colab) return go('area');
  const st = { como: [], metodo: 'Bizum' };
  const draw = () => {
    APP.innerHTML = top('Quiero ser colaborador', 'Programa de colaboradores', 'colabora') + '<div class="pad"><div class="card" style="display:flex;flex-direction:column;gap:10px">' +
      '<b style="color:var(--navy)">¿Cómo nos vas a recomendar?</b><div class="chips" style="display:flex;flex-wrap:wrap;gap:6px">' + ['Amigos y familia', 'Redes sociales', 'Mi trabajo o negocio', 'Camping o club', 'Otro'].map(x => '<button type="button" class="chip' + (st.como.indexOf(x) >= 0 ? ' on' : '') + '" data-co="' + esc(x) + '" style="border:1px solid #d6dde6;padding:8px 12px;border-radius:999px;background:' + (st.como.indexOf(x) >= 0 ? 'var(--navy);color:#fff' : '#fff') + '">' + esc(x) + '</button>').join('') + '</div>' +
      '<label class="f">Cuéntanos algo (opcional)<textarea class="in" id="cfn" rows="2" placeholder="Por ejemplo: tengo un grupo de campers en mi zona">' + esc(st.nota || '') + '</textarea></label>' +
      '<b style="color:var(--navy);margin-top:4px">¿Cómo quieres cobrar?</b><div class="seg">' + ['Bizum', 'Transferencia'].map(x => '<button type="button" data-me="' + x + '" class="' + (st.metodo === x ? 'on' : '') + '">' + x + '</button>').join('') + '</div>' +
      '<label class="f">' + (st.metodo === 'Bizum' ? 'Teléfono de tu Bizum' : 'Tu IBAN') + '<input class="in" id="cfd" value="' + esc(st.dato || (st.metodo === 'Bizum' ? S.me.cuenta.telefono || '' : '')) + '"' + (st.metodo === 'Bizum' ? ' type="tel"' : ' placeholder="ES00 0000 0000 0000 0000 0000"') + '></label>' +
      '<label class="check"><input type="checkbox" id="cfa"> Acepto que Efecto Mariposa revise mi solicitud y me contacte</label>' +
      '<button class="btn" id="cfgo">Enviar solicitud</button><p class="small muted" style="margin:0">Cuando la aprobemos, verás las condiciones en tu área para aceptarlas y activar tu enlace.</p></div></div>';
    const keep = () => { st.nota = $('#cfn').value; st.dato = $('#cfd').value; };
    $$('[data-co]').forEach(b => b.onclick = () => { keep(); const i = st.como.indexOf(b.dataset.co); if (i >= 0) st.como.splice(i, 1); else st.como.push(b.dataset.co); draw(); });
    $$('[data-me]').forEach(b => b.onclick = () => { keep(); if (st.metodo !== b.dataset.me) st.dato = ''; st.metodo = b.dataset.me; draw(); });
    $('#cfgo').onclick = async () => { keep(); const b = $('#cfgo'); busy(b, true); try { await api('cColabSolicitar', { como: st.como.join(', '), nota: st.nota, metodo: st.metodo, dato: st.dato, acepto: $('#cfa').checked }); S.me = null; toast('¡Solicitud enviada! Te escribimos en 24–48 h.'); go('area'); } catch (e) { busy(b, false); toast(e.message, true); } };
  };
  draw();
}
function viewError(m) { APP.innerHTML = top('Efecto Mariposa', '', '') + '<div class="pad"><div class="card center"><p style="color:var(--bad)">' + esc(m) + '</p><a class="btn ghost" style="margin-top:12px" href="#">Ir al inicio</a></div></div>'; }


/* ---------------- v4.10 · Asistente virtual (chat con IA) ---------------- */
const ASIS = { msgs: LS.get('asis') || [], info: null, busy: false, sid: LS.get('asisSid') || (Math.random().toString(36).slice(2) + Date.now().toString(36)) };
LS.set('asisSid', ASIS.sid);
const ASIS_Q = ['¿Qué hacéis?', 'Quiero un presupuesto para mi autocaravana', 'Te mando fotos para que me aconsejes', '¿Cómo funcionan los bonos?', '¿Venís a domicilio?', 'Quiero hablar con Enrique'];
const ASIS_QC = ['¿Cuánto llevo ganado?', '¿Cómo doy acceso a recepción?', '¿Dónde está mi contrato?', 'Quiero un presupuesto para mí', 'Quiero hablar con Enrique'];   // v4.45 · colaboradores y empresas
const asisColab = () => { const c = (S.me && S.me.cuenta) || S.cuenta || {}; return !!((S.me && S.me.esEmpresa) || c.colab || c.tipo === 'empresa' || c.tipo === 'colaborador'); };
const asisAv = () => '<span class="asav" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v12M12 9C9 4 4 4 4 8c0 3 4 4 8 3M12 9c3-5 8-5 8-1 0 3-4 4-8 3M12 13c-3 1-6 3-5 6 1 2 4 0 5-4M12 13c3 1 6 3 5 6-1 2-4 0-5-4"/></svg></span>';
const AURORA_APAGADA = true;   // 28-dic: apagada por Enrique hasta resolver la IA; poner false para encenderla
async function asisInfo() { if (AURORA_APAGADA) return { activo: false, nombre: 'Aurora' }; if (ASIS.info) return ASIS.info; try { ASIS.info = await api('pAsisInfo', {}); } catch (e) { ASIS.info = { activo: false, nombre: 'Aurora' }; } return ASIS.info; }
function asisFab() {
  const old = document.getElementById('asisfab'); if (old) old.remove();
  const busy = () => /^#(asis|presupuesto|datos|nuevo|bono=|s=|inv=|baja=|entrar|registro|olvido)/.test(location.hash) || document.querySelector('.bar');
  if (busy()) return;
  asisInfo().then(i => { if (!i.activo || busy() || document.getElementById('asisfab')) return;
    const visto = sessionStorage.getItem('asisVisto');
    document.body.insertAdjacentHTML('beforeend', '<a id="asisfab" class="asisfab' + (visto ? ' mini' : '') + '" href="#asis" aria-label="Pregunta a ' + esc(i.nombre) + '">' + asisAv() + '<span>¿Dudas? Pregunta a <b>' + esc(i.nombre) + '</b></span></a>');
    asisPos();
    // Se presenta unos segundos la primera vez y luego queda como un botón pequeño que no tapa nada.
    if (!visto) setTimeout(() => { const f = document.getElementById('asisfab'); if (f) f.classList.add('mini'); try { sessionStorage.setItem('asisVisto', '1'); } catch (e) {} }, 5000);
  });
}
function asisPos() { const f = document.getElementById('asisfab'); if (!f) return; if (document.querySelector('.bnav')) { f.remove(); return; } f.classList.remove('up'); }
let asisScrollT = 0;
window.addEventListener('scroll', () => { const f = document.getElementById('asisfab'); if (!f) return; asisPos(); f.classList.add('hid'); clearTimeout(asisScrollT); asisScrollT = setTimeout(() => f.classList.remove('hid'), 900); }, { passive: true });
function asisAct(a, q, i) {
  if (a === 'presupuesto') return q ? '<button class="btn sm" data-asqq="' + i + '">Ver mi presupuesto con estos datos</button>' : '<a class="btn sm" href="#' + (S.token ? 'nuevo' : 'presupuesto') + '">Calcular mi presupuesto</a>';
  if (a === 'bono') return '<a class="btn sm" href="#area" data-asm="monedero">Usar mi bono</a>';
  if (a === 'whatsapp') { const last = (ASIS.msgs.filter(m => m.r === 'u').slice(-1)[0] || {}).t || ''; return '<div class="resc"><div class="rh"><span class="eav">EH</span><div><b>Te paso con Enrique</b><span>Ya le hemos avisado con tu conversación: no tendrás que repetir nada.</span></div></div><div class="rb"><a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/34614065526?text=' + encodeURIComponent('Hola Enrique, vengo del chat de Aurora: ' + last.slice(0, 300)) + '">WhatsApp</a><button class="btn sm ghost" data-llamar="1">Que me llame</button></div></div>'; }
  if (a === 'colab') return '<a class="btn sm" href="#area" data-asm="colab">Ver mi panel de colaborador</a>';
  if (a === 'colabora') return '<a class="btn sm" href="#colabora">Ver cómo ganar dinero</a>';
  return '';
}
async function viewAsis() {
  if (AURORA_APAGADA) { APP.innerHTML = '<div class="top"><a class="ib" href="#' + (S.token ? 'area' : '') + '" aria-label="Volver">‹</a><div class="tt"><small>Asistente virtual</small><b>Aurora</b></div></div><div class="pad center"><p>Aurora está descansando unos días.</p><p>Escríbenos y te contestamos nosotros.</p><a class="btn" href="https://wa.me/34614065526">Escribir por WhatsApp</a></div>'; return; }
  const i = await asisInfo(), n = esc(i.nombre);
  const draw = () => {
    APP.innerHTML = '<div class="top"><a class="ib" href="#' + (S.token ? 'area' : '') + '" aria-label="Volver">‹</a>' + asisAv() + '<div class="tt"><small>Asistente virtual · responde al momento</small><b>' + n + '</b></div>' + (ASIS.msgs.length ? '<button class="ib" id="asclr" aria-label="Empezar de nuevo" style="font-size:15px">↺</button>' : '<span style="width:44px"></span>') + '</div>' +
      '<div class="pad asch" id="asl">' +
      '<div class="asm a">¡Hola' + (S.cuenta && S.cuenta.nombre ? ', ' + esc(S.cuenta.nombre.split(' ')[0]) : '') + '! Soy ' + n + ', la asistente de Efecto Mariposa. ' + (asisColab() ? 'Pregúntame por tu colaboración, tus documentos o tu contrato, o pídeme un presupuesto para ti.' : 'Pregúntame lo que quieras sobre nuestras limpiezas, precios, bonos o cómo trabajamos.') + '</div>' +
      (!ASIS.msgs.length ? '<div class="chips asq">' + (asisColab() ? ASIS_QC : ASIS_Q).map(q => '<button type="button" class="chip" data-asq="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>' : '') +
      ASIS.msgs.map((m, i) => '<div class="asm ' + m.r + '">' + (m.img ? '<div class="asimg">' + m.img.map(u => '<img src="' + u + '" alt="">').join('') + '</div>' : '') + esc(m.t).replace(/\n/g, '<br>') + (m.r === 'a' && asisAct(m.a, m.q, i) ? '<div class="asact">' + asisAct(m.a, m.q, i) + '</div>' : '') + '</div>').join('') +
      (ASIS.busy ? '<div class="asm a"><span class="asdots"><i></i><i></i><i></i></span></div>' : '') +
      '<p class="small muted center" style="margin-top:6px">Asistente automático: puede equivocarse. El precio exacto, en tu presupuesto. No escribas datos personales.</p></div>' +
      '<div class="asin"><button class="ib" id="asf" aria-label="Mandar fotos" style="flex:none">📷</button><input class="in" id="ast" placeholder="Escribe tu pregunta…" autocomplete="off" enterkeyhint="send"' + (ASIS.busy ? ' disabled' : '') + '><button class="btn" id="ass" aria-label="Enviar" style="width:52px;padding:0">➤</button></div>';
    setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 20);
    const t = $('#ast');
    const send = async (q, fotos) => {
      q = String(q || '').trim(); fotos = fotos || [];
      if ((!q && !fotos.length) || ASIS.busy) return;
      if (!q) q = 'Te mando ' + (fotos.length > 1 ? 'estas fotos' : 'esta foto') + ' de mi vehículo. ¿Qué limpieza me recomiendas?';
      if (!fotos.length && /hablar con (enrique|una persona|alguien|un humano)|persona real|^enrique$|que me llam/i.test(q)) { ASIS.msgs.push({ r: 'u', t: q }); ASIS.msgs.push({ r: 'a', t: '¡Claro! Te paso con Enrique. Escríbele por WhatsApp o dile que te llame: ya tiene nuestra conversación.', a: 'whatsapp' }); LS.set('asis', ASIS.msgs.map(m => Object.assign({}, m, { img: undefined }))); draw(); api('pAsisRescate', { sid: ASIS.sid, msgs: ASIS.msgs.slice(-10).map(m => ({ r: m.r, t: m.t })) }).catch(() => {}); return; }
      if (!fotos.length && asisColab() && /cu[aá]nto (llevo|he|voy)( \w+)? ganad|mis comisiones|cu[aá]nto (gano|he ganado)/i.test(q)) {   // v4.45 · sus números, exactos, sin pasar por la IA
        ASIS.msgs.push({ r: 'u', t: q }); ASIS.busy = true; draw();
        try { const x = await api('cColab', {}), tt = (x.embudo && x.embudo.total) || {};
          ASIS.msgs.push({ r: 'a', a: 'colab', t: 'Este año llevas ' + eur(x.ano || 0) + ' de comisión (sin IVA). Pendiente de liquidar: ' + eur(x.pendiente || 0) + '. Ya pagado: ' + eur(x.pagado || 0) + '. Tu enlace lleva ' + (tt.visitas || 0) + ' visitas y ' + (tt.presupuestos || 0) + ' presupuestos.' + (x.pendienteAceptar ? ' Ojo: falta aceptar las condiciones para activar tu enlace y tu QR.' : '') });
        } catch (e) { ASIS.msgs.push({ r: 'a', a: 'colab', t: 'Tus comisiones están en tu panel de colaborador, al día.' }); }
        ASIS.msgs = ASIS.msgs.slice(-40); LS.set('asis', ASIS.msgs.map(m => Object.assign({}, m, { img: undefined }))); ASIS.busy = false; draw(); return;
      }
      ASIS.msgs.push({ r: 'u', t: q, img: fotos.length ? fotos : undefined }); ASIS.busy = true; draw();
      const body = { sid: ASIS.sid, fotos: fotos, msgs: ASIS.msgs.slice(-12).map(m => ({ r: m.r, t: m.t })) };
      try { let r; try { r = await api('pAsis', body); } catch (e1) { if (!/load failed|failed to fetch|network/i.test(e1.message || '')) throw e1; await new Promise(z => setTimeout(z, 1500)); r = await api('pAsis', body); } ASIS.msgs.push({ r: 'a', t: r.texto, a: r.accion, q: r.q || null }); }
      catch (e) { ASIS.msgs.push({ r: 'a', t: /load failed|failed to fetch|network/i.test(e.message || '') ? 'Se ha cortado la conexión. Vuelve a enviarme la pregunta, por favor.' : (e.message || 'No he podido contestar. Escríbenos por WhatsApp.'), a: 'whatsapp' }); }
      ASIS.msgs = ASIS.msgs.slice(-40); LS.set('asis', ASIS.msgs.map(m => Object.assign({}, m, { img: undefined }))); ASIS.busy = false; draw(); const tt = $('#ast'); if (tt) tt.focus();
    };
    $('#ass').onclick = () => { const v = t.value; t.value = ''; send(v); };
    t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#ass').click(); } };
    $$('[data-asq]').forEach(b => b.onclick = () => /fotos/.test(b.dataset.asq) ? $('#asf').click() : send(b.dataset.asq));
    $$('[data-llamar]').forEach(b => b.onclick = async () => { let tel = S.cuenta && S.cuenta.telefono; if (!tel) { tel = prompt('¿A qué teléfono te llamamos?') || ''; } if (!tel) return; busy(b, true); try { await api('pAsisLlamar', { sid: ASIS.sid, telefono: tel, msgs: ASIS.msgs.slice(-10).map(m => ({ r: m.r, t: m.t })) }); b.textContent = 'Te llamamos pronto ✓'; } catch (e) { busy(b, false); toast(e.message, true); } });
    $$('[data-asqq]').forEach(b => b.onclick = () => { const m = ASIS.msgs[Number(b.dataset.asqq)]; if (!m || !m.q) return; S.q = Object.assign(defQ(), m.q); LS.set('q', S.q); go('presupuesto'); });
    $('#asf').onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.onchange = async () => { const fs = Array.from(inp.files || []).slice(0, 3); if (!fs.length) return; if ((inp.files || []).length > 3) toast('Te miro las 3 primeras fotos.'); const urls = []; for (const f of fs) { try { urls.push(await compress(f, 1100, 0.8)); } catch (e) {} } const v = t.value; t.value = ''; send(v, urls); }; inp.click(); };
    $$('[data-asm]').forEach(b => b.onclick = e => { e.preventDefault(); history.replaceState(null, '', location.pathname + '#area'); viewArea(b.dataset.asm); });
    const c = $('#asclr'); if (c) c.onclick = () => { ASIS.msgs = []; LS.set('asis', []); draw(); };
  };
  if (!i.activo) { APP.innerHTML = top('Asistente', '', S.token ? 'area' : '') + '<div class="pad"><div class="card center"><p>El asistente no está disponible ahora mismo.</p><a class="btn" target="_blank" rel="noopener" href="https://wa.me/34614065526">Escríbenos por WhatsApp</a></div></div>'; return; }
  draw();
}
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  document.body.classList.remove('wcol');
  window.scrollTo(0, 0);
  if (h.indexOf('s=') === 0) return viewSol(h.slice(2));
  if (h.indexOf('fotos=') === 0) return viewPhotos(h.slice(6));
  if (h.indexOf('camp=') === 0) return viewCamp(h.slice(5));
  if (h.indexOf('recep=') === 0) return viewRecep(h.slice(6));
  if (h.indexOf('m=') === 0) return viewMagic(h.slice(2));
  if (h.indexOf('inv=') === 0) return viewInvite(h.slice(4));
  if (h.indexOf('baja=') === 0) return viewBaja(h.slice(5));
  if (h.indexOf('bono=') === 0) return viewBonoUsar(h.slice(5));
  if (h.indexOf('ver=') === 0) { S.preview = true; S.token = h.slice(4); S.me = null; history.replaceState(null, '', location.pathname + '#area'); return viewArea(); }
  if (h.indexOf('info=') === 0) return viewInfo(h.slice(5));
  if (h === 'presupuesto') return viewQuote();
  if (h === 'nuevo') { S.q = S.q || defQ(); return go('presupuesto'); }
  if (h === 'datos') return viewData();
  if (h === 'entrar' || h === 'registro' || h === 'olvido') return viewLogin(h);
  if (h === 'area') return viewArea();
  if (h === 'colabora') return viewColabora();
  if (h === 'asis') return viewAsis();
  if (h === 'instalar') return viewInstalar();
  if (h === 'perfil') { LS.set('tab', 'cuenta'); return S.token ? viewArea('cuenta') : go('entrar'); }
  if (h === 'guia') return viewGuia();
  if (h === 'colabora-form') return viewColabForm();
  return S.token ? viewArea() : viewHome();
}
window.addEventListener('hashchange', () => { route(); setTimeout(asisFab, 300); });
route(); setTimeout(asisFab, 600);
/* v4.41 · Cuenta la visita cuando alguien abre el enlace o el QR de un colaborador (una vez al día por dispositivo) */
(() => {
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  const col = q.get('col') || '', org = q.get('origen') || '';
  if (!col && !/^(QR-|CAPFUN)/i.test(org)) return;
  api('pSede', { col: col, origen: org }).then(r => { const had = JSON.stringify(SEDE); SEDE = r.sede || null; LS.set('sede:' + SEDE_CODE, SEDE); if (JSON.stringify(SEDE) !== had && /presupuesto/.test(location.hash)) route(); }).catch(() => {});
  const k = 'vis:' + (col || org).toUpperCase() + ':' + new Date().toISOString().slice(0, 10);
  if (LS.get(k, 0)) return; LS.set(k, 1);
  api('pVisita', { col: col, origen: org, device: device }).catch(() => {});
})();
})();
