/* CLASES DE PRUEBA: un solo registro en tres lugares (Fede, 28/12/2026)
   Movimiento BIENESTAR / CLASE DE PRUEBA ($0, con fecha del día en que se carga) ⇄ planilla clasesPrueba (fecha de la clase) ⇄ clase del calendario de Bienestar.
   - Se carga desde Movimientos o desde la clase; en los dos casos se escriben los tres juntos (bnGuardarPrueba, en bienestar.js).
   - clasesPrueba.movCP = id del movimiento; movimientos.cpId = id de la fila; anot[].cp = id de la fila. (clasesPrueba.mov es otra cosa: el movimiento de la VENTA del pack.)
   - Si no viene o cancela, queda AUSENTE en la planilla y cuenta como no vendida. Solo cambia de día si reprograma. La única que no cuenta es la clase cancelada por Ummana.
   - Borrar: solo Fede; se borra de los tres lugares.
   - Rige para clases desde CPM_DESDE y para quien ve Bienestar. */
const CPM_DESDE = '2027-01-01';
const CPM_CONC = 'CLASE DE PRUEBA';
const cpmEsConcepto = (prof, conc)=> prof==='BIENESTAR' && mayus(conc||'').trim()===CPM_CONC;
const cpmActivo = iso=> puedeVerBienestar() && iso>=CPM_DESDE;
const cpmTexto = iso=> `CLASE A TOMAR EL ${cpFechaCorta(iso)}`;
const cpmMov = (pac, iso, cpId, fechaISO)=> ({fechaISO, fechaDisplay:isoToDisplay(fechaISO), pac, prof:'BIENESTAR', concepto:CPM_CONC, codigo:CODIGO_POR_CONCEPTO['BIENESTAR||'+CPM_CONC]||'', notas:cpmTexto(iso),
  moneda:'$', valor:0, pagos:[], tieneDeudaPendiente:false, jornada:false, caja:'chica', tipo:'ingreso', cpId, creadoPor:currentUser.nombre, creadoEn:firebase.firestore.FieldValue.serverTimestamp(), cajaId:cajaActual ? cajaActual.id : 'SIN_CAJA'});
// la clase cambió de fecha: el detalle del movimiento la acompaña
async function cpmCambioFecha(cpId, iso){
  const d = await db.collection('clasesPrueba').doc(cpId).get(), id = d.exists && d.data().movCP; if(!id) return;
  await db.collection('movimientos').doc(id).update({notas:cpmTexto(iso)});
}
/* ---------- elegir día y clase (Movimientos y "Cambiar de clase") ---------- */
async function cpmClases(iso){
  if(!bnCfg){ const d = await db.collection('bienestar').doc('_config').get(); if(!bnCfg) bnCfg = d.exists ? d.data() : {}; }
  const D = {}; (await db.collection('bienClases').where('fechaISO','==',iso).get()).docs.forEach(d=> D[d.id] = {cid:d.id, ...d.data()});
  return bnClasesDe(iso, D).filter(c=> !c.cancelada && c.area==='BIENESTAR');
}
let cpmPide = 0;
async function cpmLlenar(sel, iso, sin){
  const n = ++cpmPide, poner = t=>{ sel.innerHTML = `<option value="">${t}</option>`; sel.disabled = true; }; sel._l = [];
  if(!iso) return poner('Elegí primero el día…');
  if(iso<CPM_DESDE) return poner('Desde enero de 2027');
  poner('Buscando…');
  let l; try{ l = (await cpmClases(iso)).filter(c=> c.cid!==sin); }catch(e){ console.error(e); if(n===cpmPide) poner('No se pudo leer: probá de nuevo'); return; }
  if(n!==cpmPide) return;
  if(!l.length) return poner('No hay clases ese día');
  sel._l = l; sel.disabled = false;
  sel.innerHTML = '<option value="">Elegí la clase…</option>' + l.map(c=> `<option value="${escHtml(c.cid)}">${bnHora(c.hora)} · ${escHtml(c.clase)} · ${c.anot.length} de ${c.cupo}</option>`).join('');
}
const cpmElegida = sel=> (sel._l||[]).find(c=> c.cid===sel.value);
const cpmCupo = async c=> c.anot.length<c.cupo || await ummConfirm(`El cupo está completo (${c.cupo}). ¿Anotar igual?`, {si:'Anotar igual'});

