/* =====================================================================
   BIENESTAR (26/12/2026) — reemplaza a Momoyoga: clases, oficios y talleres, alumnos, packs y presentes.
   Por ahora SOLO en el usuario de Fede (puedeVerBienestar en base.js).

   Colecciones
   - bienestar/_config  {horario:[…]}  si no existe, vale BN_HORARIO de acá. Colores: fijos por clase (BN_COLORES)
   - bienestar/_alumnos {l:{'APELLIDO, NOMBRE': 'AAAA-MM-DD' (último vencimiento, '' si solo clase de prueba)}}
   - bienPacks/{id}     id = el del movimiento (o mm + n° de pedido de Momoyoga)
       {pac, area, n (concepto), cred, total, desde, vence, usos:{cid:true}, fijas:{cid:importe}, log:[{t,m,q,en}], origen:'mov'|'momoyoga', anulado}
   - bienClases/{cid}   cid = AAAA-MM-DD_HHMM_CLASE. Existe solo si la clase tiene anotados o algún cambio de ese día
       {fechaISO, hora, hasta, clase, area, prof?, cupo?, cancelada, suelta, anot:[{pac, pk|prueba, pres:''|'P'|'A', nota, cp, por}], pacs:[…]}

   - bienLugares/{cid}  lo mismo SIN alumnos {fechaISO, hora, hasta, clase, area, prof, cancelada, suelta}: solo hace falta cuando un día difiere del horario fijo
   Profesores (usuarios/{uid}.bien = {prof, esp}): solo lectura. Reciben de bienClases SOLO las suyas (prof == bien.prof, lo exigen las reglas; por eso
   todo documento lleva prof) y de bienLugares el horario de las demás. No reciben packs, deudas ni movimientos.
   → Al cambiar prof, cancelar o crear una clase suelta hay que escribir también bienLugares (bnLugar).

   Reglas de Fede
   - El pack se carga en Movimientos y aparece solo (bnSincronizar). Queda para usar aunque se deba.
   - Se descuenta 1 crédito al anotar (presente o ausente). Si se saca a la persona o se cancela la clase, vuelve.
   - Dura hasta el mismo día del mes siguiente (24 y 48 créditos: 6 meses). Se usa primero el que vence antes.
   - Extender o agregar clases: nota obligatoria. Lo pagado se reparte entre todas las clases; las de meses ya liquidados no cambian (fijas).
   - Cupo completo: avisa y deja anotar igual.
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
const BN_ESPACIOS = {sl:'Salón', co:'Cocina'};   // SL = clases y talleres; CO = oficios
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
let bnTab = 'cal', bnMes = hoyISO().slice(0,7), bnDia = hoyISO(), bnEsp = 'sl', bnEnMes = [], bnFiltro = 'activo', bnQ = '';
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
const bnEspacio = area=> BN_AREAS[area]==='oficio' ? 'co' : 'sl';
let bnOcultas = new Set(); try{ bnOcultas = new Set(JSON.parse(localStorage.getItem('bnOcultas')||'[]')); }catch(_){}
const bnSeVe = c=> bnEspacio(c.area)===bnEsp && !bnOcultas.has(bnNomClase(c.clase));
const bnSlug = s=> mayus(s||'').replace(/[^A-Z0-9Ñ]+/g,'_').replace(/^_|_$/g,'').replace(/Ñ/g,'N');
const bnCid = (iso, hora, clase)=> `${iso}_${hora.replace(':','')}_${bnSlug(clase)}`;
const bnProfes = ()=> [...new Set([...BN_PROFES, ...bnHorario().map(h=> h.prof)])].sort();

/* ---------- qué da cada concepto de la Lista de precios ---------- */
function bnDefPack(prof, concepto){
  const c = mayus(concepto||'').trim(); let m, cred = 0, meses = 1, area = prof;
  if(/^SALDA DEUDA|^OTROS/.test(c)) return null;
  if(/^PACK PROFES/.test(c)) cred = 12;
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
  on(db.collection('bienestar').doc('_config'), d=>{ bnCfg = d.exists ? d.data() : {}; });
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
  }, 700);
}
/* clases de un día: horario fijo + lo cargado ese día */
function bnArmar(iso, h, doc){
  const d = doc || {}, x = {fechaISO:iso, hora:d.hora || h.hora, hasta:d.hasta || (h && h.hasta) || '', clase:d.clase || h.clase, area:d.area || h.area, prof:d.prof || (h && h.prof) || '', cupo:d.cupo || (h && h.cupo) || 12, cancelada:!!d.cancelada, anot:d.anot || [], suelta:!h};
  x.cid = d.cid || bnCid(iso, x.hora, x.clase); return x;
}
function bnClasesDe(iso){
  const dia = bnF(iso).getDay(), r = [], vistos = {};
  const D = bnMio() ? {...bnLugares, ...bnClases} : bnClases;
  bnHorario().forEach(h=>{ if(h.dia!==dia || iso<h.desde || (h.fin && iso>h.fin)) return; const cid = bnCid(iso, h.hora, h.clase); if(vistos[cid]) return; vistos[cid] = 1; r.push(bnArmar(iso, h, D[cid])); });
  Object.values(D).forEach(c=>{ if(c.fechaISO===iso && !vistos[c.cid]) r.push(bnArmar(iso, null, c)); });
  return r.sort((a,b)=> a.hora.localeCompare(b.hora) || a.clase.localeCompare(b.clase));
}
const bnClaseCid = cid=> bnClasesDe(cid.slice(0,10)).find(c=> c.cid===cid);
const bnLugar = c=> ({fechaISO:c.fechaISO, hora:c.hora, hasta:c.hasta||'', clase:c.clase, area:c.area, prof:c.prof||'', cancelada:!!c.cancelada, suelta:!!c.suelta});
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
  const [y,m] = bnMes.split('-').map(Number); document.getElementById('bnPeriodo').textContent = `${MESES[m-1]} ${y}`;
  const av = document.getElementById('bnAviso');
  av.classList.toggle('col-hidden', !bnErr);
  if(bnErr) av.textContent = bnErr==='permiso' ? 'Falta publicar las reglas de Firebase de Bienestar: por ahora se ve el horario, pero no se puede anotar ni guardar.' : 'No se pudo leer: ' + bnErr;
  const cont = document.getElementById('bnCont');
  if(bnTab==='alu' && cont.querySelector('#bnBuscar')){ bnFilasAlumnos(); return; }   // no perder el cursor del buscador
  if(bnTab==='hor' && cont.contains(document.activeElement) && document.activeElement.matches('select,input')) return;
  if(bnTab==='cal'){ bnSuscribirMes(); const s = cont.querySelector('.bn-scroll'), t = s ? s.scrollTop : 0; cont.innerHTML = bnCalHTML(); const s2 = cont.querySelector('.bn-scroll'); if(s2) s2.scrollTop = t; }
  else if(bnTab==='alu'){ cont.innerHTML = bnAluHTML(); bnFilasAlumnos(); }
  else cont.innerHTML = bnHorHTML();
}
function bnCalHTML(){
  const [y,m] = bnMes.split('-').map(Number), ult = new Date(y, m, 0).getDate(), dias = []; for(let d=1; d<=ult; d++) dias.push(`${bnMes}-${String(d).padStart(2,'0')}`);
  const por = {}; dias.forEach(i=> por[i] = bnClasesDe(i).filter(c=> bnEspacio(c.area)===bnEsp));
  bnEnMes = [...new Set([...bnHorario().filter(h=> bnEspacio(h.area)===bnEsp && (!h.fin || h.fin>=hoyISO())).map(h=> bnNomClase(h.clase)), ...dias.flatMap(i=> por[i].map(c=> bnNomClase(c.clase)))])].sort();
  document.getElementById('bnOjo').classList.toggle('con-ocultos', bnEnMes.some(n=> bnOcultas.has(n)));
  const finde = dias.some(i=> [0,6].includes(bnF(i).getDay()) && por[i].length), cols = finde ? 7 : 5;
  const item = c=>{
    if(bnMio() && c.prof!==bnMio().prof) return `<div class="bn-cl ajena${c.cancelada?' can':''}" title="${escHtml(`${c.clase} · ${c.prof}${c.cancelada?' · cancelada':''}`)}"><span class="h">${bnHora(c.hora)}</span><span class="n">${escHtml(c.clase)}</span><span class="q"></span></div>`;
    const n = c.anot.length, lleno = n>=c.cupo && !c.cancelada;
    return `<button type="button" class="bn-cl${c.cancelada?' can':''}${lleno?' lleno':''}" style="--c:${bnColor(c.clase)}" data-cid="${escHtml(c.cid)}" title="${escHtml(`${c.clase} · ${c.prof} · ${n} de ${c.cupo}${c.cancelada?' · cancelada':''}`)}"><span class="h">${bnHora(c.hora)}</span><span class="n">${escHtml(c.clase)}</span><span class="q">${c.cancelada ? '' : `${n}/${c.cupo}`}</span></button>`; };
  let primero = dias[0]; const w = (bnF(primero).getDay()+6)%7; primero = bnMas(primero, w>=cols ? 7-w : -w);
  let celdas = ''; let sem = 0;
  for(let x=primero; x<=dias[ult-1]; x=bnMas(x,7)){ sem++; for(let k=0; k<cols; k++){ const i = bnMas(x,k), fuera = !i.startsWith(bnMes);
    celdas += `<div class="bn-dia${fuera?' fuera':''}${i===hoyISO()?' hoy':''}"><span class="ag-mes-num">${bnF(i).getDate()}</span>${fuera ? '' : por[i].filter(bnSeVe).map(item).join('')}</div>`; } }
  // celular: la semana del día elegido y las clases de ese día
  if(!bnDia.startsWith(bnMes)) bnDia = hoyISO().startsWith(bnMes) ? hoyISO() : dias[0];
  const lun = bnMas(bnDia, -((bnF(bnDia).getDay()+6)%7)), nd = finde ? 7 : 6;
  const tira = `<div class="bn-tira" style="--n:${nd}">${Array.from({length:nd}, (_,k)=>{ const i = bnMas(lun,k); return `<button type="button" data-dia="${i}" class="${i===bnDia?'on':''}${i===hoyISO()?' hoy':''}"><small>${BN_SEM[(k+1)%7].slice(0,3)}</small>${bnF(i).getDate()}</button>`; }).join('')}</div>
    <div class="bn-sem"><button type="button" data-sem="-7">‹ Semana</button><b>${bnLarga(bnDia)}</b><button type="button" data-sem="7">Semana ›</button></div>
    <div class="bn-lista">${bnClasesDe(bnDia).filter(bnSeVe).map(item).join('') || '<div class="empty-state">No hay clases este día.</div>'}</div>`;
  return `<div class="bn-scroll bn-pc"><div class="bn-mes" style="--cols:${cols};--sem:${sem}">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].slice(0,cols).map(d=> `<div class="ag-mes-cab">${d}</div>`).join('')}${celdas}</div></div><div class="bn-cel">${tira}</div>`;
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
    return `<h3 class="bn-tit">${BN_TIPOS[t]}</h3><div class="sheet-wrap bn-hoja"><table class="bn-tabla bn-hor"><thead><tr><th>${t==='clase'?'Clase':t==='oficio'?'Oficio':'Taller'}</th><th>Día</th><th>Horario</th><th>Profesor</th><th>Cupo</th><th></th></tr></thead><tbody>${l.map(h=> `<tr><td class="left"><i class="bn-pto" style="background:${bnColor(h.clase)}"></i>${escHtml(h.clase)}</td><td>${BN_SEM[h.dia]}</td><td>${bnHora(h.hora)} a ${bnHora(h.hasta)}</td><td><select data-hp="${h.i}" aria-label="Profesor">${[...new Set([...bnProfes(), h.prof])].map(p=> `<option ${p===h.prof?'selected':''}>${escHtml(p)}</option>`).join('')}</select></td><td><input type="number" min="1" max="60" data-hc="${h.i}" value="${h.cupo}" aria-label="Cupo"></td><td><button type="button" class="editbtn" data-hx="${h.i}" title="Dejar de dar este horario">✕</button></td></tr>`).join('') || `<tr><td colspan="6" class="empty-state">${t==='taller' ? 'No hay talleres fijos. Los de un solo día se cargan con “+ Clase”.' : 'No hay horarios cargados.'}</td></tr>`}</tbody></table></div>`; };
  return `<div class="bn-scroll bn-horw">${bloque('clase')}${bloque('oficio')}${bloque('taller')}</div>`;
}
const bnGuardarCfg = async c=>{ try{ await db.collection('bienestar').doc('_config').set(c, {merge:true}); }catch(e){ alert('No se pudo guardar: ' + e.message); } bnRender(); };
async function bnCambiarHorario(i, campo, v){
  const L = bnHorario().map(h=> ({...h})), h = L[i], hoy = hoyISO(); if(!h) return;
  if(campo==='cupo') h.cupo = v;
  else { // el profesor cambia de hoy en adelante; lo anterior queda como estaba
    if(h.desde >= hoy) h.prof = v; else { L.push({...h, prof:v, desde:hoy}); h.fin = bnMas(hoy, -1); } }
  const viejo = bnHorario()[i].prof;
  await bnGuardarCfg({horario:L});
  // las clases que ya tienen anotados de hoy en adelante pasan al profesor nuevo (salvo las que tenían un reemplazo)
  if(campo==='prof' && viejo!==v) try{
    const s = await db.collection('bienClases').where('fechaISO','>=',hoy).get(), b = db.batch(); let n = 0;
    s.docs.forEach(d=>{ const x = d.data(); if(x.prof===viejo && x.hora===h.hora && x.clase===h.clase && bnF(x.fechaISO).getDay()===h.dia){ b.update(d.ref, {prof:v}); b.set(bnRefL(d.id), bnLugar({...x, prof:v})); n++; } });
    if(n) await b.commit();
  }catch(e){ alert('El horario se cambió, pero no las clases que ya tenían anotados: ' + e.message); }
}

