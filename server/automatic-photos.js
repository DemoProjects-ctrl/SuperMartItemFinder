import sharp from 'sharp';
import {downloadAutoAsset,validateAsset} from './master-photos.js';
import {verifyPhoto} from './photo-review.js';

// No paid image generation: true catalogue photographs, verified before publication.
export class PhotoRetry extends Error {
 constructor(message,minutes=30){super(message);this.minutes=minutes}
}
export async function compressProductPhoto(bytes,{maxSide=1000,targetBytes=140000}={}){
 const input=sharp(bytes,{failOn:'error',limitInputPixels:16000000});
 const meta=await input.metadata();
 if(!meta.width||!meta.height||Math.min(meta.width,meta.height)<100||!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)throw Error('Unsupported or low-resolution photo');
 // Preserve the actual packaging, orientation, proportions and colours. Do not erase labels or upscale.
 for(const [scale,quality] of [[1,86],[1,78],[.85,78],[.70,74]]){
  const side=Math.round(maxSide*scale);
  const output=await sharp(bytes,{failOn:'error',limitInputPixels:16000000}).rotate().resize(side,side,{fit:'inside',withoutEnlargement:true}).webp({quality,effort:3}).toBuffer();
  if(output.length<=targetBytes||scale===.70&&output.length<=750000)return validateAsset('data:image/webp;base64,'+output.toString('base64'));
 }
 throw Error('Photo could not be compressed safely');
}
export async function fetchAutomaticPhoto(url,request=fetch){
 const bytes=await downloadAutoAsset(url,request,5*1024*1024);
 if(!bytes)return null;
 try{return await compressProductPhoto(bytes)}catch{return null}
}
const licensed=r=>!!r?.imageCreditUrl&&!!r?.imageLicenseUrl&&/^(?:CC BY(?:-SA)?(?: [\d.]+)?|CC0|Public Domain)$/i.test(r.imageLicense||'');
export async function automaticPhotoPipeline(db,p,result,asset,{verify=verifyPhoto}={}){
 if(!result||!asset||!licensed(result))return {result:null,asset:null};
 // Exact curated unbranded food photos are illustrative, not guesses at branded packages.
 if(result.curatedGeneric===true&&!p.brand)return {result:{...result,reviewOnly:false,imageMatch:'generic product photograph'},asset};
 const gate=(await db.query("SELECT next_at>now() AS blocked FROM product_image_gate WHERE provider='vision'")).rows[0];
 if(gate?.blocked)throw new PhotoRetry('Photo verification temporarily paused',30);
 const verified=await verify(p,asset);
 if(['unavailable','not_configured'].includes(verified.status)){
  await db.query("INSERT INTO product_image_gate VALUES('vision',now()+interval '30 minutes') ON CONFLICT(provider) DO UPDATE SET next_at=EXCLUDED.next_at");
  throw new PhotoRetry('Photo verification unavailable; retry scheduled',30);
 }
 if(verified.status!=='match')return {result:null,asset:null};
 return {result:{...result,reviewOnly:false,imageMatch:'AI-verified reference photograph'},asset};
}
