/* =====================================================================
   AGENDA (por ahora solo Fede)
   - Agenda: semana L–V (PC, 10 columnas C1|C2) o un día (celular)
   - Ocupación: mapa de los bloques fijos de cada profesional (Semana 1–4)
   Regla de semana: cada día se cuenta por su ocurrencia en el mes
   (1er lunes = semana 1, ...). La 5ª ocurrencia repite la semana 1.
   Bloques:
   - plantilla (agendaBloques/_plan): los bloques fijos de Semana 1–4
   - cambios de un día (agendaBloques con fechaISO): tipo 'agrega' o 'quita'
   ===================================================================== */
const AG_INI = 8, AG_FIN = 20;          // horario del centro
const AG_SLOT = 30;                     // minutos por fila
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
const agEtiqueta = b=> b.p + (b.e ? ' · ' + b.e : '');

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
let agTurnos = [];
let agPlan = agPlanDefecto();          // mapa de Ocupación (agendaBloques/_plan): solo de referencia
let agCal = agPlanDefecto();           // plantilla del Calendario (agendaBloques/_calendario): independiente del mapa
let agUnsubCal = null;
let agCambios = [];                     // bloques de un día (semana visible)
let agUnsub = null, agUnsubB = null, agUnsubPlan = null, agRango = '';
let agEditId = null;
let agOcultos = new Set((()=>{ try{ return JSON.parse(localStorage.getItem('agOcultos')||'[]'); }catch(_){ return []; } })());
const agMovil = ()=> window.matchMedia('(max-width: 760px)').matches;
const agVisible = p=> !p || !agOcultos.has(p);

function agBloquesDe(d){
  const w = d.getDay(); if(w<1 || w>5) return [];
  const iso = agISO(d), sem = agSemanaDe(d);
  const delDia = agCambios.filter(x=> x.fechaISO===iso && x.estado!=='anulado');
  const quitas = delDia.filter(x=> x.tipo==='quita');
  const base = ((agCal[sem]||{})[w] || []).map((b,i)=> ({...b, _src:'cal', _sem:sem, _w:w, _i:i}))
    .filter(b=> !quitas.some(q=> agMismo(q,b)));
  const agrega = delDia.filter(x=> x.tipo==='agrega').map(x=> ({c:x.c, p:x.p, d:x.d, h:x.h, e:x.e||'', col:x.col||'', _src:'dia', _id:x.id}));
  return [...base, ...agrega];
}
function agDiasVisibles(){
  if(agMovil()) return [new Date(agFecha.getFullYear(), agFecha.getMonth(), agFecha.getDate())];
  const l = agLunes(agFecha); return [0,1,2,3,4].map(i=> agSumar(l,i));
}
function agTodasLasAgendas(){
  const s = new Set();
  [agPlan, agCal].forEach(pl=> Object.values(pl).forEach(sem=> Object.values(sem).forEach(l=> (l||[]).forEach(b=> s.add(b.p)))));
  agCambios.forEach(x=> { if(x.tipo==='agrega' && x.estado!=='anulado') s.add(x.p); });
  return [...s].sort((a,b)=> a.localeCompare(b));
}

function agSuscribir(){
  if(!agUnsubPlan){
    agUnsubPlan = db.collection('agendaBloques').doc('_plan').onSnapshot(s=>{
      if(s.exists && s.data().semanas) agPlan = s.data().semanas;
      if(vistaActual==='agenda') agRender();
    }, e=> console.error('agenda plan', e));
    agUnsubCal = db.collection('agendaBloques').doc('_calendario').onSnapshot(s=>{
      if(s.exists && s.data().semanas) agCal = s.data().semanas;
      if(vistaActual==='agenda') agRender();
    }, e=> console.error('agenda calendario', e));
  }
  const l = agLunes(agFecha);
  const desde = agISO(l), hasta = agISO(agSumar(l,6));
  const clave = desde+'|'+hasta;
  if(clave===agRango && agUnsub) return;
  if(agUnsub){ agUnsub(); agUnsub = null; }
  if(agUnsubB){ agUnsubB(); agUnsubB = null; }
  agRango = clave;
  agUnsub = db.collection('agendaTurnos').where('fechaISO','>=',desde).where('fechaISO','<=',hasta)
    .onSnapshot(s=>{
      agTurnos = s.docs.map(d=> ({id:d.id, ...d.data()})).filter(t=> t.estado!=='cancelado');
      if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
    }, e=> console.error('agenda', e));
  agUnsubB = db.collection('agendaBloques').where('fechaISO','>=',desde).where('fechaISO','<=',hasta)
    .onSnapshot(s=>{
      agCambios = s.docs.map(d=> ({id:d.id, ...d.data()}));
      if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
    }, e=> console.error('agenda bloques', e));
}

