/* ================================================================== */
/* v4.20 · Aurora (antes Brisa): preguntas frecuentes, manual del      */
/* equipo, prioridades de la empresa, plan del día y Claude como       */
/* motor de IA opcional (con Google de respaldo)                       */
/* ================================================================== */

/* ---------- Lo que Aurora sabe responder a los clientes ---------- */
const AURORA_FAQ = [
  'P: ¿Qué hacéis? R: Limpieza profesional de autocaravanas, campers, caravanas, coches y furgonetas, por dentro y por fuera, en nuestra base de San Martín de la Vega o donde esté el vehículo en la Comunidad de Madrid.',
  'P: ¿Dónde estáis? / ¿Venís a mi casa? R: Base en San Martín de la Vega. Vamos a domicilio en toda la Comunidad de Madrid (en autocaravanas el domicilio suma un 10 %). Si lo traes o te lo recogemos en la zona, no hay recargo. Fuera de Madrid lo valora Enrique.',
  'P: ¿Qué necesitáis si vais a domicilio? R: Poder acceder al vehículo y un sitio donde trabajar con espacio alrededor. Te preguntamos si hay toma de agua y de luz cerca; si no la hay, lo valoramos contigo antes.',
  'P: ¿Cuánto tardáis? R: Depende del tamaño y del estado: una camper suele ser media jornada y una autocaravana grande o muy sucia, la jornada entera. Al reservar te damos la franja exacta.',
  'P: ¿Qué diferencia hay entre estándar e intensiva? R: La estándar deja todo limpio (salón, cocina, baño, dormitorio, suelos, cristales por dentro y frigorífico). La intensiva va a fondo: tapicerías, rincones, desmontaje de asientos si se puede y ozono incluido. Si hace tiempo que no se limpia, hay olores, manchas o pelos, la intensiva.',
  'P: ¿Qué es el mantenimiento? R: Una limpieza más ligera y más barata para clientes habituales que la cuidan a menudo y la tienen en buen estado. Lo normal es cada 2-3 meses.',
  'P: ¿Cada cuánto conviene limpiarla? R: Mantenimiento interior cada 2-3 meses si la usas mucho; una integral (por dentro y por fuera) antes y después de la temporada, o cada 6 meses.',
  'P: ¿Qué es el ozono? R: Un tratamiento que elimina olores, bacterias y ácaros. Cuesta 49 € y va incluido en la limpieza intensiva. Hay que ventilar un rato después.',
  'P: ¿Limpiáis el exterior y el techo? R: Sí: exterior básico (carrocería a presión, cristales, llantas y secado con techo) o intensivo (además mosquitos, manchas negras de los canalones y más detalle).',
  'P: ¿Quitáis moho, manchas o pelos de mascota? R: Sí, con la intensiva y los extras de tapicería. Si hay moho o manchas fuertes, mándanos fotos para valorarlo; avisamos si algo no se puede garantizar al 100 %.',
  'P: ¿Usáis productos seguros? R: Productos profesionales adecuados para cada material (tapicerías, plásticos, metacrilato, madera), sin dañar el vehículo.',
  'P: ¿Cuánto cuesta? R: Depende del tamaño, la antigüedad y cómo esté. Da el precio orientativo de la tarifa y ofrece el presupuesto exacto en 1 minuto en la web o en su área.',
  'P: ¿Precio cerrado o puede cambiar? R: El presupuesto es orientativo y lo confirmamos al ver el vehículo; si al recibirlo vemos algo muy distinto (mucho más sucio, moho), te avisamos antes de hacer nada.',
  'P: ¿Cómo reservo? R: Pide el presupuesto, acéptalo y paga la señal del 50 %: en ese momento te confirmamos el día. Desde tu área puedes elegir hueco: de lunes a viernes de 9 a 18 h y sábados de 9 a 14 h.',
  'P: ¿Cómo se paga? R: El 50 % de señal al aceptar el presupuesto (reserva el día) y el resto al terminar el servicio. Te enviamos las facturas por correo y quedan en tu área. La forma de pago te la indicamos en el presupuesto.',
  'P: ¿Puedo cancelar o cambiar la cita? R: Sí, desde tu área o por WhatsApp hasta 24 horas antes. Con menos de 24 horas no se puede cancelar desde la app: habla con Enrique.',
  'P: ¿Cómo sé cómo va mi limpieza? R: Con tu enlace o en tu área ves el servicio en directo: fotos del antes, avance por zonas y fotos del después. Al terminar firmas el albarán y te llega la factura.',
  'P: ¿Cuánto tiempo guardáis las fotos? R: Las fotos de cada servicio están 30 días en tu área. Facturas, albaranes, certificados y contratos se quedan siempre.',
  'P: ¿Qué es el área de clientes? R: Tu espacio privado: pedir presupuesto en 1 minuto, reservar, ver tus servicios en directo, descargar facturas y documentos, tu monedero con bonos y saldo, e «Invita y gana». Se instala en el móvil como una app.',
  'P: ¿Cómo instalo la app? R: Entra en tu área y pulsa «Instalar app» (en iPhone: Compartir › Añadir a pantalla de inicio; en Android: Instalar).',
  'P: ¿Qué son los bonos? R: Packs de limpiezas con descuento: Escapadas −7 %, Temporadas −10 % y Siempre a punto −12 %. Se pagan en dos mitades y las limpiezas quedan en tu monedero.',
  'P: ¿Qué descuentos hay? R: −10 % en tu primera limpieza desde 150 € si creas tu cuenta y los bonos (solo limpieza interior). No se suman: se aplica el mejor. No hay descuento automático por tener el vehículo en San Martín de la Vega: no lo prometas.',
  'P: ¿Qué es Invita y gana? R: En tu área (Monedero) tienes tu enlace y tu QR. Por cada amigo que haga su primera limpieza de 150 € o más (IVA incluido) te damos 10 € de saldo y tu amigo tiene un 10 % en la primera.',
  'P: ¿Qué es ser colaborador? R: Si nos recomiendas a otros (club, trabajo, concesionario, parking, camping), ganas entre un 10 % y un 15 % de lo que facturen, sin inversión. Se pide desde la web o tu área.',
  'P: ¿Qué son las ofertas? R: Si en tu perfil aceptas «recibir ofertas», te avisamos de promociones de temporada. Puedes quitarlo cuando quieras.',
  'P: ¿Trabajáis con empresas o flotas? R: Sí: alquiler de autocaravanas, concesionarios, flotas y talleres. Tienen portal propio con sus vehículos, fotos, incidencias y albaranes, y condiciones según volumen. Para eso, mejor hablar con Enrique.',
  'P: ¿Limpiáis coches normales, furgonetas o camiones? R: Sí: coches (por tamaño), furgonetas, cabezas tractoras y camiones. Para camiones, mejor presupuesto con Enrique.',
  'P: ¿Tengo que vaciar el vehículo? R: Mejor quitar objetos personales y de valor; los armarios y la nevera, vacíos si quieres que se limpien por dentro.',
  'P: ¿Limpiáis depósitos de aguas grises y negras o el WC químico? R: El baño y el WC por fuera sí. Vaciado y limpieza interior de depósitos, consúltalo con Enrique.',
  'P: Algo no ha quedado bien. R: Lo sentimos de verdad. Pásanos fotos y lo revisamos enseguida: escribe por WhatsApp a Enrique (accion whatsapp).',
  'P: ¿Tenéis seguro? / ¿Y si se rompe algo? R: Trabajamos con cuidado y con fotos del antes y del después; cualquier incidencia la ve Enrique contigo directamente (accion whatsapp).',
  'P: ¿Horario de atención? R: De lunes a viernes de 9 a 18 h y sábados de 9 a 14 h. Fuera de ese horario contestamos al día siguiente; Aurora está siempre.',
  'P: ¿Con quién hablo? R: Con Enrique, por WhatsApp o llamada al 614 065 526.'
].join('\n');

