import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const result=buildSync({entryPoints:[fileURLToPath(new URL('../src/PartnerInvitations.jsx',import.meta.url))],bundle:true,write:false,platform:'node',format:'cjs',external:['react','lucide-react']});
const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);
const {default:PartnerInvitations,invitationLink,activationToken,isPartnerActivation}=mod.exports;
test('admin invitation page renders without shopping-page context',()=>{
 const Button=({children,icon,primary,...props})=>React.createElement('button',props,children);
 const Field=({label,...props})=>React.createElement('label',null,label,React.createElement('input',props));
 const markup=renderToStaticMarkup(React.createElement(PartnerInvitations,{api:()=>{throw Error('Network not required to render')},notify:()=>{},Button,Field}));
 assert.match(markup,/Collaborating supermarkets/);assert.match(markup,/name="name"/);assert.match(markup,/name="email"/);assert.match(markup,/Create invitation/);assert.match(markup,/type="submit"/);assert.match(markup,/Loading partner accounts/);
});
test('generated one-time partner invitation carries its complete token and accepts trailing slash',()=>{
 const token='a1'.repeat(32),url=new URL(invitationLink('https://martitemfinder-production.up.railway.app',token));
 assert.equal(url.pathname,'/partner/activate');assert.equal(activationToken(url.search),token);assert.equal(isPartnerActivation(url.pathname+'/'),true);
 assert.equal(isPartnerActivation('/partner/login'),false);assert.equal(activationToken('?invite=broken'),'');assert.equal(activationToken(''),'');assert.throws(()=>invitationLink(url.origin,'broken'));
});
