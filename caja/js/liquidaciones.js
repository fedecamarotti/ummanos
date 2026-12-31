/* =====================================================================
   LIQUIDACIONES (solo Fede) — pedido 30/11/2026
   - Gráficos: sueldos y clases por mes, alquiler de consultorios por mes
     (hasta oct/nov 2026 salen de las planillas; después, de las liquidaciones guardadas)
   - Lista del mes por grupo (consultorios, profesores, personal)
   - Editor: PAGO A UMMANA / PAGO A PROFESIONAL + anexos (clases Momoyoga, jornadas, talleres, horas)
   - PDF con el formato de presupuestos: hoja 1 liquidación, hoja 2 anexo
   Colección Firestore: liquidaciones (doc id = AAAA-MM_NOMBRE)
   ===================================================================== */

/* ---------- Personas ---------- */
// grupo: consultorio | profesor | personal · adelantado: paga el alquiler del mes siguiente
// bu / bp: botones fijos de cada uno en PAGO A UMMANA / PAGO A PROFESIONAL (pedido de Fede 30/11/2026)
const LQ_BU_CONS = ['alq','extra','otroU'], LQ_BP_MED = ['jornada','supl','otroP'], LQ_BU_PROF = ['alq','otroU'], LQ_BP_PROF = ['clases','taller','otroP'];
const LQ_PERSONAS = [
  {n:'VICTORIA BARBIERI',  area:'DERMATOLOGIA / MED. FUNCIONAL', grupo:'consultorio', adelantado:true, bu:['alq','extra','insumos','harmony','honorarios','ctaCte','otroU'], bp:LQ_BP_MED},
  {n:'GABRIELA BASLINI',   area:'GINECOLOGIA / MED. FUNCIONAL',  grupo:'consultorio', adelantado:true, bu:['alq','extra','honorarios','otroU'], bp:['jornada','supl','pctSuero','gelesCostoP','gelesPctP','resPat','otroP']},
  {n:'CECILIA RYNKIEWICZ', area:'MED. DEL DOLOR',                grupo:'consultorio', adelantado:true, bu:LQ_BU_CONS, bp:LQ_BP_MED},
  {n:'LUCIA CAMPOS',       area:'GASTROENTEROLOGIA',             grupo:'consultorio', adelantado:true, bu:LQ_BU_CONS, bp:LQ_BP_MED},
  {n:'LUCIANA REAL',       area:'MED. DEL SUEÑO',                grupo:'consultorio', adelantado:true, bu:LQ_BU_CONS, bp:LQ_BP_MED},
  {n:'CECILIA CASTRO',     area:'PSICOLOGIA',                    grupo:'consultorio', adelantado:true, bu:LQ_BU_CONS, bp:['orientacion','otroP']},
  {n:'FLORENCIA TORRES',   area:'COSMETOLOGIA',                  grupo:'consultorio', adelantado:true, bu:LQ_BU_CONS, bp:['asist','otroP']},
  {n:'EUGENIA BARBIERI',   area:'PSICOLOGIA / ALFARERIA',        grupo:'consultorio', adelantado:true, bu:LQ_BU_PROF, bp:LQ_BP_PROF},
  {n:'BELEN PARKS',        area:'UROLOGIA',                      grupo:'consultorio', adelantado:false, bu:['alq'], bp:['otroP']},
  {n:'VIRNA CALABRO',      area:'NUTRICION',                     grupo:'consultorio', adelantado:false, bu:['alq','consultaOnline','otroU'], bp:['jornada','otroP']},
  {n:'MARIELA HERRERO',    area:'PSICOLOGIA / MEDITACION',       grupo:'consultorio', adelantado:false, bu:LQ_BU_PROF, bp:['clases','grupo','taller','otroP']},
  {n:'PEDRO BARBIERI',     area:'YOGA / ADMINISTRACION',         grupo:'profesor', bu:['insumos','ctaCte','otroU'], bp:['sueldoAdm','clases','taller','otroP'], tallerPct:40},
  {n:'ALMA VACAREZZA',     area:'PUNTILLISMO',                   grupo:'profesor', bu:['otroU'], bp:LQ_BP_PROF},
  {n:'ANA CRUPI',          area:'YOGA',                          grupo:'profesor', bu:LQ_BU_PROF, bp:LQ_BP_PROF},
  {n:'EUGENIA FERRETI',    area:'YOGA',                          grupo:'profesor', bu:LQ_BU_PROF, bp:LQ_BP_PROF, tallerPct:40},
  {n:'LAURA MARELLI',      area:'YOGA',                          grupo:'profesor', bu:LQ_BU_PROF, bp:LQ_BP_PROF},
  {n:'MARIANA RAGGI',      area:'ENCUADERNACION',                grupo:'profesor', bu:LQ_BU_PROF, bp:LQ_BP_PROF},
  {n:'MAXI LABOMBARDA',    area:'TAI CHI',                       grupo:'profesor', bu:LQ_BU_PROF, bp:LQ_BP_PROF},
  {n:'PAULA ORIGONE',      area:'YOGA',                          grupo:'profesor', bu:LQ_BU_PROF, bp:LQ_BP_PROF},
  {n:'STEPHANIE MEDINA',   area:'SECRETARIA',                    grupo:'personal', bu:['otroU'], bp:['horas','bonus','supPx','otroP']},
  {n:'TIARA MEDINA',       area:'SECRETARIA',                    grupo:'personal', bu:['otroU'], bp:['horas','bonus','supPx','otroP']},
  {n:'ORIANA MEDINA',      area:'SECRETARIA',                    grupo:'personal', bu:['otroU'], bp:['horas','bonus','supPx','otroP']},
  {n:'AGUSTINA GALARZA',   area:'MANTENIMIENTO',                 grupo:'personal', bu:['otroU'], bp:['horas','otroP']},
  {n:'FEDERICO CAMAROTTI', area:'ADMINISTRACION',                grupo:'personal', bu:['otroU'], bp:['sueldo','honGaby','honVictoria','otroP']},
];
// Texto de cada botón
const LQ_BOTONES = {
  alq:'Alquiler consultorio', extra:'Hora extra', insumos:'Insumos sueroterapia', harmony:'Liquidación Harmony 26%', honorarios:'Hon. Fede',
  gelesCosto:'Venta geles costo', gelesPct:'Venta geles % Gaby', pctPx:'% Ummana pacientes', ctaCte:'Cta cte', consultaOnline:'Consulta online', otroU:'Otro',
  pctSuero:'% Sueroterapia', gelesCostoP:'Venta geles costo', gelesPctP:'% Venta geles',
  jornada:'% Jornada tratamientos', supl:'% Suplementación', orientacion:'Pacientes orientación', asist:'% Asist. jornada tratamientos',
  honGaby:'Hon. Gaby', honVictoria:'Hon. Victoria',
  sueldo:'Sueldo', sueldoAdm:'Sueldo administración', clases:'Clases', grupo:'Grupo estudio', taller:'Talleres', horas:'Horas', bonus:'Bonus clases', supPx:'Px suplementación', resPat:'Res. patológicos', otroP:'Otro',
};
const LQ_BU_TODOS = ['alq','extra','insumos','harmony','honorarios','gelesCosto','gelesPct','pctPx','ctaCte','consultaOnline','otroU'];
const LQ_BP_TODOS = ['sueldo','sueldoAdm','honGaby','honVictoria','clases','taller','grupo','jornada','asist','supl','pctSuero','gelesCostoP','gelesPctP','resPat','orientacion','horas','bonus','supPx','otroP'];
const LQ_GRUPOS = [['consultorio','Consultorios'], ['profesor','Profesores y talleres'], ['personal','Personal']];
// Valor hora de consultorio: turnos cortos / jornadas de 8 h o más / Consultorio 03 (psicología)
// Historial de valores de alquiler (29/12/2026): desde = período del alquiler (YYYY-MM). corto = 1 bloque, largo = 2 / 3 bloques (8 h o más)
// bib / salon: alquiler por hora (solo informativo, se ve en el historial)
const LQ_VH_HIST = [
  {desde:'0000-00', corto:30250, largo:27500, c03:16500, c03largo:null, bib:null, salon:null},
  {desde:'2027-01', corto:35000, largo:30000, c03:18000, c03largo:null, bib:250000, salon:250000},
];
const lqVH = periodo=> LQ_VH_HIST.filter(h=> h.desde <= String(periodo || hoyISO().slice(0,7))).pop() || LQ_VH_HIST[0];
const LQ_VH = LQ_VH_HIST[0];
const lqValorHora = (consul, horas, periodo)=>{ const v = lqVH(periodo); return consul==='03' ? v.c03 : (Number(horas) >= 8 ? v.largo : v.corto); };
const LQ_DIAS = ['LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO'];

/* ---------- Históricos de las planillas (enero a octubre/noviembre 2026) ---------- */
// Sueldos y clases: [personal (sueldos), profesores (clases + jornadas + talleres)], sin descuentos
const LQ_HIST_SUELDOS = {
  '2026-01':[5560650, 603751],  '2026-02':[4919550, 827188],  '2026-03':[6522250, 2021000],
  '2026-04':[6387250, 2897750], '2026-05':[6227100, 2446062], '2026-06':[7064650, 3228039],
  '2026-07':[7040400, 2538525], '2026-08':[6925001, 3194725], '2026-09':[7923150, 3762725],
  '2026-10':[6763750, 3381300],
};
// Alquiler de consultorios (horas + extras, sin descuentos ni agregados): total de la planilla, por mes de liquidación (recibo)
const LQ_HIST_ALQ = {
  '2026-01':3391570, '2026-02':3336092, '2026-03':6058000, '2026-04':6343000, '2026-05':6185000, '2026-06':7272000,
  '2026-07':7346500, '2026-08':7146750, '2026-09':8795250, '2026-10':8909000, '2026-11':8700750,
};

/* ---------- Estado ---------- */
let lqTodas = [];          // todas las liquidaciones guardadas
let lqUnsub = null;
// Mes de liquidación = mes en que se hace (recibo). Ej.: la de noviembre se hace los primeros días de noviembre
// con los sueldos/clases de octubre y los alquileres de noviembre (adelantado) u octubre (vencido).
let lqMes = (()=>{ const d = new Date(); return {year:d.getFullYear(), month:d.getMonth()+1}; })();
let lqEd = null;           // liquidación abierta en el editor
let lqEdOriginal = '';     // para avisar si hay cambios sin guardar

const lqKey = m=> `${m.year}-${String(m.month).padStart(2,'0')}`;
const lqMesTxt = k=>{ const [y,m] = k.split('-'); return MESES[+m-1].toUpperCase(); };
const lqMesLargo = k=>{ const [y,m] = k.split('-'); return `${MESES[+m-1]} ${y}`; };
const lqSumMes = (k, n)=>{ let [y,m] = k.split('-').map(Number); m += n; while(m>12){ m-=12; y++; } while(m<1){ m+=12; y--; } return `${y}-${String(m).padStart(2,'0')}`; };
const lq$ = v=> (v < 0 ? '-$' : '$') + Math.abs(Math.round(Number(v)||0)).toLocaleString('es-AR');
const lqNum = s=>{ if(typeof s==='number') return s; const t = String(s||'').replace(/[^\d,.-]/g,''); if(!t) return 0;
  // "15.500" / "15.500,50" (AR) o "15500.00" (export)
  if(/,\d{1,2}$/.test(t)) return Number(t.replace(/\./g,'').replace(',','.'))||0;
  if(/\.\d{1,2}$/.test(t) && !/\.\d{3}/.test(t)) return Number(t)||0;
  return Number(t.replace(/[.,]/g,''))||0; };
const lqDocId = (mes, n)=> `${mes}_${n.replace(/[^A-Z0-9Ñ]+/g,'-')}`;
const lqPersona = n=> LQ_PERSONAS.find(p=> p.n===n) || null;
// Período: el alquiler adelantado es del mismo mes de la liquidación; sueldos, clases y alquiler vencido, del mes anterior
const lqPeriodo = (p, mes)=> p && p.adelantado ? mes : lqSumMes(mes, -1);

/* ---------- Cálculos ---------- */
function lqAnexoTotales(a){
  if(a.tipo==='clases'){ const tot = a.filas.reduce((s,f)=> s + (Number(f.valor)||0), 0); return {base: tot, prof: Math.round(tot * (Number(a.pct)||0) / 100)}; }
  if(a.tipo==='taller'){ const tot = a.filas.reduce((s,f)=> s + (Number(f.pago)||0), 0); return {base: tot, prof: Math.round(tot * (Number(a.pct)||0) / 100)}; }
  if(a.tipo==='jornada'){ let umm = 0, prof = 0; a.filas.filter(f=> !lqJorVacia(f)).forEach(f=>{ const r = lqJornadaFila(f, a.pct); umm += r.umm; prof += r.prof; }); return {base: umm + prof, umm, prof}; }
  if(a.tipo==='pacientes'){ const tot = a.filas.reduce((s,f)=> s + (Number(f.pago)||0), 0); return {base: tot, prof: Math.round(tot * (Number(a.pct)||0) / 100)}; }
  if(a.tipo==='asist'){ const tot = a.filas.reduce((s,f)=> s + (f.paciente || f.tto ? (Number(f.fijo!=null && f.fijo!=='' ? f.fijo : a.fijo)||0) : 0), 0); return {base: tot, prof: tot, n: a.filas.filter(f=> f.paciente || f.tto).length}; }
  if(a.tipo==='horas'){ let h = 0, tot = 0; a.filas.forEach(f=>{ const r = lqHorasFila(f, a); h += r.horas; tot += r.total; }); return {horas: h, prof: tot, base: tot}; }
  return {base:0, prof:0};
}
// Fila de jornada sin paciente, tratamiento ni pago: no cuenta (ni en totales ni en el PDF)
const lqJorVacia = f => !String(f.paciente||'').trim() && !String(f.tto||'').trim() && !(Number(f.pagado)||0);
function lqJornadaFila(f, pct){
  const base = (Number(f.pagado)||0) - (Number(f.costo)||0) - (Number(f.extra)||0) - (Number(f.asist)||0);
  const umm = f.familia ? 0 : Math.round(base * (Number(pct)||0) / 100);
  return {base, umm, prof: base - umm};
}
// Mantenimiento (Agustina): se cargan solo los días; horas por día, valor hora y viático son fijos del anexo
const LQ_MANT = {horasDia:5, valor:7370, viatico:1300};
// Trabaja todos los martes, jueves y sábados del mes; se paga a mes vencido (período = mes anterior a la liquidación)
const LQ_MANT_DIAS = [2,4,6];
const LQ_MANT_VIATICO = {desde:'2027-01', valor:2000};   // viático nuevo desde la liquidación de enero 2027
// Feriados nacionales (Ley 27.399): inamovibles + carnaval, Viernes Santo y los trasladables pasados al lunes
const lqFeriadosCache = {};
function lqFeriados(y){
  if(lqFeriadosCache[y]) return lqFeriadosCache[y];
  const f = new Set(['01/01','24/03','02/04','01/05','25/05','20/06','09/07','08/12','25/12']);
  const pon = d=> f.add(String(d.getDate()).padStart(2,'0') + '/' + String(d.getMonth()+1).padStart(2,'0'));
  const a = y%19, b = Math.floor(y/100), c = y%100, d = Math.floor(b/4), e = b%4, g = Math.floor((8*b+13)/25), h = (19*a+b-d-g+15)%30, i = Math.floor(c/4), k = c%4, l = (32+2*e+2*i-h-k)%7, m = Math.floor((a+11*h+22*l)/451);
  const pm = Math.floor((h+l-7*m+114)/31), pd = (h+l-7*m+114)%31 + 1;   // domingo de Pascua
  [-48,-47,-2].forEach(n=> pon(new Date(y, pm-1, pd+n)));
  // Martes y miércoles pasan al lunes anterior; jueves y viernes, al lunes siguiente. Sábado o domingo: quedan (si el Gobierno los mueve, se destilda a mano)
  [[17,6],[17,8],[12,10],[20,11]].forEach(([dd,mm])=>{ const w = new Date(y, mm-1, dd).getDay(); pon(new Date(y, mm-1, dd + ({2:-1, 3:-2, 4:4, 5:3}[w] || 0))); });
  return lqFeriadosCache[y] = f;
}
// dia "D/M" o "DD/MM" del mes AAAA-MM (el año sale del período)
function lqEsFeriado(dia, mes){
  const m = String(dia||'').trim().match(/^(\d{1,2})\/(\d{1,2})$/); if(!m || !mes) return false;
  return lqFeriados(+mes.slice(0,4)).has(m[1].padStart(2,'0') + '/' + m[2].padStart(2,'0'));
}
function lqMantFilas(mes){
  const [y, m] = String(mes||'').split('-').map(Number), filas = []; if(!y || !m) return filas;
  for(let d=1; d<=new Date(y, m, 0).getDate(); d++){
    if(!LQ_MANT_DIAS.includes(new Date(y, m-1, d).getDay())) continue;
    const dia = String(d).padStart(2,'0') + '/' + String(m).padStart(2,'0');
    filas.push({dia, ...(lqEsFeriado(dia, mes) ? {feriado:true} : {})});
  }
  return filas;
}
function lqMantAnexo(persona, mesLiq, periodo){
  const conAx = lqTodas.filter(l=> l.persona===persona && l.mes < mesLiq).sort((a,b)=> b.mes.localeCompare(a.mes))
    .map(l=> ({mes: l.mes, a: (l.anexos||[]).find(a=> a.tipo==='horas' && a.porDia)})).find(x=> x.a);
  const v = {...(conAx ? conAx.a : LQ_MANT)};
  if(mesLiq >= LQ_MANT_VIATICO.desde && (!conAx || conAx.mes < LQ_MANT_VIATICO.desde)) v.viatico = LQ_MANT_VIATICO.valor;
  return {tipo:'horas', porDia:true, titulo:'SUELDO', horasDia: Number(v.horasDia)||LQ_MANT.horasDia, valor: Number(v.valor)||0, viatico: Number(v.viatico)||0, filas: lqMantFilas(periodo)};
}
function lqHorasFila(f, a){
  if(a.porDia){ const ok = !!String(f.dia||'').trim(); const h = ok ? Number(a.horasDia)||0 : 0; return {horas: h, total: ok ? Math.round(h * (Number(a.valor)||0) * (f.feriado ? 2 : 1) + (Number(a.viatico)||0)) : 0}; }
  const hh = s=>{ const t = String(s||'').trim().replace(',','.'); if(t.includes(':')){ const [h,m] = t.split(':'); return (+h||0) + (+m||0)/60; } return Number(t)||0; };
  const horas = f.horas!=null && f.horas!=='' ? Number(String(f.horas).replace(',','.'))||0 : Math.max(0, hh(f.egreso) - hh(f.ingreso));
  // Feriado / domingo: la hora vale doble
  return {horas, total: Math.round(horas * (Number(a.valor)||0) * (f.feriado ? 2 : 1) + (Number(a.viatico)||0) * (horas > 0 ? 1 : 0))};
}
function lqItemImporte(liq, it){
  if(it.anexo!=null && liq.anexos[it.anexo]){ return lqAnexoTotales(liq.anexos[it.anexo]).prof; }
  if(Number(it.val) > 0) return Math.round((Number(it.veces)||1) * (Number(it.horas)||1) * Number(it.val));
  return Number(it.imp)||0;
}
function lqTotales(liq){
  const totU = (liq.ummana||[]).reduce((s,it)=> s + lqItemImporte(liq, it), 0);
  const totP = (liq.prof||[]).reduce((s,it)=> s + lqItemImporte(liq, it), 0);
  return {totU, totP, saldo: totU - totP};
}
const lqCantTxt = it=>{
  const v = Number(it.veces)||0, h = Number(String(it.horas||'').replace(',','.'))||0, hs = String(h).replace('.',',');
  if(v > 1 && h) return `${v} x ${hs} h`;
  if(h) return `${hs} h`;
  if(v > 1) return String(v);
  return '';
};