/* ---------- Manual de la app para el equipo (y para resolver dudas internas) ---------- */
const EQUIPO_MANUAL = [
  'FICHAR: Mi jornada › Entrar al empezar y Salir al terminar (también pausas). Si se olvida, avisa a dirección para corregirlo.',
  'SERVICIO, PASO A PASO: Servicios › abrir el servicio (o +Nuevo con cliente, matrícula y tipo). 1) Fotos «Antes» al recibirlo (cabina, salón, cocina, baño, dormitorio y exterior). 2) Marcar zonas según se terminan: el cliente lo ve en directo. 3) Ozono si toca. 4) Fotos «Después» desde los mismos ángulos. 5) Control de calidad. 6) Entregar: el cliente firma el albarán en la pantalla y se envía solo.',
  'INCIDENCIAS: Incidencias › Nueva, con fotos y descripción (golpe, rotura, mancha que no sale, algo que faltaba). Siempre ANTES de empezar si ya venía así. Dirección decide.',
  'ALMACÉN: Almacén › registrar lo que se coge y lo que se gasta. Si algo está bajo mínimo, avisar o marcarlo.',
  'CORREGIR: matrícula o una nota mal puesta se corrigen en el servicio (si tienes permiso «corregir»); queda registrado.',
  'TAREAS: las asignadas salen en Inicio › Mis tareas. Al terminar, márcala como hecha.',
  'DOCUMENTOS: Mis documentos: contratos, nóminas y carné (solo lectura).',
  'PROTOCOLO CON EL CLIENTE: puntualidad, presentarse, fotos antes de tocar nada, no mover objetos personales sin avisar, dejar todo como estaba, explicar al entregar lo hecho y cualquier cosa vista (moho, roturas).',
  'PRECIOS Y FACTURAS: el equipo no da precios ni negocia: el cliente pide presupuesto en la web/área o habla con Enrique (614 065 526).',
  'SI ALGO FALLA EN LA APP: cerrar y abrir; si sigue, foto de la pantalla a Enrique.'
].join('\n');

