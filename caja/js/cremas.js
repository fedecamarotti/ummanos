/* =====================================================================
   CREMAS / COLÁGENOS (solo Fede)
   Toma de los movimientos diarios todo lo cargado con profesional Cremas o Colágenos.
   Datos propios en la colección "cremas":
     cremas/{idMovimiento} → { indica, cot }
     cremas/_stock         → { productos: { CODIGO: { venta, costo } } }   (USD)
   ===================================================================== */
let cTab = 'crema';
let mesCremas = { year: hoyRef.getFullYear(), month: hoyRef.getMonth()+1 };
let cremasMovsMes = [];          // movimientos diarios del mes elegido (si no es el mes de la tabla principal)
let cremasMesCargado = null;
let cremasExtra = {};            // { idMovimiento: {indica, cot} }
let cremasStock = {};            // { CODIGO: {venta, costo} }
let unsubCremas = null;
let cremasInicial = {fecha:'', cantidades:{}};   // cremas/_stockInicial
let cremasVentas = null;                          // todos los movimientos de cremas/colágenos (para descontar stock)
const PARTICULAR = 'PARTICULAR';
const fmtUsd = v => 'US$ ' + Number(v).toLocaleString('es-AR', {maximumFractionDigits: 2});
const parseDecimal = v => { const n = Number(String(v||'').replace(/\./g,'').replace(',','.')); return isNaN(n) ? 0 : n; };

// Tipo de producto según el área: crema (USD); colágeno, gel, Sup. Biohelper y Sup. Ysonut (en pesos)
function esGel(prof){ return /(^|[^a-z])gel(es)?([^a-z]|$)/.test(normBusqueda(prof)); }
function tipoProductoCrema(prof){
  const n = normBusqueda(prof);
  if(n.includes('libro')) return 'libro';
  if(n.includes('biohelper')) return 'biohelper';
  if(n.includes('ysonut')) return 'ysonut';
  return n.includes('colag') ? 'colageno' : (esGel(prof) ? 'gel' : 'crema');
}
function esColageno(prof){ const n = normBusqueda(prof); return n.includes('libro') || n.includes('colag') || esGel(prof) || n.includes('biohelper') || n.includes('ysonut'); }   // "en pesos"
function esProfCremas(prof){ const n = normBusqueda(prof); return n.includes('libro') || n.includes('crema') || n.includes('colag') || esGel(prof) || n.includes('biohelper') || n.includes('ysonut'); }
// Sup. Biohelper y Sup. Ysonut se compran por adelantado: el stock entra con las compras (cremas/_compras)
const esPrepago = t => t==='biohelper' || t==='ysonut';
const PROF_DE_TIPO = {biohelper:'SUP. BIOHELPER', ysonut:'SUP. YSONUT'};
const NOMBRE_TIPO = {crema:'cremas', colageno:'colágenos', gel:'geles', biohelper:'Sup. Biohelper', ysonut:'Sup. Ysonut', libro:'libros'};
let cremasCompras = [];   // cremas/_compras → items: [{id, fechaISO, tipo, proveedor, lineas:[{clave, nombre, cant, unit}], total, creadoMs}]
function lineasCompras(){
  const res = [];
  (cremasCompras||[]).forEach(c=> (c.lineas||[]).forEach((l, i)=> res.push({...l, id: c.id + ':' + i, compraId: c.id, idx: i, fechaISO: c.fechaISO, tipo: c.tipo, proveedor: c.proveedor||'', creadoMs: c.creadoMs||0})));
  return res;
}
// Lo que no es una venta: saldar deudas (marcadas o con concepto "SALDA DEUDA")
const esSaldaDeudaCrema = m => !!m.saldaDeuda || (m.saldaDeudas||[]).length > 0 || normBusqueda(m.concepto||'').includes('salda deuda');
function cMesInicio(){ return `${mesCremas.year}-${String(mesCremas.month).padStart(2,'0')}-01`; }
function cMesFin(){ let y = mesCremas.year, m = mesCremas.month+1; if(m>12){ m=1; y++; } return `${y}-${String(m).padStart(2,'0')}-01`; }
function cEsMesTabla(){ return mesCremas.year===mesActual.year && mesCremas.month===mesActual.month; }
function claveProducto(m){ return mayus((m.codigo||'').trim()) || mayus((m.concepto||'').trim()); }

function suscribirCremas(){
  if(unsubCremas || !esFedeOPedro()) return;
  unsubCremas = db.collection('cremas').onSnapshot(snap=>{
    cremasExtra = {}; cremasStock = {}; cremasInicial = {fecha:'', cantidades:{}};
    snap.docs.forEach(d=>{
      if(d.id==='_stock'){ cremasStock = d.data().productos || {}; cremasOcultos = d.data().ocultos || []; cremasOcultosVista = d.data().ocultosVista || []; }
      else if(d.id==='_stockInicial') cremasInicial = {fecha:'', cantidades:{}, ...d.data()};
      else if(d.id==='_pagos') cremasPagos = d.data().lineas || [];
      else if(d.id==='_ajustes') cremasAjustes = d.data().items || [];
      else if(d.id==='_compras') cremasCompras = d.data().items || [];
      else if(d.id==='_pctProf') cremasPctProf = d.data().hist || {};
      else if(!d.id.startsWith('_')) cremasExtra[d.id] = d.data();
    });
    renderCremas();
    if(typeof lqAlCargarCremas==='function') lqAlCargarCremas();   // las liquidaciones usan "indica" y costos de las ventas
    if(typeof lpAlCargarCremas==='function') lpAlCargarCremas();   // Lista de precios: costos y valores de productos
  }, err=>{
    document.getElementById('cTbody').innerHTML = `<tr><td colspan="12" class="empty-state" style="color:#a13a3a;">No se pudieron cargar los datos de cremas: ${err.message}</td></tr>`;
  });
}
// Movimientos del mes: si coincide con el mes de la tabla principal se usan esos (ya están en vivo);
// si no, se leen una vez de la base.
async function cargarMovsCremas(){
  if(cEsMesTabla()){ cremasMesCargado = null; return; }
  const key = cMesInicio();
  if(cremasMesCargado === key) return;
  cremasMesCargado = key;
  try{
    const snap = await db.collection('movimientos').where('fechaISO','>=', cMesInicio()).where('fechaISO','<', cMesFin()).get();
    if(cremasMesCargado !== key) return;
    cremasMovsMes = snap.docs.map(d=> ({id:d.id, ...d.data()}));
  }catch(e){ cremasMovsMes = []; alert("No se pudieron cargar los movimientos: " + e.message); }
  renderCremas();
}
function movimientosCremas(){
  const base = cEsMesTabla() ? movimientos : cremasMovsMes;
  return base
    .filter(m=> !m.migrado && esProfCremas(m.prof) && !esSaldaDeudaCrema(m) && !esGastoMov(m) && tipoProductoCrema(m.prof)===cTab)
    .sort((a,b)=> a.fechaISO===b.fechaISO ? 0 : (a.fechaISO < b.fechaISO ? -1 : 1));
}
// Cuentas de cada fila
// Precio (venta y costo) vigente a una fecha: cada cambio de precio rige desde el día en que se hizo
function precioCremaAl(clave, fechaISO){
  const p = cremasStock[clave] || {};
  const hist = Array.isArray(p.hist) ? p.hist : [];
  if(!hist.length) return p;
  let vig = hist[0];
  hist.forEach(h=>{ if(h.desde <= fechaISO) vig = h; });
  // si en el historial ese dato quedó vacío (costo cargado sin historial), se usa el que figura hoy en Stock
  const vacio = v=> v==null || v==='';
  return {...vig, costo: vacio(vig.costo) ? p.costo : vig.costo, venta: vacio(vig.venta) ? p.venta : vig.venta};
}
// Unidades de una venta (campo cantidad; las viejas son de 1)
const cantMov = m=> Math.max(1, parseInt(m && m.cantidad, 10) || 1);
/* ---- % profesional de cada producto, con historial: cremas/_pctProf → hist: {tipo: [{desde, pct, por}]} ----
   Cada venta usa el % vigente en su fecha. No se puede cambiar desde un mes anterior (esas liquidaciones ya se cerraron). */
let cremasPctProf = {};
const PCT_PROF_INICIAL = {crema:50, colageno:50, gel:50, biohelper:50, ysonut:50, libro:90, vip:50};
function pctProfAl(tipo, fechaISO){
  let pct = PCT_PROF_INICIAL[tipo] ?? 50;
  (cremasPctProf[tipo] || []).slice().sort((a,b)=> a.desde < b.desde ? -1 : 1).forEach(h=>{ if(h.desde <= (fechaISO||'9999')) pct = Number(h.pct); });
  return pct;
}
function calcularCrema(m){
  const ex = cremasExtra[m.id] || {};
  const prod = precioCremaAl(claveProducto(m), m.fechaISO);
  // Pago px: lo cargado en la caja, salvo que en esta planilla se haya puesto el valor en pesos (pagos en dólares, por ejemplo)
  const pagoEditado = ex.pagoPx!=null && ex.pagoPx!=='';
  const pago = pagoEditado ? Number(ex.pagoPx) : (Number(m.valor)||0);
  const indica = ex.indica || m.indicaCrema || PARTICULAR;   // en la planilla se puede cambiar; si no, lo que se eligió al cargar la venta
  const cot = Number(ex.cot)||0;
  const costo = prod.costo!=null && prod.costo!=='' ? Number(prod.costo) : null;   // cremas: USD · colágenos y geles: pesos
  const colageno = esColageno(m.prof);
  const bon = ex.pagado==='bon';
  // Costo sugerido en pesos: cremas = costo USD × cotización; colágenos y geles = el costo de Stock
  const costoSug = (colageno ? (costo!=null ? Math.round(costo) : null) : (cot && costo!=null ? Math.round(costo * cot) : null));
  const costoSugTot = costoSug==null ? null : costoSug * cantMov(m);   // costo por unidad × cantidad
  const tieneCostoArs = ex.costoArs!=null && ex.costoArs!=='';
  const aPagar = bon ? 0 : (tieneCostoArs ? Number(ex.costoArs) : costoSugTot);
  const costoEditado = !bon && tieneCostoArs && Number(ex.costoArs)!==costoSugTot;
  const pctP = pctProfAl(tipoProductoCrema(m.prof), m.fechaISO);
  const prof = aPagar==null ? null : (bon || indica===PARTICULAR ? 0 : Math.round((pago - aPagar) * pctP / 100));   // % del margen al que lo indicó (va a su liquidación); el % se fija en "% profesional"
  const ummana = aPagar==null ? null : pago - aPagar - prof;
  return { pago, pagoEditado, indica, cot, colageno, bon, pagado: ['si','bon'].includes(ex.pagado) ? ex.pagado : 'no', venta: !colageno && prod.venta!=null && prod.venta!=='' ? Number(prod.venta) : null, costo, costoSug: costoSugTot, costoEditado, aPagar, prof, ummana };
}
// Proveedor de cada tipo de producto (siempre el mismo)
const PROV_CREMAS = {crema:'GISE', colageno:'FLAVIA', gel:'GABRIELA'};
const TIPO_DE_PROV = {GISE:'crema', FLAVIA:'colageno', GABRIELA:'gel'};
const lineaNueva = l => !!l.proveedor && Array.isArray(l.ids);   // pagos cargados con el "+" (con proveedor y sus ventas); los viejos se agrupan por fecha (algunos traen una lista "ids" de antes que no se usa)
// Pago de cada venta: { idVenta: línea de pago }
function pagosPorVenta(ventas){
  const res = {};
  cremasPagos.filter(lineaNueva).forEach(l=> l.ids.forEach(id=> res[id] = l));
  ['crema','colageno','gel'].forEach(tipo=>{
    const viejas = cremasPagos.filter(l=> !lineaNueva(l) && l.tipo===tipo);
    if(!viejas.length) return;
    const vs = ventas.filter(m=> tipoProductoCrema(m.prof)===tipo && !res[m.id]);
    gruposDePago(vs, tipo, viejas).forEach(g=> g.ventas.forEach(m=> res[m.id] = g.linea));
  });
  return res;
}

/* ---- Vista, mes y pestañas ---- */
document.getElementById('btnCremas').onclick = ()=> mostrarVista('cremas');
document.getElementById('cMesPrev').onclick = ()=>{ mesCremas.month--; if(mesCremas.month<1){ mesCremas.month=12; mesCremas.year--; } renderCremas(); };
document.getElementById('cMesNext').onclick = ()=>{ mesCremas.month++; if(mesCremas.month>12){ mesCremas.month=1; mesCremas.year++; } renderCremas(); };
document.querySelectorAll('.c-tab[data-ctab]').forEach(b=> b.onclick = ()=>{ cTab = b.dataset.ctab; renderCremas(); });
['cfFecha','cfPaciente','cfConcepto','cfIndica'].forEach(id=> document.getElementById(id).addEventListener('input', renderCremas));
['cfStock','cfsArea','cfsStock'].forEach(id=> document.getElementById(id).addEventListener('input', renderCremasStock));

