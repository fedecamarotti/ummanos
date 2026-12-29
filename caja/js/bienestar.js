/* =====================================================================
   BIENESTAR (26/12/2026) — reemplaza a Momoyoga: clases, oficios y talleres, alumnos, packs y presentes.
   Por ahora solo Fede y Pedro (puedeVerBienestar en base.js).

   Colecciones
   - bienestar/_config  {horario:[…]}  si no existe, vale BN_HORARIO de acá. Colores: fijos por clase (BN_COLORES)
   - bienestar/_alumnos {l:{'APELLIDO, NOMBRE': 'AAAA-MM-DD' (último vencimiento, '' si solo clase de prueba)}}
   - bienPacks/{id}     id = el del movimiento (o mm + n° de pedido de Momoyoga)
       {pac, area, n (concepto), cred, total, desde, vence, usos:{cid:true}, fijas:{cid:importe}, log:[{t,m,q,en}], origen:'mov'|'momoyoga', anulado}
   - bienClases/{cid}   cid = AAAA-MM-DD_HHMM_CLASE. Existe solo si la clase tiene anotados o algún cambio de ese día
       {fechaISO, hora, hasta, clase, area, prof?, cupo?, cancelada, movida (se pasó a otro día: no se muestra), a (a cuál), suelta, anot:[{pac, pk|prueba, pres:''|'P'|'A', nota, cp, por}], pacs:[…]}

   - bienLugares/{cid}  lo mismo SIN alumnos {fechaISO, hora, hasta, clase, area, prof, cancelada, movida, suelta}: solo hace falta cuando un día difiere del horario fijo
   Profesores (usuarios/{uid}.bien = {prof, esp}): solo lectura. Reciben de bienClases SOLO las suyas (prof == bien.prof, lo exigen las reglas; por eso
   todo documento lleva prof) y de bienLugares el horario de las demás. No reciben packs, deudas ni movimientos.
   → Al cambiar prof, cancelar o crear una clase suelta hay que escribir también bienLugares (bnLugar).

   Reglas de Fede
   - El pack se carga en Movimientos y aparece solo (bnSincronizar). Queda para usar aunque se deba.
   - Se descuenta 1 crédito al anotar (presente o ausente). Si se saca a la persona o se cancela la clase, vuelve.
   - Dura hasta el mismo día del mes siguiente (24 y 48 créditos: 6 meses). Se usa primero el que vence antes.
   - Extender o agregar clases: nota obligatoria. Lo pagado se reparte entre todas las clases; las de meses ya liquidados no cambian (fijas).
   - Cupo completo: avisa y deja anotar igual.
   - Clases de prueba y bonus de recepción (desde enero 2027; se cobra desde el 40% = ventas / clases del mes, planilla clasesPrueba):
       · la venta se marca sola al cargar en Movimientos el primer pack después de la prueba (bnVentasPrueba), en el mes de la venta, hasta el mes siguiente al de la prueba;
         si es en otro mes se agrega una fila en ese mes (suma clase y venta) y el mes de la prueba, ya cerrado, no se toca;
       · reservó, no vino y reprogramó: una sola clase, la del día nuevo (salvo que la anterior sea de un mes cerrado);
       · clase cancelada por Ummana: la fila queda con cancelada:true y no cuenta.
   - BL es un solo espacio, compartido con la Agenda (26/12/2026):
       · cada clase de BL queda en la Agenda como bloqueo (bnEspejo: agendaTurnos y agendaLugares, id 'bn_'+cid) y ahí nadie puede agendar encima;
       · lo que hay en BL en la Agenda (turnos, bloques, sueroterapia) se ve en gris acá, y no deja guardar una clase encima (bnAgendaBL).
     bienPacks.cp = id de la fila donde se contó la venta ('-' si no corresponde)
   - No puede haber dos clases a la vez en el mismo espacio (SL, CO o BL): no deja guardar (bnChoques, bnRevisar).
   ===================================================================== */
const BN_DESDE = '2026-12-27';          // los packs anteriores vienen de Momoyoga
const BN_HOR_DESDE = '2027-01-01';      // desde acá vale el horario fijo; antes, solo lo traído de Momoyoga
const BN_AREAS_MOV = ['BIENESTAR','ALFARERIA','ENCUADERNACION','PUNTILLISMO','CURSOS Y TALLERES'];
const BN_TIPOS = {clase:'Clases', oficio:'Oficios', taller:'Talleres'};
const BN_AREAS = {BIENESTAR:'clase', INDIVIDUAL:'clase', ALFARERIA:'oficio', ENCUADERNACION:'oficio', PUNTILLISMO:'oficio', INMERSION:'taller', 'GRUPO DE ESTUDIO':'taller'};
// Un color fijo por clase (Fede, 26/12/2026). Las variantes ("- GUIADA", "(ESPECIAL FERIADO)", "SERIE 01") van con el color de su clase
const BN_COLORES = {'TAI CHI CHUAN':'#74b88c','MEDITACION':'#c9564c','ASHTANGA MYSORE':'#a07fcf','ASHTANGA VINYASA YOGA':'#5b9bc4','HATHA YOGA':'#d6b23f','YOGA SUAVE':'#e08fb0','CHI KUNG':'#4fb0a8','CLASE INDIVIDUAL':'#8a8f98',
  'GRUPO DE ESTUDIO Y REFLEXION DE MINDFULNESS':'#b58f73','CERAMICA ESCULTORICA':'#c07a4f','ALFARERIA ESCULTORICA':'#c07a4f','ENCUADERNACION ARTESANAL':'#7f86bb','PUNTILLISMO DECORATIVO':'#93a94e','PUNTILLISMO':'#93a94e'};
const BN_PROFES = ['LABOMBARDA, MAXI','HERRERO, MARIELA','FERRETI, EUGENIA','BARBIERI, PEDRO','MARELLI, LAURA','CRUPI, ANA','ORIGONE, PAULA','BARBIERI, EUGENIA','RAGGI, MARIANA','VACAREZZA, ALMA'];
const BN_ESPACIOS = {sl:'Salón', co:'Cocina', bl:'Biblioteca'};   // SL = clases e inmersión; CO = oficios; BL = grupos de estudio (Mariela)
const BN_COLOR_LIBRE = ['#8a8f98','#b58f73','#6fa3a0','#b77fa0','#a39a55'];
const _h = (dia, hora, hasta, clase, prof, area, cupo)=> ({dia, hora, hasta, clase, prof, area, cupo, desde:BN_HOR_DESDE, fin:''});
const BN_HORARIO = [
  _h(1,'08:30','09:30','TAI CHI CHUAN','LABOMBARDA, MAXI','BIENESTAR',12), _h(1,'10:30','11:30','MEDITACION','HERRERO, MARIELA','BIENESTAR',12), _h(1,'18:30','20:00','ASHTANGA MYSORE','FERRETI, EUGENIA','BIENESTAR',12),
  _h(2,'08:00','09:30','ASHTANGA MYSORE','FERRETI, EUGENIA','BIENESTAR',12), _h(2,'10:30','11:30','YOGA SUAVE','MARELLI, LAURA','BIENESTAR',12), _h(2,'13:00','15:30','CERAMICA ESCULTORICA','BARBIERI, EUGENIA','ALFARERIA',8),
  _h(2,'17:00','18:00','TAI CHI CHUAN','LABOMBARDA, MAXI','BIENESTAR',10), _h(2,'17:30','19:30','PUNTILLISMO DECORATIVO','VACAREZZA, ALMA','PUNTILLISMO',8), _h(2,'18:30','19:30','MEDITACION','HERRERO, MARIELA','BIENESTAR',12),
  _h(3,'08:00','09:30','HATHA YOGA','CRUPI, ANA','BIENESTAR',12), _h(3,'17:30','19:30','ENCUADERNACION ARTESANAL','RAGGI, MARIANA','ENCUADERNACION',8), _h(3,'18:30','20:00','HATHA YOGA','CRUPI, ANA','BIENESTAR',12),
  _h(4,'08:00','09:30','ASHTANGA MYSORE','FERRETI, EUGENIA','BIENESTAR',12), _h(4,'09:00','11:30','CERAMICA ESCULTORICA','BARBIERI, EUGENIA','ALFARERIA',8), _h(4,'17:30','19:30','PUNTILLISMO DECORATIVO','VACAREZZA, ALMA','PUNTILLISMO',8), _h(4,'18:30','20:00','ASHTANGA VINYASA YOGA - GUIADA','BARBIERI, PEDRO','BIENESTAR',12),
  _h(5,'08:00','09:30','ASHTANGA MYSORE','FERRETI, EUGENIA','BIENESTAR',12), _h(5,'10:30','11:30','YOGA SUAVE','MARELLI, LAURA','BIENESTAR',12), _h(5,'18:30','20:00','HATHA YOGA','BARBIERI, PEDRO','BIENESTAR',12),
];
const BN_SEM = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];