/* ---------- Cómo piensa la empresa: prioridades para el plan del día ---------- */
const DIR_ESTRATEGIA = [
  'REGLA DE ORO: sin clientes y sin servicios no avanzamos. Lo primero siempre es lo que trae o asegura facturación.',
  'ORDEN DE PRIORIDAD DEL DÍA: 1) servicios de hoy/mañana y cobros pendientes (señales y facturas); 2) solicitudes y presupuestos nuevos: responder el mismo día; 3) presupuestos enviados sin respuesta (seguimiento a los 2-3 días); 4) seguimientos vencidos y de hoy en Comercial; 5) captación nueva y colaboradores; 6) marketing (3 publicaciones/semana); 7) administración.',
  'TEMPORADA: de noviembre a febrero es temporada baja: el foco es captación de empresas (alquiler de autocaravanas, concesionarios, parkings, campings, talleres, flotas) y colaboradores, y vender bonos de temporada para arrancar 2027 a tope. De marzo a octubre, foco en ejecutar servicios, reseñas y repetir clientes.',
  'OBJETIVO SEMANAL: al menos 20 contactos comerciales a la semana (ver «contactosSemana»).',
  'CUANDO PIDAN «¿QUÉ PLAN TENEMOS HOY?» o «¿por dónde empiezo?»: responde con un plan corto: 3-6 tareas en orden, cada una con nombre del cliente/prospecto, qué hacer, por qué y tiempo aproximado; luego 1 frase de dónde apretar esta semana. Usa los datos reales del CRM y propone acciones (whatsapp, proxima) para lo más urgente.'
].join('\n');

