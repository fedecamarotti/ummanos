/* =====================================================================
   AGENDA (Fede y Pedro)
   - Agenda: semana L–V (PC, 10 columnas C1|C2) o un día (celular)
   - Ocupación: mapa de los bloques fijos de cada profesional (Semana 1–4)
   Regla de semana: cada día se cuenta por su ocurrencia en el mes
   (1er lunes = semana 1, ...). La 5ª ocurrencia repite la semana 1.
   Bloques:
   - ocupación por mes (agendaBloques/_planMeses y, hasta 2026, _plan): los bloques fijos de Semana 1–4
   - cambios de un día (agendaBloques con fechaISO): tipo 'agrega' o 'quita'
   ===================================================================== */
const AG_INI = 8, AG_FIN = 20;          // horario del centro
const AG_SLOT = 30;                     // minutos por fila
// cortes de los bloques (8, 12 y 16 hs): antes de cada uno hay una franja fina para el título del bloque,
// así los títulos no achican ni tapan los turnos
const AG_CORTES = [8*60, 12*60, 16*60];
const agBT = min=> AG_CORTES.filter(c=> c <= min).length;                 // franjas por encima de ese horario
const agBH = (a, b)=> AG_CORTES.filter(c=> c > a && c < b).length;       // franjas que cruza un turno
const agEsCorte = min=> AG_CORTES.includes(min);
const AG_DIAS = ['Lunes','Martes','Miércoles','Jueves','Viernes'];
const AG_DIAS_C = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const AG_MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

// Colores de la planilla de ocupación (por profesional / área del sistema)
const AG_ESTILOS = {
  'BASLINI, GABRIELA':   {c:'#E8B33A', bg:'#FFE4A1', fg:'#5a4a1a'},
  'BARBIERI, VICTORIA':  {c:'#A80F0F', bg:'#A80F0F', fg:'#fff'},
  'JORNADA':             {c:'#1E7044', bg:'#1E7044', fg:'#c8f27a'},
  'SUEROTERAPIA':        {c:'#FF6B00', bg:'#FF6B00', fg:'#fff'},
  'PARKS, BELEN':        {c:'#9B7BBE', bg:'#E3D3F0', fg:'#4a3560'},
  'RYNKIEWICZ, CECILIA': {c:'#E0336E', bg:'#E0336E', fg:'#fff'},
  'CAMPOS, LUCIA':       {c:'#F08A55', bg:'#FFC5A6', fg:'#6a3418'},
  'REAL, LUCIANA':       {c:'#9C7B4E', bg:'#9C7B4E', fg:'#fff'},
  'TORRES, FLORENCIA':   {c:'#B0177E', bg:'#B0177E', fg:'#fff'},
  'CALABRO, VIRNA':      {c:'#D98C8C', bg:'#F4CACA', fg:'#6a2c2c'},
  // licenciadas de C3 (15/12/2026)
  'BOTTO, LAURA':        {c:'#D4AE3C', bg:'#F6E4A8', fg:'#5a4a1a'},
  'CASTRO, CECILIA':     {c:'#6FA27B', bg:'#CFE6D4', fg:'#24452c'},
  'HERRERO, MARIELA':    {c:'#C9564C', bg:'#F3C6C1', fg:'#5e1f1a'},
};
const AG_PALETA = ['#3E7CB1','#5B8C5A','#8E6C8A','#C07A3A','#4F9D9D','#7A6FBE','#B2585A','#6B8E23','#2F6F8F','#A0522D'];
function agEstilo(b){
  if(b && b.col && AG_ESTILOS[b.col]) return AG_ESTILOS[b.col];
  const p = (b && b.p) || '';
  if(AG_ESTILOS[p]) return AG_ESTILOS[p];
  let h = 0; for(const ch of p) h = (h*31 + ch.charCodeAt(0)) >>> 0;
  const c = AG_PALETA[h % AG_PALETA.length];
  return {c, bg:c, fg:'#fff'};
}
// (29/12/2026) "bonificado" / "bon." es solo para Ocupación: en la agenda no se muestra
const agEsBonif = e=> /^bon(\.|ificad[oa]s?)?$/i.test(String(e||'').trim());
const agEtiqueta = (b, ocup)=> b.p + (b.e && (ocup || !agEsBonif(b.e)) ? ' · ' + b.e : '');

