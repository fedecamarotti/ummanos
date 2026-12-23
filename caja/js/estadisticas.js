/* =====================================================================
   ESTADÍSTICAS DE PROFESORES (22/12/2026) — yoga y oficios
   - Cada profesor: botón "Estadísticas" (vista estprof). Fede y Pedro: Informes › "Est. profes", con selector de profesor.
   - Datos: estProfes/{ID} (ID = usuarios/{uid}.est, ej. MAXI_LABOMBARDA) = {nombre, meses:{'AAAA-MM':{clases:[{f,h,t,a,c}], liq}}}
       f fecha ISO · h hora · t clase · a asistencias · c:true cancelada. Sin nombres de alumnos.
       liq = {items:[{c,imp}], total, fecha} → solo lo que cobra por clases y talleres.
   - Enero a septiembre 2026: Momoyoga. Desde octubre: lo que dice la LIQUIDACIÓN saldada (estSincronizar, corre cuando Fede o Pedro
     abren Liquidaciones). Las liquidaciones solo se leen, nunca se modifican desde acá.
   PENDIENTE: taller de Inmersión (Pedro y Eugenia Ferreti, primer domingo del mes) en el calendario.
   ===================================================================== */
const EST_PROFES = ['ALMA VACAREZZA','ANA CRUPI','EUGENIA BARBIERI','EUGENIA FERRETI','LAURA MARELLI','MARIANA RAGGI','MARIELA HERRERO','MAXI LABOMBARDA','PAULA ORIGONE','PEDRO BARBIERI'];
const EST_COLORES = ['#74b88c','#a07fcf','#ec9f6a','#e08fb0','#d6b84f','#8f9fd8','#b58f73','#9cb85e','#62b5b5','#a9a49a'];
const EST_DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const estId = n=> mayus(n||'').replace(/[^A-Z0-9Ñ]+/g,'_');
const estHora = h=>{ const m = String(h||'').match(/(\d{1,2}):(\d{2})/); return m ? m[1].padStart(2,'0')+':'+m[2] : ''; };
const estHoraTxt = h=> h.replace(/^0/,'');
const estFecha = iso=>{ const [y,m,d] = iso.split('-').map(Number); return new Date(y, m-1, d); };
const estDocs = {}, estUnsub = {}, estMes = {};   // por profesor

