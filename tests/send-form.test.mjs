import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
// Execute the actual browser handler with a minimal form fixture and a delayed
// API boundary; this does not contact production or load Three.js.
const source=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');
const handler=source.match(/^\$\('sendForm'\)\.onsubmit=.+$/m)?.[0];
assert.ok(handler,'send handler missing');
function fixture(){
 let release, reject, attempts=0, messages=0;
 const button={disabled:false},form={onsubmit:null,reset(){},querySelector(){return button}},fields={sendForm:form,messageText:{value:'hello'},senderName:{value:'test'},anonymous:{checked:false,onchange(){}},publicConsent:{checked:true},sendDialog:{close(){}},sendError:{textContent:''}};
 const ctx=vm.createContext({$:key=>fields[key],id:'test',api:()=>{attempts++;return new Promise((r,j)=>{release=()=>{messages++;r({})};reject=()=>j(Error('network error'))})},refresh:async()=>{},toast:()=>{}});
 vm.runInContext(handler,ctx);
 return {submit:()=>form.onsubmit({preventDefault(){}}),release:()=>release(),reject:()=>reject(),attempts:()=>attempts,messages:()=>messages,button,fields};
}
test('two submissions while the first request is pending invoke the posting API once',async()=>{
 const f=fixture(),first=f.submit(),second=f.submit();
 assert.equal(f.attempts(),1);assert.equal(f.button.disabled,true);
 f.release();await Promise.all([first,second]);assert.equal(f.messages(),1);assert.equal(f.button.disabled,false);
});
test('failed send unlocks the form for a deliberate retry',async()=>{
 const f=fixture(),first=f.submit();f.reject();await first;
 assert.equal(f.fields.sendError.textContent,'network error');assert.equal(f.button.disabled,false);
 const retry=f.submit();assert.equal(f.attempts(),2);f.release();await retry;assert.equal(f.messages(),1);
});