/* ---------- fechas ---------- */
function agHHMM(min){ return `${String(Math.floor(min/60)).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`; }
const agISO = d=> `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const agDeISO = s=>{ const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const agSumar = (d,n)=>{ const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const agLunes = d=>{ const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const w = (x.getDay()+6)%7; return agSumar(x, -w); };
function agSemanaDe(d){ const n = Math.ceil(d.getDate()/7); return n===5 ? 1 : n; }
const agMin = hhmm=>{ const [h,m] = String(hhmm||'0:0').split(':').map(Number); return h*60+(m||0); };
const agHora = min=> `${Math.floor(min/60)}:${String(min%60).padStart(2,'0')}`;
const agHoraTxt = hhmm=>{ const m = agMin(hhmm); return m%60 ? agHora(m) : String(m/60); };
const agEsc = t=> String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const agMismo = (a,b)=> a.c===b.c && a.p===b.p && a.d===b.d && a.h===b.h;
// bloque en un consultorio: "ambos" ocupa C1 y C2 (ej. sueroterapia)
const agEnCons = (b, c)=> b.c===c || b.c==='ambos';
// sueroterapia: el par C1/C2 con el mismo horario pasa a ser un solo bloque de los dos consultorios
function agUnirSueros(plan){
  const out = JSON.parse(JSON.stringify(plan||{}));
  Object.values(out).forEach(sem=> Object.keys(sem).forEach(w=>{
    const l = sem[w] || [];
    l.filter(b=> b.p===AG_SUE && b.c==='C1').forEach(b1=>{
      const i2 = l.findIndex(b2=> b2.p===AG_SUE && b2.c==='C2' && b2.d===b1.d && b2.h===b1.h && (b2.ini||'')===(b1.ini||'') && (b2.fin||'')===(b1.fin||''));
      if(i2>=0){ l.splice(i2,1); b1.c = 'ambos'; }
    });
  }));
  return out;
}
const AG_SALAS = ['C1','C2','C3','BL'];   // sueroterapia: dónde se aplica

// Plantilla por defecto (la planilla); se guarda en Firestore la primera vez que se cambia
const agB = (c,p,d,h,e,col)=> { const o = {c, p, d:agHHMM(d*60), h:agHHMM(h*60)}; if(e) o.e = e; if(col) o.col = col; return o; };
const AG_BAS = 'BASLINI, GABRIELA', AG_VIC = 'BARBIERI, VICTORIA', AG_SUE = 'SUEROTERAPIA', AG_TOR = 'TORRES, FLORENCIA', AG_REAL = 'REAL, LUCIANA', AG_CAL = 'CALABRO, VIRNA';
const agJor = (c,d,h)=> agB(c, AG_VIC, d, h, 'Jornada ttos', 'JORNADA');
function agPlanDefecto(){
  const mie1 = ()=> [agB('C1','PARKS, BELEN',8,12), agB('C1',AG_VIC,12,16), agB('C1','RYNKIEWICZ, CECILIA',16,20), agB('C2',AG_BAS,8,16), agB('C2','CAMPOS, LUCIA',16,20)];
  return {
    1:{1:[agB('C2',AG_BAS,12,20)],
       2:[agJor('C1',8,16), agB('C1',AG_SUE,16,20), agJor('C2',8,16), agB('C2',AG_SUE,16,20)],
       3:mie1(),
       4:[agB('C1',AG_VIC,8,20), agB('C2',AG_BAS,12,20)],
       5:[agJor('C1',8,20), agJor('C2',8,16), agB('C2',AG_REAL,16,20)]},
    2:{1:[agB('C2',AG_BAS,12,20)],
       2:[agB('C1',AG_SUE,8,12), agB('C1',AG_VIC,12,20,'bon.'), agB('C2',AG_SUE,8,12), agB('C2',AG_CAL,16,20)],
       3:[agB('C1',AG_VIC,8,16), agB('C1',AG_TOR,16,20), agB('C2',AG_BAS,8,16), agB('C2',AG_REAL,16,20)],
       4:[agB('C1',AG_VIC,8,20), agB('C2',AG_BAS,12,20)],
       5:[agB('C1',AG_TOR,12,20)]},
    3:{1:[agB('C1',AG_TOR,12,20), agB('C2',AG_BAS,12,20)],
       2:[agJor('C1',8,16), agB('C1',AG_SUE,16,20), agJor('C2',8,16), agB('C2',AG_SUE,16,20)],
       3:mie1(),
       4:[agB('C1',AG_BAS,8,12), agB('C1',AG_VIC,12,20), agB('C2',AG_BAS,8,20)],
       5:[agB('C1',AG_TOR,12,20), agB('C2',AG_REAL,16,20)]},
    4:{1:[agB('C1',AG_TOR,16,20), agB('C2',AG_BAS,8,20)],
       2:[agB('C1',AG_SUE,8,12), agB('C1',AG_VIC,12,20), agB('C2',AG_SUE,8,12), agB('C2',AG_CAL,16,20)],
       3:[agB('C1',AG_VIC,8,16), agB('C2',AG_BAS,8,16), agB('C2',AG_REAL,16,20)],
       4:[agB('C1',AG_VIC,8,20), agB('C2',AG_BAS,12,20)],
       5:[agB('C1',AG_TOR,12,20)]},
  };
}

/* ---------- estado ---------- */
// sábado y domingo abren directo en el lunes que viene
function agHoy(){ const d = new Date(); const w = d.getDay(); return w===6 ? agSumar(d,2) : w===0 ? agSumar(d,1) : d; }
let agFecha = agHoy();                  // día de referencia
let agSub = 'agenda';
/* Otros espacios (15/12/2026, por ahora solo los ve Fede): cada uno es un calendario de una sola columna por día.
   Los turnos van en agendaTurnos con consul = el espacio ('C3','CO','BL','SL'); el calendario principal (C1/C2) no los muestra.
   CO y SL son clases (sin paciente, se pueden repetir). BL y C3 comparten el espacio con sueroterapia (sala BL / C3). */
const AG_ESPACIOS = {
  C3: {libre:true, bloques:true, profs:['BARBIERI, EUGENIA','BOTTO, LAURA','CASTRO, CECILIA','HERRERO, MARIELA']},   // Virna no usa C3 (22/12/2026)
  CO: {clase:true, profs:['ALFARERÍA (EUGENIA)','ENCUADERNACIÓN (MARIANA)','PUNTILLISMO (ALMA)']},
  BL: {bloques:true, profs:['BARBIERI, EUGENIA','BOTTO, LAURA','CALABRÓ, VIRNA','CASTRO, CECILIA','HERRERO, MARIELA','VINUESA, FLORENCIA']},   // BL también tiene bloques (21/12/2026): los profesionales agendan solo dentro de su bloque
  SL: {clase:true, profs:['ASHTANGA MYSORE (EUGE)','ASHTANGA VINYASA (EUGE)','ASHTANGA VINYASA (PEDRO)','HATHA YOGA (ANA)','HATHA YOGA (PEDRO)','MEDITACIÓN (MARIE)','TAI CHI (MAXI)','YOGA SUAVE (LALA)','YOGA SUAVE (PAU)']},
};
let agEsp = '';                          // '' = calendario principal (C1/C2); si no, el espacio que se ve
// BL se ve de lunes a domingo (26/12/2026: los grupos de estudio son los sábados); los demás, de lunes a viernes
const agConFinde = ()=> agEsp==='BL';
const agHoyV = ()=>{ const d = new Date(); return agConFinde() ? new Date(d.getFullYear(), d.getMonth(), d.getDate()) : agHoy(); };
/* Clases de BIENESTAR que se dan en BL (26/12/2026): están en agendaTurnos como bloqueo, id 'bn_'+cid (las escribe bnEspejo en bienestar.js).
   Acá solo se ven y ocupan el lugar: no se editan, no se mueven y nadie puede agendar encima (tampoco Fede, Pedro ni recepción). */
const agEsDeBienestar = t=> String((t && t.id) || '').startsWith('bn_');
const agEsClase = ()=> !!(agEsp && AG_ESPACIOS[agEsp].clase);
// C3 (psicólogas): paciente escrito libre (no hace falta que esté en la lista), sin estado, tratamiento, "paciente es" ni WhatsApp; se puede repetir
// En BL también, cuando el turno es de una licenciada (22/12/2026)
const AG_LICENCIADAS = ['BARBIERI, EUGENIA','BOTTO, LAURA','CASTRO, CECILIA','HERRERO, MARIELA'];
const agEsLicenciada = p=> AG_LICENCIADAS.some(x=> agSinAc(x)===agSinAc(p||''));
const agEsLibre = ()=> !!(agEsp && (AG_ESPACIOS[agEsp].libre || (agEsp==='BL' && agEsLicenciada(document.getElementById('agtProf').value))));
// C3 también tiene bloques (15/12/2026): las licenciadas suelen usar siempre los mismos horarios. Se guardan como los del principal, con c:'C3'
const agConBloques = ()=> !agEsp || !!AG_ESPACIOS[agEsp].bloques;
const agEsBloqueDeEsp = b=> !!AG_ESPACIOS[b.c];
const agSinAc = v=> normBusqueda(v).replace(/[^a-z0-9]/g,'');
// nombres del espacio: si el profesional ya está cargado en el sistema se usa como está (mismo color)
function agProfsEsp(esp=agEsp){
  const sis = (typeof todosLosNombresDeProfesionales==='function') ? todosLosNombresDeProfesionales() : [];
  return AG_ESPACIOS[esp].profs.map(n=> sis.find(x=> agSinAc(x)===agSinAc(n)) || n);
}
// calendario: 'semana' | 'dia' | 'mes' — al abrir el sistema arranca en SEMANA (pedido de Fede 22/12/2026); en el celular siempre se ve de a un día
let agVista = window.matchMedia('(max-width: 760px)').matches ? 'dia' : 'semana';
let agTurnos = [];
let agSeries = [];                      // bloqueos que se repiten (recurrente:true)
let agUnsubSeries = null;
/* Mapa de Ocupación, solo de referencia. Es por mes (28/12/2026): agendaBloques/_planMeses = {meses:{'2027-01': semanas}}; cada mes usa la última
   versión cargada hasta ese mes, y si no hay ninguna, _plan (lo que había hasta diciembre 2026, ya no se modifica).
   Un cambio vale desde el mes que se está viendo en adelante; los anteriores quedan como estaban. */
let agPlan = agPlanDefecto(), agPlanMeses = {};
const agYM = (d = agFecha)=> agISO(d).slice(0,7);
const agMesTxt = ym=> `${AG_MESES[Number(ym.slice(5))-1]} ${ym.slice(0,4)}`;
const agPlanDe = (ym, meses = agPlanMeses)=>{ const k = Object.keys(meses).filter(x=> x<=ym).sort().pop(); return k ? meses[k] : agPlan; };
let agCal = agUnirSueros(agPlanDefecto());           // plantilla del Calendario (agendaBloques/_calendario): independiente del mapa
let agUnsubCal = null;
let agCambios = [];                     // bloques de un día (semana visible)
let agUnsub = null, agUnsubB = null, agUnsubPlan = null, agRango = '';
let agEditId = null;
let agOcultos = new Set((()=>{ try{ return JSON.parse(localStorage.getItem('agOcultos')||'[]'); }catch(_){ return []; } })());
const agMovil = ()=> window.matchMedia('(max-width: 760px)').matches;
const agVisible = p=> agPermitido(p) && (!p || !agOcultos.has(p));
/* ---- Profesionales (21/12/2026): cada uno ve solo los calendarios y agendas habilitados en usuarios/{uid}.agenda:
   {prof:'CASTRO, CECILIA', cal:['principal','C3','CO','BL','SL'], ver:{principal:[nombres] | 'todos', C3:'todos', …}, agenda:['C3']}
   Nadie edita bloques; solo quien tiene 'C3' en agenda da y cambia SUS turnos en C3. Al tocar un turno se ve el detalle y la ficha (solo lectura). */
const agCfg = ()=> (typeof conAgenda==='function' && conAgenda() && currentUser.agenda) || null;
function agPermisos(){
  const c = agCfg(); if(!c) return null;
  const v = (c.ver||{})[agEsp || 'principal'];
  if(v==='todos') return null;
  return new Set((Array.isArray(v) ? v : []).map(x=> agSinAc(x)));
}
function agPermitido(p){ const s = agPermisos(); return !s || !p || s.has(agSinAc(p)); }
function agCalPermitido(k){ const c = agCfg(); return !c || (c.cal||[]).includes(k); }
/* Desde el 21/12/2026 TODOS los profesionales dan y cambian SUS turnos (y bloqueos) en C1/C2, C3 y BL, pero solo dentro de sus bloques
   (Florencia Torres también en las jornadas: agenda.jornadas). Bloques no tocan. CO y SL: solo ver. Fuera del bloque → hablar con recepción */
const AG_ESP_AGENDAN = ['principal','C3','BL'];
// licenciadas: agendan en C3 y BL sin bloques fijos, donde esté libre (22/12/2026)
const agSinBloques = ()=> !!agCfg() && agEsLicenciada(agCfg().prof);
// agenda.soloVer (Sabrina): ve la agenda de sueroterapia pero no da turnos
function agPuedeAgendar(){ const c = agCfg(); if(!c) return true; if(c.soloVer) return false; const k = agEsp || 'principal'; return AG_ESP_AGENDAN.includes(k) && agCalPermitido(k); }
function agPuedeEditarTurno(t){
  if(agEsDeBienestar(t)) return false;
  const c = agCfg(); if(!c) return true;
  if(!agPuedeAgendar()) return false;
  return !t || (!t._auto && agSinAc(t.prof)===agSinAc(c.prof));
}
// nombre del profesional como está en la lista del calendario que se ve (o en el sistema)
function agProfPropio(){
  const c = agCfg(); if(!c) return '';
  const lista = agEsp ? agProfsEsp() : (typeof todosLosNombresDeProfesionales==='function' ? todosLosNombresDeProfesionales() : []);
  return lista.find(n=> agSinAc(n)===agSinAc(c.prof)) || c.prof;
}
// bloques donde el profesional puede agendar ese día y consultorio: los suyos (y las jornadas si tiene agenda.jornadas)
const agBloqueEsMio = b=>{ const c = agCfg(); return !c || agSinAc(b.p)===agSinAc(c.prof) || !!(c.jornadas && agEsJornada(b)); };
// bloques y turnos de profesionales que no tiene habilitados: se ven en gris, solo con el nombre (22/12/2026)
const agBloqueAjeno = b=> !!agCfg() && !agPermitido(b.p);
const agTurnoVisible = t=> t.prof ? agPermitido(t.prof) : (agEsBloqueo(t) || agBloquesDe(agDeISO(t.fechaISO)).some(b=> agLugaresBloque(b).includes(t.consul) && agBloqueEsMio(b) && agMin(t.desde) >= agMin(b.d) && agMin(t.desde) < agMin(b.h)));
function agBloquesPropios(fechaISO, consul, cambios = agCambios){
  const c = agCfg(); if(!c) return [];
  return agBloquesDe(agDeISO(fechaISO), cambios).filter(b=> (AG_ESPACIOS[consul] ? b.c===consul : (!agEsBloqueDeEsp(b) && agEnCons(b, consul)))
    && agBloqueEsMio(b));
}
// ¿el horario entero cae dentro de sus bloques? (pueden ser dos bloques seguidos suyos)
function agDentroDeBloque(fechaISO, consul, desde, hasta, cambios = agCambios){
  if(!agCfg() || agSinBloques()) return true;
  const cs = consul==='ambos' ? ['C1','C2'] : [consul];
  return cs.every(cc=>{
    const bs = agBloquesPropios(fechaISO, cc, cambios);
    for(let m = agMin(desde); m < agMin(hasta); m += 5) if(!bs.some(b=> m >= agMin(b.d) && m < agMin(b.h))) return false;
    return true;
  });
}
const AG_MSG_FUERA = 'Este turno se encuentra fuera de su bloque de horas, para poder continuar por favor comunicarse con recepción.';
function agIniciarProf(){
  const c = agCfg() || {};
  const cals = c.cal || [];
  agSub = 'agenda'; agEsp = cals.includes('principal') || !cals.length ? '' : cals[0];
  agOcultos = new Set();   // el ojito arranca mostrando todo lo que tiene habilitado
}

// bloques fijos del calendario: ini / fin = desde y hasta qué día valen (vacío = siempre). Un cambio vale desde la fecha elegida; lo anterior queda como estaba (28/12/2026)
const agVigente = (b, iso)=> !(b.ini && iso < b.ini) && !(b.fin && iso > b.fin);
function agCambiarFijo(cal, s, w, orig, nuevo, F){
  const sem = cal[s] = cal[s] || {}, l = sem[w] = sem[w] || []; let puesto = false;
  if(orig) [...l].forEach(x=>{
    if(!agMismo(x, orig) || (x.fin && x.fin < F)) return;
    const ini = x.ini && x.ini > F ? x.ini : F, fin = x.fin;
    if(x.ini && x.ini >= F) l.splice(l.indexOf(x), 1); else x.fin = agISO(agSumar(agDeISO(F), -1));
    if(nuevo){ l.push({...agLimpio(nuevo), ini, ...(fin ? {fin} : {})}); puesto = true; }
  });
  if(nuevo && !puesto && !l.some(x=> agMismo(x, nuevo) && (x.e||'')===(nuevo.e||'') && !x.fin && !(x.ini && x.ini > F))) l.push({...agLimpio(nuevo), ini:F});
}
function agBloquesDe(d, cambios = agCambios){
  const w = d.getDay();   // sábado y domingo: solo hay si se cargó un bloque (BL)
  const iso = agISO(d), sem = agSemanaDe(d);
  const delDia = cambios.filter(x=> x.fechaISO===iso && x.estado!=='anulado');
  const quitas = delDia.filter(x=> x.tipo==='quita');
  const base = ((agCal[sem]||{})[w] || []).map((b,i)=> ({...b, _src:'cal', _sem:sem, _w:w, _i:i}))
    .filter(b=> agVigente(b, iso) && !quitas.some(q=> agMismo(q,b)));
  const agrega = delDia.filter(x=> x.tipo==='agrega').map(x=> ({c:x.c, p:x.p, d:x.d, h:x.h, e:x.e||'', col:x.col||'', _src:'dia', _id:x.id}));
  return [...base, ...agrega];
}
function agDiasVisibles(){
  if(agMovil() || agVista==='dia') return [new Date(agFecha.getFullYear(), agFecha.getMonth(), agFecha.getDate())];
  const l = agLunes(agFecha); return (agConFinde() ? [0,1,2,3,4,5,6] : [0,1,2,3,4]).map(i=> agSumar(l,i));
}
function agTodasLasAgendas(){
  if(agEsp) return agProfsEsp().filter(agPermitido);
  const s = new Set();
  [agPlanDe(agYM()), agCal].forEach(pl=> Object.values(pl).forEach(sem=> Object.values(sem).forEach(l=> (l||[]).forEach(b=>{ if(!agEsBloqueDeEsp(b)) s.add(b.p); }))));
  agCambios.forEach(x=> { if(x.tipo==='agrega' && x.estado!=='anulado' && !agEsBloqueDeEsp(x)) s.add(x.p); });
  return [...s].filter(agPermitido).sort((a,b)=> a.localeCompare(b));
}

/* ---- Privacidad entre profesionales (22/12/2026) ----
   agendaTurnos: el turno completo (paciente, tratamiento, nota). Cada profesional recibe SOLO los de los nombres de usuarios/{uid}.agenda.profs
     (los suyos y los que tiene habilitados); lo exigen las reglas de Firestore, por eso se piden de a un profesional.
   agendaLugares/{mismo id}: la ocupación, sin paciente (lugar, horario y profesional). La leen todos los que tienen agenda: con esto se
     dibuja el gris y se controla que no se pisen. TODA escritura de un turno tiene que escribir también su lugar (agLugarDe): si no, las reglas la rechazan. */
const agProfsVer = ()=>{ const c = agCfg() || {}; return c.profs || [...new Set(Object.values(c.ver||{}).filter(Array.isArray).flat())]; };
const agLugares = ()=> db.collection('agendaLugares');
function agLugarDe(t){
  const o = {fechaISO:t.fechaISO||'', consul:t.consul||'', desde:t.desde||'', hasta:t.hasta||'', prof:t.prof||'', sala:t.sala||'', tipo:t.tipo||'turno', estado:t.estado||'',
    recurrente:!!t.recurrente, repite:t.repite||'no', repiteHasta:t.repiteHasta||'', excepciones:t.excepciones||[]};
  if(o.tipo==='bloqueo' && !o.prof) o.detalle = t.detalle||'';   // bloqueo general (ej. FERIADO): no es de nadie, se puede leer
  return o;
}
let agLug = [], agLugSeries = [], agUnsubLug = null;
const agDocs = s=> s.docs.map(d=> ({id:d.id, ...d.data()}));
// escucha turnos: Fede, Pedro y recepción todos juntos; un profesional, una escucha por cada nombre que puede ver
function agOirTurnos(filtrar, alLlegar, donde){
  const col = db.collection('agendaTurnos'), mal = e=> console.error(donde, e);
  if(!agCfg()) return filtrar(col).onSnapshot(s=> alLlegar(agDocs(s)), mal);
  const partes = {};
  const cortes = agProfsVer().map(p=> filtrar(col.where('prof','==',p)).onSnapshot(s=>{ partes[p] = agDocs(s); alLlegar(Object.values(partes).flat()); }, mal));
  return ()=> cortes.forEach(f=> f());
}
function agSuscribir(){
  if(!agUnsubPlan){
    db.collection('agendaBloques').doc('_planMeses').onSnapshot(s=>{ agPlanMeses = (s.exists && s.data().meses) || {}; if(vistaActual==='agenda') agRender(); }, e=> console.error('agenda plan por mes', e));
    agUnsubPlan = db.collection('agendaBloques').doc('_plan').onSnapshot(s=>{
      if(s.exists && s.data().semanas) agPlan = s.data().semanas;
      if(vistaActual==='agenda') agRender();
    }, e=> console.error('agenda plan', e));
    agUnsubSeries = agOirTurnos(q=> q.where('recurrente','==',true), l=>{
      agSeries = l.filter(t=> t.estado!=='cancelado');
      if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
    }, 'agenda series');
    if(agCfg()) agLugares().where('recurrente','==',true).onSnapshot(s=>{
      agLugSeries = agDocs(s).filter(t=> t.estado!=='cancelado');
      if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
    }, e=> console.error('agenda lugares series', e));
    agUnsubCal = db.collection('agendaBloques').doc('_calendario').onSnapshot(s=>{
      if(s.exists && s.data().semanas) agCal = agUnirSueros(s.data().semanas);
      if(vistaActual==='agenda') agRender();
    }, e=> console.error('agenda calendario', e));
  }
  // (22/12/2026) para que moverse de semana sea instantáneo se escucha una ventana más amplia:
  // hace falta tener la semana (o las 6 del mes) más una semana antes y una después; si ya está, no se vuelve a pedir nada.
  // Cuando hay que pedir, se trae desde 4 semanas antes hasta 4 semanas después.
  const l = agVista==='mes' ? agLunes(new Date(agFecha.getFullYear(), agFecha.getMonth(), 1)) : agLunes(agFecha);
  const largo = agVista==='mes' ? 41 : 6;
  const necDesde = agISO(agSumar(l, -7)), necHasta = agISO(agSumar(l, largo + 7));
  if(agUnsub && agRango){ const [rd, rh] = agRango.split('|'); if(rd <= necDesde && rh >= necHasta) return; }
  const desde = agISO(agSumar(l, -28)), hasta = agISO(agSumar(l, largo + 28));
  const clave = desde+'|'+hasta;
  if(agUnsub){ agUnsub(); agUnsub = null; }
  if(agUnsubB){ agUnsubB(); agUnsubB = null; }
  if(agUnsubLug){ agUnsubLug(); agUnsubLug = null; }
  agRango = clave;
  agUnsub = agOirTurnos(q=> q.where('fechaISO','>=',desde).where('fechaISO','<=',hasta), l=>{
    agTurnos = l.filter(t=> t.estado!=='cancelado' && !t.recurrente);
    if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
  }, 'agenda');
  if(agCfg()) agUnsubLug = agLugares().where('fechaISO','>=',desde).where('fechaISO','<=',hasta).onSnapshot(s=>{
    agLug = agDocs(s).filter(t=> t.estado!=='cancelado' && !t.recurrente);
    if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
  }, e=> console.error('agenda lugares', e));
  agUnsubB = db.collection('agendaBloques').where('fechaISO','>=',desde).where('fechaISO','<=',hasta)
    .onSnapshot(s=>{
      agCambios = s.docs.map(d=> ({id:d.id, ...d.data()}));
      if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
    }, e=> console.error('agenda bloques', e));
}

function agRender(){ if(agSub==='agenda') agRenderCal(); else agRenderOcup(); agPintarOjo(); }
function agMostrar(){
  agSuscribir();
  document.querySelectorAll('#vistaAgenda [data-agsub]').forEach(b=>{
    const _bn = b.dataset.agsub.slice(4);
    if(bnMio() && bnMio().esp.includes(_bn)){ b.classList.remove('col-hidden'); return; }   // SL / CO: salen de Bienestar
    if(agCfg()) b.classList.toggle('col-hidden', !agCalPermitido(b.dataset.agsub==='agenda' ? 'principal' : b.dataset.agsub.slice(4)));   // profesionales: solo sus calendarios
    else if(b.dataset.agsub.startsWith('esp-')) b.classList.toggle('col-hidden', !editaAgenda());   // C3 / CO / BL / SL: Fede, Pedro (y recepción cuando se active)
    b.classList.toggle('active', b.dataset.agsub===(agEsp ? 'esp-'+agEsp : agSub));
  });
  document.getElementById('agCal').classList.toggle('col-hidden', agSub!=='agenda');
  document.getElementById('agOcup').classList.toggle('col-hidden', agSub!=='ocup');
  // Ocupación queda siempre a la vista (a la izquierda de + Bloque); + Bloque solo en el calendario principal
  document.querySelector('#agAcciones .ag-tabs-bloque').classList.toggle('invisible', agSub!=='agenda' || !agConBloques());
  document.getElementById('agAcciones').classList.toggle('col-hidden', !!agCfg());   // profesionales: sin Ocupación ni + Bloque
  document.querySelector('#agAcciones .ag-tabs-ocup').classList.toggle('col-hidden', !esFedeOPedro());   // Ocupación: solo Fede y Pedro (recepción no)
  document.getElementById('agHoy').textContent = agSub==='agenda' ? 'Hoy' : 'Este mes';
  document.getElementById('agVistas').classList.toggle('col-hidden', agSub!=='agenda');
  document.querySelectorAll('#agVistas [data-v]').forEach(b=> b.classList.toggle('active', b.dataset.v===agVista));
  document.getElementById('agHoy').classList.toggle('active', agSub==='agenda' && agVista==='dia' && agISO(agFecha)===agISO(agHoyV()));
  agRender();
}

function agPeriodoTxt(){
  return agTxtPeriodo(agFecha, agSub==='ocup' ? 'mes' : agVista, agConFinde());
}
// texto de la fecha de arriba: el mismo para la Agenda y para Bienestar
function agTxtPeriodo(d, vista, finde){
  if(vista==='mes'){ const m = AG_MESES[d.getMonth()]; return `${m[0].toUpperCase()+m.slice(1)} ${d.getFullYear()}`; }
  if(agMovil() || vista==='dia'){
    const dn = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][d.getDay()];
    return agMovil() ? `${AG_DIAS_C[(d.getDay()+6)%7]} ${d.getDate()} de ${AG_MESES[d.getMonth()]}` : `${dn} ${d.getDate()} de ${AG_MESES[d.getMonth()]} ${d.getFullYear()}`;
  }
  const l = agLunes(d), v = agSumar(l, finde ? 6 : 4);
  return l.getMonth()===v.getMonth()
    ? `${l.getDate()} – ${v.getDate()} de ${AG_MESES[v.getMonth()]} ${v.getFullYear()}`
    : `${l.getDate()} ${AG_MESES[l.getMonth()].slice(0,3)} – ${v.getDate()} ${AG_MESES[v.getMonth()].slice(0,3)} ${v.getFullYear()}`;
}
/* piezas de la grilla que también usa el calendario de Bienestar, para que los dos se vean igual */
const agTiraDias = (d, sel, finde)=>{ const l = agLunes(d), hoy = agISO(new Date());   // celular: los días de la semana, arriba
  return `<div class="ag-diatabs">${(finde ? [0,1,2,3,4,5,6] : [0,1,2,3,4,5]).map(i=>{ const x = agSumar(l,i), iso = agISO(x);
    return `<button type="button" class="ag-diatab${iso===sel?' on':''}${iso===hoy?' hoy':''}" data-f="${iso}"><span>${AG_DIAS_C[i]}</span><b>${x.getDate()}</b></button>`; }).join('')}</div>`; };
function agFondo(ini = AG_INI, fin = AG_FIN){   // columna de horas y renglones
  let horas = ''; const filas = (fin-ini)*60/AG_SLOT;
  for(let i=0;i<filas;i++){ const m = ini*60 + i*AG_SLOT; if(agEsCorte(m)) horas += `<div class="ag-hora-banda"></div>`; horas += `<div class="ag-hora${m%60?' media':''}">${m%60 ? '' : agHora(m)}</div>`; }
  const cortes = [ini*60, ...AG_CORTES.filter(c=> c > ini*60 && c < fin*60)];
  const tramos = cortes.map((c, i)=> [c, cortes[i+1] || fin*60]).map(([a, b], i)=>
    `<div class="ag-banda" style="--t:${(a-ini*60)/AG_SLOT};--bt:${i}"></div><div class="ag-tramo" style="--t:${(a-ini*60)/AG_SLOT};--bt:${i+1};--h:${(b-a)/AG_SLOT}"></div>`).join('');
  return {horas, tramos, filas};
}
function agAltoFilas(cont, filas){   // las filas se estiran para que entre todo el día sin scroll
  const grid = cont.querySelector('.ag-grid');
  const cab = grid.querySelector('.ag-horas').getBoundingClientRect().top - cont.getBoundingClientRect().top + cont.scrollTop; const bandV = parseFloat(getComputedStyle(grid).getPropertyValue('--band')), band = isNaN(bandV) ? 14 : bandV;
  const hf = Math.max(16, Math.min(agMovil() ? 30 : 999, Math.floor((cont.clientHeight - cab - 2 - band*AG_CORTES.length)/filas))); /* mínimo 16 (15/12/2026): de 8 a 20 entra sin scrollear */ const dpr = window.devicePixelRatio || 1, hfP = Math.floor(hf*dpr)/dpr; /* alto justo en píxeles de pantalla: así todas las líneas se ven iguales (con zoom 125% las de 9 y 11 salían más gruesas) */
  grid.style.setProperty('--hf', hfP+'px'); grid.style.setProperty('--lp', (1/dpr)+'px');
}
// celular: pasar de día (o de mes) con el dedo
function agDeslizar(el, activo, mover){
  let x0 = null, y0 = null;
  el.addEventListener('touchstart', e=>{ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, {passive:true});
  el.addEventListener('touchend', e=>{
    if(x0===null || !agMovil() || !activo()) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if(Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)*1.5) mover(dx < 0 ? 1 : -1);
  }, {passive:true});
}

/* ---------- ver / ocultar agendas (ojito) ---------- */
function agPintarOjo(){
  const n = agTodasLasAgendas().filter(p=> agOcultos.has(p)).length;
  const b = document.getElementById('agOjo');
  b.classList.toggle('con-ocultos', n>0);
  b.title = n ? `${n} agenda${n>1?'s':''} oculta${n>1?'s':''}` : 'Elegir qué agendas ver';
}
function agGuardarOcultos(){ try{ localStorage.setItem('agOcultos', JSON.stringify([...agOcultos])); }catch(_){} agRender(); agListaOjo(); }
function agListaOjo(){
  const pop = document.getElementById('agOjoPop');
  const lista = agTodasLasAgendas();
  pop.innerHTML = `<div class="ag-ojo-acc"><button type="button" data-todo="ver">Ver todas</button><button type="button" data-todo="ocultar">Ocultar todas</button></div>
    ${lista.map(p=>{ const E = agEstilo({p}); return `<label class="ag-ojo-it"><input type="checkbox" value="${agEsc(p)}"${agOcultos.has(p)?'':' checked'}><i style="background:${E.bg};border-color:${E.c}"></i><span>${agEsc(p)}</span></label>`; }).join('')}`;
  pop.querySelectorAll('[data-todo]').forEach(b=> b.onclick = ()=>{ if(b.dataset.todo==='ver') agOcultos.clear(); else lista.forEach(p=> agOcultos.add(p)); agGuardarOcultos(); });
  pop.querySelectorAll('input[type=checkbox]').forEach(ch=> ch.onchange = ()=>{ if(ch.checked) agOcultos.delete(ch.value); else agOcultos.add(ch.value); agGuardarOcultos(); });
}

/* ---------- calendario ---------- */
function agColor(t){
  const b = agBloquesDe(agDeISO(t.fechaISO)).find(b=> (agEnCons(b, t.consul) || (t.consul==='ambos')) && agMin(t.desde) >= agMin(b.d) && agMin(t.desde) < agMin(b.h));
  // el turno siempre va con el color de SU profesional, aunque el bloque tenga otro color (ej. JORNADA TTOS verde: Victoria rosa, Florencia el suyo)
  if(t.prof) return agEstilo({p:t.prof}).c;
  return b ? agEstilo(b).c : '#b69a62';
}
function agLanes(lista){
  // turnos que se pisan van lado a lado
  lista.sort((a,b)=> agMin(a.desde)-agMin(b.desde) || agMin(b.hasta)-agMin(a.hasta));
  let grupo = [], finGrupo = -1;
  const cerrar = ()=>{ const n = Math.max(...grupo.map(t=> t._lane))+1; grupo.forEach(t=> t._n = n); grupo = []; };
  lista.forEach(t=>{
    const a = agMin(t.desde), b = agMin(t.hasta);
    if(grupo.length && a >= finGrupo) cerrar();
    const usadas = grupo.filter(g=> agMin(g.hasta) > a).map(g=> g._lane);
    let l = 0; while(usadas.includes(l)) l++;
    t._lane = l; grupo.push(t); finGrupo = Math.max(finGrupo, b);
  });
  if(grupo.length) cerrar();
  return lista;
}

// Los bloqueos van de fondo, a todo el ancho de la columna; los turnos se reparten entre ellos solos
// y quedan por encima (ej. Gabriela bloquea su día y otra profesional usa ese horario)
function agLanesConBloqueos(lista){
  const bq = agLanes(lista.filter(t=> agEsBloqueo(t)));
  const tu = agLanes(lista.filter(t=> !agEsBloqueo(t)));
  return [...bq, ...tu];
}

// ¿la serie cae en ese día?
function agOcurre(t, iso){
  if(!t.recurrente) return t.fechaISO===iso;
  if(iso < t.fechaISO || (t.repiteHasta && iso > t.repiteHasta) || (t.excepciones||[]).includes(iso)) return false;
  const d = agDeISO(iso), d0 = agDeISO(t.fechaISO), w = d.getDay();
  if(t.repite==='diario') return w>=1 && w<=5;
  if(w !== d0.getDay()) return false;
  if(t.repite==='quincenal') return Math.round((d - d0)/864e5) % 14 === 0;
  if(t.repite==='mensual') return agSemanaDe(d) === agSemanaDe(d0);
  return true;   // semanal
}
// turnos + bloqueos (incluidas las repeticiones) de un día y consultorio
function agDelDia(iso, c){
  const enCons = t=> t.consul===c || t.consul==='ambos';
  return [...agTurnos.filter(t=> t.fechaISO===iso && enCons(t)),
    ...agSeries.filter(t=> enCons(t) && agOcurre(t, iso)).map(t=> ({...t, _ocurr: iso}))];
}
const agEsBloqueo = t=> t.tipo==='bloqueo';
const AG_SVG_OK = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="3.5" fill="currentColor"/><path d="M4.4 8.3l2.4 2.4 4.8-5.1" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const AG_VISITA = {
  primera:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="3.5" fill="#4f78b8"/><path d="M6.4 5.2L8.6 3.8V12.4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  control:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="3.5" fill="#4f78b8"/><path d="M11.8 6.6A4.1 4.1 0 0 0 4.4 6.2M4.2 9.4a4.1 4.1 0 0 0 7.4.4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M12.3 3.6v3.2H9.1M3.7 12.4V9.2h3.2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  derivado:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="3.5" fill="#4f78b8"/><path d="M3.6 8h8.2M8.6 4.8L11.8 8l-3.2 3.2" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
const agVisitas = t=> (Array.isArray(t.visitas) ? t.visitas : (t.visita ? [t.visita] : [])).filter(x=> AG_VISITA[x]);
function agIconos(t, color){
  if(agEsBloqueo(t)) return '';
  const ok = `<span class="ag-ic ag-ic-ok" style="color:${t.estado==='confirmado' ? color : '#cfc8b8'}" title="${t.estado==='confirmado'?'Confirmado':'A confirmar'}">${AG_SVG_OK}</span>`;
  const v = agVisitas(t).map(x=> `<span class="ag-ic ag-ic-v" title="${({primera:'Primera vez',control:'Control',derivado:'Derivado'})[x]}">${AG_VISITA[x]}</span>`).join('');
  return ok + v;
}
const agTxtTurno = t=> (t.paciente||'(sin nombre)') + (t.trat ? ' - ' + t.trat : '');
const AG_REPITE = {no:'No se repite', semanal:'Todas las semanas', quincenal:'Cada 2 semanas', mensual:'Una vez por mes (misma semana)', diario:'Todos los días (lun a vie)'};
let agPintados = [];
let agBloquesPintados = [];
// el texto del turno ocupa todo el ancho y las líneas que entren en su alto; lo que sobra termina en "…" (el título muestra todo)
function agAjustarTextos(cont){
  cont.querySelectorAll('.ag-turno .ag-t-pac').forEach(el=>{
    const tu = el.parentElement, cs = getComputedStyle(tu);
    const alto = tu.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 12;
    const ics = tu.querySelector('.ag-t-ics');
    const lineas = Math.max(1, Math.floor((alto - (tu.querySelector('.ag-t-h') ? lh : 0) - (ics ? ics.offsetHeight : 0) + 1) / lh));
    el.style.webkitLineClamp = lineas; el.style.lineClamp = lineas;
  });
}
window.addEventListener('resize', ()=> document.querySelectorAll('.ag-grid').forEach(c=>{ if(c.offsetParent) agAjustarTextos(c.parentElement); }));

const agNumBloque = (i, nom=true)=> `<span class="ag-b-num">BLOQUE ${i+1}</span>${nom?' - ':''}`;
// barra vertical del bloque partida por tramo: la primera parte con el nombre, las siguientes solo "BLOQUE N" (mismo profesional)
// nombre en la barra: "JORNADA TTOS" se abrevia "(JOR)"
function agNomBarra(b){
  const et = agEtiqueta(b);
  return et.replace(/\s*·\s*JORNADA\s+(DE\s+)?(TTOS|TRATAMIENTOS)\.?/i, ' (JOR)');
}
function agBarras(b, k, da, dbb, nom){
  const cortes = [da, ...AG_CORTES.filter(c=> c > da && c < dbb), dbb];
  const tit = (agBloqueAjeno(b) ? b.p : agEtiqueta(b))+' · '+agHoraTxt(b.d)+'–'+agHoraTxt(b.h)+(agCfg() ? '' : ' · tocá para modificar el bloque');
  return cortes.slice(0, -1).map((a, i)=>{
    const z = cortes[i+1], n = agBT(a);
    const txt = (n>=1 ? `<span class="ag-b-num">B${n}</span>${nom?' - ':''}` : '') + agEsc(nom);   // el nombre se repite en cada tramo
    return `<button type="button" class="ag-b-nom${i?' sig':''}" data-b="${k}" style="--bt0:${(a-da)/AG_SLOT};--bh0:${(z-a)/AG_SLOT}" title="${agEsc(tit)}">${txt}</button>`;
  }).join('');
}
// barra vertical del bloque (14/12/2026): "BLOQUE 1", o "BLOQUE 1 Y 2" si el bloque abarca más de un tramo
function agNumTramos(da, dbb, nom){
  const a = agBT(da), z = agBT(dbb - 1);
  if(a < 1) return '';
  const txt = a===z ? `BLOQUE ${a}` : (z-a===1 ? `BLOQUE ${a} Y ${z}` : `BLOQUES ${a} A ${z}`);
  return `<span class="ag-b-num">${txt}</span>${nom?' - ':''}`;
}
// C3 y BL: los días con bloque de SUEROTERAPIA en el calendario principal llevan un bloqueo automático
// "SUEROTERAPIA EN C3/BL" (no se guarda: se arma con los bloques; los tramos seguidos se unen)
function agBloqueosSueros(d, esp){
  const bs = agBloquesDe(d).filter(b=> b.p===AG_SUE).map(b=> [agMin(b.d), agMin(b.h)]).sort((x, y)=> x[0]-y[0]);
  const unidos = [];
  bs.forEach(([a, z])=>{ const u = unidos[unidos.length-1]; if(u && a <= u[1]) u[1] = Math.max(u[1], z); else unidos.push([a, z]); });
  return unidos.map(([a, z])=> ({tipo:'bloqueo', _auto:true, consul:esp, fechaISO:agISO(d), desde:agHHMM(a), hasta:agHHMM(z), detalle:`SUEROTERAPIA EN ${esp}`, estado:'activo'}));
}
function agRenderCal(){
  if(agVista==='mes') return agRenderMes();
  const unDia = agVista==='dia' && !agMovil();
  document.getElementById('agPeriodo').textContent = agPeriodoTxt();
  const dias = agDiasVisibles();
  const movil = agMovil();
  const hoy = agISO(new Date());
  const filas = (AG_FIN-AG_INI)*60/AG_SLOT;
  const cont = document.getElementById('agCal');
  agBloquesPintados = []; agPintados = [];
  let tabsDia = '';
  if(movil){
    tabsDia = agTiraDias(agFecha, agISO(agFecha), agConFinde());
  }
  const consCols = agEsp ? [agEsp] : ['C1','C2'];
  const cabDias = dias.map(d=>{ const iso = agISO(d);
    return `<div class="ag-cabdia${iso===hoy?' hoy':''}" data-f="${iso}" title="Ver solo este día" style="grid-column:span ${consCols.length}"><span class="ag-cd-n">${AG_DIAS_C[(d.getDay()+6)%7]} <b>${d.getDate()}</b></span></div>`; }).join('');
  const cabCons = dias.map(()=> consCols.map(c=> `<div class="ag-cabc">${c}</div>`).join('')).join('');
  const {horas, tramos} = agFondo();
  const cols = dias.map(d=>{
    const iso = agISO(d);
    return consCols.map(c=>{
      const bDia = agEsp ? (agConBloques() ? agBloquesDe(d).filter(b=> b.c===agEsp) : []) : agBloquesDe(d).filter(b=> !agEsBloqueDeEsp(b));   // C3 tiene sus bloques; CO, BL y SL no
      const bVis = bDia.filter(b=> agEnCons(b, c) && (agVisible(b.p) || agBloqueAjeno(b)));
      // bloques de los dos consultorios (sueroterapia): se dibujan una sola vez, en C1, a todo el ancho
      const anchos = bDia.filter(b=> b.c==='ambos');
      const enAncho = t=> anchos.some(b=> agMin(t.desde) >= agMin(b.d) && agMin(t.desde) < agMin(b.h));
      const bloques = bVis.filter(b=> b.c!=='ambos' || c==='C1').map(b=>{
        const aj = agBloqueAjeno(b), sal = b.c==='ambos' && b.p===AG_SUE && !aj;
        const E = aj ? {c:'#8b8d88'} : agEstilo(b);
        const top = (agMin(b.d)-AG_INI*60)/AG_SLOT, h = (agMin(b.h)-agMin(b.d))/AG_SLOT;
        const da = agMin(b.d), dbb = agMin(b.h), corte = agEsCorte(da);
        const bt = agBT(da) - (corte ? 1 : 0), bh = agBH(da, dbb) + (corte ? 1 : 0);   // si arranca en un corte, el bloque incluye su franja de título
        const k = agBloquesPintados.push({...b, fechaISO: iso}) - 1;
        // en el corte, si el bloque anterior es del mismo profesional no se repite el nombre (solo la actividad, si cambia)
        const ant = corte ? bVis.filter(x=> x.c!=='ambos' || c==='C1').find(x=> x!==b && agMin(x.d) < da && agMin(x.h) >= da) : null;
        const nomCorte = !corte ? '' : (ant && ant.p===b.p ? (b.e && b.e!==ant.e ? b.e : '') : agEtiqueta(b));
        return `<div class="ag-bloque${aj?' ajeno':b._src==='dia'?' cambio':''}${b.c==='ambos'?' ancho':''}${sal?' carriles':''}" style="--t:${top};--h:${h};--bt:${bt};--bh:${bh};--c:${E.c}">${sal?`<div class="ag-salas">${AG_SALAS.map(x=> `<span style="color:${AG_SALA_COL[x]}">${x}</span>`).join('')}</div>`:''}${agBarras(b, k, da, dbb, aj ? b.p : agNomBarra(b))}</div>`;
      }).join('');
      // tramos sin bloque en este consultorio: barra clarita con solo B1/B2/B3
      const tramosV = AG_CORTES.filter(a=> a < AG_FIN*60).map((a, i, arr)=> [a, arr[i+1] || AG_FIN*60, i+1]);
      const vacias = !agConBloques() ? '' : tramosV.filter(([a, z])=> !bVis.some(b=> agMin(b.d) < z && agMin(b.h) > a))
        .map(([a, z, n])=> `<div class="ag-b-vacia" style="--t:${(a-AG_INI*60)/AG_SLOT};--h:${(z-a)/AG_SLOT}">B${n}</div>`).join('');
      // franjas de título: "BLOQUE 1/2/3" en cada consultorio; si un bloque viene de antes, lleva su nombre
      const titulos = AG_CORTES.filter(a=> a < AG_FIN*60).map((a, i)=>{
        const cubre = b=> agMin(b.d) <= a && agMin(b.h) > a;
        if(c==='C2' && anchos.some(b=> cubre(b) && (agVisible(b.p) || agMin(b.d)===a))) return '';   // lo dice el de C1 a todo el ancho
        const b = bVis.filter(b=> b.c!=='ambos' || c==='C1').find(cubre);
        if(b && agMin(b.d)===a) return '';   // el bloque arranca acá: su título ya va en la franja
        return `<div class="ag-banda-tit${b&&b.c==='ambos'?' ancho':''}" style="--t:${(a-AG_INI*60)/AG_SLOT};--bt:${i}${b?';--c:'+agEstilo(b).c:''}">${agNumBloque(i, false)}</div>`;
      }).join('');
      // turnos dentro de un bloque de los dos consultorios: van todos juntos en C1, repartidos a lo ancho
      let lista;
      if(c==='C1'){
        const vistos = new Set();
        const ancho = [...agDelDia(iso,'C1'), ...agDelDia(iso,'C2')].filter(t=> enAncho(t)).filter(t=>{ const k = t.id+'|'+(t._ocurr||''); if(vistos.has(k)) return false; vistos.add(k); return true; });
        ancho.forEach(t=> t._ancho = true);
        lista = [...agDelDia(iso,'C1').filter(t=> !enAncho(t)), ...ancho];
      } else lista = agDelDia(iso, c).filter(t=> !enAncho(t));
      if(AG_ESP_COMPARTIDOS.includes(agEsp)) lista = [...agBloqueosSueros(d, agEsp), ...lista];   // C3 / BL: bloqueo automático donde hay agenda de sueroterapia
      if(agCfg()) lista = lista.filter(t=> t._auto || agTurnoVisible(t));
      lista = [...agAjenos(iso, c, bDia), ...lista];
      const turnos = [...agLanesConBloqueos(lista.filter(t=> !t._ancho && (agVisible(t.prof) || agEsDeBienestar(t)))), ...agCarrilesSala(lista.filter(t=> t._ancho && agVisible(t.prof)))].map(t=>{
        const a = agMin(t.desde), b = agMin(t.hasta);
        const k = agPintados.push(t) - 1;
        const top = (a-AG_INI*60)/AG_SLOT, h = Math.max(b-a, 15)/AG_SLOT;
        const corto = (b-a) <= 30;
        const bajo = false;   // el título del bloque va en la barra vertical: los turnos nunca bajan   // en los cortes el título del bloque va en su franja
        const bpos = `;--bt:${agBT(a)};--bh:${agBH(a, b)}`;   // empieza junto con el bloque: deja ver el nombre del bloque arriba
        const w = t._ancho ? ' ancho' : '';
        if(agEsBloqueo(t)) return `<div class="ag-turno ag-bloqueo${w}${corto?' corto':''}${bajo?' bajo':''}" data-k="${k}" style="--t:${top};--h:${h}${bpos};--c:${agColor({...t, consul:c})};--l:${t._lane};--n:${t._n}${agPosAncho(t)}" title="${agEsc((t._ajeno?'Ocupado · ':'Bloqueo · ')+t.desde+'–'+t.hasta+' · '+(t.detalle||'')+(t.recurrente?' · '+AG_REPITE[t.repite]:''))}"><span class="ag-t-pac">${t.recurrente?'↻ ':''}${agEsc(t.detalle||'Bloqueo')}${unDia?` <span class="ag-t-ex ag-t-hs">${agEsc(t.desde)} hs</span>${t.nota?`<span class="ag-t-ex"> (${agEsc(t.nota)})</span>`:''}`:''}</span>${corto?'':`<span class="ag-t-h">${t._ajeno?'Ocupado':'Bloqueo'}</span>`}</div>`;
        if(agEsClase()) return `<div class="ag-turno ag-clase${corto?' corto':''}" data-k="${k}" style="--t:${top};--h:${h}${bpos};--c:${agColor(t)};--l:${t._lane};--n:${t._n}" title="${agEsc((t.prof||'Clase')+' · '+t.desde+'–'+t.hasta+(t.recurrente?' · '+AG_REPITE[t.repite]:'')+(t.nota?' ('+t.nota+')':''))}"><span class="ag-t-pac">${t.recurrente?'↻ ':''}${agEsc(t.prof||'Clase')} <span class="ag-t-ex ag-t-hs">${agEsc(t.desde)} hs</span>${t.nota?`<span class="ag-t-ex"> (${agEsc(t.nota)})</span>`:''}</span></div>`;
        if(t.libre) return `<div class="ag-turno${corto?' corto':''}" data-k="${k}" style="--t:${top};--h:${h}${bpos};--c:${agColor(t)};--l:${t._lane};--n:${t._n}" title="${agEsc((t.paciente||'')+' · '+t.desde+'–'+t.hasta+(t.prof?' · '+t.prof:'')+(t.recurrente?' · '+AG_REPITE[t.repite]:'')+(t.nota?' ('+t.nota+')':''))}"><span class="ag-t-pac">${t.recurrente?'↻ ':''}${agEsc(t.paciente||'(sin nombre)')} <span class="ag-t-ex ag-t-hs">${agEsc(t.desde)} hs</span>${t.nota?`<span class="ag-t-ex"> (${agEsc(t.nota)})</span>`:''}</span></div>`;
        const angosto = t._ancho && (t._n||1) > 1;   // dos turnos en la misma sala: íconos arriba y el nombre abajo
        return `<div class="ag-turno${w}${t.sala&&t._ancho?' con-sala':''}${angosto?' angosto':''}${t.estado==='aconfirmar'?' aconf':''}${corto?' corto':''}${bajo?' bajo':''}" data-k="${k}" style="--t:${top};--h:${h}${bpos};--c:${agColor(t)};--l:${t._lane};--n:${t._n}${agPosAncho(t)}${t.sala?';--sc:'+(AG_SALA_COL[t.sala]||'#999'):''}" title="${agEsc((t.sala?t.sala+' - ':'')+(t.paciente||'(sin nombre)')+' '+t.desde+' hs'+(t.trat?' - '+t.trat:'')+(t.nota?' ('+t.nota+')':'')+'\n'+t.desde+'–'+t.hasta+(t.prof?' · '+t.prof:'')+(t.estado==='aconfirmar'?' · a confirmar':''))}">${angosto?`<div class="ag-t-ics">${agIconos(t, agColor(t))}</div>`:''}${`<span class="ag-t-pac">${angosto?'':agIconos(t, agColor(t))}${agEsc(t.paciente||'(sin nombre)')} <span class="ag-t-ex ag-t-hs">${agEsc(t.desde)} hs</span>${t.trat?' - '+agEsc(t.trat):''}${t.nota?`<span class="ag-t-ex"> (${agEsc(t.nota)})</span>`:''}</span>`}</div>`;
      }).join('');
      return `<div class="ag-col${c==='C2'?' c2':''}" data-f="${iso}" data-c="${c}">${bloques}${vacias}${turnos}<div class="ag-fantasma"></div></div>`;
    }).join('');
  }).join('');
  let ahora = '';
  const idx = dias.findIndex(d=> agISO(d)===hoy);
  const n = new Date(), mn = n.getHours()*60+n.getMinutes();
  if(idx>=0 && mn>=AG_INI*60 && mn<=AG_FIN*60) ahora = `<div class="ag-ahora" style="--t:${(mn-AG_INI*60)/AG_SLOT};--bt:${agBT(mn)};--i:${idx};--k:${dias.length}"></div>`;
  cont.innerHTML = `${tabsDia}<div class="ag-grid${unDia?' un-dia':''}${agEsp?' esp':''}${agConFinde()?' finde':''}${agConBloques()?'':' sin-bar'}" style="--cpd:${consCols.length};--dias:${dias.length};--filas:${filas};--nb:${AG_CORTES.filter(c=> c < AG_FIN*60).length}">
    <div class="ag-esq"></div>${cabDias}
    <div class="ag-esq2"></div>${cabCons}
    <div class="ag-horas">${horas}</div>
    <div class="ag-cuerpo">${tramos}${cols}${ahora}</div>
  </div>`;
  agAltoFilas(cont, filas);
  agAjustarTextos(cont);
  cont.querySelectorAll('.ag-cabdia[data-f]').forEach(h=> h.onclick = ()=>{ agFecha = agDeISO(h.dataset.f); agVista = agVista==='dia' ? 'semana' : 'dia'; agMostrar(); });
  cont.querySelectorAll('.ag-diatab').forEach(b=> b.onclick = ()=>{ agFecha = agDeISO(b.dataset.f); agMostrar(); });
  cont.querySelectorAll('.ag-col').forEach(col=>{
    const fan = col.querySelector('.ag-fantasma');
    const slotDe = e=>{
      const r = col.getBoundingClientRect(), y = e.clientY - r.top;
      const gs = getComputedStyle(col.closest('.ag-grid')), hf = parseFloat(gs.getPropertyValue('--hf')) || 24, bandV = parseFloat(gs.getPropertyValue('--band')), band = isNaN(bandV) ? 14 : bandV;
      let i = 0; for(let k=0;k<filas;k++){ const m = AG_INI*60 + k*AG_SLOT; if(k*hf + agBT(m)*band <= y) i = k; }
      return i;
    };
    col.addEventListener('mousemove', e=>{
      if(e.target.closest('.ag-turno, .ag-b-nom')){ fan.style.display='none'; return; }
      const i = slotDe(e), mins = AG_INI*60 + i*AG_SLOT;
      // dentro de un bloque de los dos consultorios (sueroterapia) el "+" ocupa todo el ancho
      const an = !agEsp && agBloquesDe(agDeISO(col.dataset.f)).some(b=> b.c==='ambos' && mins >= agMin(b.d) && mins < agMin(b.h));
      const f1 = col.parentElement.querySelector(`.ag-col[data-f="${col.dataset.f}"][data-c="C1"] .ag-fantasma`);
      const dest = an ? f1 : fan;
      [fan, f1].forEach(x=>{ if(x && x!==dest) x.style.display='none'; });
      dest.classList.toggle('ancho', an);
      dest.style.display='block'; dest.style.setProperty('--t', i); dest.style.setProperty('--bt', agBT(mins));
      dest.textContent = '+ ' + agHora(mins);
    });
    col.addEventListener('mouseleave', ()=>{ fan.style.display='none'; const f1 = col.parentElement.querySelector(`.ag-col[data-f="${col.dataset.f}"][data-c="C1"] .ag-fantasma`); if(f1) f1.style.display='none'; });
    col.addEventListener('pointerdown', e=> agEmpezarArrastre(e, col, filas));
    col.addEventListener('click', e=>{
      if(agArrastreHecho){ agArrastreHecho = false; return; }   // fue un arrastre, no un clic
      const bn = e.target.closest('.ag-b-nom');
      if(bn){ if(agCfg()) return; agAbrirBloque(agBloquesPintados[Number(bn.dataset.b)]); return; }
      const t = e.target.closest('.ag-turno');
      if(t){ const tt = agPintados[Number(t.dataset.k)]; if(agEsDeBienestar(tt)){ if(puedeVerBienestar()) bnVerClase(tt.cid); else ummAviso(`${tt.detalle || 'Clase'} · ${tt.prof}, de ${tt.desde} a ${tt.hasta} hs. Se cambia desde Bienestar.${agCfg() ? AG_MSG_RECEP : ''}`); return; } if(tt && tt._ajeno){ ummAviso(`${tt.consul} está ocupado de ${tt.desde} a ${tt.hasta} hs (${tt.detalle}).${agCfg() ? AG_MSG_RECEP : ''}`); return; } if(tt && tt._auto && agCfg()){ ummAviso(`${tt.detalle} de ${tt.desde} a ${tt.hasta} hs.${AG_MSG_RECEP}`); return; } if(tt && tt._auto){ ummAviso(`${tt.detalle}: se genera solo porque en el calendario principal hay agenda de sueroterapia de ${tt.desde} a ${tt.hasta} hs. Para cambiarlo, modificá el bloque de sueroterapia en el calendario principal.`); return; } agAbrirTurno(tt); return; }
      if(!agPuedeAgendar()) return;   // profesionales: solo ven (salvo C3)
      const i = slotDe(e);
      if(agCfg()){ const no = agMotivoNo(col.dataset.f, col.dataset.c, AG_INI*60 + i*AG_SLOT); if(no){ ummAviso(no); return; } }
      agAbrirTurno(null, {fechaISO: col.dataset.f, consul: col.dataset.c, desde: agHHMM(AG_INI*60 + i*AG_SLOT)});
    });
  });
}

/* sueroterapia (bloque de los dos consultorios), opción C con colores de la B (10/12/2026):
   un carril fijo por sala, de izquierda a derecha C1 | C2 | C3 | BL; nadie achica a otra sala.
   Si coinciden en la misma sala se dividen ese carril. Alto = duración real; nombre y horario en 2 líneas. */
const AG_SALA_COL = {C1:'#3E7CB1', C2:'#4E9A6B', C3:'#8E6CB0', BL:'#C9892B'};
function agCarrilesSala(lista){
  const res = [];
  lista.filter(t=> agEsBloqueo(t)).forEach(t=>{ t._lane = 0; t._n = 1; t._x = 0; t._wf = 1; t._z = 1; res.push(t); });
  const lw = 1/AG_SALAS.length;
  AG_SALAS.forEach((sala, i)=>{
    agLanes(lista.filter(t=> !agEsBloqueo(t) && ((t.sala || (t.consul==='C2' ? 'C2' : 'C1')) === sala))).forEach(t=>{
      const n = t._n || 1;
      t._x = i*lw + t._lane*lw/n; t._wf = lw/n; t._z = 2; res.push(t);
    });
  });
  return res;
}
const agPosAncho = t=> t._ancho && t._x!=null ? `;--x:${t._x};--wf:${t._wf};z-index:${t._z||2}` : '';

/* ---------- WhatsApp al paciente desde el turno (textos pendientes: los pasa Fede) ---------- */
const AG_MSG_WA = {
  agendado: '',       // "Enviar turno agendado"
  confirmacion: '',   // "Enviar confirmación"
};
async function agEnviarWA(tipo){
  const nombre = document.getElementById('agtPac').value.trim();
  if(!nombre){ alert('Elegí primero el paciente.'); return; }
  const p = pacientesFullList.find(x=> mismoPaciente(x.nombreCompleto, nombre));
  if(!p){ alert('Ese paciente no está en la lista de pacientes.'); return; }
  if(p.soloNombre && !await pacCompletar(p)) return;   // profesionales: el teléfono se pide recién acá
  const num = telWhatsApp(p.telefono);
  if(!num){ alert(`${p.nombreCompleto} no tiene teléfono cargado. Cargalo en su ficha.`); return; }
  const plantilla = AG_MSG_WA[tipo];
  if(!plantilla){ alert('Todavía no está cargado el texto de este mensaje.'); return; }
  const f = document.getElementById('agtFecha').value, d = document.getElementById('agtDesde').value;
  const fecha = f ? new Date(f+'T12:00').toLocaleDateString('es-AR', {weekday:'long', day:'numeric', month:'long'}) : '';
  const texto = plantilla.replace(/\{paciente\}/g, p.nombre ? p.nombre.charAt(0)+p.nombre.slice(1).toLowerCase() : nombre)
    .replace(/\{fecha\}/g, fecha).replace(/\{hora\}/g, d)
    .replace(/\{profesional\}/g, document.getElementById('agtProf').value.trim())
    .replace(/\{tratamiento\}/g, document.getElementById('agtTrat').value.trim());
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(texto)}`, '_blank');
}

