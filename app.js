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
/* Efecto Mariposa · Operaciones — app (v2.0.0) */
(function () {
'use strict';

const CFG = window.EM_CONFIG || {};
const VERSION = '4.50.0';
/* v4.48.1b · Fichas con varios teléfonos («… / …», «WhatsApp …»): cada botón usa un solo número.
   Llamar: el primero. WhatsApp: el que lo diga; si no, el primer móvil. */
function telsDe(t) {
  const L = [];
  String(t || '').split(/[\/,;|]|\s{2,}/).forEach(p => {
    const d = p.replace(/[^\d+]/g, ''), n = d.replace(/\D/g, ''), wa = /whats/i.test(p), eti = p.replace(/[\d+().\-\s]+/g, ' ').trim().slice(0, 30);
    if (d[0] === '+' && d.indexOf('+34') !== 0) { if (n.length >= 8) L.push({ n: d, wa: wa, eti: eti }); return; }   // de otro país: tal cual
    (n.match(/(?:34)?[6-9]\d{8}/g) || (n.length >= 9 ? [n] : [])).forEach(x => L.push({ n: x.length === 11 ? '+' + x : x, wa: wa, eti: eti }));
  });
  return L;
}
function telVer(n) { return String(n).replace(/^\+?(34)?(\d{3})(\d{3})(\d{3})$/, (m, a, b, c, d) => (a ? '+34 ' : '') + b + ' ' + c + ' ' + d); }
function telLlama(t) { const L = telsDe(t); return L.length ? L[0].n : String(t || '').replace(/[^\d+]/g, ''); }
function waNum(t) {
  const L = telsDe(t), x = L.find(e => e.wa) || L.find(e => /^(\+34)?[67]\d{8}$/.test(e.n)) || L[0];
  return (x ? x.n : String(t || '')).replace(/\D/g, '').replace(/^(?!34)(\d{9})$/, '34$1');
}
const ROOT = document.getElementById('root');

/* ============================ Utilidades ============================ */

const LS = {
  get(k, d) { try { const v = localStorage.getItem('em.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('em.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('em.' + k); } catch (e) {} }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const nowIso = () => new Date().toISOString();
const norm = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const $ = (sel, el) => (el || document).querySelector(sel);
const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
const pad = n => String(n).padStart(2, '0');
function hms(ms) { const n = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(n / 3600)) + ':' + pad(Math.floor(n % 3600 / 60)) + ':' + pad(n % 60); }
function dur(ms) { const m = Math.round(Math.max(0, ms) / 60000); if (m < 60) return m + ' min'; return Math.floor(m / 60) + ' h ' + pad(m % 60) + ' min'; }
function madridDay(v) {
  const d = v ? new Date(v) : new Date();
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = k => p.find(x => x.type === k).value;
  return g('year') + '-' + g('month') + '-' + g('day');
}
function shiftDay(day, n) { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function weekStart(day) { return shiftDay(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7)); }
function fDate(v, time) { if (!v) return '—'; return new Date(v).toLocaleString('es-ES', Object.assign({ timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit' }, time ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' })); }
function fTime(v) { return v ? new Date(v).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }) : '—'; }
function fRel(v) {
  if (!v) return '';
  const d = madridDay(v), t = madridDay();
  if (d === t) return 'Hoy ' + fTime(v);
  if (d === shiftDay(t, -1)) return 'Ayer ' + fTime(v);
  return fDate(v, true);
}
function localInput(v) { // ISO -> 'YYYY-MM-DDTHH:mm' en hora de Madrid
  if (!v) return '';
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(v));
  const g = k => p.find(x => x.type === k).value;
  return g('year') + '-' + g('month') + '-' + g('day') + 'T' + g('hour') + ':' + g('minute');
}
function fromLocal(v) { // 'YYYY-MM-DDTHH:mm' (Madrid) -> ISO
  if (!v) throw Error('Completa fecha y hora.');
  const guess = Date.parse(v + 'Z');
  for (const off of [60, 120, 0]) { const iso = new Date(guess - off * 60000).toISOString(); if (localInput(iso) === v) return iso; }
  throw Error('Hora no válida.');
}
function initials(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase(); }

/* v4.8 · Vehículos dibujados (mismos que el área de clientes) */
const VSVG = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="vgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"></stop><stop offset=".55" stop-color="#e9eef1"></stop><stop offset="1" stop-color="#b9c6ce"></stop></linearGradient><linearGradient id="vgw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3d6d94"></stop><stop offset=".5" stop-color="#102d48"></stop><stop offset="1" stop-color="#071a2b"></stop></linearGradient><radialGradient id="vgt"><stop offset="0" stop-color="#d8dee2"></stop><stop offset=".45" stop-color="#8a98a1"></stop><stop offset=".5" stop-color="#1b252c"></stop><stop offset="1" stop-color="#0c1216"></stop></radialGradient><radialGradient id="vgg"><stop offset="0" stop-color="#1f7a58" stop-opacity=".55"></stop><stop offset="1" stop-color="#1f7a58" stop-opacity="0"></stop></radialGradient><symbol id="v-coche" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M10 44Q10 36 20 34L38 32 50 22Q54 20 60 20H80Q86 20 90 26L98 33Q110 35 112 42V48Q112 50 110 50H12Q10 50 10 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M42 32 52 24H66V32ZM70 24H82Q85 24 88 28L92 32H70Z" fill="url(#vgw)"></path><path d="M14 41H108" stroke="#ac812e" stroke-width="1.6"></path><path d="M104 38h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="30" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="92" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-suv" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M10 46V34Q10 30 16 30L30 28 40 16Q42 14 46 14H90Q96 14 98 18L104 28Q112 30 112 36V48Q112 50 110 50H12Q10 50 10 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M34 28 42 18H62V28ZM66 18H88Q92 18 94 22L98 28H66Z" fill="url(#vgw)"></path><path d="M44 12H92" stroke="#3a4a55" stroke-width="2" stroke-linecap="round"></path><path d="M14 40H108" stroke="#ac812e" stroke-width="1.6"></path><path d="M104 34h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="30" cy="50" r="9" fill="url(#vgt)"></circle><circle cx="92" cy="50" r="9" fill="url(#vgt)"></circle></symbol><symbol id="v-furgoneta" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M8 48V16Q8 10 14 10H84Q90 10 94 16L106 30Q112 32 112 38V48Q112 50 110 50H10Q8 50 8 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M86 16H92L102 30H86Z" fill="url(#vgw)"></path><path d="M60 14V46M84 14V46" stroke="#b5c2ca" stroke-width=".8"></path><path d="M10 38H110" stroke="#ac812e" stroke-width="1.6"></path><path d="M104 34h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="28" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="92" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-camper" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="56" ry="7" fill="url(#vgg)"></ellipse><path d="M30 9 35 2H84L89 9Z" fill="#ac812e"></path><path d="M10 48V20Q10 9 22 9H96Q108 9 110 21L112 40Q112 50 104 50H14Q10 50 10 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M16 15H102L106 27H16Z" fill="url(#vgw)"></path><path d="M44 15V27M72 15V27" stroke="#e9eef1" stroke-width="1.2"></path><path d="M12 38H110" stroke="#176447" stroke-width="3"></path><path d="M105 33h6" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="30" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="90" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-autocaravana" viewBox="0 0 120 64"><ellipse cx="60" cy="55" rx="58" ry="7" fill="url(#vgg)"></ellipse><path d="M6 48V10Q6 4 12 4H86Q94 4 96 10L98 22 106 26Q114 30 114 38V48Q114 50 112 50H8Q6 50 6 48Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><path d="M98 24 106 28Q110 30 110 34H98Z" fill="url(#vgw)"></path><rect x="14" y="14" width="22" height="11" rx="2" fill="url(#vgw)"></rect><rect x="58" y="14" width="18" height="11" rx="2" fill="url(#vgw)"></rect><rect x="42" y="14" width="10" height="28" rx="1.5" fill="#dfe6ea" stroke="#9fb0ba" stroke-width=".6"></rect><path d="M8 34H40M54 34H112" stroke="#ac812e" stroke-width="1.6"></path><path d="M8 38H40M54 38H112" stroke="#102d48" stroke-width="1.6"></path><path d="M108 40h5" stroke="#ffd36a" stroke-width="2.5" stroke-linecap="round"></path><circle cx="26" cy="50" r="8" fill="url(#vgt)"></circle><circle cx="96" cy="50" r="8" fill="url(#vgt)"></circle></symbol><symbol id="v-caravana" viewBox="0 0 120 64"><ellipse cx="58" cy="55" rx="54" ry="7" fill="url(#vgg)"></ellipse><path d="M106 40 118 46" stroke="#3a4a55" stroke-width="2.4" stroke-linecap="round"></path><path d="M10 46V18Q10 6 24 6H90Q104 6 106 20L108 40Q108 46 102 46H14Q10 46 10 46Z" fill="url(#vgb)" stroke="#9fb0ba" stroke-width=".6"></path><rect x="18" y="14" width="26" height="12" rx="3" fill="url(#vgw)"></rect><rect x="74" y="14" width="22" height="12" rx="3" fill="url(#vgw)"></rect><rect x="52" y="14" width="12" height="28" rx="2" fill="#dfe6ea" stroke="#9fb0ba" stroke-width=".6"></rect><path d="M12 34H50M66 34H106" stroke="#ac812e" stroke-width="1.6"></path><circle cx="60" cy="48" r="8" fill="url(#vgt)"></circle></symbol></defs></svg>`;
const VN = { coche: 'Coche', suv: 'SUV', furgoneta: 'Furgoneta', camper: 'Camper', autocaravana: 'Autocaravana', caravana: 'Caravana' };
const VK = s => { s = String(s || '').toLowerCase(); return /autocarav|perfilad|capuchin|integral/.test(s) ? 'autocaravana' : /camper/.test(s) ? 'camper' : /carava/.test(s) ? 'caravana' : /suv|grande/.test(s) ? 'suv' : /furgo/.test(s) ? 'furgoneta' : /coche|turismo/.test(s) ? 'coche' : ''; };
const veh = (k, cls) => { if (!document.getElementById('v-coche') && document.body) document.body.insertAdjacentHTML('afterbegin', VSVG); return '<svg class="veh ' + (cls || '') + '" viewBox="0 0 120 64" role="img" aria-label="' + (VN[k] || 'Vehículo') + '"><use href="#v-' + (VN[k] ? k : 'autocaravana') + '"></use></svg>'; };
function greet() { const h = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' })); return h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'; }

/* ============================ Iconos ============================ */

const ICONS = {
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  home: '<path d="M5 12H3l9-9 9 9h-2"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><path d="M9 21v-6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6"/>',
  car: '<circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M5 17H3v-6l2-5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0H9m-6-6h15m-6 0V6"/>',
  rv: '<circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M5 17H3V6a1 1 0 0 1 1-1h12l4 6v6h-1m-4 0H9"/><path d="M7 9h4v3H7zM15 11h5"/>',
  alert: '<path d="M12 9v4"/><path d="M10.36 3.59 2.26 17.13A1.91 1.91 0 0 0 3.89 20h16.22a1.91 1.91 0 0 0 1.64-2.87L13.64 3.59a1.91 1.91 0 0 0-3.28 0z"/><path d="M12 16h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  camera: '<path d="M5 7h1a2 2 0 0 0 2-2 1 1 0 0 1 1-1h6a1 1 0 0 1 1 1 2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2"/><circle cx="12" cy="13" r="3"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m21 21-6-6"/>',
  users: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/>',
  building: '<path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01"/>',
  file: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM9 13h6M9 17h6"/>',
  sliders: '<circle cx="6" cy="10" r="2"/><path d="M6 4v4M6 12v8"/><circle cx="12" cy="16" r="2"/><path d="M12 4v10M12 18v2"/><circle cx="18" cy="7" r="2"/><path d="M18 4v1M18 9v11"/>',
  logout: '<path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M9 12h12l-3-3m0 6 3-3"/>',
  login: '<path d="M14 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2"/><path d="M20 12H7l3-3m0 6-3-3"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
  hourglass: '<path d="M6.5 7h11M6.5 17h11M6 20v-2a6 6 0 1 1 12 0v2a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"/><path d="M6 4v2a6 6 0 1 0 12 0V4a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  eye: '<path d="M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0"/><path d="M21 12c-2.4 4-5.4 6-9 6s-6.6-2-9-6c2.4-4 5.4-6 9-6s6.6 2 9 6"/>',
  eyeoff: '<path d="M10.59 10.59a2 2 0 0 0 2.83 2.83"/><path d="M16.68 16.67A8.7 8.7 0 0 1 12 18c-3.6 0-6.6-2-9-6 1.27-2.12 2.71-3.68 4.32-4.67m2.86-1.15A9 9 0 0 1 12 6c3.6 0 6.6 2 9 6-.67 1.11-1.38 2.07-2.14 2.87M3 3l18 18"/>',
  wifioff: '<path d="M12 18h.01M9.17 15.17a4 4 0 0 1 5.66 0M6.34 12.34a8 8 0 0 1 3.87-2.14m4.16.16a8 8 0 0 1 3.29 2M3.52 9.52a12 12 0 0 1 3.54-2.46m3.1-.92a12 12 0 0 1 10.33 3.37M3 3l18 18"/>',
  refresh: '<path d="M20 11a8.1 8.1 0 0 0-15.5-2m-.5-4v4h4"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/>',
  fan: '<path d="M12 12c-1.5-4-1-8 2-8 2.5 0 3 3 1 5"/><path d="M12 12c4 1.5 8 1 8-2 0-2.5-3-3-5-1"/><path d="M12 12c1.5 4 1 8-2 8-2.5 0-3-3-1-5"/><path d="M12 12c-4-1.5-8-1-8 2 0 2.5 3 3 5 1"/>',
  download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12"/>',
  upload: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 9l5-5 5 5M12 4v12"/>',
  note: '<path d="M8 9h8M8 13h6"/><path d="M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-5 3v-3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/>',
  tasks: '<path d="m3.5 5.5 1.5 1.5 2.5-2.5M3.5 11.5 5 13l2.5-2.5M3.5 17.5 5 19l2.5-2.5M11 6h9M11 12h9M11 18h9"/>',
  edit: '<path d="M7 7H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1"/><path d="M20.39 6.59a2.1 2.1 0 0 0-2.97-2.97L9 12v3h3z"/>',
  archive: '<path d="M3 4h18v4H3z"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m10.85 12.15 7.4-7.4M18 5l2 2M15 8l2 2"/>',
  phone: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M11 4h2M12 17v.01"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6a8 3 0 0 0 16 0V6"/><path d="M4 12v6a8 3 0 0 0 16 0v-6"/>',
  pin: '<path d="M9 11a3 3 0 1 0 6 0 3 3 0 0 0-6 0"/><path d="M17.66 16.66 13.41 20.9a2 2 0 0 1-2.83 0l-4.24-4.24a8 8 0 1 1 11.32 0z"/>',
  sign: '<path d="M3 17c3.33-3.33 5-6 5-8 0-3-1-3-2-3S3.97 7.09 4 9c.03 2.05 1.66 4.88 2.5 6 1.5 2 2.5 2.5 3.5 1l2-3c.33 2.67 1.33 4 3 4 .53 0 2.64-2 3-2 .52 0 1.52.67 3 2"/>',
  coffee: '<path d="M3 14c.83.64 2.08 1.02 3.5 1 1.42.02 2.67-.36 3.5-1 .83-.64 2.08-1.02 3.5-1 1.42-.02 2.67.36 3.5 1"/><path d="M8 3a2.4 2.4 0 0 0-1 2 2.4 2.4 0 0 0 1 2M12 3a2.4 2.4 0 0 0-1 2 2.4 2.4 0 0 0 1 2"/><path d="M3 10h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z"/><path d="M16.75 16.73a3 3 0 1 0 .25-5.56"/>',
  history: '<path d="M12 8v4l2 2"/><path d="M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5"/>',
  image: '<path d="M15 8h.01"/><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m3 16 5-5c.93-.9 2.07-.9 3 0l5 5"/><path d="m14 14 1-1c.93-.9 2.07-.9 3 0l3 3"/>',
  shield: '<path d="M12 3a12 12 0 0 0 8.5 3A12 12 0 0 1 12 21 12 12 0 0 1 3.5 6 12 12 0 0 0 12 3"/><path d="m9 12 2 2 4-4"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>',
  send: '<path d="M10 14 21 3"/><path d="m21 3-6.5 18a.55.55 0 0 1-1 0L10 14l-7-3.5a.55.55 0 0 1 0-1z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  chat: '<path d="m3 20 1.3-3.9A9 8 0 1 1 7.7 19L3 20"/>',
  gift: '<path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 1 1 8 0v4"/>',
  flask: '<path d="M9 3h6M10 3v6L5 18a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7.5 14h9"/>',
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m12 12 8-4.5M12 12v9M12 12 4 7.5"/>',
  tool: '<path d="M7 10h3V7L6.5 3.5a6 6 0 0 1 8 8l6 6a2.12 2.12 0 0 1-3 3l-6-6a6 6 0 0 1-8-8z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>'
};
const icon = (n, c) => '<svg class="i ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';

/* ============================ Estado ============================ */
(function () { const m = location.hash.match(/^#tk=([^&]+)/); if (m) { try { localStorage.setItem('em.token', JSON.stringify(decodeURIComponent(m[1]))); localStorage.removeItem('em.snap'); localStorage.setItem('em.portal', '"1"'); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); } })();

const S = {
  token: LS.get('token', ''),
  data: LS.get('snap', null),
  queue: [],
  sending: false,
  syncing: false,
  lastSync: LS.get('lastSync', 0),
  online: navigator.onLine,
  error: '',
  thumbs: {},
  ui: LS.get('ui', { svcTab: 'open', q: '', client: '', incTab: 'open' }),
  installEvt: null
};
const device = LS.get('device', '') || (function () { const d = uid(); LS.set('device', d); return d; })();
const me = () => S.data && S.data.me;
var COM_RUTAS = new Set(['comercial', 'contacto', 'clientes', 'ficha']);
const isCom = () => !!(me() && me().rol === 'comercial');
const isAdmin = () => !!(me() && (me().rol === 'admin' || (me().rol === 'comercial' && COM_RUTAS.has(route().name))));
const isDir = () => !!(me() && me().rol === 'admin');
/* v4.11.0 · Las funciones nuevas solo se muestran cuando el servidor ya está actualizado. */
const verGE = (v, w) => { const a = String(v || '0').split('.').map(Number), b = String(w).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); } return true; };
const SRV_MIN = [4, 8, 0].join('.');   // no usar el número de versión literal: lo cambiaría la subida de versión
const SRV48 = () => !!(S.crm && Object.prototype.hasOwnProperty.call(S.crm, 'ia')) || verGE(S.data && S.data.config && S.data.config.version, SRV_MIN);
const srvVer = () => (S.data && S.data.config && S.data.config.version) || '?';
/* Búsqueda de clientes por nombre, teléfono o correo (el teléfono se compara solo por números). */
function matchCli(c, q) {
  q = String(q || '').trim(); if (!q) return true;
  const dq = q.replace(/\D/g, '');
  if (dq.length >= 3 && String(c.telefono || '').replace(/\D/g, '').indexOf(dq) >= 0) return true;
  return norm([c.nombre, c.email, c.nif, c.contacto].join(' ')).indexOf(norm(q)) >= 0;
}
const isClient = () => !me() || me().rol === 'cliente';
const saveUi = () => LS.set('ui', S.ui);

/* ============================ Almacén local (IndexedDB) ============================ */

const IDB = (function () {
  let p = null;
  function db() {
    if (!p) p = new Promise((res, rej) => {
      const r = indexedDB.open('em-ops', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('queue', { keyPath: 'qid' }); r.result.createObjectStore('thumbs'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return p;
  }
  function run(store, mode, fn) {
    return db().then(d => new Promise((res, rej) => {
      const t = d.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && 'result' in req ? req.result : undefined);
      t.onerror = () => rej(t.error);
    }));
  }
  return {
    all: () => run('queue', 'readonly', s => s.getAll()).catch(() => []),
    put: o => run('queue', 'readwrite', s => s.put(o)).catch(() => {}),
    del: k => run('queue', 'readwrite', s => s.delete(k)).catch(() => {}),
    clear: () => run('queue', 'readwrite', s => s.clear()).catch(() => {}),
    tget: k => run('thumbs', 'readonly', s => s.get(k)).catch(() => null),
    tput: (k, v) => run('thumbs', 'readwrite', s => s.put(v, k)).catch(() => {})
  };
})();

/* ============================ Servidor ============================ */

async function api(action, data, timeout) {
  if (!CFG.API_URL) throw Object.assign(Error('La app aún no está conectada al servidor.'), { server: true });
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), timeout || 45000);
  let r;
  try {
    r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data || {}, token: S.token }), signal: ctrl.signal, redirect: 'follow' });
  } catch (e) { throw Object.assign(Error('Sin conexión'), { net: true }); }
  finally { clearTimeout(to); }
  let j;
  try { j = await r.json(); } catch (e) { throw Object.assign(Error('El servidor no responde bien. Reintentando…'), { net: true }); }
  if (!j.ok) {
    if (j.auth) { logout('Tu sesión ha caducado. Vuelve a entrar con tu PIN.'); throw Object.assign(Error('Sesión caducada'), { auth: true }); }
    throw Object.assign(Error(j.error || 'Error'), { server: true });
  }
  return j.data;
}

/* ============================ Datos derivados ============================ */

const D = {
  clients: () => (S.data && S.data.clients) || [],
  client: id => D.clients().find(c => c.id === id) || { nombre: 'Cliente', tipo: 'empresa', tipos: [] },
  services: () => (S.data && S.data.services) || [],
  service: id => D.services().find(s => s.id === id),
  times: sid => ((S.data && S.data.times) || []).filter(t => t.servicio === sid),
  incidents: sid => ((S.data && S.data.incidents) || []).filter(i => !sid || i.servicio === sid),
  photos: sid => ((S.data && S.data.photos) || []).filter(p => p.servicio === sid),
  userName: id => { if (id === 'MAQUINA') return 'Máquina'; const u = ((S.data && S.data.team) || []).find(x => x.id === id); return u ? u.nombre : (id === (me() || {}).id ? me().nombre : 'Usuario'); },
  open: () => D.services().filter(s => !s.cerrado),
  people: sid => { const o = {}; D.times(sid).forEach(t => { if (t.usuario !== 'MAQUINA') o[t.usuario] = 1; }); return Object.keys(o); },
  myOpen: () => ((S.data && S.data.times) || []).find(t => t.usuario === me().id && !t.fin),
  mode: (sid, uid) => { const t = D.times(sid).find(x => x.usuario === uid && !x.fin); return t ? t.tipo : ''; },
  sum: (times, f) => times.filter(f).reduce((n, t) => n + Math.max(0, (t.fin ? Date.parse(t.fin) : Date.now()) - Date.parse(t.inicio)), 0),
  progress: s => { let d = 0, n = 0; (s.grupos || []).forEach(g => g.tasks.forEach(t => { n++; if (t.state !== 'pending') d++; })); return [d, n]; },
  status: s => {
    if (s.cerrado) return 'Entregado';
    if (D.incidents(s.id).some(i => i.bloqueante && !i.resuelta)) return 'Incidencia';
    const open = D.times(s.id).filter(t => !t.fin);
    if (open.some(t => t.tipo === 'Trabajo')) return 'En limpieza';
    if (s.maquina && s.maquina.on) return s.maquina.label || 'Máquina en marcha';
    if (open.some(t => t.tipo === 'Espera')) return 'En espera';
    return 'En pausa';
  },
  mine: s => D.people(s.id).indexOf(me().id) >= 0 || s.creadoPor === me().id
};
function statusChip(st) {
  const c = { 'En limpieza': 'ok', 'En espera': 'warn', 'Incidencia': 'bad', 'En pausa': '', 'Entregado': 'info' }[st];
  return '<span class="chip ' + (c === undefined ? 'info' : c) + '">' + esc(st) + '</span>';
}
function modeLabel(m) { return { Trabajo: 'Trabajando', Espera: 'En espera', Pausa: 'En pausa' }[m] || 'Fuera'; }
function modeChip(m) { return '<span class="chip ' + ({ Trabajo: 'ok', Espera: 'warn', Pausa: '' }[m] || '') + '">' + modeLabel(m) + '</span>'; }

/* ============================ Cambios locales y cola ============================ */

function applyLocal(q) {
  const d = S.data; if (!d) return;
  const at = q.at, u = me().id;
  if (q.kind === 'photo') {
    if (!d.photos.some(p => p.id === q.data.photoId)) d.photos.push({ id: q.data.photoId, servicio: q.data.id, incidencia: q.data.incidentId || '', tipo: q.data.kind, visible: q.data.visible, por: u, fecha: at, local: true });
    return;
  }
  if (q.kind === 'photoVisible') { const p = d.photos.find(x => x.id === q.data.photoId); if (p) p.visible = q.data.visible; return; }
  const s = d.services.find(x => x.id === q.data.id); if (!s) return;
  const x = q.data.d || {};
  const closeMine = () => d.times.forEach(t => { if (t.usuario === u && !t.fin) t.fin = at; });
  switch (q.data.op) {
    case 'tasks': x.items.forEach(a => { const t = s.grupos[a.g] && s.grupos[a.g].tasks[a.t]; if (t) Object.assign(t, { state: a.state, by: u, at: at }); }); break;
    case 'phase': s.fases = s.fases || {}; s.fases[u] = s.grupos[x.g].name; break;
    case 'clock': closeMine(); d.times.push({ id: 'l-' + q.qid, servicio: s.id, usuario: u, tipo: x.kind, inicio: at, fin: '', motivo: x.reason || '' }); s.fases = s.fases || {}; if (!s.fases[u]) s.fases[u] = 'Recepción'; break;
    case 'leave': closeMine(); break;
    case 'machine':
      if (x.on) s.maquina = { on: true, label: x.label, inicio: at, por: u };
      else if (s.maquina) { d.times.push({ id: 'l-' + q.qid, servicio: s.id, usuario: 'MAQUINA', tipo: s.maquina.label, inicio: s.maquina.inicio, fin: at }); s.maquina = null; }
      break;
    case 'note': s.notas = s.notas || []; if (!s.notas.some(n => n.id === x.noteId)) s.notas.push({ id: x.noteId, text: x.text, by: u, at: at }); break;
    case 'incident': if (!d.incidents.some(i => i.id === x.incidentId)) d.incidents.push({ id: x.incidentId, servicio: s.id, tipo: x.type, texto: x.text, bloqueante: !!x.blocking, por: u, fecha: at, resuelta: null, visible: x.visible !== false }); break;
    case 'incidentVisible': { const i = d.incidents.find(v => v.id === x.incidentId); if (i) i.visible = !!x.visible; break; }
    case 'resolve': { const i = d.incidents.find(v => v.id === x.incidentId); if (i) i.resuelta = { text: x.text, by: u, at: at }; break; }
    case 'chat': s.chat = s.chat || []; if (!s.chat.some(m => m.id === x.msgId)) s.chat.push({ id: x.msgId, de: 'equipo', by: u, nombre: me().nombre, texto: x.text, at: at }); break;
  }
  d.services.forEach(v => { if (!v.cerrado) v.estado = D.status(v); });
}

async function enqueue(kind, data) {
  const q = { qid: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), kind: kind, data: data, at: nowIso(), tries: 0 };
  if (kind === 'op') { data.d = data.d || {}; data.d.requestId = q.qid; }
  S.queue.push(q);
  applyLocal(q);
  persistSnap();
  await IDB.put(q);
  render();
  flushSoon();
}
let flushTimer = null;
function flushSoon(ms) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, ms == null ? 150 : ms); }

async function flush() {
  if (S.sending || !S.queue.length || !S.token) { updateStatus(); return; }
  S.sending = true; updateStatus();
  let changed = false;
  try {
    while (S.queue.length) {
      const q = S.queue[0];
      try {
        if (q.kind === 'op') await api('op', q.data);
        else if (q.kind === 'photo') await api('uploadPhoto', q.data, 120000);
        else if (q.kind === 'photoVisible') await api('photoVisible', q.data);
        S.error = '';
      } catch (e) {
        if (e.net) { S.error = ''; S.online = false; break; }
        if (e.auth) break;
        // El servidor ha rechazado el cambio: se descarta y se avisa.
        console.warn('Cambio rechazado por el servidor', q.kind, q.data && q.data.op, e.message);
        toast(e.message, true);
      }
      S.queue.shift();
      await IDB.del(q.qid);
      if (q.kind === 'photo') delete S.thumbs['local:' + q.data.photoId];
      changed = true;
    }
  } finally {
    S.sending = false;
    if (S.queue.length) flushSoon(8000);
    if (changed && !S.queue.length) sync();
    updateStatus();
  }
}

function persistSnap() { if (S.data) LS.set('snap', S.data); }

async function sync(manual) {
  if (!S.token || S.syncing) return;
  if (S.queue.length && !manual) { flushSoon(); return; }
  S.syncing = true; updateStatus();
  try {
    const data = await api('sync', {});
    S.data = data;
    S.queue.forEach(applyLocal);
    S.lastSync = Date.now(); LS.set('lastSync', S.lastSync);
    if (!isClient() && (!S.invAt || Date.now() - S.invAt > 300000)) { S.invAt = Date.now(); loadInv(); }
    S.online = true; S.error = '';
    persistSnap();
    render(true);
  } catch (e) {
    if (e.net) S.online = false;
    else if (!e.auth) { S.error = e.message; if (manual) toast(e.message, true); }
  } finally { S.syncing = false; updateStatus(); }
}

/* ============================ Interfaz base ============================ */

let toastTimer = null;
function toast(msg, err) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, err ? 5000 : 2600);
}

function sheet(title, body, mount, opts) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="grab"></div><div class="sh-head"><h2>' + esc(title) + '</h2><button class="iconbtn" data-x aria-label="Cerrar">' + icon('x') + '</button></div><div class="sh-body">' + body + '</div></div>';
  const close = () => { scrim.remove(); document.body.style.overflow = ''; };
  scrim.addEventListener('click', e => { if (e.target === scrim && !(opts && opts.sticky)) close(); });
  scrim.querySelector('[data-x]').addEventListener('click', close);
  document.body.appendChild(scrim);
  document.body.style.overflow = 'hidden';
  if (mount) mount(scrim.querySelector('.sheet'), close);
  return close;
}
function confirmSheet(title, text, okLabel, danger) {
  return new Promise(res => {
    let done = false;
    const close = sheet(title, '<p class="muted">' + esc(text) + '</p><div class="actions"><button class="btn ghost" data-no>Cancelar</button><button class="btn ' + (danger ? 'danger' : '') + '" data-yes>' + esc(okLabel || 'Aceptar') + '</button></div>', (el, c) => {
      el.querySelector('[data-no]').onclick = () => { done = true; c(); res(false); };
      el.querySelector('[data-yes]').onclick = () => { done = true; c(); res(true); };
    });
    void close; void done;
  });
}
function promptSheet(title, label, opts) {
  opts = opts || {};
  return new Promise(res => {
    sheet(title, (opts.chips ? '<div class="chips" style="margin-bottom:6px">' + opts.chips.map(c => '<button type="button" data-c="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>' : '') +
      '<label class="f">' + esc(label) + '</label><textarea class="in" data-t placeholder="' + esc(opts.placeholder || '') + '"></textarea><div class="actions"><button class="btn ghost" data-no>Cancelar</button><button class="btn" data-yes>' + esc(opts.ok || 'Guardar') + '</button></div>', (el, close) => {
      const ta = el.querySelector('[data-t]');
      $$('[data-c]', el).forEach(b => b.onclick = () => { ta.value = b.dataset.c; $$('[data-c]', el).forEach(x => x.classList.toggle('on', x === b)); });
      el.querySelector('[data-no]').onclick = () => { close(); res(null); };
      el.querySelector('[data-yes]').onclick = () => { const v = ta.value.trim(); if (!v) { ta.focus(); return; } close(); res(v); };
      setTimeout(() => { if (!opts.chips) ta.focus(); }, 50);
    });
  });
}

async function command(fn, okMsg) {
  if (!navigator.onLine) { toast('Necesitas conexión para esta acción.', true); return false; }
  const busy = toast.bind(null, 'Guardando…'); busy();
  try { await fn(); if (okMsg) toast(okMsg); return true; }
  catch (e) { if (!e.auth) toast(e.net ? 'Sin conexión. Inténtalo de nuevo.' : e.message, true); return false; }
}

function updateStatus() {
  const el = $('#syncState'); if (!el) return;
  let dot = '', txt = '';
  if (!navigator.onLine || !S.online) { dot = 'off'; txt = 'Sin conexión' + (S.queue.length ? ' · ' + S.queue.length + ' pendientes' : ''); }
  else if (S.sending || S.queue.length) { dot = 'busy'; txt = 'Guardando' + (S.queue.length ? ' ' + S.queue.length : '') + '…'; }
  else if (S.error) { dot = 'err'; txt = 'Error de sincronización'; }
  else if (S.syncing) { dot = 'busy'; txt = 'Actualizando…'; }
  else { txt = 'Todo guardado'; }
  el.innerHTML = '<i class="dot ' + dot + '"></i>' + esc(txt);
}

/* ============================ Navegación ============================ */

function route() { const h = location.hash.replace(/^#\/?/, ''); const p = h.split('/'); return { name: p[0] || 'inicio', id: decodeURIComponent(p[1] || ''), sub: p[2] || '' }; }
function go(path) { if (location.hash !== '#/' + path) location.hash = '#/' + path; else render(); }
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

const TABS_ADMIN = [['inicio', 'home', 'Inicio'], ['servicios', 'rv', 'Servicios'], ['almacen', 'box', 'Almacén'], ['jornada', 'clock', 'Jornada'], ['mas', 'grid', 'Más']];
const SIDE_ADMIN = [['inicio', 'home', 'Inicio'], ['servicios', 'rv', 'Servicios'], ['incidencias', 'alert', 'Incidencias'], ['jornada', 'clock', 'Mi jornada'], ['almacen', 'box', 'Almacén'], 'Dirección', ['ia', 'chat', 'Inteligencia artificial'], ['horario', 'calendar', 'Control horario'], ['buscar', 'search', 'Buscar e historial'], ['albaranes', 'file', 'Albaranes'], ['equipo', 'users', 'Equipo'], ['clientes', 'building', 'Clientes'], 'Cuenta', ['ajustes', 'sliders', 'Ajustes'], ['sistema', 'shield', 'Sistema']];
const SIDE_WORKER = [['inicio', 'home', 'Inicio'], ['servicios', 'rv', 'Servicios'], ['incidencias', 'alert', 'Incidencias'], ['jornada', 'clock', 'Mi jornada'], ['almacen', 'box', 'Almacén'], 'Más', ['buscar', 'history', 'Mi historial'], ['albaranes', 'file', 'Albaranes'], ['ajustes', 'sliders', 'Ajustes']];
const SIDE_CLIENT = [['inicio', 'rv', 'Mis vehículos'], ['avisos', 'alert', 'Avisos'], ['albaranes', 'file', 'Albaranes'], 'Cuenta', ['buscar', 'history', 'Historial'], ['cuenta', 'user', 'Mi cuenta']];
const TABS_CLIENT = [['inicio', 'rv', 'Vehículos'], ['avisos', 'alert', 'Avisos'], ['albaranes', 'file', 'Albaranes'], ['cuenta', 'user', 'Cuenta']];

function openIncidents() { return D.incidents().filter(i => !i.resuelta && D.service(i.servicio) && !D.service(i.servicio).cerrado); }

/* ============================ Pantalla de acceso ============================ */

function renderLogin(msg) {
  document.body.style.background = '#fff';
  let pin = '';
  ROOT.innerHTML = '<div class="login"><div class="brand"><img src="icons/logo-header.png" alt=""><h1>Efecto Mariposa</h1><p>Operaciones</p></div>' +
    '<div class="pinbox"><p class="muted small" style="text-align:center">Introduce tu PIN personal (6 a 8 números)</p><div class="pin-dots" id="dots"></div>' +
    '<div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<button data-k="' + n + '">' + n + '</button>').join('') +
    '<button class="k-del" data-k="del" aria-label="Borrar">' + icon('back') + '</button><button data-k="0">0</button><button class="k-ok" data-k="ok">Entrar</button></div>' +
    '<p class="msg" id="lmsg">' + esc(msg || '') + '</p></div></div>';
  const dots = $('#dots'), lmsg = $('#lmsg');
  const draw = () => { const n = 8; dots.innerHTML = Array.from({ length: n }, (_, i) => '<i class="' + (i < pin.length ? 'on' : '') + '"></i>').join(''); };
  draw();
  async function submit() {
    if (pin.length < 6) { lmsg.textContent = 'El PIN tiene entre 6 y 8 números.'; return; }
    lmsg.style.color = 'var(--muted)'; lmsg.textContent = 'Comprobando…';
    try {
      let r = await api('login', { pin: pin, device: device, ua: navigator.userAgent });
      if (r.otp) r = await pedirCodigo(pin, r.destino);
      if (!r || !r.token) { pin = ''; draw(); lmsg.textContent = ''; return; }
      S.token = r.token; LS.set('token', S.token);
      if (r.pinCorto) setTimeout(() => toast('Por seguridad, cambia tu PIN a 8 números en Ajustes.', true), 2500);
      lmsg.textContent = 'Cargando tus datos…';
      const data = await api('sync', {});
      S.data = data; persistSnap(); S.lastSync = Date.now();
      document.body.style.background = '';
      location.hash = '#/inicio';
      render(true);
    } catch (e) {
      pin = ''; draw();
      lmsg.style.color = ''; lmsg.textContent = e.net ? 'Sin conexión. Comprueba tu cobertura.' : e.message;
    }
  }
  function pedirCodigo(p, destino) {
    return new Promise(res => {
      const box = ROOT.querySelector('.pinbox'), old = box.innerHTML;
      box.innerHTML = '<div class="otpbox"><div class="otpi">🔒</div><h2>Comprueba tu correo</h2><p class="small muted">Es la primera vez que entras desde este dispositivo. Te hemos enviado un código de 6 números a <b>' + esc(destino || 'tu correo') + '</b>.</p>' +
        '<input class="in otpin" id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••">' +
        '<button class="btn wide" id="otpok" style="margin-top:12px">Verificar y entrar</button><button class="btn ghost wide" id="otpno" style="margin-top:8px">Cancelar</button><p class="msg" id="omsg"></p></div>';
      const inp = $('#otp', box), om = $('#omsg', box); setTimeout(() => inp.focus(), 50);
      const fin = v => { box.innerHTML = old; res(v); };
      const go = async () => {
        const c = inp.value.replace(/\D/g, ''); if (c.length !== 6) { om.textContent = 'Son 6 números.'; return; }
        om.style.color = 'var(--muted)'; om.textContent = 'Comprobando…';
        try { const r = await api('login', { pin: p, device: device, ua: navigator.userAgent, codigo: c }); fin(r); }
        catch (e) { om.style.color = ''; om.textContent = e.message; inp.value = ''; }
      };
      $('#otpok', box).onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
      inp.oninput = () => { if (inp.value.replace(/\D/g, '').length === 6) go(); };
      $('#otpno', box).onclick = () => fin(null);
    });
  }
  ROOT.querySelector('.keypad').addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'ok') return submit();
    else if (pin.length < 8) pin += k;
    lmsg.textContent = ''; draw();
  });
  document.onkeydown = e => {
    if (S.token) { document.onkeydown = null; return; }
    if (/^\d$/.test(e.key) && pin.length < 8) { pin += e.key; draw(); }
    else if (e.key === 'Backspace') { pin = pin.slice(0, -1); draw(); }
    else if (e.key === 'Enter') submit();
  };
}

function logout(msg) {
  S.token = ''; S.data = null; S.queue = []; S.crm = null; S.inv = null; S.sols = null; S.sol = null; S.wallet = null; S.atender = null;
  LS.del('token'); LS.del('snap'); LS.del('crm'); LS.del('inv');
  IDB.clear();
  if (LS.get('portal', '') === '1') { LS.del('portal'); location.href = 'cliente.html#area'; return; }
  renderLogin(typeof msg === 'string' ? msg : '');
}

/* ============================ Estructura principal ============================ */

function shell() {
  const r = route(), m = me();
  if (typeof menu15 === 'function') menu15();
  const side = isClient() ? SIDE_CLIENT : isCom() ? SIDE_COM : (isAdmin() ? SIDE_ADMIN : SIDE_WORKER);
  const inc = isClient() ? D.incidents().filter(i => !i.resuelta).length : openIncidents().length;
  const tabs = isClient() ? TABS_CLIENT : isCom() ? TABS_COM : isAdmin() ? TABS_ADMIN : [['inicio', 'home', 'Inicio'], ['servicios', 'rv', 'Servicios'], ['almacen', 'box', 'Almacén'], ['jornada', 'clock', 'Jornada'], ['mas', 'grid', 'Más']];
  const active = name => {
    const map = isClient() ? { servicio: 'inicio', historico: 'buscar' } : { servicio: 'servicios', nuevo: 'servicios', historico: 'buscar', contacto: 'comercial', ficha: 'clientes', repaso: 'almacen', solicitud: 'solicitudes' };
    return (map[r.name] || r.name) === name;
  };
  const activeTab = name => active(name) || (name === 'mas' && ['incidencias', 'horario', 'buscar', 'albaranes', 'equipo', 'clientes', 'ajustes', 'sistema', 'historico', 'panel', 'comercial', 'contacto', 'ficha', 'facturas', 'contabilidad', 'contaia', 'ia', 'agenda', 'repaso', 'solicitudes', 'solicitud', 'monedero', 'marketing', 'persona', 'misdocs', 'miagenda'].indexOf(r.name) >= 0);
  return '<div class="app">' +
    '<aside class="side"><div class="brand"><img src="icons/logo-header.png" alt=""><div><b>Efecto Mariposa</b><small>Operaciones</small></div></div>' +
    side.map(x => Array.isArray(x) ? '<a href="#/' + x[0] + '" class="' + (active(x[0]) ? 'on' : '') + '">' + icon(x[1]) + x[2] + ((x[0] === 'incidencias' || x[0] === 'avisos') && inc ? '<span class="badge">' + inc + '</span>' : '') + '</a>' : '<div class="grp">' + x + '</div>').join('') +
    '<div class="me"><span class="av lg">' + esc(initials(m.nombre)) + '</span><div class="grow"><b class="ellipsis" style="display:block;font-size:13.5px">' + esc(m.nombre) + '</b><span class="tiny muted">' + (isAdmin() ? 'Dirección' : isClient() ? 'Cliente' : 'Equipo') + '</span></div><button class="iconbtn" data-act="logout" aria-label="Salir">' + icon('logout') + '</button></div></aside>' +
    '<div class="grow" style="min-width:0"><header class="topbar" id="topbar"></header><main id="main"></main></div>' +
    '<nav class="nav">' + tabs.map(t => '<a href="#/' + t[0] + '" class="' + (activeTab(t[0]) ? 'on' : '') + '">' + icon(t[1], 'l') + '<span>' + t[2] + '</span>' + ((t[0] === 'incidencias' || t[0] === 'avisos') && inc ? '<span class="badge">' + inc + '</span>' : '') + '</a>').join('') + '</nav>' +
    '</div>';
}

function topbar(title, opts) {
  opts = opts || {};
  return (opts.back ? '<button class="back" data-act="back" aria-label="Volver">' + icon('back') + '</button>' : '<img class="logo" src="icons/logo-header.png" alt="">') +
    '<div class="title"><b>' + esc(title) + '</b><small id="syncState"></small></div>' + (opts.right || '') +
    '<button class="iconbtn" data-act="sync" aria-label="Actualizar">' + icon('refresh') + '</button>';
}

let lastRendered = '';
function render(fromSync) {
  if (!S.token) return renderLogin();
  if (!S.data) { ROOT.innerHTML = ''; return; }
  const r = route();
  // No repintar mientras se escribe en un formulario si la actualización viene del servidor.
  const ae = document.activeElement;
  if (fromSync && ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.closest('main') && lastRendered === location.hash) { updateStatus(); return; }
  if (fromSync && $('.scrim')) { updateStatus(); return; }
  if (fromSync && ['nuevo', 'ajustes', 'cuenta', 'horario', 'albaranes', 'almacen', 'buscar', 'equipo', 'clientes', 'sistema', 'jornada', 'panel', 'comercial', 'contacto', 'ficha', 'facturas', 'contabilidad', 'contaia', 'ia', 'agenda', 'repaso', 'solicitudes', 'solicitud', 'monedero', 'marketing', 'persona', 'misdocs', 'miagenda', 'pendientes', 'midia', 'captacion', 'dinero', 'herramientas', 'objetivos', 'contenido'].indexOf(r.name) >= 0 && lastRendered === location.hash) { updateStatus(); return; }
  const y = lastRendered === location.hash ? window.scrollY : 0;
  ROOT.innerHTML = shell();
  const view = isClient() ? (CVIEWS[r.name] || CVIEWS.inicio) : (VIEWS[r.name] || VIEWS.inicio);
  const out = view(r) || {};
  $('#topbar').innerHTML = topbar(out.title || 'Efecto Mariposa', out);
  $('#main').innerHTML = out.html || '';
  if (out.mount) out.mount($('#main'));
  updateStatus();
  tick();
  if (lastRendered === location.hash) window.scrollTo(0, y);
  lastRendered = location.hash;
  animRv();
}

/* Acciones con data-act (delegación) */
const ACT = {
  back: () => { if (history.length > 1) history.back(); else go('inicio'); },
  sync: () => { if (S.queue.length) flush(); else sync(true); },
  logout: async () => { if (S.queue.length && !(await confirmSheet('Cambios pendientes', 'Hay ' + S.queue.length + ' cambios sin enviar. Si sales ahora se perderán.', 'Salir igualmente', true))) return; logout(); },
  go: el => go(el.dataset.to)
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (t && ACT[t.dataset.act]) { e.preventDefault(); ACT[t.dataset.act](t, e); }
});

/* ============================ Tarjetas ============================ */

function svcCard(s) {
  const c = D.client(s.cliente), p = D.progress(s), st = D.status(s);
  const people = D.people(s.id);
  const avs = people.slice(0, 4).map(id => '<span class="av ' + (D.mode(s.id, id) === 'Trabajo' ? 'on' : '') + '" title="' + esc(D.userName(id)) + '">' + esc(initials(D.userName(id))) + '</span>').join('');
  const work = D.sum(D.times(s.id), t => t.tipo === 'Trabajo');
  return '<div class="card svc" data-act="go" data-to="servicio/' + esc(s.id) + '">' +
    '<div class="row between"><div class="grow"><div class="plate ellipsis">' + esc(s.matricula || s.chasis) + '</div><div class="meta ellipsis">' + esc(c.nombre) + ' · ' + esc(s.tipo) + '</div></div>' + statusChip(st) + '</div>' +
    (s.cerrado ? '' : '<div class="progress"><i style="width:' + (p[1] ? Math.round(100 * p[0] / p[1]) : 0) + '%"></i></div>') +
    '<div class="foot"><div class="row" style="gap:8px"><div class="avatars">' + avs + '</div>' + (s.cerrado ? '<span>Entregado ' + esc(fRel(s.cerrado)).replace(/^(Hoy|Ayer)/, m => m.toLowerCase()) + '</span>' : '<span>' + p[0] + '/' + p[1] + ' tareas</span>') + '</div>' +
    '<span class="row" style="gap:4px">' + icon('clock', 's') + '<span data-sum="' + esc(s.id) + '|Trabajo">' + hms(work) + '</span></span></div></div>';
}

function empty(ic, title, text, btn) {
  return '<div class="card empty">' + icon(ic) + '<p style="font-weight:600;color:var(--ink)">' + esc(title) + '</p>' + (text ? '<p class="small" style="margin-top:3px">' + esc(text) + '</p>' : '') + (btn || '') + '</div>';
}

/* ============================ Vistas ============================ */

const VIEWS = {};

/* ---------- Inicio ---------- */
VIEWS.inicio = function () {
  const m = me(), wk = weekStart(madridDay());
  const open = D.open();
  const mine = open.filter(D.mine), others = open.filter(s => !D.mine(s));
  const working = {};
  (S.data.times || []).forEach(t => { if (!t.fin && t.tipo === 'Trabajo' && t.usuario !== 'MAQUINA') working[t.usuario] = 1; });
  const delivered = D.services().filter(s => s.cerrado && madridDay(s.cerrado) >= wk && (isAdmin() || D.mine(s))).length;
  const incN = openIncidents().length;
  const kpis = isAdmin()
    ? [['En curso', open.length, 'rv', 'servicios'], ['Trabajando ahora', Object.keys(working).length, 'users', 'servicios'], ['Entregados (semana)', delivered, 'check', 'servicios/cerrados'], ['Incidencias abiertas', incN, 'alert', 'incidencias']]
    : [['Mis vehículos', mine.length, 'rv', 'servicios'], ['Entregados (semana)', delivered, 'check', 'servicios/cerrados'], ['Incidencias abiertas', incN, 'alert', 'incidencias'], ['En curso en tu centro', open.length, 'building', 'servicios']];
  const install = installBanner();
  const html =
    '<div class="row between" style="margin:2px 2px 12px"><div><h1>' + greet() + ', ' + esc(m.nombre.split(' ')[0]) + '</h1><p class="muted small">' + new Date().toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long' }) + '</p></div></div>' +
    install +
    (isAdmin() ? '<div id="atender"></div>' + crmStrip() : '') +
    progHtml() +
    '<div id="workChip"></div>' +
    (S.inv && S.inv.articulos.some(a => a.compraEstado || a.bajo) ? '<div class="banner warn" style="margin-top:10px">' + icon('box') + '<span class="grow">Almacén: ' + S.inv.articulos.filter(a => a.bajo).length + ' bajo mínimo · ' + S.inv.articulos.filter(a => a.compraEstado).length + ' en la lista de compra</span><button class="btn sm" data-act="go" data-to="almacen">Ver</button></div>' : '') +
    '<div class="kpis" style="margin-top:10px">' + kpis.map(k => '<button class="kpi ' + (k[2] === 'alert' && k[1] ? 'alert' : '') + '" data-act="go" data-to="' + k[3] + '"><small>' + icon(k[2], 's') + esc(k[0]) + '</small><b>' + k[1] + '</b></button>').join('') + '</div>' +
    '<button class="btn green wide" style="margin-top:12px" data-act="go" data-to="nuevo">' + icon('plus') + 'Nuevo servicio</button>' +
    (isAdmin()
      ? '<div class="sec"><h2>En curso</h2><a class="link" href="#/servicios">Ver todo</a></div>' + (open.length ? '<div class="cols">' + open.sort(byUpdated).map(svcCard).join('') + '</div>' : empty('rv', 'No hay vehículos en curso', 'Cuando alguien registre un servicio aparecerá aquí.'))
      : '<div class="sec"><h2>Mis vehículos</h2></div>' + (mine.length ? '<div class="cols">' + mine.sort(byUpdated).map(svcCard).join('') + '</div>' : empty('rv', 'Ningún vehículo en marcha', 'Registra uno nuevo o únete a uno en curso.')) +
        (others.length ? '<div class="sec"><h2>Otros vehículos en curso</h2></div><div class="cols">' + others.sort(byUpdated).map(svcCard).join('') + '</div>' : ''));
  return { title: 'Inicio', html: html, mount: el => { workChip(); mountInstall(); if (isAdmin()) loadAtender(); $$('[data-pm]', el).forEach(b => b.onclick = () => { const p = (S.data.programados || []).find(x => x.id === b.dataset.pm); if (!p) return; progManage(p, () => { S.newForm = { cliente: p.cliente || 'SOL', sol: p, tipo: p.tipo, vehiculo: p.vehiculo, suciedad: p.suciedad, extras: p.extras.slice(), exterior: p.exterior, pre: { mat: p.matricula, modelo: p.modelo, alcance: p.alcance } }; go('nuevo'); }); }); } };
};
const byUpdated = (a, b) => Date.parse(b.actualizado || b.creado) - Date.parse(a.actualizado || a.creado);

let workCache = LS.get('work', null);
async function workChip() {
  const el = $('#workChip'); if (!el) return;
  const draw = () => {
    const j = workCache && workCache.current;
    if (!j) { el.innerHTML = '<div class="banner"><span>' + icon('login') + '</span><span class="grow">No has fichado la entrada hoy.</span><button class="btn sm green" data-act="go" data-to="jornada">Fichar</button></div>'; return; }
    const br = (j.descansos || []).some(b => !b.end);
    el.innerHTML = '<div class="banner" style="background:var(--ok-bg);color:var(--ok)">' + icon(br ? 'coffee' : 'clock') + '<span class="grow">' + (br ? 'En descanso' : 'Jornada en curso') + ' · desde ' + fTime(j.inicio) + '</span><b class="timer" data-work="1">' + hms(workMs(j)) + '</b></div>';
  };
  draw();
  try {
    const today = madridDay();
    workCache = await api('workSnapshot', { from: weekStart(today), to: shiftDay(weekStart(today), 6) });
    LS.set('work', workCache);
    if ($('#workChip')) draw();
  } catch (e) {}
}
function workMs(j, lo, hi) {
  lo = lo == null ? -Infinity : lo; hi = hi == null ? Infinity : hi;
  const ov = (a, b) => Math.max(0, Math.min(b ? Date.parse(b) : Date.now(), hi) - Math.max(Date.parse(a), lo));
  return Math.max(0, ov(j.inicio, j.fin) - (j.descansos || []).reduce((n, b) => n + ov(b.start, b.end), 0));
}

/* ---------- Instalar app ---------- */
function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; }
function installBanner() {
  if (isStandalone() || LS.get('installDismissed', false)) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (!S.installEvt && !ios) return '';
  return '<div class="banner" id="installBanner" style="margin-bottom:10px">' + icon('phone') + '<span class="grow">' + (ios ? 'Instala la app: pulsa <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>.' : 'Instala la app en este dispositivo para abrirla como una aplicación.') + '</span>' +
    (ios ? '' : '<button class="btn sm" id="installBtn">Instalar</button>') + '<button class="iconbtn" id="installX" aria-label="Cerrar">' + icon('x', 's') + '</button></div>';
}
function mountInstall() {
  const b = $('#installBtn'), x = $('#installX');
  if (b) b.onclick = async () => { if (!S.installEvt) return; S.installEvt.prompt(); await S.installEvt.userChoice; S.installEvt = null; render(); };
  if (x) x.onclick = () => { LS.set('installDismissed', true); $('#installBanner').remove(); };
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if (route().name === 'inicio' && S.token) render(); });

/* ---------- Servicios ---------- */
VIEWS.servicios = function (r) {
  if (r.id === 'cerrados') { S.ui.svcTab = 'closed'; saveUi(); history.replaceState(null, '', '#/servicios'); }
  const tab = S.ui.svcTab, q = norm(S.ui.q), cl = S.ui.client;
  let list = D.services().filter(s => (tab === 'open' ? !s.cerrado : !!s.cerrado));
  if (!isAdmin() && tab === 'closed') list = list.filter(D.mine);
  if (q) list = list.filter(s => norm(s.matricula).indexOf(q) >= 0 || norm(s.chasis).indexOf(q) >= 0 || norm(D.client(s.cliente).nombre).indexOf(q) >= 0);
  if (cl) list = list.filter(s => s.cliente === cl);
  list.sort(tab === 'open' ? byUpdated : (a, b) => Date.parse(b.cerrado) - Date.parse(a.cerrado));
  const usedClients = Array.from(new Set(D.services().map(s => s.cliente))).map(D.client).filter(c => c.id);
  const html =
    '<div class="seg" style="margin-bottom:10px"><button class="' + (tab === 'open' ? 'on' : '') + '" data-tab="open">En curso · ' + D.open().length + '</button><button class="' + (tab === 'closed' ? 'on' : '') + '" data-tab="closed">Entregados</button></div>' +
    '<div class="row" style="gap:8px"><div class="search grow">' + icon('search', 's') + '<input class="in" id="q" placeholder="Buscar matrícula o cliente" value="' + esc(S.ui.q) + '" autocomplete="off"></div><button class="btn green hide-m" data-act="go" data-to="nuevo">' + icon('plus') + 'Nuevo</button></div>' +
    (usedClients.length > 1 ? '<div class="chips" style="margin-top:10px"><button class="' + (!cl ? 'on' : '') + '" data-cl="">Todos</button>' + usedClients.map(c => '<button class="' + (cl === c.id ? 'on' : '') + '" data-cl="' + esc(c.id) + '">' + esc(c.tipo === 'particular' ? c.nombre : c.nombre) + '</button>').join('') + '</div>' : '') +
    '<div style="margin-top:12px" id="svcList">' + (list.length ? '<div class="cols">' + list.map(svcCard).join('') + '</div>' : empty('rv', tab === 'open' ? 'No hay vehículos en curso' : 'Sin entregas recientes', tab === 'open' ? '' : 'Las entregas antiguas están en Buscar e historial.')) + '</div>' +
    (tab === 'closed' ? '<p class="small muted" style="text-align:center;margin-top:14px">Se muestran los últimos ' + (isAdmin() ? 45 : 30) + ' días. <a href="#/buscar">Buscar en todo el historial</a></p>' : '') +
    '<button class="btn green wide hide-d" style="margin-top:14px" data-act="go" data-to="nuevo">' + icon('plus') + 'Nuevo servicio</button>';
  return {
    title: 'Servicios', html: html, mount: el => {
      $$('[data-tab]', el).forEach(b => b.onclick = () => { S.ui.svcTab = b.dataset.tab; saveUi(); render(); });
      $$('[data-cl]', el).forEach(b => b.onclick = () => { S.ui.client = b.dataset.cl; saveUi(); render(); });
      const qi = $('#q');
      let t = null;
      qi.oninput = () => { clearTimeout(t); t = setTimeout(() => { S.ui.q = qi.value; saveUi(); const pos = qi.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); }, 250); };
    }
  };
};

/* ---------- Nuevo servicio ---------- */
const VEHICULOS = ['Autocaravana', 'Camper', 'Caravana', 'Coche', 'Furgoneta', 'Cabeza tractora', 'Camión', 'Autobús', 'Otro'];
VIEWS.nuevo = function () {
  const clients = D.clients().filter(c => c.tipo === 'empresa' && c.activo !== false);
  const canPart = isAdmin() || (me().acceso || []).indexOf('PARTICULARES') >= 0;
  const st = S.newForm || (S.newForm = { cliente: clients[0] ? clients[0].id : (canPart ? 'NEW' : ''), tipo: '', vehiculo: 'Autocaravana', suciedad: 'Normal', extras: [], exterior: false });
  const selPart = st.cliente && st.cliente !== 'NEW' && st.cliente !== 'SOL' && !clients.some(c => c.id === st.cliente) ? D.client(st.cliente) : null;
  const prog = (S.data.programados || []);
  const html = (prog.length && !st.sol ? '<div class="card" style="border:2px solid var(--green)"><h2>Programados</h2><p class="small muted" style="margin-top:2px">Toca uno para empezarlo con todo ya rellenado.</p>' + prog.map(p => '<button class="li" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left;cursor:pointer;padding:10px 0" data-prog="' + esc(p.id) + '"><div class="grow"><b>' + esc(p.nombre) + (p.matricula ? ' · ' + esc(p.matricula) : '') + '</b><div class="small muted">' + esc(fDate(p.dia + 'T12:00:00Z') + ' · ' + (TIPO_LBL[p.tipo] || p.tipo) + (p.extras.length ? ' + ' + p.extras.map(x => EXTRA_LBL[x] || x).join(', ') : '') + ' · ' + p.lugar) + '</div></div>' + icon('play', 's') + '</button>').join('') + '</div>' : '') +
    '<div class="card">' +
    (st.sol ? '<div class="banner" style="background:var(--ok-bg);color:var(--ok);margin-bottom:6px">' + icon('check') + '<span class="grow"><b>' + esc(st.sol.nombre) + '</b> · solicitud ' + esc(st.sol.numero) + '</span><button class="btn sm ghost" type="button" id="solX">Quitar</button></div>' :
    '<label class="f" style="margin-top:0">Cliente</label><div class="chips" id="cliChips">' +
    clients.map(c => '<button type="button" data-cli="' + esc(c.id) + '" class="' + (st.cliente === c.id ? 'on' : '') + '">' + esc(c.nombre) + '</button>').join('') +
    (selPart ? '<button type="button" data-cli="' + esc(selPart.id) + '" class="on">' + icon('user', 's') + ' ' + esc(selPart.nombre) + '</button>' : '') +
    (canPart ? '<button type="button" data-cli="NEW" class="' + (st.cliente === 'NEW' ? 'on' : '') + '">' + icon('plus', 's') + ' Particular nuevo</button>' : '') + '</div>' +
    (canPart ? '<input class="in" id="cliQ" placeholder="Buscar particular: nombre, teléfono o matrícula" autocomplete="off" style="margin-top:8px"><div id="cliRes"></div>' : '')) +
    '<div id="newCli"></div>' +
    '<label class="f">Tipo de servicio</label><div class="chips" id="tipoChips"></div>' +
    '<div class="two"><div><label class="f">Matrícula</label><input class="in plate" id="mat" autocomplete="off" placeholder="0000 ABC"></div><div><label class="f">Nº chasis (si no hay)</label><input class="in plate" id="cha" autocomplete="off" style="font-size:15px"></div></div>' +
    '<div id="dupBox"></div>' +
    '<label class="f">Vehículo</label><div class="chips" id="vehChips">' + VEHICULOS.map(v => '<button type="button" data-veh="' + v + '" class="' + (st.vehiculo === v ? 'on' : '') + '">' + v + '</button>').join('') + '</div>' +
    '<div class="two"><div><label class="f">Marca</label><input class="in" id="marca" autocomplete="off"></div><div><label class="f">Modelo</label><input class="in" id="modelo" autocomplete="off"></div></div>' +
    '<label class="f">Estado inicial</label><div class="seg" id="dirtSeg">' + ['Normal', 'Elevado', 'Intensivo'].map(v => '<button type="button" data-dirt="' + v + '" class="' + (st.suciedad === v ? 'on' : '') + '">' + v + '</button>').join('') + '</div>' +
    '<div id="optBox"></div>' +
    '<label class="f">Alcance u observaciones</label><textarea class="in" id="alcance" placeholder="Lo acordado con el cliente, accesos, avisos…"></textarea>' +
    '<button class="btn green wide" style="margin-top:16px" id="createBtn">' + icon('play') + 'Registrar y empezar</button></div>';
  return {
    title: 'Nuevo servicio', back: true, html: html, mount: el => {
      const drawClient = () => {
        $$('[data-cli]', el).forEach(b => b.classList.toggle('on', b.dataset.cli === st.cliente));
        const c = st.cliente === 'NEW' || st.cliente === 'SOL' ? { protocolo: 'general', tipos: S.data.config.tiposGeneral } : D.client(st.cliente);
        $('#newCli').innerHTML = st.cliente === 'NEW' ? '<div class="two"><div><label class="f">Nombre del cliente</label><input class="in" id="ncName" autocomplete="off"></div><div><label class="f">Teléfono</label><input class="in" id="ncTel" inputmode="tel" autocomplete="off"></div></div><label class="f">Email (para avisos y seguimiento)</label><input class="in" id="ncMail" type="email" inputmode="email" autocomplete="off" placeholder="cliente@correo.com">' : '';
        const tipos = c.tipos || [];
        if (tipos.indexOf(st.tipo) < 0) st.tipo = tipos[0] || '';
        $('#tipoChips').innerHTML = tipos.map(t => '<button type="button" data-tipo="' + esc(t) + '" class="' + (st.tipo === t ? 'on' : '') + '">' + esc(c.protocolo === 'K2' ? t : (TIPO_LBL[t] || t)) + '</button>').join('');
        $('#optBox').innerHTML = c.protocolo === 'K2'
          ? '<label class="check"><input type="checkbox" id="ext" ' + (st.exterior ? 'checked' : '') + '> Incluye exterior (contratado o autorizado)</label>'
          : '<label class="f">Extras</label><div class="chips">' + S.data.config.extras.map(x => '<button type="button" data-ex="' + esc(x) + '" class="' + (st.extras.indexOf(x) >= 0 ? 'on' : '') + '">' + esc(EXTRA_LBL[x] || x) + '</button>').join('') + '</div>';
        dup();
      };
      const dup = () => {
        const keys = [norm($('#mat').value), norm($('#cha').value)].filter(Boolean);
        const hit = keys.length && D.open().find(s => s.cliente === st.cliente && [s.matricula, s.chasis].filter(Boolean).some(v => keys.indexOf(norm(v)) >= 0));
        $('#dupBox').innerHTML = hit ? '<div class="banner warn" style="margin-top:10px">' + icon('alert') + '<span class="grow">Este vehículo ya está en curso.</span><button class="btn sm" data-act="go" data-to="servicio/' + esc(hit.id) + '">Ver y unirme</button></div>' : '';
      };
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.cli) { st.cliente = b.dataset.cli; drawClient(); }
        if (b.dataset.tipo) { st.tipo = b.dataset.tipo; $$('[data-tipo]', el).forEach(x => x.classList.toggle('on', x === b)); }
        if (b.dataset.veh) { st.vehiculo = b.dataset.veh; $$('[data-veh]', el).forEach(x => x.classList.toggle('on', x === b)); }
        if (b.dataset.dirt) { st.suciedad = b.dataset.dirt; $$('[data-dirt]', el).forEach(x => x.classList.toggle('on', x === b)); }
        if (b.dataset.ex) { const i = st.extras.indexOf(b.dataset.ex); if (i >= 0) st.extras.splice(i, 1); else st.extras.push(b.dataset.ex); b.classList.toggle('on'); }
      });
      el.addEventListener('change', e => { if (e.target.id === 'ext') st.exterior = e.target.checked; });
      $('#mat').oninput = dup; $('#cha').oninput = dup;
      $$('[data-prog]', el).forEach(b => b.onclick = () => { const p = prog.find(x => x.id === b.dataset.prog); const empezar = () => { S.newForm = { cliente: p.cliente || 'SOL', sol: p, tipo: p.tipo, vehiculo: p.vehiculo, suciedad: p.suciedad, extras: p.extras.slice(), exterior: p.exterior, pre: { mat: p.matricula, modelo: p.modelo, alcance: p.alcance } }; render(); }; if (!isAdmin()) return empezar(); progManage(p, empezar); });
      if ($('#solX', el)) $('#solX', el).onclick = () => { S.newForm = null; render(); };
      if (st.pre) { $('#mat').value = st.pre.mat || ''; $('#modelo').value = st.pre.modelo || ''; $('#alcance').value = st.pre.alcance || ''; }
      const q = $('#cliQ', el);
      if (q) q.oninput = () => {
        const t = norm(q.value); const box = $('#cliRes', el);
        if (t.length < 2) { box.innerHTML = ''; return; }
        const byMat = {}; D.services().forEach(sv => { if (sv.matricula) (byMat[sv.cliente] = byMat[sv.cliente] || []).push(sv.matricula); });
        const hits = D.clients().filter(c => c.tipo === 'particular' && (norm(c.nombre).indexOf(t) >= 0 || norm(c.telefono || '').indexOf(t) >= 0 || (byMat[c.id] || []).some(m => norm(m).indexOf(t) >= 0))).slice(0, 8);
        box.innerHTML = '<div class="card list" style="padding:2px 12px;margin-top:6px">' + (hits.length ? hits.map(c => '<button type="button" class="li" style="width:100%;background:none;border:0;text-align:left;cursor:pointer" data-pick="' + esc(c.id) + '"><div class="grow"><b>' + esc(c.nombre) + '</b><div class="small muted">' + esc([c.telefono, (byMat[c.id] || []).slice(-1)[0]].filter(Boolean).join(' · ')) + '</div></div>' + icon('chev', 's') + '</button>').join('') : '<p class="small muted" style="padding:8px 0">No está. Pulsa «Particular nuevo» para crear su ficha.</p>') + '</div>';
        $$('[data-pick]', box).forEach(b => b.onclick = () => { st.cliente = b.dataset.pick; render(); });
      };
      drawClient();
      $('#createBtn').onclick = async () => {
        const mat = $('#mat').value.trim(), cha = $('#cha').value.trim();
        if (!st.cliente && !st.sol) return toast('Elige el cliente.', true);
        if (!mat && !cha) return toast('Indica la matrícula o el número de chasis.', true);
        const body = { id: uid(), tipo: st.tipo, matricula: mat, chasis: cha, marca: $('#marca').value, modelo: $('#modelo').value, vehiculo: st.vehiculo, suciedad: st.suciedad, alcance: $('#alcance').value, exterior: st.exterior, extras: st.extras };
        if (st.sol) { body.solicitud = st.sol.id; if (st.cliente !== 'SOL') body.cliente = st.cliente; }
        else if (st.cliente === 'NEW') { const n = $('#ncName').value.trim(); if (!n) return toast('Indica el nombre del cliente.', true); body.newClient = { nombre: n, telefono: $('#ncTel').value.trim(), email: $('#ncMail').value.trim() }; }
        else body.cliente = st.cliente;
        const b = $('#createBtn'); b.disabled = true;
        await command(async () => {
          if (S.queue.length) await flush();
          const r = await api('createService', body);
          S.data = await api('sync', {}); S.queue.forEach(applyLocal); persistSnap();
          S.newForm = null;
          if (r.duplicate) { toast('Ese vehículo ya estaba en curso. Te llevo a él.'); go('servicio/' + r.duplicate); }
          else go('servicio/' + r.id);
        }, '');
        b.disabled = false;
      };
    }
  };
};

/* ---------- Detalle de servicio ---------- */
VIEWS.servicio = function (r) {
  const s = D.service(r.id);
  if (!s) return { title: 'Servicio', back: true, html: empty('rv', 'Servicio no disponible', 'Puede que se haya archivado o que no tengas acceso.') };
  return detailView({ s: s, times: D.times(s.id), incidents: D.incidents(s.id), photos: D.photos(s.id), live: true });
};
VIEWS.historico = function (r) {
  const ctx = S.archived && S.archived.service.id === r.id ? S.archived : null;
  if (!ctx) {
    return { title: 'Historial', back: true, html: '<div class="card empty">Cargando…</div>', mount: async () => {
      try { const d = await api('archivedService', { id: r.id, year: r.sub }); S.archived = d; render(); }
      catch (e) { $('#main').innerHTML = empty('history', 'No se ha podido abrir', e.message); }
    } };
  }
  return detailView({ s: ctx.service, times: ctx.times, incidents: ctx.incidents, photos: ctx.photos, live: false, year: r.sub });
};

function detailView(ctx) {
  const s = ctx.s, c = D.client(s.cliente), u = me().id, live = ctx.live && !s.cerrado;
  const st = ctx.live ? D.status(s) : 'Entregado';
  const people = (function () { const o = {}; ctx.times.forEach(t => { if (t.usuario !== 'MAQUINA') o[t.usuario] = 1; }); return Object.keys(o); })();
  const myMode = live ? D.mode(s.id, u) : '';
  const joined = people.indexOf(u) >= 0;
  const p = D.progress(s);

  // Cabecera con el reloj
  let hero = '<div class="hero"><div class="row between"><div class="grow"><div class="plate">' + esc(s.matricula || s.chasis) + '</div><div class="meta">' + esc(c.nombre) + ' · ' + esc(s.tipo) + (s.vehiculo ? ' · ' + esc(s.vehiculo) : '') + '</div></div>' + '<span class="chip">' + esc(st) + '</span></div>';
  if (live && !isClient()) {
    if (!joined || !myMode) {
      hero += '<p class="meta" style="margin-top:12px">' + (joined ? 'Has salido de este vehículo.' : 'Aún no estás trabajando en este vehículo.') + '</p><button class="btn green wide" style="margin-top:8px" data-clock="Trabajo">' + icon('play') + (joined ? 'Volver a trabajar aquí' : 'Unirme y empezar') + '</button>';
    } else {
      hero += '<div class="meta" style="margin-top:10px">Tu tiempo trabajado aquí</div><div class="big timer" data-sum="' + esc(s.id) + '|Trabajo|' + esc(u) + '">' + hms(D.sum(ctx.times, t => t.usuario === u && t.tipo === 'Trabajo')) + '</div>' +
        '<div class="seg big"><button class="' + (myMode === 'Trabajo' ? 'on g' : '') + '" data-clock="Trabajo">' + icon('play', 's') + 'Trabajo</button><button class="' + (myMode === 'Espera' ? 'on w' : '') + '" data-clock="Espera">' + icon('hourglass', 's') + 'Espera</button><button class="' + (myMode === 'Pausa' ? 'on p' : '') + '" data-clock="Pausa">' + icon('pause', 's') + 'Pausa</button></div>' +
        '<button class="leave" data-leave>' + icon('logout', 's') + 'Salir de este vehículo</button>';
    }
  } else if (s.cerrado) {
    hero += '<div class="row" style="gap:18px;margin-top:12px"><div><div class="meta">Entregado</div><b>' + esc(fDate(s.cerrado, true)) + '</b></div><div><div class="meta">Horas-persona</div><b>' + dur(D.sum(ctx.times, t => t.tipo === 'Trabajo')) + '</b></div><div><div class="meta">Equipo</div><b>' + people.length + '</b></div></div>';
  }
  hero += '</div>';

  // Equipo
  const team = '<div class="card"><div class="row between"><h2>Equipo en el vehículo</h2><span class="small muted">' + (ctx.live && !s.cerrado ? 'Duración ' : '') + (ctx.live && !s.cerrado ? '<span class="timer" data-since="' + esc(s.creado) + '">' + hms(Date.now() - Date.parse(s.creado)) + '</span>' : '') + '</span></div>' +
    (people.length ? people.map(id => {
      const m = ctx.live && !s.cerrado ? D.mode(s.id, id) : '';
      const ms = D.sum(ctx.times, t => t.usuario === id && t.tipo === 'Trabajo');
      return '<div class="person"><span class="av lg ' + (m === 'Trabajo' ? 'on' : '') + '">' + esc(initials(D.userName(id))) + '</span><div class="grow"><b style="font-size:14px">' + esc(D.userName(id)) + (id === u ? ' <span class="muted small">(tú)</span>' : '') + '</b><div class="small muted ellipsis">' + esc((s.fases || {})[id] || 'Recepción') + ' · ' + '<span data-sum="' + esc(s.id) + '|Trabajo|' + esc(id) + '" data-fmt="dur">' + dur(ms) + '</span></div></div>' + (s.cerrado ? '' : modeChip(m)) + '</div>';
    }).join('') : '<p class="muted small" style="margin-top:8px">Nadie ha empezado todavía.</p>') +
    (ctx.live && !s.cerrado ? machineRow(s) : machineSummary(ctx)) + '</div>';

  // Tareas
  const groups = (s.grupos || []).map((g, gi) => {
    const done = g.tasks.filter(t => t.state !== 'pending').length;
    const here = (s.fases || {})[u] === g.name;
    const key = s.id + gi, pref = S.openGroups && S.openGroups[key];
    const openAcc = pref !== undefined ? pref : (live && (here || firstPendingGroup(s) === gi));
    return '<details class="acc" data-g="' + gi + '" ' + (openAcc ? 'open' : '') + '><summary>' + icon('chev', 's chev') + '<b class="grow" style="font-size:14.5px">' + esc(g.name) + '</b>' +
      (live && joined ? '<button class="here ' + (here ? 'on' : '') + '" data-phase="' + gi + '">' + (here ? 'Estás aquí' : 'Estoy aquí') + '</button>' : '') +
      '<span class="count ' + (done === g.tasks.length ? 'done' : '') + '">' + done + '/' + g.tasks.length + '</span></summary>' +
      g.tasks.map((t, ti) => {
        const lock = !live || t.label === 'Albarán firmado';
        const canNa = live && ['Recepción', 'Calidad', 'Entrega', 'Ozono'].indexOf(g.name) < 0 && t.label !== 'Albarán firmado';
        return '<div class="task ' + (t.state === 'done' ? 'done' : t.state === 'na' ? 'na' : '') + '" ' + (lock ? '' : 'data-task="' + gi + '.' + ti + '"') + '><span class="bx">' + (t.state === 'done' ? icon('check', 's') : t.state === 'na' ? '<b style="font-size:9px;color:#fff">N/A</b>' : '') + '</span><span class="tx">' + esc(t.label) +
          (t.state !== 'pending' && t.by ? '<div class="by">' + esc(D.userName(t.by)) + ' · ' + esc(fTime(t.at)) + '</div>' : '') + '</span>' + (canNa ? '<button class="na-btn" data-na="' + gi + '.' + ti + '">No aplica</button>' : '') + '</div>';
      }).join('') + '</details>';
  }).join('');
  const tasks = '<div class="card"><div class="row between" style="margin-bottom:4px"><h2>Protocolo de limpieza</h2><span class="small muted">' + p[0] + '/' + p[1] + '</span></div><div class="progress" style="margin-bottom:6px"><i style="width:' + (p[1] ? Math.round(100 * p[0] / p[1]) : 0) + '%"></i></div>' + groups + '</div>';

  // Fotos
  const gal = ctx.photos.filter(f => f.tipo !== 'Firma');
  const photos = '<div class="card"><div class="row between" style="margin-bottom:10px"><h2>Fotos <span class="muted small">· ' + gal.length + '</span></h2>' + (gal.length && !isClient() ? '<span class="tiny muted row" style="gap:4px">' + icon('eye', 's') + 'visible para el cliente</span>' : '') + '</div>' +
    '<div class="photos">' + (live && !isClient() ? '<button class="ph add" data-addphoto>' + icon('camera', 'l') + 'Añadir</button>' : '') + gal.slice().reverse().map(f => photoTile(f, ctx.year)).join('') + '</div>' +
    (!gal.length && !live ? '<p class="muted small">Sin fotos.</p>' : '') + '</div>';

  // Incidencias
  const incs = '<div class="card"><div class="row between"><h2>Incidencias</h2>' + (live ? '<button class="btn sm soft" data-newinc>' + icon('plus', 's') + 'Nueva</button>' : '') + '</div>' +
    (ctx.incidents.length ? ctx.incidents.map(i => {
      const ph = ctx.photos.filter(f => f.incidencia === i.id);
      return '<div class="inc ' + (i.resuelta ? 'res' : '') + '"><div class="row between"><b style="font-size:14px">' + esc(i.tipo) + '</b>' + (i.resuelta ? '<span class="chip ok">Resuelta</span>' : i.bloqueante ? '<span class="chip bad">Bloquea la entrega</span>' : '<span class="chip warn">Abierta</span>') + '</div><p style="margin-top:3px">' + esc(i.texto) + '</p>' + incAnswers(i) + '<p class="tiny muted row wrap" style="margin-top:3px;gap:6px">' + esc(D.userName(i.por)) + ' · ' + esc(fRel(i.fecha)) + (live ? ' <button class="here ' + (i.visible !== false ? 'on' : '') + '" data-incvis="' + esc(i.id) + '">' + (i.visible !== false ? 'Visible para el cliente' : 'Interna') + '</button>' : ' · ' + (i.visible !== false ? 'visible para el cliente' : 'interna')) + '</p>' +
        (ph.length ? '<div class="photos" style="margin-top:8px">' + ph.map(f => photoTile(f, ctx.year)).join('') + '</div>' : '') +
        (i.resuelta ? '<p class="small" style="margin-top:6px;color:var(--ok)">' + icon('check', 's') + ' ' + esc(i.resuelta.text) + ' <span class="muted">· ' + esc(D.userName(i.resuelta.by)) + '</span></p>' : live ? '<button class="btn sm ghost" style="margin-top:8px" data-resolve="' + esc(i.id) + '">Registrar solución</button>' : '') + '</div>';
    }).join('') : '<p class="muted small" style="margin-top:8px">Sin incidencias.</p>') + '</div>';

  // Notas
  const notes = '<div class="card"><h2>Notas</h2>' + ((s.notas || []).map(n => '<div class="note">' + esc(n.text) + '<div class="tiny muted" style="margin-top:3px">' + esc(D.userName(n.by)) + ' · ' + esc(fRel(n.at)) + '</div></div>').join('') || '<p class="muted small" style="margin-top:6px">Sin notas.</p>') +
    (live ? '<div class="row" style="margin-top:10px;gap:8px"><input class="in grow" id="noteIn" placeholder="Escribe una nota para el equipo o dirección" value="' + esc((S.noteDraft || {})[s.id] || '') + '"><button class="btn sm" style="min-height:44px" data-note>' + icon('note', 's') + '</button></div>' : '') + '</div>';

  // Datos del vehículo
  const info = '<div class="card"><div class="row between"><h2>Datos del vehículo</h2>' + (ctx.live && (isAdmin() || (live && D.mode(s.id, u))) ? '<button class="btn sm soft" data-edit>' + icon('edit', 's') + 'Corregir</button>' : '') + '</div><dl class="kv" style="margin-top:10px">' +
    '<dt>Matrícula</dt><dd>' + esc(s.matricula || '—') + '</dd>' + (s.chasis ? '<dt>Chasis</dt><dd>' + esc(s.chasis) + '</dd>' : '') +
    '<dt>Vehículo</dt><dd>' + esc([s.vehiculo, s.marca, s.modelo].filter(Boolean).join(' · ') || '—') + '</dd><dt>Estado inicial</dt><dd>' + esc(s.suciedad || 'Normal') + '</dd>' +
    ((s.extras || []).length ? '<dt>Extras</dt><dd>' + esc(s.extras.join(', ')) + '</dd>' : '') + (s.exterior ? '<dt>Exterior</dt><dd>Incluido</dd>' : '') +
    '<dt>Registrado</dt><dd>' + esc(fDate(s.creado, true)) + ' · ' + esc(D.userName(s.creadoPor)) + '</dd>' + (s.alcance ? '<dt>Alcance</dt><dd>' + esc(s.alcance) + '</dd>' : '') + '</dl>' +
    (isAdmin() && ctx.live ? '<button class="btn sm danger" style="margin-top:12px" data-archive>' + icon('archive', 's') + 'Quitar del listado</button>' : '') + '</div>';

  const delivery = s.cerrado ? receiptSummary(s, ctx) : live ? deliveryCard(s) : '';

  const share = ctx.live ? '<div class="card"><div class="row between" style="align-items:flex-start"><div class="grow"><h2>Seguimiento del cliente</h2><p class="small muted" style="margin-top:3px">Ve el avance, las fotos y las incidencias visibles' + (D.client(s.cliente).tipo === 'particular' ? '' : ', también desde su portal') + '.</p></div><button class="btn sm soft" data-share>' + icon('send', 's') + 'Compartir</button></div></div>' : '';
  const step = live && !isClient() ? stepCard(s, joined && !!myMode) : '';
  const chat = ctx.live && !isClient() && SRV48() && (live || (s.chat || []).length) ? chatCard(s.chat, 'equipo', live) : '';
  const html = hero + '<div class="detail" style="margin-top:12px"><div class="col">' + step + tasks + photos + incs + '</div><div class="col">' + chat + team + delivery + share + notes + info + '</div></div>';
  return { title: s.matricula || s.chasis, back: true, html: html, mount: el => mountDetail(el, s, ctx) };
}
/* ---------- v4.8 · Servicio paso a paso, manchas y chat con el cliente ---------- */
function stepTip(name, vk, s) {
  const viv = /autocaravana|camper|caravana/.test(vk);
  const T = {
    'Recepción': 'Haz las fotos de cómo llega antes de tocar nada: así no hay dudas con daños previos.',
    'Preparación': viv ? 'Saca y agrupa las pertenencias por zonas. No muevas lo que el cliente haya pedido no tocar.' : 'Saca los objetos sueltos del habitáculo y del maletero a una caja.',
    'Cabina': 'Pantallas y botones solo con microfibra apenas húmeda, nunca el producto directo.',
    'Interior': viv ? 'Trabaja de arriba abajo y del fondo hacia la puerta.' : 'Pantallas y botones con microfibra apenas húmeda. Aspira bajo los asientos moviéndolos.',
    'Cocina': 'Producto neutro en encimera y frentes. El frigorífico se queda con la puerta entreabierta para que ventile.',
    'Baño': 'Nada de lejía en el plato de ducha ni en sanitarios de plástico. El WC químico, con su producto.',
    'Salón y dormitorio': 'Aspira primero colchones y tapicería. Si hay una mancha fuerte, regístrala antes de tratarla.',
    'Ozono': 'Nadie dentro, ni personas ni animales. Ventila antes de volver a entrar.',
    'Final interior': 'Fregar el suelo es lo último: termina hacia la puerta.',
    'Exterior': viv ? 'Sin agua a presión directa en juntas, claraboyas ni ventanas de metacrilato. En el techo, cuidado con las placas solares.' : 'Presión a distancia en gomas y molduras, y seca bien para que no queden marcas.',
    'Calidad': 'Haz las fotos del resultado en las mismas zonas que las de llegada.',
    'Entrega': 'Antes de que firme, explica al cliente las manchas o limitaciones registradas.'
  };
  let t = T[name] || 'Sigue el orden de las tareas y márcalas al terminar cada una.';
  if (/Intens|Elevado|Recupera/i.test(s.suciedad || '')) t += ' Viene con suciedad fuerte: registra las manchas que no salgan.';
  return t;
}
function stepCard(s, working) {
  const gs = s.grupos || []; if (!gs.length) return '';
  const pend = g => g.tasks.some(t => t.state === 'pending' && t.label !== 'Albarán firmado');
  const here = (s.fases || {})[me().id];
  let gi = gs.findIndex(g => g.name === here && pend(g));
  if (gi < 0) gi = gs.findIndex(pend);
  const vk = VK(s.vehiculo) || 'autocaravana';
  const segs = '<div class="ssegs">' + gs.map((g, i) => '<i class="' + (!pend(g) ? 'd' : i === gi ? 'n' : '') + '"></i>').join('') + '</div>';
  const head = '<div class="shd">' + veh(vk, 'sv') + '<div class="grow" style="min-width:0"><b>' + esc(s.vehiculo || 'Vehículo') + ' · ' + esc(s.tipo) + '</b><span>' + esc((s.extras || []).join(', ') || 'Sin extras') + ' · estado ' + esc((s.suciedad || 'Normal').toLowerCase()) + '</span></div></div>' + segs;
  const tools = SRV48() ? '<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm ghost grow sman" data-mancha>' + icon('camera', 's') + 'Mancha intensa</button><button class="btn sm ghost grow" data-chatgo>' + icon('chat', 's') + 'Chat cliente</button></div>' : '';
  if (gi < 0) return '<div class="card stepc ok">' + head + '<p style="margin-top:10px"><b>¡Todos los pasos hechos!</b></p><p class="small muted">Solo falta la entrega: revisa con el cliente y firma el albarán abajo.</p>' + tools + '</div>';
  const g = gs[gi], nx = gs.findIndex((x, i) => i > gi && pend(x));
  return '<div class="card stepc">' + head + '<div class="row between" style="margin-top:6px"><span class="tiny muted">Paso ' + (gi + 1) + ' de ' + gs.length + '</span><span class="tiny muted">' + g.tasks.filter(t => t.state !== 'pending').length + '/' + g.tasks.length + ' tareas</span></div>' +
    '<div class="snow"><small>AHORA</small><h2>' + esc(g.name) + '</h2></div>' +
    g.tasks.map((t, ti) => t.label === 'Albarán firmado' ? '' : '<div class="task ' + (t.state === 'done' ? 'done' : t.state === 'na' ? 'na' : '') + '" data-task="' + gi + '.' + ti + '"><span class="bx">' + (t.state === 'done' ? icon('check', 's') : t.state === 'na' ? '<b style="font-size:9px;color:#fff">N/A</b>' : '') + '</span><span class="tx">' + esc(t.label) + '</span></div>').join('') +
    '<div class="stip">' + icon('alert', 's') + '<span>' + esc(stepTip(g.name, vk, s)) + '</span></div>' + tools +
    '<button class="btn green wide sbig" data-stepdone="' + gi + '"' + (working || isAdmin() ? '' : ' disabled') + '>' + icon('check') + esc(g.name) + ' hecho' + (nx >= 0 ? ' · siguiente: ' + esc(gs[nx].name) : '') + '</button>' +
    (working || isAdmin() ? '' : '<p class="tiny muted" style="text-align:center;margin-top:6px">Pulsa «Unirme y empezar» arriba para ir marcando.</p>') + '</div>';
}
function manchaSheet(s) {
  const vk = VK(s.vehiculo), viv = /autocaravana|camper|caravana/.test(vk);
  const ZON = viv ? ['Sofá / dinette', 'Colchón', 'Cortinas', 'Suelo', 'Encimera', 'Techo', 'Asiento de cabina', 'Otro'] : ['Asiento', 'Alfombrilla', 'Moqueta', 'Techo', 'Puerta', 'Maletero', 'Otro'];
  const TIP = ['Vino / bebida', 'Grasa / aceite', 'Moho / humedad', 'Orina / mascota', 'Barro', 'Comida', 'No se sabe'];
  const INT = ['Leve', 'Fuerte', 'Muy intensa'], RES = ['Se ha quitado', 'Ha mejorado', 'No sale', 'Aún sin tratar'];
  const st = { z: '', t: '', i: 'Fuerte', r: '' }; let files = [];
  const chips = (k, l) => '<div class="chips" data-grp="' + k + '">' + l.map(x => '<button type="button" data-v="' + esc(x) + '" class="' + (st[k] === x ? 'on' : '') + '">' + esc(x) + '</button>').join('') + '</div>';
  sheet('Mancha intensa', '<p class="small muted" style="margin-top:0">Queda en el servicio y en el albarán. Si es visible, el cliente la ve en su seguimiento (sin correo).</p>' +
    '<label class="f">Fotos (antes y, si puedes, después)</label><div class="photos" id="mp"><button type="button" class="ph add" id="mpa">' + icon('camera', 'l') + 'Añadir</button></div>' +
    '<label class="f">¿Dónde está?</label>' + chips('z', ZON) + '<label class="f">¿De qué es?</label>' + chips('t', TIP) + '<label class="f">Intensidad</label>' + chips('i', INT) + '<label class="f">Resultado</label>' + chips('r', RES) +
    '<label class="f">Nota (opcional)</label><input class="in" id="mn" placeholder="Producto usado, tiempo, si se ha avisado…">' +
    '<div class="row between" style="margin-top:10px"><div><b style="font-size:14px">Visible para el cliente</b></div><label class="switch"><input type="checkbox" id="mv" checked><span></span></label></div>' +
    '<div class="actions"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn" id="msave" style="background:var(--bad)">Guardar mancha</button></div>', (el, close) => {
    $$('[data-grp]', el).forEach(g => $$('[data-v]', g).forEach(b => b.onclick = () => { st[g.dataset.grp] = b.dataset.v; $$('[data-v]', g).forEach(x => x.classList.toggle('on', x === b)); }));
    const draw = () => { $$('.ph.prev', el).forEach(x => x.remove()); files.forEach(f => { const u = URL.createObjectURL(f); $('#mp', el).insertAdjacentHTML('beforeend', '<div class="ph prev"><img src="' + u + '" alt=""></div>'); }); };
    $('#mpa', el).onclick = async () => { files = files.concat(await pickCamera()); draw(); };
    el.querySelector('[data-cancel]').onclick = close;
    $('#msave', el).onclick = async () => {
      if (!st.z) return toast('Elige dónde está la mancha.', true);
      if (!st.r) return toast('Indica el resultado.', true);
      if (!files.length) return toast('Añade al menos una foto.', true);
      const nota = $('#mn', el).value.trim(), vis = $('#mv', el).checked, iid = uid();
      const text = [st.z, st.t || 'origen sin identificar', st.i.toLowerCase(), st.r.toLowerCase()].join(' · ') + (nota ? '. ' + nota : '');
      close();
      await enqueue('op', { id: s.id, op: 'incident', d: { incidentId: iid, type: 'Mancha intensa', text: text, blocking: false, visible: vis } });
      if (st.r !== 'Aún sin tratar') await enqueue('op', { id: s.id, op: 'resolve', d: { incidentId: iid, text: st.r === 'Se ha quitado' ? 'Mancha eliminada' : st.r === 'Ha mejorado' ? 'Tratada: ha mejorado, puede quedar algo de marca' : 'Tratada sin éxito: no sale (explicado al cliente)' } });
      queuePhotos(s, files, 'Incidencia', vis, iid);
      toast('Mancha registrada');
    };
  });
}
function chatBubbles(list, side) {
  const l = list || [];
  if (!l.length) return '<p class="small muted" style="text-align:center;padding:10px 0">' + (side === 'equipo' ? 'Aún no hay mensajes. Escribe al cliente para que sepa que estáis con su vehículo.' : 'Escribe aquí a quien está con tu vehículo.') + '</p>';
  let day = '';
  return l.map(m => {
    const d = fDate(m.at), sep = d !== day ? '<div class="cmsg s">' + esc(d) + '</div>' : ''; day = d;
    if (m.de === 'sistema') return sep + '<div class="cmsg s">' + esc(m.texto) + '</div>';
    const mine = m.de === side;
    return sep + '<div class="cmsg ' + (mine ? 'me' : 'it') + '">' + (!mine ? '<small>' + esc(m.de === 'equipo' ? (m.nombre || 'Equipo') + ' · Efecto Mariposa' : (m.nombre || 'Cliente')) + '</small>' : '') + esc(m.texto) + '<em>' + esc(fTime(m.at)) + '</em></div>';
  }).join('');
}
function chatCard(list, side, canSend) {
  const l = list || [], last = l[l.length - 1], nuevo = side === 'equipo' && last && last.de === 'cliente';
  const Q = side === 'equipo' ? ['Ya estamos con tu vehículo', 'Te mando fotos en un momento', 'Ya está listo para recoger', '¿Puedo llamarte un momento?'] : ['¡Gracias!', '¿A qué hora estará listo?', 'Llamadme, por favor'];
  return '<div class="card chatc' + (nuevo ? ' hot' : '') + '" id="svchat"><div class="row between"><h2>' + icon('chat', 's') + ' Chat ' + (side === 'equipo' ? 'con el cliente' : 'con el equipo') + '</h2>' + (nuevo ? '<span class="chip warn">Nuevo mensaje</span>' : '') + '</div>' +
    '<div class="clistm" id="chatList">' + chatBubbles(l, side) + '</div>' +
    (canSend ? '<div class="chips scrollx" style="margin-top:8px">' + Q.map(q => '<button type="button" data-chatq="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div><div class="row" style="gap:8px;margin-top:8px">' + (side === 'equipo' ? '<button class="iconbtn" data-addphoto aria-label="Enviar fotos">' + icon('camera') + '</button>' : '') + '<input class="in grow" id="chatIn" placeholder="Escribe un mensaje" autocomplete="off"><button class="btn green" data-chatsend aria-label="Enviar">' + icon('send') + '</button></div>' + (side === 'equipo' ? '<p class="tiny muted" style="margin-top:6px">Las fotos que marques como visibles le aparecen al cliente en su seguimiento.</p>' : '') : '') + '</div>';
}
function firstPendingGroup(s) { return (s.grupos || []).findIndex(g => g.tasks.some(t => t.state === 'pending')); }

function machineRow(s) {
  const on = s.maquina && s.maquina.on;
  return '<div class="person">' + '<span class="av lg" style="background:' + (on ? 'var(--info-bg)' : 'var(--bg)') + ';color:var(--info)">' + icon('fan', 's') + '</span><div class="grow"><b style="font-size:14px">' + (on ? esc(s.maquina.label) : 'Ozono / máquina') + '</b><div class="small muted">' + (on ? 'En marcha · <span class="timer" data-since="' + esc(s.maquina.inicio) + '">' + hms(Date.now() - Date.parse(s.maquina.inicio)) + '</span>' : 'No cuenta como horas de persona') + '</div></div><label class="switch"><input type="checkbox" data-machine ' + (on ? 'checked' : '') + '><span></span></label></div>';
}
function machineSummary(ctx) {
  const m = ctx.times.filter(t => t.usuario === 'MAQUINA');
  return m.length ? '<div class="person"><span class="av lg" style="background:var(--info-bg);color:var(--info)">' + icon('fan', 's') + '</span><div class="grow"><b style="font-size:14px">Máquina</b><div class="small muted">' + esc(m.map(t => t.tipo).join(', ')) + ' · ' + dur(D.sum(m, () => true)) + '</div></div></div>' : '';
}

function photoTile(f, year) {
  const key = f.id;
  const src = S.thumbs[key] || S.thumbs['local:' + key] || '';
  const pending = S.queue.some(q => q.kind === 'photo' && q.data.photoId === f.id);
  return '<div class="ph" data-photo="' + esc(f.id) + '" data-year="' + esc(year || '') + '">' + (src ? '<img src="' + src + '" alt="">' : '') + '<span class="tag">' + esc(f.tipo) + '</span>' +
    (!isClient() ? '<span class="vis ' + (f.visible ? '' : 'off') + '">' + icon(f.visible ? 'eye' : 'eyeoff', 's') + '</span>' : '') + (pending ? '<span class="pend"><i class="dot busy"></i></span>' : '') + '</div>';
}

function fetchPhoto(id, size, year) {
  if (S.publicToken) return api('publicPhoto', { t: S.publicToken, photoId: id, size: size }, 90000);
  return api('photo', { photoId: id, size: size, year: year || undefined }, 90000);
}
/* Miniaturas: se cargan en segundo plano (3 a la vez) y se guardan en el móvil */
const thumbQ = [];
let thumbBusy = 0;
function loadThumbs(root) {
  $$('.ph[data-photo]', root).forEach(el => {
    const id = el.dataset.photo;
    if (S.thumbs[id] || S.thumbs['local:' + id] || el.dataset.loading) return;
    el.dataset.loading = '1';
    thumbQ.push({ id: id, year: el.dataset.year });
  });
  pumpThumbs();
}
function pumpThumbs() {
  while (thumbBusy < 3 && thumbQ.length) {
    const it = thumbQ.shift();
    thumbBusy++;
    (async () => {
      try {
        let v = await IDB.tget(it.id);
        if (!v) { const r = await fetchPhoto(it.id, 'mini', it.year); v = r.data; IDB.tput(it.id, v); }
        S.thumbs[it.id] = v;
        $$('.ph[data-photo="' + it.id + '"]').forEach(el => { if (!el.querySelector('img')) el.insertAdjacentHTML('afterbegin', '<img src="' + v + '" alt="">'); });
      } catch (e) {}
      finally { thumbBusy--; pumpThumbs(); }
    })();
  }
}

function mountDetail(el, s, ctx) {
  loadThumbs(el);
  S.openGroups = S.openGroups || {};
  $$('details.acc', el).forEach(d => d.addEventListener('toggle', () => { S.openGroups[s.id + d.dataset.g] = d.open; }));
  const live = ctx.live && !s.cerrado;
  el.addEventListener('click', async e => {
    const t = e.target;
    const ph = t.closest('[data-photo]');
    if (ph) return viewPhoto(ph.dataset.photo, ph.dataset.year, ctx);
    if (t.closest('[data-share]')) return shareTracking(s);
    if (!live) return;
    const ck = t.closest('[data-clock]');
    if (ck) {
      const kind = ck.dataset.clock;
      if (D.mode(s.id, me().id) === kind) return;
      let reason = '';
      if (kind === 'Espera') { reason = await promptSheet('¿Por qué esperas?', 'Motivo', { chips: ['Esperando llaves', 'Falta material', 'Esperando al cliente', 'Vehículo ocupado', 'Sin agua o luz'], ok: 'Poner en espera' }); if (!reason) return; }
      const other = D.myOpen();
      if (kind === 'Trabajo' && other && other.servicio !== s.id) { const o = D.service(other.servicio); toast('Has salido de ' + (o ? (o.matricula || o.chasis) : 'otro vehículo') + ' y empiezas aquí.'); }
      return enqueue('op', { id: s.id, op: 'clock', d: { kind: kind, reason: reason } });
    }
    if (t.closest('[data-leave]')) return enqueue('op', { id: s.id, op: 'leave', d: {} });
    const ph2 = t.closest('[data-phase]');
    if (ph2) { e.preventDefault(); e.stopPropagation(); return enqueue('op', { id: s.id, op: 'phase', d: { g: Number(ph2.dataset.phase) } }); }
    const na = t.closest('[data-na]');
    if (na) { e.stopPropagation(); const [g, ti] = na.dataset.na.split('.').map(Number); const cur = s.grupos[g].tasks[ti].state; return enqueue('op', { id: s.id, op: 'tasks', d: { items: [{ g: g, t: ti, state: cur === 'na' ? 'pending' : 'na' }] } }); }
    const tk = t.closest('[data-task]');
    if (tk) {
      if (!D.mode(s.id, me().id) && !isAdmin()) return toast('Pulsa «Unirme y empezar» para marcar tareas.', true);
      const [g, ti] = tk.dataset.task.split('.').map(Number); const cur = s.grupos[g].tasks[ti].state;
      return enqueue('op', { id: s.id, op: 'tasks', d: { items: [{ g: g, t: ti, state: cur === 'done' ? 'pending' : 'done' }] } });
    }
    const iv = t.closest('[data-incvis]');
    if (iv) { const inc = D.incidents(s.id).find(x => x.id === iv.dataset.incvis); return enqueue('op', { id: s.id, op: 'incidentVisible', d: { incidentId: inc.id, visible: inc.visible === false } }); }
    if (t.closest('[data-addphoto]')) return addPhotos(s);
    if (t.closest('[data-newinc]')) return newIncident(s);
    if (t.closest('[data-mancha]')) return manchaSheet(s);
    if (t.closest('[data-chatgo]')) { const c = $('#svchat'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => { const i = $('#chatIn'); if (i) i.focus(); }, 400); } return; }
    const cq = t.closest('[data-chatq]');
    if (cq) { const i = $('#chatIn'); if (i) { i.value = cq.dataset.chatq; i.focus(); } return; }
    if (t.closest('[data-chatsend]')) { const i = $('#chatIn'); const v = i ? i.value.trim() : ''; if (!v) return i && i.focus(); i.value = ''; if (S.chatDraft) delete S.chatDraft[s.id]; return enqueue('op', { id: s.id, op: 'chat', d: { msgId: uid(), text: v } }); }
    const sd = t.closest('[data-stepdone]');
    if (sd) {
      if (!D.mode(s.id, me().id) && !isAdmin()) return toast('Pulsa «Unirme y empezar» para marcar tareas.', true);
      const gi = Number(sd.dataset.stepdone), g = s.grupos[gi];
      const items = []; g.tasks.forEach((x, ti) => { if (x.state === 'pending' && x.label !== 'Albarán firmado') items.push({ g: gi, t: ti, state: 'done' }); });
      if (items.length) await enqueue('op', { id: s.id, op: 'tasks', d: { items: items } });
      const nx = s.grupos.findIndex((x, i) => i > gi && x.tasks.some(y => y.state === 'pending' && y.label !== 'Albarán firmado'));
      if (nx >= 0) await enqueue('op', { id: s.id, op: 'phase', d: { g: nx } });
      toast(nx >= 0 ? g.name + ' hecho · ahora: ' + s.grupos[nx].name : '¡Todos los pasos hechos!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const rs = t.closest('[data-resolve]');
    if (rs) { const v = await promptSheet('Solución de la incidencia', '¿Cómo se ha resuelto o a quién se ha comunicado?', { ok: 'Guardar solución' }); if (v) enqueue('op', { id: s.id, op: 'resolve', d: { incidentId: rs.dataset.resolve, text: v } }); return; }
    if (t.closest('[data-note]')) { const i = $('#noteIn'); const v = i.value.trim(); if (!v) return i.focus(); i.value = ''; if (S.noteDraft) delete S.noteDraft[s.id]; return enqueue('op', { id: s.id, op: 'note', d: { noteId: uid(), text: v } }); }
    if (t.closest('[data-edit]')) return editVehicle(s);
    if (t.closest('[data-archive]')) {
      const v = await promptSheet('Quitar del listado', 'Motivo (por ejemplo: servicio de prueba, duplicado…)', { ok: 'Quitar' });
      if (v) await command(async () => { await api('op', { id: s.id, op: 'archive', d: { reason: v } }); await sync(true); go('servicios'); }, 'Servicio retirado');
      return;
    }
  });
  const mc = $('[data-machine]', el);
  if (mc) mc.onchange = async () => {
    if (mc.checked) {
      const label = await promptSheet('¿Qué queda en marcha?', 'Descripción', { chips: ['Ozono en marcha', 'Secando', 'Ventilando'], ok: 'Poner en marcha' });
      if (!label) { mc.checked = false; return; }
      enqueue('op', { id: s.id, op: 'machine', d: { on: true, label: label } });
    } else enqueue('op', { id: s.id, op: 'machine', d: { on: false } });
  };
  const ni = $('#noteIn', el);
  if (ni) ni.oninput = () => { (S.noteDraft = S.noteDraft || {})[s.id] = ni.value; };
  const ci = $('#chatIn', el); if (ci) { ci.value = (S.chatDraft || {})[s.id] || ''; ci.oninput = () => { (S.chatDraft = S.chatDraft || {})[s.id] = ci.value; }; ci.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); delete (S.chatDraft || {})[s.id]; const b = $('[data-chatsend]', el); if (b) b.click(); } }; }
  const cl = $('#chatList', el); if (cl) cl.scrollTop = cl.scrollHeight;
  if (live) mountDelivery(el, s);
}

/* ---------- Fotos ---------- */
async function compress(file, max, q) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(Error('Formato de imagen no compatible.')); i.src = url; });
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
function pickFiles() {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.onchange = () => res(Array.from(inp.files || []));
    inp.click();
  });
}
async function queuePhotos(s, files, kind, visible, incidentId) {
  if (!files.length) return;
  toast('Preparando ' + files.length + (files.length === 1 ? ' foto…' : ' fotos…'));
  for (const f of files) {
    try {
      const data = await compress(f, 1600, 0.82), thumb = await compress(f, 360, 0.7);
      const id = uid();
      S.thumbs['local:' + id] = thumb;
      await enqueue('photo', { id: s.id, photoId: id, kind: kind, visible: visible, incidentId: incidentId || '', data: data, thumb: thumb });
    } catch (e) { toast(e.message, true); }
  }
  toast(files.length === 1 ? 'Foto guardada' : files.length + ' fotos guardadas');
}
function addPhotos(s) {
  const kinds = ['Antes', 'Después', 'Exterior', 'Interior', 'Detalle'];
  let kind = S.lastKind || 'Antes', vis = kind !== 'Detalle';
  sheet('Añadir fotos', '<label class="f" style="margin-top:0">Tipo de foto</label><div class="chips" id="pk">' + kinds.map(k => '<button type="button" data-k="' + k + '" class="' + (k === kind ? 'on' : '') + '">' + k + '</button>').join('') + '</div>' +
    '<div class="row between" style="margin-top:14px"><div><b style="font-size:14px">Visible para el cliente</b><p class="small muted">Si lo desactivas, la foto queda solo para el equipo.</p></div><label class="switch"><input type="checkbox" id="pv" ' + (vis ? 'checked' : '') + '><span></span></label></div>' +
    '<div class="actions"><button class="btn green" id="pgo">' + icon('camera') + 'Hacer o elegir fotos</button></div><p class="tiny muted" style="text-align:center;margin-top:8px">Puedes elegir varias a la vez. Se guardan aunque no haya cobertura.</p>', (el, close) => {
    $$('[data-k]', el).forEach(b => b.onclick = () => { kind = b.dataset.k; S.lastKind = kind; $$('[data-k]', el).forEach(x => x.classList.toggle('on', x === b)); $('#pv').checked = kind !== 'Detalle'; });
    $('#pgo').onclick = async () => { const v = $('#pv').checked; const files = await pickFiles(); close(); queuePhotos(s, files, kind, v); };
  });
}
function newIncident(s) {
  const types = S.data.config.tiposIncidencia;
  let files = [];
  sheet('Nueva incidencia', '<label class="f" style="margin-top:0">Tipo</label><select class="in" id="it">' + types.map(t => '<option>' + esc(t) + '</option>').join('') + '</select>' +
    '<label class="f">Descripción</label><textarea class="in" id="ix" placeholder="Qué pasa, dónde y qué se ha hecho"></textarea>' +
    '<label class="check"><input type="checkbox" id="ib"> Impide terminar o entregar el vehículo</label>' +
    '<div class="row between" style="margin-top:4px"><div><b style="font-size:14px">Visible para el cliente</b><p class="small muted">La incidencia y sus fotos. Recibirá un aviso por correo.</p></div><label class="switch"><input type="checkbox" id="iv" checked><span></span></label></div>' +
    '<label class="f">Fotos de la incidencia</label><div class="photos" id="ip"><button type="button" class="ph add" id="ipa">' + icon('camera', 'l') + 'Añadir</button></div>' +
    '<div class="actions"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn" id="isave">Registrar</button></div>', (el, close) => {
    const draw = () => { $$('.ph.prev', el).forEach(x => x.remove()); files.forEach(f => { const u = URL.createObjectURL(f); $('#ip').insertAdjacentHTML('beforeend', '<div class="ph prev"><img src="' + u + '" alt=""></div>'); }); };
    $('#ipa').onclick = async () => { files = files.concat(await pickFiles()); draw(); };
    el.querySelector('[data-cancel]').onclick = close;
    $('#isave').onclick = async () => {
      const text = $('#ix').value.trim();
      if (!text) return toast('Describe la incidencia.', true);
      if (!files.length) return toast('Añade al menos una foto.', true);
      const iid = uid();
      const vis = $('#iv').checked, type = $('#it').value, blocking = $('#ib').checked;
      close();
      await enqueue('op', { id: s.id, op: 'incident', d: { incidentId: iid, type: type, text: text, blocking: blocking, visible: vis } });
      queuePhotos(s, files, 'Incidencia', vis, iid);
    };
  });
}
async function viewPhoto(id, year, ctx) {
  const f = ctx.photos.find(x => x.id === id); if (!f) return;
  const v = document.createElement('div');
  v.className = 'viewer';
  const staff = !isClient() && !S.publicToken;
  v.innerHTML = '<div class="bar"><button class="iconbtn" data-close aria-label="Cerrar">' + icon('x') + '</button><b class="grow">' + esc(f.tipo) + '</b></div><img alt="" src="' + (S.thumbs[id] || S.thumbs['local:' + id] || '') + '"><div class="foot"><span class="small">' + (staff ? esc(D.userName(f.por)) + ' · ' : '') + esc(fRel(f.fecha)) + '</span>' +
    (staff && ctx.live ? '<label class="row small" style="gap:8px">Visible para el cliente <span class="switch"><input type="checkbox" data-vis ' + (f.visible ? 'checked' : '') + '><span></span></span></label>' : '') + '</div>';
  document.body.appendChild(v);
  v.querySelector('[data-close]').onclick = () => v.remove();
  const vis = v.querySelector('[data-vis]');
  if (vis) vis.onchange = () => { enqueue('photoVisible', { photoId: id, visible: vis.checked }); };
  if (!S.queue.some(q => q.kind === 'photo' && q.data.photoId === id)) {
    try { const r = await fetchPhoto(id, 'full', year); if (v.isConnected) v.querySelector('img').src = r.data; } catch (e) {}
  } else {
    const q = S.queue.find(q => q.kind === 'photo' && q.data.photoId === id); if (q) v.querySelector('img').src = q.data.data;
  }
}

function editVehicle(s) {
  const adm = isAdmin();
  sheet('Corregir datos', '<label class="f" style="margin-top:0">Matrícula</label><input class="in plate" id="em" value="' + esc(s.matricula) + '">' +
    (adm ? '<label class="f">Nº chasis</label><input class="in" id="ec" value="' + esc(s.chasis) + '"><div class="two"><div><label class="f">Marca</label><input class="in" id="eb" value="' + esc(s.marca) + '"></div><div><label class="f">Modelo</label><input class="in" id="eo" value="' + esc(s.modelo) + '"></div></div><label class="f">Vehículo</label><select class="in" id="ev">' + VEHICULOS.map(v => '<option ' + (v === s.vehiculo ? 'selected' : '') + '>' + v + '</option>').join('') + '</select><label class="f">Alcance</label><textarea class="in" id="ea">' + esc(s.alcance) + '</textarea>' : '') +
    '<label class="f">Motivo de la corrección</label><input class="in" id="er" placeholder="Por ejemplo: matrícula mal escrita">' +
    '<div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn" id="es">Guardar</button></div>', (el, close) => {
    el.querySelector('[data-c]').onclick = close;
    $('#es').onclick = async () => {
      const body = { matricula: $('#em').value, reason: $('#er').value };
      if (adm) Object.assign(body, { chasis: $('#ec').value, marca: $('#eb').value, modelo: $('#eo').value, vehiculo: $('#ev').value, alcance: $('#ea').value });
      if (!body.reason.trim()) return toast('Indica el motivo.', true);
      const ok = await command(async () => { if (S.queue.length) await flush(); await api('op', { id: s.id, op: 'edit', d: body }); await sync(true); }, 'Datos corregidos');
      if (ok) close();
    };
  });
}

/* ---------- Entrega y firma ---------- */
function blockers(s) {
  const out = [];
  const pend = []; (s.grupos || []).forEach(g => g.tasks.forEach(t => { if (t.state === 'pending' && t.label !== 'Albarán firmado') pend.push(t); }));
  if (pend.length) out.push(pend.length + (pend.length === 1 ? ' tarea pendiente' : ' tareas pendientes'));
  const inc = D.incidents(s.id);
  if (inc.some(i => !i.resuelta)) out.push('Incidencias sin solución registrada');
  if (['Elevado', 'Intensivo'].indexOf(s.suciedad) >= 0 && !inc.some(i => i.tipo === 'Suciedad extraordinaria')) out.push('Falta la incidencia de suciedad extraordinaria con fotos');
  if (D.times(s.id).some(t => !t.fin && t.tipo === 'Trabajo' && t.usuario !== me().id)) out.push('Otro compañero sigue trabajando (debe salir del vehículo)');
  if (s.maquina && s.maquina.on) out.push('Hay una máquina en marcha');
  return out;
}
const RECEIPT = {};
function deliveryCard(s) {
  const b = blockers(s);
  const r = RECEIPT[s.id] || (RECEIPT[s.id] = { signer: '', role: D.client(s.cliente).tipo === 'empresa' ? 'Responsable de empresa' : 'Cliente', conformity: 'Conforme', observations: '', accepted: false, strokes: [] });
  if (b.length) return '<div class="card"><h2>Entrega y albarán</h2><p class="small muted" style="margin-top:6px">Para firmar la entrega falta:</p><ul class="small" style="margin:6px 0 0;padding-left:18px">' + b.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
  return '<div class="card" id="deliv"><h2>Entrega y albarán</h2><p class="small muted" style="margin-top:4px">Todo listo. Quien recibe el vehículo revisa y firma en pantalla.</p>' +
    '<label class="f">Nombre y apellidos de quien recibe</label><input class="in" id="rs" value="' + esc(r.signer) + '" autocomplete="off">' +
    '<label class="f">En calidad de</label><select class="in" id="rr">' + ['Cliente', 'Responsable de empresa', 'Representante autorizado'].map(x => '<option ' + (x === r.role ? 'selected' : '') + '>' + x + '</option>').join('') + '</select>' +
    '<label class="f">Resultado</label><div class="seg" id="rc"><button type="button" class="' + (r.conformity === 'Conforme' ? 'on' : '') + '" data-c="Conforme">Conforme</button><button type="button" class="' + (r.conformity !== 'Conforme' ? 'on' : '') + '" data-c="Con observaciones">Con observaciones</button></div>' +
    '<div id="robs" ' + (r.conformity === 'Conforme' ? 'hidden' : '') + '><label class="f">Observaciones</label><textarea class="in" id="ro">' + esc(r.observations) + '</textarea></div>' +
    '<label class="f">Firma</label><canvas class="sig" id="sig" width="900" height="340"></canvas><div class="row between" style="margin-top:6px"><span class="tiny muted">Firma con el dedo dentro del recuadro</span><button class="btn sm soft" type="button" id="sigClear">Borrar</button></div>' +
    '<label class="check"><input type="checkbox" id="ra" ' + (r.accepted ? 'checked' : '') + '> He revisado el servicio y recibo el vehículo en las condiciones indicadas.</label>' +
    '<button class="btn green wide" id="rgo">' + icon('sign') + 'Firmar y entregar</button></div>';
}
function mountDelivery(el, s) {
  const box = $('#deliv', el); if (!box) return;
  const r = RECEIPT[s.id];
  $('#rs').oninput = e => r.signer = e.target.value;
  $('#rr').onchange = e => r.role = e.target.value;
  $('#ra').onchange = e => r.accepted = e.target.checked;
  const ro = $('#ro'); ro.oninput = () => r.observations = ro.value;
  $$('[data-c]', $('#rc')).forEach(b => b.onclick = () => { r.conformity = b.dataset.c; $$('[data-c]', $('#rc')).forEach(x => x.classList.toggle('on', x === b)); $('#robs').hidden = r.conformity === 'Conforme'; });
  const c = $('#sig'), x = c.getContext('2d');
  let active = null;
  const draw = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#102d48'; x.lineWidth = 4.5; x.lineCap = 'round'; x.lineJoin = 'round'; r.strokes.forEach(st => { if (st.length < 2) return; x.beginPath(); x.moveTo(st[0][0], st[0][1]); st.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.stroke(); }); };
  const pt = e => { const q = c.getBoundingClientRect(); return [(e.clientX - q.left) * c.width / q.width, (e.clientY - q.top) * c.height / q.height]; };
  c.addEventListener('pointerdown', e => { if (active !== null) return; e.preventDefault(); active = e.pointerId; r.strokes.push([pt(e)]); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (active !== e.pointerId) return; r.strokes[r.strokes.length - 1].push(pt(e)); draw(); });
  const stop = e => { if (active === e.pointerId) active = null; };
  c.addEventListener('pointerup', stop); c.addEventListener('pointercancel', stop);
  draw();
  $('#sigClear').onclick = () => { r.strokes = []; draw(); };
  $('#rgo').onclick = async () => {
    const signed = r.strokes.some(st => st.length > 3);
    if (!r.signer.trim()) return toast('Indica el nombre de quien recibe.', true);
    if (r.conformity !== 'Conforme' && !r.observations.trim()) return toast('Escribe las observaciones.', true);
    if (!signed) return toast('Falta la firma.', true);
    if (!r.accepted) return toast('Marca la casilla de conformidad.', true);
    if (!(await confirmSheet('Entregar vehículo', 'Se guardará el albarán firmado y el servicio quedará cerrado.', 'Firmar y entregar'))) return;
    const sigData = c.toDataURL('image/png');
    await command(async () => {
      if (S.queue.length) { await flush(); if (S.queue.length) throw Object.assign(Error('Hay cambios pendientes de enviar. Espera a tener cobertura.'), { server: true }); }
      await api('op', { id: s.id, op: 'close', d: { requestId: 'close-' + s.id, receipt: { signer: r.signer, role: r.role, conformity: r.conformity, observations: r.observations, accepted: true, signature: sigData } } }, 90000);
      delete RECEIPT[s.id];
      await sync(true);
    }, 'Vehículo entregado');
  };
}
function receiptSummary(s, ctx) {
  const r = s.recibo;
  if (!r) return '<div class="card"><h2>Entrega</h2><p class="muted small" style="margin-top:6px">Sin albarán firmado.</p></div>';
  const sig = ctx.photos.find(f => f.id === r.firma);
  return '<div class="card"><div class="row between"><h2>Albarán firmado</h2><span class="chip info">' + esc(r.numero) + '</span></div><dl class="kv" style="margin-top:10px"><dt>Recibe</dt><dd>' + esc(r.signer) + ' · ' + esc(r.role) + '</dd><dt>Resultado</dt><dd>' + esc(r.conformity) + '</dd>' + (r.observations ? '<dt>Observaciones</dt><dd>' + esc(r.observations) + '</dd>' : '') + '<dt>Fecha</dt><dd>' + esc(fDate(r.at, true)) + '</dd><dt>Registrado por</dt><dd>' + esc(D.userName(r.by)) + '</dd></dl>' +
    (sig ? '<div class="photos" style="margin-top:10px;grid-template-columns:160px">' + photoTile(sig, ctx.year).replace('class="ph"', 'class="ph" style="aspect-ratio:2.6;background:#fff;border:1px solid var(--line)"') + '</div>' : '') + '</div>';
}

/* ---------- Incidencias ---------- */
VIEWS.incidencias = function () {
  const tab = S.ui.incTab;
  const all = D.incidents().filter(i => D.service(i.servicio));
  const list = all.filter(i => tab === 'open' ? !i.resuelta : !!i.resuelta).sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  const html = '<div class="seg" style="margin-bottom:12px"><button class="' + (tab === 'open' ? 'on' : '') + '" data-t="open">Abiertas · ' + all.filter(i => !i.resuelta).length + '</button><button class="' + (tab !== 'open' ? 'on' : '') + '" data-t="done">Resueltas</button></div>' +
    (list.length ? '<div class="cols">' + list.map(i => {
      const s = D.service(i.servicio), n = D.photos(s.id).filter(f => f.incidencia === i.id).length;
      return '<div class="card svc" data-act="go" data-to="servicio/' + esc(s.id) + '"><div class="row between"><div class="grow"><div class="plate">' + esc(s.matricula || s.chasis) + '</div><div class="meta">' + esc(D.client(s.cliente).nombre) + '</div></div>' + (i.resuelta ? '<span class="chip ok">Resuelta</span>' : i.bloqueante ? '<span class="chip bad">Bloquea</span>' : '<span class="chip warn">Abierta</span>') + '</div>' +
        '<p style="margin-top:8px"><b>' + esc(i.tipo) + '.</b> ' + esc(i.texto) + '</p><div class="foot"><span>' + esc(D.userName(i.por)) + ' · ' + esc(fRel(i.fecha)) + '</span><span class="row" style="gap:4px">' + icon('image', 's') + n + '</span></div></div>';
    }).join('') + '</div>' : empty('alert', tab === 'open' ? 'No hay incidencias abiertas' : 'Sin incidencias resueltas recientes'));
  return { title: 'Incidencias', html: html, mount: el => $$('[data-t]', el).forEach(b => b.onclick = () => { S.ui.incTab = b.dataset.t; saveUi(); render(); }) };
};

/* ---------- Mi jornada ---------- */
VIEWS.jornada = function () {
  const html = '<div id="wk"><div class="card empty">Cargando tu jornada…</div></div>';
  return { title: 'Mi jornada', html: html, mount: () => loadWork() };
};
async function loadWork(silent) {
  const box = $('#wk'); if (!box) return;
  const draw = () => {
    const w = workCache || { current: null, list: [], horas: 0 };
    const j = w.current;
    const br = j && (j.descansos || []).some(b => !b.end);
    const today = madridDay(), wk = weekStart(today);
    const lo = Date.parse(fromLocal(wk + 'T00:00')), hi = Date.parse(fromLocal(shiftDay(wk, 7) + 'T00:00'));
    const week = (w.list || []).reduce((n, x) => n + workMs(x, lo, hi), 0);
    const contract = (w.horas || 0) * 3600000;
    const days = (w.list || []).slice().sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
    box.innerHTML = '<div class="hero"><div class="meta">' + (j ? (br ? 'En descanso' : 'Jornada en curso') + ' · entrada ' + fTime(j.inicio) : 'Sin jornada abierta') + '</div><div class="big timer" data-work="1">' + hms(j ? workMs(j) : 0) + '</div><div class="meta">Tiempo neto (sin descansos)</div>' +
      '<div class="row" style="gap:8px;margin-top:14px">' + (!j ? '<button class="btn green wide" data-p="in">' + icon('login') + 'Fichar entrada</button>' : (br ? '<button class="btn green grow" data-p="resume">' + icon('play') + 'Volver del descanso</button>' : '<button class="btn soft grow" data-p="break">' + icon('coffee') + 'Descanso</button>') + '<button class="btn grow" style="background:#fff;color:var(--navy)" data-p="out">' + icon('logout') + 'Fichar salida</button>') + '</div></div>' +
      '<div class="kpis" style="margin-top:10px"><div class="kpi"><small>Esta semana</small><b>' + dur(week) + '</b></div><div class="kpi"><small>' + (contract ? (week <= contract ? 'Restan' : 'Exceso') : 'Horas contrato') + '</small><b>' + (contract ? dur(Math.abs(contract - week)) : '—') + '</b></div></div>' +
      '<div class="sec"><h2>Registros de la semana</h2></div><div class="card list">' + (days.length ? days.map(x => '<div class="li"><span class="ic">' + icon('calendar', 's') + '</span><div class="grow"><b>' + esc(new Date(x.inicio).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric' })) + '</b><div class="small muted">' + fTime(x.inicio) + ' – ' + (x.fin ? fTime(x.fin) : 'abierta') + ((x.descansos || []).length ? ' · ' + x.descansos.length + ' descanso(s)' : '') + ((x.auditoria || []).length ? ' · corregida' : '') + '</div></div><b class="small">' + dur(workMs(x)) + '</b></div>').join('') : '<p class="muted small">Aún no hay fichajes esta semana.</p>') + '</div>' +
      '<p class="tiny muted" style="margin-top:10px;text-align:center">Al fichar entrada y salida se guarda la ubicación aproximada del móvil.</p>';
    $$('[data-p]', box).forEach(b => b.onclick = () => punch(b.dataset.p, b));
  };
  draw();
  if (silent) return;
  try {
    const t = madridDay();
    workCache = await api('workSnapshot', { from: weekStart(t), to: shiftDay(weekStart(t), 6) });
    LS.set('work', workCache);
    if ($('#wk')) draw();
  } catch (e) { if (!e.auth) toast(e.net ? 'Sin conexión: se muestran los últimos datos.' : e.message, true); }
}
function getGeo() {
  return new Promise(res => {
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); } };
    setTimeout(() => fin({ status: 'unavailable', reason: 'Tiempo de espera agotado' }), 9000);
    if (!navigator.geolocation) return fin({ status: 'unavailable', reason: 'GPS no disponible' });
    navigator.geolocation.getCurrentPosition(p => fin({ status: 'ok', lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }), e => fin({ status: 'unavailable', reason: e.code === 1 ? 'Permiso de ubicación denegado' : 'Ubicación no disponible' }), { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 });
  });
}
async function punch(op, btn) {
  if (op === 'out' && !(await confirmSheet('Fichar salida', 'Se cerrará tu jornada y saldrás de los vehículos en los que estés.', 'Fichar salida'))) return;
  btn.disabled = true;
  const geo = op === 'in' || op === 'out' ? getGeo() : null;
  await command(async () => {
    const j = await api('workPunch', { op: op });
    if (geo) { const e = (j.geo || []).slice(-1)[0]; const g = await geo; if (e) api('workLocation', { jornada: j.id, event: e.id, geo: g }).catch(() => {}); }
    await loadWork();
    if (op === 'out') sync(true);
  }, { in: 'Entrada registrada', out: 'Salida registrada', break: 'Descanso iniciado', resume: 'Descanso terminado' }[op]);
  btn.disabled = false;
}

/* ---------- Más ---------- */
VIEWS.mas = function () {
  const items = (isAdmin() ? SIDE_ADMIN : SIDE_WORKER).filter(x => Array.isArray(x) && ['inicio', 'servicios', 'almacen', 'jornada'].indexOf(x[0]) < 0);
  const m = me();
  const html = '<div class="card row" style="gap:12px"><span class="av lg" style="width:44px;height:44px;font-size:15px">' + esc(initials(m.nombre)) + '</span><div class="grow"><b>' + esc(m.nombre) + '</b><div class="small muted">' + (isAdmin() ? 'Dirección · acceso completo' : 'Equipo de limpieza') + '</div></div></div>' +
    '<div class="card list menu" style="margin-top:10px;padding:4px 14px">' + items.map(x => '<a class="li" href="#/' + x[0] + '" style="text-decoration:none;color:inherit"><span class="ic">' + icon(x[1]) + '</span><b class="grow" style="font-weight:600">' + esc(x[2]) + '</b>' + icon('chev', 's') + '</a>').join('') +
    '<div class="li" data-act="logout"><span class="ic" style="color:var(--bad)">' + icon('logout') + '</span><b class="grow" style="font-weight:600;color:var(--bad)">Cerrar sesión</b></div></div>' +
    '<p class="tiny muted" style="text-align:center;margin-top:16px">Efecto Mariposa · Operaciones · v' + VERSION + '</p>';
  return { title: 'Más', html: html };
};

/* ---------- Control horario (dirección) ---------- */
VIEWS.horario = function () {
  if (!isAdmin()) return VIEWS.inicio();
  const f = S.hf || (S.hf = { from: weekStart(madridDay()), to: shiftDay(weekStart(madridDay()), 6), user: '' });
  const html = '<div class="card"><div class="two"><div><label class="f" style="margin-top:0">Desde</label><input type="date" class="in" id="hf" value="' + f.from + '"></div><div><label class="f" style="margin-top:0">Hasta</label><input type="date" class="in" id="ht" value="' + f.to + '"></div></div>' +
    '<label class="f">Persona</label><select class="in" id="hu"><option value="">Todo el equipo</option>' + S.data.users.filter(u => u.rol !== 'cliente').map(u => '<option value="' + esc(u.id) + '" ' + (u.id === f.user ? 'selected' : '') + '>' + esc(u.nombre) + (u.activo ? '' : ' (inactivo)') + '</option>').join('') + '</select>' +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="btn grow" id="hgo">Consultar</button><button class="btn ghost" id="hadd">' + icon('plus', 's') + 'Jornada olvidada</button></div></div><div id="hout"></div>';
  return { title: 'Control horario', back: true, html: html, mount: el => {
    const load = async () => {
      f.from = $('#hf').value; f.to = $('#ht').value; f.user = $('#hu').value;
      const out = $('#hout'); out.innerHTML = '<div class="card empty" style="margin-top:10px">Cargando…</div>';
      try {
        const list = await api('workList', { from: f.from, to: f.to, user: f.user });
        const lo = Date.parse(fromLocal(f.from + 'T00:00')), hi = Date.parse(fromLocal(shiftDay(f.to, 1) + 'T00:00'));
        const people = S.data.users.filter(u => u.rol !== 'cliente' && (!f.user || u.id === f.user));
        const rows = people.map(u => {
          const h = list.filter(j => j.usuario === u.id).reduce((n, j) => n + workMs(j, lo, hi), 0);
          const cl = (S.data.times || []).filter(t => t.usuario === u.id && t.tipo === 'Trabajo').reduce((n, t) => n + Math.max(0, Math.min(t.fin ? Date.parse(t.fin) : Date.now(), hi) - Math.max(Date.parse(t.inicio), lo)), 0);
          return { u: u, h: h, cl: cl };
        }).filter(x => x.h || x.cl || f.user);
        out.innerHTML = '<div class="sec"><h2>Resumen</h2><button class="link" id="csv">' + icon('download', 's') + ' CSV</button></div><div class="card" style="padding:4px 14px"><table class="t"><tr><th>Persona</th><th>Jornada</th><th>En vehículos</th><th class="hide-m">Contrato/sem.</th></tr>' + rows.map(x => '<tr><td><b>' + esc(x.u.nombre) + '</b></td><td>' + dur(x.h) + '</td><td>' + dur(x.cl) + '</td><td class="hide-m">' + (x.u.horas ? x.u.horas + ' h' : '—') + '</td></tr>').join('') + '</table>' + (rows.length ? '' : '<p class="muted small" style="padding:10px 0">Sin registros en el periodo.</p>') + '</div>' +
          '<div class="sec"><h2>Fichajes</h2></div><div class="card list" style="padding:4px 14px">' + (list.length ? list.sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio)).map(j => {
            const geo = (j.geo || []).map(g => g.status === 'ok' || g.status === 'low_accuracy' ? '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + g.lat + ',' + g.lng + '">' + (g.kind === 'in' ? 'Entrada' : 'Salida') + ' ' + icon('pin', 's') + '</a>' : '<span class="tiny muted">' + (g.kind === 'in' ? 'Entrada' : 'Salida') + ': sin ubicación</span>').join(' · ');
            return '<div class="li"><span class="av lg">' + esc(initials(D.userName(j.usuario))) + '</span><div class="grow"><b>' + esc(D.userName(j.usuario)) + '</b> <span class="small muted">' + esc(fDate(j.inicio)) + '</span><div class="small muted">' + fTime(j.inicio) + ' – ' + (j.fin ? fTime(j.fin) : 'abierta') + ' · ' + dur(workMs(j)) + ((j.auditoria || []).length ? ' · <span style="color:var(--warn)">corregida</span>' : '') + '</div><div class="small">' + geo + '</div></div><button class="btn sm soft" data-fix="' + esc(j.id) + '">' + icon('edit', 's') + '</button></div>';
          }).join('') : '<p class="muted small" style="padding:10px 0">Sin fichajes.</p>') + '</div>';
        $('#csv').onclick = () => {
          const lines = [['Persona', 'Fecha', 'Entrada', 'Salida', 'Descansos (min)', 'Tiempo neto', 'Corregida']].concat(list.map(j => [D.userName(j.usuario), j.dia, fTime(j.inicio), j.fin ? fTime(j.fin) : '', Math.round((j.descansos || []).reduce((n, b) => n + Math.max(0, Date.parse(b.end || nowIso()) - Date.parse(b.start)), 0) / 60000), dur(workMs(j)), (j.auditoria || []).length ? 'Sí' : 'No']));
          const csv = '﻿' + lines.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
          download('registro-horario-' + f.from + '.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        };
        $$('[data-fix]', out).forEach(b => b.onclick = () => fixWork(list.find(j => j.id === b.dataset.fix), load));
      } catch (e) { out.innerHTML = empty('alert', 'No se ha podido cargar', e.message); }
    };
    $('#hgo').onclick = load;
    $('#hadd').onclick = () => addWork(load);
    load();
  } };
};
function fixWork(j, after) {
  let breaks = (j.descansos || []).map(b => ({ start: localInput(b.start), end: localInput(b.end) }));
  sheet('Corregir fichaje · ' + D.userName(j.usuario), '<div class="two"><div><label class="f" style="margin-top:0">Entrada</label><input type="datetime-local" class="in" id="fs" value="' + localInput(j.inicio) + '"></div><div><label class="f" style="margin-top:0">Salida</label><input type="datetime-local" class="in" id="fe" value="' + localInput(j.fin) + '"></div></div><div id="fb"></div><button class="btn sm soft" style="margin-top:8px" id="fab">' + icon('plus', 's') + 'Añadir descanso</button><label class="f">Motivo (obligatorio)</label><input class="in" id="fr"><div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn" id="fsv">Guardar corrección</button></div>', (el, close) => {
    const drawB = () => { $('#fb').innerHTML = breaks.map((b, i) => '<div class="two" style="margin-top:6px"><div><label class="f">Inicio descanso</label><input type="datetime-local" class="in" data-bs="' + i + '" value="' + b.start + '"></div><div><label class="f">Fin <button class="na-btn" data-bx="' + i + '" style="float:right">Quitar</button></label><input type="datetime-local" class="in" data-be="' + i + '" value="' + b.end + '"></div></div>').join(''); $$('[data-bs]', el).forEach(x => x.oninput = () => breaks[x.dataset.bs].start = x.value); $$('[data-be]', el).forEach(x => x.oninput = () => breaks[x.dataset.be].end = x.value); $$('[data-bx]', el).forEach(x => x.onclick = () => { breaks.splice(Number(x.dataset.bx), 1); drawB(); }); };
    drawB();
    $('#fab').onclick = () => { breaks.push({ start: '', end: '' }); drawB(); };
    el.querySelector('[data-c]').onclick = close;
    $('#fsv').onclick = async () => {
      let body;
      try { body = { id: j.id, start: fromLocal($('#fs').value), end: fromLocal($('#fe').value), breaks: breaks.map(b => ({ start: fromLocal(b.start), end: fromLocal(b.end) })), reason: $('#fr').value }; } catch (e) { return toast(e.message, true); }
      if (!body.reason.trim()) return toast('Indica el motivo.', true);
      if (await command(() => api('workCorrect', body), 'Corrección guardada')) { close(); after(); }
    };
  });
}
function addWork(after) {
  sheet('Registrar jornada olvidada', '<label class="f" style="margin-top:0">Persona</label><select class="in" id="au">' + S.data.users.filter(u => u.activo && u.rol !== 'cliente').map(u => '<option value="' + esc(u.id) + '">' + esc(u.nombre) + '</option>').join('') + '</select><div class="two"><div><label class="f">Entrada</label><input type="datetime-local" class="in" id="as"></div><div><label class="f">Salida</label><input type="datetime-local" class="in" id="ae"></div></div><label class="f">Motivo</label><input class="in" id="ar" placeholder="Por ejemplo: olvidó fichar"><div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn" id="asv">Guardar</button></div>', (el, close) => {
    el.querySelector('[data-c]').onclick = close;
    $('#asv').onclick = async () => {
      let body; try { body = { user: $('#au').value, start: fromLocal($('#as').value), end: fromLocal($('#ae').value), reason: $('#ar').value }; } catch (e) { return toast(e.message, true); }
      if (await command(() => api('workAdd', body), 'Jornada registrada')) { close(); after(); }
    };
  });
}
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }

/* ---------- Buscar e historial ---------- */
VIEWS.buscar = function () {
  const f = S.bf || (S.bf = { plate: '', cliente: '', worker: isAdmin() || isClient() ? '' : me().id, period: 'month', status: '' });
  const periods = [['week', 'Esta semana'], ['month', 'Este mes'], ['3m', 'Últimos 3 meses'], ['year', 'Este año'], ['all', 'Todo']];
  const html = '<div class="card"><div class="search">' + icon('search', 's') + '<input class="in" id="bp" placeholder="Matrícula o chasis" value="' + esc(f.plate) + '" autocomplete="off"></div>' +
    '<div class="two" style="margin-top:2px">' + (isAdmin() ? '<div><label class="f">Cliente</label><select class="in" id="bc"><option value="">Todos</option>' + D.clients().map(c => '<option value="' + esc(c.id) + '" ' + (c.id === f.cliente ? 'selected' : '') + '>' + esc(c.nombre) + '</option>').join('') + '</select></div><div><label class="f">Persona</label><select class="in" id="bw"><option value="">Todo el equipo</option>' + S.data.users.filter(u => u.rol !== 'cliente').map(u => '<option value="' + esc(u.id) + '" ' + (u.id === f.worker ? 'selected' : '') + '>' + esc(u.nombre) + '</option>').join('') + '</select></div>' : '') + '</div>' +
    '<label class="f">Periodo</label><div class="chips" id="bpe">' + periods.map(p => '<button type="button" data-p="' + p[0] + '" class="' + (f.period === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>' +
    '<button class="btn wide" style="margin-top:14px" id="bgo">' + icon('search') + 'Buscar</button></div><div id="bout"></div>';
  return { title: isAdmin() ? 'Buscar e historial' : 'Mi historial', back: true, html: html, mount: el => {
    $$('[data-p]', el).forEach(b => b.onclick = () => { f.period = b.dataset.p; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); });
    const run = async () => {
      f.plate = $('#bp').value; if (isAdmin()) { f.cliente = $('#bc').value; f.worker = $('#bw').value; }
      const t = madridDay();
      const from = { week: weekStart(t), month: t.slice(0, 8) + '01', '3m': shiftDay(t, -92), year: t.slice(0, 4) + '-01-01', all: '2000-01-01' }[f.period];
      const out = $('#bout'); out.innerHTML = '<div class="card empty" style="margin-top:10px">Buscando…</div>';
      try {
        const r = await api('history', { plate: f.plate, cliente: f.cliente, worker: f.worker, from: from, to: t, status: f.status }, 90000);
        const svc = r.services.sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado));
        const work = id => r.times.filter(x => x.servicio === id && x.tipo === 'Trabajo').reduce((n, x) => n + Math.max(0, Date.parse(x.fin || nowIso()) - Date.parse(x.inicio)), 0);
        const total = svc.reduce((n, s) => n + work(s.id), 0);
        out.innerHTML = '<div class="kpis" style="margin-top:12px"><div class="kpi"><small>Servicios</small><b>' + svc.length + '</b></div><div class="kpi"><small>Entregados</small><b>' + svc.filter(s => s.cerrado).length + '</b></div><div class="kpi"><small>Horas-persona</small><b>' + Math.round(total / 360000) / 10 + '</b></div><div class="kpi"><small>Incidencias</small><b>' + r.incidents.length + '</b></div></div>' +
          (svc.length ? '<div class="card" style="margin-top:10px;padding:4px 14px"><table class="t"><tr><th>Matrícula</th><th class="hide-m">Cliente</th><th>Fecha</th><th class="hide-m">Tipo</th><th>Horas</th></tr>' + svc.map(s => '<tr class="click" data-open="' + esc(s.id) + '" data-y="' + (s.year || '') + '"><td><b>' + esc(s.matricula || s.chasis) + '</b><div class="tiny muted hide-d">' + esc(D.client(s.cliente).nombre) + '</div></td><td class="hide-m">' + esc(D.client(s.cliente).nombre) + '</td><td>' + esc(fDate(s.creado)) + '</td><td class="hide-m">' + esc(s.tipo) + '</td><td>' + dur(work(s.id)) + '</td></tr>').join('') + '</table></div>' : empty('search', 'Sin resultados', 'Prueba con otro periodo o matrícula.')) +
          (r.truncated ? '<p class="small muted" style="margin-top:8px">Se muestran los 400 más recientes. Acota la búsqueda.</p>' : '');
        $$('[data-open]', out).forEach(row => row.onclick = () => { const id = row.dataset.open; if (D.service(id)) go('servicio/' + id); else { S.archived = null; go('historico/' + id + '/' + row.dataset.y); } });
      } catch (e) { out.innerHTML = empty('alert', 'No se ha podido buscar', e.message); }
    };
    $('#bgo').onclick = run;
    $('#bp').onkeydown = e => { if (e.key === 'Enter') run(); };
  } };
};

/* ---------- Albaranes ---------- */
VIEWS.albaranes = function () {
  const t = madridDay();
  const f = S.af || (S.af = { cliente: (D.clients().find(c => c.tipo === 'empresa') || {}).id || '', from: weekStart(t), to: t });
  const gen = isAdmin() ? '<div class="card"><p class="small muted" style="margin-bottom:6px">Genera un PDF con todos los vehículos entregados en el periodo, con la firma de cada entrega y sin precios. Se guarda en la carpeta del cliente en tu Drive y se le avisa por correo para que dé su conformidad.</p>' +
    '<label class="f">Cliente</label><input type="hidden" id="ac" value="' + esc(f.cliente) + '"><div class="csel" id="acsel"></div><div class="search" style="margin-top:6px"><input class="in" id="acq" type="search" autocomplete="off" placeholder="Buscar por nombre, teléfono o correo"></div><div class="list" id="acres" style="margin-top:6px"></div>' +
    '<div class="two"><div><label class="f">Desde (entrega)</label><input type="date" class="in" id="af" value="' + f.from + '"></div><div><label class="f">Hasta</label><input type="date" class="in" id="at" value="' + f.to + '"></div></div>' +
    '<button class="btn wide" style="margin-top:14px" id="ago">' + icon('file') + 'Generar albarán PDF</button></div>' : '<p class="small muted" style="margin:0 2px 4px">Si el cliente no da la conformidad desde su móvil, puede firmarla aquí en persona.</p>';
  const html = gen + '<div class="sec"><h2>Albaranes del periodo</h2></div><div id="alist"><div class="card empty">Cargando…</div></div>';
  return { title: 'Albaranes', back: isAdmin(), html: html, mount: () => {
    const list = () => loadReceipts($('#alist'), true);
    const pick = () => {
      const c = D.clients().find(x => x.id === $('#ac').value);
      $('#acsel').innerHTML = c ? '<div class="row" style="gap:10px;padding:10px 12px;border:2px solid var(--green);border-radius:12px;background:var(--ok-bg)"><span class="ic">' + icon(c.tipo === 'empresa' ? 'building' : 'user') + '</span><div class="grow" style="min-width:0"><b>' + esc(c.nombre) + '</b><div class="tiny muted">' + esc([c.telefono, c.email].filter(Boolean).join(' · ')) + '</div></div>' + icon('check') + '</div>' : '<p class="small muted">Busca y elige el cliente.</p>';
    };
    const find = () => {
      const q = $('#acq').value.trim(), box = $('#acres');
      if (!q) { box.innerHTML = ''; return; }
      const L = D.clients().filter(c => c.activo !== false && matchCli(c, q)).slice(0, 8);
      box.innerHTML = L.length ? L.map(c => '<button type="button" class="li" data-acp="' + esc(c.id) + '" style="width:100%;text-align:left"><div class="grow" style="min-width:0"><b>' + esc(c.nombre) + '</b><span>' + esc([c.telefono, c.email].filter(Boolean).join(' · ') || (c.tipo === 'empresa' ? 'Empresa' : 'Particular')) + '</span></div>' + icon('chev') + '</button>').join('') : '<p class="small muted">Nadie con «' + esc(q) + '».</p>';
      $$('[data-acp]', box).forEach(b => b.onclick = () => { $('#ac').value = b.dataset.acp; f.cliente = b.dataset.acp; $('#acq').value = ''; box.innerHTML = ''; pick(); });
    };
    if ($('#acq')) { pick(); $('#acq').oninput = find; }
    const g = $('#ago');
    if (g) g.onclick = async () => {
      f.cliente = $('#ac').value; f.from = $('#af').value; f.to = $('#at').value;
      if (!f.cliente) return toast('Elige el cliente.', true);
      g.disabled = true; g.textContent = 'Generando…';
      await command(() => api('receiptCreate', { cliente: f.cliente, from: f.from, to: f.to }, 120000), 'Albarán guardado en Drive');
      g.disabled = false; g.innerHTML = icon('file') + 'Generar albarán PDF';
      list();
    };
    list();
  } };
};
function receiptCard(r, staff) {
  const c = r.conformidad;
  const veh = (r.servicios || []).filter(x => typeof x === 'object');
  return '<div class="card" data-rc="' + esc(r.id) + '"><div class="row between" style="align-items:flex-start"><div class="grow"><b>' + esc(D.client(r.cliente).nombre || 'Cliente') + '</b><div class="small muted">' + esc(fDate(r.desde + 'T12:00:00Z')) + ' – ' + esc(fDate(r.hasta + 'T12:00:00Z')) + ' · ' + r.n + (r.n === 1 ? ' vehículo · ' : ' vehículos · ') + esc(r.id) + '</div></div>' + (c ? '<span class="chip ok">' + icon('check', 's') + esc(c.conformity) + '</span>' : '<span class="chip warn">Pendiente</span>') + '</div>' +
    (veh.length ? '<details class="acc" style="margin-top:4px"><summary>' + icon('chev', 's chev') + '<span class="small grow">Ver vehículos</span></summary><div class="small" style="padding:0 0 8px 24px">' + veh.map(v => '<div class="row between" style="padding:3px 0"><b>' + esc(v.matricula) + '</b><span class="muted">' + esc(v.tipo) + ' · ' + esc(fDate(v.cerrado)) + '</span></div>').join('') + '</div></details>' : '') +
    (c ? '<p class="small" style="margin-top:6px;color:var(--ok)">' + esc(c.signer) + ' · ' + esc(fDate(c.at, true)) + ' · ' + esc(c.canal) + (c.observations ? '<br><span class="muted">' + esc(c.observations) + '</span>' : '') + '</p>' : '') +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm ghost" data-rdl="' + esc(r.id) + '">' + icon('download', 's') + 'PDF</button>' + (!c ? (staff ? '<button class="btn sm green" data-rsign="' + esc(r.id) + '">' + icon('sign', 's') + 'Firmar en persona</button>' : '<button class="btn sm green" data-rconf="' + esc(r.id) + '">' + icon('check', 's') + 'Dar conformidad</button>') : '') + '</div></div>';
}
async function loadReceipts(box, staff) {
  if (!box) return;
  try {
    const l = await api('receiptList', {});
    if (!box.isConnected) return;
    const pend = l.filter(r => !r.conformidad), done = l.filter(r => r.conformidad);
    box.innerHTML = l.length ? (pend.length ? '<div class="cols">' + pend.map(r => receiptCard(r, staff)).join('') + '</div>' : '') + (done.length ? (pend.length ? '<div class="sec"><h2>Con conformidad</h2></div>' : '') + '<div class="cols">' + done.map(r => receiptCard(r, staff)).join('') + '</div>' : '') : empty('file', 'Todavía no hay albaranes', staff ? '' : 'Cuando Efecto Mariposa genere el albarán de un periodo lo verás aquí.');
    $$('[data-rdl]', box).forEach(b => b.onclick = () => command(async () => { const v = await api('receiptFile', { id: b.dataset.rdl }, 90000); download(v.name, new Blob([Uint8Array.from(atob(v.data), c => c.charCodeAt(0))], { type: 'application/pdf' })); }, 'Descargado'));
    $$('[data-rsign]', box).forEach(b => b.onclick = () => signReceipt(l.find(r => r.id === b.dataset.rsign), () => loadReceipts(box, staff)));
    $$('[data-rconf]', box).forEach(b => b.onclick = () => confirmReceipt(l.find(r => r.id === b.dataset.rconf), () => loadReceipts(box, staff)));
  } catch (e) { box.innerHTML = empty('alert', 'No se han podido cargar', e.message); }
}
function sigPad(c) {
  const x = c.getContext('2d'), strokes = [];
  let active = null;
  const draw = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#102d48'; x.lineWidth = 4.5; x.lineCap = 'round'; x.lineJoin = 'round'; strokes.forEach(st => { if (st.length < 2) return; x.beginPath(); x.moveTo(st[0][0], st[0][1]); st.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.stroke(); }); };
  const pt = e => { const q = c.getBoundingClientRect(); return [(e.clientX - q.left) * c.width / q.width, (e.clientY - q.top) * c.height / q.height]; };
  c.addEventListener('pointerdown', e => { if (active !== null) return; e.preventDefault(); active = e.pointerId; strokes.push([pt(e)]); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (active !== e.pointerId) return; strokes[strokes.length - 1].push(pt(e)); draw(); });
  const stop = e => { if (active === e.pointerId) active = null; };
  c.addEventListener('pointerup', stop); c.addEventListener('pointercancel', stop);
  draw();
  return { signed: () => strokes.some(st => st.length > 3), clear: () => { strokes.length = 0; draw(); }, data: () => c.toDataURL('image/png') };
}
function conformityFields() {
  return '<label class="f">Resultado</label><div class="seg" id="kc"><button type="button" class="on" data-k="Conforme">Conforme</button><button type="button" data-k="Con observaciones">Con observaciones</button></div><div id="kobs" hidden><label class="f">Observaciones</label><textarea class="in" id="ko"></textarea></div>';
}
function mountConformity(el) {
  let v = 'Conforme';
  $$('[data-k]', el).forEach(b => b.onclick = () => { v = b.dataset.k; $$('[data-k]', el).forEach(x => x.classList.toggle('on', x === b)); $('#kobs').hidden = v === 'Conforme'; });
  return () => ({ conformity: v, observations: $('#ko').value.trim() });
}
function signReceipt(r, after) {
  sheet('Firmar conformidad en persona', '<p class="small muted">' + esc(D.client(r.cliente).nombre) + ' · ' + esc(fDate(r.desde + 'T12:00:00Z')) + ' – ' + esc(fDate(r.hasta + 'T12:00:00Z')) + ' · ' + r.n + ' vehículos</p>' +
    '<label class="f">Nombre y apellidos de quien firma</label><input class="in" id="kn" autocomplete="off">' + conformityFields() +
    '<label class="f">Firma</label><canvas class="sig" id="ksig" width="900" height="340"></canvas><div class="row between" style="margin-top:6px"><span class="tiny muted">Firma con el dedo dentro del recuadro</span><button class="btn sm soft" type="button" id="kclr">Borrar</button></div>' +
    '<div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn green" id="kgo">' + icon('sign', 's') + 'Firmar</button></div>', (el, close) => {
    const pad = sigPad($('#ksig')), get = mountConformity(el);
    $('#kclr').onclick = pad.clear;
    el.querySelector('[data-c]').onclick = close;
    $('#kgo').onclick = async () => {
      const v = get(), name = $('#kn').value.trim();
      if (!name) return toast('Indica quién firma.', true);
      if (v.conformity !== 'Conforme' && !v.observations) return toast('Escribe las observaciones.', true);
      if (!pad.signed()) return toast('Falta la firma.', true);
      if (await command(() => api('receiptConfirm', { id: r.id, conformity: v.conformity, observations: v.observations, signer: name, signature: pad.data() }, 120000), 'Conformidad firmada')) { close(); after(); }
    };
  }, { sticky: true });
}
function confirmReceipt(r, after) {
  sheet('Dar conformidad', '<p class="small muted">Albarán ' + esc(r.id) + ' · ' + r.n + ' vehículos del ' + esc(fDate(r.desde + 'T12:00:00Z')) + ' al ' + esc(fDate(r.hasta + 'T12:00:00Z')) + '. Revísalo en el PDF antes de confirmar.</p>' + conformityFields() +
    '<p class="tiny muted" style="margin-top:12px">' + icon('lock', 's') + ' Quedará registrado a tu nombre (' + esc(me().nombre) + ') con fecha y hora.</p>' +
    '<div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn green" id="kgo">Confirmar</button></div>', (el, close) => {
    const get = mountConformity(el);
    el.querySelector('[data-c]').onclick = close;
    $('#kgo').onclick = async () => {
      const v = get();
      if (v.conformity !== 'Conforme' && !v.observations) return toast('Escribe las observaciones.', true);
      if (await command(() => api('receiptConfirm', { id: r.id, conformity: v.conformity, observations: v.observations }, 120000), 'Conformidad registrada. Gracias.')) { close(); after(); }
    };
  });
}

async function shareTracking(s) {
  let r;
  if (!(await command(async () => { r = await api('shareLink', { id: s.id }); }))) return;
  const plate = s.matricula || s.chasis;
  const msg = 'Hola, aquí puedes seguir el servicio de tu vehículo ' + plate + ' con Efecto Mariposa: ' + r.url;
  const tel = waNum(r.telefono);
  sheet('Compartir seguimiento', '<p class="small muted">Enlace privado de ' + esc(plate) + '. Muestra el avance, las fotos y las incidencias visibles. ' + (r.expires ? 'Disponible hasta el ' + esc(fDate(r.expires)) + '.' : 'Seguirá activo hasta ' + 15 + ' días después de la entrega.') + '</p>' +
    '<input class="in" id="shu" readonly value="' + esc(r.url) + '" style="margin-top:10px;font-size:13px">' +
    '<div class="actions" style="flex-wrap:wrap"><button class="btn ghost" id="shc">' + icon('copy', 's') + 'Copiar</button><a class="btn green" target="_blank" rel="noopener" href="https://wa.me/' + (tel.length >= 9 ? (tel.length === 9 ? '34' + tel : tel) : '') + '?text=' + encodeURIComponent(msg) + '">' + icon('chat', 's') + 'WhatsApp</a>' +
    (r.email ? '<a class="btn" href="mailto:' + esc(r.email.split(/[\s,;]+/)[0]) + '?subject=' + encodeURIComponent('Seguimiento de tu vehículo ' + plate) + '&body=' + encodeURIComponent(msg) + '">' + icon('mail', 's') + 'Email</a>' : '') + '</div>' +
    (r.email ? '' : '<p class="tiny muted" style="margin-top:10px">Este cliente no tiene email: no recibirá avisos automáticos.</p>'), (el) => {
    $('#shc').onclick = async () => { try { await navigator.clipboard.writeText(r.url); toast('Enlace copiado'); } catch (e) { $('#shu').select(); document.execCommand('copy'); toast('Enlace copiado'); } };
  });
}

/* ---------- Equipo ---------- */
const ROLE_NAMES = { admin: 'Dirección', trabajador: 'Limpieza', subcontrata: 'Subcontrata', cliente: 'Cliente', comercial: 'Comercial' };
VIEWS.equipo = function () {
  if (!isAdmin()) return VIEWS.inicio();
  const all = S.data.users.slice().sort((a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  const users = all.filter(u => !u.baja), bajas = all.filter(u => u.baja);
  const html = '<button class="btn green wide" id="unew">' + icon('plus') + 'Añadir persona</button><div class="card list" style="margin-top:12px;padding:4px 14px">' + users.map(u => '<div class="li" data-u="' + esc(u.id) + '" style="cursor:pointer;' + (u.activo ? '' : 'opacity:.55') + '"><span class="av lg">' + esc(initials(u.nombre)) + '</span><div class="grow"><b>' + esc(u.nombre) + '</b><div class="small muted ellipsis">' + ROLE_NAMES[u.rol] + (u.horas ? ' · ' + u.horas + ' h/sem' : '') + ' · ' + esc(accessText(u)) + '</div></div>' + (u.activo ? '' : '<span class="chip">Inactivo</span>') + icon('chev', 's') + '</div>').join('') + '</div>' +
    (bajas.length ? '<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:650">Perfiles eliminados · ' + bajas.length + '</summary><p class="tiny muted" style="margin-top:6px">Ya no pueden entrar. Su nombre se mantiene en los servicios, fichajes y movimientos que hicieron.</p><div class="list">' + bajas.map(u => '<div class="li" style="padding:6px 0"><span class="grow small">' + esc(u.nombre) + '</span><span class="tiny muted">' + esc(ROLE_NAMES[u.rol] || u.rol) + ' · baja ' + esc(fDate(u.baja)) + '</span></div>').join('') + '</div></details>' : '') +
    '<p class="tiny muted" style="margin-top:10px">Cada persona entra con su PIN personal. Solo ve los clientes que le asignes.</p>';
  return { title: 'Equipo', back: true, html: html, mount: el => {
    $('#unew').onclick = () => editUser(null);
    $$('[data-u]', el).forEach(r => r.onclick = () => editUser(S.data.users.find(u => u.id === r.dataset.u)));
  } };
};
function accessText(u) {
  if (u.rol === 'admin') return 'Todo';
  if (u.rol === 'cliente') return 'Portal de ' + ((u.acceso || [])[0] ? D.client(u.acceso[0]).nombre : '—') + ' · ' + ({ responsable: 'Responsable', ver: 'Solo ver' }[u.permiso] || 'Coordinador');
  const a = u.acceso || [];
  if (!a.length) return 'Sin clientes asignados';
  return a.map(x => x === 'PARTICULARES' ? 'Particulares' : D.client(x).nombre).join(', ');
}
function editUser(u) {
  const st = u ? JSON.parse(JSON.stringify(u)) : { nombre: '', rol: 'trabajador', acceso: [], horas: 40, activo: true, empresa: '' };
  const opts = D.clients().filter(c => c.tipo === 'empresa').map(c => [c.id, c.nombre]).concat([['PARTICULARES', 'Particulares']]);
  const isDir = u && u.id === 'direccion';
  sheet(u ? 'Editar persona' : 'Nueva persona', '<label class="f" style="margin-top:0">Nombre y apellidos</label><input class="in" id="un" value="' + esc(st.nombre) + '">' +
    (isDir ? '' : '<label class="f">Rol</label><div class="seg" id="ur">' + ['trabajador', 'comercial', 'subcontrata', 'cliente', 'admin'].map(r => '<button type="button" data-r="' + r + '" class="' + (st.rol === r ? 'on' : '') + '">' + ROLE_NAMES[r] + '</button>').join('') + '</div>') +
    '<div id="uemp" ' + (st.rol === 'subcontrata' ? '' : 'hidden') + '><label class="f">Empresa subcontratada</label><input class="in" id="ue" value="' + esc(st.empresa) + '"></div>' +
    '<div id="uacc" ' + (st.rol === 'admin' ? 'hidden' : '') + '><label class="f" id="ual">' + (st.rol === 'cliente' ? 'Empresa a la que pertenece' : 'Clientes a los que tiene acceso') + '</label><div class="chips" id="ua">' + opts.map(o => '<button type="button" data-a="' + esc(o[0]) + '" class="' + (st.acceso.indexOf(o[0]) >= 0 ? 'on' : '') + '">' + esc(o[1]) + '</button>').join('') + '</div></div>' +
    '<div id="uhw" ' + (st.rol === 'cliente' ? 'hidden' : '') + '><label class="f">Horas semanales de contrato</label><input class="in" id="uh" type="number" min="0" max="60" value="' + esc(st.horas || 0) + '"></div>' +
    '<div id="umail" ' + (st.rol === 'cliente' ? '' : 'hidden') + '><label class="f">Correo (con él entra en el área de clientes)</label><input class="in" id="uem" type="email" value="' + esc(st.email || '') + '"><p class="tiny muted">Le llega un correo para crear su contraseña. Las empresas ya no usan PIN.</p>' + (u && u.email ? '<button type="button" class="btn sm soft" id="uinv" style="margin-top:6px">' + icon('mail', 's') + 'Reenviar invitación</button>' : '') + '</div>' +
    '<div id="uperm" ' + (st.rol === 'cliente' ? '' : 'hidden') + '><label class="f">Qué puede hacer</label><div class="seg" id="up">' + [['responsable', 'Responsable'], ['coordinador', 'Coordinador'], ['ver', 'Solo ver']].map(x => '<button type="button" data-p="' + x[0] + '" class="' + ((st.permiso || 'coordinador') === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div><p class="tiny muted" id="upd" style="margin-top:6px"></p></div>' +
    '<p class="tiny muted" id="ucl" style="margin-top:10px" ' + (st.rol === 'cliente' ? '' : 'hidden') + '>' + icon('lock', 's') + ' Solo verá los vehículos de su empresa: avance, fotos e incidencias visibles y albaranes. Nunca ve trabajadores, horas, precios ni notas internas.</p>' +
    (u && !isDir ? '<div class="row between" style="margin-top:14px"><b style="font-size:14px">Acceso activo</b><label class="switch"><input type="checkbox" id="uact" ' + (st.activo ? 'checked' : '') + '><span></span></label></div>' : '') +
    (u && !isDir && u.id !== me().id ? '<button class="btn danger wide" id="udel" style="margin-top:14px">' + icon('trash', 's') + 'Eliminar perfil</button><p class="tiny muted" style="margin-top:4px">No podrá volver a entrar. Lo que hizo (servicios, fichajes, almacén) se queda registrado con su nombre.</p>' : '') +
    '<div class="actions">' + (u && !isDir && u.activo ? '<button class="btn ghost" id="upin">' + icon('key', 's') + 'Nuevo PIN</button>' : '') + '<button class="btn" id="usv">Guardar</button></div>', (el, close) => {
    $$('[data-r]', el).forEach(b => b.onclick = () => { st.rol = b.dataset.r; $$('[data-r]', el).forEach(x => x.classList.toggle('on', x === b)); $('#uemp').hidden = st.rol !== 'subcontrata'; $('#uacc').hidden = st.rol === 'admin'; $('#uhw').hidden = st.rol === 'cliente'; $('#ucl').hidden = st.rol !== 'cliente'; $('#ual').textContent = st.rol === 'cliente' ? 'Empresa a la que pertenece' : 'Clientes a los que tiene acceso'; $('[data-a="PARTICULARES"]', el).hidden = st.rol === 'cliente'; if (st.rol === 'cliente') { st.acceso = st.acceso.filter(x => x !== 'PARTICULARES').slice(0, 1); $$('[data-a]', el).forEach(x => x.classList.toggle('on', st.acceso.indexOf(x.dataset.a) >= 0)); } });
    const ud = $('#udel', el); if (ud) ud.onclick = async () => { if (!(await confirmSheet('Eliminar a ' + u.nombre, 'Su PIN deja de valer para siempre y sale de la lista. Todo lo que registró se conserva con su nombre.', 'Eliminar', true))) return; if (await command(async () => { await api('deleteUser', { id: u.id }); await sync(true); }, 'Perfil eliminado')) { close(); render(); } };
    $$('[data-a]', el).forEach(b => b.onclick = () => { if (st.rol === 'cliente') { st.acceso = [b.dataset.a]; $$('[data-a]', el).forEach(x => x.classList.toggle('on', x === b)); return; } const i = st.acceso.indexOf(b.dataset.a); if (i >= 0) st.acceso.splice(i, 1); else st.acceso.push(b.dataset.a); b.classList.toggle('on'); });
    if (st.rol === 'cliente') $('[data-a="PARTICULARES"]', el).hidden = true;
    const PD = { responsable: 'Lo ve todo: vehículos, fotos, albaranes y conformidad, facturas. Puede pedir servicios.', coordinador: 'Vehículos, fotos, incidencias, albaranes y conformidad. Puede pedir servicios. No ve facturas.', ver: 'Solo consulta el estado de los vehículos y las fotos. No firma ni pide servicios.' };
    st.permiso = st.permiso || 'coordinador'; $('#upd', el).textContent = PD[st.permiso];
    $$('[data-p]', el).forEach(b => b.onclick = () => { st.permiso = b.dataset.p; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); $('#upd', el).textContent = PD[st.permiso]; });
    $$('[data-r]', el).forEach(b => b.addEventListener('click', () => { $('#uperm', el).hidden = st.rol !== 'cliente'; $('#umail', el).hidden = st.rol !== 'cliente'; }));
    const ui = $('#uinv', el); if (ui) ui.onclick = async () => { let r; if (await command(async () => { r = await api('invitar', { usuario: u.id, email: $('#uem', el).value }); }, '')) toast('Invitación enviada a ' + r.email); };
    const pinBtn = $('#upin');
    if (pinBtn) pinBtn.onclick = async () => {
      if (!(await confirmSheet('Nuevo PIN', 'El PIN actual de ' + u.nombre + ' dejará de funcionar.', 'Generar nuevo PIN'))) return;
      let res; if (await command(async () => { res = await api('resetPin', { id: u.id }); })) showPin(res.nombre, res.pin);
    };
    $('#usv').onclick = async () => {
      const body = { id: u ? u.id : '', nombre: $('#un').value, rol: st.rol, acceso: st.rol === 'admin' ? [] : st.acceso, horas: Number($('#uh').value) || 0, empresa: $('#ue') ? $('#ue').value : '', permiso: st.rol === 'cliente' ? st.permiso : '', email: st.rol === 'cliente' ? $('#uem', el).value.trim() : undefined };
      if ($('#uact')) body.activo = $('#uact').checked;
      if (!body.nombre.trim()) return toast('Indica el nombre.', true);
      if (body.rol !== 'admin' && !body.acceso.length) return toast(body.rol === 'cliente' ? 'Elige su empresa.' : 'Asigna al menos un cliente.', true);
      let res;
      if (body.rol === 'cliente' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email || '')) return toast('Escribe su correo: con él entra.', true);
      if (await command(async () => { res = await api('saveUser', body); await sync(true); }, u ? 'Cambios guardados' : '')) { close(); if (res && res.invitado) toast('Invitación enviada a ' + res.invitado); else if (res && res.pin) showPin(res.nombre, res.pin); }
    };
  });
}
function showPin(name, pin) {
  sheet('PIN de ' + name, '<p class="muted">Entrégale este PIN en persona. Por seguridad no se volverá a mostrar; podrá cambiarlo desde Ajustes.</p><div class="pinshow">' + esc(pin) + '</div><div class="actions"><button class="btn" data-ok>Hecho</button></div>', (el, close) => { el.querySelector('[data-ok]').onclick = close; }, { sticky: true });
}

/* ---------- Clientes ---------- */
VIEWS.clientes = function () {
  if (!isAdmin()) return VIEWS.inicio();
  const cs = D.clients().slice().sort((a, b) => (a.tipo === b.tipo ? a.nombre.localeCompare(b.nombre, 'es') : a.tipo === 'empresa' ? -1 : 1));
  const html = '<button class="btn green wide" id="cnew">' + icon('plus') + 'Añadir cliente</button><div class="card list" style="margin-top:12px;padding:4px 14px">' + cs.map(c => '<div class="li" data-c="' + esc(c.id) + '" style="cursor:pointer"><span class="ic">' + icon(c.tipo === 'empresa' ? 'building' : 'user') + '</span><div class="grow"><b>' + esc(c.nombre) + '</b><div class="small muted ellipsis">' + (c.tipo === 'empresa' ? 'Empresa' : 'Particular') + (c.protocolo === 'K2' ? ' · protocolo K2' : '') + (c.telefono ? ' · ' + esc(c.telefono) : '') + '</div></div>' + icon('chev', 's') + '</div>').join('') + '</div>' +
    '<p class="tiny muted" style="margin-top:10px">Los particulares se dan de alta solos al registrar su vehículo. Cada cliente tiene su carpeta en Drive con fotos y albaranes.</p>';
  return { title: 'Clientes', back: true, html: html, mount: el => {
    $('#cnew').onclick = () => editClient(null);
    $$('[data-c]', el).forEach(r => r.onclick = () => editClient(D.clients().find(c => c.id === r.dataset.c)));
  } };
};
function editClient(c) {
  const st = c ? JSON.parse(JSON.stringify(c)) : { nombre: '', tipo: 'empresa', protocolo: 'general', tipos: S.data.config.tiposGeneral.slice(), contacto: '', telefono: '', email: '', revisor: '', activo: true };
  sheet(c ? 'Editar cliente' : 'Nuevo cliente', '<label class="f" style="margin-top:0">Nombre</label><input class="in" id="cn" value="' + esc(st.nombre) + '">' +
    '<div class="two"><div><label class="f">Tipo</label><select class="in" id="ct"><option value="empresa" ' + (st.tipo === 'empresa' ? 'selected' : '') + '>Empresa</option><option value="particular" ' + (st.tipo === 'particular' ? 'selected' : '') + '>Particular</option></select></div><div><label class="f">Protocolo</label><select class="in" id="cp"><option value="general">General</option><option value="K2" ' + (st.protocolo === 'K2' ? 'selected' : '') + '>K2 (concesionario)</option></select></div></div>' +
    '<label class="f">Tipos de servicio (separados por comas)</label><input class="in" id="cty" value="' + esc((st.tipos || []).join(', ')) + '">' +
    '<div class="two"><div><label class="f">Persona de contacto</label><input class="in" id="cc" value="' + esc(st.contacto) + '"></div><div><label class="f">Revisa las entregas</label><input class="in" id="cr" value="' + esc(st.revisor) + '"></div></div>' +
    '<div class="two"><div><label class="f">Teléfono</label><input class="in" id="ctel" value="' + esc(st.telefono) + '"></div><div><label class="f">Emails para avisos</label><input class="in" id="cem" placeholder="uno@empresa.com, otro@empresa.com" value="' + esc(st.email) + '"></div></div>' +
    '<div class="row between" style="margin-top:14px"><div><b style="font-size:14px">Avisos por correo</b><p class="small muted">Listo, incidencias, entrega y albaranes.</p></div><label class="switch"><input type="checkbox" id="cav" ' + (st.avisos !== false ? 'checked' : '') + '><span></span></label></div>' +
    '<div class="row between" style="margin-top:14px"><b style="font-size:14px">Cliente activo</b><label class="switch"><input type="checkbox" id="ca" ' + (st.activo !== false ? 'checked' : '') + '><span></span></label></div>' +
    '<div class="actions"><button class="btn" id="csv2">Guardar</button></div>', (el, close) => {
    $('#csv2').onclick = async () => {
      const body = { id: c ? c.id : '', nombre: $('#cn').value, tipo: $('#ct').value, protocolo: $('#cp').value, tipos: $('#cty').value.split(',').map(x => x.trim()).filter(Boolean), contacto: $('#cc').value, revisor: $('#cr').value, telefono: $('#ctel').value, email: $('#cem').value, activo: $('#ca').checked, avisos: $('#cav').checked };
      if (!body.nombre.trim()) return toast('Indica el nombre.', true);
      if (await command(async () => { await api('saveClient', body); await sync(true); }, 'Cliente guardado')) close();
    };
  });
}

/* ---------- Ajustes ---------- */
VIEWS.ajustes = function () {
  const html = (isClient() ? '' : '<div class="card row" style="gap:10px"><div class="grow"><h2>Mis datos</h2><p class="small muted" style="margin-top:4px">' + esc(me().nombre) + (me().email ? ' · ' + esc(me().email) : ' · sin correo') + (me().telefono ? ' · ' + esc(me().telefono) : '') + '</p></div><button class="btn sm ghost" id="myd">' + icon('edit', 's') + 'Editar</button></div>') + '<div class="card"><h2>Cambiar mi PIN</h2><p class="small muted" style="margin-top:4px">De 6 a 8 números. Evita fechas o números seguidos.</p><div class="two"><div><label class="f">Nuevo PIN</label><input class="in" id="p1" type="password" inputmode="numeric" maxlength="8"></div><div><label class="f">Repítelo</label><input class="in" id="p2" type="password" inputmode="numeric" maxlength="8"></div></div><button class="btn wide" style="margin-top:12px" id="pgo">' + icon('key') + 'Cambiar PIN</button></div>' +
    '<div class="card"><h2>Instalar la app</h2><p class="small muted" style="margin-top:4px">' + (isStandalone() ? 'Ya la estás usando como app instalada.' : (/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'En iPhone: abre esta página en Safari, pulsa Compartir y después «Añadir a pantalla de inicio».' : 'En Android: abre el menú del navegador y pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».')) + '</p>' + (S.installEvt ? '<button class="btn wide" style="margin-top:10px" id="ins">' + icon('phone') + 'Instalar ahora</button>' : '') + '</div>' +
    '<div class="card"><h2>Datos en este dispositivo</h2><p class="small muted" style="margin-top:4px">' + (S.queue.length ? S.queue.length + ' cambios pendientes de enviar.' : 'Todo está enviado al servidor.') + ' Última actualización: ' + (S.lastSync ? fRel(S.lastSync) : '—') + '.</p><button class="btn ghost wide" style="margin-top:10px" data-act="sync">' + icon('refresh') + 'Actualizar ahora</button></div>' +
    '<button class="btn danger wide" style="margin-top:12px" data-act="logout">' + icon('logout') + 'Cerrar sesión</button>';
  return { title: 'Ajustes', back: true, html: html, mount: () => {
    const md = $('#myd'); if (md) md.onclick = profileSheet;
    $('#pgo').onclick = async () => {
      const a = $('#p1').value, b = $('#p2').value;
      if (a !== b || !/^\d{6,8}$/.test(a)) return toast('Escribe el mismo PIN (6 a 8 números) dos veces.', true);
      await command(async () => { const r = await api('changePin', { pin: a }); S.token = r.token; LS.set('token', S.token); $('#p1').value = $('#p2').value = ''; }, 'PIN cambiado');
    };
    const ins = $('#ins'); if (ins) ins.onclick = async () => { S.installEvt.prompt(); await S.installEvt.userChoice; S.installEvt = null; render(); };
  } };
};

/* ---------- Sistema ---------- */
VIEWS.sistema = function () {
  if (!isAdmin()) return VIEWS.inicio();
  return { title: 'Sistema', back: true, html: '<div id="sys"><div class="card empty">Cargando…</div></div>', mount: async () => {
    try {
      const r = await api('systemStatus', {});
      const gb = v => (v / 1073741824).toFixed(1).replace('.', ',') + ' GB';
      const pct = r.storageLimit ? Math.min(100, Math.round(100 * r.storageUsed / r.storageLimit)) : 0;
      $('#sys').innerHTML = '<div class="card"><h2>Almacenamiento de Google</h2><div class="bar-st" style="margin:12px 0 6px"><i style="width:' + pct + '%"></i></div><p class="small muted">' + gb(r.storageUsed) + ' de ' + gb(r.storageLimit) + ' usados (' + pct + ' %). Incluye Gmail y todo tu Drive.</p></div>' +
        '<div class="card"><h2>Copias y archivo</h2><dl class="kv" style="margin-top:10px"><dt>Última copia</dt><dd>' + (r.lastBackup ? esc(fRel(r.lastBackup)) : 'Pendiente (cada noche a las 3:00)') + '</dd><dt>Último archivo</dt><dd>' + (r.lastArchive ? esc(fRel(r.lastArchive)) : 'Pendiente (día 1 de cada mes)') + '</dd><dt>Versión</dt><dd>' + esc(r.version) + '</dd></dl><p class="small muted" style="margin-top:10px">Cada noche se guarda una copia de la base (se conservan 30). Cada mes, los servicios entregados hace más de 60 días pasan al histórico anual, para que la app siga igual de rápida.</p></div>' +
        '<div class="card"><h2>Registros en la base activa</h2><dl class="kv" style="margin-top:10px">' + Object.keys(r.counts).map(k => '<dt>' + esc(k) + '</dt><dd>' + r.counts[k] + '</dd>').join('') + '</dl></div>';
    } catch (e) { $('#sys').innerHTML = empty('alert', 'No disponible', e.message); }
  } };
};

/* ============================ Almacén ============================ */

S.inv = LS.get('inv', null);
const INV_TIPOS = { producto: ['Productos', 'flask'], material: ['Material', 'tasks'], consumible: ['Consumibles', 'box'], maquina: ['Maquinaria', 'tool'] };
const NIVELES = ['lleno', 'medio', 'poco', 'agotado'];
const NIVEL_TXT = { lleno: 'Lleno', medio: 'Medio', poco: 'Queda poco', agotado: 'Agotado', '': 'Sin medir' };
const PRIOS = ['Urgente', 'Alta', 'Según trabajo', 'Posterior'];
let invLoading = false;
async function loadInv(force) {
  if (invLoading) return;
  invLoading = true;
  try {
    S.inv = await api('invSync', {});
    LS.set('inv', S.inv);
    const ae = document.activeElement;
    if ((route().name === 'almacen' || route().name === 'repaso') && !$('.scrim') && !(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) render();
    else if (route().name === 'inicio' && !$('.scrim')) render(true);
  } catch (e) { if (!e.auth && force) toast(e.net ? 'Sin conexión: se muestran los últimos datos.' : e.message, true); }
  finally { invLoading = false; }
}
function invArt(id) { return ((S.inv && S.inv.articulos) || []).find(a => a.id === id); }
function invReplace(a) { const l = S.inv.articulos, i = l.findIndex(x => x.id === a.id); if (i >= 0) l[i] = a; else l.push(a); LS.set('inv', S.inv); }
function levelHtml(a) {
  if (a.medida === 'nivel') {
    const k = NIVELES.indexOf(a.nivel), fill = k < 0 ? 0 : 4 - k;
    const col = k === 0 || k === 1 ? 'var(--green)' : k === 2 ? '#c28a1d' : 'var(--bad)';
    return '<div class="lvl" title="' + esc(NIVEL_TXT[a.nivel || '']) + '">' + [0, 1, 2, 3].map(i => '<i style="background:' + (i < fill ? col : '#e2e8eb') + '"></i>').join('') + '</div><div class="tiny muted" style="text-align:right">' + esc(NIVEL_TXT[a.nivel || '']) + '</div>';
  }
  if (a.cantidad === '' || a.cantidad == null) return '<b class="small muted">—</b>';
  return '<b style="font-size:15px;color:' + (a.bajo ? 'var(--bad)' : 'var(--navy)') + '">' + esc(a.cantidad) + '</b> <span class="tiny muted">' + esc(a.unidad || 'uds') + '</span>' + (a.minimo !== '' && a.minimo != null ? '<div class="tiny muted" style="text-align:right">mín. ' + esc(a.minimo) + '</div>' : '');
}
function invChip(a) {
  if (a.compraEstado === 'pedido') return '<span class="chip info">Pedido</span>';
  if (a.tipo === 'maquina' && a.estado && !/operativ/i.test(a.estado)) return '<span class="chip warn">' + esc(a.estado) + '</span>';
  if (a.bajo) return '<span class="chip bad">' + (a.nivel === 'agotado' || Number(a.cantidad) === 0 ? 'Agotado' : 'Bajo') + '</span>';
  if (a.compraEstado === 'pendiente') return '<span class="chip warn">En compra</span>';
  return '';
}
function invThumb(a, big) {
  const src = a.mini && S.thumbs['inv:' + a.mini];
  return '<div class="ithumb' + (big ? ' big' : '') + '" data-ith="' + esc(a.id) + '" data-mini="' + esc(a.mini || '') + '">' + (src ? '<img src="' + src + '" alt="">' : icon((INV_TIPOS[a.tipo] || INV_TIPOS.material)[1], big ? 'l' : '')) + '</div>';
}
function loadInvThumbs(root) {
  $$('[data-ith]', root).forEach(el => {
    const mini = el.dataset.mini; if (!mini || S.thumbs['inv:' + mini] || el.dataset.l) return;
    el.dataset.l = '1';
    (async () => {
      try {
        let v = await IDB.tget('inv:' + mini);
        if (!v) { v = (await api('invFoto', { id: el.dataset.ith, size: 'mini' }, 60000)).data; IDB.tput('inv:' + mini, v); }
        S.thumbs['inv:' + mini] = v;
        $$('[data-mini="' + mini + '"]').forEach(x => { x.innerHTML = '<img src="' + v + '" alt="">'; });
      } catch (e) {}
    })();
  });
}
function invRow(a) {
  return '<div class="li irow" data-art="' + esc(a.id) + '">' + invThumb(a) + '<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:14.5px">' + esc(a.nombre) + '</b><div class="small muted ellipsis">' + esc([a.marca, a.ubicacion].filter(Boolean).join(' · ') || (INV_TIPOS[a.tipo] || [''])[0]) + '</div></div><div style="text-align:right;min-width:84px">' + levelHtml(a) + '</div>' + (invChip(a) && !(a.medida === 'nivel' && a.bajo && !a.compraEstado) ? '<div style="min-width:64px;text-align:right">' + invChip(a) + '</div>' : '') + '</div>';
}
function monthKey(v) { return madridDay(v).slice(0, 7); }
function money(n) { return (Math.round(n * 100) / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }); }

VIEWS.almacen = function () {
  if (!S.inv) return { title: 'Almacén', back: isAdmin(), html: '<div class="card empty">Cargando el almacén…</div>', mount: () => loadInv(true) };
  const tab = S.ui.invTab || 'stock', arts = S.inv.articulos;
  const falta = arts.filter(a => a.bajo).length, compra = arts.filter(a => a.compraEstado).length;
  const tabs = [['stock', 'Stock'], ['compras', 'Compras' + (compra ? ' (' + compra + ')' : '')], ['cargas', 'Llevar']].concat(isAdmin() ? [['gastos', 'Gastos']] : []);
  let body = '';
  if (tab === 'stock') body = invRepasoBanner() + invStockHtml();
  if (tab === 'compras') body = invComprasHtml();
  if (tab === 'cargas') body = invCargasHtml();
  if (tab === 'gastos' && isAdmin()) body = invGastosHtml();
  const mes = monthKey();
  const gastoMes = isAdmin() ? (S.inv.movimientos || []).filter(m => m.importe && (m.tipo === 'gasto' || m.tipo === 'entrada') && monthKey(m.fecha) === mes).reduce((n, m) => n + Number(m.importe), 0) : 0;
  const html = '<div class="kpis' + (isAdmin() ? '' : ' kpis3') + '"><button class="kpi" data-it="stock"><small>' + icon('box', 's') + 'Artículos</small><b>' + arts.length + '</b></button><button class="kpi ' + (falta ? 'alert' : '') + '" data-it="stock" data-only="1"><small>' + icon('alert', 's') + 'Bajo mínimo</small><b>' + falta + '</b></button><button class="kpi" data-it="compras"><small>' + icon('file', 's') + 'Por comprar</small><b>' + compra + '</b></button>' + (isAdmin() ? '<button class="kpi" data-it="gastos"><small>' + icon('calendar', 's') + 'Gasto este mes</small><b style="font-size:19px">' + money(gastoMes) + '</b></button>' : '') + '</div>' +
    '<div class="seg" style="margin:12px 0">' + tabs.map(t => '<button class="' + (tab === t[0] ? 'on' : '') + '" data-it="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>' + body;
  return { title: 'Almacén', back: false, html: html, mount: el => mountInv(el) };
};
const STOP = ['DE', 'LA', 'EL', 'LOS', 'LAS', 'PARA', 'CON', 'Y', 'EN', 'DEL', 'UN', 'UNA', 'POR'];
function words(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().split(/[^A-Z0-9]+/).filter(w => w && STOP.indexOf(w) < 0)
    .map(w => w.length > 4 && /ES$/.test(w) ? w.slice(0, -2) : w.length > 3 && /S$/.test(w) ? w.slice(0, -1) : w);
}
function invScore(a, qw) {
  if (!qw.length) return 1;
  const name = words(a.nombre + ' ' + a.marca), rest = words([a.funcion, a.ubicacion, a.reservaUbi, a.notas, a.grupo, a.codigo, (INV_TIPOS[a.tipo] || [''])[0]].join(' '));
  let sc = 0;
  for (const q of qw) {
    const hit = h => h.indexOf(q) === 0 || (q.length >= 4 && q.indexOf(h) === 0 && h.length >= 4);
    if (name.some(hit)) sc += 3; else if (rest.some(hit)) sc += 1; else return 0;
  }
  return sc;
}
function invUbis() {
  const c = {};
  S.inv.articulos.forEach(a => [a.ubicacion, a.reservaUbi].forEach(u => { u = String(u || '').trim(); if (u) c[u] = (c[u] || 0) + 1; }));
  return c;
}
function invStockHtml() {
  const qw = words(S.ui.invQ || ''), tipo = S.ui.invTipo || '', f = S.ui.invF || '', sitio = S.ui.invSitio || '';
  let list = S.inv.articulos.filter(a => (!tipo || a.tipo === tipo) && (!sitio || String(a.ubicacion || '').trim() === sitio || String(a.reservaUbi || '').trim() === sitio) &&
    (f !== 'falta' || a.bajo || a.compraEstado) && (f !== 'foto' || !a.foto) && (f !== 'reserva' || Number(a.reserva) > 0));
  const flat = qw.length || sitio;
  if (qw.length) list = list.map(a => [a, invScore(a, qw)]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1] || x[0].nombre.localeCompare(y[0].nombre, 'es')).map(x => x[0]);
  const order = ['producto', 'consumible', 'material', 'maquina'];
  const groups = flat ? [] : order.map(t => [t, list.filter(a => a.tipo === t).sort((x, y) => (y.bajo - x.bajo) || x.nombre.localeCompare(y.nombre, 'es'))]).filter(g => g[1].length);
  const ubis = Object.keys(invUbis()).sort((a, b) => a.localeCompare(b, 'es'));
  const voice = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  const sug = !qw.length && !sitio && !f ? '' : '';
  return '<div class="row" style="gap:8px"><div class="search grow">' + icon('search', 's') + '<input class="in" id="iq" placeholder="Busca: cepillo suave, bastoncillos, cajón 3…" value="' + esc(S.ui.invQ || '') + '" autocomplete="off" enterkeyhint="search">' + (S.ui.invQ ? '<button class="sx" id="iqx" aria-label="Borrar">' + icon('x', 's') + '</button>' : '') + '</div>' + (voice ? '<button class="btn ghost" id="imic" aria-label="Buscar por voz">' + icon('mic') + '</button>' : '') + (isAdmin() ? '<button class="btn green" id="inew" aria-label="Nuevo artículo">' + icon('plus') + '</button>' : '') + '</div>' +
    '<div class="chips scrollx" style="margin-top:10px"><button class="' + (!tipo ? 'on' : '') + '" data-tp="">Todo</button>' + order.map(t => '<button class="' + (tipo === t ? 'on' : '') + '" data-tp="' + t + '">' + INV_TIPOS[t][0] + '</button>').join('') + '</div>' +
    '<div class="row" style="gap:8px;margin-top:8px"><select class="in" id="isit" style="flex:1;min-width:0;height:38px;font-size:13.5px"><option value="">' + icon('pin', 's').replace(/<[^>]+>/g, '') + 'Sitio: todos</option>' + ubis.map(u => '<option ' + (u === sitio ? 'selected' : '') + '>' + esc(u) + '</option>').join('') + '</select>' +
    '<div class="chips" style="flex-wrap:nowrap">' + [['falta', 'Falta'], ['reserva', 'Reserva'], ['foto', 'Sin foto']].map(x => '<button class="' + (f === x[0] ? 'on' : '') + '" data-ff="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></div>' +
    (flat ? (list.length ? '<div class="sec"><h2>' + list.length + ' resultado' + (list.length === 1 ? '' : 's') + (sitio ? ' en ' + esc(sitio) : '') + '</h2>' + (qw.length || sitio || f ? '<button class="link" id="iclr">Quitar filtros</button>' : '') + '</div><div class="card list" style="padding:2px 14px">' + list.map(invRowQ).join('') + '</div>' : empty('search', 'No lo encuentro', 'Prueba con otra palabra (marca, para qué sirve o dónde está).' + (isAdmin() ? ' Si no existe, créalo con el botón +.' : ''))) :
      (groups.length ? groups.map(g => '<div class="sec"><h2>' + INV_TIPOS[g[0]][0] + ' · ' + g[1].length + '</h2></div><div class="card list" style="padding:2px 14px">' + g[1].map(invRowQ).join('') + '</div>').join('') : empty('search', 'Nada que mostrar', 'Prueba con otro filtro.'))) +
    '<p class="tiny muted" style="text-align:center;margin-top:12px">Toca un artículo para ver su ficha, o usa los botones rápidos.</p>';
}
function invRowQ(a) {
  const res = Number(a.reserva) || 0;
  return '<div class="iq-w">' + invRow(a) + '<div class="iq-act">' + (a.tipo === 'maquina' ? '<button class="btn sm ghost" data-qa="warn" data-qid="' + esc(a.id) + '">Avisar</button>' : '<button class="btn sm ghost" data-qa="use" data-qid="' + esc(a.id) + '">He usado</button>') + (res ? '<button class="btn sm ghost" data-qa="coger" data-qid="' + esc(a.id) + '">Coger de reserva (' + res + ')</button>' : '') + '<span class="tiny muted grow" style="text-align:right">' + (res ? 'Reserva: ' + esc(a.reservaUbi || 'almacén') : '') + '</span></div></div>';
}
function invRepasoBanner() {
  if (!isAdmin()) return '';
  const n = S.inv.articulos.length, f = S.inv.articulos.filter(a => a.foto).length;
  return '<a class="banner" style="margin-bottom:12px;text-decoration:none;color:inherit" href="#/repaso">' + icon('camera') + '<span class="grow"><b>Repaso de almacén</b><br><span class="small muted">' + f + ' de ' + n + ' con foto · revisa sitio por sitio</span></span>' + icon('chev', 's') + '</a>';
}
function invComprasHtml() {
  const list = S.inv.articulos.filter(a => a.compraEstado);
  if (!list.length) return empty('check', 'Lista de compra vacía', 'Cuando algo baje del mínimo o alguien avise de que se acaba, aparecerá aquí.');
  const pr = a => { const i = PRIOS.findIndex(p => norm(p) === norm(a.compraPrioridad)); return i < 0 ? 9 : i; };
  const groups = [['pendiente', 'Por pedir'], ['pedido', 'Pedido, pendiente de recibir']].map(g => [g[1], list.filter(a => a.compraEstado === g[0]).sort((x, y) => pr(x) - pr(y))]).filter(g => g[1].length);
  return (isAdmin() ? '<button class="btn ghost wide" id="iaddbuy">' + icon('plus', 's') + 'Añadir a la compra</button>' : '') +
    groups.map(g => '<div class="sec"><h2>' + g[0] + ' · ' + g[1].length + '</h2></div><div class="cols">' + g[1].map(a => '<div class="card"><div class="row" style="align-items:flex-start">' + invThumb(a) + '<div class="grow" style="min-width:0"><div class="row between"><b class="ellipsis">' + esc(a.nombre) + '</b>' + (a.compraPrioridad ? '<span class="chip ' + (/urgente/i.test(a.compraPrioridad) ? 'bad' : /alta/i.test(a.compraPrioridad) ? 'warn' : '') + '">' + esc(a.compraPrioridad) + '</span>' : '') + '</div><div class="small muted">' + esc([a.compraCantidad, a.compraMotivo].filter(Boolean).join(' · ') || 'Reponer') + '</div>' + (isAdmin() && (a.proveedor || a.enlace) ? '<div class="small" style="margin-top:3px">' + esc(a.proveedor || '') + (a.enlace ? ' <a href="' + esc(a.enlace) + '" target="_blank" rel="noopener">Ver tienda ' + icon('chev', 's') + '</a>' : '') + '</div>' : '') + '</div></div>' +
      (isAdmin() ? '<div class="row" style="gap:6px;margin-top:10px">' + (a.compraEstado === 'pendiente' ? '<button class="btn sm soft" data-bp="' + esc(a.id) + '">Marcar pedido</button>' : '') + '<button class="btn sm green" data-br="' + esc(a.id) + '">' + icon('check', 's') + 'Recibido</button><button class="btn sm ghost" data-bq="' + esc(a.id) + '">Quitar</button></div>' : '') + '</div>').join('') + '</div>').join('');
}
function cargaKey(id) { return 'carga:' + id + ':' + madridDay(); }
function invCargasHtml() {
  const cs = S.inv.cargas || [];
  return '<p class="small muted" style="margin:0 2px 10px">Marca lo que cargas antes de salir. Las marcas se reinician cada día.</p>' + (isAdmin() ? '<button class="btn ghost wide" style="margin-bottom:10px" data-cg="">' + icon('plus', 's') + 'Nueva lista de carga</button>' : '') +
    '<div class="cols">' + cs.map(c => {
      const done = LS.get(cargaKey(c.id), {});
      const n = (c.base || []).length, k = (c.base || []).filter((x, i) => done[i]).length;
      return '<div class="card"><div class="row between"><h2>' + esc(c.nombre) + '</h2><span class="row" style="gap:6px"><span class="small ' + (n && k === n ? '' : 'muted') + '" style="' + (n && k === n ? 'color:var(--green);font-weight:650' : '') + '">' + k + '/' + n + '</span>' + (isAdmin() ? '<button class="iconbtn" data-cg="' + esc(c.id) + '" aria-label="Editar">' + icon('edit', 's') + '</button>' : '') + '</span></div>' +
        '<p class="tiny muted" style="margin:8px 0 2px;font-weight:650;text-transform:uppercase;letter-spacing:.05em">Llevar siempre</p>' + (c.base || []).map((x, i) => '<label class="check" style="padding:6px 0"><input type="checkbox" data-ck="' + esc(c.id) + '" data-i="' + i + '" ' + (done[i] ? 'checked' : '') + '> <span>' + esc(x) + '</span></label>').join('') +
        ((c.segun || []).length ? '<p class="tiny muted" style="margin:10px 0 4px;font-weight:650;text-transform:uppercase;letter-spacing:.05em">Según el trabajo</p><ul class="small" style="margin:0;padding-left:18px">' + c.segun.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
        ((c.no || []).length ? '<p class="tiny" style="margin:10px 0 4px;font-weight:650;text-transform:uppercase;letter-spacing:.05em;color:var(--bad)">No llevar por defecto</p><ul class="small muted" style="margin:0;padding-left:18px">' + c.no.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</div>';
    }).join('') + '</div>' +
    ((S.inv.ubicaciones || []).length ? '<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:650">' + icon('pin', 's') + ' Dónde se guarda cada cosa</summary><table class="t" style="margin-top:8px"><tr><th>Lugar</th><th>Contenido</th></tr>' + S.inv.ubicaciones.map(u => '<tr><td><b>' + esc(u.ubicacion) + '</b><div class="tiny muted">' + esc(u.seccion) + '</div></td><td>' + esc(u.material) + '<div class="tiny muted">' + esc(u.regla) + '</div></td></tr>').join('') + '</table></details>' : '');
}
function invGastosHtml() {
  const m = S.ui.invMes || monthKey();
  const movs = (S.inv.movimientos || []).filter(x => x.importe && (x.tipo === 'gasto' || x.tipo === 'entrada') && monthKey(x.fecha) === m).sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  const total = movs.reduce((n, x) => n + Number(x.importe), 0);
  const cats = {};
  movs.forEach(x => { const c = x.categoria || 'Otros'; cats[c] = (cats[c] || 0) + Number(x.importe); });
  const max = Math.max(1, ...Object.values(cats));
  const label = new Date(m + '-15T12:00:00Z').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return '<div class="card"><div class="row between"><button class="iconbtn" data-mes="-1" aria-label="Mes anterior">' + icon('back') + '</button><div style="text-align:center"><div class="small muted" style="text-transform:capitalize">' + esc(label) + '</div><b style="font-size:24px;color:var(--navy)">' + money(total) + '</b></div><button class="iconbtn" data-mes="1" aria-label="Mes siguiente">' + icon('chev') + '</button></div>' +
    (Object.keys(cats).length ? '<div style="margin-top:12px">' + Object.keys(cats).sort((a, b) => cats[b] - cats[a]).map(c => '<div style="margin-top:8px"><div class="row between small"><span>' + esc(c) + '</span><b>' + money(cats[c]) + '</b></div><div class="bar-st" style="margin-top:4px"><i style="width:' + Math.round(100 * cats[c] / max) + '%;background:var(--green)"></i></div></div>').join('') + '</div>' : '') + '</div>' +
    '<button class="btn green wide" style="margin-top:10px" id="igasto">' + icon('plus') + 'Añadir gasto</button>' +
    '<div class="sec"><h2>Movimientos del mes</h2><button class="link" id="icsv">' + icon('download', 's') + ' CSV</button></div><div class="card list" style="padding:2px 14px">' + (movs.length ? movs.map(x => '<div class="li"><div class="grow"><b style="font-size:14px">' + esc(x.concepto || (invArt(x.articulo) || {}).nombre || 'Compra') + '</b><div class="small muted">' + esc(fDate(x.fecha)) + ' · ' + esc(x.categoria || 'Otros') + (x.tipo === 'entrada' ? ' · compra de almacén' : '') + (x.nota ? ' · ' + esc(x.nota) : '') + '</div></div><b>' + money(Number(x.importe)) + '</b>' + (x.tipo === 'gasto' ? '<button class="iconbtn" data-gdel="' + esc(x.id) + '" aria-label="Anular">' + icon('trash', 's') + '</button>' : '') + '</div>').join('') : '<p class="muted small" style="padding:10px 0">Sin gastos este mes. Las compras recibidas en el almacén con importe aparecen aquí solas.</p>') + '</div>';
}

function mountInv(el) {
  loadInvThumbs(el);
  if (!S.invFresh || Date.now() - S.invFresh > 20000) { S.invFresh = Date.now(); loadInv(); }
  $$('[data-it]', el).forEach(b => b.onclick = () => { S.ui.invTab = b.dataset.it; if (b.dataset.only) S.ui.invOnly = true; saveUi(); render(); });
  $$('[data-tp]', el).forEach(b => b.onclick = () => { S.ui.invTipo = b.dataset.tp; saveUi(); render(); });
  const on = $('#ionly'); if (on) on.onclick = () => { S.ui.invOnly = !S.ui.invOnly; saveUi(); render(); };
  $$('[data-ff]', el).forEach(b => b.onclick = () => { S.ui.invF = S.ui.invF === b.dataset.ff ? '' : b.dataset.ff; saveUi(); render(); });
  const sit = $('#isit'); if (sit) sit.onchange = () => { S.ui.invSitio = sit.value; saveUi(); render(); };
  const clr = $('#iclr'); if (clr) clr.onclick = () => { S.ui.invQ = ''; S.ui.invSitio = ''; S.ui.invF = ''; S.ui.invTipo = ''; saveUi(); render(); };
  const qx = $('#iqx'); if (qx) qx.onclick = () => { S.ui.invQ = ''; saveUi(); render(); const n = $('#iq'); if (n) n.focus(); };
  const mic = $('#imic'); if (mic) mic.onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const r = new SR();
    r.lang = 'es-ES'; r.interimResults = false; r.maxAlternatives = 1;
    mic.classList.add('rec'); toast('Te escucho…');
    r.onresult = e => { S.ui.invQ = e.results[0][0].transcript; saveUi(); render(); };
    r.onerror = () => toast('No te he entendido. Prueba otra vez.', true);
    r.onend = () => mic.classList.remove('rec');
    r.start();
  };
  $$('[data-qa]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const a = invArt(b.dataset.qid); if (b.dataset.qa === 'use') useSheet(a); else if (b.dataset.qa === 'warn') warnSheet(a); else traspasoSheet(a, 'coger'); });
  const qi = $('#iq');
  if (qi) { let t; qi.oninput = () => { clearTimeout(t); t = setTimeout(() => { S.ui.invQ = qi.value; saveUi(); const p = qi.selectionStart; render(); const n = $('#iq'); n.focus(); n.setSelectionRange(p, p); }, 250); }; }
  const nw = $('#inew'); if (nw) nw.onclick = () => editArt(null);
  $$('[data-art]', el).forEach(r => r.onclick = e => { if (e.target.closest('[data-qa]')) return; artSheet(invArt(r.dataset.art)); });
  $$('[data-bp]', el).forEach(b => b.onclick = () => invDo(b.dataset.bp, { tipo: 'pedido' }, 'Marcado como pedido'));
  $$('[data-bq]', el).forEach(b => b.onclick = () => invDo(b.dataset.bq, { tipo: 'quitar' }, 'Quitado de la compra'));
  $$('[data-br]', el).forEach(b => b.onclick = () => entradaSheet(invArt(b.dataset.br)));
  const ab = $('#iaddbuy'); if (ab) ab.onclick = () => pickArt(a => compraSheet(a));
  $$('[data-ck]', el).forEach(c => c.onchange = () => { const k = cargaKey(c.dataset.ck), v = LS.get(k, {}); v[c.dataset.i] = c.checked; LS.set(k, v); render(); });
  $$('[data-cg]', el).forEach(b => b.onclick = () => editCarga((S.inv.cargas || []).find(c => c.id === b.dataset.cg) || null));
  $$('[data-mes]', el).forEach(b => b.onclick = () => { const m = S.ui.invMes || monthKey(); const d = new Date(m + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + Number(b.dataset.mes)); S.ui.invMes = d.toISOString().slice(0, 7); saveUi(); render(); });
  const g = $('#igasto'); if (g) g.onclick = gastoSheet;
  $$('[data-gdel]', el).forEach(b => b.onclick = async () => { if (await confirmSheet('Anular gasto', 'El gasto dejará de contar en el total.', 'Anular', true)) { if (await command(() => api('invGasto', { borrar: b.dataset.gdel }), 'Gasto anulado')) loadInv(true); } });
  const csv = $('#icsv'); if (csv) csv.onclick = () => {
    const m = S.ui.invMes || monthKey();
    const rows = [['Fecha', 'Concepto', 'Categoría', 'Importe', 'Nota']].concat((S.inv.movimientos || []).filter(x => x.importe && (x.tipo === 'gasto' || x.tipo === 'entrada') && monthKey(x.fecha) === m).map(x => [madridDay(x.fecha), x.concepto || (invArt(x.articulo) || {}).nombre || '', x.categoria || '', String(x.importe).replace('.', ','), x.nota || '']));
    download('gastos-' + m + '.csv', new Blob(['﻿' + rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  };
}
async function invDo(id, body, okMsg) {
  let r;
  if (await command(async () => { r = await api('invMove', Object.assign({ id: id }, body)); }, okMsg)) { invReplace(r); render(); return r; }
  return null;
}
function artSheet(a) {
  if (!a) return;
  const adm = isAdmin();
  const hist = (S.inv.movimientos || []).filter(m => m.articulo === a.id).slice(-6).reverse();
  sheet(a.nombre, '<div class="row" style="gap:12px;align-items:flex-start">' + invThumb(a, true) + '<div class="grow"><div class="small muted">' + esc([(INV_TIPOS[a.tipo] || [''])[0], a.marca, a.codigo].filter(Boolean).join(' · ')) + '</div>' + (a.funcion ? '<p style="margin-top:4px">' + esc(a.funcion) + '</p>' : '') + '<div class="row" style="gap:8px;margin-top:6px">' + invChip(a) + (a.ubicacion ? '<span class="small muted">' + icon('pin', 's') + ' ' + esc(a.ubicacion) + '</span>' : '') + '</div></div><div style="min-width:80px;text-align:right">' + levelHtml(a) + '</div></div>' +
    reservaHtml(a) +
    (a.precaucion ? '<div class="banner warn" style="margin-top:12px">' + icon('alert') + '<span class="small">' + esc(a.precaucion) + '</span></div>' : '') +
    (a.notas ? '<p class="small muted" style="margin-top:10px">' + esc(a.notas) + '</p>' : '') +
    (a.compraEstado ? '<p class="small" style="margin-top:10px;color:var(--warn)">' + icon('file', 's') + ' En la lista de compra' + (a.compraMotivo ? ': ' + esc(a.compraMotivo) : '') + '</p>' : '') +
    (a.tipo === 'maquina' ? '<button class="btn ghost wide" style="margin-top:14px" data-a="warn">' + icon('alert', 's') + 'Avisar de un problema</button>' : '<div class="two" style="margin-top:14px"><button class="btn green" data-a="use">' + icon('check', 's') + 'He usado</button><button class="btn ghost" data-a="warn">' + icon('alert', 's') + 'Se está acabando</button></div>') +
    '<div class="row" style="gap:8px;margin-top:8px"><button class="btn soft grow" data-a="photo">' + icon('camera', 's') + (a.foto ? 'Cambiar foto' : 'Añadir foto') + '</button><a class="btn ghost" target="_blank" rel="noopener" href="' + googleImg(a) + '">' + icon('search', 's') + 'Google</a></div>' +
    (adm ? '<div class="sec"><h2>Dirección</h2></div><div class="two"><button class="btn ghost" data-a="in">' + icon('download', 's') + 'Entrada / compra</button><button class="btn ghost" data-a="adj">' + icon('sliders', 's') + 'Ajustar stock</button></div><div class="two" style="margin-top:8px"><button class="btn ghost" data-a="buy">' + icon('file', 's') + (a.compraEstado ? 'Editar compra' : 'Añadir a la compra') + '</button><button class="btn ghost" data-a="edit">' + icon('edit', 's') + 'Editar ficha</button></div>' +
      (a.tipo === 'maquina' ? '<label class="f">Estado de la máquina</label><div class="chips">' + ['Operativa', 'En revisión', 'Averiada', 'Prestada'].map(x => '<button type="button" data-est="' + x + '" class="' + (norm(a.estado) === norm(x) ? 'on' : '') + '">' + x + '</button>').join('') + '</div>' : '') +
      (a.precio ? '<p class="small muted" style="margin-top:10px">Último precio: ' + money(Number(a.precio)) + (a.medida === 'cantidad' ? ' / ' + esc(a.unidad || 'ud') : '') + '</p>' : '') : '') +
    (hist.length ? '<div class="sec"><h2>Últimos movimientos</h2></div><div class="list">' + hist.map(m => '<div class="li" style="padding:7px 0"><div class="grow small"><b>' + esc({ consumo: 'Uso', aviso: 'Aviso', entrada: 'Entrada', ajuste: 'Ajuste', traspaso: 'Traspaso' }[m.tipo] || m.tipo) + '</b> · ' + esc(m.nivel ? NIVEL_TXT[m.nivel] : (m.cantidad !== '' ? m.cantidad + ' ' + (a.unidad || '') : '')) + (m.nota ? ' · ' + esc(m.nota) : '') + '<div class="tiny muted">' + esc(D.userName(m.usuario)) + ' · ' + esc(fRel(m.fecha)) + '</div></div>' + (m.importe ? '<b class="small">' + money(Number(m.importe)) + '</b>' : '') + '</div>').join('') + '</div>' : ''), (el, close) => {
    loadInvThumbs(el);
    $$('[data-tr]', el).forEach(b => b.onclick = () => { close(); traspasoSheet(a, b.dataset.tr); });
    const act = { use: () => useSheet(a), warn: () => warnSheet(a), in: () => entradaSheet(a), adj: () => ajusteSheet(a), buy: () => compraSheet(a), edit: () => editArt(a), photo: () => artPhoto(a) };
    $$('[data-a]', el).forEach(b => b.onclick = () => { close(); act[b.dataset.a](); });
    $$('[data-est]', el).forEach(b => b.onclick = async () => { close(); await invDo(a.id, { tipo: 'estado', estado: b.dataset.est }, 'Estado actualizado'); });
  });
}
function reservaHtml(a) {
  const r = Number(a.reserva) || 0;
  if (!r && !a.reservaUbi) return '';
  const aqui = a.medida === 'nivel' ? (NIVEL_TXT[a.nivel || ''] || '—') : (a.cantidad === '' ? '—' : a.cantidad + ' ' + (a.unidad || 'uds'));
  return '<div class="resv"><div><small>En ' + esc(a.ubicacion || 'su sitio') + '</small><b>' + esc(aqui) + '</b></div><div><small>Reserva · ' + esc(a.reservaUbi || 'almacén') + '</small><b>' + r + ' ' + esc(a.unidad || 'uds') + '</b></div></div>' +
    '<div class="two" style="margin-top:8px"><button class="btn sm green" data-tr="coger" ' + (r ? '' : 'disabled') + '>' + icon('download', 's') + 'Coger de la reserva</button><button class="btn sm ghost" data-tr="devolver">Devolver a la reserva</button></div>';
}
function traspasoSheet(a, sentido) {
  const coger = sentido !== 'devolver';
  sheet((coger ? 'Coger de la reserva · ' : 'Devolver a la reserva · ') + a.nombre, '<p class="small muted">' + (coger ? 'Pasa de ' + esc(a.reservaUbi || 'la reserva') + ' a ' + esc(a.ubicacion || 'su sitio') + '.' : 'Pasa de ' + esc(a.ubicacion || 'su sitio') + ' a ' + esc(a.reservaUbi || 'la reserva') + '.') + ' Queda registrado a tu nombre.</p>' +
    '<label class="f">¿Cuántas unidades?</label><div class="row" style="gap:8px"><button type="button" class="btn ghost" id="tm">−</button><input class="in" id="tq" type="number" min="1" value="1" style="text-align:center;font-size:18px"><button type="button" class="btn ghost" id="tp">+</button></div>' +
    '<label class="f">Para qué (opcional)</label><input class="in" id="tn" placeholder="Servicio K2 de mañana">' +
    '<div class="actions"><button class="btn green" id="tgo">' + (coger ? 'Lo he cogido' : 'Lo he devuelto') + '</button></div>', (el, close) => {
    const q = $('#tq', el);
    $('#tm', el).onclick = () => { q.value = Math.max(1, (Number(q.value) || 1) - 1); };
    $('#tp', el).onclick = () => { q.value = (Number(q.value) || 0) + 1; };
    $('#tgo', el).onclick = () => { const body = { tipo: 'traspaso', sentido: sentido, cantidad: Number(q.value) || 1, nota: $('#tn', el).value }; close(); invDo(a.id, body, coger ? 'Anotado: lo has cogido tú' : 'Devuelto a la reserva'); };
  });
}
function levelPicker(cur) { return '<div class="seg" id="lv">' + NIVELES.map(n => '<button type="button" data-lv="' + n + '" class="' + (cur === n ? 'on' : '') + '">' + NIVEL_TXT[n] + '</button>').join('') + '</div>'; }
function mountLevel(el, start) { let v = start; $$('[data-lv]', el).forEach(b => b.onclick = () => { v = b.dataset.lv; $$('[data-lv]', el).forEach(x => x.classList.toggle('on', x === b)); }); return () => v; }
function useSheet(a) {
  const mine = D.open().filter(s => D.mine(s));
  sheet('He usado · ' + a.nombre, (a.medida === 'nivel' ? '<label class="f" style="margin-top:0">¿Cómo queda?</label>' + levelPicker(a.nivel) : '<label class="f" style="margin-top:0">Cantidad usada (' + esc(a.unidad || 'uds') + ')</label><input class="in" id="uq" type="number" min="1" inputmode="numeric" value="1">') +
    (mine.length ? '<label class="f">Vehículo (opcional)</label><select class="in" id="us"><option value="">Sin vincular</option>' + mine.map(s => '<option value="' + esc(s.id) + '">' + esc(s.matricula || s.chasis) + ' · ' + esc(D.client(s.cliente).nombre) + '</option>').join('') + '</select>' : '') +
    '<div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn green" id="ugo">Guardar</button></div>', (el, close) => {
    const lv = a.medida === 'nivel' ? mountLevel(el, a.nivel) : null;
    el.querySelector('[data-c]').onclick = close;
    $('#ugo').onclick = async () => {
      const body = { tipo: 'consumo', servicio: $('#us') ? $('#us').value : '' };
      if (lv) { body.nivel = lv(); if (!body.nivel) return toast('Elige cómo queda.', true); } else { body.cantidad = Number($('#uq').value); if (!(body.cantidad > 0)) return toast('Indica la cantidad.', true); }
      close(); const r = await invDo(a.id, body, 'Registrado');
      if (r && r.compraEstado === 'pendiente' && !a.compraEstado) toast('Registrado. Queda poco: añadido a la lista de compra.');
    };
  });
}
function warnSheet(a) {
  const maq = a.tipo === 'maquina';
  sheet(maq ? 'Avisar de un problema' : 'Se está acabando', '<p class="muted">' + esc(a.nombre) + (maq ? ' quedará marcada «En revisión» y dirección lo verá.' : ' pasará a la lista de compra y dirección lo verá.') + '</p><label class="f">' + (maq ? '¿Qué le pasa?' : 'Comentario (opcional)') + '</label><input class="in" id="wn" placeholder="' + (maq ? 'Por ejemplo: pierde presión' : 'Por ejemplo: queda para 2 servicios') + '"><div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn" id="wgo">Avisar</button></div>', (el, close) => {
    el.querySelector('[data-c]').onclick = close;
    $('#wgo').onclick = () => { const n = $('#wn').value; if (maq && !n.trim()) return toast('Cuenta brevemente qué le pasa.', true); close(); invDo(a.id, { tipo: 'aviso', nota: n }, 'Aviso enviado. Gracias.'); };
  });
}
function entradaSheet(a) {
  if (!a) return;
  sheet('Entrada · ' + a.nombre, (a.medida === 'nivel' ? '<label class="f" style="margin-top:0">¿Cómo queda?</label>' + levelPicker('lleno') + '<label class="f">Unidades compradas (opcional)</label><input class="in" id="eq" type="number" min="0" inputmode="numeric">' : '<label class="f" style="margin-top:0">Cantidad recibida (' + esc(a.unidad || 'uds') + ')</label><input class="in" id="eq" type="number" min="1" inputmode="numeric" value="1">') +
    '<label class="f">Importe total (€, opcional)</label><input class="in" id="ei" inputmode="decimal" placeholder="0,00"><p class="tiny muted" style="margin-top:6px">Si pones el importe, contará en los gastos del mes. La compra sale de la lista.</p>' +
    '<div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn green" id="ego">Registrar entrada</button></div>', (el, close) => {
    const lv = a.medida === 'nivel' ? mountLevel(el, 'lleno') : null;
    el.querySelector('[data-c]').onclick = close;
    $('#ego').onclick = () => { const body = { tipo: 'entrada', cantidad: Number($('#eq').value) || 0, importe: $('#ei').value }; if (lv) body.nivel = lv(); else if (!(body.cantidad > 0)) return toast('Indica la cantidad.', true); close(); invDo(a.id, body, 'Entrada registrada').then(r => { if (r && body.importe) loadInv(); }); };
  });
}
function ajusteSheet(a) {
  sheet('Ajustar stock · ' + a.nombre, (a.medida === 'nivel' ? '<label class="f" style="margin-top:0">Nivel real</label>' + levelPicker(a.nivel) : '<label class="f" style="margin-top:0">Cantidad real contada (' + esc(a.unidad || 'uds') + ')</label><input class="in" id="aq" type="number" min="0" inputmode="numeric" value="' + esc(a.cantidad) + '">') +
    '<label class="f">Motivo (opcional)</label><input class="in" id="an" placeholder="Recuento, rotura, pérdida…"><div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn" id="ago2">Guardar</button></div>', (el, close) => {
    const lv = a.medida === 'nivel' ? mountLevel(el, a.nivel) : null;
    el.querySelector('[data-c]').onclick = close;
    $('#ago2').onclick = () => { const body = { tipo: 'ajuste', nota: $('#an').value }; if (lv) { body.nivel = lv(); if (!body.nivel) return toast('Elige el nivel.', true); } else body.cantidad = Number($('#aq').value); close(); invDo(a.id, body, 'Stock ajustado'); };
  });
}
function compraSheet(a) {
  sheet('Lista de compra · ' + a.nombre, '<label class="f" style="margin-top:0">Prioridad</label><div class="chips" id="cpr">' + PRIOS.map(p => '<button type="button" data-p="' + p + '" class="' + (norm(a.compraPrioridad || 'Alta') === norm(p) ? 'on' : '') + '">' + p + '</button>').join('') + '</div>' +
    '<label class="f">Cantidad a comprar</label><input class="in" id="cq" value="' + esc(a.compraCantidad) + '" placeholder="Ej.: 2 garrafas de 5 L"><label class="f">Motivo</label><input class="in" id="cm" value="' + esc(a.compraMotivo) + '" placeholder="Ej.: para IFEMA">' +
    '<div class="actions">' + (a.compraEstado ? '<button class="btn ghost" id="cdel">Quitar</button>' : '<button class="btn ghost" data-c>Cancelar</button>') + '<button class="btn" id="cgo">Guardar</button></div>', (el, close) => {
    let p = a.compraPrioridad || 'Alta';
    $$('[data-p]', el).forEach(b => b.onclick = () => { p = b.dataset.p; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); });
    const c = el.querySelector('[data-c]'); if (c) c.onclick = close;
    const d = $('#cdel'); if (d) d.onclick = () => { close(); invDo(a.id, { tipo: 'quitar' }, 'Quitado de la compra'); };
    $('#cgo').onclick = () => { const body = { tipo: 'compra', prioridad: p, cantidadTxt: $('#cq').value, motivo: $('#cm').value }; close(); invDo(a.id, body, 'Añadido a la compra'); };
  });
}
function pickArt(cb) {
  sheet('¿Qué hay que comprar?', '<div class="search">' + icon('search', 's') + '<input class="in" id="pq" placeholder="Buscar en el almacén" autocomplete="off"></div><div class="list" id="pl" style="margin-top:6px;max-height:50vh;overflow:auto"></div><button class="btn ghost wide" style="margin-top:10px" id="pnew">' + icon('plus', 's') + 'Es algo nuevo: crear artículo</button>', (el, close) => {
    const draw = () => { const q = norm($('#pq').value); $('#pl').innerHTML = S.inv.articulos.filter(a => !q || norm(a.nombre + a.marca).indexOf(q) >= 0).slice(0, 40).map(a => '<div class="li" data-pk="' + esc(a.id) + '" style="cursor:pointer">' + invThumb(a) + '<b class="grow" style="font-size:14px">' + esc(a.nombre) + '</b>' + invChip(a) + '</div>').join(''); $$('[data-pk]', el).forEach(r => r.onclick = () => { close(); cb(invArt(r.dataset.pk)); }); };
    $('#pq').oninput = draw; draw();
    $('#pnew').onclick = () => { close(); editArt(null, true); };
  });
}
function editArt(a, toBuy) {
  const st = a ? Object.assign({}, a) : { tipo: 'producto', medida: 'nivel', nivel: '', cantidad: '', minimo: '', unidad: 'uds' };
  sheet(a ? 'Editar ficha' : 'Nuevo artículo', '<label class="f" style="margin-top:0">Nombre</label><input class="in" id="fn" value="' + esc(st.nombre || '') + '">' +
    '<label class="f">Tipo</label><div class="seg" id="ft">' + Object.keys(INV_TIPOS).map(t => '<button type="button" data-t="' + t + '" class="' + (st.tipo === t ? 'on' : '') + '">' + INV_TIPOS[t][0] + '</button>').join('') + '</div>' +
    '<div class="two"><div><label class="f">Marca</label><input class="in" id="fm" value="' + esc(st.marca || '') + '"></div><div><label class="f">Ubicación</label><input class="in" id="fu" value="' + esc(st.ubicacion || '') + '"></div></div>' +
    '<label class="f">Para qué se usa</label><input class="in" id="ff" value="' + esc(st.funcion || '') + '">' +
    '<label class="f">Cómo se controla</label><div class="seg" id="fmd"><button type="button" data-md="nivel" class="' + (st.medida === 'nivel' ? 'on' : '') + '">Por nivel</button><button type="button" data-md="cantidad" class="' + (st.medida !== 'nivel' ? 'on' : '') + '">Por cantidad</button></div>' +
    '<div id="fcant" ' + (st.medida === 'nivel' ? 'hidden' : '') + '><div class="two"><div><label class="f">Cantidad</label><input class="in" id="fq" type="number" min="0" value="' + esc(st.cantidad) + '"></div><div><label class="f">Unidad</label><input class="in" id="fun" value="' + esc(st.unidad || 'uds') + '"></div></div><label class="f">Mínimo (avisa al llegar aquí)</label><input class="in" id="fmin" type="number" min="0" value="' + esc(st.minimo) + '"></div>' +
    '<div id="fniv" ' + (st.medida === 'nivel' ? '' : 'hidden') + '><label class="f">Nivel actual</label>' + levelPicker(st.nivel) + '</div>' +
    '<div class="two"><div><label class="f">Reserva (unidades de más)</label><input class="in" id="frs" type="number" min="0" value="' + esc(st.reserva == null ? '' : st.reserva) + '" placeholder="0"></div><div><label class="f">Dónde está la reserva</label><input class="in" id="fru" value="' + esc(st.reservaUbi || '') + '" placeholder="Garaje · estantería"></div></div>' +
    '<label class="f">Precaución de uso</label><textarea class="in" id="fp" style="min-height:60px">' + esc(st.precaucion || '') + '</textarea>' +
    '<div class="two"><div><label class="f">Proveedor</label><input class="in" id="fpr" value="' + esc(st.proveedor || '') + '"></div><div><label class="f">Enlace de compra</label><input class="in" id="fe" value="' + esc(st.enlace || '') + '" placeholder="https://"></div></div>' +
    '<label class="f">Notas</label><input class="in" id="fno" value="' + esc(st.notas || '') + '">' +
    '<div class="actions">' + (a ? '<button class="btn danger" id="fdel">' + icon('trash', 's') + 'Dar de baja</button>' : '') + '<button class="btn" id="fsv">Guardar</button></div>', (el, close) => {
    $$('[data-t]', el).forEach(b => b.onclick = () => { st.tipo = b.dataset.t; $$('[data-t]', el).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-md]', el).forEach(b => b.onclick = () => { st.medida = b.dataset.md; $$('[data-md]', el).forEach(x => x.classList.toggle('on', x === b)); $('#fcant').hidden = st.medida === 'nivel'; $('#fniv').hidden = st.medida !== 'nivel'; });
    const lv = mountLevel(el, st.nivel);
    const save = async extra => {
      const body = Object.assign({ id: a ? a.id : '', nombre: $('#fn').value, tipo: st.tipo, marca: $('#fm').value, ubicacion: $('#fu').value, funcion: $('#ff').value, medida: st.medida, nivel: lv(), cantidad: $('#fq').value, unidad: $('#fun').value, minimo: $('#fmin').value, precaucion: $('#fp').value, reserva: $('#frs').value, reservaUbi: $('#fru').value, proveedor: $('#fpr').value, enlace: $('#fe').value, notas: $('#fno').value }, extra || {});
      if (!body.nombre.trim()) return toast('Indica el nombre.', true);
      let r; if (await command(async () => { r = await api('invSave', body); }, extra ? 'Dado de baja' : 'Guardado')) { close(); if (extra) S.inv.articulos = S.inv.articulos.filter(x => x.id !== r.id); else invReplace(r); render(); if (toBuy && r && !extra) compraSheet(r); }
    };
    $('#fsv').onclick = () => save();
    const del = $('#fdel'); if (del) del.onclick = async () => { if (await confirmSheet('Dar de baja', a.nombre + ' dejará de aparecer en el almacén. El historial se conserva.', 'Dar de baja', true)) save({ activo: false }); };
  });
}
async function artPhoto(a) {
  const files = await pickFiles(); if (!files.length) return;
  toast('Subiendo foto…');
  try {
    const data = await compress(files[0], 1400, 0.82), thumb = await compress(files[0], 300, 0.7);
    let r; if (await command(async () => { r = await api('invPhoto', { id: a.id, data: data, thumb: thumb }, 120000); }, 'Foto guardada')) { S.thumbs['inv:' + r.mini] = thumb; IDB.tput('inv:' + r.mini, thumb); invReplace(r); render(); }
  } catch (e) { toast(e.message, true); }
}
function editCarga(c) {
  sheet(c ? 'Editar lista de carga' : 'Nueva lista de carga', '<label class="f" style="margin-top:0">Nombre</label><input class="in" id="kn2" value="' + esc(c ? c.nombre : '') + '" placeholder="Ej.: Particular integral">' +
    '<label class="f">Llevar siempre (una cosa por línea)</label><textarea class="in" id="kb">' + esc(c ? (c.base || []).join('\n') : '') + '</textarea>' +
    '<label class="f">Según el trabajo</label><textarea class="in" id="ks" style="min-height:60px">' + esc(c ? (c.segun || []).join('\n') : '') + '</textarea>' +
    '<label class="f">No llevar por defecto</label><textarea class="in" id="kno" style="min-height:60px">' + esc(c ? (c.no || []).join('\n') : '') + '</textarea>' +
    '<div class="actions">' + (c ? '<button class="btn danger" id="kdel">' + icon('trash', 's') + 'Borrar</button>' : '') + '<button class="btn" id="ksv">Guardar</button></div>', (el, close) => {
    $('#ksv').onclick = async () => { if (await command(() => api('invCarga', { id: c ? c.id : '', nombre: $('#kn2').value, base: $('#kb').value, segun: $('#ks').value, no: $('#kno').value }), 'Lista guardada')) { close(); loadInv(true); } };
    const d = $('#kdel'); if (d) d.onclick = async () => { if (await confirmSheet('Borrar lista', 'Se borrará «' + c.nombre + '».', 'Borrar', true)) { if (await command(() => api('invCarga', { id: c.id, borrar: true }), 'Lista borrada')) { close(); loadInv(true); } } };
  });
}
function gastoSheet() {
  const cats = (S.inv && S.inv.categorias) || ['Otros'];
  sheet('Añadir gasto', '<label class="f" style="margin-top:0">Concepto</label><input class="in" id="gc" placeholder="Ej.: Gasolina, peaje, herramienta…"><div class="two"><div><label class="f">Importe (€)</label><input class="in" id="gi" inputmode="decimal" placeholder="0,00"></div><div><label class="f">Fecha</label><input class="in" id="gf" type="date" value="' + madridDay() + '"></div></div>' +
    '<label class="f">Categoría</label><div class="chips" id="gk">' + cats.map((c, i) => '<button type="button" data-k="' + esc(c) + '" class="' + (i === cats.length - 1 ? 'on' : '') + '">' + esc(c) + '</button>').join('') + '</div>' +
    '<label class="f">Nota (opcional)</label><input class="in" id="gn"><div class="actions"><button class="btn ghost" data-c>Cancelar</button><button class="btn green" id="ggo">Guardar</button></div>', (el, close) => {
    let k = cats[cats.length - 1];
    $$('[data-k]', el).forEach(b => b.onclick = () => { k = b.dataset.k; $$('[data-k]', el).forEach(x => x.classList.toggle('on', x === b)); });
    el.querySelector('[data-c]').onclick = close;
    $('#ggo').onclick = async () => { if (await command(() => api('invGasto', { concepto: $('#gc').value, importe: $('#gi').value, fecha: $('#gf').value, categoria: k, nota: $('#gn').value }), 'Gasto guardado')) { close(); loadInv(true); } };
  });
}

/* ============================ Portal del cliente ============================ */

const ETAPAS = ['Recibido', 'Limpieza', 'Calidad', 'Listo', 'Entregado'];
function etapaChip(s) {
  if (s.aviso && !s.cerrado) return '<span class="chip warn">Aviso</span>';
  const c = { Recibido: '', Limpieza: 'ok', Calidad: 'ok', Listo: 'info', Entregado: 'navy' }[s.etapa];
  return '<span class="chip ' + (c || '') + '">' + esc(s.etapa === 'Listo' ? 'Listo para entrega' : s.etapa) + '</span>';
}
function stepper(s, detail) {
  const k = ETAPAS.indexOf(s.etapa);
  const when = { 0: s.creado, 3: s.listo, 4: s.cerrado };
  return '<div class="steps' + (detail ? ' big' : '') + '">' + ETAPAS.map((e, i) =>
    (i ? '<span class="ln ' + (i <= k ? 'on' : '') + '"></span>' : '') + '<span class="st ' + (i < k || k === 4 ? 'on' : i === k ? 'now' : '') + '">' + (i < k || k === 4 ? icon('check', 's') : '') + '</span>').join('') + '</div>' +
    '<div class="steps-l">' + ETAPAS.map((e, i) => '<span class="' + (i === k ? 'cur' : '') + '">' + e + (detail && when[i] && i <= k ? '<small>' + esc(fTime(when[i])) + '</small>' : '') + '</span>').join('') + '</div>';
}
function clientCard(s) {
  const n = D.photos(s.id).filter(f => f.tipo !== 'Firma').length;
  return '<div class="card svc" data-act="go" data-to="servicio/' + esc(s.id) + '"><div class="row between"><div class="grow"><div class="plate ellipsis">' + esc(s.matricula || s.chasis) + '</div><div class="meta ellipsis">' + esc([s.marca, s.modelo].filter(Boolean).join(' ') || s.vehiculo || '') + (s.tipo ? ' · ' + esc(s.tipo) : '') + '</div></div>' + etapaChip(s) + '</div>' +
    (s.cerrado ? '' : stepper(s)) + '<div class="foot"><span>' + (s.cerrado ? 'Entregado ' + esc(fRel(s.cerrado)).replace(/^(Hoy|Ayer)/, m => m.toLowerCase()) : 'Recibido ' + esc(fRel(s.creado)).replace(/^(Hoy|Ayer)/, m => m.toLowerCase())) + '</span><span class="row" style="gap:4px">' + icon('image', 's') + n + ' fotos</span></div></div>';
}
function clientDetailHtml(ctx) {
  const s = ctx.s, photos = ctx.photos.filter(f => f.tipo !== 'Firma');
  const order = ['Antes', 'Después', 'Exterior', 'Interior', 'Detalle', 'Incidencia'];
  const groups = order.map(k => [k, photos.filter(f => f.tipo === k)]).filter(g => g[1].length);
  const hero = '<div class="hero"><div class="row between"><div class="grow"><div class="plate">' + esc(s.matricula || s.chasis) + '</div><div class="meta">' + esc([s.vehiculo, s.marca, s.modelo].filter(Boolean).join(' · ')) + (s.tipo ? ' · ' + esc(s.tipo) : '') + '</div></div><span class="chip">' + esc(s.etapa === 'Listo' ? 'Listo para entrega' : s.etapa) + '</span></div>' +
    rvStepper(s) +
    '<p class="meta" style="margin-top:10px">' + icon('shield', 's') + ' Protocolo de calidad: ' + s.progreso[0] + ' de ' + s.progreso[1] + ' controles completados</p></div>';
  const gal = '<div class="card"><div class="row between" style="margin-bottom:6px"><h2>Fotos</h2><span class="small muted">' + photos.length + '</span></div>' +
    (groups.length ? groups.map(g => '<p class="small muted" style="margin:10px 0 6px;font-weight:600">' + esc(g[0]) + '</p><div class="photos">' + g[1].map(f => photoTile(f, ctx.year)).join('') + '</div>').join('') : '<p class="muted small">' + (s.cerrado ? 'No hay fotos compartidas.' : 'Las fotos aparecerán aquí a medida que el equipo las suba.') + '</p>') + '</div>';
  const incs = ctx.incidents.length ? '<div class="card"><h2>Incidencias</h2>' + ctx.incidents.map(i => '<div class="inc ' + (i.resuelta ? 'res' : '') + '"><div class="row between"><b style="font-size:14px">' + esc(i.tipo) + '</b>' + (i.resuelta ? '<span class="chip ok">Resuelta</span>' : '<span class="chip warn">En revisión</span>') + '</div><p style="margin-top:3px">' + esc(i.texto) + '</p><p class="tiny muted" style="margin-top:3px">' + esc(fRel(i.fecha)) + '</p>' + (i.resuelta ? '<p class="small" style="margin-top:6px;color:var(--ok)">' + icon('check', 's') + ' ' + esc(i.resuelta.text) + '</p>' : '') + incAnswers(i) +
    (ctx.reply ? '<div class="row wrap" style="gap:6px;margin-top:8px">' + ['Lo sabía', 'Visto, gracias', 'Llamadme, por favor'].map(t => '<button class="btn sm soft" data-irq="' + esc(i.id) + '" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + (i.revisada ? '' : '<button class="btn sm green" data-irv="' + esc(i.id) + '">' + icon('check', 's') + 'Marcar revisada</button>') + '</div><div class="row" style="gap:6px;margin-top:6px"><input class="in grow" data-irt="' + esc(i.id) + '" placeholder="Escribe una respuesta"><button class="btn sm" data-irs="' + esc(i.id) + '">' + icon('send', 's') + '</button></div>' : '') + '</div>').join('') + '</div>' : '';
  const signCard = ctx.sign && !s.cerrado && s.etapa === 'Listo' ? '<div class="card" id="cdeliv" style="border:2px solid var(--green)"><h2>¡Tu vehículo está listo!</h2><p class="small muted" style="margin-top:4px">Revisa el resultado y firma el albarán desde aquí, o en el móvil de nuestro equipo al recogerlo.</p>' +
    '<label class="f">Nombre y apellidos</label><input class="in" id="cdn" autocomplete="name">' +
    '<label class="f">Resultado</label><div class="seg" id="cdc"><button type="button" class="on" data-cc="Conforme">Conforme</button><button type="button" data-cc="Con observaciones">Con observaciones</button></div>' +
    '<div id="cdo" hidden><label class="f">Observaciones</label><textarea class="in" id="cdot"></textarea></div>' +
    '<label class="f">Firma</label><canvas class="sig" id="cdsig" width="900" height="340"></canvas><div class="row between" style="margin-top:6px"><span class="tiny muted">Firma con el dedo dentro del recuadro</span><button class="btn sm soft" type="button" id="cdclr">Borrar</button></div>' +
    '<label class="check"><input type="checkbox" id="cda"> He revisado el servicio y recibo el vehículo en las condiciones indicadas.</label>' +
    '<button class="btn green wide" id="cdgo">' + icon('sign') + 'Firmar albarán</button></div>' : '';
  const r = s.recibo;
  const sig = r && ctx.photos.find(f => f.id === r.firma);
  const rec = r ? '<div class="card"><div class="row between"><h2>Albarán de entrega</h2><span class="chip info">' + esc(r.numero) + '</span></div><dl class="kv" style="margin-top:10px"><dt>Recibido por</dt><dd>' + esc(r.signer) + '</dd><dt>Resultado</dt><dd>' + esc(r.conformity) + '</dd>' + (r.observations ? '<dt>Observaciones</dt><dd>' + esc(r.observations) + '</dd>' : '') + '<dt>Fecha</dt><dd>' + esc(fDate(r.at, true)) + '</dd></dl>' +
    (sig ? '<div class="photos" style="margin-top:10px;grid-template-columns:160px">' + photoTile(sig, ctx.year).replace('class="ph"', 'class="ph" style="aspect-ratio:2.6;background:#fff;border:1px solid var(--line)"') + '</div>' : '') + '</div>' : '';
  const info = '<div class="card"><h2>Datos del servicio</h2><dl class="kv" style="margin-top:10px"><dt>Matrícula</dt><dd>' + esc(s.matricula || '—') + '</dd>' + (s.chasis ? '<dt>Chasis</dt><dd>' + esc(s.chasis) + '</dd>' : '') + '<dt>Servicio</dt><dd>' + esc(s.tipo) + '</dd><dt>Recibido</dt><dd>' + esc(fDate(s.creado, true)) + '</dd>' + (s.cerrado ? '<dt>Entregado</dt><dd>' + esc(fDate(s.cerrado, true)) + '</dd>' : '') + '</dl></div>';
  const chat = ctx.chat || (s.chat || []).length ? chatCard(s.chat, 'cliente', !!ctx.chat && !s.cerrado) : '';
  return hero + '<div class="detail" style="margin-top:12px"><div class="col">' + signCard + chat + gal + incs + '</div><div class="col">' + rec + info + '</div></div>';
}
function incAnswers(i) {
  return (i.respuestas || []).map(r => '<p class="small" style="margin-top:5px;background:var(--bg);border-radius:8px;padding:5px 9px">' + icon('chat', 's') + ' <b>' + esc(r.de) + ':</b> ' + esc(r.texto) + ' <span class="tiny muted">' + esc(fRel(r.at)) + '</span></p>').join('') + (i.revisada ? '<p class="tiny" style="margin-top:4px;color:var(--ok)">' + icon('check', 's') + ' Revisada por el cliente</p>' : '');
}
function mountClientDetail(el, ctx) {
  animRv();
  loadThumbs(el);
  if (ctx.reply) {
    const go = async (id, texto, revisada) => { if (!texto && !revisada) return; if (await command(() => ctx.reply(id, texto, revisada), 'Respuesta enviada')) ctx.after && ctx.after(); };
    $$('[data-irq]', el).forEach(b => b.onclick = () => go(b.dataset.irq, b.dataset.t, false));
    $$('[data-irv]', el).forEach(b => b.onclick = () => go(b.dataset.irv, '', true));
    $$('[data-irs]', el).forEach(b => b.onclick = () => { const i = $('[data-irt="' + b.dataset.irs + '"]', el); go(b.dataset.irs, i.value.trim(), false); });
  }
  const cd = $('#cdeliv', el);
  if (cd && ctx.sign) {
    const pad = sigPad($('#cdsig', cd));
    let conf = 'Conforme';
    $('#cdclr', cd).onclick = () => pad.clear();
    $$('[data-cc]', cd).forEach(b => b.onclick = () => { conf = b.dataset.cc; $$('[data-cc]', cd).forEach(x => x.classList.toggle('on', x === b)); $('#cdo', cd).hidden = conf === 'Conforme'; });
    $('#cdgo', cd).onclick = async () => {
      const r = { signer: $('#cdn', cd).value.trim(), role: 'Cliente', conformity: conf, observations: $('#cdot', cd).value.trim(), accepted: $('#cda', cd).checked, signature: pad.data() };
      if (!r.signer) return toast('Escribe tu nombre.', true);
      if (!pad.signed()) return toast('Falta tu firma.', true);
      if (!r.accepted) return toast('Marca la casilla de conformidad.', true);
      if (await command(() => ctx.sign(r), '¡Albarán firmado! Gracias')) ctx.after && ctx.after();
    };
  }
  el.addEventListener('click', e => { const ph = e.target.closest('[data-photo]'); if (ph) viewPhoto(ph.dataset.photo, ph.dataset.year, ctx); });
  const cl = $('#chatList', el); if (cl) cl.scrollTop = cl.scrollHeight;
  if (ctx.chat) {
    const inp = $('#chatIn', el), send = async () => { const v = inp.value.trim(); if (!v) return inp.focus(); const b = $('[data-chatsend]', el); b.disabled = true; try { await ctx.chat(v); inp.value = ''; ctx.after && ctx.after(); } catch (e) { toast(e.message, true); } b.disabled = false; };
    $$('[data-chatq]', el).forEach(b => b.onclick = () => { inp.value = b.dataset.chatq; inp.focus(); });
    const sb = $('[data-chatsend]', el); if (sb) sb.onclick = send;
    if (inp) inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
  }
}

const CVIEWS = {};
CVIEWS.inicio = function () {
  const m = me(), c = D.clients()[0] || { nombre: '' };
  const list = D.services();
  const open = list.filter(s => !s.cerrado).sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado));
  const month = madridDay().slice(0, 7);
  const done = list.filter(s => s.cerrado).sort((a, b) => Date.parse(b.cerrado) - Date.parse(a.cerrado));
  const html = '<div style="margin:2px 2px 12px"><h1>' + greet() + ', ' + esc(m.nombre.split(' ')[0]) + '</h1><p class="muted small">' + esc(c.nombre) + ' · portal de cliente</p></div>' +
    '<div class="banner" style="background:var(--ok-bg);color:var(--ok);margin-bottom:10px">' + icon('lock') + '<span class="grow">Acceso privado. Solo ves los vehículos de ' + esc(c.nombre) + '.</span></div>' +
    '<div class="kpis kpis3"><div class="kpi"><small>En proceso</small><b>' + open.filter(s => s.etapa !== 'Listo').length + '</b></div><div class="kpi"><small>Listos</small><b style="color:var(--green)">' + open.filter(s => s.etapa === 'Listo').length + '</b></div><div class="kpi"><small>Entregados este mes</small><b>' + done.filter(s => madridDay(s.cerrado).slice(0, 7) === month).length + '</b></div></div>' +
    '<div class="sec"><h2>En proceso</h2></div>' + (open.length ? '<div class="cols">' + open.map(clientCard).join('') + '</div>' : empty('rv', 'Ahora mismo no hay vehículos en proceso', 'Cuando dejemos un vehículo en limpieza lo verás aquí en tiempo real.')) +
    (me().permiso !== 'ver' ? '<a class="btn green wide" style="margin-top:12px" href="#/pedir">' + icon('plus', 's') + 'Pedir servicio</a>' : '') +
    (done.length ? '<div class="sec"><h2>Entregados recientemente</h2><a class="link" href="#/buscar">Historial</a></div><div class="cols">' + done.slice(0, 8).map(clientCard).join('') + '</div>' : '');
  return { title: 'Mis vehículos', html: html };
};
CVIEWS.servicio = function (r) {
  const s = D.service(r.id);
  if (!s) return { title: 'Vehículo', back: true, html: empty('rv', 'Vehículo no disponible', 'Búscalo en el historial.') };
  const ctx = { s: s, photos: D.photos(s.id), incidents: D.incidents(s.id) };
  if (me().permiso !== 'ver') { ctx.reply = (id, texto, revisada) => api('cliIncReply', { servicio: s.id, incidencia: id, texto: texto, revisada: revisada }); ctx.sign = r => api('cliSign', { servicio: s.id, receipt: Object.assign(r, { role: 'Responsable de empresa' }) }, 90000); ctx.after = async () => { await sync(true); render(); }; }
  if (!s.cerrado && Array.isArray(s.chat)) { ctx.chat = texto => api('cliSvcChat', { servicio: s.id, texto: texto }); if (!ctx.after) ctx.after = async () => { await sync(true); render(); }; }
  return { title: s.matricula || s.chasis, back: true, html: clientDetailHtml(ctx), mount: el => mountClientDetail(el, ctx) };
};
CVIEWS.historico = function (r) {
  const a = S.archived && S.archived.service.id === r.id ? S.archived : null;
  if (!a) return { title: 'Historial', back: true, html: '<div class="card empty">Cargando…</div>', mount: async () => { try { S.archived = await api('archivedService', { id: r.id, year: r.sub }); render(); } catch (e) { $('#main').innerHTML = empty('history', 'No se ha podido abrir', e.message); } } };
  const ctx = { s: a.service, photos: a.photos, incidents: a.incidents, year: r.sub };
  return { title: a.service.matricula || a.service.chasis, back: true, html: clientDetailHtml(ctx), mount: el => mountClientDetail(el, ctx) };
};
CVIEWS.avisos = function () {
  const list = D.incidents().slice().sort((a, b) => (!!a.resuelta - !!b.resuelta) || Date.parse(b.fecha) - Date.parse(a.fecha));
  const html = list.length ? '<div class="cols">' + list.map(i => { const s = D.service(i.servicio) || {}; return '<div class="card svc" data-act="go" data-to="servicio/' + esc(i.servicio) + '"><div class="row between"><div class="grow"><div class="plate">' + esc(s.matricula || s.chasis || '') + '</div><div class="meta">' + esc(fRel(i.fecha)) + '</div></div>' + (i.resuelta ? '<span class="chip ok">Resuelta</span>' : '<span class="chip warn">En revisión</span>') + '</div><p style="margin-top:8px"><b>' + esc(i.tipo) + '.</b> ' + esc(i.texto) + '</p>' + (i.resuelta ? '<p class="small" style="margin-top:6px;color:var(--ok)">' + esc(i.resuelta.text) + '</p>' : '') + '</div>'; }).join('') + '</div>'
    : empty('check', 'Sin avisos', 'Si durante un servicio detectamos algo en tu vehículo, te lo contaremos aquí con fotos.');
  return { title: 'Avisos', html: html };
};
CVIEWS.albaranes = function () {
  const resp = me().permiso === 'responsable';
  const tar = resp ? ((D.clients()[0] || {}).tarifa || {}) : {};
  const tarHtml = resp && Object.keys(tar).length ? '<div class="sec" style="margin-top:0"><h2>Vuestra tarifa</h2></div><div class="card list" style="padding:2px 14px">' + Object.keys(tar).map(k => '<div class="li" style="display:flex"><div class="grow">' + esc(k) + '</div><b>' + money(tar[k]) + '</b></div>').join('') + '<p class="tiny muted" style="padding:6px 0">Precio por vehículo sin IVA, según vuestro acuerdo. Los extras se presupuestan aparte.</p></div>' : '';
  return { title: resp ? 'Documentos' : 'Albaranes', html: tarHtml + (resp ? '<div class="sec"' + (tarHtml ? '' : ' style="margin-top:0"') + '><h2>Facturas</h2></div><div id="flist"><div class="card empty">Cargando…</div></div><div class="sec"><h2>Albaranes</h2></div>' : '') + '<p class="small muted" style="margin:0 2px 10px">Cada albarán reúne los vehículos entregados en un periodo, con la firma de cada entrega. ' + (me().permiso === 'ver' ? 'Tu usuario es de consulta: la conformidad la da tu responsable.' : 'Revísalo y da tu conformidad.') + '</p><div id="alist"><div class="card empty">Cargando…</div></div>', mount: async () => {
    loadReceipts($('#alist'), false);
    if (!resp) return;
    try {
      const l = await api('cliFacturas', {});
      $('#flist').innerHTML = l.length ? '<div class="card list" style="padding:2px 14px">' + l.map(f => '<div class="li"><div class="grow"><b>Factura ' + esc(f.numero) + '</b><div class="small muted">' + esc(fDate(f.fecha + 'T12:00:00Z')) + ' · ' + money(f.total) + (f.vence ? ' · vence ' + esc(fDate(f.vence + 'T12:00:00Z')) : '') + '</div></div><span class="chip ' + (/Pagad|Cobrad/.test(f.estado) ? 'ok' : 'warn') + '">' + esc(f.estado) + '</span><button class="iconbtn" data-fpdf="' + esc(f.id) + '" aria-label="Descargar">' + icon('download', 's') + '</button></div>').join('') + '</div>' : '<div class="card empty">Aún no hay facturas.</div>';
      $$('[data-fpdf]').forEach(b => b.onclick = async () => { toast('Preparando PDF…'); try { const x = await api('cliFile', { id: b.dataset.fpdf }, 90000); dlData(x.name, x.data); } catch (e) { toast(e.message, true); } });
    } catch (e) { $('#flist').innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }
  } };
};
function dlData(name, data) { const a = document.createElement('a'); a.href = data; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
CVIEWS.pedir = function () {
  if (me().permiso === 'ver') return CVIEWS.inicio();
  return { title: 'Pedir servicio', back: true, html: '<div class="card"><p class="small muted">Se aplica la tarifa pactada con vuestra empresa. Te confirmamos el día por correo.</p>' +
    '<label class="f">Matrículas (una por línea)</label><textarea class="in" id="pv" placeholder="1234 ABC&#10;5678 DEF"></textarea>' +
    '<label class="f">Tipo de limpieza</label><select class="in" id="pt">' + ['Limpieza de alquiler', 'Preparación de entrega', 'Exposición', 'Limpieza profunda', 'Exterior', 'Otro'].map(x => '<option>' + x + '</option>').join('') + '</select>' +
    '<label class="f">Fecha deseada</label><input class="in" type="date" id="pdd">' +
    '<label class="f">Notas</label><textarea class="in" id="pn"></textarea>' +
    '<div class="actions"><button class="btn green" id="pgo">' + icon('send', 's') + 'Enviar pedido</button></div></div>', mount: el => {
    $('#pgo', el).onclick = async () => { let r; if (await command(async () => { r = await api('cliPedir', { vehiculos: $('#pv', el).value, tipo: $('#pt', el).value, dia: $('#pdd', el).value, notas: $('#pn', el).value }); }, '')) { toast('Pedido ' + r.numero + ' enviado. Te confirmamos el día.'); go('inicio'); } };
  } };
};
CVIEWS.buscar = function () { return VIEWS.buscar(); };
CVIEWS.cuenta = function () {
  const v = VIEWS.ajustes();
  const c = D.clients()[0] || {};
  v.title = 'Mi cuenta'; v.back = false;
  v.html = '<div class="card row" style="gap:12px"><span class="av lg" style="width:44px;height:44px;font-size:15px">' + esc(initials(me().nombre)) + '</span><div class="grow"><b>' + esc(me().nombre) + '</b><div class="small muted">' + esc(c.nombre || '') + ' · portal de cliente</div></div></div>' + v.html +
    '<p class="tiny muted" style="text-align:center;margin-top:16px">' + icon('lock', 's') + ' Tus datos están protegidos. Efecto Mariposa · v' + VERSION + '</p>';
  return v;
};

/* ============================ Enlace público (particulares) ============================ */

async function renderPublic(token) {
  S.publicToken = token;
  document.body.style.background = 'var(--bg)';
  const frame = inner => '<header class="topbar" style="position:sticky"><img class="logo" src="icons/logo-header.png" alt="" style="display:block"><div class="title"><b>Efecto Mariposa</b><small>Seguimiento de tu vehículo</small></div></header><main style="padding-bottom:30px">' + inner + '</main>';
  ROOT.innerHTML = frame('<div class="card empty" style="margin-top:20px">Cargando el seguimiento…</div>');
  const load = async first => {
    try {
      const d = await api('public', { t: token });
      S.data = { photos: d.photos, incidents: d.incidents, services: [d.service], clients: [d.client], times: [], team: [] };
      const ctx = { s: d.service, photos: d.photos, incidents: d.incidents, chat: Array.isArray(d.service.chat) ? texto => api('pSvcChat', { t: token, texto: texto }) : null, reply: (id, texto, revisada) => api('pIncReply', { t: token, incidencia: id, texto: texto, revisada: revisada }), sign: r => api('pSign', { t: token, receipt: r }, 90000), after: () => load() };
      ROOT.innerHTML = frame('<div class="banner" style="background:var(--ok-bg);color:var(--ok);margin-bottom:10px">' + icon('lock') + '<span class="grow">Enlace privado para ' + esc(d.client.nombre) + '. No lo compartas.</span></div>' + clientDetailHtml(ctx) +
        '<p class="tiny muted" style="text-align:center;margin-top:16px">' + (d.expires ? 'Este enlace estará disponible hasta el ' + esc(fDate(d.expires)) + '.' : 'Se actualiza solo mientras trabajamos en tu vehículo.') + '<br>Efecto Mariposa Clean · limpieza de autocaravanas y campers</p>');
      mountClientDetail($('main'), ctx);
      if (!d.service.cerrado) setTimeout(() => { if (document.visibilityState === 'visible' && !$('.viewer')) load(); else setTimeout(load, 60000); }, 60000);
    } catch (e) {
      if (first) ROOT.innerHTML = frame(empty(e.net ? 'wifioff' : 'lock', e.net ? 'Sin conexión' : 'Enlace no disponible', e.net ? 'Comprueba tu conexión y vuelve a abrir el enlace.' : e.message));
    }
  };
  await load(true);
}

/* ============================ Repaso de almacén (fotos y ubicaciones) ============================ */
function googleImg(a) { return 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent([a.marca, a.nombre].filter(Boolean).join(' ')); }
async function galleryPhoto(a) {
  const files = await pickFiles(); if (!files.length) return null;
  toast('Subiendo foto…');
  try {
    const data = await compress(files[0], 1400, 0.82), thumb = await compress(files[0], 300, 0.7);
    let r; if (await command(async () => { r = await api('invPhoto', { id: a.id, data: data, thumb: thumb }, 120000); }, 'Foto guardada')) { S.thumbs['inv:' + r.mini] = thumb; IDB.tput('inv:' + r.mini, thumb); invReplace(r); return r; }
  } catch (e) { toast(e.message, true); }
  return null;
}
function repState() { return LS.get('repaso', { ok: {}, no: {}, nuevos: [] }); }
function repSave(st) { LS.set('repaso', st); }
function repUbi(a) { return String(a.ubicacion || '').trim() || 'Sin ubicación'; }
function pickCamera() {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.onchange = () => res(Array.from(inp.files || []));
    inp.click();
  });
}
async function repPhoto(a) {
  const files = await pickCamera(); if (!files.length) return null;
  toast('Subiendo foto…');
  try {
    const data = await compress(files[0], 1400, 0.82), thumb = await compress(files[0], 300, 0.7);
    let r; if (await command(async () => { r = await api('invPhoto', { id: a.id, data: data, thumb: thumb }, 120000); }, 'Foto guardada')) { S.thumbs['inv:' + r.mini] = thumb; IDB.tput('inv:' + r.mini, thumb); invReplace(r); return r; }
  } catch (e) { toast(e.message, true); }
  return null;
}
VIEWS.repaso = function (r) {
  if (!isAdmin()) return VIEWS.almacen();
  if (!S.inv) return { title: 'Repaso de almacén', back: true, html: '<div class="card empty">Cargando el almacén…</div>', mount: () => loadInv(true) };
  const st = repState(), arts = S.inv.articulos;
  const ubis = {}; arts.forEach(a => { (ubis[repUbi(a)] = ubis[repUbi(a)] || []).push(a); });
  const conFoto = arts.filter(a => a.foto).length, revis = arts.filter(a => st.ok[a.id] || st.no[a.id]).length;
  const sel = r.id ? decodeURIComponent(r.id) : '';
  if (!sel) {
    const names = Object.keys(ubis).sort((a, b) => (a === 'Sin ubicación') - (b === 'Sin ubicación') || a.localeCompare(b, 'es'));
    const noEsta = arts.filter(a => st.no[a.id]);
    const nuevos = (st.nuevos || []).map(invArt).filter(Boolean);
    const html = '<div class="card"><div class="row between"><h2>Tu progreso</h2><span class="small muted">' + revis + ' de ' + arts.length + ' revisados</span></div>' +
      '<div class="progress" style="margin-top:10px"><i style="width:' + Math.round(100 * revis / Math.max(1, arts.length)) + '%"></i></div>' +
      '<p class="small muted" style="margin-top:8px">' + conFoto + ' con foto · ' + noEsta.length + ' no encontrados · ' + nuevos.length + ' añadidos</p>' +
      '<p class="small" style="margin-top:8px">Elige un sitio y ve artículo por artículo: foto, nivel y siguiente.</p></div>' +
      '<div class="card list" style="padding:2px 14px">' + names.map(n => { const l = ubis[n], f = l.filter(a => a.foto).length, d = l.filter(a => st.ok[a.id] || st.no[a.id]).length; return '<a class="li row-l" href="#/repaso/' + encodeURIComponent(n) + '">' + icon(n === 'Sin ubicación' ? 'alert' : 'pin', 's') + '<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(n) + '</b><div class="small muted">' + l.length + ' artículos · ' + f + ' con foto</div></div>' + (d === l.length ? '<span class="chip ok">Hecho</span>' : '<span class="chip">' + d + '/' + l.length + '</span>') + '</a>'; }).join('') + '</div>' +
      '<div class="two" style="margin-top:12px"><button class="btn green" id="rnew">' + icon('plus') + 'Añadir lo que falta</button><button class="btn ghost" id="rubi">' + icon('pin') + 'Unificar sitios</button></div>' +
      (noEsta.length ? '<div class="sec"><h2>No encontrados · ' + noEsta.length + '</h2></div><div class="card list" style="padding:2px 14px">' + noEsta.map(a => '<div class="li irow" data-art="' + esc(a.id) + '">' + invThumb(a) + '<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:14px">' + esc(a.nombre) + '</b><div class="small muted">Debería estar en: ' + esc(repUbi(a)) + '</div></div></div>').join('') + '</div><p class="tiny muted" style="margin-top:6px">Tócalo para cambiarle la ubicación o darlo de baja si ya no lo tienes.</p>' : '') +
      (nuevos.length ? '<div class="sec"><h2>Añadidos en el repaso · ' + nuevos.length + '</h2></div><div class="card list" style="padding:2px 14px">' + nuevos.map(a => '<div class="li irow" data-art="' + esc(a.id) + '">' + invThumb(a) + '<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:14px">' + esc(a.nombre) + '</b><div class="small muted">' + esc(repUbi(a)) + '</div></div></div>').join('') + '</div>' : '') +
      (revis ? '<button class="btn ghost wide" style="margin-top:14px" id="rreset">Empezar un repaso nuevo</button>' : '');
    return { title: 'Repaso de almacén', back: true, html: html, mount: el => {
      loadInvThumbs(el);
      $('#rnew', el).onclick = () => repNew('');
      $('#rubi', el).onclick = ubiSheet;
      $$('[data-art]', el).forEach(x => x.onclick = () => editArt(invArt(x.dataset.art)));
      const rs = $('#rreset', el); if (rs) rs.onclick = async () => { if (await confirmSheet('Empezar de nuevo', 'Se borran las marcas de revisado. Las fotos y los datos se quedan.', 'Empezar')) { repSave({ ok: {}, no: {}, nuevos: [] }); render(); } };
    } };
  }
  const list = (ubis[sel] || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const pend = list.filter(a => !st.ok[a.id] && !st.no[a.id]);
  const cur = invArt(S.ui.repCur) && list.some(a => a.id === S.ui.repCur) ? invArt(S.ui.repCur) : pend[0];
  const done = list.length - pend.length;
  const allUbis = Array.from(new Set(arts.map(a => String(a.ubicacion || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
  let html = '<div class="row between"><b>' + esc(sel) + '</b><span class="small muted">' + done + ' de ' + list.length + '</span></div><div class="progress" style="margin:8px 0 12px"><i style="width:' + Math.round(100 * done / Math.max(1, list.length)) + '%"></i></div>';
  if (cur) {
    const lvl = cur.medida === 'nivel';
    html += '<div class="card rep-card"><div class="rep-ph" data-ph>' + invThumb(cur, true) + '<button class="btn ' + (cur.foto ? 'soft' : 'green') + '" id="rph">' + icon('camera') + (cur.foto ? 'Repetir foto' : 'Hacer foto') + '</button></div>' +
      '<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm ghost grow" id="rgal">' + icon('upload', 's') + 'Desde la galería</button><a class="btn sm ghost grow" target="_blank" rel="noopener" href="' + googleImg(cur) + '">' + icon('search', 's') + 'Buscar en Google</a></div>' +
      '<h2 style="margin-top:12px;font-size:17px">' + esc(cur.nombre) + '</h2><p class="small muted">' + esc([(INV_TIPOS[cur.tipo] || [''])[0], cur.marca, cur.funcion].filter(Boolean).join(' · ')) + '</p>' +
      '<label class="f">¿Dónde está guardado?</label><input class="in" id="rub" list="rubl" value="' + esc(cur.ubicacion || '') + '" placeholder="Cajón 3, Estante A…"><datalist id="rubl">' + allUbis.map(u => '<option value="' + esc(u) + '">').join('') + '</datalist>' +
      (cur.tipo === 'maquina' ? '' : lvl ? '<label class="f">¿Cuánto queda?</label>' + levelPicker(cur.nivel) : '<label class="f">¿Cuántos hay? (' + esc(cur.unidad || 'uds') + ')</label><input class="in" id="rq" type="number" min="0" inputmode="numeric" value="' + esc(cur.cantidad) + '">') +
      '<details class="rep-res" ' + (Number(cur.reserva) || cur.reservaUbi ? 'open' : '') + '><summary>¿Hay más unidades guardadas en otro sitio?</summary><p class="tiny muted">Por ejemplo: vienen 4 cepillos, 1 va en el cajón y 3 se quedan en el almacén.</p><div class="two"><div><label class="f">Unidades de reserva</label><input class="in" id="rrs" type="number" min="0" value="' + esc(cur.reserva == null ? '' : cur.reserva) + '" placeholder="0"></div><div><label class="f">Dónde</label><input class="in" id="rru" list="rubl" value="' + esc(cur.reservaUbi || '') + '" placeholder="Garaje"></div></div></details>' +
      '<div class="two" style="margin-top:14px"><button class="btn ghost" id="rno">' + icon('x', 's') + 'No está aquí</button><button class="btn green" id="rok">' + icon('check', 's') + 'Está · Siguiente</button></div></div>';
  } else {
    html += '<div class="card empty">' + icon('check', 'l') + '<h2>' + esc(sel) + ' revisado</h2><p class="small muted">Todo comprobado. Si has visto algo que no está en la lista, añádelo ahora.</p></div>';
  }
  html += '<button class="btn soft wide" style="margin-top:10px" id="rnew">' + icon('search', 's') + 'Buscar o añadir algo que está aquí</button>' +
    '<div class="sec"><h2>En este sitio</h2></div><div class="card list" style="padding:2px 14px">' + list.map(a => '<div class="li irow" data-go="' + esc(a.id) + '" style="' + (cur && a.id === cur.id ? 'background:var(--bg);margin:0 -14px;padding-left:14px;padding-right:14px' : '') + '">' + invThumb(a) + '<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:14px">' + esc(a.nombre) + '</b><div class="small muted">' + (a.foto ? 'Con foto' : 'Sin foto') + '</div></div>' + (st.ok[a.id] ? '<span class="chip ok">Está</span>' : st.no[a.id] ? '<span class="chip bad">No está</span>' : '<span class="chip">Pendiente</span>') + '</div>').join('') + '</div>' +
    '<a class="btn ghost wide" style="margin-top:12px" href="#/repaso">' + icon('back', 's') + 'Elegir otro sitio</a>';
  return { title: 'Repaso de almacén', back: true, html: html, mount: el => {
    loadInvThumbs(el);
    $('#rnew', el).onclick = () => repNew(sel === 'Sin ubicación' ? '' : sel);
    $$('[data-go]', el).forEach(x => x.onclick = () => { S.ui.repCur = x.dataset.go; render(); window.scrollTo(0, 0); });
    if (!cur) return;
    const getLv = cur.medida === 'nivel' && cur.tipo !== 'maquina' ? mountLevel(el, cur.nivel) : null;
    $('#rph', el).onclick = async () => { const r = await repPhoto(cur); if (r) render(); };
    $('#rgal', el).onclick = async () => { const r = await galleryPhoto(cur); if (r) render(); };
    const next = () => { S.ui.repCur = ''; render(); window.scrollTo(0, 0); };
    $('#rno', el).onclick = () => { const s = repState(); s.no[cur.id] = 1; delete s.ok[cur.id]; repSave(s); next(); };
    $('#rok', el).onclick = async () => {
      const ub = $('#rub', el).value.trim(), lv = getLv ? getLv() : cur.nivel, q = $('#rq', el) ? $('#rq', el).value : cur.cantidad;
      const rs = $('#rrs', el).value, ru = $('#rru', el).value.trim();
      const changed = ub !== String(cur.ubicacion || '').trim() || (getLv && lv !== cur.nivel) || (!getLv && cur.tipo !== 'maquina' && String(q) !== String(cur.cantidad)) || String(rs) !== String(cur.reserva == null ? '' : cur.reserva) || ru !== String(cur.reservaUbi || '');
      if (changed) {
        let r; if (!(await command(async () => { r = await api('invSave', Object.assign({}, cur, { ubicacion: ub, nivel: lv, cantidad: q, reserva: rs, reservaUbi: ru })); }))) return;
        invReplace(r);
      }
      if (!cur.foto) toast('Guardado sin foto. Puedes hacerla luego.');
      const s = repState(); s.ok[cur.id] = 1; delete s.no[cur.id]; repSave(s);
      if (changed && ub !== sel && sel !== 'Sin ubicación') toast('Movido a ' + ub);
      next();
    };
  } };
};
function ubiSheet() {
  const c = invUbis(), names = Object.keys(c).sort((a, b) => a.localeCompare(b, 'es'));
  sheet('Unificar sitios', '<p class="small muted">Hay ' + names.length + ' sitios distintos. Si dos son el mismo con otro nombre, elige con cuál se une: todo lo de uno pasa al otro.</p><div class="list" style="margin-top:8px">' +
    names.map(n => '<div class="li" style="padding:8px 0"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:14px">' + esc(n) + '</b><div class="tiny muted">' + c[n] + ' artículo' + (c[n] === 1 ? '' : 's') + '</div></div><select class="in sm-sel" data-ub="' + esc(n) + '" style="max-width:46%"><option value="">Unir con…</option>' + names.filter(x => x !== n).map(x => '<option>' + esc(x) + '</option>').join('') + '</select></div>').join('') + '</div>', (el, close) => {
    $$('[data-ub]', el).forEach(sel => sel.onchange = async () => {
      const from = sel.dataset.ub, to = sel.value; if (!to) return;
      if (!(await confirmSheet('Unir sitios', 'Todo lo de «' + from + '» pasará a «' + to + '».', 'Unir'))) { sel.value = ''; return; }
      let r; if (await command(async () => { r = await api('invUbiMerge', { from: from, to: to }); }, 'Unidos')) { close(); await loadInv(true); ubiSheet(); }
    });
  });
}
function repNew(ubi) {
  let file = null;
  sheet('Añadir lo que falta', '<button class="btn soft wide" id="nph">' + icon('camera') + 'Hacer foto</button><div id="nprev" style="margin-top:8px"></div>' +
    '<label class="f">Nombre</label><input class="in" id="nn" placeholder="Escoba pequeña" autocomplete="off"><div id="nmatch"></div>' +
    '<label class="f">Tipo</label><div class="seg" id="ntp">' + Object.keys(INV_TIPOS).map((t, i) => '<button type="button" data-t="' + t + '" class="' + (t === 'producto' ? 'on' : '') + '">' + INV_TIPOS[t][0] + '</button>').join('') + '</div>' +
    '<div class="two"><div><label class="f">Marca</label><input class="in" id="nm"></div><div><label class="f">Ubicación</label><input class="in" id="nu" value="' + esc(ubi) + '"></div></div>' +
    '<label class="f">¿Cuánto queda?</label>' + levelPicker('lleno') +
    '<div class="actions"><button class="btn green" id="nsv">Guardar</button></div>', (el, close) => {
    let tipo = 'producto';
    $$('[data-t]', el).forEach(b => b.onclick = () => { tipo = b.dataset.t; $$('[data-t]', el).forEach(x => x.classList.toggle('on', x === b)); });
    const lv = mountLevel(el, 'lleno');
    const nn = $('#nn', el);
    nn.oninput = () => {
      const q = norm(nn.value), words = q.split(/\s+/).filter(w => w.length > 2);
      const m = q.length < 3 ? [] : S.inv.articulos.filter(a => { const t = norm(a.nombre + ' ' + a.marca + ' ' + a.funcion + ' ' + a.notas); return words.some(w => t.indexOf(w.slice(0, Math.max(4, w.length - 2))) >= 0); }).slice(0, 5);
      $('#nmatch', el).innerHTML = m.length ? '<div class="rep-match"><p class="tiny" style="font-weight:650;color:var(--warn)">¿Es alguno de estos? Ya están en el almacén:</p>' + m.map(a => '<div class="li" style="padding:6px 0">' + invThumb(a) + '<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:13.5px">' + esc(a.nombre) + '</b><div class="tiny muted">Ahora en: ' + esc(repUbi(a)) + '</div></div><button type="button" class="btn sm green" data-here="' + esc(a.id) + '">Es este</button></div>').join('') + '</div>' : '';
      loadInvThumbs($('#nmatch', el));
      $$('[data-here]', el).forEach(b => b.onclick = async () => {
        const a = invArt(b.dataset.here), dest = $('#nu', el).value.trim();
        let r; if (dest && dest !== String(a.ubicacion || '').trim()) { if (!(await command(async () => { r = await api('invSave', Object.assign({}, a, { ubicacion: dest })); }, 'Movido a ' + dest))) return; invReplace(r); }
        const s2 = repState(); s2.ok[a.id] = 1; delete s2.no[a.id]; repSave(s2);
        close(); S.ui.repCur = a.id; render();
      });
    };
    $('#nph', el).onclick = async () => { const f = await pickCamera(); if (!f.length) return; file = f[0]; const t = await compress(file, 300, 0.7); $('#nprev', el).innerHTML = '<img src="' + t + '" style="width:96px;height:96px;object-fit:cover;border-radius:10px">'; };
    $('#nsv', el).onclick = async () => {
      const nombre = $('#nn', el).value.trim();
      if (!nombre) return toast('Indica el nombre.', true);
      let r; if (!(await command(async () => { r = await api('invSave', { nombre: nombre, tipo: tipo, marca: $('#nm', el).value, ubicacion: $('#nu', el).value, medida: tipo === 'maquina' ? 'cantidad' : 'nivel', nivel: lv(), cantidad: tipo === 'maquina' ? 1 : '', minimo: '', unidad: 'uds' }); }, 'Añadido al almacén'))) return;
      invReplace(r);
      const s = repState(); s.ok[r.id] = 1; s.nuevos = (s.nuevos || []).concat([r.id]); repSave(s);
      close();
      if (file) {
        try { const data = await compress(file, 1400, 0.82), thumb = await compress(file, 300, 0.7); const p = await api('invPhoto', { id: r.id, data: data, thumb: thumb }, 120000); S.thumbs['inv:' + p.mini] = thumb; IDB.tput('inv:' + p.mini, thumb); invReplace(p); toast('Foto guardada'); } catch (e) { toast('No se pudo subir la foto: ' + e.message, true); }
      }
      render();
    };
  });
}

/* ============================ CRM y administración (dirección) ============================ */

S.crm = LS.get('crm', null);
let crmLoading = null;
async function loadCrm(force) {
  if (!isAdmin()) return;
  if (crmLoading) return crmLoading;
  if (S.crm && !force && Date.now() - (S.crmAt || 0) < 20000) return;
  crmLoading = (async () => {
    try {
      S.crm = await api('crmSync', {}, 60000); if (typeof crmNorm === 'function') crmNorm(S.crm); S.crmAt = Date.now(); LS.set('crm', S.crm);
      const ae = document.activeElement;
      if (CRM_VIEWS.indexOf(route().name) >= 0 && !$('.scrim') && !(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) render();
    } catch (e) { if (!e.auth && !S.crm) toast(e.net ? 'Sin conexión.' : e.message, true); }
    finally { crmLoading = null; }
  })();
  return crmLoading;
}
const CRM_VIEWS = ['panel', 'comercial', 'contacto', 'clientes', 'ficha', 'facturas', 'contabilidad', 'contaia', 'ia', 'agenda'];
SIDE_ADMIN.splice(SIDE_ADMIN.indexOf('Dirección'), 0, 'Empresa', ['panel', 'chart', 'Panel'], ['comercial', 'target', 'Comercial'], ['clientes', 'building', 'Clientes'], ['facturas', 'euro', 'Facturas'], ['contabilidad', 'calc', 'Contabilidad'], ['agenda', 'calendar', 'Agenda']);
for (let i = SIDE_ADMIN.length - 1; i >= 0; i--) if (Array.isArray(SIDE_ADMIN[i]) && SIDE_ADMIN[i][0] === 'clientes' && i > SIDE_ADMIN.indexOf('Dirección')) SIDE_ADMIN.splice(i, 1);
Object.assign(ICONS, {
  chart: '<path d="M4 19h16M7 16V10M12 16V5M17 16v-4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  euro: '<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v3M8 18h4"/>',
  whatsapp: '<path d="M3 21l1.65-3.8A9 9 0 1 1 8.5 20.2z"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>'
});
ROLE_NAMES.admin = 'Dirección / socio';

const C = {
  hoy: () => madridDay(),
  eur: n => (Number(n) || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €',
  eur0: n => Math.round(Number(n) || 0).toLocaleString('es-ES') + ' €',
  num: v => Number(String(v == null ? '' : v).replace(',', '.')) || 0,
  d: v => v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—',
  dShort: v => { if (!v) return ''; const d = new Date(String(v).slice(0, 10) + 'T12:00:00Z'); return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', ''); },
  days: v => v ? Math.round((Date.parse(String(v).slice(0, 10) + 'T12:00:00Z') - Date.parse(madridDay() + 'T12:00:00Z')) / 864e5) : null,
  client: id => ((S.crm && S.crm.clientes) || []).find(c => c.id === id),
  contact: id => ((S.crm && S.crm.contactos) || []).find(c => c.id === id),
  facturas: () => ((S.crm && S.crm.facturas) || []).filter(f => f.estado !== 'Anulada'),
  pagado: f => (f.cobros || []).reduce((n, c) => n + C.num(c.importe), 0),
  pendiente: f => f.estado === 'Anulada' ? 0 : Math.max(0, C.num(f.total) - C.pagado(f)),
  porFacturar: f => f.anticipo && !f.anticipo.final && f.estado !== 'Anulada' ? C.num(f.anticipo.restoBase) * (1 + C.num(f.ivaPct) / 100) : 0,
  q: day => Math.floor((Number(String(day).slice(5, 7)) - 1) / 3) + 1,
  activos: () => ((S.crm && S.crm.contactos) || []).filter(c => !c.cliente && ['Ganado', 'Perdido', 'Archivado'].indexOf(c.fase) < 0)
};
function sinceDays(at) { return at ? -C.days(String(at).slice(0, 10)) : null; }
function resumen(c) {
  const l = c.notas || [], ln = l[l.length - 1], dl = ln ? sinceDays(ln.at) : null, imp = c.importe ? C.eur0(c.importe) : '';
  const hace = d => d == null ? '' : d <= 0 ? ' hoy' : d === 1 ? ' ayer' : ' hace ' + d + ' días';
  let estado;
  if (c.fase === 'Nuevo') estado = 'Aún sin contactar' + (c.origen && c.origen !== 'Manual' ? ' · llegó por ' + c.origen : '');
  else if (c.fase === 'Presupuesto enviado') estado = 'Presupuesto ' + (imp ? 'de ' + imp + ' ' : '') + 'enviado' + hace(dl) + (dl > 5 ? ' · sin respuesta' : '');
  else if (c.fase === 'Negociando') estado = 'Negociando' + (imp ? ' · ' + imp : '') + (ln ? ' · último contacto' + hace(dl) : '');
  else if (c.fase === 'Contactado') estado = 'Contactado' + (ln && ln.canal && ln.canal !== 'Nota' ? ' por ' + ln.canal.toLowerCase() : '') + hace(dl);
  else estado = c.fase;
  const hacer = c.proxAccion || { Nuevo: 'Primer contacto: llamar o WhatsApp', Contactado: 'Volver a contactar', 'Presupuesto enviado': 'Llamar para cerrar fecha', Negociando: 'Cerrar condiciones y fecha' }[c.fase] || '';
  return { estado: estado, hacer: hacer };
}
function prioScore(c) {
  const n = C.days(c.proxFecha); let sc = 0;
  if (n != null) sc += n < 0 ? 20 + Math.min(30, -n) : n === 0 ? 18 : n <= 2 ? 8 : 0;
  if (c.fase === 'Presupuesto enviado' || c.fase === 'Negociando') sc += 10;
  if (c.prioridad === 'A') sc += 8; else if (c.prioridad === 'C') sc -= 5;
  return sc;
}
/* ------------------------------------------------------------------ */
/* Comercial de un vistazo                                             */
/* ------------------------------------------------------------------ */
const CANAL_C = ['Llamada', 'WhatsApp', 'Correo', 'Visita', 'Reunión'];
/** En qué punto está un prospecto: cerrar · conversa · sinresp · dormido · nuevo · no. */
function comEstado(c) {
  if (c.fase === 'Perdido') return { k: 'no', intentos: 0 };
  if (c.fase === 'Presupuesto enviado' || c.fase === 'Negociando') return { k: 'cerrar', intentos: 0 };
  const ns = (c.notas || []).filter(n => CANAL_C.indexOf(n.canal) >= 0 || n.contesto === true || n.contesto === false);
  let seguidos = 0;
  for (let i = ns.length - 1; i >= 0; i--) { if (ns[i].contesto === false) seguidos++; else break; }
  if (ns.some(n => n.contesto === true)) return { k: seguidos ? (seguidos >= 3 ? 'dormido' : 'sinresp') : 'conversa', intentos: seguidos };
  if (seguidos >= 3) return { k: 'dormido', intentos: seguidos };
  if (seguidos) return { k: 'sinresp', intentos: seguidos };
  if (!ns.length && c.fase === 'Nuevo') return { k: 'nuevo', intentos: 0 };
  return { k: 'conversa', intentos: 0 };
}
function ultimaConv(c) {
  const l = (c.notas || []).filter(n => n.canal !== 'Nota' || /^(Hecho|Perdido)/.test(n.texto || '') === false);
  const n = l[l.length - 1]; if (!n) return '';
  const d = sinceDays(n.at), hace = d == null ? '' : d <= 0 ? 'hoy' : d === 1 ? 'ayer' : 'hace ' + d + ' días';
  const t = String(n.texto || '').replace(/\s+/g, ' ');
  return (n.canal && n.canal !== 'Nota' ? n.canal + ' · ' : '') + hace + (n.contesto === false ? ' · no contestó' : n.contesto === true ? ' · contestó' : '') + (t ? ' — «' + (t.length > 90 ? t.slice(0, 86).replace(/\s+\S*$/, '') + '…' : t) + '»' : '');
}
function comPlantilla(c, k) {
  const quien = (c.contacto || '').split(' ')[0] || (c.tipo === 'Particular' ? String(c.nombre).split(' ')[0] : '');
  const hola = 'Hola' + (quien ? ' ' + quien : '') + ', soy Enrique de Efecto Mariposa Clean. ';
  return {
    nuevo: hola + 'Nos dedicamos a la limpieza profesional de vehículos (coches, furgonetas, autocaravanas, campers y flotas), interior y exterior, en tu base o a domicilio. ¿Te puedo contar en dos minutos cómo trabajamos?',
    conversa: hola + 'Te escribo para seguir con lo que hablamos. ¿Cómo lo ves? Si te va bien, te propongo fecha esta semana.',
    sinresp: hola + 'Te escribí hace unos días y no quiero ser pesado: si te interesa la limpieza de vuestros vehículos, dime cuándo te viene bien hablar y te llamo yo.',
    dormido: hola + 'Hace tiempo que no hablamos. Arrancamos nueva temporada y estamos cerrando calendario: ¿os viene bien que pasemos a dejar los vehículos listos?',
    cerrar: hola + 'Te escribo por el presupuesto que te enviamos. ¿Tienes alguna duda? Si te encaja, te reservo fecha esta semana.',
    no: hola + 'Hace unos meses hablamos y en ese momento no encajaba. Arrancamos temporada: si ahora os viene mejor, os preparo una propuesta sin compromiso.'
  }[k];
}
function comAsunto(k) { return { nuevo: 'Limpieza profesional de autocaravanas · Efecto Mariposa', cerrar: 'Tu presupuesto de Efecto Mariposa', no: 'Nueva temporada · Efecto Mariposa' }[k] || 'Efecto Mariposa Clean'; }
function comCard(c) {
  const e = comEstado(c), r = resumen(c), tel = waNum(c.telefono), telc = telLlama(c.telefono);
  const txt = comPlantilla(c, e.k), mail = String(c.email || '').split(/[\s,;]+/)[0], u = ultimaConv(c);
  const d = c.proxFecha ? C.days(c.proxFecha) : null;
  const when = d == null ? 'Sin fecha' : d < 0 ? 'Hace ' + (-d) + ' d' : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : C.dShort(c.proxFecha);
  const EST = { cerrar: ['Para cerrar', 'w'], conversa: ['En conversación', 'ok'], sinresp: ['Sin respuesta', 'b'], nuevo: ['Sin empezar', 'n'], no: ['Dijo que no', ''], dormido: ['Dormido', ''] }[e.k];
  const vk = VK(c.vehiculo);
  const ab = (h, ic, t, cls, blank) => '<a class="cab ' + cls + '"' + (blank ? ' target="_blank" rel="noopener"' : '') + ' href="' + h + '">' + icon(ic, 's') + t + '</a>';
  return '<div class="ccard' + (d != null && d < 0 ? ' late' : '') + '"><a class="cch" href="#/contacto/' + esc(c.id) + '"><span class="cav">' + esc(initials(c.nombre)) + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(c.nombre) + '</b><div class="cchips"><span class="cc">' + esc(c.tipo || 'Prospecto') + '</span><span class="cc ' + EST[1] + '">' + EST[0] + (e.intentos ? ' · ' + e.intentos + '/3' : '') + '</span>' + (c.prioridad === 'A' ? '<span class="cc a">Prioridad A</span>' : '') + (c.importe && e.k === 'cerrar' ? '<span class="cc w">' + C.eur0(c.importe) + '</span>' : '') + '</div></div>' + (vk ? '<span class="cveh">' + veh(vk) + '</span>' : '') + '</a>' +
    '<a class="cnext" href="#/contacto/' + esc(c.id) + '">' + icon('chev', 's') + '<div class="grow" style="min-width:0"><b>' + esc(c.proxAccion || r.hacer) + (c.contacto ? ' · con ' + esc(c.contacto) : '') + '</b>' + (u ? '<span>' + esc(u) + '</span>' : '') + '</div><em class="' + (d == null || d < 0 ? 'bad' : d === 0 ? 'warn' : '') + '">' + esc(when) + '</em></a>' +
    '<div class="cacts">' + (tel ? ab('tel:' + esc(telc), 'phone', 'Llamar', 'g') + ab('https://wa.me/' + esc(tel) + '?text=' + encodeURIComponent(txt), 'whatsapp', 'WhatsApp', 'g', true) : '') + (mail ? ab('mailto:' + esc(mail) + '?subject=' + encodeURIComponent(comAsunto(e.k)) + '&body=' + encodeURIComponent(txt + '\n\nUn saludo,\nEnrique · Efecto Mariposa Clean\n614 065 526'), 'mail', 'Correo', 'n') : '') +
    (e.k === 'no' ? '<button class="cab o" data-react="' + esc(c.id) + '">' + icon('refresh', 's') + 'Reintentar</button>' : '<button class="cab o" data-reg="' + esc(c.id) + '">' + icon('check', 's') + 'Hecho</button>') + '</div></div>';
}
function comLunes() { const d = new Date(C.hoy() + 'T12:00:00Z'), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); }
function comVista() {
  const all = S.crm.contactos.filter(c => !c.cliente && c.fase !== 'Archivado' && c.fase !== 'Ganado' && !c.revisar);
  const G = { cerrar: [], conversa: [], sinresp: [], nuevo: [], no: [], dormido: [] };
  all.forEach(c => G[comEstado(c).k].push(c));
  const porFecha = (a, b) => String(a.proxFecha || '9999').localeCompare(String(b.proxFecha || '9999'));
  G.cerrar.sort((a, b) => porFecha(a, b) || (C.num(b.importe) - C.num(a.importe)));
  G.conversa.sort(porFecha); G.sinresp.sort(porFecha); G.dormido.sort(porFecha); G.no.sort(porFecha);
  G.nuevo.sort((a, b) => (a.prioridad || 'B').localeCompare(b.prioridad || 'B') || porFecha(a, b));
  const enJuego = G.cerrar.reduce((n, c) => n + C.num(c.importe), 0);
  const sinFecha = all.filter(c => c.fase !== 'Perdido' && !c.proxFecha);
  const lunes = comLunes(), ano = C.hoy().slice(0, 4), obj = (((S.crm.objetivos || {})[ano] || {}).contactosSemana) || 20;
  const hechos = S.crm.contactos.reduce((n, c) => n + (c.notas || []).filter(x => CANAL_C.indexOf(x.canal) >= 0 && String(x.at).slice(0, 10) >= lunes).length, 0);
  const B = [['cerrar', '🔥 Para cerrar', 'Presupuesto enviado o negociando: lo que más rinde atacar primero.'], ['conversa', '💬 En conversación', 'Nos han contestado: seguir el hilo y proponer fecha.'], ['sinresp', '📵 Sin respuesta', 'Aún no contestan: cambia de canal en cada intento (máximo 3).'], ['nuevo', '🆕 Sin empezar', 'Nadie les ha hablado todavía. Primero los A.'], ['no', '🙅 Dijeron que no', 'Contestaron que no por ahora. Volvemos a intentarlo a los 4 meses.'], ['dormido', '💤 Dormidos', '3 intentos sin respuesta. Vuelven solos en 3 meses.']];
  const hoyN = k => G[k].filter(c => c.proxFecha && C.days(c.proxFecha) <= 0).length;
  const vivos = all.filter(c => c.proxFecha);
  const late = vivos.filter(c => C.days(c.proxFecha) < 0).sort(porFecha), hoyL = vivos.filter(c => C.days(c.proxFecha) === 0).sort((a, b) => (a.prioridad || 'B').localeCompare(b.prioridad || 'B'));
  const sem = vivos.filter(c => { const n = C.days(c.proxFecha); return n >= 1 && n <= 7; }).sort(porFecha);
  const v = S.ui.comV || 'hoy';
  const lbl = (t, cls) => '<div class="clbl ' + (cls || '') + '">' + t + '</div>';
  let cuerpo = '';
  if (v === 'hoy') {
    cuerpo = (late.length ? lbl('Retrasados · ' + late.length, 'bad') + late.slice(0, S.ui.cvm_late ? 200 : 15).map(comCard).join('') + (late.length > 15 && !S.ui.cvm_late ? '<button class="btn sm ghost wide" data-cvm="late">Ver los ' + late.length + '</button>' : '') : '') +
      lbl('Hoy · ' + hoyL.length) + (hoyL.length ? hoyL.map(comCard).join('') : '<p class="small muted" style="padding:4px 2px">Nada más para hoy.' + (sem.length ? ' Adelanta trabajo en «Semana».' : '') + '</p>');
  } else if (v === 'semana') {
    let last = '';
    cuerpo = sem.length ? sem.map(c => { const h = c.proxFecha !== last ? lbl(C.dShort(c.proxFecha) + (C.days(c.proxFecha) === 1 ? ' · mañana' : '')) : ''; last = c.proxFecha; return h + comCard(c); }).join('') : '<p class="small muted" style="padding:4px 2px">Nada programado en los próximos 7 días.</p>';
  }
  return '<div class="ckpis"><div class="ck"><b>' + hoyL.length + '</b><small>Para hoy</small></div><div class="ck bad"><b>' + late.length + '</b><small>Retrasados</small></div><div class="ck gold"><b>' + C.eur0(enJuego) + '</b><small>En juego · ' + G.cerrar.length + '</small></div>' +
      '<button class="ck ok" id="cobj"><b>' + hechos + '/' + obj + '</b><small>Contactos semana</small><div class="progress" style="margin-top:4px"><i style="width:' + Math.min(100, Math.round(100 * hechos / obj)) + '%"></i></div></button></div>' +
    '<div class="fpills">' + [['hoy', 'Hoy · ' + (hoyL.length + late.length)], ['semana', 'Semana · ' + sem.length], ['estado', 'Por estado']].map(t => '<button data-cvv="' + t[0] + '" class="' + (v === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' +
    (sinFecha.length ? '<details class="banner warn" style="margin-top:10px;display:block"><summary style="cursor:pointer"><b>' + sinFecha.length + ' sin próxima acción</b> · ponles fecha o archívalos para que no se pierdan</summary><div class="list" style="margin-top:6px">' + sinFecha.slice(0, 30).map(c => rowLink('contacto/' + c.id, esc(c.nombre), esc(resumen(c).estado), faseChip(c.fase))).join('') + '</div></details>' : '') +
    (v !== 'estado' ? '<div class="clist">' + cuerpo + '</div>' : '') +
    (v !== 'estado' ? '' : '') +
    (v !== 'estado' ? '' : B.map(b => { const l = G[b[0]], n = hoyN(b[0]); return '<details class="card" style="margin-top:10px;padding:10px 14px"' + (S.ui['cv_' + b[0]] !== undefined ? (S.ui['cv_' + b[0]] ? ' open' : '') : (b[0] === 'cerrar' && l.length ? ' open' : '')) + ' data-cv="' + b[0] + '"><summary class="row" style="gap:8px;cursor:pointer;list-style:none"><b class="grow">' + b[1] + '</b>' + (n ? '<span class="chip warn">' + n + ' hoy</span>' : '') + '<span class="chip">' + l.length + '</span>' + icon('chev', 's') + '</summary><p class="tiny muted" style="margin:4px 0 0">' + b[2] + '</p>' + (l.length ? '<div style="margin-top:4px">' + l.slice(0, S.ui['cvm_' + b[0]] ? 200 : 12).map(comCard).join('') + '</div>' + (l.length > 12 && !S.ui['cvm_' + b[0]] ? '<button class="btn sm ghost wide" data-cvm="' + b[0] + '" style="margin-top:8px">Ver los ' + l.length + '</button>' : '') : '<p class="small muted" style="padding:6px 0">Ninguno.</p>') + '</details>'; }).join(''));
}
function comMount(el) {
  $$('[data-cv]', el).forEach(d => d.ontoggle = () => { S.ui['cv_' + d.dataset.cv] = d.open; });
  $$('[data-cvm]', el).forEach(b => b.onclick = () => { S.ui['cvm_' + b.dataset.cvm] = 1; render(); });
  $$('[data-cvv]', el).forEach(b => b.onclick = () => { S.ui.comV = b.dataset.cvv; render(); });
  $$('[data-react]', el).forEach(b => b.onclick = async () => { const c = C.contact(b.dataset.react); if (await command(async () => { await api('contactSave', { id: c.id, fase: 'Contactado', proxAccion: 'Volver a contactar (reactivado)', proxFecha: C.hoy() }); await loadCrm(true); }, 'Vuelve a «En conversación» para hoy')) render(); });
  const ob = $('#cobj', el); if (ob) ob.onclick = async () => { const ano = C.hoy().slice(0, 4), o = Object.assign({ anual: 0, mensual: 0, servicios: 0, clientes: 0 }, (S.crm.objetivos || {})[ano] || {}); const v = await promptSheet('Objetivo semanal', 'Contactos (llamadas, WhatsApp, correos, visitas) por semana', { placeholder: String(o.contactosSemana || 20), ok: 'Guardar' }); if (v === null || !Number(v)) return; o.contactosSemana = Number(v); if (await command(async () => { await api('crmSettings', { year: ano, objetivos: o }); await loadCrm(true); }, 'Objetivo guardado')) render(); };
}
function prospectCard(c) {
  const r = resumen(c);
  return '<div class="card pcard"><a class="row between" href="#/contacto/' + esc(c.id) + '" style="text-decoration:none;color:inherit;align-items:flex-start;gap:8px"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block;font-size:15px">' + esc(c.nombre) + '</b><div class="small muted">' + esc(r.estado) + '</div></div>' + whenChip(c.proxFecha) + '</a>' +
    '<div class="todo">' + icon('chev', 's') + '<span>' + esc(r.hacer.length > 110 ? r.hacer.slice(0, 104).replace(/\s+\S*$/, '') + '…' : r.hacer) + '</span></div>' +
    '<div class="row" style="gap:6px;margin-top:8px">' + (c.telefono ? '<a class="btn sm ghost" href="tel:' + esc(telLlama(c.telefono)) + '">' + icon('phone', 's') + 'Llamar</a><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(waNum(c.telefono)) + '">' + icon('whatsapp', 's') + 'WhatsApp</a>' : '') + '<button class="btn sm green" data-reg="' + esc(c.id) + '" style="margin-left:auto">' + icon('check', 's') + 'Hecho</button></div></div>';
}
function whenChip(day) {
  if (!day) return '<span class="chip">Sin fecha</span>';
  const n = C.days(day);
  if (n < 0) return '<span class="chip bad">Vencido ' + (-n) + ' d</span>';
  if (n === 0) return '<span class="chip warn">Hoy</span>';
  if (n === 1) return '<span class="chip info">Mañana</span>';
  return '<span class="chip info">' + esc(C.dShort(day)) + '</span>';
}
function faseChip(f) { return '<span class="chip ' + ({ Nuevo: 'info', Contactado: '', 'Presupuesto enviado': 'warn', Negociando: 'warn', Ganado: 'ok', Perdido: 'bad', Archivado: '' }[f] || '') + '">' + esc(f) + '</span>'; }
function ritmoTxt(r) { r = Number(r) || 0; if (!r) return '—'; if (r <= 2) return 'varias veces por semana'; if (r <= 4) return 'un par de veces por semana'; if (r <= 9) return 'cada semana'; if (r <= 18) return 'cada 2 semanas'; if (r <= 40) return 'cada mes'; return 'cada ' + Math.round(r / 30) + ' meses'; }
function ritmoChip(c) { return '<span class="chip ' + ({ 'Se enfría': 'bad', Preguntar: 'warn', Normal: 'ok', 'En seguimiento': 'info' }[c.estado] || '') + '">' + esc(c.estado === 'En seguimiento' && c.crm && c.crm.proxFecha ? 'Seguimiento ' + C.dShort(c.crm.proxFecha) : c.estado || '—') + '</span>'; }
function factChip(f) { return '<span class="chip ' + ({ Cobrada: 'ok', Parcial: 'warn', Pendiente: 'warn', Anulada: 'bad' }[f.estado] || '') + '">' + esc(f.estado) + '</span>'; }
function crmWait(title) { loadCrm(); return { title: title, back: false, html: '<div class="card empty">' + icon('refresh') + '<p>Cargando…</p></div>' }; }
function rowLink(to, main, sub, right) { return '<a class="li row-l" href="#/' + to + '"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + main + '</b><div class="small muted ellipsis">' + sub + '</div></div>' + (right || '') + '</a>'; }
function telLinks(tel, email) {
  const t = telLlama(tel), w = waNum(tel);
  return '<div class="row" style="gap:6px;flex-wrap:wrap">' + (t ? '<a class="btn sm ghost" href="tel:' + esc(t) + '">' + icon('phone', 's') + 'Llamar</a><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(w) + '">' + icon('whatsapp', 's') + 'WhatsApp</a>' : '') + (email ? '<a class="btn sm ghost" href="mailto:' + esc(String(email).split(/[\s,;]+/)[0]) + '">' + icon('mail', 's') + 'Correo</a>' : '') + '</div>';
}
function noteHtml(n, ctx) {
  const t = String(n.texto || ''), short = t.length > 180 ? t.slice(0, 170).replace(/\s+\S*$/, '') + '…' : t;
  const tone = n.contesto === false ? 'bad' : n.contesto === true ? 'ok' : /Servicio|Hecho/.test(n.canal + ' ' + t.slice(0, 6)) ? 'n' : '';
  const ed = ctx && SRV48() ? '<button class="nedit" data-ne="' + esc(ctx.kind + '|' + ctx.id + '|' + n.at) + '" aria-label="Corregir comentario">' + icon('edit', 's') + '</button>' : '';
  return '<div class="tl-i ' + tone + '"><div class="row" style="gap:6px;align-items:center"><span class="tlc ' + tone + '">' + esc(n.canal || 'Nota') + (n.contesto === false ? ' · no contestó' : n.contesto === true ? ' · contestó' : '') + '</span><span class="small muted grow">' + esc(fDate(n.at, true)) + ' · ' + esc(n.by || '') + (n.editado ? ' · corregido' : '') + '</span>' + ed + '</div>' + (short === t ? '<p style="white-space:pre-wrap">' + esc(t) + '</p>' : '<details class="nmore"><summary><span style="white-space:pre-wrap">' + esc(short) + '</span> <b class="link small">ver más</b></summary><p style="white-space:pre-wrap">' + esc(t) + '</p></details>') + '</div>';
}
function timeline(notas, ctx) {
  const l = (notas || []).slice().reverse(), h = n => noteHtml(n, ctx);
  if (!l.length) return '<p class="small muted">Sin notas todavía.</p>';
  return '<div class="tl">' + l.slice(0, 3).map(h).join('') + '</div>' + (l.length > 3 ? '<details class="tl-more"><summary class="link small">Ver historial completo (' + l.length + ')</summary><div class="tl" style="margin-top:6px">' + l.slice(3, 80).map(h).join('') + '</div></details>' : '');
}
function bindNoteEdit(el, notas) {
  $$('[data-ne]', el).forEach(b => b.onclick = e => {
    e.preventDefault(); e.stopPropagation();
    const [kind, id, at] = b.dataset.ne.split('|'), n = (notas || []).find(x => x.at === at); if (!n) return;
    sheet('Corregir comentario', '<p class="small muted" style="margin-top:0">' + esc((n.canal || 'Nota') + ' · ' + fDate(n.at, true) + ' · ' + (n.by || '')) + '</p><textarea class="in" id="net" rows="5">' + esc(n.texto || '') + '</textarea><div class="actions" style="gap:8px"><button class="btn ghost" id="nedel" style="color:var(--bad)">' + icon('trash', 's') + 'Borrar</button><button class="btn" id="nesv">Guardar</button></div>', (sh, close) => {
      const go2 = async (body, msg) => { if (await command(async () => { await api('noteEdit', Object.assign({ kind: kind, id: id, at: at }, body)); await loadCrm(true); }, msg)) { close(); render(); } };
      $('#nesv', sh).onclick = () => go2({ texto: $('#net', sh).value }, 'Comentario corregido');
      $('#nedel', sh).onclick = async () => { if (await confirmSheet('Borrar comentario', 'Se quita del historial. No se puede deshacer.', 'Borrar', true)) go2({ borrar: true }, 'Comentario borrado'); };
    });
  });
}
/* Ficha: contacto en filas con su botón, y próxima acción destacada. */
function contactRows(tel, email, dir) {
  const P = telsDe(tel), t = telLlama(tel), w = waNum(tel), m = String(email || '').split(/[\s,;]+/)[0];
  const row = (ic, lbl, val, href, act, blank, cp) => '<div class="crow"><span class="cri">' + icon(ic, 's') + '</span><div class="grow" style="min-width:0"><small>' + lbl + '</small><b class="ellipsis" style="display:block">' + esc(val) + '</b></div>' + (cp ? '<button class="iconbtn" data-copy="' + esc(val) + '" aria-label="Copiar">' + icon('copy', 's') + '</button>' : '') + (href ? '<a class="btn sm ghost" href="' + href + '"' + (blank ? ' target="_blank" rel="noopener"' : '') + '>' + act + '</a>' : '') + '</div>';
  return '<div class="crows">' + (t ? (P.length > 1 ? P.map((x, i) => row('phone', 'Teléfono ' + (i + 1) + (x.eti ? ' · ' + esc(x.eti) : ''), telVer(x.n), 'tel:' + esc(x.n), 'Llamar', false, true)).join('') : row('phone', 'Teléfono', tel, 'tel:' + esc(t), 'Llamar', false, true)) + row('whatsapp', 'WhatsApp', P.length > 1 ? telVer('+' + w) : tel, 'https://wa.me/' + esc(w), 'Escribir', true) : '<div class="crow"><span class="cri">' + icon('phone', 's') + '</span><span class="small muted">Sin teléfono · añádelo con el lápiz</span></div>') +
    (m ? row('mail', 'Correo', m, 'mailto:' + esc(m), 'Enviar', false, true) : '<div class="crow"><span class="cri">' + icon('mail', 's') + '</span><span class="small muted">Sin correo</span></div>') +
    (dir ? row('pin', 'Dirección', dir, 'https://www.google.com/maps/search/' + encodeURIComponent(dir), 'Mapa', true) : '') + '</div>';
}
function nextCard(accion, fecha, btnId) {
  return '<div class="nxt' + (!accion ? ' none' : fecha && C.days(fecha) < 0 ? ' late' : '') + '"><div class="row between"><small>PRÓXIMA ACCIÓN</small><button class="btn sm ghost" id="' + btnId + '">' + (accion ? 'Cambiar' : 'Poner') + '</button></div><b>' + esc(accion || 'Sin próxima acción') + '</b>' + (fecha ? '<span>' + esc(fDate(fecha + 'T12:00:00Z')) + ' · ' + whenChip(fecha) + '</span>' : '<span>Ponle una fecha para que no se te olvide</span>') + '</div>';
}
function bindCopy(el) { $$('[data-copy]', el).forEach(b => b.onclick = () => { try { navigator.clipboard.writeText(b.dataset.copy); toast('Copiado'); } catch (e) {} }); }
/* Seguimiento desde el Panel: hecho, cambiar fecha o abrir ficha. */
function segSheet(k, id) {
  const c = k === 'c' ? S.crm.clientes.find(x => x.id === id) : C.contact(id); if (!c) return;
  const accion = k === 'c' ? (c.crm.proxAccion || 'Seguimiento') : (c.proxAccion || resumen(c).hacer), fecha = k === 'c' ? c.crm.proxFecha : c.proxFecha;
  sheet(c.nombre, '<p style="margin-top:0"><b>' + esc(accion) + '</b><br><span class="small muted">' + esc(fDate(fecha + 'T12:00:00Z')) + (k === 'p' && c.contacto ? ' · con ' + esc(c.contacto) : '') + '</span></p>' + (k === 'p' && ultimaConv(c) ? '<p class="small muted">Última vez: ' + esc(ultimaConv(c)) + '</p>' : '') +
    '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><button class="btn green wide" id="sgh">' + icon('check', 's') + 'Hecho</button><button class="btn ghost wide" id="sgc">' + icon('calendar', 's') + 'Cambiar fecha</button><button class="btn ghost wide" id="sga">Abrir ' + (k === 'c' ? 'ficha' : 'prospecto') + '</button></div>', (sh, close) => {
    $('#sga', sh).onclick = () => { close(); go((k === 'c' ? 'ficha/' : 'contacto/') + id); };
    $('#sgh', sh).onclick = () => { close(); if (k === 'c') noteSheet('Hecho · ' + c.nombre, body => api('clientCrm', { id: id, nota: body.texto, canal: body.canal, proxAccion: body.proxAccion, proxFecha: body.proxFecha }), true, { proxAccion: '', proxFecha: '' }, { cliente: true }); else noteSheet('Hecho · ' + c.nombre, body => api('contactNote', Object.assign({ id: id }, body)), true, { proxAccion: '', proxFecha: '' }, { prospecto: true }); };
    $('#sgc', sh).onclick = () => { close(); sheet('Cambiar fecha', '<label class="f">Acción</label><input class="in" id="xa" value="' + esc(accion) + '"><label class="f">Nueva fecha</label><input class="in" type="date" id="xd" value="' + esc(fecha) + '"><div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">' + [['Mañana', 1], ['3 días', 3], ['1 semana', 7], ['2 semanas', 14]].map(x => '<button type="button" class="btn sm soft" data-xd="' + x[1] + '">' + x[0] + '</button>').join('') + '</div><div class="actions"><button class="btn" id="xok">Guardar</button></div>', (s2, c2) => {
      $$('[data-xd]', s2).forEach(b => b.onclick = () => { $('#xd', s2).value = shiftDay(madridDay(), Number(b.dataset.xd)); });
      $('#xok', s2).onclick = async () => { const d = $('#xd', s2).value, a = $('#xa', s2).value; if (!d) return toast('Elige la fecha', true); if (await command(async () => { await api(k === 'c' ? 'clientCrm' : 'contactSave', { id: id, proxFecha: d, proxAccion: a }); await loadCrm(true); }, 'Fecha cambiada')) { c2(); render(); } };
    }); };
  });
}
function noteSheet(title, cb, withNext, next, opt) {
  opt = opt || {};
  let contesto = null;
  const canales = (S.crm && S.crm.canales) || ['Llamada', 'WhatsApp', 'Correo', 'Visita', 'Reunión', 'Nota'];
  let canal = 'Llamada';
  sheet(title, '<div class="chips" id="nc">' + canales.map(c => '<button type="button" data-c="' + esc(c) + '" class="' + (c === canal ? 'on' : '') + '">' + esc(c) + '</button>').join('') + '</div>' +
    (opt.prospecto ? '<div id="ncw"><label class="f">¿Contestó?</label><div class="seg" id="ncs"><button type="button" data-si="1">Sí, hablamos</button><button type="button" data-si="0">No contestó</button></div></div>' : '') +
    '<label class="f">Qué ha pasado</label><textarea class="in" id="nt" placeholder="Hablé con Luis, quiere presupuesto para 3 campers"></textarea>' +
    (withNext ? '<label class="f">Próxima acción</label><input class="in" id="na" value="' + esc(next && next.proxAccion || '') + '" placeholder="Llamar para cerrar fecha"><div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">' + [['Mañana', 1], ['3 días', 3], ['1 semana', 7], ['2 semanas', 14]].map(x => '<button type="button" class="btn sm soft" data-dd="' + x[1] + '">' + x[0] + '</button>').join('') + '<input type="date" class="in" id="nd" style="flex:1;min-width:140px" value="' + esc(next && next.proxFecha || '') + '"></div>' : '') +
    '<div class="actions"><button class="btn ghost" data-x2>Cancelar</button><button class="btn" id="nsv">Guardar</button></div>', (el, close) => {
    const ncw = $('#ncw', el), syncC = () => { if (ncw) ncw.hidden = canal === 'Nota'; };
    $$('[data-c]', el).forEach(b => b.onclick = () => { canal = b.dataset.c; $$('[data-c]', el).forEach(x => x.classList.toggle('on', x === b)); syncC(); });
    $$('[data-si]', el).forEach(b => b.onclick = () => { contesto = b.dataset.si === '1'; $$('[data-si]', el).forEach(x => x.classList.toggle('on', x === b)); const t = $('#nt', el); if (!contesto && !t.value) t.value = 'No contesta (' + canal.toLowerCase() + ').'; });
    if (opt.cliente && withNext) { const act = $('.actions', el); act.insertAdjacentHTML('afterbegin', '<button class="btn ghost" id="nsin">Sin seguimiento</button>'); $('#nsin', el).onclick = async () => { const texto = $('#nt', el).value.trim(); if (!texto) return toast('Escribe qué ha pasado.', true); if (await command(() => cb({ texto: texto, canal: canal, proxAccion: '', proxFecha: '' }), 'Guardado sin próxima acción')) { close(); await loadCrm(true); render(); } }; }
    if (opt.prospecto && withNext) { const act = $('.actions', el); act.insertAdjacentHTML('afterbegin', '<button class="btn ghost" id="narch">Archivar</button>'); $('#narch', el).onclick = async () => { const texto = $('#nt', el).value.trim() || 'Archivado sin seguimiento.'; if (await command(() => cb({ texto: texto, canal: canal, archivar: true, contesto: contesto === null ? undefined : contesto }), 'Archivado')) { close(); await loadCrm(true); render(); } }; }
    $$('[data-dd]', el).forEach(b => b.onclick = () => { $('#nd', el).value = shiftDay(madridDay(), Number(b.dataset.dd)); });
    $('[data-x2]', el).onclick = close;
    $('#nsv', el).onclick = async () => {
      const texto = $('#nt', el).value.trim();
      if (!texto) return toast('Escribe qué ha pasado.', true);
      if (opt.prospecto && canal !== 'Nota' && contesto === null) return toast('Marca si contestó o no.', true);
      const body = { texto: texto, canal: canal };
      if (opt.prospecto && canal !== 'Nota') body.contesto = contesto;
      if (withNext) { body.proxAccion = $('#na', el).value; body.proxFecha = $('#nd', el).value; if ((opt.prospecto || opt.cliente) && (!body.proxFecha || !body.proxAccion.trim())) return toast(opt.cliente ? 'Pon la próxima acción y su fecha, o pulsa «Sin seguimiento».' : 'Pon la próxima acción y su fecha, o pulsa Archivar.', true); }
      if (await command(() => cb(body), 'Guardado')) { close(); await loadCrm(true); render(); }
    };
  });
}

/* ---------- Panel ---------- */
VIEWS.panel = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Panel');
  loadCrm();
  const hoy = C.hoy(), mes = hoy.slice(0, 7), ano = hoy.slice(0, 4), o = (S.crm.objetivos || {})[ano] || {};
  const fs = C.facturas();
  const facMes = fs.filter(f => String(f.fecha).slice(0, 7) === mes).reduce((n, f) => n + C.num(f.imponible), 0);
  const facAno = fs.filter(f => String(f.fecha).slice(0, 4) === ano).reduce((n, f) => n + C.num(f.imponible), 0);
  const pend = fs.reduce((n, f) => n + C.pendiente(f), 0), nPend = fs.filter(f => C.pendiente(f) > 0.01).length;
  const antic = fs.filter(f => C.porFacturar(f) > 0.01), porFac = antic.reduce((n, f) => n + C.porFacturar(f), 0);
  const q = quarterCalc(Number(ano), C.q(hoy));
  const segAll = S.crm.contactos.filter(c => !c.cliente && !c.revisar && c.proxFecha && ['Ganado', 'Archivado'].indexOf(c.fase) < 0 && c.proxFecha <= shiftDay(hoy, 7)).map(c => ({ k: 'p', id: c.id, nombre: c.nombre, quien: c.contacto || '', accion: c.proxAccion || resumen(c).hacer, fecha: c.proxFecha }))
    .concat(S.crm.clientes.filter(c => c.activo !== false && c.crm && c.crm.proxFecha && c.crm.proxFecha <= shiftDay(hoy, 7)).map(c => ({ k: 'c', id: c.id, nombre: c.nombre, quien: '', accion: c.crm.proxAccion || 'Seguimiento', fecha: c.crm.proxFecha })))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
  const segG = [['Atrasados', x => x.fecha < hoy, 'bad'], ['Hoy', x => x.fecha === hoy, 'warn'], ['Mañana', x => x.fecha === shiftDay(hoy, 1), 'info'], ['Esta semana', x => x.fecha > shiftDay(hoy, 1), '']].map(g => [g[0], segAll.filter(g[1]), g[2]]).filter(g => g[1].length);
  const vigilar = S.crm.clientes.filter(c => c.activo && (c.estado === 'Se enfría' || c.estado === 'Preguntar')).sort((a, b) => (b.dias || 0) / (b.ritmo || 1) - (a.dias || 0) / (a.ritmo || 1));
  const revisar = S.crm.contactos.filter(c => c.revisar && !c.cliente && ['Perdido', 'Archivado'].indexOf(c.fase) < 0).length;
  const quotes = (S.crm.presupuestos || []).filter(p => p.estado === 'Enviado').sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const bar = (v, t) => t ? '<div class="progress" style="margin-top:6px"><i style="width:' + Math.min(100, Math.round(100 * v / t)) + '%"></i></div><small class="tiny muted">' + Math.round(100 * v / t) + ' % de ' + C.eur0(t) + '</small>' : '';
  const kpi = (lbl, val, extra, to, cls) => '<button class="kpi ' + (cls || '') + '" data-act="go" data-to="' + to + '"><small>' + esc(lbl) + '</small><b>' + val + '</b>' + (extra || '') + '</button>';
  const html =
    '<div class="kpis k4">' + kpi('Facturado ' + new Date().toLocaleDateString('es-ES', { month: 'long', timeZone: 'Europe/Madrid' }), C.eur0(facMes), bar(facMes, o.mensual), 'facturas') + kpi('Facturado ' + ano, C.eur0(facAno), bar(facAno, o.anual), 'facturas') +
    kpi('Por cobrar', C.eur0(pend), '<small class="tiny muted">' + nPend + ' facturas' + (porFac > 0.01 ? ' · <span style="color:var(--warn);font-weight:650">' + C.eur0(porFac) + ' por facturar</span>' : '') + '</small>', 'facturas', pend > 0 ? 'alert' : '') + kpi('Beneficio T' + C.q(hoy) + ' (estimado)', C.eur0(q.beneficio), '<small class="tiny muted">IVA a pagar ' + C.eur0(q.iva303) + '</small>', 'contabilidad') + '</div>' +
    (revisar ? '<div class="banner warn" style="margin-top:10px">' + icon('target') + '<span class="grow"><b>Revisión de la semana:</b> ' + revisar + ' prospectos por revisar. Vamos con unos 20 al día.</span><button class="btn sm" data-act="go" data-to="comercial/revisar">Revisar</button></div>' : '') +
    (!me().email ? '<div class="banner" style="margin-top:10px">' + icon('user') + '<span class="grow">Completa tu correo y teléfono para recibir avisos.</span><button class="btn sm" id="prof">Completar</button></div>' : '') +
    '<div class="grid2" style="margin-top:12px">' +
    '<div class="card"><div class="row between"><h2>' + icon('target', 's') + ' Seguimientos</h2><a class="link small" href="#/comercial">Ver todo</a></div><div class="list">' +
    (segAll.length ? segG.map(g => '<div class="row" style="gap:6px;margin-top:10px"><span class="chip ' + g[2] + '">' + g[1].length + '</span><b class="small">' + g[0] + '</b></div>' + g[1].slice(0, g[0] === 'Esta semana' ? 8 : 30).map(x => '<button class="li" data-sg="' + x.k + ':' + esc(x.id) + '" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left;cursor:pointer;padding:9px 0;display:flex;gap:8px;align-items:center"><span class="small muted" style="min-width:42px">' + esc(C.dShort(x.fecha)) + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(x.nombre) + '</b><div class="small muted ellipsis">' + esc(x.accion + (x.quien ? ' · con ' + x.quien : '')) + '</div></div><span class="chip">' + (x.k === 'c' ? 'Cliente' : 'Prospecto') + '</span></button>').join('')).join('') : '<p class="small muted" style="padding:8px 0">Nada pendiente esta semana.</p>') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>' + icon('users', 's') + ' Clientes a vigilar</h2><a class="link small" href="#/clientes">Clientes</a></div><div class="list">' +
    '<p class="tiny muted" style="margin:2px 0 4px">Clientes que tardan más de lo que suelen en volver: conviene escribirles.</p>' + (vigilar.length ? vigilar.slice(0, 6).map(c => rowLink('ficha/' + c.id, esc(c.nombre), 'Suele: ' + ritmoTxt(c.ritmo) + ' · último: hace ' + c.dias + ' días', ritmoChip(c))).join('') : '<p class="small muted" style="padding:8px 0">Todos los clientes van a su ritmo.</p>') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>' + icon('file', 's') + ' Presupuestos abiertos</h2><span class="small muted">' + quotes.length + '</span></div><div class="list">' +
    (quotes.length ? quotes.slice(0, 8).map(p => '<div class="li" data-qt="' + esc(p.id) + '" style="cursor:pointer;display:flex;gap:8px;align-items:center"><div class="grow"><b>' + esc(p.datos && p.datos.nombre) + '</b><div class="small muted">' + esc(p.numero) + ' · ' + C.d(p.fecha) + ' · hace ' + Math.max(0, -C.days(String(p.fecha).slice(0, 10))) + ' días</div></div><b class="small">' + C.eur0(p.total) + '</b>' + icon('chev', 's') + '</div>').join('') + '<p class="tiny muted" style="padding-top:6px">Toca uno para marcarlo aceptado o rechazado. Se cierran solos cuando haces el servicio o la factura de ese cliente. Los que no tengan respuesta, márcalos tú.</p>' : '<p class="small muted" style="padding:8px 0">No hay presupuestos pendientes de respuesta.</p>') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>' + icon('euro', 's') + ' Cobros y anticipos</h2><a class="link small" href="#/facturas">Facturas</a></div><div class="list">' +
    antic.map(f => '<div class="li" data-fac="' + esc(f.id) + '" style="cursor:pointer"><div class="grow"><b>' + esc(f.datos && f.datos.nombre) + '</b><div class="small muted">Resto por facturar · anticipo ' + esc(f.numero) + '</div></div><span class="chip warn">' + C.eur(C.porFacturar(f)) + '</span></div>').join('') +
    (nPend ? fs.filter(f => C.pendiente(f) > 0.01).slice(0, 6).map(f => '<div class="li" data-fac="' + esc(f.id) + '" style="cursor:pointer"><div class="grow"><b>' + esc(f.numero) + ' · ' + esc(f.datos && f.datos.nombre) + '</b><div class="small muted">Por cobrar · ' + C.d(f.fecha) + '</div></div><b class="small">' + C.eur(C.pendiente(f)) + '</b></div>').join('') : (antic.length ? '' : '<p class="small muted" style="padding:8px 0">Todo cobrado y facturado.</p>')) + '</div></div>' +
    '</div>' + yearCard();
  return { title: 'Panel', html: html, mount: el => {
    $$('[data-py]', el).forEach(b => b.onclick = () => { S.ui.panY = b.dataset.py; render(); });
    $$('[data-fac]', el).forEach(r => r.onclick = () => invoiceSheet(S.crm.facturas.find(f => f.id === r.dataset.fac)));
    $$('[data-qt]', el).forEach(r => r.onclick = () => { const p = quotes.find(x => x.id === r.dataset.qt); if (!p) return;
      sheet('Presupuesto ' + p.numero, '<p style="margin-top:0"><b>' + esc(p.datos && p.datos.nombre) + '</b> · ' + C.eur(p.total) + '<br><span class="small muted">Enviado el ' + C.d(p.fecha) + '</span></p><p class="small muted">¿Qué ha pasado con él?</p><div class="actions" style="flex-wrap:wrap;gap:8px"><button class="btn green" data-qs="Aceptado">' + icon('check', 's') + 'Aceptado</button><button class="btn danger" data-qs="Rechazado">' + icon('x', 's') + 'Rechazado</button><button class="btn ghost" id="qopen">Abrir ' + (p.cliente ? 'ficha' : 'contacto') + '</button></div>', (sh, close) => {
        $$('[data-qs]', sh).forEach(b => b.onclick = async () => { if (await command(async () => { await api('quoteState', { id: p.id, estado: b.dataset.qs }); await loadCrm(true); }, 'Presupuesto ' + b.dataset.qs.toLowerCase())) { close(); render(); } });
        $('#qopen', sh).onclick = () => { close(); go(p.cliente ? 'ficha/' + p.cliente : 'contacto/' + p.contacto); };
      }); });
    $$('[data-sg]', el).forEach(b => b.onclick = () => segSheet(b.dataset.sg.slice(0, 1), b.dataset.sg.slice(2)));
    const pb = $('#prof', el); if (pb) pb.onclick = profileSheet;
  } };
};

/* ---------- Comercial (prospectos) ---------- */
VIEWS.comercial = function (r) {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Comercial');
  loadCrm();
  const tab = r.id || S.ui.comTab || 'hoy'; S.ui.comTab = tab;
  const q = norm(S.ui.comQ || '');
  const all = S.crm.contactos.filter(c => !c.cliente);
  const act = C.activos(), rev = act.filter(c => c.revisar), work = act.filter(c => !c.revisar);
  const fases = ['Nuevo', 'Contactado', 'Presupuesto enviado', 'Negociando'];
  const wide = window.innerWidth >= 900;
  let body = '';
  if (q) {
    const l = all.filter(c => norm(c.nombre + c.telefono + c.email + c.ubicacion + c.vehiculo + c.contacto).indexOf(q) >= 0);
    body = '<div class="card list" style="padding:2px 14px">' + (l.length ? l.slice(0, 60).map(c => rowLink('contacto/' + c.id, esc(c.nombre), esc(resumen(c).estado), faseChip(c.fase))).join('') : '<p class="small muted" style="padding:12px 0">Nada con ese nombre.</p>') + '</div>';
  } else if (tab === 'hoy') {
    body = comVista() + (rev.length ? '<button class="banner warn wide" style="margin-top:12px;text-align:left" data-ct="revisar">' + icon('target') + '<span class="grow"><b>' + rev.length + ' por revisar</b> del CRM anterior · unos 20 al día</span>' + icon('chev', 's') + '</button>' : '');
  } else if (tab === 'revisar') {
    body = '<p class="small muted" style="margin:0 2px 8px">Abre cada uno y decide: seguimiento con fecha, o archivar. Así limpiamos la lista esta semana.</p><div class="card list" style="padding:2px 14px">' + (rev.length ? rev.sort((a, b) => (a.prioridad || 'Z').localeCompare(b.prioridad || 'Z')).slice(0, 150).map(c => rowLink('contacto/' + c.id, esc(c.nombre) + (c.prioridad === 'A' ? ' <span class="chip info" style="margin-left:4px">A</span>' : ''), esc([c.vehiculo, c.ubicacion].filter(Boolean).join(' · ') || resumen(c).estado), faseChip(c.fase))).join('') : '<p class="small muted" style="padding:12px 0">Todo revisado. ¡Bien!</p>') + '</div>';
  } else if (tab === 'todos') {
    if (wide) {
      body = '<div class="kanban">' + fases.map(f => { const l = work.filter(c => c.fase === f).sort((a, b) => prioScore(b) - prioScore(a)); return '<div class="kcol" data-fase="' + esc(f) + '"><div class="kh">' + esc(f) + ' <span>' + l.length + '</span></div>' + l.map(c => { const r2 = resumen(c); return '<a class="kc" draggable="true" data-kc="' + esc(c.id) + '" href="#/contacto/' + esc(c.id) + '"><b>' + esc(c.nombre) + '</b><small>' + esc(r2.hacer) + '</small>' + (c.proxFecha ? whenChip(c.proxFecha) : '') + '</a>'; }).join('') + '</div>'; }).join('') + '</div><p class="tiny muted" style="margin-top:8px">Arrastra una tarjeta a otra columna para cambiar su fase.</p>';
    } else {
      const ff = S.ui.comFase || '';
      const l = work.filter(c => !ff || c.fase === ff).sort((a, b) => prioScore(b) - prioScore(a));
      body = '<div class="chips scrollx" style="margin-bottom:8px"><button data-cf="" class="' + (!ff ? 'on' : '') + '">Todas · ' + work.length + '</button>' + fases.map(f => '<button data-cf="' + esc(f) + '" class="' + (ff === f ? 'on' : '') + '">' + esc(f) + ' · ' + work.filter(c => c.fase === f).length + '</button>').join('') + '</div>' +
        '<div class="card list" style="padding:2px 14px">' + l.map(c => rowLink('contacto/' + c.id, esc(c.nombre), esc(resumen(c).hacer), c.proxFecha ? whenChip(c.proxFecha) : faseChip(c.fase))).join('') + '</div>';
    }
  } else {
    const l = all.filter(c => ['Perdido', 'Archivado'].indexOf(c.fase) >= 0);
    body = '<div class="card list" style="padding:2px 14px">' + (l.length ? l.map(c => rowLink('contacto/' + c.id, esc(c.nombre), esc(c.fase), '')).join('') : '<p class="small muted" style="padding:12px 0">Nada archivado.</p>') + '</div>';
  }
  const html = '<div class="row" style="gap:8px"><div class="search grow"><input class="in" id="cq" placeholder="Buscar prospecto" value="' + esc(S.ui.comQ || '') + '"></div><button class="btn green" id="cnew">' + icon('plus') + '<span class="hide-s">Prospecto</span></button></div>' +
    solBanner() + '<div class="seg" style="margin:10px 0">' + [['hoy', 'Vista'], ['todos', 'Todos ' + work.length], ['revisar', 'Revisar ' + rev.length], ['cerrados', 'Cerrados']].map(t => '<button data-ct="' + t[0] + '" class="' + (tab === t[0] && !q ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' + body;
  return { title: 'Comercial', html: html, mount: el => {
    loadSols();
    $$('[data-ct]', el).forEach(b => b.onclick = () => { S.ui.comTab = b.dataset.ct; S.ui.comQ = ''; go('comercial/' + b.dataset.ct); });
    $$('[data-cf]', el).forEach(b => b.onclick = () => { S.ui.comFase = b.dataset.cf; render(); });
    $$('[data-reg]', el).forEach(b => b.onclick = () => { const c = C.contact(b.dataset.reg); noteSheet('Hecho · ' + c.nombre, body => api('contactNote', Object.assign({ id: c.id }, body)), true, { proxAccion: '', proxFecha: '' }, { prospecto: true }); });
    comMount(el);
    const qi = $('#cq', el); qi.oninput = () => { S.ui.comQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { render(); const n = $('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    $('#cnew', el).onclick = () => contactSheet(null);
    $$('[data-kc]', el).forEach(k => k.ondragstart = e => { e.dataTransfer.setData('text/plain', k.dataset.kc); k.classList.add('drag'); });
    $$('.kcol', el).forEach(col => {
      col.ondragover = e => { e.preventDefault(); col.classList.add('over'); };
      col.ondragleave = () => col.classList.remove('over');
      col.ondrop = async e => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'), c = C.contact(id); if (!c || c.fase === col.dataset.fase) return; const motivo = col.dataset.fase === 'Perdido' ? await motivoPerdido() : ''; if (motivo === null) return; c.fase = col.dataset.fase; render(); command(async () => { await api('contactSave', { id: id, fase: col.dataset.fase, motivo: motivo }); await loadCrm(true); }, 'Movido a ' + col.dataset.fase); };
    });
  } };
};
function contactSheet(c) {
  const st = c || { nombre: '', tipo: 'Empresa', contacto: '', telefono: '', email: '', vehiculo: '', ubicacion: '', prioridad: 'B', origen: 'Manual' };
  sheet(c ? 'Editar prospecto' : 'Nuevo prospecto', '<label class="f" style="margin-top:0">Nombre o empresa</label><input class="in" id="pn" value="' + esc(st.nombre) + '">' +
    '<div class="two"><div><label class="f">Tipo</label><select class="in" id="pt"><option ' + (st.tipo === 'Empresa' ? 'selected' : '') + '>Empresa</option><option ' + (st.tipo === 'Particular' ? 'selected' : '') + '>Particular</option></select></div><div><label class="f">Prioridad</label><select class="in" id="pp">' + ['A', 'B', 'C'].map(x => '<option ' + (st.prioridad === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div></div>' +
    '<div class="two"><div><label class="f">Persona de contacto</label><input class="in" id="pc" value="' + esc(st.contacto) + '"></div><div><label class="f">Teléfono</label><input class="in" id="ptel" inputmode="tel" value="' + esc(st.telefono) + '"></div></div>' +
    '<label class="f">Correo</label><input class="in" id="pe" type="email" value="' + esc(st.email) + '">' +
    '<div class="two"><div><label class="f">Vehículos</label><input class="in" id="pv" value="' + esc(st.vehiculo) + '" placeholder="Flota de campers"></div><div><label class="f">Zona</label><input class="in" id="pz" value="' + esc(st.ubicacion) + '"></div></div>' +
    '<label class="f">Origen</label><input class="in" id="po" value="' + esc(st.origen) + '" placeholder="Web, recomendación, feria…">' +
    (typeof comerciales === 'function' && comerciales().length ? '<label class="f">Lo lleva</label><select class="in" id="presp">' + comerciales().map(u => '<option value="' + esc(u.id) + '"' + (u.id === ((c && c.responsable) || me().id) ? ' selected' : '') + '>' + esc(u.nombre) + '</option>').join('') + '</select>' : '') +
    (c ? '' : '<label class="f">Primera acción</label><input class="in" id="pa" placeholder="Llamar para presentarnos"><label class="f">Fecha</label><input type="date" class="in" id="pd" value="' + shiftDay(madridDay(), 1) + '">') +
    '<div class="actions"><button class="btn" id="psv">Guardar</button></div>', (el, close) => {
    $('#psv', el).onclick = async () => {
      const body = { id: c ? c.id : '', nombre: $('#pn', el).value, tipo: $('#pt', el).value, prioridad: $('#pp', el).value, contacto: $('#pc', el).value, telefono: $('#ptel', el).value, email: $('#pe', el).value, vehiculo: $('#pv', el).value, ubicacion: $('#pz', el).value, origen: $('#po', el).value }; if ($('#presp', el)) body.responsable = $('#presp', el).value;
      if (!c) { body.proxAccion = $('#pa', el).value; body.proxFecha = $('#pd', el).value; body.fase = 'Nuevo'; }
      if (!body.nombre.trim()) return toast('Indica el nombre.', true);
      let r;
      if (await command(async () => { r = await api('contactSave', body); }, 'Guardado')) { close(); await loadCrm(true); go('contacto/' + r.id); }
    };
  });
}
VIEWS.contacto = function (r) {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Prospecto');
  const c = C.contact(r.id);
  if (!c) return { title: 'Prospecto', back: true, html: empty('target', 'No encontrado', 'Puede que se haya convertido en cliente.') };
  if (c.cliente) { setTimeout(() => location.replace('#/ficha/' + c.cliente)); return { title: 'Cliente', back: true, html: '' }; }
  const quotes = (S.crm.presupuestos || []).filter(p => p.contacto === c.id);
  if (!S.sols) loadSols();
  const csols = (S.sols || []).filter(x => x.contacto === c.id);
  const html =
    '<div class="fhero"><span class="cav lg">' + esc(initials(c.nombre)) + '</span><div class="grow" style="min-width:0"><h1>' + esc(c.nombre) + '</h1><div class="cchips"><span class="cc l">' + esc(c.tipo || 'Prospecto') + '</span><span class="cc l">' + esc(c.fase) + '</span>' + (c.prioridad === 'A' ? '<span class="cc l">Prioridad A</span>' : '') + '</div><p>' + [c.contacto && 'Contacto: ' + c.contacto, c.origen && 'Origen: ' + c.origen].filter(Boolean).map(esc).join(' · ') + '</p></div>' + (VK(c.vehiculo) ? veh(VK(c.vehiculo), 'fv') : '') + '<button class="iconbtn" id="ced" aria-label="Editar datos">' + icon('edit') + '</button></div>' +
    nextCard(c.proxAccion, c.proxFecha, 'cnext') +
    '<div class="card">' + contactRows(c.telefono, c.email, c.ubicacion) + (c.vehiculo ? '<p class="small muted" style="margin:8px 0 0">Vehículos: ' + esc(c.vehiculo) + '</p>' : '') +
    '<label class="f">Fase</label><div class="chips" id="cf">' + S.crm.fases.filter(f => f !== 'Ganado').map(f => '<button type="button" data-f="' + esc(f) + '" class="' + (c.fase === f ? 'on' : '') + '">' + esc(f) + '</button>').join('') + '</div></div>' +
    (csols.length ? '<div class="card" style="border:2px solid var(--green)"><h2>Sus solicitudes desde la app</h2><div class="list">' + csols.map(x => rowLink('solicitud/' + x.id, esc(x.numero + ' · ' + x.resumen), esc(money(x.total) + (x.dia ? ' · día ' + fDate(x.dia + 'T12:00:00Z') : x.propuesto ? ' · propone ' + fDate(x.propuesto + 'T12:00:00Z') : '')), solChip(x.estado))).join('') + '</div></div>' : '') +
    '<div class="card resumen"><div class="row between"><h2>Resumen</h2>' + whenChip(c.proxFecha) + '</div><p class="small muted" style="margin-top:4px">' + esc(resumen(c).estado) + '</p><div class="todo" style="margin-top:8px">' + icon('chev', 's') + '<span><b>Qué hacer:</b> ' + esc(resumen(c).hacer) + '</span></div>' +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm green grow" id="cnote">' + icon('plus', 's') + 'Registrar contacto</button>' + (c.revisar ? '<button class="btn sm ghost" id="crev">' + icon('check', 's') + 'Revisado</button>' : '') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>Presupuestos</h2><button class="btn sm ghost" id="cq">' + icon('plus', 's') + 'Nuevo</button></div><div class="list">' + (quotes.length ? quotes.map(quoteRow).join('') : '<p class="small muted" style="padding:6px 0">Aún no hay presupuestos.</p>') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>Comentarios</h2><span class="tiny muted">Lápiz para corregir</span></div><div style="margin-top:8px">' + timeline(c.notas, { kind: 'contacto', id: c.id }) + '</div></div>' +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="btn green grow" id="cconv">' + icon('check') + 'Convertir en cliente</button><button class="btn danger" id="carch">' + icon('archive') + 'Archivar</button></div>' +
    '<p class="tiny muted" style="margin-top:8px">Conviértelo en cliente cuando acepte o haga su primer servicio. A partir de ahí aparecerá en Operaciones para registrar vehículos.</p>' +
    '<button class="btn ghost wide" id="cdel" style="margin-top:14px;color:var(--bad)">' + icon('trash', 's') + 'Eliminar (solo pruebas o duplicados)</button>';
  return { title: 'Prospecto', back: true, html: html, mount: el => {
    $('#ced', el).onclick = () => contactSheet(c);
    bindNoteEdit(el, c.notas); bindCopy(el);
    $('#cnext', el).onclick = () => sheet('Próxima acción', '<label class="f" style="margin-top:0">Qué hay que hacer</label><input class="in" id="nxa" value="' + esc(c.proxAccion || '') + '" placeholder="Llamar para cerrar fecha"><label class="f">Cuándo</label><input class="in" type="date" id="nxf" value="' + esc(c.proxFecha || shiftDay(madridDay(), 1)) + '"><div class="chips" style="margin-top:6px">' + [[1, 'Mañana'], [3, 'En 3 días'], [7, 'En una semana'], [30, 'En un mes']].map(x => '<button type="button" data-nd="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><div class="actions"><button class="btn" id="nxok">Guardar</button></div>', (sh, close) => {
      $$('[data-nd]', sh).forEach(b => b.onclick = () => { $('#nxf', sh).value = shiftDay(madridDay(), Number(b.dataset.nd)); });
      $('#nxok', sh).onclick = async () => { if (!$('#nxa', sh).value.trim()) return toast('Escribe qué hay que hacer.', true); if (await command(async () => { await api('contactSave', { id: c.id, proxAccion: $('#nxa', sh).value, proxFecha: $('#nxf', sh).value }); await loadCrm(true); }, 'Próxima acción guardada')) { close(); render(); } };
    });
    $('#cdel', el).onclick = async () => { if (!(await confirmSheet('Eliminar ' + c.nombre, 'Se borra para siempre el prospecto' + (csols.length ? ', sus ' + csols.length + ' solicitudes (con fotos y citas)' : '') + ' y sus presupuestos. Úsalo solo con pruebas o duplicados; para los reales, mejor «Archivar».', 'Eliminar', true))) return; if (await command(async () => { await api('contactDelete', { id: c.id }); S.sols = null; await loadCrm(true); }, 'Eliminado')) go('comercial'); };
    $$('[data-f]', el).forEach(b => b.onclick = async () => { const motivo = b.dataset.f === 'Perdido' ? await motivoPerdido() : ''; if (motivo === null) return; command(async () => { await api('contactSave', { id: c.id, fase: b.dataset.f, motivo: motivo }); await loadCrm(true); render(); }, 'Fase actualizada'); });
    $('#cnote', el).onclick = () => noteSheet('Registrar contacto', body => api('contactNote', Object.assign({ id: c.id }, body)), true, c, { prospecto: true });
    const rv = $('#crev', el); if (rv) rv.onclick = () => command(async () => { await api('contactSave', { id: c.id, revisar: false }); await loadCrm(true); render(); }, 'Marcado como revisado');
    $('#cq', el).onclick = () => quoteSheet(null, { contacto: c.id, nombre: c.nombre });
    bindQuotes(el);
    $('#cconv', el).onclick = async () => { if (!(await confirmSheet('Convertir en cliente', c.nombre + ' pasará a Clientes y podrás registrar sus vehículos en Operaciones.', 'Convertir'))) return; let r; if (await command(async () => { r = await api('contactConvert', { id: c.id }); await sync(true); await loadCrm(true); }, 'Ya es cliente')) go('ficha/' + r.cliente); };
    $('#carch', el).onclick = async () => { const why = await promptSheet('Archivar', 'Motivo (opcional)', { chips: ['No interesa', 'Sin respuesta', 'Fuera de zona', 'Duplicado'], ok: 'Archivar' }); if (why === null) return; if (await command(async () => { await api('contactSave', { id: c.id, fase: 'Archivado', revisar: false, nota: 'Archivado' + (why ? ': ' + why : ''), proxFecha: '' }); await loadCrm(true); }, 'Archivado')) go('comercial'); };
  } };
};

/* ---------- Presupuestos ---------- */
function quoteRow(p) {
  return '<div class="li"><div class="grow" style="min-width:0"><b>' + esc(p.numero) + ' · ' + C.eur(p.total) + '</b><div class="small muted">' + C.d(p.fecha) + ' · ' + esc((p.lineas || []).map(l => l.concepto).join(', ')).slice(0, 90) + '</div></div>' +
    '<select class="in sm-sel" data-qs="' + esc(p.id) + '">' + ['Enviado', 'Aceptado', 'Rechazado'].map(x => '<option ' + (p.estado === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select>' +
    (p.archivo ? '<button class="iconbtn" data-qd="' + esc(p.id) + '" aria-label="Descargar">' + icon('download') + '</button>' : '') + '<button class="iconbtn" data-qe="' + esc(p.id) + '" aria-label="Editar">' + icon('edit') + '</button></div>';
}
function bindQuotes(el) {
  $$('[data-qs]', el).forEach(s => s.onchange = () => command(async () => { await api('quoteState', { id: s.dataset.qs, estado: s.value }); await loadCrm(true); render(); }, 'Actualizado'));
  $$('[data-qd]', el).forEach(b => b.onclick = () => docDownload('presupuesto', b.dataset.qd));
  $$('[data-qe]', el).forEach(b => b.onclick = () => { const p = S.crm.presupuestos.find(x => x.id === b.dataset.qe); quoteSheet(p, { contacto: p.contacto, cliente: p.cliente, nombre: p.datos && p.datos.nombre }); });
}
function docDownload(tipo, id) { return command(async () => { const v = await api('docFile', { tipo: tipo, id: id }, 90000); download(v.name, new Blob([Uint8Array.from(atob(v.data), c => c.charCodeAt(0))], { type: 'application/pdf' })); }, 'Descargado'); }
function linesEditor(lines, opts) {
  opts = opts || {};
  return '<div id="lns">' + lines.map((l, i) => '<div class="lnr" data-i="' + i + '">' + (opts.fecha ? '<input type="date" class="in" data-k="fecha" value="' + esc(l.fecha || '') + '">' : '') + '<input class="in" data-k="ref" placeholder="' + (opts.fecha ? 'Matrícula' : 'Detalle') + '" value="' + esc(l.ref || '') + '"><input class="in grow2" data-k="concepto" placeholder="Concepto" value="' + esc(l.concepto || '') + '"><input class="in num" data-k="cantidad" inputmode="decimal" value="' + esc(l.cantidad || 1) + '"><input class="in num" data-k="precio" inputmode="decimal" placeholder="Precio" value="' + esc(l.precio === '' || l.precio == null ? '' : String(l.precio).replace('.', ',')) + '"><button type="button" class="iconbtn" data-del="' + i + '" aria-label="Quitar">' + icon('x', 's') + '</button></div>').join('') + '</div><button type="button" class="btn sm soft" id="ladd" style="margin-top:6px">' + icon('plus', 's') + 'Añadir línea</button>';
}
function readLines(el, lines) {
  $$('.lnr', el).forEach(r => { const l = lines[Number(r.dataset.i)]; $$('[data-k]', r).forEach(i => { l[i.dataset.k] = i.dataset.k === 'precio' || i.dataset.k === 'cantidad' ? (i.value.trim() === '' ? '' : C.num(i.value)) : i.value; }); });
  return lines;
}
function quoteSheet(p, who) {
  const st = p ? JSON.parse(JSON.stringify(p)) : { lineas: [{ concepto: '', cantidad: 1, precio: '' }], ivaPct: 21, validez: 30, notas: '' };
  const draw = () => sheet((p ? 'Editar ' : 'Nuevo ') + 'presupuesto · ' + (who.nombre || ''), '<p class="small muted" style="margin-bottom:6px">Precios sin IVA. El PDF lleva tu logo y marca de agua y se guarda en su carpeta de Drive.</p>' + linesEditor(st.lineas) +
    '<div class="two"><div><label class="f">IVA %</label><input class="in" id="qi" inputmode="decimal" value="' + esc(st.ivaPct) + '"></div><div><label class="f">Validez (días)</label><input class="in" id="qv" inputmode="numeric" value="' + esc(st.validez) + '"></div></div>' +
    '<label class="f">Notas y condiciones</label><textarea class="in" id="qn" placeholder="Desplazamiento incluido…">' + esc(st.notas || '') + '</textarea><div class="tot-l" id="qt"></div>' +
    '<div class="actions"><button class="btn" id="qsv">' + icon('file') + (p ? 'Guardar y rehacer PDF' : 'Crear presupuesto') + '</button></div>', (el, close) => {
    const upd = () => { readLines(el, st.lineas); const b = st.lineas.reduce((n, l) => n + C.num(l.cantidad || 1) * C.num(l.precio), 0), iv = b * C.num($('#qi', el).value) / 100; $('#qt', el).innerHTML = 'Base <b>' + C.eur(b) + '</b> · IVA ' + C.eur(iv) + ' · Total <b>' + C.eur(b + iv) + '</b>'; };
    el.oninput = upd; upd();
    $('#ladd', el).onclick = () => { readLines(el, st.lineas); st.lineas.push({ concepto: '', cantidad: 1, precio: '' }); close(); draw(); };
    $$('[data-del]', el).forEach(b => b.onclick = () => { readLines(el, st.lineas); st.lineas.splice(Number(b.dataset.del), 1); if (!st.lineas.length) st.lineas.push({ concepto: '', cantidad: 1, precio: '' }); close(); draw(); });
    $('#qsv', el).onclick = async () => {
      readLines(el, st.lineas);
      const body = { id: p ? p.id : '', contacto: who.contacto || '', cliente: who.cliente || '', lineas: st.lineas.filter(l => l.concepto), ivaPct: $('#qi', el).value, validez: $('#qv', el).value, notas: $('#qn', el).value };
      if (!body.lineas.length) return toast('Añade al menos un concepto.', true);
      if (await command(async () => { await api('quoteSave', body, 90000); await loadCrm(true); }, 'Presupuesto guardado en Drive')) { close(); render(); }
    };
  });
  draw();
}

/* ---------- Clientes (ficha completa) ---------- */
VIEWS.clientes = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Clientes');
  loadCrm();
  const q = norm(S.ui.clQ || ''), ano = C.hoy().slice(0, 4);
  const fs = C.facturas();
  const cs = S.crm.clientes.filter(c => c.activo && matchCli(c, S.ui.clQ))
    .map(c => Object.assign({}, c, { fac: fs.filter(f => f.cliente === c.id && String(f.fecha).slice(0, 4) === ano).reduce((n, f) => n + C.num(f.imponible), 0), pend: fs.filter(f => f.cliente === c.id).reduce((n, f) => n + C.pendiente(f), 0) }))
    .sort((a, b) => b.fac - a.fac || a.nombre.localeCompare(b.nombre, 'es'));
  const html = '<div class="row" style="gap:8px"><div class="search grow"><input class="in" id="clq" type="search" placeholder="Buscar por nombre, teléfono o correo" value="' + esc(S.ui.clQ || '') + '"></div><button class="btn green" id="clnew">' + icon('plus') + '<span class="hide-s">Cliente</span></button></div>' +
    (() => {
      const row = c => rowLink('ficha/' + c.id, esc(c.nombre), (c.ultimo ? 'Último servicio ' + C.dShort(c.ultimo) + ' · ' + ritmoTxt(c.ritmo) : 'Sin servicios en la app') + ' · ' + C.eur0(c.fac) + ' en ' + ano + (c.pend > 0.01 ? ' · <span style="color:var(--warn)">pendiente ' + C.eur0(c.pend) + '</span>' : ''), ritmoChip(c));
      const isCol = c => c.colab && c.colab.activo, solo = c => isCol(c) && c.colab.solo;
      const grupos = [['part', 'Particulares', 'user', cs.filter(c => c.tipo !== 'empresa' && !solo(c))], ['emp', 'Empresas', 'building', cs.filter(c => c.tipo === 'empresa' && !solo(c))], ['col', 'Colaboradores', 'users', cs.filter(isCol)]];
      const prosp = C.activos().length;
      return '<div class="kpis k4" style="margin-top:10px">' + grupos.map(g => '<button class="kpi" data-kc="' + g[0] + '" style="cursor:pointer;text-align:left;border:' + (S.ui['cl_' + g[0]] ? '2px solid var(--navy)' : '1px solid var(--line)') + '"><small>' + g[1] + '</small><b>' + g[3].length + '</b></button>').join('') + '<button class="kpi" data-kc="pros" style="cursor:pointer;text-align:left"><small>Prospectos</small><b>' + prosp + '</b></button></div>' +
        grupos.map(g => '<details class="card" style="margin-top:10px;padding:10px 14px"' + (S.ui['cl_' + g[0]] || q ? ' open' : '') + ' data-cl="' + g[0] + '"><summary class="row" style="gap:8px;cursor:pointer;list-style:none"><span class="ic">' + icon(g[2]) + '</span><b class="grow">' + g[1] + '</b><span class="chip">' + g[3].length + '</span>' + icon('chev', 's') + '</summary><div class="list" style="margin-top:6px">' + (g[3].length ? g[3].map(row).join('') : '<p class="small muted">' + (g[0] === 'col' ? 'Aún no hay colaboradores. Crea uno con el botón de abajo o desde la ficha de un cliente («Hacer colaborador»).' : 'Ninguno.') + '</p>') + (g[0] === 'col' ? '<div id="colsol"></div><button class="btn sm soft" id="colnew" style="margin-top:8px">' + icon('plus', 's') + 'Colaborador (solo colabora, p. ej. un taller)</button>' : '') + '</div></details>').join('') +
        '<a class="card row" href="#/comercial" style="margin-top:10px;padding:12px 14px;gap:8px;text-decoration:none;color:inherit"><span class="ic">' + icon('tasks') + '</span><b class="grow">Prospectos</b><span class="chip">' + prosp + '</span><span class="small muted">En Comercial</span>' + icon('chev', 's') + '</a>';
    })() +
    '<p class="tiny muted" style="margin-top:8px">Un cliente es quien ya ha hecho algún servicio. Los que aún no, están en Comercial. El ritmo se calcula solo con sus servicios, y puedes fijarlo a mano en su ficha.</p>';
  return { title: 'Clientes', html: html, mount: el => {
    const qi = $('#clq', el); qi.oninput = () => { S.ui.clQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { render(); const n = $('#clq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    $('#clnew', el).onclick = () => editClient(null);
    $$('[data-cl]', el).forEach(d => d.ontoggle = () => { S.ui['cl_' + d.dataset.cl] = d.open; });
    $$('[data-kc]', el).forEach(b => b.onclick = () => { const k = b.dataset.kc; if (k === 'pros') return go('comercial'); ['part', 'emp', 'col'].forEach(x => { S.ui['cl_' + x] = x === k; }); render(); setTimeout(() => { const d = $('[data-cl="' + k + '"]'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); });
    (async () => { const box = $('#colsol', el); if (!box) return; let L; try { L = await api('colabSolicitudes', {}); } catch (e) { return; } if (!L.length) return;
      if (!S.ui.cl_col) { S.ui.cl_col = true; const d = $('[data-cl="col"]', el); if (d) d.open = true; }
      box.innerHTML = '<div class="banner warn" style="margin:6px 0;display:block"><b>' + L.length + ' quiere' + (L.length > 1 ? 'n' : '') + ' ser colaborador' + (L.length > 1 ? 'es' : '') + '</b>' + L.map(x => '<div style="border-top:1px solid rgba(0,0,0,.08);margin-top:8px;padding-top:8px"><b>' + esc(x.nombre) + '</b> <span class="small muted">' + esc([x.telefono, x.email].filter(Boolean).join(' · ')) + '</span>' + (x.como ? '<div class="small">Lo moverá: ' + esc(x.como) + '</div>' : '') + (x.nota ? '<div class="small">«' + esc(x.nota) + '»</div>' : '') + '<div class="small muted">Cobro: ' + esc(x.cobro ? x.cobro.metodo : '') + '</div><div class="row" style="gap:6px;margin-top:6px"><button class="btn sm green" data-cap="' + esc(x.id) + '">' + icon('check', 's') + 'Aprobar</button><button class="btn sm ghost" data-crej="' + esc(x.id) + '">Rechazar</button></div></div>').join('') + '</div>';
      $$('[data-cap]', box).forEach(b => b.onclick = async () => { if (!(await confirmSheet('Aprobar colaborador', 'Comisión por tramos: 10 % hasta 2.000 €, 12 % desde 2.000 € y 15 % desde 5.000 € al año, con 100 € de premio. Le llega un correo para aceptar las condiciones y activar su enlace.', 'Aprobar'))) return; let r; if (await command(async () => { r = await api('colabAprobar', { cuenta: b.dataset.cap }); await loadCrm(true); }, 'Colaborador aprobado')) go('ficha/' + r.id); });
      $$('[data-crej]', box).forEach(b => b.onclick = async () => { const m = await promptSheet('Rechazar solicitud', 'Motivo (se lo enviamos con educación; opcional)', { ok: 'Rechazar' }); if (m === null) return; if (await command(async () => { await api('colabAprobar', { cuenta: b.dataset.crej, rechazar: true, motivo: m }); }, 'Solicitud rechazada')) render(); });
    })();
    const cn = $('#colnew', el); if (cn) cn.onclick = () => sheet('Nuevo colaborador', '<p class="small muted" style="margin-top:0">Para quien solo te trae clientes (un taller, un camping…). Si ya es cliente, hazlo desde su ficha.</p><label class="f">Nombre o empresa</label><input class="in" id="nn"><label class="f">Teléfono</label><input class="in" id="nt" inputmode="tel"><label class="f">Correo</label><input class="in" id="ne" type="email"><label class="f">Comisión</label><p class="tiny muted" style="margin:0 0 4px">Déjalo vacío para la comisión por tramos (10/12/15 % y premio). Pon un número solo si pactáis un % fijo.</p><input class="in" id="np" inputmode="decimal" placeholder="Por tramos"><div class="actions"><button class="btn" id="nok">Crear</button></div>', (sh, close) => {
      $('#nok', sh).onclick = async () => { if (!$('#nn', sh).value.trim()) return toast('Indica el nombre.', true); let r; if (await command(async () => { r = await api('colabSave', { nuevo: true, nombre: $('#nn', sh).value, telefono: $('#nt', sh).value, email: $('#ne', sh).value, pct: $('#np', sh).value, tramos: !$('#np', sh).value.trim(), solo: true }); await loadCrm(true); }, 'Colaborador creado')) { close(); go('ficha/' + r.id); } };
    });
  } };
};
VIEWS.ficha = function (r) {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Cliente');
  const c = C.client(r.id);
  if (!c) { loadCrm(true); return { title: 'Cliente', back: true, html: empty('building', 'Cargando cliente…', '') }; }
  const ano = C.hoy().slice(0, 4), fs = S.crm.facturas.filter(f => f.cliente === c.id).sort((a, b) => String(b.numero).localeCompare(String(a.numero)));
  const facAno = fs.filter(f => f.estado !== 'Anulada' && String(f.fecha).slice(0, 4) === ano).reduce((n, f) => n + C.num(f.imponible), 0);
  const pend = fs.reduce((n, f) => n + C.pendiente(f), 0);
  const crm = c.crm || {};
  const quotes = (S.crm.presupuestos || []).filter(p => p.cliente === c.id);
  if (!S.sols) loadSols();
  const fsols = (S.sols || []).filter(x => x.cliente === c.id);
  const op = D.clients().find(x => x.id === c.id);
  const html =
    '<div class="card"><div class="row between" style="align-items:flex-start"><div class="grow"><h1 style="font-size:18px">' + esc(c.nombre) + '</h1><p class="small muted">' + [c.tipo === 'empresa' ? 'Empresa' : 'Particular', c.nif && 'NIF ' + c.nif, c.direccion].filter(Boolean).map(esc).join(' · ') + '</p></div>' + ritmoChip(c) + '</div>' +
    '<div style="margin-top:10px">' + contactRows(c.telefono, c.email, c.direccion) + '</div>' + (c.tipo === 'particular' || (c.colab && c.colab.activo) ? '<button class="btn sm ghost" id="fprev" style="margin-top:8px">' + icon('eye', 's') + (c.tipo !== 'particular' ? 'Ver su área de colaborador' : 'Ver como este cliente') + '</button>' : '') + '</div>' +
    '<div class="kpis k4" style="margin-top:10px"><div class="kpi"><small>Facturado ' + ano + '</small><b>' + C.eur0(facAno) + '</b></div><div class="kpi ' + (pend > 0.01 ? 'alert' : '') + '"><small>Pendiente</small><b>' + C.eur0(pend) + '</b></div><div class="kpi"><small>Servicios 90 días</small><b>' + (c.n90 || 0) + '</b></div><div class="kpi"><small>Ritmo</small><b style="font-size:15px">' + ritmoTxt(c.ritmo) + '</b><small class="tiny muted">' + (c.dias != null ? 'último hace ' + c.dias + ' d' : 'sin servicios') + '</small></div></div>' +
    fs.filter(f => C.porFacturar(f) > 0.01).map(f => '<div class="banner warn" style="margin-top:10px">' + icon('euro') + '<span class="grow">Falta facturar el resto del anticipo ' + esc(f.numero) + ': <b>' + C.eur(C.porFacturar(f)) + '</b></span><button class="btn sm" data-fin="' + esc(f.id) + '">Factura final</button></div>').join('') +
    '<div style="margin-top:10px">' + nextCard(crm.proxAccion, crm.proxFecha, 'fseg') + '</div><div class="card" style="margin-top:10px">' + (!crm.proxAccion && c.estado === 'Se enfría' ? '<p class="small" style="margin:0 0 6px">Lleva más tiempo del habitual sin servicios: conviene preguntar qué tal.</p>' : '') +
    '<button class="btn sm green" id="fnote" style="margin-top:10px">' + icon('plus', 's') + 'Registrar contacto</button></div>' +
    '<div id="fbonos"></div>' +
    colabCard(c) +
    '<div class="card"><div class="row between"><h2>Vehículos</h2><button class="btn sm ghost" id="fveh">' + icon('plus', 's') + 'Añadir</button></div><div id="fvehl"><p class="small muted">Cargando…</p></div></div>' +
    (fsols.length ? '<div class="card"><h2>Solicitudes desde la app</h2><div class="list">' + fsols.map(x => rowLink('solicitud/' + x.id, esc(x.numero + ' · ' + x.resumen), esc(money(x.total) + (x.dia ? ' · día ' + fDate(x.dia + 'T12:00:00Z') : '')), solChip(x.estado))).join('') + '</div></div>' : '') +
    '<div class="card"><div class="row between"><h2>Facturas</h2><button class="btn sm ghost" id="finv">' + icon('plus', 's') + 'Crear factura</button></div><div class="list">' + (fs.length ? fs.slice(0, 12).map(facRow).join('') : '<p class="small muted" style="padding:6px 0">Sin facturas.</p>') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>Presupuestos</h2><button class="btn sm ghost" id="fq">' + icon('plus', 's') + 'Nuevo</button></div><div class="list">' + (quotes.length ? quotes.map(quoteRow).join('') : '<p class="small muted" style="padding:6px 0">Sin presupuestos.</p>') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>Comentarios</h2><span class="tiny muted">Lápiz para corregir</span></div><div style="margin-top:8px">' + timeline(crm.notas, { kind: 'cliente', id: c.id }) + '</div></div>' +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="btn ghost grow" id="fdat">' + icon('edit') + 'Datos fiscales y tarifas</button>' + (op ? '<button class="btn ghost grow" id="fop">' + icon('sliders') + 'Ajustes de operación</button>' : '') + '</div>' +
    '<button class="btn danger wide" id="fdel" style="margin-top:10px">' + icon('trash', 's') + 'Eliminar cliente y todo lo suyo</button><p class="tiny muted" style="margin-top:4px">Para pruebas o duplicados: borra servicios, solicitudes, citas, bonos, cuentas… Las facturas se guardan siempre.</p>';
  return { title: 'Cliente', back: true, html: html, mount: el => {
    const vehDraw = async () => { try { const l = await api('vehList', { cliente: c.id }); const b = $('#fvehl', el); if (b) b.innerHTML = l.length ? l.map(v => '<div class="li" style="display:flex;align-items:center;gap:8px"><div class="grow"><b>' + esc(v.matricula || 'Sin matrícula') + '</b><div class="small muted">' + esc([v.tipo, v.modelo].filter(Boolean).join(' · ')) + '</div></div><button class="iconbtn" data-ved="' + esc(v.id) + '" data-m="' + esc(v.matricula) + '" aria-label="Editar matrícula">' + icon('edit', 's') + '</button></div>').join('') : '<p class="small muted">Sin vehículos guardados.</p>'; $$('[data-ved]', el).forEach(x => x.onclick = async () => { const m = await promptSheet('Matrícula', 'Matrícula del vehículo', { placeholder: x.dataset.m || '1234 ABC', ok: 'Guardar' }); if (m === null) return; if (await command(() => api('vehSave', { id: x.dataset.ved, matricula: m }), 'Guardado')) vehDraw(); }); } catch (e) {} };
    vehDraw();
    $('#fveh', el).onclick = () => sheet('Añadir vehículo', '<label class="f" style="margin-top:0">Tipo</label><select class="in" id="vt">' + ['Mini camper', 'Camper mediana', 'Gran camper', 'Caravana pequeña', 'Caravana grande', 'Autocaravana perfilada', 'Autocaravana capuchina', 'Autocaravana integral', 'Turismo pequeño', 'Turismo mediano', 'Turismo grande / SUV', 'Furgoneta', 'Otro'].map(x => '<option>' + x + '</option>').join('') + '</select><label class="f">Marca y modelo</label><input class="in" id="vm"><label class="f">Matrícula</label><input class="in plate" id="vp"><div class="actions"><button class="btn" id="vgo">Guardar</button></div>', (sh, close) => { $('#vgo', sh).onclick = async () => { if (await command(() => api('vehSave', { cliente: c.id, tipo: $('#vt', sh).value, modelo: $('#vm', sh).value, matricula: $('#vp', sh).value }), 'Vehículo añadido')) { close(); vehDraw(); } }; });
    const fsg = $('#fseg', el); if (fsg) fsg.onclick = () => sheet('Seguimiento', '<p>' + esc(crm.proxAccion) + (crm.proxFecha ? ' · ' + esc(fDate(crm.proxFecha + 'T12:00:00Z')) : '') + '</p><label class="f">Cambiar acción</label><input class="in" id="sga" value="' + esc(crm.proxAccion) + '"><label class="f">Fecha</label><input class="in" type="date" id="sgf" value="' + esc(crm.proxFecha || '') + '"><div class="actions" style="flex-wrap:wrap;gap:8px"><button class="btn green" id="sgok">' + icon('check', 's') + 'Hecho</button><button class="btn" id="sgsv">Guardar cambios</button><button class="btn danger" id="sgdel">' + icon('trash', 's') + 'Eliminar</button></div>', (sh, close) => {
      const go2 = async (body, msg) => { if (await command(async () => { await api('clientCrm', Object.assign({ id: c.id }, body)); await loadCrm(true); }, msg)) { close(); render(); } };
      $('#sgok', sh).onclick = () => go2({ proxFecha: '', proxAccion: '', nota: 'Hecho: ' + crm.proxAccion }, 'Seguimiento hecho');
      $('#sgsv', sh).onclick = () => go2({ proxFecha: $('#sgf', sh).value, proxAccion: $('#sga', sh).value }, 'Seguimiento actualizado');
      $('#sgdel', sh).onclick = () => go2({ proxFecha: '', proxAccion: '' }, 'Seguimiento eliminado');
    });
    $('#fdel', el).onclick = async () => {
      let v; if (!(await command(async () => { v = await api('clientDelete', { id: c.id, ver: true }); }, ''))) return;
      const R = v.resumen, L = [['servicios', 'servicios (con sus fotos, tiempos e incidencias)'], ['solicitudes', 'solicitudes y citas'], ['presupuestos', 'presupuestos'], ['albaranes', 'albaranes'], ['bonosVales', 'bonos y vales'], ['vehiculos', 'vehículos'], ['cuentas', 'cuentas del área de clientes'], ['prospectos', 'fichas en Comercial'], ['accesosEmpresa', 'accesos de empresa (Equipo)'], ['comisiones', 'comisiones sin liquidar']].filter(x => R[x[0]]);
      sheet('Eliminar ' + c.nombre, '<p style="margin-top:0">Se borra <b>todo</b> lo de este cliente y desaparece de Inicio, Agenda y listas:</p>' + (L.length ? '<ul class="small" style="margin:6px 0 0 18px">' + L.map(x => '<li><b>' + R[x[0]] + '</b> ' + x[1] + '</li>').join('') + '</ul>' : '<p class="small muted">No tiene nada más asociado.</p>') +
        (R.facturas ? '<div class="banner warn" style="margin-top:10px">Tiene ' + R.facturas + ' factura' + (R.facturas > 1 ? 's' : '') + ': esas no se borran nunca (obligación legal). La ficha queda oculta solo para guardarlas.</div>' : '') +
        '<p class="small" style="margin-top:10px">No se puede deshacer. Úsalo con pruebas o duplicados. Para confirmar, escribe <b>BORRAR</b>:</p><input class="in" id="dconf" autocomplete="off" placeholder="BORRAR"><div class="actions"><button class="btn danger" id="dgo">' + icon('trash', 's') + 'Eliminar todo</button></div>', (sh, close) => {
        $('#dgo', sh).onclick = async () => { let r; if (await command(async () => { r = await api('clientDelete', { id: c.id, confirmar: $('#dconf', sh).value }, 90000); S.sols = null; await loadCrm(true); await sync(true); }, '')) { close(); toast(r.borrado ? 'Cliente eliminado con todo lo suyo' : 'Borrado todo menos sus facturas (ficha oculta)'); go('clientes'); } };
      });
    };
    mountColab(el, c); bindNoteEdit(el, crm.notas); bindCopy(el);
    (async () => { let W; try { W = S.wallet || await api('walletList', {}); } catch (e) { return; } const mails = String(c.email || '').toLowerCase().split(/[\s,;]+/).filter(Boolean); const l = (W.items || []).filter(m => m.cliente === c.id || (m.email && mails.indexOf(String(m.email).toLowerCase()) >= 0)); const box = $('#fbonos', el); if (!box || !l.length) return;
      box.innerHTML = '<div class="card" style="margin-top:10px"><div class="row between"><h2>Bonos y vales</h2><a class="link small" href="#/monedero">Gestionar</a></div><div class="list">' + l.map(m => '<div class="li" style="display:block"><b>' + esc(m.tipo === 'bono' ? (m.ref ? m.ref + ' · ' : '') + m.nombre : 'Vale ' + (m.codigo || m.ref || '')) + '</b> <span class="chip ' + (m.estado === 'Activo' || m.estado === 'Sin usar' ? 'ok' : m.estado === 'Pendiente de pago' ? 'warn' : '') + '">' + esc(m.estado) + '</span><div class="small muted">' + esc(m.tipo === 'bono' ? [m.usadas + ' de ' + m.visitas + ' visitas usadas', m.matricula, m.total ? 'pagado ' + money(m.pagado) + ' de ' + money(m.total) : '', (m.movs || []).filter(x => x.factura).length ? 'facturas ' + m.movs.filter(x => x.factura).map(x => x.factura).join(', ') : (m.pagado > 0 ? 'pagos sin facturar' : '')].filter(Boolean).join(' · ') : 'saldo ' + money(m.saldo)) + '</div></div>').join('') + '</div></div>'; })();
    const fpv = $('#fprev', el); if (fpv) fpv.onclick = async () => { const w = window.open('', '_blank'); try { const r = await api('clientPreview', { cliente: c.id }); if (w) w.location = r.url; else location.href = r.url; } catch (e) { if (w) w.close(); toast(e.message, true); } };
    $('#fnote', el).onclick = () => noteSheet('Registrar contacto', body => api('clientCrm', { id: c.id, nota: body.texto, canal: body.canal, proxAccion: body.proxAccion, proxFecha: body.proxFecha }), true, crm, { cliente: true });
    $('#finv', el).onclick = () => invoiceEditor(null, c.id);
    $$('[data-fin]', el).forEach(b => b.onclick = () => { const a = S.crm.facturas.find(x => x.id === b.dataset.fin); invoiceEditor(null, c.id, a); });
    $('#fq', el).onclick = () => quoteSheet(null, { cliente: c.id, nombre: c.nombre });
    bindQuotes(el); bindInvRows(el);
    $('#fdat', el).onclick = () => clientDataSheet(c);
    const fo = $('#fop', el); if (fo) fo.onclick = () => editClient(op);
  } };
};
function clientDataSheet(c) {
  const tipos = (D.clients().find(x => x.id === c.id) || {}).tipos || S.data.config.tiposGeneral || [];
  sheet('Datos de ' + c.nombre, '<div class="two"><div><label class="f" style="margin-top:0">NIF / CIF</label><input class="in" id="dn" value="' + esc(c.nif) + '"></div><div><label class="f" style="margin-top:0">Ritmo habitual (días)</label><input class="in" id="dr" inputmode="numeric" placeholder="Automático: ' + esc(c.ritmoAuto || '—') + '" value="' + esc(c.ritmoManual ? c.ritmo : '') + '"></div></div>' +
    '<label class="f">Dirección fiscal</label><input class="in" id="dd" value="' + esc(c.direccion) + '">' +
    '<label class="f">Tarifa por tipo de servicio (sin IVA)</label><p class="tiny muted">Se usa para rellenar las facturas automáticamente.</p>' +
    tipos.map(t => '<div class="row" style="gap:8px;margin-top:6px"><span class="grow small">' + esc(t) + '</span><input class="in num" data-tf="' + esc(t) + '" inputmode="decimal" style="max-width:110px" value="' + esc(c.tarifa && c.tarifa[t] ? String(c.tarifa[t]).replace('.', ',') : '') + '"></div>').join('') +
    '<div class="actions"><button class="btn" id="dsv">Guardar</button></div>', (el, close) => {
    $('#dsv', el).onclick = async () => {
      const tarifa = {}; $$('[data-tf]', el).forEach(i => { if (i.value.trim()) tarifa[i.dataset.tf] = C.num(i.value); });
      if (await command(async () => { await api('clientCrm', { id: c.id, nif: $('#dn', el).value, direccion: $('#dd', el).value, ritmo: $('#dr', el).value, tarifa: tarifa }); await loadCrm(true); }, 'Guardado')) { close(); render(); }
    };
  });
}

/* ---------- Facturas ---------- */
function facRow(f) {
  return '<div class="li" data-fac="' + esc(f.id) + '" style="cursor:pointer"><div class="grow" style="min-width:0"><b>' + esc(f.numero) + '</b> <span class="small muted">· ' + C.d(f.fecha) + '</span><div class="small muted ellipsis">' + esc(f.datos && f.datos.nombre) + (f.anticipo ? ' · anticipo ' + esc(f.anticipo.pct) + ' %' + (f.anticipo.final ? ' · cerrado' : ' · falta ' + C.eur0(C.porFacturar(f))) : '') + '</div></div><div style="text-align:right"><b class="small">' + C.eur(f.total) + '</b><div>' + factChip(f) + '</div></div></div>';
}
function bindInvRows(el) { $$('[data-fac]', el).forEach(r => r.onclick = () => invoiceSheet(S.crm.facturas.find(f => f.id === r.dataset.fac))); }
VIEWS.facturas = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Facturas');
  loadCrm();
  const tab = S.ui.facTab || 'todas', ano = S.ui.facAno || C.hoy().slice(0, 4);
  const all = S.crm.facturas.filter(f => String(f.fecha).slice(0, 4) === ano).sort((a, b) => String(b.numero).localeCompare(String(a.numero)));
  const list = tab === 'pend' ? all.filter(f => C.pendiente(f) > 0.01 || C.porFacturar(f) > 0.01) : all;
  const ok = all.filter(f => f.estado !== 'Anulada');
  const base = ok.reduce((n, f) => n + C.num(f.imponible), 0), pend = ok.reduce((n, f) => n + C.pendiente(f), 0), porF = S.crm.facturas.reduce((n, f) => n + C.porFacturar(f), 0);
  const years = Array.from(new Set(S.crm.facturas.map(f => String(f.fecha).slice(0, 4)).concat([C.hoy().slice(0, 4)]))).sort().reverse();
  const html = '<div class="kpis k4"><div class="kpi"><small>Facturas ' + ano + '</small><b>' + ok.length + '</b></div><div class="kpi"><small>Base imponible</small><b>' + C.eur0(base) + '</b></div><div class="kpi"><small>Total con IVA</small><b>' + C.eur0(ok.reduce((n, f) => n + C.num(f.total), 0)) + '</b></div><div class="kpi ' + (pend > 0.01 ? 'alert' : '') + '"><small>Por cobrar</small><b>' + C.eur0(pend) + '</b>' + (porF > 0.01 ? '<small class="tiny" style="color:var(--warn)">+ ' + C.eur0(porF) + ' por facturar</small>' : '') + '</div></div>' +
    '<div class="row" style="gap:8px;margin-top:12px"><div class="seg grow">' + [['todas', 'Todas'], ['pend', 'Pendientes']].map(t => '<button data-ft="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><select class="in" id="fy" style="width:auto">' + years.map(y => '<option ' + (y === ano ? 'selected' : '') + '>' + y + '</option>').join('') + '</select><button class="btn green" id="fnew">' + icon('plus') + '<span class="hide-s">Factura</span></button></div>' +
    '<div class="card list" style="padding:2px 14px;margin-top:10px">' + (list.length ? list.map(facRow).join('') : '<p class="small muted" style="padding:12px 0">No hay facturas.</p>') + '</div>' +
    '<p class="tiny muted" style="margin-top:8px">La numeración es correlativa y la pone la app: siguiente número <b>' + esc(nextInvNumber()) + '</b>. Cada PDF se guarda en tu carpeta de Facturas y en la del cliente.</p>';
  return { title: 'Facturas', html: html, mount: el => {
    $$('[data-ft]', el).forEach(b => b.onclick = () => { S.ui.facTab = b.dataset.ft; render(); });
    $('#fy', el).onchange = e => { S.ui.facAno = e.target.value; render(); };
    $('#fnew', el).onclick = () => invoiceEditor(null, '');
    bindInvRows(el);
  } };
};
function nextInvNumber() {
  const y = C.hoy().slice(0, 4); let max = 0;
  S.crm.facturas.forEach(f => { const m = String(f.numero).match(/^(\d{4})-(\d+)$/); if (m && m[1] === y) max = Math.max(max, Number(m[2])); });
  return y + '-' + String(max + 1).padStart(3, '0');
}
function invoiceSheet(f) {
  if (!f) return;
  const paid = C.pagado(f);
  sheet('Factura ' + f.numero, '<div class="row between"><div><b>' + esc(f.datos && f.datos.nombre) + '</b><div class="small muted">' + C.d(f.fecha) + (f.datos && f.datos.nif ? ' · ' + esc(f.datos.nif) : '') + '</div></div>' + factChip(f) + '</div>' +
    '<table class="t" style="margin-top:10px">' + (f.lineas || []).slice(0, 40).map(l => '<tr><td>' + esc(l.ref || '') + '<div class="tiny muted">' + esc(l.concepto) + '</div></td><td style="text-align:right;white-space:nowrap">' + C.eur(C.num(l.cantidad || 1) * C.num(l.precio)) + '</td></tr>').join('') + '</table>' +
    '<dl class="kv" style="margin-top:10px"><dt>Base</dt><dd>' + C.eur(f.imponible) + '</dd><dt>IVA ' + esc(f.ivaPct) + ' %</dt><dd>' + C.eur(f.iva) + '</dd>' + (C.num(f.retPct) ? '<dt>Retención</dt><dd>-' + C.eur(f.ret) + '</dd>' : '') + '<dt>Total</dt><dd><b>' + C.eur(f.total) + '</b></dd><dt>Cobrado</dt><dd>' + C.eur(paid) + (f.cobros || []).map(c => '<div class="tiny muted">' + C.d(c.fecha) + ' · ' + esc(c.metodo || '') + ' · ' + C.eur(c.importe) + '</div>').join('') + '</dd></dl>' +
    (f.notas ? '<p class="small muted" style="margin-top:8px">' + esc(f.notas) + '</p>' : '') +
    (f.anticipo ? '<div class="banner ' + (f.anticipo.final ? '' : 'warn') + '" style="margin-top:10px">' + icon('euro') + '<span class="grow">Anticipo del ' + esc(f.anticipo.pct) + ' % de un servicio de ' + C.eur(f.anticipo.totalBase) + ' + IVA. ' + (f.anticipo.final ? 'Resto ya facturado en ' + esc((S.crm.facturas.find(x => x.id === f.anticipo.final) || {}).numero || '') + '.' : 'Falta por facturar ' + C.eur(f.anticipo.restoBase) + ' + IVA = <b>' + C.eur(C.porFacturar(f)) + '</b>.') + '</span></div>' : '') +
    '<div class="actions" style="flex-wrap:wrap">' + (f.anticipo && !f.anticipo.final && f.estado !== 'Anulada' ? '<button class="btn green" id="ifin">' + icon('file') + 'Factura final</button>' : '') + (!f.anticipo && f.estado !== 'Anulada' ? '<button class="btn ghost" id="iant">Es un anticipo</button>' : '') + (f.archivo ? '<button class="btn ghost" id="idl">' + icon('download') + 'PDF</button>' : '') + (f.estado !== 'Anulada' && C.pendiente(f) > 0.01 ? '<button class="btn green" id="ipay">' + icon('check') + 'Registrar cobro</button>' : '') + (f.origen === 'App' && f.estado !== 'Anulada' ? '<button class="btn ghost" id="ied">' + icon('edit') + 'Corregir</button><button class="btn danger" id="ian">Anular</button>' : '') + (paid > 0 && f.estado !== 'Anulada' ? '<button class="btn ghost" id="iund">Deshacer cobros</button>' : '') + '</div>', (el, close) => {
    const b = id => $(id, el);
    if (b('#idl')) b('#idl').onclick = () => docDownload('factura', f.id);
    if (b('#ifin')) b('#ifin').onclick = () => { close(); invoiceEditor(null, f.cliente, f); };
    if (b('#iant')) b('#iant').onclick = async () => { const v = await promptSheet('Marcar ' + f.numero + ' como anticipo', 'Precio total del servicio, sin IVA (lo facturado aquí es ' + C.eur(f.imponible) + ')', { ok: 'Guardar' }); if (v === null) return; if (await command(async () => { await api('invoiceAnticipo', { id: f.id, totalBase: C.num(v) }); await loadCrm(true); }, 'Marcado como anticipo')) { close(); render(); } };
    if (b('#ipay')) b('#ipay').onclick = () => { close(); paySheet(f); };
    if (b('#ied')) b('#ied').onclick = () => { close(); invoiceEditor(f, f.cliente); };
    if (b('#ian')) b('#ian').onclick = async () => { const m = await promptSheet('Anular factura ' + f.numero, 'Motivo', { ok: 'Anular' }); if (m === null) return; if (await command(async () => { await api('invoicePay', { id: f.id, anular: true, motivo: m }); await loadCrm(true); }, 'Factura anulada')) { close(); render(); } };
    if (b('#iund')) b('#iund').onclick = async () => { if (await command(async () => { await api('invoicePay', { id: f.id, deshacer: true }); await loadCrm(true); }, 'Cobros quitados')) { close(); render(); } };
  });
}
function paySheet(f) {
  sheet('Cobro · ' + f.numero, '<div class="two"><div><label class="f" style="margin-top:0">Importe</label><input class="in" id="pi" inputmode="decimal" value="' + String(C.pendiente(f).toFixed(2)).replace('.', ',') + '"></div><div><label class="f" style="margin-top:0">Fecha</label><input type="date" class="in" id="pf" value="' + madridDay() + '"></div></div>' +
    '<label class="f">Forma de pago</label><div class="chips" id="pm">' + ['Transferencia', 'Bizum', 'Efectivo', 'Tarjeta'].map((m, i) => '<button type="button" data-m="' + m + '" class="' + (i ? '' : 'on') + '">' + m + '</button>').join('') + '</div>' +
    '<div class="actions"><button class="btn green" id="psv">Registrar cobro</button></div>', (el, close) => {
    let m = 'Transferencia';
    $$('[data-m]', el).forEach(b => b.onclick = () => { m = b.dataset.m; $$('[data-m]', el).forEach(x => x.classList.toggle('on', x === b)); });
    $('#psv', el).onclick = async () => { if (await command(async () => { await api('invoicePay', { id: f.id, importe: C.num($('#pi', el).value), fecha: $('#pf', el).value, metodo: m }); await loadCrm(true); }, 'Cobro registrado')) { close(); render(); } };
  });
}
function invoiceEditor(f, clientId, ant) {
  const cl = S.crm.clientes.filter(c => c.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const hoy = madridDay();
  const st = f ? JSON.parse(JSON.stringify(f)) : { cliente: clientId || (cl[0] || {}).id, fecha: hoy, lineas: [{ fecha: hoy, ref: '', concepto: '', cantidad: 1, precio: '' }], ivaPct: 21, retPct: 0, vence: '', notas: '', from: shiftDay(hoy, -6), to: hoy };
  if (ant) { st.lineas = [{ fecha: hoy, ref: '', concepto: 'Resto del servicio (' + (100 - C.num(ant.anticipo.pct)) + ' %) · anticipo en factura ' + ant.numero, cantidad: 1, precio: ant.anticipo.restoBase }]; st.ivaPct = ant.ivaPct; st.notas = 'Anticipo de ' + C.eur(ant.imponible) + ' + IVA facturado en ' + ant.numero + '.'; }
  if (st.esAnticipo == null) st.esAnticipo = !!(f && f.anticipo); if (st.totalBase == null) st.totalBase = f && f.anticipo ? f.anticipo.totalBase : '';
  const draw = () => sheet(f ? 'Corregir factura ' + f.numero : 'Nueva factura · ' + nextInvNumber(), (f ? '<div class="banner warn" style="margin-bottom:10px">' + icon('alert') + '<span>Úsalo solo para corregir errores antes de enviarla. El número no cambia y el PDF se rehace.</span></div>' : '') +
    '<div class="two"><div><label class="f" style="margin-top:0">Cliente</label><select class="in" id="ic" ' + (f ? 'disabled' : '') + '>' + cl.map(c => '<option value="' + esc(c.id) + '" ' + (c.id === st.cliente ? 'selected' : '') + '>' + esc(c.nombre) + '</option>').join('') + '</select></div><div><label class="f" style="margin-top:0">Fecha de emisión</label><input type="date" class="in" id="ifd" value="' + esc(st.fecha) + '" ' + (f ? 'disabled' : '') + '></div></div>' +
    (f ? '' : '<div class="card soft" style="margin-top:10px;padding:10px"><b class="small">Rellenar con servicios entregados</b><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><input type="date" class="in" id="ifr" value="' + esc(st.from) + '" style="flex:1;min-width:130px"><input type="date" class="in" id="ito" value="' + esc(st.to) + '" style="flex:1;min-width:130px"><button type="button" class="btn sm" id="iload">' + icon('download', 's') + 'Cargar</button></div><p class="tiny muted" style="margin-top:4px">Pone cada vehículo con su matrícula y la tarifa del cliente. Los ya facturados se marcan para que no se repitan.</p></div>') +
    '<div id="ifis"></div>' +
    '<label class="f">Conceptos (precio sin IVA)</label>' + linesEditor(st.lineas, { fecha: true }) +
    '<div class="two"><div><label class="f">IVA %</label><input class="in" id="iiv" inputmode="decimal" value="' + esc(st.ivaPct) + '"></div><div><label class="f">Retención IRPF %</label><input class="in" id="irt" inputmode="decimal" value="' + esc(st.retPct || 0) + '"></div></div>' +
    '<div class="two"><div><label class="f">Vencimiento (opcional)</label><input type="date" class="in" id="ive" value="' + esc(st.vence || '') + '"></div><div><label class="f">Nota en la factura</label><input class="in" id="ino" value="' + esc(st.notas || '') + '" placeholder="Servicios del 16 al 19/11"></div></div>' +
    (ant ? '' : '<div class="row between" style="margin-top:14px"><div><b style="font-size:14px">Es un anticipo</b><p class="small muted">Para saber lo que queda por facturar al terminar.</p></div><label class="switch"><input type="checkbox" id="ian2" ' + (st.esAnticipo ? 'checked' : '') + '><span></span></label></div><div id="iantw" ' + (st.esAnticipo ? '' : 'hidden') + '><label class="f">Precio total del servicio (sin IVA)</label><input class="in" id="itb" inputmode="decimal" value="' + esc(st.totalBase === '' ? '' : String(st.totalBase).replace('.', ',')) + '" placeholder="450"></div>') +
    '<div class="tot-l" id="itot"></div><div class="actions"><button class="btn green" id="isv">' + icon('file') + (f ? 'Guardar y rehacer PDF' : 'Emitir factura') + '</button></div>', (el, close) => {
    const fis = () => { const c = cl.find(x => x.id === (f ? f.cliente : ($('#ic', el) || {}).value)) || {}, d0 = f && f.datos ? f.datos : {};
      const nif = d0.nif || c.nif || '', dir = d0.direccion || c.direccion || '';
      $('#ifis', el).innerHTML = '<div class="card soft" style="margin-top:10px;padding:10px 12px"><b class="small">Datos fiscales del cliente</b>' + (!nif && c.tipo === 'empresa' ? '<div class="banner warn" style="margin-top:6px">' + icon('alert') + '<span>Falta el CIF. Escríbelo aquí: se guarda también en su ficha.</span></div>' : '') +
        '<div class="two"><div><label class="f">NIF / CIF</label><input class="in" id="ifn" value="' + esc(nif) + '" placeholder="B12345678"></div><div><label class="f">Dirección fiscal</label><input class="in" id="ifdir" value="' + esc(dir) + '" placeholder="Calle, CP y población"></div></div></div>'; };
    fis(); const icSel = $('#ic', el); if (icSel) icSel.addEventListener('change', fis);
    const keep = () => { readLines(el, st.lineas); if (!f) { st.cliente = $('#ic', el).value; st.fecha = $('#ifd', el).value; st.from = $('#ifr', el).value; st.to = $('#ito', el).value; } st.ivaPct = $('#iiv', el).value; st.retPct = $('#irt', el).value; st.vence = $('#ive', el).value; st.notas = $('#ino', el).value; const ia = $('#ian2', el); if (ia) { st.esAnticipo = ia.checked; st.totalBase = $('#itb', el).value; $('#iantw', el).hidden = !ia.checked; } };
    const upd = () => { keep(); const b = st.lineas.reduce((n, l) => n + C.num(l.cantidad || 1) * C.num(l.precio), 0), iv = b * C.num(st.ivaPct) / 100, rt = b * C.num(st.retPct) / 100; $('#itot', el).innerHTML = 'Base <b>' + C.eur(b) + '</b> · IVA ' + C.eur(iv) + (rt ? ' · Ret. -' + C.eur(rt) : '') + ' · Total <b>' + C.eur(b + iv - rt) + '</b>'; };
    el.oninput = upd; upd();
    $('#ladd', el).onclick = () => { keep(); st.lineas.push({ fecha: st.fecha, ref: '', concepto: '', cantidad: 1, precio: '' }); close(); draw(); };
    $$('[data-del]', el).forEach(b => b.onclick = () => { keep(); st.lineas.splice(Number(b.dataset.del), 1); if (!st.lineas.length) st.lineas.push({ fecha: st.fecha, ref: '', concepto: '', cantidad: 1, precio: '' }); close(); draw(); });
    const ld = $('#iload', el); if (ld) ld.onclick = async () => {
      keep(); let r;
      if (!(await command(async () => { r = await api('invoiceDraft', { cliente: st.cliente, from: st.from, to: st.to }); }))) return;
      const nuevos = r.lineas.filter(l => !l.facturado), rep = r.lineas.length - nuevos.length;
      if (!r.lineas.length) return toast('No hay servicios entregados en esas fechas.', true);
      st.lineas = (nuevos.length ? nuevos : r.lineas).map(l => Object.assign({}, l));
      toast(nuevos.length + ' servicios cargados' + (rep ? ' · ' + rep + ' ya estaban facturados' : ''));
      close(); draw();
    };
    $('#isv', el).onclick = async () => {
      keep();
      const lines = st.lineas.filter(l => String(l.concepto || '').trim());
      if (!lines.length) return toast('Añade al menos un concepto.', true);
      if (lines.some(l => !(C.num(l.precio) > 0))) return toast('Falta el precio en alguna línea.', true);
      if (st.esAnticipo && !(C.num(st.totalBase) > lines.reduce((n, l) => n + C.num(l.cantidad || 1) * C.num(l.precio), 0))) return toast('Indica el precio total del servicio (mayor que el anticipo).', true);
      if (!f && !(await confirmSheet('Emitir factura ' + nextInvNumber(), 'Se creará con número correlativo y se guardará el PDF en Drive.', 'Emitir'))) return;
      let r;
      const fn = $('#ifn', el), fd2 = $('#ifdir', el), cli0 = cl.find(c => c.id === st.cliente) || {};
      if (fn && cli0.tipo === 'empresa' && !fn.value.trim() && !(await confirmSheet('Falta el CIF', cli0.nombre + ' es una empresa y la factura saldrá sin CIF. ¿Seguro que quieres emitirla así?', 'Emitir sin CIF'))) return fn.focus();
      if (await command(async () => { r = await api('invoiceSave', { id: f ? f.id : '', cliente: st.cliente, datos: fn ? { nombre: cli0.nombre || (f && f.datos && f.datos.nombre) || '', nif: fn.value, direccion: fd2.value } : undefined, fecha: st.fecha, lineas: lines, ivaPct: st.ivaPct, retPct: st.retPct, vence: st.vence, notas: st.notas, esAnticipo: ant ? undefined : !!st.esAnticipo, totalBase: C.num(st.totalBase), anticipoDe: ant ? ant.id : '' }, 120000); await loadCrm(true); }, f ? 'Factura corregida' : 'Factura ' + 'emitida')) { close(); render(); invoiceSheet(S.crm.facturas.find(x => x.id === r.id)); }
    };
  });
  draw();
}

/* ---------- Contabilidad ---------- */
function yearCalc(y) {
  y = String(y);
  const fs = C.facturas().filter(f => String(f.fecha).slice(0, 4) === y), mv = (S.crm.contabilidad || []).filter(m => String(m.fecha).slice(0, 4) === y);
  const g = mv.filter(m => m.tipo === 'Gasto');
  const ingresos = fs.reduce((n, f) => n + C.num(f.imponible), 0), gastosDed = g.filter(m => m.deducible === 'Sí').reduce((n, m) => n + C.num(m.imponible), 0);
  const rep = fs.reduce((n, f) => n + C.num(f.iva), 0), sop = g.filter(m => m.deducible !== 'Pendiente').reduce((n, m) => n + C.num(m.iva) * C.num(m.ivaDed) / 100, 0);
  const meses = Array.from({ length: 12 }, (_, i) => fs.filter(f => Number(String(f.fecha).slice(5, 7)) === i + 1).reduce((n, f) => n + C.num(f.imponible), 0));
  const pagos130 = mv.filter(m => m.tipo === 'Impuesto' && /130/.test(m.categoria + m.concepto)).reduce((n, m) => n + C.num(m.total), 0);
  return { ingresos: ingresos, gastos: g.reduce((n, m) => n + C.num(m.imponible), 0), gastosDed: gastosDed, beneficio: ingresos - gastosDed, rep: rep, sop: sop, iva: rep - sop, meses: meses, nFact: fs.length, pagos130: pagos130, pend: g.filter(m => m.deducible === 'Pendiente').length };
}
function yearCard() {
  const cur = Number(C.hoy().slice(0, 4)), y = Number(S.ui.panY || cur), a = yearCalc(y), b = yearCalc(y - 1), o = (S.crm.objetivos || {})[y] || {};
  const max = Math.max.apply(null, a.meses.concat(b.meses).concat([1]));
  const diff = b.ingresos ? Math.round(100 * (a.ingresos - b.ingresos) / b.ingresos) : null;
  const ended = y < cur;
  return '<div class="card" style="margin-top:12px"><div class="row between"><h2>' + icon('chart', 's') + ' Año ' + y + (ended ? ' · cierre' : '') + '</h2><div class="row" style="gap:4px">' + [cur - 1, cur].map(v => '<button class="btn sm ' + (v === y ? '' : 'ghost') + '" data-py="' + v + '">' + v + '</button>').join('') + '</div></div>' +
    '<div class="kpis k4" style="margin-top:10px"><div class="kpi"><small>Facturado (base)</small><b>' + C.eur0(a.ingresos) + '</b>' + (o.anual ? '<small class="tiny muted">' + Math.round(100 * a.ingresos / o.anual) + ' % del objetivo ' + C.eur0(o.anual) + '</small>' : '<small class="tiny muted">Sin objetivo para ' + y + '</small>') + '</div><div class="kpi"><small>Frente a ' + (y - 1) + '</small><b>' + (diff == null ? '—' : (diff >= 0 ? '+' : '') + diff + ' %') + '</b><small class="tiny muted">' + C.eur0(b.ingresos) + ' en ' + (y - 1) + '</small></div><div class="kpi"><small>Gastos deducibles</small><b>' + C.eur0(a.gastosDed) + '</b></div><div class="kpi"><small>Beneficio</small><b>' + C.eur0(a.beneficio) + '</b></div></div>' +
    '<div class="yr-bars">' + a.meses.map((v, i) => '<div><i class="prev" style="height:' + Math.round(100 * b.meses[i] / max) + '%" title="' + (y - 1) + ': ' + C.eur0(b.meses[i]) + '"></i><i style="height:' + Math.round(100 * v / max) + '%" title="' + y + ': ' + C.eur0(v) + '"></i></div>').join('') + '</div><div class="yr-lbl">' + 'EFMAMJJASOND'.split('').map(x => '<span>' + x + '</span>').join('') + '</div>' +
    '<div class="row small muted" style="gap:14px;margin-top:6px"><span><i class="dot" style="background:var(--green)"></i>' + y + '</span><span><i class="dot" style="background:#c9d6dc"></i>' + (y - 1) + '</span></div>' +
    '<details style="margin-top:10px"><summary class="link small" style="cursor:pointer">Resumen fiscal del año (orientativo)</summary><dl class="kv" style="margin-top:8px"><dt>Facturas emitidas</dt><dd>' + a.nFact + '</dd><dt>IVA repercutido</dt><dd>' + C.eur(a.rep) + '</dd><dt>IVA soportado deducible</dt><dd>' + C.eur(a.sop) + '</dd><dt><b>Resultado IVA del año (390)</b></dt><dd><b>' + C.eur(a.iva) + '</b></dd><dt>Rendimiento neto (renta)</dt><dd>' + C.eur(a.beneficio) + '</dd><dt>Pagos a cuenta 130</dt><dd>' + C.eur(a.pagos130) + '</dd></dl>' + (a.pend ? '<p class="tiny" style="color:var(--warn)">' + a.pend + ' gastos sin revisar no cuentan.</p>' : '') + '<p class="tiny muted">Cálculo orientativo con lo registrado. Confírmalo con tu gestor.</p></details></div>';
}
function quarterCalc(y, q) {
  const from = y + '-' + String((q - 1) * 3 + 1).padStart(2, '0') + '-01', to = q === 4 ? y + '-12-31' : shiftDay(y + '-' + String(q * 3 + 1).padStart(2, '0') + '-01', -1);
  const inQ = d => String(d).slice(0, 10) >= from && String(d).slice(0, 10) <= to, ytd = d => String(d).slice(0, 4) === String(y) && String(d).slice(0, 10) <= to;
  const fs = C.facturas(), mv = ((S.crm && S.crm.contabilidad) || []);
  const gastos = mv.filter(m => m.tipo === 'Gasto');
  const ingresos = fs.filter(f => inQ(f.fecha)).reduce((n, f) => n + C.num(f.imponible), 0);
  const repercutido = fs.filter(f => inQ(f.fecha)).reduce((n, f) => n + C.num(f.iva), 0);
  const gq = gastos.filter(m => inQ(m.fecha));
  const soportado = gq.filter(m => m.deducible !== 'Pendiente').reduce((n, m) => n + C.num(m.iva) * C.num(m.ivaDed) / 100, 0);
  const gastosDed = gq.filter(m => m.deducible === 'Sí').reduce((n, m) => n + C.num(m.imponible), 0);
  const ingY = fs.filter(f => ytd(f.fecha)).reduce((n, f) => n + C.num(f.imponible), 0);
  const gasY = gastos.filter(m => ytd(m.fecha) && m.deducible === 'Sí').reduce((n, m) => n + C.num(m.imponible), 0);
  const prev130 = mv.filter(m => m.tipo === 'Impuesto' && /130/.test(m.categoria + m.concepto) && ytd(m.fecha)).reduce((n, m) => n + C.num(m.total), 0);
  const ret = fs.filter(f => ytd(f.fecha)).reduce((n, f) => n + C.num(f.ret), 0);
  return { from: from, to: to, ingresos: ingresos, gastos: gq.reduce((n, m) => n + C.num(m.imponible), 0), gastosDed: gastosDed, beneficio: ingresos - gastosDed, repercutido: repercutido, soportado: soportado, iva303: repercutido - soportado, rend: ingY - gasY, m130: Math.max(0, (ingY - gasY) * 0.2 - prev130 - ret), prev130: prev130, pendientes: gq.filter(m => m.deducible === 'Pendiente').length };
}
/* v4.11 · Ajustes de inteligencia artificial (clave, Aurora, normas, pruebas) */
function iaSheet() {
  return sheet('Inteligencia artificial', '<p class="small muted" style="margin-top:0">' + (S.crm.ia ? 'Activada con tu clave de Google (no se muestra). La usan el asistente de contabilidad y la asistente de clientes.' : 'Desactivada.') + ' Pega una clave nueva para cambiarla.</p>' + (S.crm.iaErr ? '<div class="banner warn" style="margin:0 0 8px">' + icon('alert') + '<span class="small">Último aviso de Google: ' + esc(S.crm.iaErr) + '</span></div>' : '') + (S.crm.ia ? '<button class="btn ghost wide" id="iatest" style="margin-bottom:10px">' + icon('refresh', 's') + 'Probar la conexión</button><div id="iares"></div>' : '') + '<input class="in" id="iak2" autocomplete="off" placeholder="Pega aquí la clave"><div class="actions">' + (S.crm.ia ? '<button class="btn danger" id="iaoff">Desactivar</button>' : '') + '<button class="btn" id="iaok">Guardar clave</button></div>' +
      (S.crm.ia ? '<label class="f">Nombre de la asistente de clientes</label><div class="row" style="gap:8px"><input class="in grow" id="asn" value="' + esc(S.crm.asisNombre || 'Aurora') + '" maxlength="20"><button class="btn ghost" id="asnok">Guardar</button></div><label class="f">Cómo quieres que venda ' + esc(S.crm.asisNombre || 'Aurora') + ' <span class="tiny muted">(normas tuyas, tienen prioridad)</span></label><textarea class="in" id="asx" rows="5" placeholder="Ej.: Si el cliente duda, ofrécele mandar fotos. Los sábados no trabajamos. En flotas que llamen a Enrique.">' + esc(S.crm.asisExtra || '') + '</textarea><button class="btn ghost wide" id="asxok" style="margin-top:6px">Guardar normas</button><div class="row" style="gap:8px;margin-top:10px"><input class="in grow" id="asq0" value="q haceis?" aria-label="Pregunta de prueba"><button class="btn ghost" id="astest">Probar ' + esc(S.crm.asisNombre || 'Aurora') + '</button></div><div id="asres"></div><button class="btn ghost wide" style="margin-top:10px" id="aslog">' + icon('chat', 's') + 'Ver qué preguntan los clientes</button>' : ''), (sh, close) => {
      const it = $('#iatest', sh); if (it) it.onclick = async () => { it.disabled = true; $('#iares', sh).innerHTML = '<p class="small muted">Probando…</p>'; try { const r = await api('crmSettings', { iaTest: true }, 90000); const p = r.prueba || {}; $('#iares', sh).innerHTML = p.ok ? '<div class="banner ok" style="margin-bottom:10px">' + icon('check') + '<span class="small">Funciona (' + esc(p.modelo) + '): «' + esc(p.texto) + '»</span></div>' : '<div class="banner bad" style="margin-bottom:10px">' + icon('alert') + '<span class="small">No funciona. ' + esc(p.error) + '</span></div>'; } catch (e) { $('#iares', sh).innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; } it.disabled = false; };
      const asn = $('#asnok', sh); if (asn) asn.onclick = async () => { if (await command(async () => { await api('crmSettings', { asisNombre: $('#asn', sh).value }); await loadCrm(true); }, 'Nombre guardado')) { close(); render(); } };
      const asx = $('#asxok', sh); if (asx) asx.onclick = async () => { await command(async () => { await api('crmSettings', { asisExtra: $('#asx', sh).value }); await loadCrm(true); }, 'Normas guardadas'); };
      const ast = $('#astest', sh); if (ast) ast.onclick = async () => { ast.disabled = true; $('#asres', sh).innerHTML = '<p class="small muted">Preguntando…</p>'; try { const r = await api('asisTest', { pregunta: $('#asq0', sh).value }, 120000); $('#asres', sh).innerHTML = '<div class="banner ' + (/no he podido/i.test(r.texto) ? 'bad' : 'ok') + '" style="margin-top:8px;display:block"><span class="small"><b>Respuesta (' + Math.round(r.ms / 100) / 10 + ' s · ' + esc(r.modelo) + '):</b> ' + esc(r.texto) + (r.error ? '<br><b>Aviso de Google:</b> ' + esc(r.error) : '') + '</span></div>'; } catch (e) { $('#asres', sh).innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; } ast.disabled = false; };
      const asl = $('#aslog', sh); if (asl) asl.onclick = async () => { let L = []; try { L = await api('asisLog', {}); } catch (e) { return toast(e.message, true); } close(); sheet('Preguntas de los clientes', L.length ? '<div class="list">' + L.slice(0, 120).map(x => '<div class="li" style="display:block"><div class="tiny muted">' + esc(fDate(x.fecha, true)) + (x.cliente ? ' · cliente registrado' : ' · visitante') + (x.accion ? ' · ' + esc(x.accion) : '') + '</div><b style="display:block;margin-top:2px">' + esc(x.pregunta) + '</b><p class="small muted" style="margin:4px 0 0;white-space:pre-wrap">' + esc(x.respuesta) + '</p></div>').join('') + '</div>' : '<p class="small muted">Aún nadie le ha preguntado nada.</p>'); };
      $('#iaok', sh).onclick = async () => { const k = $('#iak2', sh).value.replace(/[\s"'`]/g, ''); if (!/^[\w.\-]{20,}$/.test(k)) return toast('Esa clave no parece completa.', true); if (await command(async () => { await api('crmSettings', { iaKey: k }); await loadCrm(true); }, 'Clave guardada')) { close(); render(); } };
      const off = $('#iaoff', sh); if (off) off.onclick = async () => { if (await command(async () => { await api('crmSettings', { iaKey: '' }); await loadCrm(true); }, 'Desactivada')) { close(); render(); } };
    });
}
/* ---------- v4.11 · Asistente de dirección (chat y voz) ---------- */
const DIRX = () => S.dirx || (S.dirx = { msgs: [], busy: false });
function dirActCard(a, i) {
  const T = { nota: ['Apuntar nota', 'edit'], proxima: ['Próxima acción', 'calendar'], prospecto: ['Nuevo prospecto', 'plus'], gasto: ['Apuntar gasto', 'euro'], whatsapp: ['Enviar WhatsApp', 'whatsapp'] }[a.tipo] || ['Acción', 'check'];
  const det = a.tipo === 'nota' ? esc(a.nombre || '') + ': «' + esc(a.texto || '') + '»' : a.tipo === 'proxima' ? esc(a.nombre || '') + ': ' + esc(a.accion || '') + (a.fecha ? ' · ' + esc(C.d(a.fecha)) : '') : a.tipo === 'prospecto' ? esc([a.nombre, a.telefono, a.vehiculo].filter(Boolean).join(' · ')) + (a.accion ? '<br>' + esc(a.accion) + (a.fecha ? ' · ' + esc(C.d(a.fecha)) : '') : '') : a.tipo === 'gasto' ? esc((a.proveedor || a.concepto || '') + ' · ' + C.eur(a.total || 0) + ' · ' + (a.categoria || '')) : esc((a.nombre || a.telefono || '') + ': «' + (a.texto || '') + '»');
  const st = a._ok ? '<span class="chip ok">Hecho</span>' : a._no ? '<span class="chip">Descartado</span>' : '<div class="row" style="gap:6px;margin-top:8px"><button class="btn sm green" data-dxa="' + i + '">' + icon(T[1], 's') + (a.tipo === 'whatsapp' ? 'Abrir WhatsApp' : 'Confirmar') + '</button><button class="btn sm ghost" data-dxn="' + i + '">No</button></div>';
  return '<div class="dxa"><b>' + T[0] + '</b><p class="small" style="margin:4px 0 0">' + det + '</p>' + st + '</div>';
}
async function dirDo(a) {
  if (a.tipo === 'whatsapp') { const t = waNum(a.telefono); window.open('https://wa.me/' + t + '?text=' + encodeURIComponent(a.texto || ''), '_blank'); return; }
  if (a.tipo === 'nota') { if (a.kind === 'cliente') await api('clientCrm', { id: a.id, nota: a.texto, canal: a.canal || 'Nota' }); else await api('contactNote', { id: a.id, texto: a.texto, canal: a.canal || 'Nota' }); }
  else if (a.tipo === 'proxima') { if (a.kind === 'cliente') await api('clientCrm', { id: a.id, proxAccion: a.accion, proxFecha: a.fecha }); else await api('contactSave', { id: a.id, proxAccion: a.accion, proxFecha: a.fecha }); }
  else if (a.tipo === 'prospecto') { const r = await api('contactSave', { nombre: a.nombre, telefono: a.telefono, vehiculo: a.vehiculo, tipo: a.tipoCliente || 'Particular', fase: 'Nuevo', proxAccion: a.accion || 'Primer contacto', proxFecha: a.fecha || shiftDay(madridDay(), 1), origen: 'Asistente' }); if (a.nota && r && r.id) await api('contactNote', { id: r.id, texto: a.nota, canal: 'Nota' }); }
  else if (a.tipo === 'gasto') await api('accSave', { fecha: a.fecha || madridDay(), tipo: 'Gasto', categoria: a.categoria || 'Otros', concepto: a.concepto || a.proveedor || 'Gasto', proveedor: a.proveedor || '', total: a.total, ivaPct: a.ivaPct == null ? 21 : a.ivaPct, deducible: 'Sí', ivaDed: 100, metodo: 'Tarjeta', notas: 'Asistente de dirección' });
  await loadCrm(true);
}
async function dirSend(q) {
  const X = DIRX(); q = String(q || '').trim(); if (!q || X.busy) return;
  X.msgs.push({ r: 'u', t: q }); X.busy = true; render();
  try { const r = await api('dirAi', { msgs: X.msgs.map(m => ({ r: m.r, t: m.t })) }, 120000); X.msgs.push({ r: 'a', t: r.texto, acc: r.acciones || [] }); }
  catch (e) { X.msgs.push({ r: 'a', t: e.message, acc: [], err: true }); }
  X.busy = false; render();
}
VIEWS.ia = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Inteligencia artificial');
  const X = DIRX();
  const SUG = ['¿Qué tengo que hacer hoy?', '¿A quién llamo esta semana y qué le digo?', '¿Qué presupuestos están sin respuesta?', '¿Cuánto he facturado este mes?', 'Apunta 40 € de gasoil en Repsol hoy', '¿Qué clientes llevan tiempo sin venir?'];
  const mic = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const html = '<div class="iatabs"><a href="#/ia" class="on">' + icon('chat', 's') + 'Mi asistente</a><a href="#/contaia">' + icon('euro', 's') + 'Tickets y banco</a><button id="iacfg">' + icon('sliders', 's') + (S.crm.asisNombre || 'Aurora') + ' y conexión</button></div>' +
    (!S.crm.ia ? '<div class="banner warn" style="margin-top:10px">' + icon('alert') + '<span>Falta la clave de Google. Pulsa «' + esc(S.crm.asisNombre || 'Aurora') + ' y conexión».</span></div>' : '') +
    '<div class="axchat" style="margin-top:10px">' +
    '<div class="axm ia">Hola, Enrique. Soy tu asistente de dirección: veo tus prospectos, clientes, presupuestos, servicios y facturas. Pregúntame o pídeme cosas («apunta a Ana que la llamo el lunes»). Lo que te proponga hacer, lo confirmas tú.<p class="tiny muted" style="margin:6px 0 0">Solo tú lo ves: ' + esc(S.crm.asisNombre || 'Aurora') + ' y los clientes no tienen acceso a nada de esto.</p></div>' +
    (!X.msgs.length ? '<div class="chips" style="margin:2px 0 4px">' + SUG.map(q => '<button type="button" data-dxq="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>' : '') +
    X.msgs.map((m, mi) => '<div class="axm ' + (m.r === 'u' ? 'yo' : 'ia') + '">' + md(m.t) + '</div>' + (m.acc && m.acc.length ? m.acc.map((a, ai) => dirActCard(a, mi + '.' + ai)).join('') : '')).join('') +
    (X.busy ? '<div class="axm ia"><span class="axdots"><i></i><i></i><i></i></span> Mirando el CRM…</div>' : '') + '</div>' +
    '<div class="axin">' + (mic ? '<button class="iconbtn" id="dxmic" aria-label="Hablar">' + icon('mic') + '</button>' : '') + '<input class="in grow" id="dxt" placeholder="Escribe o dicta…" autocomplete="off"' + (X.busy ? ' disabled' : '') + '><button class="btn green" id="dxs" aria-label="Enviar">' + icon('send') + '</button>' + (X.msgs.length ? '<button class="iconbtn" id="dxclr" aria-label="Nueva conversación">' + icon('refresh') + '</button>' : '') + '</div>';
  return { title: 'Inteligencia artificial', back: true, html: html, mount: el => {
    setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 30);
    const t = $('#dxt', el), send = () => { const v = t.value; t.value = ''; dirSend(v); };
    $('#dxs', el).onclick = send; t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
    $$('[data-dxq]', el).forEach(b => b.onclick = () => dirSend(b.dataset.dxq));
    $('#iacfg', el).onclick = () => iaSheet();
    const c = $('#dxclr', el); if (c) c.onclick = () => { X.msgs = []; render(); };
    const m = $('#dxmic', el);
    if (m) m.onclick = () => {
      const R = window.SpeechRecognition || window.webkitSpeechRecognition, rec = new R();
      rec.lang = 'es-ES'; rec.interimResults = true; rec.continuous = false;
      m.classList.add('rec'); t.placeholder = 'Te escucho…';
      rec.onresult = e => { t.value = Array.from(e.results).map(r => r[0].transcript).join(' '); };
      rec.onend = () => { m.classList.remove('rec'); t.placeholder = 'Escribe o dicta…'; if (t.value.trim()) send(); };
      rec.onerror = () => { m.classList.remove('rec'); toast('No he podido escucharte. Usa el micro del teclado.', true); };
      rec.start();
    };
    $$('[data-dxa],[data-dxn]', el).forEach(b => b.onclick = async () => {
      const [mi, ai] = (b.dataset.dxa || b.dataset.dxn).split('.').map(Number), a = X.msgs[mi].acc[ai];
      if (b.dataset.dxn) { a._no = true; return render(); }
      b.disabled = true;
      if (await command(() => dirDo(a), a.tipo === 'whatsapp' ? 'WhatsApp abierto' : 'Hecho')) { a._ok = true; render(); } else b.disabled = false;
    });
  } };
};
/* ---------- v4.9 · Asistente de contabilidad (chat) ---------- */
function pickDocs(capture) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = capture ? 'image/*' : 'image/*,application/pdf'; i.multiple = !capture; if (capture) i.capture = 'environment'; i.onchange = () => res(Array.from(i.files || [])); i.click(); });
}
const ACX = () => S.acx || (S.acx = { msgs: [], cola: [], hechos: 0, no: 0, busy: false });
function acxSay(de, html) { ACX().msgs.push({ de: de, html: html, at: Date.now() }); }
function acxDup(m) {
  const a = m.total;
  if (m.signo === 'ingreso') return C.facturas().find(f => (f.cobros || []).some(c => Math.abs(C.num(c.importe) - a) < 0.02 && Math.abs(C.days(c.fecha) - C.days(m.fecha)) <= 3));
  return (S.crm.contabilidad || []).find(g => g.tipo !== 'Anulado' && Math.abs(C.num(g.total) - a) < 0.02 && Math.abs(C.days(g.fecha) - C.days(m.fecha)) <= 3);
}
function acxFactura(m) {
  const fs = C.facturas().filter(f => C.pendiente(f) > 0.01), t = norm(m.concepto + ' ' + m.proveedor);
  return fs.find(f => Math.abs(C.pendiente(f) - m.total) < 0.02 && t.indexOf(norm(String(f.datos && f.datos.nombre || '').split(' ')[0])) >= 0) || fs.find(f => Math.abs(C.pendiente(f) - m.total) < 0.02) || null;
}
function acxCard(m) {
  const dup = acxDup(m), cats = (S.crm.categorias || []).concat(['Impuesto', 'Personal']);
  const ing = m.signo === 'ingreso', fac = ing ? acxFactura(m) : null;
  m._fac = fac ? fac.id : '';
  const head = '<div class="axh"><div class="grow" style="min-width:0"><small>' + (ing ? 'INGRESO' : 'GASTO') + ' · ' + esc(C.d(m.fecha)) + '</small><b>' + esc(m.proveedor || m.concepto || 'Movimiento') + '</b>' + (m.proveedor && m.concepto ? '<span>' + esc(m.concepto) + '</span>' : '') + '</div><em class="' + (ing ? 'in' : '') + '">' + (ing ? '+' : '') + esc(C.eur(m.total)) + '</em></div>';
  const warn = (dup ? '<div class="axw">' + icon('alert', 's') + '<span>Parece que ya está apuntado (' + esc(dup.numero || dup.concepto || '') + '). Mejor «No».</span></div>' : '') + (m.confianza === 'baja' || m.nota ? '<div class="axw b">' + icon('eye', 's') + '<span>' + esc(m.nota || 'No lo he leído con seguridad: revísalo.') + '</span></div>' : '');
  if (ing) return '<div class="axc">' + head + warn + (fac ? '<p class="small" style="margin:8px 0 0">¿Es el cobro de la factura <b>' + esc(fac.numero) + '</b> de ' + esc(fac.datos && fac.datos.nombre) + ' (' + esc(C.eur(C.pendiente(fac))) + ' pendiente)?</p>' : '<p class="small muted" style="margin:8px 0 0">No encuentro una factura pendiente con ese importe. Si es un cobro, apúntalo desde Facturas.</p>') +
    '<div class="axb">' + (fac ? '<button class="btn green" data-ax="cobro">' + icon('check') + 'Sí, es ese cobro</button>' : '') + '<button class="btn ghost" data-ax="no">No apuntar</button></div></div>';
  const personal = m.categoria === 'Personal';
  return '<div class="axc">' + head + warn +
    '<div class="two" style="margin-top:8px"><div><label class="f" style="margin-top:0">Categoría</label><select class="in" id="axcat">' + cats.map(c => '<option ' + (c === m.categoria ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div><div><label class="f" style="margin-top:0">IVA</label><select class="in" id="axiva">' + [0, 4, 10, 21].map(v => '<option value="' + v + '" ' + (v === m.ivaPct ? 'selected' : '') + '>' + v + ' %</option>').join('') + '</select></div></div>' +
    '<div class="axb"><button class="btn green" data-ax="si">' + icon('check') + (personal ? 'Apuntar como personal' : 'Sí, apuntar') + '</button><button class="btn ghost" data-ax="no">No</button><button class="btn ghost" data-ax="edit">' + icon('edit', 's') + 'Corregir</button></div></div>';
}
async function acxSend(files, texto) {
  const A = ACX(); if (A.busy) return;
  if (!files.length && !texto) return;
  A.busy = true;
  if (texto) acxSay('yo', esc(texto));
  for (const f of files) acxSay('yo', /pdf/.test(f.type) ? '📄 ' + esc(f.name) : '<img src="' + URL.createObjectURL(f) + '" alt="">');
  acxSay('ia', '<span class="axdots"><i></i><i></i><i></i></span> Leyendo…'); render();
  let nuevos = [], err = '';
  try {
    if (texto && !files.length) { const r = await api('accAi', { texto: texto }, 120000); nuevos = r.movimientos.map(m => Object.assign(m, { justificante: '' })); if (r.resumen) A.ultimo = r.resumen; }
    for (const f of files) {
      const data = /pdf/.test(f.type) ? await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }) : await compress(f, 2200, 0.9);
      const r = await api('accAi', { data: data, texto: texto || '' }, 180000);
      r.movimientos.forEach(m => { m.justificante = r.tipo === 'extracto' ? '' : r.justificante; m.origen = r.tipo === 'extracto' ? 'Extracto' : 'Asistente'; });
      nuevos = nuevos.concat(r.movimientos);
    }
  } catch (e) { err = e.message; }
  A.msgs.pop();
  if (err) acxSay('ia', esc(err));
  else if (!nuevos.length) acxSay('ia', 'No he encontrado ningún importe. Prueba con una foto más nítida o escríbemelo, por ejemplo: «45 € de gasoil en Repsol hoy».');
  else {
    const g = nuevos.filter(m => m.signo === 'gasto').length, i = nuevos.length - g;
    acxSay('ia', 'He encontrado <b>' + nuevos.length + '</b> movimiento' + (nuevos.length > 1 ? 's' : '') + (g && i ? ' (' + g + ' gasto' + (g > 1 ? 's' : '') + ' y ' + i + ' ingreso' + (i > 1 ? 's' : '') + ')' : '') + '. Vamos uno a uno: dime sí o no.');
    A.cola = A.cola.concat(nuevos);
  }
  A.busy = false; render();
}
async function acxAnswer(kind, el) {
  const A = ACX(), m = A.cola[0]; if (!m) return;
  if (kind === 'edit') {
    const pre = { fecha: m.fecha, concepto: m.concepto || m.proveedor, proveedor: m.proveedor, total: m.total, ivaPct: m.ivaPct, categoria: m.categoria === 'Personal' ? 'Otros' : m.categoria, tipo: m.categoria === 'Impuesto' ? 'Impuesto' : m.categoria === 'Personal' ? 'Excluido' : 'Gasto', metodo: m.metodo, justificante: m.justificante, notas: m.nif ? 'NIF proveedor: ' + m.nif : '' };
    A.editando = true; accSheet(null, pre); return;
  }
  if (kind === 'no') { A.cola.shift(); A.no++; acxSay('yo', 'No'); render(); return; }
  try {
    if (kind === 'cobro') { await api('accBatch', { cobros: [{ id: m._fac, importe: m.total, fecha: m.fecha }] }); acxSay('yo', '✔ Cobro de ' + esc(C.eur(m.total))); }
    else {
      const cat = $('#axcat', el) ? $('#axcat', el).value : m.categoria, iva = $('#axiva', el) ? Number($('#axiva', el).value) : m.ivaPct;
      const tipo = cat === 'Impuesto' ? 'Impuesto' : cat === 'Personal' ? 'Excluido' : 'Gasto';
      await api('accSave', { fecha: m.fecha, tipo: tipo, categoria: tipo === 'Gasto' ? cat : tipo === 'Impuesto' ? 'Modelo 303' : 'Gasto particular', concepto: m.concepto || m.proveedor || 'Gasto', proveedor: m.proveedor, total: m.total, ivaPct: tipo === 'Gasto' ? iva : 0, deducible: tipo === 'Gasto' ? (m.confianza === 'baja' ? 'Pendiente' : 'Sí') : 'No', ivaDed: 100, metodo: m.metodo, justificante: m.justificante || '', notas: [m.nif && 'NIF proveedor: ' + m.nif, 'Asistente'].filter(Boolean).join(' · ') });
      acxSay('yo', '✔ ' + esc((m.proveedor || m.concepto) + ' · ' + C.eur(m.total)) + (tipo !== 'Gasto' ? ' (' + (tipo === 'Impuesto' ? 'impuesto' : 'personal') + ')' : ''));
    }
    A.cola.shift(); A.hechos++;
    if (!A.cola.length) { await loadCrm(true); acxSay('ia', '¡Listo! Llevas <b>' + A.hechos + '</b> apuntado' + (A.hechos === 1 ? '' : 's') + ' y ' + A.no + ' descartado' + (A.no === 1 ? '' : 's') + '. Mándame más cuando quieras.'); }
  } catch (e) { toast(e.message, true); }
  render();
}
VIEWS.contaia = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Asistente');
  const A = ACX();
  if (!A.msgs.length) acxSay('ia', 'Hola, soy tu asistente de contabilidad. Mándame una <b>foto del ticket</b>, una <b>captura o PDF del banco</b>, o escríbeme lo que has pagado («30 € de parking hoy»). Te iré preguntando uno a uno.');
  if (!SRV48()) return { title: 'Asistente', back: true, html: '<div class="card"><h2>Falta actualizar el servidor</h2><p class="small" style="margin-top:6px">El asistente necesita el código nuevo del servidor. Ahora mismo el servidor responde con la versión <b>' + esc(srvVer()) + '</b>.</p><ol class="small" style="padding-left:18px;line-height:1.7"><li>Apps Script: borra todo y pega <b>Codigo_completo.gs</b>. Guarda.</li><li>Implementar › Gestionar implementaciones › lápiz › <b>Nueva versión</b> › Implementar.</li><li>Vuelve aquí y pulsa el botón de abajo.</li></ol><button class="btn wide" id="rechk">' + icon('refresh') + 'Comprobar de nuevo</button></div>', mount: el => { $('#rechk', el).onclick = async () => { await command(async () => { await sync(true); await loadCrm(true); }, 'Comprobado'); render(); }; } };
  if (!S.crm.ia) {
    return { title: 'Asistente', back: true, html: '<div class="card"><h2>Activa la lectura automática</h2><p class="small" style="margin-top:6px">Para leer bien los tickets y los extractos, la app usa la inteligencia artificial de Google (Gemini). Es gratis con tu cuenta de Google; solo hay que crear una clave una vez:</p>' +
      '<ol class="small" style="padding-left:18px;line-height:1.7;margin:8px 0"><li>Entra en <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> con el Gmail de la empresa.</li><li>Pulsa <b>Crear clave de API</b> (Create API key) y cópiala.</li><li>Pégala aquí abajo y guarda.</li></ol>' +
      '<label class="f">Clave de API</label><input class="in" id="iak" autocomplete="off" placeholder="Pega aquí la clave"><button class="btn green wide" style="margin-top:10px" id="iasv">' + icon('check') + 'Guardar y activar</button>' +
      '<p class="tiny muted" style="margin-top:8px">Servidor ' + esc(srvVer()) + ' · app ' + esc(VERSION) + '. La clave se guarda solo en tu servidor y no se muestra nunca. En la versión gratuita Google puede usar lo que se envía para mejorar su servicio; si prefieres que no, activa la facturación en esa misma página (cuesta céntimos al mes).</p></div>', mount: el => {
        $('#iasv', el).onclick = async () => { const k = $('#iak', el).value.replace(/[\s"'`]/g, ''); if (!/^[\w.\-]{20,}$/.test(k)) return toast('Esa clave no parece completa. Cópiala entera con el botón de copiar de Google.', true); if (await command(async () => { await api('crmSettings', { iaKey: k }); await loadCrm(true); }, 'Lectura automática activada')) render(); };
      } };
  }
  const cur = A.cola[0];
  const html = '<div class="axchat" id="axl">' + A.msgs.map(m => '<div class="axm ' + m.de + '">' + m.html + '</div>').join('') + (cur && !A.busy ? acxCard(cur) + (A.cola.length > 1 ? '<p class="tiny muted" style="text-align:center">Quedan ' + (A.cola.length - 1) + ' más</p>' : '') : '') + '</div>' +
    '<div class="axin"><button class="iconbtn" id="axcam" aria-label="Hacer foto">' + icon('camera') + '</button><button class="iconbtn" id="axfile" aria-label="Subir captura o PDF">' + icon('upload') + '</button><input class="in grow" id="axt" placeholder="Escribe o manda una foto…" autocomplete="off"' + (A.busy ? ' disabled' : '') + '><button class="btn green" id="axs" aria-label="Enviar">' + icon('send') + '</button></div>';
  return { title: 'Asistente de contabilidad', back: true, html: html, mount: el => {
    const l = $('#axl', el); setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 30);
    $('#axcam', el).onclick = async () => acxSend(await pickDocs(true), '');
    $('#axfile', el).onclick = async () => acxSend(await pickDocs(false), '');
    const t = $('#axt', el), send = () => { const v = t.value.trim(); if (!v) return; t.value = ''; acxSend([], v); };
    $('#axs', el).onclick = send; t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
    $$('[data-ax]', el).forEach(b => b.onclick = () => { b.disabled = true; acxAnswer(b.dataset.ax, el); });
  } };
};
VIEWS.contabilidad = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Contabilidad');
  loadCrm();
  const hoy = C.hoy();
  const y = Number(S.ui.accY || hoy.slice(0, 4)), q = Number(S.ui.accQ || C.q(hoy));
  const r = quarterCalc(y, q);
  const filtro = S.ui.accF || 'todos';
  let movs = S.crm.contabilidad.filter(m => m.tipo !== 'Anulado' && m.fecha >= r.from && m.fecha <= r.to).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  if (filtro === 'pend') movs = movs.filter(m => m.deducible === 'Pendiente');
  const plazo = { 1: '20 de abril', 2: '20 de julio', 3: '20 de octubre', 4: '30 de enero' }[q];
  const pendN = S.crm.contabilidad.filter(m => m.tipo === 'Gasto' && m.deducible === 'Pendiente').length;
  const html =
    (S.crm.mesRev && SRV48() ? '<div class="banner warn" style="margin-bottom:10px;display:flex">' + icon('alert') + '<span class="grow"><b>Toca cerrar ' + esc(new Date(S.crm.mesRev + '-15T12:00:00Z').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })) + '.</b> Mándale al asistente los tickets que falten y el extracto del banco.</span><button class="btn sm" id="amok">Ya está</button></div>' : '') +
    ('<a class="axhero" href="#/contaia"><span class="axi">' + icon('chat') + '</span><div class="grow"><b>Asistente de contabilidad</b><span>Mándale una foto del ticket, una captura o el PDF del banco, o escríbele. Te pregunta uno a uno: ¿sí o no?</span></div>' + icon('chev') + '</a>') +
    '<div class="acc-acts"><button id="aph">' + icon('camera') + 'Foto</button><button id="avo">' + icon('mic') + 'Dictar</button><button id="abk">' + icon('download') + 'Extracto</button><button id="gnew">' + icon('edit') + 'A mano</button></div>' +
    '<div class="acc-say">En el <b>' + q + '.º trimestre de ' + y + '</b> has facturado <b>' + C.eur0(r.ingresos) + '</b> y tienes <b>' + C.eur0(r.gastosDed) + '</b> de gastos deducibles. Beneficio: <b>' + C.eur0(r.beneficio) + '</b>. IVA a pagar: <b>' + C.eur0(Math.max(0, r.iva303)) + '</b>' + (r.iva303 < 0 ? ' (sale a compensar ' + C.eur0(-r.iva303) + ')' : '') + ', con plazo hasta el ' + plazo + '.' + (pendN ? ' <a class="link" href="#/contabilidad" data-f="pend">' + pendN + ' gastos por revisar</a>.' : '') + '</div>' +
    '<div class="row" style="gap:8px;margin-top:14px"><div class="seg grow">' + [1, 2, 3, 4].map(n => '<button data-q="' + n + '" class="' + (n === q ? 'on' : '') + '">T' + n + '</button>').join('') + '</div><select class="in" id="ay" style="width:auto">' + [y + 1, y, y - 1].filter(v => v <= Number(hoy.slice(0, 4))).map(v => '<option ' + (v === y ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></div>' +
    '<div class="kpis k4" style="margin-top:10px"><div class="kpi"><small>Ingresos (base)</small><b>' + C.eur0(r.ingresos) + '</b></div><div class="kpi"><small>Gastos deducibles</small><b>' + C.eur0(r.gastosDed) + '</b><small class="tiny muted">de ' + C.eur0(r.gastos) + ' registrados</small></div><div class="kpi"><small>Beneficio</small><b>' + C.eur0(r.beneficio) + '</b></div><div class="kpi"><small>IVA 303 (est.)</small><b>' + C.eur0(r.iva303) + '</b></div></div>' +
    '<div class="card" style="margin-top:10px"><div class="row between"><h2>Trimestre ' + q + ' · ' + y + '</h2><span class="small muted">' + C.d(r.from) + ' – ' + C.d(r.to) + '</span></div>' +
    '<div class="grid2" style="margin-top:8px"><dl class="kv"><dt>IVA repercutido</dt><dd>' + C.eur(r.repercutido) + '</dd><dt>IVA soportado deducible</dt><dd>' + C.eur(r.soportado) + '</dd><dt><b>Modelo 303</b></dt><dd><b>' + C.eur(r.iva303) + '</b></dd></dl>' +
    '<dl class="kv"><dt>Rendimiento acumulado</dt><dd>' + C.eur(r.rend) + '</dd><dt>Pagos 130 anteriores</dt><dd>' + C.eur(r.prev130) + '</dd><dt><b>Modelo 130 (20 %)</b></dt><dd><b>' + C.eur(r.m130) + '</b></dd></dl></div>' +
    (r.pendientes ? '<div class="banner warn" style="margin-top:10px">' + icon('alert') + '<span class="grow">' + r.pendientes + ' gastos sin revisar no cuentan en el cálculo. Revísalos con el ticket.</span><button class="btn sm" data-f="pend">Ver</button></div>' : '') +
    '<p class="tiny muted" style="margin-top:8px">Estimación orientativa con lo registrado aquí. Confírmala con tu gestor antes de presentar.</p></div>' +
    '<div class="row" style="gap:8px;margin-top:12px"><div class="seg grow"><button data-f="todos" class="' + (filtro === 'todos' ? 'on' : '') + '">Movimientos</button><button data-f="pend" class="' + (filtro === 'pend' ? 'on' : '') + '">Por revisar</button></div></div>' +
    '<div class="card list" style="padding:2px 14px;margin-top:10px">' + (movs.length ? movs.map(m => '<div class="li" data-g="' + esc(m.id) + '" style="cursor:pointer"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(m.concepto) + '</b><div class="small muted ellipsis">' + C.d(m.fecha) + ' · ' + esc(m.categoria) + (m.origen === 'Almacén' ? ' · almacén' : m.origen === 'Extracto' ? ' · banco' : '') + (m.justificante ? ' · 📎' : '') + '</div></div><div style="text-align:right"><b class="small">' + C.eur(m.total) + '</b><div>' + (m.tipo === 'Impuesto' ? '<span class="chip info">Impuesto</span>' : m.tipo === 'Excluido' ? '<span class="chip">Personal</span>' : m.deducible === 'Pendiente' ? '<span class="chip warn">Revisar</span>' : m.deducible === 'Sí' ? '<span class="chip ok">Deducible</span>' : '<span class="chip">No deduce</span>') + '</div></div></div>').join('') : '<p class="small muted" style="padding:12px 0">Sin movimientos en este trimestre.</p>') + '</div>' +
    '<button class="btn ghost wide" style="margin-top:12px" id="aset">' + icon('sliders') + 'Objetivos y datos de facturación</button>' +
    (SRV48() ? '<button class="btn ghost wide" style="margin-top:8px" id="aia">' + icon('eye') + 'Inteligencia artificial: ' + (S.crm.ia ? 'activada · ' + esc(S.crm.asisNombre || 'Aurora') : 'desactivada') + '</button>' : '');
  return { title: 'Contabilidad', html: html, mount: el => {
    $$('[data-q]', el).forEach(b => b.onclick = () => { S.ui.accQ = b.dataset.q; render(); });
    $('#ay', el).onchange = e => { S.ui.accY = e.target.value; render(); };
    $$('[data-f]', el).forEach(b => b.onclick = () => { S.ui.accF = b.dataset.f; render(); });
    $('#gnew', el).onclick = () => accSheet(null);
    $('#aph', el).onclick = () => S.crm.ia ? go('contaia') : photoExpense();
    const amok = $('#amok', el); if (amok) amok.onclick = async () => { if (await command(async () => { await api('accMes', { mes: S.crm.mesRev }); await loadCrm(true); }, 'Mes revisado')) render(); };
    const aia = $('#aia', el); if (aia) aia.onclick = () => iaSheet();
    $('#avo', el).onclick = () => voiceExpense($('#avo', el));
    $('#abk', el).onclick = bankImport;
    $$('[data-g]', el).forEach(r => r.onclick = () => accSheet(S.crm.contabilidad.find(m => m.id === r.dataset.g)));
    $('#aset', el).onclick = settingsSheet;
  } };
};
function accSheet(m, pre) {
  const st = m ? Object.assign({}, m) : Object.assign({ fecha: madridDay(), tipo: 'Gasto', categoria: 'Combustible', concepto: '', proveedor: '', total: '', ivaPct: 21, deducible: 'Sí', ivaDed: 100, metodo: 'Tarjeta', notas: '', justificante: '' }, pre || {});
  const cats = (S.crm.categorias || []).concat(['Modelo 303', 'Modelo 130', 'Gasto particular']);
  sheet(m ? 'Movimiento' : 'Nuevo gasto', '<div class="seg" id="at">' + [['Gasto', 'Gasto'], ['Impuesto', 'Impuesto pagado'], ['Excluido', 'Personal']].map(t => '<button type="button" data-t="' + t[0] + '" class="' + (st.tipo === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' +
    '<div class="two"><div><label class="f">Fecha</label><input type="date" class="in" id="af" value="' + esc(String(st.fecha).slice(0, 10)) + '"></div><div><label class="f">Total pagado</label><input class="in" id="atot" inputmode="decimal" value="' + esc(st.total === '' ? '' : String(st.total).replace('.', ',')) + '"></div></div>' +
    '<label class="f">Concepto</label><input class="in" id="ac" value="' + esc(st.concepto) + '" placeholder="Gasoil furgoneta">' +
    '<div class="two"><div><label class="f">Categoría</label><select class="in" id="acat">' + cats.map(c => '<option ' + (c === st.categoria ? 'selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div><div><label class="f">Proveedor</label><input class="in" id="ap" value="' + esc(st.proveedor || '') + '"></div></div>' +
    '<div class="two"><div><label class="f">IVA del ticket %</label><select class="in" id="aiv">' + [21, 10, 4, 0].map(v => '<option ' + (Number(st.ivaPct) === v ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></div><div><label class="f">Forma de pago</label><input class="in" id="am" value="' + esc(st.metodo || '') + '"></div></div>' +
    '<div class="two"><div><label class="f">¿Deducible en IRPF?</label><select class="in" id="ad">' + ['Sí', 'No', 'Pendiente'].map(v => '<option ' + (st.deducible === v ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></div><div><label class="f">IVA deducible</label><select class="in" id="aid">' + [[100, '100 %'], [50, '50 % (uso mixto)'], [0, 'Nada']].map(v => '<option value="' + v[0] + '" ' + (Number(st.ivaDed) === v[0] ? 'selected' : '') + '>' + v[1] + '</option>').join('') + '</select></div></div>' +
    '<label class="f">Notas</label><textarea class="in" id="an">' + esc(typeof st.notas === 'string' ? st.notas : '') + '</textarea>' +
    (st.justificante ? '<a class="btn sm ghost" style="margin-top:8px" target="_blank" rel="noopener" href="https://drive.google.com/file/d/' + esc(st.justificante) + '/view">' + icon('file', 's') + 'Ver justificante</a>' : '') +
    '<div class="actions">' + (m ? '<button class="btn danger" id="adel">Anular</button>' : '') + '<button class="btn" id="asv">Guardar</button></div>', (el, close) => {
    let tipo = st.tipo;
    $$('[data-t]', el).forEach(b => b.onclick = () => { tipo = b.dataset.t; $$('[data-t]', el).forEach(x => x.classList.toggle('on', x === b)); if (tipo !== 'Gasto') { $('#ad', el).value = 'No'; $('#aid', el).value = '0'; $('#aiv', el).value = '0'; } });
    $('#asv', el).onclick = async () => {
      const body = { id: m ? m.id : '', justificante: st.justificante || '', tipo: tipo, fecha: $('#af', el).value, total: C.num($('#atot', el).value), concepto: $('#ac', el).value, categoria: $('#acat', el).value, proveedor: $('#ap', el).value, ivaPct: $('#aiv', el).value, metodo: $('#am', el).value, deducible: $('#ad', el).value, ivaDed: $('#aid', el).value, notas: $('#an', el).value };
      if (!body.concepto.trim() || !(body.total > 0)) return toast('Indica concepto e importe.', true);
      if (await command(async () => { await api('accSave', body); await loadCrm(true); }, 'Guardado')) { if (!m && S.acx && S.acx.editando && S.acx.cola[0]) { const x = S.acx.cola.shift(); S.acx.hechos++; S.acx.editando = false; acxSay('yo', '✔ ' + esc((body.proveedor || body.concepto) + ' · ' + C.eur(C.num(body.total))) + ' (corregido)'); if (!S.acx.cola.length) acxSay('ia', '¡Listo! Mándame más cuando quieras.'); } close(); render(); }
    };
    const dl = $('#adel', el); if (dl) dl.onclick = async () => { if (await command(async () => { await api('accSave', { id: m.id, borrar: true }); await loadCrm(true); }, 'Anulado')) { close(); render(); } };
  });
}
function settingsSheet() {
  const oy = String(S.ui.objY || C.hoy().slice(0, 4)), o = (S.crm.objetivos || {})[oy] || {}, e = S.crm.emisor || {};
  const f = (id, l, v, ph) => '<div><label class="f">' + l + '</label><input class="in" id="' + id + '" value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(ph || '') + '"></div>';
  sheet('Objetivos y facturación', '<div class="row between"><h3>Objetivos de ' + oy + '</h3><div class="row" style="gap:4px">' + [Number(C.hoy().slice(0, 4)), Number(C.hoy().slice(0, 4)) + 1].map(v => '<button type="button" class="btn sm ' + (String(v) === oy ? '' : 'ghost') + '" data-oy="' + v + '">' + v + '</button>').join('') + '</div></div><div class="two">' + f('oa', 'Facturación anual (base)', o.anual) + f('om', 'Facturación mensual', o.mensual) + '</div><div class="two">' + f('os', 'Servicios al año', o.servicios) + f('oc', 'Clientes nuevos al año', o.clientes) + '</div>' +
    '<h3 style="margin-top:16px">Datos que salen en tus facturas</h3>' + f('en', 'Nombre comercial', e.nombre) + '<div class="two">' + f('et', 'Titular', e.titular) + f('ei', 'NIF', e.nif) + '</div>' + f('ed', 'Dirección', e.direccion) + '<div class="two">' + f('ef', 'Teléfono', e.telefono) + f('ee', 'Correo', e.email) + '</div><div class="two">' + f('ew', 'Web', e.web) + f('eb', 'IBAN', e.iban) + '</div><div class="two">' + f('ep', 'Forma de pago', e.pago) + f('ec', 'Condiciones', e.condiciones, 'Pago a 15 días') + '</div>' +
    '<div class="actions"><button class="btn" id="ssv">Guardar</button></div>', (el, close) => {
    $$('[data-oy]', el).forEach(b => b.onclick = () => { S.ui.objY = b.dataset.oy; close(); settingsSheet(); });
    $('#ssv', el).onclick = async () => {
      const v = id => $('#' + id, el).value;
      if (await command(async () => { await api('crmSettings', { year: oy, objetivos: { anual: C.num(v('oa')), mensual: C.num(v('om')), servicios: C.num(v('os')), clientes: C.num(v('oc')) }, emisor: { nombre: v('en'), titular: v('et'), nif: v('ei'), direccion: v('ed'), telefono: v('ef'), email: v('ee'), web: v('ew'), iban: v('eb'), pago: v('ep'), condiciones: v('ec') } }); await loadCrm(true); }, 'Guardado')) { close(); render(); }
    };
  });
}

/* ---------- Contabilidad 2.0: foto, voz, extracto ---------- */
const BRANDS = [[/REPSOL|CEPSA|GALP|SHELL|\bBP\b|PLENOIL|BALLENOIL|PETRONOR|GASOLINERA|CARBURANTE|GASOIL|GASOLINA|DIESEL/, 'Combustible', 21], [/AUTOPISTA|PEAJE|PARKING|APARCAMIENTO|EMT|EMPARK|TELPARK/, 'Peajes y parking', 21],
  [/MAPFRE|MUTUA|AXA|ALLIANZ|GENERALI|LINEA DIRECTA|SEGURO/, 'Seguros', 0], [/TGSS|SEGURIDAD SOCIAL|AUTONOMO|RETA\b/, 'Seguridad Social', 0], [/AEAT|AGENCIA TRIBUTARIA|HACIENDA|MODELO 303|MODELO 130|IMPUESTO/, 'Impuesto', 0],
  [/MOVISTAR|VODAFONE|ORANGE|DIGI|JAZZTEL|\bO2\b|YOIGO|LOWI|SIMYO|\bFIBRA\b/, 'Teléfono e internet', 21], [/LEROY|BRICO|BAUHAUS|FERRETER|WURTH|WÜRTH/, 'Herramientas', 21], [/AMAZON|ALIEXPRESS|TEMU/, 'Material', 21],
  [/KOCH|DATACOL|CUEROLIQUIDO|KÄRCHER|KARCHER|DETAIL/, 'Productos', 21], [/GOOGLE|CANVA|ADOBE|MICROSOFT|OPENAI|ANTHROPIC|CHATGPT|CLAUDE|METRICOOL|SOFTWARE/, 'Software', 21], [/META|FACEBOOK|INSTAGRAM|ADS\b|PUBLICIDAD/, 'Publicidad', 21],
  [/COMISION|COMISIÓN|MANTENIMIENTO CUENTA/, 'Comisiones bancarias', 0], [/GESTOR|ASESOR/, 'Gestoría', 21], [/TALLER|NEUMATIC|ITV|MIDAS|NORAUTO|FEU VERT|LAVADO/, 'Vehículo', 21]];
const MARCAS = [['REPSOL', 'Repsol'], ['CEPSA', 'Cepsa'], ['GALP', 'Galp'], ['SHELL', 'Shell'], ['PLENOIL', 'Plenoil'], ['BALLENOIL', 'Ballenoil'], ['PETRONOR', 'Petronor'], ['MAPFRE', 'Mapfre'], ['MUTUA', 'Mutua Madrileña'], ['AXA', 'AXA'], ['ALLIANZ', 'Allianz'], ['GENERALI', 'Generali'], ['LINEA DIRECTA', 'Línea Directa'], ['MOVISTAR', 'Movistar'], ['VODAFONE', 'Vodafone'], ['ORANGE', 'Orange'], ['DIGI', 'Digi'], ['LEROY', 'Leroy Merlin'], ['BAUHAUS', 'Bauhaus'], ['WURTH', 'Würth'], ['AMAZON', 'Amazon'], ['ALIEXPRESS', 'AliExpress'], ['KOCH', 'Koch-Chemie'], ['DATACOL', 'Datacol'], ['CUEROLIQUIDO', 'Cuero Líquido'], ['KARCHER', 'Kärcher'], ['NORAUTO', 'Norauto'], ['MIDAS', 'Midas'], ['GOOGLE', 'Google'], ['CANVA', 'Canva'], ['METRICOOL', 'Metricool'], ['TGSS', 'Seguridad Social'], ['AEAT', 'Agencia Tributaria'], ['AGENCIA TRIBUTARIA', 'Agencia Tributaria']];
function guessCat(txt) {
  const t = String(txt || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const mk = MARCAS.find(m => new RegExp('\\b' + m[0] + '\\b').test(t));
  for (const b of BRANDS) if (b[0].test(t)) return { categoria: b[1], ivaPct: b[2], marca: mk ? mk[1] : '' };
  return mk ? { categoria: 'Otros', ivaPct: 21, marca: mk[1] } : null;
}
function numES(v) { v = String(v).trim().replace(/[€\s]/g, ''); if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}(\.|$)/.test(v) && !/\.\d{1,2}$/.test(v)) v = v.replace(/\./g, ''); return Number(v); }
function parseTicket(text, propio) {
  const T = String(text || ''), L = T.split(/\r?\n/).map(x => x.trim()).filter(Boolean), up = T.toUpperCase();
  const amt = /(-?\d{1,3}(?:[.\s]\d{3})*,\d{2}|-?\d+[.,]\d{2})(?!\d)/g;
  const amountsIn = l => (l.match(amt) || []).map(numES).filter(n => n > 0 && n < 100000);
  let total = 0, base = 0, iva = 0, ivaPct = 0;
  for (let i = 0; i < L.length; i++) {
    const l = L[i].toUpperCase();
    if (/TOTAL/.test(l) && !/SUBTOTAL|TOTAL BASE|BASE IMP|SIN IVA/.test(l)) { const a = amountsIn(L[i]).concat(i + 1 < L.length ? amountsIn(L[i + 1]) : []); if (a.length) total = Math.max(total, a[a.length - 1] > 0 ? Math.max.apply(null, a) : 0); }
    if (/BASE/.test(l) && !base) { const a = amountsIn(L[i]).concat(i + 1 < L.length ? amountsIn(L[i + 1]) : []); if (a.length) base = a[0]; }
    if (/I\.?V\.?A|IMPUESTO/.test(l)) { const p = l.match(/(21|10|4)\s*%/); if (p) ivaPct = Number(p[1]); const a = amountsIn(L[i]); if (a.length && !iva) iva = a[a.length - 1]; }
  }
  if (!total) { const all = amountsIn(T); if (all.length) total = Math.max.apply(null, all); }
  if (!ivaPct) { const p = up.match(/(21|10|4)[,.]?0*\s*%/); ivaPct = p ? Number(p[1]) : (iva && base ? Math.round(iva / base * 100) : 21); }
  if ([21, 10, 4, 0].indexOf(ivaPct) < 0) ivaPct = 21;
  let fecha = '';
  const fm = T.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/) || null, fi = T.match(/(20\d{2})-(\d{2})-(\d{2})/);
  if (fi) fecha = fi[1] + '-' + fi[2] + '-' + fi[3];
  else if (fm) { const y = fm[3].length === 2 ? '20' + fm[3] : fm[3]; fecha = y + '-' + pad(Number(fm[2])) + '-' + pad(Number(fm[1])); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > madridDay() || fecha < '2020-01-01') fecha = madridDay();
  const nifs = (up.match(/\b([A-HJNPQRSUVW]-?\d{7}[0-9A-J]|\d{8}-?[A-Z])\b/g) || []).map(x => x.replace('-', '')).filter(x => x !== String(propio || '').toUpperCase());
  const g = guessCat(T);
  let prov = g && g.marca ? g.marca : '';
  if (!prov) { const cand = L.slice(0, 6).find(l => /[A-Za-zÁÉÍÓÚÑ]{3}/.test(l) && !/FACTURA|TICKET|SIMPLIFICADA|FECHA|CIF|NIF|TEL|C\/|CALLE|AVDA|WWW|@/i.test(l)); prov = cand ? cand.slice(0, 60) : ''; }
  return { fecha: fecha, total: total ? Math.round(total * 100) / 100 : '', ivaPct: g && g.ivaPct === 0 ? 0 : ivaPct, proveedor: prov, nif: nifs[0] || '', categoria: g ? g.categoria : 'Otros', concepto: (g ? g.categoria : 'Compra') + (prov ? ' · ' + prov : '') };
}
async function photoExpense() {
  const files = await pickFiles(); if (!files.length) return;
  const f = files[0];
  toast('Leyendo el ticket…');
  let data;
  try { data = /pdf/.test(f.type) ? await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }) : await compress(f, 2000, 0.88); } catch (e) { return toast(e.message, true); }
  let r; if (!(await command(async () => { r = await api('accRead', { data: data }, 120000); }))) return;
  const p = parseTicket(r.texto, r.propio);
  if (!r.texto) toast('No he podido leer el texto. Rellénalo a mano; la foto queda guardada.', true);
  accSheet(null, Object.assign(p, { justificante: r.justificante, deducible: p.categoria === 'Impuesto' ? 'No' : 'Sí', tipo: p.categoria === 'Impuesto' ? 'Impuesto' : 'Gasto', notas: p.nif ? 'NIF proveedor: ' + p.nif : '' }));
}
/* Dictado por voz con preguntas */
function speak(t) { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; speechSynthesis.cancel(); speechSynthesis.speak(u); return new Promise(res => { u.onend = res; setTimeout(res, 4000); }); } catch (e) { return Promise.resolve(); } }
function listen() {
  return new Promise((res, rej) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return rej(new Error('Tu navegador no permite dictar. Prueba con Chrome.'));
    const r = new SR(); r.lang = 'es-ES'; r.interimResults = false;
    let done = false; r.onresult = e => { done = true; res(e.results[0][0].transcript); }; r.onerror = e => { if (!done) rej(new Error('No te he oído bien.')); }; r.onend = () => { if (!done) rej(new Error('No te he oído.')); }; r.start();
  });
}
const NUMW = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, quinientos: 500, mil: 1000 };
function parseVoice(t, st) {
  const s0 = ' ' + String(t).toLowerCase() + ' ';
  let m = s0.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|con\s+(\d{1,2}))?/);
  if (m) { st.total = Number(m[1].replace(',', '.')) + (m[2] ? Number(m[2]) / 100 : 0); }
  else { let n = 0, any = false; s0.split(/\s+/).forEach(w => { if (NUMW[w] != null) { n = w === 'mil' ? (n || 1) * 1000 : n + NUMW[w]; any = true; } }); if (any && /euro/.test(s0)) st.total = n; }
  if (/\bhoy\b/.test(s0)) st.fecha = madridDay(); else if (/anteayer/.test(s0)) st.fecha = shiftDay(madridDay(), -2); else if (/\bayer\b/.test(s0)) st.fecha = shiftDay(madridDay(), -1);
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const dm = s0.match(/(?:el\s+)?(\d{1,2})\s+de\s+([a-z]+)/); if (dm && MES.indexOf(dm[2]) >= 0) { let y = Number(madridDay().slice(0, 4)); const f = y + '-' + pad(MES.indexOf(dm[2]) + 1) + '-' + pad(Number(dm[1])); st.fecha = f > madridDay() ? (y - 1) + f.slice(4) : f; }
  [['tarjeta', 'Tarjeta'], ['efectivo', 'Efectivo'], ['bizum', 'Bizum'], ['transferencia', 'Transferencia'], ['domicilia', 'Domiciliación']].forEach(x => { if (s0.indexOf(x[0]) >= 0) st.metodo = x[1]; });
  const kw = /material|microfibra|bayeta|cepillo|guante|toalla/.test(s0) ? { categoria: 'Material', ivaPct: 21 } : /producto|limpiador|champ[uú]|desengrasante/.test(s0) ? { categoria: 'Productos', ivaPct: 21 } : /herramienta|m[aá]quina|aspirador/.test(s0) ? { categoria: 'Herramientas', ivaPct: 21 } : null;
  const g = guessCat(s0);
  if (kw || (g && g.categoria !== 'Otros')) { const c = kw || g; st.categoria = c.categoria; st.ivaPct = c.ivaPct; }
  if (g && g.marca) st.proveedor = g.marca;
  const en = s0.match(/\ben\s+([a-záéíóúñ0-9][a-záéíóúñ0-9\s]{1,25}?)(?=\s+(?:con|por|de|el|hoy|ayer|pagado|\d)|\s*$)/); if (en && !st.proveedor) st.proveedor = en[1].trim().replace(/^\w/, c => c.toUpperCase());
  if (/no (es )?deducible|personal|particular/.test(s0)) { st.deducible = 'No'; st.tipo = 'Excluido'; }
  if (!st.concepto) st.concepto = String(t).trim().replace(/^\w/, c => c.toUpperCase()).slice(0, 120);
  return st;
}
async function voiceExpense(btn) {
  const st = {};
  try {
    if (btn) btn.classList.add('rec');
    await speak('Dime el gasto. Por ejemplo: gasolina sesenta euros hoy en Repsol con tarjeta.');
    parseVoice(await listen(), st);
    for (let k = 0; k < 2 && !(st.total > 0); k++) { await speak('¿Cuánto ha sido?'); parseVoice(await listen(), st); }
    if (!st.categoria) { await speak('¿De qué es el gasto? Combustible, material, productos, seguro…'); const a = await listen(); parseVoice(a, st); if (!st.categoria) st.categoria = 'Otros'; }
    if (!st.metodo) { await speak('¿Cómo lo pagaste? Tarjeta, efectivo o bizum.'); parseVoice(await listen(), st); }
    await speak('Listo. Revísalo y pulsa guardar.');
  } catch (e) { toast(e.message, true); if (!st.total) { if (btn) btn.classList.remove('rec'); return; } }
  if (btn) btn.classList.remove('rec');
  accSheet(null, Object.assign({ fecha: madridDay(), tipo: st.categoria === 'Impuesto' ? 'Impuesto' : 'Gasto', deducible: st.categoria === 'Impuesto' ? 'No' : 'Sí', ivaPct: st.ivaPct == null ? 21 : st.ivaPct }, st, { notas: 'Dictado: ' + (st.concepto || '') }));
}
/* Extracto bancario */
async function bankImport() {
  const files = await new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.xls,.xlsx,.csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; i.onchange = () => res(Array.from(i.files || [])); i.click(); });
  if (!files.length) return;
  const f = files[0];
  const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  let r; if (!(await command(async () => { r = await api('bankRead', { data: data.replace(/^data:[^;]*;/, 'data:' + (f.type || (/\.csv$/i.test(f.name) ? 'text/csv' : 'application/vnd.ms-excel')) + ';'), nombre: f.name }, 120000); }))) return;
  const rows = r.filas || [];
  const hi = rows.findIndex(x => { const t = x.join(' ').toUpperCase(); return /FECHA/.test(t) && /(IMPORTE|CARGO|ABONO|CANTIDAD)/.test(t); });
  if (hi < 0) return toast('No reconozco el formato del extracto. Mándamelo por el chat y lo adapto.', true);
  const H = rows[hi].map(x => String(x).toUpperCase());
  const ci = re => H.findIndex(h => re.test(h));
  const cF = ci(/FECHA VALOR|F\. VALOR/) >= 0 ? ci(/FECHA VALOR|F\. VALOR/) : ci(/FECHA/), cC = ci(/CONCEPTO|DESCRIPCI|DETALLE|MOVIMIENTO/), cI = ci(/IMPORTE|CANTIDAD/), cCar = ci(/CARGO|DEBE/), cAb = ci(/ABONO|HABER/), cO = ci(/OBSERV|INFORMACI|REFERENCIA/);
  const toDay = v => { v = String(v).trim(); if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10); const m = v.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/); return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad(Number(m[2])) + '-' + pad(Number(m[1])) : ''; };
  const val = v => typeof v === 'number' ? v : numES(v);
  const movs = rows.slice(hi + 1).map((x, i) => { const imp = cI >= 0 ? val(x[cI]) : (val(x[cAb]) || 0) - (val(x[cCar]) || 0); return { i: i, fecha: toDay(x[cF]), concepto: String([x[cC], cO >= 0 ? x[cO] : ''].filter(Boolean).join(' · ')).trim(), importe: Math.round((imp || 0) * 100) / 100 }; }).filter(m => m.fecha && m.importe);
  if (!movs.length) return toast('El extracto no tiene movimientos.', true);
  bankSheet(movs);
}
function bankSheet(movs) {
  const yaGasto = (S.crm.contabilidad || []).filter(m => m.tipo !== 'Anulado');
  const facts = C.facturas();
  const cats = (S.crm.categorias || []);
  movs.forEach(m => {
    const a = Math.abs(m.importe);
    const dup = m.importe < 0 ? yaGasto.find(g => Math.abs(C.num(g.total) - a) < 0.02 && Math.abs(C.days(g.fecha) - C.days(m.fecha)) <= 3) : facts.find(f => (f.cobros || []).some(c => Math.abs(C.num(c.importe) - a) < 0.02 && Math.abs(C.days(c.fecha) - C.days(m.fecha)) <= 5));
    m.dup = !!dup;
    if (m.importe > 0) {
      const t = norm(m.concepto);
      const f = facts.find(f => C.pendiente(f) > 0.01 && Math.abs(C.pendiente(f) - a) < 0.02 && (t.indexOf(norm(String(f.datos && f.datos.nombre).split(' ')[0])) >= 0 || true)) || facts.find(f => C.pendiente(f) > 0.01 && Math.abs(C.num(f.total) - a) < 0.02);
      m.sug = m.dup ? 'skip' : f ? 'cobro:' + f.id : 'skip';
    } else {
      const g = guessCat(m.concepto);
      m.sug = m.dup ? 'skip' : g && g.categoria !== 'Otros' ? (g.categoria === 'Impuesto' ? 'imp' : 'cat:' + g.categoria) : 'skip';
      m.iva = g ? g.ivaPct : 21;
    }
  });
  const opts = m => m.importe > 0
    ? '<option value="skip">No registrar</option>' + facts.filter(f => C.pendiente(f) > 0.01).map(f => '<option value="cobro:' + esc(f.id) + '" ' + (m.sug === 'cobro:' + f.id ? 'selected' : '') + '>Cobro ' + esc(f.numero) + ' · ' + esc(f.datos && f.datos.nombre) + ' (' + C.eur(C.pendiente(f)) + ')</option>').join('')
    : '<option value="skip" ' + (m.sug === 'skip' ? 'selected' : '') + '>No registrar (ya está o es personal)</option><option value="imp" ' + (m.sug === 'imp' ? 'selected' : '') + '>Impuesto pagado (303/130…)</option>' + cats.map(c => '<option value="cat:' + esc(c) + '" ' + (m.sug === 'cat:' + c ? 'selected' : '') + '>Gasto · ' + esc(c) + '</option>').join('');
  const nNew = movs.filter(m => m.sug !== 'skip').length;
  sheet('Extracto del banco · ' + movs.length + ' movimientos', '<p class="small muted">Te propongo qué es cada movimiento. Cambia lo que no cuadre y pulsa guardar. Los que ya estaban registrados salen marcados como «No registrar».</p>' +
    '<div class="list" style="margin-top:8px">' + movs.map(m => '<div class="bk-row ' + (m.dup ? 'done' : '') + '" data-bk="' + m.i + '"><span class="tiny muted">' + C.dShort(m.fecha) + '</span><span class="small ellipsis" title="' + esc(m.concepto) + '">' + esc(m.concepto || '—') + (m.dup ? ' <span class="chip ok">Ya registrado</span>' : '') + '</span><span class="amt ' + (m.importe < 0 ? 'neg' : 'pos') + '">' + C.eur(m.importe) + '</span><select class="in">' + opts(m) + '</select></div>').join('') + '</div>' +
    '<div class="actions"><button class="btn green" id="bksv">' + icon('check') + 'Guardar (' + nNew + ')</button></div>', (el, close) => {
    const count = () => { const n = $$('[data-bk] select', el).filter(s => s.value !== 'skip').length; $('#bksv', el).innerHTML = icon('check') + 'Guardar (' + n + ')'; };
    $$('[data-bk] select', el).forEach(s => s.onchange = count);
    $('#bksv', el).onclick = async () => {
      const gastos = [], cobros = [];
      $$('[data-bk]', el).forEach(row => {
        const m = movs.find(x => x.i === Number(row.dataset.bk)), v = $('select', row).value;
        if (v === 'skip') return;
        if (v.indexOf('cobro:') === 0) cobros.push({ id: v.slice(6), importe: Math.abs(m.importe), fecha: m.fecha });
        else if (v === 'imp') gastos.push({ fecha: m.fecha, tipo: 'Impuesto', categoria: /130/.test(m.concepto) ? 'Modelo 130' : /303/.test(m.concepto) ? 'Modelo 303' : 'Impuesto', concepto: m.concepto, total: Math.abs(m.importe), ivaPct: 0, deducible: 'No', ivaDed: 0, ref: 'banco:' + m.fecha + ':' + m.importe });
        else { const cat = v.slice(4), z = ['Seguros', 'Seguridad Social', 'Comisiones bancarias'].indexOf(cat) >= 0; gastos.push({ fecha: m.fecha, tipo: 'Gasto', categoria: cat, concepto: m.concepto, total: Math.abs(m.importe), ivaPct: z ? 0 : (m.iva == null ? 21 : m.iva), deducible: z ? 'Sí' : 'Pendiente', ivaDed: 100, notas: z ? '' : 'Desde el extracto: revisa el IVA con la factura.', ref: 'banco:' + m.fecha + ':' + m.importe }); }
      });
      if (!gastos.length && !cobros.length) return close();
      let r; if (await command(async () => { r = await api('accBatch', { gastos: gastos, cobros: cobros }, 90000); await loadCrm(true); }, 'Guardado')) { close(); toast(r.gastos + ' gastos y ' + r.cobros + ' cobros registrados'); render(); }
    };
  });
}

/* ---------- Agenda (Google Calendar) ---------- */
function evDay(e) { return e.todoDia ? new Date(e.inicio).toISOString().slice(0, 10) : madridDay(e.inicio); }
function evKind(e) { return /^Seguimiento/.test(e.titulo) ? 'segx' : /^Reuni/.test(e.titulo) ? 'seg' : /servicio|limpieza|k2|lavado|interior|exterior/i.test(e.titulo) ? 'srv' : 'otro'; }
function monday(d) { const x = new Date(d + 'T12:00:00Z'), w = (x.getUTCDay() + 6) % 7; return shiftDay(d, -w); }
VIEWS.agenda = function () {
  if (!isAdmin()) return VIEWS.inicio();
  const view = S.ui.agView || (window.innerWidth >= 900 ? 'semana' : 'semana'), base = S.ui.agDay || madridDay(), hoy = madridDay();
  let from, to, title;
  if (view === 'mes') { const m1 = base.slice(0, 8) + '01'; from = monday(m1); to = shiftDay(from, 41); title = new Date(m1 + 'T12:00:00Z').toLocaleDateString('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  else if (view === 'semana') { from = monday(base); to = shiftDay(from, 6); title = C.dShort(from) + ' – ' + C.dShort(to); }
  else { from = to = base; title = new Date(base + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); }
  const step = view === 'mes' ? 'mes' : view === 'semana' ? 7 : 1;
  const html = '<div class="row" style="gap:8px;flex-wrap:wrap"><div class="seg">' + [['mes', 'Mes'], ['semana', 'Semana'], ['dia', 'Día']].map(v => '<button data-av="' + v[0] + '" class="' + (view === v[0] ? 'on' : '') + '">' + v[1] + '</button>').join('') + '</div>' +
    '<div class="row grow" style="gap:6px;justify-content:flex-end"><button class="btn ghost sm" id="agp" aria-label="Anterior">' + icon('back', 's') + '</button><button class="btn ghost sm" id="agh">Hoy</button><button class="btn ghost sm" id="agn" aria-label="Siguiente">' + icon('chev', 's') + '</button><button class="btn green sm" id="agnew">' + icon('plus', 's') + '<span class="hide-s">Evento</span></button></div></div>' +
    '<h2 style="margin:12px 2px 8px">' + esc(title.charAt(0).toUpperCase() + title.slice(1)) + '</h2>' +
    '<div id="agl"><div class="card empty">Cargando tu calendario…</div></div>' +
    '<div class="row small muted" style="gap:14px;margin-top:8px;flex-wrap:wrap"><span><i class="dot srv"></i>Servicios</span><span><i class="dot seg"></i>Reuniones</span><span><i class="dot otro"></i>Otros</span></div>';
  return { title: 'Agenda', html: html, mount: async el => {
    const move = n => { if (step === 'mes') { const d = new Date(base.slice(0, 8) + '15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); S.ui.agDay = d.toISOString().slice(0, 10); } else S.ui.agDay = shiftDay(base, n * step); render(); };
    $('#agp', el).onclick = () => move(-1); $('#agn', el).onclick = () => move(1);
    $('#agh', el).onclick = () => { S.ui.agDay = hoy; render(); };
    $$('[data-av]', el).forEach(b => b.onclick = () => { S.ui.agView = b.dataset.av; render(); });
    $('#agnew', el).onclick = () => eventSheet(null, view === 'dia' ? base : null);
    let r;
    try { r = await api('agendaList', { from: from, to: to }); } catch (e) { const b = $('#agl'); if (b) b.innerHTML = empty('alert', 'No disponible', e.message); return; }
    const box = $('#agl'); if (!box) return;
    if (!r.ok) { box.innerHTML = empty('calendar', 'Calendar sin conectar', 'Ejecuta activarCrm() en el editor de Apps Script para autorizarlo.'); return; }
    const by = {};
    r.eventos = r.eventos.filter(e => evKind(e) !== 'segx');   // v4.15: el calendario, solo citas; los seguimientos van a Pendientes
    r.eventos.forEach(e => (by[evDay(e)] = by[evDay(e)] || []).push(e));
    Object.keys(by).forEach(d => by[d].sort((a, b) => (a.todoDia ? 0 : 1) - (b.todoDia ? 0 : 1) || a.inicio.localeCompare(b.inicio)));
    const evRow = e => '<div class="ag-e ' + evKind(e) + '" data-e="' + esc(e.id) + '"><span class="ag-t">' + (e.todoDia ? 'Todo el día' : fTime(e.inicio) + '–' + fTime(e.fin)) + '</span><b class="grow ellipsis">' + esc(e.titulo) + '</b></div>';
    if (view === 'mes') {
      const m = base.slice(0, 7);
      let g = '<div class="cal-m">' + ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => '<div class="cal-h">' + d + '</div>').join('');
      for (let d = from; d <= to; d = shiftDay(d, 1)) {
        const l = by[d] || [];
        g += '<button class="cal-d ' + (d.slice(0, 7) !== m ? 'out ' : '') + (d === hoy ? 'today' : '') + '" data-day="' + d + '"><span class="n">' + Number(d.slice(8)) + '</span>' + l.slice(0, 3).map(e => '<span class="pill ' + evKind(e) + '">' + esc(e.titulo.replace(/^Seguimiento · /, '')) + '</span>').join('') + (l.length > 3 ? '<span class="more">+' + (l.length - 3) + '</span>' : '') + '</button>';
      }
      box.innerHTML = g + '</div>';
      $$('[data-day]', box).forEach(b => b.onclick = () => { S.ui.agDay = b.dataset.day; S.ui.agView = 'dia'; render(); });
    } else if (view === 'semana') {
      const days = []; for (let d = from; d <= to; d = shiftDay(d, 1)) days.push(d);
      box.innerHTML = '<div class="cal-w">' + days.map(d => '<div class="ag-d"><button class="ag-h ' + (d === hoy ? 'today' : '') + '" data-day="' + d + '">' + new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }) + '</button>' + ((by[d] || []).map(evRow).join('') || '<p class="tiny muted" style="padding:4px 2px">—</p>') + '</div>').join('') + '</div>';
      $$('[data-day]', box).forEach(b => b.onclick = () => { S.ui.agDay = b.dataset.day; S.ui.agView = 'dia'; render(); });
    } else {
      const l = by[base] || [], allDay = l.filter(e => e.todoDia), timed = l.filter(e => !e.todoDia);
      box.innerHTML = (allDay.length ? '<div class="card" style="padding:8px 12px">' + allDay.map(evRow).join('') + '</div>' : '') +
        '<div class="cal-dia">' + Array.from({ length: 14 }, (_, k) => k + 7).map(h => { const hh = pad(h); const evs = timed.filter(e => fTime(e.inicio).slice(0, 2) === hh); return '<div class="hr"><span>' + hh + ':00</span><div class="grow">' + evs.map(evRow).join('') + '</div></div>'; }).join('') + '</div>' +
        (timed.some(e => Number(fTime(e.inicio).slice(0, 2)) < 7 || Number(fTime(e.inicio).slice(0, 2)) > 20) ? '<div class="card" style="padding:8px 12px">' + timed.filter(e => Number(fTime(e.inicio).slice(0, 2)) < 7 || Number(fTime(e.inicio).slice(0, 2)) > 20).map(evRow).join('') + '</div>' : '');
    }
    $$('[data-e]', box).forEach(x => x.onclick = () => eventSheet(r.eventos.find(e => e.id === x.dataset.e)));
  } };
};
function eventSheet(ev, dia) {
  const d = ev ? evDay(ev) : (dia || madridDay());
  sheet(ev ? 'Evento' : 'Nuevo evento', '<label class="f" style="margin-top:0">Título</label><input class="in" id="et" value="' + esc(ev ? ev.titulo : '') + '" placeholder="Servicio K2 · 4 autocaravanas">' +
    '<div class="two"><div><label class="f">Fecha</label><input type="date" class="in" id="ed" value="' + d + '"></div><div class="two"><div><label class="f">Inicio</label><input type="time" class="in" id="ei" value="' + (ev && !ev.todoDia ? fTime(ev.inicio) : '') + '"></div><div><label class="f">Fin</label><input type="time" class="in" id="ef" value="' + (ev && !ev.todoDia ? fTime(ev.fin) : '') + '"></div></div></div>' +
    '<label class="f">Lugar</label><input class="in" id="el" value="' + esc(ev ? ev.lugar : '') + '"><label class="f">Notas</label><textarea class="in" id="en">' + esc(ev ? ev.notas : '') + '</textarea>' +
    '<p class="tiny muted">Sin hora, se guarda como evento de todo el día.</p><div class="actions">' + (ev ? '<button class="btn danger" id="edel">Borrar</button>' : '') + '<button class="btn" id="esv">Guardar</button></div>', (el, close) => {
    $('#esv', el).onclick = async () => { if (await command(() => api('agendaSave', { id: ev ? ev.id : '', titulo: $('#et', el).value, fecha: $('#ed', el).value, inicio: $('#ei', el).value, fin: $('#ef', el).value, lugar: $('#el', el).value, notas: $('#en', el).value }), 'Guardado en tu calendario')) { close(); render(); } };
    const dl = $('#edel', el); if (dl) dl.onclick = async () => { if (await command(() => api('agendaDelete', { id: ev.id }), 'Borrado')) { close(); render(); } };
  });
}

/* ---------- Mis datos (socios y equipo) ---------- */
function profileSheet() {
  const m = me();
  sheet('Mis datos', '<p class="small muted">Los usamos para avisarte. Tu nombre lo pone dirección al crear tu usuario.</p><label class="f">Correo</label><input class="in" id="me1" type="email" value="' + esc(m.email || '') + '"><label class="f">Teléfono</label><input class="in" id="me2" inputmode="tel" value="' + esc(m.telefono || '') + '"><div class="actions"><button class="btn" id="msv">Guardar</button></div>', (el, close) => {
    $('#msv', el).onclick = async () => { if (await command(async () => { const r = await api('profileSave', { email: $('#me1', el).value, telefono: $('#me2', el).value }); Object.assign(S.data.me, r); persistSnap(); }, 'Guardado')) { close(); render(); } };
  });
}

/* ---------- Vehículo animado en la línea de pasos (vista del cliente) ---------- */
const RV_X = [40, 180, 320, 460, 600];
function vehKind(v) { v = String(v || '').toLowerCase(); if (/camper/.test(v)) return 'camper'; if (/caravana/.test(v) && !/auto/.test(v)) return 'caravana'; if (/coche|turismo/.test(v)) return 'coche'; if (/furgo/.test(v)) return 'furgo'; if (/tractora|cabeza/.test(v)) return 'tractora'; if (/cami/.test(v)) return 'camion'; if (/autob|bus/.test(v)) return 'bus'; return 'auto'; }
function vehSvg(kind) {
  const B = '#1f7a58', D = '#102d48', W = '#ffffff', G = '#33424a', Y = '#ac812e';
  const wh = (x, r) => '<g class="wh"><circle cx="' + x + '" cy="' + (92 - r) + '" r="' + r + '" fill="' + G + '"/><circle cx="' + x + '" cy="' + (92 - r) + '" r="' + (r * 0.42) + '" fill="#cfd8dc"/><line x1="' + (x - r + 2) + '" y1="' + (92 - r) + '" x2="' + (x + r - 2) + '" y2="' + (92 - r) + '" stroke="#cfd8dc" stroke-width="1.3"/></g>';
  const st = 'stroke="' + D + '" stroke-width="1.6"';
  return {
    auto: '<path d="M-42 82V38q0-6 6-6h58q8 0 12 8l9 18q4 4 4 10v14z" fill="' + W + '" ' + st + '/><path d="M-42 50h80" stroke="' + Y + '" stroke-width="2"/><rect x="-34" y="39" width="14" height="9" rx="2" fill="' + B + '"/><rect x="-14" y="39" width="14" height="9" rx="2" fill="' + B + '"/><path d="M28 42l7 15h-11v-15z" fill="' + B + '"/>' + wh(-26, 9) + wh(28, 9),
    camper: '<path d="M-34 82V44q0-6 6-6h44q6 0 10 6l10 14q4 2 4 8v16z" fill="' + W + '" ' + st + '/><path d="M-34 60h70" stroke="' + Y + '" stroke-width="2"/><rect x="-26" y="45" width="24" height="10" rx="2" fill="' + B + '"/><path d="M18 46l8 12h-12v-12z" fill="' + B + '"/>' + wh(-20, 8) + wh(22, 8),
    caravana: '<path d="M-40 82V40q0-7 8-7h52q14 0 16 15v34z" fill="' + W + '" ' + st + '/><path d="M-40 58h76" stroke="' + Y + '" stroke-width="2"/><rect x="-30" y="42" width="18" height="10" rx="2" fill="' + B + '"/><rect x="2" y="42" width="18" height="10" rx="2" fill="' + B + '"/><path d="M36 76l16 4" stroke="' + G + '" stroke-width="2.5"/>' + wh(-4, 9),
    coche: '<path d="M-34 82V66l11-4 10-14h28l13 14 12 4v16z" fill="' + W + '" ' + st + '/><path d="M-9 51h10v11h-19z M5 51h8l9 11h-17z" fill="' + B + '"/>' + wh(-19, 8) + wh(23, 8),
    furgo: '<path d="M-38 82V40q0-4 4-4h50q6 0 10 8l9 15q4 2 4 8v15z" fill="' + W + '" ' + st + '/><path d="M-38 62h76" stroke="' + Y + '" stroke-width="2"/><path d="M20 44l8 15h-12v-15z" fill="' + B + '"/>' + wh(-24, 8) + wh(25, 8),
    tractora: '<rect x="-30" y="62" width="22" height="10" fill="' + G + '"/><path d="M-12 82V34q0-4 4-4h26q7 0 9 7l6 21v24z" fill="' + W + '" ' + st + '/><rect x="3" y="38" width="17" height="15" rx="2" fill="' + B + '"/><rect x="-16" y="22" width="4" height="14" rx="1" fill="' + G + '"/>' + wh(-20, 9) + wh(20, 9),
    camion: '<rect x="-52" y="28" width="64" height="54" rx="3" fill="' + W + '" ' + st + '/><path d="M-52 60h64" stroke="' + Y + '" stroke-width="2"/><path d="M14 82V42h15l13 15v25z" fill="' + W + '" ' + st + '/><path d="M29 46l9 11h-11v-11z" fill="' + B + '"/>' + wh(-36, 9) + wh(-14, 9) + wh(30, 9),
    bus: '<rect x="-54" y="32" width="108" height="50" rx="7" fill="' + W + '" ' + st + '/><path d="M-54 66h108" stroke="' + Y + '" stroke-width="2"/>' + [-46, -26, -6, 14].map(x => '<rect x="' + x + '" y="40" width="16" height="13" rx="2" fill="' + B + '"/>').join('') + '<rect x="37" y="40" width="12" height="26" rx="2" fill="' + B + '"/>' + wh(-32, 9) + wh(32, 9)
  }[kind];
}
function rvStepper(s) {
  const k = Math.max(0, ETAPAS.indexOf(s.etapa));
  const when = { 0: s.creado, 3: s.listo, 4: s.cerrado };
  const prev = S.ui.rvStep && S.ui.rvStep[s.id] != null ? S.ui.rvStep[s.id] : (k > 0 ? k - 1 : 0);
  return '<div class="rv-steps"><svg viewBox="0 0 640 138" width="100%" role="img" aria-label="Estado: ' + esc(s.etapa) + '">' +
    '<line x1="40" y1="96" x2="600" y2="96" stroke="#dbe3e6" stroke-width="4" stroke-linecap="round"/>' +
    '<line class="rv-prog" x1="40" y1="96" x2="' + RV_X[prev] + '" y2="96" data-x2="' + RV_X[k] + '" stroke="#1f7a58" stroke-width="4" stroke-linecap="round"/>' +
    ETAPAS.map((e, i) => '<circle cx="' + RV_X[i] + '" cy="96" r="7" fill="' + (i <= k ? '#1f7a58' : '#fff') + '" stroke="' + (i <= k ? '#1f7a58' : '#c5d1d6') + '" stroke-width="2.5"/>' +
      '<text x="' + RV_X[i] + '" y="117" text-anchor="middle" font-size="12" font-weight="' + (i === k ? 700 : 500) + '" fill="' + (i === k ? '#102d48' : '#6b8089') + '">' + e + '</text>' +
      (when[i] && i <= k ? '<text x="' + RV_X[i] + '" y="130" text-anchor="middle" font-size="10" fill="#8a9ba4">' + esc(fDate(when[i], true)) + '</text>' : '')).join('') +
    (k === 1 ? [0, 1, 2].map(i => '<circle cx="' + (RV_X[1] - 24 + i * 22) + '" cy="30" r="' + (4 + i) + '" fill="none" stroke="#85B7EB" stroke-width="1.6"><animate attributeName="cy" values="44;6;44" dur="' + (1.7 + i * 0.35) + 's" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0;1" dur="' + (1.7 + i * 0.35) + 's" repeatCount="indefinite"/></circle>').join('') : '') +
    (k === 4 ? '<g transform="translate(' + RV_X[4] + ',24)"><circle r="11" fill="#1f7a58"/><path d="M-5 0l3.5 3.5L5-4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>' : '') +
    '<g class="rv-veh" data-sid="' + esc(s.id) + '" data-k="' + k + '" data-x="' + RV_X[k] + '" style="transform:translateX(' + RV_X[prev] + 'px)">' + vehSvg(vehKind(s.vehiculo)) + '</g></svg></div>';
}
function animRv() {
  S.ui.rvStep = S.ui.rvStep || {};
  $$('.rv-veh').forEach(g => {
    const x = g.dataset.x, sid = g.dataset.sid, k = Number(g.dataset.k);
    const moving = S.ui.rvStep[sid] !== k;
    const line = g.closest('svg').querySelector('.rv-prog');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (moving) g.classList.add('go');
      g.style.transform = 'translateX(' + x + 'px)';
      if (line) line.setAttribute('x2', line.dataset.x2);
      setTimeout(() => g.classList.remove('go'), 1700);
    }));
    S.ui.rvStep[sid] = k;
  });
}

function crmStrip() {
  loadCrm();
  if (!S.crm) return '';
  const hoy = madridDay();
  const segs = C.activos().filter(c => !c.revisar && c.proxFecha && c.proxFecha <= hoy).length + S.crm.clientes.filter(c => c.crm && c.crm.proxFecha && c.crm.proxFecha <= hoy).length;
  const pend = C.facturas().reduce((n, f) => n + C.pendiente(f), 0);
  const frio = S.crm.clientes.filter(c => c.activo && c.estado === 'Se enfría').length;
  return '<button class="strip" data-act="go" data-to="panel">' + icon('chart', 's') + '<span><b>' + segs + '</b> seguimientos hoy</span><span><b>' + C.eur0(pend) + '</b> por cobrar</span>' + (frio ? '<span class="bad-t"><b>' + frio + '</b> se enfría' + (frio > 1 ? 'n' : '') + '</span>' : '') + icon('chev', 's') + '</button>';
}

/* ============================ Relojes en vivo ============================ */

function tick() {
  if (!S.data) return;
  $$('[data-sum]').forEach(el => {
    const [sid, kind, who] = el.dataset.sum.split('|');
    const times = (S.archived && S.archived.service.id === sid ? S.archived.times : D.times(sid));
    const ms = D.sum(times, t => t.tipo === kind && (!who || t.usuario === who));
    el.textContent = el.dataset.fmt === 'dur' ? dur(ms) : hms(ms);
  });
  $$('[data-since]').forEach(el => { el.textContent = hms(Date.now() - Date.parse(el.dataset.since)); });
  $$('[data-work]').forEach(el => { const j = workCache && workCache.current; el.textContent = hms(j ? workMs(j) : 0); });
}
setInterval(tick, 1000);

/* ============================ Arranque ============================ */


const TIPO_LBL = { 'Interior completo': 'Interior estándar', 'Interior profundo': 'Interior intensiva', 'Integral completo': 'Estándar + exterior', 'Integral profundo': 'Intensiva + exterior', Exterior: 'Solo exterior' };
const EXTRA_LBL = { 'Extracción tapicerías': 'Tapicerías', 'Desmontaje autorizado': 'Desmontaje de asientos' };
async function motivoPerdido() {
  const m = await promptSheet('¿Por qué no contrata?', 'Motivo (obligatorio). Volveremos a intentarlo en 4 meses: te aparecerá en seguimientos.', { chips: ['Precio', 'Fecha', 'Fuera de zona', 'No contesta', 'Lo hace él mismo', 'Otra empresa', 'Ya no lo necesita'], ok: 'Marcar perdido' });
  if (m === null) return null;
  if (!String(m).trim()) { toast('Indica el motivo.', true); return null; }
  return String(m).trim();
}
/* Cita programada: empezar, cambiar día, dejar pendiente, cancelar o borrar (pruebas). */
function progManage(p, empezar) {
  sheet(p.nombre, '<p class="small muted" style="margin-top:0">' + esc([p.numero, p.dia ? fDate(p.dia + 'T12:00:00Z') : 'sin día', p.matricula, p.lugar].filter(Boolean).join(' · ')) + '</p>' +
    '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
    '<button class="btn green wide" data-pa="go">' + icon('play', 's') + 'Empezar el servicio ahora</button>' +
    '<button class="btn ghost wide" data-pa="dia">' + icon('calendar', 's') + 'Cambiar de día</button>' +
    '<button class="btn ghost wide" data-pa="pend">' + icon('clock', 's') + 'Dejar pendiente (sin fecha)</button>' +
    '<button class="btn ghost wide" data-pa="canc">' + icon('x', 's') + 'Cancelar la cita</button>' +
    '<button class="btn ghost wide" data-pa="ver">' + icon('mail', 's') + 'Abrir la solicitud</button>' +
    '<button class="btn danger wide" data-pa="del">' + icon('trash', 's') + 'Eliminar (solo pruebas)</button></div>', (sh, close) => {
    const st = async (body, msg) => { if (await command(async () => { await api('solState', Object.assign({ id: p.id }, body)); S.sols = null; S.data = await api('sync', {}); if (S.crm) loadCrm(true); }, msg)) { close(); render(); if (typeof loadAtender === 'function' && $('#atender')) loadAtender(); } };
    $('[data-pa="go"]', sh).onclick = () => { close(); empezar ? empezar() : go('solicitud/' + p.id); };
    $('[data-pa="ver"]', sh).onclick = () => { close(); go('solicitud/' + p.id); };
    $('[data-pa="dia"]', sh).onclick = () => { close(); sheet('Cambiar de día', '<label class="f">Nuevo día</label><input class="in" type="date" id="pd" value="' + esc(p.dia || '') + '"><label class="check" style="margin-top:10px"><input type="checkbox" id="pav" checked> Avisar al cliente por correo</label><div class="actions"><button class="btn" id="pok">Cambiar</button></div>', (s2, c2) => { $('#pok', s2).onclick = () => { const d = $('#pd', s2).value; if (!d) return toast('Elige el día', true); c2(); st({ estado: 'Programada', dia: d, avisar: $('#pav', s2).checked }, 'Cita cambiada'); }; }); };
    $('[data-pa="pend"]', sh).onclick = () => { close(); st({ estado: 'Aceptada' }, 'Queda pendiente de fecha'); };
    $('[data-pa="canc"]', sh).onclick = async () => { close(); const why = await promptSheet('Cancelar la cita', 'Motivo (opcional)', { chips: ['No puede ese día', 'Ya no lo necesita', 'Prueba'], ok: 'Cancelar cita' }); if (why === null) return; st({ estado: 'Cancelada', motivo: why }, 'Cita cancelada'); };
    $('[data-pa="del"]', sh).onclick = async () => { close(); if (!(await confirmSheet('Eliminar ' + p.numero, 'Se borra para siempre con su cita del calendario. Solo para pruebas.', 'Eliminar', true))) return; if (await command(async () => { await api('solDelete', { id: p.id }); S.sols = null; S.data = await api('sync', {}); if (S.crm) loadCrm(true); }, 'Eliminada')) render(); };
  });
}
function progHtml() {
  const hoy = madridDay(), l = (S.data.programados || []).filter(p => p.dia <= hoy);
  if (l.length && isAdmin()) return '<div class="card" style="margin-top:10px;border:2px solid var(--green);padding:8px 14px"><b class="small">' + icon('calendar', 's') + ' Programados para hoy</b>' + l.map(p => '<button class="li" data-pm="' + esc(p.id) + '" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left;cursor:pointer;padding:10px 0;display:flex;gap:8px;align-items:center"><div class="grow"><b>' + esc(p.nombre) + '</b><div class="small muted">' + esc([fDate(p.dia + 'T12:00:00Z'), p.matricula, p.lugar].filter(Boolean).join(' · ')) + '</div></div><span class="small muted">Gestionar</span>' + icon('chev', 's') + '</button>').join('') + '</div>';
  return l.length ? '<a class="banner wide" style="margin-top:10px;text-decoration:none;background:var(--ok-bg);color:var(--ok)" href="#/nuevo">' + icon('calendar') + '<span class="grow"><b>' + l.length + (l.length > 1 ? ' servicios programados' : ' servicio programado') + ' para hoy</b> · ' + esc(l.map(p => p.nombre).join(', ')) + '</span>' + icon('chev', 's') + '</a>' : '';
}
async function loadAtender() {
  const box = $('#atender'); if (!box) return;
  const draw = A => {
    const blocks = [
      ['aceptadas', 'Aceptados: confirmar día', 'bad', x => 'solicitud/' + x.id, x => x.nombre + ' · propone ' + (x.propuesto ? fDate(x.propuesto + 'T12:00:00Z') : '—')],
      ['programadas', 'Programados para hoy o mañana', 'ok', x => 'solicitud/' + x.id, x => x.nombre + ' · ' + (x.dia ? fDate(x.dia + 'T12:00:00Z') : '')],
      ['nuevas', 'Solicitudes nuevas', 'warn', x => 'solicitud/' + x.id, x => x.nombre + ' · ' + x.resumen],
      ['mensajes', 'Mensajes sin responder', 'warn', x => 'solicitud/' + x.id, x => x.nombre + ' · ' + x.numero],
      ['colaboradores', 'Quieren ser colaboradores', 'warn', () => 'clientes', x => x.nombre + ' · ' + (x.telefono || '')],
      ['bonos', 'Bonos y tarjetas pendientes de pago', 'warn', () => 'monedero', x => (x.ref || '') + ' · ' + x.nombre + ' · ' + money(x.total)],
      ['sinSolicitud', 'Cuentas sin solicitud (24 h)', 'info', x => x.contacto ? 'contacto/' + x.contacto : 'comercial', x => x.nombre + (x.ayuda ? ' · correo de ayuda enviado' : '')],
      ['nuevosHoy', 'Nuevos hoy', 'info', x => 'contacto/' + x.id, x => x.nombre + (x.origen ? ' · ' + x.origen : '')]
    ].filter(b => (A[b[0]] || []).length);
    box.innerHTML = '<div class="card" style="margin-top:10px"><div class="row between"><h2>Para atender hoy</h2><span class="small muted">' + (blocks.length ? '' : 'Todo al día ✓') + '</span></div>' +
      '<input class="in" id="gsearch" placeholder="Buscar persona: nombre, teléfono o matrícula" autocomplete="off" style="margin-top:8px"><div id="gres"></div>' +
      blocks.map(b => '<details style="margin-top:10px"' + (S.ui['at_' + b[0]] ? ' open' : '') + ' data-at="' + b[0] + '"><summary class="row" style="gap:6px;cursor:pointer;list-style:none"><span class="chip ' + b[2] + '">' + A[b[0]].length + '</span><b class="small grow">' + esc(b[1]) + '</b>' + icon('chev', 's') + '</summary>' + A[b[0]].slice(0, 30).map(x => '<a class="li" href="#/' + esc(b[3](x)) + '" style="padding:8px 0;display:flex;align-items:center;gap:8px;text-decoration:none;color:inherit"><div class="grow small">' + esc(b[4](x)) + '</div>' + (b[0] === 'sinSolicitud' && x.telefono ? '<span class="btn sm soft" data-wa="' + esc(x.telefono) + '" data-n="' + esc(String(x.nombre).split(' ')[0]) + '">WhatsApp</span>' : '') + icon('chev', 's') + '</a>').join('') + '</details>').join('') + '</div>';
    $$('[data-at]', box).forEach(d => d.ontoggle = () => { S.ui['at_' + d.dataset.at] = d.open; });
    $$('[data-wa]', box).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); const t = waNum(b.dataset.wa); window.open('https://wa.me/' + (t.length === 9 ? '34' + t : t) + '?text=' + encodeURIComponent('Hola, ' + b.dataset.n + ' 😊 Soy Enrique, de Efecto Mariposa. Vi que creaste tu cuenta: ¿te ayudo a pedir tu presupuesto? Si tienes cualquier duda, dime y lo vemos.'), '_blank'); });
    const q = $('#gsearch', box);
    q.oninput = () => {
      const t = norm(q.value), out = $('#gres', box);
      if (t.length < 2) { out.innerHTML = ''; return; }
      const byMat = {}; D.services().forEach(sv => { if (sv.matricula) (byMat[sv.cliente] = byMat[sv.cliente] || []).push(sv.matricula); });
      const cl = D.clients().filter(c => norm(c.nombre).indexOf(t) >= 0 || norm(c.telefono || '').indexOf(t) >= 0 || (byMat[c.id] || []).some(m => norm(m).indexOf(t) >= 0)).slice(0, 6).map(c => ['ficha/' + c.id, c.nombre, 'Cliente' + (c.telefono ? ' · ' + c.telefono : '')]);
      const pr = ((S.crm && S.crm.contactos) || []).filter(c => !c.cliente && (norm(c.nombre).indexOf(t) >= 0 || norm(c.telefono || '').indexOf(t) >= 0)).slice(0, 6).map(c => ['contacto/' + c.id, c.nombre, 'Prospecto · ' + c.fase]);
      const all = cl.concat(pr);
      out.innerHTML = '<div class="list" style="margin-top:4px">' + (all.length ? all.map(x => '<a class="li" href="#/' + esc(x[0]) + '" style="padding:8px 0;display:flex;align-items:center;gap:8px;text-decoration:none;color:inherit"><div class="grow"><b class="small">' + esc(x[1]) + '</b><div class="tiny muted">' + esc(x[2]) + '</div></div>' + icon('chev', 's') + '</a>').join('') : '<p class="small muted" style="padding:6px 0">Sin resultados.</p>') + '</div>';
    };
  };
  if (S.atender) draw(S.atender);
  if (!S.crm) loadCrm().catch(() => {});
  try { S.atender = await api('atender', {}); if ($('#atender')) draw(S.atender); } catch (e) {}
}

/* ------------------------------------------------------------------ */
/* Solicitudes de la app de clientes (bandeja de dirección)            */
/* ------------------------------------------------------------------ */
SIDE_ADMIN.splice(SIDE_ADMIN.indexOf('Dirección'), 0, ['solicitudes', 'mail', 'Solicitudes app']);
const SOL_GRUPOS = [['Recibida', 'Nuevas · por revisar'], ['Aceptada', 'Aceptadas · confirmar día'], ['Presupuesto revisado', 'Esperando al cliente'], ['Programada', 'Programadas'], ['Hecha', 'Hechas'], ['Rechazada', 'Rechazadas'], ['Cancelada', 'Canceladas']];
async function loadSols(force) {
  if (S.sols && !force && Date.now() - S.solsAt < 30000) return;
  try { S.sols = await api('solList', {}); S.solsAt = Date.now(); render(); } catch (e) { if (!S.sols) { S.sols = []; render(); } }
}
function solBanner() { const n = (S.sols || []).filter(x => x.estado === 'Recibida' || x.estado === 'Aceptada' || x.nuevo).length; return n ? '<a class="banner warn wide" style="margin-top:10px;text-align:left;display:flex;text-decoration:none" href="#/solicitudes">' + icon('mail') + '<span class="grow"><b>' + n + (n > 1 ? ' solicitudes' : ' solicitud') + ' de la app</b> por atender</span>' + icon('chev', 's') + '</a>' : ''; }
function solChip(e) { return '<span class="chip ' + ({ Recibida: 'warn', Aceptada: 'warn', 'Presupuesto revisado': 'info', Programada: 'ok', Hecha: 'ok' }[e] || 'idle') + '">' + esc(e) + '</span>'; }
VIEWS.solicitudes = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.sols) return { title: 'Solicitudes app', html: '<div class="card empty">Cargando solicitudes…</div>', mount: () => loadSols(true) };
  const html = '<div class="card row" style="gap:10px"><div class="grow"><b>Enlace para tus clientes</b><div class="small muted ellipsis">' + esc(location.origin + location.pathname.replace(/[^/]*$/, '') + 'cliente.html') + '</div></div><button class="btn sm soft" id="scopy">' + icon('copy', 's') + 'Copiar</button></div>' +
    (S.sols.length ? SOL_GRUPOS.map(g => { const l = S.sols.filter(s => s.estado === g[0]); return l.length ? '<div class="sec"><h2>' + esc(g[1]) + '</h2><span class="small muted">' + l.length + '</span></div><div class="card list" style="padding:2px 14px">' + l.map(s => rowLink('solicitud/' + s.id, esc(s.nombre) + (s.nuevo ? ' <span class="chip bad" style="margin-left:4px">Mensaje</span>' : ''), esc(s.numero + ' · ' + s.resumen + ' · ' + money(s.total) + (s.fotos ? ' · ' + s.fotos + ' fotos' : '') + (s.dia ? ' · día ' + fDate(s.dia) : s.propuesto ? ' · propone ' + fDate(s.propuesto) : '')), solChip(s.estado))).join('') + '</div>' : ''; }).join('') : empty('mail', 'Aún no hay solicitudes', 'Cuando un cliente pida presupuesto desde la app, aparecerá aquí y en Comercial.'));
  return { title: 'Solicitudes app', html: html, mount: el => {
    S.sol = null; S.solEd = null; loadSols();
    $('#scopy', el).onclick = () => { const u = location.origin + location.pathname.replace(/[^/]*$/, '') + 'cliente.html'; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Enlace copiado'), () => promptSheet('Enlace', 'Cópialo', { placeholder: u })); };
  } };
};
VIEWS.solicitud = function (r) {
  if (!isAdmin()) return VIEWS.inicio();
  const s = S.sol && S.sol.id === r.id ? S.sol : null;
  if (!s) return { title: 'Solicitud', back: true, html: '<div class="card empty">Cargando…</div>', mount: async () => { try { S.sol = await api('solGet', { id: r.id }); render(); } catch (e) { toast(e.message, true); } } };
  const sel = s.sel || {}, ed = S.solEd && S.solEd.id === s.id ? S.solEd : (S.solEd = { id: s.id, lineas: s.lineas.map(l => ({ c: l.c, imp: l.imp })), manual: s.manual || 0 });
  const bruto = ed.lineas.reduce((t, l) => t + (Number(String(l.imp).replace(',', '.')) || 0), 0);
  const html =
    '<div class="card"><div class="row between" style="align-items:flex-start"><div class="grow"><h1 style="font-size:18px">' + esc(s.nombre) + '</h1><p class="small muted">' + esc(s.numero + ' · ' + fDate(s.fecha) + ' · ' + s.vehiculo + ' · ' + s.lugar) + '</p></div>' + solChip(s.estado) + '</div>' +
    '<div style="margin-top:10px">' + telLinks(s.telefono, s.email) + '</div>' +
    '<p class="small muted" style="margin-top:8px">' + esc([sel.tipo === 'coche' ? 'Coche' : 'Antigüedad +' + (sel.a || 0) + ' %', sel.tipo === 'coche' ? '' : 'Estado: ' + ['Habitual', 'Suciedad acumulada', 'Recuperación'][sel.st || 0], sel.rec ? 'Con recogida' : '', sel.sm ? 'Vehículo en San Martín' : '', s.cuenta ? 'Tiene cuenta' : 'Sin cuenta'].filter(Boolean).join(' · ')) + '</p>' +
    (s.procedencia ? '<p class="small" style="margin-top:4px;color:#a8842f">' + esc(s.procedencia) + '</p>' : '') +
    (s.matricula ? '<p class="small" style="margin-top:4px">Matrícula: <b>' + esc(s.matricula) + '</b></p>' : '') +
    (s.servicioId ? '<a class="btn sm green" style="margin-top:8px" href="#/servicio/' + esc(s.servicioId) + '">' + icon('rv', 's') + 'Ver el servicio</a> ' : '') +
    (!s.servicioId && s.estado === 'Programada' ? '<div class="banner" style="margin-top:10px;background:var(--ok-bg);color:var(--ok);flex-wrap:wrap;gap:8px">' + icon('calendar') + '<span class="grow"><b>Cita: ' + esc(s.dia ? fDate(s.dia + 'T12:00:00Z') : 'sin día') + '</b></span><button class="btn sm green" id="sstart">' + icon('play', 's') + 'Empezar</button><button class="btn sm ghost" id="scdia">' + icon('calendar', 's') + 'Cambiar día</button><button class="btn sm ghost" id="spend">Dejar pendiente</button><button class="btn sm ghost" id="scanc">Cancelar cita</button></div>' : '') +
    (s.cliente ? '<a class="small" href="#/ficha/' + esc(s.cliente) + '">Ver ficha de cliente ›</a>' : s.contacto ? '<a class="small" href="#/contacto/' + esc(s.contacto) + '">Ver en Comercial ›</a>' : '') + '</div>' +
    '<div class="card"><h2>Fotos del cliente</h2>' + (s.fotos.length ? '<div class="grid3" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px">' + s.fotos.map(f => '<button class="ph" data-sp="' + esc(f.id) + '" style="aspect-ratio:1;border:0;border-radius:10px;background:var(--bg) center/cover;position:relative;cursor:pointer"><span class="tiny" style="position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.55);color:#fff;border-radius:6px;padding:1px 5px">' + esc(f.slot) + '</span></button>').join('') + '</div>' : '<p class="small muted" style="margin-top:6px">No ha enviado fotos. Puedes pedírselas por el chat.</p>') + '</div>' +
    '<div class="card"><div class="row between"><h2>Presupuesto</h2><span class="small muted">IVA incluido</span></div>' +
    '<div id="sl" style="margin-top:8px">' + ed.lineas.map((l, i) => '<div class="row" style="gap:6px;margin-bottom:6px"><input class="in grow" data-lc="' + i + '" value="' + esc(l.c) + '"><input class="in" style="width:96px;text-align:right" inputmode="decimal" data-li="' + i + '" value="' + esc(String(l.imp).replace('.', ',')) + '"><button class="iconbtn" data-ld="' + i + '" aria-label="Quitar">' + icon('x', 's') + '</button></div>').join('') + '</div>' +
    '<button class="btn sm ghost" id="sadd">' + icon('plus', 's') + 'Añadir línea</button>' +
    '<label class="f">Descuento de cliente (manual, no se suma: se aplica el mejor)</label><div class="chips" id="sman">' + [0, 5, 10, 15, 20].map(p => '<button type="button" data-m="' + p + '" class="' + (Number(ed.manual) === p ? 'on' : '') + '">' + (p ? p + ' %' : 'Ninguno') + '</button>').join('') + '</div>' +
    '<div class="row between" style="margin-top:10px"><span class="small muted">Suma de líneas (antes de descuento)</span><b id="ssum">' + money(bruto) + '</b></div>' +
    (s.descuento ? '<div class="row between"><span class="small muted">Último descuento aplicado: ' + esc(s.descuento.n) + ' (−' + s.descuento.pct + ' %)</span><b>−' + money(s.descuento.imp) + '</b></div>' : '') +
    '<div class="row between" style="margin-top:4px"><span>Total guardado</span><b style="font-size:18px">' + money(s.total) + '</b></div>' +
    (s.vale ? '<div class="row between"><span class="small" style="color:var(--green)">🎁 Vale regalo ' + esc(s.vale.codigo) + (s.estado === 'Hecha' ? ' (descontado)' : ' (se descuenta al marcarla hecha)') + '</span><b>−' + money(s.vale.imp) + '</b></div><div class="row between"><span>A pagar</span><b>' + money(s.pagar) + '</b></div>' : '') +
    '<label class="f">Mensaje para el cliente al enviar (opcional)</label><textarea class="in" id="smsg" placeholder="He visto tus fotos: añado tratamiento de manchas en el sofá."></textarea>' +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost grow" id="ssave">Guardar</button><button class="btn green grow" id="ssend">' + icon('send', 's') + (s.revisado ? 'Reenviar revisado' : 'Enviar revisado') + '</button></div></div>' +
    '<div class="card"><h2>Conversación</h2><div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:320px;overflow:auto" id="schat">' + (s.chat.length ? s.chat.map(m => '<div class="small" style="max-width:85%;padding:7px 10px;border-radius:12px;' + (m.de === 'cliente' ? 'align-self:flex-start;background:var(--bg)' : m.de === 'sistema' ? 'align-self:center;color:var(--muted)' : 'align-self:flex-end;background:var(--ok-bg)') + '">' + esc(m.texto) + '<div class="tiny muted">' + (m.de === 'cliente' ? esc(s.nombre.split(' ')[0]) : m.de === 'sistema' ? '' : 'Tú') + ' · ' + fDate(m.at) + ' ' + fTime(m.at) + '</div></div>').join('') : '<p class="small muted">Sin mensajes.</p>') + '</div>' +
    '<div class="row" style="gap:8px;margin-top:8px"><input class="in grow" id="stxt" placeholder="Responder al cliente (le llega por correo)"><button class="btn sm" id="ssnd">' + icon('send', 's') + '</button></div></div>' +
    '<div class="card"><h2>Estado</h2>' + (s.propuesto && s.estado === 'Aceptada' ? '<p class="small" style="margin-top:4px">El cliente propone el <b>' + fDate(s.propuesto) + '</b>.</p>' : '') +
    '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn sm green" id="sprog">' + icon('calendar', 's') + (s.estado === 'Programada' ? 'Cambiar día' : 'Programar día') + '</button><button class="btn sm" id="sdone">' + icon('check', 's') + 'Hecha · pasa a cliente</button><button class="btn sm ghost" id="srej">Rechazada</button></div>' +
    '<p class="tiny muted" style="margin-top:8px">Al marcarla como hecha, el prospecto pasa a cliente y, si usó el −10 % de bienvenida, queda gastado.</p></div>' +
    (!s.servicioId ? '<button class="btn danger wide" id="sdel" style="margin-top:6px">' + icon('trash', 's') + 'Eliminar solicitud</button><p class="tiny muted" style="margin-top:4px">Solo para pruebas o duplicadas: se borra con sus fotos y su cita. No se puede deshacer.</p>' : '');
  return { title: 'Solicitud ' + s.numero, back: true, html: html, mount: el => {
    $$('[data-sp]', el).forEach(async b => { try { const x = await api('solPhoto', { id: s.id, foto: b.dataset.sp }); b.style.backgroundImage = 'url(' + x.data + ')'; } catch (e) {} b.onclick = async () => { toast('Abriendo…'); try { const x = await api('solPhoto', { id: s.id, foto: b.dataset.sp, grande: true }); sheet('Foto · ' + b.textContent, '<img src="' + x.data + '" style="width:100%;border-radius:10px">'); } catch (e) { toast(e.message, true); } }; });
    const keep = () => { $$('[data-lc]', el).forEach(i => ed.lineas[i.dataset.lc].c = i.value); $$('[data-li]', el).forEach(i => ed.lineas[i.dataset.li].imp = i.value); };
    $$('[data-li],[data-lc]', el).forEach(i => i.oninput = () => { keep(); const t = ed.lineas.reduce((x, l) => x + (Number(String(l.imp).replace(',', '.')) || 0), 0); const o = $('#ssum', el); if (o) o.textContent = money(t); });
    $$('[data-ld]', el).forEach(b => b.onclick = () => { keep(); ed.lineas.splice(Number(b.dataset.ld), 1); render(); });
    $('#sadd', el).onclick = () => { keep(); ed.lineas.push({ c: '', imp: '' }); render(); };
    $$('[data-m]', el).forEach(b => b.onclick = () => { keep(); ed.manual = Number(b.dataset.m); render(); });
    const save = async enviar => { keep(); const ok = await command(async () => { S.sol = await api('solReview', { id: s.id, lineas: ed.lineas.map(l => ({ c: l.c, imp: String(l.imp).replace(',', '.') })), manual: ed.manual, enviar: enviar, mensaje: $('#smsg', el).value }); S.solEd = null; S.sols = null; }, enviar ? 'Presupuesto enviado al cliente' : 'Guardado'); if (ok) render(); };
    $('#ssave', el).onclick = () => save(false);
    if ($('#sstart', el)) $('#sstart', el).onclick = async () => { if (!(S.data.programados || []).some(p => p.id === s.id)) { await command(async () => { S.data = await api('sync', {}); }, ''); } const p = (S.data.programados || []).find(x => x.id === s.id); if (!p) return toast('Este servicio está programado para más adelante.', true); S.newForm = { cliente: p.cliente || 'SOL', sol: p, tipo: p.tipo, vehiculo: p.vehiculo, suciedad: p.suciedad, extras: p.extras.slice(), exterior: p.exterior, pre: { mat: p.matricula, modelo: p.modelo, alcance: p.alcance } }; go('nuevo'); };
    $('#ssend', el).onclick = async () => { if (await confirmSheet('Enviar presupuesto revisado', 'Le llega un correo a ' + s.email + ' para aceptarlo y elegir día.', 'Enviar')) save(true); };
    const ch = $('#schat', el); ch.scrollTop = ch.scrollHeight;
    $('#ssnd', el).onclick = async () => { const v = $('#stxt', el).value.trim(); if (!v) return; if (await command(async () => { S.sol = await api('solMsg', { id: s.id, texto: v }); }, 'Mensaje enviado')) render(); };
    const state = async (estado, extra) => { if (await command(async () => { S.sol = await api('solState', Object.assign({ id: s.id, estado: estado }, extra || {})); S.sols = null; if (S.crm) loadCrm(true); }, 'Hecho')) render(); };
    const reprog = () => sheet('Cambiar día de la cita', '<label class="f">Nuevo día</label><input class="in" type="date" id="pd" value="' + esc(s.dia || '') + '"><div class="row between" style="margin-top:12px"><span class="small">Avisar al cliente por correo</span><label class="switch"><input type="checkbox" id="pav" checked><span></span></label></div><p class="small muted" style="margin-top:6px">Se mueve también en tu Google Calendar.</p><div class="actions"><button class="btn" id="pok">Cambiar</button></div>', (sh, close) => { $('#pok', sh).onclick = () => { const d = $('#pd', sh).value; if (!d) return toast('Elige el día', true); if (d === s.dia) return close(); close(); state('Programada', { dia: d, avisar: $('#pav', sh).checked }); }; });
    const canc = () => sheet('Cancelar cita', '<p class="small" style="margin-top:0">' + esc(s.nombre) + (s.dia ? ' · ' + esc(fDate(s.dia + 'T12:00:00Z')) : '') + '</p><label class="f">Motivo (opcional)</label><input class="in" id="cmot" placeholder="No puede ese día, lo retomamos más adelante"><div class="row between" style="margin-top:12px"><span class="small">Avisar al cliente por correo</span><label class="switch"><input type="checkbox" id="cav"><span></span></label></div><p class="small muted" style="margin-top:6px">Se borra de tu Google Calendar. La solicitud queda como «Cancelada» y su historial se guarda.</p><div class="actions"><button class="btn danger" id="cok">Cancelar cita</button></div>', (sh, close) => { $('#cok', sh).onclick = () => { close(); state('Cancelada', { motivo: $('#cmot', sh).value, avisar: $('#cav', sh).checked }); }; });
    if ($('#scdia', el)) $('#scdia', el).onclick = reprog;
    if ($('#scanc', el)) $('#scanc', el).onclick = canc;
    if ($('#spend', el)) $('#spend', el).onclick = () => state('Aceptada');
    if ($('#sdel', el)) $('#sdel', el).onclick = async () => { if (!(await confirmSheet('Eliminar solicitud ' + s.numero, 'Se borra para siempre con sus fotos y su cita del calendario. Úsalo solo con pruebas o duplicados.', 'Eliminar', true))) return; if (await command(async () => { await api('solDelete', { id: s.id }); S.sol = null; S.sols = null; if (S.crm) await loadCrm(true); }, 'Solicitud eliminada')) history.back(); };
    $('#sprog', el).onclick = () => s.estado === 'Programada' ? reprog() : sheet('Programar servicio', '<label class="f">Día</label><input class="in" type="date" id="pd" value="' + esc(s.propuesto || s.dia || '') + '"><p class="small muted" style="margin-top:6px">Se añade a tu Google Calendar y el cliente recibe la confirmación.</p><div class="actions"><button class="btn" id="pok">Confirmar</button></div>', (sh, close) => { $('#pok', sh).onclick = () => { const d = $('#pd', sh).value; if (!d) return toast('Elige el día', true); close(); state('Programada', { dia: d }); }; });
    $('#sdone', el).onclick = async () => { if (await confirmSheet('Marcar como hecha', s.nombre + ' pasará a ser cliente.', 'Marcar hecha')) state('Hecha'); };
    $('#srej', el).onclick = async () => { if (await confirmSheet('Rechazar solicitud', 'Queda cerrada y anotada en Comercial.', 'Rechazar', true)) state('Rechazada'); };
  } };
};


/* ------------------------------------------------------------------ */
/* Monedero (bonos y tarjetas regalo) y ofertas exclusivas             */
/* ------------------------------------------------------------------ */
SIDE_ADMIN.splice(SIDE_ADMIN.indexOf('Dirección'), 0, ['monedero', 'gift', 'Bonos y ofertas']);
async function loadWallet() { try { S.wallet = await api('walletList', {}); } catch (e) { S.wallet = { items: [], ofertas: [], suscritos: 0, cupo: 0, error: e.message }; } render(); }
VIEWS.monedero = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.wallet) return { title: 'Bonos y ofertas', html: '<div class="card empty">Cargando…</div>', mount: () => loadWallet() };
  const W = S.wallet, bonos = W.items.filter(m => m.tipo === 'bono'), gifts = W.items.filter(m => m.tipo === 'regalo');
  const VEST = { 'Pendiente de pago': 'warn', 'Sin usar': 'info', Asignado: 'warn', Usado: 'ok', Caducado: 'idle', Anulado: 'idle' };
  const BEST = { 'Pendiente de pago': 'warn', Activo: 'ok', Gastado: 'idle', Caducado: 'bad', Anulado: 'idle' };
  const item = m => '<div class="li"><div class="grow"><b>' + esc(m.tipo === 'bono' ? (m.ref ? m.ref + ' · ' : '') + m.nombre + ' · ' + (m.clienteNombre || m.cuentaNombre) : m.estado === 'Pendiente de pago' ? (m.ref || 'Tarjeta') + ' · ' + money(m.total) + ' · pide ' + ((m.comp && m.comp.comprador) || m.usuario || '') : m.codigo + ' · ' + money(m.saldo) + ' de ' + money(m.inicial)) + '</b> <span class="chip ' + ((m.tipo === 'regalo' ? VEST : BEST)[m.estado] || 'idle') + '">' + esc(m.estado) + '</span><div class="small muted">' + esc(m.tipo === 'bono' ? [m.usadas + ' de ' + m.visitas + ' visitas usadas', m.matricula, m.total ? 'pagado ' + money(m.pagado) + ' de ' + money(m.total) : ''].filter(Boolean).join(' · ') : [m.para && 'Para ' + m.para, m.de && 'de ' + m.de, m.clienteNombre ? 'cliente ' + m.clienteNombre : m.cuentaNombre ? 'cuenta de ' + m.cuentaNombre : m.usuario ? 'lo usa ' + m.usuario : ''].filter(Boolean).join(' · ')) + (m.caduca ? ' · caduca ' + fDate(m.caduca + 'T12:00:00Z') : '') + '</div>' + (m.tipo === 'regalo' && m.movs.length > 1 ? '<div class="tiny muted">' + esc(m.movs[m.movs.length - 1].texto) + ' · ' + esc(fDate(m.movs[m.movs.length - 1].at)) + '</div>' : '') + '</div>' +
    ((m.tipo === 'bono' && m.total && m.pagado < m.total) || (m.tipo === 'regalo' && m.estado === 'Pendiente de pago') ? '<button class="btn sm green" data-wp="' + esc(m.id) + '">Registrar pago</button>' : '') + (m.estado === 'Pendiente de pago' ? '' : '<button class="btn sm soft" data-wu="' + esc(m.id) + '">' + (m.tipo === 'bono' ? 'Usar visita' : 'Descontar') + '</button>') + (m.tipo === 'bono' && (m.movs || []).some(x => x.imp > 0 && !x.factura) ? '<button class="btn sm soft" data-wf="' + esc(m.id) + '">' + icon('file', 's') + 'Facturar pagos (' + m.movs.filter(x => x.imp > 0 && !x.factura).length + ')</button>' : '') + '<button class="iconbtn" data-wx="' + esc(m.id) + '" aria-label="Desactivar">' + icon('trash', 's') + '</button></div>' + (m.tipo === 'bono' && (m.movs || []).some(x => x.factura) ? '<div class="tiny muted" style="padding:0 0 8px">Facturas: ' + esc(m.movs.filter(x => x.factura).map(x => x.factura + ' (' + money(x.imp) + ')').join(' · ')) + '</div>' : '');
  const html = (W.error ? '<div class="banner warn">' + esc(W.error) + '</div>' : '') +
    '<div class="sec"><h2>Ofertas exclusivas</h2><button class="btn sm" id="onew">' + icon('plus', 's') + 'Nueva oferta</button></div>' +
    '<p class="small muted" style="margin:0 2px 8px">Se ven en el área de todos tus clientes y se envían por correo solo a quien aceptó recibirlas (' + W.suscritos + ' ahora mismo). Gmail permite unos ' + W.cupo + ' correos más hoy.</p>' +
    (W.ofertas.length ? '<div class="card list" style="padding:2px 14px">' + W.ofertas.map(o => '<div class="li"><div class="grow"><b>' + esc(o.titulo) + (o.pct ? ' · −' + o.pct + ' %' : '') + '</b><div class="small muted">' + (o.hasta ? 'Hasta ' + esc(fDate(o.hasta + 'T12:00:00Z')) + ' · ' : '') + (o.activa ? 'Activa' : 'Oculta') + (o.enviada ? ' · enviada a ' + o.n + ' el ' + esc(fDate(o.enviada)) : '') + '</div></div><button class="btn sm green" data-os="' + esc(o.id) + '">' + icon('mail', 's') + 'Enviar</button><button class="iconbtn" data-oe="' + esc(o.id) + '" aria-label="Editar">' + icon('edit', 's') + '</button></div>').join('') + '</div>' : '<div class="card empty">Aún no hay ofertas.</div>') +
    '<div class="sec"><h2>Bonos</h2><button class="btn sm" id="bnew">' + icon('plus', 's') + 'Nuevo bono</button></div>' +
    (bonos.length ? '<div class="card list" style="padding:2px 14px">' + bonos.map(item).join('') + '</div>' : '<div class="card empty">Sin bonos activos.</div>') +
    '<div class="sec"><h2>Vales regalo</h2><button class="btn sm" id="gnew">' + icon('plus', 's') + 'Nuevo vale</button></div>' +
    '<p class="small muted" style="margin:0 2px 8px">Códigos correlativos VR' + new Date().getFullYear() + '001, 002… Caducan al año. Quien lo recibe lo escribe al pedir presupuesto o lo guarda en su área; solo lo puede usar una persona. Se descuenta solo al marcar la solicitud como hecha.</p>' +
    (gifts.length ? '<div class="card list" style="padding:2px 14px">' + gifts.map(item).join('') + '</div>' : '<div class="card empty">Sin vales.</div>');
  return { title: 'Bonos y ofertas', html: html, mount: el => {
    const reload = async () => { S.wallet = null; await loadWallet(); };
    const offer = o => sheet(o ? 'Editar oferta' : 'Nueva oferta', '<label class="f" style="margin-top:0">Título</label><input class="in" id="ot" value="' + esc(o ? o.titulo : '') + '" placeholder="Prepárala antes de Semana Santa"><label class="f">Texto</label><textarea class="in" id="ox" placeholder="Reserva ya y que no te pille la temporada.">' + esc(o ? o.texto : '') + '</textarea><div class="grid2"><div><label class="f">Descuento %</label><input class="in" id="op" type="number" min="0" max="50" value="' + esc(o ? o.pct : 10) + '"></div><div><label class="f">Válida hasta</label><input class="in" id="oh" type="date" value="' + esc(o ? o.hasta : '') + '"></div></div><label class="check"><input type="checkbox" id="oa" ' + (!o || o.activa ? 'checked' : '') + '> Visible en el área de clientes</label><p class="tiny muted">No se acumula con otros descuentos: siempre se aplica el mejor.</p><div class="actions"><button class="btn" id="osv">Guardar</button></div>', (sh, close) => {
      $('#osv', sh).onclick = async () => { if (await command(() => api('offerSave', { id: o ? o.id : '', titulo: $('#ot', sh).value, texto: $('#ox', sh).value, pct: $('#op', sh).value, hasta: $('#oh', sh).value, activa: $('#oa', sh).checked }), 'Oferta guardada')) { close(); reload(); } };
    });
    $('#onew', el).onclick = () => offer(null);
    $$('[data-oe]', el).forEach(b => b.onclick = () => offer(W.ofertas.find(o => o.id === b.dataset.oe)));
    $$('[data-os]', el).forEach(b => b.onclick = async () => { if (!(await confirmSheet('Enviar oferta por correo', 'Le llega a ' + W.suscritos + ' clientes que aceptaron recibir ofertas.', 'Enviar'))) return; let r; if (await command(async () => { r = await api('offerSend', { id: b.dataset.os }, 120000); }, '')) { toast('Enviada a ' + r.enviados + (r.pendientes ? ' · ' + r.pendientes + ' quedan para mañana (límite de Gmail)' : '')); reload(); } });
    $('#bnew', el).onclick = () => sheet('Nuevo bono', '<label class="f" style="margin-top:0">Cliente</label><select class="in" id="bc">' + D.clients().slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => '<option value="' + esc(c.id) + '">' + esc(c.nombre) + '</option>').join('') + '</select><label class="f">Bono</label><div class="seg" id="bt">' + [['Escapadas', 2], ['Temporadas', 4], ['Siempre a punto', 6]].map((x, i) => '<button type="button" data-bn="' + x[0] + '" data-bv="' + x[1] + '" class="' + (i === 1 ? 'on' : '') + '">' + x[0] + ' · ' + x[1] + '</button>').join('') + '</div><label class="f">Caduca (opcional)</label><input class="in" type="date" id="bk"><p class="tiny muted">El cobro del bono lo registras en Facturas como siempre. Aquí solo llevas las visitas.</p><div class="actions"><button class="btn" id="bsv">Crear bono</button></div>', (sh, close) => {
      let nb = 'Temporadas', nv = 4;
      $$('[data-bn]', sh).forEach(b => b.onclick = () => { nb = b.dataset.bn; nv = Number(b.dataset.bv); $$('[data-bn]', sh).forEach(x => x.classList.toggle('on', x === b)); });
      $('#bsv', sh).onclick = async () => { if (await command(() => api('walletSave', { tipo: 'bono', cliente: $('#bc', sh).value, nombre: nb, visitas: nv, caduca: $('#bk', sh).value }), 'Bono creado')) { close(); reload(); } };
    });
    $('#gnew', el).onclick = () => sheet('Nuevo vale regalo', '<label class="f" style="margin-top:0">Código</label><input class="in" id="gc" placeholder="Automático: uno al azar, tipo EM-XXXX-XXXX" style="text-transform:uppercase"><p class="tiny muted">Déjalo vacío para que salga el siguiente número. Escríbelo solo si ya lo diste (por ejemplo VR2026001).</p>' +
      '<label class="f">Importe (€)</label><input class="in" id="gs" inputmode="decimal" placeholder="25"><div class="grid2"><div><label class="f">De (quien regala)</label><input class="in" id="gd" value="Efecto Mariposa"></div><div><label class="f">Para</label><input class="in" id="gp"></div></div>' +
      '<label class="f">Cliente (opcional, si ya lo es)</label><select class="in" id="gcl"><option value="">— Sin asignar: lo usa quien tenga el código —</option>' + D.clients().filter(c => c.tipo === 'particular').sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => '<option value="' + esc(c.id) + '">' + esc(c.nombre) + '</option>').join('') + '</select>' +
      '<label class="f">Correo de quien lo recibe (opcional, le enviamos el vale)</label><input class="in" id="ge" type="email"><label class="f">Caduca</label><input class="in" type="date" id="gk"><p class="tiny muted">Si lo dejas vacío, caduca dentro de 1 año.</p><div class="actions"><button class="btn" id="gsv">Crear vale</button></div>', (sh, close) => {
      $('#gsv', sh).onclick = async () => { let r; if (await command(async () => { r = await api('walletSave', { tipo: 'regalo', codigo: $('#gc', sh).value, saldo: $('#gs', sh).value.replace(',', '.'), de: $('#gd', sh).value, para: $('#gp', sh).value, cliente: $('#gcl', sh).value, email: $('#ge', sh).value, caduca: $('#gk', sh).value }); }, '')) { close(); toast('Vale creado: ' + r.codigo); reload(); } };
    });
    $$('[data-wu]', el).forEach(b => b.onclick = () => { const m = W.items.find(x => x.id === b.dataset.wu); sheet(m.tipo === 'bono' ? 'Usar visita del bono' : 'Descontar del vale ' + m.codigo, (m.tipo === 'bono' ? '<p class="small">' + esc(m.nombre) + ' · quedan ' + (m.visitas - m.usadas) + ' visitas</p><p class="tiny muted">Si el cliente pidió la visita desde su área, no hace falta: se descuenta sola al terminar el servicio.</p>' + ((m.lineas || []).length > 1 ? '<label class="f">Servicio</label><select class="in" id="wk">' + m.lineas.map(l => '<option value="' + l.k + '"' + (l.quedan > 0 ? '' : ' disabled') + '>' + esc(l.srv) + ' · quedan ' + l.quedan + '</option>').join('') + '</select>' : '') : '<label class="f" style="margin-top:0">Importe a descontar (saldo ' + money(m.saldo) + ')</label><input class="in" id="wi" inputmode="decimal">') + '<label class="f">Nota (servicio, fecha…)</label><input class="in" id="wn"><div class="actions"><button class="btn" id="wgo">Guardar</button></div>', (sh, close) => {
      $('#wgo', sh).onclick = async () => { if (await command(() => api('walletUse', { id: m.id, k: $('#wk', sh) ? $('#wk', sh).value : '', importe: $('#wi', sh) ? $('#wi', sh).value.replace(',', '.') : '', nota: $('#wn', sh).value }), 'Hecho')) { close(); reload(); } };
    }); });
    $$('[data-wp]', el).forEach(b => b.onclick = () => { const m = W.items.find(x => x.id === b.dataset.wp); const esR = m.tipo === 'regalo', falta = Math.round((m.total - m.pagado) * 100) / 100, primero = esR ? falta : Math.max(0, Math.round((m.total / 2 - m.pagado) * 100) / 100); sheet('Registrar pago · ' + (m.ref || m.nombre), '<p class="small">' + esc(esR ? [(m.comp && m.comp.comprador) || '', m.comp && m.comp.telefono, m.para && 'para ' + m.para].filter(Boolean).join(' · ') : (m.clienteNombre || m.cuentaNombre)) + ' · pagado ' + money(m.pagado) + ' de ' + money(m.total) + (m.estado === 'Pendiente de pago' ? '<br><b>' + (esR ? 'Con ' + money(primero) + ' se crea el código VR y se le envía por correo.' : 'Con ' + money(primero) + ' se activa el bono.') + '</b>' : '') + (esR && m.comp ? '<br>' + esc([m.comp.tipo, m.comp.formato === 'impresa' ? 'impresa en caja regalo' : 'digital', m.comp.dedicatoria && '«' + m.comp.dedicatoria + '»'].filter(Boolean).join(' · ')) : '') + '</p><label class="f">Importe recibido (€)</label><input class="in" id="pi" inputmode="decimal" value="' + String(m.estado === 'Pendiente de pago' ? primero : Math.min(falta, m.porVisita)).replace('.', ',') + '"><label class="f">Cómo</label><div class="seg" id="pmt"><button type="button" class="on" data-pm="Bizum">Bizum</button><button type="button" data-pm="Transferencia">Transferencia</button><button type="button" data-pm="Efectivo">Efectivo</button></div>' + (esR ? '' : '<label class="check" style="margin-top:10px"><input type="checkbox" id="pfac" checked> Emitir la factura de este pago (IVA incluido) y marcarla como cobrada</label>') + '<label class="f">Nota</label><input class="in" id="pnn"><p class="tiny muted">' + (esR ? 'Recuerda hacer su factura en Facturas como siempre.' : 'Si no marcas la casilla, podrás facturarlo después con «Facturar pagos».') + '</p><div class="actions"><button class="btn" id="pgo2">Guardar pago</button></div>', (sh, close) => {
      let mt = 'Bizum'; $$('[data-pm]', sh).forEach(x => x.onclick = () => { mt = x.dataset.pm; $$('[data-pm]', sh).forEach(y => y.classList.toggle('on', y === x)); });
      $('#pgo2', sh).onclick = async () => { let r; if (await command(async () => { r = await api('walletPago', { id: m.id, importe: $('#pi', sh).value.replace(',', '.'), metodo: mt, nota: $('#pnn', sh).value, facturar: !!($('#pfac', sh) && $('#pfac', sh).checked) }, 90000); if (S.crm) loadCrm(true); }, '')) { close(); if (r.facturaError) toast('Pago guardado, pero la factura no se pudo emitir: ' + r.facturaError, true); else if (r.factura) toast('Pago guardado · factura ' + r.factura + ' emitida y cobrada'); else toast(r.estado !== 'Pendiente de pago' && m.estado === 'Pendiente de pago' ? (esR ? '¡Tarjeta activada! Código ' + r.codigo + ' enviado por correo.' : '¡Bono activado! Le hemos avisado por correo.') : 'Pago guardado'); reload(); } };
    }); });
    $$('[data-wf]', el).forEach(b => b.onclick = async () => { const m = W.items.find(x => x.id === b.dataset.wf), pend = m.movs.filter(x => x.imp > 0 && !x.factura); if (!(await confirmSheet('Facturar pagos del bono', 'Se emite una factura por cada pago (' + pend.map(x => money(x.imp)).join(', ') + '), con IVA incluido y marcada como cobrada, a nombre de ' + (m.clienteNombre || m.cuentaNombre) + '. Si aún no tiene ficha, se crea.', 'Emitir'))) return; const nums = []; if (await command(async () => { for (const x of pend) { const f = await api('bonoFactura', { id: m.id, mov: x.i }, 90000); nums.push(f.numero); } if (S.crm) loadCrm(true); }, '')) { toast('Facturas emitidas: ' + nums.join(', ')); reload(); } });
    $$('[data-wx]', el).forEach(b => b.onclick = async () => { if (await confirmSheet('Desactivar', 'Deja de verse en el área del cliente.', 'Desactivar', true) && await command(() => api('walletSave', { id: b.dataset.wx, activo: false }), 'Desactivado')) reload(); });
  } };
};


/* ------------------------------------------------------------------ */
/* Colaboradores (dirección)                                           */
/* ------------------------------------------------------------------ */
function colabsList() { return ((S.crm && S.crm.clientes) || []).filter(x => x.colab && x.colab.activo); }
function colabCard(c) {
  const k = c.colab && c.colab.activo ? c.colab : null;
  const colabs = colabsList().filter(x => x.id !== c.id);
  const traido = c.colaborador ? (colabsList().find(x => x.id === c.colaborador) || {}).nombre : '';
  const trae = k && k.solo ? '' : '<div class="row between" style="margin-top:' + (k ? '12px' : '6px') + '"><span class="small">Lo trajo: <b>' + esc(traido || 'nadie') + '</b>' + (traido && c.colabDesde ? ' · desde ' + esc(fDate(c.colabDesde + 'T12:00:00Z')) : '') + '</span>' + (colabs.length ? '<button class="btn sm ghost" id="ftrae">' + (traido ? 'Cambiar' : 'Asociar') + '</button>' : '') + '</div>';
  if (!k) return '<div class="card"><div class="row between"><h2>Colaboración</h2><button class="btn sm soft" id="fcol">' + icon('users', 's') + 'Hacer colaborador</button></div>' + trae + '</div>';
  return '<div class="card" style="border:2px solid var(--gold,#ac812e)"><div class="row between"><h2>Colaborador · ' + (k.tramos ? 'tramos' : esc(k.pct) + ' %') + '</h2><button class="btn sm ghost" id="fcol">' + icon('edit', 's') + 'Acuerdo</button></div>' +
    '<p class="small muted" style="margin-top:4px">' + (k.tramos ? 'Comisión por tramos (10/12/15 % según lo facturado en el año, 100 € de premio al pasar de 5.000 €)' : 'Comisión del ' + esc(k.pct) + ' %') + ' sobre la base cobrada de cada cliente que trae, durante sus primeros 12 meses. Código <b>' + esc(k.codigo) + '</b>.' + (k.acepta ? ' Condiciones aceptadas el ' + esc(fDate(k.acepta.at)) + '.' : ' <b style="color:var(--warn)">Aún no ha aceptado las condiciones.</b>') + (k.cobro && k.cobro.dato ? ' Cobra por ' + esc(k.cobro.metodo) + ': ' + esc(k.cobro.dato) + '.' : '') + '</p>' +
    '<div id="colBody"><p class="small muted">Cargando…</p></div>' + trae + '</div>';
}
function mountColab(el, c) {
  const k = c.colab && c.colab.activo ? c.colab : null;
  const edit = () => {
    const st = { tramos: k ? !!k.tramos : true, pct: k ? k.pct : 10, objetivos: (k && k.objetivos ? k.objetivos : []).map(o => Object.assign({}, o)) };
    const rows = () => st.objetivos.map((o, i) => '<div class="card" style="padding:10px;margin-top:8px"><div class="row" style="gap:6px"><input class="in grow" data-o="titulo" data-i="' + i + '" placeholder="Nombre (p. ej. Primer trimestre)" value="' + esc(o.titulo || '') + '"><button class="iconbtn" data-od="' + i + '">' + icon('x', 's') + '</button></div><div class="grid2"><div><label class="f">Desde</label><input class="in" type="date" data-o="desde" data-i="' + i + '" value="' + esc(o.desde || '') + '"></div><div><label class="f">Hasta</label><input class="in" type="date" data-o="hasta" data-i="' + i + '" value="' + esc(o.hasta || '') + '"></div><div><label class="f">Clientes</label><input class="in" type="number" min="0" data-o="clientes" data-i="' + i + '" value="' + esc(o.clientes || '') + '"></div><div><label class="f">Facturación (€ sin IVA)</label><input class="in" inputmode="decimal" data-o="facturacion" data-i="' + i + '" value="' + esc(o.facturacion || '') + '"></div></div><label class="f">Premio al conseguirlo</label><input class="in" data-o="premio" data-i="' + i + '" placeholder="+2 % de comisión" value="' + esc(o.premio || '') + '"></div>').join('');
    sheet(k ? 'Acuerdo de colaboración' : 'Hacer colaborador', '<label class="f" style="margin-top:0">Comisión (sobre la base cobrada, 12 meses por cliente)</label><div class="seg" id="ctr"><button type="button" data-tr="1" class="' + (st.tramos ? 'on' : '') + '">Por tramos 10/12/15 %</button><button type="button" data-tr="0" class="' + (st.tramos ? '' : 'on') + '">Fija</button></div><p class="tiny muted" id="ctrt">' + (st.tramos ? 'Hasta 2.000 € al año: 10 % · desde 2.000 €: 12 % · desde 5.000 €: 15 % y 100 € de premio. Se reinicia cada enero.' : '') + '</p><div id="cpw"' + (st.tramos ? ' hidden' : '') + '><label class="f">Porcentaje fijo</label><input class="in" id="cpct" inputmode="decimal" value="' + esc(String(st.pct).replace('.', ',')) + '"></div><div class="row between" style="margin-top:12px"><b>Objetivos</b><button class="btn sm ghost" id="oadd">' + icon('plus', 's') + 'Añadir</button></div><div id="olist">' + rows() + '</div>' + (k ? '<label class="check" style="margin-top:10px"><input type="checkbox" id="coff"> Dejar de ser colaborador</label>' : '') + '<div class="actions"><button class="btn" id="csave">Guardar</button></div>', (sh, close) => {
      const keep = () => $$('[data-o]', sh).forEach(i => { st.objetivos[i.dataset.i][i.dataset.o] = i.value; });
      const bind = () => { $$('[data-od]', sh).forEach(b => b.onclick = () => { keep(); st.objetivos.splice(Number(b.dataset.od), 1); $('#olist', sh).innerHTML = rows(); bind(); }); };
      bind();
      $$('[data-tr]', sh).forEach(b => b.onclick = () => { st.tramos = b.dataset.tr === '1'; $$('[data-tr]', sh).forEach(x => x.classList.toggle('on', x === b)); $('#cpw', sh).hidden = st.tramos; $('#ctrt', sh).textContent = st.tramos ? 'Hasta 2.000 € al año: 10 % · desde 2.000 €: 12 % · desde 5.000 €: 15 % y 100 € de premio. Se reinicia cada enero.' : ''; });
      $('#oadd', sh).onclick = () => { keep(); st.objetivos.push({ titulo: '', desde: madridDay(), hasta: '', clientes: '', facturacion: '', premio: '' }); $('#olist', sh).innerHTML = rows(); bind(); };
      $('#csave', sh).onclick = async () => { keep(); if (await command(async () => { await api('colabSave', { id: c.id, tramos: st.tramos, pct: $('#cpct', sh).value, objetivos: st.objetivos, activo: !($('#coff', sh) && $('#coff', sh).checked) }); await loadCrm(true); }, 'Acuerdo guardado')) { close(); render(); } };
    });
  };
  const fc = $('#fcol', el); if (fc) fc.onclick = edit;
  const ft = $('#ftrae', el); if (ft) ft.onclick = () => sheet('¿Quién lo trajo?', '<select class="in" id="tsel"><option value="">Nadie</option>' + colabsList().filter(x => x.id !== c.id).map(x => '<option value="' + esc(x.id) + '"' + (x.id === c.colaborador ? ' selected' : '') + '>' + esc(x.nombre) + '</option>').join('') + '</select><label class="f">Desde (cuenta los 12 meses de comisión)</label><input class="in" type="date" id="tdes" value="' + esc(c.colabDesde || madridDay()) + '"><div class="actions"><button class="btn" id="tok">Guardar</button></div>', (sh, close) => {
    $('#tok', sh).onclick = async () => { if (await command(async () => { await api('clientColab', { id: c.id, colaborador: $('#tsel', sh).value, desde: $('#tdes', sh).value }); await loadCrm(true); }, 'Guardado')) { close(); render(); } };
  });
  if (!k) return;
  (async () => {
    let x; try { x = await api('colabInfo', { id: c.id }); } catch (e) { return; }
    const b = $('#colBody', el); if (!b) return;
    const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=' + encodeURIComponent(x.enlace);
    b.innerHTML = (x.tramos ? '<div class="small" style="margin-top:6px">Este año: <b>' + money(x.tramo.facturado) + '</b> facturado por sus clientes · tramo actual <b>' + x.tramo.pct + ' %</b>' + (x.tramo.siguiente ? ' · le faltan ' + money(x.tramo.falta) + ' para el ' + x.tramo.siguiente[1] + ' %' : '') + '</div>' : '') + '<div class="kpis k4" style="margin-top:8px"><div class="kpi"><small>Clientes traídos</small><b>' + x.clientes.length + '</b></div><div class="kpi ' + (x.pendiente > 0 ? 'alert' : '') + '"><small>Pendiente de pagar</small><b>' + money(x.pendiente) + '</b></div><div class="kpi"><small>Comisiones ' + madridDay().slice(0, 4) + '</small><b>' + money(x.ano) + '</b></div><div class="kpi"><small>Pagado</small><b>' + money(x.pagado) + '</b></div></div>' +
      (x.embudo ? '<div class="kpis kpis3" style="margin-top:8px"><div class="kpi"><small>👀 Visitas a su enlace</small><b>' + x.embudo.total.visitas + '</b></div><div class="kpi"><small>📝 Presupuestos</small><b>' + x.embudo.total.presupuestos + '</b>' + (x.embudo.conv.presupuestos !== null ? '<small>' + x.embudo.conv.presupuestos + ' % de las visitas</small>' : '') + '</div><div class="kpi"><small>✅ Servicios hechos</small><b>' + x.embudo.total.servicios + '</b>' + (x.embudo.conv.servicios !== null ? '<small>' + x.embudo.conv.servicios + ' % de los presupuestos</small>' : '') + '</div></div><p class="tiny muted" style="margin-top:4px">' + 'Últimos 12 meses' + (x.embudo.desde ? '. Visitas contadas desde el ' + esc(fDate(x.embudo.desde + 'T12:00:00Z')) : '') + '. Lo mismo, con gráficas, en su área de colaborador.</p>' : '') +
      (x.cfg ? '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm soft" id="cacu">⚙️ Acuerdo y sede</button><button class="btn sm soft" id="cacc2">🔑 Accesos (' + ((x.accesos && x.accesos.accesos) || []).length + ')</button></div><p class="tiny muted" style="margin-top:4px">' +
        [x.cfg.liq === 'anual' ? 'Liquidación anual (cierre ' + ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][x.cfg.cierre] + ')' : 'Liquidación mensual', x.cfg.sinLimite ? 'sin límite de tiempo' : x.cfg.meses + ' meses por cliente', x.cfg.sede.activa ? 'sede: ' + esc(x.cfg.sede.nombre) + (x.cfg.sede.confirmar ? ' (confirman clientes)' : '') : 'sin sede', x.cfg.contrato ? 'contrato ✓' : 'sin contrato', x.cfg.material ? 'material ✓' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
      '<div class="row" style="gap:10px;margin-top:10px;align-items:center"><img src="' + qr + '" alt="QR" style="width:92px;height:92px;border-radius:8px;border:1px solid var(--line)"><div class="grow"><div class="small ellipsis">' + esc(x.enlace) + '</div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm soft" id="ccopy">' + icon('copy', 's') + 'Copiar enlace</button><a class="btn sm soft" href="' + qr + '" target="_blank" rel="noopener">' + icon('download', 's') + 'QR</a></div></div></div>' +
      (x.objetivos.length ? x.objetivos.map(o => '<div style="margin-top:10px"><b class="small">' + esc(o.titulo || 'Objetivo') + '</b>' + (o.premio ? ' <span class="small muted">· ' + esc(o.premio) + '</span>' : '') + (o.clientes ? '<div class="tiny muted">Clientes ' + o.llevaClientes + ' de ' + o.clientes + '</div><div class="progress"><i style="width:' + Math.min(100, Math.round(100 * o.llevaClientes / o.clientes)) + '%"></i></div>' : '') + (o.facturacion ? '<div class="tiny muted">Facturación ' + money(o.llevaFacturacion) + ' de ' + money(o.facturacion) + '</div><div class="progress"><i style="width:' + Math.min(100, Math.round(100 * o.llevaFacturacion / o.facturacion)) + '%"></i></div>' : '') + '</div>').join('') : '') +
      (x.clientes.length ? '<details style="margin-top:10px"><summary class="small"><b>Clientes que ha traído (' + x.clientes.length + ')</b></summary>' + x.clientes.map(y => rowLink('ficha/' + y.id, esc(y.nombre), 'Desde ' + esc(fDate(y.desde + 'T12:00:00Z')) + ' · ' + money(y.facturado) + ' sin IVA', '')).join('') + '</details>' : '') +
      (x.comisiones.length ? '<details style="margin-top:6px"><summary class="small"><b>Comisiones (' + x.comisiones.length + ')</b></summary>' + x.comisiones.map(y => '<div class="li" style="display:flex;gap:8px"><div class="grow small">' + esc(fDate(y.fecha + 'T12:00:00Z') + ' · ' + y.numero + ' · ' + y.cliente) + '</div><b class="small">' + money(y.importe) + '</b><span class="chip ' + (y.estado === 'Liquidada' ? 'ok' : 'warn') + '">' + esc(y.estado) + '</span></div>').join('') + '</details>' : '') +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' + (x.pendiente > 0 ? '<button class="btn sm green" id="cliq">' + icon('check', 's') + 'Liquidar ' + money(x.pendiente) + '</button>' : '') + '<button class="btn sm soft" id="cacc">' + icon('mail', 's') + (x.acceso ? 'Reenviar acceso' : 'Dar acceso a su área') + '</button></div>' + (x.acceso ? '<p class="tiny muted" style="margin-top:4px">Acceso: ' + esc(x.acceso) + '</p>' : '');
    $('#ccopy', b).onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(x.enlace) : Promise.reject()).then(() => toast('Enlace copiado'), () => promptSheet('Enlace', 'Cópialo', { placeholder: x.enlace }));
    /* v4.42 · Acuerdo configurable y accesos de su gente, sin tocar código */
    if ($('#cacu', b)) $('#cacu', b).onclick = () => {
      const g = x.cfg, sd = g.sede, MS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
      sheet('Acuerdo con ' + c.nombre, '<p class="small muted" style="margin-top:0">El % y los tramos se cambian en «Editar acuerdo». Aquí, lo demás. Todo aparece al momento en su área.</p>' +
        '<label class="f">Liquidación</label><select class="in" id="aliq"><option value="mensual"' + (g.liq === 'mensual' ? ' selected' : '') + '>Mensual</option><option value="anual"' + (g.liq === 'anual' ? ' selected' : '') + '>Anual</option></select>' +
        '<div id="acw"' + (g.liq === 'anual' ? '' : ' hidden') + '><label class="f">Mes de cierre</label><select class="in" id="acie">' + MS.map((m, i) => '<option value="' + (i + 1) + '"' + (g.cierre === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
        '<label class="check"><input type="checkbox" id="asin"' + (g.sinLimite ? ' checked' : '') + '> Comisión sin límite de tiempo</label><div id="amw"' + (g.sinLimite ? ' hidden' : '') + '><label class="f">Meses por cliente</label><input class="in" id="ames" type="number" min="1" max="60" value="' + g.meses + '"></div>' +
        '<label class="f">Contrato firmado (enlace de Drive)</label><input class="in" id="acon" placeholder="https://drive.google.com/…" value="' + esc(g.contrato) + '">' +
        '<label class="f">Material para descargar (carpeta de Drive compartida)</label><input class="in" id="amat" placeholder="https://drive.google.com/…" value="' + esc(g.material) + '">' +
        '<div class="card" style="margin-top:10px;padding:10px"><label class="check"><input type="checkbox" id="asd"' + (sd.activa ? ' checked' : '') + '> <b>Trabajamos en sus instalaciones (sede)</b></label><div id="asdw"' + (sd.activa ? '' : ' hidden') + '>' +
          '<label class="f">Nombre de la sede</label><input class="in" id="asn" placeholder="Camping El Escorial, Taller García…" value="' + esc(sd.nombre || '') + '">' +
          '<label class="f">Qué le preguntamos al cliente (opcional)</label><input class="in" id="asc" placeholder="Nº de parcela o de reserva" value="' + esc(sd.campo || '') + '">' +
          '<label class="f">Cómo se llama ese dato, en corto</label><input class="in" id="asco" placeholder="parcela/reserva, orden, plaza…" value="' + esc(sd.corto || '') + '">' +
          '<label class="f">Nota para el cliente</label><input class="in" id="asno" placeholder="El interior en tu parcela y el exterior en el lavadero." value="' + esc(sd.nota || '') + '">' +
          '<label class="check"><input type="checkbox" id="ascf"' + (sd.confirmar !== false ? ' checked' : '') + '> Tienen que confirmar que es cliente suyo antes de reservar</label>' +
          '<label class="f">Correo de avisos de la sede (si no, te llegan a ti)</label><input class="in" id="asem" type="email" value="' + esc(sd.email || '') + '">' +
          '<label class="check"><input type="checkbox" id="asso"' + (sd.soloSede !== false ? ' checked' : '') + '> La comisión solo cuenta en servicios hechos en su sede</label></div></div>' +
        '<label class="f">Condiciones propias (una por línea: «Título: texto»). Vacío = las automáticas</label><textarea class="in" id="acnd" rows="5" placeholder="' + esc(g.generadas.map(l => l[0] + ': ' + l[1]).join('\n')) + '">' + esc(g.condiciones) + '</textarea>' +
        '<details style="margin-top:6px"><summary class="small">Ver las automáticas</summary><ol class="small">' + g.generadas.map(l => '<li><b>' + esc(l[0]) + ':</b> ' + esc(l[1]) + '</li>').join('') + '</ol></details>' +
        '<div class="actions"><button class="btn" id="asv">Guardar acuerdo</button></div>', (sh, close) => {
        $('#aliq', sh).onchange = e => { $('#acw', sh).hidden = e.target.value !== 'anual'; };
        $('#asin', sh).onchange = e => { $('#amw', sh).hidden = e.target.checked; };
        $('#asd', sh).onchange = e => { $('#asdw', sh).hidden = !e.target.checked; };
        $('#asv', sh).onclick = async () => {
          const d = { id: c.id, liq: $('#aliq', sh).value, cierre: Number($('#acie', sh).value), sinLimite: $('#asin', sh).checked, meses: Number($('#ames', sh).value), contrato: $('#acon', sh).value.trim(), material: $('#amat', sh).value.trim(), condiciones: $('#acnd', sh).value,
            sede: { activa: $('#asd', sh).checked, nombre: $('#asn', sh).value, campo: $('#asc', sh).value, corto: $('#asco', sh).value, nota: $('#asno', sh).value, confirmar: $('#ascf', sh).checked, email: $('#asem', sh).value.trim(), soloSede: $('#asso', sh).checked } };
          if (await command(async () => { await api('colabAcuerdo', d); }, 'Acuerdo guardado')) { close(); render(); }
        };
      });
    };
    if ($('#cacc2', b)) $('#cacc2', b).onclick = () => {
      const A = x.accesos, P = {}; A.permisos.forEach(p => P[p[0]] = p[1]);
      const reopen = () => { close0(); render(); setTimeout(() => { const bb = $('#cacc2'); if (bb) bb.click(); }, 600); };
      let close0 = () => {};
      sheet('Accesos de ' + c.nombre, '<p class="small muted" style="margin-top:0">Enlaces privados para su gente (recepción, jefe de taller…). Cada uno ve solo lo que marques. Su jefe también puede gestionarlos desde su área.</p>' +
        (A.accesos.length ? A.accesos.map(a => '<div class="li" style="display:block"><b>' + esc(a.nombre) + '</b><div class="tiny muted">' + a.permisos.map(p => esc(P[p] || p)).join(' · ') + '</div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm soft" data-xcp="' + esc(a.url) + '">' + icon('copy', 's') + 'Copiar enlace</button><button class="btn sm soft" data-xch="' + esc(a.id) + '">Cambiar enlace</button><button class="btn sm soft" data-xdel="' + esc(a.id) + '">Borrar</button></div></div>').join('') : '<p class="small muted">Todavía no tiene accesos.</p>') +
        '<label class="f" style="margin-top:10px">Nuevo acceso para…</label><input class="in" id="xnn" placeholder="Recepción, Jefe de taller, Mecánicos…">' + A.permisos.map(p => '<label class="check"><input type="checkbox" data-xp value="' + esc(p[0]) + '"' + (p[0] !== 'dinero' ? ' checked' : '') + '> ' + esc(p[1]) + '</label>').join('') +
        '<div class="actions"><button class="btn" id="xnew">Crear acceso</button></div>', (sh, close) => {
        close0 = close;
        $$('[data-xcp]', sh).forEach(bt => bt.onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(bt.dataset.xcp) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(bt.dataset.xcp)));
        $$('[data-xch]', sh).forEach(bt => bt.onclick = async () => { if (await command(async () => { await api('colabAccesos', { id: c.id, op: 'cambiar', acceso: bt.dataset.xch }); }, 'Enlace nuevo listo')) reopen(); });
        $$('[data-xdel]', sh).forEach(bt => bt.onclick = async () => { if (!(await confirmSheet('Borrar acceso', 'Ese enlace dejará de funcionar.', 'Borrar'))) return; if (await command(async () => { await api('colabAccesos', { id: c.id, op: 'borrar', acceso: bt.dataset.xdel }); }, 'Acceso borrado')) reopen(); });
        $('#xnew', sh).onclick = async () => { if (await command(async () => { await api('colabAccesos', { id: c.id, op: 'nuevo', nombre: $('#xnn', sh).value, permisos: $$('[data-xp]', sh).filter(i => i.checked).map(i => i.value) }); }, 'Acceso creado')) reopen(); };
      });
    };
    const lq = $('#cliq', b); if (lq) lq.onclick = async () => { if (!(await confirmSheet('Liquidar comisiones', 'Se marcan como pagadas ' + money(x.pendiente) + ', se guarda el PDF de la liquidación y le avisamos para que te envíe su factura.', 'Liquidar'))) return; let r; if (await command(async () => { r = await api('colabLiquidar', { id: c.id }, 90000); }, '')) { toast('Liquidación ' + r.ref + ' · ' + money(r.total)); render(); } };
    $('#cacc', b).onclick = () => {
      const gente = (S.data.users || []).filter(w => w.rol === 'cliente' && w.activo !== false && w.email && (w.acceso || []).indexOf(c.id) >= 0);
      sheet('Acceso de colaborador', '<p class="small muted" style="margin-top:0">Elige con qué correo verá su pestaña <b>Colaborador</b> en el área de clientes. Si ya entra con ese correo (por ejemplo, al portal de su flota), usa el mismo: tendrá las dos cosas en una sola cuenta.</p>' +
        (gente.length ? '<label class="f">Personas de ' + esc(c.nombre) + ' que ya tienen acceso</label>' + gente.map(w => '<button type="button" class="btn ghost wide" data-em="' + esc(w.email) + '" style="margin-top:6px;justify-content:flex-start">' + icon('user', 's') + esc(w.nombre) + ' · ' + esc(w.email) + '</button>').join('') : '') +
        '<label class="f">Otro correo</label><input class="in" id="aem" type="email" placeholder="' + esc(x.acceso || c.email || 'correo@ejemplo.com') + '"><div class="actions"><button class="btn" id="aok">Dar acceso</button></div>', (sh, close) => {
        const send = async e => { if (!e) return toast('Elige una persona o escribe un correo.', true); let r; if (await command(async () => { r = await api('invitar', { cliente: c.id, email: e }); await loadCrm(true); }, '')) { close(); toast('Listo: ' + r.email + ' ya ve su pestaña Colaborador'); render(); } };
        $$('[data-em]', sh).forEach(bt => bt.onclick = () => send(bt.dataset.em));
        $('#aok', sh).onclick = () => send($('#aem', sh).value.trim() || x.acceso || '');
      });
    };
  })();
}

window.addEventListener('online', () => { S.online = true; updateStatus(); flush(); if (!S.queue.length) sync(); });
window.addEventListener('offline', () => { S.online = false; updateStatus(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.token) { if (S.queue.length) flush(); else if (Date.now() - S.lastSync > 15000) sync(); } });
setInterval(() => { if (document.visibilityState === 'visible' && S.token && !S.queue.length && Date.now() - S.lastSync > 25000) sync(); }, 5000);

async function start() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  S.queue = (await IDB.all()).sort((a, b) => (a.qid < b.qid ? -1 : 1));
  S.queue.forEach(q => { if (q.kind === 'photo' && q.data.thumb) S.thumbs['local:' + q.data.photoId] = q.data.thumb; });
  const sp = $('#splash');
  const pub = new URLSearchParams(location.search).get('v');
  if (pub) { await renderPublic(pub); if (sp) { sp.style.opacity = '0'; setTimeout(() => sp.remove(), 260); } return; }
  if (!S.token) { renderLogin(); }
  else {
    if (S.data) { S.queue.forEach(applyLocal); render(); }
    if (S.queue.length) flush(); else sync();
    if (!S.data) { try { S.data = await api('sync', {}); persistSnap(); render(); } catch (e) { if (!e.auth) ROOT.innerHTML = '<div class="login">' + empty('wifioff', 'Sin conexión', 'Conéctate a internet para cargar tus datos por primera vez.') + '</div>'; } }
  }
  if (sp) { sp.style.opacity = '0'; setTimeout(() => sp.remove(), 260); }
}
/* ================================================================== */
/* v4.12 · Panel de dirección, empresa, marketing e informe de Aurora   */
/* ================================================================== */
const SRV412 = () => verGE(srvVer(), [4, 12, 0].join('.'));
Object.assign(ICONS, {
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/>'
});
SIDE_ADMIN.splice(SIDE_ADMIN.indexOf('Dirección'), 0, ['marketing', 'mega', 'Marketing y redes']);
const fRelD = v => { if (!v) return 'nunca'; const d = Math.floor((Date.now() - Date.parse(v)) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 31 ? 'hace ' + d + ' días' : d < 365 ? 'hace ' + Math.round(d / 30) + ' meses' : 'hace más de un año'; };
const semDot = e => '<i class="sem ' + (e === 'ok' ? 'ok' : e === 'warn' ? 'warn' : 'bad') + '"></i>';
const fileToData = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

/* ---------- Panel: lo importante de un vistazo ---------- */
const _panel0 = VIEWS.panel;
VIEWS.panel = function (r) {
  const v = _panel0(r);
  if (!v || !v.html || !isAdmin() || !S.crm || !SRV412()) return v;
  v.html = '<div id="dpx">' + (S.dpx ? dpxHtml(S.dpx) : '<div class="card"><p class="small muted">Cargando usuarios y conexiones…</p></div>') + '</div>' + v.html;
  const m = v.mount;
  v.mount = el => { if (m) m(el); dpxBind(el); loadDpx(); };
  return v;
};
async function loadDpx() {
  try { S.dpx = await api('dirPanel', {}, 90000); } catch (e) { const b = $('#dpx'); if (b && !S.dpx) b.innerHTML = '<div class="banner warn">' + icon('alert') + '<span>No se ha podido cargar el panel: ' + esc(e.message) + '</span></div>'; return; }
  const b = $('#dpx'); if (b) { b.innerHTML = dpxHtml(S.dpx); dpxBind(b); }
}
function dpxHtml(x) {
  const R = x.resumen, H = x.hoy, B = x.brisa, malos = x.conexiones.filter(c => c.estado !== 'ok');
  const k = (lbl, val, sub, attr, cls) => '<button class="kpi ' + (cls || '') + '" ' + attr + '><small>' + lbl + '</small><b>' + val + '</b>' + (sub ? '<small class="tiny muted">' + sub + '</small>' : '') + '</button>';
  return '<div class="kpis k4">' +
    k(icon('mail', 's') + 'Solicitudes nuevas', H.nuevas, H.porProgramar ? H.porProgramar + ' por programar' : 'Al día', 'data-act="go" data-to="solicitudes"', H.nuevas ? 'alert' : '') +
    k(icon('users', 's') + 'Usuarios del área', R.total, '+' + R.nuevasMes + ' este mes', 'id="dpu"') +
    k(icon('chat', 's') + 'Aurora (7 días)', B.preguntas, B.conversaciones + ' conversaciones · ' + B.presupuestos + ' presupuestos', 'data-act="go" data-to="ia"') +
    k(icon('plug', 's') + 'Conexiones', malos.length ? malos.length + ' aviso' + (malos.length > 1 ? 's' : '') : 'Todo OK', malos.length ? esc(malos[0].nombre) : x.conexiones.length + ' revisadas', 'id="dpc"', malos.some(c => c.estado === 'bad') ? 'alert' : '') +
    '</div>' +
    '<div class="grid2" style="margin-top:12px">' +
    '<div class="card"><div class="row between"><h2>' + icon('users', 's') + ' Área de clientes</h2><button class="link small" id="dpu2" style="background:none;border:0">Ver todos</button></div>' +
    '<div class="dpn"><div><b>' + R.total + '</b><span>cuentas</span></div><div><b>' + R.nuevasMes + '</b><span>nuevas este mes</span></div><div><b>' + R.activas30 + '</b><span>entraron en 30 días</span></div><div><b>' + R.conServicio + '</b><span>ya son clientes</span></div></div>' +
    '<div class="chips" style="margin-top:8px">' + Object.keys(R.procedencia).sort((a, b) => R.procedencia[b] - R.procedencia[a]).map(p => '<span class="chip">' + esc(p) + ' · ' + R.procedencia[p] + '</span>').join('') + (R.pendientes ? '<span class="chip warn">' + R.pendientes + ' sin activar</span>' : '') + (R.colaboradores ? '<span class="chip info">' + R.colaboradores + ' colaboradores</span>' : '') + '<span class="chip">' + R.ofertas + ' reciben ofertas</span></div>' +
    '<div class="list" style="margin-top:6px">' + x.cuentas.slice(0, 4).map(c => '<div class="li"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(c.nombre || c.email) + '</b><div class="small muted ellipsis">Alta ' + esc(fRelD(c.creado)) + ' · ' + esc(c.procedencia) + '</div></div>' + (c.clienteId ? '<span class="chip ok">Cliente</span>' : c.pendiente ? '<span class="chip warn">Sin activar</span>' : '') + '</div>').join('') + '</div></div>' +
    '<div class="card"><div class="row between"><h2>' + icon('plug', 's') + ' Conexiones</h2><button class="link small" id="dprf" style="background:none;border:0">Comprobar</button></div><div class="list">' +
    x.conexiones.map(c => '<div class="li sem-li"' + (c.ir ? ' data-act="go" data-to="' + esc(c.ir) + '" style="cursor:pointer"' : '') + '>' + semDot(c.estado) + '<div class="grow" style="min-width:0"><b>' + esc(c.nombre) + '</b><div class="small muted">' + esc(c.texto) + '</div></div></div>').join('') +
    '<div class="li sem-li">' + semDot(srvVer() === VERSION ? 'ok' : 'warn') + '<div class="grow"><b>App en este móvil</b><div class="small muted">' + (srvVer() === VERSION ? 'Versión ' + esc(VERSION) + ', igual que el servidor' : 'App ' + esc(VERSION) + ' · servidor ' + esc(srvVer()) + '. Pulsa recargar (Ctrl+F5) o pega el servidor nuevo.') + '</div></div></div>' +
    '</div></div></div>';
}
function dpxBind(el) {
  const u = () => usersSheet(S.dpx);
  ['#dpu', '#dpu2'].forEach(s => { const b = $(s, el); if (b) b.onclick = u; });
  const c = $('#dpc', el); if (c) c.onclick = () => { const t = $('#dprf', el); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const rf = $('#dprf', el); if (rf) rf.onclick = () => { rf.textContent = 'Comprobando…'; loadDpx(); };
}
function usersSheet(x) {
  if (!x) return;
  let F = 'todas', q = '';
  const mes = madridDay().slice(0, 7);
  const FL = { todas: ['Todas', () => true], nuevas: ['Nuevas este mes', c => String(c.creado).slice(0, 7) === mes], activas: ['Activas 30 días', c => c.ultimo && Date.now() - Date.parse(c.ultimo) < 30 * 864e5], clientes: ['Ya clientes', c => !!c.clienteId], sin: ['Sin servicio', c => !c.clienteId && !c.pendiente], pend: ['Sin activar', c => c.pendiente], colab: ['Colaboradores', c => c.tipo === 'colaborador'], emp: ['Empresas', c => c.tipo === 'empresa'] };
  sheet('Usuarios del área de clientes', '<input class="in" id="usq" placeholder="Buscar por nombre, correo o teléfono" autocomplete="off"><div class="chips" id="usf" style="margin-top:8px"></div><p class="small muted" id="usn" style="margin:8px 0 0"></p><div class="list" id="usl"></div>', (sh) => {
    const draw = () => {
      const n = norm(q);
      $('#usf', sh).innerHTML = Object.keys(FL).map(k => '<button type="button" data-uf="' + k + '" class="' + (F === k ? 'on' : '') + '">' + FL[k][0] + ' · ' + x.cuentas.filter(FL[k][1]).length + '</button>').join('');
      const L = x.cuentas.filter(FL[F][1]).filter(c => !n || norm([c.nombre, c.email, c.telefono, c.cliente].join(' ')).indexOf(n) >= 0 || (n.replace(/\D/g, '').length > 3 && String(c.telefono).replace(/\D/g, '').indexOf(n.replace(/\D/g, '')) >= 0));
      $('#usn', sh).textContent = L.length + ' usuario' + (L.length === 1 ? '' : 's');
      $('#usl', sh).innerHTML = L.slice(0, 200).map(c => '<div class="li" style="display:block"><div class="row between" style="gap:8px"><b class="ellipsis">' + esc(c.nombre || '(sin nombre)') + '</b>' +
        (c.clienteId ? '<span class="chip ok">Cliente</span>' : c.pendiente ? '<span class="chip warn">Sin activar</span>' : '<span class="chip">Sin servicio</span>') + '</div>' +
        '<div class="small muted">' + esc([c.email, c.telefono].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="tiny muted" style="margin-top:2px">' + esc(c.tipo.charAt(0).toUpperCase() + c.tipo.slice(1)) + ' · alta ' + esc(fRelD(c.creado)) + ' · último acceso ' + esc(fRelD(c.ultimo)) + ' · ' + esc(c.procedencia) + (c.cliente ? ' · ' + esc(c.cliente) : '') + (c.ofertas ? ' · recibe ofertas' : '') + '</div>' +
        '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' + (c.clienteId ? '<button class="btn sm ghost" data-uc="' + esc(c.clienteId) + '">Ficha</button>' : '') + (c.telefono ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(waNum(c.telefono)) + '">WhatsApp</a>' : '') + (c.email ? '<a class="btn sm ghost" href="mailto:' + esc(c.email) + '">Correo</a>' : '') + '</div></div>').join('') || '<p class="small muted" style="padding:10px 0">Nadie con ese filtro.</p>';
      $$('[data-uf]', sh).forEach(b => b.onclick = () => { F = b.dataset.uf; draw(); });
      $$('[data-uc]', sh).forEach(b => b.onclick = () => { $$('.scrim').forEach(s => s.remove()); document.body.style.overflow = ''; go('ficha/' + b.dataset.uc); });
    };
    $('#usq', sh).oninput = e => { q = e.target.value; draw(); };
    draw();
  });
}

/* ---------- Ficha: reuniones y carpeta del cliente ---------- */
const _ficha0 = VIEWS.ficha;
VIEWS.ficha = function (r) {
  const v = _ficha0(r);
  if (!v || !v.html || !isAdmin() || !S.crm || !SRV412() || v.html.indexOf('<div id="fbonos"></div>') < 0) return v;
  const c = C.client(r.id); if (!c) return v;
  v.html = v.html.replace('<div id="fbonos"></div>', '<div id="fbonos"></div>' + empresaCard(c));
  const m = v.mount;
  v.mount = el => { if (m) m(el); empresaBind(el, c); };
  return v;
};
function empresaCard(c) {
  const R = ((c.crm || {}).reuniones || []), hoy = madridDay();
  const prox = R.filter(x => x.estado !== 'Hecha' && x.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  return '<div class="card"><div class="row between"><h2>' + icon('folder', 's') + ' ' + (c.tipo === 'empresa' ? 'Empresa: reuniones y carpeta' : 'Reuniones y documentos') + '</h2><button class="btn sm ghost" id="frn">' + icon('plus', 's') + 'Reunión</button></div>' +
    (prox ? '<div class="banner" style="margin-top:8px">' + icon('calendar') + '<span class="grow">Próxima reunión: <b>' + esc(C.d(prox.fecha)) + (prox.hora ? ' · ' + esc(prox.hora) : '') + '</b> · ' + esc(prox.titulo) + '</span></div>' : '') +
    '<div class="list">' + (R.length ? R.slice(0, 8).map(x => '<div class="li" data-rn="' + esc(x.id) + '" style="cursor:pointer"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(x.titulo) + '</b><div class="small muted">' + esc(C.d(x.fecha)) + (x.hora ? ' · ' + esc(x.hora) : '') + (x.con ? ' · con ' + esc(x.con) : '') + '</div></div><span class="chip ' + (x.estado === 'Hecha' ? 'ok' : 'info') + '">' + (x.estado === 'Hecha' ? 'Con acta' : 'Prevista') + '</span>' + icon('chev', 's') + '</div>').join('') : '<p class="small muted" style="padding:8px 0">Sin reuniones. Crea una y la preparamos con la IA: orden del día, datos clave y propuestas para vender más.</p>') + '</div>' +
    '<button class="btn ghost wide" id="fcar" style="margin-top:10px">' + icon('folder') + 'Carpeta del cliente (Drive)</button></div>';
}
function empresaBind(el, c) {
  const nb = $('#frn', el); if (nb) nb.onclick = () => reunionSheet(c, null);
  $$('[data-rn]', el).forEach(b => b.onclick = () => reunionSheet(c, ((c.crm || {}).reuniones || []).find(x => x.id === b.dataset.rn)));
  const cb = $('#fcar', el); if (cb) cb.onclick = () => carpetaSheet(c);
}
function reunionSheet(c, r) {
  r = r || { fecha: shiftDay(madridDay(), 3), hora: '10:00', titulo: c.tipo === 'empresa' ? 'Revisión del servicio y propuesta' : 'Reunión', con: c.contacto || '', lugar: '', orden: '', acta: '', pasos: '', estado: 'Prevista' };
  const hecha = r.estado === 'Hecha';
  sheet(r.id ? 'Reunión con ' + c.nombre : 'Nueva reunión · ' + c.nombre,
    '<div class="two"><div><label class="f" style="margin-top:0">Día</label><input class="in" type="date" id="rf" value="' + esc(r.fecha) + '"></div><div><label class="f" style="margin-top:0">Hora</label><input class="in" type="time" id="rh" value="' + esc(r.hora || '') + '"></div></div>' +
    '<label class="f">Asunto</label><input class="in" id="rt" value="' + esc(r.titulo) + '">' +
    '<div class="two"><div><label class="f">Con quién</label><input class="in" id="rc" value="' + esc(r.con || '') + '"></div><div><label class="f">Dónde</label><input class="in" id="rl" value="' + esc(r.lugar || '') + '" placeholder="Sus oficinas, videollamada…"></div></div>' +
    '<div class="row between" style="margin-top:12px"><label class="f" style="margin:0">Orden del día y preparación</label><button class="btn sm green" id="ria">' + icon('spark', 's') + 'Prepararla con IA</button></div>' +
    '<textarea class="in" id="ro" rows="7" placeholder="Puntos a tratar…">' + esc(r.orden || '') + '</textarea>' +
    '<label class="f">Estado</label><div class="seg"><button type="button" data-rs="Prevista" class="' + (!hecha ? 'on' : '') + '">Prevista</button><button type="button" data-rs="Hecha" class="' + (hecha ? 'on' : '') + '">Ya hecha (acta)</button></div>' +
    '<div id="ract" style="' + (hecha ? '' : 'display:none') + '"><label class="f">Acta: qué se habló y qué se acordó</label><textarea class="in" id="ra" rows="5">' + esc(r.acta || '') + '</textarea><label class="f">Próximos pasos</label><textarea class="in" id="rp" rows="3">' + esc(r.pasos || '') + '</textarea></div>' +
    '<p class="tiny muted" style="margin-top:8px">Al guardar: se apunta en tu Google Calendar (si está prevista) y se guarda un PDF con tu marca en la carpeta «Reuniones» del cliente. Si la marcas como hecha, el acta queda en sus comentarios.</p>' +
    '<div class="actions">' + (r.id ? '<button class="btn danger ghost" id="rdel">' + icon('trash', 's') + '</button>' : '') + (r.archivo ? '<a class="btn ghost" target="_blank" rel="noopener" href="https://drive.google.com/file/d/' + esc(r.archivo) + '/view">PDF</a>' : '') + '<button class="btn" id="rsv">Guardar</button></div>', (sh, close) => {
      let est = r.estado || 'Prevista';
      $$('[data-rs]', sh).forEach(b => b.onclick = () => { est = b.dataset.rs; $$('[data-rs]', sh).forEach(x => x.classList.toggle('on', x === b)); $('#ract', sh).style.display = est === 'Hecha' ? '' : 'none'; });
      $('#ria', sh).onclick = async () => {
        const b = $('#ria', sh); b.disabled = true; b.textContent = 'Preparando…';
        try {
          const x = await api('reunionIa', { cliente: c.id, titulo: $('#rt', sh).value }, 120000);
          const prev = $('#ro', sh).value.trim();
          $('#ro', sh).value = (prev ? prev + '\n\n' : '') + ['ORDEN DEL DÍA\n' + x.orden, x.claves && 'LO QUE DEBES SABER\n' + x.claves, x.propuestas && 'PROPUESTAS PARA VENDER MÁS\n' + x.propuestas, x.preguntas && 'PREGUNTAS PARA HACERLE\n' + x.preguntas].filter(Boolean).join('\n\n');
          toast('Reunión preparada. Revísala y guarda.');
        } catch (e) { toast(e.message, true); }
        b.disabled = false; b.innerHTML = icon('spark', 's') + 'Prepararla con IA';
      };
      $('#rsv', sh).onclick = async () => {
        const body = { id: r.id, fecha: $('#rf', sh).value, hora: $('#rh', sh).value, titulo: $('#rt', sh).value, con: $('#rc', sh).value, lugar: $('#rl', sh).value, orden: $('#ro', sh).value, estado: est, acta: est === 'Hecha' ? $('#ra', sh).value : r.acta || '', pasos: est === 'Hecha' ? $('#rp', sh).value : r.pasos || '' };
        if (await command(async () => { await api('reunionSave', { cliente: c.id, r: body }, 90000); await loadCrm(true); }, 'Reunión guardada')) { close(); render(); }
      };
      const d = $('#rdel', sh); if (d) d.onclick = async () => { if (!(await confirmSheet('Borrar reunión', 'Se borra la reunión, su cita del calendario y su PDF.', 'Borrar', true))) return; if (await command(async () => { await api('reunionSave', { cliente: c.id, r: { id: r.id }, borrar: true }); await loadCrm(true); }, 'Reunión borrada')) { close(); render(); } };
    });
}
async function carpetaSheet(c) {
  sheet('Carpeta de ' + c.nombre, '<div id="cfb"><p class="small muted">Abriendo la carpeta en Drive…</p></div>', async (sh) => {
    const draw = async () => {
      let x; try { x = await api('cliCarpeta', { id: c.id }, 90000); } catch (e) { $('#cfb', sh).innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; return; }
      const ico = t => /pdf/.test(t) ? 'file' : /image/.test(t) ? 'image' : /video/.test(t) ? 'play' : 'file';
      $('#cfb', sh).innerHTML = '<a class="btn ghost wide" target="_blank" rel="noopener" href="' + esc(x.url) + '">' + icon('folder') + 'Abrir la carpeta completa en Drive</a>' +
        x.carpetas.map((f, i) => '<div class="card" style="margin-top:10px"><div class="row between"><b>' + icon('folder', 's') + ' ' + esc(f.nombre) + ' <span class="small muted">· ' + f.archivos.length + '</span></b><label class="btn sm ghost" style="margin:0">' + icon('upload', 's') + 'Subir<input type="file" data-up="' + i + '" style="display:none" multiple></label></div>' +
          '<div class="list">' + (f.archivos.length ? f.archivos.slice(0, 12).map(a => '<a class="li" target="_blank" rel="noopener" href="' + esc(a.url) + '" style="display:flex;gap:8px;align-items:center;text-decoration:none;color:inherit">' + icon(ico(a.tipo), 's') + '<div class="grow" style="min-width:0"><span class="ellipsis" style="display:block">' + esc(a.nombre) + '</span><span class="tiny muted">' + esc(fDate(a.fecha)) + '</span></div></a>').join('') : '<p class="tiny muted" style="padding:6px 0">Vacía.</p>') + '</div></div>').join('');
      $$('[data-up]', sh).forEach(inp => inp.onchange = async () => {
        const fol = x.carpetas[Number(inp.dataset.up)].nombre, files = Array.from(inp.files || []);
        for (const f of files) {
          if (f.size > 10 * 1024 * 1024) { toast(f.name + ': máximo 10 MB.', true); continue; }
          toast('Subiendo ' + f.name + '…');
          try { const data = /^image\//.test(f.type) && f.size > 2.5e6 ? await compress(f, 2400, 0.88) : await fileToData(f); await api('cliSubir', { id: c.id, carpeta: fol, nombre: f.name, data: data }, 120000); } catch (e) { toast(e.message, true); }
        }
        toast('Guardado en «' + fol + '»'); draw();
      });
    };
    draw();
  });
}

/* ---------- Marketing y redes ---------- */
VIEWS.marketing = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!SRV412()) return { title: 'Marketing y redes', back: true, html: '<div class="banner warn">' + icon('alert') + '<span>Para usar Marketing, pega el servidor nuevo (v4.12) en Apps Script.</span></div>' };
  const M = S.mkt, tab = S.ui.mkt || 'ideas';
  if (!M) { loadMkt(); return { title: 'Marketing y redes', back: true, html: '<div class="card empty">' + icon('refresh') + '<p>Cargando…</p></div>' }; }
  const hoy = madridDay(), wk = weekStart(hoy), mes = hoy.slice(0, 7);
  const pub = M.pubs.filter(p => p.estado === 'Publicada');
  const semana = pub.filter(p => p.fecha >= wk).length, enMes = pub.filter(p => p.fecha.slice(0, 7) === mes).length;
  const prog = M.pubs.filter(p => p.estado === 'Programada').sort((a, b) => a.fecha.localeCompare(b.fecha));
  const RED = { Instagram: '📸', Facebook: '👍', TikTok: '🎵', Google: '📍', WhatsApp: '💬', Otra: '✳️' };
  let body = '';
  if (tab === 'ideas') {
    body = '<button class="btn green wide" id="mknew">' + icon('spark') + 'Nueva publicación con IA (tema libre)</button>' +
      '<p class="small muted" style="margin:12px 2px 6px">Servicios de los últimos 45 días con fotos de antes y después: cada uno es una publicación lista para hacer.</p>' +
      (M.ideas.length ? '<div class="cols">' + M.ideas.map(i => '<div class="card mki"><div class="photos" style="grid-template-columns:1fr 1fr">' + photoTile(i.antes[0]) + photoTile(i.despues[0]) + '</div><b style="display:block;margin-top:8px">' + esc(i.vehiculo || 'Vehículo') + '</b><div class="small muted">' + esc(i.tipo) + ' · ' + esc(C.d(i.fecha)) + (i.empresa ? ' · ' + esc(i.empresa) : '') + ' · ' + (i.antes.length + i.despues.length) + ' fotos</div><button class="btn sm green" data-mki="' + esc(i.id) + '" style="margin-top:8px">' + icon('spark', 's') + 'Escribir publicación</button></div>').join('') + '</div>' : empty('image', 'Sin fotos de antes y después recientes', 'Cuando el equipo haga fotos «Antes» y «Después» en un servicio, aparecerá aquí como idea.'));
  } else if (tab === 'plan') {
    const G = [['Programada', prog], ['Idea', M.pubs.filter(p => p.estado === 'Idea')], ['Publicada', pub.slice(0, 30)]];
    body = '<button class="btn ghost wide" id="mknew2">' + icon('plus') + 'Añadir publicación</button>' + G.map(g => '<div class="sec"><h2>' + (g[0] === 'Programada' ? 'Programadas' : g[0] === 'Idea' ? 'Borradores' : 'Publicadas') + '</h2><span class="small muted">' + g[1].length + '</span></div>' +
      (g[1].length ? '<div class="card"><div class="list">' + g[1].map(p => '<div class="li" data-mkp="' + esc(p.id) + '" style="cursor:pointer"><span style="font-size:20px">' + (RED[p.red] || '✳️') + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(String(p.texto).split('\n')[0] || '(sin texto)') + '</b><div class="small muted">' + esc(p.red) + ' · ' + esc(C.d(p.fecha)) + (p.fotos.length ? ' · ' + p.fotos.length + ' fotos' : '') + '</div></div>' + icon('chev', 's') + '</div>').join('') + '</div></div>' : '<p class="small muted" style="margin:0 2px">Nada aquí.</p>')).join('');
  } else {
    const L = LS.get('mktLinks', { Instagram: 'https://www.instagram.com/', Metricool: 'https://app.metricool.com/', 'Google Business': 'https://business.google.com/', Facebook: 'https://www.facebook.com/' });
    body = '<div class="card"><h2>Tus redes</h2><div class="list">' + Object.keys(L).map(k => '<a class="li" target="_blank" rel="noopener" href="' + esc(L[k]) + '" style="display:flex;gap:8px;align-items:center;text-decoration:none;color:inherit"><div class="grow"><b>' + esc(k) + '</b><div class="tiny muted ellipsis">' + esc(L[k]) + '</div></div>' + icon('chev', 's') + '</a>').join('') + '</div><button class="btn sm ghost" id="mklk" style="margin-top:8px">' + icon('edit', 's') + 'Cambiar enlaces</button></div>' +
      '<div class="card"><h2>Objetivo semanal</h2><p class="small muted" style="margin:2px 0 8px">Publicaciones por semana. Lo constante gana a lo perfecto.</p><div class="row" style="gap:8px"><input class="in num" id="mkobj" type="number" min="1" max="14" value="' + M.objetivo + '" style="max-width:90px"><button class="btn sm" id="mkobs">Guardar</button></div></div>' +
      '<div class="card"><h2>Estadísticas</h2><p class="small" style="margin:4px 0 0">Los seguidores, alcance y mejores horas los tienes en <b>Metricool</b>. Para verlos aquí dentro, Metricool pide su plan con acceso API; mientras, cuando quieras, te preparo yo el informe del mes desde Metricool y lo comentamos.</p></div>';
  }
  const html = '<div class="kpis k4"><div class="kpi ' + (semana < M.objetivo ? 'alert' : '') + '"><small>Esta semana</small><b>' + semana + ' / ' + M.objetivo + '</b><small class="tiny muted">publicadas / objetivo</small></div><div class="kpi"><small>Este mes</small><b>' + enMes + '</b><small class="tiny muted">publicadas</small></div><div class="kpi"><small>Programadas</small><b>' + prog.length + '</b>' + (prog[0] ? '<small class="tiny muted">próxima ' + esc(C.d(prog[0].fecha)) + '</small>' : '') + '</div><div class="kpi"><small>Ideas con fotos</small><b>' + M.ideas.length + '</b></div></div>' +
    '<div class="iatabs" style="margin-top:12px">' + [['ideas', 'image', 'Ideas'], ['plan', 'calendar', 'Plan'], ['redes', 'mega', 'Redes']].map(t => '<button data-mkt="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + icon(t[1], 's') + t[2] + '</button>').join('') + '</div><div style="margin-top:12px">' + body + '</div>';
  return { title: 'Marketing y redes', back: true, html: html, mount: el => {
    loadThumbs(el);
    $$('[data-mkt]', el).forEach(b => b.onclick = () => { S.ui.mkt = b.dataset.mkt; render(); });
    ['#mknew', '#mknew2'].forEach(s => { const b = $(s, el); if (b) b.onclick = () => pubSheet({}); });
    $$('[data-mki]', el).forEach(b => b.onclick = () => { const i = M.ideas.find(x => x.id === b.dataset.mki); pubSheet({ servicio: i.id, fotos: i.antes.concat(i.despues).map(f => f.id), _idea: i }); });
    $$('[data-mkp]', el).forEach(b => b.onclick = () => pubSheet(M.pubs.find(p => p.id === b.dataset.mkp)));
    const ob = $('#mkobs', el); if (ob) ob.onclick = async () => { if (await command(async () => { S.mkt = await api('mktSave', { objetivo: $('#mkobj', el).value }); }, 'Objetivo guardado')) render(); };
    const lk = $('#mklk', el); if (lk) lk.onclick = () => { const L = LS.get('mktLinks', { Instagram: 'https://www.instagram.com/', Metricool: 'https://app.metricool.com/', 'Google Business': 'https://business.google.com/', Facebook: 'https://www.facebook.com/' });
      sheet('Enlaces de tus redes', Object.keys(L).map((k, i) => '<label class="f">' + esc(k) + '</label><input class="in" data-lk="' + esc(k) + '" value="' + esc(L[k]) + '">').join('') + '<div class="actions"><button class="btn" id="lks">Guardar</button></div>', (sh, close) => { $('#lks', sh).onclick = () => { const o = {}; $$('[data-lk]', sh).forEach(i => o[i.dataset.lk] = i.value.trim()); LS.set('mktLinks', o); close(); render(); }; }); };
  } };
};
async function loadMkt() { try { S.mkt = await api('mktList', {}, 90000); } catch (e) { toast(e.message, true); S.mkt = { pubs: [], ideas: [], objetivo: 3 }; } if (route().name === 'marketing') render(); }
function pubSheet(p) {
  const nuevo = !p.id;
  p = Object.assign({ red: 'Instagram', fecha: madridDay(), estado: 'Idea', texto: '', fotos: [] }, p);
  sheet(nuevo ? 'Nueva publicación' : 'Publicación', (p._idea ? '<div class="photos" style="grid-template-columns:1fr 1fr">' + p._idea.antes.concat(p._idea.despues).slice(0, 4).map(f => photoTile(f)).join('') + '</div>' : '') +
    '<div class="two"><div><label class="f">Red</label><select class="in" id="pr">' + ['Instagram', 'Facebook', 'TikTok', 'Google', 'WhatsApp', 'Otra'].map(r => '<option' + (r === p.red ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></div><div><label class="f">Día</label><input class="in" type="date" id="pf" value="' + esc(p.fecha) + '"></div></div>' +
    (p.servicio ? '' : '<label class="f">Tema (para la IA)</label><input class="in" id="ptm" placeholder="Ej.: cómo preparar la autocaravana para el invierno">') +
    '<div class="row between" style="margin-top:12px"><label class="f" style="margin:0">Texto</label><button class="btn sm green" id="pia">' + icon('spark', 's') + 'Escribir con IA</button></div><textarea class="in" id="ptx" rows="9">' + esc(p.texto) + '</textarea><p class="tiny muted" id="pidea"></p>' +
    '<label class="f">Estado</label><div class="seg">' + ['Idea', 'Programada', 'Publicada'].map(e => '<button type="button" data-pe="' + e + '" class="' + (p.estado === e ? 'on' : '') + '">' + (e === 'Idea' ? 'Borrador' : e) + '</button>').join('') + '</div>' +
    '<div class="actions" style="flex-wrap:wrap">' + (!nuevo ? '<button class="btn danger ghost" id="pdl">' + icon('trash', 's') + '</button>' : '') + '<button class="btn ghost" id="pcp">' + icon('copy', 's') + 'Copiar texto</button>' + (p.fotos.length ? '<button class="btn ghost" id="pph">' + icon('download', 's') + 'Fotos</button>' : '') + '<button class="btn" id="psv">Guardar</button></div>', (sh, close) => {
      loadThumbs(sh);
      let est = p.estado;
      $$('[data-pe]', sh).forEach(b => b.onclick = () => { est = b.dataset.pe; $$('[data-pe]', sh).forEach(x => x.classList.toggle('on', x === b)); });
      $('#pia', sh).onclick = async () => { const b = $('#pia', sh); b.disabled = true; b.textContent = 'Escribiendo…'; try { const x = await api('mktIa', { servicio: p.servicio || '', red: $('#pr', sh).value, tema: ($('#ptm', sh) || {}).value || '' }, 120000); $('#ptx', sh).value = x.texto; $('#pidea', sh).textContent = x.idea ? '💡 ' + x.idea : ''; } catch (e) { toast(e.message, true); } b.disabled = false; b.innerHTML = icon('spark', 's') + 'Escribir con IA'; };
      $('#pcp', sh).onclick = async () => { try { await navigator.clipboard.writeText($('#ptx', sh).value); toast('Texto copiado: pégalo en ' + $('#pr', sh).value); } catch (e) { toast('No se ha podido copiar.', true); } };
      const ph = $('#pph', sh); if (ph) ph.onclick = async () => { toast('Preparando fotos…'); try { const L = await api('mktFotos', { ids: p.fotos }, 120000); L.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = f.data; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }, i * 400)); if (!L.length) toast('Las fotos ya no están (se guardan 30 días).', true); } catch (e) { toast(e.message, true); } };
      $('#psv', sh).onclick = async () => { if (await command(async () => { await api('mktSave', { p: { id: p.id, red: $('#pr', sh).value, fecha: $('#pf', sh).value, texto: $('#ptx', sh).value, servicio: p.servicio || '', fotos: p.fotos, estado: est } }); S.mkt = await api('mktList', {}, 90000); }, est === 'Publicada' ? '¡Publicada! Apuntada' : 'Guardada')) { close(); render(); } };
      const dl = $('#pdl', sh); if (dl) dl.onclick = async () => { if (await command(async () => { await api('mktSave', { p: { id: p.id }, borrar: true }); S.mkt = await api('mktList', {}, 90000); }, 'Borrada')) { close(); render(); } };
    });
}

/* ---------- Informe semanal de Aurora (en Inteligencia artificial) ---------- */
const _ia0 = VIEWS.ia;
VIEWS.ia = function (r) {
  const v = _ia0(r);
  if (!v || !v.html || !isAdmin() || !S.crm || !SRV412() || v.html.indexOf('<div class="axchat"') < 0) return v;
  const inf = S.dpx && S.dpx.informe;
  v.html = v.html.replace('<div class="axchat"', '<button class="card brinf" id="brinf"><span style="font-size:22px">📊</span><span class="grow" style="text-align:left"><b>Informe semanal de ' + esc(S.crm.asisNombre || 'Aurora') + '</b><span class="small muted" style="display:block">' + (inf && inf.fecha ? 'Del ' + esc(fDate(inf.fecha)) + ' · ' + inf.n + ' preguntas' + (inf.normas && inf.normas.length ? ' · ' + inf.normas.length + ' normas sugeridas' : '') : 'Qué preguntan los clientes y cómo mejorar sus ventas') + '</span></span>' + icon('chev', 's') + '</button><div class="axchat"');
  const m = v.mount;
  v.mount = el => { if (m) m(el); const b = $('#brinf', el); if (b) b.onclick = informeSheet; };
  return v;
};
function informeSheet() {
  const nombre = S.crm.asisNombre || 'Aurora';
  sheet('Informe semanal de ' + nombre, '<div id="ibx"><p class="small muted">Cargando…</p></div>', (sh) => {
    const draw = o => {
      if (!o) { $('#ibx', sh).innerHTML = '<p class="small muted">Aún no hay informe. Se hace solo cada lunes a las 9:00 y te llega por correo; o créalo ahora.</p><button class="btn green wide" id="igen">' + icon('spark') + 'Crear el informe ahora</button>'; bind(); return; }
      const ex = String(S.crm.asisExtra || '');
      $('#ibx', sh).innerHTML = '<p class="tiny muted" style="margin-top:0">Del ' + esc(fDate(o.fecha, true)) + ' · ' + o.n + ' preguntas en ' + o.conversaciones + ' conversaciones (últimos 7 días)</p>' +
        '<p>' + esc(o.resumen) + '</p>' +
        (o.temas.length ? '<h3 class="small" style="margin:12px 0 4px">De qué preguntan</h3><div class="chips">' + o.temas.map(t => '<span class="chip">' + esc(t.tema) + (t.n ? ' · ' + t.n : '') + '</span>').join('') + '</div>' : '') +
        (o.perdidas.length ? '<h3 class="small" style="margin:12px 0 4px">Dónde se pudo perder una venta</h3><ul class="small" style="margin:0 0 0 18px">' + o.perdidas.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
        (o.normas.length ? '<h3 class="small" style="margin:12px 0 4px">Normas que te propongo para ' + esc(nombre) + '</h3>' + o.normas.map((x, i) => '<div class="dxa" style="margin-top:6px"><p class="small" style="margin:0">' + esc(x) + '</p>' + (ex.indexOf(x) >= 0 ? '<span class="chip ok" style="margin-top:6px">Ya está en sus normas</span>' : '<button class="btn sm green" data-nm="' + i + '" style="margin-top:6px">' + icon('plus', 's') + 'Añadir a sus normas</button>') + '</div>').join('') : '') +
        (o.ideas.length ? '<h3 class="small" style="margin:12px 0 4px">Ideas que salen de los clientes</h3><ul class="small" style="margin:0 0 0 18px">' + o.ideas.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
        '<div class="actions"><button class="btn ghost" id="igen">' + icon('refresh', 's') + 'Rehacer ahora</button></div>';
      $$('[data-nm]', sh).forEach(b => b.onclick = async () => {
        const n = o.normas[Number(b.dataset.nm)], cur = String(S.crm.asisExtra || '').trim(), nuevo = (cur ? cur + '\n' : '') + '- ' + n;
        if (nuevo.length > 4000) return toast('Las normas ya son muy largas: resume alguna en «' + nombre + ' y conexión».', true);
        if (await command(async () => { await api('crmSettings', { asisExtra: nuevo }); await loadCrm(true); }, 'Norma añadida: ' + nombre + ' ya la aplica')) draw(o);
      });
      bind();
    };
    const bind = () => { const g = $('#igen', sh); if (g) g.onclick = async () => { g.disabled = true; g.textContent = 'Leyendo las conversaciones…'; try { const o = await api('brisaInforme', { generar: true }, 120000); if (S.dpx) S.dpx.informe = o; draw(o); } catch (e) { toast(e.message, true); g.disabled = false; g.textContent = 'Crear el informe ahora'; } }; };
    api('brisaInforme', {}).then(draw).catch(e => { $('#ibx', sh).innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; });
  });
}

/* ================================================================== */
/* v4.13 · Reservas, señal, facturas automáticas, agenda y márgenes    */
/* ================================================================== */
const SRV413 = () => verGE(srvVer(), [4, 13, 0].join('.'));
const DIAS_N = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/* ---------- Solicitud: reserva y cobros ---------- */
const _sol0 = VIEWS.solicitud;
VIEWS.solicitud = function (r) {
  const v = _sol0(r);
  const s = S.sol && S.sol.id === r.id ? S.sol : null;
  if (!v || !s || !SRV413() || !s.res || v.html.indexOf('<div class="card"><h2>Fotos del cliente</h2>') < 0) return v;
  v.html = v.html.replace('<div class="card"><h2>Fotos del cliente</h2>', resAdminCard(s) + '<div class="card"><h2>Fotos del cliente</h2>');
  const m = v.mount; v.mount = el => { if (m) m(el); resAdminBind(el, s); };
  return v;
};
function resAdminCard(s) {
  const R = s.res, r = s.reservaRaw, sn = s.senalRaw, abierta = ['Rechazada', 'Cancelada', 'Hecha'].indexOf(s.estado) < 0 && !/^Bono /.test(s.resumen || '');
  const fh = x => x ? C.d(x.dia) + ' · ' + x.hora : '';
  let h = '<div class="card"><div class="row between"><h2>' + icon('calendar', 's') + ' Reserva y cobros</h2><span class="small muted">Total ' + money(s.total) + '</span></div>';
  if (R.reserva && !R.reserva.pagada) h += '<div class="banner warn" style="margin-top:8px;flex-wrap:wrap">' + icon('clock') + '<span class="grow">Reservado <b>' + esc(fh(R.reserva)) + '</b> (' + esc(String(R.reserva.horas)) + ' h). Falta la señal de <b>' + money(R.senal) + '</b>' + (R.reserva.hasta ? ' · se libera ' + esc(fDate(R.reserva.hasta, true)) : '') + (R.reserva.avisada ? '<br><b>El cliente avisa de que ya la ha pagado</b> (' + esc(fDate(R.reserva.avisada, true)) + ').' : '') + '</span></div>';
  if (R.reserva && R.reserva.pagada) h += '<div class="banner" style="margin-top:8px;background:var(--ok-bg);color:var(--ok)">' + icon('check') + '<span class="grow">Cita confirmada: <b>' + esc(fh(R.reserva)) + '</b> (' + esc(String(R.reserva.horas)) + ' h)</span></div>';
  h += '<div class="list" style="margin-top:6px">' +
    '<div class="li"><div class="grow"><b>Señal 50 %</b><div class="small muted">' + (sn && sn.cobrada ? 'Cobrada el ' + esc(fDate(sn.cobrada)) + ' · ' + esc(sn.metodo) + ' · factura ' + esc(sn.numero) : 'Pendiente') + '</div></div><b>' + money(R.senal) + '</b></div>' +
    '<div class="li"><div class="grow"><b>Resto al terminar</b><div class="small muted">' + (s.facturaFinal ? 'Facturado al entregar' : 'La factura sale sola al entregar el servicio') + '</div></div><b>' + money(R.resto) + '</b></div></div>';
  if (abierta) h += '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' + (!(sn && sn.cobrada) ? '<button class="btn sm green" id="rsn">' + icon('euro', 's') + 'Señal cobrada</button>' : '') + (R.reserva && !R.reserva.pagada ? '<button class="btn sm ghost" id="rlib">Liberar hueco</button>' : '') + '</div>' +
    '<div class="row" style="gap:8px;margin-top:10px;align-items:center"><span class="small grow">Duración para la agenda</span><input class="in num" id="rhs" inputmode="decimal" style="max-width:80px" placeholder="' + esc(String(s.horasEst)) + '" value="' + esc(String(s.horasMan || '')) + '"><span class="small muted">h</span><button class="btn sm ghost" id="rhsv">Guardar</button></div><p class="tiny muted" style="margin-top:4px">Vacío = automática (' + esc(String(s.horasEst).replace('.', ',')) + ' h según el importe). Al cobrar la señal: se confirma la cita, sale la factura de la señal y le llega al cliente.</p>';
  return h + '</div>';
}
function resAdminBind(el, s) {
  const reload = async () => { S.sol = await api('solGet', { id: s.id }); };
  const sn = $('#rsn', el); if (sn) sn.onclick = () => sheet('Señal cobrada · ' + s.nombre, '<p style="margin-top:0">Importe: <b>' + money(s.res.senal) + '</b></p><label class="f">¿Cómo la ha pagado?</label><div class="chips" id="rsm">' + ['Bizum', 'Transferencia', 'Efectivo', 'Tarjeta'].map((m, i) => '<button type="button" data-rm="' + m + '" class="' + (i ? '' : 'on') + '">' + m + '</button>').join('') + '</div><p class="small muted" style="margin-top:10px">Se emite la factura de la señal (ya cobrada), se confirma la cita en tu calendario y al cliente le llega todo por correo y a su área.</p><div class="actions"><button class="btn green" id="rsok">Confirmar</button></div>', (sh, close) => {
    let met = 'Bizum';
    $$('[data-rm]', sh).forEach(b => b.onclick = () => { met = b.dataset.rm; $$('[data-rm]', sh).forEach(x => x.classList.toggle('on', x === b)); });
    $('#rsok', sh).onclick = async () => { if (await command(async () => { S.sol = await api('solSenal', { id: s.id, metodo: met }, 120000); loadCrm(true); }, 'Señal cobrada: cita confirmada y factura enviada')) { close(); render(); } };
  });
  const lb = $('#rlib', el); if (lb) lb.onclick = async () => { if (!(await confirmSheet('Liberar hueco', 'El día vuelve a quedar libre para otros clientes.', 'Liberar', true))) return; if (await command(async () => { S.sol = await api('solReserva', { id: s.id, liberar: true }); }, 'Hueco liberado')) render(); };
  const hs = $('#rhsv', el); if (hs) hs.onclick = async () => { if (await command(async () => { S.sol = await api('solReserva', { id: s.id, horas: $('#rhs', el).value.replace(',', '.') }); }, 'Duración guardada')) render(); };
  void reload;
}

/* ---------- Ajustes: reservas online y automatismos ---------- */
const _aj0 = VIEWS.ajustes;
VIEWS.ajustes = function (r) {
  const v = _aj0(r);
  if (!isAdmin() || !SRV413()) return v;
  v.html = '<div class="card row" style="gap:10px"><div class="grow"><h2>' + icon('calendar', 's') + ' Reservas online y automatismos</h2><p class="small muted" style="margin-top:4px">Horario, huecos, días cerrados, facturas automáticas, reseñas y coste por hora.</p></div><button class="btn sm" id="rcfg">Abrir</button></div>' + v.html;
  const m = v.mount; v.mount = el => { if (m) m(el); $('#rcfg').onclick = resCfgSheet; };
  return v;
};
async function resCfgSheet() {
  let c; try { c = await api('resCfg', {}); } catch (e) { return toast(e.message, true); }
  let bloq = (c.bloqueados || []).slice();
  const dayRow = k => { const h = c.horario[k]; return '<div class="row" style="gap:6px;margin-top:6px;align-items:center"><label class="grow small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-hon="' + k + '"' + (h ? ' checked' : '') + '>' + DIAS_N[k] + '</label><input class="in num" data-hf="' + k + '" type="number" min="5" max="23" value="' + (h ? h[0] : 9) + '" style="max-width:70px"><span class="small muted">a</span><input class="in num" data-ht="' + k + '" type="number" min="6" max="24" value="' + (h ? h[1] : 18) + '" style="max-width:70px"></div>'; };
  sheet('Reservas online y automatismos',
    '<label class="small" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ract"' + (c.activa ? ' checked' : '') + '> Los clientes reservan solos su día y hora</label>' +
    '<h3 class="small" style="margin:14px 0 2px">Horario de trabajo</h3>' + [1, 2, 3, 4, 5, 6, 0].map(dayRow).join('') +
    '<div class="two" style="margin-top:10px"><div><label class="f">€ de presupuesto por hora</label><input class="in num" id="reh" type="number" value="' + c.eurHora + '"></div><div><label class="f">Margen entre servicios (min)</label><input class="in num" id="rmg" type="number" value="' + c.margenMin + '"></div></div>' +
    '<p class="tiny muted">Duración = importe ÷ ' + c.eurHora + ' €/h (+1 h si es a domicilio), entre ' + c.minHoras + ' y ' + c.maxHoras + ' h. En cada solicitud puedes poner las horas a mano. También se respetan las citas con hora de tu Google Calendar.</p>' +
    '<label class="f">Días cerrados (vacaciones, festivos)</label><div class="row" style="gap:8px"><input class="in" type="date" id="rbd"><button class="btn sm ghost" id="rba">Añadir</button></div><div class="chips" id="rbl" style="margin-top:6px"></div>' +
    '<h3 class="small" style="margin:16px 0 2px">Automatismos</h3>' +
    '<label class="small" style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="checkbox" id="rauf"' + (c.autoFactura ? ' checked' : '') + '> Factura final automática al entregar (descuenta la señal y se envía al cliente)</label>' +
    (SRV448() ? '<label class="small" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="rrsa"' + (c.resenaAuto !== false ? ' checked' : '') + '> Pedir la reseña de Google el día después de firmar el albarán</label>' : '') +
    '<label class="f">Enlace para reseñas de Google</label><input class="in" id="rrs" placeholder="https://g.page/r/…/review" value="' + esc(c.resenaUrl || '') + '"><p class="tiny muted">En tu Perfil de Empresa de Google: «Pedir reseñas» → copiar enlace. Se envía al cliente el día siguiente a la entrega (una vez cada 4 meses como mucho).</p>' +
    '<label class="f">Coste de una hora de trabajo (para el margen)</label><input class="in num" id="rch" type="number" step="0.5" value="' + (c.costeHora || 0) + '"><p class="tiny muted">Lo que te cuesta una hora de equipo (sueldo + Seguridad Social). Si trabajas tú solo, pon lo que quieres ganarte por hora.</p>' +
    '<div class="actions"><button class="btn" id="rsv">Guardar</button></div>', (sh, close) => {
      const drawB = () => { $('#rbl', sh).innerHTML = bloq.length ? bloq.map(d => '<button type="button" data-rb="' + d + '">' + esc(C.d(d)) + ' ✕</button>').join('') : '<span class="tiny muted">Ninguno</span>'; $$('[data-rb]', sh).forEach(b => b.onclick = () => { bloq = bloq.filter(x => x !== b.dataset.rb); drawB(); }); };
      drawB();
      $('#rba', sh).onclick = () => { const v = $('#rbd', sh).value; if (v && bloq.indexOf(v) < 0) { bloq.push(v); bloq.sort(); drawB(); } };
      $('#rsv', sh).onclick = async () => {
        const horario = {}; [0, 1, 2, 3, 4, 5, 6].forEach(k => { horario[k] = $('[data-hon="' + k + '"]', sh).checked ? [Number($('[data-hf="' + k + '"]', sh).value), Number($('[data-ht="' + k + '"]', sh).value)] : null; });
        if (await command(() => api('resCfgSave', { cfg: { activa: $('#ract', sh).checked, horario: horario, eurHora: $('#reh', sh).value, margenMin: $('#rmg', sh).value, bloqueados: bloq, autoFactura: $('#rauf', sh).checked, resenaUrl: $('#rrs', sh).value.trim(), resenaAuto: $('#rrsa', sh) ? $('#rrsa', sh).checked : undefined, costeHora: $('#rch', sh).value } }), 'Guardado')) close();
      };
    });
}

/* ---------- Inicio: agenda de hoy y mañana con ruta y WhatsApp ---------- */
const _ini0 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  const v = _ini0(r);
  if (!isAdmin() || !SRV413() || !v || !v.html || v.html.indexOf('<div id="atender"></div>') < 0) return v;
  v.html = v.html.replace('<div id="atender"></div>', '<div id="atender"></div><div id="agd">' + (S.agd ? agdHtml(S.agd) : '') + '</div>');
  const m = v.mount; v.mount = el => { if (m) m(el); agdLoad(); };
  return v;
};
async function agdLoad() { try { S.agd = await api('agendaDia', {}); } catch (e) { return; } const b = $('#agd'); if (b) { b.innerHTML = agdHtml(S.agd); agdBind(b); } }
function agdHtml(x) {
  if (!x.citas.length) return '';
  const grp = [[x.hoy, 'Hoy'], [x.manana, 'Mañana']].map(g => [g[1], x.citas.filter(c => c.dia === g[0]), g[0]]).filter(g => g[1].length);
  return '<div class="card" style="margin-top:10px"><div class="row between"><h2>' + icon('calendar', 's') + ' Agenda</h2><a class="link small" href="#/agenda">Ver agenda</a></div>' + grp.map(g => {
    const dirs = g[1].map(c => c.direccion).filter(Boolean);
    const ruta = dirs.length ? 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(x.base) + '&destination=' + encodeURIComponent(dirs[dirs.length - 1]) + (dirs.length > 1 ? '&waypoints=' + encodeURIComponent(dirs.slice(0, -1).join('|')) : '') + '&travelmode=driving' : '';
    return '<div class="row between" style="margin-top:10px"><b class="small">' + g[0] + ' · ' + g[1].length + ' servicio' + (g[1].length > 1 ? 's' : '') + '</b>' + (ruta ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="' + esc(ruta) + '">' + icon('pin', 's') + 'Ruta</a>' : '') + '</div><div class="list">' +
      g[1].map(c => { const txt = 'Hola ' + String(c.nombre).split(' ')[0] + ', soy Enrique de Efecto Mariposa 🦋 Te recuerdo que ' + (g[0] === 'Hoy' ? 'hoy' : 'mañana') + (c.hora ? ' a las ' + c.hora : '') + ' vamos con tu vehículo (' + c.resumen + '). Si puedes, déjalo sin objetos personales, con la nevera vacía y los armarios accesibles. ' + (c.resto ? 'Al terminar quedan ' + c.resto.toFixed(2).replace('.', ',') + ' € por Bizum o transferencia. ' : '') + '¡Nos vemos!';
        return '<div class="li" style="display:block"><div class="row between" style="gap:8px"><div class="grow" style="min-width:0"><b>' + esc(c.hora || 'Sin hora') + ' · ' + esc(c.nombre) + '</b><div class="small muted ellipsis">' + esc(c.resumen + ' · ' + (c.direccion || c.lugar)) + '</div></div>' + (c.senal ? '<span class="chip ok">Señal ✓</span>' : '<span class="chip warn">Sin señal</span>') + '</div>' +
          '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' + (c.telefono ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + waNum(c.telefono) + '?text=' + encodeURIComponent(txt) + '">' + icon('whatsapp', 's') + 'Recordatorio</a><a class="btn sm ghost" href="tel:' + esc(telLlama(c.telefono)) + '">' + icon('phone', 's') + 'Llamar</a>' : '') + '<a class="btn sm ghost" href="#/solicitud/' + esc(c.id) + '">Ver</a>' + (c.recordado ? '<span class="tiny muted" style="align-self:center">Correo de víspera enviado</span>' : '') + '</div></div>'; }).join('') + '</div>';
  }).join('') + '</div>';
}
function agdBind() {}

/* ---------- Panel: margen del mes ---------- */
const _pan1 = VIEWS.panel;
VIEWS.panel = function (r) {
  const v = _pan1(r);
  if (!v || !v.html || !isAdmin() || !SRV413() || v.html.indexOf('<div id="dpx">') !== 0) return v;
  const i = v.html.indexOf('</div>', v.html.indexOf('<div id="dpx">'));
  v.html = v.html.replace('<div id="dpx">', '<div id="mgx">' + (S.mgx ? mgxHtml(S.mgx) : '') + '</div><div id="dpx">');
  const m = v.mount; v.mount = el => { if (m) m(el); mgxLoad(); };
  void i; return v;
};
async function mgxLoad() { try { S.mgx = await api('margenes', { mes: S.mgMes || '' }); } catch (e) { return; } const b = $('#mgx'); if (b) { b.innerHTML = mgxHtml(S.mgx); mgxBind(b); } }
function mgxHtml(x) {
  const t = x.total; if (!t.servicios) return '';
  const pc = v => v == null ? '—' : v + ' %';
  return '<div class="card mgc"><div class="row between"><h2>' + icon('chart', 's') + ' Margen de ' + esc(new Date(x.mes + '-15T12:00:00Z').toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' })) + '</h2><button class="link small" id="mgd" style="background:none;border:0">Detalle</button></div>' +
    '<div class="dpn"><div><b>' + C.eur0(t.ingreso) + '</b><span>ingresos (sin IVA)</span></div><div><b>' + C.eur0(t.coste) + '</b><span>costes de servicio</span></div><div><b>' + C.eur0(t.margen) + '</b><span>margen</span></div><div><b class="' + (t.pct != null && t.pct < 50 ? 'neg' : '') + '">' + pc(t.pct) + '</b><span>' + t.servicios + ' servicios · ' + String(t.horas).replace('.', ',') + ' h</span></div></div>' +
    '<div class="list" style="margin-top:6px">' + x.tipos.slice(0, 4).map(k => '<div class="li"><div class="grow"><b>' + esc(k.tipo) + '</b><div class="small muted">' + k.n + ' servicios' + (k.eurHora != null ? ' · ' + C.eur0(k.eurHora) + ' de margen por hora' : '') + '</div></div><span class="chip ' + (k.pct != null && k.pct < 50 ? 'warn' : 'ok') + '">' + pc(k.pct) + '</span></div>').join('') + '</div>' +
    (!t.costeHora ? '<p class="tiny muted" style="margin-top:6px">Pon tu coste por hora en Ajustes → Reservas online y automatismos para que cuente la mano de obra.</p>' : '') + '</div>';
}
function mgxBind(b) {
  const d = $('#mgd', b); if (d) d.onclick = () => {
    const x = S.mgx, t = x.total;
    sheet('Margen por servicio', '<div class="row" style="gap:8px"><input class="in" type="month" id="mgm" value="' + esc(x.mes) + '"><button class="btn sm ghost" id="mgg">Ver</button></div>' +
      '<div class="note small" style="margin-top:10px"><b>Cómo se calcula, sin llevar inventario:</b> los tickets de <b>Productos</b> y <b>Material</b> del mes (' + money(t.productos) + ') se reparten entre los servicios según las horas fichadas; el <b>combustible y peajes</b> (' + money(t.combustible) + ') a partes iguales; la mano de obra son las horas × ' + money(t.costeHora) + '. Solo tienes que hacer foto a los tickets en Tickets y banco.</div>' +
      '<div class="list" style="margin-top:8px">' + x.filas.map(f => '<div class="li" style="display:block"><div class="row between"><b class="ellipsis">' + esc(f.cliente) + ' · ' + esc(f.matricula || '') + '</b><b>' + money(f.margen) + '</b></div><div class="small muted">' + esc(C.d(f.fecha) + ' · ' + f.tipo + ' · ' + String(f.horas).replace('.', ',') + ' h') + '</div><div class="tiny muted">Ingreso ' + money(f.ingreso) + (f.fuente ? ' (' + f.fuente + ')' : ' (sin precio)') + ' − productos ' + money(f.productos) + ' − desplaz. ' + money(f.desplaz) + ' − mano de obra ' + money(f.manoObra) + (f.pct != null ? ' · <b>' + f.pct + ' %</b>' : '') + '</div></div>').join('') + '</div>', (sh, close) => {
        $('#mgg', sh).onclick = async () => { S.mgMes = $('#mgm', sh).value; close(); await mgxLoad(); const bb = $('#mgx'); if (bb) { const dd = $('#mgd', bb); if (dd) dd.click(); } };
      });
  };
}

/* ================================================================== */
/* v4.15 · Menú ordenado, Equipo con fichas, tareas y documentos,      */
/* listados de clientes, marketing visual, agenda limpia y asistente   */
/* flotante en cualquier página                                        */
/* ================================================================== */
const SRV415 = () => verGE(srvVer(), [4, 15, 0].join('.'));
Object.assign(ICONS, {
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.5 16c.6-1.6 2-2.5 3.5-2.5s2.9.9 3.5 2.5M14 10h4M14 13h3"/>',
  tasks2: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>'
});
/* ---------- Menú por uso ---------- */
let _menu15 = false;
function menu15() {
  if (_menu15 || !SRV415()) return; _menu15 = true;
  SIDE_ADMIN.length = 0;
  SIDE_ADMIN.push(['inicio', 'home', 'Inicio'], ['agenda', 'calendar', 'Agenda'], ['servicios', 'rv', 'Servicios'], ['solicitudes', 'mail', 'Presupuestos y reservas'], ['incidencias', 'alert', 'Incidencias'], ['almacen', 'box', 'Almacén'], ['jornada', 'clock', 'Mi jornada'],
    'Clientes y ventas', ['comercial', 'target', 'Comercial'], ['clientes', 'building', 'Clientes'], ['facturas', 'euro', 'Facturas'],
    'Marketing', ['marketing', 'mega', 'Marketing y redes'], ['monedero', 'gift', 'Bonos y ofertas'],
    'Equipo', ['equipo', 'users', 'Equipo'], ['horario', 'clock', 'Control horario'],
    'Dirección', ['panel', 'chart', 'Panel'], ['contabilidad', 'calc', 'Contabilidad'], ['albaranes', 'file', 'Albaranes'], ['buscar', 'search', 'Buscar e historial'], ['ia', 'chat', 'Inteligencia artificial'],
    'Cuenta', ['ajustes', 'sliders', 'Ajustes'], ['sistema', 'shield', 'Sistema']);
  SIDE_WORKER.splice(SIDE_WORKER.indexOf('Más') + 1, 0, ['misdocs', 'idcard', 'Mis documentos']);
}
menu15();
VIEWS.mas = function () {
  const L = isCom() ? SIDE_COM : isAdmin() ? SIDE_ADMIN : SIDE_WORKER, m = me(), skip = ['inicio', 'servicios', 'almacen', 'jornada'];
  let html = '<div class="card row" style="gap:12px"><span class="av lg" style="width:44px;height:44px;font-size:15px">' + esc(initials(m.nombre)) + '</span><div class="grow"><b>' + esc(m.nombre) + '</b><div class="small muted">' + (isAdmin() ? 'Dirección' : 'Equipo') + '</div></div><button class="btn sm ghost" id="myd">Mis datos</button></div>';
  let grp = null, items = [];
  const flush = () => { if (items.length) html += (grp ? '<h3 class="mgh">' + esc(grp) + '</h3>' : '') + '<div class="card list menu" style="margin-top:6px;padding:4px 14px">' + items.map(x => '<a class="li" href="#/' + x[0] + '" style="text-decoration:none;color:inherit"><span class="ic">' + icon(x[1]) + '</span><b class="grow" style="font-weight:600">' + esc(x[2]) + '</b>' + icon('chev', 's') + '</a>').join('') + '</div>'; items = []; };
  L.forEach(x => { if (typeof x === 'string') { flush(); grp = x; } else if (skip.indexOf(x[0]) < 0) items.push(x); });
  flush();
  html += '<div class="card list menu" style="margin-top:12px;padding:4px 14px"><div class="li" data-act="logout"><span class="ic" style="color:var(--bad)">' + icon('logout') + '</span><b class="grow" style="font-weight:600;color:var(--bad)">Cerrar sesión</b></div></div><p class="tiny muted" style="text-align:center;margin-top:16px">Efecto Mariposa · Operaciones · v' + VERSION + '</p>';
  return { title: 'Más', html: html, mount: () => { const b = $('#myd'); if (b) b.onclick = profileSheet; } };
};

/* ---------- Equipo ---------- */
const EQR = ['Dueño', 'Socio', 'Administración', 'Empleado'];
VIEWS.equipo = function () {
  if (!isAdmin()) return VIEWS.inicio();
  const all = S.data.users.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const act = all.filter(u => !u.baja), bajas = all.filter(u => u.baja);
  const own = act.filter(u => u.rol === 'admin'), team = act.filter(u => u.rol !== 'admin' && u.rol !== 'cliente'), cli = act.filter(u => u.rol === 'cliente');
  const row = u => '<a class="li eqr" href="#/persona/' + esc(u.id) + '"><span class="av" style="width:42px;height:42px;font-size:14px">' + esc(initials(u.nombre)) + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(u.nombre) + '</b><div class="small muted ellipsis">' + esc([u.eqRol || (u.rol === 'admin' ? 'Dueño' : u.rol === 'cliente' ? (u.empresa || 'Cliente') : 'Empleado'), u.telefono].filter(Boolean).join(' · ')) + '</div></div>' + (u.activo ? '' : '<span class="chip">Pausado</span>') + icon('chev', 's') + '</a>';
  const html = '<div class="kpis k4"><div class="kpi"><small>Dueños</small><b>' + own.length + '</b></div><div class="kpi"><small>Equipo</small><b>' + team.length + '</b></div><div class="kpi"><small>Accesos de clientes</small><b>' + cli.length + '</b></div><a class="kpi" href="#/horario" style="text-decoration:none"><small>Control horario</small><b>' + icon('clock') + '</b></a></div>' +
    '<button class="btn green wide" id="unew" style="margin-top:12px">' + icon('plus') + 'Añadir persona</button>' +
    '<h3 class="mgh">Dueños y socios</h3><div class="card list" style="padding:2px 14px">' + (own.map(row).join('') || '<p class="small muted">Nadie.</p>') + '</div>' +
    '<h3 class="mgh">Equipo</h3><div class="card list" style="padding:2px 14px">' + (team.map(row).join('') || '<p class="small muted" style="padding:10px 0">Aún no hay empleados.</p>') + '</div>' +
    (cli.length ? '<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:650">Accesos de clientes (portal de empresa) · ' + cli.length + '</summary><div class="list">' + cli.map(row).join('') + '</div></details>' : '') +
    (bajas.length ? '<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:650">Perfiles eliminados · ' + bajas.length + '</summary><div class="list">' + bajas.map(u => '<div class="li"><b class="grow">' + esc(u.nombre) + '</b><span class="chip">Baja</span></div>').join('') + '</div></details>' : '');
  return { title: 'Equipo', back: true, html: html, mount: () => { $('#unew').onclick = () => editUser(null); } };
};
VIEWS.persona = function (r) {
  if (!isAdmin()) return VIEWS.inicio();
  const u = S.data.users.find(x => x.id === r.id); if (!u) return VIEWS.equipo();
  const F = S.pf && S.pf.id === u.id ? S.pf : null;
  if (!F) { api('equipoFicha', { id: u.id }).then(x => { S.pf = x; if (route().name === 'persona') render(); }).catch(e => toast(e.message, true)); return { title: u.nombre, back: true, html: '<div class="card empty">Cargando su ficha…</div>' }; }
  const tel = F.telefono, wa = waNum(tel);
  const dC = F.carnet ? Math.round((Date.parse(F.carnet + 'T12:00:00Z') - Date.now()) / 864e5) : null;
  const H = F.horas, cont = F.horasContrato;
  const pend = F.tareas.filter(t => t.estado !== 'Hecha'), hechas = F.tareas.filter(t => t.estado === 'Hecha');
  const tRow = t => '<div class="li tkr' + (t.estado === 'Hecha' ? ' done' : '') + '" data-tk="' + esc(t.id) + '"><span class="tkc">' + (t.estado === 'Hecha' ? '✓' : '') + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(t.titulo) + '</b><div class="small muted">' + esc([t.tipo, t.fecha ? C.d(t.fecha) : 'Sin fecha'].join(' · ')) + '</div></div>' + icon('chev', 's') + '</div>';
  const html = '<div class="card phero"><span class="av" style="width:64px;height:64px;font-size:22px">' + esc(initials(u.nombre)) + '</span><div class="grow" style="min-width:0"><h2 style="margin:0">' + esc(u.nombre) + '</h2><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><span class="chip info">' + esc(F.eqRol || 'Sin rol') + '</span>' + (H.trabajandoAhora ? '<span class="chip ok">● Trabajando ahora</span>' : '') + (u.activo ? '' : '<span class="chip">Pausado</span>') + '</div></div><button class="btn sm ghost" id="ped">' + icon('edit', 's') + 'Editar</button></div>' +
    '<div class="card"><h2>' + icon('phone', 's') + ' Contacto</h2><div class="list">' +
    '<div class="li"><div class="grow"><small class="muted">Teléfono</small><b style="display:block">' + esc(tel || '—') + '</b></div>' + (tel ? '<a class="btn sm ghost" href="tel:' + esc(telLlama(tel)) + '">Llamar</a><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + wa + '">WhatsApp</a>' : '') + '</div>' +
    '<div class="li"><div class="grow"><small class="muted">Correo</small><b style="display:block;overflow-wrap:anywhere">' + esc(F.email || '—') + '</b></div>' + (F.email ? '<a class="btn sm ghost" href="mailto:' + esc(F.email) + '">Correo</a>' : '') + '</div>' +
    '<div class="li"><div class="grow"><small class="muted">Carné de conducir</small><b style="display:block">' + (F.carnet ? 'Caduca el ' + esc(C.d(F.carnet)) : 'Sin fecha') + '</b></div>' + (dC != null && dC < 60 ? '<span class="chip ' + (dC < 0 ? 'bad' : 'warn') + '">' + (dC < 0 ? 'Caducado' : 'Caduca en ' + dC + ' días') + '</span>' : '') + '</div></div></div>' +
    '<div class="card"><div class="row between"><h2>' + icon('clock', 's') + ' Horas</h2><a class="link small" href="#/horario">Control horario</a></div><div class="dpn">' +
    '<div><b>' + String(H.semana).replace('.', ',') + ' h</b><span>esta semana' + (cont ? ' / ' + cont + ' h' : '') + '</span></div><div><b>' + String(H.mes).replace('.', ',') + ' h</b><span>este mes · ' + H.diasMes + ' días</span></div><div><b>' + String(H.mesAnterior).replace('.', ',') + ' h</b><span>mes anterior</span></div><div><b>' + (cont ? Math.round(100 * H.semana / cont) + ' %' : '—') + '</b><span>de su jornada</span></div></div>' +
    (cont ? '<div class="hbar"><i style="width:' + Math.min(100, Math.round(100 * H.semana / cont)) + '%"></i></div>' : '') + '</div>' +
    '<div class="card"><div class="row between"><h2>' + icon('tasks2', 's') + ' Tareas</h2><button class="btn sm green" id="tknew">' + icon('plus', 's') + 'Asignar</button></div><div class="list">' + (pend.length ? pend.map(tRow).join('') : '<p class="small muted" style="padding:8px 0">Sin tareas pendientes.</p>') + (hechas.length ? '<details style="margin-top:6px"><summary class="small muted" style="cursor:pointer">Hechas esta semana · ' + hechas.length + '</summary>' + hechas.map(tRow).join('') + '</details>' : '') + '</div></div>' +
    (u.rol !== 'cliente' ? '<div class="card"><h2>' + icon('shield', 's') + ' Qué puede ver y hacer</h2><p class="small" style="margin:6px 0 0">' + (u.rol === 'admin' ? 'Todo: es de dirección.' : 'Ve <b>Inicio, Servicios, Incidencias, Almacén, su jornada y sus documentos</b>, solo de los clientes que le asignes. <b>Nunca</b> ve facturas, contabilidad, precios, el panel ni los datos de la empresa.') + '</p>' +
      (u.rol !== 'admin' ? '<label class="small" style="display:flex;gap:10px;align-items:flex-start;margin-top:12px"><input type="checkbox" id="pcor"' + (F.perm.corregir ? ' checked' : '') + '><span><b>Puede corregir datos de los servicios</b> (matrícula o notas que haya puesto mal), aunque no esté fichado en ese servicio. Cada corrección queda registrada con el motivo.</span></label>' : '') + '</div>' : '') +
    '<details class="card" id="pdocs"><summary style="cursor:pointer"><b>' + icon('idcard', 's') + ' Documentos</b> <span class="small muted">· contratos, nóminas, carné y DNI</span></summary><div id="pdocb"><p class="small muted">Abriendo su carpeta…</p></div></details>';
  return { title: u.nombre, back: true, html: html, mount: el => {
    $('#ped', el).onclick = () => personaEdit(u, F);
    $('#tknew', el).onclick = () => tareaSheet({ para: u.id });
    $$('[data-tk]', el).forEach(x => x.onclick = () => tareaSheet(F.tareas.find(t => t.id === x.dataset.tk)));
    const pc = $('#pcor', el); if (pc) pc.onchange = async () => { if (await command(async () => { S.pf = await api('userExtra', { id: u.id, perm: { corregir: pc.checked } }); }, 'Permiso guardado')) render(); };
    const dd = $('#pdocs', el); if (dd) dd.ontoggle = () => { if (dd.open) eqDocs(u); };
  } };
};
function personaEdit(u, F) {
  sheet('Datos de ' + u.nombre, '<label class="f" style="margin-top:0">Papel en la empresa</label><div class="chips" id="per">' + EQR.map(x => '<button type="button" data-er="' + x + '" class="' + (F.eqRol === x ? 'on' : '') + '">' + x + '</button>').join('') + '</div>' +
    '<div class="two"><div><label class="f">Teléfono</label><input class="in" id="pt" type="tel" value="' + esc(F.telefono) + '"></div><div><label class="f">Correo</label><input class="in" id="pm" type="email" value="' + esc(F.email) + '"></div></div>' +
    '<label class="f">Caducidad del carné de conducir</label><input class="in" type="date" id="pcar" value="' + esc(F.carnet) + '"><p class="tiny muted">Por si coge el vehículo de empresa y hay que identificar al conductor.</p>' +
    '<div class="actions"><button class="btn ghost" id="pacc">PIN, horas y acceso</button><button class="btn" id="psv">Guardar</button></div>', (sh, close) => {
      let er = F.eqRol; $$('[data-er]', sh).forEach(b => b.onclick = () => { er = b.dataset.er; $$('[data-er]', sh).forEach(x => x.classList.toggle('on', x === b)); });
      $('#pacc', sh).onclick = () => { close(); editUser(u); };
      $('#psv', sh).onclick = async () => { if (await command(async () => { S.pf = await api('userExtra', { id: u.id, eqRol: er, telefono: $('#pt', sh).value, email: $('#pm', sh).value, carnet: $('#pcar', sh).value }); Object.assign(u, { telefono: S.pf.telefono, email: S.pf.email, eqRol: S.pf.eqRol }); }, 'Guardado')) { close(); render(); } };
    });
}
async function eqDocs(u) {
  const box = $('#pdocb'); if (!box) return;
  let x; try { x = await api('equipoDocs', { id: u.id }, 90000); } catch (e) { box.innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; return; }
  box.innerHTML = '<a class="btn ghost wide" target="_blank" rel="noopener" href="' + esc(x.url) + '" style="margin-top:8px">' + icon('folder') + 'Abrir su carpeta en Drive</a>' + x.carpetas.map((f, i) => '<div style="margin-top:12px"><div class="row between"><b class="small">' + esc(f.nombre) + ' · ' + f.archivos.length + '</b><label class="btn sm ghost" style="margin:0">' + icon('upload', 's') + 'Subir<input type="file" data-eu="' + i + '" style="display:none" multiple></label></div>' + (f.archivos.length ? f.archivos.slice(0, 8).map(a => '<a class="li" target="_blank" rel="noopener" href="' + esc(a.url) + '" style="display:flex;text-decoration:none;color:inherit"><span class="grow ellipsis">' + esc(a.nombre) + '</span><span class="tiny muted">' + esc(fDate(a.fecha)) + '</span></a>').join('') : '<p class="tiny muted" style="margin:4px 0 0">Vacía.</p>') + '</div>').join('') + '<p class="tiny muted" style="margin-top:10px">' + esc(u.nombre.split(' ')[0]) + ' ve sus contratos, nóminas y carné desde «Mis documentos» (solo lectura).</p>';
  $$('[data-eu]', box).forEach(inp => inp.onchange = async () => { const fol = x.carpetas[Number(inp.dataset.eu)].nombre; for (const f of Array.from(inp.files || [])) { if (f.size > 10 * 1024 * 1024) { toast(f.name + ': máximo 10 MB.', true); continue; } toast('Subiendo ' + f.name + '…'); try { await api('equipoSubir', { id: u.id, carpeta: fol, nombre: f.name, data: await fileToData(f) }, 120000); } catch (e) { toast(e.message, true); } } toast('Guardado en «' + fol + '»'); eqDocs(u); });
}
/* ---------- Tareas ---------- */
function tareaSheet(t) {
  t = t || {}; const nuevo = !t.id, team = S.data.users.filter(u => !u.baja && u.rol !== 'cliente');
  const svs = D.services().filter(s => !s.cerrado).slice(-30);
  sheet(nuevo ? 'Asignar tarea' : 'Tarea', '<label class="f" style="margin-top:0">Para</label><select class="in" id="tp">' + team.map(u => '<option value="' + esc(u.id) + '"' + (u.id === t.para ? ' selected' : '') + '>' + esc(u.nombre) + '</option>').join('') + '</select>' +
    '<label class="f">Qué tiene que hacer</label><input class="in" id="tt" value="' + esc(t.titulo || '') + '" placeholder="Limpiar la camper de Ana">' +
    '<div class="two"><div><label class="f">Tipo</label><select class="in" id="tty">' + ['Limpieza', 'Llamada', 'Recado', 'Otra'].map(x => '<option' + (x === (t.tipo || 'Limpieza') ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div><div><label class="f">Para el día</label><input class="in" type="date" id="tf" value="' + esc(t.fecha || '') + '"></div></div>' +
    (svs.length ? '<label class="f">Servicio (opcional)</label><select class="in" id="ts"><option value="">—</option>' + svs.map(s => '<option value="' + esc(s.id) + '"' + (s.id === t.servicio ? ' selected' : '') + '>' + esc([s.matricula || s.chasis, s.vehiculo, (D.client(s.cliente) || {}).nombre].filter(Boolean).join(' · ')) + '</option>').join('') + '</select>' : '') +
    '<label class="f">Detalles</label><textarea class="in" id="td" rows="3">' + esc(t.detalle || '') + '</textarea>' +
    '<div class="actions">' + (!nuevo ? '<button class="btn danger ghost" id="tdl">' + icon('trash', 's') + '</button><button class="btn ghost" id="tok">' + (t.estado === 'Hecha' ? 'Reabrir' : '✓ Hecha') + '</button>' : '') + '<button class="btn" id="tsv">' + (nuevo ? 'Asignar' : 'Guardar') + '</button></div><p class="tiny muted">Le llega un correo y la ve en su Inicio.</p>', (sh, close) => {
      const body = st => ({ id: t.id, para: $('#tp', sh).value, titulo: $('#tt', sh).value, tipo: $('#tty', sh).value, fecha: $('#tf', sh).value, servicio: ($('#ts', sh) || {}).value || '', detalle: $('#td', sh).value, estado: st || t.estado });
      const done = async () => { S.pf = S.pf && (await api('equipoFicha', { id: S.pf.id })); S.tk = null; close(); render(); };
      $('#tsv', sh).onclick = async () => { if (await command(() => api('tareaSave', { t: body() }), nuevo ? 'Tarea asignada' : 'Guardada')) done(); };
      const ok = $('#tok', sh); if (ok) ok.onclick = async () => { if (await command(() => api('tareaSave', { t: body(t.estado === 'Hecha' ? 'Pendiente' : 'Hecha') }), 'Hecho')) done(); };
      const dl = $('#tdl', sh); if (dl) dl.onclick = async () => { if (await command(() => api('tareaSave', { t: { id: t.id }, borrar: true }), 'Borrada')) done(); };
    });
}
/* Mis tareas en el Inicio (equipo y dirección) */
const _ini15 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  const v = _ini15(r);
  if (!v || !v.html || !SRV415() || isClient()) return v;
  v.html = '<div id="mytk">' + (S.tk ? tkHtml(S.tk) : '') + '</div>' + v.html;
  const m = v.mount; v.mount = el => { if (m) m(el); tkLoad(); };
  return v;
};
async function tkLoad() { try { S.tk = await api('tareasList', {}); } catch (e) { return; } const b = $('#mytk'); if (b) { b.innerHTML = tkHtml(S.tk); tkBind(b); } }
function tkHtml(L) {
  const p = L.filter(t => t.estado !== 'Hecha'); if (!p.length) return '';
  return '<div class="card tkcard"><div class="row between"><h2>' + icon('tasks2', 's') + ' Mis tareas</h2><span class="chip warn">' + p.length + '</span></div><div class="list">' + p.map(t => '<div class="li"><button class="tkc" data-tkd="' + esc(t.id) + '" aria-label="Marcar como hecha"></button><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(t.titulo) + '</b><div class="small muted">' + esc([t.tipo, t.fecha ? C.d(t.fecha) : '', t.porNombre ? 'de ' + t.porNombre : ''].filter(Boolean).join(' · ')) + (t.detalle ? '<br>' + esc(t.detalle) : '') + '</div></div>' + (t.servicio ? '<a class="btn sm ghost" href="#/servicio/' + esc(t.servicio) + '">Ver</a>' : '') + '</div>').join('') + '</div></div>';
}
function tkBind(b) { $$('[data-tkd]', b).forEach(x => x.onclick = async () => { x.classList.add('on'); try { await api('tareaSave', { t: { id: x.dataset.tkd, estado: 'Hecha' } }); toast('¡Hecha!'); tkLoad(); } catch (e) { x.classList.remove('on'); toast(e.message, true); } }); }
/* Mis documentos (cada persona, solo lectura) */
VIEWS.misdocs = function () {
  const box = '<div id="mdb"><div class="card empty">Cargando tus documentos…</div></div>';
  return { title: 'Mis documentos', back: true, html: box, mount: async () => {
    let L; try { L = await api('misDocs', {}, 90000); } catch (e) { $('#mdb').innerHTML = empty('alert', 'No disponible', e.message); return; }
    $('#mdb').innerHTML = L.map(c => '<div class="card"><h2>' + esc(c.nombre) + '</h2>' + (c.archivos.length ? '<div class="list">' + c.archivos.map(a => '<div class="li"><span class="grow ellipsis">' + esc(a.nombre) + '</span><span class="tiny muted">' + esc(fDate(a.fecha)) + '</span><button class="btn sm ghost" data-md="' + esc(a.id) + '">' + icon('download', 's') + '</button></div>').join('') + '</div>' : '<p class="small muted" style="margin:4px 0 0">Nada todavía.</p>') + '</div>').join('') + '<p class="tiny muted">Los sube dirección. Si falta algo, pídeselo.</p>';
    $$('[data-md]').forEach(b => b.onclick = async () => { b.disabled = true; try { const x = await api('misDocGet', { id: b.dataset.md }, 90000); const a = document.createElement('a'); a.href = x.data; a.download = x.name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { toast(e.message, true); } b.disabled = false; });
  } };
};

/* ---------- Clientes: pestañas ---------- */
const _cli15 = VIEWS.clientes;
VIEWS.clientes = function (r) {
  if (!SRV415() || !S.crm) return _cli15(r);
  const tab = S.ui.clTab || 'part';
  ['part', 'emp', 'col'].forEach(k => { S.ui['cl_' + k] = k === tab; });
  const v = _cli15(r); if (!v || !v.html) return v;
  const isCol = c => c.colab && c.colab.activo;
  const cs = S.crm.clientes.filter(c => c.activo && matchCli(c, S.ui.clQ));
  const pros = C.activos().filter(c => !S.ui.clQ || norm([c.nombre, c.telefono, c.email].join(' ')).indexOf(norm(S.ui.clQ)) >= 0);
  const inac = cs.filter(c => c.ultimo && (Date.now() - Date.parse(String(c.ultimo).slice(0, 10) + 'T12:00:00Z')) / 864e5 > 180).sort((a, b) => String(a.ultimo).localeCompare(String(b.ultimo)));
  const pendE = ((S.dpx && S.dpx.cuentas) || []).filter(c => c.enlazar);
  const T = [['part', 'Particulares', cs.filter(c => c.tipo !== 'empresa' && !(isCol(c) && c.colab.solo)).length], ['emp', 'Empresas', cs.filter(c => c.tipo === 'empresa').length + pendE.length], ['col', 'Colaboradores', cs.filter(isCol).length], ['pros', 'Prospectos', pros.length], ['inac', 'Inactivos', inac.length]];
  let extra = '';
  if (tab === 'pros') extra = '<div class="card list" style="padding:2px 14px;margin-top:10px">' + (pros.length ? pros.slice(0, 120).map(c => rowLink('contacto/' + c.id, esc(c.nombre), esc([c.tipo, c.fase, c.proxAccion ? c.proxAccion + (c.proxFecha ? ' · ' + C.dShort(c.proxFecha) : '') : ''].filter(Boolean).join(' · ')), faseChip(c.fase))).join('') : '<p class="small muted" style="padding:12px 0">Nadie.</p>') + '</div><a class="btn ghost wide" href="#/comercial" style="margin-top:10px">Abrir Comercial</a>';
  if (tab === 'inac') extra = '<p class="small muted" style="margin:10px 2px 0">Clientes que llevan más de 6 meses sin venir. Un mensaje a tiempo los recupera.</p><div class="card list" style="padding:2px 14px;margin-top:8px">' + (inac.length ? inac.map(c => { const d = Math.round((Date.now() - Date.parse(String(c.ultimo).slice(0, 10) + 'T12:00:00Z')) / 864e5), wa = waNum(c.telefono); return '<div class="li"><a class="grow" href="#/ficha/' + esc(c.id) + '" style="text-decoration:none;color:inherit;min-width:0"><b class="ellipsis" style="display:block">' + esc(c.nombre) + '</b><span class="small muted">Último servicio ' + esc(C.dShort(c.ultimo)) + ' · hace ' + Math.round(d / 30) + ' meses</span></a>' + (c.telefono ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Hola ' + String(c.contacto || c.nombre).split(' ')[0] + ', soy Enrique de Efecto Mariposa 🦋 Hace tiempo que no dejamos tu vehículo como nuevo. ¿Te reservo un hueco este mes? Esta semana tengo días libres.') + '">' + icon('whatsapp', 's') + 'Recuperar</a>' : '') + '</div>'; }).join('') : '<p class="small muted" style="padding:12px 0">Ninguno: ¡todos vuelven! 👏</p>') + '</div>';
  const pendHtml = tab === 'emp' && pendE.length ? '<div class="banner warn" style="display:block;margin-top:10px"><b>' + pendE.length + ' empresa' + (pendE.length > 1 ? 's se han' : ' se ha') + ' dado de alta en el área</b><p class="small" style="margin:4px 0 0">Ya pueden pedir y reservar. Si es una flota que ya trabaja con vosotros, enlázala para que vea sus vehículos, fotos y albaranes.</p>' + pendE.map(a => '<div class="row" style="gap:8px;margin-top:8px;border-top:1px solid rgba(0,0,0,.08);padding-top:8px"><div class="grow"><b>' + esc(a.empresaNombre || a.nombre) + '</b><div class="small">' + esc([a.cif, a.nombre, a.telefono, a.email].filter(Boolean).join(' · ')) + '</div></div><button class="btn sm" data-enl="' + esc(a.id) + '">Enlazar</button></div>').join('') + '</div>' : '';
  v.html = '<div class="cltabs"><div class="chips cltb">' + T.map(t => '<button type="button" data-clt="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + ' · ' + t[2] + '</button>').join('') + '</div></div><div class="clwrap" data-tab="' + tab + '">' + (pendHtml + v.html.replace('<div class="kpis k4" style="margin-top:10px">', '<div class="kpis k4 clk" style="margin-top:10px">')) + extra + '</div>';
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    $$('[data-clt]', el).forEach(b => b.onclick = () => { S.ui.clTab = b.dataset.clt; render(); });
    $$('[data-enl]', el).forEach(b => b.onclick = () => enlazarSheet(pendE.find(a => a.id === b.dataset.enl)));
    if (tab === 'emp' && !S.dpx) api('dirPanel', {}, 90000).then(x => { S.dpx = x; if (x.cuentas.some(c => c.enlazar)) render(); }).catch(() => {});
  };
  return v;
};
function enlazarSheet(a) {
  const emps = S.crm.clientes.filter(c => c.activo && c.tipo === 'empresa').sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  sheet('Enlazar ' + (a.empresaNombre || a.nombre), '<p class="small" style="margin-top:0">' + esc([a.nombre, a.telefono, a.email].filter(Boolean).join(' · ')) + '</p><label class="f">¿Es una de vuestras empresas?</label><select class="in" id="eel"><option value="">No: crear empresa nueva «' + esc(a.empresaNombre || a.nombre) + '»</option>' + emps.map(c => '<option value="' + esc(c.id) + '">' + esc(c.nombre) + '</option>').join('') + '</select><p class="tiny muted">Tendrá acceso de responsable: vehículos, fotos, incidencias, albaranes y facturas de esa empresa. Le llega un correo.</p><div class="actions"><button class="btn ghost" id="enr">Dejar sin enlazar</button><button class="btn" id="enok">Enlazar</button></div>', (sh, close) => {
    $('#enok', sh).onclick = async () => { if (await command(async () => { await api('cuentaEnlazar', { id: a.id, cliente: $('#eel', sh).value }); S.dpx = await api('dirPanel', {}, 90000); await loadCrm(true); }, 'Empresa enlazada')) { close(); render(); } };
    $('#enr', sh).onclick = async () => { if (await command(async () => { await api('cuentaEnlazar', { id: a.id, rechazar: true }); S.dpx = await api('dirPanel', {}, 90000); }, 'Hecho')) { close(); render(); } };
  });
}

/* ---------- Marketing y redes (visual) ---------- */
VIEWS.marketing = function () {
  if (!isAdmin()) return VIEWS.inicio();
  if (!SRV415()) return { title: 'Marketing y redes', back: true, html: '<div class="banner warn">' + icon('alert') + '<span>Pega el servidor nuevo (v4.15) en Apps Script.</span></div>' };
  const M = S.mkt, ST = S.mks, tab = S.ui.mkt2 || 'resumen';
  if (!M || !ST) { Promise.all([api('mktList', {}, 90000), api('mktStats', {}, 90000)]).then(x => { S.mkt = x[0]; S.mks = x[1]; if (route().name === 'marketing') render(); }).catch(e => toast(e.message, true)); return { title: 'Marketing y redes', back: true, html: '<div class="card empty">Cargando…</div>' }; }
  const hoy = madridDay(), mes = hoy.slice(0, 7), wk = weekStart(hoy);
  const pub = M.pubs.filter(p => p.estado === 'Publicada'), semana = pub.filter(p => p.fecha >= wk).length, enMes = pub.filter(p => p.fecha.slice(0, 7) === mes).length;
  const sols = ST.procedencia.reduce((t, p) => t + p.solicitudes, 0), contr = ST.procedencia.reduce((t, p) => t + p.contratadas, 0);
  const T = [['resumen', 'chart', 'Resumen'], ['fotos', 'image', 'Fotos de servicios'], ['plan', 'calendar', 'Publicaciones'], ['redes', 'mega', 'Redes y ofertas']];
  const bars = (L, val, lab, max, cls) => { const mx = max || Math.max(1, ...L.map(val)); return L.map(x => '<div class="hb"><span class="hl">' + lab(x) + '</span><div class="ht"><i class="' + (cls || '') + '" style="width:' + Math.round(100 * val(x) / mx) + '%"></i></div><b>' + val(x) + '</b></div>').join(''); };
  let body = '';
  if (tab === 'resumen') {
    const mxS = Math.max(ST.objetivo + 1, ...ST.semanas.map(s => s.n)), R = ST.revision;
    body = '<div class="kpis k4"><div class="kpi ' + (semana < ST.objetivo ? 'alert' : '') + '"><small>Esta semana</small><b>' + semana + ' / ' + ST.objetivo + '</b><small class="tiny muted">publicaciones</small></div><div class="kpi"><small>Este mes</small><b>' + enMes + '</b><small class="tiny muted">publicadas</small></div><div class="kpi"><small>Solicitudes 90 días</small><b>' + sols + '</b><small class="tiny muted">' + (sols ? Math.round(100 * contr / sols) + ' % contratan' : '—') + '</small></div><div class="kpi"><small>Reciben ofertas</small><b>' + ST.suscritos + '</b><small class="tiny muted">de ' + ST.cuentas + ' cuentas</small></div></div>' +
      '<div class="card mrev"><div class="row between"><h2>' + icon('spark', 's') + ' Revisión de tu marketing</h2><button class="btn sm green" id="mrv">' + (R ? 'Revisar de nuevo' : 'Revisar ahora') + '</button></div>' +
      (R ? '<div class="mrh"><span class="mrn" style="--p:' + (R.nota * 10) + '"><b>' + R.nota + '</b><small>/10</small></span><div><b>' + esc(R.titular) + '</b><div class="tiny muted">' + esc(fDate(R.fecha, true)) + '</div></div></div><div class="mrg">' + (R.bien.length ? '<div><h3>Va bien</h3><ul>' + R.bien.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') + (R.mejorar.length ? '<div><h3>A mejorar</h3><ul>' + R.mejorar.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') + '</div>' + (R.acciones.length ? '<h3>Qué hacer estas 2 semanas</h3><ol class="small">' + R.acciones.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' : '') : '<p class="small muted" style="margin:6px 0 0">Pulsa el botón cuando quieras: miro publicaciones, de dónde vienen las solicitudes y las ofertas, y te digo qué funciona y qué hacer.</p>') + '</div>' +
      '<div class="grid2"><div class="card"><h2>Publicaciones por semana</h2><div class="vbars">' + ST.semanas.map(s => '<div class="vb"><div class="vt"><i style="height:' + Math.round(100 * s.n / mxS) + '%" class="' + (s.n >= ST.objetivo ? 'ok' : '') + '"></i><em style="bottom:' + Math.round(100 * ST.objetivo / mxS) + '%"></em></div><b>' + s.n + '</b><small>' + esc(C.dShort(s.desde)) + '</small></div>').join('') + '</div><p class="tiny muted">La línea es tu objetivo (' + ST.objetivo + ' por semana).</p></div>' +
      '<div class="card"><h2>De dónde vienen los clientes</h2><p class="tiny muted" style="margin:0 0 6px">Solicitudes de los últimos 90 días · en verde, las contratadas</p>' + (ST.procedencia.length ? ST.procedencia.slice(0, 7).map(p => '<div class="hb"><span class="hl">' + esc(p.canal) + '</span><div class="ht"><i style="width:' + Math.round(100 * p.solicitudes / Math.max(1, ST.procedencia[0].solicitudes)) + '%"></i><i class="ok" style="width:' + Math.round(100 * p.contratadas / Math.max(1, ST.procedencia[0].solicitudes)) + '%;margin-top:-10px"></i></div><b>' + p.contratadas + '/' + p.solicitudes + '</b></div>').join('') : '<p class="small muted">Aún no hay solicitudes.</p>') + '</div></div>' +
      '<div class="grid2"><div class="card"><h2>Por red (90 días)</h2>' + (Object.keys(ST.redes).length ? bars(Object.keys(ST.redes).map(k => ({ k: k, n: ST.redes[k] })), x => x.n, x => esc(x.k)) : '<p class="small muted">Apunta tus publicaciones en «Publicaciones» para verlas aquí.</p>') + '</div>' +
      '<div class="card"><h2>Últimas ofertas</h2>' + (ST.ofertas.length ? ST.ofertas.map(o => '<div class="li"><div class="grow"><b>' + esc(o.titulo) + '</b><div class="small muted">' + (o.pct ? '−' + o.pct + ' % · ' : '') + (o.enviada ? 'enviada a ' + o.n + ' personas' : 'sin enviar') + '</div></div><span class="chip ' + (o.activa ? 'ok' : '') + '">' + (o.activa ? 'Activa' : 'Cerrada') + '</span></div>').join('') : '<p class="small muted">Aún no hay ofertas.</p>') + '<a class="btn sm ghost" href="#/monedero" style="margin-top:8px">Crear oferta</a></div></div>';
  } else if (tab === 'fotos') {
    body = '<div class="note small">Elige las fotos de antes y después que estén bien y guárdalas en la carpeta <b>Marketing › Antes y después</b> de tu Drive: desde ahí hacemos el montaje para Instagram y TikTok. Las que no te gusten, descártalas y no vuelven a salir.</div>' + (S.mkFold ? '<a class="btn ghost wide" target="_blank" rel="noopener" href="' + esc(S.mkFold) + '" style="margin-top:10px">' + icon('folder') + 'Abrir la carpeta de Marketing</a>' : '') +
      (M.ideas.length ? '<div class="cols" style="margin-top:12px">' + M.ideas.map(i => '<div class="card mki" data-mi="' + esc(i.id) + '"><div class="photos mksel" style="grid-template-columns:1fr 1fr">' + i.antes.concat(i.despues).slice(0, 6).map(f => '<label class="mkph">' + photoTile(f) + '<input type="checkbox" data-mf="' + esc(f.id) + '" checked><span class="mkck">✓</span></label>').join('') + '</div><b style="display:block;margin-top:8px">' + esc(i.vehiculo || 'Vehículo') + '</b><div class="small muted">' + esc(i.tipo) + ' · ' + esc(C.d(i.fecha)) + (i.empresa ? ' · ' + esc(i.empresa) : '') + '</div><div class="row" style="gap:6px;margin-top:8px"><button class="btn sm green grow" data-mg="' + esc(i.id) + '">' + icon('folder', 's') + 'Guardar en Marketing</button><button class="btn sm ghost" data-md2="' + esc(i.id) + '">Descartar</button></div></div>').join('') + '</div>' : empty('image', 'No hay fotos nuevas', 'Cuando el equipo haga fotos «Antes» y «Después» en un servicio, aparecerán aquí durante 45 días.'));
  } else if (tab === 'plan') {
    const prog = M.pubs.filter(p => p.estado === 'Programada').sort((a, b) => a.fecha.localeCompare(b.fecha));
    const G = [['Programadas', prog], ['Borradores', M.pubs.filter(p => p.estado === 'Idea')], ['Publicadas', pub.slice(0, 30)]];
    const RED = { Instagram: '📸', Facebook: '👍', TikTok: '🎵', Google: '📍', WhatsApp: '💬', Otra: '✳️' };
    body = '<button class="btn ghost wide" id="mknew2">' + icon('plus') + 'Apuntar publicación</button>' + G.map(g => '<div class="sec"><h2>' + g[0] + '</h2><span class="small muted">' + g[1].length + '</span></div>' + (g[1].length ? '<div class="card"><div class="list">' + g[1].map(p => '<div class="li" data-mkp="' + esc(p.id) + '" style="cursor:pointer"><span style="font-size:20px">' + (RED[p.red] || '✳️') + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(String(p.texto).split('\n')[0] || '(sin texto)') + '</b><div class="small muted">' + esc(p.red) + ' · ' + esc(C.d(p.fecha)) + '</div></div>' + icon('chev', 's') + '</div>').join('') + '</div></div>' : '<p class="small muted" style="margin:0 2px">Nada aquí.</p>')).join('');
  } else {
    const Lk = LS.get('mktLinks', { Instagram: 'https://www.instagram.com/', TikTok: 'https://www.tiktok.com/', Metricool: 'https://app.metricool.com/', 'Google Business': 'https://business.google.com/' });
    body = '<div class="card"><h2>Tus redes</h2><div class="list">' + Object.keys(Lk).map(k => '<a class="li" target="_blank" rel="noopener" href="' + esc(Lk[k]) + '" style="display:flex;gap:8px;text-decoration:none;color:inherit"><b class="grow">' + esc(k) + '</b>' + icon('chev', 's') + '</a>').join('') + '</div></div>' +
      '<div class="card"><h2>Objetivo semanal</h2><div class="row" style="gap:8px"><input class="in num" id="mkobj" type="number" min="1" max="14" value="' + ST.objetivo + '" style="max-width:90px"><button class="btn sm" id="mkobs">Guardar</button></div></div>' +
      '<a class="card plink" href="#/monedero">' + icon('gift') + '<div class="grow"><b>Bonos y ofertas</b><div class="small muted">Crear y enviar ofertas a los ' + ST.suscritos + ' clientes que las aceptan</div></div>' + icon('chev', 's') + '</a>';
  }
  const html = '<div class="iatabs">' + T.map(t => '<button data-mk2="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + icon(t[1], 's') + t[2] + '</button>').join('') + '</div><div style="margin-top:12px">' + body + '</div>';
  return { title: 'Marketing y redes', back: true, html: html, mount: el => {
    loadThumbs(el);
    const reload = async () => { S.mkt = await api('mktList', {}, 90000); S.mks = await api('mktStats', {}, 90000); };
    $$('[data-mk2]', el).forEach(b => b.onclick = () => { S.ui.mkt2 = b.dataset.mk2; render(); });
    const rv = $('#mrv', el); if (rv) rv.onclick = async () => { rv.disabled = true; rv.textContent = 'Revisando…'; try { const x = await api('mktRevision', {}, 120000); S.mks.revision = x; render(); } catch (e) { toast(e.message, true); rv.disabled = false; rv.textContent = 'Revisar ahora'; } };
    $$('[data-mg]', el).forEach(b => b.onclick = async () => { const card = b.closest('[data-mi]'); const ids = $$('[data-mf]', card).filter(i => i.checked).map(i => i.dataset.mf); if (!ids.length) return toast('Marca al menos una foto.', true); b.disabled = true; b.textContent = 'Guardando…'; try { const x = await api('mktIdea', { servicio: b.dataset.mg, accion: 'guardar', ids: ids }, 120000); S.mkFold = x.carpeta; toast(x.n + ' fotos guardadas en Marketing'); await reload(); render(); } catch (e) { toast(e.message, true); b.disabled = false; } });
    $$('[data-md2]', el).forEach(b => b.onclick = async () => { if (await command(async () => { await api('mktIdea', { servicio: b.dataset.md2, accion: 'descartar' }); await reload(); }, 'Descartada')) render(); });
    const nb = $('#mknew2', el); if (nb) nb.onclick = () => pubSheet({});
    $$('[data-mkp]', el).forEach(b => b.onclick = () => pubSheet(M.pubs.find(p => p.id === b.dataset.mkp)));
    const ob = $('#mkobs', el); if (ob) ob.onclick = async () => { if (await command(async () => { await api('mktSave', { objetivo: $('#mkobj', el).value }); await reload(); }, 'Objetivo guardado')) render(); };
  } };
};

/* ---------- Agenda: calendario + pendientes al lado ---------- */
const _ag15 = VIEWS.agenda;
VIEWS.agenda = function (r) {
  const v = _ag15(r);
  if (!v || !v.html || !isAdmin() || !SRV415()) return v;
  v.html = '<div class="agwrap"><div class="agmain">' + v.html + '</div><aside class="agside"><div class="card"><div class="row between"><h2>' + icon('tasks2', 's') + ' Pendientes</h2><span class="chip" id="agn">…</span></div><p class="tiny muted" style="margin:2px 0 6px">Llamadas, correos, seguimientos y tareas. Lo presencial va al calendario.</p><div id="agp2"><p class="small muted">Cargando…</p></div></div></aside></div>';
  const m = v.mount;
  v.mount = async el => { if (S.agp) agDraw(S.agp); agPend(); if (m) await m(el); };
  return v;
};
async function agPend() {
  let x; try { x = await api('agendaPendientes', {}, 60000); } catch (e) { const b = $('#agp2'); if (b) b.innerHTML = '<p class="small muted">' + esc(e.message) + '</p>'; return; }
  S.agp = x; agDraw(x);
}
function agDraw(x) {
  const b = $('#agp2'), n = $('#agn'); if (!b) return;
  const hoy = x.hoy, G = [['Atrasado', i => i.fecha && i.fecha < hoy, 'bad'], ['Hoy', i => i.fecha === hoy, 'warn'], ['Próximos días', i => i.fecha > hoy, ''], ['Sin fecha', i => !i.fecha, '']];
  if (n) n.textContent = x.items.filter(i => !i.fecha || i.fecha <= hoy).length;
  const ic = k => k === 'tarea' ? 'tasks2' : k === 'cliente' ? 'building' : 'target';
  b.innerHTML = x.items.length ? G.map(g => { const L = x.items.filter(g[1]); return L.length ? '<div class="agg"><b class="small ' + g[2] + '">' + g[0] + ' · ' + L.length + '</b>' + L.slice(0, 40).map(i => { const wa = waNum(i.tel); return '<div class="agi" data-pk="' + i.kind + '" data-pi="' + esc(i.id) + '"><span class="ic">' + icon(ic(i.kind), 's') + '</span><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(i.nombre) + '</b><span class="small muted">' + esc(i.accion) + (i.fecha && g[0] !== 'Hoy' ? ' · ' + esc(C.dShort(i.fecha)) : '') + '</span></div>' + (i.tel ? '<a class="ib" href="tel:' + esc(telLlama(i.tel)) + '" aria-label="Llamar">' + icon('phone', 's') + '</a><a class="ib" target="_blank" rel="noopener" href="https://wa.me/' + wa + '" aria-label="WhatsApp">' + icon('whatsapp', 's') + '</a>' : '') + '</div>'; }).join('') + '</div>' : ''; }).join('') : '<p class="small muted">Nada pendiente. 👌</p>';
  $$('[data-pi]', b).forEach(e => e.onclick = ev => { if (ev.target.closest('a')) return; const k = e.dataset.pk, id = e.dataset.pi; if (k === 'contacto') go('contacto/' + id); else if (k === 'cliente') go('ficha/' + id); else api('tareasList', { todas: true }).then(L => tareaSheet(L.find(t => t.id === id) || { id: id })); });
}

/* ---------- Asistente de dirección flotante (en cualquier página) ---------- */
const DIRSUG = { contabilidad: ['¿Está bien la contabilidad de este mes?', '¿Qué gastos no tienen justificante?'], facturas: ['¿Qué facturas tengo sin cobrar?', '¿Cuánto llevo facturado este mes?'], panel: ['¿Cómo va el mes?', '¿Qué es lo más urgente hoy?'], equipo: ['¿Cómo va el equipo esta semana?', '¿Quién tiene tareas pendientes?'], marketing: ['¿Qué publico esta semana?', '¿De dónde me vienen los clientes?'], servicios: ['¿Qué servicios están en curso?', '¿Hay incidencias abiertas?'], almacen: ['¿Qué producto tengo que comprar?'], comercial: ['¿A quién llamo hoy?', '¿Qué presupuestos están sin respuesta?'], agenda: ['¿Qué tengo esta semana?'] };
function dirFab() {
  if (!S.token || isClient() || (!isAdmin() && !(typeof SRV420 === 'function' && SRV420())) || !SRV415() || document.getElementById('dirfab')) return;
  document.body.insertAdjacentHTML('beforeend', '<button id="dirfab" aria-label="Asistente de dirección">' + icon('spark') + '</button><div id="dirpan" hidden><div class="dph"><span class="ic">' + icon('spark') + '</span><div class="grow"><b>Aurora</b><small id="dpctx"></small></div><button class="ib" id="dpx" aria-label="Cerrar">' + icon('x') + '</button></div><div class="dpb" id="dpb"></div><div id="dpfs" class="dpfs"></div><div class="dpi"><button class="ib dpb2" id="dpmic" aria-label="Hablar" type="button">' + icon('mic') + '</button><label class="ib dpb2" id="dpcam" aria-label="Foto">' + icon('camera') + '<input type="file" accept="image/*" id="dpfile" hidden></label><input class="in" id="dpt" placeholder="Pregúntame o pídeme algo…" autocomplete="off" enterkeyhint="send"><button class="btn" id="dps" aria-label="Enviar">' + icon('send') + '</button></div></div>');
  const pan = $('#dirpan');
  $('#dirfab').onclick = () => { pan.hidden = !pan.hidden; if (!pan.hidden) { dirDraw(); setTimeout(() => $('#dpt').focus(), 50); } };
  $('#dpx').onclick = () => { pan.hidden = true; };
  const send = () => { const t = $('#dpt'); const q = t.value; t.value = ''; dirSend2(q); };
  $('#dps').onclick = send; $('#dpt').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
}
function dirDraw() {
  const X = DIRX(), b = $('#dpb'); if (!b) return;
  const pg = route().name, md2 = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  $('#dpctx').textContent = 'Estás en: ' + (pg === 'inicio' ? 'Inicio' : pg.charAt(0).toUpperCase() + pg.slice(1));
  const sug = isCom() ? ['¿A quién llamo hoy?', '¿Qué citas tengo que confirmar?', '¿Cómo voy con mis objetivos?', 'Prepárame una llamada a una empresa'] : !isAdmin() ? ['¿Qué tengo hoy?', '¿Cómo empiezo un servicio?', '¿Cómo apunto una incidencia?', '¿Cómo ficho?'] : (DIRSUG[pg] || ['¿Qué plan tenemos hoy?', '¿A quién llamo esta semana?', '¿Dónde aprieto esta semana?']);
  b.innerHTML = (X.msgs.length ? '' : (isAdmin() ? '<p class="small muted">Soy Aurora. Te preparo el plan del día y te ayudo con lo que estás viendo: contabilidad, cobros, equipo, servicios o marketing. Lo que te proponga hacer lo confirmas tú.</p>' : '<p class="small muted">Soy Aurora. Pregúntame cómo se hace cualquier cosa del trabajo o de la app. Para precios o algo delicado, Enrique.</p>')) +
    X.msgs.slice(-20).map((m, mi0) => { const mi = X.msgs.length - Math.min(20, X.msgs.length) + mi0; return '<div class="axm ' + (m.r === 'u' ? 'yo' : 'ia') + '">' + md2(m.t) + '</div>' + (m.acc && m.acc.length ? m.acc.map((a, ai) => dirActCard(a, mi + '.' + ai)).join('') : ''); }).join('') +
    (X.busy ? '<div class="axm ia"><span class="asdots"><i></i><i></i><i></i></span></div>' : '') +
    '<div class="chips" style="margin-top:8px">' + sug.map(q => '<button type="button" data-dsq="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>';
  b.scrollTop = b.scrollHeight;
  $$('[data-dsq]', b).forEach(x => x.onclick = () => dirSend2(x.dataset.dsq));
  $$('[data-dxa],[data-dxn]', b).forEach(x => x.onclick = async () => {
    const [mi, ai] = (x.dataset.dxa || x.dataset.dxn).split('.').map(Number), a = X.msgs[mi].acc[ai];
    if (x.dataset.dxn) { a._no = true; return dirDraw(); }
    x.disabled = true;
    if (await command(() => dirDo(a), a.tipo === 'whatsapp' ? 'WhatsApp abierto' : a.tipo === 'norma' ? 'Aprendido' : 'Hecho')) { a._ok = true; dirDraw(); } else x.disabled = false;
  });
}
async function dirSend2(q) {
  const X = DIRX(); q = String(q || '').trim(); if (!q || X.busy) return;
  X.msgs.push({ r: 'u', t: q }); X.busy = true; dirDraw();
  const fotos = (S.dpFotos || []).slice(); S.dpFotos = []; dpFotosDraw();
  try { const r = await api(isCom() ? 'comAi' : isAdmin() ? 'dirAi' : 'equipoAi', { msgs: X.msgs.map(m => ({ r: m.r, t: m.t })), pagina: route().name, fotos: isAdmin() || isCom() ? undefined : fotos }, 120000); X.msgs.push({ r: 'a', t: r.texto, acc: r.acciones || [] }); }
  catch (e) { X.msgs.push({ r: 'a', t: e.message, acc: [], err: true }); }
  X.busy = false; dirDraw();
  if (route().name === 'ia') render();
}
const _dirDo0 = dirDo;
dirDo = async function (a) { if (a.tipo === 'norma') { await api('dirNorma', { texto: a.texto }); return; } return _dirDo0(a); };
const _dac0 = dirActCard;
dirActCard = function (a, i) { if (a.tipo !== 'norma') return _dac0(a, i); const st = a._ok ? '<span class="chip ok">Aprendido</span>' : a._no ? '<span class="chip">Descartado</span>' : '<div class="row" style="gap:6px;margin-top:8px"><button class="btn sm green" data-dxa="' + i + '">' + icon('check', 's') + 'Recordarlo siempre</button><button class="btn sm ghost" data-dxn="' + i + '">No</button></div>'; return '<div class="dxa"><b>Nueva norma para el asistente</b><p class="small" style="margin:4px 0 0">«' + esc(a.texto || '') + '»</p>' + st + '</div>'; };
dirSend = async function (q) { return dirSend2(q); };
window.addEventListener('hashchange', () => { setTimeout(() => { dirFab(); const p = $('#dirpan'); if (p && !p.hidden) dirDraw(); }, 60); });
setTimeout(() => dirFab(), 1500);

/* ================================================================== */
/* v4.16 · Comercial fluido: registrar en dos toques, fase automática, */
/* reuniones con hora, empresas/particulares, quién lleva cada uno,    */
/* fechas siempre AAAA-MM-DD, sin pantallas en blanco                  */
/* ================================================================== */
const SRV416 = () => verGE(srvVer(), [4, 16, 0].join('.'));
/** Día AAAA-MM-DD en hora de Madrid a partir de un día o de una fecha ISO antigua («2026-11-26T23:00:00.000Z» → 2026-11-27). */
function dayOf(v) { if (!v) return ''; const t = String(v); return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : /^\d{4}-\d{2}-\d{2}T/.test(t) ? madridDay(t) : t.slice(0, 10); }
C.d = v => v ? dayOf(v).split('-').reverse().join('/') : '—';
C.dShort = v => { if (!v) return ''; const d = new Date(dayOf(v) + 'T12:00:00Z'); return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', ''); };
/* días entre hoy y esa fecha, comparando solo días (00:00 de Madrid), sin la hora actual */
C.days = v => v ? Math.round((Date.parse(dayOf(v) + 'T00:00:00Z') - Date.parse(madridDay() + 'T00:00:00Z')) / 864e5) : null;
function crmNorm(x) {
  if (!x) return x;
  (x.contactos || []).forEach(c => { if (c.proxFecha) c.proxFecha = dayOf(c.proxFecha); });
  (x.clientes || []).forEach(c => { if (c.crm && c.crm.proxFecha) c.crm.proxFecha = dayOf(c.crm.proxFecha); });
  return x;
}
crmNorm(S.crm);

const FASE_TXT = { Nuevo: 'Sin contactar', Contactado: 'En conversación', Negociando: 'Reunión', 'Presupuesto enviado': 'Presupuesto enviado', Ganado: 'Cliente', Perdido: 'Dijo que no', Archivado: 'Archivado' };
const faseTxt = f => FASE_TXT[f] || f || 'Sin contactar';
faseChip = function (f) { return '<span class="chip ' + ({ Nuevo: 'info', Contactado: '', 'Presupuesto enviado': 'warn', Negociando: 'warn', Ganado: 'ok', Perdido: 'bad', Archivado: '' }[f] || '') + '">' + esc(faseTxt(f)) + '</span>'; };
const quien = id => { const u = ((S.data && S.data.users) || []).find(x => x.id === id); return u ? u.nombre.split(' ')[0] : ''; };
const comerciales = () => ((S.data && S.data.users) || []).filter(u => !u.baja && u.rol !== 'cliente' && (u.rol === 'admin' || u.rol === 'comercial' || u.eqRol === 'Comercial' || u.eqRol === 'Socio' || u.eqRol === 'Dueño'));

/* ---------- Registro rápido: canal → qué pasó → siguiente paso ---------- */
const REG_RES = {
  Llamada: [['nocontesta', '📵', 'No contesta'], ['hablamos', '💬', 'Hablamos'], ['reunion', '🤝', 'Quedamos reunión'], ['presupuesto', '📄', 'Pide presupuesto'], ['no', '🙅', 'No le interesa']],
  WhatsApp: [['enviado', '📤', 'Enviado, sin respuesta'], ['hablamos', '💬', 'Ha contestado'], ['reunion', '🤝', 'Quedamos reunión'], ['presupuesto', '📄', 'Pide presupuesto'], ['no', '🙅', 'No le interesa']],
  Visita: [['hablamos', '💬', 'Hablamos'], ['reunion', '🤝', 'Quedamos otra reunión'], ['presupuesto', '📄', 'Pide presupuesto'], ['no', '🙅', 'No le interesa'], ['nocontesta', '🚪', 'No estaba']]
};
REG_RES.Correo = REG_RES.WhatsApp;
const REG_NEXT = { nocontesta: ['Probar por WhatsApp', 2], enviado: ['Llamar si no contesta', 3], hablamos: ['Proponer reunión o enviar presupuesto', 2], presupuesto: ['Preparar y enviar el presupuesto', 1], nota: ['', 0] };
function registroSheet(c, canal0, res0) {
  let canal = canal0 || 'Llamada', res = res0 || '', dd = null;
  const body = '<div class="rgc" id="rgc">' + [['Llamada', 'phone'], ['WhatsApp', 'whatsapp'], ['Correo', 'mail'], ['Visita', 'pin']].map(x => '<button type="button" data-rc="' + x[0] + '">' + icon(x[1]) + '<span>' + x[0] + '</span></button>').join('') + '</div>' +
    '<label class="f">¿Qué ha pasado?</label><div class="rgr" id="rgr"></div><div id="rgx"></div>' +
    '<label class="f">Comentario (opcional)</label><textarea class="in" id="rgt" rows="2" placeholder="Habla con Luis, tienen 6 campers en Pinto…"></textarea>' +
    '<div class="actions"><button class="btn ghost" id="rgn">Solo nota</button><button class="btn green" id="rgok" disabled>Guardar</button></div>';
  sheet('¿Qué has hecho? · ' + c.nombre, body, (sh, close) => {
    const drawC = () => $$('[data-rc]', sh).forEach(b => b.classList.toggle('on', b.dataset.rc === canal));
    const drawR = () => {
      $('#rgr', sh).innerHTML = REG_RES[canal].map(x => '<button type="button" data-rr="' + x[0] + '" class="' + (res === x[0] ? 'on' : '') + '"><i>' + x[1] + '</i>' + x[2] + '</button>').join('');
      $$('[data-rr]', sh).forEach(b => b.onclick = () => { res = b.dataset.rr; dd = null; drawR(); drawX(); });
      $('#rgok', sh).disabled = !res;
    };
    const chipsD = (list, sel) => '<div class="chips" style="margin-top:6px">' + list.map(x => '<button type="button" data-rd="' + x[1] + '" class="' + (sel === x[1] ? 'on' : '') + '">' + x[0] + '</button>').join('') + '</div>';
    const drawX = () => {
      const x = $('#rgx', sh);
      if (!res) { x.innerHTML = ''; return; }
      if (res === 'reunion') {
        x.innerHTML = '<div class="rgbox"><b>Reunión</b><p class="tiny muted" style="margin:2px 0 6px">Va al calendario con su hora; la fase pasa sola a «Reunión».</p><div class="two"><div><label class="f" style="margin-top:0">Día</label><input class="in" type="date" id="rmd" value="' + shiftDay(madridDay(), 2) + '"></div><div><label class="f" style="margin-top:0">Hora</label><input class="in" type="time" id="rmh" value="10:00"></div></div><label class="f">Dónde</label><input class="in" id="rml" value="' + esc(c.ubicacion || '') + '" placeholder="Su nave, oficina, videollamada…"></div>';
        return;
      }
      if (res === 'no') {
        x.innerHTML = '<div class="rgbox"><b>¿Por qué?</b><div class="chips" id="rmo" style="margin-top:6px">' + ['Ya tienen proveedor', 'Precio', 'No lo necesitan ahora', 'Fuera de zona', 'Lo hacen ellos'].map(m => '<button type="button" data-mo="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div><p class="tiny muted" style="margin:8px 0 0">Pasa a «Dijo que no» y volvemos a intentarlo en 4 meses.</p></div>';
        $$('[data-mo]', x).forEach(b => b.onclick = () => { $$('[data-mo]', x).forEach(y => y.classList.toggle('on', y === b)); });
        return;
      }
      const n = REG_NEXT[res] || ['', 2];
      if (dd == null) dd = n[1] || 2;
      x.innerHTML = '<div class="rgbox"><b>Siguiente paso</b><input class="in" id="rna" value="' + esc(n[0]) + '" style="margin-top:6px">' + chipsD([['Mañana', 1], ['En 2 días', 2], ['En 3 días', 3], ['1 semana', 7], ['2 semanas', 14]], dd) + '<input class="in" type="date" id="rnd" value="' + shiftDay(madridDay(), dd) + '" style="margin-top:6px"></div>';
      $$('[data-rd]', x).forEach(b => b.onclick = () => { dd = Number(b.dataset.rd); $('#rnd', x).value = shiftDay(madridDay(), dd); $$('[data-rd]', x).forEach(y => y.classList.toggle('on', y === b)); });
    };
    $$('[data-rc]', sh).forEach(b => b.onclick = () => { canal = b.dataset.rc; if (res && !REG_RES[canal].some(x => x[0] === res)) res = ''; drawC(); drawR(); drawX(); });
    drawC(); drawR(); drawX();
    const send = async (r) => {
      const d = { id: c.id, canal: canal, resultado: r, texto: $('#rgt', sh).value };
      if (r === 'reunion') { d.reunion = { fecha: $('#rmd', sh).value, hora: $('#rmh', sh).value, lugar: $('#rml', sh).value }; if (!d.reunion.fecha) return toast('Pon el día de la reunión.', true); }
      else if (r === 'no') { const m = $('#rmo .on', sh); d.motivo = m ? m.dataset.mo : ''; }
      else if (r !== 'nota' || $('#rnd', sh)) { const a = $('#rna', sh), f = $('#rnd', sh); if (a && f) { if (!a.value.trim() || !f.value) return toast('Pon el siguiente paso y su fecha.', true); d.proxAccion = a.value; d.proxFecha = f.value; } }
      if (r === 'nota' && !d.texto.trim()) return toast('Escribe la nota.', true);
      let out;
      if (await command(async () => { out = await api('comRegistro', d); await loadCrm(true); }, r === 'reunion' ? 'Reunión en el calendario' : r === 'no' ? 'Anotado: vuelve en 4 meses' : 'Guardado')) {
        close(); render();
        if (r === 'presupuesto') setTimeout(() => quoteSheet(null, { contacto: c.id, nombre: c.nombre }), 250);
      }
    };
    $('#rgok', sh).onclick = () => res && send(res);
    $('#rgn', sh).onclick = () => send('nota');
  });
}

/* ---------- Ficha del contacto ---------- */
const ETAPC = [['Nuevo', 'Sin contactar'], ['Contactado', 'En conversación'], ['Negociando', 'Reunión'], ['Presupuesto enviado', 'Presupuesto'], ['Ganado', 'Cliente']];
function etapaBar(f) {
  if (f === 'Perdido' || f === 'Archivado') return '<div class="etb off"><span>' + esc(faseTxt(f)) + '</span><button class="link small" id="cfx">Cambiar</button></div>';
  const k = Math.max(0, ETAPC.findIndex(e => e[0] === f));
  return '<div class="etb">' + ETAPC.map((e, i) => '<div class="ets' + (i < k ? ' done' : i === k ? ' on' : '') + '"><i></i><span>' + e[1] + '</span></div>').join('') + '</div><p class="tiny muted" style="margin:4px 2px 0">La etapa cambia sola con lo que registras. <button class="link tiny" id="cfx">Cambiarla a mano</button></p>';
}
const _contacto0 = VIEWS.contacto;
VIEWS.contacto = function (r) {
  if (!SRV416()) return _contacto0(r);
  if (!isAdmin()) return VIEWS.inicio();
  if (!S.crm) return crmWait('Contacto');
  const c = C.contact(r.id);
  if (!c) return { title: 'Contacto', back: true, html: empty('target', 'No encontrado', 'Puede que se haya convertido en cliente.') };
  if (c.cliente) { setTimeout(() => location.replace('#/ficha/' + c.cliente)); return { title: 'Cliente', back: true, html: '' }; }
  const quotes = (S.crm.presupuestos || []).filter(p => p.contacto === c.id);
  if (!S.sols) loadSols();
  const csols = (S.sols || []).filter(x => x.contacto === c.id);
  const e = comEstado(c), u = ultimaConv(c), d = c.proxFecha ? C.days(c.proxFecha) : null;
  const tel = telLlama(c.telefono), wa = waNum(c.telefono), mail = String(c.email || '').split(/[\s,;]+/)[0];
  const txt = comPlantilla(c, e.k);
  const lleva = quien(c.responsable);
  const html =
    '<div class="fhero"><span class="cav lg">' + esc(initials(c.nombre)) + '</span><div class="grow" style="min-width:0"><h1>' + esc(c.nombre) + '</h1><div class="cchips"><span class="cc l">' + esc(c.tipo === 'Particular' ? 'Particular' : 'Empresa') + '</span>' + (c.prioridad === 'A' ? '<span class="cc l">Prioridad A</span>' : '') + (lleva ? '<span class="cc l">Lleva: ' + esc(lleva) + '</span>' : '') + '</div><p>' + [c.contacto && 'Contacto: ' + c.contacto, c.origen && 'Origen: ' + c.origen].filter(Boolean).map(esc).join(' · ') + '</p></div>' + (VK(c.vehiculo) ? veh(VK(c.vehiculo), 'fv') : '') + '<button class="iconbtn" id="ced" aria-label="Editar datos">' + icon('edit') + '</button></div>' +
    etapaBar(c.fase) +
    /* Próxima acción + botones grandes */
    '<div class="nx2' + (d != null && d < 0 ? ' late' : !c.proxAccion ? ' none' : '') + '"><div class="row between" style="gap:8px"><small>PRÓXIMA ACCIÓN</small>' + (c.proxFecha ? whenChip(c.proxFecha) : '') + '</div><b>' + esc(c.proxAccion || resumen(c).hacer || 'Sin próxima acción') + (c.contacto ? ' · con ' + esc(c.contacto) : '') + '</b>' + (c.proxFecha ? '<span>' + esc(fDate(c.proxFecha + 'T12:00:00Z')) + '</span>' : '<span>Ponle una fecha para que no se te olvide</span>') +
    (u ? '<p class="nx2u">Última vez: ' + esc(u) + '</p>' : '') +
    '<div class="nx2a">' + (tel ? '<a class="nxb" data-go="Llamada" href="tel:' + esc(tel) + '">' + icon('phone') + '<span>Llamar</span></a><a class="nxb" data-go="WhatsApp" target="_blank" rel="noopener" href="https://wa.me/' + esc(wa) + '?text=' + encodeURIComponent(txt) + '">' + icon('whatsapp') + '<span>WhatsApp</span></a>' : '') + (mail ? '<a class="nxb" data-go="Correo" href="mailto:' + esc(mail) + '?subject=' + encodeURIComponent(comAsunto(e.k)) + '&body=' + encodeURIComponent(txt + '\n\nUn saludo,\nEnrique · Efecto Mariposa Clean\n614 065 526') + '">' + icon('mail') + '<span>Correo</span></a>' : '') +
    '<button class="nxb g" id="creg">' + icon('check') + '<span>Registrar</span></button></div>' +
    '<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm ghost grow" id="cnext">' + icon('calendar', 's') + 'Cambiar fecha</button>' + (c.revisar ? '<button class="btn sm ghost" id="crev">' + icon('check', 's') + 'Revisado</button>' : '') + '<button class="btn sm ghost" id="cq2">' + icon('file', 's') + 'Presupuesto</button></div></div>' +
    '<div class="card">' + contactRows(c.telefono, c.email, c.ubicacion) + (c.vehiculo ? '<p class="small muted" style="margin:8px 0 0">Vehículos: ' + esc(c.vehiculo) + '</p>' : '') + '</div>' +
    (csols.length ? '<div class="card" style="border:2px solid var(--green)"><h2>Sus solicitudes desde la app</h2><div class="list">' + csols.map(x => rowLink('solicitud/' + x.id, esc(x.numero + ' · ' + x.resumen), esc(money(x.total) + (x.dia ? ' · día ' + fDate(x.dia + 'T12:00:00Z') : x.propuesto ? ' · propone ' + fDate(x.propuesto + 'T12:00:00Z') : '')), solChip(x.estado))).join('') + '</div></div>' : '') +
    '<div class="card"><div class="row between"><h2>Historial</h2><span class="tiny muted">' + (c.notas || []).length + ' · lápiz para corregir</span></div><div style="margin-top:8px">' + timeline(c.notas, { kind: 'contacto', id: c.id }) + '</div></div>' +
    (quotes.length ? '<div class="card"><div class="row between"><h2>Presupuestos</h2><button class="btn sm ghost" id="cq">' + icon('plus', 's') + 'Nuevo</button></div><div class="list">' + quotes.map(quoteRow).join('') + '</div></div>' : '') +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="btn green grow" id="cconv">' + icon('check') + 'Convertir en cliente</button><button class="btn danger" id="carch">' + icon('archive') + 'Archivar</button></div>' +
    '<button class="btn ghost wide" id="cdel" style="margin-top:14px;color:var(--bad)">' + icon('trash', 's') + 'Eliminar (solo pruebas o duplicados)</button>';
  const v = _contacto0(r);   // reutilizamos sus botones (editar, convertir, archivar, eliminar, presupuestos…)
  return { title: c.tipo === 'Particular' ? 'Particular' : 'Empresa', back: true, html: html, mount: el => {
    $('#ced', el).onclick = () => contactSheet(c);
    bindNoteEdit(el, c.notas); bindCopy(el);
    $('#creg', el).onclick = () => registroSheet(c);
    $$('[data-go]', el).forEach(a => a.addEventListener('click', () => { const k = a.dataset.go; setTimeout(() => registroSheet(c, k, k === 'Llamada' ? '' : 'enviado'), 700); }));
    $('#cnext', el).onclick = () => segSheetFecha(c);
    const rv = $('#crev', el); if (rv) rv.onclick = () => command(async () => { await api('contactSave', { id: c.id, revisar: false }); await loadCrm(true); render(); }, 'Marcado como revisado');
    $('#cq2', el).onclick = () => quoteSheet(null, { contacto: c.id, nombre: c.nombre });
    const cq = $('#cq', el); if (cq) cq.onclick = () => quoteSheet(null, { contacto: c.id, nombre: c.nombre });
    bindQuotes(el);
    $('#cfx', el).onclick = () => faseSheet(c);
    // convertir, archivar y eliminar: los de la ficha de siempre
    const tmp = document.createElement('div'); tmp.innerHTML = v.html; tmp.hidden = true; document.body.appendChild(tmp);
    try { v.mount(tmp); } catch (x) {}
    ['cconv', 'carch', 'cdel'].forEach(id => { const a = $('#' + id, el), b = $('#' + id, tmp); if (a && b) a.onclick = b.onclick; });
    setTimeout(() => tmp.remove(), 0);
  } };
};
function segSheetFecha(c) {
  sheet('Cambiar fecha', '<label class="f" style="margin-top:0">Qué hay que hacer</label><input class="in" id="nxa" value="' + esc(c.proxAccion || '') + '" placeholder="Llamar para cerrar fecha"><div class="chips" style="margin-top:10px">' + [[1, 'Mañana'], [2, 'En 2 días'], [7, 'En una semana'], [14, 'En 2 semanas'], [30, 'En un mes']].map(x => '<button type="button" data-nd="' + x[0] + '">' + x[1] + '</button>').join('') + '</div><input class="in" type="date" id="nxf" value="' + esc(c.proxFecha || shiftDay(madridDay(), 1)) + '" style="margin-top:8px"><div class="actions"><button class="btn" id="nxok">Guardar</button></div>', (sh, close) => {
    $$('[data-nd]', sh).forEach(b => b.onclick = () => { $('#nxf', sh).value = shiftDay(madridDay(), Number(b.dataset.nd)); $$('[data-nd]', sh).forEach(y => y.classList.toggle('on', y === b)); });
    $('#nxok', sh).onclick = async () => { if (!$('#nxa', sh).value.trim()) return toast('Escribe qué hay que hacer.', true); if (await command(async () => { await api('contactSave', { id: c.id, proxAccion: $('#nxa', sh).value, proxFecha: $('#nxf', sh).value }); await loadCrm(true); }, 'Fecha guardada')) { close(); render(); } };
  });
}
function faseSheet(c) {
  sheet('Etapa de ' + c.nombre, '<p class="small muted" style="margin-top:0">Normalmente cambia sola. Úsalo solo si algo no cuadra.</p><div class="list">' + ['Nuevo', 'Contactado', 'Negociando', 'Presupuesto enviado', 'Perdido'].map(f => '<button class="li" data-ff="' + f + '" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left;cursor:pointer;padding:12px 0;display:flex;gap:8px"><b class="grow">' + esc(faseTxt(f)) + '</b>' + (c.fase === f ? '<span class="chip ok">Ahora</span>' : '') + '</button>').join('') + '</div>', (sh, close) => {
    $$('[data-ff]', sh).forEach(b => b.onclick = async () => { const f = b.dataset.ff; const motivo = f === 'Perdido' ? await motivoPerdido() : ''; if (motivo === null) return; if (await command(async () => { await api('contactSave', { id: c.id, fase: f, motivo: motivo }); await loadCrm(true); }, 'Etapa cambiada')) { close(); render(); } });
  });
}

/* ---------- Comercial: empresas / particulares y quién lo lleva ---------- */
const _com16 = VIEWS.comercial;
VIEWS.comercial = function (r) {
  if (!S.crm || !isAdmin()) return _com16(r);
  const seg = S.ui.comSeg || '', resp = S.ui.comResp || '';
  const okSeg = c => (!seg || (seg === 'par' ? c.tipo === 'Particular' : c.tipo !== 'Particular')) && (!resp || (c.responsable || '') === resp);
  const full = S.crm.contactos, base = full.filter(c => !c.cliente && ['Ganado', 'Perdido', 'Archivado'].indexOf(c.fase) < 0);
  const nE = base.filter(c => c.tipo !== 'Particular').length, nP = base.filter(c => c.tipo === 'Particular').length;
  const resps = Array.from(new Set(full.map(c => c.responsable).filter(Boolean)));
  S.crm.contactos = full.filter(okSeg);
  let v; try { v = _com16(r); } finally { S.crm.contactos = full; }
  const pills = '<div class="fpills cseg">' + [['', 'Todos · ' + base.length], ['emp', '🏢 Empresas · ' + nE], ['par', '👤 Particulares · ' + nP]].map(t => '<button data-cs="' + t[0] + '" class="' + (seg === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') +
    (resps.length > 1 ? '<select class="in sm-sel" id="cresp" style="margin-left:auto"><option value="">Lo lleva: todos</option>' + resps.map(id => '<option value="' + esc(id) + '"' + (resp === id ? ' selected' : '') + '>' + esc(quien(id) || 'Otro') + '</option>').join('') + '</select>' : '') + '</div>';
  v.html = v.html.replace('<div class="seg" style="margin:10px 0">', pills + '<div class="seg" style="margin:10px 0">');
  v.html = v.html.replace(/data-fase="([^"]+)"><div class="kh">([^<]+)/g, (m, f) => 'data-fase="' + f + '"><div class="kh">' + esc(faseTxt(f)) + ' ');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    $$('[data-cs]', el).forEach(b => b.onclick = () => { S.ui.comSeg = b.dataset.cs; render(); });
    const rs = $('#cresp', el); if (rs) rs.onchange = () => { S.ui.comResp = rs.value; render(); };
    $$('[data-reg]', el).forEach(b => b.onclick = e => { e.preventDefault(); const c = C.contact(b.dataset.reg); if (c) registroSheet(c); });
    $$('.ccard .cab[href]', el).forEach(a => a.addEventListener('click', () => { const h = (a.closest('.ccard').querySelector('.cch') || {}).getAttribute; const id = ((a.closest('.ccard').querySelector('.cch') || {}).getAttribute ? a.closest('.ccard').querySelector('.cch').getAttribute('href') : '').split('/').pop(); const c = C.contact(id), k = /wa\.me/.test(a.href) ? 'WhatsApp' : /^mailto/.test(a.href) ? 'Correo' : 'Llamada'; if (c && SRV416()) setTimeout(() => registroSheet(c, k, k === 'Llamada' ? '' : 'enviado'), 700); }));
    $$('[data-cf]', el).forEach(b => { const f = b.dataset.cf; if (f) b.textContent = b.textContent.replace(f, faseTxt(f)); });
  };
  return v;
};
/* Hecho desde el Panel → registro rápido */
const _segSheet0 = segSheet;
segSheet = function (k, id) { if (k === 'p' && SRV416()) { const c = C.contact(id); if (c) return registroSheet(c); } return _segSheet0(k, id); };
/* ---------- Sin pantallas en blanco y el menú lateral no vuelve arriba ---------- */
const _render16 = render;
render = function (fromSync) {
  const sd = $('.side'), sy = sd ? sd.scrollTop : 0;
  try {
    if (S.token && !S.data) {
      ROOT.innerHTML = '<div class="bootw"><img src="icons/logo-header.png" alt=""><p>Cargando tus datos…</p><button class="btn ghost" id="bootr" hidden>Reintentar</button></div>';
      setTimeout(() => { const b = $('#bootr'); if (b) { b.hidden = false; b.onclick = () => location.reload(); } }, 8000);
      if (typeof sync === 'function') sync(true).catch(() => {});
      return;
    }
    _render16(fromSync);
  } catch (e) {
    console.error(e);
    const mn = $('#main');
    const box = '<div class="card" style="margin:16px"><h2>Algo no ha cargado bien</h2><p class="small muted">' + esc(e.message || String(e)) + '</p><div class="row" style="gap:8px;margin-top:10px"><a class="btn ghost" href="#/inicio">Ir a Inicio</a><button class="btn" data-reload>Recargar</button></div></div>';
    if (mn) mn.innerHTML = box; else ROOT.innerHTML = box;
    const rl = document.querySelector('[data-reload]'); if (rl) rl.onclick = () => location.reload();
  }
  const s2 = $('.side'); if (s2 && sy) s2.scrollTop = sy;
};
window.addEventListener('error', e => { if (ROOT && !ROOT.innerHTML.trim() && S.token) render(); });
window.addEventListener('unhandledrejection', e => { if (ROOT && !ROOT.innerHTML.trim() && S.token) render(); });

/* ================================================================== */
/* v4.17 · Una sola ficha: Comercial = trabajo diario (prospectos y    */
/* clientes juntos), Clientes = buscador y archivo, fases con Dormido  */
/* ================================================================== */
const SRV417 = () => verGE(srvVer(), [4, 17, 0].join('.'));
const COM_MOT = ['Precio', 'Ya tiene proveedor', 'No es el momento', 'No contesta', 'Otro'];
FASE_TXT.Dormido = 'Dormido'; FASE_TXT.Negociando = 'Reunión'; FASE_TXT['Presupuesto enviado'] = 'Presupuesto enviado';
const ACTIVAS = ['Nuevo', 'Contactado', 'Negociando', 'Presupuesto enviado'];
/* Activos = los que se trabajan en Comercial (más los dormidos cuya fecha ha llegado) */
C.activos = () => ((S.crm && S.crm.contactos) || []).filter(c => !c.cliente && (ACTIVAS.indexOf(c.fase || 'Nuevo') >= 0 || (c.fase === 'Dormido' && c.proxFecha && C.days(c.proxFecha) <= 0)));
motivoPerdido = async function () {
  const m = await promptSheet('¿Por qué no contrata?', 'Motivo obligatorio. Pasa a «Perdido» y sale de Comercial; se puede reactivar con un botón.', { chips: COM_MOT, ok: 'Marcar perdido' });
  if (m === null) return null;
  const t = String(m).trim(); if (!t) { toast('Indica el motivo.', true); return null; }
  return COM_MOT.indexOf(t) >= 0 ? t : 'Otro: ' + t;
};
/* Etapas: Nuevo → Contactado → Reunión / Presupuesto → Cliente */
const ETAPC2 = [['Nuevo', 'Nuevo'], ['Contactado', 'Contactado'], ['Negociando', 'Reunión / Presupuesto'], ['Ganado', 'Cliente']];
etapaBar = function (f) {
  if (['Perdido', 'Dormido', 'Archivado'].indexOf(f) >= 0) return '<div class="etb off ' + f.toLowerCase() + '"><span>' + esc(faseTxt(f)) + '</span><button class="btn sm" id="creact">' + icon('refresh', 's') + 'Reactivar</button></div><p class="tiny muted" style="margin:4px 2px 0">No está en Comercial. Si vuelve a escribir o pide presupuesto, vuelve solo con aviso. <button class="link tiny" id="cfx">Cambiar etapa</button></p>';
  const k = f === 'Presupuesto enviado' ? 2 : Math.max(0, ETAPC2.findIndex(e => e[0] === f));
  return '<div class="etb">' + ETAPC2.map((e, i) => '<div class="ets' + (i < k ? ' done' : i === k ? ' on' : '') + '"><i></i><span>' + e[1] + '</span></div>').join('') + '</div><p class="tiny muted" style="margin:4px 2px 0">La etapa cambia sola con lo que registras. <button class="link tiny" id="cfx">Cambiarla a mano</button></p>';
};
faseSheet = function (c) {
  sheet('Etapa de ' + c.nombre, '<p class="small muted" style="margin-top:0">Normalmente cambia sola. Úsalo solo si algo no cuadra.</p><div class="list">' + ['Nuevo', 'Contactado', 'Negociando', 'Presupuesto enviado', 'Dormido', 'Perdido', 'Archivado'].map(f => '<button class="li" data-ff="' + f + '" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left;cursor:pointer;padding:12px 0;display:flex;gap:8px"><b class="grow">' + esc(faseTxt(f)) + '</b>' + (c.fase === f ? '<span class="chip ok">Ahora</span>' : '') + '</button>').join('') + '</div>', (sh, close) => {
    $$('[data-ff]', sh).forEach(b => b.onclick = async () => {
      const f = b.dataset.ff, body = { id: c.id, fase: f };
      if (f === 'Perdido') { const m = await motivoPerdido(); if (m === null) return; body.motivo = m; }
      if (f === 'Dormido') { const d = await promptSheet('¿Cuándo lo reactivamos?', 'Fecha obligatoria (AAAA-MM-DD)', { placeholder: shiftDay(madridDay(), 90), ok: 'Dormir hasta esa fecha', chips: [shiftDay(madridDay(), 30), shiftDay(madridDay(), 90), shiftDay(madridDay(), 180)] }); if (d === null) return; if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d).trim())) return toast('Pon la fecha así: 2027-03-01', true); body.proxFecha = String(d).trim(); body.proxAccion = 'Reactivar: volver a intentarlo'; }
      if (f === 'Archivado') body.proxFecha = '';
      if (await command(async () => { await api('contactSave', body); await loadCrm(true); }, 'Etapa cambiada')) { close(); render(); }
    });
  });
};

/* ---------- Registro rápido: «no» con sus tres salidas ---------- */
const regNoes = c => (c._cli ? [['dormido', '⏸️', 'Ahora no, más adelante']] : (['Negociando', 'Presupuesto enviado'].indexOf(c.fase) >= 0 ? [['perdido', '🙅', 'No contrata']] : []).concat([['dormido', '⏸️', 'No es el momento'], ['archivar', '🗂️', 'No encaja']]));
const REG_BASE = {}; ['Llamada', 'WhatsApp', 'Visita'].forEach(k => { REG_BASE[k] = REG_RES[k].filter(x => x[0] !== 'no'); REG_RES[k] = REG_BASE[k]; });
REG_RES.Correo = REG_RES.WhatsApp;
const _regSheet16 = registroSheet;
registroSheet = function (c, canal0, res0) {
  if (!SRV417()) return _regSheet16(c, canal0, res0);
  ['Llamada', 'WhatsApp', 'Visita'].forEach(k => { REG_RES[k] = REG_BASE[k].concat(regNoes(c)); }); REG_RES.Correo = REG_RES.WhatsApp;
  _regSheet16(c, canal0, res0);
  const sh = $$('.sheet').pop(); if (!sh) return;
  const x = $('#rgx', sh), ok = $('#rgok', sh);
  // pinta el cuadro de cada «no» cuando se elige
  const obs = new MutationObserver(() => {
    const on = $('#rgr .on', sh), r = on && on.dataset.rr;
    if (!r || (x.dataset.k === r && $('[data-mine]', x))) return;
    if (['perdido', 'dormido', 'archivar'].indexOf(r) < 0) { x.dataset.k = ''; return; }
    x.dataset.k = r;
    if (r === 'perdido') x.innerHTML = '<div class="rgbox" data-mine><b>¿Por qué no contrata?</b> <span class="tiny muted">obligatorio</span><div class="chips" style="margin-top:6px">' + COM_MOT.map(m => '<button type="button" data-mo="' + m + '">' + m + '</button>').join('') + '</div><input class="in" id="rmot" placeholder="Cuéntalo (si es «Otro»)" style="margin-top:6px" hidden><p class="tiny muted" style="margin:8px 0 0">Pasa a «Perdido» y sale de Comercial. Se puede reactivar con un botón.</p></div>';
    if (r === 'dormido') x.innerHTML = '<div class="rgbox" data-mine><b>¿Cuándo lo reactivamos?</b> <span class="tiny muted">obligatorio</span><div class="chips" style="margin-top:6px">' + [['1 mes', 30], ['3 meses', 90], ['6 meses', 180], ['Primavera', 'p']].map(z => '<button type="button" data-dz="' + z[1] + '">' + z[0] + '</button>').join('') + '</div><input class="in" type="date" id="rnd" style="margin-top:6px"><input class="in" id="rna" value="' + (c._cli ? 'Volver a ofrecer servicio' : 'Reactivar: volver a intentarlo') + '" style="margin-top:6px"><p class="tiny muted" style="margin:8px 0 0">' + (c._cli ? 'Queda el seguimiento para esa fecha.' : 'Pasa a «Dormido» y vuelve solo a Comercial ese día.') + '</p></div>';
    if (r === 'archivar') x.innerHTML = '<div class="rgbox" data-mine><b>Descartar</b><div class="chips" style="margin-top:6px">' + ['Fuera de zona', 'No es nuestro cliente', 'Duplicado', 'Lo hacen ellos'].map(m => '<button type="button" data-mo="' + m + '">' + m + '</button>').join('') + '</div><p class="tiny muted" style="margin:8px 0 0">Sale de las listas pero se conserva en Clientes › Archivados. Se puede reactivar.</p></div>';
    $$('[data-mo]', x).forEach(b => b.onclick = () => { $$('[data-mo]', x).forEach(y => y.classList.toggle('on', y === b)); const ri = $('#rmot', x); if (ri) ri.hidden = b.dataset.mo !== 'Otro'; });
    $$('[data-dz]', x).forEach(b => b.onclick = () => { const v = b.dataset.dz, hoy = madridDay(); $('#rnd', x).value = v === 'p' ? (Number(hoy.slice(5, 7)) >= 3 ? (Number(hoy.slice(0, 4)) + 1) : hoy.slice(0, 4)) + '-03-01' : shiftDay(hoy, Number(v)); $$('[data-dz]', x).forEach(y => y.classList.toggle('on', y === b)); });
  });
  obs.observe($('#rgr', sh), { subtree: true, attributes: true, childList: true });
  // guardar los tres «no» (y cualquier registro de un cliente) con su propia llamada
  const prev = ok.onclick;
  ok.onclick = async () => {
    const on = $('#rgr .on', sh), r = on && on.dataset.rr;
    if (!c._cli && ['perdido', 'dormido', 'archivar'].indexOf(r) < 0) return prev();
    const d = { canal: $('#rgc .on', sh).dataset.rc, resultado: r, texto: $('#rgt', sh).value };
    if (c._cli) d.cliente = c._cli; else d.id = c.id;
    if (r === 'perdido') { const m = $('[data-mo].on', x); if (!m) return toast('Elige el motivo.', true); d.motivo = m.dataset.mo === 'Otro' ? 'Otro: ' + ($('#rmot', x).value || 'sin detallar') : m.dataset.mo; }
    else if (r === 'archivar') { const m = $('[data-mo].on', x); d.motivo = m ? m.dataset.mo : ''; }
    else if (r === 'dormido') { d.proxFecha = $('#rnd', x).value; d.proxAccion = $('#rna', x).value; if (!d.proxFecha) return toast('Pon la fecha en la que lo reactivamos.', true); }
    else if (r === 'reunion') { d.reunion = { fecha: $('#rmd', sh).value, hora: $('#rmh', sh).value, lugar: $('#rml', sh).value }; if (!d.reunion.fecha) return toast('Pon el día de la reunión.', true); }
    else { const a = $('#rna', sh), f = $('#rnd', sh); if (a && f) { if (!a.value.trim() || !f.value) return toast('Pon el siguiente paso y su fecha.', true); d.proxAccion = a.value; d.proxFecha = f.value; } }
    if (await command(async () => { await api('comRegistro', d); await loadCrm(true); }, r === 'perdido' ? 'Marcado como perdido' : r === 'dormido' ? 'Dormido hasta ' + C.d(d.proxFecha) : r === 'archivar' ? 'Archivado' : 'Guardado')) {
      $$('.scrim').forEach(s => s.remove()); document.body.style.overflow = ''; render();
      if (r === 'presupuesto' || (r === 'reunion' && SRV425() && d.reunion && d.reunion.fecha <= C.hoy())) setTimeout(() => quoteSheet(null, c._cli ? { cliente: c._cli, nombre: c.nombre } : { contacto: c.id, nombre: c.nombre }), 250);
    }
  };
  if (c._cli) { const n = $('#rgn', sh); if (n) n.onclick = async () => { const t = $('#rgt', sh).value.trim(); if (!t) return toast('Escribe la nota.', true); if (await command(async () => { await api('comRegistro', { cliente: c._cli, canal: 'Nota', resultado: 'nota', texto: t }); await loadCrm(true); }, 'Nota guardada')) { $$('.scrim').forEach(s => s.remove()); document.body.style.overflow = ''; render(); } }; }
};

/* ---------- Comercial: trabajo diario, prospectos y clientes juntos ---------- */
function cliItem(cl) {
  const k = cl.crm || {};
  return { id: 'cl:' + cl.id, _cli: cl.id, nombre: cl.nombre, tipo: 'Cliente', _tipo: cl.tipo === 'empresa' ? 'Empresa' : 'Particular', contacto: cl.contacto, telefono: cl.telefono, email: cl.email, vehiculo: '', proxAccion: k.proxAccion, proxFecha: dayOf(k.proxFecha), notas: k.notas || [], fase: 'Contactado', ubicacion: cl.direccion };
}
function comItem(id) { if (String(id).indexOf('cl:') === 0) { const cl = C.client(id.slice(3)); return cl ? cliItem(cl) : null; } return C.contact(id); }
function comCard2(c) {
  let h = comCard(c);
  if (c._cli) h = h.split('#/contacto/' + c.id).join('#/ficha/' + c._cli).replace('<span class="cc">Cliente</span>', '<span class="cc ok">Cliente · ' + esc(c._tipo) + '</span>');
  if (c.reactivado && Date.now() - Date.parse(c.reactivado) < 7 * 864e5) h = h.replace('<div class="cchips">', '<div class="cchips"><span class="cc w">🔁 Ha vuelto</span>');
  if (c.fase === 'Dormido') h = h.replace('<div class="cchips">', '<div class="cchips"><span class="cc">Dormido · toca reactivar</span>');
  return h;
}
const _comVista16 = comVista;
comVista = function () {
  if (!SRV417()) return _comVista16();
  const seg = S.ui.comSeg || '', resp = S.ui.comResp || '';
  const pros = C.activos().filter(c => !c.revisar);
  const clis = resp ? [] : S.crm.clientes.filter(c => c.activo !== false && c.crm && c.crm.proxFecha && (!seg || (seg === 'par' ? c.tipo !== 'empresa' : c.tipo === 'empresa'))).map(cliItem);
  const all = pros.concat(clis);
  const porFecha = (a, b) => String(a.proxFecha || '9999').localeCompare(String(b.proxFecha || '9999')) || prioScore(b) - prioScore(a);
  all.sort(porFecha);
  const G = [['late', 'Retrasados', x => x.proxFecha && C.days(x.proxFecha) < 0, 'bad'], ['hoy', 'Hoy', x => x.proxFecha && C.days(x.proxFecha) === 0, ''], ['man', 'Mañana', x => x.proxFecha && C.days(x.proxFecha) === 1, ''], ['sem', 'Próximos 7 días', x => { const n = x.proxFecha && C.days(x.proxFecha); return n >= 2 && n <= 7; }, ''], ['mas', 'Más adelante', x => x.proxFecha && C.days(x.proxFecha) > 7, ''], ['sin', 'Sin próxima acción', x => !x.proxFecha, 'warn']];
  const enJuego = pros.filter(c => c.fase === 'Presupuesto enviado' || c.fase === 'Negociando').reduce((n, c) => n + C.num(c.importe), 0);
  const lunes = comLunes(), ano = C.hoy().slice(0, 4), obj = (((S.crm.objetivos || {})[ano] || {}).contactosSemana) || 20;
  const hechos = S.crm.contactos.reduce((n, c) => n + (c.notas || []).filter(x => CANAL_C.indexOf(x.canal) >= 0 && String(x.at).slice(0, 10) >= lunes).length, 0) + S.crm.clientes.reduce((n, c) => n + ((c.crm && c.crm.notas) || []).filter(x => CANAL_C.indexOf(x.canal) >= 0 && String(x.at).slice(0, 10) >= lunes).length, 0);
  const vuelto = pros.filter(c => c.reactivado && Date.now() - Date.parse(c.reactivado) < 7 * 864e5);
  const late = all.filter(G[0][2]).length, hoyN = all.filter(G[1][2]).length;
  return '<div class="ckpis"><div class="ck"><b>' + hoyN + '</b><small>Para hoy</small></div><div class="ck bad"><b>' + late + '</b><small>Retrasados</small></div><div class="ck gold"><b>' + C.eur0(enJuego) + '</b><small>En juego</small></div>' +
    '<button class="ck ok" id="cobj"><b>' + hechos + '/' + obj + '</b><small>Contactos semana</small><div class="progress" style="margin-top:4px"><i style="width:' + Math.min(100, Math.round(100 * hechos / obj)) + '%"></i></div></button></div>' +
    (vuelto.length ? '<div class="banner warn" style="display:block;margin-top:10px"><b>🔁 Han vuelto ' + vuelto.length + '</b> · estaban en pausa y han escrito, pedido presupuesto o se han registrado: ' + vuelto.map(c => '<a href="#/contacto/' + esc(c.id) + '">' + esc(c.nombre) + '</a>').join(', ') + '</div>' : '') +
    '<p class="tiny muted" style="margin:10px 2px 0">' + pros.length + ' prospectos activos y ' + clis.length + ' clientes con seguimiento, por orden de próxima acción. Lo cerrado y archivado está en Clientes.</p>' +
    '<div class="clist">' + G.map(g => { const L = all.filter(g[2]); if (!L.length) return ''; const lim = S.ui['cvm_' + g[0]] ? 400 : ({ late: 5, hoy: 10, man: 3, sem: 3 }[g[0]] || 2); return '<div class="clbl ' + g[3] + '">' + g[1] + ' · ' + L.length + '</div>' + L.slice(0, lim).map(comCard2).join('') + (L.length > lim ? '<button class="btn sm ghost wide" data-cvm="' + g[0] + '">Ver los ' + L.length + '</button>' : ''); }).join('') + (all.length ? '' : '<p class="small muted" style="padding:8px 2px">Nada pendiente. 👌</p>') + '</div>';
};
const _com17 = VIEWS.comercial;
VIEWS.comercial = function (r) {
  const v = _com17(r);
  if (!SRV417() || !v || !v.html) return v;
  v.html = v.html.replace(/<button data-ct="cerrados"[^>]*>[^<]*<\/button>/, '').replace(/>Vista</, '>Trabajo<').replace(/>Todos (\d+)</, '>Por etapa $1<');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    $$('[data-reg]', el).forEach(b => b.onclick = e => { e.preventDefault(); const c = comItem(b.dataset.reg); if (c) registroSheet(c); });
    $$('.ccard .cab[href]', el).forEach(a => a.addEventListener('click', () => { const h = a.closest('.ccard').querySelector('.cch').getAttribute('href'); const id = /ficha\//.test(h) ? 'cl:' + h.split('/').pop() : h.split('/').pop(); const c = comItem(id), k = /wa\.me/.test(a.href) ? 'WhatsApp' : /^mailto/.test(a.href) ? 'Correo' : 'Llamada'; $$('.scrim').forEach(s => s.remove()); if (c) setTimeout(() => registroSheet(c, k, k === 'Llamada' ? '' : 'enviado'), 700); }));
  };
  return v;
};
/* Ficha: reactivar con un botón */
const _contacto17 = VIEWS.contacto;
VIEWS.contacto = function (r) {
  const v = _contacto17(r); const m = v.mount;
  v.mount = el => { if (m) m(el); const b = $('#creact', el); if (b) b.onclick = async () => { const c = C.contact(r.id); if (await command(async () => { await api('contactSave', { id: c.id, reactivar: true }); await loadCrm(true); }, 'Vuelve a Comercial para hoy')) render(); }; };
  return v;
};
/* Ficha de cliente: registrar con la misma pantalla rápida y su relación */
const _ficha17 = VIEWS.ficha;
VIEWS.ficha = function (r) {
  const v = _ficha17(r);
  if (!SRV417() || !v || !v.html || !S.crm) return v;
  const cl = C.client(r.id); if (!cl) return v;
  const ops = (D.services ? D.services() : []).some(s => s.cliente === cl.id) || !!cl.ultimo || (S.crm.facturas || []).some(f => f.cliente === cl.id && f.estado !== 'Anulada');
  const rel = [ops ? 'Cliente' : 'Prospecto', cl.colab && cl.colab.activo ? 'Colaborador' : ''].filter(Boolean);
  v.html = v.html.replace('<h1 style="font-size:18px">' + esc(cl.nombre) + '</h1>', '<h1 style="font-size:18px">' + esc(cl.nombre) + '</h1><div class="row" style="gap:6px;margin:4px 0 2px">' + rel.map(x => '<span class="chip ' + (x === 'Cliente' ? 'ok' : x === 'Colaborador' ? 'info' : 'warn') + '">' + x + '</span>').join('') + '</div>');
  const m = v.mount;
  v.mount = el => { if (m) m(el); const b = $('#fnote', el); if (b) { b.innerHTML = icon('check', 's') + 'Registrar'; b.onclick = () => registroSheet(cliItem(cl)); } };
  return v;
};

/* ---------- Clientes: buscador y archivo de todas las fichas ---------- */
const _cli17 = VIEWS.clientes;
VIEWS.clientes = function (r) {
  if (!SRV417() || !S.crm) return _cli17(r);
  const U = S.ui, rel = U.cRel || 'todos', tipo = U.cTipo || '', frio = !!U.cFrio, q = norm(U.clQ || '');
  const ano = C.hoy().slice(0, 4);
  const srv = new Set((D.services ? D.services() : []).map(s => s.cliente));
  const fac = new Set((S.crm.facturas || []).filter(f => f.estado !== 'Anulada').map(f => f.cliente));
  const lastOf = (notas, extra) => [extra].concat((notas || []).map(n => n.at)).filter(Boolean).map(x => String(x).slice(0, 10)).sort().pop() || '';
  const rows = S.crm.clientes.filter(c => c.activo !== false).map(c => {
    const esCli = srv.has(c.id) || !!c.ultimo || fac.has(c.id), col = !!(c.colab && c.colab.activo);
    return { k: 'c', id: c.id, nombre: c.nombre, tipo: c.tipo === 'empresa' ? 'emp' : 'par', rel: col ? (esCli ? ['clientes', 'colab'] : ['colab']) : [esCli ? 'clientes' : 'pros'], last: lastOf((c.crm || {}).notas, c.ultimo), tel: c.telefono, email: c.email, sub: [esCli ? 'Cliente' : 'Prospecto', col && 'Colaborador', c.ultimo && 'último servicio ' + C.dShort(c.ultimo)].filter(Boolean).join(' · '), chip: c.crm && c.crm.proxFecha ? whenChip(c.crm.proxFecha) : '' };
  }).concat(S.crm.contactos.filter(c => !c.cliente).map(c => {
    const arch = c.fase === 'Archivado' || c.fase === 'Perdido';
    return { k: 'p', id: c.id, nombre: c.nombre, tipo: c.tipo === 'Particular' ? 'par' : 'emp', rel: [arch ? 'arch' : 'pros'], last: lastOf(c.notas, String(c.creado || '').slice(0, 10)), tel: c.telefono, email: c.email, sub: ['Prospecto', c.vehiculo, c.ubicacion].filter(Boolean).join(' · '), chip: faseChip(c.fase || 'Nuevo') };
  }));
  const hace12 = shiftDay(C.hoy(), -365);
  const match = x => (!q || norm([x.nombre, x.tel, x.email].join(' ')).indexOf(q) >= 0);
  const okRel = x => rel === 'todos' ? true : x.rel.indexOf(rel) >= 0;
  const okTipo = x => !tipo || x.tipo === tipo;
  const okFrio = x => !frio || (x.last && x.last < hace12) || (!x.last);
  const base = rows.filter(match);
  const cnt = k => base.filter(x => (k === 'todos' || x.rel.indexOf(k) >= 0) && okTipo(x) && okFrio(x)).length;
  const L = base.filter(x => okRel(x) && okTipo(x) && okFrio(x)).sort((a, b) => q ? a.nombre.localeCompare(b.nombre, 'es') : String(b.last).localeCompare(String(a.last)) || a.nombre.localeCompare(b.nombre, 'es'));
  const lim = U.cLim || 80;
  const pendE = ((S.dpx && S.dpx.cuentas) || []).filter(c => c.enlazar);
  const wa = waNum;
  const html = '<div class="row" style="gap:8px"><div class="search grow"><input class="in" id="clq" type="search" placeholder="Buscar por nombre, teléfono o correo" value="' + esc(U.clQ || '') + '"></div><button class="btn green" id="clnew2">' + icon('plus') + '<span class="hide-s">Nueva ficha</span></button></div>' +
    '<div class="fpills cseg">' + [['todos', 'Todos'], ['clientes', 'Clientes'], ['pros', 'Prospectos'], ['colab', 'Colaboradores'], ['arch', 'Archivados']].map(t => '<button data-crel="' + t[0] + '" class="' + (rel === t[0] ? 'on' : '') + '">' + t[1] + ' · ' + cnt(t[0]) + '</button>').join('') + '</div>' +
    '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><div class="chips">' + [['', 'Empresas y particulares'], ['emp', '🏢 Empresas'], ['par', '👤 Particulares']].map(t => '<button data-ctp="' + t[0] + '" class="' + (tipo === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><button class="chipt' + (frio ? ' on' : '') + '" id="cfrio">❄️ Sin contacto en más de 12 meses</button></div>' +
    (frio ? '<div class="note small" style="margin-top:8px">Para campañas de recuperación: abre cada ficha y regístralo, o escríbeles por WhatsApp desde aquí.</div>' : '') +
    (pendE.length ? '<div class="banner warn" style="display:block;margin-top:10px"><b>' + pendE.length + ' empresa' + (pendE.length > 1 ? 's' : '') + ' nueva' + (pendE.length > 1 ? 's' : '') + ' en el área</b> · enlázalas para que vean su flota.' + pendE.map(a => '<div class="row" style="gap:8px;margin-top:8px"><div class="grow"><b>' + esc(a.empresaNombre || a.nombre) + '</b><div class="small">' + esc([a.cif, a.nombre, a.telefono].filter(Boolean).join(' · ')) + '</div></div><button class="btn sm" data-enl="' + esc(a.id) + '">Enlazar</button></div>').join('') + '</div>' : '') +
    '<div class="card list" style="padding:2px 14px;margin-top:10px">' + (L.length ? L.slice(0, lim).map(x => '<div class="li cfr"><a class="grow" href="#/' + (x.k === 'c' ? 'ficha/' : 'contacto/') + esc(x.id) + '" style="min-width:0;text-decoration:none;color:inherit;display:flex;gap:10px;align-items:center"><span class="cav sm">' + esc(initials(x.nombre)) + '</span><div style="min-width:0"><b class="ellipsis" style="display:block">' + esc(x.nombre) + '</b><div class="small muted ellipsis">' + esc((x.tipo === 'emp' ? 'Empresa' : 'Particular') + ' · ' + x.sub + (x.last ? ' · último contacto ' + C.dShort(x.last) + (x.last.slice(0, 4) !== ano ? ' ' + x.last.slice(0, 4) : '') : '')) + '</div></div></a>' + (frio && x.tel ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/' + wa(x.tel) + '?text=' + encodeURIComponent('Hola, soy Enrique de Efecto Mariposa 🦋 Hace tiempo que no hablamos: arrancamos temporada y tenemos huecos. ¿Te preparo algo para tu vehículo?') + '">' + icon('whatsapp', 's') + '</a>' : x.chip) + '</div>').join('') + (L.length > lim ? '<button class="btn sm ghost wide" id="cmore" style="margin:8px 0">Ver ' + Math.min(L.length - lim, 200) + ' más</button>' : '') : '<p class="small muted" style="padding:12px 0">Nada con esos filtros.</p>') + '</div>' +
    '<p class="tiny muted" style="margin-top:8px">Una sola ficha por persona o empresa: si alguien vuelve a escribir, pide presupuesto o se registra, se suma a su ficha. Es <b>cliente</b> en cuanto tiene un servicio o una factura.</p>';
  return { title: 'Clientes', html: html, mount: el => {
    const qi = $('#clq', el); qi.oninput = () => { S.ui.clQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { render(); const n = $('#clq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    $$('[data-crel]', el).forEach(b => b.onclick = () => { U.cRel = b.dataset.crel; U.cLim = 0; render(); });
    $$('[data-ctp]', el).forEach(b => b.onclick = () => { U.cTipo = b.dataset.ctp; render(); });
    $('#cfrio', el).onclick = () => { U.cFrio = !frio; render(); };
    const mo = $('#cmore', el); if (mo) mo.onclick = () => { U.cLim = lim + 200; render(); };
    $$('[data-enl]', el).forEach(b => b.onclick = () => enlazarSheet(pendE.find(a => a.id === b.dataset.enl)));
    $('#clnew2', el).onclick = () => sheet('Nueva ficha', '<p class="small muted" style="margin-top:0">Si ya existe (mismo teléfono, correo, CIF o nombre), se abre la que hay en vez de duplicarla.</p><div style="display:flex;flex-direction:column;gap:8px"><button class="btn green wide" id="nfp">' + icon('target', 's') + 'Contacto comercial (aún no ha contratado)</button>' + (isDir() ? '<button class="btn ghost wide" id="nfc">' + icon('building', 's') + 'Cliente con datos fiscales (ya trabaja con nosotros)</button>' : '') + '</div>', (sh, close) => { $('#nfp', sh).onclick = () => { close(); contactSheet(null); }; const nfc = $('#nfc', sh); if (nfc) nfc.onclick = () => { close(); editClient(null); }; });
    if (!S.dpx) api('dirPanel', {}, 90000).then(x => { S.dpx = x; if (x.cuentas.some(c => c.enlazar) && route().name === 'clientes') render(); }).catch(() => {});
  } };
};
/* Alta: si ya existía, se abre esa ficha (con aviso) */
const _api17 = api;
api = async function (action, data, t) {
  const r = await _api17(action, data, t);
  if (action === 'contactSave' && r && data && !data.id) {
    if (r._cliente) { toast('Ya es cliente: lo he anotado en su ficha'); setTimeout(() => go('ficha/' + r._cliente), 300); }
    else if (r._existia) toast('Ya existía esa ficha: la abro' + (r.reactivado ? ' y la he reactivado' : ''));
  }
  return r;
};

/* ================================================================== */
/* v4.18 · Ficha de cliente con el recuadro de Comercial, ritmo propio, */
/* mensajes que propone la app (los envías tú) y carpetas antiguas     */
/* ================================================================== */
const SRV418 = () => verGE(srvVer(), [4, 18, 0].join('.'));
const cadAuto = t => /integral|complet|ozono|tapicer/i.test(t || '') ? 180 : /interior|manten/i.test(t || '') ? 75 : /exterior|lavado/i.test(t || '') ? 90 : 120;
function recomendado(cl) {
  const L = (D.services ? D.services() : []).filter(s => s.cliente === cl.id && s.cerrado).sort((a, b) => String(b.cerrado).localeCompare(String(a.cerrado)));
  const ult = L[0], base = ult ? madridDay(ult.cerrado) : dayOf(cl.ultimo); if (!base) return null;
  const cad = Number((cl.crm || {}).cadencia) || 0, dias = cad || cadAuto(ult && ult.tipo);
  return { fecha: shiftDay(base, dias), dias: dias, auto: !cad, tipo: ult ? ult.tipo : '', base: base };
}
function bonoDe(cl) {
  const W = (S.wallet && S.wallet.items) || [];
  const b = W.find(m => m.tipo === 'bono' && m.cliente === cl.id && m.activo !== false && Number(m.usadas) < Number(m.visitas));
  if (!b) return null;
  const meses = b.caduca ? Math.max(0, Math.round((Date.parse(String(b.caduca).slice(0, 10)) - Date.now()) / (30 * 864e5))) : null;
  return { quedan: Number(b.visitas) - Number(b.usadas), meses: meses };
}
function plantillasCli(cl) {
  const n = String(cl.contacto || cl.nombre).split(' ')[0], b = bonoDe(cl), firma = '\n\nEnrique · Efecto Mariposa Clean 🦋';
  const T = [['mant', '🔧 Mantenimiento', 'Hola ' + n + ', soy Enrique de Efecto Mariposa. ¿Qué tal va tu autocaravana? Por lo que hicimos la última vez, ya le tocaría un repaso para mantenerla como nueva. ¿Te busco un hueco estos días?' + firma],
    ['vac', '🏖️ Antes de vacaciones', 'Hola ' + n + ', ¿tienes viaje a la vista? Programa tu limpieza antes de salir y la tendrás lista para disfrutar. Tengo huecos las próximas semanas: dime qué día te viene bien.' + firma]];
  if (b) T.unshift(['bono', '🎟️ Bono', 'Hola ' + n + ', te recuerdo que en tu bono te quedan ' + b.quedan + ' limpieza' + (b.quedan > 1 ? 's' : '') + (b.meses != null ? ' y ' + b.meses + ' mes' + (b.meses === 1 ? '' : 'es') + ' para usarlas' : '') + '. ¿Te reservo la siguiente?' + firma]);
  return T;
}
function mensajeSheet(cl) {
  const T = plantillasCli(cl), tel = waNum(cl.telefono), mail = String(cl.email || '').split(/[\s,;]+/)[0];
  sheet('Mensaje para ' + cl.nombre, '<p class="small muted" style="margin-top:0">La app lo propone; tú lo revisas y lo envías. No se manda nada solo.</p><div class="chips">' + T.map((t, i) => '<button type="button" data-mt="' + i + '" class="' + (i ? '' : 'on') + '">' + t[1] + '</button>').join('') + '</div><textarea class="in" id="mtx" rows="7" style="margin-top:10px">' + esc(T[0][2]) + '</textarea>' +
    '<div class="actions" style="flex-wrap:wrap;gap:8px"><button class="btn ghost" id="mcp">' + icon('copy', 's') + 'Copiar</button>' + (mail ? '<button class="btn ghost" id="mml">' + icon('mail', 's') + 'Correo</button>' : '') + (tel ? '<button class="btn green" id="mwa">' + icon('whatsapp', 's') + 'WhatsApp</button>' : '') + '</div>', (sh, close) => {
      $$('[data-mt]', sh).forEach(b => b.onclick = () => { $('#mtx', sh).value = T[Number(b.dataset.mt)][2]; $$('[data-mt]', sh).forEach(x => x.classList.toggle('on', x === b)); });
      const after = k => { close(); setTimeout(() => registroSheet(cliItem(cl), k, 'enviado'), 700); };
      $('#mcp', sh).onclick = () => { try { navigator.clipboard.writeText($('#mtx', sh).value); toast('Copiado'); } catch (e) {} };
      const w = $('#mwa', sh); if (w) w.onclick = () => { window.open('https://wa.me/' + tel + '?text=' + encodeURIComponent($('#mtx', sh).value), '_blank'); after('WhatsApp'); };
      const m = $('#mml', sh); if (m) m.onclick = () => { location.href = 'mailto:' + mail + '?subject=' + encodeURIComponent('Efecto Mariposa Clean') + '&body=' + encodeURIComponent($('#mtx', sh).value); after('Correo'); };
    });
}
const _ficha18 = VIEWS.ficha;
VIEWS.ficha = function (r) {
  const v = _ficha18(r);
  if (!SRV418() || !v || !v.html || !S.crm) return v;
  const cl = C.client(r.id); if (!cl) return v;
  const crm = cl.crm || {}, it = cliItem(cl), d = crm.proxFecha ? C.days(crm.proxFecha) : null, u = ultimaConv(it);
  const tel = telLlama(cl.telefono), wa = waNum(cl.telefono), mail = String(cl.email || '').split(/[\s,;]+/)[0];
  const rec = recomendado(cl), cad = Number(crm.cadencia) || 0;
  const box = '<div class="nx2' + (d != null && d < 0 ? ' late' : !crm.proxAccion ? ' none' : '') + '" style="margin-top:10px"><div class="row between" style="gap:8px"><small>PRÓXIMA ACCIÓN</small>' + (crm.proxFecha ? whenChip(crm.proxFecha) : '') + '</div><b>' + esc(crm.proxAccion || 'Sin próxima acción') + '</b>' + (crm.proxFecha ? '<span>' + esc(fDate(crm.proxFecha + 'T12:00:00Z')) + '</span>' : '<span>Registra lo que hagas y pon el siguiente paso</span>') + (u ? '<p class="nx2u">Última vez: ' + esc(u) + '</p>' : '') +
    '<div class="nx2a">' + (tel ? '<a class="nxb" data-go2="Llamada" href="tel:' + esc(tel) + '">' + icon('phone') + '<span>Llamar</span></a><a class="nxb" data-go2="WhatsApp" target="_blank" rel="noopener" href="https://wa.me/' + esc(wa) + '">' + icon('whatsapp') + '<span>WhatsApp</span></a>' : '') + (mail ? '<a class="nxb" data-go2="Correo" href="mailto:' + esc(mail) + '">' + icon('mail') + '<span>Correo</span></a>' : '') + '<button class="nxb g" id="freg">' + icon('check') + '<span>Registrar</span></button></div>' +
    '<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm ghost grow" id="fmsg">' + icon('chat', 's') + 'Mensaje sugerido</button><button class="btn sm ghost" id="fseg2">' + icon('calendar', 's') + 'Cambiar fecha</button></div></div>' +
    '<div class="card" style="margin-top:10px"><div class="row between"><h2>' + icon('refresh', 's') + ' Próximo servicio recomendado</h2>' + (rec ? whenChip(rec.fecha) : '') + '</div>' +
    (rec ? '<p class="small" style="margin:6px 0 0">' + (rec.tipo ? 'Último: <b>' + esc(rec.tipo) + '</b> el ' + esc(C.d(rec.base)) + '. ' : '') + 'Le toca el <b>' + esc(C.d(rec.fecha)) + '</b> (cada ' + (rec.dias % 30 === 0 ? rec.dias / 30 + ' meses' : rec.dias + ' días') + (rec.auto ? ', automático según lo que contrató' : '') + ').</p>' : '<p class="small muted" style="margin:6px 0 0">Aún no tiene servicios cerrados.</p>') +
    '<label class="f">Ritmo de este cliente</label><select class="in" id="fcad">' + [[0, 'Automático (interior 2-3 meses · integral 6)'], [30, 'Cada mes'], [60, 'Cada 2 meses'], [75, 'Cada 2-3 meses'], [90, 'Cada 3 meses'], [120, 'Cada 4 meses'], [180, 'Cada 6 meses'], [365, 'Una vez al año']].map(o => '<option value="' + o[0] + '"' + (o[0] === cad ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select><p class="tiny muted">Cuando le toque, aparecerá en Comercial como «Recordar mantenimiento» con el mensaje preparado. No se envía nada solo.</p></div>';
  const old = '<div style="margin-top:10px">' + nextCard(crm.proxAccion, crm.proxFecha, 'fseg') + '</div>';
  if (v.html.indexOf(old) >= 0) v.html = v.html.replace(old, box + '<div hidden>' + nextCard(crm.proxAccion, crm.proxFecha, 'fseg') + '</div>');
  else v.html = v.html.replace('<div id="fbonos">', box + '<div id="fbonos">');
  v.html = v.html.replace('<div class="card"><div class="row between"><h2>Comentarios</h2>', '<div class="card" id="fdocs"><div class="row between"><h2>' + icon('folder', 's') + ' Documentos de su área</h2><span class="tiny muted" id="fdn"></span></div><p class="tiny muted" style="margin:4px 0 8px">Lo que subas aquí lo ve en su área, en Documentos. Él no puede borrarlo; lo que te envía él sale como «Enviado por él».</p><div id="fdl"><p class="tiny muted">Cargando…</p></div>' +
    '<details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:600">+ Subir un documento para él</summary><label class="f" style="margin-top:8px">Dónde lo verá</label><select class="in" id="fdc"><option>Contratos y documentos</option><option>Propuestas</option><option>Reuniones</option><option>Publicidad y fotos</option></select><p class="tiny muted" style="margin:4px 0 0">Si el nombre empieza por «Guía», le sale en su sección de Guías.</p><label class="f" style="margin-top:8px">Archivo (PDF, JPG o PNG)</label><input class="in" type="file" id="fdf" accept="application/pdf,image/png,image/jpeg"><label class="f" style="margin-top:8px">Nombre que verá (opcional)</label><input class="in" id="fdnm" placeholder="Ej.: Acuerdo de colaboración firmado"><button class="btn sm" id="fdup" style="margin-top:8px">Subir a su área</button></details></div>' + '<div class="card"><div class="row between"><h2>Carpeta antigua</h2><button class="btn sm ghost" id="fmig">' + icon('folder', 's') + (crm.migrado ? 'Volver a buscar' : 'Traer archivos') + '</button></div><p class="tiny muted" style="margin:4px 0 0">' + (crm.migrado ? 'Revisado el ' + esc(C.d(crm.migrado)) + '. ' : '') + 'Copia los archivos de su carpeta antigua de Drive (mismo nombre): PDF a «Contratos y documentos» e imágenes a «Publicidad y fotos». El cliente ve los PDF en su área.</p></div><div class="card"><div class="row between"><h2>Comentarios</h2>');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    $('#freg', el).onclick = () => registroSheet(cliItem(cl));
    const fn = $('#fnote', el); if (fn) { const cd = fn.closest('.card'); fn.remove(); if (cd && !cd.textContent.trim()) cd.hidden = true; }
    $$('[data-go2]', el).forEach(a => a.addEventListener('click', () => { const k = a.dataset.go2; setTimeout(() => registroSheet(cliItem(cl), k, k === 'Llamada' ? '' : 'enviado'), 700); }));
    $('#fmsg', el).onclick = async () => { if (!S.wallet) { try { S.wallet = await api('walletList', {}); } catch (e) {} } mensajeSheet(cl); };
    $('#fseg2', el).onclick = () => { const b = $('#fseg', el); if (b) b.click(); };
    $('#fcad', el).onchange = async e => { if (await command(async () => { await api('cliCadencia', { id: cl.id, dias: e.target.value }); await loadCrm(true); }, 'Ritmo guardado')) render(); };
    const fdDraw = L => { const box = $('#fdl', el); if (!box) return; $('#fdn', el).textContent = L.length ? L.length + ' documento' + (L.length > 1 ? 's' : '') : '';   // v4.46 · documentos de su área desde la ficha
      box.innerHTML = L.length ? L.map(x => '<div class="li" style="padding:6px 0;display:flex;align-items:center;gap:8px"><div class="grow" style="flex:1;min-width:0"><b class="small">' + esc(x.nombre) + '</b><div class="tiny muted">' + esc(x.recibido ? 'Enviado por él' : x.carpeta) + ' · ' + esc(C.d(String(x.fecha).slice(0, 10))) + '</div></div><button class="btn sm ghost" data-fdx="' + esc(x.id) + '" title="Quitar de su área (va a la papelera de Drive)">✕</button></div>').join('') : '<p class="tiny muted">Aún no hay documentos en su área.</p>';
      $$('[data-fdx]', box).forEach(b => b.onclick = async () => { if (!confirm('¿Quitar este documento de su área? Va a la papelera de Drive (30 días).')) return; b.disabled = true; try { const r = await api('cliDocBorrar', { id: cl.id, doc: b.dataset.fdx }); fdDraw(r.documentos); toast('Quitado de su área'); } catch (er) { b.disabled = false; toast(er.message, true); } }); };
    if ($('#fdl', el)) api('cliDocs', { id: cl.id }).then(r => fdDraw(r.documentos || [])).catch(er => { $('#fdl', el).innerHTML = '<p class="tiny muted">' + esc(/desconocid|unknown|no existe/i.test(er.message) ? 'Actualiza el servidor a la 4.46 para ver sus documentos aquí.' : er.message) + '</p>'; });
    if ($('#fdup', el)) $('#fdup', el).onclick = async e => { const b = e.currentTarget, f = ($('#fdf', el).files || [])[0]; if (!f) return toast('Elige un archivo.', true); if (!/pdf|png|jpe?g/i.test(f.type)) return toast('Solo PDF, JPG o PNG.', true); if (f.size > 15 * 1024 * 1024) return toast('El archivo pasa de 15 MB.', true);
      b.disabled = true; b.textContent = 'Subiendo…'; try { const data = await fileToData(f); const r = await api('cliDocSubir', { id: cl.id, carpeta: $('#fdc', el).value, nombre: $('#fdnm', el).value.trim() || f.name, data: data }, 120000); fdDraw(r.documentos); $('#fdf', el).value = ''; $('#fdnm', el).value = ''; toast('Subido: ya lo ve en su área'); } catch (er) { toast(er.message, true); } b.disabled = false; b.textContent = 'Subir a su área'; };
    $('#fmig', el).onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Buscando…'; try { const x = await api('cliMigrar', { id: cl.id }, 300000); toast(x.carpetas ? x.copiados + ' archivos copiados de ' + x.carpetas + ' carpeta' + (x.carpetas > 1 ? 's' : '') + ' antigua' + (x.carpetas > 1 ? 's' : '') : 'No he encontrado carpeta antigua con ese nombre'); await loadCrm(true); render(); } catch (err) { toast(err.message, true); b.disabled = false; } };
  };
  return v;
};
/* En Comercial, «Recordar mantenimiento» de un cliente abre el mensaje sugerido al pulsar WhatsApp */
const _comCard18 = comCard2;
comCard2 = function (c) { let h = _comCard18(c); if (c._cli && /^Recordar/.test(c.proxAccion || '')) h = h.replace('<div class="cacts">', '<div class="cacts"><button class="cab o" data-msg="' + esc(c._cli) + '">' + icon('chat', 's') + 'Mensaje</button>'); return h; };
const _com18 = VIEWS.comercial;
VIEWS.comercial = function (r) { const v = _com18(r); if (!v || !v.mount) return v; const m = v.mount; v.mount = el => { m(el); $$('[data-msg]', el).forEach(b => b.onclick = async () => { if (!S.wallet) { try { S.wallet = await api('walletList', {}); } catch (e) {} } const cl = C.client(b.dataset.msg); if (cl) mensajeSheet(cl); }); }; return v; };
/* Clientes: migrar todas las carpetas antiguas de una vez */
const _cli18 = VIEWS.clientes;
VIEWS.clientes = function (r) {
  const v = _cli18(r); if (!SRV418() || !v || !v.html) return v;
  const pend = (S.crm.clientes || []).filter(c => c.activo !== false && !(c.crm && c.crm.migrado)).length;
  if (pend && isDir()) v.html += '<div class="card" style="margin-top:12px"><div class="row between"><div><b>Carpetas antiguas</b><p class="tiny muted" style="margin:2px 0 0">' + pend + ' clientes sin revisar. Copia sus archivos de las carpetas antiguas de Drive a su carpeta nueva.</p></div><button class="btn sm" id="cmig">' + icon('folder', 's') + 'Migrar todos</button></div></div>';
  const m = v.mount;
  v.mount = el => { m(el); const b = $('#cmig', el); if (b) b.onclick = async () => { b.disabled = true; b.textContent = 'Copiando… (puede tardar unos minutos)'; try { const x = await api('cliMigrar', { todos: true }, 330000); toast(x.clientes + ' clientes revisados · ' + x.copiados + ' archivos copiados' + (x.pendientes ? ' · quedan ' + x.pendientes + ': pulsa otra vez' : '')); await loadCrm(true); render(); } catch (e) { toast(e.message, true); b.disabled = false; } }; };
  return v;
};

/* ================================================================== */
/* v4.19 · Comercial por etapas en tarjetas, «Por revisar» como        */
/* bandeja de entrada y portada de Clientes en tarjetas                */
/* ================================================================== */
const ETK = [['nuevo', 'Sin contactar'], ['contactado', 'Contactado'], ['conv', 'En conversación'], ['reunion', 'Reunión'], ['presu', 'Presupuesto enviado'], ['ganado', 'Ganado'], ['pd', 'Perdido / Dormido']];
function etapaDe(c) {
  const f = c.fase || 'Nuevo';
  if (f === 'Nuevo') return 'nuevo';
  if (f === 'Contactado') return (c.notas || []).some(n => n.contesto === true) ? 'conv' : 'contactado';
  return { Negociando: 'reunion', 'Presupuesto enviado': 'presu', Ganado: 'ganado', Perdido: 'pd', Dormido: 'pd' }[f] || '';
}
function comFiltroSeg(c) { const seg = S.ui.comSeg || '', resp = S.ui.comResp || ''; return (!seg || (seg === 'par' ? c.tipo === 'Particular' : c.tipo !== 'Particular')) && (!resp || (c.responsable || '') === resp); }
function canalChip(t) { t = String(t || 'Manual'); const k = /web/i.test(t) ? 'Web' : /área|area|app|cuenta/i.test(t) ? 'Área de clientes' : /whats/i.test(t) ? 'WhatsApp' : /correo|mail/i.test(t) ? 'Correo' : /llam|tel/i.test(t) ? 'Llamada' : /crm|import|anterior/i.test(t) ? 'CRM anterior' : /colab/i.test(t) ? 'Colaborador' : /regalo/i.test(t) ? 'Tarjeta regalo' : t; return '<span class="chip info" style="white-space:nowrap">' + esc(k) + '</span>'; }
function comEtapas() {
  const L = S.crm.contactos.filter(c => !c.cliente || c.fase === 'Ganado').filter(comFiltroSeg);
  const by = {}; ETK.forEach(e => by[e[0]] = []); L.forEach(c => { const k = etapaDe(c); if (by[k]) by[k].push(c); });
  const sel = S.ui.comEt || 'nuevo', lst = (by[sel] || []).slice().sort((a, b) => String(a.proxFecha || '9999').localeCompare(String(b.proxFecha || '9999')));
  return '<div class="etgrid">' + ETK.map(e => '<button class="etc' + (sel === e[0] ? ' on' : '') + (e[0] === 'pd' ? ' pd' : e[0] === 'ganado' ? ' ok' : '') + '" data-et="' + e[0] + '"><b>' + by[e[0]].length + '</b><span>' + e[1] + '</span></button>').join('') + '</div>' +
    '<div class="clbl">' + esc(ETK.find(e => e[0] === sel)[1]) + ' · ' + lst.length + '</div><div class="card list" style="padding:2px 14px">' + (lst.length ? lst.slice(0, 150).map(c => rowLink(c.cliente ? 'ficha/' + c.cliente : 'contacto/' + c.id, esc(c.nombre), esc([c.tipo === 'Particular' ? 'Particular' : 'Empresa', c.proxAccion || resumen(c).hacer].filter(Boolean).join(' · ')), c.proxFecha ? whenChip(c.proxFecha) : faseChip(c.fase || 'Nuevo'))).join('') : '<p class="small muted" style="padding:12px 0">Nadie en esta etapa.</p>') + '</div>';
}
function comBandeja() {
  const hace3 = Date.now() - 3 * 864e5, I = [];
  S.crm.contactos.filter(c => c.revisar && !c.cliente).filter(comFiltroSeg).forEach(c => I.push({ at: c.creado || '', canal: c.origen || 'CRM anterior', nombre: c.nombre, que: 'Nuevo contacto por revisar', to: 'contacto/' + c.id }));
  (S.sols || []).filter(x => x.estado === 'Recibida' || x.estado === 'Aceptada' || x.nuevo).forEach(x => I.push({ at: x.creado || x.fecha || '', canal: x.origen || (x.cuenta ? 'Área de clientes' : 'Web'), nombre: x.nombre || x.resumen, que: (x.estado === 'Aceptada' ? 'Presupuesto aceptado · ' : 'Solicitud · ') + (x.resumen || '') + (x.total ? ' · ' + money(x.total) : ''), to: 'solicitud/' + x.id }));
  (S.colSol || []).forEach(x => I.push({ at: x.creado || '', canal: 'Colaborador', nombre: x.nombre, que: 'Quiere ser colaborador', to: 'clientes' }));
  C.activos().filter(c => !c.revisar).filter(comFiltroSeg).forEach(c => {
    const n = (c.notas || []).slice(-1)[0];
    if (n && n.contesto === true && Date.parse(n.at) > hace3 && (!c.proxFecha || C.days(c.proxFecha) > 0)) I.push({ at: n.at, canal: n.canal, nombre: c.nombre, que: 'Respondió: ' + String(n.texto || '').slice(0, 90), to: 'contacto/' + c.id });
    else if (!c.proxFecha) I.push({ at: c.actualizado || c.creado || '', canal: c.origen || 'Manual', nombre: c.nombre, que: 'Sin próxima acción: decide el siguiente paso', to: 'contacto/' + c.id });
  });
  I.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { n: I.length, html: '<p class="small muted" style="margin:0 2px 8px">Solo lo nuevo: entra aquí, decide y sale de la bandeja. Lo más reciente arriba.</p><div class="card list" style="padding:2px 14px">' + (I.length ? I.slice(0, 200).map(x => '<a class="li bdj" href="#/' + esc(x.to) + '"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(x.nombre || '—') + '</b><div class="small muted ellipsis">' + esc(x.que) + (x.at ? ' · ' + esc(C.dShort(x.at)) : '') + '</div></div>' + canalChip(x.canal) + '</a>').join('') : '<p class="small muted" style="padding:12px 0">Bandeja vacía. 👌</p>') + '</div>' };
}
const _com19 = VIEWS.comercial;
VIEWS.comercial = function (r) {
  const v = _com19(r);
  if (!v || !v.html || !S.crm || !isAdmin() || !SRV417()) return v;
  const tab = S.ui.comTab, q = S.ui.comQ;
  const bj = comBandeja();
  v.html = v.html.replace(/>Revisar \d+</, '>Por revisar ' + bj.n + '<');
  if (!q && (tab === 'todos' || tab === 'revisar')) {
    const i = v.html.indexOf('<div class="seg" style="margin:10px 0">'), j = v.html.indexOf('</div>', i) + 6;
    if (i > 0) v.html = v.html.slice(0, j) + (tab === 'todos' ? comEtapas() : bj.html);
  }
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    $$('[data-et]', el).forEach(b => b.onclick = () => { S.ui.comEt = b.dataset.et; render(); });
    if (!S.colSol && !S._colSolL) { S._colSolL = 1; api('colabSolicitudes', {}).then(L => { S.colSol = L || []; if (L && L.length && route().name === 'comercial') render(); }).catch(() => {}); }
  };
  return v;
};

/* ---------- Portada de Clientes en tarjetas ---------- */
const _cli19 = VIEWS.clientes;
VIEWS.clientes = function (r) {
  const v = _cli19(r);
  if (!v || !v.html || !S.crm || !SRV417()) return v;
  const ano = C.hoy().slice(0, 4), srv = new Set((D.services ? D.services() : []).map(s => s.cliente));
  const F = (S.crm.facturas || []).filter(f => f.estado !== 'Anulada');
  const cls = S.crm.clientes.filter(c => c.activo !== false), esCli = c => srv.has(c.id) || !!c.ultimo || F.some(f => f.cliente === c.id);
  const act = cls.filter(esCli), emp = act.filter(c => c.tipo === 'empresa').length, colab = cls.filter(c => c.colab && c.colab.activo).length;
  const fact = F.filter(f => String(f.fecha).slice(0, 4) === ano).reduce((t, f) => t + C.num(f.total), 0);
  const pend = F.reduce((t, f) => t + C.pendiente(f), 0), nPend = F.filter(f => C.pendiente(f) > 0.009).length;
  const lim = shiftDay(C.hoy(), 30), mant = typeof recomendado === 'function' ? act.filter(c => c.tipo !== 'empresa').map(c => ({ c: c, r: recomendado(c) })).filter(x => x.r && x.r.fecha <= lim && x.r.fecha >= shiftDay(C.hoy(), -30)) : [];
  const U = S.ui;
  const cards = '<div class="ckpis cli4">' +
    '<button class="ck' + (U.cRel === 'clientes' && !U.cTipo ? ' on' : '') + '" data-kp="act"><b>' + act.length + '</b><small>Clientes activos</small></button>' +
    '<button class="ck' + (U.cTipo === 'emp' ? ' on' : '') + '" data-kp="emp"><b>' + emp + ' / ' + (act.length - emp) + '</b><small>Empresas / particulares</small></button>' +
    '<button class="ck' + (U.cRel === 'colab' ? ' on' : '') + '" data-kp="col"><b>' + colab + '</b><small>Colaboradores</small></button>' +
    '<a class="ck ok" href="#/facturas"><b>' + C.eur0(fact) + '</b><small>Facturado ' + ano + '</small></a>' +
    '<a class="ck ' + (pend > 0 ? 'bad' : '') + '" href="#/facturas"><b>' + C.eur0(pend) + '</b><small>Pendiente de cobro · ' + nPend + '</small></a>' +
    '<button class="ck gold' + (U.cMant ? ' on' : '') + '" data-kp="mant"><b>' + mant.length + '</b><small>Mantenimientos próximos</small></button></div>';
  const mantList = U.cMant ? '<div class="clbl">Mantenimientos en los próximos 30 días · ' + mant.length + '</div><div class="card list" style="padding:2px 14px">' + (mant.length ? mant.sort((a, b) => a.r.fecha.localeCompare(b.r.fecha)).map(x => rowLink('ficha/' + x.c.id, esc(x.c.nombre), esc((x.r.tipo || 'Último servicio') + ' · cada ' + Math.round(x.r.dias / 30) + ' meses'), whenChip(x.r.fecha))).join('') : '<p class="small muted" style="padding:12px 0">Ninguno en los próximos 30 días.</p>') + '</div>' : '';
  v.html = cards + mantList + v.html;
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    $$('[data-kp]', el).forEach(b => b.onclick = () => { const k = b.dataset.kp; U.cMant = k === 'mant' ? !U.cMant : false; if (k === 'act') { U.cRel = 'clientes'; U.cTipo = ''; } if (k === 'emp') { U.cRel = 'clientes'; U.cTipo = U.cTipo === 'emp' ? '' : 'emp'; } if (k === 'col') U.cRel = 'colab'; render(); });
  };
  return v;
};


/* ================================================================== */
/* v4.20 · Aurora: clave de Claude (opcional) y ayuda para el equipo   */
/* ================================================================== */
const SRV420 = () => verGE(srvVer(), [4, 20, 0].join('.'));
DIRSUG.inicio = ['¿Qué plan tenemos hoy?', '¿Dónde aprieto esta semana?', '¿Qué presupuestos están sin respuesta?'];
const _iaSheet20 = iaSheet;
iaSheet = function () {
  _iaSheet20();
  if (!SRV420()) return;
  const sh = $$('.sheet').pop(); if (!sh) return;
  const box = '<div class="card" style="margin:0 0 12px;border:1px solid #d9cbb0;background:#fffaf1"><b>🧠 Motor de Aurora</b><p class="small" style="margin:4px 0 6px">Ahora: <b>' + (S.crm.claude ? 'Claude' + (S.crm.gemini ? ' (con Google de respaldo)' : '') : S.crm.gemini ? 'Google Gemini (gratis, con límite diario)' : 'sin activar') + '</b>.</p><p class="tiny muted" style="margin:0 0 6px">Con una clave de Claude (de pago por uso, normalmente unos pocos euros al mes) Aurora responde mejor y sin el límite gratis de Google. Si Claude falla, responde Google.</p><div class="row" style="gap:8px"><input class="in grow" id="clk" type="password" autocomplete="off" placeholder="' + (S.crm.claude ? 'Clave guardada (no se muestra)' : 'Pega aquí la clave de Claude: sk-ant-…') + '"><button class="btn sm" id="clok">Guardar</button>' + (S.crm.claude ? '<button class="btn sm ghost" id="cloff">Quitar</button>' : '') + '</div></div>';
  const body = sh.querySelector('.sbody') || sh;
  const first = body.querySelector('p'); if (first) first.insertAdjacentHTML('afterend', box); else body.insertAdjacentHTML('afterbegin', box);
  $('#clok', sh).onclick = async () => { const k = $('#clk', sh).value.replace(/[\s"'`]/g, ''); if (!/^sk-ant-[\w\-]{20,}$/.test(k)) return toast('La clave de Claude empieza por sk-ant- y es larga. Cópiala entera.', true); if (await command(async () => { await api('crmSettings', { claudeKey: k }); await loadCrm(true); }, 'Clave de Claude guardada')) { $$('.scrim').forEach(x => x.remove()); iaSheet(); } };
  const off = $('#cloff', sh); if (off) off.onclick = async () => { if (await command(async () => { await api('crmSettings', { claudeKey: '' }); await loadCrm(true); }, 'Quitada: vuelve a Google')) { $$('.scrim').forEach(x => x.remove()); iaSheet(); } };
};

/* ================================================================== */
/* v4.21 · Aurora para el equipo: hablar, mandar fotos y hacer cosas   */
/* ================================================================== */
const SRV421 = () => verGE(srvVer(), [4, 21, 0].join('.'));
Object.assign(ICONS, {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  camera: ICONS.camera || '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'
});
function dpFotosDraw() { const b = $('#dpfs'); if (!b) return; const L = S.dpFotos || []; b.innerHTML = L.map((f, i) => '<span class="dpf"><img src="' + f + '" alt=""><button data-dpx="' + i + '" aria-label="Quitar">×</button></span>').join(''); $$('[data-dpx]', b).forEach(x => x.onclick = () => { S.dpFotos.splice(Number(x.dataset.dpx), 1); dpFotosDraw(); }); }
function fotoReducida(file) {
  return new Promise((ok, ko) => { const r = new FileReader(); r.onerror = ko; r.onload = () => { const im = new Image(); im.onerror = ko; im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.8)); }; im.src = r.result; }; r.readAsDataURL(file); });
}
let _dpRec = null;
function dpExtras() {
  const mic = $('#dpmic'), cam = $('#dpcam'), fi = $('#dpfile');
  if (!mic || mic._ok) return; mic._ok = 1;
  if ((isAdmin() || isCom()) && cam) cam.hidden = true;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) mic.onclick = () => toast('Tu navegador no deja dictar aquí: usa el micrófono del teclado del móvil.', true);
  else mic.onclick = () => {
    if (_dpRec) { _dpRec.stop(); return; }
    const rec = new SR(); _dpRec = rec; rec.lang = 'es-ES'; rec.interimResults = true; rec.continuous = false;
    const t = $('#dpt'), base = t.value ? t.value + ' ' : '';
    mic.classList.add('on');
    rec.onresult = e => { let txt = ''; for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript; t.value = base + txt; };
    rec.onerror = e => { if (e.error !== 'no-speech') toast('No te he oído bien (' + e.error + ').', true); };
    rec.onend = () => { _dpRec = null; mic.classList.remove('on'); const v = t.value.trim(); if (v && v !== base.trim()) { t.value = ''; dirSend2(v); } };
    rec.start();
  };
  if (fi) fi.onchange = async () => { const f = fi.files && fi.files[0]; fi.value = ''; if (!f) return; try { S.dpFotos = (S.dpFotos || []).concat([await fotoReducida(f)]).slice(-3); dpFotosDraw(); $('#dpt').placeholder = '¿Qué quieres saber de la foto?'; } catch (e) { toast('No he podido leer la foto.', true); } };
}
const _dirDraw21 = dirDraw;
dirDraw = function () {
  _dirDraw21(); dpExtras(); dpFotosDraw();
  $$('[data-dxl]').forEach(x => x.onclick = async () => { const [k, n] = x.dataset.dxl.split('|'), [mi, ai] = k.split('.').map(Number), a = DIRX().msgs[mi].acc[ai]; a.nivel = n; x.disabled = true; if (await command(() => dirDo(a), 'Gasto apuntado')) { a._ok = true; } else a.nivel = ''; dirDraw(); });
};
const _dirSend21 = dirSend2;
dirSend2 = async function (q) { if (!String(q || '').trim() && (S.dpFotos || []).length) q = '¿Qué ves en la foto y qué hago?'; return _dirSend21(q); };
/* Acciones que Aurora propone al equipo (se confirman con un botón) */
const _dac21 = dirActCard;
dirActCard = function (a, i) {
  const T = { gasto: ['📦', 'Apuntar gasto', () => esc(a.nombre) + ' · ' + (a.nivel ? 'queda ' + esc(a.nivel) : (a.cantidad || 1) + ' ud.')], aviso: ['🛒', 'Avisar para reponer', () => esc(a.nombre) + (a.nota ? ' · ' + esc(a.nota) : '')], incidencia: ['⚠️', 'Abrir incidencia', () => esc(a.tipoInc) + ' · ' + esc(a.vehiculo) + '<br>' + esc(a.texto)], documento: ['📄', 'Descargar', () => esc(a.nombre)], enrique: ['💬', 'Enviar a Enrique', () => '«' + esc(a.texto) + '»'] }[a.tipo];
  if (!T) return _dac21(a, i);
  const pideNivel = a.tipo === 'gasto' && a.medida === 'nivel' && !a.nivel && !a._ok && !a._no;
  const st = a._ok ? '<span class="chip ok">Hecho</span>' : a._no ? '<span class="chip">Descartado</span>' : pideNivel ? '<p class="tiny muted" style="margin:6px 0 4px">¿Cómo ha quedado el envase?</p><div class="row" style="gap:6px;flex-wrap:wrap">' + ['lleno', 'medio', 'poco', 'agotado'].map(n => '<button class="btn sm ghost" data-dxl="' + i + '|' + n + '">' + n.charAt(0).toUpperCase() + n.slice(1) + '</button>').join('') + '<button class="btn sm ghost" data-dxn="' + i + '">No</button></div>' : '<div class="row" style="gap:6px;margin-top:8px"><button class="btn sm green" data-dxa="' + i + '">' + T[1] + '</button><button class="btn sm ghost" data-dxn="' + i + '">No</button></div>';
  return '<div class="dxa"><b>' + T[0] + ' ' + T[1] + '</b><p class="small" style="margin:4px 0 0">' + T[2]() + '</p>' + st + '</div>';
};
const _dirDo21 = dirDo;
dirDo = async function (a) {
  if (a.tipo === 'gasto' || a.tipo === 'aviso' || a.tipo === 'incidencia') { await api('equipoAccion', { a: a }); return; }
  if (a.tipo === 'documento') { const x = await api('misDocGet', { id: a.id }, 90000); const l = document.createElement('a'); l.href = x.data; l.download = x.name; document.body.appendChild(l); l.click(); l.remove(); return; }
  if (a.tipo === 'enrique') { window.open('https://wa.me/' + (String(a.telefono).length === 9 ? '34' : '') + a.telefono + '?text=' + encodeURIComponent(a.texto), '_blank'); return; }
  return _dirDo21(a);
};
/* Normas para el equipo, en Inteligencia artificial */
const _iaSheet21 = iaSheet;
iaSheet = function () {
  _iaSheet21();
  if (!SRV421()) return;
  const sh = $$('.sheet').pop(); if (!sh) return;
  const mot = sh.querySelector('#clok'); const host = mot ? mot.closest('.card') : null; if (!host) return;
  host.insertAdjacentHTML('afterend', '<div class="card" style="margin:0 0 12px"><b>👷 Normas de Aurora para el equipo</b><p class="tiny muted" style="margin:4px 0 6px">Lo que quieras que Aurora tenga siempre en cuenta con los empleados (mandan sobre lo demás). Una norma por línea.</p><textarea class="in" id="eqn" rows="5" placeholder="Ej.: El ozono siempre con las ventanas cerradas 30 minutos.">' + esc(S.crm.equipoNormas || '') + '</textarea><button class="btn sm wide" id="eqnok" style="margin-top:6px">Guardar normas del equipo</button></div>');
  $('#eqnok', sh).onclick = async () => { await command(async () => { await api('crmSettings', { equipoNormas: $('#eqn', sh).value }); await loadCrm(true); }, 'Normas del equipo guardadas'); };
};

/* ================================================================== */
/* v4.22 · Mi agenda (empleado de servicios) y «Enviar acceso»         */
/* ================================================================== */
const SRV422 = () => verGE(srvVer(), [4, 22, 0].join('.'));
let _menu22 = false;
function menu22() { if (_menu22 || !SRV422()) return; _menu22 = true; const i = SIDE_WORKER.findIndex(x => Array.isArray(x) && x[0] === 'inicio'); SIDE_WORKER.splice(i + 1, 0, ['miagenda', 'calendar', 'Mi agenda']); }
const _render22 = render;
render = function (f) { menu22(); return _render22(f); };
VIEWS.miagenda = function () {
  const A = S.miAg;
  if (!A) { api('miAgenda', {}, 60000).then(x => { S.miAg = x; if (route().name === 'miagenda') render(); }).catch(e => toast(e.message, true)); return { title: 'Mi agenda', html: '<div class="card empty">Cargando tu agenda…</div>' }; }
  const hoy = A.hoy, man = shiftDay(hoy, 1), dn = d => d === hoy ? 'Hoy' : d === man ? 'Mañana' : new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const late = A.items.filter(x => x.dia && x.dia < hoy), fut = A.items.filter(x => x.dia && x.dia >= hoy), sin = A.items.filter(x => !x.dia);
  const dias = Array.from(new Set(fut.map(x => x.dia)));
  const ic = { tarea: '📝', servicio: '🚐', abierto: '🧽' };
  const row = x => '<div class="li mag"><span class="magi">' + ic[x.tipo] + '</span><div class="grow" style="min-width:0"><b style="display:block">' + (x.hora ? '<span class="magh">' + esc(x.hora) + '</span> ' : '') + esc(x.titulo) + '</b>' + (x.detalle ? '<div class="small muted">' + esc(x.detalle) + '</div>' : '') + '</div>' + (x.tipo === 'tarea' ? '<button class="btn sm ghost" data-agh="' + esc(x.id) + '">✓ Hecha</button>' : '') + (x.servicio ? '<a class="btn sm ghost" href="#/servicio/' + esc(x.servicio) + '">Abrir</a>' : '') + '</div>';
  const blk = (t, L, cls) => '<h3 class="mgh' + (cls ? ' ' + cls : '') + '">' + t + ' · ' + L.length + '</h3><div class="card list" style="padding:2px 14px">' + L.map(row).join('') + '</div>';
  const html = (A.items.length ? '' : '<div class="card empty">No tienes nada programado. 👌</div>') +
    (late.length ? blk('Atrasado', late, 'bad') : '') + dias.map(d => blk(dn(d), fut.filter(x => x.dia === d))).join('') + (sin.length ? blk('Sin día fijo', sin) : '') +
    '<p class="tiny muted" style="margin-top:10px">Aquí ves tus limpiezas reservadas, las tareas y notas que te pone Enrique y tus servicios abiertos. Si tienes dudas, pregunta a Aurora (botón verde).</p>';
  return { title: 'Mi agenda', html: html, mount: el => {
    $$('[data-agh]', el).forEach(b => b.onclick = async () => { b.disabled = true; try { await api('tareaSave', { t: { id: b.dataset.agh, estado: 'Hecha' } }); S.miAg = null; toast('¡Hecha!'); render(); } catch (e) { toast(e.message, true); b.disabled = false; } });
  } };
};
/* Enviar acceso al empleado (WhatsApp o correo, con el enlace de la app) */
const _persona22 = VIEWS.persona;
VIEWS.persona = function (r) {
  const v = _persona22(r);
  if (!v || !v.html || !S.pf || S.pf.id !== r.id) return v;
  const F = S.pf, u = S.data.users.find(x => x.id === r.id) || {}, url = location.origin + location.pathname;
  const txt = 'Hola ' + String(u.nombre || '').split(' ')[0] + ', ya tienes tu acceso a la app de Efecto Mariposa 🦋\n\n1) Entra aquí: ' + url + '\n2) Tu PIN: te lo paso aparte (no lo compartas).\n3) En el móvil, ábrela en Chrome o Safari y pulsa «Añadir a pantalla de inicio» para tenerla como una app.\n\nDentro tienes tu agenda, tus servicios, el almacén, tu jornada y tus documentos. Y para cualquier duda, Aurora (el botón verde): le puedes hablar o mandarle una foto.\n\nEnrique';
  const wa = waNum(F.telefono);
  const box = '<div class="card"><h2>📲 Enviar acceso</h2><p class="small muted" style="margin:4px 0 8px">Le llega el enlace de la app y cómo instalarla. El PIN mándaselo aparte.</p><div class="row" style="gap:8px;flex-wrap:wrap">' + (wa ? '<a class="btn green" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent(txt) + '">' + icon('whatsapp', 's') + 'WhatsApp</a>' : '') + (F.email ? '<a class="btn ghost" href="mailto:' + esc(F.email) + '?subject=' + encodeURIComponent('Tu acceso a la app de Efecto Mariposa') + '&body=' + encodeURIComponent(txt) + '">' + icon('mail', 's') + 'Correo</a>' : '') + '<button class="btn ghost" id="pcopy">' + icon('copy', 's') + 'Copiar enlace</button></div></div>';
  v.html = v.html.replace('<div class="card"><h2>' + icon('phone', 's') + ' Contacto</h2>', box + '<div class="card"><h2>' + icon('phone', 's') + ' Contacto</h2>');
  const m = v.mount; v.mount = el => { if (m) m(el); const c = $('#pcopy', el); if (c) c.onclick = () => { try { navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch (e) { toast(url); } }; };
  return v;
};

/* ================================================================== */
/* v4.23 · Buscar empresas con Aurora (botón, máx. 20) y resumen del día */
/* ================================================================== */
const SRV423 = () => verGE(srvVer(), [4, 23, 0].join('.'));
const BUSQ_UI = [['Alquiler de autocaravanas y campers', 'empresas de alquiler de autocaravanas y campers'], ['Concesionarios y talleres caravaning', 'concesionarios y talleres de caravaning, autocaravanas y campers'], ['Campings y parkings', 'campings, áreas y parkings de autocaravanas'], ['Furgonetas de obra e instaladores', 'empresas con flota de furgonetas (reformas, obras, instaladores, fontanería, electricidad)'], ['Mudanzas y transporte', 'empresas de mudanzas y transporte con camiones o furgonetas'], ['Coches de empresa', 'empresas con coches de empresa para sus empleados (comerciales, servicios técnicos, mantenimiento)'], ['Transporte sanitario', 'ambulancias privadas, transporte sanitario y vehículos de clínicas'], ['Reparto y logística', 'empresas de reparto, mensajería y logística de última milla'], ['Autoescuelas y alquiler', 'autoescuelas y empresas de alquiler de coches y furgonetas']];
function buscarSheet() {
  if (!S.crm.claude) return toast('Para buscar empresas hace falta la clave de Claude (Inteligencia artificial › Motor de Aurora).', true);
  let n = 20; const sel = new Set();
  sheet('🔎 Buscar empresas con Aurora', '<p class="small muted" style="margin-top:0">Busca en internet empresas reales de la Comunidad de Madrid con vehículos, con teléfono o correo, y las deja en <b>Comercial › Por revisar</b> con un resumen, qué proponerles y si empezar llamando o por correo. No repite las que ya tienes.</p>' +
    '<label class="f">¿Cuántas?</label><div class="chips" id="bqn">' + [5, 10, 20].map(x => '<button type="button" data-bn="' + x + '" class="' + (x === n ? 'on' : '') + '">' + x + '</button>').join('') + '</div>' +
    '<label class="f">¿De qué tipo? <span class="tiny muted">(si no eliges, va rotando todos)</span></label><div class="chips" id="bqs">' + BUSQ_UI.map((x, i) => '<button type="button" data-bs="' + i + '">' + esc(x[0]) + '</button>').join('') + '</div>' +
    '<label class="f">Zona</label><input class="in" id="bqz" placeholder="Por defecto: Comunidad de Madrid, prioridad sur y a menos de 1 h de San Martín">' +
    '<p class="tiny muted">Tarda de 1 a 3 minutos. Cada búsqueda gasta céntimos de tu saldo de Claude (lo ves en la consola).</p><div class="actions"><button class="btn green wide" id="bqgo">Buscar</button></div><div id="bqres"></div>', (sh, close) => {
      $$('[data-bn]', sh).forEach(b => b.onclick = () => { n = Number(b.dataset.bn); $$('[data-bn]', sh).forEach(x => x.classList.toggle('on', x === b)); });
      $$('[data-bs]', sh).forEach(b => b.onclick = () => { const i = Number(b.dataset.bs); if (sel.has(i)) sel.delete(i); else sel.add(i); b.classList.toggle('on', sel.has(i)); });
      $('#bqgo', sh).onclick = async () => {
        const go = $('#bqgo', sh); go.disabled = true; go.textContent = 'Buscando… (1-3 minutos, no cierres)';
        try {
          const r = await api('buscarEmpresas', { n: n, sectores: Array.from(sel).map(i => BUSQ_UI[i][1]), zona: $('#bqz', sh).value }, 330000);
          await loadCrm(true);
          $('#bqres', sh).innerHTML = '<div class="banner ok" style="display:block;margin-top:10px"><b>' + r.n + ' empresas nuevas</b> en ' + r.segundos + ' s (' + r.busquedas + ' búsquedas)</div><div class="list">' + r.empresas.map(e => '<a class="li" href="#/contacto/' + esc(e.id) + '" style="display:flex;gap:8px;text-decoration:none;color:inherit"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(e.nombre) + '</b><span class="small muted">' + esc([e.ubicacion, e.telefono || e.email, e.proxAccion].filter(Boolean).join(' · ')) + '</span></div>' + (e.prioridad === 'A' ? '<span class="chip warn">A</span>' : '') + '</a>').join('') + '</div>';
          go.textContent = 'Buscar más'; go.disabled = false;
          if (route().name === 'comercial') render();
        } catch (e) { toast(e.message, true); go.disabled = false; go.textContent = 'Buscar'; }
      };
    });
}
const _com23 = VIEWS.comercial;
VIEWS.comercial = function (r) {
  const v = _com23(r);
  if (!v || !v.html || !isDir() || !SRV423()) return v;
  const btn = '<button class="btn ghost wide bqbtn" id="bqopen">🔎 Buscar empresas nuevas con Aurora</button>';
  if (S.ui.comTab === 'revisar') v.html = v.html.replace('<p class="small muted" style="margin:0 2px 8px">Solo lo nuevo', btn + '<p class="small muted" style="margin:8px 2px 8px">Solo lo nuevo');
  else v.html = v.html.replace('<div class="seg" style="margin:10px 0">', btn + '<div class="seg" style="margin:10px 0">');
  const m = v.mount; v.mount = el => { if (m) m(el); const b = $('#bqopen', el); if (b) b.onclick = buscarSheet; };
  return v;
};
/* En la bandeja, las encontradas por Aurora dicen qué hacer */
const _bandeja23 = comBandeja;
comBandeja = function () {
  const o = _bandeja23();
  S.crm.contactos.filter(c => c.revisar && c.origen === 'Búsqueda IA').forEach(c => { o.html = o.html.replace('<a class="li bdj" href="#/contacto/' + esc(c.id) + '"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + esc(c.nombre) + '</b><div class="small muted ellipsis">Nuevo contacto por revisar', '<a class="li bdj" href="#/contacto/' + esc(c.id) + '"><div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">' + (c.prioridad === 'A' ? '⭐ ' : '') + esc(c.nombre) + '</b><div class="small muted ellipsis">' + esc([c.proxAccion, c.ubicacion, c.vehiculo].filter(Boolean).join(' · '))); });
  return o;
};
/* Resumen del día en Inicio (dirección), una vez al día */
const _ini23 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  const v = _ini23(r);
  if (!v || !v.html || !isAdmin() || !SRV423()) return v;
  const hoy = madridDay(), visto = LS.get('resDia', '') === hoy;
  if (visto && !S.resDia) return v;
  v.html = '<div id="resdia">' + (S.resDia ? resDiaHtml(S.resDia) : '') + '</div>' + v.html;
  const m = v.mount; v.mount = el => { if (m) m(el); if (S.resDia) resDiaBind(el); if (!S._resT || Date.now() - S._resT > 60000) { S._resT = Date.now(); api('resumenDia', {}, 60000).then(x => { S.resDia = x; const b = $('#resdia'); if (b && LS.get('resDia', '') !== madridDay()) { b.innerHTML = resDiaHtml(x); resDiaBind(b); } }).catch(() => {}); } };
  return v;
};
function resDiaHtml(R) {
  const L = [];
  const li = (ic, t) => L.push('<li><span>' + ic + '</span><span>' + t + '</span></li>');
  if (R.solicitudes.length) li('📩', '<b>' + R.solicitudes.length + ' solicitud' + (R.solicitudes.length > 1 ? 'es' : '') + '</b>: ' + esc(R.solicitudes.slice(0, 3).join(' · ')));
  if (R.nProspectos) li('🎯', '<b>' + R.nProspectos + ' prospecto' + (R.nProspectos > 1 ? 's' : '') + ' nuevo' + (R.nProspectos > 1 ? 's' : '') + '</b>' + (R.buscados ? ' (' + R.buscados + ' de la búsqueda de Aurora)' : '') + ': ' + esc(R.prospectos.slice(0, 3).join(', ')));
  if (R.vueltos.length) li('🔁', '<b>Han vuelto</b>: ' + esc(R.vueltos.join(', ')));
  if (R.cuentas) li('👤', '<b>' + R.cuentas + ' cuenta' + (R.cuentas > 1 ? 's' : '') + ' nueva' + (R.cuentas > 1 ? 's' : '') + '</b> en el área de clientes');
  if (R.serviciosHechos.length) li('✅', '<b>' + R.serviciosHechos.length + ' servicio' + (R.serviciosHechos.length > 1 ? 's' : '') + ' terminado' + (R.serviciosHechos.length > 1 ? 's' : '') + '</b>: ' + esc(R.serviciosHechos.slice(0, 3).join(' · ')));
  if (R.serviciosNuevos) li('🚐', R.serviciosNuevos + ' servicio' + (R.serviciosNuevos > 1 ? 's' : '') + ' abierto' + (R.serviciosNuevos > 1 ? 's' : ''));
  if (R.incidencias.length) li('⚠️', '<b>' + R.incidencias.length + ' incidencia' + (R.incidencias.length > 1 ? 's' : '') + '</b>: ' + esc(R.incidencias.slice(0, 2).join(' · ')));
  if (R.facturado) li('💶', 'Facturado: <b>' + C.eur0(R.facturado) + '</b>');
  if (R.jornadas.length) li('🕐', 'Equipo: ' + esc(R.jornadas.join(' · ')));
  if (R.tareasHechas.length) li('📝', 'Tareas hechas: ' + esc(R.tareasHechas.slice(0, 3).join(' · ')));
  const hoy = '<p class="small" style="margin:8px 0 0">Para hoy: <b>' + R.hoy.pendientesComercial + '</b> acciones comerciales' + (R.hoy.porRevisar ? ' · <b>' + R.hoy.porRevisar + '</b> por revisar' : '') + '.</p>';
  return '<div class="card resd"><div class="row between"><h2>☀️ Resumen desde ' + esc(fDate(R.desde, true)) + '</h2><button class="btn sm ghost" id="resok">Entendido</button></div>' + (L.length ? '<ul class="resl">' + L.join('') + '</ul>' : '<p class="small muted" style="margin:6px 0 0">Sin movimiento desde la última vez. Buen momento para captar: pulsa «¿Qué plan tenemos hoy?» o busca empresas nuevas en Comercial.</p>') + hoy + '<div class="row" style="gap:8px;margin-top:10px"><a class="btn sm" href="#/comercial/hoy">Ir a Comercial</a>' + (R.hoy.porRevisar ? '<a class="btn sm ghost" href="#/comercial/revisar">Por revisar</a>' : '') + '</div></div>';
}
function resDiaBind(el) { const b = $('#resok', el); if (b) b.onclick = () => { LS.set('resDia', madridDay()); S.resDia = null; api('resumenDia', { visto: true }).catch(() => {}); const x = $('#resdia'); if (x) x.innerHTML = ''; }; }

/* ================================================================== */
/* v4.24 · Rol COMERCIAL: su menú, su Inicio, objetivos y comisiones;  */
/* dirección asigna la cartera desde cada ficha                        */
/* ================================================================== */
const SRV424 = () => verGE(srvVer(), [4, 24, 0].join('.'));
const SIDE_COM = [['inicio', 'home', 'Inicio'], ['comercial', 'target', 'Comercial'], ['clientes', 'building', 'Mis clientes'], ['miagenda', 'calendar', 'Mi agenda'], 'Mi trabajo', ['miscom', 'chart', 'Objetivos y comisiones'], ['jornada', 'clock', 'Mi jornada'], ['misdocs', 'idcard', 'Mis documentos'], 'Cuenta', ['ajustes', 'sliders', 'Ajustes']];
const TABS_COM = [['inicio', 'home', 'Inicio'], ['comercial', 'target', 'Comercial'], ['clientes', 'building', 'Clientes'], ['miagenda', 'calendar', 'Agenda'], ['mas', 'grid', 'Más']];
function barra(h, o) { const p = o ? Math.min(100, Math.round(100 * h / o)) : 0; return '<div class="cobar"><i style="width:' + p + '%" class="' + (p >= 100 ? 'ok' : '') + '"></i></div>'; }
function numerosHtml(N, grande) {
  const K = [['llamadas', '📞 Llamadas'], ['reuniones', '🤝 Reuniones'], ['presupuestos', '📄 Presupuestos'], ['cierres', '✅ Cierres']];
  const c = N.comision;
  return '<div class="card"><div class="row between"><h2>🎯 Objetivos de la semana</h2><span class="tiny muted">desde el ' + esc(C.d(N.desde)) + '</span></div>' + K.map(k => '<div class="coob"><span>' + k[1] + '</span><b>' + N.hecho[k[0]] + ' / ' + N.objetivos[k[0]] + '</b></div>' + barra(N.hecho[k[0]], N.objetivos[k[0]])).join('') + '</div>' +
    '<div class="card"><h2>💶 Mis comisiones</h2>' + (c.pct ? '<div class="dpn"><div><b>' + C.eur0(c.mes) + '</b><span>este mes (' + String(c.pct).replace('.', ',') + ' % de ' + C.eur0(c.mesCobrado) + ' cobrado)</span></div><div><b>' + C.eur0(c.ano) + '</b><span>este año</span></div></div>' + (grande ? '<p class="tiny muted" style="margin:8px 0 0">Facturado a tu cartera este mes: ' + C.eur0(c.mesBase) + ' (cobrado ' + C.eur0(c.mesCobrado) + '). La comisión se calcula sobre lo cobrado, sin IVA.</p>' : '') : '<p class="small muted" style="margin:4px 0 0">Tu porcentaje aún no está definido. Facturado a tu cartera este mes: <b>' + C.eur0(c.mesBase) + '</b>.</p>') + '</div>' +
    '<p class="tiny muted">Tu cartera: ' + N.cartera.clientes + ' clientes y ' + N.cartera.prospectos + ' prospectos activos.</p>';
}
VIEWS.miscom = function () {
  if (!S.misN) { api('misNumeros', {}, 60000).then(x => { S.misN = x; if (route().name === 'miscom') render(); }).catch(e => toast(e.message, true)); return { title: 'Objetivos y comisiones', html: '<div class="card empty">Cargando…</div>' }; }
  return { title: 'Objetivos y comisiones', back: true, html: numerosHtml(S.misN, true), mount: () => { S.misN = null; } };
};
/* Inicio del comercial */
const _ini24 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  if (!isCom()) return _ini24(r);
  const m = me(), h = new Date().getHours(), sal = h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const html = '<h1 style="margin:4px 2px 2px">' + sal + ', ' + esc(String(m.nombre).split(' ')[0]) + '</h1><p class="small muted" style="margin:0 2px 10px">Primero las llamadas: citas por confirmar, presupuestos sin respuesta y seguimientos de hoy.</p>' +
    '<div id="mytk">' + (S.tk ? tkHtml(S.tk) : '') + '</div>' +
    '<div class="row" style="gap:8px;margin:10px 0"><a class="btn green grow" href="#/comercial/hoy">' + icon('target', 's') + 'Comercial de hoy</a><a class="btn ghost grow" href="#/miagenda">' + icon('calendar', 's') + 'Mi agenda</a></div>' +
    '<div id="comnum">' + (S.misN ? numerosHtml(S.misN) : '<div class="card empty">Cargando tus números…</div>') + '</div>';
  return { title: 'Inicio', html: html, mount: () => { tkLoad(); api('misNumeros', {}, 60000).then(x => { S.misN = x; const b = $('#comnum'); if (b) b.innerHTML = numerosHtml(x); }).catch(() => {}); } };
};
/* Ficha de la persona (dirección): objetivos y % de un comercial */
const _persona24 = VIEWS.persona;
VIEWS.persona = function (r) {
  const v = _persona24(r);
  const u = (S.data.users || []).find(x => x.id === r.id);
  if (!v || !v.html || !u || u.rol !== 'comercial' || !isDir() || !SRV424()) return v;
  const N = S.pnum && S.pnum.id === u.id ? S.pnum.n : null;
  const o = N ? N.objetivos : { llamadas: 40, reuniones: 3, presupuestos: 5, cierres: 2, pct: 0 };
  const box = '<div class="card"><h2>🎯 Objetivos semanales y comisión</h2><div class="two">' + [['llamadas', 'Llamadas'], ['reuniones', 'Reuniones empresas'], ['presupuestos', 'Presupuestos'], ['cierres', 'Cierres']].map(k => '<div><label class="f" style="margin-top:6px">' + k[1] + '</label><input class="in num" type="number" min="0" id="co_' + k[0] + '" value="' + o[k[0]] + '"></div>').join('') + '</div><label class="f">% de comisión sobre lo cobrado de su cartera (sin IVA)</label><input class="in num" id="co_pct" inputmode="decimal" value="' + String(o.pct || '').replace('.', ',') + '" placeholder="Por decidir"><button class="btn sm wide" id="cosv" style="margin-top:8px">Guardar objetivos</button>' + (N ? '<div style="margin-top:12px">' + numerosHtml(N) + '</div>' : '') + '</div>';
  v.html = v.html.replace('<div class="card"><div class="row between"><h2>' + icon('tasks2', 's') + ' Tareas</h2>', box + '<div class="card"><div class="row between"><h2>' + icon('tasks2', 's') + ' Tareas</h2>');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    if (!N) api('misNumeros', { id: u.id }, 60000).then(x => { S.pnum = { id: u.id, n: x }; render(); }).catch(() => {});
    const b = $('#cosv', el); if (b) b.onclick = async () => { const d = { id: u.id, pct: $('#co_pct', el).value }; ['llamadas', 'reuniones', 'presupuestos', 'cierres'].forEach(k => d[k] = $('#co_' + k, el).value); let x; if (await command(async () => { x = await api('comObjetivosSave', d); }, 'Objetivos guardados')) { S.pnum = { id: u.id, n: x }; render(); } };
  };
  return v;
};
/* Ficha de cliente (dirección): quién lo lleva */
const _ficha24 = VIEWS.ficha;
VIEWS.ficha = function (r) {
  const v = _ficha24(r);
  if (!v || !v.html || !isDir() || !SRV424() || !S.crm) return v;
  const cl = C.client(r.id); if (!cl) return v;
  const L = comerciales(); if (L.length < 2) return v;
  const cur = (cl.crm || {}).responsable || '';
  const box = '<div class="card cartera"><div class="row" style="gap:10px"><b style="white-space:nowrap">Lo lleva</b><select class="in" id="fresp"><option value="">Dirección (sin asignar)</option>' + L.map(x => '<option value="' + esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(x.nombre) + (x.rol === 'comercial' ? ' · comercial' : '') + '</option>').join('') + '</select></div><p class="tiny muted" style="margin:6px 0 0">Su comercial lo ve y lo gestiona (llamadas, confirmar citas, posventa). Tú lo ves todo.</p></div>';
  v.html = v.html.replace('<div class="nx2', box + '<div class="nx2');
  const m = v.mount;
  v.mount = el => { if (m) m(el); const s = $('#fresp', el); if (s) s.onchange = async () => { if (await command(async () => { await api('asignarCartera', { kind: 'cliente', ids: [cl.id], responsable: s.value }); await loadCrm(true); }, 'Asignado')) render(); }; };
  return v;
};
/* Agenda del limpiador: citas confirmadas en verde */
const _mag24 = VIEWS.miagenda;
VIEWS.miagenda = function (r) { const v = _mag24(r); if (v && v.html) v.html = v.html.replace(/✓ Confirmada/g, '<b style="color:var(--ok)">✓ Confirmada</b>').replace(/⏳ Sin confirmar todavía/g, '<b style="color:var(--warn)">⏳ Sin confirmar</b>'); return v; };

/* ================================================================== */
/* v4.25 · Presupuesto guiado (como la web), acuerdos con empresas,    */
/* quién limpia cada servicio y asignar cartera en bloque              */
/* ================================================================== */
const SRV425 = () => verGE(srvVer(), [4, 25, 0].join('.'));
/* Mismas tarifas que la web (el servidor recalcula siempre con las suyas) */
const PG = {
  RATES: [[149, 199, 349, 49, 89], [159, 219, 379, 59, 109], [179, 249, 429, 69, 129], [169, 229, 399, 69, 129], [189, 269, 449, 89, 159], [189, 269, 449, 89, 159], [209, 289, 479, 99, 179], [219, 309, 509, 109, 189]],
  NAMES: ['Mini camper', 'Camper mediana', 'Gran camper', 'Caravana pequeña', 'Caravana grande', 'Autocaravana perfilada', 'Autocaravana capuchina', 'Autocaravana integral'],
  CARS: [['Coche pequeño', [42.35, 72.60, 90.75, 121.00]], ['Coche mediano', [54.45, 90.75, 108.90, 145.20]], ['Coche grande / SUV', [66.55, 108.90, 133.10, 175.45]]],
  CSRV: ['Interior básico', 'Interior + exterior básico', 'Interior intensivo', 'Intensivo + exterior básico'],
  CEXT: { tap: ['Tapicería completa', 96.80], mal: ['Maletero profundo', 24.20], pel: ['Eliminación de pelos', 30.25] }, SEAT: 24.20,
  XT: { oz: ['Ozono', 49], pl: ['Recuperación de plásticos exteriores', 59], fr: ['Frigorífico con exceso de suciedad', 24.20] }
};
function pgPrecio(s) {
  const L = [], add = (c, i) => { if (i) L.push([c, Math.round(i * 100) / 100]); };
  if (s.tipo === 'coche') {
    const car = PG.CARS[s.v]; add(PG.CSRV[s.s] + ' · ' + car[0], car[1][s.s]);
    if (s.seats && s.ex.indexOf('tap') < 0) add(s.seats + ' × asiento textil', s.seats * PG.SEAT);
    s.ex.forEach(k => add(PG.CEXT[k][0], PG.CEXT[k][1]));
  } else {
    const r = PG.RATES[s.v]; let srv = s.s; if (srv === 0 && !(s.habitual && s.st === 0)) srv = 1; const inten = srv === 2;
    add(['Mantenimiento', 'Interior estándar', 'Interior intensivo'][srv] + ' · ' + PG.NAMES[s.v], r[srv]);
    if (srv && s.a) add('Antigüedad (+' + s.a + ' %)', r[srv] * s.a / 100);
    if (s.ex) add('Exterior ' + (s.ex === 1 ? 'básico' : 'intensivo'), r[s.ex + 2]);
    if (!inten) add({ 39: 'Tapicería: un asiento', 69: 'Tapicería: asientos de cabina', 129: 'Tapicería: cuatro plazas' }[s.seat] || '', s.seat);
    add({ 69: 'Colchón individual', 99: 'Colchón doble' }[s.bed] || '', s.bed);
    s.xt.forEach(x => { if (x === 'oz' && inten) return; add(PG.XT[x][0], PG.XT[x][1]); });
    if (s.w === 1) add('A domicilio (+10 %)', L.reduce((t, l) => t + l[1], 0) * 0.1);
  }
  const tot = L.reduce((t, l) => t + l[1], 0);
  return { L: L, total: Math.round(tot * (1 - (s.dto || 0) / 100) * 100) / 100 };
}
function presuGuiadoSheet(who) {
  who = who || {};
  const s = { tipo: 'auto', v: 1, a: 0, st: 0, s: 1, ex: 0, seat: 0, bed: 0, xt: [], w: 2, seats: 0, habitual: false, dto: 0 };
  const ch = (k, opts, multi) => '<div class="chips pgc" data-pk="' + k + '">' + opts.map(o => '<button type="button" data-pv="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
  const veh = PG.NAMES.map((n, i) => ['a' + i, n]).concat(PG.CARS.map((c, i) => ['c' + i, c[0]]));
  sheet('Presupuesto guiado' + (who.nombre ? ' · ' + who.nombre : ''), '<p class="small muted" style="margin-top:0">Ve preguntando al cliente y marcando. El precio es el mismo que en la web. Al crear, se guarda en su ficha con el PDF.</p>' +
    '<label class="f">Vehículo</label>' + ch('veh', veh) +
    '<div id="pgA"><label class="f">Antigüedad</label>' + ch('a', [[0, 'Hasta 5 años'], [10, 'De 5 a 10'], [25, 'Más de 10']]) +
    '<label class="f">¿Cómo está?</label>' + ch('st', [[0, 'Uso normal'], [1, 'Suciedad acumulada'], [2, 'Recuperación']]) +
    '<label class="f">Servicio</label>' + ch('s', [[0, 'Mantenimiento'], [1, 'Estándar'], [2, 'Intensiva (ozono incl.)']]) + '<label class="small" style="display:flex;gap:6px;align-items:center;margin-top:4px"><input type="checkbox" id="pghab"> Cliente habitual (permite mantenimiento)</label>' +
    '<label class="f">Exterior</label>' + ch('ex', [[0, 'No'], [1, 'Básico'], [2, 'Intensivo']]) +
    '<div id="pgSeat"><label class="f">Tapicería</label>' + ch('seat', [[0, 'No'], [39, 'Un asiento'], [69, 'Asientos cabina'], [129, 'Cuatro plazas']]) + '</div>' +
    '<label class="f">Colchón</label>' + ch('bed', [[0, 'No'], [69, 'Individual'], [99, 'Doble']]) +
    '<label class="f">Extras</label>' + ch('xt', [['oz', 'Ozono'], ['pl', 'Plásticos ext.'], ['fr', 'Frigorífico muy sucio']]) + '</div>' +
    '<div id="pgC" hidden><label class="f">Servicio</label>' + ch('cs', PG.CSRV.map((n, i) => [i, n])) + '<label class="f">Asientos textiles sueltos</label>' + ch('seats', [0, 1, 2, 3, 4, 5].map(n => [n, String(n)])) + '<label class="f">Extras</label>' + ch('cx', [['tap', 'Tapicería completa'], ['mal', 'Maletero'], ['pel', 'Pelos']]) + '</div>' +
    '<label class="f">Dónde</label>' + ch('w', [[2, 'Base San Martín'], [0, 'Recinto Alcalá'], [1, 'A domicilio (+10 %)']]) +
    '<label class="f">Descuento</label>' + ch('dto', [[0, 'Ninguno'], [5, '5 %'], [10, '10 %'], [15, '15 %'], [20, '20 %']]) +
    '<label class="f">Notas para el presupuesto (opcional)</label><textarea class="in" id="pgn" rows="2" placeholder="Lo quiere antes de Semana Santa, tiene perro…"></textarea>' +
    '<div class="pgtot" id="pgt"></div><div class="actions"><button class="btn ghost" id="pgman">Hacerlo a mano</button><button class="btn green" id="pgok">Crear presupuesto</button></div>', (sh, close) => {
      const on = () => {
        $$('.pgc', sh).forEach(c => { const k = c.dataset.pk; $$('[data-pv]', c).forEach(b => { const v = b.dataset.pv; let sel;
          if (k === 'veh') sel = (s.tipo === 'coche' ? 'c' : 'a') + s.v === v;
          else if (k === 'xt') sel = s.xt.indexOf(v) >= 0; else if (k === 'cx') sel = s.ex2 && s.ex2.indexOf(v) >= 0;
          else if (k === 'cs') sel = s.tipo === 'coche' && String(s.s) === v; else if (k === 'ex') sel = s.tipo !== 'coche' && String(s.ex) === v; else if (k === 's') sel = s.tipo !== 'coche' && String(s.s) === v;
          else sel = String(s[k]) === v; b.classList.toggle('on', !!sel); }); });
        $('#pgA', sh).hidden = s.tipo === 'coche'; $('#pgC', sh).hidden = s.tipo !== 'coche'; $('#pgSeat', sh).hidden = s.tipo === 'coche' || s.s === 2;
        const q = s.tipo === 'coche' ? { tipo: 'coche', v: s.v, s: s.s, seats: s.seats, ex: s.ex2 || [], w: s.w, dto: s.dto } : s;
        const P = pgPrecio(q);
        $('#pgt', sh).innerHTML = '<div class="small">' + P.L.map(l => '<div class="row between"><span>' + esc(l[0]) + '</span><span>' + C.eur(l[1]) + '</span></div>').join('') + (s.dto ? '<div class="row between"><span>Descuento ' + s.dto + ' %</span><span>−</span></div>' : '') + '</div><div class="row between" style="margin-top:6px"><b>Total con IVA</b><b class="pgbig">' + C.eur(P.total) + '</b></div>';
      };
      $$('.pgc [data-pv]', sh).forEach(b => b.onclick = () => {
        const k = b.parentNode.dataset.pk, v = b.dataset.pv;
        if (k === 'veh') { const coche = v[0] === 'c'; s.tipo = coche ? 'coche' : 'auto'; s.v = Number(v.slice(1)); if (coche) { s.s = Math.min(s.s, 3); s.ex2 = s.ex2 || []; } else if (s.s > 2) s.s = 1; }
        else if (k === 'xt') { const i = s.xt.indexOf(v); if (i >= 0) s.xt.splice(i, 1); else s.xt.push(v); }
        else if (k === 'cx') { s.ex2 = s.ex2 || []; const i = s.ex2.indexOf(v); if (i >= 0) s.ex2.splice(i, 1); else s.ex2.push(v); }
        else if (k === 'cs') s.s = Number(v); else s[k] = Number(v);
        on();
      });
      $('#pghab', sh).onchange = e => { s.habitual = e.target.checked; on(); };
      on();
      $('#pgman', sh).onclick = () => { close(); _quoteSheet25(null, who); };
      $('#pgok', sh).onclick = async () => {
        const sel = s.tipo === 'coche' ? { tipo: 'coche', v: s.v, s: s.s, seats: s.seats, ex: s.ex2 || [], w: s.w } : { tipo: 'auto', v: s.v, a: s.a, st: s.st, s: s.s, ex: s.ex, seat: s.s === 2 ? 0 : s.seat, bed: s.bed, xt: s.xt, w: s.w, habitual: s.habitual };
        let q; if (await command(async () => { q = await api('presuGuiado', { contacto: who.contacto || '', cliente: who.cliente || '', sel: sel, descuento: s.dto, notas: $('#pgn', sh).value }, 120000); await loadCrm(true); }, 'Presupuesto creado')) { close(); toast('Presupuesto ' + q.numero + ' · ' + C.eur(q.total) + ' guardado en su ficha'); render(); }
      };
    });
}
const _quoteSheet25 = quoteSheet;
quoteSheet = function (p, who) { if (!p && SRV425() && who && (who.contacto || who.cliente)) return presuGuiadoSheet(who); return _quoteSheet25(p, who); };

/* Ficha de cliente: acuerdo con la empresa */
const _ficha25 = VIEWS.ficha;
VIEWS.ficha = function (r) {
  const v = _ficha25(r);
  if (!v || !v.html || !SRV425() || !S.crm) return v;
  const cl = C.client(r.id); if (!cl) return v;
  const a = (cl.crm || {}).acuerdo, emp = cl.tipo === 'empresa';
  if (!a && !emp) return v;
  const row = (k, t) => a && a[k] ? '<div class="acr"><span>' + k_(t) + '</span><b>' + esc(a[k]) + '</b></div>' : '';
  function k_(t) { return esc(t); }
  const box = '<div class="card acuerdo"><div class="row between"><h2>🤝 Acuerdo</h2>' + (isDir() ? '<button class="btn sm ghost" id="faced">' + (a ? 'Editar' : 'Añadir') + '</button>' : '') + '</div>' +
    (a ? row('precio', 'Precio pactado') + row('incluye', 'Incluye') + row('aparte', 'Se cobra aparte') + row('condiciones', 'Condiciones') + '<p class="tiny muted" style="margin:6px 0 0">' + [a.desde && 'Desde ' + C.d(a.desde), a.revisar && 'Revisar el ' + C.d(a.revisar), a.por && 'por ' + a.por].filter(Boolean).join(' · ') + (a.revisar && a.revisar <= C.hoy() ? ' · <b style="color:var(--bad)">toca revisarlo</b>' : '') + '</p>' : '<p class="small muted" style="margin:4px 0 0">Sin acuerdo guardado. Apunta el precio pactado y qué incluye para que nadie se equivoque al presupuestar.</p>') + '</div>';
  v.html = v.html.replace('<div class="nx2', box + '<div class="nx2');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const b = $('#faced', el); if (b) b.onclick = () => sheet('Acuerdo con ' + cl.nombre, '<label class="f" style="margin-top:0">Precio pactado</label><input class="in" id="ap" value="' + esc((a || {}).precio || '') + '" placeholder="Ej.: precio fijo por vehículo + IVA">' +
      '<label class="f">Qué incluye</label><textarea class="in" id="ai" rows="2" placeholder="Ej.: interior completo y exterior básico">' + esc((a || {}).incluye || '') + '</textarea>' +
      '<label class="f">Qué se cobra aparte</label><textarea class="in" id="aa" rows="2" placeholder="Extras no pactados: ozono, tapicerías…">' + esc((a || {}).aparte || '') + '</textarea>' +
      '<label class="f">Condiciones (pago, plazos, volumen…)</label><textarea class="in" id="ac" rows="2">' + esc((a || {}).condiciones || '') + '</textarea>' +
      '<div class="two"><div><label class="f">Desde</label><input class="in" type="date" id="ad" value="' + esc((a || {}).desde || '') + '"></div><div><label class="f">Revisar el</label><input class="in" type="date" id="ar" value="' + esc((a || {}).revisar || '') + '"></div></div>' +
      '<p class="tiny muted">El documento firmado, guárdalo en su carpeta › Contratos y documentos.</p><div class="actions"><button class="btn" id="asv">Guardar acuerdo</button></div>', (sh, close) => {
        $('#asv', sh).onclick = async () => { if (await command(async () => { await api('acuerdoSave', { id: cl.id, acuerdo: { precio: $('#ap', sh).value, incluye: $('#ai', sh).value, aparte: $('#aa', sh).value, condiciones: $('#ac', sh).value, desde: $('#ad', sh).value, revisar: $('#ar', sh).value } }); await loadCrm(true); }, 'Acuerdo guardado')) { close(); render(); } };
      });
  };
  return v;
};
/* Servicio y reserva: comercial y quién limpia */
function equipoCard(kind, id) {
  return '<div class="card eqcard" id="eqc" data-k="' + kind + '" data-i="' + esc(id) + '"><p class="small muted" style="margin:0">Cargando equipo…</p></div>';
}
async function equipoLoad(el) {
  const box = $('#eqc', el); if (!box) return;
  const k = box.dataset.k, id = box.dataset.i, q = k === 'sol' ? { solicitud: id } : { servicio: id };
  let E; try { E = await api('equipoDe', q, 60000); } catch (e) { box.remove(); return; }
  const draw = () => {
    box.innerHTML = '<div class="row between" style="gap:8px;flex-wrap:wrap"><span class="small">👔 Comercial: <b>' + esc(E.comercial) + '</b></span><span class="small">🧽 Limpia: <b>' + esc(E.limpia.length ? E.limpia.map(x => x.nombre).join(', ') : 'Dirección') + '</b></span></div>' +
      (isDir() && E.equipo.length ? '<div class="chips" style="margin-top:8px">' + E.equipo.filter(x => x.rol !== 'comercial').map(x => '<button type="button" data-lw="' + esc(x.id) + '" class="' + (E.limpia.some(y => y.id === x.id) ? 'on' : '') + '">' + esc(E.equipo.filter(y => y.nombre.split(' ')[0] === x.nombre.split(' ')[0]).length > 1 ? x.nombre : x.nombre.split(' ')[0]) + '</button>').join('') + '</div><p class="tiny muted" style="margin:4px 0 0">Marca quién va a limpiar: le aparece en su agenda.</p>' : '') + (E.notasEquipo ? '<div class="eqnotas"><b>Ojo con esta empresa</b><p>' + esc(E.notasEquipo) + '</p></div>' : '');
    $$('[data-lw]', box).forEach(b => b.onclick = async () => { const ids = new Set(E.limpia.map(x => x.id)); if (ids.has(b.dataset.lw)) ids.delete(b.dataset.lw); else ids.add(b.dataset.lw); try { const r = await api('asignarLimpieza', Object.assign({ ids: Array.from(ids) }, q)); E.limpia = r.limpia.map((x, i) => ({ id: x, nombre: r.nombres[i] })); draw(); toast('Asignado'); } catch (e) { toast(e.message, true); } });
  };
  draw();
}
['servicio', 'solicitud'].forEach(name => {
  const v0 = VIEWS[name];
  VIEWS[name] = function (r) {
    const v = v0(r);
    if (!v || !v.html || !SRV425() || isClient() || !r.id) return v;
    v.html = equipoCard(name === 'solicitud' ? 'sol' : 'srv', r.id) + v.html;
    const m = v.mount; v.mount = el => { if (m) m(el); equipoLoad(el); };
    return v;
  };
});
/* Clientes: asignar cartera en bloque */
const _cli25 = VIEWS.clientes;
VIEWS.clientes = function (r) {
  const v = _cli25(r);
  if (!v || !v.html || !isDir() || !SRV425() || !S.crm || comerciales().length < 2) return v;
  v.html = v.html.replace('<div class="fpills cseg">', '<button class="btn ghost wide" id="cbulk" style="margin-top:10px">' + icon('users', 's') + 'Asignar cartera en bloque</button><div class="fpills cseg">');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const b = $('#cbulk', el); if (!b) return;
    b.onclick = () => {
      const filas = S.crm.clientes.filter(c => c.activo !== false).map(c => ({ k: 'cliente', id: c.id, n: c.nombre, t: c.tipo === 'empresa' ? 'Empresa' : 'Particular', resp: (c.crm || {}).responsable || '' })).concat(S.crm.contactos.filter(c => !c.cliente && ['Archivado', 'Perdido'].indexOf(c.fase) < 0).map(c => ({ k: 'contacto', id: c.id, n: c.nombre, t: (c.tipo === 'Particular' ? 'Particular' : 'Empresa') + ' · prospecto', resp: c.responsable || '' }))).sort((a, b) => a.n.localeCompare(b.n, 'es'));
      const sel = new Set();
      sheet('Asignar cartera', '<label class="f" style="margin-top:0">Asignar a</label><select class="in" id="bq">' + comerciales().map(u => '<option value="' + esc(u.id) + '">' + esc(u.nombre) + '</option>').join('') + '<option value="">Dirección (sin asignar)</option></select><div class="row" style="gap:8px;margin-top:8px"><input class="in grow" id="bf" placeholder="Filtrar…"><div class="chips"><button type="button" data-bt="Empresa">Empresas</button><button type="button" data-bt="Particular">Particulares</button></div></div><div class="list bql" id="bl"></div><div class="actions"><button class="btn" id="bok">Asignar</button></div>', (sh, close) => {
        let tf = '';
        const nom = id => (S.data.users.find(u => u.id === id) || {}).nombre || 'Dirección';
        const draw = () => { const f = norm($('#bf', sh).value); $('#bl', sh).innerHTML = filas.filter(x => (!f || norm(x.n).indexOf(f) >= 0) && (!tf || x.t.indexOf(tf) === 0)).slice(0, 300).map(x => '<label class="li" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-bx="' + x.k + ':' + esc(x.id) + '"' + (sel.has(x.k + ':' + x.id) ? ' checked' : '') + '><span class="grow"><b>' + esc(x.n) + '</b><br><span class="tiny muted">' + esc(x.t) + ' · lleva ' + esc(nom(x.resp)) + '</span></span></label>').join(''); $$('[data-bx]', sh).forEach(i => i.onchange = () => { if (i.checked) sel.add(i.dataset.bx); else sel.delete(i.dataset.bx); $('#bok', sh).textContent = 'Asignar ' + sel.size; }); };
        $('#bf', sh).oninput = draw; $$('[data-bt]', sh).forEach(x => x.onclick = () => { tf = tf === x.dataset.bt ? '' : x.dataset.bt; $$('[data-bt]', sh).forEach(y => y.classList.toggle('on', y.dataset.bt === tf)); draw(); }); draw();
        $('#bok', sh).onclick = async () => { if (!sel.size) return toast('Marca al menos una ficha.', true); const quien = $('#bq', sh).value, L = Array.from(sel), cl = L.filter(x => x.indexOf('cliente:') === 0).map(x => x.slice(8)), co = L.filter(x => x.indexOf('contacto:') === 0).map(x => x.slice(9)); if (await command(async () => { if (cl.length) await api('asignarCartera', { kind: 'cliente', ids: cl, responsable: quien }); if (co.length) await api('asignarCartera', { kind: 'contacto', ids: co, responsable: quien }); await loadCrm(true); }, sel.size + ' fichas asignadas a ' + nom(quien))) { close(); render(); } };
      });
    };
  };
  return v;
};

/* ================================================================== */
/* v4.26 · Ficha de empresa: números, previsión, vehículos, notas      */
/* para el equipo y consejo de Aurora                                  */
/* ================================================================== */
const SRV426 = () => verGE(srvVer(), [4, 26, 0].join('.'));
const _ficha26 = VIEWS.ficha;
VIEWS.ficha = function (r) {
  const v = _ficha26(r);
  if (!v || !v.html || !SRV426() || !S.crm) return v;
  const cl = C.client(r.id); if (!cl || cl.tipo !== 'empresa') return v;
  const ph = '<div id="femp"><div class="card"><p class="small muted" style="margin:0">Cargando números de la empresa…</p></div></div>';
  if (v.html.indexOf('<div class="card acuerdo">') >= 0) v.html = v.html.replace('<div class="card acuerdo">', ph + '<div class="card acuerdo">');
  else v.html = v.html.replace('<div class="nx2', ph + '<div class="nx2');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    // A las empresas no se les recomienda «próximo servicio»: piden según su volumen
    const cad = $('#fcad', el); if (cad) { const cd = cad.closest('.card'); if (cd) cd.hidden = true; }
    empresaLoad(el, cl);
  };
  return v;
};
async function empresaLoad(el, cl) {
  const box = $('#femp', el); if (!box) return;
  let E; try { E = await api('fichaEmpresa', { id: cl.id }, 60000); } catch (e) { box.innerHTML = ''; return; }
  const eur0 = n => C.eur(n).replace(/,00\s?€/, ' €');
  const kpi = (t, v, s) => '<div class="ekpi"><span>' + t + '</span><b>' + v + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>';
  const veh = E.vehiculos.slice(0, 8).map(x => '<div class="evh"><b>' + esc(x.matricula) + '</b><span>' + esc(x.vehiculo || '—') + '</span><small>' + x.veces + '× · ' + esc(C.d(x.ultimo)) + '</small></div>').join('');
  box.innerHTML = '<div class="card emp"><div class="row between"><h2>📊 Cómo va esta empresa</h2><span class="chip ' + (E.temporada === 'alta' ? 'ok' : E.temporada === 'baja' ? 'warn' : '') + '">Temporada ' + E.temporada + '</span></div>' +
    '<div class="ekpis">' + kpi('Facturado total', eur0(E.facturado), 'sin IVA · ' + E.facturas + ' facturas') + kpi('Este año', eur0(E.facturadoAnio), 'sin IVA') +
    kpi('Servicios', String(E.servicios), E.primero ? 'desde ' + C.d(E.primero) : '') + kpi('Media', (String(E.alMes).replace('.', ',')) + ' /mes', '≈ ' + E.alAnio + ' al año') +
    kpi('Previsión 12 meses', eur0(E.previsionAnio), 'a este ritmo, sin IVA') + kpi('Pendiente de cobro', eur0(E.pendiente || 0), 'con IVA') + kpi('Último servicio', E.ultimo ? C.d(E.ultimo) : '—', E.diasSinServicio != null ? 'hace ' + E.diasSinServicio + ' días' : '') + kpi('Suelen pedir', E.habitual ? (E.habitual <= 2 ? 'casi a diario' : 'cada ' + E.habitual + ' días') : '—', E.nVehiculos + ' vehículos distintos') + '</div>' +
    (E.aviso ? '<div class="eaviso">' + esc(E.aviso) + '</div>' : '') +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm soft grow" id="faur">✨ Pedir consejo a Aurora</button></div><div id="faurr"></div></div>' +
    '<div class="card"><div class="row between"><h2>🧽 Para el equipo</h2>' + (isDir() ? '<button class="btn sm ghost" id="fneq">' + (E.notasEquipo ? 'Editar' : 'Añadir') + '</button>' : '') + '</div>' +
    (E.notasEquipo ? '<p class="small" style="margin:6px 0 0;white-space:pre-wrap">' + esc(E.notasEquipo) + '</p>' : '<p class="small muted" style="margin:6px 0 0">Lo que el equipo debe tener en cuenta con esta empresa (cómo dejar los vehículos, a quién entregar llaves, qué no tocar…). Le sale al abrir cada servicio suyo.</p>') + '</div>' +
    '<div class="card"><div class="row between"><h2>🚐 Vehículos que hemos limpiado</h2><span class="small muted">' + E.nVehiculos + '</span></div>' + (veh ? '<div class="evhs">' + veh + '</div>' + (E.nVehiculos > 8 ? '<button class="btn sm ghost wide" id="fvall" style="margin-top:8px">Ver los ' + E.nVehiculos + '</button>' : '') : '<p class="small muted" style="margin:6px 0 0">Se irán guardando solos con cada servicio.</p>') + '</div>';
  const old = $('.kpis.k4', el); if (old) old.hidden = true;
  const ac = $('.acuerdo', el), emp = $('.emp', box); if (ac && emp) emp.after(ac);
  const b = $('#faur', box); if (b) b.onclick = () => sheet('Aurora · ' + cl.nombre, '<p class="small muted" style="margin-top:0">Conoce el acuerdo, los números y la temporada. Pregúntale lo que quieras o pulsa una idea.</p><div class="chips" id="aqs">' + ['¿Qué hago ahora con esta empresa?', '¿Podemos ajustar o subir el precio?', 'Idea de detalle para temporada baja', '¿Cómo le propongo que nos mande clientes?'].map(q => '<button type="button">' + q + '</button>').join('') + '</div><textarea class="in" id="aqt" rows="2" placeholder="O escribe tu pregunta…" style="margin-top:8px"></textarea><div class="actions"><button class="btn" id="aqok">Preguntar</button></div><div id="aqr"></div>', (sh) => {
    const ask = async q => { const out = $('#aqr', sh); out.innerHTML = '<p class="small muted">Aurora está pensando…</p>'; try { const r = await api('consejoEmpresa', { id: cl.id, pregunta: q }, 90000); out.innerHTML = '<div class="eaur">' + mdLite(r.texto) + '</div>'; } catch (e) { out.innerHTML = '<p class="small" style="color:var(--bad)">' + esc(e.message) + '</p>'; } };
    $$('#aqs button', sh).forEach(x => x.onclick = () => ask(x.textContent));
    $('#aqok', sh).onclick = () => { const q = $('#aqt', sh).value.trim(); if (!q) return toast('Escribe la pregunta.', true); ask(q); };
  });
  const ne = $('#fneq', box); if (ne) ne.onclick = () => sheet('Para el equipo · ' + cl.nombre, '<textarea class="in" id="net" rows="7" placeholder="Ej.: entregar llaves a Inma; los de alquiler llevan interior y exterior; no mover vehículos de exposición sin avisar…">' + esc(E.notasEquipo) + '</textarea><div class="actions"><button class="btn" id="nesv">Guardar</button></div>', (sh, close) => {
    $('#nesv', sh).onclick = async () => { if (await command(async () => { await api('notasEquipoSave', { id: cl.id, texto: $('#net', sh).value }); }, 'Guardado')) { close(); empresaLoad(el, cl); } };
  });
  const va = $('#fvall', box); if (va) va.onclick = () => sheet('Vehículos · ' + cl.nombre, '<input class="in" id="vf" placeholder="Buscar matrícula…"><div class="evhs" id="vl" style="margin-top:8px"></div>', sh => {
    const draw = () => { const f = $('#vf', sh).value.toUpperCase().replace(/\s+/g, ''); $('#vl', sh).innerHTML = E.vehiculos.filter(x => !f || x.matricula.indexOf(f) >= 0).map(x => '<div class="evh"><b>' + esc(x.matricula) + '</b><span>' + esc(x.vehiculo || '—') + '</span><small>' + x.veces + '× · ' + esc(C.d(x.ultimo)) + '</small></div>').join(''); };
    $('#vf', sh).oninput = draw; draw();
  });
}
function mdLite(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n').map(l => /^\s*[-•]\s+/.test(l) ? '<li>' + l.replace(/^\s*[-•]\s+/, '') + '</li>' : l ? '<p>' + l + '</p>' : '').join('').replace(/(<li>.*?<\/li>)+/g, x => '<ul>' + x + '</ul>'); }

/* ================================================================== */
/* v4.28 · Seguridad: dispositivos, actividad, cerrar todas las sesiones */
/* ================================================================== */
const SRV428 = () => verGE(srvVer(), [4, 28, 0].join('.'));
const _ajustes28 = VIEWS.ajustes;
VIEWS.ajustes = function (r) {
  const v = _ajustes28(r);
  if (!v || !v.html || !SRV428() || !me()) return v;
  const box = '<div class="card segu"><div class="row between"><h2>🔒 Seguridad</h2>' + (isDir() ? '<span class="chip ok">Dos pasos activado</span>' : '') + '</div>' +
    (isDir() ? '<div id="segb"><p class="small muted" style="margin:6px 0 0">Cargando…</p></div>' : '<p class="small muted" style="margin:6px 0 0">Si pierdes el móvil o crees que alguien conoce tu PIN, cierra todas tus sesiones y cambia el PIN.</p>') +
    '<button class="btn ghost wide" id="segall" style="margin-top:10px">' + icon('logout') + 'Cerrar sesión en todos mis dispositivos</button></div>';
  v.html = v.html.replace('<button class="btn danger wide" style="margin-top:12px" data-act="logout">', box + '<button class="btn danger wide" style="margin-top:12px" data-act="logout">');
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const all = $('#segall', el); if (all) all.onclick = async () => { if (!(await confirmSheet('¿Cerrar sesión en todos tus dispositivos?', 'Tendrás que volver a entrar con tu PIN en cada móvil u ordenador' + (isDir() ? ', y con el código del correo en los que no sean de confianza.' : '.'), 'Cerrar todas', true))) return; try { await api('cerrarTodo', {}); } catch (e) {} LS.del('token'); S.token = ''; location.reload(); };
    const sb = $('#segb', el); if (!sb) return;
    api('seguridad', {}, 60000).then(D2 => {
      const f = x => x ? new Date(x).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
      sb.innerHTML = '<div class="segst"><div><span>Copia diaria</span><b>' + f(D2.ultimaCopia) + '</b></div><div><span>Copia semanal</span><b>' + f(D2.ultimaSemanal) + '</b></div><div><span>PIN fallidos (30 min)</span><b' + (D2.fallos >= 10 ? ' style="color:var(--bad)"' : '') + '>' + D2.fallos + ' / ' + D2.bloqueo + '</b></div></div>' +
        '<h3 class="segh">Mis dispositivos de confianza</h3>' + (D2.dispositivos.length ? D2.dispositivos.map(x => '<div class="segli">📱 <b>' + esc(x.q) + '</b><span>desde ' + f(x.f) + '</span></div>').join('') : '<p class="small muted" style="margin:4px 0">Ninguno todavía: el próximo acceso pedirá código.</p>') +
        '<h3 class="segh">Actividad reciente</h3>' + D2.actividad.slice(0, 6).map(a => '<div class="segli"><b>' + esc(a.q) + '</b> ' + esc(a.a) + '<span>' + f(a.f) + '</span></div>').join('') +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm ghost" id="segact">Ver toda la actividad</button><button class="btn sm ghost" id="segeq">Cerrar sesiones de alguien del equipo</button></div>';
      $('#segact', sb).onclick = () => sheet('Actividad reciente', '<input class="in" id="saf" placeholder="Buscar persona o acción…"><div id="sal" style="margin-top:8px"></div>', sh => { const draw = () => { const q = norm($('#saf', sh).value); $('#sal', sh).innerHTML = D2.actividad.filter(a => !q || norm(a.q + ' ' + a.a).indexOf(q) >= 0).map(a => '<div class="segli"><b>' + esc(a.q) + '</b> ' + esc(a.a) + '<span>' + f(a.f) + '</span></div>').join('') || '<p class="small muted">Nada.</p>'; }; $('#saf', sh).oninput = draw; draw(); });
      $('#segeq', sb).onclick = () => sheet('Cerrar sesiones', '<p class="small muted" style="margin-top:0">Útil si alguien pierde el móvil o deja la empresa (para bajas definitivas, desactívalo en Equipo).</p>' + D2.equipo.filter(x => x.id !== me().id).map(x => '<div class="li" style="display:flex;align-items:center;gap:8px"><span class="grow"><b>' + esc(x.nombre) + '</b><br><span class="tiny muted">' + esc(x.rol) + '</span></span><button class="btn sm ghost" data-cx="' + esc(x.id) + '">Cerrar sesiones</button></div>').join(''), (sh, close) => { $$('[data-cx]', sh).forEach(b => b.onclick = async () => { if (await command(() => api('cerrarTodo', { id: b.dataset.cx }), 'Sesiones cerradas')) b.disabled = true; }); });
    }).catch(e => { sb.innerHTML = '<p class="small muted">' + esc(e.message) + '</p>'; });
  };
  return v;
};

/* ================================================================== */
/* v4.29 · Pendientes: mi lista de tareas internas (solo dirección)    */
/* ================================================================== */
const SRV429 = () => verGE(srvVer(), [4, 29, 0].join('.'));
const PEN_AREAS = [['Seguridad', '#b23b3b'], ['Web y Google', '#2a6fdb'], ['Captación', '#1f7a58'], ['Reuniones', '#7b52c2'], ['App', '#102d48'], ['Redes', '#d1507f'], ['Administración', '#a8842f']];
const PEN_QUIEN = ['Enrique', 'María', 'Claude'];
const penColor = a => (PEN_AREAS.find(x => x[0] === a) || [0, '#7a8a96'])[1];
const penDiaTxt = d => { if (!d) return 'Cuando pueda'; const x = new Date(d + 'T12:00:00'); const w = x.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', ''); return w + ' ' + d.slice(8, 10) + '/' + d.slice(5, 7); };
const penAddDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
S.pen = S.pen || LS.get('pen', null);
let _penP = null;
function penLoad(force) {
  if (_penP && !force) return _penP;
  _penP = api('penList', {}, 60000).then(L => { S.pen = L; LS.set('pen', L); return L; }).catch(e => { _penP = null; throw e; });
  return _penP;
}
function penRow(t, opts) {
  const hoy = C.hoy(), late = t.dia && t.dia < hoy && !t.hecho;
  return '<div class="penr' + (t.hecho ? ' done' : '') + (late ? ' late' : '') + '" data-pid="' + esc(t.id) + '">' +
    '<button type="button" class="penck" data-pck="' + esc(t.id) + '" aria-label="' + (t.hecho ? 'Desmarcar' : 'Marcar como hecha') + '">' + (t.hecho ? icon('check', 's') : '') + '</button>' +
    '<div class="pent" data-ped="' + esc(t.id) + '"><b>' + esc(t.tarea) + '</b><div class="penm">' +
    (t.area ? '<span class="pena" style="--c:' + penColor(t.area) + '">' + esc(t.area) + '</span>' : '') +
    (t.quien ? '<span>👤 ' + esc(t.quien) + '</span>' : '') + (t.donde ? '<span>📍 ' + esc(t.donde) + '</span>' : '') +
    ((opts && opts.dia) || late ? '<span' + (late ? ' class="penlate"' : '') + '>' + (late ? '⏰ ' : '📅 ') + esc(penDiaTxt(t.dia)) + '</span>' : '') +
    (t.min ? '<span>⏱ ' + (t.min >= 60 ? (Math.floor(t.min / 60) + ' h' + (t.min % 60 ? ' ' + t.min % 60 : '')) : t.min + ' min') + '</span>' : '') +
    (t.prioridad === 'Alta' ? '<span class="penprio">Alta</span>' : '') + (t.aplazada ? '<span class="penapl" title="Veces que ha pasado al día siguiente">↻ ' + t.aplazada + '</span>' : '') +
    (t.notas ? '<span title="' + esc(t.notas) + '">📝</span>' : '') + '</div></div></div>';
}
function penBind(el, redraw) {
  $$('[data-pck]', el).forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const t = (S.pen || []).find(x => x.id === b.dataset.pck); if (!t) return;
    t.hecho = !t.hecho; LS.set('pen', S.pen); redraw();
    if (t.hecho) toast('¡Hecha! ✓');
    try { await api('penSave', { id: t.id, hecho: t.hecho }); } catch (er) { t.hecho = !t.hecho; LS.set('pen', S.pen); redraw(); toast(er.message, true); }
  });
  $$('[data-ped]', el).forEach(b => b.onclick = () => penSheet((S.pen || []).find(x => x.id === b.dataset.ped), redraw));
}
function penSheet(t, redraw) {
  const nuevo = !t; t = t || { tarea: '', dia: '', area: '', quien: 'Enrique', donde: '', notas: '' };
  const hoy = C.hoy(), man = penAddDays(hoy, 1);
  let dia = t.dia || '', area = t.area || '', quien = t.quien || '', prio = t.prioridad || 'Media', mins = t.min || '';
  sheet(nuevo ? 'Nueva tarea' : 'Editar tarea',
    '<textarea class="in" id="ptt" rows="2" placeholder="¿Qué hay que hacer?">' + esc(t.tarea) + '</textarea>' +
    '<label class="f">Día</label><div class="chips" id="pdd">' + [['', 'Cuando pueda'], [hoy, 'Hoy'], [man, 'Mañana']].map(x => '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '<input type="date" class="in pendate" id="pdt" value="' + esc(dia) + '"></div>' +
    '<label class="f">Área</label><div class="chips" id="pda">' + PEN_AREAS.map(a => '<button type="button" data-v="' + esc(a[0]) + '" style="--c:' + a[1] + '" class="penchip">' + esc(a[0]) + '</button>').join('') + '</div>' +
    '<label class="f">Quién</label><div class="chips" id="pdq">' + PEN_QUIEN.map(q => '<button type="button" data-v="' + q + '">' + q + '</button>').join('') + '</div>' +
    (typeof SRV430 === 'function' && SRV430() ? '<label class="f">Prioridad</label><div class="chips" id="pdp">' + [['Alta', '🔴 Alta'], ['Media', '🟡 Media'], ['Baja', '⚪ Baja']].map(x => '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
      '<label class="f">Tiempo que lleva</label><div class="chips" id="pdm">' + [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h']].map(x => '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' : '') +
    '<label class="f">Dónde se hace</label><input class="in" id="pdw" value="' + esc(t.donde) + '" placeholder="Chat de la web, con Luis, WhatsApp…">' +
    '<label class="f">Notas</label><textarea class="in" id="pdn" rows="2" placeholder="Opcional">' + esc(t.notas) + '</textarea>' +
    '<div class="actions">' + (nuevo ? '' : '<button class="btn ghost danger" id="pdel">' + icon('trash', 's') + 'Eliminar</button>') + '<button class="btn" id="pok">' + (nuevo ? 'Añadir' : 'Guardar') + '</button></div>', (sh, close) => {
      const sel = () => {
        $$('#pdd [data-v]', sh).forEach(b => b.classList.toggle('on', b.dataset.v === dia)); $('#pdt', sh).value = dia;
        $$('#pda [data-v]', sh).forEach(b => b.classList.toggle('on', b.dataset.v === area));
        $$('#pdq [data-v]', sh).forEach(b => b.classList.toggle('on', b.dataset.v === quien));
        $$('#pdp [data-v]', sh).forEach(b => b.classList.toggle('on', b.dataset.v === prio));
        $$('#pdm [data-v]', sh).forEach(b => b.classList.toggle('on', Number(b.dataset.v) === Number(mins)));
      };
      $$('#pdp [data-v]', sh).forEach(b => b.onclick = () => { prio = b.dataset.v; sel(); });
      $$('#pdm [data-v]', sh).forEach(b => b.onclick = () => { mins = Number(mins) === Number(b.dataset.v) ? '' : Number(b.dataset.v); sel(); });
      $$('#pdd [data-v]', sh).forEach(b => b.onclick = () => { dia = b.dataset.v; sel(); });
      $('#pdt', sh).onchange = e => { dia = e.target.value; sel(); };
      $$('#pda [data-v]', sh).forEach(b => b.onclick = () => { area = area === b.dataset.v ? '' : b.dataset.v; sel(); });
      $$('#pdq [data-v]', sh).forEach(b => b.onclick = () => { quien = quien === b.dataset.v ? '' : b.dataset.v; sel(); });
      sel(); if (nuevo) setTimeout(() => $('#ptt', sh).focus(), 80);
      $('#pok', sh).onclick = async () => {
        const tarea = $('#ptt', sh).value.trim(); if (!tarea) return toast('Escribe la tarea.', true);
        const d = { tarea: tarea, dia: dia, area: area, quien: quien, donde: $('#pdw', sh).value, notas: $('#pdn', sh).value }; if ($('#pdp', sh)) { d.prioridad = prio; d.min = mins; } if (!nuevo) d.id = t.id;
        let r; if (await command(async () => { r = await api('penSave', d); }, nuevo ? 'Tarea añadida' : 'Guardado')) {
          S.pen = S.pen || []; const i = S.pen.findIndex(x => x.id === r.id); if (i >= 0) S.pen[i] = r; else S.pen.push(r); LS.set('pen', S.pen); close(); redraw();
        }
      };
      const dl = $('#pdel', sh); if (dl) dl.onclick = async () => { if (!(await confirmSheet('¿Eliminar esta tarea?', t.tarea, 'Eliminar', true))) return; if (await command(() => api('penDel', { ids: [t.id] }), 'Eliminada')) { S.pen = (S.pen || []).filter(x => x.id !== t.id); LS.set('pen', S.pen); close(); redraw(); } };
    });
}
/* Apartado «Pendientes» */
VIEWS.pendientes = function (r) {
  if (!isDir()) { location.hash = '#/inicio'; return { title: 'Pendientes', html: '' }; }
  if (!SRV429()) return { title: 'Pendientes', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.29 para usar Pendientes.</div>' };
  const st = LS.get('penf', { tab: 'hoy', area: '', quien: '' });
  const html = '<div class="pentabs seg" id="ptab">' + [['hoy', 'Hoy'], ['semana', 'Esta semana'], ['sin', 'Sin fecha'], ['todas', 'Todas'], ['hechas', 'Hechas']].map(x => '<button data-t="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' +
    '<div class="row" style="gap:8px;margin:10px 0"><select class="in" id="pfa"><option value="">Todas las áreas</option>' + PEN_AREAS.map(a => '<option>' + esc(a[0]) + '</option>').join('') + '</select><select class="in" id="pfq"><option value="">Todos</option>' + PEN_QUIEN.map(q => '<option>' + q + '</option>').join('') + '</select></div>' +
    '<div id="plist"><div class="card empty">Cargando…</div></div><button class="penfab" id="padd" aria-label="Añadir tarea">' + icon('plus') + '</button>';
  return { title: 'Pendientes', html: html, mount: el => {
    const hoy = C.hoy(), fin = penAddDays(hoy, 6);
    const draw = () => {
      $$('#ptab [data-t]', el).forEach(b => b.classList.toggle('on', b.dataset.t === st.tab)); $('#pfa', el).value = st.area; $('#pfq', el).value = st.quien;
      const box = $('#plist', el); if (!S.pen) return;
      let L = S.pen.filter(t => (!st.area || t.area === st.area) && (!st.quien || t.quien === st.quien));
      const pend = L.filter(t => !t.hecho);
      let out = '';
      const grupo = (titulo, arr, cls) => arr.length ? '<div class="pengr' + (cls ? ' ' + cls : '') + '"><h3>' + titulo + '<span>' + arr.length + '</span></h3><div class="card penc">' + arr.map(t => penRow(t)).join('') + '</div></div>' : '';
      const porDia = arr => { const D = {}; arr.forEach(t => { (D[t.dia] = D[t.dia] || []).push(t); }); return Object.keys(D).sort().map(d => grupo((d === hoy ? 'Hoy · ' : '') + penDiaTxt(d), D[d], d === hoy ? 'today' : '')).join(''); };
      const atras = pend.filter(t => t.dia && t.dia < hoy);
      if (st.tab === 'hoy') out = grupo('Atrasadas', atras, 'late') + grupo('Hoy · ' + penDiaTxt(hoy), pend.filter(t => t.dia === hoy), 'today');
      else if (st.tab === 'semana') out = grupo('Atrasadas', atras, 'late') + porDia(pend.filter(t => t.dia && t.dia >= hoy && t.dia <= fin));
      else if (st.tab === 'sin') out = grupo('Cuando pueda', pend.filter(t => !t.dia));
      else if (st.tab === 'todas') out = grupo('Atrasadas', atras, 'late') + porDia(pend.filter(t => t.dia && t.dia >= hoy)) + grupo('Cuando pueda', pend.filter(t => !t.dia));
      else { const H = L.filter(t => t.hecho).sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado))); out = H.length ? '<div class="row between" style="margin:4px 2px 8px"><span class="small muted">' + H.length + ' hechas</span><button class="btn sm ghost danger" id="pclr">' + icon('trash', 's') + 'Borrar todas las hechas</button></div><div class="card penc">' + H.map(t => penRow(t, { dia: true })).join('') + '</div>' : ''; }
      const resto = st.tab === 'hoy' ? pend.filter(t => t.dia && t.dia > hoy).length : 0;
      box.innerHTML = out || '<div class="card empty penempty">' + (st.tab === 'hechas' ? 'Todavía no has marcado ninguna.' : '🎉 Nada pendiente aquí.') + (resto ? '<br><span class="small muted">Tienes ' + resto + ' para los próximos días.</span>' : '') + '</div>';
      penBind(box, draw);
      const clr = $('#pclr', box); if (clr) clr.onclick = async () => { const ids = L.filter(t => t.hecho).map(t => t.id); if (!(await confirmSheet('¿Borrar ' + ids.length + ' tareas hechas?', 'Se eliminan también de la hoja de Google.', 'Borrar', true))) return; if (await command(() => api('penDel', { ids: ids }), 'Borradas')) { S.pen = S.pen.filter(t => ids.indexOf(t.id) < 0); LS.set('pen', S.pen); draw(); } };
    };
    $$('#ptab [data-t]', el).forEach(b => b.onclick = () => { st.tab = b.dataset.t; LS.set('penf', st); draw(); });
    $('#pfa', el).onchange = e => { st.area = e.target.value; LS.set('penf', st); draw(); };
    $('#pfq', el).onchange = e => { st.quien = e.target.value; LS.set('penf', st); draw(); };
    $('#padd', el).onclick = () => penSheet(null, draw);
    draw(); penLoad(true).then(draw).catch(e => { if (!S.pen) $('#plist', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  } };
};
/* Tarjeta «Pendientes de hoy» en Inicio */
const _ini29 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  const v = _ini29(r);
  if (!v || !v.html || !isDir() || !SRV429() || (typeof SRV430 === 'function' && SRV430())) return v;
  const card = '<div class="card penhoy" id="penhoy"><div class="row between"><h2>✅ Pendientes de hoy</h2><a class="small" href="#/pendientes">Ver todos ›</a></div><div id="penhl"><p class="small muted" style="margin:6px 0 0">Cargando…</p></div></div>';
  let i = v.html.indexOf('id="atender"'); if (i >= 0) i = v.html.lastIndexOf('<', i); else i = v.html.indexOf('<div class="card');
  v.html = i >= 0 ? v.html.slice(0, i) + card + v.html.slice(i) : card + v.html;
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const draw = () => {
      const box = $('#penhl', el); if (!box || !S.pen) return;
      const hoy = C.hoy(), L = S.pen.filter(t => !t.hecho && t.dia && t.dia <= hoy).sort((a, b) => a.dia < b.dia ? -1 : 1);
      const hechasHoy = S.pen.filter(t => t.hecho && t.dia === hoy).length, sin = S.pen.filter(t => !t.hecho && !t.dia).length;
      box.innerHTML = (L.length ? '<div class="penc">' + L.slice(0, 8).map(t => penRow(t)).join('') + '</div>' + (L.length > 8 ? '<p class="small muted" style="margin:6px 0 0">y ' + (L.length - 8) + ' más…</p>' : '') : '<p class="small" style="margin:6px 0 0">🎉 Nada pendiente para hoy' + (hechasHoy ? ' (' + hechasHoy + ' hechas)' : '') + '.</p>') +
        '<div class="row" style="gap:8px;margin-top:8px;align-items:center"><span class="small muted grow">' + (sin ? sin + ' «cuando pueda»' : '') + '</span><button class="btn sm ghost" id="penq">' + icon('plus', 's') + 'Añadir</button></div>';
      penBind(box, draw);
      $('#penq', box).onclick = () => penSheet(null, draw);
    };
    draw(); penLoad(true).then(draw).catch(() => { const b = $('#penhl', el); if (b && !S.pen) b.innerHTML = '<p class="small muted">No se han podido cargar.</p>'; });
  };
  return v;
};
/* Menú: «Pendientes» justo debajo de Inicio y Agenda (solo dirección) */
const _menu29 = menu15;
menu15 = function () {
  _menu29();
  if (!SRV429() || SIDE_ADMIN.some(x => Array.isArray(x) && x[0] === 'pendientes')) return;
  const i = SIDE_ADMIN.findIndex(x => Array.isArray(x) && x[0] === 'agenda');
  SIDE_ADMIN.splice(i >= 0 ? i + 1 : 1, 0, ['pendientes', 'tasks', 'Pendientes']);
};

/* ================================================================== */
/* v4.30 · Centro de mando de dirección: Mi día, Captación, Dinero,    */
/* Herramientas, Objetivos y Contenido. Menú por secciones.            */
/* ================================================================== */
const SRV430 = () => verGE(srvVer(), [4, 30, 0].join('.'));
Object.assign(ICONS, {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><path d="M16 13h2"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>'
});
const O30 = {
  hm: m => ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2),
  min: m => { m = Math.round(Number(m) || 0); if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r : ''); },
  horas: m => (Math.round((Number(m) || 0) / 6) / 10).toLocaleString('es-ES') + ' h',
  mes: i => ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'][i],
  mesL: i => ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][i],
  diaTxt: d => { const x = new Date(d + 'T12:00:00Z'), t = x.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); return t.charAt(0).toUpperCase() + t.slice(1); },
  tipo: { reunion: ['Reunión', '#7b52c2', '🤝'], servicio: ['Servicio', '#1f7a58', '🚐'], evento: ['Cita', '#2a6fdb', '📌'], viaje: ['Viaje', '#8a9ba4', '🚗'], familia: ['Familia', '#d9732b', '🏡'], captacion: ['Captación', '#ac812e', '🎯'], prep: ['Preparar', '#7b52c2', '📝'], solicitudes: ['Clientes', '#d1507f', '💬'], tarea: ['Tarea', '#102d48', '✅'] },
  k: n => { n = Number(n) || 0; return Math.abs(n) >= 1000 ? (Math.round(n / 100) / 10).toLocaleString('es-ES') + ' k€' : Math.round(n) + ' €'; }
};
/* ---------- Gráficas en SVG (sin librerías) ---------- */
function o30Bars(rows, opt) {
  opt = opt || {}; const sm = window.innerWidth < 640, W = sm ? 380 : 640, H = opt.h || (sm ? 230 : 220), P = { l: 44, r: 10, t: 14, b: 26 }, n = rows.length, iw = W - P.l - P.r, ih = H - P.t - P.b;
  const max = Math.max(1, ...rows.map(r => Math.max(...(r.v || []).map(Number), Number(r.obj) || 0, Number(r.min) || 0))) * 1.08;
  const y = v => P.t + ih - (Math.max(0, v) / max) * ih, bw = iw / n, series = (rows[0].v || []).length, gw = Math.min(30, bw * 0.72), sw = gw / series;
  let g = '';
  [0, .25, .5, .75, 1].forEach(f => { const v = max * f, yy = y(v); g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + yy + '" y2="' + yy + '" class="o30grid"/><text x="' + (P.l - 6) + '" y="' + (yy + 4) + '" class="o30ax" text-anchor="end">' + O30.k(v) + '</text>'; });
  rows.forEach((r, i) => {
    const cx = P.l + bw * i + bw / 2, x0 = cx - gw / 2;
    (r.v || []).forEach((v, k) => { const hh = Math.max(0, P.t + ih - y(v)); g += '<rect x="' + (x0 + sw * k + 1) + '" y="' + y(v) + '" width="' + Math.max(2, sw - 2) + '" height="' + hh + '" rx="3" fill="' + (opt.colors || ['#1f7a58', '#c8553d'])[k] + '"' + (r.hoy ? '' : ' opacity="' + (r.futuro ? .35 : .92) + '"') + '><title>' + esc(r.label + ': ' + C.eur0(v)) + '</title></rect>'; });
    if (r.obj) g += '<line x1="' + (cx - bw * .42) + '" x2="' + (cx + bw * .42) + '" y1="' + y(r.obj) + '" y2="' + y(r.obj) + '" class="o30obj"><title>Objetivo ' + esc(C.eur0(r.obj)) + '</title></line>';
    if (r.min) g += '<circle cx="' + cx + '" cy="' + y(r.min) + '" r="3" class="o30min"><title>Mínimo para no perder ' + esc(C.eur0(r.min)) + '</title></circle>';
    g += '<text x="' + cx + '" y="' + (H - 8) + '" class="o30ax' + (r.hoy ? ' on' : '') + '" text-anchor="middle">' + esc(r.label) + '</text>';
  });
  if (opt.line) { const pts = rows.map((r, i) => [P.l + bw * i + bw / 2, y(r.line)]).filter((p, i) => rows[i].line != null); if (pts.length > 1) g += '<polyline points="' + pts.map(p => p.join(',')).join(' ') + '" class="o30line"/>' + pts.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.6" class="o30dot"/>').join(''); }
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="o30chart" role="img" aria-label="' + esc(opt.aria || 'Gráfica') + '">' + g + '</svg>';
}
function o30Ring(pct, label, sub, color) {
  const p = Math.max(0, Math.min(100, pct || 0)), r = 44, c = 2 * Math.PI * r;
  return '<div class="o30ring"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="' + r + '" class="bg"/>' + (p > 0 ? '<circle cx="55" cy="55" r="' + r + '" class="fg" style="stroke:' + (color || 'var(--green)') + '" stroke-dasharray="' + (c * p / 100) + ' ' + c + '" transform="rotate(-90 55 55)"/>' : '') + '</svg><div><b>' + Math.round(pct || 0) + '%</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>';
}
function o30HBars(L, colors) {
  const max = Math.max(1, ...L.map(x => x.importe)), tot = L.reduce((t, x) => t + x.importe, 0) || 1;
  return '<div class="o30hb">' + L.map((x, i) => '<div class="r"><div class="row between"><span>' + esc(x.nombre) + '</span><b>' + C.eur0(x.importe) + ' <small>' + Math.round(x.importe / tot * 100) + '%</small></b></div><i><em style="width:' + (x.importe / max * 100) + '%;background:' + (colors ? colors[i % colors.length] : 'var(--green)') + '"></em></i></div>').join('') + '</div>';
}
const O30_PAL = ['#1f7a58', '#ac812e', '#2a6fdb', '#7b52c2', '#d1507f', '#102d48', '#c8553d', '#8a9ba4'];
function o30Tile(val, lab, cls, sub) { return '<div class="o30t' + (cls ? ' ' + cls : '') + '"><b>' + val + '</b><span>' + esc(lab) + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }

/* ---------- Datos de Mi día (con caché para que Inicio pinte al momento) ---------- */
S.midia = S.midia || LS.get('midia', null);
let _o30t = 0, _o30p = null;
function o30Load(force) {
  if (_o30p && !force) return _o30p;
  if (!force && S.midia && Date.now() - _o30t < 60000) return Promise.resolve(S.midia);
  _o30p = api('miDia', { resumen: true }, 60000).then(x => { S.midia = x; LS.set('midia', x); _o30t = Date.now(); _o30p = null; return x; }).catch(e => { _o30p = null; throw e; });
  return _o30p;
}
function o30Timeline(p, opts) {
  opts = opts || {};
  if (p.descanso) return '<div class="o30rest">🌿 <b>Día de descanso y familia.</b><span>' + (p.festivo ? 'Hoy no se trabaja: ' + esc((p.todoDia || []).join(', ')) + '. Lo pendiente pasa al siguiente día laborable.' : 'No hay reuniones ni nada importante retrasado.') + '</span></div>';
  const ahora = (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); })(), hoy = p.dia === C.hoy();
  const L = p.bloques.filter(b => b.tipo !== 'viaje' || opts.viajes !== false);
  const pend = (S.pen || []);
  const row = b => {
    const t = O30.tipo[b.tipo] || O30.tipo.tarea, pt = b.tipo === 'tarea' ? pend.find(x => x.id === b.ref) : null, hecho = pt ? pt.hecho : b.hecho;
    const now = hoy && ahora >= b.ini && ahora < b.fin;
    return '<div class="o30b t-' + b.tipo + (hecho ? ' done' : '') + (now ? ' now' : '') + (b.opcional ? ' opt' : '') + '" style="--c:' + t[1] + '"' + (b.enlace ? ' data-go="' + esc(b.enlace) + '"' : '') + (b.tipo === 'tarea' ? ' data-ped="' + esc(b.ref) + '"' : '') + '>' +
      '<div class="h"><b>' + esc(b.h0) + '</b><span>' + esc(b.h1) + '</span></div><i class="bar"></i>' +
      '<div class="c"><div class="row" style="gap:6px;align-items:flex-start">' + (b.tipo === 'tarea' ? '<button type="button" class="penck sm" data-pck="' + esc(b.ref) + '" aria-label="Hecha">' + (hecho ? icon('check', 's') : '') + '</button>' : '<span class="em">' + t[2] + '</span>') +
      '<div class="grow"><b>' + esc(b.titulo) + '</b><div class="small muted">' + [t[0] + ' · ' + O30.min(b.fin - b.ini), b.detalle, b.lugar ? '📍 ' + b.lugar : '', b.viaje && b.tipo !== 'viaje' ? '🚗 ' + O30.min(b.viaje) + ' de viaje' + (b.estimado ? ' (aprox.)' : '') : '', b.atrasada ? '⏰ retrasada' : '', b.aplazada ? '↻ ' + b.aplazada : ''].filter(Boolean).map(esc).join(' · ') + '</div></div>' +
      (b.prioridad === 'Alta' && b.tipo === 'tarea' ? '<span class="penprio">Alta</span>' : '') + '</div></div></div>';
  };
  const fuera = p.fuera.length ? '<div class="o30fuera">🚗 Fuera de casa: ' + p.fuera.map(f => f[0] + '–' + f[1]).join(', ') + '</div>' : '';
  const libres = p.libres.filter(f => true).map(f => f[0] + '–' + f[1]);
  const avisos = (p.avisos || []).map(a => '<div class="o30fam">⚠️ <b>' + esc(a.titulo) + '</b> <small>' + esc(a.hora) + '</small><span>' + esc(a.texto) + '</span></div>').join('');
  const hechos = (p.hechos || []).length ? '<div class="o30hechos">✅ <b>Hecho hoy (' + p.hechos.length + ')</b>' + p.hechos.map(h => '<span>' + esc(h.titulo) + '</span>').join('') + '</div>' : '';
  return avisos + fuera + '<div class="o30tl">' + (L.length ? L.map(row).join('') : '<p class="small muted">Nada planificado.</p>') + '</div>' +
    (p.nocabe.length ? '<div class="o30no"><b>⏭ No cabe hoy (' + p.nocabe.length + ')</b>' + p.nocabe.map(x => '<div class="li"><span>' + esc(x.titulo) + '</span><small>' + esc(O30.min(x.min) + (x.pasa ? ' · pasa al ' + penDiaTxt(x.pasa) : '')) + '</small></div>').join('') + '<p class="tiny muted">Al terminar tu jornada, lo que no hayas hecho pasa solo al siguiente día laborable.</p></div>' : '') + hechos +
    (libres.length && !opts.corto ? '<p class="tiny muted" style="margin-top:6px">Huecos libres: ' + esc(libres.join(', ')) + '</p>' : '');
}
function o30Bind(el, redraw) {
  $$('[data-go]', el).forEach(b => b.onclick = e => { if (e.target.closest('[data-pck]')) return; location.hash = b.dataset.go; });
  penBind(el, redraw);
}
function o30Kpis(x) {
  const p = x.plan, h = x.hoy || {}, mes = h.mes || {}, pct = mes.objetivo ? Math.round(mes.ingresos / mes.objetivo * 100) : null;
  const tareas = p.bloques.filter(b => b.tipo === 'tarea' && !b.opcional).length;
  return '<div class="o30tiles">' +
    o30Tile(O30.horas(p.min.libre), 'libres hoy', p.min.libre < 30 ? 'warn' : 'ok', 'de ' + O30.horas(p.min.jornada) + ' de jornada') +
    o30Tile(tareas + (p.nocabe.length ? ' <small>+' + p.nocabe.length + '</small>' : ''), 'tareas que caben', p.nocabe.length ? 'warn' : '', p.nocabe.length ? p.nocabe.length + ' pasan a otro día' : 'todo cabe') +
    o30Tile(p.min.fuera ? O30.horas(p.min.fuera) : 'En casa', 'fuera de casa', '', p.fuera.length ? p.fuera.map(f => f[0] + '–' + f[1]).join(', ') : 'sin desplazamientos') +
    o30Tile(C.eur0(mes.ingresos), 'facturado este mes', pct != null && pct < 50 ? 'warn' : 'ok', mes.objetivo ? pct + ' % de ' + C.eur0(mes.objetivo) : 'sin IVA') + '</div>';
}
function o30Noche(h) {
  if (!h) return '';
  const c = h.cuenta || {}, b = h.borradores || {};
  const it = [['Captación', '🎯', 'búsqueda nocturna'], ['Recordatorio', '🔔', 'recordatorios enviados'], ['Reactivación', '♻️', 'clientes invitados a volver'], ['Urgente', '🔴', 'empresas nuevas'], ['Cobro', '💳', 'cobros próximos'], ['Cierre', '⏭', 'cierre del día'], ['Reseña', '⭐', c['Reseña'] > 1 ? 'reseñas' : 'reseña'], ['Temporada', '📅', 'avisos de temporada'], ['Baja', '🔕', 'no quiere más avisos']].filter(x => c[x[0]]);
  const cap = (h.items || []).find(x => x.tipo === 'Captación');
  return '<div class="card o30noche"><div class="row between"><h2>🌙 Mientras no estabas</h2><span class="tiny muted">desde ' + esc(new Date(h.desde).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' })) + '</span></div>' +
    (it.length ? '<div class="o30chips">' + it.map(x => '<span>' + x[1] + ' <b>' + c[x[0]] + '</b> ' + x[2] + '</span>').join('') + '</div>' : '<p class="small muted" style="margin-top:6px">Noche tranquila: no ha entrado nada nuevo.</p>') +
    (cap ? '<p class="small" style="margin-top:6px">' + esc(cap.texto) + '</p>' : '') +
    (b.programadosHoy ? '<p class="small" style="margin-top:6px">🕘 <b>' + b.programadosHoy + '</b> ' + (b.programadosHoy > 1 ? 'correos programados' : 'correo programado') + ' para hoy · <a href="#/captacion">ver</a></p>' : '') + '<div class="o30cta">' + (b.captacion ? '<a class="btn sm" href="#/captacion">✉️ Revisar ' + b.captacion + (b.captacion > 1 ? ' correos' : ' correo') + ' de captación</a>' : '') + (b.solicitudes ? '<a class="btn sm ghost" href="#/captacion">💬 ' + b.solicitudes + (b.solicitudes > 1 ? ' respuestas preparadas' : ' respuesta preparada') + '</a>' : '') + '</div>' +
    ((h.cobros || []).length || (h.pocosCreditos || []).length ? '<div class="o30chips warnc">' + (h.cobros || []).map(x => '<span>💳 ' + esc(x.nombre) + ' · ' + C.eur(x.coste) + ' · ' + esc(penDiaTxt(x.dia)) + '</span>').join('') + (h.pocosCreditos || []).map(x => '<span>⚠️ ' + esc(x.nombre) + ': quedan ≈ ' + x.quedan + ' ' + esc(x.unidad || '') + '</span>').join('') + '</div>' : '') + '</div>';
}
function o30Urg(h, el) {
  if (!h || !(h.urgentes || []).length) return '';
  return '<div class="card o30urg"><div class="row between"><h2>🔴 Urgente · empresas nuevas</h2><button class="btn sm ghost" data-urgok>Visto</button></div>' + h.urgentes.map(u => '<a class="li" href="' + esc(u.enlace || '#/comercial') + '"><span>' + esc(u.texto) + '</span><small>' + esc(new Date(u.fecha).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' })) + '</small></a>').join('') + '</div>';
}
function o30Hero(x) {
  const h = new Date().getHours(), m = me(), saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  return '<div class="o30hero"><div><small>' + esc(O30.diaTxt(x.plan.dia)) + '</small><h1>' + saludo + ', ' + esc(String(m.nombre || '').split(' ')[0]) + '</h1><p>' + (x.plan.descanso ? 'Hoy toca descansar 🌿' : 'Tu jornada: ' + esc(x.plan.ventana[0] + ' – ' + x.plan.ventana[1]) + (x.plan.desde && x.plan.desde > x.plan.ventana[0] && x.plan.desde < x.plan.ventana[1] ? ' · plan recolocado desde las ' + esc(x.plan.desde) : '')) + (x.plan.todoDia.length ? ' · ' + esc(x.plan.todoDia.join(', ')) : '') + '</p></div><a class="btn sm ghost" href="#/midia">' + icon('calendar', 's') + 'Semana y ajustes</a></div>';
}
/* Inicio de dirección: Mi día arriba del todo */
const _ini30 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  const v = _ini30(r);
  if (!v || !v.html || !isDir() || !SRV430()) return v;
  v.title = 'Mi día';
  v.html = v.html.replace(/<div class="row between" style="margin:2px 2px 12px"><div><h1>[^<]*<\/h1><p class="muted small">[^<]*<\/p><\/div><\/div>/, '');
  v.html = '<div id="o30day">' + (S.midia ? o30DayHtml(S.midia) : '<div class="card empty">Preparando tu día…</div>') + '</div>' + v.html;
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const draw = () => { const b = $('#o30day', el); if (!b || !S.midia) return; b.innerHTML = o30DayHtml(S.midia); o30DayBind(b, draw); };
    draw();
    Promise.all([o30Load(), penLoad().catch(() => null)]).then(draw).catch(e => { const b = $('#o30day', el); if (b && !S.midia) b.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  };
  return v;
};
function o30DayHtml(x) {
  return o30Hero(x) + o30Urg(x.hoy) + rc48Dia(x.hoy) + o30Kpis(x) +
    '<div class="card o30plan"><div class="row between"><h2>🗓️ Tu plan de hoy</h2><div class="row" style="gap:6px"><button class="btn sm ghost" data-o30add>' + icon('plus', 's') + 'Tarea</button><a class="small" href="#/pendientes">Pendientes ›</a></div></div>' + o30Timeline(x.plan, { corto: true }) + '</div>' + o30Noche(x.hoy);
}
function o30DayBind(b, draw) {
  o30Bind(b, () => { draw(); o30Load(true).then(draw).catch(() => {}); });
  const a = $('[data-o30add]', b); if (a) a.onclick = () => penSheet(null, () => { o30Load(true).then(draw).catch(() => {}); });
  const u = $('[data-urgok]', b); if (u) u.onclick = async () => { if (await command(() => api('hoyVisto', { urgentes: true }), 'Marcado como visto')) { S.midia.hoy.urgentes = []; draw(); } };
  if (S.midia && S.midia.hoy && !b._visto) { b._visto = 1; setTimeout(() => api('hoyVisto', {}).catch(() => {}), 4000); }
}

/* ---------- Mi día: semana, otro día y ajustes del horario ---------- */
VIEWS.midia = function () {
  if (!isDir() || !SRV430()) return { title: 'Mi día', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.30.</div>' };
  const st = { dia: S.o30dia || C.hoy() };
  return { title: 'Mi día y semana', back: true, html: '<div id="o30w"><div class="card empty">Cargando…</div></div><div id="o30d"></div>', mount: el => {
    const pintaSemana = w => {
      const max = Math.max(1, ...w.dias.map(d => d.min.jornada));
      $('#o30w', el).innerHTML = '<div class="card"><div class="row between"><h2>Tu semana</h2><button class="btn sm ghost" id="o30cfg">' + icon('sliders', 's') + 'Horario y ajustes</button></div><div class="o30week">' + w.dias.map(d => {
        const tot = d.min.jornada || 1, oc = d.min.ocupado / tot * 100, pl = d.min.planificado / tot * 100;
        return '<button class="o30wd' + (d.dia === st.dia ? ' on' : '') + (d.descanso ? ' rest' : '') + '" data-d="' + d.dia + '"><small>' + esc(penDiaTxt(d.dia).replace(/\/\d+$/, '')) + '</small><i style="height:' + Math.round(d.min.jornada / max * 100) + '%">' + (d.descanso ? '' : '<em class="oc" style="height:' + oc + '%"></em><em class="pl" style="height:' + pl + '%"></em>') + '</i><b>' + (d.descanso ? '🌿' : O30.horas(d.min.libre)) + '</b><span>' + (d.descanso ? 'descanso' : 'libres') + (d.nocabe ? ' · ⚠️' + d.nocabe : '') + '</span></button>';
      }).join('') + '</div><div class="o30leg"><span><i style="background:#7b52c2"></i>Citas y viajes</span><span><i style="background:#ac812e"></i>Trabajo planificado</span><span><i style="background:#e2e8eb"></i>Libre</span></div></div>';
      $$('[data-d]', el).forEach(b => b.onclick = () => { st.dia = b.dataset.d; S.o30dia = st.dia; $$('[data-d]', el).forEach(x => x.classList.toggle('on', x === b)); dia(); });
      $('#o30cfg', el).onclick = () => o30Cfg(() => { semana(); dia(); });
    };
    const dia = async () => {
      const box = $('#o30d', el); box.innerHTML = '<div class="card empty">Cargando…</div>';
      try { const x = await api('miDia', { dia: st.dia }, 60000); await penLoad().catch(() => null); const draw = () => { box.innerHTML = '<div class="card"><h2 style="margin-bottom:8px">' + esc(O30.diaTxt(st.dia)) + '</h2>' + o30Timeline(x.plan) + '</div>'; o30Bind(box, draw); }; draw(); }
      catch (e) { box.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }
    };
    const semana = () => api('miSemana', { desde: C.hoy() }, 60000).then(pintaSemana).catch(e => { $('#o30w', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
    semana(); dia();
  } };
};
function o30Cfg(done) {
  const c = (S.midia && S.midia.cfg) || { lv: ['09:15', '16:00'], fs: ['09:00', '14:00'], captacion: 90, prep: 45, margen: 10, base: 'San Martín de la Vega, Madrid' };
  sheet('Horario y ajustes', '<p class="small muted">La app usa esto para repartir tu día y para marcar tu calendario de Google («Trabajando en casa» y los viajes), así la app de casa sabe cuándo estás trabajando.</p>' +
    '<label class="f">Lunes a viernes</label><div class="row" style="gap:8px"><input class="in" type="time" id="c1" value="' + esc(c.lv[0]) + '"><input class="in" type="time" id="c2" value="' + esc(c.lv[1]) + '"></div>' +
    '<label class="f">Sábado y domingo (solo reuniones y lo importante retrasado)</label><div class="row" style="gap:8px"><input class="in" type="time" id="c3" value="' + esc(c.fs[0]) + '"><input class="in" type="time" id="c4" value="' + esc(c.fs[1]) + '"></div>' +
    '<div class="row" style="gap:8px"><div class="grow"><label class="f">Captación al día (min)</label><input class="in" type="number" id="c5" value="' + esc(c.captacion) + '"></div><div class="grow"><label class="f">Preparar reunión (min)</label><input class="in" type="number" id="c6" value="' + esc(c.prep) + '"></div></div>' +
    '<div class="row" style="gap:8px"><div class="grow"><label class="f">Margen antes de salir (min)</label><input class="in" type="number" id="c7" value="' + esc(c.margen) + '"></div><div class="grow"><label class="f">Sales desde</label><input class="in" id="c8" value="' + esc(c.base) + '"></div></div>' +
    '<p class="tiny muted" style="margin-top:8px">Truco: en la descripción de una reunión del calendario escribe <b>[preparar 90]</b> para darle 90 minutos de preparación, o <b>[sin preparar]</b> si no hace falta.</p>' +
    '<div class="actions"><button class="btn ghost" id="csync">' + icon('refresh', 's') + 'Recalcular calendario</button><button class="btn" id="cok">Guardar</button></div>', (sh, close) => {
      $('#cok', sh).onclick = async () => {
        const d = { lv: [$('#c1', sh).value, $('#c2', sh).value], fs: [$('#c3', sh).value, $('#c4', sh).value], captacion: $('#c5', sh).value, prep: $('#c6', sh).value, margen: $('#c7', sh).value, base: $('#c8', sh).value };
        let r; if (await command(async () => { r = await api('planCfgSave', d, 90000); }, 'Guardado y calendario actualizado')) { if (S.midia) S.midia.cfg = r.cfg; o30Load(true).catch(() => {}); close(); if (done) done(); }
      };
      $('#csync', sh).onclick = async () => { let r; if (await command(async () => { r = await api('calSyncAhora', {}, 90000); }, '')) toast('Calendario al día · ' + r.creados + ' marcas nuevas'); };
    });
}

/* ---------- Captación: correos preparados para aprobar ---------- */
VIEWS.captacion = function () {
  if (!isDir() || !SRV430()) return { title: 'Captación', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.30.</div>' };
  const st = { tab: 'pend' };
  return { title: 'Captación', html: '<div id="cpx"><div class="card empty">Cargando…</div></div>', mount: el => {
    let x = S.o30bor || null;
    const draw = () => {
      if (!x) return;
      const e = x.embudo || {}, P = x.pendientes;
      const cap = P.filter(b => b.tipo !== 'Solicitud'), sol = P.filter(b => b.tipo === 'Solicitud');
      $('#cpx', el).classList.toggle('v50', !!x._viejo);
      $('#cpx', el).innerHTML = '<div class="o30tiles">' + o30Tile(e.nuevas, 'empresas por contactar', '', 'en tu lista') + o30Tile(e.contactadas, 'contactadas', '', 'esperando respuesta') + o30Tile(e.presupuesto, 'con presupuesto', '', '') + o30Tile(e.ganadas, 'ganadas', 'ok', '') + '</div>' +
        '<div class="card"><div class="row between" style="gap:8px;flex-wrap:wrap"><div><h2>🎯 Preparado para ti</h2><p class="small muted">' + (x.ultimaBusqueda ? 'Última búsqueda: ' + esc(new Date(x.ultimaBusqueda.fecha).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })) + ' · ' + x.ultimaBusqueda.n + ' empresas nuevas' : 'Las empresas nuevas y su correo aparecen aquí.') + '</p>' + (x.objetivo ? '<p class="small" style="margin-top:4px">🌙 Esta noche: <b>' + x.objetivo.n + '</b> correos' + (x.objetivo.nl != null ? ' y <b>' + x.objetivo.nl + '</b> llamadas' : '') + ' nuevas' + (x.objetivo.pendientes || x.objetivo.pendientesLl ? ' (tienes ' + [x.objetivo.pendientes ? x.objetivo.pendientes + ' correos' : '', x.objetivo.pendientesLl ? x.objetivo.pendientesLl + ' llamadas' : ''].filter(Boolean).join(' y ') + ' sin hacer)' : '') + ' · <a href="#" id="cpcfg">ajustar</a></p>' : '') + '</div><div class="row" style="gap:6px"><button class="btn sm ghost" id="cpgen">' + icon('spark', 's') + 'Preparar 5 más</button></div></div>' +
        '<div class="seg pentabs" style="margin-top:10px"><button data-t="pend" class="' + (st.tab === 'pend' ? 'on' : '') + '">✉️ Correos (' + P.length + ((x.programados || []).length ? ' · 🕘 ' + x.programados.length : '') + ')</button>' + (x.llamadas ? '<button data-t="llam" class="' + (st.tab === 'llam' ? 'on' : '') + '">📞 Llamadas (' + (x.llamadas.length + (x.programadas || []).length) + ')</button>' : '') + '<button data-t="hechos" class="' + (st.tab === 'hechos' ? 'on' : '') + '">Hechos</button></div></div>' +
        (st.tab === 'llam' ? llHtml(x) : st.tab === 'pend' ? (sol.length ? '<h3 class="o30h3">💬 Respuestas a clientes (' + sol.length + ')</h3>' + sol.map(cpCard).join('') : '') + capProgHtml(x) + (cap.length ? '<div class="row between" style="margin:14px 2px 6px;gap:8px;flex-wrap:wrap"><h3 class="o30h3" style="margin:0">✉️ Empresas (' + cap.length + ')</h3>' + (SRV447() ? '<button class="btn sm" id="cpall">🕘 Programar todos los aprobados</button>' : '') + '</div>' + cap.map(cpCard).join('') : '') + (!P.length && !(x.programados || []).length ? '<div class="card empty">Todo revisado.</div>' : '')
          : '<div class="card"><div class="list">' + (x.hechos.length ? x.hechos.map(b => '<div class="li"><div class="grow"><b>' + esc(b.nombre) + '</b><div class="small muted">' + esc(b.asunto) + '</div></div><span class="chip ' + (b.estado === 'Enviado' ? 'ok' : b.estado === 'Omitido' ? 'warn' : '') + '" title="' + esc(b.motivo || '') + '">' + esc(b.estado === 'Omitido' ? 'Ya contactada' : b.estado + (b.pdf ? ' + PDF' : '')) + '</span></div>').join('') : '<p class="small muted">Aún nada.</p>') + '</div></div>');
      $$('[data-t]', el).forEach(b => b.onclick = () => { st.tab = b.dataset.t; draw(); });
      const cf = $('#cpcfg', el); if (cf) cf.onclick = e => { e.preventDefault(); if (x.objetivo && x.objetivo.llamadas != null) return llCfg(x, draw); sheet('Correos por noche', '<p class="small muted">Cada noche se preparan los del tope menos los que sigan sin revisar. Si se acumulan las llamadas de seguimiento, prepara menos.</p><div class="row" style="gap:8px"><div class="grow"><label class="f">Tope por noche</label><input class="in" type="number" id="k1" value="' + x.objetivo.tope + '"></div><div class="grow"><label class="f">Después, tope de</label><input class="in" type="number" id="k3" value="5"></div></div><label class="f">Hasta el día</label><input class="in" type="date" id="k2" value="2026-12-24"><div class="actions"><button class="btn" id="kok">Guardar</button></div>', (sh, close) => { $('#kok', sh).onclick = async () => { let r; if (await command(async () => { r = await api('capCfgSave', { cap: $('#k1', sh).value, hasta: $('#k2', sh).value, despues: $('#k3', sh).value }); }, 'Guardado')) { x.objetivo = r.objetivo; close(); draw(); } }; }); };
      $('#cpgen', el).onclick = async () => { let r; if (await command(async () => { r = await api('borGenerar', { n: 5 }, 280000); }, '')) { toast(r.nuevos + r.reintentos ? 'Preparados ' + (r.nuevos + r.reintentos) + ' correos' : 'No quedan empresas nuevas con correo: busca más en Comercial'); load(); } };
      $$('[data-send]', el).forEach(b => b.onclick = async () => {
        const id = b.dataset.send, card = b.closest('.cpc');
        const d = { id: id, asunto: ($('[data-as]', card) || {}).value, texto: $('[data-tx]', card).value, pdf: !!($('[data-pdf]', card) || {}).checked };
        if (await command(() => api('borSend', d, 60000), 'Enviado ✓')) { x.pendientes = x.pendientes.filter(z => z.id !== id); S.o30bor = x; draw(); }
      });
      progBind(el, x, () => load());
      $$('[data-skip]', el).forEach(b => b.onclick = async () => { const id = b.dataset.skip; if (await command(() => api('borDescartar', { id: id }), 'Descartado')) { x.pendientes = x.pendientes.filter(z => z.id !== id); S.o30bor = x; draw(); } });
      llBind(el, x, () => load());
    };
    const load = () => api('borList', {}, 60000).then(r => { x = r; S.o30bor = r; draw(); }).catch(e => { if (!x) $('#cpx', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
    draw(); load();
  } };
};
/* v4.32 · Llamadas preparadas en Captación */
function llDia(d) { return d ? penDiaTxt(d) : ''; }
function llHead(b) {
  const web = b.web ? ' · <a href="' + esc(/^https?:/.test(b.web) ? b.web : 'https://' + b.web) + '" target="_blank" rel="noopener">web ›</a>' : '';
  return '<div class="cpchips"><span class="chip info">📞 Llamada</span>' + (b.grupoNombre ? '<span class="chip cpg">' + esc(b.grupoNombre) + '</span>' : '') + (Number(b.intentos) ? '<span class="chip warn">Intento ' + (Number(b.intentos) + 1) + '</span>' : '') + '</div><b class="cpn">' + esc(b.nombre) + '</b>' +
    (b.motivo ? '<div class="small" style="margin-top:2px">' + esc(b.motivo) + '</div>' : '') + '<div class="small muted">' + esc(b.ubicacion || '') + web + '</div>' +
    (b.telefono ? '<a class="lltel" href="tel:' + esc(telLlama(b.telefono)) + '">' + icon('phone', 's') + esc(b.telefono) + '</a>' : '');
}
function llGuion(b, abierto) {
  const g = String(b.texto || '').split(/\n+/).filter(Boolean).map(l => { const m = l.match(/^(Saludo|Pregunta|Propuesta|Cierre):\s*(.*)$/i); return m ? '<div><b>' + esc(m[1]) + '</b>' + esc(m[2]) + '</div>' : '<div>' + esc(l) + '</div>'; }).join('');
  return '<details class="llg"' + (abierto ? ' open' : '') + '><summary>🗒️ Guion de la llamada</summary>' + g + ((b.puntos || []).length ? '<div class="llp">' + b.puntos.map(p => '<span>✓ ' + esc(p) + '</span>').join('') + '</div>' : '') + '</details>';
}
function llHtml(x) {
  const P = x.programadas || [], L = x.llamadas || [], hoy = x.hoy || C.hoy();
  const porDia = {}; P.forEach(b => { (porDia[b.dia] = porDia[b.dia] || []).push(b); });
  const prog = Object.keys(porDia).sort().map(d => '<h3 class="o30h3">' + (d < hoy ? '⏰ Atrasadas · ' : d === hoy ? '📅 Hoy · ' : '📅 ') + esc(llDia(d)) + ' (' + porDia[d].length + ')</h3>' + porDia[d].map(b =>
    '<div class="card llc' + (d < hoy ? ' late' : '') + '" data-ll="' + esc(b.id) + '"><div class="llh"><span class="llhr">' + esc(b.hora) + '</span><div class="grow">' + llHead(b) + '</div></div>' + llGuion(b, d <= hoy) +
    '<div class="llres"><small>¿Cómo ha ido?</small><div><button class="btn sm ghost" data-res="nocontesta">🔁 No contesta</button><button class="btn sm" data-res="interesa">👍 Le interesa</button><button class="btn sm ghost" data-res="info">✉️ Pide información</button><button class="btn sm ghost" data-res="nointeresa">👎 No le interesa</button></div></div></div>').join('')).join('');
  const nuevas = L.map(b => '<div class="card llc" data-ll="' + esc(b.id) + '">' + llHead(b) + llGuion(b, false) +
    '<div class="llsug">📅 Te propongo: <b>' + esc(llDia(b.sugerencia.dia)) + ' a las ' + esc(b.sugerencia.hora) + '</b><small>dentro de tu bloque de captación</small></div>' +
    '<div class="actions"><button class="btn ghost" data-lldesc>Descartar</button><button class="btn ghost" data-llotra>Otra hora</button><button class="btn" data-llprog>' + icon('calendar', 's') + 'Programar</button></div></div>').join('');
  return (P.length ? prog : '') + (L.length ? '<h3 class="o30h3">🆕 Para programar (' + L.length + ')</h3>' + nuevas : '') + (!P.length && !L.length ? '<div class="card empty">📞 Sin llamadas pendientes.</div>' : '');
}
function llBind(el, x, reload) {
  $$('.llc', el).forEach(card => {
    const id = card.dataset.ll, b = (x.llamadas || []).concat(x.programadas || []).find(z => z.id === id); if (!b) return;
    const q = sel => $(sel, card);
    if (q('[data-llprog]')) q('[data-llprog]').onclick = async () => { if (await command(() => api('llamProgramar', { id: id }), 'Programada ✓ · sale en tu Mi día')) reload(); };
    if (q('[data-llotra]')) q('[data-llotra]').onclick = () => sheet('Programar llamada', '<label class="f">Día</label><input class="in" type="date" id="lld" value="' + esc(b.sugerencia.dia) + '"><label class="f">Hora</label><input class="in" type="time" id="llh" value="' + esc(b.sugerencia.hora) + '"><div class="actions"><button class="btn" id="llok">Programar</button></div>', (sh, close) => {
      $('#llok', sh).onclick = async () => { if (await command(() => api('llamProgramar', { id: id, dia: $('#lld', sh).value, hora: $('#llh', sh).value }), 'Programada ✓')) { close(); reload(); } };
    });
    if (q('[data-lldesc]')) q('[data-lldesc]').onclick = async () => { const m = await promptSheet('Descartar empresa', 'Motivo (opcional)', { chips: ['No es nuestro perfil', 'Fuera de zona', 'Cerrada', 'Duplicada'], ok: 'Descartar' }); if (m === null || m === undefined) return; if (await command(() => api('llamDescartar', { id: id, motivo: m }), 'Descartada')) reload(); };
    $$('[data-res]', card).forEach(btn => btn.onclick = async () => {
      const r = btn.dataset.res;
      if (r === 'nocontesta') { if (await command(() => api('llamResultado', { id: id, resultado: r }), 'Apuntado · se vuelve a llamar en 2 días')) reload(); return; }
      const body = r === 'interesa' ? '<p class="small muted">Apunta la visita o reunión que habéis acordado.</p><label class="f">Día</label><input class="in" type="date" id="rd"><label class="f">Hora</label><input class="in" type="time" id="rh">'
        : r === 'info' ? '<label class="f">Correo que te han dado</label><input class="in" type="email" id="re" inputmode="email"><label class="f">Persona de contacto (opcional)</label><input class="in" id="rc"><p class="small muted">El correo queda preparado en Correos, con su presentación en PDF.</p>'
        : '<label class="f">Motivo (opcional)</label><input class="in" id="rn" placeholder="Ya tienen proveedor, no tienen vehículos…">';
      sheet({ interesa: '👍 Le interesa', info: '✉️ Pide información', nointeresa: '👎 No le interesa' }[r], body + '<label class="f">Nota (opcional)</label><input class="in" id="rx"><div class="actions"><button class="btn" id="rok">Guardar</button></div>', (sh, close) => {
        $('#rok', sh).onclick = async () => {
          const d = { id: id, resultado: r, nota: $('#rx', sh).value };
          if (r === 'interesa') { d.dia = $('#rd', sh).value; d.hora = $('#rh', sh).value; }
          if (r === 'info') { d.email = $('#re', sh).value; d.contacto = $('#rc', sh).value; }
          if (r === 'nointeresa') d.nota = [$('#rn', sh).value, d.nota].filter(Boolean).join(' · ');
          if (await command(() => api('llamResultado', d), r === 'info' ? 'Correo preparado en Correos ✓' : 'Apuntado ✓')) { close(); reload(); }
        };
      });
    });
  });
}
function llCfg(x, draw) {
  const o = x.objetivo;
  sheet('Cada noche', '<p class="small muted">Aurora prepara cada noche estos correos y llamadas nuevos, aunque queden otros sin revisar. Los que apruebes puedes programarlos para que salgan solos.</p><div class="row" style="gap:8px"><div class="grow"><label class="f">✉️ Correos</label><input class="in" type="number" id="k1" value="' + o.correos + '"></div><div class="grow"><label class="f">📞 Llamadas</label><input class="in" type="number" id="k2" value="' + o.llamadas + '"></div></div><label class="f">Empiezas a llamar el</label><input class="in" type="date" id="k3" value="' + esc(o.desde || '') + '"><div class="actions"><button class="btn" id="kok">Guardar</button></div>', (sh, close) => {
    $('#kok', sh).onclick = async () => { let r; if (await command(async () => { r = await api('capCfgSave', { correos: $('#k1', sh).value, llamadas: $('#k2', sh).value, llamadasDesde: $('#k3', sh).value }); }, 'Guardado')) { x.objetivo = r.objetivo; close(); draw(); } };
  });
}
function cpCard(b) {
  const sol = b.tipo === 'Solicitud';
  const web = b.web ? '<a href="' + esc(/^https?:/.test(b.web) ? b.web : 'https://' + b.web) + '" target="_blank" rel="noopener">web ›</a>' : '';
  return '<div class="card cpc"><div><div class="cpchips"><span class="chip ' + (b.tipo === 'Reintento' ? 'warn' : sol ? 'info' : 'ok') + '">' + esc(b.tipo === 'Captación' ? 'Nueva' : b.tipo) + '</span>' + (b.grupoNombre ? '<span class="chip cpg">' + esc(b.grupoNombre) + '</span>' : '') + '</div><b class="cpn">' + esc(b.nombre) + '</b>' +
    (b.motivo && !sol ? '<div class="small" style="margin-top:2px">' + esc(b.motivo) + '</div>' : '') +
    '<div class="small muted">' + [b.ubicacion, b.email, b.telefono ? '📞 ' + b.telefono : ''].filter(Boolean).map(esc).join(' · ') + (web ? ' · ' + web : '') + '</div></div>' +
    (b.historial ? '<div class="cphist">🕘 <b>Historial:</b> ' + esc(b.historial) + '</div>' : '') +
    (sol ? '<p class="small" style="margin:8px 0 4px">' + esc(b.asunto) + ' · <a href="#/solicitud/' + esc(b.ref) + '">abrir solicitud ›</a></p>' : '<label class="f">Asunto</label><input class="in" data-as value="' + esc(b.asunto) + '">') +
    '<label class="f">' + (sol ? 'Mensaje (se envía por el chat de su solicitud)' : 'Correo') + '</label><textarea class="in cptx" data-tx rows="8">' + esc(b.texto) + '</textarea>' +
    ((b.puntos || []).length ? '<div class="cppts"><small>Recuadro que verán en el correo</small>' + b.puntos.map(p => '<div>✓ ' + esc(p) + '</div>').join('') + (b.webUrl ? '<em>Botón «Ver cómo trabajamos» → ' + esc(b.webUrl.replace(/^https:\/\/www\./, '')) + '</em>' : '') + '</div>' : '') +
    (b.pdfOk ? '<label class="cppdf"><input type="checkbox" data-pdf' + (b.pdf === 'Sugerido' ? ' checked' : '') + '> <span>Adjuntar la presentación en PDF<small>' + esc(b.grupoNombre) + '</small></span></label>' : '') +
    '<div class="actions">' + (b.telefono ? '<a class="btn ghost" href="tel:' + esc(telLlama(b.telefono)) + '">' + icon('phone', 's') + 'Llamar</a>' : '') + '<button class="btn ghost" data-skip="' + esc(b.id) + '">Descartar</button>' + (sol || !SRV447() ? '' : '<button class="btn ghost" data-prog="' + esc(b.id) + '">🕘 Programar</button>') + '<button class="btn" data-send="' + esc(b.id) + '">' + icon('send', 's') + 'Enviar</button></div></div>';
}

/* ---------- Dinero ---------- */
VIEWS.dinero = function () {
  if (!isDir() || !SRV430()) return { title: 'Dinero', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.30.</div>' };
  const st = { anio: S.o30anio || C.hoy().slice(0, 4) };
  return { title: 'Dinero', html: '<div id="dnx"><div class="card empty">Cargando…</div></div>', mount: el => {
    const draw = x => {
      const hoy = C.hoy(), mesHoy = x.anio === hoy.slice(0, 4) ? Number(hoy.slice(5, 7)) : 13;
      const rows = x.meses.map((m, i) => ({ label: O30.mes(i), v: [m.ingresos, m.gastos], obj: x.objetivos ? x.objetivos[i] : 0, line: i + 1 <= mesHoy ? m.beneficio : null, hoy: i + 1 === mesHoy, futuro: i + 1 > mesHoy }));
      const iva = x.iva;
      $('#dnx', el).innerHTML = '<div class="row between" style="margin:0 2px 10px"><div class="seg pentabs">' + [Number(hoy.slice(0, 4)) - 1, Number(hoy.slice(0, 4)), Number(hoy.slice(0, 4)) + 1].map(a => '<button data-a="' + a + '" class="' + (String(a) === x.anio ? 'on' : '') + '">' + a + '</button>').join('') + '</div><a class="small" href="#/contabilidad">Contabilidad ›</a></div>' +
        '<div class="o30tiles">' + o30Tile(C.eur0(x.ingresos), 'ingresos ' + x.anio, 'ok', 'sin IVA' + (x.objetivoAnual ? ' · ' + Math.round(x.ingresos / x.objetivoAnual * 100) + ' % del objetivo' : '')) + o30Tile(C.eur0(x.gastos), 'gastos', 'bad', 'sin IVA') + o30Tile(C.eur0(x.beneficio), 'beneficio', x.beneficio < 0 ? 'bad' : 'ok', x.margen != null ? 'margen ' + x.margen + ' %' : '') + o30Tile(C.eur0(x.pendienteCobro), 'pendiente de cobro', x.pendienteCobro ? 'warn' : '', '<a href="#/facturas">ver facturas</a>') + '</div>' +
        '<div class="card"><div class="row between"><h2>Ingresos y gastos, mes a mes</h2><div class="o30leg"><span><i style="background:#1f7a58"></i>Ingresos</span><span><i style="background:#c8553d"></i>Gastos</span><span><i class="ln"></i>Beneficio</span>' + (x.objetivos ? '<span><i class="ob"></i>Objetivo</span>' : '') + '</div></div>' + o30Bars(rows, { line: true, aria: 'Ingresos y gastos por mes' }) + '</div>' +
        '<div class="o30grid2"><div class="card"><h2>📖 Lectura del año</h2><ul class="o30ul">' + x.lectura.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' +
        (x.ia ? '<div class="o30ia"><b>' + icon('spark', 's') + ' Aurora</b><ul>' + x.ia.vinetas.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul><small>' + esc(new Date(x.ia.fecha).toLocaleDateString('es-ES')) + '</small></div>' : '') + '<button class="btn sm ghost" id="dnia" style="margin-top:8px">' + icon('spark', 's') + (x.ia ? 'Actualizar la lectura de Aurora' : 'Pedir lectura a Aurora') + '</button></div>' +
        '<div class="card o30iva"><h2>🧾 IVA del ' + iva.trimestre + 'º trimestre</h2><div class="o30ivar"><div><span>Cobrado a clientes</span><b>' + C.eur(iva.repercutido) + '</b></div><div><span>Pagado en gastos</span><b>− ' + C.eur(iva.soportado) + '</b></div><div class="tot"><span>A pagar</span><b>' + C.eur(Math.max(0, iva.aPagar)) + '</b></div></div><p class="small muted">Plazo: hasta el ' + esc(C.d(iva.plazo)) + '. Apártalo ya para que no te pille.' + (x.porRevisar ? ' <a href="#/contabilidad">' + x.porRevisar + ' gastos por revisar</a> pueden cambiar la cifra.' : '') + '</p></div></div>' +
        '<div class="o30grid2"><div class="card"><h2>💶 De dónde viene el dinero</h2>' + (x.fuentes.length ? o30HBars(x.fuentes, O30_PAL) : '<p class="small muted">Sin facturas este año.</p>') + '</div>' +
        '<div class="card"><h2>💸 En qué se va</h2>' + (x.gastosGrupo.length ? o30HBars(x.gastosGrupo, ['#c8553d', '#ac812e', '#7b52c2', '#2a6fdb', '#d1507f', '#102d48', '#8a9ba4', '#1f7a58']) : '<p class="small muted">Sin gastos apuntados.</p>') + '<a class="btn sm ghost" href="#/contabilidad" style="margin-top:8px">' + icon('plus', 's') + 'Apuntar un gasto</a></div></div>';
      $$('[data-a]', el).forEach(b => b.onclick = () => { st.anio = b.dataset.a; S.o30anio = st.anio; load(); });
      $('#dnia', el).onclick = async () => { let r; if (await command(async () => { r = await api('dineroIa', { anio: st.anio }, 90000); }, '')) { x.ia = r; draw(x); } };
    };
    const load = () => { const c = (S.o30din || {})[st.anio]; if (c) draw(c); return api('dinero', { anio: st.anio }, 60000).then(x => { S.o30din = Object.assign(S.o30din || {}, { [st.anio]: x }); draw(x); }).catch(e => { if (!c) $('#dnx', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }); };
    load();
  } };
};

/* ---------- Herramientas y créditos ---------- */
VIEWS.herramientas = function () {
  if (!isDir() || !SRV430()) return { title: 'Herramientas', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.30.</div>' };
  return { title: 'Herramientas y créditos', html: '<div id="hrx"><div class="card empty">Cargando…</div></div><button class="penfab" id="hradd" aria-label="Añadir herramienta">' + icon('plus') + '</button>', mount: el => {
    const draw = x => {
      const hoy = C.hoy(), A = x.herramientas.filter(h => h.activa), I = x.herramientas.filter(h => !h.activa);
      const prox = A.filter(h => h.proximoCobro && h.coste > 0).sort((a, b) => a.proximoCobro.localeCompare(b.proximoCobro))[0];
      $('#hrx', el).innerHTML = '<div class="o30tiles">' + o30Tile(C.eur(x.totalMes), 'al mes en herramientas', '', 'IVA incluido · fijas') + o30Tile(C.eur0(x.totalAnio), 'al año', '', A.length + ' activas') + o30Tile(prox ? esc(penDiaTxt(prox.proximoCobro)) : '—', 'próximo cobro', prox && C.days(prox.proximoCobro) <= 5 ? 'warn' : '', prox ? esc(prox.nombre) + ' · ' + C.eur(prox.coste) : '') + '</div>' +
        '<div class="o30tools">' + A.map(h => hrCard(h, hoy)).join('') + '</div>' + (I.length ? '<h3 class="o30h3">Dadas de baja</h3><div class="o30tools off">' + I.map(h => hrCard(h, hoy)).join('') + '</div>' : '') +
        '<p class="tiny muted" style="margin:10px 2px">Claude revisa cada mañana los recibos que llegan a tu correo y los créditos de HeyGen, y los deja aquí al día.</p>';
      $$('[data-h]', el).forEach(b => b.onclick = () => hrSheet(x.herramientas.find(h => h.id === b.dataset.h), load));
    };
    const load = () => { if (S.o30her) draw(S.o30her); return api('herList', {}, 60000).then(x => { S.o30her = x; draw(x); }).catch(e => { if (!S.o30her) $('#hrx', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }); };
    $('#hradd', el).onclick = () => hrSheet(null, load);
    load();
  } };
};
function hrCard(h, hoy) {
  const dias = h.proximoCobro ? C.days(h.proximoCobro) : null, ini = String(h.nombre || '?').replace(/[^A-Za-zÁÉÍÓÚÑ0-9]/g, '').slice(0, 2).toUpperCase();
  return '<button class="card hrc" data-h="' + esc(h.id) + '"><div class="row" style="gap:10px;align-items:flex-start"><span class="hrav">' + esc(ini) + '</span><div class="grow" style="text-align:left"><b>' + esc(h.nombre) + '</b><div class="small muted">' + esc(h.uso || h.categoria || '') + '</div></div></div>' +
    '<div class="hrm"><span class="hrp">' + (h.periodo === 'Gratis' ? 'Gratis' : h.periodo === 'Por uso' ? 'Pago por uso' : !h.coste ? 'Falta el precio' : C.eur(h.coste) + ' / ' + (h.periodo === 'Anual' ? 'año' : 'mes')) + '</span>' + (h.proximoCobro ? '<span class="' + (dias != null && dias <= 5 ? 'warn' : '') + '">💳 ' + esc(penDiaTxt(h.proximoCobro)) + (dias != null && dias >= 0 && dias <= 31 ? ' · en ' + dias + ' d' : '') + '</span>' : '') + '</div>' +
    (h.creditos != null ? '<div class="hrcr"><div class="row between"><span>' + Number(h.creditos).toLocaleString('es-ES') + ' créditos</span>' + (h.unidadesQuedan != null ? '<b>≈ ' + h.unidadesQuedan + ' ' + esc(h.unidad || '') + '</b>' : '') + '</div><i><em style="width:' + Math.min(100, h.unidadesQuedan != null ? h.unidadesQuedan / Math.max(h.unidadesQuedan, 50) * 100 : 50) + '%"></em></i></div>' : '') + '</button>';
}
function hrSheet(h, done) {
  const nuevo = !h; h = h || { nombre: '', categoria: '', uso: '', coste: '', periodo: 'Mensual', proximoCobro: '', creditos: null, porUnidad: '', unidad: '', web: '', notas: '', activa: true };
  sheet(nuevo ? 'Nueva herramienta' : h.nombre,
    '<label class="f">Nombre</label><input class="in" id="hn" value="' + esc(h.nombre) + '" placeholder="HeyGen, Canva…">' +
    '<label class="f">Para qué la usamos</label><input class="in" id="hu" value="' + esc(h.uso) + '">' +
    '<div class="row" style="gap:8px"><div class="grow"><label class="f">Coste (IVA incl.)</label><input class="in" id="hc" inputmode="decimal" value="' + esc(h.coste === '' ? '' : String(h.coste).replace('.', ',')) + '"></div><div class="grow"><label class="f">Cada</label><select class="in" id="hp">' + ['Mensual', 'Anual', 'Por uso', 'Gratis'].map(p => '<option' + (p === h.periodo ? ' selected' : '') + '>' + p + '</option>').join('') + '</select></div></div>' +
    '<label class="f">Próximo cobro</label><input class="in" type="date" id="hd" value="' + esc(h.proximoCobro || '') + '">' +
    '<div class="row" style="gap:8px"><div class="grow"><label class="f">Créditos que quedan</label><input class="in" id="hk" inputmode="numeric" value="' + esc(h.creditos == null ? '' : h.creditos) + '"></div><div class="grow"><label class="f">Créditos por unidad</label><input class="in" id="hq" inputmode="decimal" value="' + esc(h.porUnidad || '') + '"></div><div class="grow"><label class="f">Unidad</label><input class="in" id="hx" value="' + esc(h.unidad || '') + '" placeholder="vídeos, imágenes…"></div></div>' +
    '<label class="f">Notas</label><textarea class="in" id="hno" rows="2">' + esc(h.notas || '') + '</textarea>' + (h.web ? '<p class="small" style="margin-top:6px"><a href="' + esc(h.web) + '" target="_blank" rel="noopener">Abrir ' + esc(h.nombre) + ' ›</a></p>' : '') +
    '<div class="actions">' + (nuevo ? '' : '<button class="btn ghost ' + (h.activa ? 'danger' : '') + '" id="hoff">' + (h.activa ? 'Dar de baja' : 'Reactivar') + '</button>') + '<button class="btn" id="hok">' + (nuevo ? 'Añadir' : 'Guardar') + '</button></div>', (sh, close) => {
      const save = async extra => {
        const d = Object.assign({ nombre: $('#hn', sh).value, uso: $('#hu', sh).value, coste: $('#hc', sh).value, periodo: $('#hp', sh).value, proximoCobro: $('#hd', sh).value, creditos: $('#hk', sh).value, porUnidad: $('#hq', sh).value, unidad: $('#hx', sh).value, notas: $('#hno', sh).value }, extra || {});
        if (!nuevo) d.id = h.id;
        if (await command(() => api('herSave', d), 'Guardado')) { close(); S.o30her = null; done(); }
      };
      $('#hok', sh).onclick = () => save();
      const off = $('#hoff', sh); if (off) off.onclick = () => save({ activa: !h.activa });
    });
}

/* ---------- Objetivos ---------- */
VIEWS.objetivos = function () {
  if (!isDir() || !SRV430()) return { title: 'Objetivos', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.30.</div>' };
  return { title: 'Objetivos', html: '<div id="obx"><div class="card empty">Cargando…</div></div>', mount: el => {
    const draw = x => {
      const pct = x.totalObjetivo ? x.totalReal / x.totalObjetivo * 100 : 0, hasta = x.mesActual || 0;
      const acumObj = x.plan.slice(0, hasta).reduce((t, m) => t + (m.objetivo || 0), 0), acumReal = x.real.slice(0, hasta).reduce((t, m) => t + m.facturado, 0);
      const rows = x.plan.map((m, i) => ({ label: O30.mes(i), v: [x.real[i].facturado], obj: m.objetivo, min: m.minimo, hoy: i + 1 === hasta, futuro: i + 1 > hasta && hasta > 0 }));
      const mes = hasta ? x.plan[hasta - 1] : x.plan[0], rm = hasta ? x.real[hasta - 1] : x.real[0];
      $('#obx', el).innerHTML = '<div class="card o30objtop">' + o30Ring(pct, 'del objetivo ' + x.anio, C.eur0(x.totalReal) + ' de ' + C.eur0(x.totalObjetivo), pct >= (acumObj / (x.totalObjetivo || 1) * 100) ? 'var(--green)' : 'var(--gold)') +
        '<div class="grow"><h2>' + (hasta ? 'Así vamos en ' + O30.mesL(hasta - 1) : 'Plan ' + x.anio) + '</h2>' + (hasta ? '<p class="small muted">Acumulado: ' + C.eur0(acumReal) + ' de ' + C.eur0(acumObj) + ' previstos hasta este mes.</p>' : '<p class="small muted">El año aún no ha empezado: aquí verás cada mes lo facturado frente al plan, que se rellena solo con tus facturas.</p>') +
        '<div class="o30mini">' + [['K2', 'k2'], ['Particulares', 'part'], ['Otras flotas', 'flota']].map(k => { const ob = mes[k[1]] || 0, re = rm[k[1]] || 0; return '<div><span>' + k[0] + '</span><b>' + re + ' / ' + ob + '</b><i><em style="width:' + Math.min(100, ob ? re / ob * 100 : 0) + '%"></em></i></div>'; }).join('') + '</div><p class="tiny muted">Limpiezas de ' + (hasta ? O30.mesL(hasta - 1) : 'enero') + ': hechas / previstas · temporada ' + esc((mes.temporada || '').toLowerCase()) + '</p></div></div>' +
        '<div class="card"><div class="row between"><h2>Facturado frente al plan</h2><div class="o30leg"><span><i style="background:#1f7a58"></i>Facturado</span><span><i class="ob"></i>Objetivo</span><span><i class="mn"></i>Mínimo para no perder</span></div></div>' + o30Bars(rows, { colors: ['#1f7a58'], aria: 'Facturado frente al objetivo' }) + '</div>' +
        '<div class="card"><div class="row between"><h2>🎯 Metas del año</h2><button class="btn sm ghost" id="obed">' + icon('edit', 's') + 'Cambiar</button></div><div class="o30metas">' + x.metas.map(m => { const p = m.meta ? Math.min(100, m.real / m.meta * 100) : 0; return '<div><span>' + esc(m.titulo) + '</span><b>' + String(m.real).replace('.', ',') + ' <small>/ ' + String(m.meta).replace('.', ',') + '</small></b><i><em style="width:' + p + '%;background:' + (p >= 100 ? 'var(--green)' : p >= 50 ? 'var(--gold)' : '#c8553d') + '"></em></i></div>'; }).join('') + '</div></div>' +
        '<details class="card"><summary><b>Ver el plan mes a mes</b></summary><div class="o30tab"><table><tr><th>Mes</th><th>Temporada</th><th>Objetivo</th><th>Real</th><th>K2</th><th>Part.</th><th>Flotas</th><th>Mínimo</th></tr>' + x.plan.map((m, i) => '<tr' + (i + 1 === hasta ? ' class="on"' : '') + '><td>' + O30.mes(i) + '</td><td>' + esc(m.temporada || '') + '</td><td>' + C.eur0(m.objetivo) + '</td><td>' + C.eur0(x.real[i].facturado) + '</td><td>' + x.real[i].k2 + '/' + (m.k2 || 0) + '</td><td>' + x.real[i].part + '/' + (m.part || 0) + '</td><td>' + x.real[i].flota + '/' + (m.flota || 0) + '</td><td>' + C.eur0(m.minimo) + '</td></tr>').join('') + '</table></div></details>';
      $('#obed', el).onclick = () => sheet('Metas del año', x.metas.map(m => '<label class="f">' + esc(m.titulo) + '</label><input class="in" data-m="' + m.k + '" inputmode="decimal" value="' + String(m.meta).replace('.', ',') + '">').join('') + '<div class="actions"><button class="btn" id="mok">Guardar</button></div>', (sh, close) => {
        $('#mok', sh).onclick = async () => { const d = { anio: x.anio }; $$('[data-m]', sh).forEach(i => d[i.dataset.m] = i.value); let r; if (await command(async () => { r = await api('objMetasSave', d); }, 'Guardado')) { close(); draw(r); } };
      });
    };
    if (S.obj50) try { draw(S.obj50); } catch (e) { }
    api('objPanel', {}, 60000).then(x => { S.obj50 = x; draw(x); }).catch(e => { if (!S.obj50) $('#obx', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  } };
};

/* ---------- Contenido de redes (la revisión diaria lo trae de Metricool) ---------- */
VIEWS.contenido = function () {
  if (!isDir() || !SRV430()) return { title: 'Contenido', back: true, html: '<div class="card empty">Actualiza el servidor a la versión 4.30.</div>' };
  return { title: 'Contenido de redes', html: '<div id="ctx"><div class="card empty">Cargando…</div></div>', mount: el => {
    api('contenido', { dias: 14 }, 60000).then(x => {
      const dias = []; for (let i = 0; i < 14; i++) dias.push(penAddDays(x.desde, i));
      const red = r => /insta/i.test(r) ? ['IG', '#d1507f'] : /tiktok/i.test(r) ? ['TT', '#102d48'] : /face/i.test(r) ? ['FB', '#2a6fdb'] : /google/i.test(r) ? ['G', '#1f7a58'] : [String(r || '·').slice(0, 2), '#8a9ba4'];
      const n = x.items.length;
      $('#ctx', el).innerHTML = '<div class="o30tiles">' + o30Tile(n, 'publicaciones en 14 días', n >= 6 ? 'ok' : 'warn', 'objetivo: 3 por semana') + o30Tile(x.items.filter(i => /insta/i.test(i.red)).length, 'Instagram', '', '') + o30Tile(x.items.filter(i => /tiktok/i.test(i.red)).length, 'TikTok', '', '') + '</div>' +
        '<div class="card"><div class="o30cal">' + dias.map(d => { const L = x.items.filter(i => i.fecha === d); return '<div class="' + (d === C.hoy() ? 'on' : '') + (L.length ? '' : ' vac') + '"><small>' + esc(penDiaTxt(d)) + '</small>' + L.map(i => { const r = red(i.red); return '<span class="ctp" style="--c:' + r[1] + '" title="' + esc(i.texto || i.titulo || '') + '"><em>' + r[0] + '</em>' + esc((i.hora ? i.hora + ' · ' : '') + (i.formato ? i.formato + ' · ' : '') + (i.titulo || '')) + '</span>'; }).join('') + '</div>'; }).join('') + '</div>' +
        '<p class="tiny muted" style="margin-top:8px">' + (x.actualizado ? 'Actualizado ' + esc(new Date(x.actualizado).toLocaleString('es-ES')) + '. ' : '') + 'Claude revisa Metricool cada mañana y lo trae aquí. Para programar, sigue usando Metricool o pídeselo a Claude.</p></div>';
    }).catch(e => { $('#ctx', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  } };
};

/* ---------- Menú de dirección por secciones ---------- */
const _menu30 = menu15;
menu15 = function () {
  _menu30();
  if (!SRV430() || SIDE_ADMIN._v30) return;
  const old = SIDE_ADMIN.filter(x => Array.isArray(x));
  const nuevo = [
    'Hoy', ['inicio', 'sun', 'Mi día'], ['pendientes', 'tasks', 'Pendientes'], ['agenda', 'calendar', 'Agenda'],
    'Negocio', ['captacion', 'send', 'Captación'], ['comercial', 'target', 'Leads y comercial'], ['clientes', 'building', 'Clientes'], ['solicitudes', 'mail', 'Presupuestos y reservas'], ['servicios', 'rv', 'Servicios'], ['incidencias', 'alert', 'Incidencias'],
    'Dinero', ['dinero', 'wallet', 'Dinero'], ['facturas', 'euro', 'Facturas'], ['contabilidad', 'calc', 'Contabilidad'],
    'Marketing', ['contenido', 'film', 'Contenido de redes'], ['marketing', 'mega', 'Marketing y redes']].concat(SRV448() ? [['recordatorios', 'star', 'Reseñas y temporada']] : [], [['monedero', 'gift', 'Bonos y ofertas'], ['herramientas', 'card', 'Herramientas y créditos'],
    'Objetivos', ['objetivos', 'flag', 'Objetivos'], ['panel', 'chart', 'Panel'],
    'Equipo', ['equipo', 'users', 'Equipo'], ['horario', 'clock', 'Control horario'], ['jornada', 'clock', 'Mi jornada'], ['almacen', 'box', 'Almacén'],
    'Sistema', ['ia', 'chat', 'Inteligencia artificial'], ['buscar', 'search', 'Buscar e historial'], ['albaranes', 'file', 'Albaranes']]);
  const ya = {}; nuevo.forEach(x => { if (Array.isArray(x)) ya[x[0]] = 1; });
  old.forEach(x => { if (!ya[x[0]] && ['ajustes', 'sistema'].indexOf(x[0]) < 0) { nuevo.push(x); ya[x[0]] = 1; } });
  nuevo.push(['ajustes', 'sliders', 'Ajustes'], ['sistema', 'shield', 'Sistema']);
  SIDE_ADMIN.length = 0; nuevo.forEach(x => SIDE_ADMIN.push(x)); SIDE_ADMIN._v30 = true;
  TABS_ADMIN.length = 0; TABS_ADMIN.push(['inicio', 'sun', 'Mi día'], ['servicios', 'rv', 'Servicios'], ['captacion', 'send', 'Captación'], ['dinero', 'wallet', 'Dinero'], ['mas', 'grid', 'Más']);
};
/* Puntos en el menú: urgentes (rojo) y correos para revisar */
const _shell30 = shell;
shell = function () {
  let h = _shell30();
  if (!isDir() || !SRV430() || !S.midia || !S.midia.hoy) return h;
  const u = (S.midia.hoy.urgentes || []).length, b = S.midia.hoy.borradores || {}, nb = (b.captacion || 0) + (b.solicitudes || 0);
  if (u) h = h.split('href="#/inicio" class="').join('href="#/inicio" data-dot="1" class="').replace(/(href="#\/inicio" data-dot="1" class="[^"]*">[\s\S]*?)(<\/a>)/g, '$1<span class="badge red">' + u + '</span>$2');
  if (nb) h = h.replace(/(href="#\/captacion" class="[^"]*">[\s\S]*?)(<\/a>)/g, '$1<span class="badge">' + nb + '</span>$2');
  return h;
};

/* ---------- v4.35 · Camping El Escorial (CapFun): confirmación y correo de recepción ---------- */
const SRV435 = () => verGE(srvVer(), '4.35.0');
const _sol435 = VIEWS.solicitud;
VIEWS.solicitud = function (r) {
  const v = _sol435(r);
  const s = S.sol && S.sol.id === r.id ? S.sol : null;
  if (!v || !v.html || !s || !s.camping || !SRV435()) return v;
  const c = s.camping, est = { pendiente: ['warn', '⏳ Pendiente de confirmar por recepción'], si: ['ok', '✓ Cliente confirmado por ' + (c.nombre || 'el camping')], no: ['bad', '✗ ' + (c.nombre || 'El camping') + ' dice que no es cliente'] }[c.estado] || ['', c.estado];
  const card = '<div class="card"><div class="row between"><h2>📍 ' + esc(c.nombre || 'Camping El Escorial') + '</h2><span class="chip ' + est[0] + '">' + esc(est[1]) + '</span></div>' +
    '<p class="small" style="margin:6px 0 0">Parcela o reserva: <b>' + esc(c.parcela || '—') + '</b>' + (c.estado !== 'pendiente' && c.at ? ' · ' + esc(c.por || '') + ' · ' + esc(fDate(c.at)) : ' · avisos a recepción: ' + (Number(c.avisos) || 0)) + '</p>' +
    (c.estado === 'pendiente' ? '<p class="small muted" style="margin:4px 0 0">Mientras no confirmen, el cliente no puede aceptar, reservar ni pagar la señal.</p>' : '') +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' + (c.estado !== 'si' ? '<button class="btn sm green" id="cpsi">' + icon('check', 's') + 'Es cliente</button>' : '') + (c.estado !== 'no' ? '<button class="btn sm ghost" id="cpno">No es cliente</button>' : '') + (c.estado === 'pendiente' ? '<button class="btn sm ghost" id="cpre">Reenviar a recepción</button>' : '') + '</div></div>';
  const mark = '<div class="card"><h2>Fotos del cliente</h2>';
  v.html = v.html.indexOf(mark) >= 0 ? v.html.replace(mark, card + mark) : v.html + card;
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const resp = async ok => { if (!(await confirmSheet(ok ? '¿Confirmar que es cliente suyo?' : '¿Marcar que no es cliente suyo?', ok ? 'Se desbloquea su presupuesto y le avisamos por correo.' : 'Le avisamos de que dentro del camping no podemos hacerlo.', ok ? 'Confirmar' : 'Marcar', !ok))) return; if (await command(async () => { await api('campConfirmar', { id: s.id, ok: ok }); S.sol = await api('solGet', { id: s.id }); }, ok ? 'Confirmado' : 'Marcado como no cliente')) render(); };
    const a = $('#cpsi', el); if (a) a.onclick = () => resp(true);
    const b = $('#cpno', el); if (b) b.onclick = () => resp(false);
    const c2 = $('#cpre', el); if (c2) c2.onclick = async () => { let x; if (await command(async () => { x = await api('campReenviar', { id: s.id }); S.sol = await api('solGet', { id: s.id }); }, 'Reenviado a recepción')) render(); void x; };
  };
  return v;
};
const _aj435 = VIEWS.ajustes;
VIEWS.ajustes = function (r) {
  const v = _aj435(r);
  if (!v || !v.html || !SRV435() || !isDir()) return v;
  const box = '<div class="card"><h2>🏕️ Camping El Escorial · CapFun</h2><p class="small muted" style="margin:4px 0 8px">Correo de recepción del camping: ahí llegan las confirmaciones de clientes. Si lo dejas vacío, llegan a tu correo.</p><div class="row" style="gap:8px"><input class="in grow" id="cpm" type="email" inputmode="email" placeholder="Cargando…" style="margin:0"><button class="btn sm" id="cpms">Guardar</button></div>' +
    (verGE(srvVer(), '4.36.0') ? '<h3 class="segh" style="margin-top:14px">Panel de recepción</h3><p class="small muted" style="margin:2px 0 8px">Enlace privado para el ordenador de recepción: solo ven quién espera confirmación, sin ningún importe. Si se filtra, cámbialo y el anterior deja de funcionar.</p><div class="small" id="cprl" style="word-break:break-all;color:var(--muted)">Cargando…</div><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn sm" id="cprc">Copiar enlace</button><button class="btn sm ghost" id="cprn">Cambiar enlace</button></div>' : '') +
    (verGE(srvVer(), '4.38.0') ? '<h3 class="segh" style="margin-top:14px">Contrato firmado</h3><p class="small muted" style="margin:2px 0 8px">Pega el enlace de Drive del contrato firmado: CapFun lo verá en su área, en «Tu acuerdo de colaboración».</p><div class="row" style="gap:8px"><input class="in grow" id="cpct" type="url" placeholder="https://drive.google.com/…" style="margin:0"><button class="btn sm" id="cpcts">Guardar</button></div>' : '') + '</div>';
  const mk = '<button class="btn danger wide" style="margin-top:12px" data-act="logout">';
  v.html = v.html.indexOf(mk) >= 0 ? v.html.replace(mk, box + mk) : v.html + box;
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const i = $('#cpm', el); if (!i) return;
    api('campCfg', {}).then(c => { i.value = c.email || ''; i.placeholder = c.defecto || 'recepcion@camping.es'; const ct = $('#cpct', el); if (ct) ct.value = c.contrato || ''; }).catch(() => { i.placeholder = 'recepcion@camping.es'; });
    const cts = $('#cpcts', el); if (cts) cts.onclick = () => command(async () => { const c = await api('campCfgSave', { contrato: $('#cpct', el).value.trim() }); $('#cpct', el).value = c.contrato || ''; }, 'Contrato guardado');
    $('#cpms', el).onclick = () => command(async () => { const c = await api('campCfgSave', { email: i.value.trim() }); i.value = c.email || ''; }, 'Correo de recepción guardado');
    const rl = $('#cprl', el); if (!rl) return;
    let url = '';
    const load = nuevo => api('campPanel', nuevo ? { nuevo: true } : {}).then(r => { url = r.url; rl.textContent = url; });
    load(false).catch(e => { rl.textContent = e.message; });
    $('#cprc', el).onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Enlace copiado'), () => toast(url));
    $('#cprn', el).onclick = async () => { if (!(await confirmSheet('¿Cambiar el enlace de recepción?', 'El enlace actual dejará de funcionar. Tendrás que pasarles el nuevo.', 'Cambiar', true))) return; command(() => load(true), 'Enlace nuevo listo'); };
  };
  return v;
};

/* ---------- v4.37 · «Vehículo en San Martín» solo informativo ---------- */
const _sol437 = VIEWS.solicitud;
VIEWS.solicitud = function (r) {
  const v = _sol437(r);
  const s = S.sol && S.sol.id === r.id ? S.sol : null;
  if (!v || !v.html || !s || !s.sel || !(s.sel.enSM || s.sel.sm)) return v;
  const b = '<div class="banner" style="margin:0 0 12px;background:#fff8ea;color:#7a5a1c">📍 <span class="grow"><b>Vehículo en San Martín de la Vega.</b> No lleva descuento automático: decide tú si le haces alguno al coordinar.</span></div>';
  const mk = '<div class="card"><h2>Fotos del cliente</h2>';
  v.html = v.html.indexOf(mk) >= 0 ? v.html.replace(mk, b + mk) : b + v.html;
  return v;
};

/* ---------- v4.39 · Camping: entrada y salida de nuestro equipo ---------- */
const SRV439 = () => verGE(srvVer(), '4.40.0');
function campEntradasHtml(c, id) {
  const e = c.entradas || [], last = e[e.length - 1], dentro = !!(last && !last.sale);
  const hm = v => v ? new Date(v).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }) : '';
  return '<div class="card" id="' + id + '"><div class="row between"><h2>📍 ' + esc(c.nombre || 'Camping El Escorial') + ' · ' + esc(c.campo || 'parcela') + ' ' + esc(c.parcela || '—') + '</h2>' + (dentro ? '<span class="chip ok">Dentro desde las ' + esc(hm(last.entra)) + '</span>' : '') + '</div>' +
    (c.estado !== 'si' ? '<p class="small muted" style="margin:6px 0 0">Recepción todavía no ha confirmado a este cliente: no entres hasta que esté confirmado.</p>'
      : '<p class="small muted" style="margin:6px 0 8px">Marca al llegar y al irte: lo ven en su panel.</p><div class="row" style="gap:8px;flex-wrap:wrap">' + (dentro ? '<button class="btn sm danger" data-cent="sale">🔴 Salgo del camping</button>' : '<button class="btn sm green" data-cent="entra">🟢 Entro al camping</button>') + '</div>') +
    (e.length ? '<div class="list" style="margin-top:8px">' + e.slice(-4).reverse().map(x => '<div class="li"><div class="grow small">🟢 ' + esc(fDate(x.entra)) + ' ' + esc(hm(x.entra)) + (x.sale ? ' · 🔴 ' + esc(hm(x.sale)) : ' · sigue dentro') + '</div><span class="small muted">' + esc(x.por || '') + '</span></div>').join('') + '</div>' : '') + '</div>';
}
function campEntradasBind(el, data, reload) {
  $$('[data-cent]', el).forEach(b => b.onclick = async () => {
    const t = b.dataset.cent;
    if (await command(async () => { await api('campEntrada', Object.assign({ tipo: t }, data)); await reload(); }, t === 'entra' ? 'Entrada registrada' : 'Salida registrada')) render();
  });
}
const _srv439 = VIEWS.servicio;
VIEWS.servicio = function (r) {
  const v = _srv439(r);
  if (!v || !v.html || !SRV439()) return v;
  const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const put = c => { const old = $('#campsvc', el); const h = campEntradasHtml(c, 'campsvc'); if (old) old.outerHTML = h; else el.insertAdjacentHTML('afterbegin', h); campEntradasBind(el, { servicio: r.id }, async () => { S.campSvc = Object.assign(await api('campServicio', { servicio: r.id }), { id: r.id }); }); };
    if (S.campSvc && S.campSvc.id === r.id) { if (S.campSvc.camping) put(S.campSvc); return; }
    api('campServicio', { servicio: r.id }).then(c => { S.campSvc = Object.assign(c, { id: r.id }); if (c.camping) put(c); }).catch(() => {});
  };
  return v;
};
const _sol439 = VIEWS.solicitud;
VIEWS.solicitud = function (r) {
  const v = _sol439(r);
  const s = S.sol && S.sol.id === r.id ? S.sol : null;
  if (!v || !v.html || !s || !s.camping || !SRV439() || s.camping.estado !== 'si') return v;
  const card = campEntradasHtml(s.camping, 'campsol');
  const mk = '<div class="card"><h2>Fotos del cliente</h2>';
  v.html = v.html.indexOf(mk) >= 0 ? v.html.replace(mk, card + mk) : v.html + card;
  const m = v.mount;
  v.mount = el => { if (m) m(el); campEntradasBind(el, { solicitud: s.id }, async () => { S.sol = await api('solGet', { id: s.id }); }); };
  return v;
};

/* ---------- v4.44 · Marketing y redes de un vistazo + calendario de contenido con vídeo ---------- */
const SRV444 = () => verGE(srvVer(), '4.44.0');
const RED44 = { Instagram: ['📸', 'IG', '#d1507f'], TikTok: ['🎵', 'TT', '#102d48'], Google: ['📍', 'G', '#1f7a58'], Facebook: ['👍', 'FB', '#2a6fdb'] };
const red44 = r => RED44[r] || ['✳️', String(r || '·').slice(0, 2), '#8a9ba4'];
const num44 = v => v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('es-ES');
const isVid44 = u => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(u);
function mkBlock44(ic, tit, sem, big, lines, href) {
  return '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="card mk44 ' + sem + '"><div class="mk44h"><span>' + ic + '</span><b>' + esc(tit) + '</b><i class="mk44d" title="' + (sem === 'ok' ? 'Va bien' : sem === 'warn' ? 'Mejorable' : sem === 'bad' ? 'Atención' : 'Sin datos') + '"></i></div>' +
    '<div class="mk44b">' + big + '</div><div class="mk44l">' + lines.filter(Boolean).map(l => '<div>' + l + '</div>').join('') + '</div></' + (href ? 'a' : 'div') + '>';
}
function mkResumen44(P) {
  const C = P.contenido, R = P.redes.ult, ig = R.Instagram, tt = R.TikTok, g = R.Google, w = P.web, A = P.aurora, K = P.captacion, hoy = P.hoy;
  const diasRedes = P.redes.fecha ? Math.round((new Date(hoy) - new Date(P.redes.fecha)) / 864e5) : null;
  const hi = k => { const h = P.redes.hist[k] || []; return h.length > 1 ? (h[h.length - 1].seguidores || 0) - (h[h.length - 2].seguidores || 0) : null; };
  const dlt = v => v === null ? '' : ' <small class="' + (v >= 0 ? 'up' : 'dn') + '">' + (v >= 0 ? '+' : '') + v + '</small>';
  const pr = C.porRed30 || {}, porRed = Object.keys(RED44).filter(k => pr[k]).map(k => RED44[k][0] + ' ' + pr[k]).join(' · ') || 'nada en 30 días';
  const wOk = w && w.paginas ? w.paginas.filter(p => p.ok).length : null;
  const B = [
    mkBlock44('🗓️', 'Publicaciones', C.semana >= 3 ? 'ok' : C.semana >= 1 || C.programadas14 >= 3 ? 'warn' : 'bad', '<b>' + C.semana + '</b><small>esta semana · objetivo 3</small>',
      [C.mes + ' en 30 días: ' + porRed, C.programadas14 + ' programadas para 14 días'], '#/contenido'),
    mkBlock44('📸', 'Instagram', !ig ? '' : (ig.publicaciones7 || 0) >= 3 ? 'ok' : 'warn', ig ? '<b>' + num44(ig.seguidores) + dlt(hi('Instagram')) + '</b><small>seguidores</small>' : '<small>Sin datos todavía</small>',
      ig ? ['Alcance 7 días: ' + num44(ig.alcance7), 'Interacciones 30 días: ' + num44(ig.interacciones30)] : ['Pulsa «Actualizar redes»']),
    mkBlock44('🎵', 'TikTok', !tt ? '' : (tt.publicaciones30 || 0) >= 4 ? 'ok' : 'warn', tt ? '<b>' + num44(tt.seguidores) + dlt(hi('TikTok')) + '</b><small>seguidores</small>' : '<small>Sin datos todavía</small>',
      tt ? ['Vídeos 30 días: ' + num44(tt.publicaciones30), 'Vistas 30 días: ' + num44(tt.vistas30)] : ['Pulsa «Actualizar redes»']),
    mkBlock44('📍', 'Google (ficha)', !g ? '' : g.sinResponder ? 'bad' : (g.nota || 0) >= 4.5 ? 'ok' : 'warn', g ? '<b>' + (g.nota ? String(g.nota).replace('.', ',') + ' ★' : '—') + '</b><small>' + num44(g.resenas) + ' reseñas</small>' : '<small>Sin datos todavía</small>',
      g ? [(g.sinResponder ? '<b class="bad">' + g.sinResponder + ' reseña(s) sin responder</b>' : 'Todas las reseñas respondidas'), 'Clics 30 días: 📞 ' + num44(g.clicsLlamar) + ' · 🌐 ' + num44(g.clicsWeb) + ' · 🧭 ' + num44(g.clicsRuta), 'Publicaciones 30 días: ' + (pr.Google || 0)] : ['Pulsa «Actualizar redes»']),
    mkBlock44('🌐', 'Página web', !w ? '' : (w.avisos || []).length ? ((w.paginas || []).some(p => !p.ok) ? 'bad' : 'warn') : 'ok', w ? '<b>' + (wOk === null ? '—' : wOk + '/' + w.paginas.length) + '</b><small>páginas abren bien</small>' : '<small>Sin revisar</small>',
      w ? ['Velocidad en móvil: ' + (w.movil === null || w.movil === undefined ? '—' : w.movil + '/100') + (w.seo ? ' · SEO ' + w.seo + '/100' : '')].concat((w.avisos || []).slice(0, 2).map(a => '⚠️ ' + esc(a))) : ['Se revisa cada lunes o con «Actualizar redes»']),
    mkBlock44('✨', 'Aurora (web)', A.conversaciones30 ? 'ok' : 'warn', '<b>' + A.conversaciones7 + '</b><small>conversaciones esta semana</small>',
      [A.conversaciones30 + ' en 30 días · ' + A.mensajes30 + ' mensajes', Object.keys(A.acciones || {}).length ? 'Acabaron en: ' + Object.keys(A.acciones).map(k => esc(k) + ' ' + A.acciones[k]).join(' · ') : ''], '#/ia'),
    mkBlock44('📨', 'Captación', K.correos7 >= 10 ? 'ok' : K.correos7 ? 'warn' : 'bad', '<b>' + K.correos7 + '</b><small>correos esta semana</small>',
      [K.correos30 + ' correos y ' + K.llamadasHechas30 + ' llamadas en 30 días', K.respuestas30 + ' respuestas · ' + K.llamadasProgramadas + ' llamadas programadas', K.porRevisar ? K.porRevisar + ' correos para revisar' : ''], '#/captacion')
  ];
  const mx = Math.max(4, ...C.semanas.map(s => s.n)), Rv = P.revision;
  const pedida = P.pedida ? '<span class="chip warn">Pedida · llega mañana a primera hora</span>' : '';
  return '<div class="mk44top"><div class="grow"><b>Todo tu marketing de un vistazo</b><div class="tiny muted">Redes: ' + (P.redes.fecha ? 'datos de Metricool del ' + esc(penDiaTxt(P.redes.fecha)) + (diasRedes > 7 ? ' <b class="bad">(antiguos)</b>' : '') : 'aún sin datos de Metricool') + '. Se actualizan los lunes, cuando tu agenda tiene «revisar redes» o al pulsar el botón.</div></div>' + pedida +
    '<button class="btn sm ghost" id="mkp44">' + icon('refresh', 's') + 'Actualizar redes</button></div>' +
    '<div class="mk44leg tiny muted"><span><i class="mk44d ok"></i>Va bien</span><span><i class="mk44d warn"></i>Mejorable</span><span><i class="mk44d bad"></i>Atención</span><span><i class="mk44d"></i>Sin datos</span></div>' +
    '<div class="mk44g">' + B.join('') + '</div>' +
    '<div class="card mrev"><div class="row between"><h2>' + icon('spark', 's') + ' Revisión de tu marketing</h2><button class="btn sm green" id="mrv44">' + (Rv ? 'Revisar de nuevo' : 'Revisar ahora') + '</button></div>' +
    (Rv ? '<div class="mrh"><span class="mrn" style="--p:' + (Rv.nota * 10) + '"><b>' + Rv.nota + '</b><small>/10</small></span><div><b>' + esc(Rv.titular) + '</b><div class="tiny muted">' + esc(fDate(Rv.fecha, true)) + ' · cada lunes se hace sola</div></div></div><div class="mrg"><div><h3>✅ Va bien</h3><ul>' + Rv.bien.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div><div><h3>🔧 A mejorar</h3><ul>' + Rv.mejorar.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div></div><h3>🎯 Esta semana</h3><ol>' + Rv.acciones.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>'
      : '<p class="small muted">Pulsa «Revisar ahora»: miro publicaciones, redes, Google, web, Aurora y captación y te digo qué va bien y qué hacer esta semana. Cada lunes se hace sola.</p>') + '</div>' +
    '<div class="card"><h2>Publicaciones por semana <small class="tiny muted">(todas las redes · línea = objetivo 3)</small></h2><div class="vbars">' + C.semanas.map(s => '<div class="vb"><div class="vt"><i style="height:' + Math.round(100 * s.n / mx) + '%" class="' + (s.n >= 3 ? 'ok' : '') + '"></i><em style="bottom:' + Math.round(300 / mx) + '%"></em></div><b>' + s.n + '</b><small>' + esc(s.desde.slice(8, 10) + '/' + s.desde.slice(5, 7)) + '</small></div>').join('') + '</div></div>' +
    (A.ultimas && A.ultimas.length ? '<div class="card"><h2>✨ Lo último que preguntan a Aurora</h2><div class="list">' + A.ultimas.map(q => '<div class="li"><div class="grow small">' + esc(q.pregunta) + '</div><span class="tiny muted">' + esc(penDiaTxt(q.fecha)) + (q.accion ? ' · ' + esc(q.accion) : '') + '</span></div>').join('') + '</div></div>' : '');
}
const _mk44 = VIEWS.marketing;
VIEWS.marketing = function () {
  const tab = S.ui.mkt2 || 'resumen';
  if (!isAdmin() || !SRV444() || tab !== 'resumen') return _mk44.apply(this, arguments);
  const T = [['resumen', 'chart', 'Resumen'], ['fotos', 'image', 'Fotos de servicios'], ['plan', 'calendar', 'Publicaciones'], ['redes', 'mega', 'Redes y ofertas']];
  const tabs = '<div class="iatabs">' + T.map(t => '<button data-mk2="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + icon(t[1], 's') + t[2] + '</button>').join('') + '</div>';
  return { title: 'Marketing y redes', back: true, html: tabs + '<div id="mk44" style="margin-top:12px">' + (S.mk44 ? mkResumen44(S.mk44) : '<div class="card empty">Cargando…</div>') + '</div>', mount: el => {
    $$('[data-mk2]', el).forEach(b => b.onclick = () => { S.ui.mkt2 = b.dataset.mk2; render(); });
    const wire = () => {
      const p = $('#mkp44', el); if (p) p.onclick = async () => { p.disabled = true; try { S.mk44 = await api('mktPedir', {}, 90000); draw(); toast('Pedido. Mañana a primera hora tendrás las redes al día; si lo quieres ya, dile a Claude «actualiza redes».'); } catch (e) { toast(e.message, true); p.disabled = false; } };
      const r = $('#mrv44', el); if (r) r.onclick = async () => { r.disabled = true; r.textContent = 'Revisando…'; try { S.mk44.revision = await api('mktRevision', {}, 120000); draw(); } catch (e) { toast(e.message, true); r.disabled = false; r.textContent = 'Revisar ahora'; } };
    };
    const draw = () => { const b = $('#mk44', el); if (b && S.mk44) { b.innerHTML = mkResumen44(S.mk44); wire(); } };
    if (S.mk44) wire();
    api('mktPanel', {}, 90000).then(x => { S.mk44 = x; if (route().name === 'marketing') draw(); }).catch(e => { const b = $('#mk44', el); if (b && !S.mk44) b.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  } };
};
function ctDetalle44(i) {
  const r = red44(i.red), M = i.media || [];
  const med = M.length ? '<div class="ct44m">' + M.map(u => isVid44(u) ? '<video src="' + esc(u) + '" controls playsinline preload="metadata"></video>' : '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="" loading="lazy"></a>').join('') + '</div>'
    : '<div class="note small">Aún no tengo el vídeo o la imagen de esta publicación. Claude lo trae de Metricool en la revisión de la mañana. Mientras, ábrela en Metricool.</div>';
  sheet(r[0] + ' ' + (i.red || '') + ' · ' + penDiaTxt(i.fecha) + (i.hora ? ' · ' + i.hora : ''),
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="chip ' + (i.estado === 'Publicado' ? 'ok' : i.estado === 'Cancelado' ? 'bad' : 'warn') + '">' + esc(i.estado || '') + '</span>' + (i.formato ? '<span class="chip">' + esc(i.formato) + '</span>' : '') + '</div>' +
    med + (i.titulo ? '<h3 style="margin:10px 0 4px">' + esc(i.titulo) + '</h3>' : '') + (i.texto ? '<p class="small" style="white-space:pre-wrap;margin:0">' + esc(i.texto) + '</p>' : '') +
    '<a class="btn ghost wide" style="margin-top:12px" target="_blank" rel="noopener" href="https://app.metricool.com/planner">' + icon('ext', 's') + 'Abrir en Metricool</a>');
}
const _ct44 = VIEWS.contenido;
VIEWS.contenido = function () {
  if (!isDir() || !SRV444()) return _ct44.apply(this, arguments);
  const off = S.ui.ct44 || 0;
  return { title: 'Contenido de redes', html: '<div id="ctx"><div class="card empty">Cargando…</div></div>', mount: el => {
    const h0 = C.hoy(), lun = penAddDays(h0, -((new Date(h0 + 'T12:00:00Z').getUTCDay() + 6) % 7)), desde = penAddDays(lun, off);
    api('contenido', { desde: desde, dias: 14 }, 60000).then(x => {
      const dias = []; for (let i = 0; i < 14; i++) dias.push(penAddDays(x.desde, i));
      const L = x.items.filter(i => i.estado !== 'Cancelado'), cnt = k => L.filter(i => i.red === k).length;
      const pubN = L.filter(i => i.estado === 'Publicado').length, progN = L.length - pubN;
      $('#ctx', el).innerHTML =
        '<div class="ct44nav"><button class="btn sm ghost" data-ct="-14">‹ Anteriores</button><b>' + esc(penDiaTxt(x.desde)) + ' – ' + esc(penDiaTxt(x.hasta)) + '</b><button class="btn sm ghost" data-ct="14">Siguientes ›</button>' + (off ? '<button class="btn sm" data-ct="0">Hoy</button>' : '') + '</div>' +
        '<div class="o30tiles">' + o30Tile(L.length, 'publicaciones', L.length >= 6 ? 'ok' : 'warn', pubN + ' publicadas · ' + progN + ' programadas') + Object.keys(RED44).filter(k => k !== 'Facebook' || cnt(k)).map(k => o30Tile(cnt(k), RED44[k][0] + ' ' + k, '', '')).join('') + '</div>' +
        '<div class="ct44leg tiny">' + Object.keys(RED44).filter(k => k !== 'Facebook' || cnt(k)).map(k => '<span><em style="--c:' + RED44[k][2] + '">' + RED44[k][1] + '</em>' + RED44[k][0] + ' ' + k + '</span>').join('') + '<span>✓ ya publicada</span><span class="muted">Toca una para ver el vídeo o la imagen</span></div>' +
        '<div class="card"><div class="o30cal">' + dias.map(d => { const D = x.items.filter(i => i.fecha === d); return '<div class="' + (d === C.hoy() ? 'on' : '') + (D.length ? '' : ' vac') + '"><small>' + esc(penDiaTxt(d)) + '</small>' + D.map(i => { const r = red44(i.red), ix = x.items.indexOf(i); return '<button class="ctp ct44' + (i.estado === 'Publicado' ? ' done' : '') + (i.estado === 'Cancelado' ? ' canc' : '') + '" data-ci="' + ix + '" style="--c:' + r[2] + '"><em>' + r[1] + '</em><span><b>' + esc(i.hora || '—') + '</b> ' + esc((i.formato ? i.formato + ' · ' : '') + (i.titulo || '')) + '</span>' + (i.estado === 'Publicado' ? '<i>✓</i>' : (i.media || []).length ? '<i>' + ((i.media || []).some(isVid44) ? '▶' : '🖼') + '</i>' : '') + '</button>'; }).join('') + '</div>'; }).join('') + '</div>' +
        '<p class="tiny muted" style="margin-top:8px">' + (x.actualizado ? 'Traído de Metricool el ' + esc(new Date(x.actualizado).toLocaleString('es-ES')) + '. ' : '') + 'Claude lo trae cada mañana en su revisión. Para programar, usa Metricool o pídeselo a Claude. <a href="#/marketing">Ver el resumen de marketing ›</a></p></div>';
      $$('[data-ct]', el).forEach(b => b.onclick = () => { const v = Number(b.dataset.ct); S.ui.ct44 = v ? off + v : 0; render(); });
      $$('[data-ci]', el).forEach(b => b.onclick = () => ctDetalle44(x.items[Number(b.dataset.ci)]));
    }).catch(e => { $('#ctx', el).innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  } };
};

/* ---------- v4.47 · Correos programados en Captación ---------- */
const SRV447 = () => verGE(srvVer(), '4.47.2');
const progTxt = p => { if (!p) return ''; const f = new Date(p.slice(0, 10) + 'T12:00:00Z'); return f.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) + ', ' + p.slice(11, 16); };
function capProgHtml(x) {
  const L = x.programados || []; if (!L.length) return '';
  return '<h3 class="o30h3">🕘 Programados (' + L.length + ')</h3><div class="card"><div class="list">' + L.map(b => '<div class="li" style="flex-wrap:wrap;gap:6px"><div class="grow" style="min-width:0"><b>' + esc(b.nombre) + '</b><div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(b.asunto) + '</div>' + (b.motivo ? '<div class="tiny" style="color:var(--gold)">' + esc(b.motivo) + '</div>' : '') + '</div><span class="chip info">Programado · ' + esc(progTxt(b.programado)) + '</span><button class="btn sm ghost" data-preh="' + esc(b.id) + '">Cambiar hora</button><button class="btn sm ghost" data-pcan="' + esc(b.id) + '">Cancelar</button></div>').join('') + '</div><p class="tiny muted" style="margin-top:8px">Se envían solos a su hora (como si pulsaras «Enviar»), de lunes a viernes, máx. 5 al día.</p></div>';
}
function progSheet(id, card, done) {
  const manana = new Date(Date.now() + 864e5), v = manana.toISOString().slice(0, 10) + 'T09:30';
  sheet('Programar el envío', '<div class="list"><button class="btn ghost wide" data-pq="manana">🌅 Mañana a las 9:30</button><button class="btn ghost wide" data-pq="lunes" style="margin-top:8px">📅 El lunes a las 9:30</button></div><label class="f" style="margin-top:12px">O elige día y hora</label><input class="in" type="datetime-local" id="pqf" value="' + v + '"><div class="actions"><button class="btn" id="pqok">Programar</button></div><p class="tiny muted">Si cae en festivo o fin de semana con «Mañana» o «Lunes», pasa al siguiente día laborable.</p>', (sh, close) => {
    const go = async d => {
      d.id = id;
      if (card) { const as = $('[data-as]', card), tx = $('[data-tx]', card), pf = $('[data-pdf]', card); if (as) d.asunto = as.value; if (tx) d.texto = tx.value; if (pf) d.pdf = !!pf.checked; }
      let r; if (await command(async () => { r = await api('borProgramar', d, 60000); }, '')) { toast('Programado · ' + progTxt(r.programado)); close(); done(); }
    };
    $$('[data-pq]', sh).forEach(b => b.onclick = () => go({ cuando: b.dataset.pq }));
    $('#pqok', sh).onclick = () => go({ cuando: 'fecha', fecha: $('#pqf', sh).value });
  });
}
function progBind(el, x, reload) {
  $$('[data-prog]', el).forEach(b => b.onclick = () => progSheet(b.dataset.prog, b.closest('.cpc'), reload));
  $$('[data-preh]', el).forEach(b => b.onclick = () => progSheet(b.dataset.preh, null, reload));
  $$('[data-pcan]', el).forEach(b => b.onclick = async () => { if (await command(() => api('borProgCancelar', { id: b.dataset.pcan }), 'Vuelve a Correos para revisar')) reload(); });
  const all = $('#cpall', el); if (all) all.onclick = async () => {
    const edits = {}; $$('.cpc', el).forEach(c => { const s = $('[data-send]', c); if (!s || !$('[data-prog]', c)) return; const as = $('[data-as]', c), pf = $('[data-pdf]', c); edits[s.dataset.send] = { asunto: as ? as.value : undefined, texto: $('[data-tx]', c).value, pdf: pf ? !!pf.checked : undefined }; });
    const n = Object.keys(edits).length; if (!n) return;
    if (!confirm('¿Programar los ' + n + ' correos? Se reparten solos: máx. 5 al día, de lunes a viernes entre las 9:00 y las 11:30.')) return;
    let r; if (await command(async () => { r = await api('borProgramarTodos', { edits: edits }, 90000); }, '')) { const d = Object.keys(r.dias).sort(); toast(r.programados.length + ' programados · ' + d.map(k => progTxt(k + 'T00:00').split(',')[0] + ': ' + r.dias[k]).join(' · ')); reload(); }
  };
}

/* ---------- v4.48 · Reseñas de Google y avisos de temporada ---------- */
const SRV448 = () => verGE(srvVer(), '4.48.0');
const rc48D = d => d ? Number(d.slice(8, 10)) + '/' + Number(d.slice(5, 7)) : '';
const rc48N = (n, a, b) => n + ' ' + (n === 1 ? a : b);
/* Mi día: solo sale si hay algo que necesita un toque tuyo */
function rc48Dia(h) {
  if (!h || !SRV448()) return '';
  const t = h.temporada, w = h.resenasWa || [];
  if (!t && !w.length) return '';
  return (t ? '<a class="card rc48dia" href="#/recordatorios"><span class="em">' + esc(t.ico) + '</span><div class="grow"><b>' + esc(t.nombre) + '</b><small>' + (t.tarde ? 'Tenía que salir el ' : 'Sale el ') + esc(t.diaTxt) + ' a ' + rc48N(t.n, 'cliente', 'clientes') + '. Falta tu ok.</small></div><span class="btn sm">Ver</span></a>' : '') +
    (w.length ? '<a class="card rc48dia" href="#/recordatorios"><span class="em">⭐</span><div class="grow"><b>Pide la reseña por WhatsApp</b><small>' + esc(w.map(x => x.nombre).join(', ')) + ': sin correo. El mensaje ya está escrito.</small></div><span class="btn sm">Abrir</span></a>' : '');
}
const rc48Est = k => k.estado === 'Falta tu ok' && k.dias > 7 ? 'Preparado' : k.estado === 'Lista' ? 'Ok, sale solo' : k.estado === 'Parada' ? 'No se envía' : k.estado;   // sin prisas: el ok solo se pide la última semana
const rc48Chip = k => ({ 'Falta tu ok': 'warn', 'Ok, sale solo': 'ok' })[rc48Est(k)] || '';
const rc48Mail = m => '<div class="rc48m"><div class="as"><small>Asunto</small><b>' + esc(m.asunto) + '</b></div><div class="cu"><h3>' + esc(m.titulo) + '</h3>' + m.lineas.map(l => '<p>' + esc(l) + '</p>').join('') + '<span class="bt">' + esc(m.boton || 'Pedir mi presupuesto') + '</span><small>Si prefieres no recibir más correos como este, date de baja aquí.</small></div></div>';
/* El correo cambia con el vehículo del servicio: se toca uno y se ve el suyo */
const rc48Vehs = r => (r.ejemplos || []).length ? '<div class="rc48v">' + r.ejemplos.map((e, i) => '<button data-rcv="' + i + '"' + (i ? '' : ' class="on"') + '>' + esc(e.veh) + '</button>').join('') + '</div><div id="rcvm">' + rc48Mail(r.ejemplos[0]) + '</div>' : rc48Mail(r.ejemplo);
const rc48VehsBind = sh => {
  let e = (S.rc48.resena.ejemplos || [])[0] || {};
  $$('[data-rcv]', sh).forEach(b => b.onclick = () => { e = S.rc48.resena.ejemplos[Number(b.dataset.rcv)]; $$('[data-rcv]', sh).forEach(x => x.classList.toggle('on', x === b)); $('#rcvm', sh).innerHTML = rc48Mail(e); });
  $('#rcprr', sh).onclick = () => rc48Prueba({ que: 'resena', veh: e.veh || '' });
};
const rc48Wa = (x, que, camp) => '<a class="btn sm ghost" target="_blank" rel="noopener" data-rcwa="' + esc(x.id) + '" data-que="' + que + '" data-camp="' + esc(camp || '') + '" href="https://wa.me/' + waNum(x.tel) + '?text=' + encodeURIComponent(x.wa) + '">' + icon('whatsapp', 's') + 'WhatsApp</a>';
function rc48Html(x) {
  const r = x.resena, L = r.lista, est = i => i.estado === 'pedida' ? '<span class="chip ok">Pedida ' + esc(rc48D(i.pedida)) + '</span>' : i.estado === 'cola' ? '<span class="chip info">' + (i.sale <= C.hoy() ? 'Sale hoy' : 'Sale el ' + esc(rc48D(i.sale))) + '</span>' : i.estado === 'baja' ? '<span class="chip">No quiere avisos</span>' : String(i.tel).length >= 9 ? rc48Wa(i, 'resena') : '<span class="chip">Sin teléfono</span>';
  const u = x.ultima;
  return '<div class="card"><div class="row between"><h2>⭐ Reseñas en Google</h2><label class="switch" aria-label="Pedir reseñas solas"><input type="checkbox" id="rcres"' + (r.auto ? ' checked' : '') + '><span></span></label></div>' +
    '<p class="small muted" style="margin-top:4px">' + (r.auto ? 'Se piden solas: a las 11:00 del día siguiente a firmar el albarán.' : 'Apagado: ahora mismo no se le pide a nadie.') + '</p>' +
    (L.length ? '<div class="list" style="margin-top:6px">' + L.map(i => '<div class="li"><div class="grow"><b>' + esc(i.nombre) + '</b><div class="small muted">' + esc([i.veh, rc48D(i.dia)].filter(Boolean).join(' · ')) + '</div></div>' + est(i) + '</div>').join('') + '</div>' : '<p class="small muted" style="margin-top:8px">Aún no hay clientes particulares atendidos.</p>') +
    '<div class="row wrap" style="margin-top:10px;gap:8px"><button class="btn sm ghost" id="rcver">👁 Ver el correo con cada vehículo</button></div></div>' +
    '<div class="card"><h2>📅 Avisos de temporada</h2><p class="small muted" style="margin-top:4px">A tus clientes particulares, 3 veces al año. Se preparan solos.</p>' +
    x.campanas.map(k => '<button class="rc48c" data-rck="' + esc(k.id) + '"><span class="em">' + esc(k.ico) + '</span><div class="grow"><b>' + esc(k.nombre) + '</b><small>' + esc(k.diaTxt) + ' · ' + (k.correo.length ? rc48N(k.correo.length, 'correo', 'correos') : 'nadie por correo') + (k.whatsapp.length ? ' · ' + k.whatsapp.length + ' por WhatsApp' : '') + '</small></div><span class="chip ' + rc48Chip(k) + '">' + esc(rc48Est(k)) + '</span></button>').join('') +
    '<div class="row between" style="margin-top:12px;gap:12px"><div class="grow"><b style="font-size:14px">Enviar sin preguntarme</b><p class="tiny muted">' + (x.siempre ? 'Salen solos en su día. Te aviso una semana antes por si quieres pararlo.' : 'Una semana antes te sale en Mi día y le das el ok.') + '</p></div><label class="switch" aria-label="Enviar sin preguntarme"><input type="checkbox" id="rcsi"' + (x.siempre ? ' checked' : '') + '><span></span></label></div>' +
    (u ? '<div class="note small">' + esc(u.ico + ' ' + u.nombre) + ': enviado el ' + esc(rc48D(u.dia)) + ' a ' + rc48N(u.n, 'cliente', 'clientes') + '. ' + (u.pedidos ? '<b>' + rc48N(u.pedidos, 'ha pedido', 'han pedido') + ' presupuesto.</b>' : 'Aún nadie ha pedido presupuesto desde el aviso.') + (u.whatsapp || []).map(w => '<div class="row between" style="margin-top:8px;gap:8px"><span class="grow">' + esc(w.nombre) + '</span>' + rc48Wa(w, 'temporada', u.id) + '</div>').join('') + '</div>' : '') + '</div>';
}
function rc48Sheet(id, draw) {
  const k = S.rc48.campanas.find(c => c.id === id); if (!k) return;
  const cerca = k.dias <= 7, gr = p => /caravana|camper/.test(p.veh) ? 'casa' : /coche|furgoneta/.test(p.veh) || !k.textos.otro ? 'coche' : 'otro', nG = { casa: 0, coche: 0, otro: 0 }; k.correo.forEach(p => { nG[gr(p)]++; });
  const RG = { casa: 'Autocaravana · camper', coche: 'Coche · furgoneta', otro: 'Los demás' };
  let g = nG.casa || !(nG.coche + nG.otro) ? 'casa' : nG.coche ? 'coche' : 'otro';
  const nom = p => '<span class="chip">' + (p.hecho ? '✓ ' : '') + esc(p.nombre) + '</span>';
  sheet(k.ico + ' ' + k.nombre,
    '<div class="row wrap" style="gap:6px;margin-bottom:8px"><span class="chip ' + rc48Chip(k) + '">' + esc(rc48Est(k)) + '</span><span class="chip">Sale el ' + esc(k.diaTxt) + ', de 10 a 13 h</span></div>' +
    '<div class="rc48v">' + Object.keys(RG).filter(x => k.textos[x]).map(x => '<button data-rcg="' + x + '">' + RG[x] + (nG[x] ? ' (' + nG[x] + ')' : '') + '</button>').join('') + '</div><div id="rcmx"></div>' +
    '<h3 class="rc48h">Por correo (' + k.correo.length + ')</h3>' + (k.correo.length ? '<div class="row wrap" style="gap:6px">' + k.correo.map(nom).join('') + '</div>' : '<p class="small muted">Nadie, de momento.</p>') +
    (k.whatsapp.length ? '<h3 class="rc48h">Por WhatsApp, lo mandas tú (' + k.whatsapp.length + ')</h3><div class="list">' + k.whatsapp.map(p => '<div class="li"><div class="grow"><b>' + esc(p.nombre) + '</b><div class="small muted">' + esc(p.motivo) + '</div></div>' + (p.hecho ? '<span class="chip ok">Enviado</span>' : cerca ? rc48Wa(p, 'temporada', k.id) : '<span class="chip">Desde el ' + esc(rc48D(penAddDays(k.dia, -7))) + '</span>') + '</div>').join('') + '</div>' : '') +
    (k.fuera.length ? '<details class="rc48f"><summary>No se les manda (' + k.fuera.length + ')</summary>' + k.fuera.map(p => '<div class="row between small" style="padding:6px 0;gap:10px"><span class="grow">' + esc(p.nombre) + '</span><span class="muted" style="text-align:right;max-width:60%">' + esc(p.motivo) + '</span></div>').join('') + '</details>' : '') +
    '<p class="tiny muted" style="margin-top:10px">La lista se vuelve a calcular el día que sale: entran los clientes nuevos y se quitan los que hayan reservado.</p>' +
    (k.estado === 'Falta tu ok' ? '<button class="btn wide" data-rca="ok" style="margin-top:10px">✅ Dar el ok</button>' : k.estado === 'Parada' ? '<button class="btn wide" data-rca="seguir" style="margin-top:10px">▶️ Volver a ponerlo en marcha</button>' : k.ok ? '<button class="btn ghost wide" data-rca="quitar" style="margin-top:10px">Quitar el ok</button>' : '') +
    '<div class="rc48b"><button class="btn sm ghost" id="rctx">✏️ Cambiar texto</button><button class="btn sm ghost" id="rcpr2">✉️ Mandarme una prueba</button><button class="btn sm ghost" id="rcdi">📅 Cambiar día</button>' + (k.estado !== 'Parada' ? '<button class="btn sm ghost" data-rca="parar">🚫 No enviar este</button>' : '') + '</div>', (sh, close) => {
      const pinta = () => { $$('[data-rcg]', sh).forEach(b => b.classList.toggle('on', b.dataset.rcg === g)); $('#rcmx', sh).innerHTML = rc48Mail(Object.assign({}, k.textos[g], { lineas: ['Hola, Ana:'].concat(k.textos[g].lineas) })); };
      pinta(); $$('[data-rcg]', sh).forEach(b => b.onclick = () => { g = b.dataset.rcg; pinta(); });
      rc48WaBind(sh, () => { close(); draw(); });
      $$('[data-rca]', sh).forEach(b => b.onclick = async () => { const a = b.dataset.rca; if (await command(async () => { S.rc48 = await api('recTemp', { id: k.id, accion: a }, 60000); }, a === 'ok' ? 'Hecho. Sale solo el ' + k.diaTxt : a === 'parar' ? 'Este aviso no saldrá' : 'Guardado')) { close(); if (S.midia && S.midia.hoy && a !== 'quitar' && a !== 'seguir') delete S.midia.hoy.temporada; draw(); } });
      $('#rcpr2', sh).onclick = () => rc48Prueba({ id: k.id, g: g });
      $('#rcdi', sh).onclick = () => sheet('Cambiar el día', '<label class="f">Día en que sale</label><input class="in" type="date" id="rcdv" min="' + C.hoy() + '" value="' + esc(k.dia) + '"><p class="tiny muted">Si cae en fin de semana o festivo, sale el siguiente día laborable.</p><div class="actions"><button class="btn" id="rcdg">Guardar</button></div>', (s2, c2) => { $('#rcdg', s2).onclick = async () => { if (await command(async () => { S.rc48 = await api('recTemp', { id: k.id, accion: 'dia', dia: $('#rcdv', s2).value }, 60000); }, 'Día cambiado')) { c2(); close(); draw(); } }; });
      $('#rctx', sh).onclick = () => { const b = k.textos[g].base; sheet('Texto · ' + ({ casa: 'autocaravana, caravana y camper', coche: 'coche y furgoneta', otro: 'los demás vehículos' })[g],
        '<label class="f">Asunto</label><input class="in" id="rcta" maxlength="120" value="' + esc(b.asunto) + '"><label class="f">Título</label><input class="in" id="rctt" maxlength="100" value="' + esc(b.titulo) + '"><label class="f">Mensaje</label><textarea class="in" id="rctm" rows="11" maxlength="1500">' + esc(b.texto) + '</textarea><p class="tiny muted">Lo que va entre llaves se rellena solo: déjalo como está. {vehiculo} es «caravana», «coche»…; {fechas}, las de Semana Santa; {o}, {lo}, {el} y {del} hacen que concuerde.</p><div class="actions">' + (k.textos[g].cambiado ? '<button class="btn ghost" id="rctf">Volver al original</button>' : '') + '<button class="btn" id="rctg">Guardar</button></div>', (s2, c2) => {
          const go = async d => { if (await command(async () => { S.rc48 = await api('recTexto', Object.assign({ t: k.t, g: g }, d), 60000); }, 'Texto guardado')) { c2(); close(); draw(); rc48Sheet(k.id, draw); } };
          $('#rctg', s2).onclick = () => go({ asunto: $('#rcta', s2).value, titulo: $('#rctt', s2).value, texto: $('#rctm', s2).value });
          const f = $('#rctf', s2); if (f) f.onclick = () => go({ fabrica: true });
        }); };
    });
}
async function rc48Prueba(d) { let r; if (await command(async () => { r = await api('recPrueba', d, 60000); }, '')) toast('Prueba enviada a ' + r.a); }
/* Al abrir WhatsApp queda apuntado, para no pedírselo dos veces */
function rc48WaBind(box, done) { $$('[data-rcwa]', box).forEach(a => a.addEventListener('click', () => { const d = { id: a.dataset.rcwa, que: a.dataset.que, camp: a.dataset.camp }; setTimeout(async () => { if (await command(async () => { S.rc48 = await api('recWa', d, 60000); }, 'Apuntado')) { if (S.midia && S.midia.hoy) S.midia.hoy.resenasWa = (S.midia.hoy.resenasWa || []).filter(x => x.id !== d.id); done(); } }, 600); })); }
VIEWS.recordatorios = function () {
  if (!isDir()) return { title: 'Reseñas y temporada', back: true, html: '<div class="card empty">Solo dirección.</div>' };
  if (!SRV448()) return { title: 'Reseñas y temporada', back: true, html: '<div class="card empty">Falta poner el servidor nuevo.</div>' };
  return { title: 'Reseñas y temporada', back: true, html: '<div id="rc48" class="stack">' + (S.rc48 ? rc48Html(S.rc48) : '<div class="card empty">Cargando…</div>') + '</div>', mount: el => {
    const box = $('#rc48', el);
    const draw = () => { if (!document.body.contains(box) || !S.rc48) return; box.innerHTML = rc48Html(S.rc48); wire(); };
    const cfg = (id, k) => { const i = $(id, box); if (i) i.onchange = async () => { const d = {}; d[k] = i.checked; if (!(await command(async () => { S.rc48 = await api('recCfg', d, 60000); }, 'Guardado'))) i.checked = !i.checked; draw(); }; };
    const wire = () => {
      cfg('#rcres', 'resenaAuto'); cfg('#rcsi', 'siempre');
      $('#rcver', box).onclick = () => sheet('Así pide la reseña', rc48Vehs(S.rc48.resena) + '<button class="btn sm ghost" id="rcprr" style="margin-top:10px">✉️ Mandarme esta prueba</button><p class="tiny muted" style="margin-top:10px">El vehículo sale solo del servicio que has cerrado. Se le pide a todos los particulares, como mucho una vez cada 4 meses. Google no deja pedirla solo a los contentos ni dar nada a cambio. Si alguien firma con observaciones, le sale 4 días después, para que te dé tiempo a llamarle.</p>', rc48VehsBind);
      $$('[data-rck]', box).forEach(b => b.onclick = () => rc48Sheet(b.dataset.rck, draw));
      rc48WaBind(box, draw);
    };
    if (S.rc48) wire();
    api('recPanel', {}, 60000).then(x => { S.rc48 = x; draw(); }).catch(e => { if (!S.rc48) box.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; });
  } };
};

/* ================================================================== */
/* v4.49 · Carmen, la directora. Recibe a Enrique, repasa con él lo    */
/* que espera su sí y dice quién lleva cada pantalla. La voz se        */
/* fabrica en el propio aparato: no gasta nada ni sale de aquí.        */
/* ================================================================== */
const OFI49 = 'https://claude.ai/artifact/TdugCUJhrgEjzXy7XRqm4b#habla-';
const EQ49 = { 'em-ceo': ['Carmen', 'Directora'], 'em-ventas': ['Dani', 'Ventas'], 'em-marketing': ['Lucía', 'Marketing'], 'em-cuentas': ['Jorge', 'Cuentas'], 'em-gestoria': ['Manuel', 'Gestoría'], 'em-incidencias': ['Omar', 'Incidencias'], 'em-web': ['Clara', 'Web y app'], 'em-agenda': ['Sara', 'Agenda'], 'em-whatsapp': ['Noa', 'WhatsApp'] };
const LLEVA49 = { midia: 'em-ceo', pendientes: 'em-ceo', objetivos: 'em-ceo', panel: 'em-ceo', servicios: 'em-ceo', captacion: 'em-ventas', comercial: 'em-ventas', clientes: 'em-ventas', solicitudes: 'em-ventas', contenido: 'em-marketing', marketing: 'em-marketing', recordatorios: 'em-marketing', monedero: 'em-marketing', incidencias: 'em-incidencias', dinero: 'em-cuentas', facturas: 'em-cuentas', albaranes: 'em-cuentas', herramientas: 'em-cuentas', contabilidad: 'em-gestoria', agenda: 'em-agenda', equipo: 'em-agenda', horario: 'em-agenda', ajustes: 'em-web', sistema: 'em-web' };
const cara49 = (id, c) => '<img class="ca49 ' + (c || '') + '" src="img/equipo/' + id + '.webp" alt="" loading="lazy">';
const abreOfi49 = id => { const u = OFI49 + id; if (window.innerWidth > 900) window.open(u, 'ofi_hablar', 'popup=yes,width=1180,height=760'); else window.open(u, '_blank', 'noopener'); };
document.addEventListener('click', e => { const b = e.target.closest('[data-of49]'); if (b) { e.preventDefault(); abreOfi49(b.dataset.of49); } const c = e.target.closest('[data-car49]'); if (c) { e.preventDefault(); car49Abre(c.dataset.car49); } });

/* ---------- Quién lleva cada pantalla ---------- */
const tira49 = n => { const id = LLEVA49[n], q = EQ49[id]; return q ? '<div class="ti49">' + cara49(id) + '<span class="grow">Lo lleva <b>' + q[0] + '</b> · ' + q[1] + '</span><button class="btn sm ghost" data-of49="' + id + '">' + icon('mic', 's') + 'Hablar</button></div>' : ''; };
Object.keys(LLEVA49).forEach(n => { const v0 = VIEWS[n]; if (v0) VIEWS[n] = function (r) { const v = v0.apply(this, arguments); if (v && typeof v.html === 'string' && isDir()) v.html = tira49(n) + (n === 'captacion' && S.midia && S.midia.hoy && S.midia.hoy.parada49 ? '<p class="pa49">La búsqueda nocturna está parada desde el ' + rc48D(S.midia.hoy.parada49) + ': la IA de pago no tiene saldo. Lo ya preparado sigue aquí.</p>' : '') + v.html; return v; }; });

/* ---------- Horas que Google Sheets devuelve como «1899-12-30T10:14:44Z» ---------- */
const hora49 = h => { const m = /^1899-12-30T(\d\d):(\d\d):(\d\d)/.exec(String(h || '')); if (!m) return h; const t = Math.round(+m[1] * 60 + +m[2] + +m[3] / 60 - 14.733); return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + (t % 60)).slice(-2); };
const _api49 = api;
api = async function (a, d, t) { const r = await _api49(a, d, t); if (a === 'contenido' && r && Array.isArray(r.items)) r.items.forEach(i => { i.hora = hora49(i.hora); }); if (a === 'miDia') limpio49(r); return r; };

/* ---------- Mi día sin ruido: la búsqueda parada por falta de saldo no es algo urgente suyo; se dice una vez, en Captación ---------- */
const IA49 = /no hay saldo|la IA no los ha devuelto/i, limpio49 = x => { const h = x && x.hoy; if (h && Array.isArray(h.urgentes)) { const f = h.urgentes.filter(u => IA49.test(u.texto)).map(u => String(u.fecha).slice(0, 10)).sort(); if (f.length) h.parada49 = f[0]; const V = {}; h.urgentes = h.urgentes.filter(u => !IA49.test(u.texto) && !V[u.texto] && (V[u.texto] = 1)); } return x; };
limpio49(S.midia);

/* ---------- Lo que espera el sí de Enrique ---------- */
const C49 = { x: null, on: false, cola: [], i: 0, n: 0, hechas: {}, mudo: LS.get('car49mudo', false), ult: null, edita: false };
const uno49 = (n, a, b) => n + ' ' + (n === 1 ? a : b);
async function datos49(fuerza) {
  if (C49.p && !fuerza) return C49.p;
  C49.p = Promise.all([api('borList', {}, 120000).then(x => { S.o30bor = x; }), penLoad().catch(() => null), S.midia ? 0 : o30Load().catch(() => null)]).finally(() => { C49.p = null; });
  return C49.p;
}
function bloques49() {
  const x = S.o30bor || {}, hoy = C.hoy(), P = x.pendientes || [], pr = x.programadas || [];
  const B = [
    { k: 'sol', y: 1, id: 'em-whatsapp', t: ['respuesta a un cliente', 'respuestas a clientes'], L: P.filter(b => b.tipo === 'Solicitud') },
    { k: 'hoy', y: 1, id: 'em-ventas', t: ['llamada', 'llamadas'], L: pr.filter(b => b.dia === hoy) },
    { k: 'pen', y: 1, id: 'em-ceo', t: ['tarea tuya', 'tareas tuyas'], L: (S.pen || []).filter(t => !t.hecho && t.dia && t.dia <= hoy && (!t.quien || t.quien === 'Enrique')) },
    { k: 'cap', id: 'em-ventas', t: ['correo a empresas', 'correos a empresas'], L: P.filter(b => b.tipo !== 'Solicitud') },
    { k: 'nue', id: 'em-ventas', t: ['llamada por poner en hora', 'llamadas por poner en hora'], L: x.llamadas || [] },
    { k: 'tar', id: 'em-ventas', t: ['llamada atrasada', 'llamadas atrasadas'], L: pr.filter(b => b.dia < hoy) }
  ];
  return B.filter(b => b.L.length);
}
const hoy49 = B => B.filter(b => b.y), luego49 = B => B.filter(b => !b.y), total49 = B => B.reduce((n, b) => n + b.L.length, 0), may49 = t => t.charAt(0).toUpperCase() + t.slice(1);
const frase49 = B => { const L = B.map(b => uno49(b.L.length, b.t[0], b.t[1])); return L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || ''; };

/* ---------- La tarjeta de Carmen en Mi día ---------- */
function hero49() {
  const B = S.o30bor ? bloques49() : null, h = new Date().getHours(), s = h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches', nom = esc(String((me() || {}).nombre || '').split(' ')[0]), Y = B ? hoy49(B) : [], R = B ? luego49(B) : [], n = total49(Y);
  return '<section class="ch49"><div class="tx"><small>' + cara49('em-ceo') + 'Carmen · Directora</small><h1>' + (!B ? s + ', ' + nom + '.' : n ? nom + ', hoy te necesito para ' + uno49(n, 'cosa', 'cosas') + '.' : nom + ', hoy no te necesito para nada.') + '</h1><p>' + (!B ? 'Mirando qué espera tu sí…' : n ? esc(may49(frase49(Y))) + '.' : R.length ? 'Lo que queda puede esperar.' : 'Está todo al día.') + '</p><div class="bt">' + (B && !B.length ? '' : '<button class="btn" data-car49="indice"' + (B && !S.o30bor._viejo ? '' : ' disabled') + '>' + (n || !B ? 'Empezar' : 'Ver lo que queda') + '</button>') + '<button class="btn ghost" data-of49="em-ceo">' + icon('mic', 's') + 'Hablar con ella</button></div>' + (R.length ? '<p class="sp">Sin prisa: ' + esc(frase49(R)) + '.</p>' : '') + '</div></section>';
}
const _ini49 = VIEWS.inicio;
VIEWS.inicio = function (r) {
  const v = _ini49(r); if (!v || !v.html || !isDir() || !SRV430()) return v;
  v.html = '<div id="ch49">' + hero49() + '</div>' + v.html; const m = v.mount;
  v.mount = el => {
    if (m) m(el);
    const solo = !((S.data && S.data.users) || []).some(u => u.activo !== false && u.rol !== 'admin' && u.rol !== 'cliente'), limpia = () => { $$('.o30hero', el).forEach(q => q.classList.add('mini49')); $$('.banner', el).forEach(b => { if (/bajo mínimo|lista de compra/i.test(b.textContent) || (solo && /No has fichado/i.test(b.textContent))) b.remove(); }); };
    limpia(); const ob = new MutationObserver(limpia); ob.observe(el, { childList: true, subtree: true }); setTimeout(() => ob.disconnect(), 20000);
    datos49().then(() => { const b = $('#ch49', el); if (b) b.innerHTML = hero49(); fab49(); }).catch(() => { const p = $('#ch49 p', el); if (p) p.textContent = 'No he podido mirar los correos ahora. Pulsa actualizar.'; });
  };
  return v;
};

/* ---------- Su botón, en cualquier pantalla (solo dirección). El equipo sigue con el de siempre ---------- */
const _fab49 = dirFab;
dirFab = function () { if (!isDir()) return _fab49(); ['dirfab', 'dirpan'].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); }); fab49(); };
function fab49() {
  let b = document.getElementById('cf49'); if (!S.token || !isDir()) { if (b) b.remove(); return; }
  if (!b) { document.body.insertAdjacentHTML('beforeend', '<button id="cf49" data-car49="indice" aria-label="Carmen">' + cara49('em-ceo') + '<i hidden></i></button>'); b = document.getElementById('cf49'); }
  const n = S.o30bor ? total49(hoy49(bloques49())) : 0, i = b.querySelector('i'); i.hidden = !n; i.textContent = n > 99 ? '99' : n;
}

/* ---------- Repaso con Carmen ---------- */
const V49 = () => window.VOZ || null;
function car49Abre(k) {
  if (!isDir() || C49.on) return; C49.on = true; C49.hechas = { env: 0, prog: 0, desc: 0, luego: 0, llam: 0, tar: 0 }; C49.k = k || 'indice';
  document.body.insertAdjacentHTML('beforeend', '<div id="cr49" role="dialog" aria-modal="true" aria-label="Repaso con Carmen"><div class="ft"><img class="gd" src="img/equipo/carmen.webp" alt="">' + cara49('em-ceo') + '<div class="qn"><b>Carmen</b><span>Directora</span><em id="cre49"></em></div><p id="crs49" aria-live="polite"></p></div><div class="cu"><header><div class="ba"><i id="crb49"></i></div><span id="crp49"></span><button class="ic" id="crv49" aria-label="Voz"></button><button class="ic" id="crx49" aria-label="Cerrar">' + icon('x') + '</button></header><div class="ma" id="crm49"></div><footer id="crf49"></footer></div></div>');
  document.documentElement.classList.add('no49');
  $('#crx49').onclick = car49Cierra; $('#crv49').onclick = () => { C49.mudo = !C49.mudo; LS.set('car49mudo', C49.mudo); boton49(); if (C49.mudo) calla49(); else { prepara49(); if (C49.ult) habla49(C49.ult); } };
  boton49(); prepara49(); est49('piensa'); indice49(true);
}
function car49Cierra() { C49.on = false; C49.n++; calla49(); const V = V49(); if (V) { V.cierra(); V.nat.descansa(); } const e = document.getElementById('cr49'); if (e) e.remove(); document.documentElement.classList.remove('no49'); fab49(); if (route().name === 'captacion' || route().name === 'inicio' || route().name === 'pendientes') render(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && C49.on && !$('.scrim')) car49Cierra(); });
const calla49 = () => { const V = V49(); if (V) { V.calla(); V.tapa(); } };
const boton49 = () => { const b = $('#crv49'); if (!b) return; const N = V49() && V49().nat, baja = N && N.pro && N.estado === 'baja'; b.innerHTML = C49.mudo ? 'Sin voz' : baja ? (N.baja < 99 ? 'Voz ' + N.baja + ' %' : 'Preparando voz') : N && N.pro ? 'Preparando voz' : 'Con voz'; b.classList.toggle('no', C49.mudo); };
/* la voz natural se baja una sola vez (91 MB): sola en el ordenador o con wifi. Mientras tanto se lee, no suena una voz de robot */
function prepara49() { const V = V49(); if (!V || C49.mudo) return; V.toque(); V.nat.alCambiar = () => { boton49(); if (V.nat.listo && C49.on && C49.pend) { const t = C49.pend; C49.pend = ''; habla49(t); } }; const c = navigator.connection || {}, mano = /android|iphone|ipad|mobile/i.test(navigator.userAgent); if (V.fino()) return; if (V.nat.bajada() || (!c.saveData && c.type !== 'cellular' && (!mano || c.type === 'wifi'))) V.nat.prepara(); }
const est49 = e => { const x = $('#cre49'); if (x) x.textContent = { dice: 'Hablando', oye: 'Te escucha', piensa: 'Un momento…' }[e] || ''; const r = $('#cr49'); if (r) r.dataset.e = e || ''; };
async function habla49(t, alAcabar) {
  C49.ult = t; const n = C49.n, V = V49(), s = $('#crs49'); if (s) s.textContent = t; est49('');
  if (V && !C49.mudo) { if (!V.fino() && !V.nat.listo) { C49.pend = V.nat.pro ? t : ''; } else { C49.pend = ''; await V.di('em-ceo', t, { empieza: () => est49('dice') }); } }
  if (n !== C49.n || !C49.on) return; if (alAcabar) return alAcabar(); oye49(); }
function oye49() { const V = V49(), n = C49.n; if (!V || C49.mudo || C49.edita || !C49.on) return est49(''); const O = { oye: x => { const s = $('#crs49'); if (s) s.textContent = '«' + x + '»'; }, texto: x => { if (n === C49.n) orden49(x); }, estado: e => { if (e === 'escucha') est49('oye'); else if (n === C49.n) est49(''); } }; if (V.abre(O) === 'sr') V.escucha(C49.ult || ''); }
/* lo que se puede decir. Lo que no entiende no hace nada */
const DI49 = [['ya', /\b(env[ií]a(lo)?|m[aá]nda(lo)?) (ya|ahora)( mismo)?\b/], ['todos', /\b(todos|todas|el grupo|los iguales)\b/], ['lee', /\bl[eé]e(me)?(lo|la)?\b/], ['cambia', /\b(cambia|c[aá]mbialo|corrige|edita|modifica)\b/], ['desc', /\b(descarta|desc[aá]rtalo|qu[ií]talo|fuera|b[oó]rralo)\b/], ['luego', /\b(luego|despu[eé]s|m[aá]s tarde|siguiente|pasa|d[eé]jalo|otro)\b/], ['cierra', /\b(cierra|ya est[aá]|terminamos|salir|para|hasta luego)\b/], ['repite', /\b(repite|rep[ií]telo|c[oó]mo dices)\b/], ['si', /\b(s[ií]|vale|dale|ok|okey|perfecto|venga|adelante|programa|progr[aá]malo|env[ií]a|env[ií]alo|m[aá]ndalo|hecha|hecho|empieza|empezamos)\b/], ['no', /\bno\b/]];
function orden49(x) { const t = String(x).toLowerCase(), q = (DI49.find(d => d[1].test(t)) || [])[0], A = C49.act || {}; if (q === 'cierra' && !A.cierra) return car49Cierra(); if (q === 'repite') return habla49(C49.ult); if (q && A[q]) return A[q](); if (q === 'no' && A.luego) return A.luego(); habla49('No te he entendido. ¿Me lo repites?'); }
const pie49 = (B, A) => { C49.act = A; const f = $('#crf49'); f.innerHTML = B.map(b => '<button class="' + (b[2] || '') + '" data-a49="' + b[0] + '">' + b[1] + '</button>').join(''); $$('[data-a49]', f).forEach(b => b.onclick = () => { calla49(); const g = A[b.dataset.a49]; if (g) g(); }); };
const paso49 = (i, n) => { $('#crp49').textContent = n ? i + ' de ' + n : ''; $('#crb49').style.width = n ? Math.round(100 * (i - 1) / n) + '%' : '0'; };

async function indice49(primera) {
  C49.n++; $('#cr49').dataset.k = ''; const n = C49.n; paso49(0, 0); C49.edita = false; const m = $('#crm49');
  if (!S.o30bor || S.o30bor._viejo || primera) { m.innerHTML = '<div class="es49">' + (S.o30bor && !S.o30bor._viejo ? '' : '<p>Mirando tus correos, llamadas y tareas…</p>') + '</div>'; pie49([], {}); try { if (S.o30bor && !S.o30bor._viejo) datos49().then(() => { if (n === C49.n && C49.on) pinta(); fab49(); }).catch(() => { }); else await datos49(); } catch (e) { m.innerHTML = '<div class="es49"><p>' + esc(e.message) + '</p></div>'; return pie49([['si', 'Probar otra vez', 'p']], { si: () => indice49(true) }); } if (n !== C49.n || !C49.on) return; }
  const bot = b => '<button data-b49="' + b.k + '">' + cara49(b.id) + '<b>' + b.L.length + '</b><span>' + (b.L.length === 1 ? b.t[0] : b.t[1]) + '</span><small>' + EQ49[b.id][0] + '</small></button>';
  function pinta() { const B = bloques49(), Y = hoy49(B), R = luego49(B); m.innerHTML = (Y.length ? '<h2 class="ti">Para hoy</h2><div class="gr49">' + Y.map(bot).join('') + '</div>' : '<h2 class="ti">' + (R.length ? 'Hoy no hay nada tuyo' : 'Todo al día') + '</h2>') + (R.length ? '<h3 class="ti2">Sin prisa</h3><div class="gr49">' + R.map(bot).join('') + '</div>' : ''); $$('[data-b49]', m).forEach(b => b.onclick = () => { calla49(); bloque49(b.dataset.b49); }); return B; }
  const B = pinta(); fab49(); est49('');
  if (!B.length) { pie49([['cierra', 'Cerrar', 'p']], { cierra: car49Cierra, si: car49Cierra }); return habla49('Está todo al día, Enrique. No necesito nada tuyo.'); }
  const va = () => bloque49(B[0].k); pie49([['si', (B[0].L.length === 1 ? 'Ver la ' + B[0].t[0] : 'Ver ' + B[0].t[1]).replace('la correo', 'el correo'), 'p'], ['cierra', 'Ahora no', '']], { si: va, cierra: car49Cierra, luego: car49Cierra });
  const Y = hoy49(B); habla49(Y.length ? 'Enrique, para hoy tienes ' + frase49(Y) + '. ¿Empezamos?' : 'Enrique, hoy no te necesito para nada. Si quieres adelantar, quedan ' + frase49(B) + '. ¿Lo vemos?'); }
function bloque49(k) { const b = bloques49().find(q => q.k === k); if (!b) return indice49(); C49.k = k; C49.cola = b.L.slice(); C49.tot = b.L.length; C49.i = 0; C49.pri = true; if (k === 'tar' && b.L.length > 5) return reparte49(b.L); sigue49(); }
function sigue49() { C49.n++; const R = $('#cr49'); if (R) R.dataset.k = C49.i < C49.cola.length ? C49.k : ''; C49.edita = false; C49.seguro = ''; if (C49.i >= C49.cola.length) return fin49(); const b = C49.cola[C49.i]; paso49(C49.i + 1, C49.cola.length); $('#crm49').scrollTop = 0; ({ sol: correo49, cap: correo49, nue: llamada49, tar: llamada49, hoy: llamada49, pen: tarea49 })[C49.k](b); C49.pri = false; }
const pasa49 = (que, luego) => { if (que) C49.hechas[que]++; C49.i++; sigue49(); if (luego) luego(); };
async function haz49(f, texto) { calla49(); est49('piensa'); $$('#crf49 button').forEach(b => { b.disabled = true; }); const s = $('#crs49'); if (s) s.textContent = texto || 'Un momento…'; try { await f(); return true; } catch (e) { $$('#crf49 button').forEach(b => { b.disabled = false; }); est49(''); if (!e.auth) habla49(e.net ? 'No hay conexión. Prueba otra vez.' : 'No ha podido ser: ' + e.message); return false; } }

/* el siguiente hueco libre: cinco correos al día, en días de trabajo, entre las nueve y las once y media, y nunca antes que los ya programados */
const FE49 = { '01-01': 1, '01-06': 1, '05-01': 1, '08-15': 1, '10-12': 1, '11-01': 1, '12-08': 1, '12-25': 1 };
function hueco49() { const x = S.o30bor, N = {}, H = {}; (x.programados || []).forEach(b => { const d = String(b.programado).slice(0, 10); N[d] = (N[d] || 0) + 1; H[String(b.programado).slice(0, 16)] = 1; }); const min = Object.keys(N).sort()[0] || ''; let d = C.hoy(); for (let i = 0; i < 120; i++) { d = penAddDays(d, 1); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (d >= min && w && w < 6 && !FE49[d.slice(5)] && (N[d] || 0) < 5) break; } for (let k = N[d] || 0; ; k++) { const m = 5 + k * 28 + Math.floor(Math.random() * 14), h = d + 'T' + ('0' + (9 + Math.floor(m / 60))).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); if (!H[h]) return h; } }
const quita49 = (l, id) => { S.o30bor[l] = (S.o30bor[l] || []).filter(z => z.id !== id); };
const frases49 = t => String(t).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g) || [String(t)];
/* lo que propone el correo: la frase en la que ofrece algo concreto; si no la hay, lo primero después de presentarse */
const miga49 = t => { const F = frases49(t).map(q => q.trim()).filter(q => !/soy enrique|efecto mariposa|^(hola|buen[oa]s|estimad)|si no (le|os|te) |un saludo|presentaci[oó]n en pdf|nos dedicamos|resp[oó]nd/i.test(q)); return F.find(q => /propon|podr[ií]amos|podemos (empezar|hacer una prueba)|probamos|puedo pasarme|colaboraci[oó]n/i.test(q)) || F.slice(0, 2).join(' '); };
/* del ozono solo se dice que quita los malos olores: por si algún correo nuevo trae otra cosa */
const ozono49 = t => String(t == null ? '' : t).replace(/desinfecci[oó]n (con|de|por|mediante) ozono/g, 'ozono contra los malos olores').replace(/Desinfecci[oó]n (con|de|por|mediante) ozono/g, 'Ozono contra los malos olores').replace(/desinfectar con ozono/g, 'usar ozono contra los malos olores').replace(/desinfectamos con ozono/g, 'usamos ozono contra los malos olores').replace(/ y desinfecci[oó]n\b/g, '').replace(/ y desinfectad([oa]s?)\b/g, ' y sin malos olores').replace(/ y desinfectamos\b/g, ' a fondo');
function correo49(b) {
  if (C49.k !== 'sol') C49.cola.forEach(z => { const x = ozono49(z.texto), y = ozono49(z.asunto); if (x !== z.texto || y !== z.asunto) { z.texto = x; z.asunto = y; z.oz49 = 1; } });
  const sol = C49.k === 'sol', G = sol || !b.grupoNombre ? [] : C49.cola.slice(C49.i).filter(z => z.grupoNombre === b.grupoNombre), m = $('#crm49');
  m.innerHTML = '<div class="chi">' + [sol ? 'Cliente' : b.grupoNombre, b.ubicacion, b.tipo === 'Reintento' ? 'Segundo intento' : ''].filter(Boolean).map(q => '<span>' + esc(q) + '</span>').join('') + '</div><h2>' + esc(b.nombre) + '</h2>' + (b.motivo && !sol ? '<p class="mo">' + esc(b.motivo) + '</p>' : '') + (b.historial ? '<p class="mo">' + esc(b.historial) + '</p>' : '') +
    '<div class="co49">' + (sol ? '<b class="as">' + esc(b.asunto || 'Respuesta por el chat de su solicitud') + '</b>' : '<textarea class="as" id="cra49" rows="1" aria-label="Asunto" readonly>' + esc(b.asunto) + '</textarea>') + '<textarea id="crt49" aria-label="Texto" readonly>' + esc(b.texto) + '</textarea></div>' + (b.pdfOk ? '<label class="pd49"><input type="checkbox" id="crd49"' + (b.pdf === 'Sugerido' ? ' checked' : '') + '> Adjuntar la presentación en PDF</label>' : '');
  const t = $('#crt49'), alto = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; }; alto(); t.oninput = alto; const as = $('#cra49'), alto2 = () => { as.style.height = 'auto'; as.style.height = as.scrollHeight + 'px'; }; if (as) { alto2(); as.oninput = alto2; }
  const d = z => { const o = { id: z.id }; if (z === b) { const a = $('#cra49'), p = $('#crd49'); if (a) o.asunto = a.value.replace(/\s*\n\s*/g, ' ').trim(); o.texto = t.value; if (p) o.pdf = p.checked; } else { if (z.pdfOk) o.pdf = z.pdf === 'Sugerido'; if (z.oz49) { o.texto = z.texto; o.asunto = z.asunto; } } return o; };
  const prog = async z => { const f = hueco49(), r = await api('borProgramar', Object.assign(d(z), { cuando: 'fecha', fecha: f }), 60000); quita49('pendientes', z.id); (S.o30bor.programados = S.o30bor.programados || []).push({ id: z.id, tipo: z.tipo, nombre: z.nombre, email: z.email, asunto: z.asunto, programado: (r && r.programado) || f, motivo: z.motivo }); return (r && r.programado) || f; };
  const A = {
    si: async () => { if (sol) { if (await haz49(async () => { await api('borSend', d(b), 60000); quita49('pendientes', b.id); }, 'Enviando…')) pasa49('env', () => toast('Respuesta enviada')); return; } let f = ''; if (await haz49(async () => { f = await prog(b); }, 'Programando…')) pasa49('prog', () => toast('Sale el ' + progTxt(f))); },
    ya: async () => { if (C49.seguro !== 'ya') { C49.seguro = 'ya'; const q = $('[data-a49=ya]'); if (q) q.textContent = 'Sí, enviarlo ahora'; A.si0 = A.si; C49.act = Object.assign({}, A, { si: A.ya }); return habla49('Sale ahora mismo a ' + b.nombre + '. ¿Lo envío?'); } if (await haz49(async () => { await api('borSend', d(b), 60000); quita49('pendientes', b.id); }, 'Enviando…')) pasa49('env', () => toast('Enviado')); },
    todos: async () => { let k = 0; const ok = await haz49(async () => { for (const z of G) { if (!C49.on) return; const s = $('#crs49'); if (s) s.textContent = 'Programando ' + (k + 1) + ' de ' + G.length + '…'; await prog(z); k++; } }, 'Programando…'); if (k) { const Y = new Set(G.slice(0, k).map(z => z.id)); C49.hechas.prog += k; C49.cola = C49.cola.filter((z, i) => i < C49.i || !Y.has(z.id)); toast(k + ' correos programados'); if (ok) sigue49(); } },
    desc: async () => { if (await haz49(async () => { await api('borDescartar', { id: b.id }); quita49('pendientes', b.id); }, 'Quitándolo…')) pasa49('desc'); },
    luego: () => pasa49('luego'), lee: () => habla49(t.value.replace(/\n+/g, ' ')),
    cambia: () => { C49.edita = !C49.edita; calla49(); est49(''); t.readOnly = !C49.edita; const a = $('#cra49'); if (a) a.readOnly = !C49.edita; $('.co49').classList.toggle('ed', C49.edita); const q = $('[data-a49=cambia]'); if (q) q.textContent = C49.edita ? 'Ya está' : 'Cambiar'; if (C49.edita) { t.focus(); $('#crs49').textContent = 'Escríbelo o díctalo con el teclado.'; } else habla49(sol ? '¿Lo envío así?' : '¿Lo programo así?'); }
  };
  pie49([['si', sol ? 'Enviar' : 'Programar', 'p']].concat(G.length > 1 ? [['todos', 'Los ' + G.length + ' iguales', 's']] : [], [['cambia', 'Cambiar'], ['luego', 'Luego'], ['desc', 'Descartar']], sol ? [] : [['ya', 'Enviar ya']]), A);
  habla49(b.nombre + '. ' + miga49(b.texto) + (C49.pri ? (sol ? ' ¿Se lo envío?' : ' ¿Lo programo?' + (G.length > 2 ? ' Hay ' + G.length + ' como este: si te vale, los programo todos.' : '')) : ''));
}
function llamada49(b) {
  const nue = C49.k === 'nue', m = $('#crm49'), g = String(b.texto || '').split(/\n+/).filter(Boolean).map(l => { const q = /^(Saludo|Pregunta|Propuesta|Cierre):\s*(.*)$/i.exec(l); return q ? '<div><b>' + esc(q[1]) + '</b>' + esc(q[2]) + '</div>' : '<div>' + esc(l) + '</div>'; }).join('');
  m.innerHTML = '<div class="chi">' + [b.grupoNombre, b.ubicacion, Number(b.intentos) ? 'Intento ' + (Number(b.intentos) + 1) : ''].filter(Boolean).map(q => '<span>' + esc(q) + '</span>').join('') + '</div><h2>' + esc(b.nombre) + '</h2>' + (b.motivo ? '<p class="mo">' + esc(b.motivo) + '</p>' : '') + (b.telefono ? '<a class="te49" href="tel:' + esc(telLlama(b.telefono)) + '">' + icon('phone') + esc(b.telefono) + '</a>' : '') + '<div class="gu49">' + g + '</div>';
  if (nue) {
    const s = b.sugerencia || {}, A = { si: async () => { if (await haz49(async () => { await api('llamProgramar', { id: b.id }, 60000); quita49('llamadas', b.id); }, 'Poniéndola en hora…')) pasa49('llam', () => toast('En tu día: ' + penDiaTxt(s.dia) + ' a las ' + s.hora)); }, luego: () => pasa49('luego'), desc: async () => { if (await haz49(async () => { await api('llamDescartar', { id: b.id, motivo: '' }); quita49('llamadas', b.id); }, 'Quitándola…')) pasa49('desc'); }, lee: () => habla49(String(b.texto).replace(/\n+/g, ' ')) };
    pie49([['si', 'Ponerla ' + penDiaTxt(s.dia) + ' a las ' + s.hora, 'p'], ['luego', 'Luego'], ['desc', 'Descartar']], A); return habla49(b.nombre + '. ' + frases49(b.motivo || '')[0] + ' Te propongo ' + penDiaTxt(s.dia) + ' a las ' + s.hora + '.' + (C49.pri ? ' ¿Te va bien?' : ''));
  }
  const res = (r, x) => async () => { if (await haz49(async () => { await api('llamResultado', Object.assign({ id: b.id, resultado: r }, x || {}), 60000); quita49('programadas', b.id); }, 'Apuntando…')) pasa49('llam'); };
  pie49([['si', 'Le interesa', 'p'], ['nc', 'No contesta'], ['ni', 'No le interesa'], ['luego', 'Luego']], { si: () => { car49Cierra(); go('captacion'); toast('Apunta la visita en Llamadas › Le interesa'); }, nc: res('nocontesta'), ni: res('nointeresa'), luego: () => pasa49('luego'), lee: () => habla49(String(b.texto).replace(/\n+/g, ' ')) });
  habla49(b.nombre + '. ' + frases49(b.motivo || '')[0] + (C49.pri ? ' Toca el teléfono y llama. Luego dime cómo ha ido.' : ''));
}
/* llamadas atrasadas: se reparten de cinco en cinco, en vez de arrastrarlas todas */
function reparte49(L) {
  C49.n++; paso49(0, 0); const dias = [], ini = penAddDays(C.hoy(), 1); let d = ini; const tope = ini.slice(5) < '01-07' ? ini.slice(0, 4) + '-01-07' : ini; if (d < tope) d = tope; while (dias.length < Math.ceil(L.length / 5)) { const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w && w < 6 && !FE49[d.slice(5)]) dias.push(d); d = penAddDays(d, 1); }
  const H = ['10:00', '10:15', '10:30', '10:45', '11:00'];
  $('#crm49').innerHTML = '<h2 class="ti">' + L.length + ' llamadas atrasadas</h2><p class="mo">Cinco al día, de 10:00 a 11:00. Empiezan el ' + esc(penDiaTxt(dias[0])) + ' y acaban el ' + esc(penDiaTxt(dias[dias.length - 1])) + '.</p><div class="re49">' + L.map((b, i) => '<div><b>' + esc(b.nombre) + '</b><span>' + esc(penDiaTxt(dias[Math.floor(i / 5)])) + ' · ' + H[i % 5] + '</span></div>').join('') + '</div>';
  const A = { si: async () => { let k = 0; const ok = await haz49(async () => { for (const b of L) { if (!C49.on) return; const s = $('#crs49'); if (s) s.textContent = 'Repartiendo ' + (k + 1) + ' de ' + L.length + '…'; const x = { id: b.id, dia: dias[Math.floor(k / 5)], hora: H[k % 5] }; await api('llamProgramar', x, 60000); if (!k) { const v = await api('borList', {}, 120000), z = (v.programadas || []).filter(q => q.id === b.id); if (z.length !== 1 || String(z[0].dia).slice(0, 10) !== x.dia) throw Error('el servidor no deja mover una llamada que ya tenía hora. Se lo paso a Clara'); } b.dia = x.dia; b.hora = x.hora; k++; } }, 'Repartiendo…'); C49.hechas.llam += k; if (ok) { C49.cola = []; C49.i = 0; fin49(); } }, todos: () => { C49.k = 'tar'; C49.cola = L.slice(); C49.i = 0; sigue49(); }, luego: () => indice49(), cierra: car49Cierra };
  pie49([['si', 'Repartirlas', 'p'], ['todos', 'Verlas una a una'], ['luego', 'Ahora no']], A); habla49('Tienes ' + L.length + ' llamadas atrasadas. Las reparto de cinco en cinco, a partir del ' + penDiaTxt(dias[0]).replace(/^\w+ /, '') + '. ¿Te parece?');
}
function tarea49(t) {
  const m = $('#crm49'); m.innerHTML = '<div class="chi">' + [t.area, t.min ? t.min + ' min' : '', t.dia < C.hoy() ? 'Atrasada' : 'Para hoy'].filter(Boolean).map(q => '<span>' + esc(q) + '</span>').join('') + '</div><h2>' + esc(t.tarea) + '</h2>' + (t.donde ? '<p class="mo">' + esc(t.donde) + '</p>' : '') + (t.notas ? '<div class="gu49"><div>' + esc(t.notas) + '</div></div>' : '');
  const g = async (x, que, txt) => { if (await haz49(async () => { const r = await api('penSave', Object.assign({ id: t.id }, x)); const i = (S.pen || []).findIndex(z => z.id === t.id); if (i >= 0) S.pen[i] = Object.assign({}, S.pen[i], r || x); LS.set('pen', S.pen); }, txt)) pasa49(que); };
  pie49([['si', 'Hecha', 'p'], ['man', 'Pasarla a mañana'], ['luego', 'Luego']], { si: () => g({ hecho: true }, 'tar', 'Marcándola…'), man: () => g({ dia: penAddDays(C.hoy(), 1) }, 'luego', 'Moviéndola…'), luego: () => pasa49('luego') });
  habla49(t.tarea + (C49.pri ? '. ¿Está hecha?' : '.'));
}
function fin49() {
  C49.n++; $('#crp49').textContent = ''; $('#crb49').style.width = '100%'; const h = C49.hechas, L = [[h.prog, 'correo programado', 'correos programados'], [h.env, 'enviado', 'enviados'], [h.llam, 'llamada colocada', 'llamadas colocadas'], [h.tar, 'tarea hecha', 'tareas hechas'], [h.desc, 'descartado', 'descartados'], [h.luego, 'para luego', 'para luego']].filter(q => q[0]), B = bloques49().filter(b => b.k !== C49.k);
  $('#crm49').innerHTML = '<h2 class="ti">Hecho</h2><div class="fi49">' + L.map(q => '<div><b>' + q[0] + '</b><span>' + (q[0] === 1 ? q[1] : q[2]) + '</span></div>').join('') + '</div>'; fab49();
  const sig = B[0], tx = sig ? (sig.L.length === 1 ? sig.t[0] : sig.t[1]) : ''; pie49((sig ? [['si', 'Seguir con ' + tx, 'p']] : []).concat([['cierra', sig ? 'Lo dejamos aquí' : 'Cerrar', sig ? '' : 'p']]), { si: sig ? () => bloque49(sig.k) : car49Cierra, cierra: car49Cierra, luego: car49Cierra });
  habla49(!sig ? 'Ya está todo, Enrique.' : sig.y ? 'Esto ya está. ' + (sig.L.length === 1 ? 'Queda ' : 'Quedan ') + uno49(sig.L.length, sig.t[0], sig.t[1]) + '. ¿Seguimos?' : 'Lo de hoy ya está. Si te apetece adelantar, hay ' + uno49(sig.L.length, sig.t[0], sig.t[1]) + '. Si no, lo dejamos aquí.');
}
setTimeout(() => { if (isDir()) dirFab(); }, 1600);


/* ================================================================== */
/* v4.50 · Más limpia y más rápida                                     */
/* ================================================================== */

/* ---------- Lo que no se usa, escondido. No se borra nada: vuelve en Ajustes, y solo cuando haya alguien en el equipo ---------- */
const OC50 = { horario: 'Control horario', jornada: 'Mi jornada', ia: 'Inteligencia artificial', contenido: 'Contenido de redes' };
const equipo50 = () => ((S.data && S.data.users) || []).some(u => !u.baja && u.activo !== false && u.rol !== 'admin' && u.rol !== 'cliente');
const fuera50 = () => LS.get('todo50', false) ? [] : Object.keys(OC50).filter(k => !(equipo50() && (k === 'horario' || k === 'jornada')));
const _menu50 = menu15; let _todo50 = null;
menu15 = function () {
  _menu50(); if (!SIDE_ADMIN._v30) return;
  if (!_todo50) _todo50 = SIDE_ADMIN.slice();
  const F = fuera50(), L = _todo50.filter(x => !Array.isArray(x) || F.indexOf(x[0]) < 0).filter((x, i, A) => Array.isArray(x) || Array.isArray(A[i + 1]));
  if (L.length !== SIDE_ADMIN.length) { SIDE_ADMIN.length = 0; L.forEach(x => SIDE_ADMIN.push(x)); }
  document.body.classList.toggle('oc50', isDir() && F.length > 0); document.body.classList.toggle('solo50', isDir() && F.indexOf('horario') >= 0);
};
const _aj50 = VIEWS.ajustes;
VIEWS.ajustes = function (r) {
  const v = _aj50(r); if (!v || !v.html || !isDir()) return v;
  const todo = LS.get('todo50', false), box = '<div class="card row between" style="gap:12px"><div class="grow"><h2>Apartados escondidos</h2><p class="small muted" style="margin-top:4px">' + esc(Object.values(OC50).join(', ')) + ' y los botones de IA de pago. No se ha borrado nada.</p></div><button class="btn sm ' + (todo ? '' : 'ghost') + '" id="tod50">' + (todo ? 'Esconderlos' : 'Enseñarlos') + '</button></div>';
  const mk = '<button class="btn danger wide" style="margin-top:12px" data-act="logout">'; v.html = v.html.indexOf(mk) >= 0 ? v.html.replace(mk, box + mk) : v.html + box;
  const m = v.mount; v.mount = el => { if (m) m(el); const b = $('#tod50', el); if (b) b.onclick = () => { LS.set('todo50', !todo); render(); toast(todo ? 'Escondidos' : 'Ya salen en el menú'); }; };
  return v;
};

/* ---------- Abre al momento: enseña lo último visto y, por detrás, lo pone al día ---------- */
const MEM50 = { borList: 'o30bor', herList: 'o30her', mktPanel: 'mk44', objPanel: 'obj50' }; let M50 = {};
const mete50 = () => { M50.u = (me() || {}).id; IDB.tput('m50', JSON.stringify(M50)); };
const _api50 = api;
api = async function (a, d, t) {
  const r = await _api50(a, d, t);
  if (r && isDir()) { if (MEM50[a]) { M50[a] = { t: Date.now(), v: r }; mete50(); } else if (a === 'dinero' && d && d.anio) { M50['dinero' + d.anio] = { t: Date.now(), v: r }; mete50(); } }
  return r;
};
async function saca50() {
  const x = JSON.parse(await IDB.tget('m50') || '{}'); if (!isDir() || x.u !== me().id) return;
  M50 = x; const vale = k => x[k] && x[k].v && Date.now() - x[k].t < 3 * 864e5;
  Object.keys(MEM50).forEach(k => { if (vale(k) && !S[MEM50[k]]) S[MEM50[k]] = Object.assign({}, x[k].v, k === 'borList' ? { _viejo: x[k].t } : {}); });
  Object.keys(x).forEach(k => { if (/^dinero\d/.test(k) && vale(k)) (S.o30din = S.o30din || {})[k.slice(6)] = x[k].v; });
}
const _start50 = start;
start = async function () { try { await Promise.race([saca50(), new Promise(r => setTimeout(r, 400))]); } catch (e) { } return _start50(); };
const _sale50 = logout;
logout = function (m) { M50 = {}; IDB.tput('m50', ''); S.o30bor = S.o30her = S.mk44 = S.obj50 = S.o30din = null; return _sale50(m); };

start();

})();
