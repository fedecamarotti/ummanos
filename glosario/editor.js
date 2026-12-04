/* =====================================================================
   GLOSARIO EDITABLE
   Los documentos marcados como editables en glosarioDocs (editable:true) tienen su HTML en glosarioHtml/{id}
   (el mismo HTML de glosario-fuentes con el que se hicieron los PDFs).
   - Editar: abre el documento con su diseño; se cambia el texto tocándolo. Es una copia: el original no cambia.
   - Descargar PDF: el servicio ummana-pdf (Cloud Run, WeasyPrint) arma el PDF idéntico al del glosario.
   - Guardar como original (solo Fede): reemplaza el documento del glosario por la versión editada.
   Usa window.ummGl, que arma index.html (token, docs, html, guardarOriginal, esFede).
   ===================================================================== */
(function(){
  const PDF_URL = 'https://ummana-pdf-370814125756.us-east1.run.app/pdf';   // se completa al instalar el servicio
  const BASE = location.origin + '/glosario/';
  const esc = s=> String(s==null?'':s).replace(/[&<>"']/g, c=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // ---------- estilos de la ventana ----------
  const css = document.createElement('style');
  css.textContent = `
  .gle-ov{position:fixed;inset:0;z-index:9000;background:rgba(40,38,32,.55);display:flex;align-items:stretch;justify-content:center;padding:18px}
  .gle-box{background:#f6f3ea;border-radius:16px;width:min(980px,100%);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.25)}
  .gle-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid #e4ddca;background:#fbf9f3}
  .gle-tit{flex:1;min-width:160px;font:700 13px Montserrat,system-ui,sans-serif;letter-spacing:.04em;color:#3a3a34;text-transform:uppercase}
  .gle-tit small{display:block;font-weight:500;letter-spacing:0;text-transform:none;color:#8d8b7d;margin-top:2px}
  .gle-btn{border:1px solid #d9d2bd;background:#fff;color:#3a3a34;border-radius:999px;padding:8px 14px;font:600 12px Montserrat,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
  .gle-btn:hover{background:#f3efe3}
  .gle-btn.pri{background:#e6d8b6;border-color:#d8c79f;color:#3a2f1c}
  .gle-btn.ori{color:#8a5a3c}
  .gle-frame{flex:1;border:0;width:100%;background:#e9e7df}
  .gle-nota{font:500 11px Montserrat,system-ui,sans-serif;color:#8d8b7d;padding:6px 16px;background:#fbf9f3;border-bottom:1px solid #eee6d2}
  .gle-cargando{position:fixed;inset:0;z-index:9100;background:rgba(251,249,243,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:24px}
  .gle-cargando img{height:64px;opacity:.85;animation:gle-lat 1.4s ease-in-out infinite}
  .gle-cargando b{font:700 15px Montserrat,system-ui,sans-serif;color:#3a3a34;letter-spacing:.02em}
  .gle-cargando span{font:500 12.5px Montserrat,system-ui,sans-serif;color:#8d8b7d}
  @keyframes gle-lat{0%,100%{transform:scale(1);opacity:.55}50%{transform:scale(1.08);opacity:1}}
  .gl-fa .gle-edit{cursor:pointer}
  .file-actions .btn-gedit{background:#a7a38f;color:#fff}
  @media(max-width:700px){.gle-ov{padding:0}.gle-box{border-radius:0}}`;
  document.head.appendChild(css);

  // estilos solo de pantalla dentro del documento (no van al PDF)
  const CSS_PANTALLA = `<style id="gle-pantalla">
    html{background:#e9e7df}
    body{width:210mm;min-height:297mm;margin:18px auto;padding:34mm 17mm 22mm;box-sizing:border-box;background:#fcfbf8;box-shadow:0 2px 16px rgba(0,0,0,.12);position:relative}
    .head{position:absolute !important;top:9mm;left:17mm;right:17mm;width:auto !important}
    .foot{position:absolute !important;bottom:10mm;left:17mm;right:17mm}
    [contenteditable="true"]:focus{outline:none}
    body [contenteditable="false"]{cursor:default}
    h1:hover,h2:hover,h3:hover,p:hover,li:hover,.k:hover,.v:hover,.t:hover,td:hover,th:hover,.s:hover,.d:hover,b:hover{background:rgba(230,216,182,.35);border-radius:2px}
    @media(max-width:820px){body{zoom:.46}}
  </style>`;

  // ---------- cargando ----------
  function cargando(on){
    let el = document.getElementById('gleCargando');
    if(!on){ if(el) el.remove(); return; }
    if(el) return;
    el = document.createElement('div'); el.id = 'gleCargando'; el.className = 'gle-cargando';
    el.innerHTML = `<img src="${BASE}assets/icono-plomo.png" alt=""><b>Generando cambios en PDF…</b><span>Esto puede demorar menos de un minuto.</span>`;
    document.body.appendChild(el);
  }

  // ---------- PDF desde el servicio ----------
  async function generarPdf(html){
    const tok = await window.ummGl.token();
    const r = await fetch(PDF_URL, {method:'POST', headers:{'Content-Type':'application/json', 'Authorization':'Bearer ' + tok}, body: JSON.stringify({html})});
    if(!r.ok) throw new Error('el servicio respondió ' + r.status);
    return new Uint8Array(await r.arrayBuffer());
  }
  function bajar(bytes, nombre){
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'})); a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=> URL.revokeObjectURL(a.href), 60000);
  }

  // ---------- editor ----------
  async function abrir(info){
    let datos;
    try{ datos = await window.ummGl.html(info.id); }catch(e){ alert('No se pudo abrir el documento: ' + e.message); return; }
    if(!datos || !datos.html){ alert('Este documento todavía no se puede editar.'); return; }
    const original = datos.html;
    const fede = window.ummGl.esFede();
    const ov = document.createElement('div'); ov.className = 'gle-ov';
    ov.innerHTML = `<div class="gle-box">
      <div class="gle-bar"><div class="gle-tit">${esc(info.nombre)}<small>Tocá el texto para cambiarlo. Es una copia: el documento del glosario no se modifica.</small></div>
        <button type="button" class="gle-btn" data-a="reset">Restablecer</button>
        ${fede ? '<button type="button" class="gle-btn ori" data-a="original">Guardar como original</button>' : ''}
        <button type="button" class="gle-btn" data-a="cerrar">Cerrar</button>
        <button type="button" class="gle-btn pri" data-a="pdf">Descargar PDF</button></div>
      <iframe class="gle-frame" title="Documento"></iframe></div>`;
    document.body.appendChild(ov);
    const fr = ov.querySelector('iframe');
    let cambios = false;
    const cargar = html=>{
      cambios = false;
      fr.srcdoc = html.replace(/<base [^>]*>/i, '').replace(/<head>/i, `<head><base href="${BASE}">`).replace('</head>', CSS_PANTALLA + '</head>');
    };
    fr.addEventListener('load', ()=>{
      const d = fr.contentDocument; if(!d || !d.body) return;
      d.body.contentEditable = 'true'; d.body.spellcheck = true;
      d.querySelectorAll('.head, .foot, .contact, img').forEach(x=> x.contentEditable = 'false');
      d.addEventListener('input', ()=> cambios = true);
      // pegar siempre como texto, para no meter formatos de otro lado
      d.addEventListener('paste', e=>{ e.preventDefault(); d.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
      d.querySelectorAll('a').forEach(a=> a.addEventListener('click', e=> e.preventDefault()));
    });
    cargar(original);
    // HTML editado = el original con el cuerpo nuevo (sin nada de la pantalla de edición)
    const editado = ()=>{
      const b = fr.contentDocument.body.cloneNode(true);
      b.removeAttribute('contenteditable'); b.removeAttribute('spellcheck');
      b.querySelectorAll('[contenteditable]').forEach(x=> x.removeAttribute('contenteditable'));
      return original.replace(/<body([^>]*)>[\s\S]*<\/body>/i, (m, at)=> `<body${at}>${b.innerHTML}</body>`);
    };
    const cerrar = ()=>{ ov.remove(); document.removeEventListener('keydown', tec, true); };
    const tec = e=>{ if(e.key === 'Escape'){ e.preventDefault(); salir(); } };
    const salir = ()=>{ if(cambios && !confirm('Tenés cambios sin descargar. ¿Cerrar igual?')) return; cerrar(); };
    document.addEventListener('keydown', tec, true);
    ov.addEventListener('click', async e=>{
      const b = e.target.closest('[data-a]'); if(!b) return;
      const a = b.dataset.a;
      if(a === 'cerrar') return salir();
      if(a === 'reset'){ if(!cambios || confirm('¿Volver al texto original? Se pierden los cambios.')) cargar(original); return; }
      if(a === 'pdf'){
        if(!cambios){   // sin cambios: se baja el PDF del glosario tal cual
          try{ const r = await fetch(info.url); if(!r.ok) throw 0; bajar(new Uint8Array(await r.arrayBuffer()), info.archivo); }
          catch(_){ window.open(info.url, '_blank', 'noopener'); }
          return;
        }
        cargando(true);
        try{ bajar(await generarPdf(editado()), info.archivo); }
        catch(err){ alert('No se pudo generar el PDF: ' + err.message); }
        finally{ cargando(false); }
        return;
      }
      if(a === 'original'){
        if(!cambios){ alert('No hay cambios para guardar.'); return; }
        if(!confirm('¿Reemplazar el documento del glosario por esta versión? Desde ahora todos van a ver y enviar este texto.')) return;
        cargando(true);
        try{
          const html = editado();
          const bytes = await generarPdf(html);
          await window.ummGl.guardarOriginal(info, html, bytes);
          cerrar(); alert('Listo: el documento del glosario quedó actualizado.');
        }catch(err){ alert('No se pudo guardar: ' + err.message); }
        finally{ cargando(false); }
      }
    });
  }

  // ---------- botón "Editar" en las tarjetas del glosario ----------
  function decorar(){
    const docs = (window.ummGl && window.ummGl.docs()) || {};
    // glosario en lista (ver · editar · descargar)
    document.querySelectorAll('.file-actions').forEach(f=>{
      if(f.querySelector('.btn-gedit')) return;
      const a = f.querySelector('a.btn-ver[data-pdf]'); if(!a) return;
      const info = docs[a.dataset.pdf]; if(!info || !info.editable) return;
      const b = document.createElement('a'); b.className = 'btn-gedit'; b.href = '#'; b.title = 'Editar antes de enviar';
      b.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>editar';
      b.addEventListener('click', e=>{ e.preventDefault(); abrir(info); });
      a.after(b);
    });
    document.querySelectorAll('.gl-f').forEach(f=>{
      if(f.querySelector('.gle-edit')) return;
      const a = f.querySelector('a[data-pdf]'); if(!a) return;
      const info = docs[a.dataset.pdf]; if(!info || !info.editable) return;
      const b = document.createElement('a'); b.className = 'gle-edit'; b.href = '#'; b.title = 'Editar antes de enviar';
      b.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg> Editar';
      b.addEventListener('click', e=>{ e.preventDefault(); abrir(info); });
      a.after(b);
    });
  }
  new MutationObserver(decorar).observe(document.body, {childList:true, subtree:true});
  window.ummGlEditorDecorar = decorar;
  decorar();
})();