// Pelotita roja en Cremas / Colágenos cuando hay ventas sin pagar al proveedor (recordatorio), y en Productos si alguna la tiene
function puntosProductos(){
  if(cremasVentas==null || !esFedeOPedro()) return;
  const todas = ventasCremasTodas(), pagos = pagosPorVenta(todas), deben = [];
  [['crema','Cremas'],['colageno','Colágenos']].forEach(([t, nom])=>{
    const debe = todas.some(m=> tipoProductoCrema(m.prof)===t && !pagos[m.id]);
    if(debe) deben.push(nom);
    const b = document.querySelector(`.c-tab[data-ctab="${t}"]`); if(!b) return;
    b.classList.toggle('s-punto-rojo', debe);
    b.title = debe ? 'Hay ventas sin pagar al proveedor' : '';
  });
  const arriba = document.querySelector('#fedeTabs [data-ir="cremas"]');
  arriba.classList.toggle('s-punto-rojo', !!deben.length);
  arriba.title = deben.length ? 'Ventas sin pagar al proveedor: ' + deben.join(' y ') : '';
}
// Al entrar al sistema: carga lo necesario para la pelotita sin tener que abrir Productos
function avisosProductos(intento){
  if(!currentUser || !esFedeOPedro()) return;
  if(!Object.keys(CONCEPTOS).some(esProfCremas)){ if((intento||0) < 20) setTimeout(()=> avisosProductos((intento||0)+1), 1000); return; }
  suscribirCremas();
  if(cremasVentas==null) cargarVentasCremas();
}
function renderCremas(){
  puntosProductos();
  if(vistaActual!=='cremas') return;
  document.getElementById('cMesLabel').textContent = `${MESES[mesCremas.month-1]} ${mesCremas.year}`;
  document.getElementById('cMesNext').disabled = mesCremas.year===hoyRef.getFullYear() && mesCremas.month===(hoyRef.getMonth()+1);
  document.getElementById('cMesPrev').disabled = cMesInicio() <= CREMAS_DESDE.slice(0,8) + '01';   // arranca en agosto 2026
  const esLibros = cTab==='libro';
  const esVip = cTab==='vip';   // Sup. VIP: la planilla de Suplementación (la misma que usa Tiara en Movimientos)
  const esMovs = cTab!=='stock' && cTab!=='informes' && !esLibros && !esVip;
  document.getElementById('cMesSel').style.visibility = esMovs || esLibros || esVip ? '' : 'hidden';
  { const sp = document.getElementById('suPanel'), vc = document.getElementById('vistaCremas');
    if(esVip){
      if(sp.parentElement!==vc) document.getElementById('cPanelInf').after(sp);
      sp.classList.remove('col-hidden');
      if(typeof suscribirSupl==='function'){ suscribirSupl(); renderSupl(); }
    } else if(sp.parentElement===vc) sp.classList.add('col-hidden');
    document.getElementById('cBtnVipFijo').classList.toggle('col-hidden', !esVip || !esFedeOPedro()); }   // Stock e Informes no van por mes
  document.querySelectorAll('.c-tab[data-ctab]').forEach(b=> b.classList.toggle('active', b.dataset.ctab===cTab));
  document.getElementById('cPanelMovs').classList.toggle('col-hidden', !esMovs);
  document.getElementById('cPanelStock').classList.toggle('col-hidden', cTab!=='stock');
  document.getElementById('cPanelInf').classList.toggle('col-hidden', cTab!=='informes');
  document.getElementById('cPanelLibros').classList.toggle('col-hidden', !esLibros);
  document.getElementById('cBtnLinea').classList.add('col-hidden');   // reemplazado por el + (Cargar pago)
  document.getElementById('cBtnStockIni').classList.add('col-hidden');   // ya no se usa
  const fab = document.getElementById('cBtnPagoNuevo');
  fab.classList.toggle('col-hidden', !(esMovs || esVip) || cTab==='gel');   // geles: a Gaby se le paga por su liquidación
  fab.title = esVip ? 'Nueva fila' : esPrepago(cTab) ? 'Cargar compra' : 'Cargar pago'; fab.setAttribute('aria-label', fab.title);
  document.getElementById('cBtnAjuste').classList.toggle('col-hidden', cTab==='informes' || esVip);
  document.getElementById('cBtnPctProf').classList.toggle('col-hidden', !(esMovs || esLibros || esVip) || !esFedeOPedro());
  { const hoyPct = pctProfAl(cTab, cMesFin() > hoyISO() ? hoyISO() : cMesInicio());   // el % del mes que se está viendo
    const thP = document.getElementById('cThProf'); if(thP) thP.textContent = `${hoyPct}% prof`;
    const thM = document.getElementById('lThMarie'), thU = document.getElementById('lThUmm');
    if(esLibros && thM){ thM.textContent = `${hoyPct}% Marie`; thU.textContent = `${100-hoyPct}% Ummana`; } }
  const ojo = document.getElementById('cBtnOcultos');
  ojo.classList.toggle('col-hidden', cTab!=='stock');
  ojo.classList.toggle('activo', cVerOcultos);
  ojo.innerHTML = cVerOcultos ? OJO_TACHADO : OJO;
  ojo.title = cVerOcultos ? 'Dejar de mostrar los ocultos' : 'Mostrar los productos ocultos';
  document.getElementById('cBtnPagados').classList.add('col-hidden');   // ya no se usa: la tabla va por mes
  if(cremasVentas==null) cargarVentasCremas();
  if(esMovs) renderCremasMovs();
  else if(esLibros) renderLibros();
  else if(cTab==='stock'){ renderCremasStock(); sincronizarPreciosConceptos(); }
  else renderInformeProductos();
}