function agRender(){ if(agSub==='agenda') agRenderCal(); else agRenderOcup(); agPintarOjo(); }
function agMostrar(){
  agSuscribir();
  document.querySelectorAll('#agSubTabs [data-agsub]').forEach(b=> b.classList.toggle('active', b.dataset.agsub===agSub));
  document.getElementById('agCal').classList.toggle('col-hidden', agSub!=='agenda');
  document.getElementById('agOcup').classList.toggle('col-hidden', agSub!=='ocup');
  document.getElementById('agAcciones').classList.toggle('invisible', agSub!=='agenda');
  document.getElementById('agHoy').textContent = agSub==='agenda' ? 'Hoy' : 'Este mes';
  agRender();
}

function agPeriodoTxt(){
  if(agSub==='ocup'){ const m = AG_MESES[agFecha.getMonth()]; return `${m[0].toUpperCase()+m.slice(1)} ${agFecha.getFullYear()}`; }
  if(agMovil()){
    const d = agFecha;
    return `${AG_DIAS_C[(d.getDay()+6)%7]} ${d.getDate()} de ${AG_MESES[d.getMonth()]}`;
  }
  const l = agLunes(agFecha), v = agSumar(l,4);
  return l.getMonth()===v.getMonth()
    ? `${l.getDate()} – ${v.getDate()} de ${AG_MESES[v.getMonth()]} ${v.getFullYear()}`
    : `${l.getDate()} ${AG_MESES[l.getMonth()].slice(0,3)} – ${v.getDate()} ${AG_MESES[v.getMonth()].slice(0,3)} ${v.getFullYear()}`;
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
  const b = agBloquesDe(agDeISO(t.fechaISO)).find(b=> b.c===t.consul && agMin(t.desde) >= agMin(b.d) && agMin(t.desde) < agMin(b.h));
  return b ? agEstilo(b).c : (t.prof ? agEstilo({p:t.prof}).c : '#b69a62');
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

let agBloquesPintados = [];
function agRenderCal(){
  document.getElementById('agPeriodo').textContent = agPeriodoTxt();
  const dias = agDiasVisibles();
  const movil = agMovil();
  const hoy = agISO(new Date());
  const filas = (AG_FIN-AG_INI)*60/AG_SLOT;
  const cont = document.getElementById('agCal');
  agBloquesPintados = [];
  let tabsDia = '';
  if(movil){
    const l = agLunes(agFecha);
    tabsDia = `<div class="ag-diatabs">${[0,1,2,3,4,5].map(i=>{ const d = agSumar(l,i), iso = agISO(d);
      return `<button type="button" class="ag-diatab${iso===agISO(agFecha)?' on':''}${iso===hoy?' hoy':''}" data-f="${iso}"><span>${AG_DIAS_C[i]}</span><b>${d.getDate()}</b></button>`; }).join('')}</div>`;
  }
  const cabDias = dias.map(d=>{ const iso = agISO(d);
    return `<div class="ag-cabdia${iso===hoy?' hoy':''}" style="grid-column:span 2"><span class="ag-cd-n">${AG_DIAS_C[(d.getDay()+6)%7]} <b>${d.getDate()}</b></span></div>`; }).join('');
  const cabCons = dias.map(()=> `<div class="ag-cabc">C1</div><div class="ag-cabc">C2</div>`).join('');
  let horas = '';
  for(let i=0;i<filas;i++){ const m = AG_INI*60 + i*AG_SLOT; horas += `<div class="ag-hora${m%60?' media':''}">${m%60 ? '' : agHora(m)}</div>`; }
  const cols = dias.map(d=>{
    const iso = agISO(d);
    return ['C1','C2'].map(c=>{
      const bVis = agBloquesDe(d).filter(b=> b.c===c && agVisible(b.p));
      const bloques = bVis.map(b=>{
        const E = agEstilo(b);
        const top = (agMin(b.d)-AG_INI*60)/AG_SLOT, h = (agMin(b.h)-agMin(b.d))/AG_SLOT;
        const k = agBloquesPintados.push({...b, fechaISO: iso}) - 1;
        return `<div class="ag-bloque${b._src==='dia'?' cambio':''}" style="--t:${top};--h:${h};--c:${E.c}"><button type="button" class="ag-b-nom" data-b="${k}" title="${agEsc(agEtiqueta(b)+' · '+agHoraTxt(b.d)+'–'+agHoraTxt(b.h)+' · tocá para modificar el bloque')}">${agEsc(agEtiqueta(b))}</button></div>`;
      }).join('');
      const turnos = agLanes(agTurnos.filter(t=> t.fechaISO===iso && t.consul===c && agVisible(t.prof))).map(t=>{
        const a = agMin(t.desde), b = agMin(t.hasta);
        const top = (a-AG_INI*60)/AG_SLOT, h = Math.max(b-a, 15)/AG_SLOT;
        const corto = (b-a) <= 30;
        const bajo = bVis.some(x=> agMin(x.d)===a);   // empieza junto con el bloque: deja ver el nombre del bloque arriba
        return `<div class="ag-turno${t.estado==='aconfirmar'?' aconf':''}${corto?' corto':''}${bajo?' bajo':''}" data-id="${t.id}" style="--t:${top};--h:${h};--c:${agColor(t)};--l:${t._lane};--n:${t._n}" title="${agEsc(t.desde+'–'+t.hasta+' · '+(t.paciente||'')+(t.prof?' · '+t.prof:'')+(t.estado==='aconfirmar'?' · a confirmar':''))}"><span class="ag-t-pac">${agEsc(t.paciente||'(sin nombre)')}</span>${corto?'':`<span class="ag-t-h">${agEsc(t.desde)}</span>`}</div>`;
      }).join('');
      return `<div class="ag-col${c==='C2'?' c2':''}" data-f="${iso}" data-c="${c}">${bloques}${turnos}<div class="ag-fantasma"></div></div>`;
    }).join('');
  }).join('');
  let ahora = '';
  const idx = dias.findIndex(d=> agISO(d)===hoy);
  const n = new Date(), mn = n.getHours()*60+n.getMinutes();
  if(idx>=0 && mn>=AG_INI*60 && mn<=AG_FIN*60) ahora = `<div class="ag-ahora" style="--t:${(mn-AG_INI*60)/AG_SLOT};--i:${idx};--k:${dias.length}"></div>`;
  cont.innerHTML = `${tabsDia}<div class="ag-grid" style="--dias:${dias.length};--filas:${filas}">
    <div class="ag-esq"></div>${cabDias}
    <div class="ag-esq2"></div>${cabCons}
    <div class="ag-horas">${horas}</div>
    <div class="ag-cuerpo">${cols}${ahora}</div>
  </div>`;
  // en PC las filas se estiran para que entre todo el día sin scroll
  const grid = cont.querySelector('.ag-grid');
  if(!movil){ const cab = grid.querySelector('.ag-horas').getBoundingClientRect().top - cont.getBoundingClientRect().top; const hf = Math.max(22, Math.floor((cont.clientHeight - cab - 2)/filas)); grid.style.setProperty('--hf', hf+'px'); }
  cont.querySelectorAll('.ag-diatab').forEach(b=> b.onclick = ()=>{ agFecha = agDeISO(b.dataset.f); agMostrar(); });
  cont.querySelectorAll('.ag-col').forEach(col=>{
    const fan = col.querySelector('.ag-fantasma');
    const slotDe = e=>{ const r = col.getBoundingClientRect(); const i = Math.floor((e.clientY - r.top) / (r.height/filas)); return Math.max(0, Math.min(filas-1, i)); };
    col.addEventListener('mousemove', e=>{
      if(e.target.closest('.ag-turno, .ag-b-nom')){ fan.style.display='none'; return; }
      const i = slotDe(e); fan.style.display='block'; fan.style.setProperty('--t', i);
      fan.textContent = '+ ' + agHora(AG_INI*60 + i*AG_SLOT);
    });
    col.addEventListener('mouseleave', ()=> fan.style.display='none');
    col.addEventListener('click', e=>{
      const bn = e.target.closest('.ag-b-nom');
      if(bn){ agAbrirBloque(agBloquesPintados[Number(bn.dataset.b)]); return; }
      const t = e.target.closest('.ag-turno');
      if(t){ agAbrirTurno(agTurnos.find(x=> x.id===t.dataset.id)); return; }
      const i = slotDe(e);
      agAbrirTurno(null, {fechaISO: col.dataset.f, consul: col.dataset.c, desde: agHHMM(AG_INI*60 + i*AG_SLOT)});
    });
  });
}

/* ---------- ocupación ---------- */
let agOcPintados = [];
function agRenderOcup(){
  agOcPintados = [];
  document.getElementById('agPeriodo').textContent = agPeriodoTxt();
  const cont = document.getElementById('agOcup');
  const y = agFecha.getFullYear(), m = agFecha.getMonth();
  // qué fechas del mes caen en cada semana
  const fechasDe = {1:{},2:{},3:{},4:{}};
  const ult = new Date(y, m+1, 0).getDate();
  for(let d=1; d<=ult; d++){ const f = new Date(y,m,d), w = f.getDay(); if(w<1||w>5) continue; const s = agSemanaDe(f); (fechasDe[s][w] = fechasDe[s][w] || []).push(d); }
  const filasN = (AG_FIN-AG_INI)*60/AG_SLOT;
  const total = 5*2*(AG_FIN-AG_INI)*60;
  let html = '';
  for(let s=1; s<=4; s++){
    let ocupadas = 0;
    const celda = {}; // `${w}|${c}|${fila}` -> bloque
    for(let w=1; w<=5; w++) ((agPlan[s]||{})[w]||[]).forEach(b=>{
      ocupadas += agMin(b.h)-agMin(b.d);
      if(!agVisible(b.p)) return;
      for(let m2=agMin(b.d); m2<agMin(b.h); m2+=AG_SLOT){ celda[`${w}|${b.c}|${(m2-AG_INI*60)/AG_SLOT}`] = b; }
    });
    let filas = '';
    for(let f=0; f<filasN; f++){
      const min = AG_INI*60 + f*AG_SLOT;
      let tds = '';
      for(let w=1; w<=5; w++) ['C1','C2'].forEach(c=>{
        const b = celda[`${w}|${c}|${f}`];
        if(!b){ tds += `<td class="lib${c==='C2'?' c2':''}" data-s="${s}" data-w="${w}" data-c="${c}" data-m="${min}"></td>`; return; }
        if(agMin(b.d) !== min && f!==0) return;   // ya cubierto por rowspan
        const E = agEstilo(b);
        const span = (agMin(b.h)-Math.max(agMin(b.d), min))/AG_SLOT;
        const k = agOcPintados.push({...b, _src:'plan', _sem:s, _w:w}) - 1;
        tds += `<td rowspan="${span}" class="${c==='C2'?'c2':''}" data-k="${k}" style="background:${E.bg};color:${E.fg}" title="${agEsc(agEtiqueta(b))}"><span>${agEsc(b.p)}</span>${b.e?`<em>${agEsc(b.e)}</em>`:''}<small>${agHoraTxt(b.d)}–${agHoraTxt(b.h)}</small></td>`;
      });
      filas += `<tr class="${min%60?'media':''}"><th>${min%60?'':min/60}</th>${tds}</tr>`;
    }
    const pct = Math.round(ocupadas/total*100);
    const libres = Math.round((total-ocupadas)/60*10)/10;
    html += `<div class="ag-oc-sem"><div class="ag-oc-cab"><b>Semana ${s}</b><span>${pct}% ocupado · ${String(libres).replace('.',',')} h libres</span></div>
      <div class="ag-oc-scroll"><table class="ag-oc-tab"><thead><tr><th></th>${AG_DIAS.map((dn,i)=> `<th colspan="2">${dn}<small>${(fechasDe[s][i+1]||[]).join(' · ')}</small></th>`).join('')}</tr>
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

/* ---------- modal turno ---------- */
let agDur = 60;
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
function agProfDelBloque(fechaISO, consul, desde){
  const b = agBloquesDe(agDeISO(fechaISO)).find(b=> b.c===consul && agMin(desde) >= agMin(b.d) && agMin(desde) < agMin(b.h));
  return b ? b.p : '';
}
function agAbrirTurno(t, pre){
  agEditId = t ? t.id : null;
  const d = t || pre || {fechaISO: agISO(agFecha), consul:'C1', desde:'09:00'};
  document.getElementById('agtTitulo').textContent = t ? 'Editar turno' : 'Nuevo turno';
  document.getElementById('agtFecha').value = d.fechaISO;
  document.querySelectorAll('#agtCons [data-c]').forEach(b=> b.classList.toggle('on', b.dataset.c===(d.consul||'C1')));
  document.getElementById('agtDesde').innerHTML = agOpcionesHora(d.desde);
  document.getElementById('agtPac').value = t ? (t.paciente||'') : '';
  document.getElementById('agtProf').value = t ? (t.prof||'') : agProfDelBloque(d.fechaISO, d.consul||'C1', d.desde);
  document.getElementById('agtNota').value = t ? (t.nota||'') : '';
  delete document.getElementById('agtProf').dataset.tocado;
  document.querySelectorAll('#agtEstado [data-e]').forEach(b=> b.classList.toggle('on', b.dataset.e===((t && t.estado) || 'aconfirmar')));
  let dur = 60;
  if(t){ const x = agMin(t.hasta)-agMin(t.desde); dur = (x===30||x===60) ? x : 'otro'; }
  document.getElementById('agtHasta').innerHTML = agOpcionesHasta(d.desde, t ? t.hasta : '');
  agSetDur(dur);
  document.getElementById('agtCancelarTurno').classList.toggle('col-hidden', !t);
  document.getElementById('overlayAgTurno').classList.add('show');
  setTimeout(()=> document.getElementById('agtPac').focus(), 50);
}
const agCerrarTurno = ()=> document.getElementById('overlayAgTurno').classList.remove('show');

async function agGuardarTurno(){
  const fechaISO = document.getElementById('agtFecha').value;
  const consul = (document.querySelector('#agtCons .on')||{}).dataset?.c || 'C1';
  const desde = document.getElementById('agtDesde').value;
  const hasta = document.getElementById('agtHasta').value;
  const paciente = document.getElementById('agtPac').value.trim();
  const prof = document.getElementById('agtProf').value.trim();
  const nota = document.getElementById('agtNota').value.trim();
  const estado = (document.querySelector('#agtEstado .on')||{}).dataset?.e || 'aconfirmar';
  if(!fechaISO || !desde || !hasta){ alert('Completá fecha y horario.'); return; }
  if(!paciente){ alert('Escribí el nombre del paciente.'); return; }
  if(agMin(hasta) <= agMin(desde)){ alert('El "hasta" tiene que ser después del "desde".'); return; }
  if(!agProfValido(prof)){ alert('Elegí el profesional / área de la lista (como está cargado en el sistema).'); return; }
  const datos = {fechaISO, consul, desde, hasta, paciente, prof, nota, estado,
    modificadoPor: currentUser.nombre, modificadoEn: firebase.firestore.FieldValue.serverTimestamp()};
  const btn = document.getElementById('agtGuardar'); btn.disabled = true;
  try{
    if(agEditId) await db.collection('agendaTurnos').doc(agEditId).update(datos);
    else await db.collection('agendaTurnos').add({...datos, creadoPor: currentUser.nombre, creadoEn: firebase.firestore.FieldValue.serverTimestamp()});
    agFecha = agDeISO(fechaISO);
    agCerrarTurno(); agMostrar();
  }catch(e){ console.error(e); alert('No se pudo guardar el turno: ' + (e.message||e)); }
  btn.disabled = false;
}
async function agCancelarTurno(){
  if(!agEditId) return;
  const ok = await ummConfirm('¿Cancelar este turno? Deja de verse en la agenda.', {si:'Cancelar turno', no:'Volver'});
  if(!ok) return;
  try{
    await db.collection('agendaTurnos').doc(agEditId).update({estado:'cancelado', canceladoPor: currentUser.nombre, canceladoEn: firebase.firestore.FieldValue.serverTimestamp()});
    agCerrarTurno();
  }catch(e){ console.error(e); alert('No se pudo cancelar: ' + (e.message||e)); }
}

/* ---------- modal bloque ----------
   modo 'dia':  desde el Calendario, cambia solo ese día (no toca el mapa de Ocupación)
   modo 'plan': desde Ocupación, cambia el mapa (Semana N, día)                      */
let agBloqueEdit = null;   // bloque que se está modificando (null = nuevo)
let agBloqueModo = 'dia', agBloqueSW = null;   // en modo plan: {s, w}
function agAbrirBloque(b, pre, modo='dia'){
  agBloqueEdit = b || null; agBloqueModo = modo;
  const d = b || pre || {fechaISO: agISO(agFecha), c:'C1', d:'08:00', h:'12:00', p:''};
  agBloqueSW = modo==='plan' ? {s: d._sem, w: d._w} : null;
  document.getElementById('agbTitulo').textContent = (b ? 'Modificar bloque' : 'Nuevo bloque') + (modo==='plan' ? ' · mapa de ocupación' : '');
  document.getElementById('agbFechaWrap').classList.toggle('col-hidden', modo==='plan');
  document.getElementById('agbDonde').classList.toggle('col-hidden', modo!=='plan');
  if(modo==='plan') document.getElementById('agbDondeTxt').textContent = `Semana ${d._sem} · ${AG_DIAS[d._w-1]}`;
  else document.getElementById('agbFecha').value = d.fechaISO;
  document.querySelectorAll('#agbCons [data-c]').forEach(x=> x.classList.toggle('on', x.dataset.c===(d.c||'C1')));
  document.getElementById('agbProf').value = d.p || '';
  document.getElementById('agbEtiq').value = d.e || '';
  document.getElementById('agbDesde').innerHTML = agOpcionesHora(d.d, 30);
  document.getElementById('agbHasta').innerHTML = agOpcionesHasta(d.d, d.h, 30);
  document.getElementById('agbQuitar').classList.toggle('col-hidden', !b);
  document.getElementById('agbAviso').textContent = modo==='plan'
    ? 'Cambia el mapa de ocupación. El calendario no se toca.'
    : 'Cambia el calendario. El mapa de ocupación no se toca.';
  document.getElementById('agbAlcanceWrap').classList.toggle('col-hidden', modo==='plan');
  document.querySelectorAll('#agbAlcance [data-a]').forEach(x=> x.classList.toggle('on', x.dataset.a==='dia'));
  if(modo!=='plan') agPintarAlcance();
  document.getElementById('overlayAgBloque').classList.add('show');
  if(!b) setTimeout(()=> document.getElementById('agbProf').focus(), 50);
}
const agCerrarBloque = ()=> document.getElementById('overlayAgBloque').classList.remove('show');
async function agGuardarPlantilla(doc, nuevo){
  await db.collection('agendaBloques').doc(doc).set({semanas: nuevo, modificadoPor: currentUser.nombre, modificadoEn: firebase.firestore.FieldValue.serverTimestamp()});
  if(doc==='_plan') agPlan = nuevo; else agCal = nuevo;
}
function agPintarAlcance(){
  const f = document.getElementById('agbFecha').value;
  const d = f ? agDeISO(f) : null, w = d ? d.getDay() : 0;
  const bt = document.querySelector('#agbAlcance [data-a="siempre"]');
  bt.textContent = (w>=1 && w<=5) ? `Siempre (${AG_DIAS[w-1].toLowerCase()} de semana ${agSemanaDe(d)})` : 'Siempre';
  bt.disabled = !(w>=1 && w<=5);
  if(bt.disabled) document.querySelectorAll('#agbAlcance [data-a]').forEach(x=> x.classList.toggle('on', x.dataset.a==='dia'));
}
const agLimpio = b=>{ const o = {c:b.c, p:b.p, d:b.d, h:b.h}; if(b.e) o.e = b.e; if(b.col) o.col = b.col; return o; };
async function agAgregarDia(fechaISO, b, tipo){
  await db.collection('agendaBloques').add({fechaISO, tipo, ...agLimpio(b), estado:'activo', creadoPor: currentUser.nombre, creadoEn: firebase.firestore.FieldValue.serverTimestamp()});
}
async function agGuardarBloque(quitar){
  const modo = agBloqueModo, orig = agBloqueEdit;
  const fechaISO = modo==='dia' ? document.getElementById('agbFecha').value : '';
  const siempre = modo==='dia' && (document.querySelector('#agbAlcance .on')||{dataset:{}}).dataset.a==='siempre';
  let nuevo = null;
  if(!quitar){
    const p = document.getElementById('agbProf').value.trim();
    nuevo = {c:(document.querySelector('#agbCons .on')||{dataset:{}}).dataset.c||'C1', p, d:document.getElementById('agbDesde').value, h:document.getElementById('agbHasta').value, e:document.getElementById('agbEtiq').value.trim()};
    if(orig && orig.col && orig.p===p) nuevo.col = orig.col;
    if(modo==='dia' && !fechaISO){ alert('Elegí la fecha.'); return; }
    if(!p || !agProfs().includes(p)){ alert('Elegí el profesional / área de la lista (como está cargado en el sistema).'); return; }
    if(agMin(nuevo.h) <= agMin(nuevo.d)){ alert('El "hasta" tiene que ser después del "desde".'); return; }
    const otros = modo==='plan' ? ((agPlan[agBloqueSW.s]||{})[agBloqueSW.w]||[]) : agBloquesDe(agDeISO(fechaISO));
    const pisa = otros.filter(x=> x.c===nuevo.c && !(orig && agMismo(x,orig)) && agMin(x.d) < agMin(nuevo.h) && agMin(nuevo.d) < agMin(x.h));
    if(pisa.length && !await ummConfirm(`Se pisa con ${pisa.map(x=> x.p+' '+agHoraTxt(x.d)+'–'+agHoraTxt(x.h)).join(', ')} en ${nuevo.c}. ¿Guardar igual?`, {si:'Guardar igual', no:'Volver'})) return;
  } else {
    if(!await ummConfirm(modo==='plan' ? 'Se quita el bloque del mapa de ocupación. ¿Seguir?' : siempre ? 'Se quita el bloque del calendario todas las semanas que corresponden. ¿Seguir?' : 'Se quita el bloque solo de este día del calendario. ¿Seguir?', {si:'Quitar', no:'Volver'})) return;
  }
  const btn = document.getElementById('agbGuardar'); btn.disabled = true;
  try{
    if(modo==='plan'){
      const {s, w} = agBloqueSW;
      const plan = JSON.parse(JSON.stringify(agPlan));
      plan[s] = plan[s] || {}; plan[s][w] = plan[s][w] || [];
      if(orig){ const i = plan[s][w].findIndex(x=> agMismo(x, orig)); if(i>=0) plan[s][w].splice(i,1); }
      if(nuevo) plan[s][w].push(agLimpio(nuevo));
      await agGuardarPlantilla('_plan', plan);
    } else if(siempre){
      const d = agDeISO(fechaISO), s = agSemanaDe(d), w = d.getDay();
      const cal = JSON.parse(JSON.stringify(agCal));
      cal[s] = cal[s] || {}; cal[s][w] = cal[s][w] || [];
      if(orig && orig._src==='cal'){ const l = cal[orig._sem][orig._w]; const i = l.findIndex(x=> agMismo(x, orig)); if(i>=0) l.splice(i,1); }
      if(orig && orig._src==='dia') await db.collection('agendaBloques').doc(orig._id).update({estado:'anulado', anuladoPor: currentUser.nombre});
      if(nuevo) cal[s][w].push(agLimpio(nuevo));
      await agGuardarPlantilla('_calendario', cal);
      agFecha = d;
    } else {
      if(orig && orig._src==='dia'){
        if(nuevo) await db.collection('agendaBloques').doc(orig._id).update({...agLimpio(nuevo), fechaISO, e: nuevo.e||'', modificadoPor: currentUser.nombre});
        else await db.collection('agendaBloques').doc(orig._id).update({estado:'anulado', anuladoPor: currentUser.nombre});
      } else {
        if(orig) await agAgregarDia(orig.fechaISO, orig, 'quita');
        if(nuevo) await agAgregarDia(fechaISO, nuevo, 'agrega');
      }
      agFecha = agDeISO(fechaISO);
    }
    agCerrarBloque(); agMostrar();
  }catch(e){ console.error(e); alert('No se pudo guardar el bloque: ' + (e.message||e)); }
  btn.disabled = false;
}

/* ---------- eventos ---------- */
(function(){
  const $ = id=> document.getElementById(id);
  document.querySelectorAll('#agSubTabs [data-agsub]').forEach(b=> b.onclick = ()=>{ agSub = b.dataset.agsub; agMostrar(); });
  const mover = s=>{
    if(agSub==='ocup') agFecha = new Date(agFecha.getFullYear(), agFecha.getMonth()+s, 1);
    else if(agMovil()){ let d = agSumar(agFecha, s); while(d.getDay()===0) d = agSumar(d, s); agFecha = d; }
    else agFecha = agSumar(agFecha, 7*s);
    agMostrar();
  };
  $('agPrev').onclick = ()=> mover(-1);
  $('agNext').onclick = ()=> mover(1);
  $('agHoy').onclick = ()=>{ agFecha = agHoy(); agMostrar(); };
  $('agPeriodo').onclick = ()=>{ const i = $('agSalto'); i.value = agISO(agFecha); try{ i.showPicker(); }catch(_){ i.focus(); i.click(); } };
  $('agSalto').onchange = e=>{ if(e.target.value){ agFecha = agDeISO(e.target.value); agMostrar(); } };
  const fechaNueva = ()=> agISO(agMovil() || agDiasVisibles().some(d=> agISO(d)===agISO(new Date())) ? agFecha : agLunes(agFecha));
  $('agNuevo').onclick = ()=> agAbrirTurno(null, {fechaISO: fechaNueva(), consul:'C1', desde:'09:00'});
  $('agNuevoBloque').onclick = ()=> agAbrirBloque(null, {fechaISO: fechaNueva(), c:'C1', d:'08:00', h:'12:00', p:''});
  // ojito
  $('agOjo').onclick = e=>{ e.stopPropagation(); const pop = $('agOjoPop'); const abrir = pop.classList.contains('col-hidden'); if(abrir) agListaOjo(); pop.classList.toggle('col-hidden', !abrir); };
  $('agOjoPop').addEventListener('click', e=> e.stopPropagation());
  document.addEventListener('click', ()=> $('agOjoPop').classList.add('col-hidden'));
  // turno
  $('closeAgTurno').onclick = agCerrarTurno;
  $('agtVolver').onclick = agCerrarTurno;
  $('agtGuardar').onclick = agGuardarTurno;
  $('agtCancelarTurno').onclick = agCancelarTurno;
  const profDeBloque = ()=>{ if(!agEditId && !$('agtProf').dataset.tocado) $('agtProf').value = agProfDelBloque($('agtFecha').value, (document.querySelector('#agtCons .on')||{dataset:{}}).dataset.c||'C1', $('agtDesde').value); };
  document.querySelectorAll('#agtCons [data-c]').forEach(b=> b.onclick = ()=>{ document.querySelectorAll('#agtCons [data-c]').forEach(x=> x.classList.toggle('on', x===b)); profDeBloque(); });
  document.querySelectorAll('#agtEstado [data-e]').forEach(b=> b.onclick = ()=> document.querySelectorAll('#agtEstado [data-e]').forEach(x=> x.classList.toggle('on', x===b)));
  document.querySelectorAll('#agtDur [data-d]').forEach(b=> b.onclick = ()=> agSetDur(b.dataset.d==='otro' ? 'otro' : Number(b.dataset.d)));
  $('agtProf').addEventListener('input', ()=> $('agtProf').dataset.tocado = '1');
  $('agtDesde').onchange = ()=>{ agSetDur(agDur); profDeBloque(); };
  $('agtFecha').onchange = profDeBloque;
  $('agtPac').addEventListener('keydown', e=>{ if(e.key==='Enter' && !document.querySelector('#overlayAgTurno .ac-dropdown.show')){ e.preventDefault(); agGuardarTurno(); } });
  attachAutocomplete($('agtPac'), ()=> pacienteRegistry);
  attachAutocomplete($('agtProf'), agProfs);
  // bloque
  $('closeAgBloque').onclick = agCerrarBloque;
  $('agbVolver').onclick = agCerrarBloque;
  $('agbGuardar').onclick = ()=> agGuardarBloque(false);
  $('agbQuitar').onclick = ()=> agGuardarBloque(true);
  $('agbFecha').onchange = agPintarAlcance;
  document.querySelectorAll('#agbAlcance [data-a]').forEach(b=> b.onclick = ()=>{ if(!b.disabled) document.querySelectorAll('#agbAlcance [data-a]').forEach(x=> x.classList.toggle('on', x===b)); });
  $('agbDesde').onchange = ()=>{ const h = $('agbHasta').value, de = $('agbDesde').value; $('agbHasta').innerHTML = agOpcionesHasta(de, agMin(h) > agMin(de) ? h : agHHMM(Math.min(agMin(de)+240, AG_FIN*60)), 30); };
  document.querySelectorAll('#agbCons [data-c]').forEach(b=> b.onclick = ()=> document.querySelectorAll('#agbCons [data-c]').forEach(x=> x.classList.toggle('on', x===b)));
  attachAutocomplete($('agbProf'), agProfs);
  // swipe en celular
  let x0 = null, y0 = null;
  $('agCal').addEventListener('touchstart', e=>{ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, {passive:true});
  $('agCal').addEventListener('touchend', e=>{
    if(x0===null || !agMovil()) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if(Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)*1.5) mover(dx < 0 ? 1 : -1);
  }, {passive:true});
  let ancho = agMovil();
  window.addEventListener('resize', ()=>{ if(agMovil()!==ancho){ ancho = agMovil(); if(vistaActual==='agenda') agMostrar(); } });
  setInterval(()=>{ if(vistaActual==='agenda' && agSub==='agenda' && !document.querySelector('#overlayAgTurno.show, #overlayAgBloque.show')) agRenderCal(); }, 5*60*1000);
})();