/* ---------- Motor de IA: Claude (si hay clave) con Google de respaldo ---------- */
const CLAUDE_MODELO = 'claude-sonnet-5-5', CLAUDE_RAPIDO = 'claude-haiku-5-5';
function iaOn_() { const p = props_(); return !!(p.getProperty('CLAUDE_KEY') || p.getProperty('IA_KEY')); }
function claudeFetch_(body) {
  const key = props_().getProperty('CLAUDE_KEY'); if (!key) return null;
  const json = body.generationConfig && body.generationConfig.responseMimeType === 'application/json';
  let system = ((body.systemInstruction && body.systemInstruction.parts) || []).map(p => p.text || '').join('\n');
  if (json) system += '\n\nIMPORTANTE: responde SOLO con un objeto JSON válido, sin ``` ni texto antes o después.';
  const messages = (body.contents || []).map(c => ({ role: c.role === 'model' ? 'assistant' : 'user', content: (c.parts || []).map(p => p.inline_data ? { type: /pdf/.test(p.inline_data.mime_type) ? 'document' : 'image', source: { type: 'base64', media_type: p.inline_data.mime_type, data: p.inline_data.data } } : { type: 'text', text: String(p.text || ' ') }) }));
  const model = props_().getProperty('CLAUDE_MODELO') || (body._rapido ? CLAUDE_RAPIDO : CLAUDE_MODELO);
  const pay = { model: model, max_tokens: body._rapido ? 1200 : 3000, messages: messages };   // sin «temperature»: los modelos actuales de Claude no la aceptan
  if (system) pay.system = system;
  if (Array.isArray(body._tools)) { pay.tools = body._tools; pay.max_tokens = 6000; }
  let r; try { r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, payload: JSON.stringify(pay) }); }
  catch (e) { props_().setProperty('IA_ERR', Utilities.formatDate(new Date(), APP.zona, 'dd/MM HH:mm') + ' · Claude · sin conexión · ' + String(e).slice(0, 200)); return { code: 599, text: '', model: model }; }
  const code = r.getResponseCode(); let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  const out = j && Array.isArray(j.content) ? j.content.filter(x => x.type === 'text').map(x => x.text).join('') : '';
  const busq = j && Array.isArray(j.content) ? j.content.filter(x => x.type === 'server_tool_use').length : 0;
  if (code >= 300 || !out) props_().setProperty('IA_ERR', Utilities.formatDate(new Date(), APP.zona, 'dd/MM HH:mm') + ' · Claude ' + model + ' · ' + code + ' · ' + iaExplica_(code, j && j.error && j.error.message));
  else props_().deleteProperty('IA_ERR');
  return { code: code, text: out, model: model, busquedas: busq };
}
/** Traduce el error a algo que se entienda. */
function iaExplica_(code, msg) {
  const m = String(msg || '');
  if (code === 401 || code === 403 || /api key|invalid.*key|permission/i.test(m)) return 'la clave no es válida o no tiene permiso: vuelve a copiarla entera.';
  if (code === 429 || /quota|rate/i.test(m)) return 'se ha agotado el cupo (demasiadas preguntas seguidas o límite gratuito del día).';
  if (code === 529 || code === 503) return 'el servicio está saturado ahora mismo; prueba en unos minutos.';
  if (/credit|billing|balance/i.test(m)) return 'no hay saldo o falta activar la facturación de la cuenta.';
  return m.slice(0, 220) || 'error ' + code;
}
const _iaGemini = iaFetch_;
iaFetch_ = function (body) {
  let r = null, cErr = '';
  if (props_().getProperty('CLAUDE_KEY')) {
    r = claudeFetch_(body);
    if (r && r.code < 300 && r.text) { props_().deleteProperty('IA_ERR_CLAUDE'); return r; }
    cErr = props_().getProperty('IA_ERR') || ''; props_().setProperty('IA_ERR_CLAUDE', cErr);
  }
  if (!props_().getProperty('IA_KEY')) return r;
  const b = Object.assign({}, body); delete b._rapido;
  const g = _iaGemini(b);
  if (cErr && (!g || g.code >= 300 || !g.text)) props_().setProperty('IA_ERR', 'CLAUDE: ' + cErr + '  ||  GOOGLE: ' + (props_().getProperty('IA_ERR') || ''));
  return g || r;
};

/* ---------- Aurora: nombre y conocimiento ---------- */
asisNombre_ = function () { const p = props_().getProperty('ASIS_NOMBRE'); return !p || p === 'Brisa' ? 'Aurora' : p; };
const _asisPrompt0 = asisPrompt_;
asisPrompt_ = function (ctx, corto) {
  return _asisPrompt0(ctx, corto).replace('=== TARIFA ===', '=== PREGUNTAS FRECUENTES (responde con esto, con tus palabras y breve) ===\n' + AURORA_FAQ + '\n\n=== TARIFA ===');
};

/* ---------- El asistente de dirección conoce la estrategia y el manual ---------- */
const _dirExtra0 = dirExtra_;
dirExtra_ = function (p) {
  const o = _dirExtra0(p) || {};
  o.hoy = day_() + ' (' + ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(day_() + 'T12:00:00Z').getUTCDay()] + ')';
  o.estrategiaYPrioridades = DIR_ESTRATEGIA;
  o.manualDeLaApp = EQUIPO_MANUAL;
  return o;
};