/* ---------- mover un turno arrastrándolo (arriba / abajo, mismo día y consultorio) ---------- */
let agArrastreHecho = false;
function agEmpezarArrastre(e, col, filas){
  if(e.button !== 0 || e.pointerType !== 'mouse') return;          // en el celular la agenda se desplaza con el dedo
  const el = e.target.closest('.ag-turno'); if(!el) return;
  const t = agPintados[Number(el.dataset.k)]; if(!t || !t.id || t.recurrente) return;   // las series no se arrastran
  if(!agPuedeEditarTurno(t)) return;   // profesionales: solo ven
  e.preventDefault();   // que no seleccione texto al arrastrar
  const slotPx = parseFloat(getComputedStyle(col.closest('.ag-grid')).getPropertyValue('--hf')) || (col.getBoundingClientRect().height / filas);
  const a0 = agMin(t.desde), dur = agMin(t.hasta) - a0;
  const t0 = parseFloat(el.style.getPropertyValue('--t'));
  const y0 = e.clientY; let delta = 0, moviendo = false;
  const mover = ev=>{
    const d = Math.round((ev.clientY - y0) / slotPx);
    if(!moviendo && Math.abs(ev.clientY - y0) < 5) return;
    if(!moviendo){ moviendo = true; window.getSelection()?.removeAllRanges(); el.classList.add('ag-arrastrando'); document.body.style.cursor = 'grabbing'; }
    const min = (AG_INI*60 - a0)/AG_SLOT, max = (AG_FIN*60 - dur - a0)/AG_SLOT;
    delta = Math.max(min, Math.min(max, d));
    el.style.setProperty('--t', t0 + delta);
    el.style.setProperty('--bt', agBT(a0 + delta*AG_SLOT)); el.style.setProperty('--bh', agBH(a0 + delta*AG_SLOT, a0 + delta*AG_SLOT + dur));
    el.dataset.hora = agHHMM(a0 + delta*AG_SLOT) + ' – ' + agHHMM(a0 + delta*AG_SLOT + dur);
  };
  const soltar = async ()=>{
    document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', soltar);
    document.body.style.cursor = '';
    if(!moviendo) return;
    agArrastreHecho = true; setTimeout(()=> agArrastreHecho = false, 300);
    el.classList.remove('ag-arrastrando'); delete el.dataset.hora;
    if(!delta){ el.style.setProperty('--t', t0); return; }
    const desde = agHHMM(a0 + delta*AG_SLOT), hasta = agHHMM(a0 + delta*AG_SLOT + dur);
    const consuls = t.consul==='ambos' ? ['C1','C2'] : [t.consul];
    // Un bloqueo no pisa otro bloqueo; lo demás lo controla agGuardarSeguro (igual que al guardar desde el cuadro)
    const esBq = agEsBloqueo(t);
    const otros = consuls.flatMap(c=> agDelDia(t.fechaISO, c)).filter(o=> o.id!==t.id && agMin(o.desde) < agMin(hasta) && agMin(desde) < agMin(o.hasta));
    if(esBq && otros.some(o=> agEsBloqueo(o))){ el.style.setProperty('--t', t0); await ummAviso('En este horario se sobrepone con otro bloqueo'); return; }
    try{
      const ok = await agGuardarSeguro({...t, desde, hasta}, t.id, tx=>{
        tx.update(db.collection('agendaTurnos').doc(t.id), {desde, hasta, modificadoPor: currentUser.nombre, modificadoEn: firebase.firestore.FieldValue.serverTimestamp()});
        tx.set(agLugares().doc(t.id), agLugarDe({...t, desde, hasta}));
      });
      if(!ok){ el.style.setProperty('--t', t0); return; }
      const loc = agTurnos.find(x=> x.id===t.id); if(loc){ loc.desde = desde; loc.hasta = hasta; }
      agMostrar();
    }catch(err){ el.style.setProperty('--t', t0); alert('No se pudo mover el turno: ' + agTxtError(err)); }
  };
  document.addEventListener('pointermove', mover); document.addEventListener('pointerup', soltar);
}

