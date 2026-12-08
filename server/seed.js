export const fixtures=[
{id:'entry',type:'entrance',name:'Entrance',x:9,y:13,w:2,h:1},
{id:'s1',type:'shelf',name:'A1 · Produce',x:2,y:2,w:3,h:4,rows:4,cols:4,zone:'Fresh food'},
{id:'s2',type:'shelf',name:'A2 · Pantry',x:8,y:2,w:3,h:4,rows:4,cols:5,zone:'Groceries'},
{id:'s3',type:'shelf',name:'A3 · Breakfast',x:14,y:2,w:3,h:4,rows:3,cols:4,zone:'Groceries'},
{id:'s4',type:'shelf',name:'B1 · Dairy',x:2,y:8,w:3,h:3,rows:4,cols:4,zone:'Chilled'},
{id:'s5',type:'shelf',name:'B2 · Snacks',x:8,y:8,w:3,h:3,rows:3,cols:4,zone:'Groceries'},
{id:'s6',type:'shelf',name:'B3 · Household',x:14,y:8,w:3,h:3,rows:4,cols:4,zone:'Home'},
{id:'cash',type:'checkout',name:'Checkout',x:15,y:12,w:4,h:1},{id:'exit',type:'exit',name:'Exit',x:19,y:13,w:1,h:1}];
export const seedProducts=[
['Bananas','Fresh','Produce','',49,32,'s1',1,1,'🍌'],['Apples','Orchard','Produce','',129,24,'s1',2,2,'🍎'],['Basmati Rice 1kg','Classic','Pantry','8901000000011',119,18,'s2',2,3,'🍚'],['Sugar 1kg','Daily','Pantry','8901000000028',45,26,'s2',3,2,'🧂'],['Rolled Oats','Morning','Breakfast','8901000000035',175,12,'s3',1,2,'🥣'],['Whole Milk 500ml','Fresh Dairy','Dairy','8901000000042',32,20,'s4',2,1,'🥛'],['Eggs 6 pack','Farm Fresh','Dairy','',65,15,'s4',3,2,'🥚'],['Potato Chips','Crunch','Snacks','8901000000059',30,0,'s5',1,1,'🍟'],['Chocolate','Cocoa','Snacks','',55,14,'s5',2,3,'🍫'],['Dish Soap','Clean Home','Household','',99,7,'s6',2,2,'🧼'],['Bread','Morning','Breakfast','',45,16,'s3',2,2,'🍞'],['Tomatoes','Fresh','Produce','',40,18,'s1',3,1,'🍅']];
export async function seed(pool){
 const measured={width:20,height:14,unit:'m',ceilingHeight:3.3,fixtures:fixtures.map(f=>({...f,z:f.type==='shelf'?1.8:f.type==='checkout'?1.05:.05})),levels:['Zone','Shelf','Row','Column']};
 for(const [i,name,area,lat,lng] of [[1,'Fresh basket','Central Anantapur',14.6819,77.6006],[2,'Daily Mart','Ram Nagar, Anantapur',14.6901,77.608],[3,'Greenway Market','Clock Tower, Anantapur',14.675,77.592]]){
 const id='demo-'+i;await pool.query('INSERT INTO stores(id,name,address,city,country,lat,lng,status,demo,layout,currency) VALUES($1,$2,$3,$4,$5,$6,$7,$8,true,$9,$10) ON CONFLICT DO NOTHING',[id,name,area,'Anantapur','India',lat,lng,'approved',JSON.stringify(measured),'INR']);
 await pool.query("UPDATE stores SET layout=$1 WHERE id=$2 AND demo=true AND layout->>'unit' IS NULL",[JSON.stringify(measured),id]);
 for(const [j,p] of seedProducts.entries()){const [name,brand,category,barcode,price,qty,shelf,row,col,emoji]=p;await pool.query('INSERT INTO products(id,store_id,data) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id+'-'+j,id,JSON.stringify({name,brand,category,barcode,price:price+(i-1)*3,quantity: j===7&&i>1?23:qty,emoji,image:'',description:name+' — demo catalog item',locations:[{shelf,row,col,quantity:j===7&&i>1?23:qty}]})])}
 }
}
