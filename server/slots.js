/* Where one slot sits on a rack, in the same metre units as the layout.
   The shopper stands on the "face" side. Slot 1 is on their left, so which end of the rack that is depends on the side:
   bottom face: slot 1 at plan-left; top face: plan-right; right face: slot 1 at the plan-bottom; left face: plan-top. */
export function rackFace(f){
  if(['left','right','top','bottom'].includes(f.accessSide))return f.accessSide;
  return f.w>=f.h?'bottom':'right';
}
export function slotSpot(f,loc){
  const cols=Math.max(1,f.cols||1),col=Math.min(cols,Math.max(1,loc?.col||1)),face=rackFace(f),t=(col-.5)/cols,horizontal=face==='top'||face==='bottom';
  let x,y,w,h;
  if(horizontal){w=f.w/cols;h=f.h;x=f.x+(face==='bottom'?f.w*t:f.w*(1-t));y=f.y+f.h/2}
  else{w=f.w;h=f.h/cols;x=f.x+f.w/2;y=f.y+(face==='right'?f.h*(1-t):f.h*t)}
  const edge=face==='bottom'?{x,y:f.y+f.h}:face==='top'?{x,y:f.y}:face==='right'?{x:f.x+f.w,y}:{x:f.x,y};
  return {x,y,w,h,face,edge,rect:{x:x-w/2,y:y-h/2,w,h}};
}
