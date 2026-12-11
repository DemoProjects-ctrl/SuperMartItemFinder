/* Showroom look: remembers the wall (accent) and moves a soft torch glow with the pointer. */
(function(){
  var r=document.documentElement;
  try{r.dataset.wall=localStorage.getItem('mart-wall')||'plaster'}catch(e){r.dataset.wall='plaster'}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||matchMedia('(pointer: coarse)').matches)return;
  var x=0,y=0,t=0;
  addEventListener('pointermove',function(e){x=e.clientX;y=e.clientY;if(!t)t=requestAnimationFrame(function(){r.style.setProperty('--mx',x+'px');r.style.setProperty('--my',y+'px');t=0})},{passive:true});
})();
