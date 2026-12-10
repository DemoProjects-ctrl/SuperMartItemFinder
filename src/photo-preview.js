// A small, explicitly curated set of real unbranded photographs of the food itself.
// These are not package matches; verified catalogue photographs always take priority.
const key=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const previews=new Map([
 ['aashirvaad atta|aashirvaad','wheat-flour'],
 ['india gate rice|india gate','basmati'],
 ['tata salt|tata','salt'],
 ['amul milk|amul','milk']
]);
export function photoPreview(product){
 const name=key(product?.name),brand=key(product?.brand);
 // The India Gate brand has other varieties; only show basmati when explicitly described.
 if(name==='india gate rice'&&!/\bbasmati\b/i.test(String(product?.description||'')))return '';
 const asset=previews.get(name+'|'+brand);
 return asset?'/product-photo-preview/'+asset:'';
}