function estEscuchar(id, alCambiar){
  if(estUnsub[id]){ alCambiar(); return; }
  estUnsub[id] = db.collection('estProfes').doc(id).onSnapshot(s=>{ estDocs[id] = s.exists ? s.data() : null; alCambiar(); }, e=>{ console.error('estadísticas', e); estDocs[id] = null; alCambiar(e); });
}
// color fijo por horario de clase: el mismo en todos los meses (primero los más frecuentes)
const estClave = c=> `${estFecha(c.f).getDay()}|${c.h}|${normBusqueda(c.t)}`;
function estColores(doc){
  const n = {}; Object.values(doc.meses||{}).forEach(m=> (m.clases||[]).forEach(c=>{ const k = estClave(c); n[k] = (n[k]||0) + 1; }));
  const o = {}; Object.keys(n).sort((a,b)=> n[b]-n[a] || a.localeCompare(b)).forEach((k,i)=> o[k] = EST_COLORES[i % EST_COLORES.length]);
  return o;
}
// el selector de profesor va en la misma línea del mes, a su derecha (pedido de Fede): se saca antes de redibujar y se vuelve a poner
function estRender(cont, id, propio){
  const sel = propio ? null : document.getElementById('estProf'), foco = sel && document.activeElement===sel;
  if(sel) document.getElementById('estSelCasa').appendChild(sel);
  estDibujar(cont, id, propio);
  const linea = sel && cont.querySelector('.est-mes');
  if(linea){ linea.appendChild(sel); if(foco) sel.focus(); }
}
function estDibujar(cont, id, propio){
  // nombre de la clase dentro del día (23/12/2026): sin agregados tipo " - Serie 01", en dos líneas (dos palabras: una arriba de la otra; tres o más: la más larga queda sola)
  const nomCl = t=>{ const w = String(t||'').replace(/\s+-\s+.*$/,'').split(/\s+/).filter(Boolean); if(w.length<2) return escHtml(w.join(' '));
    let corte = 1, mx = 1e9; for(let k=1; k<w.length; k++){ const m = Math.max(w.slice(0,k).join(' ').length, w.slice(k).join(' ').length); if(m<mx){ mx = m; corte = k; } }
    return escHtml(w.slice(0,corte).join(' '))+'<br>'+escHtml(w.slice(corte).join(' ')); };
  const doc = estDocs[id];
  if(doc===undefined){ cont.innerHTML = '<div class="est-vacio">Cargando…</div>'; return; }
  const meses = Object.keys((doc && doc.meses) || {}).sort();
  if(!meses.length){ cont.innerHTML = '<div class="est-vacio">Todavía no hay clases cargadas.</div>'; return; }
  if(!meses.includes(estMes[id])) estMes[id] = meses[meses.length-1];
  const ym = estMes[id], i = meses.indexOf(ym), M = doc.meses[ym], [y, m] = ym.split('-').map(Number);
  const clases = (M.clases||[]).slice().sort((a,b)=> (a.f+a.h).localeCompare(b.f+b.h));
  const dadas = clases.filter(c=> !c.c && c.a>0), asis = dadas.reduce((s,c)=> s+c.a, 0);
  const color = estColores(doc), porDia = {};
  clases.forEach(c=> (porDia[c.f] = porDia[c.f] || []).push(c));
  // referencias: un color por horario; el nombre de la clase va si da más de una distinta
  const nombres = [...new Set(clases.map(c=> normBusqueda(c.t)))], refs = [];
  dadas.forEach(c=>{ const k = estClave(c); if(!refs.some(r=> r.k===k)) refs.push({k, d:(estFecha(c.f).getDay()+6)%7, h:c.h, t:c.t}); });
  // dentro del mes nunca se repite un color: si dos horarios comparten, el menos frecuente toma uno libre
  const orden = Object.keys(color), usados = new Set();
  refs.slice().sort((a,b)=> orden.indexOf(a.k)-orden.indexOf(b.k)).forEach(r=>{ if(usados.has(color[r.k])) color[r.k] = EST_COLORES.find(c=> !usados.has(c)) || color[r.k]; usados.add(color[r.k]); });
  refs.sort((a,b)=> a.d-b.d || a.h.localeCompare(b.h));
  const ley = refs.map(r=> `<span><i style="background:${color[r.k]}"></i>${nombres.length>1 ? escHtml(r.t)+' · ' : ''}${EST_DIAS[(r.d+1)%7]} ${estHoraTxt(r.h)}</span>`).join('');
  const conDom = clases.some(c=> estFecha(c.f).getDay()===0), cols = conDom ? 7 : 6;
  const ult = new Date(y, m, 0).getDate(), pd = (new Date(y, m-1, 1).getDay()+6)%7;
  let celdas = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].slice(0, cols).map(d=> `<div class="est-cab">${d}</div>`).join('');
  const primera = pd >= cols ? 1 : 1 - pd;   // si el mes arranca domingo y no hay columna domingo, se empieza el lunes 2
  for(let d0 = pd >= cols ? 2 : primera; d0 <= ult; d0 += 7) for(let k=0; k<cols; k++){
    const d = d0 + k;
    if(d < 1 || d > ult){ celdas += '<div class="est-dia fuera"></div>'; continue; }
    const l = porDia[`${ym}-${String(d).padStart(2,'0')}`] || [];
    const hay = l.some(c=> !c.c && c.a>0);
    celdas += `<div class="est-dia${hay?' con':''}"><span class="est-n">${d}</span>${l.length ? `<div class="est-cls${l.length>1?' varias':''}">${l.map(c=>{
      const ti = `${c.t} · ${estHoraTxt(c.h)} hs`;
      const cl = `<span class="est-cl" style="--k:${color[estClave(c)] || '#8d8570'}">${nomCl(c.t)}</span>`;
      if(c.c || !(c.a>0)) return `<div class="est-c off" title="${escHtml(ti)}"><em>${c.c ? 'Cancelada' : 'Sin alumnos'}</em><small>${estHoraTxt(c.h)}</small>${cl}</div>`;
      return `<div class="est-c" title="${escHtml(`${ti} · ${c.a} ${c.a===1?'asistencia':'asistencias'}`)}"><b>${c.a}</b><small>${estHoraTxt(c.h)}</small>${cl}</div>`; }).join('')}</div>` : ''}</div>`;
  }
  const fila = (a,b)=> `<div class="est-fila"><span>${a}</span><b>${b}</b></div>`;
  const L = M.liq, prom = dadas.length ? (asis/dadas.length).toLocaleString('es-AR', {minimumFractionDigits:1, maximumFractionDigits:1}) : '—';
  cont.innerHTML = `<div class="mes-selector est-mes"><button data-est="-1" title="Mes anterior"${i<=0?' disabled':''}>◀</button><span>${MESES[m-1]} ${y}</span><button data-est="1" title="Mes siguiente"${i>=meses.length-1?' disabled':''}>▶</button></div>
    <div class="est-grid">
      <div class="est-card"><div class="est-hd"><h3>Clases del mes</h3></div><div class="est-cal" style="--cols:${cols}">${celdas}</div></div>
      <div class="est-lado">
        <div class="est-card"><h3>${propio ? 'Tu mes' : 'El mes'}</h3>${fila('Clases dadas', dadas.length)}${fila('Asistencias', asis)}${fila('Promedio por clase', prom)}</div>
        ${L ? `<div class="est-card est-liq"><div class="est-hd"><h3>Liquidación</h3><span class="est-ok"><b>✓</b> Pagada${L.fecha ? ' el '+L.fecha.slice(8).replace(/^0/,'')+'/'+(+L.fecha.slice(5,7)) : ''}</span></div>${L.items.map(it=> fila(escHtml(it.c), fmtPesos(it.imp))).join('')}<div class="est-fila tot"><span>Total</span><b>${fmtPesos(L.total)}</b></div></div>` : ''}
      </div>
    </div>`;
  cont.querySelectorAll('[data-est]').forEach(b=> b.onclick = ()=>{ estMes[id] = meses[i + Number(b.dataset.est)]; estRender(cont, id, propio); });
}
// profesor: su propio panel
function estMostrarPropio(){
  const cont = document.getElementById('estPropio'), id = currentUser.est;
  if(!id){ cont.innerHTML = '<div class="est-vacio">Estamos preparando tu panel de estadísticas.<br>Muy pronto lo vas a ver acá.</div>'; return; }
  estRender(cont, id, true); estEscuchar(id, ()=> estRender(cont, id, true));
}
// Informes › Est. profes (Fede y Pedro)
function estMostrarInforme(){
  const sel = document.getElementById('estProf'), cont = document.getElementById('estInforme');
  if(!sel.options.length){ sel.innerHTML = EST_PROFES.map(n=> `<option value="${estId(n)}">${n}</option>`).join(''); sel.onchange = estMostrarInforme; }
  const id = sel.value;
  estRender(cont, id, false); estEscuchar(id, ()=>{ if(sel.value===id) estRender(cont, id, false); });
}

