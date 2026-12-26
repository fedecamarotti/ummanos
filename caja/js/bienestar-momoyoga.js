/* =====================================================================
   BIENESTAR — traer de Momoyoga (solo Fede, por única vez; se puede sacar después del corte)
   Lee el archivo armado desde Momoyoga {v, packs:[…], clases:[…]}, cruza los nombres con Ummanos y recién ahí guarda.
   - No pisa nada: si un pack o una clase ya existe en Bienestar, se deja como está.
   - Lo de los alumnos sin resolver NO se guarda; queda en la lista para traerlo después con el mismo archivo.
   - bienestar/_momoyoga {l:{'Nombre en Momoyoga':'APELLIDO, NOMBRE'}} = cruces confirmados
   ===================================================================== */
let bnImp = null;   // {data, cruce:{nombre:{pac, como}}, usos:{nombre:cantidad}}
const bnTok = s=> mayus(String(s||'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z ,]/g,' ').split(/[ ,]+/).filter(t=> t && !['DE','DEL','LA','LAS','LOS','Y'].includes(t));
function bnDist1(a, b){   // iguales o con una sola letra de diferencia
  if(a===b) return true; if(Math.min(a.length,b.length)<4 || Math.abs(a.length-b.length)>1) return false;
  let i=0; while(i<a.length && a[i]===b[i]) i++; const x=a.slice(i), y=b.slice(i);
  return x.slice(1)===y.slice(1) || x.slice(1)===y || x===y.slice(1) || (x[0]===y[1] && x[1]===y[0] && x.slice(2)===y.slice(2));
}
function bnCruzar(nombres, previos){
  const U = pacienteRegistry.map(n=> ({n, t:bnTok(n), ap:bnTok(n.split(',')[0])})), idx = {}, r = {};
  U.forEach(u=>{ const k = u.t.slice().sort().join(' '); (idx[k] = idx[k] || []).push(u.n); });
  nombres.forEach(nom=>{
    if(previos[nom] && pacienteRegistry.includes(previos[nom])){ r[nom] = {pac:previos[nom], como:'ok'}; return; }
    const t = bnTok(nom), ig = idx[t.slice().sort().join(' ')] || [];
    if(ig.length===1){ r[nom] = {pac:ig[0], como:'ok'}; return; }
    if(ig.length>1){ r[nom] = {pac:'', como:'no', cand:ig}; return; }
    const incl = (a,b,f)=> a.every(x=> b.some(y=> f(x,y))), eq = (x,y)=> x===y;
    const ap = t[t.length-1], conAp = (u,f)=> u.ap.some(x=> f(x,ap)) || u.ap.some(x=> t.slice(1).some(y=> f(x,y)));
    let c = U.filter(u=> conAp(u,eq) && (incl(t,u.t,eq) || incl(u.t,t,eq)) && Math.min(t.length,u.t.length)>=2);
    if(!c.length) c = U.filter(u=> conAp(u,bnDist1) && (incl(t,u.t,bnDist1) || incl(u.t,t,bnDist1)) && Math.min(t.length,u.t.length)>=2);
    r[nom] = c.length===1 ? {pac:c[0].n, como:'rev'} : {pac:'', como:'no', cand:c.map(x=> x.n).slice(0,5)};
  });
  return r;
}
function bnImpAbrir(){
  bnV = {nueva:true};
  document.getElementById('bnVent').innerHTML = `<h2>Traer de Momoyoga</h2><div class="modal-sub">Elegí el archivo momoyoga-bienestar.json. Primero se ve el cruce de nombres; no se guarda nada hasta que toques Guardar.</div>
    <div class="field"><input type="file" id="bnImpF" accept=".json,application/json"></div><div id="bnImpR"></div><div class="modal-actions"><button type="button" class="btn" data-cerrar>Cerrar</button></div>`;
  bnOv().classList.add('show');
  document.getElementById('bnImpF').onchange = async e=>{ const f = e.target.files[0]; if(!f) return; try{ await bnImpCargar(JSON.parse(await f.text())); }catch(err){ alert('No se pudo leer el archivo: ' + err.message); } };
}
async function bnImpCargar(data){
  if(!data || data.v!==1 || !Array.isArray(data.packs) || !Array.isArray(data.clases)) throw new Error('no es el archivo de Momoyoga.');
  const prev = await db.collection('bienestar').doc('_momoyoga').get(), usos = {};
  data.packs.forEach(p=> usos[p.al] = (usos[p.al]||0) + 1); data.clases.forEach(c=> c.anot.forEach(a=> usos[a.al] = usos[a.al] || 0));
  bnImp = {data, usos, cruce:bnCruzar(Object.keys(usos).sort(), (prev.exists && prev.data().l) || {})};
  bnImpPintar();
}
function bnImpPintar(){
  const el = document.getElementById('bnImpR'); if(!el) return; const C = bnImp.cruce, L = Object.keys(C), g = k=> L.filter(n=> C[n].como===k), rev = g('rev'), no = g('no');
  const fila = n=> `<tr><td class="left">${escHtml(n)}<br><small>${bnImp.usos[n]} ${bnImp.usos[n]===1?'compra':'compras'}</small></td><td><div class="ac-wrap"><input type="text" data-imp="${escHtml(n)}" value="${escHtml(C[n].pac)}" placeholder="${C[n].cand && C[n].cand.length ? escHtml(C[n].cand.join(' / ')) : 'No está en Ummanos'}" autocomplete="off"></div></td></tr>`;
  el.innerHTML = `<div class="bn-av"><b>${L.length}</b> personas · <b class="bn-verde">${g('ok').length}</b> coinciden · <b>${rev.length}</b> para revisar · <b class="bn-rojo">${no.length}</b> sin encontrar<br>${bnImp.data.packs.length} compras · ${bnImp.data.clases.length} clases</div>
    ${rev.length ? `<h3 class="bn-tit">Para revisar (sugeridos)</h3><table class="bn-tabla">${rev.map(fila).join('')}</table>` : ''}${no.length ? `<h3 class="bn-tit">Sin encontrar</h3><table class="bn-tabla">${no.map(fila).join('')}</table>` : ''}
    <div class="bn-acc"><button type="button" class="bn-lk fuerte" id="bnImpOk">Guardar en Bienestar</button></div><div id="bnImpE"></div>`;
  el.querySelectorAll('[data-imp]').forEach(i=>{ const poner = ()=>{ const v = i.value.trim(); C[i.dataset.imp].pac = pacienteRegistry.includes(v) ? v : ''; }; attachAutocomplete(i, ()=> pacienteRegistry, poner); i.addEventListener('change', poner); });
  document.getElementById('bnImpOk').onclick = bnImpGuardar;
}
// arma los documentos finales (sin escribir): así se puede controlar antes de guardar
function bnImpArmar(){
  const C = bnImp.cruce, pac = n=> (C[n]||{}).pac || '', packs = {}, clases = {}, alu = {}, falta = {packs:0, anot:0};
  bnImp.data.packs.forEach(p=>{ const q = pac(p.al); if(!q){ falta.packs++; return; }
    packs['mm'+p.id] = {pac:q, area:/^CLASE DE PRUEBA/.test(p.n) ? 'PRUEBA' : p.area, n:p.n, cred:p.cred, base:p.cred, total:p.total, desde:p.desde, vence:p.vence, usos:{}, log:[], origen:'momoyoga', mie:/MIEMBRO/.test(p.n)};
    for(let i=0; i<(p.aj||0); i++) packs['mm'+p.id].usos['ajuste_momoyoga_'+(i+1)] = true;   // créditos que Momoyoga da por usados sin una clase asociada
    if(!(q in alu) || p.vence>alu[q]) alu[q] = /^CLASE DE PRUEBA/.test(p.n) ? (alu[q]||'') : p.vence; });
  bnImp.data.clases.forEach(c=>{
    const anot = [];
    c.anot.forEach(a=>{ const q = pac(a.al); if(!q){ falta.anot++; return; } if(anot.some(x=> x.pac===q)) return;
      const r = {pac:q, pres:a.pres, nota:'', por:'MOMOYOGA'}; if(a.prueba) r.prueba = true;
      if(a.pk && packs['mm'+a.pk]){ r.pk = 'mm'+a.pk; if(!c.cancelada) packs['mm'+a.pk].usos[c.cid] = true; } else if(a.op) r.op = a.op;
      anot.push(r); if(!(q in alu)) alu[q] = ''; });
    clases[c.cid] = {fechaISO:c.fechaISO, hora:c.hora, hasta:c.hasta||'', clase:c.clase, area:c.area, prof:c.prof, cupo:c.cupo, cancelada:!!c.cancelada, anot, pacs:bnPacs(anot), origen:'momoyoga'};
  });
  return {packs, clases, alu, falta};
}
async function bnImpGuardar(){
  const A = bnImpArmar(), E = document.getElementById('bnImpE'), sin = Object.values(bnImp.cruce).filter(x=> !x.pac).length;
  if(!await ummConfirm(`Se van a guardar ${Object.keys(A.packs).length} compras y ${Object.keys(A.clases).length} clases.${sin ? `\n\n${sin} personas sin resolver quedan afuera por ahora.` : ''}`)) return;
  const bt = document.getElementById('bnImpOk'); bt.disabled = true;
  try{
    E.textContent = 'Revisando lo que ya está…';
    const [hp, hc] = await Promise.all([db.collection('bienPacks').get(), db.collection('bienClases').get()]), ya = new Set(hp.docs.map(d=> d.id)), yac = {}; hc.docs.forEach(d=> yac[d.id] = d.data());
    const w = []; let salt = 0;
    Object.entries(A.packs).forEach(([id,d])=>{ if(ya.has(id)) salt++; else w.push(['bienPacks', id, d]); });
    Object.entries(A.clases).forEach(([id,d])=>{ const y = yac[id];
      if(!y) w.push(['bienClases', id, d]);
      else { const n = d.anot.filter(a=> !(y.anot||[]).some(x=> x.pac===a.pac)); if(n.length && y.origen==='momoyoga'){ const t = [...(y.anot||[]), ...n]; w.push(['bienClases', id, {anot:t, pacs:bnPacs(t)}, true]); } else salt++; } });
    for(let i=0; i<w.length; i+=400){ const b = db.batch(); w.slice(i, i+400).forEach(([c,id,d,m])=> m ? b.set(db.collection(c).doc(id), d, {merge:true}) : b.set(db.collection(c).doc(id), d)); await b.commit(); E.textContent = `Guardando… ${Math.min(i+400, w.length)} de ${w.length}`; }
    const l = {}; Object.entries(bnImp.cruce).forEach(([n,x])=>{ if(x.pac) l[n] = x.pac; });
    await db.collection('bienestar').doc('_momoyoga').set({l, en:firebase.firestore.FieldValue.serverTimestamp()}, {merge:true});
    await db.collection('bienestar').doc('_alumnos').set({l:A.alu}, {merge:true});
    E.innerHTML = `<b class="bn-verde">Listo.</b> ${w.length} guardados${salt ? `, ${salt} ya estaban` : ''}.`; bnImp.hecho = {n:w.length, salt, falta:A.falta};
  }catch(e){ E.innerHTML = `<b class="bn-rojo">Se cortó:</b> ${escHtml(e.message)}. Se puede volver a tocar Guardar: sigue con lo que falta.`; }
  bt.disabled = false;
}