/* ---- Pestaña: movimientos cremas/colágenos ---- */
const celdaMonto = v => v==null ? '<span class="pend">—</span>' : fmtPesos(v);
/* ---- Pestañas Cremas / Colágenos / Geles: todo acumulado desde el 20/8, con líneas de pago ---- */
const CREMAS_DESDE = '2026-08-20';
let cremasPagos = [];   // cremas/_pagos → lineas: [{id, tipo, fechaPago, ids:[movId…]}]
const msCreado = m => m.creadoEn && m.creadoEn.toMillis ? m.creadoEn.toMillis() : 0;
function ventasCremasTodas(){
  const porId = {};
  (cremasVentas||[]).forEach(m=> porId[m.id] = m);
  movimientos.forEach(m=>{ if(esProfCremas(m.prof)) porId[m.id] = m; });   // lo del mes en curso, en vivo
  return Object.values(porId)
    .filter(m=> !m.migrado && m.fechaISO >= CREMAS_DESDE && esProfCremas(m.prof) && !esSaldaDeudaCrema(m) && !esGastoMov(m))
    .sort((a,b)=> a.fechaISO===b.fechaISO ? msCreado(a)-msCreado(b) : (a.fechaISO < b.fechaISO ? -1 : 1));
}
/* ---- Ingresos / retiros de stock (los trae o se los lleva el proveedor) ---- */
let cremasAjustes = [];   // cremas/_ajustes → items: [{id, fechaISO, clave, tipo:'ingreso'|'retiro', cant, detalle, creadoMs}]
function ajustesCremas(){ return (cremasAjustes||[]).filter(a=> a.fechaISO >= CREMAS_DESDE); }
// Stock de cada producto después de cada venta / ingreso / retiro (a partir del stock inicial)
// Productos sin conteo inicial: arrancan en 0 si tienen algún ingreso o compra (los suplementos)
const tieneIngresos = k => (cremasAjustes||[]).some(a=> a.clave===k && a.tipo!=='retiro') || lineasCompras().some(l=> l.clave===k);
function stockDespuesDeVenta(ventas){
  const ini = cremasInicial.cantidades || {};
  const res = {};
  const eventos = {};
  ventas.forEach(m=> (eventos[claveProducto(m)] = eventos[claveProducto(m)] || []).push({id:m.id, fecha:m.fechaISO, orden:msCreado(m), delta:-1}));
  ajustesCremas().forEach(a=> (eventos[a.clave] = eventos[a.clave] || []).push({id:a.id, fecha:a.fechaISO, orden:a.creadoMs||0, delta: a.tipo==='retiro' ? -Number(a.cant) : Number(a.cant)}));
  lineasCompras().forEach(l=> (eventos[l.clave] = eventos[l.clave] || []).push({id:l.id, fecha:l.fechaISO, orden:l.creadoMs||0, delta: Number(l.cant)||0}));
  Object.entries(eventos).forEach(([k, lista])=>{
    const conConteo = ini[k]!=null && ini[k]!=='';
    if(!conConteo && !tieneIngresos(k)) return;
    const fIni = conConteo ? (cremasInicial.fecha || '0000-00-00') : '0000-00-00';
    lista.sort((a,b)=> a.fecha===b.fecha ? a.orden-b.orden : (a.fecha < b.fecha ? -1 : 1));
    const base = conConteo ? Number(ini[k]) : 0;
    let acum = base;
    lista.filter(e=> e.fecha >= fIni).forEach(e=>{ acum += e.delta; res[e.id] = acum; });
    // antes del conteo: se reconstruye hacia atrás
    const antes = lista.filter(e=> e.fecha < fIni);
    let atras = base;
    for(let i = antes.length - 1; i >= 0; i--){ res[antes[i].id] = atras; atras -= antes[i].delta; }
  });
  return res;
}
/* A qué liquidación va cada venta (lo vendido en un mes va en la liquidación del mes siguiente) */
const LIQ_CORTO = {'GABRIELA BASLINI':'Gaby', 'MARIELA HERRERO':'Marie'};
function liquidacionDeVenta(m, c, tipo, pago){
  // cremas y colágenos: cuenta desde el pago al proveedor; lo demás, desde la venta
  const base = (tipo==='crema' || tipo==='colageno') && pago && pago.fechaPago ? pago.fechaPago : m.fechaISO;
  const [y, mo] = (base||'').slice(0,7).split('-').map(Number);
  const sig = mo===12 ? {y:y+1, m:1} : {y, m:mo+1};
  const mesTxt = y ? MESES[sig.m-1].slice(0,3) : '';
  const corto = n=> LIQ_CORTO[n] || String(n||'').split(/[\s,]+/).filter(Boolean)[0] || '';
  const quienes = [];
  if(tipo==='gel') quienes.push('Gaby');
  if(tipo==='libro') quienes.push('Marie');
  if(c && c.indica && c.indica!==PARTICULAR && (c.prof==null || c.prof>0)){
    const per = typeof lqPersonaDeIndica==='function' ? lqPersonaDeIndica(c.indica) : null;
    const n = corto(per || c.indica);
    if(n && !quienes.includes(n)) quienes.push(n);
  }
  return {txt: quienes.length ? quienes.join(' / ') + ' · ' + mesTxt : '', vacia: !quienes.length};
}
function celdaLiquidacion(m, c, tipo, pago){
  if((tipo==='crema' || tipo==='colageno') && !pago) return `<td><span class="pend" title="Se suma a la liquidación cuando se le paga al proveedor">—</span></td>`;
  const r = liquidacionDeVenta(m, c, tipo, pago);
  if(r.vacia) return `<td><span class="pend" title="Particular: no va a ninguna liquidación">—</span></td>`;
  const det = tipo==='crema' || tipo==='colageno' ? '50% al que lo indicó (cuenta desde el pago al proveedor)' : tipo==='gel' ? 'Costo a Gaby' + (c && c.prof ? ' y 50% al que lo indicó' : '') : (tipo==='libro' ? '90% a Marie' : '50% al que lo indicó');
  return `<td><span class="c-liq" title="${det}, en la liquidación del mes siguiente">${r.txt}</span></td>`;
}
const C_ANCHOS = {fecha:'58px', pac:'180px', conc:'250px', cant:'44px', stock:'52px', indica:'150px', usd:'84px', pago:'100px', costo:'104px', cot:'80px', pagado:'96px', liq:'110px', prof:'96px', umm:'110px'};
function renderCremasMovs(){
  const tb = document.getElementById('cTbody'), tf = document.getElementById('cTfoot');
  const ae = document.activeElement;
  if(ae && tb.contains(ae) && (ae.classList.contains('c-cot') || ae.classList.contains('c-pagopx') || ae.classList.contains('c-costo'))) return; // no pisar lo que se está escribiendo
  const usd = cTab==='crema';   // colágenos y geles: solo pesos
  const sinProf = false;   // todas las pestañas tienen "Indica" y "50% prof"
  const conLiq = cTab==='crema' || cTab==='colageno';   // tienen "Pagado" (al proveedor) y además "Liquidación"
  const COLS = (usd ? ['fecha','pac','conc','cant','stock','indica','usd','pago','costo','cot','pagado','liq','prof','umm']
                   : ['fecha','pac','conc','cant','stock','indica','pago','costo','pagado','liq','prof','umm']).filter(k=> k!=='liq' || conLiq);
  tb.closest('table').classList.toggle('c-con-liq', conLiq);
  tb.closest('table').classList.remove('c-sin-prof');
  const nCols = COLS.length;
  tb.closest('table').classList.toggle('c-pesos', !usd);
  document.getElementById('cCols').innerHTML = COLS.map(k=> C_ANCHOS[k] ? `<col style="width:${C_ANCHOS[k]}">` : '<col>').join('');
  // ancho mínimo = suma de las columnas: si la ventana es más chica, la tabla se desplaza en vez de aplastarse
  tb.closest('table').style.minWidth = COLS.reduce((a,k)=> a + (parseInt(C_ANCHOS[k])||0), 0) + 'px';
  const prepago = esPrepago(cTab);
  const porLiq = cTab==='gel';   // geles: costo y 50% se pagan en la liquidación de Gaby (sin pago al proveedor aparte)
  // Geles y suplementos no tienen pago al proveedor que sumar: la columna dice a qué liquidación va cada venta
  const thPag = document.getElementById('cThPagado'); if(thPag) thPag.textContent = porLiq || prepago ? 'Liquidación' : 'Pagado';
  // arma una fila con las columnas de la pestaña; span = {desde, hasta, html} une celdas (título de pago / totales)
  const fila = (cls, cells, span)=>{
    const i0 = span ? COLS.indexOf(span.desde) : -1, i1 = span ? COLS.indexOf(span.hasta) : -1;
    return `<tr class="${cls}">` + COLS.map((k,i)=>{
      if(i>i0 && i<=i1) return '';
      if(i===i0) return `<td colspan="${i1-i0+1}" class="left">${span.html}</td>`;
      return cells[k] ?? '<td></td>';
    }).join('') + '</tr>';
  };
  if(cremasVentas==null){ tb.innerHTML = `<tr><td colspan="${nCols}" class="empty-state">Cargando ventas…</td></tr>`; tf.innerHTML = ''; return; }
  const f = id => document.getElementById(id).value;
  const todas = ventasCremasTodas();
  const stockTras = stockDespuesDeVenta(todas);
  const pagos = pagosPorVenta(todas);
  const delTipo = todas.filter(m=> tipoProductoCrema(m.prof)===cTab);
  const prods = {}; productosCremas().forEach(p=> prods[p.clave] = p);
  const ajTipo = ajustesCremas().filter(a=> prods[a.clave] ? tipoProductoCrema(prods[a.clave].prof)===cTab : false);
  const lineasTipo = cremasPagos.filter(l=> l.tipo===cTab).slice().sort((a,b)=> a.fechaPago < b.fechaPago ? -1 : (a.fechaPago > b.fechaPago ? 1 : 0));
  const pasa = m=>{
    const c = calcularCrema(m);
    return (!f('cfFecha') || contiene(isoToDisplay(m.fechaISO), f('cfFecha')))
      && (!f('cfPaciente') || contiene(m.pac, f('cfPaciente')))
      && (!f('cfConcepto') || contiene(m.concepto, f('cfConcepto')))
      && (!f('cfIndica') || contiene(c.indica, f('cfIndica')));
  };
  const pasaAj = a=>{
    const p = prods[a.clave] || {};
    return (!f('cfFecha') || contiene(isoToDisplay(a.fechaISO), f('cfFecha')))
      && (!f('cfPaciente') || contiene((a.tipo==='retiro' ? 'RETIRO ' : 'INGRESO ') + (a.detalle||''), f('cfPaciente')))
      && (!f('cfConcepto') || contiene(p.nombre||'', f('cfConcepto')))
      && !f('cfIndica');
  };
  const filtrando = ['cfFecha','cfPaciente','cfConcepto','cfIndica'].some(id=> f(id));
  const delMes = x=> x >= cMesInicio() && x < cMesFin();   // la tabla va por mes, como Sueros y Movimientos
  const nombreTipo = NOMBRE_TIPO[cTab] || '';
  const profs = [PARTICULAR, ...todosLosNombresDeProfesionales().filter(n=> !esProfCremas(n))];
  const celdaStock = id=>{ const st = stockTras[id]; return `<td class="${st!=null && st<0 ? 'neg' : ''}" style="font-weight:700;">${st==null ? '<span class="pend">—</span>' : st}</td>`; };
  const filaVenta = m=>{
    const c = calcularCrema(m);
    const opts = profs.map(n=> `<option ${n===c.indica?'selected':''}>${n}</option>`).join('');
    const sinStock = c.colageno ? c.costo==null : (c.venta==null && c.costo==null);
    const l = pagos[m.id] || (prepago ? {prepago:true} : (porLiq ? {liq:true} : null));   // sin pago al proveedor: costo, cot., 50% prof y Ummana quedan con guión (los suplementos ya están pagos: se compran antes)
    const guion = '<td><span class="pend">—</span></td>';
    return fila('', {
      fecha: `<td>${isoToDisplay(m.fechaISO)}</td>`,
      pac: `<td class="left">${m.pac||''}</td>`,
      conc: `<td class="concepto">${m.concepto||''}${sinStock ? ' <span class="c-aviso" title="Este producto no tiene precios en la Lista de precios">sin precio</span>' : ''}</td>`,
      cant: `<td class="c-cant">-${cantMov(m)}</td>`,
      stock: celdaStock(m.id),
      indica: `<td><select class="c-indica" data-id="${m.id}">${opts}</select></td>`,
      usd: `<td class="monto">${c.venta==null ? '<span class="pend">—</span>' : fmtUsd(c.venta)}</td>`,
      pago: `<td><input class="c-pagopx ${c.pagoEditado ? 'editado' : ''} ${!c.pagoEditado && m.moneda==='USD' ? 'usd' : ''}" data-id="${m.id}" inputmode="numeric"
        value="${c.pagoEditado ? fmtPesos(c.pago) : (m.moneda==='USD' ? 'US$ ' : '$') + Number(m.valor||0).toLocaleString('es-AR')}"
        title="${c.pagoEditado ? `Editado acá. En la caja: ${m.moneda==='USD' ? 'US$ ' : '$'}${Number(m.valor||0).toLocaleString('es-AR')}. Borralo para volver a ese valor.` : 'Podés poner el valor en pesos (por ejemplo, si pagó en dólares)'}"></td>`,
      costo: !l ? guion : `<td><input class="c-costo ${c.costoEditado ? 'editado' : ''}" data-id="${m.id}" inputmode="numeric" value="${c.aPagar!=null ? fmtPesos(c.aPagar) : ''}" placeholder="—" ${c.bon ? 'disabled' : ''}
        title="${c.bon ? 'Bonificada: no se le paga al proveedor' : (c.colageno ? 'Costo pagado (sugerido de la Lista de precios); lo podés cambiar' : (c.costo!=null ? `Costo ${fmtUsd(c.costo)} × cotización; lo podés cambiar` : 'Sin costo en la Lista de precios'))}"></td>`,
      cot: !l ? guion : `<td><input class="c-cot" data-id="${m.id}" inputmode="numeric" value="${c.cot ? c.cot.toLocaleString('es-AR') : ''}" placeholder="—"></td>`,
      pagado: l && (l.liq || l.prepago) ? celdaLiquidacion(m, c, cTab) : `<td>${l ? `<button type="button" class="c-pag-fecha" data-pago="${l.id}" title="Pagado el ${isoToDisplay(l.fechaPago)}${l.proveedor ? ' a ' + l.proveedor : ''} — tocá para ver el detalle">${c.bon ? 'BON' : isoToDisplay(l.fechaPago)}</button>` : '<span class="pend">—</span>'}</td>`,
      liq: celdaLiquidacion(m, c, cTab, pagos[m.id]),
      prof: l ? `<td class="monto" title="${c.prof ? 'Va a ' + liquidacionDeVenta(m, c, cTab, l).txt.toLowerCase() : ''}">${celdaMonto(c.prof)}</td>` : guion,
      umm: l ? `<td class="monto ${c.ummana!=null && c.ummana<0 ? 'neg' : ''}">${celdaMonto(c.ummana)}</td>` : guion,
    });
  };
  const filaAjuste = a=>{
    const p = prods[a.clave] || {};
    const ing = a.tipo!=='retiro';
    return fila(`c-ajuste ${ing ? 'ing' : 'ret'}`, {
      fecha: `<td>${isoToDisplay(a.fechaISO)}</td>`,
      pac: `<td class="left">${ing ? 'INGRESO' : 'RETIRO'}${a.detalle ? ' · ' + a.detalle : ''}</td>`,
      conc: `<td class="concepto">${p.nombre || p.codigo || a.clave}</td>`,
      cant: `<td class="c-cant">${ing ? '+' : '-'}${Number(a.cant).toLocaleString('es-AR')}</td>`,
      stock: celdaStock(a.id),
      umm: `<td><button class="c-linea-quitar" data-quitar-ajuste="${a.id}" title="Eliminar este ${ing ? 'ingreso' : 'retiro'}">✕</button></td>`,
    });
  };
  const filaCompra = l=> fila('c-ajuste ing', {
      fecha: `<td>${isoToDisplay(l.fechaISO)}</td>`,
      pac: `<td class="left">COMPRA${l.proveedor ? ' · ' + l.proveedor : ''}</td>`,
      conc: `<td class="concepto">${l.nombre || l.clave}</td>`,
      cant: `<td class="c-cant">+${Number(l.cant).toLocaleString('es-AR')}</td>`,
      stock: celdaStock(l.id),
      costo: `<td class="monto" title="${Number(l.cant).toLocaleString('es-AR')} × ${fmtPesos(l.unit||0)}">${fmtPesos((Number(l.cant)||0) * (Number(l.unit)||0))}</td>`,
      umm: `<td><button class="c-linea-quitar" data-quitar-compra="${l.id}" title="Eliminar este producto de la compra">✕</button></td>`,
    });
  const sumas = vs=> vs.reduce((a,m)=>{ const c = calcularCrema(m); a.pago += c.pago; a.pagar += c.aPagar||0; a.prof += c.prof||0; a.umm += c.ummana||0; return a; }, {pago:0, pagar:0, prof:0, umm:0});
  const filaPago = l=>{
    const vs = delTipo.filter(m=> pagos[m.id]===l);
    const s = sumas(vs);
    const total = lineaNueva(l) && l.total!=null ? Number(l.total) : s.pagar;
    const prov = l.proveedor || PROV_CREMAS[l.tipo] || '';
    const tit = `<span class="c-linea-tit">PAGO${prov ? ' · ' + prov : ''}</span> <span class="c-linea-n">${vs.length} ${vs.length===1?'venta':'ventas'}${l.cot ? ' · cot. ' + Number(l.cot).toLocaleString('es-AR') : ''}</span>`;
    return fila('c-linea', {
      fecha: `<td>${lineaNueva(l) ? isoToDisplay(l.fechaPago) : `<button class="c-linea-fecha" data-linea="${l.id}" title="Cambiar la fecha de pago">${isoToDisplay(l.fechaPago)}</button>`}</td>`,
      pago: `<td class="monto">${fmtPesos(s.pago)}</td>`,
      costo: `<td class="monto">${fmtPesos(total)}</td>`,
      prof: `<td class="monto">${fmtPesos(s.prof)}</td>`,
      umm: `<td class="monto ${s.umm<0?'neg':''}">${fmtPesos(s.umm)} <button class="c-linea-quitar" data-quitar-linea="${l.id}" title="Eliminar este pago">✕</button></td>`,
    }, {desde:'pac', hasta: usd ? 'usd' : (sinProf ? 'stock' : 'indica'), html: tit});
  };
  // Lo ya pagado se puede ocultar ("Ver pagados"); sin pagados a la vista, solo lo pendiente
  const ventasVis = delTipo.filter(m=> delMes(m.fechaISO)).filter(pasa);
  const items = [
    ...ventasVis.map(m=> ({f:m.fechaISO, o:msCreado(m), html:()=> filaVenta(m)})),
    ...ajTipo.filter(a=> delMes(a.fechaISO)).filter(pasaAj).map(a=> ({f:a.fechaISO, o:a.creadoMs||0, html:()=> filaAjuste(a)})),
    ...(prepago ? lineasCompras().filter(l=> l.tipo===cTab && delMes(l.fechaISO))
        .filter(l=> (!f('cfFecha') || contiene(isoToDisplay(l.fechaISO), f('cfFecha'))) && (!f('cfPaciente') || contiene('COMPRA ' + l.proveedor, f('cfPaciente'))) && (!f('cfConcepto') || contiene(l.nombre||'', f('cfConcepto'))) && !f('cfIndica'))
        .map(l=> ({f:l.fechaISO, o:l.creadoMs||0, html:()=> filaCompra(l)})) : []),
  ].sort((a,b)=> a.f===b.f ? a.o-b.o : (a.f < b.f ? -1 : 1));
  let html = items.map(x=> x.html()).join('');
  if(!items.length) html = `<tr><td colspan="${nCols}" class="empty-state">${filtrando ? 'No hay ventas con ese filtro en este mes.' : `No hay ventas de ${nombreTipo} en este mes.`}</td></tr>`;
  tb.innerHTML = html;
  // Totales de las ventas a la vista (línea fija abajo, como en Sueros)
  const s = sumas(ventasVis);
  const pagadasVis = ventasVis.filter(m=> pagos[m.id] || prepago || porLiq);
  const sp = sumas(pagadasVis);   // costo, 50% prof y Ummana: solo lo ya pagado
  s.pagar = sp.pagar; s.prof = sp.prof; s.umm = sp.umm;
  const totM = v=> pagadasVis.length ? fmtPesos(v) : '<span class="pend">—</span>';
  tf.innerHTML = ventasVis.length ? fila('', {
    pago: `<td class="monto">${fmtPesos(s.pago)}</td>`,
    costo: `<td class="monto">${totM(s.pagar)}</td>`,
    prof: `<td class="monto">${totM(s.prof)}</td>`,
    umm: `<td class="monto ${s.umm<0?'neg':''}">${totM(s.umm)}</td>`,
  }, {desde:'fecha', hasta: usd ? 'usd' : (sinProf ? 'stock' : 'indica'), html: `TOTALES <span class="tot-cant">(${ventasVis.length} ${ventasVis.length===1?'venta':'ventas'})</span>`}) : '';
  const verBtn = tb.querySelector('.c-ver-pagados');
  if(verBtn) verBtn.onclick = ()=>{ cVerPagados = true; renderCremasMovs(); };
  tb.querySelectorAll('.c-indica').forEach(sel=> sel.onchange = ()=> guardarExtraCrema(sel.dataset.id, {indica: sel.value}));
  tb.querySelectorAll('.c-pagopx').forEach(inp=>{
    inp.addEventListener('focus', ()=>{
      const ex = cremasExtra[inp.dataset.id] || {};
      inp.value = ex.pagoPx!=null && ex.pagoPx!=='' ? Number(ex.pagoPx).toLocaleString('es-AR') : '';
      inp.placeholder = 'pesos';
    });
    inp.addEventListener('input', ()=> formatearInputMonto(inp));
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); inp.blur(); } if(e.key==='Escape'){ e.preventDefault(); inp.dataset.cancelar='1'; inp.blur(); } });
    inp.addEventListener('blur', ()=>{
      const id = inp.dataset.id, ex = cremasExtra[id] || {};
      const antes = ex.pagoPx!=null && ex.pagoPx!=='' ? Number(ex.pagoPx) : null;
      const v = inp.value.trim()==='' ? null : parseMonto(inp.value);
      if(inp.dataset.cancelar || v===antes){ delete inp.dataset.cancelar; renderCremasMovs(); return; }
      guardarExtraCrema(id, {pagoPx: v});
    });
  });
  // Costo: sugerido (de Stock, o USD × cotización) y editable; vacío = vuelve al sugerido
  tb.querySelectorAll('.c-costo').forEach(inp=>{
    inp.addEventListener('focus', ()=>{ inp.value = inp.value.replace(/[^\d]/g,'') ? Number(inp.value.replace(/[^\d]/g,'')).toLocaleString('es-AR') : ''; inp.select(); });
    inp.addEventListener('input', ()=> formatearInputMonto(inp));
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); inp.blur(); } if(e.key==='Escape'){ e.preventDefault(); inp.dataset.cancelar='1'; inp.blur(); } });
    inp.addEventListener('blur', ()=>{
      const id = inp.dataset.id, ex = cremasExtra[id] || {};
      const m = delTipo.find(x=> x.id===id); if(!m) return;
      const c = calcularCrema(m);
      const antes = ex.costoArs!=null && ex.costoArs!=='' ? Number(ex.costoArs) : null;
      let v = inp.value.trim()==='' ? null : parseMonto(inp.value);
      if(v!=null && v===c.costoSug) v = null;   // igual al sugerido: no queda como editado
      if(inp.dataset.cancelar || v===antes){ delete inp.dataset.cancelar; renderCremasMovs(); return; }
      guardarExtraCrema(id, {costoArs: v});
    });
  });
  tb.querySelectorAll('.c-cot').forEach(inp=>{
    inp.addEventListener('input', ()=> formatearInputMonto(inp));
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); inp.blur(); } });
    inp.addEventListener('blur', ()=>{
      const v = parseMonto(inp.value), antes = Number((cremasExtra[inp.dataset.id]||{}).cot)||0;
      if(v !== antes) guardarExtraCrema(inp.dataset.id, {cot: v}); else renderCremasMovs();
    });
  });
  tb.querySelectorAll('[data-linea]').forEach(b=> b.onclick = ()=> abrirLineaPago(b.dataset.linea));
  tb.querySelectorAll('[data-quitar-linea]').forEach(b=> b.onclick = ()=> quitarLineaPago(b.dataset.quitarLinea));
  tb.querySelectorAll('[data-pago]').forEach(b=> b.onclick = e=>{ e.stopPropagation(); abrirDetallePago(b.dataset.pago, b); });
  tb.querySelectorAll('[data-quitar-ajuste]').forEach(b=> b.onclick = ()=> quitarAjusteCrema(b.dataset.quitarAjuste));
  tb.querySelectorAll('[data-quitar-compra]').forEach(b=> b.onclick = ()=> quitarLineaCompra(b.dataset.quitarCompra));
  // al entrar, se ve el final (lo más nuevo)
  const wrap = tb.closest('.sheet-wrap');
  const clave = cTab + cMesInicio();
  if(wrap && renderCremasMovs._tab !== clave){ renderCremasMovs._tab = clave; wrap.scrollTop = wrap.scrollHeight; }
}

