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

var EM_FIN = '4.23.0';
