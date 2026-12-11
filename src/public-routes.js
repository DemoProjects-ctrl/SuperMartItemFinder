// Public navigation has no role labels. Legacy URLs are accepted only as redirects.
export function checkpointQuery(search=''){
 const p=new URLSearchParams(search),store=p.get('store'),checkpoint=p.get('checkpoint');
 if(!store||!checkpoint||store.length>240||checkpoint.length>240)return '';
 return '?'+new URLSearchParams({store,checkpoint}).toString();
}
export function publicRoute(path,search='',hasSession=false){
 const normalized=path.replace(/\/+$/,'')||'/';
 const p=new URLSearchParams(search),checkpoint=checkpointQuery(search);
 if(normalized==='/customer/login'||normalized==='/customer/register')return {redirect:normalized.endsWith('/register')?'/register'+search:'/login'+search};
 if(normalized==='/customer')return {redirect:'/shop'+checkpoint};
 if(normalized==='/'&&(p.has('verify')||p.has('reset')))return {redirect:'/login'+search};
 if(normalized==='/'&&checkpoint)return {redirect:(hasSession?'/shop':'/login')+checkpoint};
 if(normalized==='/shop'&&!hasSession)return {redirect:'/login'+checkpoint};
 if(normalized==='/')return {view:'landing'};
 if(normalized==='/login'||normalized==='/register')return {view:'account'};
 if(['/help','/privacy','/terms','/photo-credits'].includes(normalized))return {view:normalized.slice(1)};
 if(normalized==='/shop')return {view:'shop'};
 return {view:'not-found'};
}
