/* =====================================================================
   AGENDA (por ahora solo Fede)
   - Agenda: semana L–V (PC, 10 columnas C1|C2) o un día (celular)
   - Ocupación: mapa de los bloques fijos de cada profesional (Semana 1–4)
   Regla de semana: cada día se cuenta por su ocurrencia en el mes
   (1er lunes = semana 1, ...). La 5ª ocurrencia repite la semana 1.
   ===================================================================== */
const AG_INI = 8, AG_FIN = 20;          // horario del centro
const AG_SLOT = 30;                     // minutos por fila
const AG_DIAS = ['Lunes','Martes','Miércoles','Jueves','Viernes'];
const AG_DIAS_C = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const AG_MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

// Colores de la planilla de ocupación
const AG_PROF = {
  baslini:  {n:'Baslini',      c:'#E8B33A', bg:'#FFE4A1', fg:'#5a4a1a'},
  barbieri: {n:'Barbieri',     c:'#A80F0F', bg:'#A80F0F', fg:'#fff'},
  jornada:  {n:'Jornada ttos', c:'#1E7044', bg:'#1E7044', fg:'#c8f27a'},
  suero:    {n:'Sueroterapia', c:'#FF6B00', bg:'#FF6B00', fg:'#fff'},
  parks:    {n:'Parks',        c:'#9B7BBE', bg:'#E3D3F0', fg:'#4a3560'},
  rynk:     {n:'Rynkiewicz',   c:'#E0336E', bg:'#E0336E', fg:'#fff'},
  campos:   {n:'Campos',       c:'#F08A55', bg:'#FFC5A6', fg:'#6a3418'},
  real:     {n:'Real',         c:'#9C7B4E', bg:'#9C7B4E', fg:'#fff'},
  torres:   {n:'Torres',       c:'#B0177E', bg:'#B0177E', fg:'#fff'},
  calabro:  {n:'Calabró',      c:'#D98C8C', bg:'#F4CACA', fg:'#6a2c2c'},
};
const agB = (c,p,d,h,n)=> ({c,p,d,h,n});
const AG_MIE_1 = [agB('C1','parks',8,12), agB('C1','barbieri',12,16,'Barbieri Victoria'), agB('C1','rynk',16,20), agB('C2','baslini',8,16), agB('C2','campos',16,20)];
// AG_PLAN[semana][díaSemana 1..5] = bloques
const AG_PLAN = {
  1:{1:[agB('C2','baslini',12,20)],
     2:[agB('C1','jornada',8,16), agB('C1','suero',16,20), agB('C2','jornada',8,16), agB('C2','suero',16,20)],
     3:AG_MIE_1,
     4:[agB('C1','barbieri',8,20), agB('C2','baslini',12,20)],
     5:[agB('C1','jornada',8,20), agB('C2','jornada',8,16), agB('C2','real',16,20)]},
  2:{1:[agB('C2','baslini',12,20)],
     2:[agB('C1','suero',8,12), agB('C1','barbieri',12,20,'Barbieri (bon.)'), agB('C2','suero',8,12), agB('C2','calabro',16,20)],
     3:[agB('C1','barbieri',8,16), agB('C1','torres',16,20), agB('C2','baslini',8,16), agB('C2','real',16,20)],
     4:[agB('C1','barbieri',8,20), agB('C2','baslini',12,20)],
     5:[agB('C1','torres',12,20)]},
  3:{1:[agB('C1','torres',12,20), agB('C2','baslini',12,20)],
     2:[agB('C1','jornada',8,16), agB('C1','suero',16,20), agB('C2','jornada',8,16), agB('C2','suero',16,20)],
     3:AG_MIE_1,
     4:[agB('C1','baslini',8,12), agB('C1','barbieri',12,20), agB('C2','baslini',8,20)],
     5:[agB('C1','torres',12,20), agB('C2','real',16,20)]},
  4:{1:[agB('C1','torres',16,20), agB('C2','baslini',8,20)],
     2:[agB('C1','suero',8,12), agB('C1','barbieri',12,20), agB('C2','suero',8,12), agB('C2','calabro',16,20)],
     3:[agB('C1','barbieri',8,16), agB('C2','baslini',8,16), agB('C2','real',16,20)],
     4:[agB('C1','barbieri',8,20), agB('C2','baslini',12,20)],
     5:[agB('C1','torres',12,20)]},
};