/* ---------- Vista ---------- */
/* ---------- Ventas de productos que se suman solas a las liquidaciones del mes siguiente ----------
   · Libros: 90% de lo cobrado → Mariela Herrero ("VENTA LIBRO (TÍTULO…)")
   · Geles: costo de cada gel vendido → Gabriela Baslini ("VENTA GELES COSTO", cantidad × costo de Stock)
            50% prof → el profesional que lo indicó (Gaby: "VENTA GELES % GABY")
   · Sup. Ysonut / Sup. Biohelper: 50% prof → el profesional que lo indicó
   · Cremas / Colágenos: 50% prof → el que lo indicó, en la liquidación del mes siguiente al pago al proveedor ("% SUPLEMENTOS YSONUT/BIOHELPER")
   Lo vendido en un mes va en la liquidación del mes siguiente (como las clases). No se tocan liquidaciones saldadas. */
const LQ_LIBROS_PERSONA = 'MARIELA HERRERO', LQ_GELES_PERSONA = 'GABRIELA BASLINI';
const LQ_TIPOS_AUTO = ['libro','gel','ysonut','biohelper','crema','colageno'];
const LQ_AUTO_DESDE = '2027-01';   // solo desde la liquidación de enero 2027 (las anteriores se cargaron a mano)
let lqSuplVip = [];   // filas de Sup. VIP con el paciente ya pagado
let lqProd = [], lqProdUnsub = null, lqProdListo = false, lqCremasListo = false;
function lqTituloCorto(t){
  const s = String(t||'').trim();
  if(s.length <= 24) return s;
  let r = '';
  for(const w of s.split(/\s+/)){ if((r + ' ' + w).trim().length > 20) break; r = (r + ' ' + w).trim(); }
  return (r || s.slice(0,20)).replace(/[,;:.]+$/,'') + '…';
}
const lqPalabras = s=> normBusqueda(String(s||'').replace(/,/g,' ')).split(/\s+/).filter(Boolean).sort().join(' ');
function lqPersonaDeIndica(ind){ const w = lqPalabras(ind); const p = w && LQ_PERSONAS.find(x=> lqPalabras(x.n)===w); return p ? p.n : null; }
const lqEsAuto = it=> !!it.auto || it.cat==='libro';
function lqItemsAuto(liq){
  const per = lqSumMes(liq.mes, -1), persona = liq.persona;
  const validas = lqProd.filter(m=> !m.eliminado && !m.migrado && esProfCremas(m.prof||'')
    && !esGastoMov(m) && !/salda deuda/i.test(m.concepto||'') && !m.saldaDeuda && !(m.saldaDeudas||[]).length)
    .sort((a,b)=> (a.fechaISO||'').localeCompare(b.fechaISO||''));
  const ventas = validas.filter(m=> (m.fechaISO||'').slice(0,7)===per);
  // Cremas y colágenos: el 50% va recién cuando se le paga al proveedor (Gise / Flavia), en la liquidación del mes siguiente al pago
  const pagos = typeof pagosPorVenta==='function' ? pagosPorVenta(validas) : {};
  const pagadasEn = t=> validas.filter(m=> tipoProductoCrema(m.prof)===t && pagos[m.id] && (pagos[m.id].fechaPago||'').slice(0,7)===per);
  const tipo = m=> tipoProductoCrema(m.prof);
  const items = [];
  if(persona===LQ_LIBROS_PERSONA)
    ventas.filter(m=> tipo(m)==='libro' && m.moneda!=='USD').forEach(m=> items.push({c: `VENTA LIBRO (${lqTituloCorto(m.concepto)})`, imp: Math.round((Number(m.valor)||0) * pctProfAl('libro', m.fechaISO) / 100), cat:'libro', auto:'libro', libroId: m.id}));
  if(persona===LQ_GELES_PERSONA){
    const porCosto = {};
    ventas.filter(m=> tipo(m)==='gel').forEach(m=>{ const c = calcularCrema(m), q = cantMov(m); if(c.bon || !c.aPagar) return; const u = Math.round(c.aPagar / q); porCosto[u] = (porCosto[u]||0) + q; });
    Object.entries(porCosto).sort((a,b)=> a[0]-b[0]).forEach(([costo, n])=> items.push({c:'VENTA GELES COSTO', veces: n, val: Number(costo), auto:'gelesCosto'}));
  }
  const pct = (t, txt, key)=>{
    const tot = (t==='crema' || t==='colageno' ? pagadasEn(t) : ventas.filter(m=> tipo(m)===t)).reduce((s,m)=>{ const c = calcularCrema(m); return s + (lqPersonaDeIndica(c.indica)===persona ? (Number(c.prof)||0) : 0); }, 0);
    if(tot) items.push({c: txt, imp: Math.round(tot), auto: key});
  };
  pct('gel', persona===LQ_GELES_PERSONA ? 'VENTA GELES % GABY' : '% VENTA GELES', 'gelesPct');
  pct('ysonut', '% SUPLEMENTOS YSONUT', 'supYsonut');
  pct('biohelper', '% SUPLEMENTOS BIOHELPER', 'supBiohelper');
  pct('crema', '% VENTA CREMAS', 'pctCremas');
  // Sup. VIP: el % del profesional que indica, cuando el paciente pagó (liquidación del mes siguiente al pago)
  { const tot = lqSuplVip.filter(x=> !x.eliminado && x.pagado && !x.liqProf && (x.prov==='VIP' || !x.prov)
      && ((x.pagadoFechaISO || x.fechaISO || (x.mes||'') + '-01').slice(0,7))===per && lqPersonaDeIndica(x.profDeriva)===persona)
      .reduce((s,x)=> s + (typeof suPagoProf==='function' ? suPagoProf(x) : 0), 0);
    if(tot) items.push({c:'% SUPLEMENTACION VIP', imp: Math.round(tot), auto:'supVip'}); }
  pct('colageno', '% VENTA COLÁGENOS', 'pctColagenos');
  return items;
}
// Pone en la liquidación lo que corresponde (agrega, actualiza y saca lo borrado). Devuelve si cambió.
function lqSyncAuto(liq){
  if(!lqProdListo || !lqCremasListo || !liq || !liq.persona || liq.saldada || !liq.mes || liq.mes < LQ_AUTO_DESDE) return false;
  // Firestore devuelve los campos en otro orden: se compara sin importar el orden (si no, se reescribía siempre)
  const orden = l=> JSON.stringify(l.map(it=> Object.keys(it).sort().map(k=> [k, it[k]])));
  const antes = orden((liq.prof||[]).filter(lqEsAuto));
  const nuevos = lqItemsAuto(liq);
  if(orden(nuevos)===antes) return false;
  const resto = (liq.prof||[]).filter(it=> !lqEsAuto(it));
  const iOtro = resto.findIndex(it=> /^OTRO/.test(it.c||''));
  liq.prof = iOtro>=0 ? [...resto.slice(0,iOtro), ...nuevos, ...resto.slice(iOtro)] : [...resto, ...nuevos];
  return true;
}
/* ---------- Jornada de tratamientos (Victoria): se carga sola desde Movimientos (pedido de Fede 26/12/2026) ----------
   Trae los movimientos de Victoria marcados JORNADA del mes anterior al de la liquidación. Solo AGREGA filas: lo que Fede edita
   no se pisa y lo que borra no vuelve (jorIds = movimientos ya traídos). Deja de agregar cuando la liquidación está Lista o Saldada.
   Pagado = lo cobrado en pesos (sin "debe" ni dólares, que Fede carga a mano con la cotización). Salda deuda: sin asistente. */
const LQ_JOR_PERSONA = 'VICTORIA BARBIERI', LQ_JOR_ASIST = 35000;
let lqJor = [], lqJorListo = false;
function lqJorFila(m){
  const pagos = (m.pagos||[]).filter(p=> p.medio!=='debe'), usd = p=> (p.moneda || m.moneda)==='USD', pesos = p=> Number(p.montoOriginal!=null ? p.montoOriginal : p.valor) || 0;
  const salda = /salda deuda/i.test(m.concepto||'') || !!m.saldaDeuda || (m.saldaDeudas||[]).length > 0;
  const avisos = [];
  if(pagos.some(p=> p.cobradoPor==='profesional')) avisos.push('COBRÓ LA PROFESIONAL');
  if(pagos.some(usd)) avisos.push('PAGÓ EN USD');
  if((m.pagos||[]).some(p=> p.medio==='debe')) avisos.push('QUEDÓ DEBIENDO');
  const [, mm, dd] = (m.fechaISO||'--').split('-');
  return {fecha: `${+dd}/${+mm}`, paciente: m.pac||'', tto: m.concepto||'', pagado: pagos.filter(p=> !usd(p)).reduce((s,p)=> s + pesos(p), 0),
    asist: salda ? 0 : LQ_JOR_ASIST, movId: m.id, ...(avisos.length ? {avisos} : {})};
}
function lqSyncJornada(liq){
  if(!lqJorListo || !liq || liq.persona!==LQ_JOR_PERSONA || liq.saldada || liq.lista || !liq.mes || liq.mes < LQ_AUTO_DESDE) return false;
  const per = lqSumMes(liq.mes, -1), ya = new Set(liq.jorIds||[]);
  const nuevos = lqJor.filter(m=> !m.eliminado && !ya.has(m.id) && (m.fechaISO||'').slice(0,7)===per && !esGastoMov(m) && lqPersonaDeIndica(m.prof)===LQ_JOR_PERSONA)
    .sort((a,b)=> (a.fechaISO||'').localeCompare(b.fechaISO||'') || (a.pac||'').localeCompare(b.pac||''));
  liq.anexos = liq.anexos || []; liq.prof = liq.prof || [];
  const ITEM = '% JORNADA DE TRATAMIENTOS (70%) · VER ANEXO';
  let a = liq.anexos.find(x=> x.tipo==='jornada');
  // el anexo siempre tiene su renglón en Pago a profesional
  const falta = a && !liq.prof.some(it=> it.anexo===liq.anexos.indexOf(a));
  if(falta) liq.prof.unshift({c: ITEM, anexo: liq.anexos.indexOf(a), cat:'clases'});
  if(!nuevos.length) return !!falta;
  if(!a){
    a = {tipo:'jornada', titulo:'DETALLE JORNADA DE TRATAMIENTOS', pct:30, filas:[]};
    liq.anexos.push(a);
    liq.prof.unshift({c: ITEM, anexo: liq.anexos.length-1, cat:'clases'});
  }
  a.filas.push(...nuevos.map(lqJorFila));
  liq.jorIds = [...ya, ...nuevos.map(m=> m.id)];
  return true;
}
// Liquidaciones ya guardadas: se lee la última versión antes de agregar, para no pisar cambios de otro usuario
async function lqSyncJornadaGuardadas(){
  if(!lqJorListo) return;
  for(const l of lqTodas.filter(x=> x.persona===LQ_JOR_PERSONA)){
    if((lqEd && lqEd.id===l.id) || !lqSyncJornada(JSON.parse(JSON.stringify(l)))) continue;
    const ref = db.collection('liquidaciones').doc(l.id);
    try{ await db.runTransaction(async tx=>{
      const d = await tx.get(ref); if(!d.exists || d.data().eliminado) return;
      const c = d.data(); if(!lqSyncJornada(c)) return;
      const t = lqTotales(c);
      tx.update(ref, {anexos: c.anexos, prof: c.prof, jorIds: c.jorIds || [], totU: t.totU, totP: t.totP, saldo: t.saldo});
    }); }catch(e){ console.warn('No se pudieron sumar las jornadas a la liquidación', e); }
  }
}
/* ---------- Asistencia de Florencia Torres: sale de la jornada de Victoria del mismo mes (pedido de Fede 31/12/2026) ----------
   Cada tratamiento de Victoria con asistente es una fila en la liquidación de Flor. Si Victoria se queda sin asistente en una fila,
   o la borra, se va de la de Flor. Todo lo que se edita en la de Victoria pasa a la de Flor. Lo que Fede edita a mano en la de
   Flor queda hasta que ese mismo dato se cambie en la de Victoria ("base" = lo último que vino de ahí); lo que borra ahí no vuelve (asiIds). Se actualiza hasta que la de Flor está Saldada, aunque esté Lista. */
const LQ_ASI_PERSONA = 'FLORENCIA TORRES', LQ_ASI_ITEM = 'ASISTENCIA JORNADA DE TRATAMIENTOS · VER ANEXO';
function lqAsiDeVictoria(mes){
  const v = lqTodas.find(l=> l.persona===LQ_JOR_PERSONA && l.mes===mes); if(!v) return null;
  const vistos = {}, out = [];
  (v.anexos||[]).filter(a=> a.tipo==='jornada').forEach(a=> (a.filas||[]).forEach(f=>{
    let id = f.movId || f.rid || `${f.fecha||''}|${f.paciente||''}|${f.tto||''}`;
    vistos[id] = (vistos[id]||0) + 1; if(vistos[id] > 1) id += '#' + vistos[id];
    if(Number(f.asist) > 0 && (f.paciente || f.tto)) out.push({id, d:{fecha: f.fecha||'', paciente: f.paciente||'', tto: f.tto||'', fijo: Number(f.asist)}});
  }));
  return out;
}
function lqSyncAsist(liq){
  if(!liq || liq.persona!==LQ_ASI_PERSONA || liq.saldada || !liq.mes || liq.mes < LQ_AUTO_DESDE) return false;
  const vic = lqAsiDeVictoria(liq.mes); if(!vic) return false;
  liq.anexos = liq.anexos || []; liq.prof = liq.prof || [];
  let cambio = false, a = liq.anexos.find(x=> x.tipo==='asist');
  const ids = new Set(liq.asiIds||[]), hay = new Set(vic.map(x=> x.id));
  // se fueron de la jornada de Victoria (o quedaron sin asistente)
  if(a){ const n = a.filas.length; a.filas = a.filas.filter(f=> !f.jorId || hay.has(f.jorId)); if(a.filas.length!==n) cambio = true; }
  [...ids].forEach(id=>{ if(!hay.has(id)){ ids.delete(id); cambio = true; } });
  vic.forEach(({id, d})=>{
    const f = a && a.filas.find(x=> x.jorId===id);
    if(f){ const b = f.base || {};
      Object.keys(d).forEach(k=>{ if(b[k]===d[k]) return; f[k] = d[k]; cambio = true; });
      f.base = {...d}; return; }
    if(ids.has(id)) return;   // Fede la borró de la liquidación de Flor
    if(!a){ a = {tipo:'asist', titulo:'DETALLE ASISTENCIA JORNADA DE TRATAMIENTOS', fijo: LQ_JOR_ASIST, filas:[]}; liq.anexos.push(a); }
    a.filas.push({...d, jorId: id, base: {...d}}); ids.add(id); cambio = true;
  });
  const ai = a ? liq.anexos.indexOf(a) : -1;
  if(a && a.filas.length && !liq.prof.some(it=> it.anexo===ai)){ liq.prof.unshift({c: LQ_ASI_ITEM, anexo: ai, cat:'otro'}); cambio = true; }
  // sin ninguna asistencia: se saca el anexo y su renglón
  if(a && !a.filas.length && cambio){
    liq.anexos.splice(ai, 1);
    ['ummana','prof'].forEach(l=>{ liq[l] = (liq[l]||[]).filter(it=> it.anexo!==ai); liq[l].forEach(it=>{ if(it.anexo!=null && it.anexo > ai) it.anexo--; }); });
  }
  if(cambio) liq.asiIds = [...ids];
  return cambio;
}
async function lqSyncAsistGuardadas(){
  for(const l of lqTodas.filter(x=> x.persona===LQ_ASI_PERSONA && !x.saldada)){
    if((lqEd && lqEd.id===l.id) || !lqSyncAsist(JSON.parse(JSON.stringify(l)))) continue;
    const ref = db.collection('liquidaciones').doc(l.id);
    try{ await db.runTransaction(async tx=>{
      const d = await tx.get(ref); if(!d.exists || d.data().eliminado) return;
      const c = d.data(); if(!lqSyncAsist(c)) return;
      const t = lqTotales(c);
      tx.update(ref, {anexos: c.anexos, prof: c.prof, ummana: c.ummana || [], asiIds: c.asiIds || [], totU: t.totU, totP: t.totP, saldo: t.saldo});
    }); }catch(e){ console.warn('No se pudo pasar la asistencia a la liquidación de Florencia', e); }
  }
}
// Al guardar la de Victoria: si la de Flor ya está saldada no se toca, y se avisa si no coincide
function lqAsiAvisarSaldada(l){
  if(l.persona!==LQ_JOR_PERSONA || l.mes < LQ_AUTO_DESDE) return;
  const f = lqTodas.find(x=> x.persona===LQ_ASI_PERSONA && x.mes===l.mes); if(!f || !f.saldada) return;
  const c = {...JSON.parse(JSON.stringify(f)), saldada: false};
  if(!lqSyncAsist(c)) return;
  const a = lqTotales(f).totP, b = lqTotales(c).totP;
  if(a!==b) ummAviso(`La liquidación de Florencia Torres ya está saldada y no se modificó: con estos cambios, la asistencia ${b > a ? 'sube' : 'baja'} ${lq$(Math.abs(b-a))}.`);
}
let lqJorUnsub = null;
function lqSuscribirJornada(){
  if(lqJorUnsub) return;
  lqJorUnsub = db.collection('movimientos').where('jornada','==', true).onSnapshot(snap=>{
    lqJor = snap.docs.map(d=> ({id:d.id, ...d.data()})); lqJorListo = true;
    lqSyncJornadaGuardadas();
    if(lqEd && lqSyncJornada(lqEd)) lqRenderEditor();
  }, err=> console.warn('No se pudieron leer las jornadas', err));
}
// Liquidaciones ya guardadas: se actualizan solas cuando hay ventas nuevas
async function lqSyncAutoGuardadas(){
  if(!lqProdListo || !lqCremasListo) return;
  for(const l of lqTodas.filter(x=> !x.saldada && x.persona)){
    if(lqEd && lqEd.id===l.id) continue;   // abierta en el editor: se actualiza ahí
    const c = JSON.parse(JSON.stringify(l));
    if(!lqSyncAuto(c)) continue;
    try{ await db.runTransaction(async tx=>{   // sobre la última versión guardada, para no pisar otros cambios
      const ref = db.collection('liquidaciones').doc(l.id), d = await tx.get(ref); if(!d.exists || d.data().eliminado) return;
      const f = d.data(); if(!lqSyncAuto(f)) return;
      const t = lqTotales(f); tx.update(ref, {prof: f.prof, totU: t.totU, totP: t.totP, saldo: t.saldo});
    }); }
    catch(e){ console.warn('No se pudieron sumar las ventas a la liquidación', e); }
  }
}
function lqAlCambiarVentas(){
  lqSyncAutoGuardadas();
  if(lqEd && lqSyncAuto(lqEd)) lqRenderEditor();
}
// lo llama cremas.js cuando llegan precios y datos de las ventas (indica, costos)
function lqAlCargarCremas(){ lqCremasListo = true; if(lqProdUnsub) lqAlCambiarVentas(); }
async function lqSuscribirProductos(){
  if(lqProdUnsub) return;
  const profs = Object.keys(CONCEPTOS).filter(n=> esProfCremas(n) && LQ_TIPOS_AUTO.includes(tipoProductoCrema(n)));
  if(!profs.length){ setTimeout(lqSuscribirProductos, 1500); return; }   // todavía no llegó la lista de precios
  // precios, costos e "indica" de las ventas de productos
  if(esFedeOPedro()) suscribirCremas();
  else if(!lqCremasListo){
    try{
      const snap = await db.collection('cremas').get();
      snap.docs.forEach(d=>{ if(d.id==='_stock') cremasStock = d.data().productos || {}; else if(d.id==='_pagos') cremasPagos = d.data().lineas || []; else if(d.id==='_pctProf') cremasPctProf = d.data().hist || {}; else if(!d.id.startsWith('_')) cremasExtra[d.id] = d.data(); });
      lqCremasListo = true;
    }catch(e){ console.warn('No se pudieron leer los datos de productos', e); }
  }
  // Firestore acepta hasta 10 valores en "in": se escucha en grupos y se juntan
  const grupos = []; for(let i=0; i<profs.length; i+=10) grupos.push(profs.slice(i, i+10));
  const porGrupo = grupos.map(()=> null);
  const unsubs = grupos.map((g, gi)=> db.collection('movimientos').where('prof','in', g).onSnapshot(snap=>{
    porGrupo[gi] = snap.docs.map(d=> ({id:d.id, ...d.data()}));
    if(porGrupo.some(x=> x==null)) return;
    lqProd = porGrupo.flat(); lqProdListo = true;
    lqAlCambiarVentas();
  }, err=> console.warn('No se pudieron leer las ventas de productos', err)));
  const unsubVip = db.collection('suplementacion').where('pagado','==', true).onSnapshot(snap=>{
    lqSuplVip = snap.docs.filter(d=> !d.id.startsWith('_')).map(d=> ({id:d.id, ...d.data()}));
    if(lqProdListo) lqAlCambiarVentas();
  }, err=> console.warn('No se pudo leer Sup. VIP para las liquidaciones', err));
  lqProdUnsub = ()=>{ unsubs.forEach(u=> u()); unsubVip(); };
}
function lqSuscribir(){
  if(lqUnsub || !puedeVerLiq()) return;
  lqSuscribirProductos(); lqSuscribirJornada();
  lqUnsub = db.collection('liquidaciones').onSnapshot(snap=>{
    lqTodas = snap.docs.filter(d=> !d.id.startsWith('_')).map(d=> ({id:d.id, ...d.data()})).filter(l=> !l.eliminado);
    lqSyncAutoGuardadas(); lqSyncJornadaGuardadas(); lqSyncAsistGuardadas();
    if(lqEd && lqSyncAsist(lqEd)) lqRenderEditor();
    if(vistaActual==='liq' && !lqEd) lqRenderResumen();
    lqHsSincronizar();
    if(typeof estSincronizar==='function') estSincronizar();   // panel de los profesores: solo lee las saldadas
  }, err=>{ document.getElementById('lqLista').innerHTML = `<div class="inf-proximamente">No se pudieron leer las liquidaciones: ${escHtml(err.message)}</div>`; });
}
function lqMostrar(){ lqSuscribir(); lqHsSuscribir(); if(lqEd) lqRenderEditor(); else lqRenderResumen(); }

