import React,{useEffect,useRef,useState} from 'react';
import {Plus,Users} from 'lucide-react';

export function invitationLink(origin,token){
 if(typeof token!=='string'||! /^[a-f0-9]{64}$/i.test(token))throw Error('Invitation could not be generated. Please try again.');
 const url=new URL('/partner/activate',origin);url.searchParams.set('invite',token);return url.href
}
export function isPartnerActivation(path){return path.replace(/\/+$/,'')==='/partner/activate'}
export function activationToken(search){const token=new URLSearchParams(search).get('invite')||'';return /^[a-f0-9]{64}$/i.test(token)?token.toLowerCase():''}

export default function PartnerInvitations({api,notify,Button,Field}){
 const [partners,setPartners]=useState([]),[invite,setInvite]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const inviteInput=useRef(null);
 async function refresh(){setLoading(true);try{setPartners(await api('/admin/partners'));setError('')}catch(e){setError(e.message||'Could not load partners')}finally{setLoading(false)}}
 useEffect(()=>{refresh()},[]);
 async function create(e){e.preventDefault();if(busy)return;const form=e.currentTarget,body=Object.fromEntries(new FormData(form));setBusy(true);setError('');setInvite('');try{const data=await api('/admin/partners/invite','POST',body);setInvite(invitationLink(window.location.origin,data.token));notify('48-hour one-time partner invitation generated');form.reset()}catch(e){setError(e.message||'Could not create invitation')}finally{setBusy(false)}}
 async function copy(){try{await navigator.clipboard.writeText(invite);notify('Invitation copied')}catch{inviteInput.current?.focus();inviteInput.current?.select();notify('Link selected. Copy it manually.')}} 
 async function toggle(p){setBusy(true);setError('');try{await api('/admin/partners/'+p.id,'PUT',{active:!p.partner_access});await refresh();notify(p.partner_access?'Partner access revoked':'Partner access enabled')}catch(e){setError(e.message||'Could not update access')}finally{setBusy(false)}}
 return <div className="surface panel partner-admin">
  <div className="section-title"><div><span className="kicker">PARTNER ONBOARDING</span><h2>Collaborating supermarkets</h2><p className="muted">Invite an owner only after your collaboration is agreed. Public supermarket registration is disabled.</p></div><span className="pill good">{partners.filter(p=>p.partner_access).length} active</span></div>
  <form className="inline-form" onSubmit={create}><Field label="Store owner name" name="name" required/><Field label="Owner email" type="email" name="email" required/><Button type="submit" primary disabled={busy} icon={Plus}>{busy?'Please wait…':'Create invitation'}</Button></form>
  {error&&<p role="alert" className="danger">{error}</p>}
  {invite&&<div className="inset stack"><strong>Private invitation link — valid for 48 hours</strong><input ref={inviteInput} aria-label="Private invitation link" value={invite} readOnly onFocus={e=>e.target.select()}/><Button type="button" onClick={copy}>Copy invitation link</Button><p className="small muted">An email is not sent automatically. Share the complete private link with the approved owner yourself. Creating a new invitation for the same address invalidates the old link. The owner can redeem it once to set a password.</p></div>}
  <div className="section-title"><h3>Partner accounts</h3><Button type="button" disabled={busy||loading} onClick={refresh}>Refresh</Button></div>
  {loading?<p className="muted">Loading partner accounts…</p>:!partners.length?<p className="muted">No activated partner accounts yet.</p>:partners.map(p=><div className="list-row" key={p.id}><Users size={20}/><div style={{flex:1}}><strong>{p.name}</strong><p className="small muted">{p.email}</p></div><span className={'pill '+(p.partner_access?'good':'bad')}>{p.partner_access?'Active':'Inactive'}</span><Button type="button" disabled={busy} onClick={()=>toggle(p)}>{p.partner_access?'Revoke access':'Enable access'}</Button></div>)}
 </div>
}