/* ---------- desde las liquidaciones saldadas ---------- */
function estDesdeLiq(l, base){
  const grupos = {};
  (l.anexos||[]).filter(a=> a.tipo==='clases').forEach(a=> (a.filas||[]).forEach(f=>{
    const m = String(f.fecha||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/), h = estHora(f.fecha); if(!m || !h) return;
    const iso = `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`, k = iso+h;
    const g = grupos[k] = grupos[k] || {f:iso, h, t:String(f.clase||'').trim(), a:0, viva:false};
    if(!f.cancelada){ g.viva = true; if(f.asistida) g.a++; }
  }));
  const lista = Object.values(grupos); if(!lista.length) return null;
  const n = {}; lista.forEach(g=>{ const k = g.f.slice(0,7); n[k] = (n[k]||0) + 1; });
  const ym = Object.keys(n).sort((a,b)=> n[b]-n[a])[0];
  const previas = ((((base||{}).meses||{})[ym]||{}).clases||[]);
  const clases = previas.filter(c=> !grupos[c.f+c.h]).map(c=> ({...c}));   // canceladas o sin alumnos: no están en el archivo de la liquidación
  lista.filter(g=> g.f.startsWith(ym)).forEach(g=>{ const p = previas.find(c=> c.f===g.f && c.h===g.h); const c = {f:g.f, h:g.h, t:p ? p.t : g.t, a:g.a}; if(!g.viva) c.c = true; clases.push(c); });
  clases.sort((a,b)=> (a.f+a.h).localeCompare(b.f+b.h));
  const items = (l.prof||[]).filter(it=> it.anexo!=null && l.anexos[it.anexo] && ['clases','taller'].includes(l.anexos[it.anexo].tipo))
    .map(it=> ({c:String(it.c||'').replace(/\s*·\s*VER ANEXO\s*$/i,'').trim(), imp:lqItemImporte(l, it)})).filter(it=> it.imp);
  const pagos = (l.pagosSaldo||[]).map(p=> p.fechaISO).filter(Boolean).sort();
  return {ym, mes:{clases, liq:{items, total:items.reduce((s,it)=> s+it.imp, 0), fecha:pagos[pagos.length-1] || ''}}};
}
const estOrden = v=> Array.isArray(v) ? v.map(estOrden) : (v && typeof v==='object') ? Object.keys(v).sort().reduce((o,k)=>{ o[k] = estOrden(v[k]); return o; }, {}) : v;
const estIgual = (a, b)=> JSON.stringify(estOrden(a||null))===JSON.stringify(estOrden(b||null));
let estSincT = null;
function estSincronizar(){
  if(!esFedeOPedro()) return;
  clearTimeout(estSincT);
  estSincT = setTimeout(async ()=>{
    for(const nombre of EST_PROFES){
      try{
        const sald = lqTodas.filter(l=> l.saldada && !l.eliminado && mayus(l.persona||'')===nombre);
        if(!sald.length) continue;
        const ref = db.collection('estProfes').doc(estId(nombre)), s = await ref.get(), doc = s.exists ? s.data() : {nombre, meses:{}}, cambios = {};
        sald.forEach(l=>{ const r = estDesdeLiq(l, doc); if(r && !estIgual((doc.meses||{})[r.ym], r.mes)) cambios[r.ym] = r.mes; });
        if(Object.keys(cambios).length) await ref.set({nombre, meses:cambios, actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()}, {mergeFields:['nombre','actualizadoEn', ...Object.keys(cambios).map(k=> new firebase.firestore.FieldPath('meses', k))]});
      }catch(e){ console.warn('estadísticas de '+nombre, e); }
    }
  }, 2500);
}
