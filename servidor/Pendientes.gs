/* ================================================================== */
/* v4.29 · Pendientes: lista de tareas internas de dirección           */
/* Pestaña «Pendientes» de la hoja, con columnas legibles y sin JSON:  */
/* id, hecho, dia, tarea, area, quien, donde, notas, creado, actualizado */
/* Se pueden añadir filas a mano (o desde otro chat) sin id: la app    */
/* les asigna uno al leerlas.                                          */
/* ================================================================== */
const PEN_COLS = ['id', 'hecho', 'dia', 'tarea', 'area', 'quien', 'donde', 'notas', 'creado', 'actualizado', 'min', 'prioridad', 'aplazada'];
const PEN_PRIO = ['Alta', 'Media', 'Baja'];
const PEN_AREAS = ['Seguridad', 'Web y Google', 'Captación', 'Reuniones', 'App', 'Redes', 'Administración'];
const PEN_QUIEN = ['Enrique', 'María', 'Claude'];
function penSolo_(u) { admin_(u); if (u.rol !== 'admin') fail_('Solo dirección.'); }
function penSheet_() {
  let sh = sheet_('Pendientes');
  if (!sh) {
    sh = ss_().insertSheet('Pendientes');
    sh.getRange(1, 1, 1, PEN_COLS.length).setValues([PEN_COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
/** v4.30: añade a la cabecera las columnas nuevas (duración, prioridad, veces aplazada) sin tocar lo demás. */
function penHeader_() {
  const sh = penSheet_(), head = sh.getDataRange().getValues()[0] || [], have = head.map(h => penN_(h));
  const falta = PEN_COLS.filter(c => have.indexOf(penN_(c)) < 0);
  if (!falta.length) return;
  const last = head.filter(v => v !== '' && v != null).length;
  sh.getRange(1, last + 1, 1, falta.length).setValues([falta]);
}
function penNormPrio_(v) { const t = penN_(v); if (!t) return ''; if (/^(a|alta|urgente|1|!)/.test(t)) return 'Alta'; if (/^(b|baja|3)/.test(t)) return 'Baja'; return 'Media'; }
function penNormMin_(v) { if (v === '' || v == null) return ''; const t = String(v).toLowerCase().replace(',', '.'); let m = t.match(/([\d.]+)\s*h/); if (m) return Math.round(Number(m[1]) * 60); m = t.match(/\d+/); return m ? Math.max(5, Math.min(480, Number(m[0]))) : ''; }
function penNormDia_(v) {
  if (v === '' || v == null) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) return Utilities.formatDate(v, APP.zona, 'yyyy-MM-dd');
  const t = String(v).trim().toLowerCase();
  if (!t || /^(sin fecha|cuando pueda|-|—)$/.test(t)) return '';
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (m) {
    const hoy = day_(), yHoy = Number(hoy.slice(0, 4));
    let y = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : yHoy;
    const mm = ('0' + m[2]).slice(-2), dd = ('0' + m[1]).slice(-2);
    if (!m[3] && (y + '-' + mm + '-' + dd) < shift_(hoy, -180)) y++;   // «14/01» en diciembre = enero siguiente
    return y + '-' + mm + '-' + dd;
  }
  return '';
}
function penNormHecho_(v) { return v === true || /^(true|verdadero|s[ií]|x|✓|✔|hecho|1)$/i.test(String(v || '').trim()); }
function penNormArea_(v) { const t = String(v || '').trim(); if (!t) return ''; const k = PEN_AREAS.find(a => a.toLowerCase() === t.toLowerCase() || penN_(a) === penN_(t)); return k || t; }
function penNormQuien_(v) { const t = String(v || '').trim(); if (!t) return ''; const k = PEN_QUIEN.find(a => penN_(a) === penN_(t)); return k || t; }
function penN_(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
/** Lee la pestaña; da id a las filas que no lo tienen y devuelve las tareas normalizadas. */
function penRead_() {
  const sh = penSheet_(), vals = sh.getDataRange().getValues();
  if (!vals.length) return [];
  const head = vals[0].map(h => penN_(h)), ix = {};
  PEN_COLS.forEach(c => { ix[c] = head.indexOf(penN_(c)); });
  if (ix.tarea < 0) fail_('La pestaña «Pendientes» no tiene la columna «tarea».');
  const out = [], fix = [];
  for (let r = 1; r < vals.length; r++) {
    const row = vals[r], g = c => ix[c] >= 0 ? row[ix[c]] : '';
    const tarea = String(g('tarea') || '').trim(); if (!tarea) continue;
    let id = String(g('id') || '').trim();
    if (!id) { id = 'p' + uid_().slice(0, 8); fix.push([r + 1, id]); }
    out.push({ id: id, fila: r + 1, hecho: penNormHecho_(g('hecho')), dia: penNormDia_(g('dia')), tarea: tarea, area: penNormArea_(g('area')), quien: penNormQuien_(g('quien')), donde: String(g('donde') || '').trim(), notas: String(g('notas') || '').trim(), creado: g('creado') ? String(g('creado')) : '', actualizado: g('actualizado') ? (Object.prototype.toString.call(g('actualizado')) === '[object Date]' ? g('actualizado').toISOString() : String(g('actualizado'))) : '', min: penNormMin_(g('min')), prioridad: penNormPrio_(g('prioridad')), aplazada: Number(g('aplazada')) || 0 });
  }
  if (fix.length && ix.id >= 0) fix.forEach(f => sh.getRange(f[0], ix.id + 1).setValues([[f[1]]]));
  return out;
}
function penCheck_(sh) { try { const n = sh.getLastRow(); if (n > 1) sh.getRange(2, 2, n - 1, 1).insertCheckboxes(); } catch (e) {} }
function penRow_(t) { return [t.id, t.hecho ? true : false, t.dia || '', t.tarea, t.area || '', t.quien || '', t.donde || '', t.notas || '', t.creado || iso_(), iso_(), t.min === '' || t.min == null ? '' : Number(t.min), t.prioridad || '', Number(t.aplazada) || 0]; }
function penList_(d, u) { penSolo_(u); return locked_(() => { penHeader_(); return penRead_(); }).map(t => { delete t.fila; return t; }); }
function penSave_(d, u) {
  penSolo_(u);
  const tarea = clean_(d.tarea, 300); if (!tarea && !d.id) fail_('Escribe la tarea.');
  return locked_(() => {
    penHeader_();
    const sh = penSheet_(), L = penRead_();
    const prev = d.id ? L.find(t => t.id === d.id) : null;
    if (d.id && !prev) fail_('Esa tarea ya no existe.');
    const t = Object.assign({}, prev || { id: 'p' + uid_().slice(0, 8), hecho: false, creado: iso_() });
    if (d.tarea !== undefined) t.tarea = tarea || t.tarea;
    if (d.dia !== undefined) t.dia = penNormDia_(d.dia);
    if (d.area !== undefined) t.area = penNormArea_(clean_(d.area, 40));
    if (d.quien !== undefined) t.quien = penNormQuien_(clean_(d.quien, 40));
    if (d.donde !== undefined) t.donde = clean_(d.donde, 200);
    if (d.notas !== undefined) t.notas = clean_(d.notas, 1500);
    if (d.hecho !== undefined) t.hecho = !!d.hecho;
    if (d.min !== undefined) t.min = penNormMin_(d.min);
    if (d.prioridad !== undefined) t.prioridad = penNormPrio_(d.prioridad);
    if (d.dia !== undefined && prev && d.dia !== prev.dia) t.aplazada = 0;
    const row = penRow_(t);
    if (prev) sh.getRange(prev.fila, 1, 1, PEN_COLS.length).setValues([row]); else { sh.appendRow(row); penCheck_(sh); }
    delete t.fila; t.actualizado = row[9];
    return t;
  });
}
function penDel_(d, u) {
  penSolo_(u);
  return locked_(() => {
    const sh = penSheet_(), ids = Array.isArray(d.ids) ? d.ids : [d.id];
    const L = penRead_().filter(t => ids.indexOf(t.id) >= 0).sort((a, b) => b.fila - a.fila);
    L.forEach(t => sh.deleteRow(t.fila));
    return { borradas: L.length };
  });
}
Object.assign(ACTIONS, { penList: penList_, penSave: penSave_, penDel: penDel_ });