/* ---------- ventana: clase y alumno ---------- */
const bnOv = ()=> document.getElementById('overlayBn');
function bnAbrir(v){ bnV = v; bnPintarVentana(); bnOv().classList.add('show'); bnOv().scrollTop = 0; if(v.pac) bnCargarFicha(v.pac); }
function bnCerrar(){ bnV = null; bnOv().classList.remove('show'); }
function bnPintarVentana(deFondo){
  if(!bnV) return; const c = document.getElementById('bnVent');
  if(deFondo && c.contains(document.activeElement) && document.activeElement.matches('input,select')){ if(bnV.cid) bnPintarLista(); return; }   // no pisar lo que se escribe
  if(bnV.nueva) return;
  c.innerHTML = bnV.cid ? bnClaseHTML() : bnFichaHTML();
  if(bnV.cid) bnPintarLista();
  const inp = document.getElementById('bnPac');
  if(inp) attachAutocomplete(inp, ()=> pacienteRegistry, n=>{ bnV.al = n; bnV.prueba = false; bnPintarConf(); });
  bnPintarConf();
}
function bnClaseHTML(){
  const c = bnClaseCid(bnV.cid); if(!c) return '<div class="empty-state">Esta clase ya no está.</div>';
  if(bnMio()) return `<h2><i class="bn-pto" style="background:${bnColor(c.clase)}"></i>${escHtml(c.clase)}</h2><div class="modal-sub">${bnLarga(c.fechaISO)} · ${bnHora(c.hora)}${c.hasta ? ' a '+bnHora(c.hasta) : ''}</div>${c.cancelada ? '<div class="bn-av mal"><b>Clase cancelada.</b></div>' : ''}<div id="bnLista"></div><div class="modal-actions"><button type="button" class="btn" data-cerrar>Cerrar</button></div>`;
  return `<h2><i class="bn-pto" style="background:${bnColor(c.clase)}"></i>${escHtml(c.clase)}</h2><div class="modal-sub">${bnLarga(c.fechaISO)} · ${bnHora(c.hora)}${c.hasta ? ' a '+bnHora(c.hasta) : ''}</div>
  ${c.cancelada ? `<div class="bn-av mal"><b>Clase cancelada.</b> Los créditos de los anotados volvieron a sus packs. <button type="button" class="bn-lk" data-reac>Reactivar</button></div>` : ''}
  <div class="row2"><div class="field"><label>Profesor de este día</label><select id="bnProfDia">${[...new Set([...bnProfes(), c.prof])].filter(Boolean).map(p=> `<option ${p===c.prof?'selected':''}>${escHtml(p)}</option>`).join('')}</select></div><div class="field bn-cupo"><label>Cupo de este día</label><input type="number" id="bnCupoDia" min="1" max="60" value="${c.cupo}"></div></div>
  ${c.cancelada ? '' : `<div class="field"><label>Anotar alumno</label><div class="combo"><div class="ac-wrap" style="flex:1"><input type="text" id="bnPac" placeholder="Escribí el apellido…" autocomplete="off" data-ac-al-escribir value="${escHtml(bnV.al||'')}"></div><button type="button" class="addbtn" data-nuevopac title="Alumno nuevo">+</button></div></div><div id="bnConf"></div>`}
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
    ${bnV.nota===a.pac ? `<div class="bn-nota"><input type="text" id="bnNotaTxt" maxlength="150" value="${escHtml(a.nota||'')}" placeholder="Nota para el profesor"><button type="button" class="bn-lk" data-notaok="${k}">Guardar</button></div>` : a.nota ? `<button type="button" class="bn-nota" data-nota="${k}"><b>Nota:</b> ${escHtml(a.nota)}</button>` : `<button type="button" class="bn-lk bn-mas" data-nota="${k}">Agregar nota</button>`}</div>`; }).join('');
}
function bnPintarConf(){
  const el = document.getElementById('bnConf'); if(!el) return; const c = bnClaseCid(bnV.cid), n = bnV.al;
  if(!n || !c){ el.innerHTML = ''; return; }
  if(c.anot.some(a=> a.pac===n)){ el.innerHTML = `<div class="bn-av">${escHtml(n)} ya está en esta clase.</div>`; return; }
  const p = bnElegir(n, c.area, c.fechaISO), lleno = c.anot.length>=c.cupo ? `<div class="bn-rojo">El cupo está completo (${c.cupo}). Se puede anotar igual.</div>` : '';
  if(!p && !bnV.prueba){ el.innerHTML = `<div class="bn-av mal"><b>${escHtml(n)}</b> no tiene créditos de ${escHtml(c.area)} para el ${bnCorta(c.fechaISO)}.<div class="bn-acc"><button type="button" class="bn-lk fuerte" data-cargar>Cargar pack en Movimientos</button><button type="button" class="bn-lk" data-prueba>Es clase de prueba</button><button type="button" class="bn-lk" data-noconf>Cancelar</button></div></div>`; return; }
  const q = p ? bnQuedan(p) : 0, dn = BN_SEM[bnF(c.fechaISO).getDay()].toLowerCase(), pl = /s$/.test(dn) ? dn : dn+'s';
  el.innerHTML = `<div class="bn-av">${lleno}<b>${escHtml(n)}</b> · ${bnV.prueba ? 'clase de prueba (pasa sola a la planilla Clases de prueba)' : `${escHtml(p.n)}, quedan ${q}, vence ${bnCorta(p.vence)}`}
    ${!bnV.prueba && q>1 ? `<label class="bn-op"><input type="radio" name="bnRep" value="1" checked>Solo esta clase</label><label class="bn-op"><input type="radio" name="bnRep" value="${q}">Todos los ${pl} seguidos, hasta usar los ${q} créditos</label>` : ''}
    <div class="field"><label>Nota para el profesor <span class="opt">(opcional)</span></label><input type="text" id="bnNotaNueva" maxlength="150" autocomplete="off"></div>
    <div class="bn-acc"><button type="button" class="bn-lk fuerte" data-anotar>${lleno ? 'Anotar igual' : 'Anotar'}</button>${bnV.prueba ? '' : '<button type="button" class="bn-lk" data-prueba>Es clase de prueba</button>'}<button type="button" class="bn-lk" data-noconf>Cancelar</button></div></div>`;
}