/* ---------- vista mes ---------- */
function agRenderMes(){
  // Vista mes: cada día partido en C1 | C2 con un cuadrito por bloque de profesional (respeta el ojito)
  document.getElementById('agPeriodo').textContent = agPeriodoTxt();
  const cont = document.getElementById('agCal');
  const y = agFecha.getFullYear(), m = agFecha.getMonth();
  const ini = agLunes(new Date(y, m, 1));
  const ultimo = new Date(y, m+1, 0);
  const semanas = Math.ceil((Math.round((ultimo - ini)/864e5) + 1) / 7);
  const hoy = agISO(new Date());
  let celdas = '';
  for(let i=0; i<semanas*7; i++){
    const d = agSumar(ini, i), iso = agISO(d);
    const bl = agBloquesDe(d).filter(b=> agVisible(b.p) || agBloqueAjeno(b));
    const lado = c=> bl.filter(b=> agEnCons(b, c)).sort((a,b)=> agMin(a.d)-agMin(b.d)).map(b=>{
      const aj = agBloqueAjeno(b), E = aj ? {bg:'#e3e4e2', c:'#c4c6c2'} : agEstilo(b);
      return `<i style="background:${E.bg};border-color:${E.c}" title="${agEsc(c+' · '+(aj ? b.p : agEtiqueta(b))+' · '+agHoraTxt(b.d)+'–'+agHoraTxt(b.h))}"></i>`;
    }).join('');
    const num = d.getDate()===1 ? `1 ${AG_MESES[d.getMonth()].slice(0,3)}` : d.getDate();
    celdas += `<div class="ag-mes-celda${d.getMonth()!==m?' fuera':''}${iso===hoy?' hoy':''}" data-f="${iso}">
      <span class="ag-mes-num">${num}</span>
      <div class="ag-mes-cons">${agEsp ? `<div>${agDelDia(iso, agEsp).filter(t=> agVisible(t.prof) || agEsDeBienestar(t)).sort((a,b)=> agMin(a.desde)-agMin(b.desde)).map(t=>{ const E = agEstilo({p:t.prof||''}); return `<i style="background:${E.bg};border-color:${E.c}" title="${agEsc(t.desde+' · '+(agEsBloqueo(t) ? 'Bloqueo '+(t.detalle||'') : (agEsClase() ? t.prof : (t.paciente||'')+' · '+(t.prof||''))))}"></i>`; }).join('')}</div>` : `<div>${lado('C1')}</div><div>${lado('C2')}</div>`}</div>
    </div>`;
  }
  cont.innerHTML = `<div class="ag-mes" style="--sem:${semanas}">${['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'].map(x=> `<div class="ag-mes-cab">${x}</div>`).join('')}${celdas}</div>`;
  cont.querySelectorAll('.ag-mes-celda').forEach(c=> c.onclick = ()=>{ agFecha = agDeISO(c.dataset.f); agVista = 'dia'; agMostrar(); });
}