document.getElementById('lqMesPrev').onclick = ()=>{ lqMes.month--; if(lqMes.month<1){ lqMes.month=12; lqMes.year--; } lqRenderResumen(); };
document.getElementById('lqMesNext').onclick = ()=>{ lqMes.month++; if(lqMes.month>12){ lqMes.month=1; lqMes.year++; } lqRenderResumen(); };

function lqRenderResumen(){
  document.getElementById('lqResumen').classList.remove('col-hidden');
  document.getElementById('lqEditor').classList.add('col-hidden');
  const k = lqKey(lqMes);
  document.getElementById('lqMesLabel').textContent = lqMesLargo(k);
  if(typeof lqHsRender==='function' && lqHsAbierto) lqHsRender();
  const delMes = lqTodas.filter(l=> l.mes===k);
  // tarjetas de resumen del mes
  let cobrar = 0, pagar = 0;
  delMes.forEach(l=>{ const t = lqTotales(l); if(t.saldo >= 0) cobrar += t.saldo; else pagar += -t.saldo; });
  const s = lqSerieSueldos(), a = lqSerieAlq();
  const sk = s.find(x=> x.k===lqMesSueldo(k)), ak = a.find(x=> x.k===lqMesAlq(k));
  const hechas = delMes.length, total = LQ_PERSONAS.length;
  // Recordatorio: los primeros días del mes se hacen las liquidaciones del mes que terminó
  const hoy = new Date(), mesAnt = hoyISO().slice(0,7);
  const pend = LQ_PERSONAS.filter(p=> !lqTodas.some(l=> l.mes===mesAnt && l.persona===p.n)).length;
  document.getElementById('lqAviso').innerHTML = hoy.getDate() <= 10 && pend ? `<b>Primeros días de ${MESES[hoy.getMonth()].toLowerCase()}:</b> toca hacer las liquidaciones de ${MESES[+mesAnt.split('-')[1]-1].toLowerCase()} (sueldos y clases de ${MESES[+lqSumMes(mesAnt,-1).split('-')[1]-1].toLowerCase()}) · faltan ${pend} de ${LQ_PERSONAS.length}${k!==mesAnt ? ` <button type="button" class="btn" id="lqIrMes">Ir a ${MESES[+mesAnt.split('-')[1]-1].toLowerCase()}</button>` : ''}` : '';
  document.getElementById('lqAviso').classList.toggle('col-hidden', !(hoy.getDate() <= 10 && pend));
  const ir = document.getElementById('lqIrMes'); if(ir) ir.onclick = ()=>{ const [y,m] = mesAnt.split('-').map(Number); lqMes = {year:y, month:m}; lqRenderResumen(); };
  document.getElementById('lqKpis').innerHTML = [
    ['Liquidaciones', `${hechas} <small>de ${total}</small>`, hechas >= total ? 'ok' : ''],
    [`Sueldos y clases <small>(${MESES[+lqMesSueldo(k).split('-')[1]-1].toLowerCase()})</small>`, sk ? lq$(sk.per + sk.prof) : '—', ''],
    ['Alquileres', ak ? lq$(ak.v) : '—', ''],
    ['A cobrar a profesionales', lq$(cobrar), 'cob'],
    ['A pagar a profesionales', lq$(pagar), 'pag'],
  ].map(([t,v,c])=> `<div class="lq-kpi ${c}"><div class="t">${t}</div><div class="v">${v}</div></div>`).join('');
  lqGraficos(k);
  // lista por grupo
  const filas = g=> LQ_PERSONAS.filter(p=> p.grupo===g).map(p=>{
    const l = delMes.find(x=> x.persona===p.n);
    if(!l) return `<tr class="lq-vacia" data-nueva="${escHtml(p.n)}"><td><b>${escHtml(p.n)}</b><small>${escHtml(p.area)}</small></td><td><span class="lq-chip">Sin cargar</span></td><td></td><td></td><td></td><td></td><td class="lq-acc"><button class="btn lq-btn-cargar" type="button">Cargar</button></td></tr>`;
    const t = lqTotales(l);
    return `<tr data-abrir="${escHtml(l.id)}"><td><b>${escHtml(p.n)}</b><small>${escHtml(l.area||p.area)}</small></td>
      <td><button type="button" class="lq-chip lq-chip-btn ${l.lista ? 'ok' : 'bor'}" data-estado="${escHtml(l.id)}" title="Tocá para pasar a ${l.lista ? 'Borrador' : 'Lista'}">${l.lista ? 'Lista' : 'Borrador'}</button></td>
      <td class="n">${lq$(t.totU)}</td><td class="n">${lq$(t.totP)}</td>
      <td class="n lq-saldo ${t.saldo>=0 ? 'cob' : 'pag'}"><b>${lq$(Math.abs(t.saldo))}</b><small>${t.saldo>=0 ? 'abona a Ummana' : 'Ummana le abona'}</small></td>
      <td class="c">${lqBtnSaldo(l, t)}</td>
      <td class="lq-acc"><button class="lq-ico" type="button" data-pdf="${escHtml(l.id)}" title="Ver PDF">PDF</button></td></tr>`;
  }).join('');
  const extras = delMes.filter(l=> !lqPersona(l.persona));
  document.getElementById('lqListaTit').textContent = `Liquidaciones de ${MESES[lqMes.month-1].toLowerCase()}`;
  document.getElementById('lqLista').innerHTML = LQ_GRUPOS.map(([g, tit])=> `
    <div class="lq-grupo">${tit}</div>
    <table class="lq-tabla"><colgroup><col><col style="width:110px"><col style="width:140px"><col style="width:140px"><col style="width:170px"><col style="width:80px"><col style="width:90px"></colgroup>
      <thead><tr><th>Profesional</th><th>Estado</th><th>Pago a Ummana</th><th>Pago a profesional</th><th>Total</th><th>Saldado</th><th></th></tr></thead>
      <tbody>${filas(g)}${g==='personal' ? extras.map(l=>{ const t = lqTotales(l); return `<tr data-abrir="${escHtml(l.id)}"><td><b>${escHtml(l.persona)}</b><small>${escHtml(l.area||'')}</small></td><td><span class="lq-chip bor">Borrador</span></td><td class="n">${lq$(t.totU)}</td><td class="n">${lq$(t.totP)}</td><td class="n lq-saldo ${t.saldo>=0?'cob':'pag'}"><b>${lq$(Math.abs(t.saldo))}</b></td><td></td><td></td></tr>`; }).join('') : ''}</tbody>
    </table>`).join('');
}
document.getElementById('lqLista').addEventListener('click', e=>{
  const est = e.target.closest('[data-estado]');
  if(est){ e.stopPropagation(); const l = lqTodas.find(x=> x.id===est.dataset.estado); if(!l) return;
    est.disabled = true;
    db.collection('liquidaciones').doc(l.id).update({lista: !l.lista, actualizadoPor: currentUser.nombre, actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()})
      .catch(err=>{ est.disabled = false; ummAviso('No se pudo cambiar el estado: ' + err.message); });
    return; }
  const sal = e.target.closest('[data-saldada]');
  if(sal){ e.stopPropagation(); e.preventDefault(); const l = lqTodas.find(x=> x.id===sal.dataset.saldada); if(!l) return;
    lqSaldar(l);
    return; }
  const pdf = e.target.closest('[data-pdf]');
  if(pdf){ e.stopPropagation(); const l = lqTodas.find(x=> x.id===pdf.dataset.pdf); if(l) lqVerPDF(l); return; }
  const tr = e.target.closest('tr[data-abrir], tr[data-nueva]'); if(!tr) return;
  if(tr.dataset.abrir){ const l = lqTodas.find(x=> x.id===tr.dataset.abrir); if(l) lqAbrir(JSON.parse(JSON.stringify(l))); }
  else lqAbrir(lqNueva(tr.dataset.nueva, lqKey(lqMes)));
});
document.getElementById('lqNueva').onclick = ()=> lqAbrir(lqNueva('', lqKey(lqMes)));