/* ---------- fechas ---------- */
const bnF = iso=>{ const [y,m,d] = iso.split('-').map(Number); return new Date(y, m-1, d); };
const bnISO = d=> `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const bnMas = (iso, n)=>{ const d = bnF(iso); d.setDate(d.getDate()+n); return bnISO(d); };
const bnMasMes = (iso, n)=>{ const d = bnF(iso), q = d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+n); d.setDate(Math.min(q, new Date(d.getFullYear(), d.getMonth()+1, 0).getDate())); return bnISO(d); };
const bnCorta = iso=>{ if(!iso) return '—'; const [y,m,d] = iso.split('-'); return `${+d}/${+m}${y!==hoyISO().slice(0,4) ? '/'+y.slice(2) : ''}`; };
const bnLarga = iso=>{ const d = bnF(iso); return `${BN_SEM[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()}`; };
const bnHora = h=> String(h||'').replace(/^0/,'');

/* ---------- estado ---------- */
let bnTab = 'cal', bnMes = hoyISO().slice(0,7), bnDia = hoyISO(), bnVista = agMovil() ? 'dia' : 'semana', bnEsp = 'sl', bnEnMes = [], bnFiltro = 'activo', bnQ = '';
let bnCfg = null, bnAlu = {}, bnPacks = {}, bnMovs = {}, bnClases = {}, bnListos = {}, bnErr = '';
let bnUnsub = [], bnUnsubMes = null, bnMesSus = '';
let bnLugares = {};
let bnV = null;   // ventana abierta: {cid, …} o {pac, …}
const bnHorario = ()=> (bnCfg && Array.isArray(bnCfg.horario) ? bnCfg.horario : BN_HORARIO);
const bnNomClase = c=>{ const n = mayus(c||'').replace(/\s*\(.*$/,'').replace(/\s+-\s.*$/,'').trim(); return n==='VINYASA YOGA' ? 'ASHTANGA VINYASA YOGA' : n; };   // clase sin sus variantes
function bnColor(clase){
  const k = bnNomClase(clase); if(BN_COLORES[k]) return BN_COLORES[k];
  let n = 0; for(const x of k) n = (n*31 + x.charCodeAt(0)) >>> 0; return BN_COLOR_LIBRE[n % BN_COLOR_LIBRE.length];
}
const bnEspacio = area=> area==='GRUPO DE ESTUDIO' ? 'bl' : BN_AREAS[area]==='oficio' ? 'co' : 'sl';
let bnOcultas = new Set(); try{ bnOcultas = new Set(JSON.parse(localStorage.getItem('bnOcultas')||'[]')); }catch(_){}
const bnSeVe = c=> bnEspacio(c.area)===bnEsp && !bnOcultas.has(bnNomClase(c.clase));
const bnSlug = s=> mayus(s||'').replace(/[^A-Z0-9Ñ]+/g,'_').replace(/^_|_$/g,'').replace(/Ñ/g,'N');
const bnCid = (iso, hora, clase)=> `${iso}_${hora.replace(':','')}_${bnSlug(clase)}`;
const bnProfes = ()=> [...new Set([...BN_PROFES, ...bnHorario().map(h=> h.prof)])].sort();

/* ---------- qué da cada concepto de la Lista de precios ---------- */
function bnDefPack(prof, concepto){
  const c = mayus(concepto||'').trim(); let m, cred = 0, meses = 1, area = prof;
  if(/^SALDA DEUDA|^OTROS/.test(c)) return null;
  if((m = c.match(/^PACK PROFES (\d+)/))) cred = +m[1];   // desde enero 2027: PACK PROFES 20 CREDITOS
  else if(/^PACK PROFES/.test(c)) cred = 12;
  else if((m = c.match(/^PACK (\d+) CLASES?\b/)) || (m = c.match(/^(\d+) CREDITOS?\b/)) || (m = c.match(/^(\d+) CLASES?\b/))) cred = +m[1];
  else if(/^MES\b.*1 VEZ/.test(c)) cred = 4;
  else if(/^MES\b.*2 VECES/.test(c)) cred = 8;
  if(/INDIVIDUAL/.test(c)) area = 'INDIVIDUAL';
  if(prof==='BIENESTAR' && /^INMERSION|TEORICO/.test(c)){ area = 'INMERSION'; cred = 1; }
  if(prof==='CURSOS Y TALLERES'){ if(!/^GRUPO DE ESTUDIO/.test(c)) return null; area = 'GRUPO DE ESTUDIO'; cred = /4 ENCUENTROS|MENSUAL/.test(c) ? 4 : 1; }
  if(cred===24 || cred===48) meses = 6;
  return cred ? {cred, meses, area} : null;
}

/* ---------- cuentas de un pack ---------- */
const bnUsados = p=> Object.keys(p.usos||{}).length;
const bnQuedan = p=> p.anulado ? 0 : Math.max(0, (p.cred||0) - bnUsados(p));
const bnVigente = (p, iso)=> !p.anulado && p.vence >= (iso || hoyISO());
// lo que vale una clase de ese pack (de esto cobra el profesor)
function bnValorClase(p, cid){
  const fijas = p.fijas || {}; if(cid && fijas[cid]!=null) return fijas[cid];
  const f = Object.values(fijas), resto = (p.cred||0) - f.length;
  return resto > 0 ? ((p.total||0) - f.reduce((a,b)=> a+b, 0)) / resto : 0;
}
const bnDebe = id=> movimientosDeuda.filter(x=> x.movId===id).reduce((s,x)=> s + (Number(x.valor)||0), 0);
const bnPacksDe = pac=> Object.values(bnPacks).filter(p=> p.pac===pac);
const bnElegir = (pac, area, iso)=> bnPacksDe(pac).filter(p=> p.area===area && p.desde<=iso && bnVigente(p, iso) && bnQuedan(p)>0).sort((a,b)=> a.vence.localeCompare(b.vence) || a.desde.localeCompare(b.desde))[0];

/* ---------- lectura ---------- */
const bnFalla = e=>{ console.error('bienestar', e); bnErr = e.code==='permission-denied' ? 'permiso' : e.message; bnRender(); };
function bnSuscribir(){
  if(bnUnsub.length) return;
  if(bnMio()){ bnUnsub.push(db.collection('bienestar').doc('_config').onSnapshot(d=>{ bnCfg = d.exists ? d.data() : {}; bnRender(); }, bnFalla)); return; }   // profesores: solo el horario
  const hoy = hoyISO(), on = (q, f)=> bnUnsub.push(q.onSnapshot(s=>{ f(s); bnRender(); if(bnV) bnPintarVentana(true); }, bnFalla));
  on(db.collection('bienestar').doc('_config'), d=>{ const primera = !bnCfg; bnCfg = d.exists ? d.data() : {}; if(primera) bnEspejo(); });
  on(db.collection('bienestar').doc('_alumnos'), d=>{ bnAlu = (d.exists && d.data().l) || {}; bnListos.alu = true; });
  on(db.collection('bienPacks').where('vence','>=',hoy), s=>{ s.docChanges().forEach(c=>{ if(c.type==='removed') delete bnPacks[c.doc.id]; else bnPacks[c.doc.id] = {id:c.doc.id, ...c.doc.data()}; }); if(!s.metadata.fromCache){ bnListos.packs = true; bnSincronizar(); } });
  // movimientos de los últimos 30 días de estas áreas ('in' de a 30 fechas: no necesita índice nuevo)
  const fechas = []; for(let i=0; i<30; i++){ const f = bnMas(hoy, -i); if(f >= BN_DESDE) fechas.push(f); }
  if(fechas.length) BN_AREAS_MOV.forEach(a=> on(db.collection('movimientos').where('prof','==',a).where('fechaISO','in',fechas), s=>{
    s.docChanges().forEach(c=>{ if(c.type==='removed') delete bnMovs[c.doc.id]; else bnMovs[c.doc.id] = {id:c.doc.id, ...c.doc.data()}; });
    if(!s.metadata.fromCache){ bnListos['m'+a] = true; bnSincronizar(); } }));
}
function bnSuscribirMes(){
  const [y,m] = bnMes.split('-').map(Number), ini = bnMas(`${bnMes}-01`, -6), fin = bnMas(bnISO(new Date(y, m, 0)), 6);
  if(bnMesSus===bnMes) return; bnMesSus = bnMes; if(bnUnsubMes) bnUnsubMes();
  if(bnMio()){
    const un = [], fs = []; for(let f=ini; f<=fin; f=bnMas(f,1)) fs.push(f);
    const oir = (q, o)=> un.push(q.onSnapshot(s=>{ s.docChanges().forEach(c=>{ if(c.type==='removed') delete o[c.doc.id]; else o[c.doc.id] = {cid:c.doc.id, ...c.doc.data()}; }); bnRender(); if(bnV) bnPintarVentana(true); }, bnFalla));
    for(let i=0; i<fs.length; i+=30) oir(db.collection('bienClases').where('prof','==',bnMio().prof).where('fechaISO','in',fs.slice(i,i+30)), bnClases);
    oir(db.collection('bienLugares').where('fechaISO','>=',ini).where('fechaISO','<=',fin), bnLugares);
    bnUnsubMes = ()=> un.forEach(f=> f()); return;
  }
  bnUnsubMes = db.collection('bienClases').where('fechaISO','>=',ini).where('fechaISO','<=',fin).onSnapshot(s=>{
    s.docChanges().forEach(c=>{ if(c.type==='removed') delete bnClases[c.doc.id]; else bnClases[c.doc.id] = {cid:c.doc.id, ...c.doc.data()}; });
    bnRender(); if(bnV) bnPintarVentana(true); }, bnFalla);
}
/* Movimientos → packs. El id del pack es el del movimiento: si se edita o se borra, el pack lo sigue. */
let bnSincT = null;
function bnSincronizar(){
  clearTimeout(bnSincT);
  bnSincT = setTimeout(async ()=>{
    if(!bnListos.packs || !bnListos.alu || !BN_AREAS_MOV.every(a=> bnListos['m'+a])) return;
    const hoy = hoyISO(), b = db.batch(); let n = 0; const alu = {};
    for(const m of Object.values(bnMovs)){
      const d = bnDefPack(m.prof, m.concepto), p = bnPacks[m.id];
      if(!d || esGastoMov(m) || m.rechazadoAut || m.moneda==='USD' || !m.pac){ if(p && !p.anulado){ b.update(db.collection('bienPacks').doc(m.id), {anulado:true}); n++; } continue; }
      const total = Number(m.valor)||0;
      if(!p){
        const vence = bnMasMes(m.fechaISO, d.meses); if(vence < hoy) continue;
        b.set(db.collection('bienPacks').doc(m.id), {pac:m.pac, area:d.area, n:m.concepto, cred:d.cred, base:d.cred, total, desde:m.fechaISO, vence, usos:{}, log:[], origen:'mov', mie:/MIEMBRO/i.test((m.descuentoLbl||'')+m.concepto), creadoEn:firebase.firestore.FieldValue.serverTimestamp()}); n++; alu[m.pac] = vence;
      } else {
        const c = {};
        if(p.anulado) c.anulado = false;
        if(p.total!==total) c.total = total;
        if(p.n!==m.concepto){ c.n = m.concepto; c.area = d.area; c.cred = (p.cred||0) - (p.base||0) + d.cred; c.base = d.cred; }
        if(p.pac!==m.pac && !bnUsados(p)){ c.pac = m.pac; alu[m.pac] = p.vence; }   // con clases usadas no se cambia de alumno solo
        if(Object.keys(c).length){ b.update(db.collection('bienPacks').doc(m.id), c); n++; }
      }
    }
    // movimiento borrado → el pack se anula
    const desde = bnMas(hoy, -29);
    Object.values(bnPacks).forEach(p=>{ if(p.origen==='mov' && !p.anulado && p.desde>=desde && p.desde<=hoy && !bnMovs[p.id]){ b.update(db.collection('bienPacks').doc(p.id), {anulado:true}); n++; } });
    if(Object.keys(alu).length){ b.set(db.collection('bienestar').doc('_alumnos'), {l:alu}, {merge:true}); }
    if(n) try{ await b.commit(); }catch(e){ console.warn('bienestar: no se pudieron pasar los packs', e); }
    bnVentasPrueba();
  }, 700);
}
/* ventas de clases de prueba → planilla (ver "Reglas de Fede" arriba) */
const BN_VENTAS_DESDE = '2027-01-01';   // diciembre 2026 quedó cerrado a mano
const bnMesAnt = ym=> bnMasMes(ym+'-01', -1).slice(0,7);
const bnPalabras = n=> normBusqueda(n||'').replace(/[^a-z0-9ñ ]/gi,' ').split(/\s+/).filter(x=> x.length>1);
// mismo nombre aunque en la planilla esté sin segundo nombre o segundo apellido, o al revés ("NATALIA OBREGON")
const bnMismo = (a, b)=>{ const x = bnPalabras(a), y = bnPalabras(b), [c, l] = x.length<=y.length ? [x,y] : [y,x]; return c.length>1 && c.every(p=> l.includes(p)); };
const bnCpArea = clase=>{ const h = [...bnHorario(), ...BN_HORARIO].find(h=> mayus(h.clase).startsWith(mayus(clase||''))); return h ? h.area : 'BIENESTAR'; };
const bnCpPack = cred=> cred<=2 ? '1 / 2 clases' : `${cred} clases`;
async function bnVentasPrueba(){
  if(bnVentasPrueba.oc) return;
  const mes = hoyISO().slice(0,7), buscar = ()=> Object.values(bnPacks).filter(p=> p.origen==='mov' && !p.anulado && !p.cp && p.desde>=BN_VENTAS_DESDE), bajas = Object.values(bnPacks).filter(p=> p.anulado && p.cp);
  if(!buscar().length && !bajas.length) return;
  bnVentasPrueba.oc = true;
  try{
    // se borró el movimiento: la venta se desmarca (si el mes no cerró)
    for(const p of bajas){
      if(p.cp!=='-'){ const rf = db.collection('clasesPrueba').doc(p.cp), d = await rf.get();
        if(d.exists && d.data().mov===p.id && d.data().fechaISO.slice(0,7)>=mes){ if(d.data().ventaOtroMes) await borrarConCopia('clasesPrueba', p.cp); else await rf.update({compro:false, pack:'', mov:''}); } }
      await bnRefP(p.id).update({cp:''}); p.cp = '';
      for(const o of bnPacksDe(p.pac)) if(o.cp==='-' && !o.anulado){ await bnRefP(o.id).update({cp:''}); o.cp = ''; }   // si cargaron otro en su lugar, se vuelve a mirar
    }
    const nuevas = buscar();
    if(!nuevas.length) return;
    const desde = nuevas.map(p=> p.desde).sort()[0], filas = (await db.collection('clasesPrueba').where('fechaISO','>=', bnMesAnt(desde.slice(0,7))+'-01').get()).docs.map(d=> ({id:d.id, ...d.data()}));
    for(const p of nuevas.sort((a,b)=> a.desde.localeCompare(b.desde))){
      if(cpCongelado(p.desde)) continue;   // venta de un mes cerrado: la completa el usuario de Fede
      const ym = p.desde.slice(0,7), suyas = filas.filter(f=> bnMismo(f.alumno, p.pac)), exactas = suyas.filter(f=> mayus(f.alumno)===mayus(p.pac)), mias = exactas.length ? exactas : suyas;
      const tipo = a=> BN_AREAS[a]==='oficio' ? a : BN_AREAS[a], pr = mias.filter(f=> !f.cancelada && !f.ventaOtroMes && f.fechaISO<=p.desde && f.fechaISO.slice(0,7)>=bnMesAnt(ym) && tipo(bnCpArea(f.clase))===tipo(p.area)).sort((a,b)=> b.fechaISO.localeCompare(a.fechaISO))[0];
      let cp = '-', fila = null, cambio = null;
      if(pr){
        const otros = (await db.collection('bienPacks').where('pac','==',p.pac).get()).docs.map(d=> ({id:d.id, ...d.data()})).filter(o=> o.id!==p.id && !o.anulado && o.area!=='PRUEBA' && tipo(o.area)===tipo(p.area) && o.vence>=pr.fechaISO && o.desde<=p.desde);   // ya era alumno, o no es el primero
        const hecha = mias.find(f=> f.compro && f.fechaISO>=pr.fechaISO);   // ya la marcaron a mano
        if(hecha){ if(!hecha.mov && hecha.fechaISO.slice(0,7)===ym) cp = hecha.id; }
        else if(!otros.length){
          cambio = {compro:true, pack:bnCpPack(p.cred), proxContacto:'', cerrado:false, mov:p.id};
          if(pr.fechaISO.slice(0,7)===ym) cp = pr.id;
          else { cp = 'v'+p.id; fila = {fechaISO:p.desde, clase:pr.clase, hora:pr.hora, alumno:pr.alumno, vino:!!pr.vino, msjProf:!!pr.msjProf, msjPost:false, notas:`PRUEBA ${bnCorta(pr.fechaISO)}, COMPRO ESTE MES`, ...cambio, ventaOtroMes:true, creadoPor:'Automático', creadoEn:firebase.firestore.FieldValue.serverTimestamp()}; }
        }
      }
      await db.runTransaction(async t=>{   // dos compus a la vez: solo una la marca
        const s = await t.get(bnRefP(p.id)); if(!s.exists || s.data().cp) return;
        if(fila){ t.set(db.collection('clasesPrueba').doc(cp), fila); t.update(db.collection('clasesPrueba').doc(pr.id), {proxContacto:''}); }
        else if(cambio) t.update(db.collection('clasesPrueba').doc(cp), cambio);
        else if(cp!=='-') t.update(db.collection('clasesPrueba').doc(cp), {mov:p.id});
        t.update(bnRefP(p.id), {cp});
      });
      p.cp = cp; if(fila) filas.push({id:cp, ...fila}); else if(cambio) Object.assign(pr, cambio);
    }
  }catch(e){ console.warn('bienestar: ventas de clases de prueba', e); }
  finally{ bnVentasPrueba.oc = false; }
}
/* clases de un día: horario fijo + lo cargado ese día */
function bnArmar(iso, h, doc){
  const d = doc || {}, x = {fechaISO:iso, hora:d.hora || h.hora, hasta:d.hasta || (h && h.hasta) || '', clase:d.clase || h.clase, area:d.area || h.area, prof:d.prof || (h && h.prof) || '', cupo:d.cupo || (h && h.cupo) || 12, cancelada:!!d.cancelada, anot:d.anot || [], suelta:!h, h:h||null};
  x.cid = d.cid || bnCid(iso, x.hora, x.clase); return x;
}
// ¿el horario h cae ese día? Semanal, o una vez por mes si tiene h.mes (1 a 4 = 1er a 4to de ese día; 5 = el último)
const BN_ORD = ['','1er','2do','3er','4to','Último'];
const bnOrdDe = iso=> Math.ceil(+iso.slice(8)/7);
const bnCae = (h, iso)=> bnF(iso).getDay()===h.dia && iso>=h.desde && (!h.fin || iso<=h.fin) && (!h.mes || (h.mes===5 ? bnMas(iso,7).slice(0,7)!==iso.slice(0,7) : bnOrdDe(iso)===h.mes));
const bnCuando = h=> h.mes ? `${BN_ORD[h.mes]} ${BN_SEM[h.dia].toLowerCase()} del mes` : BN_SEM[h.dia];
const bnDelMes = (ym, dia, mes)=>{ let f = ym+'-01'; f = bnMas(f, (dia - bnF(f).getDay() + 7) % 7); if(mes<5) return bnMas(f, (mes-1)*7); while(bnMas(f,7).slice(0,7)===ym) f = bnMas(f,7); return f; };
const bnOcurr = (h, sem=60)=>{ const r = []; let f = bnMas(h.desde, (h.dia - bnF(h.desde).getDay() + 7) % 7); for(let n=0; n<sem && (!h.fin || f<=h.fin); n++, f=bnMas(f,7)) if(bnCae(h, f)) r.push(f); return r; };
function bnClasesDe(iso, docs){
  const r = [], vistos = {};
  const D = docs || (bnMio() ? {...bnLugares, ...bnClases} : bnClases);
  bnHorario().forEach(h=>{ if(!bnCae(h, iso)) return; const cid = bnCid(iso, h.hora, h.clase); if(vistos[cid]) return; vistos[cid] = 1; if(D[cid] && D[cid].movida) return; r.push(bnArmar(iso, h, D[cid])); });
  Object.values(D).forEach(c=>{ if(c.fechaISO===iso && !vistos[c.cid] && !c.movida) r.push(bnArmar(iso, null, c)); });
  return r.sort((a,b)=> a.hora.localeCompare(b.hora) || a.clase.localeCompare(b.clase));
}
const bnClaseCid = cid=> bnClasesDe(cid.slice(0,10)).find(c=> c.cid===cid);
const bnLugar = c=> ({fechaISO:c.fechaISO, hora:c.hora, hasta:c.hasta||'', clase:c.clase, area:c.area, prof:c.prof||'', cancelada:!!c.cancelada, movida:!!c.movida, suelta:!!c.suelta});
const bnRefL = cid=> db.collection('bienLugares').doc(cid);
const bnBase = c=> ({prof:c.prof||'', fechaISO:c.fechaISO, hora:c.hora, hasta:c.hasta, clase:c.clase, area:c.area});

/* ---------- pantalla ---------- */
const bnVer = ()=> vistaActual==='bienestar';
function bnMostrar(){ bnSuscribir(); bnRender(); }
let bnRT = null;
function bnRender(){ if(!bnVer()) return; clearTimeout(bnRT); bnRT = setTimeout(bnRenderYa, 30); }
function bnRenderYa(){
  document.querySelectorAll('#bnTabs [data-bn]').forEach(b=> b.classList.toggle('active', b.dataset.bn===(bnTab==='cal' ? bnEsp : bnTab)));
  document.getElementById('bnOjoW').classList.toggle('col-hidden', bnTab!=='cal');
  bnTabsProfe();
  document.getElementById('bnNav').classList.toggle('invisible', bnTab!=='cal');
  const av = document.getElementById('bnAviso');
  av.classList.toggle('col-hidden', !bnErr);
  if(bnErr) av.textContent = bnErr==='permiso' ? 'Falta publicar las reglas de Firebase de Bienestar: por ahora se ve el horario, pero no se puede anotar ni guardar.' : 'No se pudo leer: ' + bnErr;
  const cont = document.getElementById('bnCont');
  if(bnTab==='alu' && cont.querySelector('#bnBuscar')){ bnFilasAlumnos(); return; }   // no perder el cursor del buscador
  if(bnTab==='cal'){ bnSuscribirMes(); const s = cont.querySelector('.bn-scroll'), t = s ? s.scrollTop : 0; bnPintarCal(cont); const s2 = cont.querySelector('.bn-scroll'); if(s2) s2.scrollTop = t; }
  else if(bnTab==='alu'){ cont.innerHTML = bnAluHTML(); bnFilasAlumnos(); }
  else cont.innerHTML = bnHorHTML();
}
/* Calendario: la misma cabecera y la misma grilla que la Agenda (28/12/2026). bnVista: 'semana' | 'dia' | 'mes'; en el celular, siempre de a un día o el mes.
   bnDia es el día de referencia y bnMes el mes que se escucha: en semana y día salen de bnDia */
const bnConFinde = dias=> bnEsp!=='co' || dias.some(i=> [0,6].includes(bnF(i).getDay()) && bnDelEsp(i).length);   // CO: sábado y domingo solo si hay algo
const bnDelEsp = i=> bnClasesDe(i).filter(c=> bnEspacio(c.area)===bnEsp);
const bnSemDe = i=>{ const l = bnMas(i, -((bnF(i).getDay()+6)%7)); return Array.from({length:7}, (_,k)=> bnMas(l,k)); };
const bnAjena = c=> !!bnMio() && c.prof!==bnMio().prof;   // profesores: las clases de otros, en gris y sin alumnos
// lo que se ve en un día: clases + (en BL) lo que hay en la Agenda
function bnItems(i){
  return [...bnDelEsp(i).filter(bnSeVe).map(c=> ({c, hora:c.hora, desde:c.hora, hasta:bnHastaBL(c)})),
    ...(bnEsp==='bl' && bnBL.d ? bnOcupaBL(i, bnBL.d).map(o=> ({o, hora:o.hora, desde:o.hora, hasta:o.hasta})) : [])].sort((a,b)=> a.hora.localeCompare(b.hora));
}
function bnPintarCal(cont){
  const movil = agMovil(); if(movil && bnVista==='semana') bnVista = 'dia';
  const [y,m] = bnMes.split('-').map(Number), ult = new Date(y, m, 0).getDate(), dias = []; for(let d=1; d<=ult; d++) dias.push(`${bnMes}-${String(d).padStart(2,'0')}`);
  if(bnVista==='mes' && !bnDia.startsWith(bnMes)) bnDia = hoyISO().startsWith(bnMes) ? hoyISO() : dias[0];
  bnEnMes = [...new Set([...bnHorario().filter(h=> bnEspacio(h.area)===bnEsp && (!h.fin || h.fin>=hoyISO())).map(h=> bnNomClase(h.clase)), ...dias.flatMap(i=> bnDelEsp(i).map(c=> bnNomClase(c.clase)))])].sort();
  document.getElementById('bnOjo').classList.toggle('con-ocultos', bnEnMes.some(n=> bnOcultas.has(n)));
  if(bnEsp==='bl') bnTraerBL(bnMas(dias[0],-6), bnMas(dias[ult-1],6));
  const finde = bnConFinde(bnVista==='mes' ? dias : bnSemDe(bnDia));
  document.getElementById('bnPeriodo').textContent = agTxtPeriodo(bnF(bnVista==='mes' ? dias[0] : bnDia), bnVista, finde);
  document.querySelectorAll('#bnVistas [data-v]').forEach(b=> b.classList.toggle('active', b.dataset.v===bnVista));
  document.getElementById('bnHoy').classList.toggle('active', bnVista==='dia' && bnDia===hoyISO());
  if(bnVista==='mes') cont.innerHTML = movil ? bnMesCel(dias) : bnMesHTML(dias, finde);
  else bnGrilla(cont, movil || bnVista==='dia' ? [bnDia] : bnSemDe(bnDia).slice(0, finde ? 7 : 5), finde);
}
// semana o día: cada clase ocupa su horario
function bnGrilla(cont, dias, finde){
  const movil = agMovil(), hoy = hoyISO(), unDia = dias.length===1 && !movil, por = dias.map(bnItems), todos = por.flat();
  const ini = Math.min(AG_INI, ...todos.map(x=> Math.floor(agMin(x.desde)/60))), fin = Math.max(AG_FIN, ...todos.map(x=> Math.ceil(agMin(x.hasta)/60)));
  const {horas, tramos, filas} = agFondo(ini, fin), pos = min=> (min-ini*60)/AG_SLOT;
  const cols = dias.map((i, k)=> `<div class="ag-col" data-f="${i}">${agLanes(por[k]).map(x=>{
    const a = agMin(x.desde), b = agMin(x.hasta), st = `--t:${pos(a)};--h:${Math.max(b-a,15)/AG_SLOT};--l:${x._lane};--n:${x._n}`, corto = b-a<=30 ? ' corto' : '', c = x.c;
    if(!c || bnAjena(c)){ const que = c ? c.clase : x.o.que; return `<div class="ag-turno ag-bloqueo bn-gris${corto}${c && c.cancelada?' bn-can':''}" style="${st};--c:#8b8d88" title="${escHtml(`${que}${c ? ' · '+c.prof : ''} · ${bnHora(x.desde)} a ${bnHora(x.hasta)}${c ? (c.cancelada?' · cancelada':'') : ' (Agenda)'}`)}"><span class="ag-t-pac">${escHtml(que)} <span class="ag-t-ex ag-t-hs">${x.desde} hs</span></span></div>`; }
    const n = c.anot.length, lleno = n>=c.cupo && !c.cancelada;
    return `<div class="ag-turno ag-clase bn-tu${corto}${c.cancelada?' bn-can':''}" role="button" tabindex="0" data-cid="${escHtml(c.cid)}" style="${st};--c:${bnColor(c.clase)}" title="${escHtml(`${c.clase} · ${c.prof} · ${bnHora(x.desde)} a ${bnHora(x.hasta)} · ${n} de ${c.cupo}${c.cancelada?' · cancelada':''}`)}"><span class="ag-t-pac">${escHtml(c.clase)} <span class="ag-t-ex ag-t-hs">${c.hora} hs</span></span><span class="ag-t-h bn-t2">${c.cancelada ? 'Cancelada' : `<b class="${lleno?'bn-rojo':''}">${n}/${c.cupo}</b> · ${escHtml(c.prof)}`}</span></div>`; }).join('')}<div class="ag-fantasma"></div></div>`).join('');
  const n = new Date(), mn = n.getHours()*60+n.getMinutes(), ix = dias.indexOf(hoy);
  const ahora = ix>=0 && mn>=ini*60 && mn<=fin*60 ? `<div class="ag-ahora" style="--t:${pos(mn)};--i:${ix};--k:${dias.length}"></div>` : '';
  cont.innerHTML = `<div class="ag-cal bn-scroll bn-cal">${movil ? agTiraDias(bnF(bnDia), bnDia, finde) : ''}<div class="ag-grid esp sin-bar${unDia?' un-dia':''}${finde?' finde':''}" style="--cpd:1;--dias:${dias.length};--filas:${filas};--nb:3">
    <div class="ag-esq"></div>${dias.map(i=> `<div class="ag-cabdia${i===hoy?' hoy':''}" data-verdia="${i}" title="${unDia ? 'Ver la semana' : 'Ver solo este día'}"><span class="ag-cd-n">${AG_DIAS_C[(bnF(i).getDay()+6)%7]} <b>${bnF(i).getDate()}</b></span></div>`).join('')}
    <div class="ag-esq2"></div>${dias.map(()=> `<div class="ag-cabc">${bnEsp.toUpperCase()}</div>`).join('')}
    <div class="ag-horas">${horas}</div><div class="ag-cuerpo">${tramos}${cols}${ahora}</div></div></div>`;
  const cal = cont.firstElementChild; agAltoFilas(cal, filas); agAjustarTextos(cal);
}
// mes en la compu: las clases de cada día con su nombre
function bnMesHTML(dias, finde){
  const ult = dias.length, cols = finde ? 7 : 5;
  const item = c=>{
    if(bnAjena(c)) return `<div class="bn-cl ajena${c.cancelada?' can':''}" title="${escHtml(`${c.clase} · ${c.prof}${c.cancelada?' · cancelada':''}`)}"><span class="h">${bnHora(c.hora)}</span><span class="n">${escHtml(c.clase)}</span><span class="q"></span></div>`;
    const n = c.anot.length, lleno = n>=c.cupo && !c.cancelada;
    return `<button type="button" class="bn-cl${c.cancelada?' can':''}${lleno?' lleno':''}" style="--c:${bnColor(c.clase)}" data-cid="${escHtml(c.cid)}" title="${escHtml(`${c.clase} · ${c.prof} · ${n} de ${c.cupo}${c.cancelada?' · cancelada':''}`)}"><span class="h">${bnHora(c.hora)}</span><span class="n">${escHtml(c.clase)}</span><span class="q">${c.cancelada ? '' : `${n}/${c.cupo}`}</span></button>`; };
  const gris = o=> `<div class="bn-cl ajena" title="${escHtml(`${o.que} · ${bnHora(o.hora)} a ${bnHora(o.hasta)} (Agenda)`)}"><span class="h">${bnHora(o.hora)}</span><span class="n">${escHtml(o.que)}</span><span class="q">a ${bnHora(o.hasta)}</span></div>`;
  let primero = dias[0]; const w = (bnF(primero).getDay()+6)%7; primero = bnMas(primero, w>=cols ? 7-w : -w);
  let celdas = ''; let sem = 0;
  for(let x=primero; x<=dias[ult-1]; x=bnMas(x,7)){ sem++; for(let k=0; k<cols; k++){ const i = bnMas(x,k), fuera = !i.startsWith(bnMes);
    celdas += `<div class="bn-dia${fuera?' fuera':''}${i===hoyISO()?' hoy':''}"><button type="button" class="ag-mes-num" data-verdia="${i}" title="Ver este día">${bnF(i).getDate()}</button>${fuera ? '' : bnItems(i).map(x=> x.c ? item(x.c) : gris(x.o)).join('')}</div>`; } }
  return `<div class="bn-scroll"><div class="bn-mes" style="--cols:${cols};--sem:${sem}">${AG_DIAS_C.slice(0,cols).map(d=> `<div class="ag-mes-cab">${d}</div>`).join('')}${celdas}</div></div>`;
}
// mes en el celular: un cuadradito por clase, como en la Agenda; al tocar un día se abre
function bnMesCel(dias){
  const ini = bnSemDe(dias[0])[0], sem = Math.ceil((dias.length + (bnF(dias[0]).getDay()+6)%7)/7); let celdas = '';
  for(let k=0; k<sem*7; k++){ const i = bnMas(ini,k);
    celdas += `<div class="ag-mes-celda${i.startsWith(bnMes)?'':' fuera'}${i===hoyISO()?' hoy':''}" data-verdia="${i}"><span class="ag-mes-num">${bnF(i).getDate()}</span><div class="ag-mes-cons"><div>${bnItems(i).filter(x=> !x.c || !x.c.cancelada).map(x=>{ const g = !x.c || bnAjena(x.c), c = g ? '#b9bab5' : bnColor(x.c.clase); return `<i style="background:color-mix(in srgb,${c} 45%,#fff);border-color:${c}"></i>`; }).join('')}</div></div></div>`; }
  return `<div class="ag-cal bn-scroll"><div class="ag-mes" style="--sem:${sem}">${AG_DIAS_C.map(x=> `<div class="ag-mes-cab">${x.toUpperCase()}</div>`).join('')}${celdas}</div></div>`;
}
const bnVerDia = (i, vista)=>{ bnDia = i; bnMes = i.slice(0,7); if(vista) bnVista = vista; bnRender(); };
function bnMover(n){
  if(bnVista==='mes'){ const [y,m] = bnMes.split('-').map(Number); bnMes = bnISO(new Date(y, m-1+n, 1)).slice(0,7); bnRender(); return; }
  if(bnVista==='semana') return bnVerDia(bnMas(bnDia, 7*n));
  let d = bnMas(bnDia, n); while(bnEsp==='co' && bnF(d).getDay()===0 && !bnDelEsp(d).length) d = bnMas(d, n);   // CO: el domingo se saltea si no hay nada
  bnVerDia(d);
}

/* ---------- Alumnos ---------- */
const BN_FILTROS = [['activo','Pack activo'],['deuda','Con deuda'],['vence','Vence en 7 días'],['todos','Todos']];
function bnAluHTML(){
  return `<div class="bn-alu-bar"><input type="text" id="bnBuscar" placeholder="Buscar alumno…" autocomplete="off" value="${escHtml(bnQ)}"><select id="bnFiltro">${BN_FILTROS.map(([v,t])=> `<option value="${v}" ${v===bnFiltro?'selected':''}>${t}</option>`).join('')}</select></div>
  <div class="sheet-wrap bn-hoja"><table class="bn-tabla"><thead><tr><th>Alumno</th><th>Pack</th><th>Quedan</th><th>Vence</th><th>Debe</th></tr></thead><tbody id="bnFilas"></tbody></table></div>${typeof bnImpAbrir==='function' ? '<div class="bn-acc" style="justify-content:center;flex:none"><button type="button" class="bn-lk" data-momo>Traer de Momoyoga</button></div>' : ''}`;
}
const bnConDeuda = ()=>{ const o = {}; movimientosDeuda.forEach(m=>{ if(!bnDefPack(m.prof, m.concepto)) return; const v = m.moneda==='USD' ? 0 : Number(m.valor)||0; if(v) o[m.pac] = (o[m.pac]||0) + v; }); return o; };
function bnFilasAlumnos(){
  const tb = document.getElementById('bnFilas'); if(!tb) return;
  const hoy = hoyISO(), deuda = bnConDeuda(), por = {};
  Object.values(bnPacks).forEach(p=>{ if(bnVigente(p) && p.area!=='PRUEBA') (por[p.pac] = por[p.pac] || []).push(p); });
  const lim = bnMas(hoy, 7);
  let nombres = bnFiltro==='deuda' ? Object.keys(deuda) : bnFiltro==='todos' ? [...new Set([...Object.keys(bnAlu), ...Object.keys(por), ...Object.keys(deuda)])] : Object.keys(por);
  if(bnFiltro==='vence') nombres = nombres.filter(n=> por[n].some(p=> p.vence<=lim && bnQuedan(p)>0));
  const q = normBusqueda(bnQ.trim()); if(q) nombres = nombres.filter(n=> normBusqueda(n).includes(q));
  nombres.sort((a,b)=> a.localeCompare(b,'es'));
  if(!nombres.length){ tb.innerHTML = `<tr><td colspan="5" class="empty-state">${q && bnFiltro!=='todos' ? 'No está en este filtro. <button type="button" class="bn-lk" data-todos>Buscar en todos</button>' : bnFiltro==='activo' ? 'Todavía no hay alumnos con pack activo.' : 'No hay alumnos para mostrar.'}</td></tr>`; return; }
  tb.innerHTML = nombres.map(n=>{ const ps = (por[n]||[]).sort((a,b)=> a.vence.localeCompare(b.vence)), qd = ps.reduce((s,p)=> s+bnQuedan(p), 0), pv = ps.find(p=> bnQuedan(p)>0) || ps[0];
    return `<tr data-pac="${escHtml(n)}"><td class="left pac-link">${escHtml(n)}</td><td>${ps.length ? ps.map(p=> escHtml(p.n)).join('<br>') : '<span class="pend">Sin pack activo</span>'}</td><td>${ps.length ? `<b class="${qd?'':'bn-rojo'}">${qd}</b>${ps.length===1 ? ' '+bnPuntos(ps[0]) : ''}` : '—'}</td><td class="${pv && pv.vence<=lim ? 'bn-rojo' : ''}">${pv ? bnCorta(pv.vence) : (bnAlu[n] ? 'Venció '+bnCorta(bnAlu[n]) : '—')}</td><td class="${deuda[n]?'bn-rojo':''}">${deuda[n] ? fmtPesos(deuda[n]) : '—'}</td></tr>`; }).join('');
}
const bnPuntos = p=> p.cred>12 ? `<span class="pend">de ${p.cred}</span>` : `<span class="bn-pt">${Array.from({length:p.cred}, (_,i)=> `<i class="${i<bnUsados(p)?'u':''}"></i>`).join('')}</span>`;

/* ---------- Clases y cupos ---------- */
function bnHorHTML(){
  const hoy = hoyISO(), L = bnHorario().map((h,i)=> ({...h, i})).filter(h=> !h.fin || h.fin>=hoy), ord = h=> ((h.dia+6)%7)*10000 + Number(h.hora.replace(':',''));
  const bloque = t=>{ const l = L.filter(h=> (BN_AREAS[h.area]||'clase')===t).sort((a,b)=> ord(a)-ord(b));
    return `<h3 class="bn-tit">${BN_TIPOS[t]}</h3><div class="sheet-wrap bn-hoja"><table class="bn-tabla bn-hor"><thead><tr><th>${t==='clase'?'Clase':t==='oficio'?'Oficio':'Taller'}</th><th>Día</th><th>Horario</th><th>Profesor</th><th>Cupo</th><th></th></tr></thead><tbody>${l.map(h=> `<tr><td class="left"><i class="bn-pto" style="background:${bnColor(h.clase)}"></i>${escHtml(h.clase)}${h.fin || (h.desde>hoy && h.desde!==BN_HOR_DESDE) ? `<br><small>${[h.desde>hoy && h.desde!==BN_HOR_DESDE ? `Desde el ${bnCorta(h.desde)}` : '', h.fin ? `Hasta el ${bnCorta(h.fin)}` : ''].filter(Boolean).join(' · ')}</small>` : ''}</td><td>${bnCuando(h)}</td><td>${bnHora(h.hora)} a ${bnHora(h.hasta)}</td><td>${escHtml(h.prof)}</td><td>${h.cupo}</td><td><button type="button" class="editbtn" data-lapiz="${h.i}" title="Editar o cancelar" aria-label="Editar ${escHtml(h.clase)}">&#9998;</button></td></tr>`).join('') || `<tr><td colspan="6" class="empty-state">${t==='taller' ? 'No hay talleres fijos. Los de un solo día se cargan con “+ Clase”.' : 'No hay horarios cargados.'}</td></tr>`}</tbody></table></div>`; };
  return `<div class="bn-scroll bn-horw">${bloque('clase')}${bloque('oficio')}${bloque('taller')}</div>`;
}
/* ---------- ventana: clase y alumno ---------- */
const bnOv = ()=> document.getElementById('overlayBn');
function bnAbrir(v){ bnV = v; bnPintarVentana(); bnOv().classList.add('show'); bnOv().scrollTop = 0; if(v.pac) bnCargarFicha(v.pac); }
function bnCerrar(){ bnV = null; bnOv().classList.remove('show'); }
function bnPintarVentana(deFondo){
  if(!bnV) return; const c = document.getElementById('bnVent');
  if(deFondo && c.contains(document.activeElement) && document.activeElement.matches('input,select')){ if(bnV.cid) bnPintarLista(); return; }   // no pisar lo que se escribe
  if(bnV.nueva || bnV.edc) return;
  c.innerHTML = bnV.cid ? bnClaseHTML() : bnFichaHTML();
  if(bnV.cid) bnPintarLista();
  const inp = document.getElementById('bnPac');
  if(inp) attachAutocomplete(inp, ()=> pacienteRegistry, n=>{ bnV.al = n; bnV.pr = null; bnV.prueba = false; bnPintarConf(); });
  bnPintarConf();
}
function bnClaseHTML(){
  const c = bnClaseCid(bnV.cid); if(!c) return '<div class="empty-state">Esta clase ya no está.</div>';
  if(bnMio()) return `<h2><i class="bn-pto" style="background:${bnColor(c.clase)}"></i>${escHtml(c.clase)}</h2><div class="modal-sub">${bnLarga(c.fechaISO)} · ${bnHora(c.hora)}${c.hasta ? ' a '+bnHora(c.hasta) : ''}</div>${c.cancelada ? '<div class="bn-av mal"><b>Clase cancelada.</b></div>' : ''}<div id="bnLista"></div><div class="modal-actions"><button type="button" class="btn" data-cerrar>Cerrar</button></div>`;
  return `<h2><i class="bn-pto" style="background:${bnColor(c.clase)}"></i>${escHtml(c.clase)}${c.cancelada ? '' : ' <button type="button" class="editbtn bn-lapiz" data-lapizdia title="Editar esta clase" aria-label="Editar esta clase">&#9998;</button>'}</h2><div class="modal-sub">${bnLarga(c.fechaISO)} · ${bnHora(c.hora)}${c.hasta ? ' a '+bnHora(c.hasta) : ''} · ${escHtml(c.prof)} · Cupo ${c.cupo}</div>
  ${c.cancelada ? `<div class="bn-av mal"><b>Clase cancelada.</b> Los créditos de los anotados volvieron a sus packs. <button type="button" class="bn-lk" data-reac>Reactivar</button></div>` : ''}
  ${c.cancelada ? '' : `<div class="field"><div class="bn-lab"><label>Anotar alumno</label><button type="button" class="bn-lk" data-nuevaprueba>+ Clase de prueba</button></div><div class="combo"><div class="ac-wrap" style="flex:1"><input type="text" id="bnPac" placeholder="Escribí el apellido…" autocomplete="off" data-ac-al-escribir value="${escHtml(bnV.al||'')}"></div><button type="button" class="addbtn" data-nuevopac title="Alumno nuevo">+</button></div></div><div id="bnConf"></div>`}
  <div id="bnLista"></div>
  <div class="modal-actions between">${c.cancelada ? '<span></span>' : `<button type="button" class="btn btn-eliminar" data-cancelar>Cancelar esta clase</button>`}<button type="button" class="btn" data-cerrar>Cerrar</button></div>`;
}
function bnPintarLista(){
  const el = document.getElementById('bnLista'), c = bnClaseCid(bnV.cid); if(!el || !c) return;
  if(el.contains(document.activeElement) && document.activeElement.matches('input')) return;
  const l = c.anot.slice().sort((a,b)=> a.pac.localeCompare(b.pac,'es'));
  if(bnMio()){   // profesor: nombre, nota y si es clase de prueba. Sin packs ni deudas
    el.innerHTML = `<h3 class="bn-tit">${l.length ? `Anotados ${l.length}` : 'Todavía no hay anotados'}</h3>` + l.map(a=> `<div class="bn-an"><div class="bn-nom"><b>${escHtml(a.pac)}</b>${a.prueba ? '<small><span class="bn-verde">Clase de prueba</span></small>' : ''}</div><span class="${a.pres==='P'?'bn-verde':a.pres==='A'?'bn-rojo':''}" style="font-size:9.5px">${a.pres==='P'?'Presente':a.pres==='A'?'Ausente':''}</span><span></span>${a.nota ? `<div class="bn-nota"><b>Nota:</b> ${escHtml(a.nota)}</div>` : ''}</div>`).join('');
    return;
  }
  el.innerHTML = `<h3 class="bn-tit">${l.length ? `Anotados <span class="${l.length>=c.cupo?'bn-rojo':''}">${l.length} de ${c.cupo}</span>` : 'Todavía no hay anotados'}</h3>` + l.map(a=>{
    const p = a.pk && bnPacks[a.pk], db_ = a.pk ? bnDebe(a.pk) : 0, k = escHtml(a.pac);
    const sub = a.prueba ? '<span class="bn-verde">Clase de prueba</span>' : p ? `Quedan ${bnQuedan(p)} de ${p.cred} · vence ${bnCorta(p.vence)}${db_ ? ` · <span class="bn-rojo">debe ${fmtPesos(db_)}</span>` : ''}` : (a.op ? escHtml(a.op) : '');
    return `<div class="bn-an"><button type="button" class="bn-nom" data-ficha="${k}"><b>${k}</b><small>${sub}</small></button><div class="bn-pa"><button type="button" class="${a.pres==='P'?'p':''}" data-pres="P" data-k="${k}">Presente</button><button type="button" class="${a.pres==='A'?'a':''}" data-pres="A" data-k="${k}">Ausente</button></div><button type="button" class="editbtn" data-sacar="${k}" title="Sacar de la clase">✕</button>
    ${bnV.nota===a.pac ? `<div class="bn-nota"><input type="text" id="bnNotaTxt" maxlength="150" value="${escHtml(a.nota||'')}" placeholder="Nota para el profesor"><button type="button" class="bn-lk" data-notaok="${k}">Guardar</button></div>` : a.nota ? `<button type="button" class="bn-nota" data-nota="${k}"><b>Nota:</b> ${escHtml(a.nota)}</button>` : `<button type="button" class="bn-lk bn-mas" data-nota="${k}">Agregar nota</button>`}${a.prueba && a.cp && a.pres!=='P' && cpmActivo(hoyISO()>c.fechaISO ? hoyISO() : c.fechaISO) ? `<button type="button" class="bn-lk bn-mas" data-mover="${k}">Cambiar de clase</button>` : ''}</div>`; }).join('');
}
function bnPintarConf(){
  const el = document.getElementById('bnConf'); if(!el) return; const c = bnClaseCid(bnV.cid), n = bnV.al;
  if(bnV.pr && c){   // persona nueva: se crea su ficha con estos datos, queda anotada y pasa a la planilla
    const f = bnV.pr, cam = (k, t, x='')=> `<div class="field"><label>${t}</label><input type="${k==='te'?'tel':'text'}" data-pr="${k}" value="${escHtml(f[k]||'')}" autocomplete="off" ${x}></div>`;
    el.innerHTML = `<div class="bn-av"><b>Clase de prueba</b>${c.anot.length>=c.cupo ? `<div class="bn-rojo">El cupo está completo (${c.cupo}). Se puede anotar igual.</div>` : ''}
      <div class="row2">${cam('ap','Apellido *')}${cam('no','Nombre *')}${cam('te','Teléfono *')}</div>${cam('nt','Nota para el profesor <span class="opt">(opcional)</span>',`maxlength="${CP_NOTAS_MAX}"`)}
      <div id="bnPrYa"></div><div class="bn-rojo bn-err" id="bnPrE"></div><div class="bn-acc"><button type="button" class="bn-lk fuerte" data-okprueba>Anotar clase de prueba</button><button type="button" class="bn-lk" data-noconf>Cancelar</button></div></div>`;
    bnPruebaYa(); return;
  }
  if(!n || !c){ el.innerHTML = ''; return; }
  if(c.anot.some(a=> a.pac===n)){ el.innerHTML = `<div class="bn-av">${escHtml(n)} ya está en esta clase.</div>`; return; }
  const p = bnElegir(n, c.area, c.fechaISO), lleno = c.anot.length>=c.cupo ? `<div class="bn-rojo">El cupo está completo (${c.cupo}). Se puede anotar igual.</div>` : '';
  if(!p && !bnV.prueba){ el.innerHTML = `<div class="bn-av mal"><b>${escHtml(n)}</b> no tiene créditos de ${escHtml(c.area)} para el ${bnCorta(c.fechaISO)}.<div class="bn-acc"><button type="button" class="bn-lk fuerte" data-cargar>Cargar pack en Movimientos</button><button type="button" class="bn-lk" data-prueba>Es clase de prueba</button><button type="button" class="bn-lk" data-noconf>Cancelar</button></div></div>`; return; }
  const q = p ? bnQuedan(p) : 0, dn = BN_SEM[bnF(c.fechaISO).getDay()].toLowerCase(), pl = /s$/.test(dn) ? dn : dn+'s';
  el.innerHTML = `<div class="bn-av">${lleno}<b>${escHtml(n)}</b> · ${bnV.prueba ? 'clase de prueba (pasa sola a la planilla Clases de prueba)' : `${escHtml(p.n)}, quedan ${q}, vence ${bnCorta(p.vence)}`}
    ${!bnV.prueba && q>1 && c.h ? `<label class="bn-op"><input type="radio" name="bnRep" value="1" checked>Solo esta clase</label><label class="bn-op"><input type="radio" name="bnRep" value="${q}">${c.h.mes ? 'Todos los meses' : `Todos los ${pl} seguidos`}, hasta usar los ${q} créditos</label>` : ''}
    <div class="field"><label>Nota para el profesor <span class="opt">(opcional)</span></label><input type="text" id="bnNotaNueva" maxlength="150" autocomplete="off"></div>
    <div class="bn-acc"><button type="button" class="bn-lk fuerte" data-anotar>${lleno ? 'Anotar igual' : 'Anotar'}</button>${bnV.prueba ? '' : '<button type="button" class="bn-lk" data-prueba>Es clase de prueba</button>'}<button type="button" class="bn-lk" data-noconf>Cancelar</button></div></div>`;
}

/* ---------- acciones (en transacción: clase y pack siempre juntos) ---------- */
const bnRefC = cid=> db.collection('bienClases').doc(cid), bnRefP = id=> db.collection('bienPacks').doc(id);
const bnPacs = a=> [...new Set(a.map(x=> x.pac))];
const DEL = ()=> firebase.firestore.FieldValue.delete();
const bnHacer = async f=>{ if(bnHacer.oc) return; bnHacer.oc = true; try{ return await f(); }catch(e){ alert(e.code==='permission-denied' ? 'Falta publicar las reglas de Firebase de Bienestar.' : e.code==='unavailable' ? 'No hay conexión: probá de nuevo.' : e.message); }finally{ bnHacer.oc = false; } };
async function bnAnotarEn(c, reg, pkId, ademas){
  await db.runTransaction(async t=>{
    const rc = bnRefC(c.cid), sc = await t.get(rc), sp = pkId ? await t.get(bnRefP(pkId)) : null, d = sc.exists ? sc.data() : {}, anot = d.anot || [];
    if(d.cancelada || d.movida) throw new Error(d.movida ? 'La clase cambió de día.' : 'La clase está cancelada.');
    if(anot.some(a=> a.pac===reg.pac)) throw new Error('Ya está en esta clase.');
    if(pkId){ const p = sp.exists ? sp.data() : null; if(!p || bnQuedan(p)<1 || p.vence<c.fechaISO) throw new Error('Ese pack ya no tiene créditos para esta fecha.'); }
    const n = [...anot, reg];
    t.set(rc, {...bnBase(c), ...(c.suelta && c.prof ? {prof:c.prof} : {}), anot:n, pacs:bnPacs(n)}, {merge:true});
    if(pkId) t.update(bnRefP(pkId), {['usos.'+c.cid]: true});
    if(ademas) ademas(t);
  });
}
async function bnAnotar(){
  const c = bnClaseCid(bnV.cid), pac = bnV.al, prueba = bnV.prueba, nota = mayus((document.getElementById('bnNotaNueva').value||'').trim()), por = currentUser.nombre;
  if(!pacienteRegistry.includes(pac)){ alert('Elegí al alumno de la lista. Si es nuevo, cargalo con el “+”.'); return; }
  await bnHacer(async ()=>{
    if(prueba){
      const rep = await bnPruebaRepetida(pac, c); if(!rep) return;
      await bnGuardarPrueba(c, pac, nota, rep.fila, rep);
    } else {
      const veces = Number((document.querySelector('[name=bnRep]:checked')||{}).value || 1), p = bnElegir(pac, c.area, c.fechaISO); let ok = 0, i = c.fechaISO; const k = c.h || c;
      for(let v=0; ok<veces && i<=p.vence && v<60; v++, i=bnMas(i,7)){
        const cid = v ? bnCid(i, k.hora, k.clase) : c.cid; let x = v ? bnClaseCid(cid) : c;
        if(!x || (v && i.slice(0,7)!==bnMes)){ const s = await bnRefC(cid).get(), h = bnHorario().find(h=> h.hora===k.hora && h.clase===k.clase && bnCae(h, i)); if((!h && !s.exists) || (s.exists && s.data().movida)) continue; x = bnArmar(i, h, s.exists ? {cid, ...s.data()} : null); }
        if(x.cancelada || x.anot.some(a=> a.pac===pac)) continue;
        await bnAnotarEn(x, {pac, pk:p.id, pres:'', nota: ok ? '' : nota, por}, p.id); ok++;
      }
      if(veces>1) ummAviso(`${pac} quedó en ${ok} ${ok===1?'clase':'clases'}.` + (ok<veces ? ` Le quedan ${veces-ok} sin fecha: el pack vence el ${bnCorta(p.vence)}.` : ''));
    }
    bnV = {cid:bnV.cid}; document.activeElement.blur(); bnPintarVentana();
  });
}
/* clase de prueba de alguien nuevo: apellido, nombre y teléfono → ficha + anotado + planilla, en un solo paso */
const bnPrNombre = ()=> `${mayus((bnV.pr.ap||'').trim())}, ${mayus((bnV.pr.no||'').trim())}`;
const bnPrFicha = ()=> pacientesFullList.find(p=> mayus(p.nombreCompleto||'')===bnPrNombre());
const bnErrPr = ()=>{ const e = document.getElementById('bnPrE'); if(e) e.textContent = ''; };
function bnPruebaYa(){ const e = document.getElementById('bnPrYa'); if(e) e.innerHTML = bnPrFicha() ? '<small>Ya tiene ficha en Ummanos: se usa esa.</small>' : ''; }
const bnAnotarPrueba = ()=> bnHacer(async ()=>{
  const f = bnV.pr, c = bnClaseCid(bnV.cid), n = bnPrNombre(), err = x=>{ const e = document.getElementById('bnPrE'); if(e) e.textContent = x; }, ap = mayus((f.ap||'').trim()), no = mayus((f.no||'').trim()), te = (f.te||'').trim();
  let ficha = bnPrFicha();
  if(!ap || !no) return err('Faltan el apellido y el nombre.');
  if(!ficha && !te) return err('Falta el teléfono.');
  if(c.anot.some(a=> a.pac===n)) return err('Ya está en esta clase.');
  const rep = await bnPruebaRepetida(n, c); if(!rep) return;
  if(!ficha){
    const d = {apellido:ap, nombre:no, nombreCompleto:n, telefono:te, email:'', fnac:'', dni:'', medioLlegada:'', referidoPor:''};
    const r = await db.collection('pacientes').add({...d, creadoEn:firebase.firestore.FieldValue.serverTimestamp(), ...marcaPac()});
    if(!pacientesFullList.some(p=> p.id===r.id)) pacientesFullList.push({id:r.id, ...d}); pacienteRegistry = pacientesFullList.map(p=> p.nombreCompleto);
  }
  await bnGuardarPrueba(c, n, mayus((f.nt||'').trim()), rep.fila, rep);
  bnV = {cid:c.cid}; document.activeElement.blur(); bnPintarVentana();
});
// ¿ya tiene otra clase de prueba? Devuelve null (no seguir), {} (fila nueva) o {fila} (se reprograma: la misma fila pasa al día nuevo)
async function bnPruebaRepetida(pac, c){
  const mes = hoyISO().slice(0,7), f = (await db.collection('clasesPrueba').where('alumno','==',pac).get()).docs.map(d=> ({id:d.id, ...d.data()})).filter(x=> !x.ventaOtroMes).sort((a,b)=> b.fechaISO.localeCompare(a.fechaISO)), o = f[0];
  if(!o || f.some(x=> x.fechaISO===c.fechaISO && !x.movCP)) return {};   // cargada a mano ese día: se usa esa fila
  const cual = `${o.clase} el ${bnCorta(o.fechaISO)}`;
  if(!o.vino && !o.compro && o.fechaISO.slice(0,7)>=mes) return await ummConfirm(o.cancelada ? `${pac} tenía una clase de prueba de ${cual}, que se canceló. ¿La paso a esta?` : o.fechaISO>hoyISO() ? `${pac} ya tiene una clase de prueba de ${cual}. ¿La paso a esta? Se saca de la otra y cuenta una sola.` : `${pac} tenía una clase de prueba de ${cual} y no figura que haya venido. ¿La reprogramo para esta? En la planilla cuenta una sola, la de este día.`, {si:'Reprogramar'}) ? {fila:o} : null;
  return await ummConfirm(`${pac} ya ${o.vino ? 'tomó' : 'tuvo'} una clase de prueba de ${cual}. ¿Anotar otra igual?`, {si:'Anotar'}) ? {mov:!o.vino && !o.compro ? o.movCP : ''} : null;
}
// la reserva vieja deja de apuntar a la planilla: si ya pasó queda como ausente; si no, se saca de esa clase
async function bnSoltarPrueba(pac, id, c){
  const l = (await db.collection('bienClases').where('pacs','array-contains',pac).get()).docs.filter(d=> d.id!==c.cid && (d.data().anot||[]).some(a=> a.cp===id));
  for(const d of l) await db.runTransaction(async t=>{ const x = (await t.get(d.ref)).data(), fut = x.fechaISO>hoyISO() && !x.cancelada;
    const anot = fut ? x.anot.filter(a=> a.cp!==id) : x.anot.map(a=> a.cp===id ? {...a, cp:'', pres:a.pres || (x.cancelada ? '' : 'A')} : a); t.update(d.ref, {anot, pacs:bnPacs(anot)}); });
}
// Escribe todo junto: anotado en la clase, fila de la planilla y movimiento (ver pruebas.js). Devuelve true si ya tenía movimiento.
async function bnGuardarPrueba(c, pac, nota, fila, o={}){
  if(cpCongelado(c.fechaISO)) throw new Error(CP_MSG_CONG);
  const cps = db.collection('clasesPrueba'), nom = CP_CLASES.find(x=> mayus(c.clase).startsWith(mayus(x))) || c.clase, une = cpmActivo(c.fechaISO);
  // si ya estaba cargada a mano en la planilla ese día, se usa esa
  const prev = fila || (await cps.where('fechaISO','==',c.fechaISO).get()).docs.map(d=> ({id:d.id, ...d.data()})).filter(x=> !x.movCP && !x.ventaOtroMes && bnMismo(x.alumno, pac)).sort((a,b)=> (b.alumno===pac)-(a.alumno===pac) || (b.clase===nom)-(a.clase===nom))[0];
  const rf = prev ? cps.doc(prev.id) : cps.doc();
  let movId = (prev && prev.movCP) || o.mov || ''; if(movId && !(await db.collection('movimientos').doc(movId).get()).exists) movId = '';
  const ya = !!movId, rm = une || ya ? (ya ? db.collection('movimientos').doc(movId) : db.collection('movimientos').doc()) : null;
  if(rm && !ya && soloLectura()) throw new Error('Para cargar una clase de prueba tiene que estar abierta la caja.');
  const base = {fechaISO:c.fechaISO, clase:nom, hora:bnHora(c.hora), alumno:pac, ...(rm ? {movCP:rm.id} : {})}, txt = n=> String(n).slice(0, CP_NOTAS_MAX);
  await bnAnotarEn(c, {pac, prueba:true, pres:'', nota, cp:rf.id, por:currentUser.nombre}, null, t=>{
    if(fila) t.update(rf, {...base, vino:false, ausente:false, cancelada:false, cerrado:false, proxContacto:cpDiaSiguiente(c.fechaISO), notas:txt(nota || `REPROGRAMADA, ERA EL ${bnCorta(fila.fechaISO)}`)});
    else if(prev) t.update(rf, base);
    else t.set(rf, {...base, vino:false, msjProf:false, compro:false, pack:'', msjPost:false, notas:txt(nota), proxContacto:cpDiaSiguiente(c.fechaISO), creadoPor:currentUser.nombre, creadoEn:firebase.firestore.FieldValue.serverTimestamp()});
    if(ya) t.update(rm, {notas:cpmTexto(c.fechaISO), cpId:rf.id}); else if(rm) t.set(rm, cpmMov(pac, c.fechaISO, rf.id, o.fecha || hoyISO()));
  });
  if(fila) await bnSoltarPrueba(pac, rf.id, c);
  const rl = db.collection('bienestar').doc('_alumnos'), alu = bnListos.alu ? bnAlu : ((await rl.get()).data()||{}).l || {};
  if(!(pac in alu)) await rl.set({l:{[pac]:''}}, {merge:true});
  return ya;
}
const bnCambiarAnot = (pac, f)=> bnHacer(async ()=>{
  const c = bnClaseCid(bnV.cid); let reg;
  await db.runTransaction(async t=>{ const s = await t.get(bnRefC(c.cid)), anot = (s.data().anot||[]).map(a=> a.pac===pac ? (reg = f({...a})) : a); t.update(bnRefC(c.cid), {anot}); });
  return reg;
});
async function bnSacar(pac){
  const c = bnClaseCid(bnV.cid), a = c.anot.find(x=> x.pac===pac); if(!a) return;
  if(a.cp && cpmActivo(c.fechaISO)){   // canceló: sale de la clase, pero en la planilla queda ausente
    if(!await ummConfirm(`¿${pac} canceló su clase de prueba? Sale de esta clase y en la planilla queda como ausente. Si la quiere tomar otro día, usá “Cambiar de clase”.`, {si:'Sí, canceló'})) return;
    return bnHacer(async ()=>{
      const r = db.collection('clasesPrueba').doc(a.cp), s = await r.get();
      await db.runTransaction(async t=>{ const x = await t.get(bnRefC(c.cid)), anot = (x.data().anot||[]).filter(y=> y.pac!==pac); t.update(bnRefC(c.cid), {anot, pacs:bnPacs(anot)}); if(s.exists && !cpCongelado(s.data().fechaISO)) t.update(r, {vino:false, ausente:true, ...(s.data().notas ? {} : {notas:'CANCELO'})}); });
    });
  }
  if(!await ummConfirm(`¿Sacar a ${pac} de esta clase?${a.pk ? ' El crédito vuelve a su pack.' : ''}`)) return;
  await bnHacer(async ()=>{
    await db.runTransaction(async t=>{ const s = await t.get(bnRefC(c.cid)), sp = a.pk ? await t.get(bnRefP(a.pk)) : null, anot = (s.data().anot||[]).filter(x=> x.pac!==pac); t.update(bnRefC(c.cid), {anot, pacs:bnPacs(anot)}); if(sp && sp.exists) t.update(bnRefP(a.pk), {['usos.'+c.cid]: DEL()}); });
    if(a.cp && await ummConfirm('También está en la planilla Clases de prueba. ¿La saco de ahí?')) await borrarConCopia('clasesPrueba', a.cp);
  });
}
// clase cancelada por Ummana: sus clases de prueba no cuentan (los meses cerrados no se tocan)
async function bnCpCancelada(c, anot, si){
  if(c.fechaISO.slice(0,7) < hoyISO().slice(0,7)) return;
  for(const a of anot||[]) if(a.cp) await db.collection('clasesPrueba').doc(a.cp).update({cancelada:si}).catch(e=> console.warn('clase de prueba', e));
}
async function bnCancelar(cancelar){
  const c = bnClaseCid(bnV.cid);
  if(cancelar && !await ummConfirm(`¿Cancelar ${c.clase} del ${bnLarga(c.fechaISO).toLowerCase()}?${c.anot.length ? ' Los créditos de los anotados vuelven a sus packs.' : ''}`)) return;
  if(!cancelar){ const l = bnClasesDe(c.fechaISO).filter(o=> o.cid!==c.cid && !o.cancelada && bnPisa(o, c)).map(o=> `${o.clase} (${bnRango(o)})`); if(l.length){ alert('No se puede reactivar. ' + bnMsgPisa(c.area, l)); return; } }
  await bnHacer(async ()=>{ if(!cancelar){ const o = await bnAgendaBL(c.area, [c]); if(o) throw new Error('No se puede reactivar. ' + o); } await bnMarcarCancelada(c, cancelar); });
}
async function bnMarcarCancelada(c, cancelar){
  await db.runTransaction(async t=>{
    const s = await t.get(bnRefC(c.cid)), anot = s.exists ? (s.data().anot||[]) : [], sin = [], ps = [];
    for(const a of anot) if(a.pk) ps.push([a, await t.get(bnRefP(a.pk))]);
    ps.forEach(([a, sp])=>{ if(!sp.exists) return; if(cancelar) t.update(bnRefP(a.pk), {['usos.'+c.cid]: DEL()}); else if(bnQuedan(sp.data())>0) t.update(bnRefP(a.pk), {['usos.'+c.cid]: true}); else sin.push(a.pac); });
    if(sin.length) throw new Error(`No se puede reactivar: ${sin.join(' · ')} ya usó ese crédito en otra clase.`);
    t.set(bnRefC(c.cid), {...bnBase(c), cancelada:cancelar}, {merge:true});
    t.set(bnRefL(c.cid), bnLugar({...c, cancelada:cancelar}));
  });
  await bnCpCancelada(c, c.anot, cancelar);
  if(bnEspacio(c.area)==='bl') bnEspejo();
}

/* ---------- BL: un solo espacio con la Agenda ---------- */
const bnHastaBL = c=> c.hasta || agHHMM(Math.min(agMin(c.hora)+120, 23*60));
// deja en la Agenda, como bloqueo, todas las clases de BL de hoy a un año (agrega, corrige y cancela lo que haga falta)
let bnEspT = null;
function bnEspejo(){ clearTimeout(bnEspT); bnEspT = setTimeout(bnEspejoYa, 600); }
async function bnEspejoYa(){
  if(bnMio() || !bnCfg) return;
  try{
    const hoy = hoyISO(), D = await bnDesdeDocs(hoy), debe = {}, hay = {}, col = db.collection('agendaTurnos');
    for(let i=0, f=hoy; i<=366; i++, f=bnMas(f,1)) bnClasesDe(f, D).forEach(c=>{ if(bnEspacio(c.area)==='bl' && !c.cancelada) debe['bn_'+c.cid] = {tipo:'bloqueo', bien:true, cid:c.cid, fechaISO:f, consul:'BL', desde:c.hora, hasta:bnHastaBL(c), detalle:c.clase, paciente:'', prof:c.prof||'', nota:'', estado:'activo', repite:'no', repiteHasta:'', recurrente:false}; });
    (await col.where('bien','==',true).get()).docs.forEach(d=>{ const x = d.data(); if(x.fechaISO>=hoy) hay[d.id] = x; });
    const W = [];
    Object.entries(debe).forEach(([id, t])=>{ const h = hay[id]; if(!h || Object.keys(t).some(k=> h[k]!==t[k])) W.push([id, t]); });
    Object.entries(hay).forEach(([id, h])=>{ if(!debe[id] && h.estado!=='cancelado') W.push([id, {...h, estado:'cancelado'}]); });
    for(let i=0; i<W.length; i+=6){ const b = db.batch();   // de a 6: las reglas leen el lugar de cada turno y Firestore admite 20 lecturas por tanda
      W.slice(i, i+6).forEach(([id, t])=>{ b.set(col.doc(id), {...t, modificadoPor:currentUser.nombre, modificadoEn:firebase.firestore.FieldValue.serverTimestamp()}); b.set(agLugares().doc(id), agLugarDe(t)); });
      b.set(agCandado(), {v:firebase.firestore.FieldValue.increment(1), por:currentUser.nombre}, {merge:true}); await b.commit(); }
  }catch(e){ console.error('bienestar: BL en la Agenda', e); alert('Las clases de BL no se pudieron marcar en la Agenda: ' + agTxtError(e)); }
}
// lo que hay en BL en la Agenda, por día: [{hora, hasta, que}] (sin pacientes; los turnos que caen dentro del bloque de su profesional no se repiten)
function bnOcupaBL(iso, data){
  const bl = agBloquesDe(agDeISO(iso), data.cambios).filter(b=> agLugaresBloque(b).includes('BL')).map(b=> ({hora:b.d, hasta:b.h, que:b.p})).sort((a,b)=> a.hora.localeCompare(b.hora)), r = [];
  bl.forEach(b=>{ const u = r.find(x=> x.que===b.que && b.hora<=x.hasta); if(u){ if(b.hasta>u.hasta) u.hasta = b.hasta; } else r.push({...b}); });
  [...data.turnos.filter(t=> t.fechaISO===iso), ...data.series.filter(t=> agOcurre(t, iso))].filter(t=> !agEsDeBienestar(t) && agLugaresTurno(t).includes('BL'))
    .forEach(t=>{ if(!r.some(x=> agMismoProf(x.que, t.prof) && x.hora<=t.desde && x.hasta>=t.hasta)) r.push({hora:t.desde, hasta:t.hasta, que:t.prof || t.detalle || 'OCUPADO'}); });
  return r;
}
// para el calendario BL: se trae al entrar y al cambiar de mes; al guardar se controla de nuevo contra el servidor
let bnBL = {k:'', t:0, d:null};
function bnTraerBL(ini, fin){
  if(bnBL.k===ini+fin && Date.now()-bnBL.t < 60000) return;
  if(bnBL.k!==ini+fin) bnBL.d = null; bnBL.k = ini+fin; bnBL.t = Date.now(); const k = bnBL.k;
  agTraer(ini, fin).then(d=>{ if(bnBL.k===k){ bnBL.d = d; bnRender(); } }).catch(e=>{ bnBL.t = 0; console.warn('bienestar: agenda BL', e); });
}
// ¿choca con algo de la Agenda en BL? l = [{fechaISO, hora, hasta, prof}] → textos ('' = libre). El bloque del mismo profesor no molesta
async function bnAgendaBL(area, l){
  if(bnEspacio(area)!=='bl' || !l.length) return '';
  const f = l.map(x=> x.fechaISO).sort(), data = await agTraer(f[0], f[f.length-1]), r = [];
  l.forEach(x=> agConflictos({tipo:'turno', consul:'BL', fechaISO:x.fechaISO, desde:x.hora, hasta:bnHastaBL(x), prof:''}, data, null).forEach(c=>{ if(c.que==='clase' || (c.que==='bloque' && agMismoProf(c.prof, x.prof))) return;
    r.push(`${c.que==='sueros' ? 'SUEROTERAPIA' : c.prof || c.detalle || 'otro turno'} el ${bnCorta(c.iso)} de ${bnHora(c.desde)} a ${bnHora(c.hasta)}`); }));
  const u = [...new Set(r)]; return u.length ? `BL ya está ocupado en la Agenda: ${u.slice(0,3).join(' · ')}${u.length>3 ? ` y ${u.length-3} más` : ''}. No se puede poner la clase ahí.` : '';
}
const bnSemanas = N=> bnOcurr(N, 53).map(f=> ({fechaISO:f, hora:N.hora, hasta:N.hasta, prof:N.prof}));
// desde la Agenda: abre la clase en Bienestar
function bnVerClase(cid){ bnTab = 'cal'; bnMes = cid.slice(0,7); bnDia = cid.slice(0,10); bnEsp = 'bl'; mostrarVista('bienestar'); let n = 0; const ir = ()=>{ if(bnClaseCid(cid)) bnAbrir({cid}); else if(n++<20) setTimeout(ir, 200); }; setTimeout(ir, 200); }

/* ---------- lápiz: cambiar o cancelar una clase (solo un día, o esa y todas las que siguen) ----------
   - Mismo día: se edita el documento de ese día (el cid no cambia aunque cambie la hora).
   - Otro día: se crea la clase en la fecha nueva con sus anotados (el crédito va con ellos) y la vieja queda {movida:true, a:cid nuevo}, que no se muestra.
   - Esa y las que siguen: el horario fijo se corta el día anterior y arranca uno nuevo; las clases que ya tenían algo cargado pasan con él.
     Lo que un día puntual ya tenía distinto (un reemplazo, otro cupo) se respeta. */
const bnDesdeDocs = async iso=>{ const o = {}; (await db.collection('bienClases').where('fechaISO','>=',iso).get()).docs.forEach(d=> o[d.id] = {cid:d.id, ...d.data()}); return o; };
const bnEsDe = (h, x)=> x.cid===bnCid(x.fechaISO, h.hora, h.clase) && bnCae(h, x.fechaISO);
function bnFechas(h, D, desde, hasta, max){   // próximas clases vivas de ese horario
  let i = desde>h.desde ? desde : h.desde; i = bnMas(i, (h.dia - bnF(i).getDay() + 7) % 7); const r = [];
  for(let n=0; n<(h.mes ? 80 : 60) && r.length<max && (!hasta || i<=hasta) && (!h.fin || i<=h.fin); n++, i=bnMas(i,7)){ if(!bnCae(h, i)) continue; const d = D[bnCid(i, h.hora, h.clase)]; if(!d || (!d.movida && !d.cancelada)) r.push(i); }
  return r;
}
const bnRango = x=> `${bnHora(x.hora)} a ${bnHora(x.hasta)}`;
const bnNombres = a=>{ const n = [...new Set(a)].sort((x,y)=> x.localeCompare(y,'es')); return n.slice(0,8).map(escHtml).join(' · ') + (n.length>8 ? ` y ${n.length-8} más` : ''); };
const bnCuantos = n=> `${n} ${n===1?'anotado':'anotados'}`;
function bnCamposEd(v, porFecha){
  return `<div class="row2"><div class="field"><label>Nombre</label><input type="text" id="bnN" autocomplete="off" value="${escHtml(v.clase)}"></div><div class="field"><label>Profesor</label><select id="bnNP">${[...new Set([...bnProfes(), v.prof])].filter(Boolean).map(p=> `<option ${p===v.prof?'selected':''}>${escHtml(p)}</option>`).join('')}</select></div></div>
    <div class="row2 bn-fila4">${porFecha ? `<div class="field bn-f2"><label>Fecha</label><input type="date" id="bnNF" value="${v.fechaISO}"></div>` : `${v.mes ? `<div class="field"><label>Del mes</label><select id="bnNM">${[1,2,3,4,5].map(n=> `<option value="${n}" ${n===v.mes?'selected':''}>${BN_ORD[n]}</option>`).join('')}</select></div>` : ''}<div class="field bn-f2"><label>Día</label><select id="bnND">${[1,2,3,4,5,6,0].map(d=> `<option value="${d}" ${d===v.dia?'selected':''}>${BN_SEM[d]}</option>`).join('')}</select></div>`}<div class="field"><label>Desde</label><input type="text" id="bnNH" autocomplete="off" value="${v.hora}"></div><div class="field"><label>Hasta</label><input type="text" id="bnNT" autocomplete="off" value="${v.hasta}"></div><div class="field"><label>Cupo</label><input type="number" id="bnNC" min="1" max="60" value="${v.cupo}"></div></div><div class="bn-rojo bn-err" id="bnErrEd"></div>`;
}
const bnHr = x=>{ const m = String(x).trim().match(/^(\d{1,2})[:.]?(\d{2})?$/); return m && +m[1]<24 && +(m[2]||0)<60 ? m[1].padStart(2,'0')+':'+(m[2]||'00') : ''; };
function bnLeerEd(){
  const $ = id=> document.getElementById(id), v = {clase:mayus($('bnN').value.trim()), prof:$('bnNP').value, hora:bnHr($('bnNH').value), hasta:bnHr($('bnNT').value), cupo:Math.floor(+$('bnNC').value)};
  if($('bnNF')) v.fechaISO = $('bnNF').value; if($('bnND')) v.dia = +$('bnND').value; if($('bnNM')) v.mes = +$('bnNM').value;
  const e = !v.clase ? 'Falta el nombre.' : !v.hora || !v.hasta ? 'Revisá el horario (ej. 18:30).' : v.hasta<=v.hora ? 'El horario de fin tiene que ser posterior al de inicio.' : !(v.cupo>0 && v.cupo<=60) ? 'Revisá el cupo.' : 'fechaISO' in v && !v.fechaISO ? 'Falta la fecha.' : '';
  $('bnErrEd').textContent = e; return e ? null : v;
}
const bnErrEd = m=>{ const e = document.getElementById('bnErrEd'); if(e) e.textContent = m; };
/* una clase c que pasa a tener los datos x: qué hay que avisar */
const bnMsgPisa = (area, l)=> `${bnEspacio(area).toUpperCase()} ya está ocupado a esa hora: ${[...new Set(l)].join(' · ')}. No puede haber dos clases a la vez.`;
const bnPisa = (a, b)=> bnEspacio(a.area)===bnEspacio(b.area) && a.hora<b.hasta && b.hora<(a.hasta||a.hora);
// horario semanal N contra los demás horarios fijos y las clases de un solo día (h = el horario que se está cambiando)
function bnChoques(N, D, h){
  const fs = bnOcurr(N), otros = bnHorario().filter(o=> o.dia===N.dia && !(h && bnIgualH(o, h)) && fs.some(f=> bnCae(o, f)));
  const dias = Object.values(D).filter(x=> !x.movida && !x.cancelada && bnCae(N, x.fechaISO) && !(h && bnEsDe(h, x)));
  const fijos = otros.filter(o=> bnPisa(o, N));
  return {ya: otros.some(o=> o.hora===N.hora && o.clase===N.clase) || dias.some(x=> x.cid===bnCid(x.fechaISO, N.hora, N.clase)),
    pisa: [...fijos.map(o=> `${o.clase} (${bnRango(o)})`), ...dias.filter(x=> bnPisa(x, N) && !fijos.some(o=> bnEsDe(o, x))).map(x=> `${x.clase} del ${bnCorta(x.fechaISO)} (${bnRango(x)})`)]};
}
function bnRevisar(c, x, D){
  const otras = bnClasesDe(x.fechaISO, D).filter(o=> o.cid!==c.cid && !o.cancelada);
  return {ya: otras.some(o=> o.hora===x.hora && o.clase===x.clase),
    pisa: x.fechaISO!==c.fechaISO || x.hora!==c.hora || x.hasta!==c.hasta ? otras.filter(o=> bnPisa(o, {...x, area:c.area})).map(o=> `${o.clase} (${bnRango(o)})`) : [],
    venc: x.fechaISO>c.fechaISO ? c.anot.filter(a=> a.pk && bnPacks[a.pk] && bnPacks[a.pk].vence<x.fechaISO).map(a=> a.pac) : []};
}
const bnTxtVenc = l=> `${bnNombres(l)}: el pack vence antes de la fecha nueva. ${new Set(l).size===1?'Queda anotado':'Quedan anotados'} igual.`;
/* escribe todo junto: o queda todo cambiado, o nada */
async function bnAplicar({movs=[], bajas=[], limpiar=[], horario}){
  const cps = [];
  await db.runTransaction(async t=>{
    cps.length = 0;
    const rc = db.collection('bienestar').doc('_config'), cfg = horario ? await t.get(rc) : null, dd = {}, pk = {};
    for(const id of new Set([...movs.flatMap(m=> [m.c.cid, m.cid]), ...bajas.map(c=> c.cid)])){ const s = await t.get(bnRefC(id)); dd[id] = s.exists ? s.data() : {}; }
    for(const c of [...movs.map(m=> m.c), ...bajas]) for(const a of dd[c.cid].anot||[]) if(a.pk && !pk[a.pk]){ const s = await t.get(bnRefP(a.pk)); pk[a.pk] = s.exists ? s.data() : null; }
    if(horario){ const act = cfg.exists && Array.isArray(cfg.data().horario) ? cfg.data().horario : BN_HORARIO; t.set(rc, {horario:horario(act.map(h=> ({...h})))}, {merge:true}); }
    movs.forEach(({c, cid, x, cupo, suelta})=>{
      const d = dd[c.cid], anot = d.anot || [], base = {...x, ...(cupo ? {cupo} : {}), cancelada:!!d.cancelada, movida:!!d.movida, suelta:!!suelta};
      if(cid===c.cid) t.set(bnRefC(cid), base, {merge:true});
      else {
        t.set(bnRefC(cid), {...base, ...(d.a ? {a:d.a} : {}), anot, pacs:bnPacs(anot)});
        const v = {...bnBase(c), cancelada:false, movida:true, a:cid, suelta:!!c.suelta}; t.set(bnRefC(c.cid), {...v, anot:[], pacs:[]}); t.set(bnRefL(c.cid), {...bnLugar(v), movida:true});
        if(!d.cancelada) anot.forEach(a=>{ const p = a.pk && pk[a.pk]; if(!p) return; const u = {['usos.'+c.cid]:DEL(), ['usos.'+cid]:true}; if(p.fijas && p.fijas[c.cid]!=null){ u['fijas.'+c.cid] = DEL(); u['fijas.'+cid] = p.fijas[c.cid]; } t.update(bnRefP(a.pk), u); });
      }
      t.set(bnRefL(cid), bnLugar(base));
      if(x.fechaISO!==c.fechaISO || x.hora!==c.hora || x.clase!==c.clase) anot.forEach(a=>{ if(a.cp && !cpCongelado(c.fechaISO) && !cpCongelado(x.fechaISO)) cps.push([a.cp, x, x.fechaISO!==c.fechaISO]); });
    });
    bajas.forEach(c=>{ const d = dd[c.cid], anot = d.anot || [], con = anot.length>0;
      if(!d.cancelada) anot.forEach(a=>{ if(a.pk && pk[a.pk]) t.update(bnRefP(a.pk), {['usos.'+c.cid]:DEL()}); });
      const v = {...bnBase(c), cancelada:con, movida:!con}; t.set(bnRefC(c.cid), v, {merge:true}); t.set(bnRefL(c.cid), bnLugar(v)); });
    limpiar.forEach(x=>{ t.set(bnRefC(x.cid), {...bnBase(x), cancelada:false, movida:false, anot:[], pacs:[]}); t.set(bnRefL(x.cid), bnLugar(x)); });
  });
  for(const c of bajas) await bnCpCancelada(c, c.anot, true);
  if(horario || [...movs.map(m=> m.c), ...bajas].some(c=> bnEspacio(c.area)==='bl')) bnEspejo();
  // la planilla Clases de prueba acompaña el cambio
  for(const [id, x, otroDia] of cps) await db.collection('clasesPrueba').doc(id).update({fechaISO:x.fechaISO, hora:bnHora(x.hora), clase:CP_CLASES.find(n=> x.clase.startsWith(mayus(n))) || x.clase, ...(otroDia ? {proxContacto:cpDiaSiguiente(x.fechaISO)} : {})}).then(()=> otroDia && cpmCambioFecha(id, x.fechaISO)).catch(e=> console.warn('clase de prueba', e));
}
/* cambia una sola clase */
function bnMovUna(c, x, cupo, D){
  let cid = c.cid; const otro = x.fechaISO!==c.fechaISO;
  if(otro){ cid = bnCid(x.fechaISO, x.hora, x.clase); while(D[cid] && !D[cid].movida) cid += '_B'; }
  const fija = bnHorario().some(h=> bnEsDe(h, {cid, fechaISO:x.fechaISO}));
  return {c, cid, x:{...x, area:c.area}, cupo: otro || cupo!==c.cupo ? cupo : 0, suelta:!fija};
}

/* desde el calendario: solo ese día */
function bnEditarDia(){
  const c = bnClaseCid(bnV.cid); bnV = {edc:true, dia:c.cid};
  document.getElementById('bnVent').innerHTML = `<h2><i class="bn-pto" style="background:${bnColor(c.clase)}"></i>Editar esta clase</h2><div class="modal-sub">El cambio vale solo para el ${bnLarga(c.fechaISO).toLowerCase()}</div>${bnCamposEd(c, true)}
    <div class="modal-actions"><button type="button" class="btn" data-volverdia>Volver</button><button type="button" class="btn btn-primary" data-okdia>Guardar</button></div>`;
}
const bnGuardarDia = ()=> bnHacer(async ()=>{
  const c = bnClaseCid(bnV.dia), v = bnLeerEd(); if(!v || !c) return;
  const {cupo, ...x} = v;
  if(cupo===c.cupo && ['clase','prof','fechaISO','hora','hasta'].every(k=> x[k]===c[k])) return bnAbrir({cid:c.cid});
  const otro = x.fechaISO!==c.fechaISO, D = {...bnClases};
  if(otro) (await db.collection('bienClases').where('fechaISO','==',x.fechaISO).get()).docs.forEach(d=> D[d.id] = {cid:d.id, ...d.data()});
  const r = bnRevisar(c, x, D); if(r.ya) return bnErrEd('Esa clase ya está en ese día y horario.');
  if(r.pisa.length) return bnErrEd(bnMsgPisa(c.area, r.pisa));
  if(otro || x.hora!==c.hora || x.hasta!==c.hasta){ const o = await bnAgendaBL(c.area, [x]); if(o) return bnErrEd(o); }
  const av = [];
  if(c.anot.length && (otro || x.hora!==c.hora || x.hasta!==c.hasta)) av.push(`${bnCuantos(c.anot.length)} ${c.anot.length===1?'pasa':'pasan'} al ${bnLarga(x.fechaISO).toLowerCase()}, ${bnRango(x)}: ${[...c.anot].map(a=> a.pac).sort().join(' · ')}.`);
  if(r.venc.length) av.push(`${r.venc.join(' · ')}: el pack vence antes de la fecha nueva. ${r.venc.length===1?'Queda anotado':'Quedan anotados'} igual.`);
  if(av.length && !await ummConfirm(av.join('\n\n'), {si:'Guardar'})) return;
  await bnAplicar({movs:[bnMovUna(c, x, cupo, D)]});
  if(otro){ bnDia = x.fechaISO; bnMes = bnDia.slice(0,7); bnCerrar(); bnRender(); } else bnAbrir({cid:c.cid});
});

/* desde Clases y cupos: primero los datos, después pregunta si es solo una clase o esa y las que siguen */
const bnEditarHorario = i=> bnHacer(async ()=>{
  const h = {...bnHorario()[i]}, D = await bnDesdeDocs(hoyISO()), fechas = bnFechas(h, D, hoyISO(), '', 16);
  if(!fechas.length){ alert('A este horario no le quedan clases por delante.'); return; }
  bnV = {edc:true, h, D, fechas, F:fechas[0], v:{...h}}; bnPintarEdHor(); bnOv().classList.add('show'); bnOv().scrollTop = 0;
});
function bnPintarEdHor(){
  const {h, v} = bnV; bnV.alc = '';
  document.getElementById('bnVent').innerHTML = `<h2><i class="bn-pto" style="background:${bnColor(h.clase)}"></i>${escHtml(h.clase)}</h2><div class="modal-sub">${bnCuando(h)} · ${bnRango(h)} · ${escHtml(h.prof)}</div>${bnCamposEd(v, false)}
    <div class="modal-actions between"><button type="button" class="btn btn-eliminar" data-bajahor>Cancelar clase</button><span class="bn-der"><button type="button" class="btn" data-cerrar>Cerrar</button><button type="button" class="btn btn-primary" data-seguir>Guardar</button></span></div>`;
}
// qué pasa con cada opción, para la fecha elegida
function bnPlanes(){
  const {h, D, F, v, baja} = bnV, hoy = hoyISO(), c = bnClasesDe(F, D).find(x=> x.cid===bnCid(F, h.hora, h.clase));
  // a qué fecha pasa cada clase: semanal, el mismo corrimiento de días; una vez por mes, el día que corresponde de ese mes (si ya pasó, desde el siguiente)
  let off = baja ? 0 : ((v.dia+6)%7) - ((h.dia+6)%7), sig = 0, nueva = f=> bnMas(f, off);
  if(h.mes && !baja){ off = v.dia!==h.dia || v.mes!==h.mes; nueva = f=> off ? bnDelMes(bnMasMes(f.slice(0,7)+'-01', sig).slice(0,7), v.dia, v.mes) : f; if(nueva(F)<hoy) sig = 1; }
  else if(nueva(F)<hoy) off += 7;
  const camb = ['clase','prof','hora','hasta'].filter(k=> v[k]!==h[k]), serie = Object.values(D).filter(x=> x.fechaISO>=F && bnEsDe(h, x)).map(x=> ({...bnArmar(x.fechaISO, h, x), movida:!!x.movida, a:x.a}));
  if(baja){ const vivas = serie.filter(x=> !x.movida), mov = serie.filter(x=> x.movida && D[x.a] && !D[x.a].movida).map(x=> bnArmar(D[x.a].fechaISO, null, D[x.a])); return {c, serie:[...vivas, ...mov], off}; }
  const x1 = {fechaISO:nueva(F)}; ['clase','prof','hora','hasta'].forEach(k=> x1[k] = camb.includes(k) ? v[k] : c[k]);
  const uno = {x:x1, cupo:v.cupo!==h.cupo ? v.cupo : c.cupo, ...bnRevisar(c, x1, D)};
  const movs = serie.map(s=>{ const x = {fechaISO:nueva(s.fechaISO), area:h.area}; ['clase','prof','hora','hasta'].forEach(k=> x[k] = camb.includes(k) && s[k]===h[k] ? v[k] : s[k]);
    const dc = D[s.cid].cupo; return {c:s, cid:bnCid(x.fechaISO, v.hora, v.clase), x, cupo: dc && dc!==h.cupo ? dc : dc ? v.cupo : 0, suelta:false}; });
  const N = {dia:v.dia, hora:v.hora, hasta:v.hasta, clase:v.clase, prof:v.prof, area:h.area, cupo:v.cupo, desde:nueva(F), fin: !h.fin ? '' : h.mes ? nueva(bnOcurr({...h, desde:F}).pop() || F) : bnMas(h.fin, off), ...(h.mes ? {mes:v.mes} : {})};
  const ch = bnChoques(N, D, h), rev = movs.map(m=> bnRevisar(m.c, m.x, D)), cambiaHora = off || camb.includes('hora') || camb.includes('hasta');
  const todas = {N, movs, ya:ch.ya, pisa: cambiaHora ? [...ch.pisa, ...(ch.pisa.length ? [] : rev.flatMap(r=> r.pisa))] : [], venc:rev.flatMap(r=> r.venc)};
  return {c, uno, todas, serie, off};
}
const bnIgualH = (a, b)=> ['dia','hora','hasta','clase','prof','area','cupo','desde','fin','mes'].every(k=> (a[k]||'')===(b[k]||''));
function bnPintarAlcance(){
  const {h, v, F, fechas, baja, alc} = bnV, P = bnPlanes(), viva = P.serie.filter(x=> !x.movida && !x.cancelada), todos = viva.flatMap(x=> x.anot.map(a=> a.pac)), uno = P.c.anot.map(a=> a.pac), mueve = !baja && (P.off || v.hora!==h.hora || v.hasta!==h.hasta);
  const dif = baja ? [] : [['Nombre', h.clase, v.clase], ['Día', bnCuando(h), bnCuando(v)], ['Horario', bnRango(h), bnRango(v)], ['Profesor', h.prof, v.prof], ['Cupo', h.cupo, v.cupo]].filter(([,a,b])=> a!==b);
  const av = p=> [p.venc.length ? bnTxtVenc(p.venc) : '', p.pisa.length ? escHtml(bnMsgPisa(h.area, p.pisa)) : ''].filter(Boolean).map(t=> `<small class="bn-rojo">${t}</small>`).join('');
  const gente = l=> l.length ? (baja ? `Vuelve el crédito a: ${bnNombres(l)}.` : mueve ? `Pasan con la clase: ${bnNombres(l)}.` : '') : '';
  const op = (val, tit, det, extra)=> `<label class="bn-alc"><input type="radio" name="bnAlc" value="${val}" ${alc===val?'checked':''}><span><b>${tit}</b>${det.filter(Boolean).map(t=> `<small>${t}</small>`).join('')}${extra||''}</span></label>`;
  document.getElementById('bnVent').innerHTML = `<h2><i class="bn-pto" style="background:${bnColor(h.clase)}"></i>${baja ? 'Cancelar' : 'Cambiar'} ${escHtml(h.clase)}</h2><div class="modal-sub">${bnCuando(h)} · ${bnRango(h)} · ${escHtml(h.prof)}</div>
    ${dif.length ? `<div class="bn-av">${dif.map(([k,a,b])=> `<div>${k}: ${escHtml(String(a))} → <b>${escHtml(String(b))}</b></div>`).join('')}</div>` : ''}
    <div class="field"><label>¿Qué clase?</label><select id="bnF">${fechas.map(f=> `<option value="${f}" ${f===F?'selected':''}>${bnLarga(f)}</option>`).join('')}</select></div>
    ${op('una', 'Solo esa clase', [!baja && P.off ? `Pasa al ${bnLarga(P.uno.x.fechaISO).toLowerCase()}. Las demás quedan igual.` : 'Las demás quedan igual.', gente(uno)], baja ? '' : av(P.uno))}
    ${op('todas', 'Esa y todas las que siguen', [baja ? `Desde el ${bnLarga(F).toLowerCase()} no se da más. Las anteriores quedan.` : `Desde el ${bnLarga(P.todas.N.desde).toLowerCase()}, ${h.mes ? 'todos los meses' : 'todas las semanas'}${P.todas.N.fin ? ` hasta el ${bnCorta(P.todas.N.fin)}` : ''}. Las anteriores quedan igual.`, gente(todos)], baja ? '' : av(P.todas))}
    <div class="bn-rojo bn-err" id="bnErrEd"></div>
    <div class="modal-actions"><button type="button" class="btn" data-atras>Volver</button><button type="button" class="btn ${baja?'btn-eliminar':'btn-primary'}" data-okalc>${baja ? 'Cancelar clase' : 'Guardar'}</button></div>`;
}
const bnGuardarAlcance = ()=> bnHacer(async ()=>{
  const {h, F, v, baja, alc} = bnV; if(!alc) return bnErrEd('Elegí si es solo esa clase o esa y todas las que siguen.');
  const hoy = hoyISO(); bnV.D = await bnDesdeDocs(hoy);   // por si alguien anotó mientras tanto
  if(!bnFechas(h, bnV.D, F, F, 1).length) return bnErrEd('Esa clase cambió mientras la editabas. Cerrá y probá de nuevo.');
  const D = bnV.D, P = bnPlanes(), cortar = nuevo=> L=>{   // corta el horario fijo antes de F y agrega el nuevo
    const i = L.findIndex(o=> bnIgualH(o, h)); if(i<0) throw new Error('Este horario cambió mientras lo editabas. Cerrá y probá de nuevo.');
    const corte = bnFechas(h, D, hoy, bnMas(F, -1), 1).length ? bnMas(F, -1) : bnMas(hoy, -1);
    if(h.desde>corte) L.splice(i, 1); else L[i].fin = corte;
    if(nuevo) L.push(nuevo); return L; };
  if(baja){ if(alc==='una') await bnMarcarCancelada(P.c, true); else await bnAplicar({bajas:P.serie, horario:cortar(null)}); }
  else {
    const p = alc==='una' ? P.uno : P.todas; if(p.ya) return bnErrEd('Esa clase ya está en ese día y horario.'); if(p.pisa.length) return bnErrEd('No se puede guardar: ese horario ya está ocupado.');
    if(P.off || v.hora!==h.hora || v.hasta!==h.hasta){ const o = await bnAgendaBL(h.area, alc==='una' ? [p.x] : bnSemanas(p.N)); if(o) return bnErrEd(o); }
    if(alc==='una') await bnAplicar({movs:[bnMovUna(P.c, p.x, p.cupo, D)]});
    else { const van = new Set(p.movs.flatMap(m=> [m.cid, m.c.cid])); await bnAplicar({movs:p.movs, limpiar:bnMovidasDe(p.N, D).filter(x=> !van.has(x.cid)), horario:cortar(p.N)}); }
  }
  bnCerrar(); bnRender();
});
// días que habían quedado "movidos" en ese mismo horario: vuelven a mostrarse con el horario nuevo
const bnMovidasDe = (N, D)=> Object.values(D).filter(x=> x.movida && bnEsDe(N, x)).map(x=> bnArmar(x.fechaISO, N, null));

/* ---------- ficha del alumno ---------- */
async function bnCargarFicha(pac){
  try{
    const [ps, cs] = await Promise.all([db.collection('bienPacks').where('pac','==',pac).get(), db.collection('bienClases').where('pacs','array-contains',pac).get()]);
    if(!bnV || bnV.pac!==pac) return;
    bnV.packs = ps.docs.map(d=> ({id:d.id, ...d.data()})); bnV.clases = cs.docs.map(d=> ({cid:d.id, ...d.data()})); bnPintarVentana();
  }catch(e){ if(bnV && bnV.pac===pac){ bnV.err = e.message; bnPintarVentana(); } }
}
function bnFichaHTML(){
  const pac = bnV.pac, hoy = hoyISO(), L = {}; (bnV.packs||[]).forEach(p=> L[p.id] = p); bnPacksDe(pac).forEach(p=> L[p.id] = p);   // los activos, en vivo
  const ps = Object.values(L).filter(p=> !p.anulado || bnUsados(p)).sort((a,b)=> b.desde.localeCompare(a.desde)), act = ps.filter(p=> bnVigente(p)), vie = ps.filter(p=> !bnVigente(p));
  const cl = (bnV.clases||[]).slice().sort((a,b)=> b.cid.localeCompare(a.cid)), tot = cl.filter(c=> !c.cancelada && (c.anot.find(a=> a.pac===pac)||{}).pres==='P').length;
  const card = p=>{ const d = bnDebe(p.id), ed = bnV.ed && bnV.ed.id===p.id ? bnV.ed : null;
    return `<div class="bn-pk"><div class="bn-pk-cab"><div><b>${escHtml(p.n)}</b>${p.mie?' · Miembros':''}<br>${bnCorta(p.desde)} al <b class="${p.vence<=bnMas(hoy,7)?'bn-rojo':''}">${bnCorta(p.vence)}</b></div><div class="bn-pk-q"><b>${bnQuedan(p)}</b> de ${p.cred}<br>${bnPuntos(p)}</div></div>
      <div>${fmtPesos(p.total)} · ${fmtPesos(Math.round(bnValorClase(p)))} por clase · ${d ? `<span class="bn-rojo">debe ${fmtPesos(d)}</span>` : '<span class="bn-verde">pagado</span>'}</div>
      ${(p.log||[]).map(l=> `<div class="bn-nota"><b>${escHtml(l.t)}</b> · ${escHtml(l.m)} <span class="pend">(${escHtml(l.q)}, ${bnCorta(l.en)})</span></div>`).join('')}
      ${ed ? `<div class="bn-av"><div class="row2"><div class="field"><label>${ed.t==='v'?'Nuevo vencimiento':'Clases que se agregan'}</label><input id="bnEdV" ${ed.t==='v'?`type="date" value="${p.vence}"`:'type="number" min="1" max="12" value="1"'}></div><div class="field" style="flex:2"><label>Motivo *</label><input type="text" id="bnEdM" maxlength="150" autocomplete="off"></div></div><div class="bn-rojo" id="bnEdE"></div><div class="bn-acc"><button type="button" class="bn-lk fuerte" data-edok>Guardar</button><button type="button" class="bn-lk" data-edno>Cancelar</button></div></div>`
        : `<div class="bn-acc"><button type="button" class="bn-lk" data-ed="v" data-id="${p.id}">Extender vencimiento</button><button type="button" class="bn-lk" data-ed="c" data-id="${p.id}">Agregar clases</button></div>`}</div>`; };
  const est = c=>{ const a = c.anot.find(a=> a.pac===pac) || {}; return c.cancelada ? '<span class="pend">Cancelada</span>' : a.prueba && a.pres!=='A' ? '<span class="bn-verde">Clase de prueba</span>' : a.pres==='P' ? '<span class="bn-verde">Presente</span>' : a.pres==='A' ? '<span class="bn-rojo">Ausente</span>' : '<span class="pend">Anotado</span>'; };
  return `<h2 class="pac-link" data-pacficha title="Abrir su ficha de Ummanos">${escHtml(pac)}</h2><div class="modal-sub">${bnV.clases ? `${tot} ${tot===1?'clase':'clases'} con presente · ${ps.length} ${ps.length===1?'pack':'packs'}` : bnV.err ? 'No se pudo leer el historial: '+escHtml(bnV.err) : 'Buscando historial…'}</div>
    ${bnV.vuelve ? '<button type="button" class="bn-lk" data-vuelve>‹ Volver a la clase</button>' : ''}
    <h3 class="bn-tit">Pack vigente</h3>${act.map(card).join('') || '<div class="pend">No tiene pack vigente.</div>'}
    <div class="bn-acc"><button type="button" class="bn-lk fuerte" data-cargar>Cargar pack en Movimientos</button></div>
    ${vie.length ? `<h3 class="bn-tit">Packs anteriores</h3><table class="bn-tabla">${vie.map(p=> `<tr><td>${bnCorta(p.desde)}</td><td class="left">${escHtml(p.n)}</td><td>${bnUsados(p)} de ${p.cred}</td><td>${p.anulado ? 'Anulado' : fmtPesos(p.total)}</td></tr>`).join('')}</table>` : ''}
    ${cl.length ? `<h3 class="bn-tit">Clases</h3><div class="bn-hist"><table class="bn-tabla">${cl.map(c=>{ const a = c.anot.find(a=> a.pac===pac)||{}; return `<tr><td>${bnCorta(c.fechaISO)}</td><td class="left">${escHtml(c.clase)}${a.nota ? `<br><small>${escHtml(a.nota)}</small>` : ''}</td><td>${est(c)}</td></tr>`; }).join('')}</table></div>` : ''}
    <div class="modal-actions"><button type="button" class="btn" data-cerrar>Cerrar</button></div>`;
}
async function bnGuardarEd(){
  const {id, t} = bnV.ed, m = mayus(document.getElementById('bnEdM').value.trim()), v = document.getElementById('bnEdV').value, err = x=> document.getElementById('bnEdE').textContent = x, q = currentUser.nombre, en = hoyISO();
  if(!m) return err('Falta escribir el motivo.');
  await bnHacer(async ()=>{
    let alu = '';
    await db.runTransaction(async tr=>{
      const s = await tr.get(bnRefP(id)), p = s.data(), log = p.log || [];
      if(t==='v'){ if(!v || v<=p.vence) throw new Error(`La fecha tiene que ser posterior al ${bnCorta(p.vence)}.`); alu = v; tr.update(bnRefP(id), {vence:v, log:[...log, {t:`VENCE ${bnCorta(p.vence)} → ${bnCorta(v)}`, m, q, en}]}); }
      else { const n = Math.floor(+v); if(!(n>0 && n<=12)) throw new Error('Poné entre 1 y 12 clases.');
        const fijas = {...(p.fijas||{})}, val = Math.round(bnValorClase(p)*100)/100, mes = en.slice(0,7); Object.keys(p.usos||{}).forEach(c=>{ if(c.slice(0,7)<mes && fijas[c]==null) fijas[c] = val; });   // clases de meses ya liquidados: no cambian
        tr.update(bnRefP(id), {cred:p.cred+n, fijas, log:[...log, {t:`+${n} CLASE${n>1?'S':''}`, m, q, en}]}); }
    });
    if(alu) await db.collection('bienestar').doc('_alumnos').set({l:{[bnV.pac]:alu}}, {merge:true});
    bnV.ed = null; bnPintarVentana();
  });
}
// abre "Nuevo movimiento" con el alumno y el área ya puestos
function bnIrAMovimiento(pac, area){
  const prof = {INDIVIDUAL:'BIENESTAR', INMERSION:'BIENESTAR', 'GRUPO DE ESTUDIO':'CURSOS Y TALLERES'}[area] || area || '';
  bnCerrar(); document.getElementById('btnNuevo').click();
  if(!document.getElementById('overlay').classList.contains('show')) return;
  const p = document.getElementById('selPaciente'), s = document.getElementById('selProfesional');
  p.value = pac; p.dispatchEvent(new Event('input', {bubbles:true}));
  if(prof){ s.value = prof; s.dispatchEvent(new Event('input', {bubbles:true})); }
  document.querySelectorAll('#overlay .ac-dropdown').forEach(d=> d.classList.remove('show'));
}

/* ---------- + Clase (fija o de un solo día) ---------- */
function bnNuevaClase(pre){
  bnV = {nueva:true};
  document.getElementById('bnVent').innerHTML = `<h2>Nueva clase, oficio o taller</h2><div class="modal-sub"></div>
    <div class="field"><label>Nombre</label><input type="text" id="bnN" autocomplete="off" placeholder="Ej: INMERSION AL ASHTANGA"></div>
    <div class="row2"><div class="field"><label>Con qué pack se usa</label><select id="bnNA">${Object.keys(BN_AREAS).map(a=> `<option>${a}</option>`).join('')}</select></div><div class="field"><label>Profesor</label><div class="ac-wrap"><input type="text" id="bnNP" autocomplete="off" placeholder="Escribí para buscar…"></div></div></div>
    <div class="row2"><div class="field"><label>Fecha</label><input type="date" id="bnNF" value="${bnDia>=hoyISO()?bnDia:hoyISO()}"></div><div class="field"><label>Se repite</label><select id="bnNR"><option value="">Solo ese día</option><option value="s">Todas las semanas</option><option value="m">Una vez por mes</option></select></div></div>
    <div class="row2"><div class="field"><label>Desde</label><input type="text" id="bnNH" placeholder="18:30" autocomplete="off"></div><div class="field"><label>Hasta</label><input type="text" id="bnNT" placeholder="20:00" autocomplete="off"></div><div class="field"><label>Cupo</label><input type="number" id="bnNC" min="1" max="60" value="12"></div></div>
    <div class="modal-actions"><button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn btn-primary" data-crear>Crear</button></div>`;
  attachAutocomplete(document.getElementById('bnNP'), ()=> [...new Set([...bnProfes(), ...profesionalesFullList.map(p=> p.nombre)])].filter(Boolean).sort());
  if(pre){ document.getElementById('bnNF').value = pre.f; document.getElementById('bnNH').value = pre.hora; }
  bnOv().classList.add('show'); bnTxtMes();
}
// "Una vez por mes (el 1er sábado)", según la fecha elegida
function bnTxtMes(){ const f = document.getElementById('bnNF').value, o = document.querySelector('#bnNR [value=m]'); if(o) o.textContent = 'Una vez por mes' + (f ? ` (el ${BN_ORD[bnOrdDe(f)].toLowerCase()} ${BN_SEM[bnF(f).getDay()].toLowerCase()})` : ''); }
async function bnCrearClase(){
  const v = id=> document.getElementById(id).value.trim(), hr = bnHr;
  const clase = mayus(v('bnN')), area = v('bnNA'), prof = mayus(v('bnNP')), f = v('bnNF'), hora = hr(v('bnNH')), hasta = hr(v('bnNT')), cupo = Math.max(1, Math.floor(+v('bnNC'))||12);
  if(!clase || !prof || !f || !hora || !hasta){ alert('Completá nombre, profesor, fecha y horario (ej. 18:30).'); return; }
  if(hasta<=hora){ alert('El horario de fin tiene que ser posterior al de inicio.'); return; }
  await bnHacer(async ()=>{
    const semanal = v('bnNR')!=='', D = semanal ? await bnDesdeDocs(f) : {}, N = {dia:bnF(f).getDay(), hora, hasta, clase, prof, area, cupo, desde:f, fin: semanal ? '' : f, ...(v('bnNR')==='m' ? {mes:bnOrdDe(f)} : {})};
    if(!semanal) (await db.collection('bienClases').where('fechaISO','==',f).get()).docs.forEach(d=> D[d.id] = {cid:d.id, ...d.data()});
    let ch; if(semanal) ch = bnChoques(N, D);
    else { const l = bnClasesDe(f, D), viv = l.filter(c=> !c.cancelada); ch = {ya: l.some(c=> c.cid===bnCid(f, hora, clase)), pisa: viv.filter(c=> bnPisa(c, N)).map(c=> `${c.clase} (${bnRango(c)})`)}; }
    if(ch.ya) throw new Error('Esa clase ya está en ese día y horario.');
    if(ch.pisa.length) throw new Error(bnMsgPisa(area, ch.pisa));
    { const o = await bnAgendaBL(area, semanal ? bnSemanas(N) : [{fechaISO:f, hora, hasta, prof}]); if(o) throw new Error(o); }
    if(semanal) await bnAplicar({limpiar:bnMovidasDe(N, D), horario:L=> [...L, N]});
    else { const b = db.batch(), cid = bnCid(f, hora, clase); b.set(bnRefC(cid), {fechaISO:f, hora, hasta, clase, area, prof, cupo, cancelada:false, suelta:true, anot:[], pacs:[]}); b.set(bnRefL(cid), bnLugar({fechaISO:f, hora, hasta, clase, area, prof, suelta:true})); await b.commit(); if(bnEspacio(area)==='bl') bnEspejo(); }
    bnMes = f.slice(0,7); bnDia = f; bnTab = 'cal'; bnEsp = bnEspacio(area); bnOcultas.delete(bnNomClase(clase)); bnCerrar(); bnRender();
  });
}