/* ---------- ocupación ---------- */
let agOcPintados = [];
function agRenderOcup(){
  agOcPintados = [];
  document.getElementById('agPeriodo').textContent = agPeriodoTxt();
  const cont = document.getElementById('agOcup');
  const plan = agPlanDe(agYM());   // siempre 4 semanas, sin fechas
  const filasN = (AG_FIN-AG_INI);   // filas de 60 min
  const total = 5*2*(AG_FIN-AG_INI)*60;
  let html = '';
  for(let s=1; s<=4; s++){
    let ocupadas = 0;
    const celda = {}; // `${w}|${c}|${fila}` -> bloque
    for(let w=1; w<=5; w++) ((plan[s]||{})[w]||[]).forEach(b=>{
      ocupadas += agMin(b.h)-agMin(b.d);
      if(!agVisible(b.p)) return;
      for(let f=Math.floor((agMin(b.d)-AG_INI*60)/60); f<Math.ceil((agMin(b.h)-AG_INI*60)/60); f++){ if(f>=0 && !celda[`${w}|${b.c}|${f}`]) celda[`${w}|${b.c}|${f}`] = b; }
    });
    let filas = '';
    for(let f=0; f<filasN; f++){
      const min = AG_INI*60 + f*60;
      let tds = '';
      for(let w=1; w<=5; w++) ['C1','C2'].forEach(c=>{
        const b = celda[`${w}|${c}|${f}`];
        if(!b){ tds += `<td class="lib${c==='C2'?' c2':''}" data-s="${s}" data-w="${w}" data-c="${c}" data-m="${min}"></td>`; return; }
        if(f>0 && celda[`${w}|${c}|${f-1}`]===b) return;   // ya cubierto por rowspan
        const E = agEstilo(b);
        let span = 1; while(celda[`${w}|${c}|${f+span}`]===b) span++;
        const k = agOcPintados.push({...b, _src:'plan', _sem:s, _w:w}) - 1;
        tds += `<td rowspan="${span}" class="${c==='C2'?'c2':''}" data-k="${k}" style="background:${E.bg};color:${E.fg}" title="${agEsc(agEtiqueta(b, true))}"><span>${b.p.split(',').map(x=> agEsc(x.trim())).filter(Boolean).join('<br>')}</span>${b.e?`<em>${agEsc(b.e)}</em>`:''}<small>${agHoraTxt(b.d)}–${agHoraTxt(b.h)}</small></td>`;
      });
      filas += `<tr><th>${min/60}</th>${tds}</tr>`;
    }
    const pct = Math.round(ocupadas/total*100);
    const libres = Math.round((total-ocupadas)/60*10)/10;
    html += `<div class="ag-oc-sem"><div class="ag-oc-cab"><b>Semana ${s}</b><span>${pct}% ocupado · ${String(libres).replace('.',',')} h libres</span></div>
      <div class="ag-oc-scroll"><table class="ag-oc-tab"><thead><tr><th></th>${AG_DIAS.map(dn=> `<th colspan="2">${dn}</th>`).join('')}</tr>
      <tr class="sub"><th></th>${AG_DIAS.map(()=> '<th>C1</th><th class="c2">C2</th>').join('')}</tr></thead><tbody>${filas}</tbody></table></div></div>`;
  }
  cont.innerHTML = `<div class="ag-oc-semanas">${html}</div>`;
  cont.querySelectorAll('.ag-oc-tab td').forEach(td=> td.onclick = ()=>{
    if(td.dataset.k) agAbrirBloque(agOcPintados[Number(td.dataset.k)], null, 'plan');
    else { const m = Number(td.dataset.m); agAbrirBloque(null, {_sem:Number(td.dataset.s), _w:Number(td.dataset.w), c:td.dataset.c, d:agHHMM(m), h:agHHMM(Math.min(m+240, AG_FIN*60)), p:''}, 'plan'); }
  });
}

/* ---------- opciones de hora ---------- */
function agOpcionesHora(sel, paso=15){
  let o = ''; for(let m=AG_INI*60; m<AG_FIN*60; m+=paso) o += `<option value="${agHHMM(m)}"${agHHMM(m)===sel?' selected':''}>${agHora(m)}</option>`; return o;
}
function agOpcionesHasta(desde, sel, paso=15){
  let o = ''; for(let m=agMin(desde)+paso; m<=AG_FIN*60; m+=paso) o += `<option value="${agHHMM(m)}"${agHHMM(m)===sel?' selected':''}>${agHora(m)}</option>`; return o;
}
const agProfs = ()=> todosLosNombresDeProfesionales();
const agProfValido = p=> !p || agProfs().includes(p);

/* ---------- modal turno / bloqueo ---------- */
// Tratamiento: lista de precios del profesional (sin SALDA DEUDA ni OTROS) + "Otros" para escribir
function agTratamientosDe(prof){
  const l = (typeof CONCEPTOS!=='undefined' && CONCEPTOS[prof]) || [];
  return l.filter(c=> !c.oculto && c.tipo!=='egreso' && !/^salda deuda$|^otros$/i.test((c.concepto||'').trim()))
    .slice().sort(typeof ordenListaPrecios==='function' ? ordenListaPrecios : (a,b)=> a.concepto.localeCompare(b.concepto))
    .map(c=> c.concepto)
    .sort((a,b)=> agPrimeros(a) - agPrimeros(b));   // estable: el resto queda en el orden de la lista
}
const agPrimeros = c=> /^consulta$/i.test(c.trim()) ? 0 : /^consulta online$/i.test(c.trim()) ? 1 : 2;

