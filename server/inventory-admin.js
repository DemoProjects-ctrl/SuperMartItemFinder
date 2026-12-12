import crypto from 'node:crypto';

export const inventoryAdminSchema = `
ALTER TABLE stock_history ADD COLUMN IF NOT EXISTS action text NOT NULL DEFAULT 'adjusted';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS product_name text;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='reports'::regclass AND conname='reports_product_id_fkey' AND confdeltype<>'n') THEN
  ALTER TABLE reports DROP CONSTRAINT reports_product_id_fkey;
  ALTER TABLE reports ADD CONSTRAINT reports_product_id_fkey FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL;
 END IF;
 IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='growth_pickups'::regclass AND conname='growth_pickups_product_id_fkey' AND confdeltype<>'n') THEN
  ALTER TABLE growth_pickups DROP CONSTRAINT growth_pickups_product_id_fkey;
  ALTER TABLE growth_pickups ADD CONSTRAINT growth_pickups_product_id_fkey FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL;
 END IF;
 IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='growth_sponsors'::regclass AND conname='growth_sponsors_product_id_fkey' AND confdeltype<>'n') THEN
  ALTER TABLE growth_sponsors DROP CONSTRAINT growth_sponsors_product_id_fkey;
  ALTER TABLE growth_sponsors ADD CONSTRAINT growth_sponsors_product_id_fkey FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL;
 END IF;
END $$;
CREATE TABLE IF NOT EXISTS store_account_activity(
 store_id text NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
 user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('selected','searched','directions')),
 last_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(store_id,user_id,kind)
);
CREATE INDEX IF NOT EXISTS store_account_activity_recent ON store_account_activity(last_at);
`;

const fail=(status,message)=>Object.assign(new Error(message),{status});
const allowedModes=new Set(['delete','zero']);
export function inventoryRequest(body,role){
 const mode=body?.mode,all=body?.all===true;
 if(!allowedModes.has(mode)||typeof body?.all!=='boolean')throw fail(400,'Choose a stock action');
 if(!['owner','manager','inventory'].includes(role))throw fail(403,'Inventory access required');
 if(all&&role!=='owner'||mode==='delete'&&role==='inventory')throw fail(403,'Only authorized owners or managers can remove products; only owners can change the entire branch');
 if(all)return {mode,all,ids:[]};
 const ids=body.ids;
 if(!Array.isArray(ids)||!ids.length||ids.length>500||ids.some(id=>typeof id!=='string'||!id||id.length>100))throw fail(400,'Select 1–500 products');
 return {mode,all,ids:[...new Set(ids)].sort()};
}
const scope=(req)=>[req.user.id,req.params.id];
async function branchRole(db,req,access){
 await access(req,req.params.id);
 const row=(await db.query("SELECT CASE WHEN s.owner_id=$1 THEN 'owner' ELSE t.role END AS role FROM stores s LEFT JOIN staff t ON t.store_id=s.id AND t.user_id=$1 JOIN users u ON u.id=s.owner_id WHERE s.id=$2 AND u.partner_access=true FOR UPDATE OF s",scope(req))).rows[0];
 if(!row?.role)throw fail(403,'Branch access required');
 return row.role;
}
export async function inventoryPreview(db,storeId,request){
 const rows=(await db.query(`SELECT p.id,p.data->>'name' AS name,(p.data->>'quantity')::int AS quantity,p.data->>'updatedAt' AS version,
 EXISTS(SELECT 1 FROM growth_pickups r WHERE r.store_id=p.store_id AND r.product_id=p.id AND r.status IN ('requested','ready') AND r.expires>now()) AS reserved
 FROM products p WHERE p.store_id=$1 AND ($2::boolean OR p.id=ANY($3::text[])) ORDER BY p.id`,[storeId,request.all,request.ids])).rows;
 if(!request.all&&rows.length!==request.ids.length)throw fail(409,'Some selected products no longer exist in this branch. Refresh inventory.');
 const eligible=request.mode==='zero'?rows.filter(r=>r.quantity>0):rows;
 const blocked=eligible.filter(r=>r.reserved);
 const signature=crypto.createHash('sha256').update(JSON.stringify([storeId,request.mode,request.all,rows.map(r=>[r.id,r.quantity,r.version,r.reserved])])).digest('hex');
 return {rows:eligible,preview:{count:eligible.length,names:eligible.slice(0,5).map(r=>r.name),units:eligible.reduce((n,r)=>n+r.quantity,0),blocked:blocked.length,blockedNames:blocked.slice(0,5).map(r=>r.name),signature}};
}
export async function applyInventoryAction(db,storeId,request,expected,actor){
 const {rows,preview}=await inventoryPreview(db,storeId,request);
 if(typeof expected!=='string'||expected!==preview.signature)throw fail(409,'Inventory changed. Review a fresh preview before confirming.');
 if(preview.blocked)throw fail(409,'Resolve active pickup reservations before making this change.');
 if(!rows.length)return {count:0,units:0};
 const ids=rows.map(r=>r.id),action=request.mode==='delete'?'deleted':'stock_cleared';
 await db.query("INSERT INTO stock_history(store_id,product_id,name,old_qty,new_qty,actor,action) SELECT store_id,id,data->>'name',(data->>'quantity')::int,0,$3,$4 FROM products WHERE store_id=$1 AND id=ANY($2::text[])",[storeId,ids,actor,action]);
 if(request.mode==='zero'){
  await db.query(`UPDATE products SET data=data||jsonb_build_object('quantity',0,'updatedAt',now(),'locations',COALESCE((SELECT jsonb_agg(l||'{"quantity":0}'::jsonb ORDER BY ord) FROM jsonb_array_elements(data->'locations') WITH ORDINALITY a(l,ord)),'[]'::jsonb)) WHERE store_id=$1 AND id=ANY($2::text[])`,[storeId,ids]);
 }else{
  await db.query("UPDATE reports r SET product_name=p.data->>'name' FROM products p WHERE r.store_id=$1 AND p.store_id=$1 AND r.product_id=p.id AND p.id=ANY($2::text[])",[storeId,ids]);
  await db.query("UPDATE growth_sponsors g SET data=g.data||jsonb_build_object('active',false,'productName',p.data->>'name') FROM products p WHERE g.store_id=$1 AND p.store_id=$1 AND g.product_id=p.id AND p.id=ANY($2::text[])",[storeId,ids]);
  await db.query("UPDATE retail_offers SET data=data||'{\"active\":false}'::jsonb WHERE store_id=$1 AND EXISTS(SELECT 1 FROM jsonb_array_elements(data->'items') i WHERE i->>'productId'=ANY($2::text[]))",[storeId,ids]);
  await db.query('DELETE FROM products WHERE store_id=$1 AND id=ANY($2::text[])',[storeId,ids]);
 }
 return {count:preview.count,units:preview.units};
}
export async function recordStoreActivity(q,userId,storeId,kind){
 if(!['selected','searched','directions'].includes(kind)||typeof storeId!=='string'||!storeId||storeId.length>100)return false;
 const r=await q(`INSERT INTO store_account_activity(store_id,user_id,kind) SELECT id,$2,$3 FROM stores s WHERE id=$1 AND status='approved' AND demo=false AND EXISTS(SELECT 1 FROM users u WHERE u.id=s.owner_id AND u.partner_access=true)
 ON CONFLICT(store_id,user_id,kind) DO UPDATE SET last_at=now() WHERE store_account_activity.last_at<now()-interval '5 minutes'`,[storeId,userId,kind]);
 return r.rowCount>0;
}
export const storeAccountsSql=`WITH activity AS (
 SELECT user_id,kind,last_at FROM store_account_activity WHERE store_id=$1 AND last_at>=now()-interval '90 days'
 UNION ALL SELECT user_id,'pickup',created_at FROM growth_pickups WHERE store_id=$1 AND created_at>=now()-interval '90 days'
 UNION ALL SELECT user_id,'report',created_at FROM reports WHERE store_id=$1 AND created_at>=now()-interval '90 days'
), grouped AS (
 SELECT user_id,max(last_at) AS last_at,array_agg(DISTINCT kind ORDER BY kind) AS kinds FROM activity GROUP BY user_id
)
SELECT u.id,u.name,u.email,u.verified,g.last_at,g.kinds,count(*) OVER()::int AS total FROM grouped g JOIN users u ON u.id=g.user_id WHERE u.role='customer'
 AND ($2='' OR strpos(lower(u.name),lower($2))>0 OR strpos(lower(u.email),lower($2))>0)
 ORDER BY g.last_at DESC,u.id LIMIT 50 OFFSET $3`;
