(()=>{
  function syncTheme(){
    let theme=new URLSearchParams(location.search).get('theme');
    try{
      theme=window.frameElement?parent.document.body.getAttribute('data-theme'):theme||localStorage.getItem('stockflow_theme');
    }catch{}
    document.documentElement.dataset.theme=theme==='dark'?'dark':'light';
  }
  syncTheme();
  if(window.frameElement){
    const observer=new MutationObserver(syncTheme);
    observer.observe(parent.document.body,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  }
  window.addEventListener('storage',syncTheme);
})();