/* ---------- fechas ---------- */
const agISO = d=> `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const agDeISO = s=>{ const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const agSumar = (d,n)=>{ const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const agLunes = d=>{ const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const w = (x.getDay()+6)%7; return agSumar(x, -w); };
function agSemanaDe(d){ const n = Math.ceil(d.getDate()/7); return n===5 ? 1 : n; }
function agBloquesDe(d){ const w = d.getDay(); if(w<1 || w>5) return []; return AG_PLAN[agSemanaDe(d)][w] || []; }
const agMin = hhmm=>{ const [h,m] = String(hhmm||'0:0').split(':').map(Number); return h*60+(m||0); };
const agHHMM = min=> `${String(Math.floor(min/60)).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`;
const agHora = min=> `${Math.floor(min/60)}:${String(min%60).padStart(2,'0')}`;
const agEsc = t=> String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

/* ---------- estado ---------- */
// sábado y domingo abren directo en el lunes que viene
function agHoy(){ const d = new Date(); const w = d.getDay(); return w===6 ? agSumar(d,2) : w===0 ? agSumar(d,1) : d; }
let agFecha = agHoy();                  // día de referencia
let agSub = 'agenda';
let agTurnos = [];
let agUnsub = null, agRango = '';
let agEditId = null;
const agMovil = ()=> window.matchMedia('(max-width: 760px)').matches;

function agDiasVisibles(){
  if(agMovil()) return [new Date(agFecha.getFullYear(), agFecha.getMonth(), agFecha.getDate())];
  const l = agLunes(agFecha); return [0,1,2,3,4].map(i=> agSumar(l,i));
}

function agSuscribir(){
  const l = agLunes(agFecha);
  const desde = agISO(l), hasta = agISO(agSumar(l,6));
  const clave = desde+'|'+hasta;
  if(clave===agRango && agUnsub) return;
  if(agUnsub){ agUnsub(); agUnsub = null; }
  agRango = clave;
  agUnsub = db.collection('agendaTurnos').where('fechaISO','>=',desde).where('fechaISO','<=',hasta)
    .onSnapshot(s=>{
      agTurnos = s.docs.map(d=> ({id:d.id, ...d.data()})).filter(t=> t.estado!=='cancelado');
      if(vistaActual==='agenda' && agSub==='agenda') agRenderCal();
    }, e=> console.error('agenda', e));
}

function agMostrar(){
  agSuscribir();
  document.querySelectorAll('#agSubTabs [data-agsub]').forEach(b=> b.classList.toggle('active', b.dataset.agsub===agSub));
  document.getElementById('agCal').classList.toggle('col-hidden', agSub!=='agenda');
  document.getElementById('agOcup').classList.toggle('col-hidden', agSub!=='ocup');
  document.getElementById('agNav').classList.toggle('col-hidden', agSub!=='agenda');
  document.getElementById('agNuevo').classList.toggle('col-hidden', agSub!=='agenda');
  if(agSub==='agenda') agRenderCal(); else agRenderOcup();
}

function agPeriodoTxt(){
  if(agMovil()){
    const d = agFecha;
    return `${AG_DIAS_C[(d.getDay()+6)%7]} ${d.getDate()} de ${AG_MESES[d.getMonth()]}`;
  }
  const l = agLunes(agFecha), v = agSumar(l,4);
  return l.getMonth()===v.getMonth()
    ? `${l.getDate()} – ${v.getDate()} de ${AG_MESES[v.getMonth()]} ${v.getFullYear()}`
    : `${l.getDate()} ${AG_MESES[l.getMonth()].slice(0,3)} – ${v.getDate()} ${AG_MESES[v.getMonth()].slice(0,3)} ${v.getFullYear()}`;
}

/* ---------- calendario ---------- */
function agColor(t){
  const b = agBloquesDe(agDeISO(t.fechaISO)).find(b=> b.c===t.consul && agMin(t.desde) >= b.d*60 && agMin(t.desde) < b.h*60);
  return b ? AG_PROF[b.p].c : '#b69a62';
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

function agRenderCal(){
  document.getElementById('agPeriodo').textContent = agPeriodoTxt();
  const dias = agDiasVisibles();
  const movil = agMovil();
  const hoy = agISO(new Date());
  const filas = (AG_FIN-AG_INI)*60/AG_SLOT;
  const cont = document.getElementById('agCal');
  let tabsDia = '';
  if(movil){
    const l = agLunes(agFecha);
    tabsDia = `<div class="ag-diatabs">${[0,1,2,3,4,5].map(i=>{ const d = agSumar(l,i), iso = agISO(d);
      return `<button type="button" class="ag-diatab${iso===agISO(agFecha)?' on':''}${iso===hoy?' hoy':''}" data-f="${iso}"><span>${AG_DIAS_C[i]}</span><b>${d.getDate()}</b></button>`; }).join('')}</div>`;
  }
  const cabDias = dias.map(d=>{ const iso = agISO(d);
    return `<div class="ag-cabdia${iso===hoy?' hoy':''}" style="grid-column:span 2"><span class="ag-cd-n">${movil ? '' : AG_DIAS_C[(d.getDay()+6)%7]+' '}<b>${movil ? '' : d.getDate()}</b></span>${d.getDay()>=1&&d.getDay()<=5 ? `<span class="ag-cd-s">Sem. ${agSemanaDe(d)}</span>` : ''}</div>`; }).join('');
  const cabCons = dias.map(()=> `<div class="ag-cabc">C1</div><div class="ag-cabc">C2</div>`).join('');
  let horas = '';
  for(let i=0;i<filas;i++){ const m = AG_INI*60 + i*AG_SLOT; horas += `<div class="ag-hora${m%60?' media':''}">${m%60 ? '' : agHora(m)}</div>`; }
  const cols = dias.map(d=>{
    const iso = agISO(d);
    return ['C1','C2'].map(c=>{
      const bloques = agBloquesDe(d).filter(b=> b.c===c).map(b=>{
        const P = AG_PROF[b.p];
        const top = (b.d-AG_INI)*60/AG_SLOT, h = (b.h-b.d)*60/AG_SLOT;
        return `<div class="ag-bloque" style="--t:${top};--h:${h};--c:${P.c}"><span>${agEsc(b.n||P.n)}</span></div>`;
      }).join('');
      const turnos = agLanes(agTurnos.filter(t=> t.fechaISO===iso && t.consul===c)).map(t=>{
        const a = agMin(t.desde), b = agMin(t.hasta);
        const top = (a-AG_INI*60)/AG_SLOT, h = Math.max(b-a, 15)/AG_SLOT;
        const corto = (b-a) <= 30;
        return `<div class="ag-turno${t.estado==='aconfirmar'?' aconf':''}${corto?' corto':''}" data-id="${t.id}" style="--t:${top};--h:${h};--c:${agColor(t)};--l:${t._lane};--n:${t._n}" title="${agEsc(t.desde+'–'+t.hasta+' · '+(t.paciente||''))}"><span class="ag-t-pac">${agEsc(t.paciente||'(sin nombre)')}</span>${corto?'':`<span class="ag-t-h">${agEsc(t.desde)}</span>`}</div>`;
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
      if(e.target.closest('.ag-turno')){ fan.style.display='none'; return; }
      const i = slotDe(e); fan.style.display='block'; fan.style.setProperty('--t', i);
      fan.textContent = '+ ' + agHora(AG_INI*60 + i*AG_SLOT);
    });
    col.addEventListener('mouseleave', ()=> fan.style.display='none');
    col.addEventListener('click', e=>{
      const t = e.target.closest('.ag-turno');
      if(t){ agAbrirTurno(agTurnos.find(x=> x.id===t.dataset.id)); return; }
      const i = slotDe(e);
      agAbrirTurno(null, {fechaISO: col.dataset.f, consul: col.dataset.c, desde: agHHMM(AG_INI*60 + i*AG_SLOT)});
    });
  });
}

/* ---------- ocupación ---------- */
function agRenderOcup(){
  const cont = document.getElementById('agOcup');
  const y = agFecha.getFullYear(), m = agFecha.getMonth();
  // qué fechas del mes caen en cada semana
  const fechasDe = {1:{},2:{},3:{},4:{}};
  const ult = new Date(y, m+1, 0).getDate();
  for(let d=1; d<=ult; d++){ const f = new Date(y,m,d), w = f.getDay(); if(w<1||w>5) continue; const s = agSemanaDe(f); (fechasDe[s][w] = fechasDe[s][w] || []).push(d); }
  const horas = []; for(let h=AG_INI; h<AG_FIN; h++) horas.push(h);
  const total = 5*2*(AG_FIN-AG_INI);
  let html = `<div class="ag-oc-top"><button type="button" class="ag-btn" id="agOcPrev">‹</button><b>${AG_MESES[m][0].toUpperCase()+AG_MESES[m].slice(1)} ${y}</b><button type="button" class="ag-btn" id="agOcNext">›</button></div><div class="ag-oc-semanas">`;
  for(let s=1; s<=4; s++){
    let ocupadas = 0;
    const celda = {}; // `${w}|${c}|${h}` -> bloque
    for(let w=1; w<=5; w++) (AG_PLAN[s][w]||[]).forEach(b=>{ for(let h=b.d; h<b.h; h++){ celda[`${w}|${b.c}|${h}`] = b; ocupadas++; } });
    let filas = '';
    horas.forEach(h=>{
      let tds = '';
      for(let w=1; w<=5; w++) ['C1','C2'].forEach(c=>{
        const b = celda[`${w}|${c}|${h}`];
        if(!b){ tds += `<td class="lib${c==='C2'?' c2':''}"></td>`; return; }
        if(h!==b.d) return;   // ya cubierto por rowspan
        const P = AG_PROF[b.p];
        tds += `<td rowspan="${b.h-b.d}" class="${c==='C2'?'c2':''}" style="background:${P.bg};color:${P.fg}"><span>${agEsc(b.n||P.n)}</span><small>${b.d}–${b.h}</small></td>`;
      });
      filas += `<tr><th>${h}</th>${tds}</tr>`;
    });
    const pct = Math.round(ocupadas/total*100);
    html += `<div class="ag-oc-sem"><div class="ag-oc-cab"><b>Semana ${s}</b><span>${pct}% ocupado · ${total-ocupadas} h libres</span></div>
      <div class="ag-oc-scroll"><table class="ag-oc-tab"><thead><tr><th></th>${AG_DIAS.map((dn,i)=> `<th colspan="2">${dn}<small>${(fechasDe[s][i+1]||[]).join(' · ')}</small></th>`).join('')}</tr>
      <tr class="sub"><th></th>${AG_DIAS.map(()=> '<th>C1</th><th class="c2">C2</th>').join('')}</tr></thead><tbody>${filas}</tbody></table></div></div>`;
  }
  html += `</div><div class="ag-oc-ley">${Object.values(AG_PROF).map(P=> `<span><i style="background:${P.bg};border-color:${P.c}"></i>${P.n}</span>`).join('')}</div>`;
  cont.innerHTML = html;
  document.getElementById('agOcPrev').onclick = ()=>{ agFecha = new Date(y, m-1, 1); agRenderOcup(); };
  document.getElementById('agOcNext').onclick = ()=>{ agFecha = new Date(y, m+1, 1); agRenderOcup(); };
}

/* ---------- modal turno ---------- */
let agDur = 30;
function agOpcionesHora(sel){
  let o = ''; for(let m=AG_INI*60; m<AG_FIN*60; m+=15) o += `<option value="${agHHMM(m)}"${agHHMM(m)===sel?' selected':''}>${agHora(m)}</option>`; return o;
}
function agOpcionesHasta(desde, sel){
  let o = ''; for(let m=agMin(desde)+15; m<=AG_FIN*60; m+=15) o += `<option value="${agHHMM(m)}"${agHHMM(m)===sel?' selected':''}>${agHora(m)}</option>`; return o;
}
function agSetDur(d){
  agDur = d;
  document.querySelectorAll('#agtDur [data-d]').forEach(b=> b.classList.toggle('on', String(b.dataset.d)===String(d)));
  const desde = document.getElementById('agtDesde').value;
  const hasta = document.getElementById('agtHasta');
  if(d!=='otro') hasta.innerHTML = agOpcionesHasta(desde, agHHMM(Math.min(agMin(desde)+d, AG_FIN*60)));
  else if(!hasta.value || agMin(hasta.value) <= agMin(desde)) hasta.innerHTML = agOpcionesHasta(desde, agHHMM(Math.min(agMin(desde)+30, AG_FIN*60)));
  else hasta.innerHTML = agOpcionesHasta(desde, hasta.value);
  document.getElementById('agtHastaWrap').classList.toggle('col-hidden', d!=='otro');
}
function agProfDelBloque(fechaISO, consul, desde){
  const b = agBloquesDe(agDeISO(fechaISO)).find(b=> b.c===consul && agMin(desde) >= b.d*60 && agMin(desde) < b.h*60);
  return b ? (b.n || AG_PROF[b.p].n) : '';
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
  document.querySelectorAll('#agtEstado [data-e]').forEach(b=> b.classList.toggle('on', b.dataset.e===((t && t.estado) || 'confirmado')));
  let dur = 30;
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
  const estado = (document.querySelector('#agtEstado .on')||{}).dataset?.e || 'confirmado';
  if(!fechaISO || !desde || !hasta){ alert('Completá fecha y horario.'); return; }
  if(!paciente){ alert('Escribí el nombre del paciente.'); return; }
  if(agMin(hasta) <= agMin(desde)){ alert('El "hasta" tiene que ser después del "desde".'); return; }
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

/* ---------- eventos ---------- */
(function(){
  const $ = id=> document.getElementById(id);
  document.querySelectorAll('#agSubTabs [data-agsub]').forEach(b=> b.onclick = ()=>{ agSub = b.dataset.agsub; agMostrar(); });
  const mover = s=>{ agFecha = agMovil() ? (()=>{ let d = agSumar(agFecha, s); while(d.getDay()===0) d = agSumar(d, s); return d; })() : agSumar(agFecha, 7*s); agMostrar(); };
  $('agPrev').onclick = ()=> mover(-1);
  $('agNext').onclick = ()=> mover(1);
  $('agHoy').onclick = ()=>{ agFecha = agHoy(); agMostrar(); };
  $('agPeriodo').onclick = ()=>{ const i = $('agSalto'); i.value = agISO(agFecha); try{ i.showPicker(); }catch(_){ i.focus(); i.click(); } };
  $('agSalto').onchange = e=>{ if(e.target.value){ agFecha = agDeISO(e.target.value); agMostrar(); } };
  $('agNuevo').onclick = ()=>{ const iso = agISO(agMovil() || agDiasVisibles().some(d=> agISO(d)===agISO(new Date())) ? agFecha : agLunes(agFecha)); agAbrirTurno(null, {fechaISO: iso, consul:'C1', desde:'09:00'}); };
  // turno
  $('closeAgTurno').onclick = agCerrarTurno;
  $('agtVolver').onclick = agCerrarTurno;
  $('agtGuardar').onclick = agGuardarTurno;
  $('agtCancelarTurno').onclick = agCancelarTurno;
  document.querySelectorAll('#agtCons [data-c]').forEach(b=> b.onclick = ()=>{ document.querySelectorAll('#agtCons [data-c]').forEach(x=> x.classList.toggle('on', x===b)); if(!agEditId && !$('agtProf').dataset.tocado) $('agtProf').value = agProfDelBloque($('agtFecha').value, b.dataset.c, $('agtDesde').value); });
  document.querySelectorAll('#agtEstado [data-e]').forEach(b=> b.onclick = ()=> document.querySelectorAll('#agtEstado [data-e]').forEach(x=> x.classList.toggle('on', x===b)));
  document.querySelectorAll('#agtDur [data-d]').forEach(b=> b.onclick = ()=> agSetDur(b.dataset.d==='otro' ? 'otro' : Number(b.dataset.d)));
  $('agtProf').addEventListener('input', ()=> $('agtProf').dataset.tocado = '1');
  $('agtDesde').onchange = ()=>{ agSetDur(agDur); if(!agEditId && !$('agtProf').dataset.tocado) $('agtProf').value = agProfDelBloque($('agtFecha').value, (document.querySelector('#agtCons .on')||{dataset:{}}).dataset.c||'C1', $('agtDesde').value); };
  $('agtPac').addEventListener('keydown', e=>{ if(e.key==='Enter' && !document.querySelector('#overlayAgTurno .ac-dropdown.show')){ e.preventDefault(); agGuardarTurno(); } });
  attachAutocomplete($('agtPac'), ()=> pacienteRegistry);
  attachAutocomplete($('agtProf'), ()=> [...new Set([...Object.values(AG_PROF).map(P=> P.n), ...todosLosNombresDeProfesionales()])]);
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
  setInterval(()=>{ if(vistaActual==='agenda' && agSub==='agenda' && !document.querySelector('#overlayAgTurno.show')) agRenderCal(); }, 5*60*1000);
})();