export function registerInventoryAdmin(app,{pool,q,auth,customer,admin,access}){
 const transaction=async fn=>{const db=await pool.connect();try{await db.query('BEGIN');const result=await fn(db);await db.query('COMMIT');return result}catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}};
 app.post('/api/manage/stores/:id/inventory/preview',auth,async(req,res)=>{const result=await transaction(async db=>{const role=await branchRole(db,req,access);return (await inventoryPreview(db,req.params.id,inventoryRequest(req.body,role))).preview});res.json(result)});
 app.post('/api/manage/stores/:id/inventory/apply',auth,async(req,res)=>{const result=await transaction(async db=>{const role=await branchRole(db,req,access);const request=inventoryRequest(req.body,role);if(request.all&&req.body.confirmation!==(request.mode==='delete'?'DELETE ALL':'CLEAR ALL'))throw fail(400,'Enter the whole-branch confirmation phrase');return applyInventoryAction(db,req.params.id,request,req.body.signature,req.user.name)});res.json(result)});
 app.post('/api/stores/:id/activity',auth,customer,async(req,res)=>{await recordStoreActivity(q,req.user.id,req.params.id,'selected');res.json({ok:true})});
 app.get('/api/admin/stores/:id/accounts',auth,admin,async(req,res)=>{const offset=Math.max(0,Math.min(100000,Math.floor(Number(req.query.offset)||0))),term=String(req.query.q||'').trim().slice(0,240);const rows=(await q(storeAccountsSql,[req.params.id,term,offset])).rows;await q('INSERT INTO audit_events(actor,action,resource,status) VALUES($1,$2,$3,200)',[req.user.id,'VIEW branch accounts',req.params.id]);res.json({accounts:rows.map(({total,...row})=>row),total:rows[0]?.total||0,offset});});
 // Retention is enforced in reads and physically pruned at startup and daily.
 const prune=()=>q("DELETE FROM store_account_activity WHERE last_at<now()-interval '90 days'").catch(e=>console.warn('Store activity cleanup:',e.message));
 setInterval(prune,86400000).unref();
}