/* ---------- formulario de Movimientos ---------- */
const cpmMovEd = ()=> modo==='editar' ? movimientos.find(m=> m.id===editingId && m.cpId) : null;
const cpmNuevo = ()=> modo!=='editar' && movTipo==='ingreso' && puedeVerBienestar() && cpmEsConcepto(selProfesional.value, selConcepto.value);
let cpmPuesto = false;
function cpmForm(){
  const $ = id=> document.getElementById(id), ed = cpmMovEd(), nu = cpmNuevo(), on = !!(ed || nu);
  if(!on && !cpmPuesto) return;
  overlay.classList.toggle('cpm', on);
  $('cpmWrap').classList.toggle('col-hidden', !nu);
  $('cpmTxt').classList.toggle('col-hidden', !ed);
  $('inpNotas').readOnly = on; btnGuardarMov.classList.toggle('col-hidden', !!ed);
  [selPaciente, selProfesional].forEach(i=> i.disabled = !!ed); if(ed) selConcepto.disabled = true;
  if(ed){ btnEliminar.classList.toggle('col-hidden', !esFede()); $('cpmTxt').textContent = 'El día de la clase se cambia desde Bienestar, en la clase.' + ($('movCargadoPor').textContent ? ' ' + $('movCargadoPor').textContent.replace(/^c/,'C') + '.' : ''); }
  if(nu && !cpmPuesto){ $('cpmDia').min = CPM_DESDE; $('cpmDia').value = ''; cpmLlenar($('cpmClase'), ''); $('inpNotas').value = ''; }
  if(!on) $('inpNotas').value = '';
  cpmPuesto = on;
}
document.getElementById('cpmDia').addEventListener('change', e=>{ const v = e.target.value; document.getElementById('inpNotas').value = v ? cpmTexto(v) : ''; cpmLlenar(document.getElementById('cpmClase'), v); });
const cpmGuardar = ()=> bnHacer(async ()=>{
  const pac = selPaciente.value, sel = document.getElementById('cpmClase'), dia = document.getElementById('cpmDia').value, fecha = document.getElementById('inpFechaMovimiento').value;
  if(!pacienteRegistry.includes(pac)){ alert('Elegí un nombre de la lista. Si es nuevo, cargalo con el “+”.'); return; }
  if(!dia){ alert('Elegí el día de la clase.'); return; }
  const c = cpmElegida(sel); if(!c || c.fechaISO!==dia){ alert('Elegí la clase.'); return; }
  if(!fecha){ alert('Elegí una fecha.'); return; }
  if(fecha>hoyISO()){ alert('No se pueden cargar movimientos con fecha posterior a hoy.'); return; }
  if(soloLectura()){ alert('La caja se encuentra cerrada, no se pueden cargar movimientos.'); return; }
  if(fecha<hoyISO() && !await ummConfirm(`ATENCIÓN: está cargando un movimiento con fecha ${ecFecha(fecha)}, que no es la fecha de hoy (${ecFecha(hoyISO())}).\n\n¿Está seguro de continuar?`)) return;
  if(c.anot.some(a=> a.pac===pac)){ alert('Ya está anotado en esa clase.'); return; }
  const rep = await bnPruebaRepetida(pac, c); if(!rep) return;
  if(!await cpmCupo(c)) return;
  const ya = await bnGuardarPrueba(c, pac, '', rep.fila, {mov:rep.mov, fecha});
  cerrarModal();
  if(ya) ummAviso(`${pac} pasó al ${bnLarga(c.fechaISO).toLowerCase()}. Ya tenía su movimiento cargado: se actualizó la fecha de la clase.`);
});