/* ---------- Gráficos ---------- */
// Sueldos y clases: por período trabajado (= mes anterior a la liquidación), como la planilla de sueldos.
// Qué suma cada gráfico (regla de Fede, 24 y 26/12/2026):
//   Personal   = sueldos (fijos o por horas, con viático) + aguinaldo + vacaciones + bonus clases
//   Profesores = clases y talleres (incluye grupo de estudio)
//   Alquileres = horas de alquiler + horas extras + consultas online de Virna (todo lo que ella paga es alquiler)
// Nada más: ni suplementación, ni % de jornadas o ventas, ni libros, geles, honorarios u "otros"
function lqGrafDe(l, it){
  const c = normBusqueda(String(it.c||'')).toUpperCase().trim(), an = it.anexo!=null ? ((l.anexos||[])[it.anexo] || {}).tipo : null;
  if(an) return an==='horas' ? 'per' : (an==='clases' || an==='taller') ? 'prof' : '';
  if(it.cat==='sueldo' || /^(SUELDO|HORAS SECRETARIA|HORAS MANTENIMIENTO|BONUS)/.test(c) || /\b(AGUINALDO|VACACIONES)\b/.test(c)) return 'per';
  if(/^(CLASES?|TALLER(ES)?|GRUPO DE ESTUDIO)\b/.test(c)) return 'prof';
  return '';
}
const lqEsAlquiler = it=> it.cat==='alq' || /^(HORAS? EXTRAS?|CONSULTAS? ONLINE)\b/i.test(String(it.c||'').trim());   // consulta online (Virna) también es alquiler
const lqMesSueldo = mesLiq=> lqSumMes(mesLiq, -1);
function lqSerieSueldos(){
  const ks = new Set(Object.keys(LQ_HIST_SUELDOS));
  lqTodas.forEach(l=> { const k = lqMesSueldo(l.mes); if(!LQ_HIST_SUELDOS[k]) ks.add(k); });
  return [...ks].sort().map(k=>{
    if(LQ_HIST_SUELDOS[k]) return {k, per: LQ_HIST_SUELDOS[k][0], prof: LQ_HIST_SUELDOS[k][1]};
    let per = 0, prof = 0;
    lqTodas.filter(l=> lqMesSueldo(l.mes)===k).forEach(l=> (l.prof||[]).forEach(it=>{ const g = lqGrafDe(l, it), v = lqItemImporte(l, it); if(g==='per') per += v; else if(g==='prof') prof += v; }));
    return {k, per, prof};
  });
}
// Alquileres: por mes de liquidación (= mes de recibo), como la planilla de alquileres
const lqMesAlq = mesLiq=> mesLiq;
function lqSerieAlq(){
  const m = {...LQ_HIST_ALQ};
  lqTodas.forEach(l=>{ if(LQ_HIST_ALQ[l.mes]) return;
    m[l.mes] = (m[l.mes]||0) + (l.ummana||[]).filter(lqEsAlquiler).reduce((s,it)=> s + lqItemImporte(l, it), 0); });
  return Object.keys(m).sort().map(k=> ({k, v: m[k]}));
}
function lqGraficos(sel){
  const chico = window.innerWidth < 700;
  const barras = (serie, capas, nombres, colores, el, tot, selK = sel)=>{
    const W = chico ? 560 : 640, H = chico ? 300 : 250, L = chico ? 64 : 58, R = 8, T = 14, B = 26, z = chico ? 1.35 : 1;
    const max = escala, paso = 2000000;   // misma escala en los dos gráficos: de 0 a 10M (o más) cada 2M
    const n = serie.length, bw = (W-L-R)/n, y = v=> H-B - v/max*(H-B-T);
    let g = '';
    for(let t = 0; t <= max + 1; t += paso) g += `<line x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}" stroke="#efe7d3"/><text x="${L-6}" y="${y(t)+3}" text-anchor="end" fill="#9c9179" font-size="${9*z}">${t ? '$' + (t/1e6).toLocaleString('es-AR') + 'M' : '$0'}</text>`;
    serie.forEach((d,j)=>{
      const x = L + j*bw + bw*0.18, w = bw*0.64; let acc = 0;
      const on = d.k===selK, total = tot(d);
      capas.forEach((c,ci)=>{ const v = d[c]||0; if(!v) return;
        const tip = `<b>${lqMesLargo(d.k)}</b>${capas.length > 1 ? `<span><i style="background:${colores[ci]}"></i>${nombres[ci]}: <b>${lq$(v)}</b></span><span class="tot">Total: ${lq$(total)}</span>` : `<span>${nombres[ci]}: <b>${lq$(v)}</b></span>`}`;
        g += `<rect class="lq-bar" x="${x}" y="${y(acc+v)}" width="${w}" height="${y(acc)-y(acc+v)}" fill="${colores[ci]}" opacity="${on ? 1 : .55}" data-tip="${escHtml(tip)}"/>`; acc += v; });
      const [yy,mm] = d.k.split('-');
      g += `<text x="${x+w/2}" y="${H-9}" text-anchor="middle" font-size="${9*z}" fill="${on ? '#2b2b2b' : '#9c9179'}" font-weight="${on?700:400}">${ASIS_MES[+mm-1]}${mm==='01' ? ' ' + yy.slice(2) : ''}</text>`;
    });
    const box = document.getElementById(el);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg><div class="lq-tip"></div>`;
  };
  // Escala común: el mayor valor de los dos gráficos, redondeado para arriba a múltiplos de 2M (mínimo 10M)
  const sS = lqSerieSueldos().slice(-12), sA = lqSerieAlq().slice(-12);
  const escala = Math.max(10000000, Math.ceil(Math.max(...sS.map(d=> d.per + d.prof), ...sA.map(d=> d.v), 0) / 2000000) * 2000000);
  barras(sS, ['per','prof'], ['Personal','Profesores'], ['#c0705a','#d9b77c'], 'lqGrafSueldos', d=> d.per + d.prof, lqMesSueldo(sel));
  barras(sA, ['v'], ['Alquileres'], ['#8f9e7a'], 'lqGrafAlq', d=> d.v, lqMesAlq(sel));
}
// Cartelito al pasar el mouse (o tocar) cada bloque de las barras
['lqGrafSueldos','lqGrafAlq'].forEach(id=>{
  const box = document.getElementById(id);
  const mover = e=>{
    const r = e.target.closest('.lq-bar'), tip = box.querySelector('.lq-tip'); if(!tip) return;
    box.querySelectorAll('.lq-bar.hov').forEach(b=> b !== r && b.classList.remove('hov'));
    if(!r){ tip.classList.remove('show'); return; }
    r.classList.add('hov');
    tip.innerHTML = r.dataset.tip; tip.classList.add('show');
    const bx = box.getBoundingClientRect(), x = e.clientX - bx.left, y = e.clientY - bx.top;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(4, Math.min(bx.width - tw - 4, x - tw/2)) + 'px';
    tip.style.top = Math.max(0, y - tip.offsetHeight - 12) + 'px';
  };
  box.addEventListener('mousemove', mover);
  box.addEventListener('click', mover);
  box.addEventListener('mouseleave', ()=>{ const tip = box.querySelector('.lq-tip'); if(tip) tip.classList.remove('show'); box.querySelectorAll('.lq-bar.hov').forEach(b=> b.classList.remove('hov')); });
});

/* ---------- Honorarios Fede ----------
   Ummana se los cobra a Gabriela y a Victoria (PAGO A UMMANA) y se los paga a Fede (PAGO A PROFESIONAL).
   Fila fija en las tres liquidaciones, con un monto por profesional: el último cargado sigue en las próximas,
   y al cambiarlo en una se actualiza en la otra (mismo mes y siguientes, sin tocar las saldadas). No suman como sueldo en el gráfico. */
const LQ_HON_FEDE = 'FEDERICO CAMAROTTI', LQ_HON_INICIAL = 300000;
const LQ_HON = {gaby:{persona:'GABRIELA BASLINI', c:'HONORARIOS GABRIELA'}, victoria:{persona:'VICTORIA BARBIERI', c:'HONORARIOS VICTORIA'}};
// De quién es el honorario de una fila (gaby / victoria), o '' si no es un honorario. Reconoce también las filas cargadas a mano
function lqHonDe(persona, lado, it){
  const c = String(it.c||'');
  if(persona===LQ_HON_FEDE) return lado!=='prof' ? '' : LQ_HON[it.hon] ? it.hon : /^HONORARIOS VICTORIA/.test(c) ? 'victoria' : /^HONORARIOS GAB/.test(c) ? 'gaby' : '';
  if(lado!=='ummana' || !(it.hon || /^HONORARIOS FEDE/.test(c))) return '';
  return Object.keys(LQ_HON).find(k=> LQ_HON[k].persona===persona) || '';
}
const lqHonLado = persona=> persona===LQ_HON_FEDE ? 'prof' : 'ummana';
const lqHonFila = (l, k)=> (l[lqHonLado(l.persona)]||[]).find(it=> lqHonDe(l.persona, lqHonLado(l.persona), it)===k);
const lqHonClaves = persona=> Object.keys(LQ_HON).filter(k=> persona===LQ_HON_FEDE || LQ_HON[k].persona===persona);
// Monto vigente para un mes: el de la liquidación más nueva (de cualquiera de los dos lados) hasta ese mes
function lqHonMonto(k, mes){
  const ms = lqTodas.filter(l=> l.mes <= mes).map(l=>{ const it = lqHonFila(l, k); return {mes: l.mes, v: it ? lqItemImporte(l, it) : 0}; }).filter(x=> x.v > 0);
  return ms.length ? ms.sort((a,b)=> b.mes.localeCompare(a.mes))[0].v : LQ_HON_INICIAL;
}
const lqHonItem = (persona, k, mes)=> ({c: persona===LQ_HON_FEDE ? LQ_HON[k].c : 'HONORARIOS FEDE', imp: lqHonMonto(k, mes), fijo:true, cat:'honorarios', hon:k});
// Después de guardar: pasa el monto a la otra liquidación. antes = la liquidación como estaba guardada (null si es nueva)
async function lqHonPropagar(l, antes){
  const cambios = {}, saldadas = [];
  for(const k of lqHonClaves(l.persona)){
    const it = lqHonFila(l, k); if(!it) continue;
    const v = lqItemImporte(l, it), prev = antes && lqHonFila(antes, k);
    if(prev && lqItemImporte(antes, prev)===v) continue;
    lqTodas.filter(x=> x.id!==l.id && (prev ? x.mes >= l.mes : x.mes===l.mes)).forEach(x=>{
      const o = lqHonFila(x, k); if(!o || lqItemImporte(x, o)===v) return;
      if(x.saldada){ saldadas.push(`${x.persona} (${lqMesLargo(x.mes).toLowerCase()}): ${lq$(lqItemImporte(x, o))}`); return; }
      const c = cambios[x.id] = cambios[x.id] || JSON.parse(JSON.stringify(x)), f = lqHonFila(c, k);
      f.imp = v; delete f.val; delete f.veces; delete f.horas;
    });
  }
  for(const c of Object.values(cambios)){
    const t = lqTotales(c), lado = lqHonLado(c.persona);
    await db.collection('liquidaciones').doc(c.id).update({[lado]: c[lado], totU: t.totU, totP: t.totP, saldo: t.saldo});
  }
  if(saldadas.length) ummAviso('El honorario no se cambió en estas liquidaciones porque ya están saldadas: ' + saldadas.join(' · '));
}

/* ---------- Nueva liquidación ---------- */
function lqNueva(nombre, mes){
  const p = lqPersona(nombre);
  const liq = {persona: nombre, area: p ? p.area : '', mes, periodo: lqPeriodo(p, mes), ummana: [], prof: [], anexos: [], obs: []};
  // Copia la estructura del mes anterior (alquileres, sueldo fijo, etc.) para cargar más rápido
  const ant = nombre && lqTodas.filter(l=> l.persona===nombre && l.mes < mes).sort((a,b)=> b.mes.localeCompare(a.mes))[0];
  if(ant){
    // solo los alquileres fijos por día de la semana (no las horas extra ni los días con fecha, que cambian cada mes)
    liq.ummana = (ant.ummana||[]).filter(it=> it.cat==='alq' && !/EXTRA/.test(it.c||'') && !/\d{1,2}\/\d{1,2}/.test(it.dia||'')).map(it=>{
      // veces = cuántas veces cae ese día de la semana en el mes del alquiler; veces, horas y valor quedan como sugeridos (en gris) hasta confirmarlos
      const v = lqVecesDia(it.dia, liq.periodo);
      return {...it, ...(v ? {veces: v} : {}), ...(it.valManual ? {} : {val: lqValorHora(it.consul, it.horas, liq.periodo)}), sug: {veces:1, horas:1, val:1}};
    });
    liq.prof = (ant.prof||[]).filter(it=> it.fijo && !lqHonDe(nombre, 'prof', it)).map(it=> ({...it}));
    liq._copiado = ant.mes;
  }
  // Mantenimiento: anexo por días con horas, valor hora y viático fijos
  if(p && /MANTEN/.test(p.area) && !liq.anexos.some(a=> a.tipo==='horas')){
    liq.anexos.push(lqMantAnexo(nombre, mes, liq.periodo));
    liq.prof = liq.prof.filter(it=> !/^HORAS /.test(it.c||''));
    liq.prof.unshift({c:'SUELDO MANTENIMIENTO · VER ANEXO', anexo: liq.anexos.length-1, cat:'sueldo'});
  }
  // Secretarias: las horas salen de "Horas secretaría" del período
  if(lqEsSecretaria(nombre) && !liq.anexos.length){
    liq.anexos.push({tipo:'horas', titulo:'DETALLE HORAS SECRETARIA', valor: LQ_VH_SEC, viatico: 0, filas: lqHsFilasDe(nombre, liq.periodo)});
    liq.prof.unshift({c:'HORAS SECRETARIA · VER ANEXO', anexo: 0, cat:'sueldo'});
    if(!liq.prof.some(it=> /BONUS/.test(it.c||''))) liq.prof.push({c:'BONUS CLASES', imp:0});
  }
  if(mes >= LQ_AUTO_DESDE) lqHonClaves(nombre).forEach(k=> liq[lqHonLado(nombre)].push(lqHonItem(nombre, k, mes)));   // honorarios Fede
  lqSyncJornada(liq);   // jornada de tratamientos (Victoria), desde Movimientos
  lqSyncAsist(liq);   // asistencia (Florencia), desde la jornada de Victoria
  lqSyncAuto(liq);   // ventas de libros, geles y suplementos del período
  return liq;
}

// Cuántas veces cae un día de la semana (LUNES, MIERCOLES (PRP)…) en el mes AAAA-MM
function lqVecesDia(dia, mes){
  const d = LQ_DIAS.findIndex(x=> normBusqueda(String(dia||'')).toUpperCase().startsWith(x));
  if(d<0 || !mes) return 0;
  const [y, m] = mes.split('-').map(Number), dow = d + 1;   // LUNES = 1
  let n = 0; for(let i=1; i<=new Date(y, m, 0).getDate(); i++) if(new Date(y, m-1, i).getDay()===dow) n++;
  return n;
}
/* ---------- Editor ---------- */
function lqAbrir(liq){
  liq.ummana = liq.ummana || []; liq.prof = liq.prof || []; liq.anexos = liq.anexos || [];
  lqEd = liq; lqEdOriginal = JSON.stringify(liq);
  if(liq.id && [lqSyncJornada(liq), lqSyncAsist(liq), lqSyncAuto(liq)].some(Boolean)) lqEdOriginal = '';   // hay ventas o jornadas nuevas: queda para guardar
  // Mantenimiento cargado con el formato viejo (horas por fila): pasa al formato por días (se guarda al tocar Guardar)
  const pp = lqPersona(liq.persona);
  if(pp && /MANTEN/.test(pp.area) && !liq.saldada) liq.anexos.forEach((a, ai)=>{
    if(a.tipo!=='horas' || a.porDia) return;
    const hs = a.filas.map(f=> String(f.horas||'').replace(',','.')).filter(Boolean);
    a.porDia = true; a.horasDia = Number(hs[0]) || LQ_MANT.horasDia; a.titulo = 'SUELDO';
    a.filas = a.filas.filter(f=> String(f.dia||'').trim()).map(f=> ({dia: f.dia}));
    liq.prof.forEach(it=>{ if(it.anexo===ai) it.c = 'SUELDO MANTENIMIENTO · VER ANEXO'; });
  });
  lqRenderEditor();
  window.scrollTo(0,0);
}
async function lqCerrarEditor(){
  if(lqEd && JSON.stringify(lqEd) !== lqEdOriginal && !await ummConfirm('Hay cambios sin guardar. ¿Salir igual?', {si:'Salir sin guardar'})) return;
  lqEd = null; lqRenderResumen();
}
const lqOptMeses = sel=>{ const base = lqKey({year: new Date().getFullYear(), month: new Date().getMonth()+1}); const ks = []; for(let i=-14; i<=2; i++) ks.push(lqSumMes(base, i)); if(sel && !ks.includes(sel)) ks.push(sel); return ks.sort().map(k=> `<option value="${k}" ${k===sel?'selected':''}>${lqMesLargo(k)}</option>`).join(''); };

function lqFilaHTML(lado, it, i){
  const ro = it.anexo!=null;
  const imp = lqItemImporte(lqEd, it);
  const auto = ro || Number(it.val) > 0;
  const consul = it.cat==='alq' ? `<select class="lq-consul" data-f="consul" title="Consultorio">${['01','02','03'].map(c=> `<option ${it.consul===c?'selected':''}>${c}</option>`).join('')}</select>` : '';
  return `<div class="lq-fila ${ro ? 'anexo' : ''} ${it.cat==='alq' ? 'alq' : ''}" data-lado="${lado}" data-i="${i}">
    <div class="lq-c">${consul}<input type="text" data-f="${it.cat==='alq' ? 'dia' : 'c'}" value="${escHtml(it.cat==='alq' ? (it.dia||'') : (it.c||''))}" placeholder="${it.cat==='alq' ? 'Día o fecha (ej. MIERCOLES, 21/10, HORA EXTRA 21/10)' : 'Concepto'}" ${it.cat==='alq' ? 'list="lqDiasList"' : ''}>${ro ? '<span class="lq-tag">ANEXO</span>' : ''}${it.fijo ? '<span class="lq-tag fijo" title="Se copia todos los meses">FIJO</span>' : ''}</div>
    <input class="n ${it.sug && it.sug.veces ? 'sug' : ''}" type="text" inputmode="numeric" data-f="veces" value="${it.veces||''}" placeholder="—" ${ro?'disabled':''} title="Cantidad de veces">
    <input class="n ${it.sug && it.sug.horas ? 'sug' : ''}" type="text" inputmode="decimal" data-f="horas" value="${it.horas||''}" placeholder="—" ${ro?'disabled':''} title="Horas">
    <input class="n ${it.sug && it.sug.val ? 'sug' : ''}" type="text" inputmode="numeric" data-f="val" value="${Number(it.val)>0 ? Number(it.val).toLocaleString('es-AR') : ''}" placeholder="—" ${ro?'disabled':''} title="Valor (hora o unidad)">
    <input class="n imp ${auto ? 'auto' : ''} ${it.sug && Object.keys(it.sug).length ? 'sug' : ''}" type="text" inputmode="numeric" data-f="imp" value="${imp ? Number(imp).toLocaleString('es-AR') : ''}" placeholder="0" ${auto ? 'readonly tabindex="-1"' : ''} title="${auto ? 'Se calcula solo' : 'Importe'}">
    <button type="button" class="lq-x" data-quitar title="Quitar">✕</button>
  </div>`;
}
function lqBloqueHTML(lado, tit, items, botones){
  return `<section class="lq-bloque" data-bloque="${lado}">
    <div class="lq-bloque-h"><span>${tit}</span><b id="lqTot_${lado}"></b></div>
    <div class="lq-cab"><span>Concepto</span><span>Veces</span><span>Horas</span><span>Valor</span><span>Importe</span><span></span></div>
    <div class="lq-filas">${items.map((it,i)=> lqFilaHTML(lado, it, i)).join('') || '<div class="lq-vacio">Sin conceptos todavía.</div>'}</div>
    <div class="lq-add">${botones.map(([k,t])=> `<button type="button" class="lq-addb" data-add="${k}" data-lado="${lado}">+ ${t}</button>`).join('')}</div>
  </section>`;
}
function lqAnexoHTML(a, ai){
  const pctIn = (lbl)=> `<label class="lq-pct">${lbl} <input type="text" inputmode="numeric" data-ax="pct" value="${a.pct}">%</label>`;
  const quitar = `<button type="button" class="lq-x" data-ax-quitar title="Quitar anexo">✕</button>`;
  const tot = lqAnexoTotales(a);
  let cuerpo = '';
  if(a.tipo==='clases'){
    const inm = a.filas.filter(f=> f.inmersion && Number(f.valor) > 0).length, inm0 = a.filas.filter(f=> f.inmersion && !Number(f.valor) && Number(f.valorMomoyoga) > 0);
    cuerpo = `${inm ? `<div class="lq-aviso">Hay ${inm} clase${inm>1?'s':''} de Inmersión con valor (marcadas en naranja). La Inmersión se paga aparte: revisalas y ponelas en $0. <button type="button" class="btn" data-ax-inm>Poner Inmersión en $0</button></div>` : ''}
      ${inm0.length ? `<div class="lq-info">${inm0.length} clase${inm0.length>1?'s':''} de Inmersión ${inm0.length>1?'quedaron':'quedó'} en $0 (Momoyoga ${inm0.length>1?'traía':'traía'} ${[...new Set(inm0.map(f=> lq$(f.valorMomoyoga)))].join(', ')}). La Inmersión se carga aparte en Talleres.</div>` : ''}
      <div class="lq-tw"><table class="lq-at"><thead><tr><th>Fecha y hora</th><th>Clase</th><th>Cancelada</th><th>Alumno/a</th><th>Asistida</th><th>Valor</th><th style="width:34px"></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=> `<tr class="${f.cancelada ? 'canc' : ''} ${f.inmersion ? (Number(f.valor) > 0 ? 'inm' : 'inm0') : ''}"><td>${escHtml(f.fecha)}</td><td>${escHtml(f.clase)}</td><td class="c">${f.cancelada ? 'SÍ':'NO'}</td><td>${escHtml(f.alumno)}</td><td class="c">${f.alumno ? (f.asistida ? 'SÍ':'NO') : '-'}</td><td class="c"><input type="text" inputmode="numeric" data-fi="${fi}" data-k="valor" value="${f.alumno ? Number(f.valor||0).toLocaleString('es-AR') : ''}" ${f.alumno ? '' : 'disabled'}></td><td class="c"><button type="button" class="lq-x lq-x-roja" data-fi-quitar="${fi}" title="Sacar esta clase">✕</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="lq-atot"><span>Total clases <b>${lq$(tot.base)}</b></span>${pctIn('Profesional')}<span>Pago profesional <b>${lq$(tot.prof)}</b></span></div>`;
  }
  if(a.tipo==='taller'){
    cuerpo = `<div class="lq-tw"><table class="lq-at"><thead><tr><th>Asistente</th><th>Pago</th><th></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=> `<tr><td><input type="text" data-fi="${fi}" data-k="asistente" value="${escHtml(f.asistente||'')}" placeholder="Nombre"></td><td class="c"><input type="text" inputmode="numeric" data-fi="${fi}" data-k="pago" value="${f.pago ? Number(f.pago).toLocaleString('es-AR') : ''}"></td><td><button type="button" class="lq-x" data-fi-quitar="${fi}">✕</button></td></tr>`).join('')}
      </tbody></table></div><button type="button" class="lq-addb" data-ax-fila>+ Asistente</button>
      <div class="lq-atot"><span>Total taller <b>${lq$(tot.base)}</b></span>${pctIn('Profesional')}<span>Pago profesional <b>${lq$(tot.prof)}</b></span></div>`;
  }
  if(a.tipo==='jornada'){
    cuerpo = `<div class="lq-tw"><table class="lq-at lq-jor"><thead><tr><th>Fecha</th><th>Paciente</th><th>Tratamiento</th><th>Pagado</th><th>Costo</th><th>Extra</th><th>Asist.</th><th>Familia</th><th>${a.pct}% Umm.</th><th>${100-a.pct}% Prof.</th><th></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=>{ const r = lqJornadaFila(f, a.pct); return `<tr>
        <td><input type="text" data-fi="${fi}" data-k="fecha" value="${escHtml(f.fecha||'')}" placeholder="DD/MM" class="c"></td>
        <td><input type="text" data-fi="${fi}" data-k="paciente" value="${escHtml(f.paciente||'')}" placeholder="APELLIDO, NOMBRE">${(f.avisos||[]).map(x=> `<small class="lq-jor-av">${escHtml(x)}</small>`).join('')}</td>
        <td><input type="text" data-fi="${fi}" data-k="tto" value="${escHtml(f.tto||'')}"></td>
        ${['pagado','costo','extra','asist'].map(k=> `<td><input type="text" inputmode="numeric" class="n" data-fi="${fi}" data-k="${k}" value="${f[k] ? Number(f[k]).toLocaleString('es-AR') : ''}" placeholder="0"></td>`).join('')}
        <td class="c"><input type="checkbox" data-fi="${fi}" data-k="familia" ${f.familia?'checked':''}></td>
        <td class="n">${lqJorVacia(f) ? '—' : lq$(r.umm)}</td><td class="n"><b>${lqJorVacia(f) ? '—' : lq$(r.prof)}</b></td>
        <td><button type="button" class="lq-x" data-fi-quitar="${fi}">✕</button></td></tr>`; }).join('')}
      </tbody></table></div><button type="button" class="lq-addb" data-ax-fila>+ Paciente</button>
      <div class="lq-atot"><span>Total ${a.pct}% Ummana <b>${lq$(tot.umm)}</b></span>${pctIn('Ummana')}<span>Pago profesional <b>${lq$(tot.prof)}</b></span></div>`;
  }
  if(a.tipo==='pacientes'){
    cuerpo = `<div class="lq-tw"><table class="lq-at"><thead><tr><th>Paciente</th><th style="width:90px">Día</th><th style="width:130px">Pago px</th><th style="width:110px">${a.pct}% Ummana</th><th style="width:30px"></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=> `<tr>
        <td><input type="text" data-fi="${fi}" data-k="paciente" value="${escHtml(f.paciente||'')}" placeholder="APELLIDO, NOMBRE"></td>
        <td><input type="text" class="c" data-fi="${fi}" data-k="dia" value="${escHtml(f.dia||'')}" placeholder="DD/MM"></td>
        <td class="c"><input type="text" inputmode="numeric" data-fi="${fi}" data-k="pago" value="${f.pago ? Number(f.pago).toLocaleString('es-AR') : ''}"></td>
        <td class="n">${lq$(Math.round((Number(f.pago)||0) * a.pct / 100))}</td>
        <td><button type="button" class="lq-x" data-fi-quitar="${fi}">✕</button></td></tr>`).join('')}
      </tbody></table></div><button type="button" class="lq-addb" data-ax-fila>+ Paciente</button>
      <div class="lq-atot"><span>Total pagos <b>${lq$(tot.base)}</b></span>${pctIn('Ummana')}<span>Pago a Ummana <b>${lq$(tot.prof)}</b></span></div>`;
  }
  if(a.tipo==='asist'){
    cuerpo = `${a.filas.some(f=> f.jorId) ? '<div class="lq-info">Se completa sola con las asistencias de la jornada de Victoria. Lo que cambies allá se cambia acá.</div>' : ''}<div class="lq-tw"><table class="lq-at"><thead><tr><th style="width:80px">Fecha</th><th>Paciente</th><th>Tratamiento</th><th style="width:120px">Fijo asist.</th><th style="width:30px"></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=> `<tr>
        <td><input type="text" class="c" data-fi="${fi}" data-k="fecha" value="${escHtml(f.fecha||'')}" placeholder="DD/MM"></td>
        <td><input type="text" data-fi="${fi}" data-k="paciente" value="${escHtml(f.paciente||'')}" placeholder="APELLIDO, NOMBRE">${(f.avisos||[]).map(x=> `<small class="lq-jor-av">${escHtml(x)}</small>`).join('')}</td>
        <td><input type="text" data-fi="${fi}" data-k="tto" value="${escHtml(f.tto||'')}"></td>
        <td class="c"><input type="text" inputmode="numeric" data-fi="${fi}" data-k="fijo" value="${Number(f.fijo!=null && f.fijo!=='' ? f.fijo : a.fijo).toLocaleString('es-AR')}"></td>
        <td><button type="button" class="lq-x" data-fi-quitar="${fi}">✕</button></td></tr>`).join('')}
      </tbody></table></div><button type="button" class="lq-addb" data-ax-fila>+ Paciente</button>
      <div class="lq-atot"><span>${tot.n} paciente${tot.n===1?'':'s'}</span><span>Pago profesional <b>${lq$(tot.prof)}</b></span></div>`;
  }
  if(a.tipo==='horas' && a.porDia){
    const ni = (k, w)=> `<input type="text" inputmode="numeric" data-ax="${k}" value="${Number(a[k]||0).toLocaleString('es-AR')}" style="width:${w}px">`;
    cuerpo = `<div class="lq-tw"><table class="lq-at"><thead><tr><th style="width:110px">Día</th><th>Horas</th><th>Valor</th><th>Viáticos</th><th>Feriado</th><th>Total</th><th style="width:30px"></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=>{ const r = lqHorasFila(f, a), ok = r.total > 0; return `<tr>
        <td><input type="text" class="c" data-fi="${fi}" data-k="dia" value="${escHtml(f.dia||'')}" placeholder="DD/MM"></td>
        <td class="c">${ok ? String(a.horasDia).replace('.',',') : '—'}</td><td class="c">${ok ? lq$(a.valor) : '—'}</td><td class="c">${ok ? lq$(a.viatico) : '—'}</td><td class="c"><input type="checkbox" data-fi="${fi}" data-k="feriado" ${f.feriado?'checked':''} title="Feriado: la hora vale doble"></td><td class="c"><b>${ok ? lq$(r.total) : '—'}</b></td>
        <td><button type="button" class="lq-x" data-fi-quitar="${fi}">✕</button></td></tr>`; }).join('')}
      </tbody></table></div><button type="button" class="lq-addb" data-ax-fila>+ Día</button>
      <div class="lq-atot"><label class="lq-pct">Horas por día ${ni('horasDia',50)}</label><label class="lq-pct">Valor hora ${ni('valor',80)}</label><label class="lq-pct">Viático por día ${ni('viatico',70)}</label><span>${a.filas.filter(f=> String(f.dia||'').trim()).length} días${a.filas.some(f=> f.feriado) ? ` (${a.filas.filter(f=> f.feriado && String(f.dia||'').trim()).length} feriado, doble)` : ''} · Subtotal <b>${lq$(tot.prof)}</b></span></div>`;
  }
  else if(a.tipo==='horas'){
    const sec = lqEsSecretaria(lqEd.persona);
    cuerpo = `${sec ? `<div class="lq-info">Se completa con lo cargado en <b>Horas secretaría</b> de ${MESES[+lqEd.periodo.split('-')[1]-1].toLowerCase()}. <button type="button" class="btn" data-ax-traer>Traer de nuevo</button></div>` : ''}<div class="lq-tw"><table class="lq-at"><thead><tr><th>Día</th><th>Ingreso</th><th>Egreso</th><th>Horas</th><th>Feriado</th><th>Total</th><th></th></tr></thead><tbody>
      ${a.filas.map((f,fi)=>{ const r = lqHorasFila(f, a); return `<tr>
        <td><input type="text" class="c" data-fi="${fi}" data-k="dia" value="${escHtml(f.dia||'')}" placeholder="DD/MM"></td>
        <td><input type="text" class="c" data-fi="${fi}" data-k="ingreso" value="${escHtml(f.ingreso||'')}" placeholder="13:30"></td>
        <td><input type="text" class="c" data-fi="${fi}" data-k="egreso" value="${escHtml(f.egreso||'')}" placeholder="20:30"></td>
        <td class="c">${String(r.horas).replace('.',',')}</td><td class="c"><input type="checkbox" data-fi="${fi}" data-k="feriado" ${f.feriado?'checked':''} title="Feriado o domingo: hora doble"></td><td class="n">${lq$(r.total)}</td>
        <td><button type="button" class="lq-x" data-fi-quitar="${fi}">✕</button></td></tr>`; }).join('')}
      </tbody></table></div><button type="button" class="lq-addb" data-ax-fila>+ Día</button>
      <div class="lq-atot"><label class="lq-pct">Valor hora <input type="text" inputmode="numeric" data-ax="valor" value="${Number(a.valor||0).toLocaleString('es-AR')}" style="width:80px"></label><label class="lq-pct">Viático por día <input type="text" inputmode="numeric" data-ax="viatico" value="${Number(a.viatico||0).toLocaleString('es-AR')}" style="width:70px"></label><span>Total <b>${String(tot.horas).replace('.',',')} h · ${lq$(tot.prof)}</b></span></div>`;
  }
  return `<section class="lq-anexo" data-ai="${ai}">
    <div class="lq-bloque-h"><span><input type="text" class="lq-axtit" data-ax="titulo" value="${escHtml(a.titulo)}"></span>${quitar}</div>${cuerpo}</section>`;
}
function lqRenderEditor(){
  document.getElementById('lqResumen').classList.add('col-hidden');
  const ed = document.getElementById('lqEditor'); ed.classList.remove('col-hidden');
  const l = lqEd;
  const opts = `<option value="">Elegí…</option>` + LQ_GRUPOS.map(([g,t])=> `<optgroup label="${t}">${LQ_PERSONAS.filter(p=> p.grupo===g).map(p=> `<option ${p.n===l.persona?'selected':''}>${p.n}</option>`).join('')}</optgroup>`).join('');
  ed.innerHTML = `
    <div class="lq-ed-top"><button type="button" class="btn" id="lqVolver">← Liquidaciones</button>
      <div class="lq-ed-tit">${l.id ? 'Liquidación' : 'Nueva liquidación'}${l._copiado ? `<small>Se copiaron los conceptos fijos de ${lqMesLargo(l._copiado).toLowerCase()}: revisá cantidades y horas.</small>` : ''}</div><span></span></div>
    <section class="lq-datos">
      <div><label>Profesional</label><select id="lqPersona">${opts}</select></div>
      <div><label>Área</label><input type="text" id="lqArea" value="${escHtml(l.area||'')}"></div>
      <div><label>Liquidación</label><select id="lqMesSel">${lqOptMeses(l.mes)}</select></div>
      <div><label>Período <span class="opt">(alquiler)</span></label><select id="lqPeriodo">${lqOptMeses(l.periodo)}</select></div>
    </section>
    ${lqBloqueHTML('ummana', 'PAGO A UMMANA', l.ummana, ((lqPersona(l.persona)||{}).bu || LQ_BU_TODOS).map(k=> [k, LQ_BOTONES[k]]))}
    ${lqBloqueHTML('prof', 'PAGO A PROFESIONAL', l.prof, ((lqPersona(l.persona)||{}).bp || LQ_BP_TODOS).map(k=> [k, LQ_BOTONES[k]]))}
    ${l.anexos.length ? `<div class="lq-sep">ANEXO · DETALLE</div>` + l.anexos.map(lqAnexoHTML).join('') : ''}
    <section class="lq-obs"><label>Observaciones <span class="opt">(van en el anexo, una por renglón)</span></label><textarea id="lqObs" rows="2">${escHtml((l.obs||[]).join('\n'))}</textarea></section>
    <div class="lq-pie">
      <div class="lq-pie-tot"><span>Pago a Ummana <b id="lqPU"></b></span><span>Pago a profesional <b id="lqPP"></b></span><span class="lq-res" id="lqRes"></span></div>
      <div class="lq-pie-acc"><label class="lq-lista"><input type="checkbox" id="lqLista" ${l.lista?'checked':''}> Lista</label><span class="lq-pie-btns">${l.id ? '<button type="button" class="btn lq-btn-del" id="lqEliminar">Eliminar</button>' : ''}<button type="button" class="btn" id="lqPDF">Vista previa PDF</button><button type="button" class="btn btn-primary" id="lqGuardar">Guardar</button></span></div>
    </div>
    <input type="file" id="lqArchivo" accept=".csv,.xlsx,.xls" class="col-hidden">
    <datalist id="lqDiasList">${LQ_DIAS.map(d=> `<option value="${d}">`).join('')}</datalist>`;
  lqRecalc();
}
function lqRecalc(){
  if(!lqEd) return;
  const t = lqTotales(lqEd);
  document.querySelectorAll('#lqEditor .lq-fila').forEach(f=>{
    const it = lqEd[f.dataset.lado][+f.dataset.i]; if(!it) return;
    const inp = f.querySelector('[data-f="imp"]'); const auto = it.anexo!=null || Number(it.val) > 0;
    if(auto){ const v = lqItemImporte(lqEd, it); inp.value = v ? v.toLocaleString('es-AR') : ''; }
    inp.readOnly = auto; inp.classList.toggle('auto', auto);
  });
  const $ = id=> document.getElementById(id);
  if(!$('lqPU')) return;
  $('lqTot_ummana').textContent = lq$(t.totU); $('lqTot_prof').textContent = lq$(t.totP);
  $('lqPU').textContent = lq$(t.totU); $('lqPP').textContent = lq$(t.totP);
  const n = lqEd.persona || 'EL PROFESIONAL';
  $('lqRes').innerHTML = t.saldo >= 0 ? `<small>TOTAL</small>${escHtml(n)} abona a Ummana <b>${lq$(t.saldo)}</b>` : `<small>TOTAL</small>Ummana abona a ${escHtml(n)} <b>${lq$(-t.saldo)}</b>`;
  $('lqRes').className = 'lq-res ' + (t.saldo >= 0 ? 'cob' : 'pag');
}