let agDur = 60;
let agTipo = 'turno';      // 'turno' | 'bloqueo'
let agEditOcurr = '';      // en una serie: el día que se tocó
let agConsLibre = false;   // turno abierto con "+ Turno": se elige el consultorio
function agSetDur(d){
  agDur = d;
  document.querySelectorAll('#agtDur [data-d]').forEach(b=> b.classList.toggle('on', String(b.dataset.d)===String(d)));
  const desde = document.getElementById('agtDesde').value;
  const hasta = document.getElementById('agtHasta');
  if(d!=='otro') hasta.innerHTML = agOpcionesHasta(desde, agHHMM(Math.min(agMin(desde)+d, AG_FIN*60)));
  else if(!hasta.value || agMin(hasta.value) <= agMin(desde)) hasta.innerHTML = agOpcionesHasta(desde, agHHMM(Math.min(agMin(desde)+60, AG_FIN*60)));
  else hasta.innerHTML = agOpcionesHasta(desde, hasta.value);
  document.getElementById('agtHastaWrap').classList.toggle('col-hidden', d!=='otro');
}
function agSetTipo(tp){
  agTipo = tp;
  const bq = tp==='bloqueo';
  document.querySelectorAll('#agtTipo [data-t]').forEach(b=> b.classList.toggle('on', b.dataset.t===tp));
  document.getElementById('agtPacLabel').textContent = bq ? 'Detalle del bloqueo' : 'Paciente';
  document.getElementById('agtPac').placeholder = bq ? 'Ej. congreso' : 'Apellido, nombre';
  document.getElementById('agtEstadoWrap').classList.toggle('col-hidden', bq);
  document.getElementById('agtWaWrap').classList.toggle('col-hidden', bq || !!agCfg());   // WhatsApp: solo recepción, Fede y Pedro
  document.getElementById('agtTratWrap').classList.toggle('col-hidden', bq);
  document.getElementById('agtVisitaWrap').classList.toggle('col-hidden', bq);
  document.getElementById('agtConsWrap').classList.toggle('col-hidden', !bq && !agConsLibre);
  document.getElementById('agtConsWrap').classList.toggle('ga-cons-t', !bq && agConsLibre);
  document.querySelector('#agtCons [data-c="ambos"]').classList.toggle('col-hidden', !bq);
  agPintarSala();
  document.getElementById('agtRepWrap').classList.toggle('col-hidden', !bq && !agEsClase() && !agEsLibre());
  document.getElementById('agtProfOpt').textContent = bq ? '(opcional)' : (agConBloques() ? '(sale del bloque)' : '');
  document.getElementById('agtProfLbl').textContent = agEsClase() ? 'Clase' : 'Profesional';
  document.querySelector('#agtTipo [data-t="turno"]').textContent = agEsClase() ? 'Clase' : 'Turno';
  document.querySelector('#overlayAgTurno .agt-form').classList.toggle('es-clase', agEsClase() && !bq);
  document.getElementById('agtProf').placeholder = agEsClase() && !bq ? 'Elegí la clase' : 'Como está en el sistema';
  if(agEsp){
    document.getElementById('agtConsWrap').classList.add('col-hidden');      // el espacio ya es la columna
    document.getElementById('agtSalaWrap').classList.add('col-hidden');
  }
  if(agEsClase() && !bq){   // clase: sin paciente, sin estado ni tratamiento
    ['agtPacWrap','agtEstadoWrap','agtWaWrap','agtTratWrap','agtVisitaWrap'].forEach(id=> document.getElementById(id).classList.add('col-hidden'));
  } else document.getElementById('agtPacWrap').classList.remove('col-hidden');
  if(agEsLibre() && !bq){
    ['agtEstadoWrap','agtWaWrap','agtTratWrap','agtVisitaWrap','agtFichaWrap'].forEach(id=> document.getElementById(id).classList.add('col-hidden'));
  }
  document.getElementById('agtPacNuevo').classList.toggle('col-hidden', agEsLibre());
  document.querySelector('#overlayAgTurno .agt-form').classList.toggle('es-libre', agEsLibre() && !bq);
  if(agEsLibre() && !bq) document.getElementById('agtPac').placeholder = 'Como quieras escribirlo';
  document.getElementById('agtTitulo').textContent = (agEditId ? 'Editar ' : (agEsClase() && !bq ? 'Nueva ' : 'Nuevo ')) + (bq ? 'bloqueo' : (agEsClase() ? 'clase' : 'turno')) + (agEsp ? ' · ' + agEsp : '');
  document.getElementById('agtCancelarTurno').textContent = bq ? 'Quitar bloqueo' : 'Cancelar turno';
  agPintarRep();
}
let agDurTocada = false;
function agPintarSala(){
  const sue = !agEsp && agTipo!=='bloqueo' && document.getElementById('agtProf').value.trim()===AG_SUE;
  document.getElementById('agtSalaWrap').classList.toggle('col-hidden', !sue);
  // sueroterapia: en vez de Consultorio C1/C2 se elige dónde se aplica (C1, C2, C3, BL)
  document.getElementById('agtConsWrap').classList.toggle('col-hidden', agTipo!=='bloqueo' && (!agConsLibre || sue));
  document.getElementById('agtConsWrap').classList.toggle('ga-cons-t', agTipo!=='bloqueo' && agConsLibre && !sue);
  // sueroterapia: turnos de 45' por defecto (30 / 45 / 60 / otro)
  document.querySelector('#agtDur [data-d="45"]').classList.toggle('col-hidden', !sue && !((!agEsp || agEsp==='C3' || agEsp==='BL') && agTipo!=='bloqueo') && agDur!==45);   // C1/C2 y C3: 30 / 45 / 60 / otro (60 por defecto; pedido 21/12/2026)
  // clases de SL: 60 / 90 / otro, 90' por defecto
  const sl = agEsp==='SL' && agTipo!=='bloqueo';
  document.querySelector('#agtDur [data-d="90"]').classList.toggle('col-hidden', !sl);
  document.querySelector('#agtDur [data-d="30"]').classList.toggle('col-hidden', sl);
  // duración por defecto según el profesional (si no la tocaron): sueroterapia 45', Baslini 30', el resto 60'
  if(!agEditId && !agDurTocada){ const def = agDurDefecto(document.getElementById('agtProf').value.trim()); if(agDur!==def) agSetDur(def); }
}
const AG_DUR_DEF = {[AG_SUE]: 45, [AG_BAS]: 30};
function agDurDefecto(prof){ return agTipo==='bloqueo' ? 60 : agEsp==='SL' ? 90 : (AG_DUR_DEF[mayus(prof||'')] || 60); }
function agPintarRep(){
  const r = document.getElementById('agtRepite').value;
  document.getElementById('agtRepHastaWrap').classList.toggle('col-hidden', r==='no');
  document.getElementById('agtFechaLabel').textContent = ((agTipo==='bloqueo' || agEsClase() || agEsLibre()) && r!=='no') ? 'Empieza' : 'Fecha';
}
function agProfDelBloque(fechaISO, consul, desde){
  if(!agConBloques()) return '';
  const b = agBloquesDe(agDeISO(fechaISO)).find(b=> (AG_ESPACIOS[consul] ? b.c===consul : agEnCons(b, consul)) && agMin(desde) >= agMin(b.d) && agMin(desde) < agMin(b.h));
  if(b && (b.col==='JORNADA' || /jornada/i.test(b.e||''))) return '';   // en jornada atienden varias: que lo escriban
  return b ? b.p : '';
}
function agAbrirTurno(t, pre){
  agEditId = t ? t.id : null;
  agEditOcurr = t && t.recurrente ? (t._ocurr || '') : '';
  agConsLibre = !!(pre && pre.libre);
  document.querySelectorAll('#agtSala [data-s]').forEach(b=> b.classList.toggle('on', !!t && b.dataset.s===t.sala));
  document.getElementById('agtSala').classList.remove('falta');
  const d = t || pre || {fechaISO: agISO(agFecha), consul: agEsp || 'C1', desde:'09:00'};
  document.getElementById('agtFecha').value = d.fechaISO;
  document.querySelectorAll('#agtCons [data-c]').forEach(b=> b.classList.toggle('on', b.dataset.c===(d.consul||'C1')));
  document.getElementById('agtDesde').innerHTML = agOpcionesHora(d.desde);
  document.getElementById('agtPac').value = t ? (agEsBloqueo(t) ? (t.detalle||'') : (t.paciente||'')) : '';
  document.getElementById('agtProf').value = t ? (t.prof||'') : agCfg() ? agProfPropio() : agProfDelBloque(d.fechaISO, d.consul||'C1', d.desde);
  document.getElementById('agtNota').value = t ? (t.nota||'') : '';
  document.getElementById('agtTrat').value = t ? (t.trat||'') : '';
  document.querySelectorAll('#agtVisita [data-v]').forEach(b=> b.classList.toggle('on', !!t && agVisitas(t).includes(b.dataset.v)));
  document.getElementById('agtVisita').classList.remove('falta');
  delete document.getElementById('agtProf').dataset.tocado;
  document.querySelectorAll('#agtEstado [data-e]').forEach(b=> b.classList.toggle('on', b.dataset.e===((t && t.estado) || 'aconfirmar')));
  document.getElementById('agtRepite').value = (t && t.repite) || 'no';
  document.getElementById('agtRepHasta').value = (t && t.repiteHasta) || '';
  let dur = 60;
  if(t){ const x = agMin(t.hasta)-agMin(t.desde); dur = (x===30||x===45||x===60||(x===90 && agEsp==='SL')) ? x : 'otro'; }
  agDurTocada = false;
  document.getElementById('agtHasta').innerHTML = agOpcionesHasta(d.desde, t ? t.hasta : '');
  agSetDur(dur);
  document.getElementById('agtTipoWrap').classList.toggle('col-hidden', !!t);   // al editar no se cambia de tipo
  document.getElementById('agtCancelarTurno').classList.toggle('col-hidden', !t);
  document.getElementById('agtFichaWrap').classList.toggle('col-hidden', !t || agEsBloqueo(t) || agEsClase() || agEsLibre());   // la ficha solo en un turno ya creado
  agSetTipo(t && agEsBloqueo(t) ? 'bloqueo' : 'turno');
  agSoloVer(!agPuedeEditarTurno(t), t);
  agPintarRegistro(t);
  document.getElementById('agtSerieAviso').textContent = agEditOcurr ? `Se repite: ${AG_REPITE[t.repite]}. Los cambios valen para toda la serie.` : '';
  document.getElementById('overlayAgTurno').classList.add('show');
  setTimeout(()=> document.getElementById('agtPac').focus(), 50);
}
const agCerrarTurno = ()=> document.getElementById('overlayAgTurno').classList.remove('show');
// Registro de quién agendó / editó el turno: solo lo ven Fede y Pedro, abajo de todo
function agFechaHora(ts){
  const d = ts && ts.toDate ? ts.toDate() : (ts && ts.seconds ? new Date(ts.seconds*1000) : null);
  if(!d) return '';
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} a las ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')} hs`;
}
function agPintarRegistro(t){
  const el = document.getElementById('agtLog');
  const ver = !!t && !t._auto && typeof esFedeOPedro==='function' && esFedeOPedro();
  const lineas = [];
  if(ver && t.creadoPor) lineas.push(`${agEsBloqueo(t) ? 'Bloqueado' : 'Agendado'} por ${agEsc(t.creadoPor)}${t.creadoEn ? ', ' + agFechaHora(t.creadoEn) : ''}`);
  const ms = x=> x && x.toMillis ? x.toMillis() : (x && x.seconds ? x.seconds*1000 : 0);
  const editado = t && t.modificadoEn && (!t.creadoEn || ms(t.modificadoEn) - ms(t.creadoEn) > 5000);   // al crear también se guarda modificadoEn: no cuenta como edición
  if(ver && t.modificadoPor && editado) lineas.push(`Editado por ${agEsc(t.modificadoPor)}, ${agFechaHora(t.modificadoEn)}`);
  el.innerHTML = lineas.map(l=> `<div>${l}</div>`).join('');
  el.classList.toggle('col-hidden', !lineas.length);
}
// Turno en modo "solo ver" (profesionales): todo bloqueado, sin Guardar, Cancelar ni WhatsApp; la Ficha sí
function agSoloVer(si, t){
  const ov = document.getElementById('overlayAgTurno');
  ov.classList.toggle('ag-solo-ver', si);
  ov.querySelectorAll('.agt-form input, .agt-form select, #agtRepWrap select, #agtRepWrap input').forEach(el=>{
    if(si){ if(!el.disabled){ el.disabled = true; el.dataset.agRo = '1'; } }
    else if(el.dataset.agRo){ el.disabled = false; delete el.dataset.agRo; }
  });
  const c = agCfg();
  if(c){
    if(si){ document.getElementById('agtTipoWrap').classList.add('col-hidden'); document.getElementById('agtPacNuevo').classList.add('col-hidden'); }   // solo ver
    if(si && t) document.getElementById('agtTitulo').textContent = agEsBloqueo(t) ? 'Bloqueo' : (agEsClase() ? 'Clase' : 'Turno') + (agEsp ? ' · ' + agEsp : '');
    // C3: el turno nuevo es de la profesional que está agendando (no se puede cambiar)
    const prof = document.getElementById('agtProf');
    if(!si && agPuedeAgendar()){ if(!t) prof.value = agProfPropio(); prof.disabled = true; prof.dataset.agRo = '1'; }
  }
}

async function agGuardarTurno(){
  if(agCfg() && !agPuedeEditarTurno(agEditId ? agTurnos.concat(agSeries).find(x=> x.id===agEditId) || {prof: document.getElementById('agtProf').value} : null)){ ummAviso('No tenés permiso para cambiar este turno.'); return; }
  const bq = agTipo==='bloqueo';
  const fechaISO = document.getElementById('agtFecha').value;
  const consul = agEsp || (document.querySelector('#agtCons .on')||{}).dataset?.c || 'C1';
  const clase = agEsClase() && !bq;
  const libre = agEsLibre() && !bq;
  const desde = document.getElementById('agtDesde').value;
  const hasta = document.getElementById('agtHasta').value;
  let texto = document.getElementById('agtPac').value.trim();
  let prof = document.getElementById('agtProf').value.trim();
  // otros espacios: se acepta con o sin tilde y se guarda como está en la lista (ej. MEDITACION → MEDITACIÓN (MARIE))
  if(agEsp && prof){ const ok = agProfsEsp().find(x=> agSinAc(x)===agSinAc(prof)); if(ok) prof = ok; }
  if(agCfg()) prof = agProfPropio();   // profesionales: el turno / bloqueo siempre es suyo
  const nota = document.getElementById('agtNota').value.trim();
  const trat = document.getElementById('agtTrat').value.trim();
  const visitas = [...document.querySelectorAll('#agtVisita .on')].map(b=> b.dataset.v);
  const visita = visitas[0] || '';
  const sala = (document.querySelector('#agtSala .on')||{dataset:{}}).dataset.s || '';
  const esSue = !bq && document.getElementById('agtProf').value.trim()===AG_SUE;
  const estado = (document.querySelector('#agtEstado .on')||{}).dataset?.e || 'aconfirmar';
  const repite = (bq || clase || libre) ? document.getElementById('agtRepite').value : 'no';
  const repiteHasta = repite!=='no' ? document.getElementById('agtRepHasta').value : '';
  if(!fechaISO || !desde || !hasta){ alert('Completá fecha y horario.'); return; }
  if(clase){ texto = ''; if(!prof){ alert('Elegí la clase.'); return; } }
  else if(!texto){ alert(bq ? 'Escribí el detalle del bloqueo (ej. congreso).' : 'Escribí el nombre del paciente.'); return; }
  if(!bq && !clase && !libre){
    // solo pacientes de la lista (los nuevos se crean con el "+", con teléfono)
    const orig = agEditId ? (agTurnos.find(x=> x.id===agEditId)||{}).paciente : null;
    const enLista = pacienteRegistry.some(n=> mismoPaciente(n, texto));
    if(!enLista && !(orig && mismoPaciente(orig, texto))){ alert('Ese paciente no está en la lista. Si es nuevo, tocá el "+" al lado de Paciente para crearlo.'); document.getElementById('agtPac').focus(); return; }
    const exacto = pacienteRegistry.find(n=> mismoPaciente(n, texto)); if(exacto) texto = exacto;
  }
  if(esSue && !sala){ document.getElementById('agtSala').classList.add('falta'); alert('Elegí dónde se aplica: C1, C2, C3 o BL.'); return; }
  if(!bq && !clase && !libre && !visitas.length){ document.getElementById('agtVisita').classList.add('falta'); alert('Marcá si el paciente es primera vez, control y/o derivado (al menos uno).'); return; }
  if(!bq && !libre && visitas.includes('derivado') && !await ummConfirm('Recuerde poner en NOTA quién deriva.', {no:'Volver a la nota', si:'Guardar'})){ document.getElementById('agtNota').focus(); return; }
  if(agMin(hasta) <= agMin(desde)){ alert('El "hasta" tiene que ser después del "desde".'); return; }
  if(agEsp ? (prof && !agProfsEsp().includes(prof)) || (!bq && !prof) : !agProfValido(prof)){ alert(agEsp ? `Elegí ${clase?'la clase':'el profesional'} de la lista de ${agEsp}.` : 'Elegí el profesional / área de la lista (como está cargado en el sistema).'); return; }
  if(repiteHasta && repiteHasta < fechaISO){ alert('El "repetir hasta" tiene que ser después de la fecha de inicio.'); return; }
  const datos = bq
    ? {tipo:'bloqueo', fechaISO, consul, desde, hasta, detalle: texto, paciente:'', prof, nota, estado:'activo', repite, repiteHasta, recurrente: repite!=='no'}
    : libre
      ? {tipo:'turno', libre:true, fechaISO, consul, desde, hasta, paciente: texto, prof, nota, estado:'activo', repite, repiteHasta, recurrente: repite!=='no'}
    : clase
      ? {tipo:'turno', clase:true, fechaISO, consul, desde, hasta, paciente:'', prof, nota, estado:'activo', repite, repiteHasta, recurrente: repite!=='no'}
      : {tipo:'turno', fechaISO, consul, desde, hasta, paciente: texto, prof, trat, visita, visitas, nota, estado, sala: esSue ? sala : ''};
  datos.modificadoPor = currentUser.nombre; datos.modificadoEn = firebase.firestore.FieldValue.serverTimestamp();
  const btn = document.getElementById('agtGuardar'); btn.disabled = true;
  try{
    let previo = agEditId ? agTurnos.concat(agSeries).find(x=> x.id===agEditId) : null;
    if(agEditId && !previo){ const d = await db.collection('agendaTurnos').doc(agEditId).get(); previo = d.exists ? {id:d.id, ...d.data()} : null; }
    // si al editar no se tocó ni el lugar ni el horario ni el profesional, no hace falta volver a controlar
    const movio = !previo || ['fechaISO','consul','desde','hasta','prof','sala','repite','repiteHasta'].some(k=> (previo[k]||'')!==(datos[k]||'') && !(k==='repite' && !previo[k] && datos[k]==='no'));
    const id = agEditId, col = db.collection('agendaTurnos');
    const ok = await agGuardarSeguro({...datos, excepciones: (previo && previo.excepciones) || []}, id, tx=>{
      const ref = id ? col.doc(id) : col.doc();
      tx.set(agLugares().doc(ref.id), agLugarDe({...datos, excepciones: (previo && previo.excepciones) || []}));
      if(id) tx.update(ref, datos);
      else tx.set(ref, {...datos, creadoPor: currentUser.nombre, creadoEn: firebase.firestore.FieldValue.serverTimestamp()});
    }, movio);
    if(!ok){ btn.disabled = false; return; }
    agFecha = agDeISO(agEditOcurr || fechaISO);
    agCerrarTurno(); agMostrar();
  }catch(e){ console.error(e); alert('No se pudo guardar: ' + agTxtError(e)); }
  btn.disabled = false;
}
/* ---------- control de lugar (22/12/2026) ----------
   Nadie puede agendar donde ya hay algo de otro: turno, clase, bloqueo, bloque de otro profesional o agenda de sueroterapia
   (que ocupa C1, C2, C3 y BL aunque no haya pacientes). El mismo profesional sí puede superponer sus turnos, y en las
   jornadas Victoria y Florencia comparten el bloque.
   - Profesionales: no se guarda y el cartel los manda a recepción.
   - Fede, Pedro y recepción: sale el mismo aviso y pueden guardar igual (casos excepcionales). */