let cVerPagados = false;
document.getElementById('cBtnPagados').onclick = ()=>{ cVerPagados = !cVerPagados; renderCremasMovs(); };

/* ---- Modal ingreso / retiro ---- */
const overlayCAjuste = document.getElementById('overlayCAjuste');
let caTipo = 'ingreso';
function setCaTipo(t){
  caTipo = t;
  document.querySelectorAll('#caTipo button').forEach(b=> b.classList.toggle('active', b.dataset.tipo===t));
}
document.querySelectorAll('#caTipo button').forEach(b=> b.onclick = ()=> setCaTipo(b.dataset.tipo));
function productosParaAjuste(){
  return productosCremas().filter(p=> cTab==='stock' || cTab==='informes' || tipoProductoCrema(p.prof)===cTab);
}
document.getElementById('cBtnAjuste').onclick = ()=>{
  if(!esFedeOPedro()) return;
  setCaTipo('ingreso');
  document.getElementById('caFecha').value = hoyISO();
  document.getElementById('caCant').value = '1';
  document.getElementById('caDetalle').value = '';
  const sel = document.getElementById('caProducto');
  sel.innerHTML = '<option value="">Elegí el producto…</option>' + productosParaAjuste().map(p=> `<option value="${escAttr(p.clave)}">${p.codigo ? p.codigo + ' · ' : ''}${p.nombre || p.clave}</option>`).join('');
  overlayCAjuste.classList.add('show');
};
const cerrarCAjuste = ()=> overlayCAjuste.classList.remove('show');
document.getElementById('closeCAjuste').onclick = cerrarCAjuste;
document.getElementById('caCancelar').onclick = cerrarCAjuste;
document.getElementById('caCant').addEventListener('input', e=> e.target.value = e.target.value.replace(/\D/g,''));
document.getElementById('caGuardar').onclick = async ()=>{
  if(!esFedeOPedro()) return;
  const fechaISO = document.getElementById('caFecha').value;
  const clave = document.getElementById('caProducto').value;
  const cant = Number(document.getElementById('caCant').value)||0;
  const detalle = mayus(document.getElementById('caDetalle').value.trim());
  if(!fechaISO){ alert("Elegí la fecha."); return; }
  if(!clave){ alert("Elegí el producto."); return; }
  if(!cant){ alert("Poné la cantidad."); return; }
  const nuevos = [...cremasAjustes, {id: 'aj' + Date.now().toString(36), fechaISO, clave, tipo: caTipo, cant, detalle, creadoMs: Date.now()}];
  try{
    await db.collection('cremas').doc('_ajustes').set({items: nuevos});
    cremasAjustes = nuevos;
    cerrarCAjuste(); renderCremas();
  }catch(e){ alert("No se pudo guardar: " + e.message); }
};
async function quitarAjusteCrema(id){
  if(!esFedeOPedro()) return;
  const a = cremasAjustes.find(x=> x.id===id);
  if(!a || !await ummConfirm(`¿Eliminar este ${a.tipo==='retiro' ? 'retiro' : 'ingreso'} de ${a.cant}?`)) return;
  const nuevos = cremasAjustes.filter(x=> x.id!==id);
  try{ await db.collection('cremas').doc('_ajustes').set({items: nuevos}); cremasAjustes = nuevos; renderCremas(); }
  catch(e){ alert("No se pudo eliminar: " + e.message); }
}


/* ---- Línea de pago ---- */
// Agrupa por fecha: cada línea toma las ventas con fecha posterior a la línea anterior y hasta su fecha de pago
function gruposDePago(ventas, tipo, lineas){
  lineas = (lineas || cremasPagos).filter(l=> l.tipo===tipo).slice().sort((a,b)=> a.fechaPago < b.fechaPago ? -1 : (a.fechaPago > b.fechaPago ? 1 : 0));
  let prev = '';
  return lineas.map(l=>{
    const g = {linea:l, ventas: ventas.filter(m=> m.fechaISO > prev && m.fechaISO <= l.fechaPago)};
    prev = l.fechaPago;
    return g;
  });
}
const overlayCLinea = document.getElementById('overlayCLinea');
let cLineaEdit = null;
function lineasConFecha(fecha){
  const viejas = cremasPagos.filter(l=> !lineaNueva(l));
  return cLineaEdit ? viejas.map(l=> l.id===cLineaEdit ? {...l, fechaPago: fecha} : l)
                    : [...viejas, {id:'__nueva', tipo:cTab, fechaPago: fecha}];
}
function resumenLineaPago(){
  const fecha = document.getElementById('clFecha').value;
  const cont = document.getElementById('clResumen');
  if(!fecha){ cont.textContent = 'Elegí la fecha de pago.'; return; }
  const nuevasIds = new Set(cremasPagos.filter(lineaNueva).flatMap(l=> l.ids));
  const ventas = ventasCremasTodas().filter(m=> tipoProductoCrema(m.prof)===cTab && !nuevasIds.has(m.id));
  const g = gruposDePago(ventas, cTab, lineasConFecha(fecha)).find(x=> x.linea.id===(cLineaEdit || '__nueva'));
  const vs = g ? g.ventas : [];
  const aPagar = vs.reduce((a,m)=> a + (calcularCrema(m).aPagar||0), 0);
  const renta = vs.reduce((a,m)=> a + (calcularCrema(m).ummana||0), 0);
  cont.innerHTML = vs.length
    ? `Toma las <b>${vs.length}</b> ${vs.length===1?'venta':'ventas'} de ${({crema:'cremas', colageno:'colágenos', gel:'geles'})[cTab]} hasta el ${fechaLarga(fecha)} (desde la línea de pago anterior). A pagar: <b>${fmtPesos(aPagar)}</b> · Renta Ummana: <b>${fmtPesos(renta)}</b>.`
    : `No hay ventas entre la línea de pago anterior y el ${fechaLarga(fecha)}.`;
}
function abrirLineaPago(idEditar){
  if(!esFedeOPedro()) return;
  cLineaEdit = idEditar || null;
  const l = idEditar ? cremasPagos.find(x=> x.id===idEditar) : null;
  document.getElementById('clTitulo').textContent = l ? 'Editar línea de pago' : 'Nueva línea de pago';
  document.getElementById('clFecha').value = l ? l.fechaPago : hoyISO();
  resumenLineaPago();
  overlayCLinea.classList.add('show');
}
document.getElementById('clFecha').addEventListener('change', resumenLineaPago);
document.getElementById('cBtnLinea').onclick = ()=> abrirLineaPago(null);
const cerrarCLinea = ()=> overlayCLinea.classList.remove('show');
document.getElementById('closeCLinea').onclick = cerrarCLinea;
document.getElementById('clCancelar').onclick = cerrarCLinea;
document.getElementById('clGuardar').onclick = async ()=>{
  if(!esFedeOPedro()) return;
  const fechaPago = document.getElementById('clFecha').value;
  if(!fechaPago){ alert("Elegí la fecha de pago."); return; }
  if(cremasPagos.some(l=> l.tipo===cTab && l.fechaPago===fechaPago && l.id!==cLineaEdit)){ alert("Ya hay una línea de pago en esa fecha."); return; }
  const nuevas = cLineaEdit
    ? cremasPagos.map(l=> l.id===cLineaEdit ? {id:l.id, tipo:l.tipo, fechaPago} : l)
    : [...cremasPagos, {id: Date.now().toString(36), tipo: cTab, fechaPago}];
  try{
    await db.collection('cremas').doc('_pagos').set({lineas: nuevas});
    cremasPagos = nuevas;
    cerrarCLinea(); renderCremasMovs();
  }catch(e){ alert("No se pudo guardar: " + e.message); }
};
async function quitarLineaPago(id){
  if(!esFedeOPedro()) return;
  const l = cremasPagos.find(x=> x.id===id); if(!l) return;
  const n = Object.values(pagosPorVenta(ventasCremasTodas())).filter(x=> x===l).length;
  if(!await ummConfirm(`¿Eliminar el pago del ${isoToDisplay(l.fechaPago)}${l.proveedor ? ' a ' + l.proveedor : ''} (${n} ${n===1?'venta':'ventas'})?\n\nEsas ventas vuelven a quedar sin pagar (no se borra ninguna venta).`, {si:'Eliminar pago'})) return;
  const nuevas = cremasPagos.filter(l=> l.id!==id);
  try{ await db.collection('cremas').doc('_pagos').set({lineas: nuevas}); cremasPagos = nuevas; renderCremasMovs(); }
  catch(e){ alert("No se pudo eliminar: " + e.message); }
}

