// A small, explicitly curated set of real unbranded photographs of the food itself.
// These are not package matches; verified catalogue photographs always take priority.
const key=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const generic=new Map([['rice','rice'],['white rice','rice'],['raw rice','rice'],['basmati rice','basmati'],['wheat flour','wheat-flour'],['atta','wheat-flour'],['salt','salt'],['table salt','salt'],['potato','potato'],['potatoes','potato'],['egg','eggs'],['eggs','eggs'],['chicken eggs','eggs'],['milk','milk'],['tomato','tomato'],['tomatoes','tomato'],['apple','apple'],['red apple','apple'],['onion','onion'],['onions','onion'],['red onion','onion']]);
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
 const asset=previews.get(name+'|'+brand)||(!brand?generic.get(name):'');
 return asset?'/product-photo-preview/'+asset:'';
}