const AG_ESP_COMPARTIDOS = ['BL','C3'];
const AG_LUGARES = ['C1','C2','C3','BL'];
const AG_DE_JORNADA = [AG_VIC, AG_TOR];
const agMismoProf = (a, b)=> !!a && !!b && agSinAc(a)===agSinAc(b);
const agEsJornada = b=> b.col==='JORNADA' || /jornada/i.test(b.e||'');
const agEsDeJornada = p=> AG_DE_JORNADA.some(x=> agMismoProf(x, p));
const agLugaresTurno = t=> t.consul==='ambos' ? ['C1','C2'] : (t.prof===AG_SUE && t.sala && !agEsBloqueo(t)) ? [t.sala] : [t.consul];
const agLugaresBloque = b=> b.p===AG_SUE ? AG_LUGARES : b.c==='ambos' ? ['C1','C2'] : [b.c];
const agSeCruzan = (a, b)=> a.some(x=> b.includes(x));
// turnos y bloques recién leídos del servidor (no los de la semana que se está viendo)
async function agTraer(desde, hasta){
  const srv = {source:'server'};
  const rango = col=> db.collection(col).where('fechaISO','>=',desde).where('fechaISO','<=',hasta).get(srv);
  const col = agCfg() ? 'agendaLugares' : 'agendaTurnos';   // los profesionales no pueden leer los turnos de otros: controlan contra la ocupación
  const [t, s, b, c] = await Promise.all([rango(col), db.collection(col).where('recurrente','==',true).get(srv), rango('agendaBloques'), db.collection('agendaBloques').doc('_calendario').get(srv)]);
  const lista = q=> q.docs.map(d=> ({id:d.id, ...d.data()}));
  if(c.exists && c.data().semanas) agCal = agUnirSueros(c.data().semanas);
  return {turnos: lista(t).filter(x=> !x.recurrente && x.estado!=='cancelado'), series: lista(s).filter(x=> x.estado!=='cancelado'), cambios: lista(b)};
}
// fechas en las que cae: una sola, o todas las de la serie (hasta un año para adelante si no tiene fin)
function agFechasDe(p){
  if(!p.recurrente) return [p.fechaISO];
  const res = [], ini = agDeISO(p.fechaISO), fin = agISO(agSumar(ini, 366));
  for(let i=0; i<=366; i++){ const iso = agISO(agSumar(ini, i)); if(iso > fin) break; if(agOcurre(p, iso)) res.push(iso); }
  return res;
}
function agConflictos(p, data, excluirId){
  const a = agMin(p.desde), z = agMin(p.hasta), lug = agLugaresTurno(p), res = [];
  const pisa = (d, h)=> agMin(d) < z && a < agMin(h);
  agFechasDe(p).forEach(iso=>{
    const bloques = agBloquesDe(agDeISO(iso), data.cambios).filter(b=> pisa(b.d, b.h) && agSeCruzan(lug, agLugaresBloque(b)));
    const enJornada = bloques.some(agEsJornada) && agEsDeJornada(p.prof);
    const suyo = q=> agMismoProf(p.prof, q) || (enJornada && agEsDeJornada(q));
    bloques.filter(b=> !agMismoProf(p.prof, b.p) && !(agEsJornada(b) && agEsDeJornada(p.prof)))
      .forEach(b=> res.push({iso, que: b.p===AG_SUE ? 'sueros' : 'bloque', prof:b.p, desde:b.d, hasta:b.h}));
    [...data.turnos.filter(t=> t.fechaISO===iso), ...data.series.filter(t=> agOcurre(t, iso))]
      .filter(t=> t.id!==excluirId && pisa(t.desde, t.hasta) && agSeCruzan(lug, agLugaresTurno(t)))
      .forEach(t=>{
        const bq = agEsBloqueo(t), propio = suyo(t.prof);
        if(agEsDeBienestar(t)){ res.push({iso, que:'clase', prof:t.prof||'', detalle:t.detalle||'', desde:t.desde, hasta:t.hasta, propio}); return; }
        if(propio && !bq) return;   // sus propios turnos se pueden superponer
        res.push({iso, que: bq ? 'bloqueo' : 'turno', prof:t.prof||'', detalle: bq ? (t.detalle||'') : '', desde:t.desde, hasta:t.hasta, propio});
      });
  });
  return res;
}
function agTxtConflictos(lista, p){
  const lugar = agLugaresTurno(p).join(' y ');
  const vistos = new Set(), varias = !!p.recurrente;
  const txt = lista.map(x=>{
    const cuando = (varias ? `el ${x.iso.slice(8)}/${x.iso.slice(5,7)} ` : '') + `de ${x.desde} a ${x.hasta} hs`;
    return x.que==='clase' ? `hay ${x.detalle || 'una clase'}${x.prof ? ` (${x.prof})` : ''} ${cuando}`
      : x.que==='sueros' ? `hay agenda de sueroterapia ${cuando}`
      : x.que==='bloque' ? `es el bloque de ${x.prof} ${cuando}`
      : x.que==='bloqueo' ? `está bloqueado${x.propio && x.detalle ? ` (${x.detalle})` : x.prof ? ` por ${x.prof}` : (x.detalle ? ` (${x.detalle})` : '')} ${cuando}`
      : `está ocupado por ${x.prof || 'otro turno'} ${cuando}`;
  }).filter(t=> !vistos.has(t) && vistos.add(t));
  return `En ese horario, en ${lugar}: ${txt.slice(0,4).join('; ')}${txt.length>4 ? ` y ${txt.length-4} más` : ''}.`;
}
const AG_MSG_RECEP = ' Para poder continuar, por favor comunicate con recepción.';
// aceptados: avisos que Fede, Pedro o recepción ya confirmaron en este mismo guardado
async function agRevisarLugar(p, excluirId, aceptados){
  const esProfe = !!agCfg(), bq = p.tipo==='bloqueo';
  const fechas = agFechasDe(p);
  const data = await agTraer(p.fechaISO, fechas[fechas.length-1] || p.fechaISO);
  const lista = agConflictos(p, data, excluirId), clases = lista.filter(x=> x.que==='clase');
  if(clases.length){ await ummAviso(agTxtConflictos(clases, p) + ' No se puede agendar encima.' + (esProfe ? AG_MSG_RECEP : '')); return false; }   // clase de Bienestar: para nadie
  if(bq && !esProfe) return true;
  if(esProfe){
    const ajenos = lista.filter(x=> !x.propio);
    if(ajenos.length){ await ummAviso(agTxtConflictos(ajenos, p) + AG_MSG_RECEP); return false; }
    if(!agDentroDeBloque(p.fechaISO, p.consul, p.desde, p.hasta, data.cambios)){ await ummAviso(AG_MSG_FUERA); return false; }
  }
  const avisos = bq ? [] : lista;   // para un profesional acá quedan solo sus propios bloqueos
  if(avisos.length){
    const msg = agTxtConflictos(avisos, p);
    if(!aceptados.has(msg)){ if(!await ummConfirm(msg + ' ¿Agendar igual?', {si:'Agendar igual', no:'Volver'})) return false; aceptados.add(msg); }
  }
  return true;
}
/* Candado (agendaCandado/agenda, campo v): cada guardado sube el número. Si entre el control y el guardado alguien más guardó algo,
   el número cambió: no se escribe y se vuelve a controlar. Así dos personas a la vez no pueden tomar el mismo lugar. */
const agCandado = ()=> db.collection('agendaCandado').doc('agenda');
const agCandadoV = s=> (s.exists && s.data().v) || 0;
async function agGuardarSeguro(p, excluirId, escribir, controlar = true){
  const aceptados = new Set();
  for(let i=0; i<6; i++){
    const v = agCandadoV(await agCandado().get({source:'server'}));
    if(controlar && !await agRevisarLugar(p, excluirId, aceptados)) return false;
    try{
      await db.runTransaction(async tx=>{
        if(agCandadoV(await tx.get(agCandado())) !== v){ const e = new Error('cambio'); e.agCambio = true; throw e; }
        tx.set(agCandado(), {v: v+1, por: currentUser.nombre, en: firebase.firestore.FieldValue.serverTimestamp()});
        escribir(tx);
      });
      return true;
    }catch(e){ if(!e.agCambio) throw e; }
  }
  throw new Error('hay otras personas agendando en este momento. Probá de nuevo.');
}
const agTxtError = e=> /offline|unavailable|network/i.test((e.code||'')+' '+(e.message||'')) ? 'no hay conexión a internet. No se guardó nada.' : (e.message||e);
// profesionales, al tocar la grilla: por qué no pueden agendar ahí ('' = pueden). El control completo se hace al guardar
function agMotivoNo(iso, c, m){
  const bs = agBloquesDe(agDeISO(iso)).filter(b=> agLugaresBloque(b).includes(c) && m >= agMin(b.d) && m < agMin(b.h));
  const aj = bs.find(b=> !agBloqueEsMio(b));
  if(aj) return agTxtConflictos([{iso, que: aj.p===AG_SUE ? 'sueros' : 'bloque', prof:aj.p, desde:aj.d, hasta:aj.h}], {consul:c}) + AG_MSG_RECEP;
  return agSinBloques() || bs.length ? '' : AG_MSG_FUERA;
}
/* Lo que hay de otros en ese lugar, como recuadro gris con el nombre del profesional y nada más (sin paciente).
   Si ya está dentro de un bloque gris o de sueroterapia no se repite. Para Fede y Pedro: solo los sueros que se aplican en C3 / BL fuera de su bloque */
function agAjenos(iso, c, bDia){
  const cfg = agCfg();
  if(!cfg && !AG_ESP_COMPARTIDOS.includes(c)) return [];
  const tapan = agBloquesDe(agDeISO(iso)).filter(b=> agLugaresBloque(b).includes(c) && (b.p===AG_SUE || agBloqueAjeno(b)));
  return [...(cfg ? agLug : agTurnos).filter(t=> t.fechaISO===iso), ...(cfg ? agLugSeries : agSeries).filter(t=> agOcurre(t, iso))]
    .filter(t=> agLugaresTurno(t).includes(c) && (cfg ? !(t.prof && agPermitido(t.prof)) : (t.prof===AG_SUE && !agEsBloqueo(t))))
    .filter(t=> !(cfg && agEsp && t.prof===AG_SUE && agPermitido(t.prof)))
    .filter(t=> !tapan.some(b=> agMin(b.d) <= agMin(t.desde) && agMin(b.h) >= agMin(t.hasta)))
    .map(t=> ({tipo:'bloqueo', _ajeno:true, consul:c, fechaISO:iso, desde:t.desde, hasta:t.hasta, detalle: t.prof===AG_SUE ? `SUEROTERAPIA EN ${c}` : (t.prof || t.detalle || 'OCUPADO'), estado:'activo'}));
}
async function agCancelarTurno(){
  if(agCfg() && !agPuedeAgendar()){ ummAviso('No tenés permiso para cambiar este turno.'); return; }
  if(!agEditId) return;
  const bq = agTipo==='bloqueo';
  const ok = await ummConfirm(bq ? '¿Quitar este bloqueo?' : agEsClase() ? '¿Quitar esta clase?' : '¿Cancelar este turno? Deja de verse en la agenda.', {si: bq || agEsClase() ? 'Quitar' : 'Cancelar turno', no:'Volver'});
  if(!ok) return;
  try{
    const ref = db.collection('agendaTurnos').doc(agEditId);
    if(agEditOcurr){
      const toda = await ummConfirm(bq ? 'Este bloqueo se repite. ¿Lo quito solo de este día o toda la serie?' : agEsLibre() ? 'Este turno se repite. ¿Lo cancelo solo de este día o toda la serie?' : 'Esta clase se repite. ¿La quito solo de este día o toda la serie?', {si:'Toda la serie', no:'Solo este día'});
      if(!toda){ const dia = firebase.firestore.FieldValue.arrayUnion(agEditOcurr), b = db.batch(); b.update(ref, {excepciones: dia, modificadoPor: currentUser.nombre}); b.update(agLugares().doc(agEditId), {excepciones: dia}); await b.commit(); agCerrarTurno(); return; }
    }
    const b = db.batch();
    b.update(ref, {estado:'cancelado', canceladoPor: currentUser.nombre, canceladoEn: firebase.firestore.FieldValue.serverTimestamp()});
    b.update(agLugares().doc(agEditId), {estado:'cancelado'});
    await b.commit();
    agCerrarTurno();
  }catch(e){ console.error(e); alert('No se pudo: ' + (e.message||e)); }
}

/* ---------- modal bloque ----------
   modo 'dia':  desde el Calendario, cambia solo ese día (no toca el mapa de Ocupación)
   modo 'plan': desde Ocupación, cambia el mapa (Semana N, día)                      */
