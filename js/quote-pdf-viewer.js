/* Quotation attachment preview, scoped to the supplied PDF viewer design. */
(() => {
  let libraryPromise;
  let closeActive;

  function loadPdfLibrary() {
    if(!libraryPromise){
      libraryPromise=import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.mjs")
        .then(library=>{
          library.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.worker.mjs";
          return library;
        }).catch(error=>{
          libraryPromise=null;
          throw error;
        });
    }
    return libraryPromise;
  }

  window.openQuoteAttachmentPreview=async (attachment,trigger)=>{
    closeActive?.();
    const english=document.documentElement.lang==='en';
    const text=(en,ar)=>english?en:ar;
    const previousFocus=document.activeElement;
    const overlay=document.createElement("div");
    overlay.className="qpv-overlay";
    overlay.innerHTML='<section class="qpv-viewer" role="dialog" aria-modal="true" tabindex="-1">'+
      '<header class="qpv-header"><button type="button" class="qpv-file-icon" data-download></button>'+
      '<div class="qpv-file-info"><div class="qpv-file-name"></div><div class="qpv-file-meta" role="status"></div></div>'+
      '<div class="qpv-actions"><button type="button" class="qpv-icon-button" data-previous disabled>⌃</button>'+
      '<button type="button" class="qpv-icon-button" data-next disabled>⌄</button>'+
      '<button type="button" class="qpv-icon-button" data-close>×</button></div></header>'+
      '<div class="qpv-content"><nav class="qpv-sidebar"></nav><div class="qpv-document"></div></div></section>';
    const viewer=overlay.querySelector(".qpv-viewer");
    const area=overlay.querySelector(".qpv-document");
    const sidebar=overlay.querySelector(".qpv-sidebar");
    const metadata=overlay.querySelector(".qpv-file-meta");
    const previous=overlay.querySelector("[data-previous]");
    const next=overlay.querySelector("[data-next]");
    const download=overlay.querySelector("[data-download]");
    const closeButton=overlay.querySelector("[data-close]");
    const fileName=overlay.querySelector(".qpv-file-name");
    const arrow=path=>'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="'+path+'"/></svg>';
    previous.innerHTML=arrow("m6 15 6-6 6 6");
    next.innerHTML=arrow("m6 9 6 6 6-6");
    closeButton.innerHTML=arrow("m6 6 12 12M18 6 6 18");
    fileName.textContent=attachment.name;
    viewer.setAttribute("aria-label",text("PDF preview","معاينة PDF"));
    sidebar.setAttribute("aria-label",text("Pages","الصفحات"));
    previous.setAttribute("aria-label",text("Previous page","الصفحة السابقة"));
    next.setAttribute("aria-label",text("Next page","الصفحة التالية"));
    closeButton.setAttribute("aria-label",text("Close viewer","إغلاق المعاينة"));
    download.setAttribute("aria-label",text("Download file","تحميل الملف"));
    download.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>';
    download.onclick=()=>{
      const link=document.createElement("a");
      link.href=attachment.url;
      link.download=attachment.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
    };
    document.body.appendChild(overlay);
    closeButton.focus();
    let closed=false;
    let loading;
    let pdf;
    let observer;
    let scrollTimer;
    let imageUrl;
    let currentPage=1;
    const pages=[];
    const buttons=[];
    const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let opening;
    function attachmentTransform() {
      if(!trigger?.isConnected)return null;
      const origin=trigger.getBoundingClientRect();
      const target=viewer.getBoundingClientRect();
      if(!origin.width || !origin.height || !target.width || !target.height)return null;
      const x=origin.left+origin.width/2-target.left-target.width/2;
      const y=origin.top+origin.height/2-target.top-target.height/2;
      return "translate("+x+"px,"+y+"px) scale("+origin.width/target.width+","+origin.height/target.height+")";
    }
    if(trigger && !reduce){
      viewer.style.animation="none";
      const transform=attachmentTransform();
      if(transform){
        opening=viewer.animate([
          {transform,opacity:.25,borderRadius:"999px",filter:"blur(3px)"},
          {transform:"none",opacity:1,borderRadius:"24px",filter:"blur(0)"}
        ],{duration:450,easing:"cubic-bezier(.16,1,.3,1)"});
      }
    }

    function close() {
      if(closed)return;
      closed=true;
      clearTimeout(scrollTimer);
      observer?.disconnect();
      document.removeEventListener("keydown",keydown,true);
      loading?.destroy().catch(()=>{});
      if(imageUrl)URL.revokeObjectURL(imageUrl);
      opening?.cancel();
      const transform=!reduce && attachmentTransform();
      if(transform){
        viewer.style.animation="none";
        viewer.animate([
          {transform:"none",opacity:1,borderRadius:"24px"},
          {transform,opacity:0,borderRadius:"999px"}
        ],{duration:250,easing:"cubic-bezier(.4,0,.8,1)",fill:"forwards"})
          .finished.then(()=>overlay.remove(),()=>overlay.remove());
      }else{
        viewer.classList.add("is-closing");
        setTimeout(()=>overlay.remove(),reduce?0:250);
      }
      if(closeActive===close)closeActive=null;
      previousFocus?.focus();
    }
    function keydown(event) {
      if(event.key==="Escape"){event.preventDefault();close();}
      if(event.key==="Tab"){
        const focusable=[...viewer.querySelectorAll("button:not(:disabled)")];
        const first=focusable[0], last=focusable.at(-1);
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
      }
    }
    closeActive=close;
    closeButton.onclick=close;
    overlay.onclick=event=>{if(event.target===overlay)close();};
    document.addEventListener("keydown",keydown,true);

    function updatePage(number) {
      currentPage=number;
      metadata.textContent=text("Page "+number+" of "+pages.length,"صفحة "+number+" من "+pages.length);
      buttons.forEach((button,index)=>{
        button.classList.toggle("active",index===number-1);
        button.setAttribute("aria-current",index===number-1?"page":"false");
      });
      previous.disabled=number<=1;
      next.disabled=number>=pages.length;
    }
    function goToPage(number) {
      const page=pages[number-1];
      if(!page)return;
      area.scrollTo({top:page.offsetTop-12,behavior:reduce?"auto":"smooth"});
      updatePage(number);
    }
    previous.onclick=()=>goToPage(currentPage-1);
    next.onclick=()=>goToPage(currentPage+1);
    area.addEventListener("scroll",()=>{
      clearTimeout(scrollTimer);
      scrollTimer=setTimeout(()=>{
        const bounds=area.getBoundingClientRect();
        let best=currentPage,visible=0;
        pages.forEach((page,index)=>{
          const rect=page.getBoundingClientRect();
          const height=Math.max(0,Math.min(rect.bottom,bounds.bottom)-Math.max(rect.top,bounds.top));
          if(height>visible){visible=height;best=index+1;}
        });
        if(pages.length)updatePage(best);
      },100);
    });

    metadata.textContent=text("Loading…","جارٍ التحميل…");
    area.innerHTML='<div class="qpv-empty"></div>';
    area.firstChild.textContent=text("Loading document…","جارٍ تحميل المستند…");
    try {
      const blob=window.StockFlowBackend?.getAttachmentBlob
        ? await window.StockFlowBackend.getAttachmentBlob(attachment.url)
        : await fetch(attachment.url).then(response=>{
            if(!response.ok)throw new Error("Could not read file");
            return response.blob();
          });
      if(closed)return;
      if(/^image\/(png|jpeg|gif|webp|bmp|avif)$/i.test(blob.type)){
        imageUrl=URL.createObjectURL(blob);
        const image=document.createElement("img");
        image.className="qpv-image";
        image.src=imageUrl;
        image.alt=attachment.name;
        area.replaceChildren(image);
        metadata.textContent=attachment.size||text("Image","صورة");
        return;
      }
      const library=await loadPdfLibrary();
      if(closed)return;
      loading=library.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false});
      pdf=await loading.promise;
      if(closed)return;
      area.replaceChildren();
      const firstPage=await pdf.getPage(1);
      if(closed)return;
      const firstViewport=firstPage.getViewport({scale:1});
      for(let number=1;number<=pdf.numPages;number++){
        const button=document.createElement("button");
        button.type="button";
        button.className="qpv-page-button";
        button.textContent=number;
        button.setAttribute("aria-label",text("Page ","صفحة ")+number);
        button.onclick=()=>goToPage(number);
        buttons.push(button);
        sidebar.appendChild(button);
        const wrapper=document.createElement("div");
        wrapper.className="qpv-page";
        wrapper.dataset.page=number;
        const sheet=document.createElement("div");
        sheet.className="qpv-page-canvas";
        sheet.style.aspectRatio=firstViewport.width+"/"+firstViewport.height;
        const footer=document.createElement("div");
        footer.className="qpv-page-footer";
        footer.textContent=number;
        wrapper.append(sheet,footer);
        area.appendChild(wrapper);
        pages.push(wrapper);
      }
      observer=new IntersectionObserver(entries=>{
        entries.forEach(async entry=>{
          if(!entry.isIntersecting||closed)return;
          const wrapper=entry.target;
          observer.unobserve(wrapper);
          try {
            const page=await pdf.getPage(Number(wrapper.dataset.page));
            if(closed)return;
            const viewport=page.getViewport({scale:1.5});
            const canvas=document.createElement("canvas");
            canvas.width=Math.ceil(viewport.width);
            canvas.height=Math.ceil(viewport.height);
            wrapper.firstChild.style.aspectRatio=viewport.width+"/"+viewport.height;
            wrapper.firstChild.appendChild(canvas);
            await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
          }catch(error){
            if(!closed)wrapper.firstChild.textContent=text("Unable to display page","تعذر عرض الصفحة");
          }
        });
      },{root:area,rootMargin:"300px"});
      pages.forEach(page=>observer.observe(page));
      updatePage(1);
    }catch(error){
      if(closed)return;
      area.innerHTML='<div class="qpv-empty"></div>';
      area.firstChild.textContent=text("Unable to open the document. You can download it using the file icon above.","تعذر فتح المستند. يمكنك تحميله من أيقونة الملف أعلاه.");
      metadata.textContent=text("Error loading document","تعذر تحميل المستند");
    }
  };
})();