/* --- eventos del editor --- */
const lqEditorEl = document.getElementById('lqEditor');
// Valor sugerido (gris): al escribirlo o confirmarlo con Enter pasa a estar cargado
function lqConfirmarSug(fila, it, f){
  if(!it.sug || !it.sug[f]) return;
  delete it.sug[f];
  const el = fila.querySelector(`[data-f="${f}"]`); if(el) el.classList.remove('sug');
  if(!Object.keys(it.sug).length){ delete it.sug; const imp = fila.querySelector('[data-f="imp"]'); if(imp) imp.classList.remove('sug'); }
}
lqEditorEl.addEventListener('keydown', e=>{
  if(e.key!=='Enter' || !lqEd) return;
  const el = e.target, fila = el.closest && el.closest('.lq-fila');
  if(!fila || !el.dataset.f) return;
  const it = lqEd[fila.dataset.lado][+fila.dataset.i];
  if(it && it.sug && it.sug[el.dataset.f]){ e.preventDefault(); lqConfirmarSug(fila, it, el.dataset.f); }
});
lqEditorEl.addEventListener('input', e=>{
  const el = e.target; if(!lqEd) return;
  if(el.id==='lqArea'){ lqEd.area = el.value; return; }
  if(el.id==='lqObs'){ lqEd.obs = el.value.split('\n').map(s=> s.trim()).filter(Boolean); return; }
  const fila = el.closest('.lq-fila');
  if(fila && el.dataset.f){
    const it = lqEd[fila.dataset.lado][+fila.dataset.i]; const f = el.dataset.f;
    lqConfirmarSug(fila, it, f);
    if(f==='c' || f==='dia') it[f] = el.value;
    else if(f==='horas') it.horas = el.value.replace(/[^\d,.]/g,'');
    else if(f==='veces') it.veces = Number(el.value.replace(/\D/g,'')) || '';
    else { const v = lqNum(el.value); it[f] = v || ''; if(f!=='horas') el.value = v ? v.toLocaleString('es-AR') : ''; }
    if(it.cat==='alq'){
      it.c = `CONSUL ${it.consul||'01'} · ${it.dia||''}`.trim();
      if((f==='horas' || f==='dia') && !it.valManual) it.val = lqValorHora(it.consul, it.horas, lqEd.periodo);
      if(f==='val') it.valManual = true;
      if(f!=='val'){ const vi = fila.querySelector('[data-f="val"]'); vi.value = Number(it.val) ? Number(it.val).toLocaleString('es-AR') : ''; }
    }
    lqRecalc(); return;
  }
  const ax = el.closest('.lq-anexo');
  if(ax){
    const a = lqEd.anexos[+ax.dataset.ai];
    if(el.dataset.ax){ const k = el.dataset.ax; a[k] = k==='titulo' ? el.value : lqNum(el.value); if(k!=='titulo'){ el.value = a[k] ? a[k].toLocaleString('es-AR') : ''; lqActualizarAnexo(+ax.dataset.ai); } lqRecalc(); return; }
    if(el.dataset.fi!=null){
      const fila = a.filas[+el.dataset.fi], k = el.dataset.k;
      if(el.type==='checkbox') fila[k] = el.checked;
      else if(['valor','pago','pagado','costo','extra','asist','fijo'].includes(k)){ const v = lqNum(el.value); fila[k] = v; el.value = v ? v.toLocaleString('es-AR') : (k==='valor' ? '0' : ''); }
      else { fila[k] = el.value; if(k==='dia' && a.porDia) fila.feriado = lqEsFeriado(el.value, lqEd.periodo); }
      lqActualizarAnexo(+ax.dataset.ai, el); lqRecalc();
    }
  }
});
// Re-dibuja un anexo sin perder el foco del campo que se está escribiendo
function lqActualizarAnexo(ai, foco){
  const sec = document.querySelector(`#lqEditor .lq-anexo[data-ai="${ai}"]`); if(!sec) return;
  const sel = foco ? {fi: foco.dataset.fi, k: foco.dataset.k, s: foco.selectionStart} : null;
  if(foco && foco.type==='checkbox') { /* nada */ }
  const tmp = document.createElement('div'); tmp.innerHTML = lqAnexoHTML(lqEd.anexos[ai], ai);
  // solo se reemplazan los totales y celdas calculadas: se re-dibuja todo y se devuelve el foco
  sec.replaceWith(tmp.firstElementChild);
  if(sel){ const el = document.querySelector(`#lqEditor .lq-anexo[data-ai="${ai}"] [data-fi="${sel.fi}"][data-k="${sel.k}"]`); if(el){ el.focus(); try{ el.setSelectionRange(el.value.length, el.value.length); }catch(_){} } }
}
lqEditorEl.addEventListener('change', e=>{
  const el = e.target; if(!lqEd) return;
  if(el.id==='lqPersona'){
    const nombre = el.value, p = lqPersona(nombre);
    const vacia = !lqEd.ummana.length && !lqEd.prof.length && !lqEd.anexos.length;
    if(lqTodas.some(x=> x.persona===nombre && x.mes===lqEd.mes && x.id!==lqEd.id)){ ummAviso(`${nombre} ya tiene liquidación de ${lqMesLargo(lqEd.mes).toLowerCase()}. Abrila desde la lista.`); el.value = lqEd.persona || ''; return; }
    if(vacia){ lqAbrir(lqNueva(nombre, lqEd.mes)); return; }
    lqEd.persona = nombre; if(p){ lqEd.area = p.area; lqEd.periodo = lqPeriodo(p, lqEd.mes); }
    lqRenderEditor(); return;
  }
  if(el.id==='lqMesSel'){ const p = lqPersona(lqEd.persona); lqEd.mes = el.value; lqEd.periodo = lqPeriodo(p, el.value); lqAlqRevalorar(); lqMantRefrescar(); lqJorRefrescar(); lqRenderEditor(); return; }
  if(el.id==='lqPeriodo'){
    lqEd.periodo = el.value;
    // valor hora del alquiler según el período (los cargados a mano no se tocan)
    const cambio = lqAlqRevalorar();
    if(lqMantRefrescar() || cambio) lqRenderEditor(); return; }
  if(el.id==='lqLista'){ lqEd.lista = el.checked; return; }
  if(el.classList.contains('lq-consul')){
    const fila = el.closest('.lq-fila'); const it = lqEd[fila.dataset.lado][+fila.dataset.i];
    it.consul = el.value; it.c = `CONSUL ${it.consul} · ${it.dia||''}`.trim(); if(!it.valManual) it.val = lqValorHora(it.consul, it.horas, lqEd.periodo);
    fila.querySelector('[data-f="val"]').value = Number(it.val).toLocaleString('es-AR'); lqRecalc(); return;
  }
  if(el.id==='lqArchivo' && el.files[0]){ lqImportarMomoyoga(el.files[0]); el.value = ''; }
});
lqEditorEl.addEventListener('click', async e=>{
  const b = e.target.closest('button'); if(!b || !lqEd) return;
  if(b.id==='lqVolver'){ lqCerrarEditor(); return; }
  if(b.id==='lqGuardar'){ lqGuardar(); return; }
  if(b.id==='lqPDF'){ lqVerPDF(lqEd); return; }
  if(b.id==='lqEliminar'){
    if(!await ummConfirm(`¿Eliminar la liquidación de ${lqEd.persona} (${lqMesLargo(lqEd.mes).toLowerCase()})?`, {si:'Eliminar'})) return;
    try{ await db.collection('liquidaciones').doc(lqEd.id).update({eliminado:true, eliminadoPor: currentUser.nombre, eliminadoEn: firebase.firestore.FieldValue.serverTimestamp()}); lqEd = null; lqRenderResumen(); }
    catch(err){ ummAviso('No se pudo eliminar: ' + err.message); }
    return;
  }
  if(b.hasAttribute('data-quitar')){
    const f = b.closest('.lq-fila'); const lado = f.dataset.lado, i = +f.dataset.i, it = lqEd[lado][i];
    if(it.anexo!=null){ if(!await ummConfirm('Este concepto sale de un anexo. ¿Quitar también el anexo?', {si:'Quitar'})) return; lqQuitarAnexo(it.anexo); }
    else lqEd[lado].splice(i,1);
    lqRenderEditor(); return;
  }
  if(b.dataset.add){ lqAgregar(b.dataset.add); return; }
  const ax = b.closest('.lq-anexo');
  if(ax){
    const ai = +ax.dataset.ai, a = lqEd.anexos[ai];
    if(b.hasAttribute('data-ax-quitar')){ if(!await ummConfirm(`¿Quitar el anexo "${a.titulo}" y su concepto?`, {si:'Quitar'})) return; lqQuitarAnexo(ai); lqRenderEditor(); return; }
    if(b.hasAttribute('data-ax-fila')){ a.filas.push(a.tipo==='jornada' ? {asist:35000} : a.tipo==='asist' ? {fijo:a.fijo} : {}); lqActualizarAnexo(ai); lqRecalc(); const ult = document.querySelectorAll(`#lqEditor .lq-anexo[data-ai="${ai}"] tbody tr`); const inp = ult[ult.length-1] && ult[ult.length-1].querySelector('input[type=text]'); if(inp) inp.focus(); return; }
    if(b.dataset.fiQuitar!=null){ a.filas.splice(+b.dataset.fiQuitar, 1); lqActualizarAnexo(ai); lqRecalc(); return; }
    if(b.hasAttribute('data-ax-traer')){ a.filas = lqHsFilasDe(lqEd.persona, lqEd.periodo); lqActualizarAnexo(ai); lqRecalc(); return; }
    if(b.hasAttribute('data-ax-inm')){ a.filas.forEach(f=>{ if(f.inmersion) f.valor = 0; }); lqActualizarAnexo(ai); lqRecalc(); return; }
  }
});
// Victoria, liquidación nueva: al cambiar el mes se sacan las jornadas traídas y se ponen las del mes que corresponde
function lqJorRefrescar(){
  if(!lqEd.id && lqEd.persona===LQ_ASI_PERSONA){ lqEd.anexos.forEach(a=>{ if(a.tipo==='asist') a.filas = a.filas.filter(f=> !f.jorId); }); lqEd.asiIds = []; lqSyncAsist(lqEd); return; }
  if(lqEd.id || lqEd.persona!==LQ_JOR_PERSONA) return;
  lqEd.anexos.forEach(a=>{ if(a.tipo==='jornada') a.filas = a.filas.filter(f=> !f.movId); });
  lqEd.jorIds = []; lqSyncJornada(lqEd);
}
// Mantenimiento, liquidación nueva: al cambiar el mes se vuelven a poner los martes, jueves y sábados de ese período
// Valor hora de los alquileres según el período de la liquidación (los cargados a mano no se tocan)
function lqAlqRevalorar(){
  let cambio = false;
  (lqEd.ummana||[]).forEach(it=>{ if(it.cat==='alq' && !it.valManual){ const v = lqValorHora(it.consul, it.horas, lqEd.periodo); if(v!==it.val){ it.val = v; cambio = true; } } });
  return cambio;
}
function lqMantRefrescar(){
  const p = lqPersona(lqEd.persona), a = lqEd.anexos.find(x=> x.tipo==='horas' && x.porDia);
  if(lqEd.id || !a || !p || !/MANTEN/.test(p.area)) return false;
  a.filas = lqMantFilas(lqEd.periodo); return true;
}
function lqQuitarAnexo(ai){
  lqEd.anexos.splice(ai,1);
  ['ummana','prof'].forEach(lado=>{
    lqEd[lado] = lqEd[lado].filter(it=> it.anexo!==ai);
    lqEd[lado].forEach(it=>{ if(it.anexo!=null && it.anexo > ai) it.anexo--; });
  });
}
function lqAgregar(tipo){
  const l = lqEd;
  const nuevoAnexo = (a, concepto)=>{ l.anexos.push(a); l.prof.push({c: concepto, anexo: l.anexos.length-1, cat: a.tipo==='horas' ? 'sueldo' : a.tipo==='asist' ? 'otro' : 'clases'}); lqRenderEditor(); };
  if(tipo==='alq')     l.ummana.push({cat:'alq', consul:'01', dia:'', veces:'', horas:'', val:lqVH(l.periodo).corto, c:'CONSUL 01'});
  if(tipo==='extra')   l.ummana.push({cat:'alq', consul:'01', dia:'HORA EXTRA ', veces:'', horas:1, val:lqVH(l.periodo).corto, c:'CONSUL 01 · HORA EXTRA'});
  if(tipo==='insumos') l.ummana.push({c:'INSUMOS SUEROTERAPIA ', imp:''});
  if(tipo==='harmony') l.ummana.push({c:'LIQUIDACION HARMONY 26%', imp:''});
  if(tipo==='honorarios' || tipo==='honGaby' || tipo==='honVictoria'){
    const k = tipo==='honGaby' ? 'gaby' : tipo==='honVictoria' ? 'victoria' : lqHonClaves(l.persona)[0];
    if(k && lqHonFila(l, k)){ ummAviso('Ese honorario ya está cargado en esta liquidación.'); return; }
    l[tipo==='honorarios' ? 'ummana' : 'prof'].push(k ? lqHonItem(l.persona, k, l.mes) : {c:'HONORARIOS FEDE', imp:''});
  }
  if(tipo==='gelesCosto') l.ummana.push({c:'VENTA GELES COSTO', imp:''});
  if(tipo==='gelesPct') l.ummana.push({c:'VENTA GELES % GABY', imp:''});
  if(tipo==='ctaCte') l.ummana.push({c:'CTA CTE ', imp:''});
  if(tipo==='consultaOnline') l.ummana.push({c:'CONSULTA ONLINE', imp:''});
  if(tipo==='supl')   l.prof.push({c:'% SUPLEMENTACION', imp:''});
  if(tipo==='pctSuero') l.prof.push({c:'% SUEROTERAPIA', imp:''});
  if(tipo==='gelesCostoP') l.prof.push({c:'VENTA GELES COSTO', imp:''});
  if(tipo==='gelesPctP') l.prof.push({c:'% VENTA GELES', imp:''});
  if(tipo==='resPat') l.prof.push({c:'RESIDUOS PATOLOGICOS ', imp:''});
  if(tipo==='bonus')  l.prof.push({c:'BONUS CLASES', imp:0});
  if(tipo==='sueldo') l.prof.push({c:'SUELDO', imp:'', fijo:true, cat:'sueldo'});
  if(tipo==='sueldoAdm') l.prof.push({c:'SUELDO ADMINISTRACION', imp:'', fijo:true, cat:'sueldo'});
  if(tipo==='supPx')  l.prof.push({c:'PX SUPLEMENTACION', veces:'', val:15000});
  if(tipo==='orientacion') l.prof.push({c:'PACIENTES ORIENTACION', veces:'', val:25000});
  if(tipo==='otroU')   l.ummana.push({c:'', imp:''});
  if(tipo==='otroP')   l.prof.push({c:'', imp:''});
  if(tipo==='clases'){ document.getElementById('lqArchivo').click(); return; }
  if(tipo==='taller')  return nuevoAnexo({tipo:'taller', titulo:'DETALLE TALLER', pct:(lqPersona(l.persona)||{}).tallerPct || 60, filas:[{}]}, 'TALLER · VER ANEXO');
  if(tipo==='grupo')   return nuevoAnexo({tipo:'taller', titulo:'DETALLE GRUPO DE ESTUDIO', pct:60, filas:[{}]}, 'GRUPO DE ESTUDIO · VER ANEXO');
  if(tipo==='jornada') return nuevoAnexo({tipo:'jornada', titulo:'DETALLE JORNADA DE TRATAMIENTOS', pct:30, filas:[]}, '% JORNADA DE TRATAMIENTOS (70%) · VER ANEXO');
  if(tipo==='pctPx'){ l.anexos.push({tipo:'pacientes', titulo:'DETALLE PACIENTES', pct:40, filas:[{}]}); l.ummana.push({c:'UMMANA PACIENTES · VER ANEXO', anexo: l.anexos.length-1, cat:'otro'}); lqRenderEditor(); return; }
  if(tipo==='asist')   return nuevoAnexo({tipo:'asist', titulo:'DETALLE ASISTENCIA JORNADA DE TRATAMIENTOS', fijo:35000, filas:[{}]}, 'ASISTENCIA JORNADA DE TRATAMIENTOS · VER ANEXO');
  if(tipo==='horas' && lqPersona(l.persona) && /MANTEN/.test(lqPersona(l.persona).area)) return nuevoAnexo(lqMantAnexo(l.persona, l.mes, l.periodo), 'SUELDO MANTENIMIENTO · VER ANEXO');
  if(tipo==='horas'){ const p = lqPersona(l.persona); const mant = p && /MANTEN/.test(p.area);
    return nuevoAnexo({tipo:'horas', titulo:'DETALLE HORAS ' + (p ? p.area : 'TRABAJADAS'), valor: mant ? 7370 : 8800, viatico: mant ? 1300 : 0, filas:[{}]}, `HORAS ${p ? p.area : ''} · VER ANEXO`.replace('  ',' ')); }
  lqRenderEditor();
  const filas = document.querySelectorAll(`#lqEditor [data-bloque="${LQ_BP_TODOS.includes(tipo) ? 'prof' : 'ummana'}"] .lq-fila`);
  const ult = filas[filas.length-1]; if(ult){ const i = ult.querySelector('input[type=text]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

/* ---------- Importar clases de Momoyoga (CSV o Excel exportado) ---------- */
async function lqImportarMomoyoga(file){
  try{
    let filas;
    if(/\.csv$/i.test(file.name)){
      const txt = await file.text();
      filas = Papa.parse(txt, {header:false, skipEmptyLines:true}).data;
    } else {
      const wb = XLSX.read(await file.arrayBuffer(), {type:'array'});
      filas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, raw:false, defval:''});
    }
    const norm = s=> normBusqueda(String(s||'')).replace(/[^a-z/ ]/g,'').trim();
    const hi = filas.findIndex(r=> r.some(c=> /^(fecha|date)$/.test(norm(c))));
    if(hi < 0) throw new Error('No encontré la columna FECHA en el archivo.');
    const H = filas[hi].map(norm);
    const col = (...ns)=> H.findIndex(h=> ns.some(n=> h===n || h.startsWith(n)));
    const c = {fecha: col('fecha','date'), clase: col('clase','class'), canc: col('cancelada','cancelled','canceled'), alumno: col('alumno','student','yogi','participante'), asis: col('asistida','attended','checked'), op: col('op precio','price option','opcion','pricing'), valor: col('precio','valor','price','value','amount')};
    if(c.valor < 0 || c.alumno < 0) throw new Error('No encontré las columnas ALUMNO/A y VALOR.');
    const si = v=> /^(si|sí|yes|true|1)$/i.test(String(v||'').trim());
    const out = filas.slice(hi+1).filter(r=> r[c.fecha]).map(r=>{
      const op = c.op >= 0 ? String(r[c.op]||'') : '';
      // Momoyoga exporta "2026-11-27 18:30:00": se muestra como 27/11/2026 18:30
      let fecha = String(r[c.fecha]).trim(); const fm = fecha.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}:\d{2})/); if(fm) fecha = `${fm[3]}/${fm[2]}/${fm[1]} ${fm[4]}`;
      const inm = /inmersi/i.test(op), valorMomo = lqNum(r[c.valor]);
      // La Inmersión se liquida aparte (taller): en las clases va en $0
      return {fecha, valorMomoyoga: valorMomo, clase: mayus(String(r[c.clase]||'').trim()), cancelada: si(r[c.canc]), alumno: mayus(String(r[c.alumno]||'').trim()) + (inm ? ' (INMERSION)' : ''), asistida: si(r[c.asis]), valor: inm ? 0 : valorMomo, inmersion: inm};
    }).filter(f=> !/^total/i.test(f.fecha));
    if(!out.length) throw new Error('El archivo no tiene clases.');
    lqEd.anexos.push({tipo:'clases', titulo:'DETALLE CLASES DEL MES', pct:60, filas: out, archivo: file.name});
    lqEd.prof.push({c:'CLASES DEL MES · VER ANEXO', anexo: lqEd.anexos.length-1, cat:'clases'});
    lqAgregarInmersion(out);
    lqRenderEditor();
  }catch(err){ ummAviso('No se pudo leer el archivo de Momoyoga: ' + err.message); }
}

