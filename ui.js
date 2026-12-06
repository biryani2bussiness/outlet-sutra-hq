'use strict';
const backend=location.origin==="https://biryani2bussiness.github.io"?"https://outlet-sutra-scout.outletsutra.workers.dev":"";
const sections=[["overview","Overview","Live numbers and the next decision."],["agents","Command & agents","Scout and Verification in one place."],["sales","Sales & marketing","Internal queue only. Campaigns and outreach are not connected."],["partners","Partners & launches","Partner onboarding is outside the current Scout rollout."],["ops","Brand & outlet ops","Outlet operations are not yet connected to this workspace."],["finance","Growth & finance","No orders, payouts or revenue figures have been connected."],["audit","Connections & audit","Source limits, worker status and evidence history."]];
const $=s=>document.querySelector(s);
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time=x=>x?new Date(x).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'})+' IST':'';
const labels={discovered:'Discovered',in_verification:'In verification',sales_ready:'Ready for Sales',not_fit:'Not a fit'};
function link(raw,title){
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)return '';return '<a rel="noopener noreferrer" target="_blank" href="'+e(u.href)+'">'+e(title)+'</a>';}catch{return '';}
}
let credential='', data=null, page=0, salesPage=0, viewToken=0, reviewId=null, loggedIn=false, busy=false;
const route=()=>{const a=(location.hash.slice(1)||'overview').split('/'), type=sections.some(x=>x[0]===a[0])?a[0]:'overview';return {type,sub:['scout','verification','all'].includes(a[1])?a[1]:'all'};};
function api(path,opts={}){
 const headers={...(opts.headers||{}),'X-Outlet-Sutra-HQ':'v1'};
 if(credential)headers.Authorization=credential;
 return fetch(backend+path,{...opts,headers,credentials:backend?'omit':'same-origin',cache:'no-store',redirect:'error'});
}
const evts=(xs,empty='No saved events yet.')=>xs.length?xs.map(x=>'<div class="evt"><small>'+e(time(x.at))+'</small><p>'+e(x.note)+'</p></div>').join(''):'<p class="hint">'+e(empty)+'</p>';
function cards(s,opt){
 const opened=new Set([...(opt==='sales'?$('#sales-records'):$('#records')).querySelectorAll('details[open]')].map(d=>d.dataset.id));
 return s.records.filter(c=>opt!=='sales'||c.stage==='sales_ready').map(c=>{
 const v=c.evidence.verification||{}, o=c.evidence.ownerReview||{}, ld=c.evidence.discovery||{};
 const plat=(v.platforms||[]).filter(p=>p.status==='listed');
 const orig=(ld.originalSources||[]).map(z=>link(z.url,z.publisher||'Evidence')).filter(Boolean);
 return '<details data-id="'+e(c.id)+'" '+(opened.has(c.id)?'open':'')+'><summary class="split"><strong>'+e(c.name)+' · '+e(c.zone)+'</strong><span class="chip">'+e(labels[c.stage])+'</span></summary><p>'+link(c.source_url,'Original source')+' '+orig.join(' · ')+'</p><p>'+e(v.detail||ld.proof||'Waiting for verification.')+'</p><p><b>Confirmed public listings:</b> '+(plat.map(p=>link(p.url,p.platform)).join(' · ')||'None confirmed in this record.')+'</p><p><b>Orderability:</b> '+e(v.orderability||'Not verified')+' · <b>Ownership:</b> '+e(v.ownership||'Not verified')+'</p>'+(o.evidence?.contact?'<p><b>Published business contact:</b> '+e(o.evidence.contact.value)+' · '+link(o.evidence.contact.source,'Evidence')+'</p>':'')+(c.queued_at?'<p><b>Internal Sales queue:</b> '+e(time(c.queued_at))+' · No outreach sent.</p>':'')+(c.checked_at?'<button type="button" data-review="'+e(c.id)+'">Review evidence</button>':'')+'</details>';
 }).join('')||'<p class="hint">No records in this view.</p>';
}
function draw(){
 const r=route(), s=data;
 const [,title,desc]=sections.find(x=>x[0]===r.type);
 $('#title').textContent=title;$('#description').textContent=desc;
 document.querySelectorAll('[data-view]').forEach(a=>a.toggleAttribute('data-active',a.dataset.view===r.type));
 document.querySelectorAll('[data-view]').forEach(a=>a.setAttribute('aria-current',a.dataset.view===r.type?'page':'false'));
 document.querySelectorAll('.frame').forEach(n=>n.hidden=n.id!=='view-'+r.type);
 document.querySelectorAll('[data-tab]').forEach(a=>a.setAttribute('aria-current',a.dataset.tab===r.sub?'page':'false'));
 if(!s)return;
 $('#timestamp').textContent=(s.enabled?'Cloud workers enabled':'Cloud workers paused')+' · Last synced '+time(s.checkedAt);
 const totals=s.totals||[], d=totals.find(x=>x.kind==='discovery_saved'), v=totals.find(x=>x.kind==='verification_saved');
 $('#counts').innerHTML=Object.entries(labels).map(([k,t])=>'<a href="'+(k==='sales_ready'?'#sales':k==='in_verification'?'#agents/verification':k==='discovered'?'#agents/scout':'#agents/all')+'"><b>'+e(s.counts[k]||0)+'</b>'+e(t)+'</a>').join('');
 $('#summary').innerHTML='<p><b>'+e(d?.screened||0)+'</b> source listings checked · <b>'+e(d?.fresh||0)+'</b> new records · <b>'+e(v?.runs||0)+'</b> verification checks in the last 24h.</p>';
 $('#overview-activity').innerHTML=evts(s.events.slice(0,5));
 const runner=(kind,title,caption)=>{const b=s.backlog||[];const c=n=>b.find(x=>x.kind===kind&&x.state===n)?.n||0;
 return '<article class="box"><h2>'+title+'</h2><p>'+caption+'</p><p><b>'+e(c('running'))+'</b> running · '+e(c('queued'))+' queued · '+e(c('failed'))+' failed</p></article>';};
 const cs=s.scout||{}, mode={scanning:'Scanning now',queued:'Next scan queued',daily_limit:'Daily request limit reached',source_backoff:'Source retry pending',coverage_complete:'Available source pages checked',paused:'Paused',ready:'Ready to scan'}[cs.state]||'Checking scanner';
 const label=mode+(cs.activeSource?' · '+cs.activeSource:'')+(Number.isInteger(cs.nextOffset)&&(cs.state==='scanning'||cs.state==='queued')?' · page '+(1+Math.floor(cs.nextOffset/50)):'');
 const next=cs.nextAt?' Next eligible check: '+time(cs.nextAt)+'.':'';
 $('#agentcards').innerHTML=runner('discover','Scout Discovery',e(label)+'. '+e(next)+' '+e(cs.attemptsToday??0)+' of '+e(cs.dailyLimit??180)+' page requests today.')+runner('verify','Verification Worker','Checks evidence. Owner approval is needed for Sales.');
 $('#agent-log-title').textContent=r.sub==='verification'?'Verification activity':r.sub==='scout'?'Scout activity':'Live worker activity';
 $('#agent-log').innerHTML=evts((r.sub==='verification'?s.verificationEvents:r.sub==='scout'?s.scoutEvents:s.events).slice(0,8));
 $('#audit-log').innerHTML='<p><b>Connected:</b> Outlet Sutra’s Cloudflare worker, queues and database. <b>Not connected:</b> outreach, onboarding and payouts.</p>'+evts(s.events);
 if(r.type==='agents'){
 const select=$('#zone'), z=select.value;const zoneOptions=['all',...s.zones];
 if([...select.options].map(x=>x.value).join('|')!==zoneOptions.join('|')){
 select.innerHTML='<option value="all">All areas</option>'+s.zones.map(x=>'<option>'+e(x)+'</option>').join('');select.value=zoneOptions.includes(z)?z:'all';
 }
 $('#records').innerHTML=cards(s,'agents');$('#page').textContent='Page '+(page+1)+' · '+s.recordCount+' matching records';$('#prev').disabled=!page;$('#next').disabled=(page+1)*25>=s.recordCount;
 }
 if(r.type==='sales'){
 $('#sales-records').innerHTML=cards(s,'sales');$('#sales-page').textContent='Page '+(salesPage+1)+' · '+s.recordCount+' handoffs';$('#sales-prev').disabled=!salesPage;$('#sales-next').disabled=(salesPage+1)*25>=s.recordCount;
 }
}
function signed(active){
 loggedIn=active;$('#login').hidden=active;$('#workspace').hidden=!active;$('#logout').hidden=!active;
 $('#auth-label').textContent=active?'PRIVATE OWNER SESSION':'OWNER WORKSPACE';
 if(!active){data=null;credential='';$('#loginform').elements.password.value='';for(const selector of ['#records','#sales-records','#overview-activity','#agent-log','#audit-log','#counts','#summary','#who','#formstatus'])$(selector).textContent='';$('#reviewform').reset();if($('#review').open)$('#review').close();}
}
async function refresh({probe=false}={}){
 if(!loggedIn&&!probe)return;
 const seq=++viewToken, r=route(), q=new URLSearchParams({stage:r.type==='sales'?'sales_ready':r.type==='agents'?$('#stage').value:'all',zone:r.type==='agents'?$('#zone').value:'all',q:r.type==='agents'?$('#search').value:'',page:r.type==='sales'?salesPage:r.type==='agents'?page:0});
 try{
 const result=await api('/api/state?'+q);
 if(seq!==viewToken)return;
 if(result.status===401){
 signed(false);if(probe)$('#login-status').textContent='Sign in with your Scout dashboard credentials.';return;
 }
 if(!result.ok)throw Error();
 data=await result.json();if(seq!==viewToken)return;signed(true);draw();
 }catch{if(seq===viewToken){(loggedIn?$('#timestamp'):$('#login-status')).textContent='HQ backend could not be reached. Please retry.';}}
}
const form=$('#loginform');
form.addEventListener('submit',async evt=>{
 evt.preventDefault();if(busy)return;busy=true;const f=new FormData(form);
 try{credential='Basic '+btoa(String(f.get('username'))+':'+String(f.get('password')));$('#login-status').textContent='Checking owner access…';await refresh({probe:true});}
 catch{$('#login-status').textContent='Please enter the dashboard username and password.';}
 finally{form.elements.password.value='';busy=false;}
});
$('#logout').onclick=()=>{viewToken++;signed(false);$('#login-status').textContent='Signed out of this HQ session.';};
window.addEventListener('hashchange',()=>{page=0;salesPage=0;const r=route();$('#stage').value=r.sub==='verification'?'in_verification':r.sub==='scout'?'discovered':'all';draw();refresh();});
$('#stage').onchange=$('#zone').onchange=()=>{page=0;refresh();};
let debounce;$('#search').oninput=()=>{page=0;clearTimeout(debounce);debounce=setTimeout(()=>refresh(),220);};
$('#prev').onclick=()=>{if(page){page--;refresh();}};$('#next').onclick=()=>{page++;refresh();};$('#sales-prev').onclick=()=>{if(salesPage){salesPage--;refresh();}};$('#sales-next').onclick=()=>{salesPage++;refresh();};
const review=$('#reviewform'), dialog=$('#review');
const openReview=evt=>{
 const btn=evt.target.closest('button[data-review]');if(!btn)return;reviewId=btn.dataset.review;
 const record=data?.records.find(x=>x.id===reviewId);if(!record)return;
 review.reset();$('#who').textContent=record.name;$('#formstatus').textContent='';$('#ready-fields').hidden=true;dialog.showModal();
};
$('#records').addEventListener('click',openReview);$('#sales-records').addEventListener('click',openReview);
review.elements.state.onchange=()=>{$('#ready-fields').hidden=review.elements.state.value!=='sales_ready';};
$('#cancel').onclick=()=>dialog.close();
review.addEventListener('submit',async evt=>{
 evt.preventDefault();const f=new FormData(review), submit=review.querySelector('button[type=submit]');submit.disabled=true;
 const b={id:reviewId,state:f.get('state'),note:f.get('note'),identity:[f.get('i1'),f.get('i2')],ownership:f.get('ownership'),menu:f.get('menu'),contact:{kind:f.get('kind'),value:f.get('value'),source:f.get('source')},singleBrand:f.has('singleBrand'),conflictsCleared:f.has('conflictsCleared'),confirmPublic:f.has('confirmPublic')};
 try{const r=await api('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});const j=await r.json();if(!r.ok)throw Error(j.error);dialog.close();refresh();}
 catch(err){$('#formstatus').textContent=err.message||'Review not saved.';}
 finally{submit.disabled=false;}
});
const initial=route();$('#stage').value=initial.sub==='verification'?'in_verification':initial.sub==='scout'?'discovered':'all';draw();setInterval(()=>refresh(),15000);