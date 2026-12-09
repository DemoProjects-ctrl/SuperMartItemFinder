// Publish self-hosted PDF.js assets from the pinned npm dependency at build time.
import {mkdir,copyFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
const pkg='node_modules/pdfjs-dist',out='public/pdfjs';
await mkdir(out,{recursive:true});
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])await copyFile(join(pkg,'build',file),join(out,file));
await copyFile(join(pkg,'LICENSE'),join(out,'LICENSE'));
for(const dir of ['standard_fonts','cmaps','iccs','wasm'])await cp(join(pkg,dir),join(out,dir),{recursive:true});