// Los alumnos que pagaron Inmersión (sin repetir) pasan al anexo del taller de Inmersión, con el pago vacío para cargarlo a mano
function lqAgregarInmersion(filas){
  const nombres = [...new Set(filas.filter(f=> f.inmersion).map(f=> f.alumno.replace(/ \(INMERSION\)$/,'').trim()).filter(Boolean))];
  if(!nombres.length) return;
  // Solo quienes dan el taller de Inmersión (Pedro y Eugenia Ferreti) lo cobran; en los demás la Inmersión solo queda en $0
  if(!(lqPersona(lqEd.persona)||{}).tallerPct) return;
  let ai = lqEd.anexos.findIndex(a=> a.tipo==='taller' && /INMERSI/i.test(a.titulo||''));
  if(ai < 0){
    lqEd.anexos.push({tipo:'taller', titulo:'DETALLE TALLER INMERSION', pct:(lqPersona(lqEd.persona)||{}).tallerPct || 40, filas:[]});
    ai = lqEd.anexos.length - 1;
    lqEd.prof.push({c:'TALLER INMERSION · VER ANEXO', anexo: ai, cat:'clases'});
  }
  const a = lqEd.anexos[ai];
  a.filas = a.filas.filter(f=> f.asistente || f.pago);
  nombres.forEach(n=>{ if(!a.filas.some(f=> mayus(f.asistente||'')===n)) a.filas.push({asistente: n, pago: ''}); });
}

/* ---------- Guardar ---------- */
async function lqGuardar(){
  const l = lqEd;
  if(!l.persona){ ummAviso('Elegí el profesional.'); return; }
  const id = l.id || lqDocId(l.mes, l.persona);
  if(l.id && (lqTodas.find(x=> x.id===id) || {}).saldada){ ummAviso('Esta liquidación está saldada: ya no se modifica. Si de verdad hay que cambiarla, primero quitale el tilde de saldada.'); return; }
  if(!l.id && lqTodas.some(x=> x.id===id)){ ummAviso(`${l.persona} ya tiene liquidación de ${lqMesLargo(l.mes).toLowerCase()}.`); return; }
  // cada fila de jornada lleva un identificador fijo, para que la de Flor la siga aunque se edite
  if(l.persona===LQ_JOR_PERSONA) l.anexos.filter(a=> a.tipo==='jornada').forEach(a=> a.filas.forEach(f=>{ if(!f.movId && !f.rid) f.rid = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2,8); }));
  const t = lqTotales(l);
  const datos = JSON.parse(JSON.stringify({...l, id: undefined, _copiado: undefined}));
  datos.persona = mayus(l.persona); datos.area = mayus(l.area||'');
  datos.totU = t.totU; datos.totP = t.totP; datos.saldo = t.saldo;
  // "Saldada" se maneja desde la lista: se respeta lo que tenga guardado ahora
  delete datos.saldada; delete datos.saldadaPor; delete datos.saldadaEn; delete datos.pagoSaldado; delete datos.pagosSaldo;
  const viva = lqTodas.find(x=> x.id===id), antesGuardado = viva ? JSON.parse(JSON.stringify(viva)) : null;
  if(viva && viva.saldada){ datos.saldada = true; if(viva.saldadaPor) datos.saldadaPor = viva.saldadaPor; if(viva.saldadaEn) datos.saldadaEn = viva.saldadaEn; if(viva.pagoSaldado) datos.pagoSaldado = viva.pagoSaldado; }
  if(viva && viva.pagosSaldo) datos.pagosSaldo = viva.pagosSaldo;
  datos.actualizadoPor = currentUser.nombre; datos.actualizadoEn = firebase.firestore.FieldValue.serverTimestamp();
  const btn = document.getElementById('lqGuardar'); btn.disabled = true;
  try{
    await db.collection('liquidaciones').doc(id).set(datos);
    l.id = id; delete l._copiado; lqEdOriginal = JSON.stringify(l);
    btn.textContent = 'Guardado ✓'; setTimeout(()=>{ const b = document.getElementById('lqGuardar'); if(b) b.textContent = 'Guardar'; }, 1600);
    lqAsiAvisarSaldada(datos);
    try{ await lqHonPropagar(JSON.parse(JSON.stringify(l)), antesGuardado); }
    catch(err){ ummAviso('La liquidación se guardó, pero no se pudo pasar el honorario a la otra: ' + err.message); }
  }catch(err){ ummAviso('No se pudo guardar: ' + err.message); }
  btn.disabled = false;
}