/* ---------- acciones (en transacción: clase y pack siempre juntos) ---------- */
const bnRefC = cid=> db.collection('bienClases').doc(cid), bnRefP = id=> db.collection('bienPacks').doc(id);
const bnPacs = a=> [...new Set(a.map(x=> x.pac))];
const DEL = ()=> firebase.firestore.FieldValue.delete();
const bnHacer = async f=>{ if(bnHacer.oc) return; bnHacer.oc = true; try{ return await f(); }catch(e){ alert(e.code==='permission-denied' ? 'Falta publicar las reglas de Firebase de Bienestar.' : e.code==='unavailable' ? 'No hay conexión: probá de nuevo.' : e.message); }finally{ bnHacer.oc = false; } };
async function bnAnotarEn(c, reg, pkId){
  await db.runTransaction(async t=>{
    const rc = bnRefC(c.cid), sc = await t.get(rc), sp = pkId ? await t.get(bnRefP(pkId)) : null, d = sc.exists ? sc.data() : {}, anot = d.anot || [];
    if(d.cancelada) throw new Error('La clase está cancelada.');
    if(anot.some(a=> a.pac===reg.pac)) throw new Error('Ya está en esta clase.');
    if(pkId){ const p = sp.exists ? sp.data() : null; if(!p || bnQuedan(p)<1 || p.vence<c.fechaISO) throw new Error('Ese pack ya no tiene créditos para esta fecha.'); }
    const n = [...anot, reg];
    t.set(rc, {...bnBase(c), ...(c.suelta && c.prof ? {prof:c.prof} : {}), anot:n, pacs:bnPacs(n)}, {merge:true});
    if(pkId) t.update(bnRefP(pkId), {['usos.'+c.cid]: true});
  });
}
async function bnAnotar(){
  const c = bnClaseCid(bnV.cid), pac = bnV.al, prueba = bnV.prueba, nota = mayus((document.getElementById('bnNotaNueva').value||'').trim()), por = currentUser.nombre;
  if(!pacienteRegistry.includes(pac)){ alert('Elegí al alumno de la lista. Si es nuevo, cargalo con el “+”.'); return; }
  await bnHacer(async ()=>{
    if(prueba){
      const id = await bnPruebaEnPlanilla(c, pac, nota);
      await bnAnotarEn(c, {pac, prueba:true, pres:'', nota, cp:id, por});
      if(!(pac in bnAlu)) await db.collection('bienestar').doc('_alumnos').set({l:{[pac]:''}}, {merge:true});
    } else {
      const veces = Number((document.querySelector('[name=bnRep]:checked')||{}).value || 1), p = bnElegir(pac, c.area, c.fechaISO); let ok = 0, i = c.fechaISO;
      for(let v=0; ok<veces && i<=p.vence && v<60; v++, i=bnMas(i,7)){
        const cid = bnCid(i, c.hora, c.clase); let x = bnClaseCid(cid);
        if(!x || (v && i.slice(0,7)!==bnMes)){ const s = await bnRefC(cid).get(), h = bnHorario().find(h=> h.dia===bnF(i).getDay() && h.hora===c.hora && h.clase===c.clase && i>=h.desde && (!h.fin || i<=h.fin)); if(!h && !s.exists) continue; x = bnArmar(i, h, s.exists ? {cid, ...s.data()} : null); }
        if(x.cancelada || x.anot.some(a=> a.pac===pac)) continue;
        await bnAnotarEn(x, {pac, pk:p.id, pres:'', nota: ok ? '' : nota, por}, p.id); ok++;
      }
      if(veces>1) ummAviso(`${pac} quedó en ${ok} ${ok===1?'clase':'clases'}.` + (ok<veces ? ` Le quedan ${veces-ok} sin fecha: el pack vence el ${bnCorta(p.vence)}.` : ''));
    }
    bnV = {cid:bnV.cid}; document.activeElement.blur(); bnPintarVentana();
  });
}
// Planilla Clases de prueba: si ya estaba cargada ese día, se usa esa
async function bnPruebaEnPlanilla(c, alumno, notas){
  const s = await db.collection('clasesPrueba').where('fechaISO','==',c.fechaISO).where('alumno','==',alumno).get();
  if(!s.empty) return s.docs[0].id;
  const nom = CP_CLASES.find(x=> mayus(c.clase).startsWith(mayus(x))) || c.clase;
  const r = await db.collection('clasesPrueba').add({fechaISO:c.fechaISO, clase:nom, hora:bnHora(c.hora), alumno, vino:false, msjProf:false, compro:false, pack:'', msjPost:false, notas:notas.slice(0, CP_NOTAS_MAX), proxContacto:cpDiaSiguiente(c.fechaISO), creadoPor:currentUser.nombre, creadoEn:firebase.firestore.FieldValue.serverTimestamp()});
  return r.id;
}
const bnCambiarAnot = (pac, f)=> bnHacer(async ()=>{
  const c = bnClaseCid(bnV.cid); let reg;
  await db.runTransaction(async t=>{ const s = await t.get(bnRefC(c.cid)), anot = (s.data().anot||[]).map(a=> a.pac===pac ? (reg = f({...a})) : a); t.update(bnRefC(c.cid), {anot}); });
  return reg;
});
async function bnSacar(pac){
  const c = bnClaseCid(bnV.cid), a = c.anot.find(x=> x.pac===pac); if(!a) return;
  if(!await ummConfirm(`¿Sacar a ${pac} de esta clase?${a.pk ? ' El crédito vuelve a su pack.' : ''}`)) return;
  await bnHacer(async ()=>{
    await db.runTransaction(async t=>{ const s = await t.get(bnRefC(c.cid)), sp = a.pk ? await t.get(bnRefP(a.pk)) : null, anot = (s.data().anot||[]).filter(x=> x.pac!==pac); t.update(bnRefC(c.cid), {anot, pacs:bnPacs(anot)}); if(sp && sp.exists) t.update(bnRefP(a.pk), {['usos.'+c.cid]: DEL()}); });
    if(a.cp && await ummConfirm('También está en la planilla Clases de prueba. ¿La saco de ahí?')) await borrarConCopia('clasesPrueba', a.cp);
  });
}
async function bnCancelar(cancelar){
  const c = bnClaseCid(bnV.cid);
  if(cancelar && !await ummConfirm(`¿Cancelar ${c.clase} del ${bnLarga(c.fechaISO).toLowerCase()}?${c.anot.length ? ' Los créditos de los anotados vuelven a sus packs.' : ''}`)) return;
  await bnHacer(()=> db.runTransaction(async t=>{
    const s = await t.get(bnRefC(c.cid)), anot = s.exists ? (s.data().anot||[]) : [], sin = [], ps = [];
    for(const a of anot) if(a.pk) ps.push([a, await t.get(bnRefP(a.pk))]);
    ps.forEach(([a, sp])=>{ if(!sp.exists) return; if(cancelar) t.update(bnRefP(a.pk), {['usos.'+c.cid]: DEL()}); else if(bnQuedan(sp.data())>0) t.update(bnRefP(a.pk), {['usos.'+c.cid]: true}); else sin.push(a.pac); });
    if(sin.length) throw new Error(`No se puede reactivar: ${sin.join(' · ')} ya usó ese crédito en otra clase.`);
    t.set(bnRefC(c.cid), {...bnBase(c), cancelada:cancelar}, {merge:true});
    t.set(bnRefL(c.cid), bnLugar({...c, cancelada:cancelar}));
  }));
}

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
function bnNuevaClase(){
  bnV = {nueva:true};
  document.getElementById('bnVent').innerHTML = `<h2>Nueva clase, oficio o taller</h2><div class="modal-sub"></div>
    <div class="field"><label>Nombre</label><input type="text" id="bnN" autocomplete="off" placeholder="Ej: INMERSION AL ASHTANGA"></div>
    <div class="row2"><div class="field"><label>Con qué pack se usa</label><select id="bnNA">${Object.keys(BN_AREAS).map(a=> `<option>${a}</option>`).join('')}</select></div><div class="field"><label>Profesor</label><div class="ac-wrap"><input type="text" id="bnNP" autocomplete="off" placeholder="Escribí para buscar…"></div></div></div>
    <div class="row2"><div class="field"><label>Fecha</label><input type="date" id="bnNF" value="${bnDia>=hoyISO()?bnDia:hoyISO()}"></div><div class="field"><label>Se repite</label><select id="bnNR"><option value="">Solo ese día</option><option value="s">Todas las semanas</option></select></div></div>
    <div class="row2"><div class="field"><label>Desde</label><input type="text" id="bnNH" placeholder="18:30" autocomplete="off"></div><div class="field"><label>Hasta</label><input type="text" id="bnNT" placeholder="20:00" autocomplete="off"></div><div class="field"><label>Cupo</label><input type="number" id="bnNC" min="1" max="60" value="12"></div></div>
    <div class="modal-actions"><button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn btn-primary" data-crear>Crear</button></div>`;
  attachAutocomplete(document.getElementById('bnNP'), ()=> [...new Set([...bnProfes(), ...profesionalesFullList.map(p=> p.nombre)])].filter(Boolean).sort());
  bnOv().classList.add('show');
}
async function bnCrearClase(){
  const v = id=> document.getElementById(id).value.trim(), hr = x=>{ const m = x.match(/^(\d{1,2})[:.]?(\d{2})?$/); return m && +m[1]<24 && +(m[2]||0)<60 ? m[1].padStart(2,'0')+':'+(m[2]||'00') : ''; };
  const clase = mayus(v('bnN')), area = v('bnNA'), prof = mayus(v('bnNP')), f = v('bnNF'), hora = hr(v('bnNH')), hasta = hr(v('bnNT')), cupo = Math.max(1, Math.floor(+v('bnNC'))||12);
  if(!clase || !prof || !f || !hora || !hasta){ alert('Completá nombre, profesor, fecha y horario (ej. 18:30).'); return; }
  if(hasta<=hora){ alert('El horario de fin tiene que ser posterior al de inicio.'); return; }
  if(bnClasesDe(f).some(c=> c.cid===bnCid(f, hora, clase))){ alert('Esa clase ya está en ese día y horario.'); return; }
  await bnHacer(async ()=>{
    if(v('bnNR')==='s') await db.collection('bienestar').doc('_config').set({horario:[...bnHorario().map(h=> ({...h})), {dia:bnF(f).getDay(), hora, hasta, clase, prof, area, cupo, desde:f, fin:''}]}, {merge:true});
    else { const b = db.batch(), cid = bnCid(f, hora, clase); b.set(bnRefC(cid), {fechaISO:f, hora, hasta, clase, area, prof, cupo, cancelada:false, suelta:true, anot:[], pacs:[]}); b.set(bnRefL(cid), bnLugar({fechaISO:f, hora, hasta, clase, area, prof, suelta:true})); await b.commit(); }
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
  const mover = n=>{ const [y,m] = bnMes.split('-').map(Number); bnMes = bnISO(new Date(y, m-1+n, 1)).slice(0,7); bnRender(); };
  $('bnPrev').onclick = ()=> mover(-1); $('bnNext').onclick = ()=> mover(1);
  $('bnHoy').onclick = ()=>{ bnDia = hoyISO(); bnMes = bnDia.slice(0,7); bnRender(); };
  $('bnNueva').onclick = bnNuevaClase;
  const cont = $('bnCont');
  cont.addEventListener('click', async e=>{
    const b = e.target.closest('button, tr[data-pac]'); if(!b) return; const d = b.dataset;
    if(d.cid) bnAbrir({cid:d.cid});
    else if(d.dia){ bnDia = d.dia; bnMes = d.dia.slice(0,7); bnRender(); }
    else if(d.sem){ bnDia = bnMas(bnDia, +d.sem); bnMes = bnDia.slice(0,7); bnRender(); }
    else if('momo' in d) bnImpAbrir();
    else if('todos' in d){ bnFiltro = 'todos'; $('bnFiltro').value = 'todos'; bnFilasAlumnos(); }
    else if(d.pac) bnAbrir({pac:d.pac});
    else if(d.hx){ const h = bnHorario()[+d.hx]; if(await ummConfirm(`¿Dejar de dar ${h.clase} los ${BN_SEM[h.dia].toLowerCase()} a las ${bnHora(h.hora)}? Desde hoy no aparece más; lo anterior queda.`)){ const L = bnHorario().map(x=> ({...x})); L[+d.hx].fin = bnMas(hoyISO(), -1); bnGuardarCfg({horario:L}); } }
  });
  cont.addEventListener('input', e=>{ if(e.target.id==='bnBuscar'){ bnQ = e.target.value; bnFilasAlumnos(); } });
  cont.addEventListener('change', e=>{ const t = e.target, d = t.dataset;
    if(t.id==='bnFiltro'){ bnFiltro = t.value; bnFilasAlumnos(); }
    else if(d.hp){ t.blur(); bnCambiarHorario(+d.hp, 'prof', t.value); }
    else if(d.hc){ const n = Math.floor(+t.value); t.blur(); if(n>0) bnCambiarHorario(+d.hc, 'cupo', n); else bnRender(); } });
  $('bnX').onclick = bnCerrar;
  const w = $('bnVent');
  w.addEventListener('click', async e=>{
    const b = e.target.closest('button, [data-pacficha]'); if(!b) return; const d = b.dataset;
    if('cerrar' in d) bnCerrar();
    else if('crear' in d) bnCrearClase();
    else if('nuevopac' in d){ const cid = bnV.cid, esc = $('bnPac').value.trim(); window.pfAlCrear = n=> bnAbrir({cid, al:n}); abrirFichaPaciente(null); const [ap, ...no] = esc.split(','); $('pfApellido').value = (ap||'').trim(); if(no.length) $('pfNombreIn').value = no.join(',').trim(); }
    else if('prueba' in d){ bnV.prueba = true; bnPintarConf(); }
    else if('noconf' in d){ bnV = {cid:bnV.cid}; $('bnPac').value = ''; bnPintarConf(); }
    else if('anotar' in d) bnAnotar();
    else if('cargar' in d){ const c = bnV.cid && bnClaseCid(bnV.cid); bnIrAMovimiento(bnV.al || bnV.pac, c ? c.area : ''); }
    else if(d.pres){ const r = await bnCambiarAnot(d.k, a=> ({...a, pres:a.pres===d.pres ? '' : d.pres})); if(r && r.cp) cpGuardar(r.cp, {vino:r.pres==='P'}); }
    else if(d.sacar) bnSacar(d.sacar);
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
  w.addEventListener('input', e=>{ if(e.target.id==='bnPac' && bnV && e.target.value!==bnV.al){ bnV.al = null; bnV.prueba = false; bnPintarConf(); } });
  w.addEventListener('change', e=>{ const t = e.target; if(!bnV || !bnV.cid) return; const c = bnClaseCid(bnV.cid);
    if(t.id==='bnProfDia'){ t.blur(); const nuevo = t.value; bnHacer(()=>{ const b = db.batch(); b.set(bnRefC(c.cid), {...bnBase(c), prof:nuevo}, {merge:true}); b.set(bnRefL(c.cid), bnLugar({...c, prof:nuevo})); return b.commit(); }); }
    if(t.id==='bnCupoDia'){ const n = Math.floor(+t.value); t.blur(); if(n>0) bnHacer(()=> bnRefC(c.cid).set({...bnBase(c), cupo:n}, {merge:true})); } });
  w.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.id==='bnNotaTxt'){ e.preventDefault(); w.querySelector('[data-notaok]').click(); } });
})();
