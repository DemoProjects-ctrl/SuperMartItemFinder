/* Apply the saved application theme before React mounts to avoid flashing. */
(function(){
  var r=document.documentElement,t='light';
  try{t=localStorage.getItem('mart-theme')==='dark'?'dark':'light'}catch(e){}
  r.dataset.theme=t;
  var m=document.querySelector('meta[name="theme-color"]');
  function update(){if(m)m.content=r.dataset.theme==='dark'?'#252533':'#e6e9f0'}
  update();new MutationObserver(update).observe(r,{attributes:true,attributeFilter:['data-theme']});
})();