let agBloqueEdit = null;   // bloque que se está modificando (null = nuevo)
let agBloqueModo = 'dia', agBloqueSW = null;   // en modo plan: {s, w}
function agAbrirBloque(b, pre, modo='dia'){
  agBloqueEdit = b || null; agBloqueModo = modo;
  const d = b || pre || {fechaISO: agISO(agFecha), c:'C1', d:'08:00', h:'12:00', p:''};
  agBloqueSW = modo==='plan' ? {s: d._sem, w: d._w, ym: agYM()} : null;
  document.getElementById('agbTitulo').textContent = (b ? 'Modificar bloque' : 'Nuevo bloque') + (modo==='plan' ? ' · mapa de ocupación' : (agEsp ? ' · ' + agEsp : ''));
  document.getElementById('agbFechaWrap').classList.toggle('col-hidden', modo==='plan');
  document.getElementById('agbDonde').classList.toggle('col-hidden', modo!=='plan');
  if(modo==='plan') document.getElementById('agbDondeTxt').textContent = `Semana ${d._sem} · ${AG_DIAS[d._w-1]} · desde ${agMesTxt(agBloqueSW.ym)}`;
  else document.getElementById('agbFecha').value = d.fechaISO;
  document.querySelectorAll('#agbCons [data-c]').forEach(x=> x.classList.toggle('on', (d.c||'C1')==='ambos' || x.dataset.c===(d.c||'C1')));
  document.getElementById('agbCons').closest('.field').classList.toggle('col-hidden', !!agEsp);   // en C3 el bloque es de C3
  document.getElementById('agbProf').value = d.p || '';
  document.getElementById('agbEtiq').value = d.e || '';
  const paso = modo==='plan' ? 60 : 30;
  document.getElementById('agbDesde').innerHTML = agOpcionesHora(d.d, paso);
  document.getElementById('agbHasta').innerHTML = agOpcionesHasta(d.d, d.h, paso);
  document.getElementById('agbQuitar').classList.toggle('col-hidden', !b);
  document.getElementById('agbAviso').textContent = modo==='plan'
    ? `Vale desde ${agMesTxt(agBloqueSW.ym)} en adelante; los meses anteriores quedan como están. El calendario no se toca.`
    : 'Los cambios valen desde la fecha elegida; lo anterior queda como estaba. El mapa de ocupación no se toca.';
  document.getElementById('agbAlcanceWrap').classList.toggle('col-hidden', modo==='plan');
  document.getElementById('agbAlcance').value = 'dia';
  if(modo!=='plan') agPintarAlcance();
  document.getElementById('overlayAgBloque').classList.add('show');
  if(!b) setTimeout(()=> document.getElementById('agbProf').focus(), 50);
}
const agCerrarBloque = ()=> document.getElementById('overlayAgBloque').classList.remove('show');
// Ocupación: aplica el cambio en el mes ym y, si ya hay meses posteriores con cambios propios, también en ellos (salvo donde ese bloque ya se había cambiado)
async function agGuardarPlanMes({s, w, ym}, orig, nuevo){
  const ref = db.collection('agendaBloques').doc('_planMeses');
  const meses = await db.runTransaction(async t=>{
    const d = await t.get(ref), m = JSON.parse(JSON.stringify((d.exists && d.data().meses) || {}));
    if(!m[ym]) m[ym] = JSON.parse(JSON.stringify(agPlanDe(ym, m)));
    Object.keys(m).filter(k=> k>=ym).forEach(k=>{
      const sem = m[k][s] = m[k][s] || {}, l = sem[w] = sem[w] || [], i = orig ? l.findIndex(x=> agMismo(x, orig)) : -1;
      if(k>ym && orig && i<0) return;
      if(i>=0) l.splice(i, 1);
      if(nuevo && !(k>ym && l.some(x=> (x.c===nuevo.c || x.c==='ambos' || nuevo.c==='ambos') && agMin(x.d) < agMin(nuevo.h) && agMin(nuevo.d) < agMin(x.h)))) l.push(agLimpio(nuevo));
      else if(nuevo && i>=0) l.push(agLimpio(orig));   // en un mes posterior no entra: queda como estaba
    });
    t.set(ref, {meses:m, modificadoPor: currentUser.nombre, modificadoEn: firebase.firestore.FieldValue.serverTimestamp()});
    return m;
  });
  agPlanMeses = meses;
}
async function agGuardarPlantilla(doc, nuevo){
  await db.collection('agendaBloques').doc(doc).set({semanas: nuevo, modificadoPor: currentUser.nombre, modificadoEn: firebase.firestore.FieldValue.serverTimestamp()});
  agCal = nuevo;
}
// Aplica (desplegable, 15/12/2026): solo este día / siempre el 1er (2do…) miércoles / todos los miércoles
function agPintarAlcance(){
  const f = document.getElementById('agbFecha').value;
  const d = f ? agDeISO(f) : null, w = d ? d.getDay() : 0, ok = !!d && (agConFinde() || (w>=1 && w<=5));
  const sel = document.getElementById('agbAlcance');
  const dia = ok ? ['domingo',...AG_DIAS.map(x=> x.toLowerCase()),'sábado'][w] : '';
  const ord = ok ? ['1er','2do','3er','4to'][agSemanaDe(d)-1] : '';
  sel.querySelector('[value="siempre"]').textContent = ok ? `Siempre el ${ord} ${dia} del mes, desde el ${d.getDate()}/${d.getMonth()+1}` : 'Siempre';
  sel.querySelector('[value="todas"]').textContent = ok ? `Todos los ${dia}${w%6 ? '' : 's'}, desde el ${d.getDate()}/${d.getMonth()+1}` : 'Todas las semanas';
  sel.querySelectorAll('[value="siempre"],[value="todas"]').forEach(o=> o.disabled = !ok);
  if(!ok) sel.value = 'dia';
}
const agLimpio = b=>{ const o = {c:b.c, p:b.p, d:b.d, h:b.h}; if(b.e) o.e = b.e; if(b.col) o.col = b.col; return o; };
async function agAgregarDia(fechaISO, b, tipo){
  await db.collection('agendaBloques').add({fechaISO, tipo, ...agLimpio(b), estado:'activo', creadoPor: currentUser.nombre, creadoEn: firebase.firestore.FieldValue.serverTimestamp()});
}
// clases de Bienestar que quedarían tapadas por un bloque (ese día, o todas las semanas en que se repite)
async function agClasesEnBloque(b, fechaISO, alcance){
  if(!agLugaresBloque(b).includes('BL')) return [];
  const d0 = agDeISO(fechaISO), s = await db.collection('agendaTurnos').where('bien','==',true).get({source:'server'});
  return agDocs(s).filter(t=> t.estado==='activo' && !agMismoProf(t.prof, b.p) && agMin(t.desde) < agMin(b.h) && agMin(b.d) < agMin(t.hasta)
    && (alcance==='dia' ? t.fechaISO===fechaISO : t.fechaISO>=agISO(new Date()) && agDeISO(t.fechaISO).getDay()===d0.getDay() && (alcance==='todas' || agSemanaDe(agDeISO(t.fechaISO))===agSemanaDe(d0))))
    .sort((x, y)=> x.fechaISO.localeCompare(y.fechaISO));
}
async function agGuardarBloque(quitar){
  const modo = agBloqueModo, orig = agBloqueEdit;
  const fechaISO = modo==='dia' ? document.getElementById('agbFecha').value : '';
  const alcance = modo==='dia' ? document.getElementById('agbAlcance').value : 'dia';
  const siempre = alcance==='siempre' || alcance==='todas';
  let nuevo = null;
  if(!quitar){
    let p = document.getElementById('agbProf').value.trim();
    if(agEsp){ const ok = agProfsEsp().find(x=> agSinAc(x)===agSinAc(p)); if(ok) p = ok; }
    const consB = agEsp ? [agEsp] : [...document.querySelectorAll('#agbCons .on')].map(x=> x.dataset.c);
    if(!consB.length){ alert('Elegí el consultorio (C1, C2 o los dos).'); return; }
    nuevo = {c: consB.length===2 ? 'ambos' : consB[0], p, d:document.getElementById('agbDesde').value, h:document.getElementById('agbHasta').value, e:document.getElementById('agbEtiq').value.trim()};
    if(orig && orig.col && orig.p===p) nuevo.col = orig.col;
    if(modo==='dia' && !fechaISO){ alert('Elegí la fecha.'); return; }
    if(!p || !(agEsp ? agProfsEsp() : agProfs()).includes(p)){ alert(agEsp ? `Elegí la profesional de la lista de ${agEsp}.` : 'Elegí el profesional / área de la lista (como está cargado en el sistema).'); return; }
    if(agMin(nuevo.h) <= agMin(nuevo.d)){ alert('El "hasta" tiene que ser después del "desde".'); return; }
    const otros = modo==='plan' ? ((agPlanDe(agBloqueSW.ym)[agBloqueSW.s]||{})[agBloqueSW.w]||[]) : agBloquesDe(agDeISO(fechaISO));
    const pisa = otros.filter(x=> (modo==='plan' ? (x.c===nuevo.c || x.c==='ambos' || nuevo.c==='ambos') : agSeCruzan(agLugaresBloque(x), agLugaresBloque(nuevo))) && !(orig && agMismo(x,orig)) && agMin(x.d) < agMin(nuevo.h) && agMin(nuevo.d) < agMin(x.h));
    if(pisa.length && !await ummConfirm(`Se pisa con ${pisa.map(x=> x.p+' '+agHoraTxt(x.d)+'–'+agHoraTxt(x.h)).join(', ')} en ${nuevo.c==="ambos"?"C1 y C2":nuevo.c}. ¿Guardar igual?`, {si:'Guardar igual', no:'Volver'})) return;
  } else {
    if(!await ummConfirm(modo==='plan' ? `Se quita el bloque del mapa de ocupación desde ${agMesTxt(agBloqueSW.ym)} en adelante. ¿Seguir?` : siempre ? `Se quita el bloque del calendario en todas las semanas que corresponden, desde el ${agDeISO(fechaISO).getDate()}/${agDeISO(fechaISO).getMonth()+1} en adelante. Lo anterior queda como estaba. ¿Seguir?` : 'Se quita el bloque solo de este día del calendario. ¿Seguir?', {si:'Quitar', no:'Volver'})) return;
  }
  if(nuevo && modo==='dia'){
    // turnos de otros profesionales que ya están dados en ese lugar y horario
    let dados = [];
    try{ const data = await agTraer(fechaISO, fechaISO); dados = agConflictos({fechaISO, consul:nuevo.c, prof:nuevo.p, desde:nuevo.d, hasta:nuevo.h}, {...data, cambios:[]}, null).filter(x=> x.que==='turno'); }catch(e){ console.warn('turnos del bloque', e); }
    // sobre una clase de Bienestar no se guarda (salvo que el bloque sea del mismo profesional)
    let cl = []; try{ cl = await agClasesEnBloque(nuevo, fechaISO, alcance); }catch(e){ alert('No se pudo controlar el lugar: ' + agTxtError(e)); return; }
    if(cl.length){ await ummAviso(`En BL hay ${cl.slice(0,3).map(t=> `${t.detalle} el ${agDeISO(t.fechaISO).getDate()}/${agDeISO(t.fechaISO).getMonth()+1} de ${t.desde} a ${t.hasta} hs`).join(', ')}${cl.length>3 ? ` y ${cl.length-3} más` : ''}. No se puede poner un bloque encima.`); return; }
    if(dados.length && !await ummConfirm(`Ese día ya hay turnos de otros en ese horario: ${dados.slice(0,4).map(x=> x.prof+' '+x.desde+' hs').join(', ')}${dados.length>4?'…':''}. ¿Guardar el bloque igual?`, {si:'Guardar igual', no:'Volver'})) return;
  }
  const btn = document.getElementById('agbGuardar'); btn.disabled = true;
  try{
    if(modo==='plan'){
      await agGuardarPlanMes(agBloqueSW, orig, nuevo);
    } else if(siempre){
      const d = agDeISO(fechaISO), s = agSemanaDe(d), w = d.getDay();
      const cal = JSON.parse(JSON.stringify(agCal));
      const semanas = alcance==='todas' ? [1,2,3,4] : [s];   // "todos los miércoles": las 4 semanas del mes
      const mismoLugar = orig && orig._src==='cal' && orig._w===w && (alcance==='todas' || orig._sem===s);
      if(orig && orig._src==='cal' && !mismoLugar) agCambiarFijo(cal, orig._sem, orig._w, orig, null, orig.fechaISO || fechaISO);   // se pasó a otro día: el viejo termina ahí
      semanas.forEach(k=> agCambiarFijo(cal, k, w, mismoLugar || (orig && orig._src==='dia' && alcance==='todas') ? orig : null, nuevo, fechaISO));
      if(orig && orig._src==='dia') await db.collection('agendaBloques').doc(orig._id).update({estado:'anulado', anuladoPor: currentUser.nombre});
      await agGuardarPlantilla('_calendario', cal);
      agFecha = d;
    } else {
      // (15/12/2026) si el bloque queda igual al fijo del calendario, no se registra cambio (así no queda rayado)
      const igual = (a, b)=> a && b && agMismo(a, b) && (a.e||'')===(b.e||'') && (a.col||'')===(b.col||'');
      const quitaIgual = nuevo && orig && orig._src==='dia' ? agCambios.find(x=> x.fechaISO===fechaISO && x.tipo==='quita' && x.estado!=='anulado' && igual(x, nuevo)) : null;
      if(orig && orig._src==='cal' && nuevo && igual(orig, nuevo) && orig.fechaISO===fechaISO){ /* nada cambió */ }
      else if(quitaIgual){
        // volvió a quedar como el fijo: se anulan el agregado y la quita de ese día
        await db.collection('agendaBloques').doc(orig._id).update({estado:'anulado', anuladoPor: currentUser.nombre});
        await db.collection('agendaBloques').doc(quitaIgual.id).update({estado:'anulado', anuladoPor: currentUser.nombre});
      }
      else if(orig && orig._src==='dia'){
        if(nuevo) await db.collection('agendaBloques').doc(orig._id).update({...agLimpio(nuevo), fechaISO, e: nuevo.e||'', modificadoPor: currentUser.nombre});
        else await db.collection('agendaBloques').doc(orig._id).update({estado:'anulado', anuladoPor: currentUser.nombre});
      } else {
        if(orig) await agAgregarDia(orig.fechaISO, orig, 'quita');
        if(nuevo) await agAgregarDia(fechaISO, nuevo, 'agrega');
      }
      agFecha = agDeISO(fechaISO);
    }
    if(modo!=='plan') await agCandado().set({v: firebase.firestore.FieldValue.increment(1), por: currentUser.nombre}, {merge:true});   // quien esté agendando justo ahora vuelve a controlar
    agCerrarBloque(); agMostrar();
  }catch(e){ console.error(e); alert('No se pudo guardar el bloque: ' + (e.message||e)); }
  btn.disabled = false;
}

/* ---------- eventos ---------- */
(function(){
  const $ = id=> document.getElementById(id);
  document.querySelectorAll('#vistaAgenda [data-agsub]').forEach(b=> b.onclick = ()=>{ const v = b.dataset.agsub;
    if((v==='esp-SL' || v==='esp-CO') && (puedeVerBienestar() || bnMio())){ bnIr(v.slice(4).toLowerCase()); return; }   // las clases están en Bienestar
    if(v.startsWith('esp-')){ agSub = 'agenda'; agEsp = v.slice(4); } else { agSub = v; agEsp = ''; } if(!agConFinde() && agFecha.getDay()===0) agFecha = agSumar(agFecha, 1); agMostrar(); });
  const mover = s=>{
    if(agSub==='ocup') agFecha = new Date(agFecha.getFullYear(), agFecha.getMonth()+s, 1);
    else if(agVista==='mes') agFecha = new Date(agFecha.getFullYear(), agFecha.getMonth()+s, 1);
    else if(agMovil() || agVista==='dia'){ let d = agSumar(agFecha, s); while(d.getDay()===0 && !agConFinde()) d = agSumar(d, s); agFecha = d; }
    else agFecha = agSumar(agFecha, 7*s);
    agMostrar();
  };
  document.querySelectorAll('#agVistas [data-v]').forEach(b=> b.onclick = ()=>{ agVista = b.dataset.v; agMostrar(); });
  $('agPrev').onclick = ()=> mover(-1);
  $('agNext').onclick = ()=> mover(1);
  $('agHoy').onclick = ()=>{ if(agSub==='agenda'){ agFecha = agHoyV(); agVista = 'dia'; } else agFecha = agHoy(); agMostrar(); };
  $('agPeriodo').onclick = ()=>{ const i = $('agSalto'); i.value = agISO(agFecha); try{ i.showPicker(); }catch(_){ i.focus(); i.click(); } };
  $('agSalto').onchange = e=>{ if(e.target.value){ agFecha = agDeISO(e.target.value); agMostrar(); } };
  const fechaNueva = ()=> agISO(agMovil() || agVista!=='semana' || agDiasVisibles().some(d=> agISO(d)===agISO(new Date())) ? agFecha : agLunes(agFecha));
  $('agNuevoBloqueo').onclick = ()=>{ agAbrirTurno(null, {fechaISO: fechaNueva(), consul:'C1', desde:'09:00'}); agSetTipo('bloqueo'); };
  $('agNuevoBloque').onclick = ()=> agAbrirBloque(null, {fechaISO: fechaNueva(), c: agEsp || 'C1', d:'08:00', h:'12:00', p:''});
  // ojito
  $('agOjo').onclick = e=>{ e.stopPropagation(); const pop = $('agOjoPop'); const abrir = pop.classList.contains('col-hidden'); if(abrir) agListaOjo(); pop.classList.toggle('col-hidden', !abrir); };
  $('agOjoPop').addEventListener('click', e=> e.stopPropagation());
  document.addEventListener('click', ()=> $('agOjoPop').classList.add('col-hidden'));
  // turno
  $('closeAgTurno').onclick = agCerrarTurno;
  $('agtVolver').onclick = agCerrarTurno;
  $('agtGuardar').onclick = agGuardarTurno;
  $('agtCancelarTurno').onclick = agCancelarTurno;
  $('agtFicha').onclick = async ()=>{
    const nombre = $('agtPac').value.trim();
    const p = pacientesFullList.find(x=> mismoPaciente(x.nombreCompleto, nombre));
    if(!p){ alert('Ese paciente no está en la lista de pacientes.'); return; }
    if(p.soloNombre && !await pacCompletar(p)) return;   // profesionales: la ficha se pide recién al abrirla
    abrirFichaPaciente(p.id);
  };
  // BL: el formulario cambia si el turno es de una licenciada (nombre libre) o de otro profesional
  function libreBL(){ if(agEsp==='BL' && agTipo!=='bloqueo') agSetTipo(agTipo); }
  const profDeBloque = ()=>{ if(!agConBloques() || agCfg()) return; if(!agEditId && !$('agtProf').dataset.tocado){ $('agtProf').value = agProfDelBloque($('agtFecha').value, agEsp || (document.querySelector('#agtCons .on')||{dataset:{}}).dataset.c||'C1', $('agtDesde').value);   /* en C3 busca el bloque de C3 (antes tomaba el de C1) */ agPintarSala(); libreBL(); } };
  document.querySelectorAll('#agtCons [data-c]').forEach(b=> b.onclick = ()=>{ document.querySelectorAll('#agtCons [data-c]').forEach(x=> x.classList.toggle('on', x===b)); if(b.dataset.c!=='ambos') profDeBloque(); });
  document.querySelectorAll('#agtEstado [data-e]').forEach(b=> b.onclick = ()=> document.querySelectorAll('#agtEstado [data-e]').forEach(x=> x.classList.toggle('on', x===b)));
  document.querySelectorAll('#agtDur [data-d]').forEach(b=> b.onclick = ()=>{ agDurTocada = true; agSetDur(b.dataset.d==='otro' ? 'otro' : Number(b.dataset.d)); });
  $('agtProf').addEventListener('input', ()=> $('agtProf').dataset.tocado = '1');
  $('agtDesde').onchange = ()=>{ agSetDur(agDur); profDeBloque(); };
  $('agtFecha').onchange = profDeBloque;
  // Enter NUNCA guarda el turno (solo el botón Guardar): en paciente/tratamiento elige la 1ª opción de la lista
  // (lo hace attachAutocomplete); si no hay lista queda lo escrito y se cierra el desplegable
  $('overlayAgTurno').addEventListener('keydown', e=>{
    if(e.key!=='Enter' || !e.target.matches('input, select')) return;
    e.preventDefault();
    const dd = e.target.closest('.ac-wrap')?.querySelector('.ac-dropdown'); if(dd) dd.classList.remove('show');
  });
  attachAutocomplete($('agtPac'), ()=> agTipo==='bloqueo' || agEsLibre() ? [] : pacienteRegistry);
  document.querySelectorAll('#agtSala [data-s]').forEach(b=> b.onclick = ()=>{ document.querySelectorAll('#agtSala [data-s]').forEach(x=> x.classList.toggle('on', x===b)); $('agtSala').classList.remove('falta'); });
  $('agtProf').addEventListener('input', agPintarSala); $('agtProf').addEventListener('change', agPintarSala);
  $('agtProf').addEventListener('input', libreBL); $('agtProf').addEventListener('change', libreBL);
  $('agNuevoTurno').onclick = ()=> agAbrirTurno(null, {fechaISO: agISO(agFecha), consul:'C1', desde:'09:00', libre:true});
  $('agtWaAgendado').onclick = ()=> agEnviarWA('agendado');
  $('agtWaConfirmar').onclick = ()=> agEnviarWA('confirmacion');
  // "+" nuevo paciente: abre la ficha de paciente nuevo; al crearlo queda puesto en el turno
  $('agtPacNuevo').onclick = ()=>{
    const escrito = $('agtPac').value.trim();
    window.pfAlCrear = nombre=>{ $('agtPac').value = nombre; $('agtPac').focus(); };
    abrirFichaPaciente(null);
    if(escrito && escrito.includes(',')){ const [ap, ...no] = escrito.split(','); $('pfApellido').value = ap.trim(); $('pfNombreIn').value = no.join(',').trim(); }
    else if(escrito) $('pfApellido').value = escrito;
  };
  document.querySelectorAll('#agtTipo [data-t]').forEach(b=> b.onclick = ()=> agSetTipo(b.dataset.t));
  $('agtRepite').onchange = agPintarRep;
  attachAutocomplete($('agtProf'), ()=> agEsp ? agProfsEsp() : agProfs());
  attachAutocomplete($('agtTrat'), ()=> agTratamientosDe($('agtProf').value.trim()));
  document.querySelectorAll('#agtVisita [data-ic]').forEach(x=> x.innerHTML = AG_VISITA[x.dataset.ic]);
  document.querySelectorAll('#agtVisita [data-v]').forEach(b=> b.onclick = ()=>{ b.classList.toggle('on'); document.getElementById('agtVisita').classList.remove('falta'); });
  // bloque
  $('closeAgBloque').onclick = agCerrarBloque;
  $('agbVolver').onclick = agCerrarBloque;
  $('agbGuardar').onclick = ()=> agGuardarBloque(false);
  $('agbQuitar').onclick = ()=> agGuardarBloque(true);
  $('agbFecha').onchange = agPintarAlcance;
  $('agbDesde').onchange = ()=>{ const h = $('agbHasta').value, de = $('agbDesde').value; $('agbHasta').innerHTML = agOpcionesHasta(de, agMin(h) > agMin(de) ? h : agHHMM(Math.min(agMin(de)+240, AG_FIN*60)), agBloqueModo==='plan' ? 60 : 30); };
  document.querySelectorAll('#agbCons [data-c]').forEach(b=> b.onclick = ()=> b.classList.toggle('on'));   // C1, C2 o los dos
  attachAutocomplete($('agbProf'), ()=> agEsp ? agProfsEsp() : agProfs());
  // swipe en celular
  agDeslizar($('agCal'), ()=> true, mover);
  let ancho = agMovil();
  window.addEventListener('resize', ()=>{ if(agMovil()!==ancho){ ancho = agMovil(); if(vistaActual==='agenda') agMostrar(); } });
  setInterval(()=>{ if(vistaActual==='agenda' && agSub==='agenda' && !document.querySelector('#overlayAgTurno.show, #overlayAgBloque.show')) agRenderCal(); }, 5*60*1000);
})();