/* ---------- profesores: SL / CO al lado de sus calendarios de la Agenda ---------- */
function bnIr(esp){ bnTab = 'cal'; bnEsp = esp; mostrarVista('bienestar'); }
function bnTabsProfe(){
  const m = bnMio(), el = document.getElementById('bnTabsProf');
  el.classList.toggle('col-hidden', !m); document.getElementById('bnTabs').classList.toggle('col-hidden', !!m); document.getElementById('bnAcc').classList.toggle('invisible', !!m);
  if(!m) return; const cal = currentUser.agenda.cal || [];
  el.innerHTML = [['principal','C1 / C2'],['C3','C3'],['CO','CO'],['BL','BL'],['SL','SL']].filter(([k])=> cal.includes(k) || m.esp.includes(k)).map(([k,t])=> `<button type="button" class="s-tab${k.toLowerCase()===bnEsp?' active':''}" data-k="${k}" role="tab">${t}</button>`).join('');
}
document.getElementById('bnTabsProf').addEventListener('click', e=>{ const b = e.target.closest('[data-k]'); if(!b) return; const k = b.dataset.k;
  if(bnMio().esp.includes(k)){ bnEsp = k.toLowerCase(); document.getElementById('bnCont').innerHTML = ''; bnRender(); } else { agSub = 'agenda'; agEsp = k==='principal' ? '' : k; mostrarVista('agenda'); } });