/* ---- Cargar pago (el "+" de abajo): proveedor, ventas sin pagar, cotización y bonificadas ---- */
const overlayCPago = document.getElementById('overlayCPago');
let cpgFilas = [];   // [{m, incl, bon, costo, editado}]
const cpgTipo = ()=> TIPO_DE_PROV[document.getElementById('cpgProv').value] || 'crema';
function cpgCostoSugerido(m, cot){
  const c = calcularCrema(m), q = cantMov(m);   // una venta puede llevar varias unidades: se deben todas
  const ex = cremasExtra[m.id] || {};
  if(ex.costoArs!=null && ex.costoArs!=='' && c.costoEditado) return Number(ex.costoArs);   // lo que ya se había corregido a mano (es el total de la venta)
  if(c.colageno) return c.costo!=null ? Math.round(c.costo) * q : null;
  return cot && c.costo!=null ? Math.round(c.costo * cot) * q : null;
}
const cpgUnidades = filas=> filas.reduce((a,r)=> a + cantMov(r.m), 0);
const nProductos = n=> `${n} ${n===1?'producto':'productos'}`;
function cpgArmarLista(){
  const tipo = cpgTipo();
  const todas = ventasCremasTodas();
  const pagos = pagosPorVenta(todas);
  const cot = parseMonto(document.getElementById('cpgCot').value);
  cpgFilas = todas.filter(m=> tipoProductoCrema(m.prof)===tipo && !pagos[m.id]).map(m=>{
    const c = calcularCrema(m);
    return {m, incl:true, bon:c.bon, costo: cpgCostoSugerido(m, cot), editado:false};
  });
  document.getElementById('cpgCotWrap').classList.toggle('col-hidden', tipo!=='crema');
  document.getElementById('cpgSub').textContent = cpgFilas.length
    ? `Ventas de ${({crema:'cremas', colageno:'colágenos', gel:'geles'})[tipo]} sin pagar. Destildá las que no entran en este pago y marcá las bonificadas (no se pagan).`
    : `No hay ventas de ${({crema:'cremas', colageno:'colágenos', gel:'geles'})[tipo]} sin pagar.`;
  cpgRender();
}
function cpgRender(){
  const tipo = cpgTipo(), usd = tipo==='crema';
  document.getElementById('cpgLista').innerHTML = cpgFilas.map((r,i)=>{
    const c = calcularCrema(r.m), q = cantMov(r.m);
    return `<div class="cpg-fila${usd ? '' : ' sin-usd'}${r.incl ? '' : ' fuera'}">
      <input type="checkbox" class="cpg-incl" data-i="${i}" ${r.incl?'checked':''} title="Incluir en este pago">
      <span class="cpg-f">${isoToDisplay(r.m.fechaISO)}</span>
      <span class="cpg-n">${escHtml(r.m.pac||'')} <small>· ${escHtml(r.m.concepto||'')}</small>${q>1 ? ` <b class="cpg-q" title="${q} unidades">× ${q}</b>` : ''}</span>
      ${usd ? `<span class="cpg-usd">${c.costo!=null ? fmtUsd(c.costo * q) : '<span class="pend">sin costo</span>'}</span>` : ''}
      <input class="cpg-costo${r.editado ? ' editado' : ''}" data-i="${i}" inputmode="numeric" value="${r.bon ? '$0' : (r.costo!=null ? fmtPesos(r.costo) : '')}" placeholder="${usd ? 'poné la cot.' : '—'}" ${r.bon || !r.incl ? 'disabled' : ''}>
      <label class="cpg-bon"><input type="checkbox" class="cpg-bonchk" data-i="${i}" ${r.bon?'checked':''} ${r.incl?'':'disabled'}> Bonif.</label>
    </div>`;
  }).join('') || '';
  const total = cpgFilas.filter(r=> r.incl && !r.bon).reduce((a,r)=> a + (r.costo||0), 0);
  const n = cpgUnidades(cpgFilas.filter(r=> r.incl));
  document.getElementById('cpgTotal').textContent = fmtPesos(total);
  document.getElementById('cpgCant').textContent = nProductos(n);
  const lista = document.getElementById('cpgLista');
  lista.querySelectorAll('.cpg-incl').forEach(ch=> ch.onchange = ()=>{ cpgFilas[ch.dataset.i].incl = ch.checked; cpgRender(); });
  lista.querySelectorAll('.cpg-bonchk').forEach(ch=> ch.onchange = ()=>{ cpgFilas[ch.dataset.i].bon = ch.checked; cpgRender(); });
  lista.querySelectorAll('.cpg-costo').forEach(inp=>{
    inp.addEventListener('focus', ()=> inp.select());
    inp.addEventListener('input', ()=> formatearInputMonto(inp));
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); inp.blur(); } });
    inp.addEventListener('change', ()=>{
      const r = cpgFilas[inp.dataset.i];
      r.costo = inp.value.trim()==='' ? null : parseMonto(inp.value);
      r.editado = true; cpgRender();
    });
  });
}
document.getElementById('cBtnPagoNuevo').onclick = ()=>{
  if(!esFedeOPedro()) return;
  if(cTab==='vip') return suNueva();
  if(esPrepago(cTab)) return abrirCompraSup(cTab);
  document.getElementById('cpgFecha').value = hoyISO();
  document.getElementById('cpgProv').value = PROV_CREMAS[cTab] || 'GISE';
  const ultCot = cremasPagos.filter(l=> lineaNueva(l) && l.cot).sort((a,b)=> a.fechaPago < b.fechaPago ? -1 : 1).pop();
  document.getElementById('cpgCot').value = '';
  document.getElementById('cpgCot').placeholder = ultCot ? 'última: ' + Number(ultCot.cot).toLocaleString('es-AR') : 'ej. 1.150';
  cpgArmarLista();
  overlayCPago.classList.add('show');
};
document.getElementById('cpgProv').onchange = cpgArmarLista;
document.getElementById('cpgCot').addEventListener('input', e=>{
  formatearInputMonto(e.target);
  const cot = parseMonto(e.target.value);
  cpgFilas.forEach(r=>{ if(!r.editado) r.costo = cpgCostoSugerido(r.m, cot); });
  cpgRender();
});
const cerrarCPago = ()=> overlayCPago.classList.remove('show');
document.getElementById('closeCPago').onclick = cerrarCPago;
document.getElementById('cpgCancelar').onclick = cerrarCPago;
document.getElementById('cpgGuardar').onclick = async ()=>{
  if(!esFedeOPedro()) return;
  const fechaPago = document.getElementById('cpgFecha').value;
  const proveedor = document.getElementById('cpgProv').value;
  const tipo = cpgTipo();
  const cot = tipo==='crema' ? parseMonto(document.getElementById('cpgCot').value) : 0;
  const incl = cpgFilas.filter(r=> r.incl);
  if(!fechaPago){ alert("Elegí la fecha de pago."); return; }
  if(!incl.length){ alert("No hay ninguna venta tildada para este pago."); return; }
  const sinCosto = incl.filter(r=> !r.bon && (r.costo==null || isNaN(r.costo)));
  if(sinCosto.length){ alert(tipo==='crema' && !cot ? "Poné la cotización del dólar (o el costo de cada venta)." : `Falta el costo de ${sinCosto[0].m.pac || 'una venta'}.`); return; }
  const total = incl.filter(r=> !r.bon).reduce((a,r)=> a + r.costo, 0);
  if(!await ummConfirm(`¿Guardar el pago a ${proveedor} del ${isoToDisplay(fechaPago)}?\n\n${nProductos(cpgUnidades(incl))} · Total ${fmtPesos(total)}`, {si:'Guardar pago'})) return;
  const items = {};
  incl.forEach(r=> items[r.m.id] = {costo: r.bon ? 0 : r.costo, bon: !!r.bon});
  const linea = {id: 'p' + Date.now().toString(36), tipo, proveedor, fechaPago, ids: incl.map(r=> r.m.id), items, total, creadoMs: Date.now(), ...(tipo==='crema' ? {cot} : {})};
  const nuevas = [...cremasPagos, linea];
  try{
    const lote = db.batch();
    lote.set(db.collection('cremas').doc('_pagos'), {lineas: nuevas});
    incl.forEach(r=>{
      const datos = {pagado: r.bon ? 'bon' : 'si', costoArs: r.bon ? null : r.costo, ...(tipo==='crema' && cot ? {cot} : {})};
      lote.set(db.collection('cremas').doc(r.m.id), datos, {merge:true});
      cremasExtra[r.m.id] = {...(cremasExtra[r.m.id]||{}), ...datos};
    });
    await lote.commit();
    cremasPagos = nuevas;
    cerrarCPago();
    if(cTab!==tipo){ cTab = tipo; }
    renderCremas();
  }catch(e){ alert("No se pudo guardar el pago: " + e.message); }
};