/* ---------- "Cambiar de clase", para una sola persona, desde la ventana de la clase ---------- */
function cpmAbrirMover(pac){
  const c = bnClaseCid(bnV.cid), a = c && c.anot.find(x=> x.pac===pac); if(!a || !a.cp) return;
  bnV = {edc:true, dia:c.cid, mover:{pac, cp:a.cp, nota:a.nota||''}};
  document.getElementById('bnVent').innerHTML = `<h2>Cambiar de clase</h2><div class="modal-sub">${escHtml(pac)} · clase de prueba del ${bnLarga(c.fechaISO).toLowerCase()}, ${bnHora(c.hora)}</div>
    <div class="row2"><div class="field"><label>Día nuevo</label><input type="date" id="cpmvDia" min="${CPM_DESDE}"></div><div class="field"><label>Clase</label><select id="cpmvClase"></select></div></div>
    <div class="modal-actions"><button type="button" class="btn" data-volverdia>Volver</button><button type="button" class="btn btn-primary" data-okmover>Guardar</button></div>`;
  cpmLlenar(document.getElementById('cpmvClase'), '');
}
document.getElementById('bnVent').addEventListener('change', e=>{ if(e.target.id==='cpmvDia') cpmLlenar(document.getElementById('cpmvClase'), e.target.value, bnV && bnV.dia); });
const cpmMover = ()=> bnHacer(async ()=>{
  const m = bnV.mover, c = cpmElegida(document.getElementById('cpmvClase')); if(!c || c.fechaISO!==document.getElementById('cpmvDia').value){ alert('Elegí el día y la clase.'); return; }
  if(c.anot.some(a=> a.pac===m.pac)){ alert('Ya está anotado en esa clase.'); return; }
  if(!await cpmCupo(c)) return;
  const s = await db.collection('clasesPrueba').doc(m.cp).get(); if(!s.exists){ alert('Esta clase de prueba ya no está en la planilla.'); return; }
  const f = {id:s.id, ...s.data()};
  if(f.fechaISO.slice(0,7) < hoyISO().slice(0,7)){   // el mes viejo ya cerró: ahí queda ausente, y arranca una fila en el mes nuevo
    await bnGuardarPrueba(c, m.pac, m.nota, null, {mov:f.movCP});
    await bnSoltarPrueba(m.pac, f.id, c); await cpGuardar(f.id, {...(esFede() && !f.vino ? {ausente:true} : {}), proxContacto:''});
  } else await bnGuardarPrueba(c, m.pac, m.nota, f);
  bnDia = c.fechaISO; bnMes = bnDia.slice(0,7); bnCerrar(); bnRender();
  ummAviso(`${m.pac} pasó al ${bnLarga(c.fechaISO).toLowerCase()}, ${bnHora(c.hora)}.`);
});

/* ---------- planilla ⇄ clase ---------- */
async function cpmEnClase(cpId, pac, f){   // f(anotados) → anotados
  const l = (await db.collection('bienClases').where('pacs','array-contains',pac).get()).docs.filter(d=> (d.data().anot||[]).some(a=> a.cp===cpId));
  for(const d of l) await db.runTransaction(async t=>{ const x = (await t.get(d.ref)).data(), anot = f(x.anot||[]); t.update(d.ref, {anot, pacs:bnPacs(anot)}); });
}
// "Vino" tocado en la planilla: la clase muestra lo mismo
async function cpmVino(x, vino){ if(!x || !puedeVerBienestar()) return; try{ await cpmEnClase(x.id, x.alumno, l=> l.map(a=> a.cp===x.id ? {...a, pres:vino ? 'P' : ''} : a)); }catch(e){ console.warn('clase de prueba', e); } }
// se cargó por error: sale de la clase, de la planilla y de Movimientos
async function cpmBorrar(cpId, movId){
  const d = cpId ? await db.collection('clasesPrueba').doc(cpId).get() : null;
  if(d && d.exists){ await cpmEnClase(cpId, d.data().alumno, l=> l.filter(a=> a.cp!==cpId)); await borrarConCopia('clasesPrueba', cpId); }
  if(movId){ const m = await db.collection('movimientos').doc(movId).get(); if(m.exists && m.data().cpId===cpId) await borrarConCopia('movimientos', movId); }
}