/* ---------- eventos ---------- */
(function(){
  const $ = id=> document.getElementById(id);
  document.querySelectorAll('#bnTabs [data-bn]').forEach(b=> b.onclick = ()=>{ const v = b.dataset.bn; if(BN_ESPACIOS[v]){ bnTab = 'cal'; bnEsp = v; } else bnTab = v; $('bnOjoPop').classList.add('col-hidden'); $('bnCont').innerHTML = ''; bnRender(); });
  // ojito: qué clases se ven (queda guardado en este navegador), igual que en la Agenda
  const lista = ()=> $('bnOjoPop').innerHTML = `<div class="ag-ojo-acc"><button type="button" data-todo="ver">Ver todas</button><button type="button" data-todo="ocultar">Ocultar todas</button></div>${bnEnMes.map(n=> `<label class="ag-ojo-it"><input type="checkbox" value="${escHtml(n)}"${bnOcultas.has(n)?'':' checked'}><i style="background:${bnColor(n)};border-color:${bnColor(n)}"></i><span>${escHtml(n)}</span></label>`).join('')}`;
  const guardar = ()=>{ try{ localStorage.setItem('bnOcultas', JSON.stringify([...bnOcultas])); }catch(_){} bnRender(); };
  $('bnOjo').onclick = e=>{ e.stopPropagation(); const p = $('bnOjoPop'), abrir = p.classList.contains('col-hidden'); if(abrir) lista(); p.classList.toggle('col-hidden', !abrir); };
  $('bnOjoPop').addEventListener('click', e=>{ e.stopPropagation(); const t = e.target.closest('[data-todo]'); if(!t) return; bnEnMes.forEach(n=> t.dataset.todo==='ver' ? bnOcultas.delete(n) : bnOcultas.add(n)); lista(); guardar(); });
  $('bnOjoPop').addEventListener('change', e=>{ const i = e.target; if(i.checked) bnOcultas.delete(i.value); else bnOcultas.add(i.value); guardar(); });
  document.addEventListener('click', ()=> $('bnOjoPop').classList.add('col-hidden'));
  $('bnPrev').onclick = ()=> bnMover(-1); $('bnNext').onclick = ()=> bnMover(1);
  $('bnHoy').onclick = ()=> bnVerDia(hoyISO(), 'dia');
  document.querySelectorAll('#bnVistas [data-v]').forEach(b=> b.onclick = ()=>{ if(bnVista==='mes') bnVerDia(bnDia, b.dataset.v); else { bnVista = b.dataset.v; bnMes = bnDia.slice(0,7); bnRender(); } });
  $('bnPeriodo').onclick = ()=>{ const i = $('bnSalto'); i.value = bnDia; try{ i.showPicker(); }catch(_){ i.focus(); i.click(); } };
  $('bnSalto').onchange = e=>{ if(e.target.value) bnVerDia(e.target.value); };
  agDeslizar($('bnCont'), ()=> bnTab==='cal', bnMover);
  let ancho = agMovil(); window.addEventListener('resize', ()=>{ if(agMovil()!==ancho){ ancho = agMovil(); if(!ancho && bnVista==='dia') bnVista = 'semana'; bnRender(); } });
  $('bnNueva').onclick = ()=> bnNuevaClase();
  const cont = $('bnCont');
  cont.addEventListener('click', async e=>{
    const b = e.target.closest('button, tr[data-pac], [data-cid], [data-verdia]');
    if(!b){ const col = e.target.closest('.bn-cal .ag-col'); if(col && !bnMio() && !e.target.closest('.ag-turno')) bnNuevaClase({f:col.dataset.f, hora:agHHMM(bnMinDe(col, e))}); return; }   // tocar un lugar libre: clase nueva ahí, como en la Agenda
    const d = b.dataset;
    if(d.cid) bnAbrir({cid:d.cid});
    else if(d.f) bnVerDia(d.f);
    else if(d.verdia) bnVerDia(d.verdia, bnVista==='dia' ? 'semana' : 'dia');
    else if('momo' in d) bnImpAbrir();
    else if('todos' in d){ bnFiltro = 'todos'; $('bnFiltro').value = 'todos'; bnFilasAlumnos(); }
    else if(d.pac) bnAbrir({pac:d.pac});
    else if(d.lapiz) bnEditarHorario(+d.lapiz);
  });
  const bnMinDe = (col, e)=>{ const g = col.closest('.ag-grid'), hf = parseFloat(getComputedStyle(g).getPropertyValue('--hf')) || 24, i0 = agMin((g.querySelector('.ag-hora').textContent || '8:00')); return i0 + Math.max(0, Math.floor((e.clientY - col.getBoundingClientRect().top)/hf))*AG_SLOT; };
  cont.addEventListener('mousemove', e=>{ const col = e.target.closest('.bn-cal .ag-col'); cont.querySelectorAll('.ag-fantasma').forEach(f=> f.style.display = 'none');
    if(!col || bnMio() || agMovil() || e.target.closest('.ag-turno')) return; const f = col.querySelector('.ag-fantasma'), g = col.closest('.ag-grid'), mi = bnMinDe(col, e);
    f.style.display = 'block'; f.style.setProperty('--t', (mi - agMin(g.querySelector('.ag-hora').textContent))/AG_SLOT); f.textContent = '+ ' + agHora(mi); });
  cont.addEventListener('mouseleave', ()=> cont.querySelectorAll('.ag-fantasma').forEach(f=> f.style.display = 'none'));
  cont.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.dataset.cid && !e.target.matches('button')) bnAbrir({cid:e.target.dataset.cid}); });
  cont.addEventListener('input', e=>{ if(e.target.id==='bnBuscar'){ bnQ = e.target.value; bnFilasAlumnos(); } });
  cont.addEventListener('change', e=>{ const t = e.target, d = t.dataset;
    if(t.id==='bnFiltro'){ bnFiltro = t.value; bnFilasAlumnos(); } });
  $('bnX').onclick = bnCerrar;
  const w = $('bnVent');
  w.addEventListener('click', async e=>{
    const b = e.target.closest('button, [data-pacficha]'); if(!b) return; const d = b.dataset;
    if('cerrar' in d) bnCerrar();
    else if('crear' in d) bnCrearClase();
    else if('lapizdia' in d) bnEditarDia();
    else if('volverdia' in d) bnAbrir({cid:bnV.dia});
    else if('okdia' in d) bnGuardarDia();
    else if('bajahor' in d){ bnV.baja = true; bnV.v = {...bnV.h}; bnPintarAlcance(); }
    else if('seguir' in d){ const v = bnLeerEd(); if(!v) return; if(['clase','prof','dia','mes','hora','hasta','cupo'].every(k=> v[k]===bnV.h[k])) return bnErrEd('No cambiaste nada.'); bnV.v = v; bnV.baja = false; bnPintarAlcance(); }
    else if('atras' in d) bnPintarEdHor();
    else if('okalc' in d) bnGuardarAlcance();
    else if('nuevopac' in d){ const cid = bnV.cid, esc = $('bnPac').value.trim(); window.pfAlCrear = n=> bnAbrir({cid, al:n}); abrirFichaPaciente(null); const [ap, ...no] = esc.split(','); $('pfApellido').value = (ap||'').trim(); if(no.length) $('pfNombreIn').value = no.join(',').trim(); }
    else if('nuevaprueba' in d){ const [ap, ...no] = $('bnPac').value.trim().split(','); if(bnV.al){ bnV.prueba = true; bnPintarConf(); return; } $('bnPac').value = ''; bnV = {cid:bnV.cid, pr:{ap:(ap||'').trim(), no:no.join(',').trim()}}; bnPintarConf(); w.querySelector(`[data-pr=${ap?'no':'ap'}]`).focus(); }
    else if('okprueba' in d) bnAnotarPrueba();
    else if('prueba' in d){ bnV.prueba = true; bnPintarConf(); }
    else if('noconf' in d){ bnV = {cid:bnV.cid}; $('bnPac').value = ''; bnPintarConf(); }
    else if('anotar' in d) bnAnotar();
    else if('cargar' in d){ const c = bnV.cid && bnClaseCid(bnV.cid); bnIrAMovimiento(bnV.al || bnV.pac, c ? c.area : ''); }
    else if(d.pres){ const r = await bnCambiarAnot(d.k, a=> ({...a, pres:a.pres===d.pres ? '' : d.pres})); if(r && r.cp && !cpCongelado(bnV.cid.slice(0,10))) cpGuardar(r.cp, {vino:r.pres==='P', ausente:r.pres==='A'}); }
    else if(d.sacar) bnSacar(d.sacar);
    else if(d.mover) cpmAbrirMover(d.mover);
    else if('okmover' in d) cpmMover();
    else if(d.nota){ bnV.nota = d.nota; bnPintarLista(); $('bnNotaTxt').focus(); }
    else if(d.notaok){ const n = mayus($('bnNotaTxt').value.trim()); bnV.nota = null; b.blur(); document.activeElement.blur(); await bnCambiarAnot(d.notaok, a=> ({...a, nota:n})); bnPintarLista(); }
    else if('cancelar' in d) bnCancelar(true);
    else if('reac' in d) bnCancelar(false);
    else if(d.ficha) bnAbrir({pac:d.ficha, vuelve:bnV.cid});
    else if('vuelve' in d) bnAbrir({cid:bnV.vuelve});
    else if(d.ed){ bnV.ed = {id:d.id, t:d.ed}; bnPintarVentana(); $('bnEdM').focus(); }
    else if('edno' in d){ bnV.ed = null; bnPintarVentana(); }
    else if('edok' in d) bnGuardarEd();
    else if('pacficha' in d){ const n = bnV.pac; bnCerrar(); abrirFichaPacientePorNombre(n); }
  });
  w.addEventListener('input', e=>{ if(e.target.dataset.pr && bnV && bnV.pr){ bnV.pr[e.target.dataset.pr] = e.target.value; bnErrPr(); bnPruebaYa(); return; } if(e.target.id==='bnPac' && bnV && e.target.value!==bnV.al){ bnV.al = null; bnV.pr = null; bnV.prueba = false; bnPintarConf(); } });
  w.addEventListener('change', e=>{ const t = e.target; if(t.id==='bnNF' && bnV && bnV.nueva) return bnTxtMes(); if(!bnV || !bnV.edc) return; if(t.id==='bnF'){ bnV.F = t.value; bnPintarAlcance(); } else if(t.name==='bnAlc'){ bnV.alc = t.value; bnErrEd(''); } });
  w.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.id==='bnNotaTxt'){ e.preventDefault(); w.querySelector('[data-notaok]').click(); } });
})();