/* ---------- PDF ---------- */
async function lqVerPDF(liq){
  try{ const doc = await pdfLiquidacion(liq); mostrarPreviewPDF(doc, `Liquidacion-${liq.persona.replace(/[^A-Z0-9Ñ]+/gi,'-')}-${liq.mes}.pdf`.replace(/-+/g,'-')); }
  catch(err){ ummAviso('No se pudo generar el PDF: ' + err.message); }
}
async function pdfLiquidacion(liq){
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({unit:'pt', format:'a4'});
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 42;
  const T = s=> limpiarTextoPDF(s), F = await ummCargarFuente(doc);
  const SUAVE = [247,247,242];
  const logo = await ummImg('images/logo-hoja.png');
  const LH = 100, LW = logo ? LH * logo.w / logo.h : 80;
  const soloLogo = ()=>{ if(logo) doc.addImage(logo.url,'PNG', M, 40, LW, LH); return 40 + LH + 26; };
  const cabecera = ()=>{
    soloLogo();
    const datos = [['PROFESIONAL', liq.persona, true], ['ÁREA', liq.area || '-'], ['LIQUIDACIÓN', lqMesTxt(liq.mes)], ['PERÍODO', lqMesTxt(liq.periodo || liq.mes)]];
    const cx = M + LW + 24, cw = W - M - cx, rh = 22, hh = 26, ch = hh + rh * datos.length, cy = 40 + Math.max(0,(LH - ch)/2);
    doc.setFillColor(...UMM_VERDE); doc.roundedRect(cx, cy, cw, hh, 6, 6, 'F'); doc.rect(cx, cy + hh - 6, cw, 6, 'F');
    doc.setDrawColor(...UMM_VERDE); doc.setLineWidth(1.2); doc.roundedRect(cx, cy, cw, ch, 6, 6, 'S');
    doc.setTextColor(255,255,255); doc.setFont(F,'bold'); doc.setFontSize(10); doc.setCharSpace(2); doc.text('LIQUIDACIÓN', cx + 12, cy + hh/2 + 3.5); doc.setCharSpace(0);
    datos.forEach(([k,v,neg],i)=>{
      const y = cy + hh + rh*i;
      if(i){ doc.setDrawColor(236,235,227); doc.setLineWidth(0.6); doc.line(cx+1, y, cx+cw-1, y); }
      doc.setFont(F,'bold'); doc.setFontSize(7.5); doc.setTextColor(...UMM_VERDE); doc.text(T(k), cx + 12, y + rh/2 + 2.7);
      doc.setFont(F, neg ? 'bold':'normal'); doc.setFontSize(neg ? 10 : 9.5); doc.setTextColor(...UMM_TXT); doc.text(T(v), cx + 92, y + rh/2 + 3.5);
    });
    return Math.max(40 + LH, cy + ch) + 22;
  };
  const etiqueta = (txt, y, sub)=>{
    doc.setFont(F,'bold'); doc.setFontSize(8); doc.setTextColor(...UMM_VERDE_OSC); doc.setCharSpace(1.2); doc.text(T(txt), M, y); doc.setCharSpace(0);
    if(sub){ const x = M + doc.getTextWidth(T(txt)) + 1.2*T(txt).length + 6; doc.setFont(F, ummFuente && ummFuente.italic ? 'italic' : 'normal'); doc.setFontSize(7.5); doc.text(T(sub), x, y); }
    return y + 6;
  };
  const tabla = (y, head, body, columnStyles, o={})=>{
    doc.autoTable({
      startY: y, margin:{left:M, right:M, bottom:70, top:50},
      head:[head.map(T)], body: body.map(f=> f.map(T)), theme:'plain',
      styles:{font:F, fontSize: o.fs || 9, textColor:UMM_TXT, cellPadding:{top: o.pad || 6, bottom: o.pad || 6, left:6, right:6}, valign:'middle'},
      headStyles:{fillColor:UMM_VERDE, textColor:255, fontStyle:'bold', fontSize: (o.fs || 9) - 1},
      alternateRowStyles:{fillColor:SUAVE}, columnStyles,
      didParseCell: c=>{ const cs = columnStyles[c.column.index]; if(c.section==='head') c.cell.styles.halign = o.headCentro ? 'center' : (cs && cs.halign) || 'left'; if(c.section==='body' && o.marcar) o.marcar(c); },
    });
    return doc.lastAutoTable.finalY;
  };
  const totalesDer = (y, filas)=>{
    const tx = W - M - 260;
    filas.forEach(([l,v,b])=>{
      if(b){ y -= 2; doc.setDrawColor(...UMM_VERDE); doc.setLineWidth(1.4); doc.line(tx, y, W-M, y); y += 13; }
      doc.setFont(F, b ? 'bold':'normal'); doc.setFontSize(b ? 10 : 9); doc.setTextColor(...UMM_TXT);
      doc.text(T(l), tx + 6, y); doc.text(T(v), W - M - 6, y, {align:'right'}); y += b ? 16 : 14;
    });
    return y;
  };
  /* hoja 1 */
  let y = cabecera();
  const bloque = (titulo, items, lblTot)=>{
    if(!items.length) return 0;   // bloque vacío: no sale ni el título
    y = etiqueta(titulo, y);
    const imps = items.map(it=> lqItemImporte(liq, it));
    const conCant = items.some(it=> lqCantTxt(it) || Number(it.val) > 0);
    if(conCant) y = tabla(y, ['Concepto','Cant.','Valor','Importe'], items.map((it,i)=> [it.c, lqCantTxt(it), Number(it.val) > 0 ? lq$(it.val) : '', lq$(imps[i])]), {0:{cellWidth:'auto'}, 1:{halign:'center', cellWidth:78}, 2:{halign:'right', cellWidth:70}, 3:{halign:'right', cellWidth:82}});
    else y = tabla(y, ['Concepto','Importe'], items.map((it,i)=> [it.c, lq$(imps[i])]), {0:{cellWidth:'auto'}, 1:{halign:'right', cellWidth:82}});
    y += 16;
    const tot = imps.reduce((a,b)=> a+b, 0);
    y = totalesDer(y, [[lblTot, lq$(tot), true]]) + 8;
    return tot;
  };
  // conceptos de anexo: "· VER ANEXO" con el % aplicado
  const conDetalle = items=> items.map(it=>{
    if(it.anexo==null || !liq.anexos[it.anexo]) return it;
    const a = liq.anexos[it.anexo], t = lqAnexoTotales(a);
    let c = it.c;
    if(a.tipo==='clases' || a.tipo==='taller' || a.tipo==='pacientes') c = c.replace(/ · VER ANEXO$/,'') + ` · ${a.pct}% DE ${lq$(t.base)} · VER ANEXO`;
    if(a.tipo==='horas') return {...it, c: c, horas: String(t.horas).replace('.',','), val: 0};
    return {...it, c};
  });
  const totU = bloque('PAGO A UMMANA', conDetalle(liq.ummana||[]), 'Total pago a Ummana');
  const totP = bloque('PAGO A PROFESIONAL', conDetalle(liq.prof||[]), 'Total pago a profesional');
  if(y + 70 > H - 80){ doc.addPage(); y = 60; }
  const saldo = totU - totP; y += 4;
  const bh = 46;
  doc.setFillColor(...SUAVE); doc.rect(M, y, W - 2*M, bh, 'F'); doc.setFillColor(...UMM_VERDE); doc.rect(M, y, 4, bh, 'F');
  doc.setFont(F,'bold'); doc.setFontSize(7.5); doc.setTextColor(...UMM_VERDE_OSC); doc.setCharSpace(1); doc.text('TOTAL', M + 16, y + 17); doc.setCharSpace(0);
  doc.setFontSize(11); doc.setTextColor(...UMM_TXT);
  doc.text(T(saldo >= 0 ? `${liq.persona} ABONA A UMMANA` : `UMMANA ABONA A ${liq.persona}`), M + 16, y + 33);
  doc.setFontSize(16); doc.text(lq$(Math.abs(saldo)), W - M - 14, y + 30, {align:'right'});
  /* hoja 2: anexo */
  if((liq.anexos||[]).length){
    doc.addPage(); y = soloLogo();
    liq.anexos.forEach((a, i)=>{
      const t = lqAnexoTotales(a);
      let head, body, cs, fs = 8.5, pad = 5, marcar = null, totales = [];
      if(a.tipo==='clases'){
        head = ['Fecha y hora','Clase','Cancelada','Alumno/a','Asistida','Valor'];
        body = a.filas.map(f=> [f.fecha, f.clase, f.cancelada ? 'SÍ':'NO', f.alumno || '-', f.alumno ? (f.asistida ? 'SÍ':'NO') : '-', f.alumno ? lq$(f.valor) : '-']);
        cs = {0:{cellWidth:80}, 1:{cellWidth:138}, 2:{halign:'center',cellWidth:50}, 3:{cellWidth:'auto'}, 4:{halign:'center',cellWidth:44}, 5:{halign:'right',cellWidth:52}};
        fs = 7.2; pad = 3.6;
        marcar = c=>{ const f = a.filas[c.row.index]; if(f && f.cancelada){ c.cell.styles.textColor = UMM_VERDE_OSC; c.cell.styles.fontStyle = 'italic'; } if(c.column.index===5) c.cell.styles.fontStyle = 'bold'; };
        totales = [['Total clases', lq$(t.base)], [`${a.pct}% profesional`, lq$(t.prof), true]];
      }
      if(a.tipo==='taller'){
        head = ['Asistente','Pago']; body = a.filas.filter(f=> f.asistente || f.pago).map(f=> [f.asistente||'', lq$(f.pago||0)]);
        cs = {0:{cellWidth:'auto'}, 1:{halign:'right', cellWidth:90}};
        totales = [['Total taller', lq$(t.base)], [`${a.pct}% profesional`, lq$(t.prof), true]];
      }
      if(a.tipo==='jornada'){
        head = ['Fecha','Paciente','Tratamiento','Pagado','Costo','Extra','Asist.',`${a.pct}% Umm.`,`${100-a.pct}% Prof.`];
        const g = v=> Number(v) ? lq$(v) : '-';
        body = a.filas.filter(f=> !lqJorVacia(f)).map(f=>{ const r = lqJornadaFila(f, a.pct); return [f.fecha||'', f.paciente||'', f.tto||'', lq$(f.pagado||0), g(f.costo), g(f.extra), g(f.asist), lq$(r.umm), lq$(r.prof)]; });
        cs = {0:{cellWidth:32}, 1:{cellWidth:78}, 2:{cellWidth:'auto'}, 3:{halign:'right',cellWidth:50}, 4:{halign:'right',cellWidth:44}, 5:{halign:'right',cellWidth:40}, 6:{halign:'right',cellWidth:40}, 7:{halign:'right',cellWidth:48}, 8:{halign:'right',cellWidth:52}};
        fs = 7.3; marcar = c=>{ if(c.column.index===8) c.cell.styles.fontStyle = 'bold'; };
        totales = [[`Total ${a.pct}% Ummana`, lq$(t.umm)], [`Total ${100-a.pct}% profesional`, lq$(t.prof), true]];
      }
      if(a.tipo==='pacientes'){
        head = ['Paciente','Día','Pago px',`${a.pct}% Ummana`];
        body = a.filas.filter(f=> f.paciente || f.pago).map(f=> [f.paciente||'', f.dia||'', lq$(f.pago||0), lq$(Math.round((Number(f.pago)||0) * a.pct / 100))]);
        cs = {0:{cellWidth:'auto'}, 1:{halign:'center', cellWidth:60}, 2:{halign:'right', cellWidth:90}, 3:{halign:'right', cellWidth:90}};
        marcar = c=>{ if(c.column.index===3) c.cell.styles.fontStyle = 'bold'; };
        totales = [['Total pagos', lq$(t.base)], [`${a.pct}% Ummana`, lq$(t.prof), true]];
      }
      if(a.tipo==='asist'){
        head = ['Fecha','Paciente','Tratamiento','Fijo asist.'];
        body = a.filas.filter(f=> f.paciente || f.tto).map(f=> [f.fecha||'', f.paciente||'', f.tto||'', lq$(f.fijo!=null && f.fijo!=='' ? f.fijo : a.fijo)]);
        cs = {0:{cellWidth:44, halign:'center'}, 1:{cellWidth:130}, 2:{cellWidth:'auto'}, 3:{halign:'right', cellWidth:80}};
        totales = [['Pacientes', String(t.n)], ['Total asistencia', lq$(t.prof), true]];
      }
      if(a.tipo==='horas' && a.porDia){
        const conFer = a.filas.some(f=> f.feriado);
        head = ['Día','Horas','Valor','Viáticos', ...(conFer ? ['Feriado'] : []), 'Total'];
        body = a.filas.filter(f=> String(f.dia||'').trim()).map(f=> [f.dia, String(a.horasDia).replace('.',','), lq$(a.valor), lq$(a.viatico), ...(conFer ? [f.feriado ? 'DOBLE' : ''] : []), lq$(lqHorasFila(f, a).total)]);
        cs = {}; head.forEach((_,j)=> cs[j] = {halign:'center'});
        totales = [['Días', String(body.length)], ['Subtotal', lq$(t.prof), true]];
      }
      else if(a.tipo==='horas'){
        const vi = Number(a.viatico)||0, conHora = a.filas.some(f=> f.ingreso || f.egreso), conFer = a.filas.some(f=> f.feriado);
        head = ['Día', ...(conHora ? ['Ingreso','Egreso'] : []), 'Horas', 'Valor hora', ...(conFer ? ['Feriado'] : []), ...(vi ? ['Viático'] : []), 'Total'];
        body = a.filas.map(f=>{ const r = lqHorasFila(f, a); return [f.dia||'', ...(conHora ? [f.ingreso||'', f.egreso||''] : []), String(r.horas).replace('.',','), lq$(a.valor), ...(conFer ? [f.feriado ? 'DOBLE' : ''] : []), ...(vi ? [lq$(vi)] : []), lq$(r.total)]; });
        cs = {}; head.forEach((_,j)=> cs[j] = {halign: j ? 'center' : 'left'}); cs[head.length-1] = {halign:'right'};
        totales = [['Total horas', String(t.horas).replace('.',',') + ' h'], ['Total', lq$(t.prof), true]];
      }
      if(i){ y += 10; const est = body.length * (fs*1.6 + 2*pad) + 90; if(y + est > H - 80){ doc.addPage(); y = 60; } }
      y = etiqueta(a.titulo, y, a.tipo==='clases' ? '(exportado de Momoyoga)' : a.tipo==='jornada' ? '(con asistente)' : '');
      y = tabla(y, head, body, cs, {fs, pad, marcar, headCentro: true});
      y += 16; if(y > H - 110){ doc.addPage(); y = 60; }
      y = totalesDer(y, totales) + 4;
    });
    const obs = [...(liq.obs||[])];
    if(liq.anexos.some(a=> a.tipo==='jornada' && a.filas.some(f=> f.familia)) && !obs.some(o=> /familiar/i.test(o))) obs.push('Familiares no abonan % Ummana.');
    if(obs.length){
      if(y + 40 > H - 80){ doc.addPage(); y = 60; }
      y += 10; y = etiqueta('OBSERVACIONES', y) + 4;
      obs.forEach(o=>{ y += 6; doc.setFillColor(...UMM_TXT); doc.circle(M + 4, y - 3, 1.3, 'F'); doc.setFont(F,'normal'); doc.setFontSize(8.5); doc.setTextColor(...UMM_TXT); doc.text(T(o), M + 12, y); y += 8; });
    }
  }
  /* pie */
  const icons = await Promise.all(UMM_CONTACTO.map(([ic])=> ummImg(`images/${ic}.png`)));
  doc.setFont(F,'normal'); doc.setFontSize(8);
  const anchos = UMM_CONTACTO.map(([,t])=> 15 + doc.getTextWidth(t)), gap = 16, total = anchos.reduce((a,b)=>a+b,0) + gap*(UMM_CONTACTO.length-1);
  const n = doc.getNumberOfPages();
  for(let pg=1; pg<=n; pg++){
    doc.setPage(pg); const py = H - 44;
    doc.setDrawColor(217,216,204); doc.setLineWidth(0.8); doc.line(M, py-14, W-M, py-14);
    let x = (W - total)/2;
    UMM_CONTACTO.forEach(([,t],i)=>{ if(icons[i]) doc.addImage(icons[i].url,'PNG', x, py-8, 11, 11); doc.setTextColor(...UMM_VERDE_OSC); doc.text(t, x+15, py+0.5); x += anchos[i] + gap; });
    doc.setFontSize(7); doc.text(`${pg} / ${n}`, W - M, py + 14, {align:'right'}); doc.setFontSize(8);
  }
  return doc;
}


/* =====================================================================
   HORAS SECRETARÍA — las chicas cargan día, entrada y salida; las horas se calculan solas.
   Feriado/domingo = hora doble. Colección: horasSecretaria {nombre, fecha AAAA-MM-DD, mes AAAA-MM, ingreso, egreso, horas, feriado}
   Por ahora el panel lo ve solo Fede (botón "Horas secretaría" en la línea del mes de Liquidaciones).
   ===================================================================== */
const LQ_SECRETARIAS = ['ORIANA','STEPHANIE','TIARA'];
const LQ_VH_SEC = 8800;
let lqHs = [], lqHsUnsub = null, lqHsAbierto = false, lqHsFiltro = '';
const lqEsSecretaria = n=> !!n && LQ_SECRETARIAS.includes(String(n).split(' ')[0]) && /SECRETAR/.test((lqPersona(n)||{}).area||'');
const lqHora = t=>{ t = String(t||'').trim().replace(',','.'); if(!t) return null;
  let h, m = 0;
  if(t.includes(':')){ [h,m] = t.split(':').map(Number); } else { const x = Number(t); if(isNaN(x)) return null; h = Math.floor(x); m = Math.round((x-h)*60); }
  if(isNaN(h) || h < 0 || h > 24 || isNaN(m) || m < 0 || m > 59) return null;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; };
const lqHoraNum = t=>{ const [h,m] = String(t||'0:0').split(':').map(Number); return (h||0) + (m||0)/60; };
const lqHsHoras = (i,e)=> (i && e) ? Math.max(0, Math.round((lqHoraNum(e) - lqHoraNum(i)) * 100) / 100) : 0;
// Filas para el anexo de la liquidación (formato DD/MM)
function lqHsFilasDe(persona, mes){
  const n = String(persona||'').split(' ')[0];
  return lqHs.filter(h=> !h.eliminado && h.nombre===n && h.mes===mes).sort((a,b)=> (a.fecha+a.ingreso).localeCompare(b.fecha+b.ingreso))
    .map(h=> ({dia: h.fecha.slice(8,10) + '/' + h.fecha.slice(5,7), ingreso: h.ingreso, egreso: h.egreso, horas: String(h.horas), feriado: !!h.feriado}));
}
function lqHsSuscribir(){
  if(lqHsUnsub) return;
  lqHsUnsub = db.collection('horasSecretaria').onSnapshot(snap=>{
    lqHs = snap.docs.map(d=> ({id: d.id, ...d.data()})); lqHsListo = true;
    lqHsSincronizar();
    if(lqHsAbierto) lqHsRender();
  }, err=>{ const el = document.getElementById('lqHs'); if(el) el.innerHTML = `<div class="inf-proximamente">No se pudieron leer las horas: ${escHtml(err.message)}</div>`; });
}
// Se abre como ventana (igual que Cajas), con su propio mes. Arranca en el mes trabajado de la liquidación elegida
let lqHsMesSel = null;
const lqHsMes = ()=> lqHsMesSel || lqSumMes(lqKey(lqMes), -1);
const overlayHs = document.getElementById('overlayHs');
document.getElementById('lqHsBtn').onclick = ()=>{
  lqHsMesSel = lqSumMes(lqKey(lqMes), -1); lqHsAbierto = true;
  overlayHs.classList.add('show'); lqHsSuscribir(); lqHsRender();
};
// Las chicas: ven y cargan solo sus horas (sin valor hora ni importes); arranca en el mes actual y con su nombre
const lqHsNombreUsuario = ()=>{ const n = mayus(String((currentUser||{}).nombre||'')).split(/[ ,]/)[0]; return n==='STEPHI' ? 'STEPHANIE' : n; };
const lqHsEsChica = ()=> !puedeVerLiq() && LQ_SECRETARIAS.includes(lqHsNombreUsuario());
function lqHsAbrirChica(){
  lqHsMesSel = hoyISO().slice(0,7); lqHsFiltro = lqHsNombreUsuario(); lqHsAbierto = true;
  overlayHs.classList.add('show'); lqHsSuscribir(); lqHsRender();
}
const lqHsCerrar = ()=>{ lqHsAbierto = false; overlayHs.classList.remove('show'); };
document.getElementById('closeHs').onclick = lqHsCerrar;
document.getElementById('cerrarHs').onclick = lqHsCerrar;
document.getElementById('hsMesPrev').onclick = ()=>{ lqHsMesSel = lqSumMes(lqHsMes(), -1); lqHsRender(); };
document.getElementById('hsMesNext').onclick = ()=>{ lqHsMesSel = lqSumMes(lqHsMes(), 1); lqHsRender(); };
function lqHsRender(){
  const el = document.getElementById('lqHs'); if(!el || !lqHsAbierto) return;
  const mes = lqHsMes(), [y, m] = mes.split('-').map(Number);
  const filas = lqHs.filter(h=> !h.eliminado && h.mes===mes).sort((a,b)=> (a.fecha+a.ingreso+a.nombre).localeCompare(b.fecha+b.ingreso+b.nombre));
  const chica = lqHsEsChica(), yo = lqHsNombreUsuario();
  const ver = filas;   // las tres ven la lista completa (sin importes)
  document.getElementById('overlayHs').classList.toggle('hs-chica', chica);
  const imp = h=> Math.round((Number(h.horas)||0) * LQ_VH_SEC * (h.feriado ? 2 : 1));
  const hoy = hoyISO(), defFecha = hoy.slice(0,7)===mes ? hoy : `${mes}-01`;
  const fmtH = v=> String(Math.round(v*100)/100).replace('.',',');
  document.getElementById('hsMesLabel').textContent = `${MESES[m-1]} ${y}`;
  document.getElementById('hsSub').textContent = chica ? 'Cargá el día, la hora de ingreso y la de egreso; las horas se calculan solas.' : `Valor hora ${lq$(LQ_VH_SEC)} · feriado o domingo, doble · van a la liquidación de ${MESES[(m % 12)].toLowerCase()}`;
  el.innerHTML = `
    <div class="lq-tw"><table class="lq-at lq-hs-tabla"><thead><tr><th>Fecha</th><th>Secretaria</th><th>Ing.</th><th>Eg.</th><th>Horas</th><th>Fer./Dom.</th><th class="hs-imp">Importe</th><th></th></tr></thead><tbody>
      <tr class="lq-hs-nueva">
        <td><input type="date" id="hsFecha" value="${defFecha}" min="${mes}-01" max="${mes}-31" data-no-mayus></td>
        <td><select id="hsNombre"><option value="">Elegí…</option>${LQ_SECRETARIAS.map(n=> `<option ${lqHsFiltro===n?'selected':''}>${n}</option>`).join('')}</select></td>
        <td><input type="text" id="hsIngreso" placeholder="7:00" inputmode="decimal" class="c"></td>
        <td><input type="text" id="hsEgreso" placeholder="15:30" inputmode="decimal" class="c"></td>
        <td class="c" id="hsHoras">—</td>
        <td class="c"><input type="checkbox" id="hsFeriado"></td>
        <td class="n hs-imp" id="hsImp">—</td>
        <td><button type="button" class="btn btn-primary lq-hs-add" id="hsAgregar">Agregar</button></td></tr>
      ${ver.map(h=> `<tr data-hs="${h.id}">
        <td class="c">${h.fecha.slice(8,10)}/${h.fecha.slice(5,7)}/${h.fecha.slice(0,4)}</td><td class="c">${escHtml(h.nombre)}</td>
        <td class="c"><input type="text" class="c" data-hs-k="ingreso" value="${escHtml(h.ingreso)}"></td>
        <td class="c"><input type="text" class="c" data-hs-k="egreso" value="${escHtml(h.egreso)}"></td>
        <td class="c">${fmtH(Number(h.horas)||0)}</td>
        <td class="c"><input type="checkbox" data-hs-k="feriado" ${h.feriado?'checked':''}></td>
        <td class="n hs-imp">${lq$(imp(h))}</td>
        <td><button type="button" class="lq-x" data-hs-del title="Eliminar">✕</button></td></tr>`).join('') || `<tr><td colspan="8" class="c lq-vacio">Todavía no hay horas cargadas en ${MESES[m-1].toLowerCase()}.</td></tr>`}
    </tbody>${ver.length ? `<tfoot><tr><td colspan="4" class="c"><b>Total</b></td><td class="c"><b>${fmtH(ver.reduce((s,h)=> s+(Number(h.horas)||0),0))}</b></td><td></td><td class="n hs-imp"><b>${lq$(ver.reduce((s,h)=> s+imp(h),0))}</b></td><td></td></tr></tfoot>` : ''}</table></div>`;
  const calc = ()=>{ const i = lqHora(document.getElementById('hsIngreso').value), e = lqHora(document.getElementById('hsEgreso').value), f = document.getElementById('hsFeriado').checked;
    const h = lqHsHoras(i,e); document.getElementById('hsHoras').textContent = h ? fmtH(h) : '—'; document.getElementById('hsImp').textContent = h ? lq$(h * LQ_VH_SEC * (f?2:1)) : '—'; };
  ['hsIngreso','hsEgreso'].forEach(id=> document.getElementById(id).addEventListener('input', calc));
  document.getElementById('hsFeriado').addEventListener('change', calc);
  // Fer./Dom. arranca siempre destildado: se marca a mano
}
document.getElementById('lqHs').addEventListener('click', async e=>{
  const f = e.target.closest('[data-hs-f]'); if(f){ lqHsFiltro = f.dataset.hsF; lqHsRender(); return; }
  if(e.target.id==='hsAgregar'){
    const fecha = document.getElementById('hsFecha').value, nombre = document.getElementById('hsNombre').value;
    const ingreso = lqHora(document.getElementById('hsIngreso').value), egreso = lqHora(document.getElementById('hsEgreso').value);
    if(!nombre){ ummAviso('Elegí la secretaria.'); return; }
    if(!fecha || fecha.slice(0,7)!==lqHsMes()){ ummAviso('La fecha tiene que ser del mes que se está mostrando.'); return; }
    if(!ingreso || !egreso || lqHoraNum(egreso) <= lqHoraNum(ingreso)){ ummAviso('Revisá el horario de ingreso y egreso (ej. 7 o 7:30, y 15,5 o 15:30).'); return; }
    e.target.disabled = true;
    try{
      await db.collection('horasSecretaria').add({nombre, fecha, mes: fecha.slice(0,7), ingreso, egreso, horas: lqHsHoras(ingreso, egreso), feriado: document.getElementById('hsFeriado').checked, cargadoPor: currentUser.nombre, creadoEn: firebase.firestore.FieldValue.serverTimestamp()});
      lqHsFiltro = nombre;   // la próxima carga arranca con la misma secretaria
    }catch(err){ ummAviso('No se pudo guardar: ' + err.message); e.target.disabled = false; }
    return;
  }
  const del = e.target.closest('[data-hs-del]');
  if(del){ const id = del.closest('tr').dataset.hs, h = lqHs.find(x=> x.id===id);
    if(!await ummConfirm(`¿Eliminar las horas de ${h.nombre} del ${h.fecha.slice(8,10)}/${h.fecha.slice(5,7)}?`, {si:'Eliminar'})) return;
    try{ await db.collection('horasSecretaria').doc(id).update({eliminado:true, eliminadoPor: currentUser.nombre, eliminadoEn: firebase.firestore.FieldValue.serverTimestamp()}); }
    catch(err){ ummAviso('No se pudo eliminar: ' + err.message); } }
});
document.getElementById('lqHs').addEventListener('change', async e=>{
  const k = e.target.dataset.hsK; if(!k) return;
  const id = e.target.closest('tr').dataset.hs, h = lqHs.find(x=> x.id===id); if(!h) return;
  const upd = {actualizadoPor: currentUser.nombre, actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()};
  if(k==='feriado') upd.feriado = e.target.checked;
  else { const v = lqHora(e.target.value); const i = k==='ingreso' ? v : h.ingreso, eg = k==='egreso' ? v : h.egreso;
    if(!v || lqHoraNum(eg) <= lqHoraNum(i)){ ummAviso('Horario inválido.'); e.target.value = h[k]; return; }
    upd[k] = v; upd.horas = lqHsHoras(i, eg); }
  try{ await db.collection('horasSecretaria').doc(id).update(upd); }catch(err){ ummAviso('No se pudo guardar: ' + err.message); }
});