/* ---- Detalle de un pago (al tocar la fecha en Pagado) ---- */
function cerrarDetallePago(){ const d = document.getElementById('cPagoDet'); if(d) d.remove(); document.removeEventListener('click', cerrarDetallePagoFuera, true); }
function cerrarDetallePagoFuera(e){ const d = document.getElementById('cPagoDet'); if(d && !d.contains(e.target)) cerrarDetallePago(); }
function abrirDetallePago(id, ancla){
  cerrarDetallePago();
  const l = cremasPagos.find(x=> x.id===id); if(!l) return;
  const pagos = pagosPorVenta(ventasCremasTodas());
  const vs = ventasCremasTodas().filter(m=> pagos[m.id]===l);
  let tPago = 0, tCosto = 0, tProf = 0, tUmm = 0;
  const filas = vs.map(m=>{
    const c = calcularCrema(m);
    tPago += c.pago; tCosto += c.aPagar||0; tProf += c.prof||0; tUmm += c.ummana||0;
    return `<tr><td>${isoToDisplay(m.fechaISO)}</td><td class="l">${escHtml(m.concepto||'')}${cantMov(m)>1 ? ` × ${cantMov(m)}` : ''}<small>${escHtml(m.pac||'')}</small></td><td>${c.bon ? 'BON' : celdaMonto(c.aPagar)}</td></tr>`;
  }).join('');
  const prov = l.proveedor || PROV_CREMAS[l.tipo] || '';
  const d = document.createElement('div');
  d.id = 'cPagoDet'; d.className = 'c-pago-det';
  d.innerHTML = `
    <div class="cpd-hd"><div><b>Pago del ${fechaLarga ? fechaLarga(l.fechaPago) : isoToDisplay(l.fechaPago)}</b><small>${prov}${l.cot ? ' · cotización ' + Number(l.cot).toLocaleString('es-AR') : ''}</small></div><button type="button" class="cpd-x" aria-label="Cerrar">✕</button></div>
    <table class="cpd-tabla"><thead><tr><th>Compra</th><th class="l">Producto</th><th>Costo</th></tr></thead><tbody>${filas || '<tr><td colspan="3">Sin ventas</td></tr>'}</tbody></table>
    <div class="cpd-tot"><span>Total del pago <small>${nProductos(vs.reduce((a,m)=> a + cantMov(m), 0))}</small></span><b>${fmtPesos(lineaNueva(l) && l.total!=null ? Number(l.total) : tCosto)}</b></div>
    <div class="cpd-rend">
      <div><span>Vendido</span><b>${fmtPesos(tPago)}</b></div>
      <div><span>% profesional</span><b>${fmtPesos(tProf)}</b></div>
      <div><span>Ummana</span><b class="${tUmm<0?'neg':''}">${fmtPesos(tUmm)}</b></div>
    </div>
    <button type="button" class="cpd-del">Eliminar este pago</button>`;
  document.body.appendChild(d);
  // debajo de la fecha (o arriba si no entra); en celular, centrado
  const r = ancla.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
  if(window.innerWidth > 700){
    let left = Math.min(Math.max(8, r.left + r.width/2 - w/2), window.innerWidth - w - 8);
    let top = r.bottom + 6; if(top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    d.style.left = left + 'px'; d.style.top = top + 'px';
  } else d.classList.add('centrado');
  d.querySelector('.cpd-x').onclick = cerrarDetallePago;
  d.querySelector('.cpd-del').onclick = ()=>{ cerrarDetallePago(); quitarLineaPago(id); };
  setTimeout(()=> document.addEventListener('click', cerrarDetallePagoFuera, true), 0);
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape') cerrarDetallePago(); });
document.addEventListener('scroll', e=>{ if(document.getElementById('cPagoDet') && !document.getElementById('cPagoDet').contains(e.target)) cerrarDetallePago(); }, true);

async function guardarExtraCrema(id, datos){
  if(!esFedeOPedro()) return;
  cremasExtra[id] = {...(cremasExtra[id]||{}), ...datos};
  renderCremasMovs();
  try{ await db.collection('cremas').doc(id).set(datos, {merge:true}); }
  catch(e){ alert("No se pudo guardar: " + e.message); }
}
/* ---- Pestaña: stock (precios de venta y costo en USD) ---- */
function precioTxt(v, mon){
  if(v==null || v==='') return '';
  return mon==='ars' ? fmtPesos(Number(v)) : 'USD ' + Number(v).toLocaleString('es-AR', {maximumFractionDigits:2});
}
// Ventas (movimientos diarios de cremas/colágenos) desde la fecha del stock inicial
let cargandoVentasCremas = false;
async function cargarVentasCremas(){
  if(cargandoVentasCremas) return;
  const profs = Object.keys(CONCEPTOS).filter(esProfCremas);
  if(!profs.length){ cremasVentas = []; return; }
  cargandoVentasCremas = true;
  try{
    const snap = await db.collection('movimientos').where('prof','in', profs.slice(0,10)).get();
    cremasVentas = snap.docs.map(d=> ({id:d.id, ...d.data()}));
  }catch(e){ cremasVentas = []; console.warn('No se pudieron leer las ventas de cremas', e); }
  cargandoVentasCremas = false;
  renderCremas();
}
function stockProducto(clave){
  const c = cremasInicial.cantidades || {};
  const conConteo = c[clave]!=null && c[clave]!=='';
  if(!conConteo && !tieneIngresos(clave)) return null;
  const desde = conConteo ? (cremasInicial.fecha || '0000-00-00') : '0000-00-00';
  const vendidos = (cremasVentas||[]).filter(m=> claveProducto(m)===clave && m.fechaISO>=desde && !esSaldaDeudaCrema(m) && !esGastoMov(m)).reduce((s,m)=> s + cantMov(m), 0);
  const ajuste = (cremasAjustes||[]).filter(a=> a.clave===clave && a.fechaISO>=desde).reduce((t,a)=> t + (a.tipo==='retiro' ? -Number(a.cant) : Number(a.cant)), 0);
  const compras = lineasCompras().filter(l=> l.clave===clave && l.fechaISO>=desde).reduce((t,l)=> t + (Number(l.cant)||0), 0);
  return (conConteo ? Number(c[clave]) : 0) - vendidos + ajuste + compras;
}
function stockTxt(clave){
  const n = stockProducto(clave);
  if(n==null) return {txt:'<span class="pend">—</span>', neg:false};
  if(cremasVentas==null) return {txt:'…', neg:false};
  return {txt: n.toLocaleString('es-AR'), neg: n<0};
}

/* ---- Stock inicial ---- */
const overlayCStockIni = document.getElementById('overlayCStockIni');
document.getElementById('cBtnStockIni').onclick = ()=>{
  if(!esFedeOPedro()) return;
  document.getElementById('csiFecha').value = cremasInicial.fecha || hoyISO();
  document.getElementById('csiBuscar').value = '';
  const c = cremasInicial.cantidades || {};
  document.getElementById('csiLista').innerHTML = productosCremas().map(p=>`
    <div class="csi-fila" data-texto="${(p.codigo+' '+p.nombre).replace(/"/g,'&quot;')}">
      <span class="nom">${p.nombre || p.codigo}</span>
      <input type="text" inputmode="numeric" data-k="${p.clave.replace(/"/g,'&quot;')}" value="${c[p.clave]!=null && c[p.clave]!=='' ? c[p.clave] : ''}" placeholder="—">
    </div>`).join('') || '<div class="empty-state">No hay productos de cremas o colágenos en la Lista de precios.</div>';
  document.querySelectorAll('#csiLista input').forEach(inp=> inp.addEventListener('input', ()=> inp.value = inp.value.replace(/\D/g,'')));
  overlayCStockIni.classList.add('show');
};
document.getElementById('csiBuscar').addEventListener('input', e=>{
  const q = e.target.value;
  document.querySelectorAll('#csiLista .csi-fila').forEach(f=> f.style.display = !q || contiene(f.dataset.texto, q) ? '' : 'none');
});
const cerrarCStockIni = ()=> overlayCStockIni.classList.remove('show');
document.getElementById('closeCStockIni').onclick = cerrarCStockIni;
document.getElementById('cancelCStockIni').onclick = cerrarCStockIni;
document.getElementById('guardarCStockIni').onclick = async ()=>{
  if(!esFedeOPedro()) return;
  const fecha = document.getElementById('csiFecha').value;
  if(!fecha){ alert("Elegí la fecha del conteo."); return; }
  const cantidades = {};
  document.querySelectorAll('#csiLista input').forEach(inp=>{ if(inp.value!=='') cantidades[inp.dataset.k] = Number(inp.value); });
  try{
    await db.collection('cremas').doc('_stockInicial').set({fecha, cantidades, actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()});
    cremasInicial = {fecha, cantidades};
    cerrarCStockIni();
    cTab = 'stock'; renderCremas();
  }catch(e){ alert("No se pudo guardar: " + e.message); }
};
let cremasOcultos = [];   // productos eliminados del stock de cremas (cremas/_stock.ocultos)
function productosCremas(){
  const porClave = {};
  Object.keys(CONCEPTOS).filter(esProfCremas).forEach(prof=>
    CONCEPTOS[prof].forEach(c=>{ if(/^(salda deuda|otros)$/i.test((c.concepto||'').trim())) return;   // no son productos
      const k = mayus((c.codigo||'').trim()) || mayus(c.concepto); if(k) porClave[k] = {clave:k, codigo:c.codigo||'', nombre:c.concepto, prof}; }));
  Object.keys(cremasStock).forEach(k=>{ if(!porClave[k]) porClave[k] = {clave:k, codigo:k, nombre:'', prof:''}; });
  const ocultos = new Set(cremasOcultos);
  return Object.values(porClave).filter(p=> !ocultos.has(p.clave))
    .sort((a,b)=> (a.codigo||a.nombre).localeCompare(b.codigo||b.nombre, 'es', {numeric:true}));
}
async function eliminarProductoCrema(clave){
  if(!esFedeOPedro()) return;
  const p = productosCremas().find(x=> x.clave===clave);
  if(!await ummConfirm(`¿Eliminar ${p && p.nombre ? p.nombre + ' (' + clave + ')' : clave} del stock de cremas y colágenos?\n\nSe borran su precio y su costo. Los movimientos de la caja no se tocan.`)) return;
  try{
    await db.collection('cremas').doc('_stock').set({
      productos: {[clave]: firebase.firestore.FieldValue.delete()},
      ocultos: firebase.firestore.FieldValue.arrayUnion(clave),
    }, {merge:true});
    delete cremasStock[clave];
    if(!cremasOcultos.includes(clave)) cremasOcultos = [...cremasOcultos, clave];
    if(document.activeElement) document.activeElement.blur();
    renderCremasStock();
  }catch(e){ alert("No se pudo eliminar: " + e.message); }
}
// Ocultos con el ojito (los que ya no tenemos): no se ven en Stock ni en la caja; se pueden volver a mostrar
let cremasOcultosVista = [];
let cVerOcultos = false;
const OJO = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const OJO_TACHADO = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.2 3.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/></svg>';
document.getElementById('cBtnOcultos').onclick = ()=>{ cVerOcultos = !cVerOcultos; renderCremas(); };
const conceptosDeProducto = p => (CONCEPTOS[p.prof] || []).filter(c=> claveConceptoCrema(p.prof, c)===p.clave);
async function toggleOcultoProducto(clave){
  if(!esFedeOPedro()) return;
  const p = productosCremas().find(x=> x.clave===clave); if(!p) return;
  const ocultar = !cremasOcultosVista.includes(clave);
  try{
    const lote = db.batch();
    lote.set(db.collection('cremas').doc('_stock'), {ocultosVista: ocultar ? firebase.firestore.FieldValue.arrayUnion(clave) : firebase.firestore.FieldValue.arrayRemove(clave)}, {merge:true});
    // en la caja diaria tampoco aparece para vender
    conceptosDeProducto(p).forEach(c=> lote.update(db.collection('conceptos').doc(c.id), {oculto: ocultar}));
    await lote.commit();
    cremasOcultosVista = ocultar ? [...cremasOcultosVista, clave] : cremasOcultosVista.filter(k=> k!==clave);
    renderCremasStock();
  }catch(e){ alert("No se pudo " + (ocultar ? 'ocultar' : 'mostrar') + ": " + e.message); }
}
// El valor de venta del Stock es el precio del concepto (lista de precios de la caja):
// cremas en dólares (Valor USD); colágenos, geles y suplementos en pesos (Valor $)
async function sincronizarConceptoProducto(p, v){
  const valorMoneda = esColageno(p.prof) ? '$' : 'USD';
  const ops = conceptosDeProducto(p).filter(c=> (c.valor ?? null) !== (v==='' || v==null ? null : Number(v)) || (v!=='' && v!=null && c.valorMoneda!==valorMoneda));
  if(!ops.length) return;
  const lote = db.batch();
  ops.forEach(c=> lote.update(db.collection('conceptos').doc(c.id), v==='' || v==null ? {valor: firebase.firestore.FieldValue.delete()} : {valor: Number(v), valorMoneda}));
  await lote.commit();
}
// Una vez por sesión, al abrir Stock: lo que falte de un lado se completa con el otro
//  · colágenos/geles/suplementos sin Valor $ en Stock: se toma el valor que ya tenía el concepto
//  · todo lo que tiene valor en Stock: el concepto queda igual a Stock
let preciosSincronizados = false;
async function sincronizarPreciosConceptos(){
  if(preciosSincronizados || !esFedeOPedro() || !Object.keys(CONCEPTOS).length) return;
  preciosSincronizados = true;
  try{
    const prods = productosCremas().filter(p=> p.prof);
    const semillas = {};
    prods.forEach(p=>{
      const st = cremasStock[p.clave] || {};
      if(esColageno(p.prof) && (st.venta==null || st.venta==='')){
        const c = conceptosDeProducto(p).find(x=> x.valor!=null && x.valorMoneda==='$');
        if(c) semillas[p.clave] = c.valor;
      }
    });
    for(const [k, v] of Object.entries(semillas)) await guardarPrecioProducto(k, 'venta', v, hoyISO());
    for(const p of prods){
      const st = cremasStock[p.clave] || {};
      if(st.venta!=null && st.venta!=='') await sincronizarConceptoProducto(p, st.venta);
    }
    if(Object.keys(semillas).length) renderCremasStock();
  }catch(e){ console.warn('No se pudieron sincronizar los precios con Conceptos', e); preciosSincronizados = false; }
}
// Guarda un precio (venta o costo) con historial: lo vendido antes de "desde" mantiene el precio que tenía
async function guardarPrecioProducto(k, campo, v, desde){
  const prev = cremasStock[k] || {};
  let hist = Array.isArray(prev.hist) ? prev.hist.slice() : [];
  if(!hist.length && (prev.venta!=null || prev.costo!=null)) hist.push({desde:'0000-00-00', venta: prev.venta ?? '', costo: prev.costo ?? ''});
  const nuevo = {...prev, [campo]: v};
  if(hist.length && hist[hist.length-1].desde===desde) hist[hist.length-1] = {desde, venta: nuevo.venta ?? '', costo: nuevo.costo ?? ''};
  else hist.push({desde: hist.length ? desde : '0000-00-00', venta: nuevo.venta ?? '', costo: nuevo.costo ?? ''});
  nuevo.hist = hist;
  cremasStock[k] = nuevo;
  await db.collection('cremas').doc('_stock').set({productos: {[k]: {[campo]: v, hist}}}, {merge:true});
}
function renderCremasStock(){
  const tb = document.getElementById('cStockBody');
  if(document.activeElement && tb.contains(document.activeElement)) return;
  const q = document.getElementById('cfStock').value;
  const fv = id => document.getElementById(id).value;
  const ocultos = new Set(cremasOcultosVista);
  const lista = productosCremas().filter(p=>{
    if(ocultos.has(p.clave) && !cVerOcultos) return false;
    const stockPlano = (stockTxt(p.clave).txt || '').replace(/<[^>]*>/g,'');
    return (!q || contiene(p.codigo+' '+p.nombre, q))
      && (!fv('cfsArea') || contiene(p.prof, fv('cfsArea')))
      && (!fv('cfsStock') || contiene(stockPlano, fv('cfsStock')));
  });
  // ordenado por área (cremas, colágenos, geles, suplementos) y nombre
  const ordenTipo = {crema:0, colageno:1, gel:2, biohelper:3, ysonut:4, libro:5};
  lista.sort((a,b)=> (ordenTipo[tipoProductoCrema(a.prof)] - ordenTipo[tipoProductoCrema(b.prof)]) || (a.nombre||a.codigo).localeCompare(b.nombre||b.codigo, 'es', {numeric:true}));
  if(!lista.length){ tb.innerHTML = `<tr><td colspan="4" class="empty-state">${ocultos.size && !cVerOcultos ? 'No hay productos a la vista (hay ocultos: tocá el ojito de arriba para verlos).' : 'No hay productos en la Lista de precios.'}</td></tr>`; document.getElementById('cStockFoot').innerHTML = ''; return; }
  // Desde 15/12/2026 en Stock queda solo la cantidad: costos y valores se editan en la Lista de precios
  tb.innerHTML = lista.map(p=>{
    const oc = ocultos.has(p.clave);
    return `<tr class="${oc ? 'c-oculto' : ''}">
      <td class="left">${p.nombre || p.codigo}</td>
      <td class="codigo">${p.prof}</td>
      <td class="${stockTxt(p.clave).neg ? 'neg' : ''}" style="font-weight:700;">${stockTxt(p.clave).txt}</td>
      <td class="editcol"><button class="c-ojo ${oc ? 'oculto' : ''}" data-ojo="${escAttr(p.clave)}" title="${oc ? 'Volver a mostrar (en Stock y en la caja)' : 'Ocultar: no lo tenemos más (deja de aparecer en Stock y en la caja)'}">${oc ? OJO_TACHADO : OJO}</button></td>
    </tr>`;
  }).join('');
  // Totales de lo que está a la vista: unidades (la valuación en pesos/dólares pasó a Productos › Informes)
  let tUnid = 0;
  lista.forEach(p=>{ const n = stockProducto(p.clave); if(n!=null && cremasVentas!=null) tUnid += n; });
  document.getElementById('cStockFoot').innerHTML = `<tr>
    <td colspan="2" class="left">TOTALES <span class="tot-cant">(${lista.length} ${lista.length===1?'producto':'productos'})</span></td>
    <td class="${tUnid<0?'neg':''}">${tUnid.toLocaleString('es-AR')}</td>
    <td></td></tr>`;
  tb.querySelectorAll('[data-ojo]').forEach(b=> b.onclick = ()=> toggleOcultoProducto(b.dataset.ojo));
  // (los costos y valores se editan en la Lista de precios)
}

/* ---- Compras de Sup. Biohelper / Sup. Ysonut (se compran por adelantado) ----
   Cada compra suma al stock, deja el costo por unidad en Stock (desde la fecha de la compra)
   y, si el producto es nuevo, lo agrega a Conceptos (lista de precios) para la próxima. */
const overlayCCompra = document.getElementById('overlayCCompra');
let ccoTipo = 'biohelper';
function productosDeTipo(tipo){ return productosCremas().filter(p=> tipoProductoCrema(p.prof)===tipo && !/salda deuda/i.test(p.nombre||'')); }
function ccoLinea(){
  const d = document.createElement('div'); d.className = 'cco-fila';
  d.innerHTML = `<input type="text" class="cco-prod" list="ccoProductos" placeholder="Elegí o escribí el producto" autocomplete="off">
    <input type="text" class="cco-cant" inputmode="numeric" placeholder="0">
    <input type="text" class="cco-unit" inputmode="numeric" placeholder="$0">
    <span class="cco-sub">$0</span>
    <button type="button" class="cco-quitar" title="Quitar">✕</button>`;
  d.querySelector('.cco-cant').addEventListener('input', e=>{ e.target.value = e.target.value.replace(/\D/g,''); ccoTotales(); });
  d.querySelector('.cco-unit').addEventListener('input', e=>{ formatearInputMonto(e.target); ccoTotales(); });
  d.querySelector('.cco-prod').addEventListener('change', e=>{
    // producto conocido: se sugiere el último precio de compra
    const p = productosDeTipo(ccoTipo).find(x=> mayus(x.nombre||x.clave)===mayus(e.target.value.trim()));
    const u = d.querySelector('.cco-unit');
    if(p && !u.value){ const c = (cremasStock[p.clave]||{}).costo; if(c) { u.value = Number(c).toLocaleString('es-AR'); ccoTotales(); } }
  });
  d.querySelector('.cco-quitar').onclick = ()=>{ d.remove(); if(!document.querySelector('#ccoLineas .cco-fila')) document.getElementById('ccoLineas').appendChild(ccoLinea()); ccoTotales(); };
  return d;
}
function ccoLeer(){
  return [...document.querySelectorAll('#ccoLineas .cco-fila')].map(f=> ({
    nombre: mayus(f.querySelector('.cco-prod').value.trim()),
    cant: Number(f.querySelector('.cco-cant').value)||0,
    unit: parseMonto(f.querySelector('.cco-unit').value||'0'),
    fila: f,
  }));
}
function ccoTotales(){
  let tot = 0;
  ccoLeer().forEach(l=>{ const sub = l.cant * l.unit; tot += sub; l.fila.querySelector('.cco-sub').textContent = fmtPesos(sub); });
  document.getElementById('ccoTotal').textContent = fmtPesos(tot);
}
function abrirCompraSup(tipo){
  ccoTipo = tipo;
  document.getElementById('ccoTitulo').textContent = 'Compra · ' + NOMBRE_TIPO[tipo];
  document.getElementById('ccoFecha').value = hoyISO();
  const ult = (cremasCompras||[]).filter(c=> c.tipo===tipo && c.proveedor).sort((a,b)=> (a.creadoMs||0)-(b.creadoMs||0)).pop();
  document.getElementById('ccoProv').value = ult ? ult.proveedor : '';
  document.getElementById('ccoProductos').innerHTML = productosDeTipo(tipo).map(p=> `<option value="${escAttr(p.nombre||p.clave)}">`).join('');
  const cont = document.getElementById('ccoLineas'); cont.innerHTML = ''; cont.appendChild(ccoLinea());
  ccoTotales();
  overlayCCompra.classList.add('show');
  setTimeout(()=> cont.querySelector('.cco-prod').focus(), 50);
}
const cerrarCCompra = ()=> overlayCCompra.classList.remove('show');
document.getElementById('closeCCompra').onclick = cerrarCCompra;
document.getElementById('ccoCancelar').onclick = cerrarCCompra;
document.getElementById('ccoAgregar').onclick = ()=>{ const f = ccoLinea(); document.getElementById('ccoLineas').appendChild(f); f.querySelector('.cco-prod').focus(); };
document.getElementById('ccoGuardar').onclick = async ()=>{
  if(!esFedeOPedro()) return;
  const fechaISO = document.getElementById('ccoFecha').value;
  const proveedor = mayus(document.getElementById('ccoProv').value.trim());
  const leidas = ccoLeer().filter(l=> l.nombre || l.cant || l.unit);
  if(!fechaISO){ alert("Elegí la fecha de la compra."); return; }
  if(!leidas.length){ alert("Cargá al menos un producto."); return; }
  if(leidas.some(l=> !l.nombre)){ alert("Falta el nombre de algún producto."); return; }
  if(leidas.some(l=> !l.cant)){ alert("Falta la cantidad de algún producto."); return; }
  if(leidas.some(l=> !l.unit)){ alert("Falta el precio por unidad de algún producto."); return; }
  const prof = PROF_DE_TIPO[ccoTipo];
  const btn = document.getElementById('ccoGuardar'); btn.disabled = true; btn.textContent = 'Guardando…';
  try{
    // el área tiene que existir en Prof./Área para poder vender en la caja
    if(!todosLosNombresDeProfesionales().includes(prof)) await db.collection('profesionales').add({nombre: prof});
    const existentes = productosDeTipo(ccoTipo);
    const lineas = [];
    for(const l of leidas){
      const ya = existentes.find(p=> mayus(p.nombre||'')===l.nombre || p.clave===l.nombre);
      const clave = ya ? ya.clave : l.nombre;
      if(!ya && !lineas.some(x=> x.clave===clave)){
        await db.collection('conceptos').add({profesional: prof, concepto: l.nombre, codigo: '', tipo: 'ingreso', detObligatorio: false});
      }
      lineas.push({clave, nombre: ya ? (ya.nombre || l.nombre) : l.nombre, cant: l.cant, unit: l.unit});
    }
    const total = lineas.reduce((a,l)=> a + l.cant * l.unit, 0);
    const compra = {id: 'co' + Date.now().toString(36), fechaISO, tipo: ccoTipo, proveedor, lineas, total, creadoMs: Date.now(), creadoPor: currentUser ? currentUser.nombre : ''};
    const nuevas = [...(cremasCompras||[]), compra];
    await db.collection('cremas').doc('_compras').set({items: nuevas});
    cremasCompras = nuevas;
    // costo en Stock = precio por unidad de la última compra (si esta es la más nueva de ese producto)
    for(const l of lineas){
      const ultima = lineasCompras().filter(x=> x.clave===l.clave).sort((a,b)=> a.fechaISO===b.fechaISO ? a.creadoMs-b.creadoMs : (a.fechaISO < b.fechaISO ? -1 : 1)).pop();
      if(ultima && ultima.compraId===compra.id) await guardarPrecioProducto(l.clave, 'costo', l.unit, fechaISO);
    }
    cerrarCCompra(); renderCremas();
  }catch(e){ alert("No se pudo guardar la compra: " + e.message); }
  btn.disabled = false; btn.textContent = 'Guardar compra';
};
async function quitarLineaCompra(id){
  if(!esFedeOPedro()) return;
  const l = lineasCompras().find(x=> x.id===id); if(!l) return;
  if(!await ummConfirm(`¿Eliminar de la compra del ${isoToDisplay(l.fechaISO)} ${Number(l.cant).toLocaleString('es-AR')} × ${l.nombre}?\n\nSe resta del stock. El costo que quedó en la Lista de precios no se toca.`)) return;
  const nuevas = (cremasCompras||[]).map(c=> c.id!==l.compraId ? c : {...c, lineas: c.lineas.filter((_, i)=> i!==l.idx)})
    .map(c=> c.id!==l.compraId ? c : {...c, total: c.lineas.reduce((a,x)=> a + x.cant * x.unit, 0)})
    .filter(c=> (c.lineas||[]).length);
  try{ await db.collection('cremas').doc('_compras').set({items: nuevas}); cremasCompras = nuevas; renderCremas(); }
  catch(e){ alert("No se pudo eliminar: " + e.message); }
}

/* ---- Informes de Productos: por área (ingreso, insumos, 50% prof, Ummana) y Recuperación de compras ---- */
let cInfTipo = 'crema', cInfDesde = '', cInfHasta = '', cInfCompra = null;
const cInfMesActual = ()=>{ const h = hoyISO(); cInfDesde = h.slice(0,8) + '01'; cInfHasta = h; };
document.getElementById('cInfTipo').onchange = e=>{ cInfTipo = e.target.value; cInfCompra = null; renderInformeProductos(); };
document.getElementById('cInfDesde').onchange = e=>{ if(e.target.value){ cInfDesde = e.target.value; renderInformeProductos(); } };
document.getElementById('cInfHasta').onchange = e=>{ if(e.target.value){ cInfHasta = e.target.value; renderInformeProductos(); } };
document.getElementById('cInfMes').onclick = ()=>{ cInfMesActual(); renderInformeProductos(); };
document.getElementById('cInfTodo').onclick = ()=>{ cInfDesde = CREMAS_DESDE; cInfHasta = hoyISO(); renderInformeProductos(); };
document.getElementById('cInfVolver').onclick = ()=>{ cInfCompra = null; renderInformeProductos(); };
document.getElementById('cInfRes').addEventListener('click', e=>{
  const tr = e.target.closest('[data-compra]'); if(!tr) return;
  cInfCompra = tr.dataset.compra; renderInformeProductos();
});
// Recuperación: cada compra se va "usando" con las ventas en orden de fecha (primero la más vieja);
// cada venta aporta lo que le queda a Ummana antes de pagar el insumo: pago − 50% prof
function recuperoComprasSup(){
  const ventas = ventasCremasTodas().filter(m=> esPrepago(tipoProductoCrema(m.prof)));
  const compras = (cremasCompras||[]).map(c=> ({...c, items: (c.lineas||[]).map(l=> ({...l, inversion: l.cant*l.unit, usadas:0, rec:0, fechaRec:null, aportes:[]}))}));
  const lotes = {};
  compras.slice().sort((a,b)=> a.fechaISO===b.fechaISO ? (a.creadoMs||0)-(b.creadoMs||0) : (a.fechaISO < b.fechaISO ? -1 : 1))
    .forEach(c=> c.items.forEach(i=> (lotes[i.clave] = lotes[i.clave] || []).push(i)));
  ventas.forEach(m=>{
    const lista = lotes[claveProducto(m)] || [];
    const c = calcularCrema(m), q = cantMov(m);
    const aporte = (c.pago - (c.prof||0)) / q;   // por unidad
    for(let u=0; u<q; u++){
      const lote = lista.find(i=> i.usadas < i.cant) || null;
      if(!lote) return;
      lote.usadas++; lote.rec += aporte; lote.aportes.push({fecha: m.fechaISO, monto: aporte});
    }
  });
  const fechaRecDe = (inv, aportes)=>{ let acc = 0, f = null; aportes.slice().sort((a,b)=> a.fecha < b.fecha ? -1 : 1).some(a=>{ acc += a.monto; if(inv > 0 && acc >= inv - 0.5){ f = a.fecha; return true; } return false; }); return f; };
  return compras.map(c=>{
    c.items.forEach(i=> i.fechaRec = fechaRecDe(i.inversion, i.aportes));
    c.inversion = c.items.reduce((a,i)=> a+i.inversion, 0);
    c.rec = c.items.reduce((a,i)=> a+i.rec, 0);
    c.cant = c.items.reduce((a,i)=> a+i.cant, 0);
    c.usadas = c.items.reduce((a,i)=> a+i.usadas, 0);
    c.fechaRec = fechaRecDe(c.inversion, c.items.flatMap(i=> i.aportes));
    return c;
  }).sort((a,b)=> a.fechaISO < b.fechaISO ? 1 : -1);
}
function renderInformeProductos(){
  if(!cInfDesde || !cInfHasta) cInfMesActual();
  if(cInfDesde > cInfHasta){ const t = cInfDesde; cInfDesde = cInfHasta; cInfHasta = t; }
  document.getElementById('cInfTipo').value = cInfTipo;
  document.getElementById('cInfDesde').value = cInfDesde;
  document.getElementById('cInfHasta').value = cInfHasta;
  document.getElementById('cInfVolver').classList.toggle('col-hidden', !(cInfTipo==='recupero' && cInfCompra));
  document.getElementById('cInfDesde').closest('.s-res-rango').classList.toggle('col-hidden', cInfTipo==='valuacion');   // la valuación es a hoy
  const cont = document.getElementById('cInfRes');
  if(cremasVentas==null){ cont.innerHTML = '<div class="empty-state">Cargando ventas…</div>'; return; }
  const rangoTxt = cInfDesde===cInfHasta ? `del ${fechaLarga(cInfDesde)}` : `del ${fechaLarga(cInfDesde)} al ${fechaLarga(cInfHasta)}`;
  const guion = '<span class="pend">—</span>';
  const kpi = (lbl, v, cls='') => `<div class="s-kpi ${cls}"><div class="lbl">${lbl}</div><div class="val" ${v!=null && v<0 ? 'style="color:#a13a3a;"' : ''}>${v==null ? guion : fmtPesos(v)}</div></div>`;
  const enRango = f => f >= cInfDesde && f <= cInfHasta;

  // Valuación del stock (antes al pie de Productos › Stock): unidades que hay hoy × costo de la Lista de precios
  if(cInfTipo==='valuacion'){
    const ocultos = new Set(cremasOcultosVista);
    const orden = ['crema','colageno','gel','biohelper','ysonut','libro'];
    const filas = productosCremas().filter(p=> p.prof && !ocultos.has(p.clave)).map(p=>{
      const n = stockProducto(p.clave), st = cremasStock[p.clave] || {}, t = tipoProductoCrema(p.prof);
      const u = n==null ? 0 : Math.max(0, n), c = st.costo==null || st.costo==='' ? null : Number(st.costo);
      return {p, t, n, c, usd: t==='crema', val: c==null ? null : u * c};
    }).filter(f=> f.n).sort((a,b)=> orden.indexOf(a.t) - orden.indexOf(b.t) || (a.p.nombre||'').localeCompare(b.p.nombre||'', 'es'));
    const usdTxt = v => 'USD ' + Math.round(v).toLocaleString('es-AR');
    const totArs = filas.filter(f=> !f.usd && f.val!=null).reduce((s,f)=> s + f.val, 0);
    const totUsd = filas.filter(f=> f.usd && f.val!=null).reduce((s,f)=> s + f.val, 0);
    const sinCosto = filas.filter(f=> f.c==null && f.t!=='libro').length;
    cont.innerHTML = `<h3>Valuación del stock a hoy</h3>
      <div class="sub">Unidades que hay en stock × costo de la Lista de precios. Cremas en dólares; el resto en pesos.${sinCosto ? ` ${sinCosto} ${sinCosto===1?'producto no tiene':'productos no tienen'} costo cargado.` : ''}</div>
      <div class="s-kpis"><div class="s-kpi principal"><div class="lbl">Stock en pesos</div><div class="val">${fmtPesos(totArs)}</div></div>
        <div class="s-kpi"><div class="lbl">Stock en dólares (cremas)</div><div class="val">${usdTxt(totUsd)}</div></div>
        <div class="s-kpi"><div class="lbl">Unidades</div><div class="val">${filas.reduce((s,f)=> s + Math.max(0, f.n), 0).toLocaleString('es-AR')}</div></div></div>
      <div class="inf-wrap"><table class="inf-tabla"><thead><tr><th style="text-align:left">Producto</th><th>Área</th><th>Stock</th><th>Costo</th><th>Valuación</th></tr></thead><tbody>
      ${filas.map(f=> `<tr><td style="text-align:left">${f.p.nombre || f.p.clave}</td><td>${f.p.prof}</td><td class="${f.n<0?'neg':''}">${f.n.toLocaleString('es-AR')}</td>
        <td>${f.c==null ? guion : (f.usd ? 'USD ' + f.c.toLocaleString('es-AR', {maximumFractionDigits:2}) : fmtPesos(f.c))}</td>
        <td>${f.val==null ? guion : (f.usd ? usdTxt(f.val) : fmtPesos(f.val))}</td></tr>`).join('') || '<tr><td colspan="5" class="empty-state">No hay productos con stock.</td></tr>'}
      </tbody></table></div>`;
    return;
  }

  if(cInfTipo==='recupero'){
    const todas = recuperoComprasSup();
    const c = cInfCompra ? todas.find(x=> x.id===cInfCompra) : null;
    const leyenda = `<div class="rec-leyenda"><span><i style="background:var(--rec-celeste)"></i>Recuperando la inversión (hasta 100%)</span><span><i style="background:var(--rec-verde)"></i>Ganancia (más del 100%)</span><span>La línea marca el 100%</span></div>`;
    const explica = `<div class="sub">Recuperado = lo que deja cada venta (pago − 50% prof), usando primero las unidades de la compra más vieja de cada producto. Solo Sup. Biohelper y Sup. Ysonut (los que se compran por adelantado).</div>`;
    if(c){
      const pct = c.inversion ? c.rec/c.inversion*100 : 0;
      cont.innerHTML = `<h3>Compra del ${fechaLarga(c.fechaISO)} · ${NOMBRE_TIPO[c.tipo]}${c.proveedor ? ' · ' + c.proveedor : ''}</h3>${explica}
        <div class="s-kpis rec-kpis">
          <div class="s-kpi principal"><div class="lbl">Inversión</div><div class="val">${fmtPesos(c.inversion)}</div></div>
          <div class="s-kpi"><div class="lbl">Recuperado</div><div class="val">${fmtPesos(c.rec)}</div></div>
          <div class="s-kpi"><div class="lbl">Vendidas</div><div class="val">${c.usadas.toLocaleString('es-AR')} / ${c.cant.toLocaleString('es-AR')}</div></div>
          <div class="s-kpi"><div class="lbl">${c.rec >= c.inversion ? 'Ganancia' : 'Falta recuperar'}</div><div class="val" style="color:${c.rec >= c.inversion ? '#2f7a2f' : '#a13a3a'}">${fmtPesos(Math.abs(c.rec - c.inversion))}</div></div>
        </div>
        <div class="rec-general"><div class="lbl"><span>Recuperación de la compra</span><span></span></div>${barraRec(pct, REC_ESCALA)}</div>
        <div class="inf-wrap"><table class="inf-tabla">
          <colgroup><col><col style="width:84px"><col style="width:96px"><col style="width:104px"><col style="width:104px"><col style="width:220px"><col style="width:100px"></colgroup>
          <thead><tr><th class="left">Producto</th><th>Compradas</th><th>Vendidas</th><th>Inversión</th><th>Recuperado</th><th>Recuperación</th><th>Recuperado el</th></tr></thead>
          <tbody>${c.items.map(i=> `<tr><td class="left">${i.nombre||i.clave}</td><td>${i.cant.toLocaleString('es-AR')}</td><td>${i.usadas.toLocaleString('es-AR')}</td>
            <td class="monto">${fmtPesos(i.inversion)}</td><td class="monto">${fmtPesos(i.rec)}</td><td>${barraRec(i.inversion ? i.rec/i.inversion*100 : 0, REC_ESCALA)}</td>
            <td>${i.fechaRec ? fechaLarga(i.fechaRec) : guion}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td class="left">TOTALES</td><td>${c.cant.toLocaleString('es-AR')}</td><td>${c.usadas.toLocaleString('es-AR')}</td><td class="monto">${fmtPesos(c.inversion)}</td><td class="monto">${fmtPesos(c.rec)}</td><td>${barraRec(pct, REC_ESCALA)}</td><td>${c.fechaRec ? fechaLarga(c.fechaRec) : guion}</td></tr></tfoot>
        </table></div>${leyenda}`;
      return;
    }
    const lista = todas.filter(x=> enRango(x.fechaISO));
    cont.innerHTML = `<h3>Recuperación de compras</h3>
      <div class="sub">Compras de Sup. Biohelper y Sup. Ysonut ${rangoTxt}. Tocá una compra para ver el detalle por producto.</div>
      <div class="inf-wrap"><table class="inf-tabla">
        <colgroup><col style="width:96px"><col style="width:130px"><col><col style="width:110px"><col style="width:96px"><col style="width:110px"><col style="width:220px"><col style="width:100px"></colgroup>
        <thead><tr><th>Compra</th><th>Área</th><th class="left">Proveedor</th><th>Inversión</th><th>Vendidas</th><th>Recuperado</th><th>Recuperación</th><th>Recuperado el</th></tr></thead>
        <tbody>${lista.length ? lista.map(x=> `<tr class="rec-fila" data-compra="${x.id}">
          <td>${fechaLarga(x.fechaISO)}</td><td>${NOMBRE_TIPO[x.tipo]}</td><td class="left">${x.proveedor || guion}</td><td class="monto">${fmtPesos(x.inversion)}</td>
          <td>${x.usadas.toLocaleString('es-AR')} / ${x.cant.toLocaleString('es-AR')}</td><td class="monto">${fmtPesos(x.rec)}</td>
          <td>${barraRec(x.inversion ? x.rec/x.inversion*100 : 0, REC_ESCALA)}</td><td>${x.fechaRec ? fechaLarga(x.fechaRec) : guion}</td></tr>`).join('')
          : '<tr><td colspan="8" class="empty-state">No hay compras en estas fechas. Se cargan con el + en Sup. Biohelper o Sup. Ysonut.</td></tr>'}</tbody>
      </table></div>${lista.length ? leyenda : ''}`;
    return;
  }

  // Por área: todas las ventas del período
  const prepago = esPrepago(cInfTipo);
  const pagos = pagosPorVenta(ventasCremasTodas());
  const ventas = ventasCremasTodas().filter(m=> tipoProductoCrema(m.prof)===cInfTipo && enRango(m.fechaISO));
  const porProd = {};
  let tPago = 0, tIns = 0, tProf = 0, tUmm = 0, sinPagar = 0, conCosto = 0;
  ventas.forEach(m=>{
    const c = calcularCrema(m);
    const costoListo = (prepago || cInfTipo==='gel' || pagos[m.id]) && c.aPagar!=null;   // geles: se pagan por la liquidación de Gaby   // cremas/colágenos/geles: el costo se sabe al pagarle al proveedor
    const k = claveProducto(m);
    const r = porProd[k] = porProd[k] || {nombre: m.concepto || k, n:0, pago:0, ins:0, prof:0, umm:0, pend:0};
    r.n += cantMov(m); r.pago += c.pago; tPago += c.pago;
    if(costoListo){ conCosto++; r.ins += c.aPagar; r.prof += c.prof||0; r.umm += c.ummana||0; tIns += c.aPagar; tProf += c.prof||0; tUmm += c.ummana||0; }
    else { r.pend++; sinPagar++; }
  });
  const filas = Object.values(porProd).sort((a,b)=> b.pago - a.pago);
  const nota = !prepago && sinPagar ? `<div class="sub" style="color:#b26a00;">${sinPagar} ${sinPagar===1 ? 'venta todavía no tiene' : 'ventas todavía no tienen'} pago al proveedor: su costo, 50% prof y Ummana no se suman hasta que se cargue el pago.</div>` : '';
  const comprasTipo = prepago ? (cremasCompras||[]).filter(c=> c.tipo===cInfTipo && enRango(c.fechaISO)) : [];
  cont.innerHTML = `<h3>${NOMBRE_TIPO[cInfTipo].charAt(0).toUpperCase() + NOMBRE_TIPO[cInfTipo].slice(1)} ${rangoTxt}</h3>
    <div class="sub">Ventas cargadas en la caja diaria. Insumos = costo del producto${prepago ? ' (precio de compra)' : ' (pago al proveedor)'}.</div>${nota}
    <div class="s-kpis">
      ${kpi('Ingreso total', tPago, 'principal')}
      ${kpi('Pago de insumos', conCosto ? tIns : null)}
      ${kpi('% prof', conCosto ? tProf : null)}
      ${kpi('Renta Ummana', conCosto ? tUmm : null)}
    </div>
    <div class="s-kpis-sec">
      <div class="s-kpi"><div class="lbl">Ventas</div><div class="val">${ventas.length}</div></div>
      ${prepago ? `<div class="s-kpi"><div class="lbl">Compras en el período</div><div class="val" style="color:#a13a3a;">${fmtPesos(comprasTipo.reduce((a,c)=> a + (Number(c.total)||0), 0))}</div></div>` : `<div class="s-kpi"><div class="lbl">Sin pago al proveedor</div><div class="val" style="${sinPagar ? 'color:#b26a00;' : ''}">${sinPagar}</div></div>`}
    </div>
    <div class="inf-wrap"><table class="inf-tabla">
      <colgroup><col><col style="width:80px"><col style="width:120px"><col style="width:120px"><col style="width:110px"><col style="width:120px"></colgroup>
      <thead><tr><th class="left">Producto</th><th>Ventas</th><th>Ingreso</th><th>Insumos</th><th>% prof</th><th>Ummana</th></tr></thead>
      <tbody>${filas.length ? filas.map(r=> `<tr><td class="left">${r.nombre}${r.pend ? ` <span class="pend">(${r.pend} ${prepago ? 'sin costo en Lista de precios' : 'sin pago al prov.'})</span>` : ''}</td><td>${r.n}</td>
        <td class="monto">${fmtPesos(r.pago)}</td><td class="monto">${r.n > r.pend ? fmtPesos(r.ins) : guion}</td><td class="monto">${r.n > r.pend ? fmtPesos(r.prof) : guion}</td>
        <td class="monto ${r.umm<0?'neg':''}">${r.n > r.pend ? fmtPesos(r.umm) : guion}</td></tr>`).join('') : '<tr><td colspan="6" class="empty-state">No hay ventas en estas fechas.</td></tr>'}</tbody>
      ${filas.length ? `<tfoot><tr><td class="left">TOTALES</td><td>${ventas.length}</td><td class="monto">${fmtPesos(tPago)}</td><td class="monto">${conCosto ? fmtPesos(tIns) : guion}</td><td class="monto">${conCosto ? fmtPesos(tProf) : guion}</td><td class="monto">${conCosto ? fmtPesos(tUmm) : guion}</td></tr></tfoot>` : ''}
    </table></div>`;
}

/* ---- Libros: se venden en la caja (área LIBROS); 90% para Mariela Herrero (va a su liquidación) y 10% Ummana ---- */
const libroMarie = (v, fechaISO) => Math.round((Number(v)||0) * pctProfAl('libro', fechaISO) / 100);
['lfFecha','lfPaciente','lfConcepto'].forEach(id=> document.getElementById(id).addEventListener('input', ()=> renderLibros()));
function renderLibros(){
  const tb = document.getElementById('lTbody'), tf = document.getElementById('lTfoot');
  if(cremasVentas==null){ tb.innerHTML = '<tr><td colspan="8" class="empty-state">Cargando ventas…</td></tr>'; tf.innerHTML = ''; return; }
  const f = id => document.getElementById(id).value;
  const ventas = ventasCremasTodas().filter(m=> tipoProductoCrema(m.prof)==='libro' && m.fechaISO >= cMesInicio() && m.fechaISO < cMesFin())
    .filter(m=> (!f('lfFecha') || contiene(isoToDisplay(m.fechaISO), f('lfFecha'))) && (!f('lfPaciente') || contiene(m.pac, f('lfPaciente'))) && (!f('lfConcepto') || contiene(m.concepto, f('lfConcepto'))));
  const valor = m => m.moneda==='USD' ? null : (Number(m.valor)||0);
  tb.innerHTML = ventas.map(m=>{
    const v = valor(m), mar = v==null ? null : libroMarie(v, m.fechaISO);
    return `<tr><td>${isoToDisplay(m.fechaISO)}</td><td class="left">${escHtml(m.pac||'')}</td><td class="concepto">${escHtml(m.concepto||'')}</td><td>1</td>
      <td class="monto">${v==null ? 'US$ ' + Number(m.valor||0).toLocaleString('es-AR') : fmtPesos(v)}</td>${v==null ? '<td><span class="pend">—</span></td>' : celdaLiquidacion(m, null, 'libro')}<td class="monto">${celdaMonto(mar)}</td><td class="monto">${celdaMonto(v==null ? null : v - mar)}</td></tr>`;
  }).join('') || `<tr><td colspan="8" class="empty-state">No hay ventas de libros en este mes.</td></tr>`;
  const tot = ventas.reduce((a,m)=>{ const v = valor(m); if(v!=null){ a.v += v; a.m += libroMarie(v, m.fechaISO); } return a; }, {v:0, m:0});
  tf.innerHTML = ventas.length ? `<tr><td colspan="3" class="left">TOTALES <span class="tot-cant">(${ventas.length} ${ventas.length===1?'libro':'libros'})</span></td><td>${ventas.length}</td>
    <td class="monto">${fmtPesos(tot.v)}</td><td></td><td class="monto">${fmtPesos(tot.m)}</td><td class="monto">${fmtPesos(tot.v - tot.m)}</td></tr>` : '';
}

/* ---- Botón "% profesional": fija el % del profesional de la pestaña desde una fecha ---- */
const NOMBRE_PCT = {vip:'Sup. VIP', crema:'Cremas', colageno:'Colágenos', gel:'Geles', biohelper:'Sup. Biohelper', ysonut:'Sup. Ysonut', libro:'Libros (Marie)'};
function pctProfAbrir(){ pctProfRender(); document.getElementById('overlayPctProf').classList.add('show'); }
function pctProfCerrar(){ document.getElementById('overlayPctProf').classList.remove('show'); }
function pctProfRender(){
  const ov = document.getElementById('overlayPctProf'), tipo = cTab;
  const hist = (cremasPctProf[tipo] || []).slice().sort((a,b)=> a.desde < b.desde ? -1 : 1);
  const filas = [{desde:'', pct: PCT_PROF_INICIAL[tipo] ?? 50, ini:true}, ...hist].map(h=> `<tr><td>${h.ini ? 'Inicial' : isoToDisplay(h.desde)}</td><td>${h.pct}%</td><td class="left">${h.ini ? '' : escHtml(h.por||'')}</td></tr>`).join('');
  ov.querySelector('.modal').innerHTML = `<button class="close-x" id="ppX" aria-label="Cerrar">✕</button>
    <h2>% profesional · ${NOMBRE_PCT[tipo] || tipo}</h2>
    <div class="modal-sub">Hoy: ${pctProfAl(tipo, hoyISO())}% ${tipo==='libro' ? 'para Marie' : tipo==='vip' ? 'de (valor PX − valor fijo − valor prov.) para el que lo indica' : 'del margen para el que lo indicó'}. Cada venta usa el % vigente en su fecha.</div>
    <div class="ap-tabla-wrap"><table class="cg-tabla ap-tabla"><colgroup><col style="width:110px"><col style="width:90px"><col></colgroup>
      <thead><tr><th>Desde</th><th>%</th><th class="left">Cargó</th></tr></thead><tbody>${filas}</tbody></table></div>
    <div class="ap-form">
      <label>Fecha de modificación <input type="date" id="ppFecha" value="${hoyISO().slice(0,8)}01"></label>
      <label>Porcentaje <input type="text" id="ppPct" inputmode="decimal" placeholder="${pctProfAl(tipo, hoyISO())}" autocomplete="off"></label>
    </div>
    <div class="modal-actions ap-acc"><span style="flex:1"></span><button type="button" class="btn" id="ppCerrar">Cerrar</button><button type="button" class="btn btn-primary" id="ppGuardar">Guardar</button></div>`;
  ov.querySelector('#ppX').onclick = pctProfCerrar; ov.querySelector('#ppCerrar').onclick = pctProfCerrar;
  ov.querySelector('#ppGuardar').onclick = ()=> pctProfGuardar(tipo);
}
async function pctProfGuardar(tipo){
  const desde = document.getElementById('ppFecha').value;
  const pct = Number(String(document.getElementById('ppPct').value).replace(',','.'));
  if(!desde){ ummAviso('Elegí la fecha de modificación.'); return; }
  if(desde < hoyISO().slice(0,8) + '01'){ ummAviso('No se puede modificar desde el mes anterior ya que ya se cerraron las liquidaciones.'); return; }
  if(!(pct >= 0 && pct <= 100)){ ummAviso('Poné un porcentaje entre 0 y 100.'); return; }
  if(!await ummConfirm(`${NOMBRE_PCT[tipo] || tipo}: desde el ${isoToDisplay(desde)} el profesional pasa a cobrar el ${pct}%${tipo==='libro' ? '' : ' del margen'}.\n\nLas ventas desde esa fecha (y las liquidaciones todavía no saldadas) se recalculan con el nuevo %.`, {si:'Guardar'})) return;
  const hist = {...cremasPctProf};
  hist[tipo] = [...(hist[tipo] || []).filter(h=> h.desde!==desde), {desde, pct, por: currentUser.nombre}].sort((a,b)=> a.desde < b.desde ? -1 : 1);
  try{
    await db.collection('cremas').doc('_pctProf').set({hist}, {merge:true});
    cremasPctProf = hist; pctProfRender(); renderCremas();
    if(tipo==='vip' && typeof renderSupl==='function'){ suHeadAdmin = null; renderSupl(); }
    if(typeof lqAlCambiarVentas==='function') lqAlCambiarVentas();
  }catch(e){ ummAviso('No se pudo guardar: ' + e.message); }
}
document.getElementById('cBtnPctProf').onclick = pctProfAbrir;
document.getElementById('cBtnVipFijo').onclick = ()=> document.getElementById('suBtnFijo').click();
