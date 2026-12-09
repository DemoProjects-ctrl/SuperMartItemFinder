import React,{useState} from 'react';
import {Download} from 'lucide-react';
import {downloadPlan} from './plan-export.js';
export default function PlanDownload({layout,branchName,floorName='Ground floor',status='Working layout — verify before use',notify}){
 const [busy,setBusy]=useState(''),[error,setError]=useState('');
 async function download(kind){setBusy(kind);setError('');try{await downloadPlan(layout,branchName,floorName,status,kind);notify?.('Download prepared')}catch(e){setError(e.message||'Download could not be prepared')}finally{setBusy('')}}
 return <div className="inset stack"><div><strong>Download floor plan</strong><p className="small muted">Share a labelled map and exact rack directory. Downloads reflect this {status.startsWith('Generated')?'preview':'floor in the editor'}; they do not publish it.</p></div><div className="row-actions">{[['pdf','PDF (map + directory)'],['png','PNG map'],['xlsx','Excel rack directory']].map(([kind,label])=><button key={kind} className="btn" type="button" disabled={!!busy} onClick={()=>download(kind)}><Download size={16}/>{busy===kind?'Preparing…':label}</button>)}</div>{error&&<p className="danger" role="alert">{error}</p>}</div>
}