/* =====================================================================
   HORAS SECRETARÍA → LIQUIDACIÓN, automático: mientras la liquidación de una secretaria
   esté en Borrador (no Lista ni Saldado), su anexo de horas copia lo cargado en "Horas secretaría".
   ===================================================================== */
let lqHsListo = false, lqHsSyncT = null;
function lqHsSincronizar(){
  if(!puedeVerLiq() || !lqHsListo || !lqUnsub) return;
  clearTimeout(lqHsSyncT);
  lqHsSyncT = setTimeout(()=>{
    lqTodas.forEach(l=>{
      if(l.lista || l.saldada || lqPagos(l).length || !lqEsSecretaria(l.persona) || (lqEd && lqEd.id===l.id)) return;
      const ai = (l.anexos||[]).findIndex(a=> a.tipo==='horas' && !a.porDia); if(ai < 0) return;
      const filas = lqHsFilasDe(l.persona, l.periodo);
      if(JSON.stringify(filas) === JSON.stringify(l.anexos[ai].filas||[])) return;
      const anexos = JSON.parse(JSON.stringify(l.anexos)); anexos[ai].filas = filas;
      const t = lqTotales({...l, anexos});
      db.collection('liquidaciones').doc(l.id).update({anexos, totU: t.totU, totP: t.totP, saldo: t.saldo, horasSyncEn: firebase.firestore.FieldValue.serverTimestamp()})
        .catch(err=> console.warn('No se pudieron pasar las horas a la liquidación de ' + l.persona, err));
    });
  }, 800);
}

/* =====================================================================
   SALDADO — al tildarlo se carga el cobro/pago en la caja elegida (hoy):
   saldo ≥ 0 → el profesional abona a Ummana (ingreso); saldo < 0 → Ummana le abona (egreso).
   Movimiento: pac = persona, área LIQUIDACIONES / LIQUIDACIONES PAGO, concepto LIQUIDACION, notas.
   ===================================================================== */
const LQ_MOV_PROF_IN = 'LIQUIDACIONES', LQ_MOV_PROF_EG = 'LIQUIDACIONES PAGO', LQ_MOV_CONCEPTO = 'LIQUIDACION';
// Pagos cargados (uno o varios días). Compatibilidad: el primer formato guardaba un solo pagoSaldado
const lqPagos = l=> l.pagosSaldo || (l.pagoSaldado ? [l.pagoSaldado] : []);
const lqPagado = l=> lqPagos(l).reduce((s,p)=> s + (Number(p.total)||0), 0);
function lqBtnSaldo(l, t){
  const ps = lqPagos(l), est = l.saldada ? 'ok' : (ps.length ? 'parcial' : '');
  const resta = Math.max(0, Math.abs(t.saldo) - lqPagado(l));
  const tit = l.saldada ? `Saldado · ${lq$(lqPagado(l))}` : ps.length ? `Pago parcial · pagado ${lq$(lqPagado(l))} · resta ${lq$(resta)}` : 'Marcar como saldado';
  return `<button type="button" class="lq-sal ${est}" data-saldada="${escHtml(l.id)}" title="${tit}">${est==='ok' ? '✓' : est==='parcial' ? '–' : ''}</button>`;
}
function lqSaldar(l){
  const t = lqTotales(l), cobra = t.saldo >= 0, total0 = Math.abs(t.saldo);
  const ps = lqPagos(l), pagado = lqPagado(l), resta = Math.max(0, total0 - pagado);
  const ov = document.createElement('div'); ov.className = 'umm-dlg';
  const medioSel = v=> `<select class="lqs-medio"><option value="efectivo" ${v==='efectivo'?'selected':''}>Efectivo</option><option value="mp" ${v==='mp'?'selected':''}>MP</option></select>`;
  const fCorta = iso=> iso ? `${iso.slice(8,10)}/${iso.slice(5,7)}` : '';
  const medTxt = p=> (p.pagos||[]).map(x=> x.medio==='mp' ? 'MP' : 'Efectivo').join(' + ') || '—';
  ov.innerHTML = `<div class="umm-dlg-card lqs-card" role="dialog" aria-modal="true">
    <div class="umm-dlg-msg"><b>${escHtml(l.persona)}</b><br><span class="pd-nota-sub">${cobra ? 'Abona a Ummana' : 'Ummana le abona'} ${lq$(total0)} · ${lqMesLargo(l.mes).toLowerCase()}</span></div>
    ${ps.length ? `<div class="lqs-pagos">${ps.map((p,i)=> `<div class="lqs-pago"><span>${fCorta(p.fechaISO)}</span><span>${p.sinCaja ? 'Ya cargado en caja' : `${medTxt(p)} · caja ${p.caja}`}${p.nota ? `<small class="lqs-pnota">${escHtml(p.nota)}</small>` : ''}</span><b>${lq$(p.total)}</b><button type="button" class="lq-x" data-quitar-pago="${i}" title="Anular este pago">✕</button></div>`).join('')}
      <div class="lqs-resta">${l.saldada ? 'Saldado' : `Resta ${lq$(resta)}`}</div></div>` : (l.saldada ? `<div class="lqs-pagos"><div class="lqs-resta">Saldado sin pagos cargados en caja <button type="button" class="lqs-add" id="lqsQuitarTilde">Quitar tilde</button></div></div>` : '')}
    ${l.saldada ? '' : `
    <label class="lqs-l">Fecha<input type="date" id="lqsFecha" value="${hoyISO()}" max="${hoyISO()}" data-no-mayus></label>
    <label class="lqs-l lqs-concaja">Caja<select id="lqsCaja"><option value="grande" selected>Grande</option><option value="chica">Chica</option></select></label>
    <label class="lqs-l">Total${ps.length ? ' de este pago' : ''}<input type="text" id="lqsTotal" inputmode="numeric" value="$${resta.toLocaleString('es-AR')}" placeholder="${lq$(resta)}" autocomplete="off" data-no-mayus></label>
    <div class="lqs-tipo col-hidden" id="lqsTipo"><label><input type="radio" name="lqsTipo" value="parcial" checked> Pago parcial (queda resto)</label><label><input type="radio" name="lqsTipo" value="saldado"> Dar por saldado</label></div>
    <div class="lqs-l lqs-concaja">Medio de pago<div id="lqsMedios"><div class="lqs-medio-fila">${medioSel('efectivo')}<input type="text" class="lqs-monto col-hidden" inputmode="numeric" placeholder="Monto" data-no-mayus></div></div>
      <button type="button" class="lqs-add" id="lqsAddMedio">+ Agregar medio de pago</button></div>
    <label class="lqs-l">Notas<input type="text" id="lqsNota" maxlength="80" placeholder="Opcional"></label>`}
    <span class="pd-error lqs-err"></span>
    <div class="umm-dlg-acc"><button type="button" class="btn" data-v="no">${l.saldada ? 'Cerrar' : 'Cancelar'}</button>${l.saldada ? '' : '<button type="button" class="btn btn-primary" data-v="si">Guardar pago</button>'}</div></div>`;
  document.body.appendChild(ov); requestAnimationFrame(()=> ov.classList.add('show'));
  const $ = q=> ov.querySelector(q), err = $('.lqs-err');
  const num = v=> Number(String(v||'').replace(/[$.\s]/g,'').replace(',','.')) || 0;
  const fmt = (inp, pre='')=> inp && inp.addEventListener('input', ()=>{ const n = num(inp.value); inp.value = /\d/.test(inp.value) ? pre + n.toLocaleString('es-AR') : ''; err.textContent = ''; });
  const cerrar = ()=>{ document.removeEventListener('keydown', tec, true); ov.remove(); };
  const tec = e=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); cerrar(); } };
  document.addEventListener('keydown', tec, true);
  $('[data-v="no"]').onclick = cerrar;
  // anular un pago ya cargado
  ov.querySelectorAll('[data-quitar-pago]').forEach(b=> b.onclick = async ()=>{
    if(!await ummConfirm('¿Está seguro que quiere continuar? El movimiento se borrará de la caja en que se haya cargado.', {si:'Continuar'})) return;
    const i = +b.dataset.quitarPago, p = ps[i];
    try{
      if(p.movId) await borrarConCopia('movimientos', p.movId);
      const quedan = ps.filter((_,j)=> j!==i);
      await db.collection('liquidaciones').doc(l.id).update({pagosSaldo: quedan, pagoSaldado: firebase.firestore.FieldValue.delete(), saldada: false,
        saldadaPor: firebase.firestore.FieldValue.delete(), saldadaEn: firebase.firestore.FieldValue.delete()});
      cerrar();
    }catch(e){ err.textContent = 'No se pudo anular: ' + e.message; }
  });
  const qt = $('#lqsQuitarTilde');
  if(qt) qt.onclick = async ()=>{ try{ await db.collection('liquidaciones').doc(l.id).update({saldada: false, saldadaPor: firebase.firestore.FieldValue.delete(), saldadaEn: firebase.firestore.FieldValue.delete()}); cerrar(); }catch(e){ err.textContent = 'No se pudo: ' + e.message; } };
  if(l.saldada) return;
  fmt($('#lqsTotal'), '$');
  // nota obligatoria si no mueve la caja o si se da por saldado con menos
  const notaOblig = ()=> (!$('#lqsTipo').classList.contains('col-hidden') && (ov.querySelector('input[name=lqsTipo]:checked')||{}).value === 'saldado');
  const refrescarNota = ()=>{ $('#lqsNota').placeholder = notaOblig() ? 'Obligatoria: ej. 124.000 los pagó en secretaría los días que atendió' : 'Opcional'; };
  ov.querySelectorAll('input[name=lqsTipo]').forEach(r=> r.addEventListener('change', refrescarNota));
  $('#lqsTotal').addEventListener('input', ()=> setTimeout(refrescarNota));
  // si el total es menor a lo que resta: ¿pago parcial o se da por saldado?
  $('#lqsTotal').addEventListener('input', ()=>{ const v = num($('#lqsTotal').value); $('#lqsTipo').classList.toggle('col-hidden', !($('#lqsTotal').value.trim() && v < resta)); });
  $('#lqsAddMedio').onclick = ()=>{
    const filas = ov.querySelectorAll('.lqs-medio-fila'); if(filas.length >= 2) return;
    const f = document.createElement('div'); f.className = 'lqs-medio-fila'; f.innerHTML = medioSel(filas[0].querySelector('select').value==='efectivo' ? 'mp' : 'efectivo') + '<input type="text" class="lqs-monto" inputmode="numeric" placeholder="Monto" data-no-mayus><button type="button" class="lq-x" title="Quitar">✕</button>';
    $('#lqsMedios').appendChild(f); ov.querySelectorAll('.lqs-monto').forEach(i=> i.classList.remove('col-hidden'));
    f.querySelectorAll('.lqs-monto').forEach(i=> fmt(i)); fmt(filas[0].querySelector('.lqs-monto'));
    f.querySelector('.lq-x').onclick = ()=>{ f.remove(); ov.querySelectorAll('.lqs-monto').forEach(i=> i.classList.add('col-hidden')); $('#lqsAddMedio').classList.remove('col-hidden'); };
    $('#lqsAddMedio').classList.add('col-hidden');
  };
  setTimeout(()=>{ const i = $('#lqsTotal'); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30);   // el total ya viene puesto, sin seleccionar (pedido de Fede)
  $('[data-v="si"]').onclick = sinDobleClic(async ()=>{
    const caja = $('#lqsCaja').value, totalTxt = $('#lqsTotal').value.trim(), total = num(totalTxt), nota = mayus($('#lqsNota').value.trim());
    if(!totalTxt){ err.textContent = 'Completá el total.'; $('#lqsTotal').focus(); return; }
    const sinCaja = false;
    if(notaOblig() && !nota){ err.textContent = 'Escribí la nota (es obligatoria en este caso).'; $('#lqsNota').focus(); return; }
    const filas = [...ov.querySelectorAll('.lqs-medio-fila')];
    let pagos;
    if(sinCaja) pagos = [];
    else if(filas.length === 1) pagos = total ? [{medio: filas[0].querySelector('select').value, valor: total}] : [];
    else {
      pagos = filas.map(f=> ({medio: f.querySelector('select').value, valor: num(f.querySelector('.lqs-monto').value)}));
      if(pagos.some(p=> !p.valor)){ err.textContent = 'Completá el monto de cada medio de pago.'; return; }
      if(pagos[0].medio === pagos[1].medio){ err.textContent = 'Elegí dos medios de pago distintos.'; return; }
      if(pagos.reduce((s,p)=> s+p.valor, 0) !== total){ err.textContent = `Los medios de pago suman ${lq$(pagos.reduce((s,p)=> s+p.valor, 0))} y el total es ${lq$(total)}.`; return; }
    }
    if(!sinCaja && caja==='chica' && total && !cajaActual){ err.textContent = 'La caja chica está cerrada: abrila o elegí caja grande.'; return; }
    const fecha = $('#lqsFecha').value;
    if(!fecha || fecha > hoyISO()){ err.textContent = 'Revisá la fecha del pago.'; return; }
    if(!sinCaja && caja==='chica' && total && cajaActual && fecha !== cajaActual.fechaISO){ err.textContent = 'En caja chica el pago va con la fecha de la caja abierta. Para otro día elegí caja grande.'; return; }
    const completo = total >= resta || (ov.querySelector('input[name=lqsTipo]:checked')||{}).value === 'saldado';
    const btn = $('[data-v="si"]'); btn.disabled = true;
    try{
      const hoy = fecha, [y,m,d] = hoy.split('-');
      let movId = null;
      if(total && !sinCaja){
        const ref = await db.collection('movimientos').add({
          fechaISO: hoy, fechaDisplay: `${+d}/${+m}`, pac: mayus(l.persona), prof: cobra ? LQ_MOV_PROF_IN : LQ_MOV_PROF_EG, concepto: LQ_MOV_CONCEPTO, codigo: '',
          notas: nota, moneda: '$', valor: total,
          pagos: pagos.map(p=> ({medio: p.medio, valor: p.valor, cobradoPor: 'ummana', saldada: false, fechaSaldadoISO: null, fechaSaldadoDisplay: null})),
          tieneDeudaPendiente: false, jornada: false, caja: caja==='grande' ? 'grande' : 'chica',
          creadoPor: currentUser.nombre, creadoEn: firebase.firestore.FieldValue.serverTimestamp(),
          cajaId: cajaActual ? cajaActual.id : 'SIN_CAJA', liquidacionId: l.id,
        });
        movId = ref.id;
      }
      const nuevo = {caja: sinCaja ? '' : caja, sinCaja, total, pagos, nota, movId, fechaISO: hoy, tipo: cobra ? 'ingreso' : 'egreso', por: currentUser.nombre};
      await db.collection('liquidaciones').doc(l.id).update({pagosSaldo: [...ps, nuevo], pagoSaldado: firebase.firestore.FieldValue.delete(),
        saldada: completo, ...(completo ? {saldadaPor: currentUser.nombre, saldadaEn: firebase.firestore.FieldValue.serverTimestamp()} : {})});
      cerrar();
    }catch(e){ btn.disabled = false; err.textContent = 'No se pudo guardar: ' + e.message; }
  });
}

/* ---------- Historial de valores de alquiler (botón a la izquierda de "Horas secretaría") — 29/12/2026 ----------
   Consultorios médicos y psicología: 1 bloque / 2 o 3 bloques (valor hora). Biblioteca y salón: por hora. */
document.getElementById('lqAlqHistBtn').onclick = ()=>{
  let ov = document.getElementById('overlayLqAlq');
  if(!ov){ ov = document.createElement('div'); ov.className = 'overlay'; ov.id = 'overlayLqAlq'; document.body.appendChild(ov); }
  const p$ = v=> v==null ? '—' : lq$(v);
  const cuando = d=> d==='0000-00' ? 'Hasta diciembre 2026' : `${MESES[+d.split('-')[1]-1]} ${d.split('-')[0]}`;
  const filas = [['Consultorios médicos', h=> h.corto, h=> h.largo], ['Psicología', h=> h.c03, h=> h.c03largo], ['Biblioteca (por hora)', h=> h.bib, null], ['Salón (por hora)', h=> h.salon, null]];
  const actual = lqVH(hoyISO().slice(0,7));
  ov.innerHTML = `<div class="modal lp-hist-modal lq-alq-modal"><button class="close-x" data-cerrar>✕</button><h2>Valores de alquiler</h2>
    <div class="modal-sub">Valor por hora · 1 bloque = hasta 4 h</div>
    ${LQ_VH_HIST.slice().reverse().map(h=> `<div class="lq-alq-per${h===actual ? ' act' : ''}"><div class="lq-alq-tit">${escHtml(cuando(h.desde))}${h===actual ? ' · vigente' : ''}</div>
      <table class="lq-alq-t"><thead><tr><th></th><th>1 bloque</th><th>2 / 3 bloques</th></tr></thead><tbody>
      ${filas.map(([n,a,b])=> `<tr><td>${n}</td><td>${p$(a(h))}</td><td>${b ? p$(b(h)) : '—'}</td></tr>`).join('')}</tbody></table></div>`).join('')}
  </div>`;
  ov.classList.add('show');
  ov.onclick = e=>{ if(e.target===ov || e.target.closest('[data-cerrar]')) ov.classList.remove('show'); };
};