/* ---------- Aurora para el equipo: dudas, fotos, voz, documentos, productos y acciones ---------- */
const EQUIPO_DECIDE = [
  'PUEDES DECIDIR TÚ (como lo haría Enrique): qué producto y técnica usar para cada mancha o material; el orden de trabajo; qué llevar a un servicio; apuntar gastos de almacén; avisar de que algo se acaba; abrir incidencias normales (suciedad extraordinaria, mancha persistente, zona inaccesible, falta material); entregarle sus propios documentos.',
  'SIEMPRE A ENRIQUE (propón la acción «enrique» con un mensaje ya escrito): daños o roturas en el vehículo del cliente; quejas o enfados de un cliente; precios, descuentos, cambios de fecha o trabajos extra que el cliente pida; accidentes o seguridad; dudas sobre nómina o contrato que no estén en sus documentos; cualquier cosa con dinero.',
  'MANCHAS Y PRODUCTOS: recomienda primero con los productos del ALMACÉN (por nombre, con su función y precauciones). Prueba siempre en una zona escondida, de menos a más agresivo, sin empapar tapicerías, sin mezclar químicos, ventilando, y con guantes. Si el producto adecuado está agotado, propón una alternativa del almacén y la acción «aviso» para reponerlo. Si no es seguro hacerlo, dilo y propón incidencia o avisar a Enrique.',
  'QUÉ LLEVAR A UN SERVICIO: según el tipo (interior, intensiva, exterior, ozono, tapicería), lista corta de productos y máquinas del almacén, más lo básico (aspirador, microfibras, cubos, guantes, alargador, fotos con el móvil cargado).'
].join('\n');
function equipoAi_(d, u) {
  if (!u || u.rol === 'cliente') fail_('No disponible.');
  if (!iaOn_()) fail_('La inteligencia artificial no está activada. Pregunta a Enrique.');
  let H = []; (Array.isArray(d.msgs) ? d.msgs : []).slice(-10).forEach(m => { const r = m.r === 'a' ? 'model' : 'user', t = clean_(m.t, 1500); if (!t) return; const l = H[H.length - 1]; if (l && l.r === r) l.t += '\n' + t; else H.push({ r: r, t: t }); });
  while (H.length && H[0].r !== 'user') H.shift();
  if (!H.length || H[H.length - 1].r !== 'user') fail_('Escribe tu pregunta.');
  const q = H[H.length - 1].t;
  const acc = Array.isArray(u.acceso) ? u.acceso : [];
  const cls = read_('Clientes'), nom = id => (cls.find(c => c.id === id) || {}).nombre || '';
  const svs = read_('Servicios').filter(s => !s.cerrado && (u.rol === 'admin' || acc.indexOf(s.cliente) >= 0)).slice(-20).map(s => ({ id: s.id, cliente: nom(s.cliente), matricula: s.matricula || s.chasis, vehiculo: s.vehiculo, tipo: s.tipo, estado: s.estado, suciedad: s.suciedad || '', alcance: s.alcance || '', exterior: !!s.exterior, extras: Array.isArray(s.extras) ? s.extras.join(', ') : String(s.extras || ''), zonas: (Array.isArray(s.grupos) ? s.grupos : []).map(g => g.name).join(', '), notas: (Array.isArray(s.notas) ? s.notas : []).slice(-3).map(n => n.text).join(' | ') }));
  let reservas = []; try { reservas = read_('Solicitudes').filter(x => x.reserva && x.reserva.dia && x.reserva.dia >= day_() && x.cliente && (u.rol === 'admin' || acc.indexOf(x.cliente) >= 0)).slice(0, 15).map(x => ({ dia: x.reserva.dia, hora: x.reserva.hora, cliente: nom(x.cliente) || x.nombre, vehiculo: x.vehiculo, trabajo: x.resumen })); } catch (e) {}
  let tareas = []; try { tareas = read_('Tareas').filter(t => t.para === u.id && t.estado !== 'Hecha').map(t => ({ titulo: t.titulo, fecha: t.fecha, detalle: t.detalle })); } catch (e) {}
  const cut = (x, n) => String(x || '').slice(0, n);
  const alm = read_('Articulos').filter(a => a.estado !== 'Baja' && a.activo !== false).slice(0, 220).map(a => ({ id: a.id, n: cut(a.nombre, 60), marca: cut(a.marca, 30), tipo: a.tipo, para: cut(a.funcion, 120), hay: a.medida === 'nivel' ? (a.nivel && a.nivel !== 'agotado' ? 'sí' : (a.nivel ? 'no' : 'sí')) : (Number(a.cantidad) > 0 || Number(a.reserva) > 0 ? 'sí' : 'no'), mide: a.medida === 'nivel' ? 'nivel' : 'unidades', queda: a.medida === 'nivel' ? (a.nivel || '') : (a.cantidad + ' ' + (a.unidad || '')), ojo: cut(a.precaucion, 120), estado: a.tipo === 'maquina' ? a.estado : undefined }));
  let docs = [];
  if (/n[oó]mina|contrato|carn[eé]|dni|document|papel|vida laboral|certificad/i.test(q)) { try { misDocs_({}, u).forEach(c => c.archivos.forEach(f => docs.push({ id: f.id, carpeta: c.nombre, nombre: f.nombre, fecha: f.fecha }))); } catch (e) {} }
  const normas = props_().getProperty('EQUIPO_NORMAS') || '';
  const sys = 'Eres Aurora, la ayudante del equipo de Efecto Mariposa Clean (limpieza de autocaravanas y vehículos). Hablas con ' + String(u.nombre || '').split(' ')[0] + ', del equipo, como lo haría Enrique: cercana, práctica y segura. Responde en el idioma en que te escriban (normalmente español de España), muy breve: máximo 6 frases o una lista corta. ' +
    'SÉ RESOLUTIVA: siempre das una solución concreta con lo que hay, nunca te quedas en «no tenemos». Formato corto: 1) «Usa:» el producto que SÍ hay (campo hay=sí) más adecuado y cómo aplicarlo (dilución si la sabes, herramienta); si el ideal está agotado, dilo en media frase y da la alternativa que sí hay + acción «aviso» para reponerlo. 2) «Pasos:» 3-6 pasos cortos numerados (p. ej. aspirar, aplicar, dejar actuar, frotar, extraer/aclarar, secar). 3) «Ojo:» una precaución si hace falta. Recomienda solo 1 producto principal (y como mucho 1-2 herramientas), no listas largas. ' +
'NUNCA escribas ids, códigos, referencias ni ubicaciones raras (nada de «a-...», «M005» ni paréntesis con códigos): solo el nombre normal del producto o máquina. Los ids solo van dentro de «acciones». ' +
'QUÉ LLEVAR A UN SERVICIO: mira en SUS SERVICIOS lo contratado (tipo, suciedad, alcance, exterior, extras, zonas) y di qué productos y máquinas preparar, en una lista corta. Si te falta información para acertar (qué servicio es, si está muy sucio, si lleva exterior, ozono o tapicería), haz UNA pregunta concreta antes de responder. Habla como un compañero con experiencia, de tú, natural. ' +
'Si te mandan una foto, descríbela en una frase (mancha, material, daño) y di qué hacer. NUNCA das precios, facturación ni datos de la empresa o de otros compañeros. ' +
    'Puedes PROPONER acciones; la persona las confirma con un botón: ' +
    '{"tipo":"gasto","articulo":"id del ALMACÉN","cantidad":número (si «mide» es unidades) o "nivel":"lleno|medio|poco|agotado" = cómo queda el envase (si «mide» es nivel; si no lo sabes, no lo pongas y se le preguntará),"servicio":"id o vacío","nota":"..."} cuando diga que ha gastado algo; ' +
    '{"tipo":"aviso","articulo":"id","nota":"se está acabando / hay que comprar / máquina estropeada"} ; ' +
    '{"tipo":"incidencia","servicio":"id de SUS SERVICIOS","tipoInc":"' + TIPOS_INCIDENCIA.join('|') + '","texto":"..."} ; ' +
    '{"tipo":"documento","id":"id de SUS DOCUMENTOS","nombre":"..."} cuando pida su nómina, contrato u otro documento suyo; ' +
    '{"tipo":"enrique","texto":"mensaje de WhatsApp para Enrique, claro y corto, firmado con su nombre"} para lo que tiene que decidir Enrique. ' +
    'Usa solo ids exactos de las listas. Si no encuentras el producto o el documento, dilo. ' +
    'Devuelve SOLO JSON {"texto":"...","acciones":[]}.\n' +
    (normas ? '=== NORMAS DE ENRIQUE PARA EL EQUIPO (mandan sobre todo) ===\n' + normas + '\n' : '') +
    '=== CÓMO DECIDIR ===\n' + EQUIPO_DECIDE + '\n=== MANUAL ===\n' + EQUIPO_MANUAL +
    '\n=== SUS SERVICIOS ABIERTOS (lo contratado) ===\n' + JSON.stringify(svs) + '\n=== PRÓXIMAS RESERVAS DE SUS CLIENTES ===\n' + JSON.stringify(reservas) + '\n=== SUS TAREAS ===\n' + JSON.stringify(tareas) +
    '\n=== ALMACÉN (productos, material y máquinas; sin precios) ===\n' + JSON.stringify(alm) +
    (docs.length ? '\n=== SUS DOCUMENTOS ===\n' + JSON.stringify(docs) : (/n[oó]mina|contrato|carn[eé]|dni|document/i.test(q) ? '\n=== SUS DOCUMENTOS ===\n(no hay ninguno subido todavía: que se lo pida a Enrique)' : '')) +
    '\nHoy es ' + day_() + '.';
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).slice(0, 3).filter(f => /^data:image\/(jpeg|png|webp);base64,/.test(String(f)) && String(f).length < 3000000);
  const contents = H.map((m, i) => { const parts = [{ text: m.t }]; if (i === H.length - 1) fotos.forEach(f => { const mm = String(f).match(/^data:(image\/\w+);base64,(.*)$/); parts.push({ inline_data: { mime_type: mm[1], data: mm[2] } }); }); return { role: m.r, parts: parts }; });
  const r = iaFetch_({ systemInstruction: { parts: [{ text: sys }] }, contents: contents, generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }, _rapido: true });
  if (!r || r.code >= 300 || !r.text) fail_(r && r.code === 429 ? IA_LIMITE : 'Ahora no puedo contestar. ' + (props_().getProperty('IA_ERR') || ''));
  const j = iaJson_(r.text) || { texto: r.text, acciones: [] };
  const ids = {}, mid = {}; alm.forEach(a => { ids[a.id] = a.n; mid[a.id] = a.mide; }); const sv = {}; svs.forEach(s => sv[s.id] = s.matricula || s.vehiculo); const dc = {}; docs.forEach(x => dc[x.id] = x.nombre);
  const acciones = (Array.isArray(j.acciones) ? j.acciones : []).slice(0, 6).map(a => {
    if (!a || typeof a !== 'object') return null;
    if ((a.tipo === 'gasto' || a.tipo === 'aviso') && ids[a.articulo]) return { tipo: a.tipo, articulo: a.articulo, nombre: ids[a.articulo], medida: mid[a.articulo], cantidad: mid[a.articulo] !== 'nivel' && Number(a.cantidad) > 0 ? Number(a.cantidad) : undefined, nivel: mid[a.articulo] === 'nivel' && NIVELES.indexOf(a.nivel) >= 0 ? a.nivel : undefined, servicio: sv[a.servicio] ? a.servicio : '', nota: clean_(a.nota, 200) };
    if (a.tipo === 'incidencia' && sv[a.servicio]) return { tipo: 'incidencia', servicio: a.servicio, vehiculo: sv[a.servicio], tipoInc: TIPOS_INCIDENCIA.indexOf(a.tipoInc) >= 0 ? a.tipoInc : 'Otra incidencia', texto: clean_(a.texto, 600) };
    if (a.tipo === 'documento' && dc[a.id]) return { tipo: 'documento', id: a.id, nombre: dc[a.id] };
    if (a.tipo === 'enrique' && a.texto) return { tipo: 'enrique', texto: clean_(a.texto, 800), telefono: String((emisor_() || {}).telefono || '614065526').replace(/\D/g, '') };
    return null;
  }).filter(Boolean);
  return { texto: clean_(j.texto, 3000) || '…', acciones: acciones };
}
/** Ejecuta una acción propuesta por Aurora, ya confirmada por la persona. */
function equipoAccion_(d, u) {
  if (!u || u.rol === 'cliente') fail_('Sin permiso.');
  const a = d.a || {};
  if (a.tipo === 'gasto') { const o = { id: a.articulo, tipo: 'consumo', servicio: a.servicio || '', nota: clean_(a.nota, 200) || 'Apuntado con Aurora' }; if (a.nivel) o.nivel = a.nivel; else o.cantidad = a.cantidad || 1; return invMove_(o, u); }
  if (a.tipo === 'aviso') return invMove_({ id: a.articulo, tipo: 'aviso', nota: clean_(a.nota, 200) || 'Avisado con Aurora' }, u);
  if (a.tipo === 'incidencia') return serviceOp_({ id: a.servicio, op: 'incident', d: { incidentId: 'ia' + uid_().slice(0, 10), type: TIPOS_INCIDENCIA.indexOf(a.tipoInc) >= 0 ? a.tipoInc : 'Otra incidencia', text: clean_(a.texto, 600), blocking: false, visible: true } }, u);
  fail_('Acción no válida.');
}
/** Agenda del empleado: sus tareas con fecha, reservas de sus clientes y servicios abiertos (sin precios). */
function miAgenda_(d, u) {
  if (!u || u.rol === 'cliente') fail_('Sin permiso.');
  const acc = Array.isArray(u.acceso) ? u.acceso : [], todo = u.rol === 'admin';
  const cls = read_('Clientes'), nom = id => (cls.find(c => c.id === id) || {}).nombre || '';
  const hoy = day_(), hasta = shift_(hoy, 30), L = [];
  try { read_('Tareas').filter(t => t.para === u.id && t.estado !== 'Hecha').forEach(t => L.push({ dia: t.fecha || '', hora: '', tipo: 'tarea', titulo: t.titulo, detalle: t.detalle || '', id: t.id, servicio: t.servicio || '' })); } catch (e) {}
  try { read_('Solicitudes').filter(x => x.reserva && x.reserva.dia && x.reserva.dia >= hoy && x.reserva.dia <= hasta && x.cliente && (todo || acc.indexOf(x.cliente) >= 0) && (todo || !Array.isArray(x.limpia) || !x.limpia.length || x.limpia.indexOf(u.id) >= 0)).forEach(x => L.push({ dia: x.reserva.dia, hora: typeof hTxt_ === 'function' ? hTxt_(Number(x.reserva.hora)) : String(x.reserva.hora || ''), horas: x.reserva.horas || '', tipo: 'servicio', titulo: (nom(x.cliente) || x.nombre) + (x.vehiculo ? ' · ' + x.vehiculo : ''), detalle: (x.reserva.confirmada ? '✓ Confirmada' + (x.reserva.confirmadaPor ? ' por ' + x.reserva.confirmadaPor : '') + ' · ' : '⏳ Sin confirmar todavía · ') + (x.resumen || '') + ((cls.find(c => c.id === x.cliente) || {}).direccion ? ' · ' + (cls.find(c => c.id === x.cliente) || {}).direccion : ''), confirmada: !!x.reserva.confirmada, servicio: x.servicio || '' })); } catch (e) {}
  read_('Servicios').filter(s => !s.cerrado && (todo || acc.indexOf(s.cliente) >= 0) && (todo || !Array.isArray(s.limpia) || !s.limpia.length || s.limpia.indexOf(u.id) >= 0)).forEach(s => { if (!L.some(x => x.servicio === s.id)) L.push({ dia: '', hora: '', tipo: 'abierto', titulo: nom(s.cliente) + ' · ' + [s.matricula || s.chasis, s.vehiculo].filter(Boolean).join(' '), detalle: s.tipo, servicio: s.id }); });
  L.sort((a, b) => String(a.dia || '9999').localeCompare(String(b.dia || '9999')) || String(a.hora).localeCompare(String(b.hora)));
  return { hoy: hoy, items: L };
}
Object.assign(PORTAL_ACTIONS, { equipoAi: equipoAi_, equipoAccion: equipoAccion_, miAgenda: miAgenda_ });

