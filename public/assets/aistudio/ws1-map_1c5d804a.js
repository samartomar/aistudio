// W03: the accepted setup map (Branches on select, Bloom on demand, Scan in the Details card), copied unchanged from
// .scratch/workbench-next-screens-20261205/study.js lines 226-718 at checkpoint e4eb0bf (owner decisions of 4-5 December
// 2026, decisions index "Workbench setup map"). Only the wrapper at the end is W03's: it mounts the map beside the list
// for the Individual User on Tools and bases (Q2 default) and re-mounts it when the saved choices it draws change, as the
// study's enterMap() does. The study's Preview adapter (plan-preview.mjs) is not carried (Q1).
// Known behaviours kept (wb/OWNER-QUESTIONS.md, "For awareness"): a member toggle also presses the list's fit check;
// node selection reads fit, details and Scan; the largest Framework adds many tab stops.
import {setupRequest} from '/approved/setup-host.js';
import {evidenceDetails} from '/approved/scan.js';
const pane = document.getElementById('ix-pane');
const frameworkSlots = new Map();
function mountSetupMap(root, host, previous) {
 const lifecycle = new AbortController();
 const signal = lifecycle.signal;
 const draft = host.draft;
 let edited = false;
 root.innerHTML = "<div class=\"tools\" aria-label=\"Map controls\"><div class=\"searchbox\"><input type=\"search\" placeholder=\"Find a framework item\" aria-label=\"Find a framework item\"><div class=\"matches\"></div></div><button data-camera=\"minus\" aria-label=\"Zoom out\">\u2212</button><button data-camera=\"plus\" aria-label=\"Zoom in\">+</button><button data-camera=\"fit\">Fit map</button><button data-motion></button></div>\n<div class=\"stage\"><canvas tabindex=\"0\" aria-label=\"Setup graph. Scroll to zoom, drag to pan, click a node to inspect it.\"></canvas><aside class=\"plate\" aria-label=\"Node details\" hidden></aside><aside class=\"console\" aria-label=\"Node details\" hidden></aside><div class=\"sr\" data-sr></div></div>\n<p class=\"state\" aria-live=\"polite\"></p>\n";
 const paint = {}, colors = {};
 const themeRoles = {
  ink:'--ink', paper:'--paper', surface:'--surface', muted:'--muted', line:'--line',
  accent:'--blue', onAccent:'--onblue', tint:'--tint', quiet:'--ix-icon-quiet'
 };
 const kindRoles = {
  skill:'--ix-scan', agent:'--ix-catalog', hook:'--approved-local-indicator', rule:'--low',
  mcp:'--ix-byo', base:'--ix-catalog', cli:'--ink', source:'--ix-byo'
 };
 function refreshPalette(){
  const style = getComputedStyle(root);
  for (const [palette, roles] of [[paint, themeRoles], [colors, kindRoles]]) {
   for (const [name, token] of Object.entries(roles)) palette[name] = style.getPropertyValue(token).trim();
  }
 }
 refreshPalette();
 const paletteObserver = new MutationObserver(refreshPalette); paletteObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-workbench-theme']});
 const $=s=>root.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),stage=$('.stage'),plate=$('.plate'),con=$('.console'),input=$('[type=search]'),results=$('.matches');
 const clientIds = [...draft.clients];
 if (!clientIds.length && !draft.items.length && !draft.ownSources.length) {
   const prompt=document.createElement('p');
   prompt.className='map-empty';prompt.textContent='Select a tool above to see its framework and content here.';
   stage.append(prompt);
 }
 const clients = clientIds.map(id => host.data.clients.find(c => c.id === id)?.name ?? id);
 const toolIndexes = clients.map((_,i) => i);
 const bases = clientIds.map(id => draft.bases[id] || '');
 const visibleBases = [...new Set(bases.filter(Boolean))];
 const records = host.data.items.filter(item => visibleBases.includes(item.framework) && item.kind !== 'ai-setup');
 const inventory = records.map(item => [item.title, item.kind, item.description, item.itemId]);
 const frameOf = i => records[i].framework;
 const kindNames={skill:'Skill',agent:'Agent',hook:'Hook',rule:'Rule',mcp:'MCP server',command:'Command',document:'Document',base:'Base framework',cli:'CLI',source:'Added source'};
 for (const record of records) {
   kindNames[record.kind] ??= record.kind;
   colors[record.kind] ??= paint.muted;
 }
 const glyph={skill:'M-5 -4q3-1 5 1 2-2 5-1v8q-3-1-5 1-2-2-5-1z',agent:'M-5 -3h10v7H-5z M0 -6v3 M-3 0h1 M2 0h1',hook:'M-3 -5v6a3.5 3.5 0 0 0 7 0v-3l-2 2',rule:'M-4 -5h8v10h-8z M-2 -2h4 M-2 1h4',mcp:'M-3 -6v4 M3 -6v4 M-5 -2h10v2a5 5 0 0 1-10 0z M0 5v2',cli:'M-6 -4h12v8H-6z M-4 -2l2 2-2 2 M0 2h3',base:'M-6 -2l6-3 6 3-6 3z M-6 2l6 3 6-3',source:'M-6 -4h5l2 2h5v7h-12z'};
 const paths={};for(const k in glyph)paths[k]=new Path2D(glyph[k]);
 const baseNames={}, indexes={}, RING={};
 const occupied = new Set(visibleBases.map(id => frameworkSlots.get(id)).filter(slot => slot !== undefined));
 for (const id of visibleBases) {
   baseNames[id] = host.data.frameworks.find(f => f.id === id)?.name ?? 'Saved framework unavailable';
   indexes[id] = [];
   let slot = frameworkSlots.get(id);
   if (slot === undefined || [...Object.keys(RING)].some(key => frameworkSlots.get(key) === slot)) {
     slot=0; while (occupied.has(slot)) slot++;
     frameworkSlots.set(id,slot); occupied.add(slot);
   }
   const right = slot % 2 === 1;
   RING[id] = {x:right?340:-340, y:Math.floor(slot/2)*425, gap:right?Math.PI:0,hubR:60,r1:98,rout:173,flip:right?-1:1};
 }
 records.forEach((record,i) => indexes[record.framework].push(i));
 const nodes=[],byId=new Map(),members={},expanded=new Set(),open={};
 const add=o=>{o.phase=(nodes.length*2.39996)%6.2832;o.vis=0;o.dim=1;o.wx=o.x;o.wy=o.y;nodes.push(o);byId.set(o.id,o);return o};
 clients.forEach((label,c) => add({id:'c'+c,label,kind:'cli',role:'cli',x:(c%2?26:-26),y:(c-(clients.length-1)/2)*64,r:15,dir:c%2?0:Math.PI}));
 const sharedRecords = draft.items.map(id => host.data.items.find(item => item.id === id)).filter(Boolean);
 const outside = new Map();
 function addOutside(id,label,kind,description,group,record) {
   if (!outside.has(group)) {
     const k = outside.size;
     const parent = add({id:'source-'+k,label:group,kind:'source',role:'source',x:k*245,y:Math.max(190,clients.length*34+85),r:13,dir:1.57});
     outside.set(group,parent);
   }
   const parent=outside.get(group), i=parent.count || 0;
   parent.count=i+1;
   add({id,label,kind,role:'extra',description,record,parent:parent.id,x:parent.x+(i%3-1)*72,y:parent.y+65+Math.floor(i/3)*48,r:8,dir:.9});
 }
 for (const record of sharedRecords) addOutside('extra-'+record.id,record.title,record.kind,record.description,record.frameworkName+' · added content',record);
 for (const source of draft.ownSources) {
   const identity=source.identity;
   addOutside('own-'+source.id,identity.path||identity.package||identity.repository||identity.location||identity.kind,
     source.artifactKind||'source',source.status,'Your sources');
 }
 for(const [b,R] of Object.entries(RING)){
  add({id:b,label:baseNames[b],kind:'base',role:'base',x:R.x,y:R.y,r:17,base:b});
  const groups=[...new Set(indexes[b].map(i=>inventory[i][1]))].map(k=>[k,indexes[b].filter(i=>inventory[i][1]===k)]).filter(g=>g[1].length);
  const GAP=1.05,avail=2*Math.PI-GAP,w=groups.map(g=>Math.sqrt(g[1].length)+6),sum=w.reduce((a,v)=>a+v,0);
  const turn=R.flip||1;let a=R.gap+turn*GAP/2;
  groups.forEach(([k,ids],gi)=>{
   const span=avail*w[gi]/sum,mid=a+turn*span/2,use=span-.15;a+=turn*span;
   const hub=add({id:b+'-'+k,label:k==='mcp'?'MCP servers':kindNames[k]+'s',kind:k,role:'hub',x:R.x+Math.cos(mid)*R.hubR,y:R.y+Math.sin(mid)*R.hubR,r:11,parent:b,base:b,dir:mid});
   members[hub.id]=ids;open[hub.id]=0;
   const fit=sp=>{let left=ids.length,r=R.r1;const rows=[];while(left>0){const n=Math.min(left,Math.max(1,Math.floor(use*r/sp)+1));rows.push([r,n]);left-=n;r+=sp*.92}return rows};
   let sp=15,rows=fit(sp);while(sp>5.5&&rows[rows.length-1][0]>R.rout){sp-=.25;rows=fit(sp)}
   let j=0;rows.forEach(([r,n],ri)=>{for(let q=0;q<n;q++,j++){const ang=mid+(q-(n-1)/2)*sp/r;add({id:'i'+ids[j],label:inventory[ids[j]][0],kind:k,role:'item',x:R.x+Math.cos(ang)*r,y:R.y+Math.sin(ang)*r,r:sp*.3,sp,parent:hub.id,base:b,idx:ids[j],d:rows.length>1?ri/(rows.length-1):0})}});
  });
 }
 const hubs=nodes.filter(n=>n.role==='hub'),items=nodes.filter(n=>n.role==='item'),majors=nodes.filter(n=>n.role!=='item');
 const active=()=>toolIndexes;
 const included=(n,c)=>n.role==='item' ? (draft.baseItems[clientIds[c]] || []).includes(records[n.idx].id) : true;
 const attached=(n,c)=>n.base ? bases[c]===n.base : Boolean(n.record && fitResults.get(fitKey(n,c))?.available);
 const visTarget=()=>true;
 /* ---------- view state ---------- */
 const VARIANTS=[['branches','A · Branches','glance on the node, full details on demand'],['bloom','B · Bloom','the label unfolds from the node'],['console','C · Console','docked card, key menu, leader']];
 let variant=0;
 let W=0,H=0,dpr=1,cam={x:0,y:0,z:1,tx:0,ty:0,tz:1},fitted=false;
 let branchPage=0;
 let sel=null,hov=null,confirm=null,anchor=null,grow=0,model=null,lit=new Set(),half=null,sats=[],deep=false;
 /* Branches is the first depth; its Details branch, a second click on the node, or Enter unfolds the Bloom plate on the same node */
 const view=()=>{const v=VARIANTS[variant][0];return v==='branches'&&deep?'bloom':v};
 let drag=null,mouse=null,last=0,clock=0,flow=0;
 const pref=matchMedia('(prefers-reduced-motion: reduce)');let paused=pref.matches;
 const clink=clients.map(()=>({x:0,y:0,a:0}));
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const rgba=(hex,a)=>'rgba('+parseInt(hex.slice(1,3),16)+','+parseInt(hex.slice(3,5),16)+','+parseInt(hex.slice(5,7),16)+','+a+')';
 let rot=false;                                              /* narrow stages turn the same map on its side */
 const PX=(x,y)=>rot?-y:x,PY=(x,y)=>rot?x:y,SX=(x,y)=>W/2+cam.x+PX(x,y)*cam.z,SY=(x,y)=>H/2+cam.y+PY(x,y)*cam.z,TX=n=>W/2+cam.tx+PX(n.x,n.y)*cam.tz,TY=n=>H/2+cam.ty+PY(n.x,n.y)*cam.tz;

 function resize(){const r=stage.getBoundingClientRect();W=r.width;H=r.height;dpr=window.devicePixelRatio||1;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);if(!fitted&&W>0){fit(true);fitted=true}}
 function fit(now){rot=W<600&&H>W;const points=nodes.filter(n=>n.role!=='item');
 const xs=points.map(n=>PX(n.x,n.y)), ys=points.map(n=>PY(n.x,n.y));
 for(const R of Object.values(RING)){xs.push(PX(R.x,R.y)-195,PX(R.x,R.y)+195);ys.push(PY(R.x,R.y)-205,PY(R.x,R.y)+205)}
 const minX=Math.min(-85,...xs),maxX=Math.max(85,...xs),minY=Math.min(-60,...ys),maxY=Math.max(60,...ys);
 const z=clamp(Math.min((W-60)/(maxX-minX+90),(H-55)/(maxY-minY+50)),.08,1.45);
 cam.tz=z;cam.tx=-(minX+maxX)/2*z;cam.ty=-(minY+maxY)/2*z;if(now){cam.z=z;cam.x=cam.tx;cam.y=cam.ty}}
 function zoomAt(f,mx,my){const z=clamp(cam.tz*f,.2,14),wx=(mx-W/2-cam.tx)/cam.tz,wy=(my-H/2-cam.ty)/cam.tz;cam.tz=z;cam.tx=mx-W/2-wx*z;cam.ty=my-H/2-wy*z}
 function reveal(n){const x=TX(n),y=TY(n);if(x<50||x>W-50||y<50||y>H-50){cam.tx=-PX(n.x,n.y)*cam.tz;cam.ty=-PY(n.x,n.y)*cam.tz}}

 /* ---------- selection model (shared by the three inspectors) ---------- */
 function brief(n){
  if(n.role==='item'){const off=active().filter(c=>bases[c]===n.base&&!included(n,c)).map(c=>clients[c]);return kindNames[n.kind]+' · '+baseNames[n.base]+(off.length?' · excluded for '+off.join(' and '):'')}
  if(n.role==='hub')return baseNames[n.base]+' · '+members[n.id].length+' '+n.label.toLowerCase()+' · click to '+(expanded.has(n.id)?'fold':'fan out');
  if(n.role==='base')return 'Base framework · '+indexes[n.id].length+' items';
  if(n.role==='cli'){const c=+n.id.slice(1);return 'CLI · '+(baseNames[bases[c]]||'no base')}
  return n.role==='extra'?byId.get(n.parent).label:'Added source';
 }
 function siblings(n){
  if(n.role==='item')return members[n.parent].map(i=>'i'+i);
  if(n.role==='extra')return nodes.filter(x=>x.parent===n.parent).map(x=>x.id);
  if(n.role==='base')return Object.keys(RING).filter(b=>byId.get(b).vis>.5);
  if(n.role==='cli')return active().map(c=>'c'+c);
  return [n.id];
 }
 // Fit is per exact item, tool and scope. Each mounted graph has one such scope.
 const fitResults=new Map(), pending=new Set(), evidenceCache=new Map();
 const itemFor=n=>n.record ?? records[n.idx];
 const fitKey=(n,c)=>JSON.stringify([itemFor(n).id,clientIds[c]]);
 function checkFit(n,c) {
   const key=fitKey(n,c);
   if (fitResults.has(key) || pending.has(key)) return;
   pending.add(key);
   const id=itemFor(n).id;
   setupRequest('inspect-fit',{ids:[id],client:clientIds[c],scope:draft.scope},signal)
     .then(result => fitResults.set(key,result.fits?.[id] ?? {available:false,reason:result.reason??'Fit unavailable'}))
     .catch(()=>{if(!signal.aborted) fitResults.set(key,{reason:'Fit check failed. Select this item again to retry.',retry:true})})
     .finally(()=>{pending.delete(key);if(!signal.aborted && sel===n.id) inspector(false)});
 }
 function buildModel(){
   const n=byId.get(sel), sib=siblings(n);
   const m={n,kind:(kindNames[n.kind]||n.kind).toUpperCase(),title:n.label,where:'',text:'',code:'',rows:[],acts:[],walk:''};
   if(n.role==='item'){
     const item=records[n.idx];m.where=baseNames[n.base];m.text=item.description||'No description published.';m.code=item.itemId;
     m.walk=byId.get(n.parent).label.toLowerCase();
   }else if(n.record){m.where=byId.get(n.parent).label;m.text=n.record.description;m.code=n.record.itemId;for(const c of active()){checkFit(n,c);const fit=fitResults.get(fitKey(n,c));m.rows.push({c,name:clients[c],note:fit?.available?'Shared Catalog choice':fit?.reason||'Checking fit…'})}}
   else if(n.role==='base'){m.where=indexes[n.id].length+' items';m.text='Starting framework for '+active().filter(c=>bases[c]===n.id).map(c=>clients[c]).join(', ');}
   else if(n.role==='cli'){m.text='Starting framework: '+(baseNames[bases[Number(n.id.slice(1))]]||'Choose later');}
   else {m.text=n.description||n.label;m.where=n.parent?byId.get(n.parent).label:'Added source';}
   if(n.role==='item'||n.role==='base') for(const c of active()){
     const name=clients[c];
     if(bases[c]!==n.base){m.rows.push({c,name,note:'Uses '+(baseNames[bases[c]]||'no framework')});continue}
     if(n.role==='base'){m.rows.push({c,name,on:true,status:confirm===c?'Confirm removal':(draft.baseItems[clientIds[c]]||[]).length+' chosen · detach'});continue}
     const result=fitResults.get(fitKey(n,c)),on=included(n,c);
     checkFit(n,c);
     if(!result?.available){m.rows.push({c,name,note:(on?'Saved choice · ':'')+(result?.reason||'Checking fit…')});continue}
     m.rows.push({c,name,on,status:on?'Included':'Excluded'});
   }
   return m;
 }
 function renderEvidence(n, target) {
   const item=itemFor(n);
   if(!evidenceCache.has(item.id)) evidenceCache.set(item.id,Promise.all([
     host.data.inspectItem(item,{tool:clientIds[0],enterprise:false}).then(result=>result.evidence).catch(()=>({reason:'Scan record could not be read.'})),
     setupRequest('inspect-item',{id:item.id,clients:[],scope:draft.scope},signal).catch(()=>null)
   ]));
   evidenceCache.get(item.id).then(([evidence,details])=>{
     if(!target.isConnected||signal.aborted)return;
     const files=details?.item?.files;
     if(Array.isArray(files) && files.length && files.every(file=>Number.isFinite(file.bytes))){
       target.closest('.p-scan').previousElementSibling.textContent='Token use · Unknown. Delivered size · Unknown per tool. Catalog files · '+files.reduce((sum,f)=>sum+f.bytes,0).toLocaleString()+' bytes.';
     }
     target.replaceChildren(...evidenceDetails(evidence || {reason:'No scan record.'}));
   });
 }
 function focus(){
  lit=new Set();half=null;if(!sel)return;const n=byId.get(sel);lit.add(n.id);
  const users=active().filter(c=>n.role==='cli'?n.id==='c'+c:attached(n,c));
  if(n.role!=='cli')users.forEach(c=>lit.add('c'+c));
  if(n.role==='item'){lit.add(n.parent);lit.add(n.base);half=x=>x.parent===n.parent}
  if(n.role==='extra')lit.add(n.parent);
  if(n.role==='base'){hubs.forEach(h=>h.base===n.id&&lit.add(h.id));half=x=>x.base===n.id}
  if(n.role==='source')nodes.filter(x=>x.parent===n.id).forEach(x=>lit.add(x.id));
  if(n.role==='cli'){const c=+n.id.slice(1),b=bases[c];if(b){lit.add(b);hubs.forEach(h=>h.base===b&&lit.add(h.id));half=x=>x.base===b}}
 }
 /* the wires that show whether the selected thing reaches each CLI */
 function wires(){
  const n=byId.get(sel),out=[];if(!n)return out;
  if(n.role==='cli'){const c=+n.id.slice(1);if(bases[c])out.push({pts:[byId.get(bases[c]),n],c,on:true});return out}
  const chain=[n];let p=n;while(p.parent){p=byId.get(p.parent);chain.push(p)}
  for(const c of active()){if(!n.base && !attached(n,c))continue;out.push({pts:chain.concat(byId.get('c'+c)),c,on:attached(n,c)&&included(n,c)})}
  return out;
 }

 function setExpanded(id,v){
   if(v)expanded.add(id);else{expanded.delete(id);if(sel&&byId.get(sel).parent===id)release()}
   if(paused)open[id]=v?1:0;
   updateTextNodes();
 }
 function updateTextNodes(){
   const visible=nodes.filter(n=>n.role!=='item'||expanded.has(n.parent));
   $('[data-sr]').innerHTML=visible.map(n=>'<button data-node="'+esc(n.id)+'">'+esc(n.label)+', '+esc(kindNames[n.kind]||n.kind)+'</button>').join('');
 }
 function select(id,show){
  if(id===sel&&VARIANTS[variant][0]==='branches')return act(deep?'shallow':'deep');
  const n=byId.get(id);if(!n)return;
  if(n.role==='hub'){setExpanded(id,!expanded.has(id));return}
  if(n.role==='item'&&!expanded.has(n.parent))setExpanded(n.parent,true);
  if(n.role==='item') for(const c of active()) if(fitResults.get(fitKey(n,c))?.retry) fitResults.delete(fitKey(n,c));
  const fresh=!sel;branchPage=0;sel=id;confirm=null;if(fresh){anchor=null;grow=0;deep=false}
  focus();inspector(true);state();if(show)reveal(n);
 }
 function release(){delete con.dataset.held;deep=false;sel=null;confirm=null;model=null;plate.hidden=con.hidden=true;focus();state()}
 function step(d){const n=byId.get(sel);if(!n)return;const s=siblings(n);if(s.length<2)return;select(s[(s.indexOf(n.id)+d+s.length)%s.length],true)}
 function act(a,c){
  if(a==='tools'){branchPage++;return}
  if(a==='close')return release();if(a==='deep'||a==='shallow'){if(!sel)return;deep=a==='deep';return inspector(true)}if(a==='prev')return step(-1);if(a==='next')return step(1);
  const n=byId.get(sel);if(!n)return;
  if(a==='toggle' && n.role==='base' && bases[c]===n.id) {
    if(confirm!==c){confirm=c;inspector(false);return}
    const control=[...pane.querySelectorAll('label')].find(label=>label.firstElementChild?.textContent===clients[c]+' framework')?.querySelector('select');
    if(control){control.value='';control.dispatchEvent(new Event('change',{bubbles:true}))}
    return;
  }
  if(a!=='toggle' || n.role!=='item' || bases[c]!==n.base || !fitResults.get(fitKey(n,c))?.available)return;
  const client=clientIds[c],id=records[n.idx].id,chosen=new Set(draft.baseItems[client]||[]);
  if(chosen.has(id))chosen.delete(id);else chosen.add(id);
  host.change('baseItems',{...draft.baseItems,[client]:[...chosen]});
  edited=true;
  for(const group of pane.querySelectorAll('fieldset')){
    if(group.querySelector('legend')?.textContent==='Members for '+clients[c]){
      const check=group.parentElement.parentElement.querySelector('button');
      if(check && !check.disabled) check.click();
    }
  }
  focus();inspector(false);state();
 }
 function sync(){if(sel){focus();inspector(false)}state()}

 /* ---------- inspectors: A and C are HTML tied to the node every frame, B is drawn in the graph ---------- */
 function inspector(fresh){
  if(!sel){plate.hidden=con.hidden=true;return}
  model=buildModel();const m=model,v=view(),back=deep&&VARIANTS[variant][0]==='branches';
  plate.hidden=v!=='bloom';con.hidden=v!=='console';
  const walk=m.walk?'<div class="p-foot"><button data-act="prev" aria-label="Previous">‹</button><span>← → walk the '+esc(m.walk)+'</span><button data-act="next" aria-label="Next">›</button></div>':'';
  if(v==='bloom'){
   const keep=fresh?0:plate.querySelector('.p-body')?.scrollTop||0;
   plate.innerHTML='<div class="p-head"><b>'+esc(m.kind)+'</b><span>'+esc(m.where)+'</span>'+(back?'<button data-act="shallow" aria-label="Fold details back into branches">less</button>':'')+'<button data-act="close" aria-label="Release selection">esc</button></div><h3>'+esc(m.title)+'</h3>'
    +'<div class="p-body" tabindex="0">'+(m.text?'<p class="p-text">'+esc(m.text)+'</p>':'')+(m.code?'<p class="p-id">'+esc(m.code)+'</p>':'')+((m.n.role==='item'||m.n.record)?'<section class="p-scan">Token use · Unknown<br>Delivered size · Unknown per tool</section><section class="p-scan"><b>Scan</b><div data-evidence>Reading evidence…</div></section>':'')+'</div>'
    +'<div class="map-tool-rows">'+m.rows.map(r=>r.note?'<div class="row note"><span>'+esc(r.name)+'</span><em>'+esc(r.note)+'</em></div>':'<button class="row'+(r.on?' on':'')+'" data-act="toggle" data-c="'+r.c+'" aria-pressed="'+!!r.on+'"><i></i><span>'+esc(r.name)+'</span><em>'+esc(r.status)+'</em><kbd>'+(r.c+1)+'</kbd></button>').join('')
    +'</div>'+(m.acts.length?'<div class="p-acts">'+m.acts.map(a=>'<button data-act="all" data-c="'+a.c+'">'+esc(a.label)+'</button>').join('')+'</div>':'')+walk;
   if(m.n.role==='item'||m.n.record)renderEvidence(m.n,plate.querySelector('[data-evidence]'));
   plate.querySelector('.p-body').scrollTop=keep;
   if(fresh&&!paused){plate.classList.remove('in');void plate.offsetWidth;plate.classList.add('in')}
  }
  if(v==='console'){
   if(fresh&&!con.dataset.held){const n=byId.get(sel);con.classList.toggle('far',W<=620?TY(n)>H*.5:TX(n)<W*.5)}con.dataset.held=1;
   con.innerHTML='<div class="c-card"><h3>'+esc(m.title)+'</h3>'+(m.text?'<p class="p-text">'+esc(m.text)+'</p>':'')
    +'<div class="c-row"><span class="k">'+esc(m.kind)+'</span><span>'+esc(m.where)+'</span></div>'
    +m.rows.map(r=>'<div class="c-row"><span class="k">'+esc(r.name)+'</span><span>'+esc(r.note||r.status)+'</span></div>').join('')+'</div><div class="c-menu">'
    +m.rows.filter(r=>!r.note).map(r=>'<button class="c-act" data-act="toggle" data-c="'+r.c+'"><kbd>'+(r.c+1)+'</kbd>'+esc(verb(m.n,r)+' for '+r.name)+'</button>').join('')
    +m.acts.map(a=>'<button class="c-act" data-act="all" data-c="'+a.c+'"><kbd>∗</kbd>'+esc(a.label)+'</button>').join('')
    +(m.walk?'<button class="c-act" data-act="next"><kbd>→</kbd>next</button><button class="c-act" data-act="prev"><kbd>←</kbd>previous</button>':'')
    +'<button class="c-act" data-act="close"><kbd>esc</kbd>release</button></div>';
  }
 }
 const verb=(n,r)=>n.role==='base'?(confirm===r.c?'Confirm detach':'Detach'):n.role==='source'?(r.on?(confirm===r.c?'Confirm detach':'Detach'):'Attach'):r.on?'Exclude':'Include';
 function state(){
  const labels=active().map(c=>clients[c]+' → '+(baseNames[bases[c]]||'No framework')+' · '+(draft.baseItems[clientIds[c]]||[]).length+' chosen');
  $('.state').textContent=labels.concat(sel?['Selected: '+byId.get(sel).label]:[]).join('   ·   ') || 'Choose a CLI to start your map.';
 }

 /* ---------- drawing ---------- */
 const mid=(ax,ay,bx,by,k)=>[(ax+bx)/2+(by-ay)*k,(ay+by)/2-(bx-ax)*k];
 function curve(ax,ay,bx,by,k){const [mx,my]=mid(ax,ay,bx,by,k);ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(mx,my,bx,by);ctx.stroke()}
 function bead(ax,ay,bx,by,k,u,col,r){const [mx,my]=mid(ax,ay,bx,by,k),iu=1-u;ctx.globalAlpha*=.4+.6*Math.sin(u*Math.PI);ctx.fillStyle=col;ctx.beginPath();ctx.arc(iu*iu*ax+2*iu*u*mx+u*u*bx,iu*iu*ay+2*iu*u*my+u*u*by,r||2,0,6.2832);ctx.fill();ctx.shadowBlur=0}
 function halo(text,x,y){ctx.lineJoin='round';ctx.lineWidth=3.5;ctx.strokeStyle=paint.paper;ctx.strokeText(text,x,y);ctx.fillText(text,x,y)}
 function box(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
 function wrap(text,maxW,maxLines){const words=String(text).split(/\s+/),lines=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=w;if(lines.length===maxLines)break}else cur=t}if(lines.length<maxLines&&cur)lines.push(cur);else if(lines.length===maxLines)lines[maxLines-1]=lines[maxLines-1].replace(/.{2}$/,'…');return lines}
 function medal(n,x,y,r,a){
  const col=colors[n.kind]||paint.quiet;ctx.globalAlpha=a;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,6.2832);ctx.fill();
  if(r>6.5){ctx.save();ctx.translate(x,y);const s=r/11.5;ctx.scale(s,s);ctx.strokeStyle=paint.onAccent;ctx.lineWidth=1.4;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(paths[n.kind]||paths.rule);ctx.restore()}
 }

 function frame(now){
  if(signal.aborted)return;
  requestAnimationFrame(frame);
  if(root.hidden||document.hidden){last=now;return}
  const dt=Math.min(.05,(now-last)/1000||0);last=now;if(!W)return;
  if(!paused){flow+=dt;if(!sel)clock+=dt}                        /* a selection halts the drift; signals keep flowing */
  const k=1-Math.pow(.8,dt*60),kf=1-Math.pow(.72,dt*60);
  cam.x=lerp(cam.x,cam.tx,k);cam.y=lerp(cam.y,cam.ty,k);cam.z=lerp(cam.z,cam.tz,k);
  const z=cam.z,t=clock,mz=clamp(z,.5,1.7),fs=clamp(z/.7,.74,1);
  for(const h of hubs){const to=expanded.has(h.id)?1:0;open[h.id]=paused?to:clamp(open[h.id]+(to?dt/.42:-dt/.2),0,1)}
  for(const n of nodes){
   n.vis=paused?+visTarget(n):lerp(n.vis,+visTarget(n),kf);
   n.dim=lerp(n.dim,!sel?1:lit.has(n.id)?1:half&&half(n)?.5:.13,kf);
   let x=n.x,y=n.y,o=1;
   if(n.role==='item'){const h=byId.get(n.parent),p=clamp((open[n.parent]-n.d*.3)/.7,0,1),q=p-1,e=1+2.2*q*q*q+1.2*q*q;x=h.wx+(n.x-h.x)*e;y=h.wy+(n.y-h.y)*e;o=Math.min(1,p*1.6);const am=n.sp*.11;x+=am*Math.sin(t*.6+n.phase);y+=am*Math.cos(t*.5+n.phase*1.3)}
   else{const am=n.role==='hub'?1.3:2.2;x+=am*Math.sin(t*.6+n.phase);y+=am*Math.cos(t*.5+n.phase*1.3)}
   n.wx=x;n.wy=y;n.sx=SX(x,y);n.sy=SY(x,y);n.al=n.vis*o;
   n.sr=n.role==='item'?clamp(n.r*z,1.25,9)*(1+.1*Math.sin(t*1.05+n.phase)):n.r*mz;
  }
  for(const c of active()){const b=bases[c]&&byId.get(bases[c]),me=byId.get('c'+c),L=clink[c];if(b){if(L.a<.02){L.x=me.wx;L.y=me.wy}L.x=lerp(L.x,b.wx,kf);L.y=lerp(L.y,b.wy,kf);L.a=lerp(L.a,1,kf)}else{L.x=lerp(L.x,me.wx,kf);L.y=lerp(L.y,me.wy,kf);L.a=lerp(L.a,0,kf)}}
  if(paused)for(const c of active()){const b=bases[c]&&byId.get(bases[c]);if(b){clink[c].x=b.wx;clink[c].y=b.wy;clink[c].a=1}else clink[c].a=0}

  /* hover: nearest node, as in Hindsight */
  if(mouse&&!drag){let best=null,bd=1e9;for(const n of nodes){if(n.al<.6||(n.role==='item'&&open[n.parent]<.9))continue;const d=Math.hypot(mouse.x-n.sx,mouse.y-n.sy)-n.sr;if(d<(n.role==='item'?9:5)&&d<bd){bd=d;best=n.id}}hov=best;if(sats.some(s=>inRect(mouse,s)))hov=null;canvas.classList.toggle('hit',!!hov||sats.some(s=>s.act&&inRect(mouse,s)))}

  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  /* base framework circles — the only boundaries on the map */
  for(const [b,R] of Object.entries(RING)){const n=byId.get(b);if(n.vis<.02)continue;const x=SX(R.x,R.y),y=SY(R.x,R.y),r=(R.rout+16)*z,d=sel?Math.max(n.dim,.45):1;
   ctx.globalAlpha=n.vis*d;ctx.fillStyle=rgba(colors.base,.035);ctx.strokeStyle=rgba(colors.base,.52);ctx.lineWidth=1.25;ctx.beginPath();ctx.arc(x,y,r,0,6.2832);ctx.fill();ctx.stroke();
   const label=baseNames[b]+' · base framework';ctx.font='600 11px system-ui,sans-serif';const tw=ctx.measureText(label).width+16;ctx.fillStyle=paint.tint;box(x-tw/2,y-r-9.5,tw,19,9.5);ctx.fill();ctx.fillStyle=paint.ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y-r+.5)}
  /* links */
  ctx.lineCap='round';
  const link=(a,b,col,al,u)=>{if(al<.02)return;ctx.globalAlpha=al*.55;ctx.strokeStyle=col;ctx.lineWidth=1.2;curve(a.sx,a.sy,b.sx,b.sy,.08);if(!paused&&u!=null){ctx.globalAlpha=al*.9;bead(a.sx,a.sy,b.sx,b.sy,.08,u,col,1.9)}};
  for(const h of hubs)link(h,byId.get(h.parent),colors[h.kind],h.al*Math.min(h.dim,byId.get(h.parent).dim),(flow*.2+h.phase)%1);
  for(const n of majors) if(n.role==='extra')link(n,byId.get(n.parent),paint.quiet,n.al*n.dim,(flow*.2+n.phase)%1);
  for(const c of active()){const me=byId.get('c'+c),L=clink[c],b=byId.get(bases[c]);
   if(b)link({sx:SX(L.x,L.y),sy:SY(L.x,L.y)},me,colors.base,me.al*L.a*Math.min(me.dim,b.dim),(flow*.16+c*.5)%1);}
  /* rays from each kind to its items */
  for(const h of hubs){const p=open[h.id];if(p<.02||h.al<.02)continue;const strong=sel===h.parent||(sel&&byId.get(sel).parent===h.id);
   ctx.strokeStyle=colors[h.kind];ctx.lineWidth=.5;ctx.globalAlpha=h.al*p*(sel?(strong?.2:.05):.2)*(1+.18*Math.sin(t*.6));ctx.beginPath();
   for(const i of members[h.id]){const n=byId.get('i'+i);ctx.moveTo(h.sx,h.sy);ctx.lineTo(n.sx,n.sy)}ctx.stroke()}
  /* selection wires: does this reach each CLI? */
  const ws=sel?wires():[];
  for(const w of ws){const col=w.on?paint.accent:paint.quiet,kk=(w.c?-1:1)*.11;
   ctx.strokeStyle=col;ctx.lineWidth=w.on?1.9:1.3;ctx.setLineDash(w.on?[]:[4,5]);ctx.globalAlpha=(w.on?.85:.7)*grow;
   for(let i=0;i<w.pts.length-1;i++)curve(w.pts[i].sx,w.pts[i].sy,w.pts[i+1].sx,w.pts[i+1].sy,kk);ctx.setLineDash([]);
   if(w.on&&!paused)for(const off of [0,.5]){const u=((flow*.3+off+w.c*.25)%1)*(w.pts.length-1),i=Math.floor(u);ctx.globalAlpha=grow;bead(w.pts[i].sx,w.pts[i].sy,w.pts[i+1].sx,w.pts[i+1].sy,kk,u-i,col,2.4)}}
  /* items */
  const grid=new Set(),cell=22,labels=[];
  for(const n of items){if(n.al<.02||n.id===sel||n.sx<-20||n.sx>W+20||n.sy<-20||n.sy>H+20)continue;
   const col=colors[n.kind]||paint.quiet,users=active().filter(c=>bases[c]===n.base),inc=users.filter(c=>included(n,c)).length,isH=n.id===hov;
   ctx.globalAlpha=n.al*n.dim*(isH?1:.72+.28*Math.sin(t*1.4+n.phase*2.1));
   
   ctx.beginPath();ctx.arc(n.sx,n.sy,isH?n.sr+2:n.sr,0,6.2832);
   if(inc===users.length){ctx.fillStyle=col;ctx.fill()}else{ctx.fillStyle=paint.paper;ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=Math.max(1,n.sr*.42);ctx.stroke();if(inc){ctx.beginPath();ctx.arc(n.sx,n.sy,n.sr*.42,0,6.2832);ctx.fillStyle=col;ctx.fill()}}
   ctx.shadowBlur=0;
   if(n.sp*z>15&&n.dim>.4&&open[n.parent]>.95){const gx=Math.floor((n.sx+n.sr+5)/cell),gy=Math.floor(n.sy/cell),w=Math.ceil((n.label.length*6+8)/cell);let free=true;for(let i=0;i<=w;i++)if(grid.has((gx+i)+','+gy))free=false;if(free){for(let i=0;i<=w;i++)grid.add((gx+i)+','+gy);labels.push(n)}}}
  ctx.font='10.5px system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  for(const n of labels){ctx.globalAlpha=n.dim*clamp((n.sp*z-15)/6,0,1)*.9;ctx.fillStyle=paint.muted;halo(n.label,n.sx+n.sr+5,n.sy)}
  /* major nodes and their labels */
  for(const n of majors){if(n.al<.02)continue;const a=n.al*n.dim,col=colors[n.kind]||paint.quiet,isH=n.id===hov,isS=n.id===sel;
   ctx.globalAlpha=a*(.16+.1*Math.sin(t*.9+n.phase*1.7));ctx.fillStyle=col;ctx.beginPath();ctx.arc(n.sx,n.sy,n.sr+6*mz,0,6.2832);ctx.fill();
   
   medal(n,n.sx,n.sy,n.sr*(isH?1.08:1),a);ctx.shadowBlur=0;
   if(n.role==='hub'&&open[n.id]>.02){ctx.globalAlpha=a*open[n.id];ctx.strokeStyle=col;ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(n.sx,n.sy,n.sr+3.5,0,6.2832);ctx.stroke()}
   if(z<.3&&n.role!=='cli'&&n.role!=='base')continue;
   const c=n.role==='cli'?+n.id.slice(1):0,sub=n.role==='hub'?members[n.id].length+' items':n.role==='cli'?(baseNames[bases[c]]||'No base'):n.role==='base'?'':n.role==='source'?'Added source':kindNames[n.kind];
   if(n.role==='base')continue;                                  /* the circle's pill already names the base */
   const two=sub&&z>.42,f1=(n.role==='extra'?11:12.5)*fs;let lx=n.sx,ly=n.sy+n.sr+13,al='center';
   if(n.dir!=null){const dir=n.dir+(rot?Math.PI/2:0),dx=Math.cos(dir),dy=Math.sin(dir),g=n.sr+9;al=dx>.2?'left':dx<-.2?'right':'center';lx=n.sx+dx*g;ly=n.sy+dy*(g+(al==='center'?7:0))-(two?(dy<-.3?13*fs:dy>.3?0:6.5*fs):0)}
   ctx.globalAlpha=a;ctx.fillStyle=paint.ink;ctx.font='600 '+f1+'px system-ui,sans-serif';ctx.textAlign=al;ctx.textBaseline='middle';
   if(n.role==='hub'&&open[n.id]>.3){const tw=Math.max(ctx.measureText(n.label).width,two?44*fs:0)+10,th=(two?27:15)*fs,bx=al==='left'?lx-5:al==='right'?lx-tw+5:lx-tw/2;ctx.globalAlpha=a*.8*open[n.id];ctx.fillStyle=paint.paper;box(bx,ly-8*fs,tw,th,6);ctx.fill();ctx.globalAlpha=a;ctx.fillStyle=paint.ink}   /* a clearing so the name stays readable over its own dots */
   halo(n.label,lx,ly);if(two){ctx.font=10*fs+'px system-ui,sans-serif';ctx.fillStyle=paint.muted;halo(sub,lx,ly+13*fs)}}

  /* selection */
  sats=[];
  if(sel){const n=byId.get(sel);grow=paused?1:lerp(grow,1,kf);
   if(!anchor)anchor={x:n.wx,y:n.wy};anchor.x=paused?n.wx:lerp(anchor.x,n.wx,1-Math.pow(.6,dt*60));anchor.y=paused?n.wy:lerp(anchor.y,n.wy,1-Math.pow(.6,dt*60));
   const ax=SX(anchor.x,anchor.y),ay=SY(anchor.x,anchor.y),R=lerp(n.sr,Math.max(n.sr*1.12,13),grow),col=colors[n.kind]||paint.quiet,v=view();
   if(v==='bloom')bloom(ax,ay,R,paint.accent);
   if(v==='console')leader(ax,ay,R);
   ctx.globalAlpha=1;medal(n,ax,ay,R,1);ctx.shadowBlur=0;
   ctx.strokeStyle=paint.accent;ctx.lineWidth=1.6;ctx.globalAlpha=.9;ctx.beginPath();ctx.arc(ax,ay,R+4.5,0,6.2832);ctx.stroke();
   if(v==='branches')branches(ax,ay,R,paint.accent);
  }
  /* hover label, drawn under the node the way Hindsight labels its hovered memory */
  if(hov&&hov!==sel){const n=byId.get(hov),col=colors[n.kind]||paint.quiet,sub=brief(n);ctx.font='600 12.5px system-ui,sans-serif';const w1=ctx.measureText(n.label).width;ctx.font='10.5px system-ui,sans-serif';const w=Math.min(W-12,Math.max(w1,ctx.measureText(sub).width)+20),h=42;
   const x=clamp(n.sx-w/2,6,W-w-6),y=n.sy+n.sr+8+h>H-6?n.sy-n.sr-8-h:n.sy+n.sr+8;
   ctx.globalAlpha=1;ctx.fillStyle=paint.surface;box(x,y,w,h,7);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=col;ctx.lineWidth=1.5;box(x,y,w,h,7);ctx.stroke();
   ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=paint.ink;ctx.font='600 12.5px system-ui,sans-serif';ctx.fillText(n.label,x+10,y+14,w-20);ctx.fillStyle=paint.muted;ctx.font='10.5px system-ui,sans-serif';ctx.fillText(sub,x+10,y+29,w-20)}
  ctx.globalAlpha=1;
 }
 const inRect=(p,r)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;

 /* A · Bloom: the plate hangs from the node; a tinted neck makes node and plate one shape */
 function bloom(ax,ay,R,col){
  const w=plate.offsetWidth,h=plate.offsetHeight,g=13,n=byId.get(sel),o=n.base&&n.role!=='base'?byId.get(n.base):n.parent?byId.get(n.parent):null;let x,y,px,py,ex=1,ey=0,ox=0,oy=1;
  if(o){const d=Math.hypot(ax-o.sx,ay-o.sy)||1;ox=(ax-o.sx)/d;oy=(ay-o.sy)/d}          /* prefer the side that points away from the node's own lineage */
  const side=([['b',oy+.35,ay+R+g+h<=H-8],['a',-oy,ay-R-g-h>=8],['r',ox+.1,ax+R+g+w<=W-8],['l',-ox,ax-R-g-w>=8]].sort((p,q)=>q[1]-p[1]).find(c=>c[2])||['b'])[0];
  if(side==='b'){x=clamp(ax-w/2,8,W-w-8);y=Math.min(ay+R+g,Math.max(8,H-h-8));px=clamp(ax,x+26,x+w-26);py=y}
  else if(side==='a'){x=clamp(ax-w/2,8,W-w-8);y=ay-R-g-h;px=clamp(ax,x+26,x+w-26);py=y+h}
  else if(side==='r'){x=ax+R+g;y=clamp(ay-h/2,8,H-h-8);px=x;py=clamp(ay,y+26,y+h-26);ex=0;ey=1}
  else{x=ax-R-g-w;y=clamp(ay-h/2,8,H-h-8);px=x+w;py=clamp(ay,y+26,y+h-26);ex=0;ey=1}
  plate.style.left=x+'px';plate.style.top=y+'px';plate.style.transformOrigin=(px-x)+'px '+(py-y)+'px';
  const dx=px-ax,dy=py-ay,d=Math.hypot(dx,dy)||1;let nx=-dy/d,ny=dx/d;if(nx*ex+ny*ey<0){nx=-nx;ny=-ny}
  const a=[ax+nx*R*.8,ay+ny*R*.8],b=[px+ex*24,py+ey*24],c=[px-ex*24,py-ey*24],e=[ax-nx*R*.8,ay-ny*R*.8],m1=[lerp(a[0],b[0],.5)-nx*5,lerp(a[1],b[1],.5)-ny*5],m2=[lerp(e[0],c[0],.5)+nx*5,lerp(e[1],c[1],.5)+ny*5];
  ctx.globalAlpha=grow;ctx.fillStyle=rgba(col,.16);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(m1[0],m1[1],b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.quadraticCurveTo(m2[0],m2[1],e[0],e[1]);ctx.closePath();ctx.fill();
  ctx.strokeStyle=rgba(col,.75);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(m1[0],m1[1],b[0],b[1]);ctx.moveTo(e[0],e[1]);ctx.quadraticCurveTo(m2[0],m2[1],c[0],c[1]);ctx.stroke();
 }
 /* C · Console: dashed leader from the docked card to the node; the card docks on the far side so the camera never moves */
 function leader(ax,ay,R){
  const s=stage.getBoundingClientRect(),r=con.getBoundingClientRect(),narrow=W<=620,far=con.classList.contains('far'),x=narrow?r.left-s.left+r.width/2:far?r.left-s.left-2:r.right-s.left+2,y=narrow?(far?r.bottom-s.top+2:r.top-s.top-2):r.top-s.top+r.height/2;
  ctx.globalAlpha=.9*grow;ctx.strokeStyle=paint.accent;ctx.lineWidth=1.5;ctx.setLineDash([7,5]);ctx.lineDashOffset=paused?0:-flow*18;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ax,ay);ctx.stroke();ctx.setLineDash([]);
 }
 /* B · Branches: no card. The facts are small nodes that grow out of the selected one */
 function branches(ax,ay,R,col){
  const m=model;if(!m)return;
  const up=ay>104,s=up?-1:1,pageSize=2,many=m.rows.length>3;
  const offset=many?(branchPage%Math.ceil(m.rows.length/pageSize))*pageSize:0;
  const rows=many?m.rows.slice(offset,offset+pageSize):m.rows;
  const pills=rows.map(r=>({c:r.c,t1:r.name,t2:r.note||r.status,on:r.on,act:r.note?null:'toggle',key:r.note?'':String(r.c+1)}));
  if(many)pills.push({t1:'More tools',t2:(offset+1)+'–'+(offset+rows.length)+' of '+m.rows.length,act:'tools',key:''});
  pills.push({t1:'Details',t2:'Read item details',act:'deep',key:'↵'});
  const n=pills.length,spread=n===1?[0]:n===2?[-52,52]:n===3?[-66,0,66]:[-78,-27,27,78];
  ctx.textBaseline='middle';
  const lean=clamp((W/2-ax)/(W/2),-1,1)*40,geo=pills.map((p,i)=>{
   const ang=(spread[i%spread.length]+lean)*Math.PI/180,L=74*grow,ex=ax+Math.sin(ang)*L,ey=ay+s*Math.cos(ang)*(L+R);
   ctx.font='600 11.5px system-ui,sans-serif';const w1=ctx.measureText(p.t1).width;ctx.font='10.5px system-ui,sans-serif';const w=Math.min(W-14, Math.max(w1,Math.min(155,ctx.measureText(p.t2).width))+(p.key?64:42)),h=36;
   return{p,i,ang,w,h,x:clamp(ang<-.2?ex-w+16:ang>.2?ex-16:ex-w/2,6,W-w-6),y:clamp(ey-h/2,6,H-h-6)}});
  for(let j=1;j<geo.length;j++)for(let i=0;i<j;i++){const a=geo[i],b=geo[j];if(b.x<a.x+a.w+6&&a.x<b.x+b.w+6&&b.y<a.y+a.h+6&&a.y<b.y+b.h+6)b.y=clamp(a.y+s*(a.h+7),6,H-b.h-6)}
  for(const {p,i,ang,w,h,x,y} of geo){
   const beside=ay>y-4&&ay<y+h+4,tx=beside?(x>ax?x:x+w):clamp(ax,x+14,x+w-14),ty=beside?y+h/2:(y>ay?y:y+h),more=p.act==='deep',live=p.on===true,lc=live?col:more?paint.muted:paint.quiet,kk=ang<0?.16:-.16,solid=live||more;
   const d0=Math.hypot(tx-ax,ty-ay)||1,sx0=ax+(tx-ax)/d0*(R+5),sy0=ay+(ty-ay)/d0*(R+5);
   ctx.globalAlpha=grow*(live?.9:.75);ctx.strokeStyle=lc;ctx.lineWidth=live?1.7:1.2;ctx.setLineDash(solid?[]:[3,4]);curve(sx0,sy0,tx,ty,kk*s);ctx.setLineDash([]);
   if(live&&!paused){ctx.globalAlpha=grow;bead(sx0,sy0,tx,ty,kk*s,(flow*.45+i*.37)%1,col,2.1)}
   ctx.globalAlpha=grow;ctx.fillStyle=paint.surface;box(x,y,w,h,18);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=lc;ctx.lineWidth=live?1.5:1.1;ctx.setLineDash(solid?[]:[3,3]);box(x,y,w,h,18);ctx.stroke();ctx.setLineDash([]);
   if(more){ctx.fillStyle=paint.muted;for(const d of [-4.5,0,4.5]){ctx.beginPath();ctx.arc(x+16+d,y+h/2,1.5,0,6.2832);ctx.fill()}}
   ctx.beginPath();ctx.arc(x+16,y+h/2,6.5,0,6.2832);if(more){}else if(live){ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=paint.onAccent;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+13,y+h/2);ctx.lineTo(x+15.3,y+h/2+2.4);ctx.lineTo(x+19.2,y+h/2-2.6);ctx.stroke()}else{ctx.strokeStyle=paint.quiet;ctx.lineWidth=1.2;ctx.stroke()}
   ctx.textAlign='left';ctx.fillStyle=p.act?paint.ink:paint.muted;ctx.font='600 11.5px system-ui,sans-serif';ctx.fillText(p.t1,x+29,y+12.5);ctx.fillStyle=live?paint.muted:paint.muted;ctx.font='10.5px system-ui,sans-serif';ctx.fillText(p.t2,x+29,y+25,w-(p.key?61:34));
   if(p.key){ctx.strokeStyle=paint.line;ctx.lineWidth=1;box(x+w-25,y+h/2-8,15,16,4);ctx.stroke();ctx.fillStyle=paint.muted;ctx.font='10px ui-monospace,Consolas,monospace';ctx.textAlign='center';ctx.fillText(p.key,x+w-17.5,y+h/2+.5)}
   sats.push({x,y,w,h,act:p.act,c:p.c});
  }
  /* the text grows on the other side of the node, in a soft clearing rather than a box */
  ctx.font='12px system-ui,sans-serif';const bw=Math.min(264,W-20),lines=m.text?wrap(m.text,bw-8,4):[],bh=40+lines.length*16+(m.walk?18:0),cx=clamp(ax,bw/2+8,W-bw/2-8),pt=geo.length?Math.min(...geo.map(g=>g.y)):ay-R,pb=geo.length?Math.max(...geo.map(g=>g.y+g.h)):ay+R;
  let top=up?ay+R+14:pb+10;if(top+bh>H-6)top=up?Math.max(6,pt-10-bh):H-bh-6;          /* text takes the free side; past the pills when the node sits near an edge */
  ctx.globalAlpha=grow*.9;ctx.fillStyle=paint.surface;box(cx-bw/2,top,bw,bh,16);ctx.fill();ctx.fill();ctx.shadowBlur=0;
  ctx.globalAlpha=grow;ctx.textAlign='center';let y=top+10;
  ctx.font='700 10px system-ui,sans-serif';ctx.fillStyle=col;ctx.fillText(m.kind+(m.where?'  ·  '+m.where.toUpperCase():''),cx,y);y+=18;
  ctx.font='650 15.5px system-ui,sans-serif';ctx.fillStyle=paint.ink;ctx.fillText(m.title,cx,y,bw);y+=20;
  ctx.font='12px system-ui,sans-serif';ctx.fillStyle=paint.muted;for(const l of lines){ctx.fillText(l,cx,y);y+=16}
  if(m.walk){ctx.font='10.5px system-ui,sans-serif';ctx.fillStyle=paint.muted;ctx.fillText('← →  walk the '+m.walk+'   ·   esc  release',cx,y+3)}
 }

 /* ---------- input ---------- */
 const local=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 stage.addEventListener('wheel',e=>{const sc=e.target.closest('.c-card .p-text,.p-body');if(sc&&sc.scrollHeight>sc.clientHeight)return;e.preventDefault();const p=local(e);zoomAt(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-400,400)*.002),p.x,p.y)},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=local(e);drag={id:e.pointerId,x:p.x,y:p.y,moved:false};mouse=p});
 canvas.addEventListener('pointermove',e=>{const p=local(e);mouse=p;if(drag?.id!==e.pointerId)return;const dx=p.x-drag.x,dy=p.y-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;if(!drag.moved){drag.moved=true;canvas.setPointerCapture(e.pointerId);canvas.classList.add('drag');hov=null}cam.x+=dx;cam.y+=dy;cam.tx+=dx;cam.ty+=dy;drag.x=p.x;drag.y=p.y});
 const end=e=>{if(drag?.id!==e.pointerId)return;const moved=drag.moved;drag=null;canvas.classList.remove('drag');if(moved||e.type!=='pointerup')return;
  const p=local(e),s=sats.find(r=>inRect(p,r));if(s){if(s.act)act(s.act,s.c);return}
  let best=null,bd=1e9;for(const n of nodes){if(n.al<.6||(n.role==='item'&&open[n.parent]<.9))continue;const d=Math.hypot(p.x-n.sx,p.y-n.sy)-n.sr;if(d<(n.role==='item'?9:5)&&d<bd){bd=d;best=n.id}}
  if(best)select(best);else if(sel)release()};
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.addEventListener('pointerleave',()=>{mouse=null;hov=null;canvas.classList.remove('hit')});
 stage.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)act(b.dataset.act,+b.dataset.c);const s=e.target.closest('[data-node]');if(s)select(s.dataset.node,true)});
 root.addEventListener('keydown',e=>{
  if(e.target===input){if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}if(e.key==='Escape')results.replaceChildren();return}
  if(e.target.closest?.('select,input,textarea'))return;
  if(e.key==='Escape'){results.replaceChildren();release()}
  else if(e.key==='Enter'&&sel&&VARIANTS[variant][0]==='branches'&&!e.target.closest?.('button')){e.preventDefault();act(deep?'shallow':'deep')}

  else if(sel&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
  else if(sel&&/^[1-9]$/.test(e.key)&&model?.rows.some(r=>r.c===+e.key-1&&!r.note))act('toggle',+e.key-1);
 },{signal});
 input.addEventListener('input',()=>{const q=input.value.trim().toLowerCase();results.replaceChildren();if(!q)return;
  const found=inventory.map((r,i)=>[r,i]).filter(([r,i])=>active().some(c=>bases[c]===frameOf(i))&&r[0].toLowerCase().includes(q)).sort(([a],[b])=>Number(b[0].toLowerCase()===q)-Number(a[0].toLowerCase()===q)).slice(0,6);
  if(!found.length)results.textContent='No matches in the visible bases.';
  for(const [r,i] of found){const b=document.createElement('button');b.dataset.hit='i'+i;b.textContent=r[0]+' · '+baseNames[frameOf(i)]+' · '+kindNames[r[1]];results.append(b)}});
 results.addEventListener('click',e=>{const b=e.target.closest('[data-hit]');if(!b)return;input.value='';results.replaceChildren();select(b.dataset.hit,true)});
 $('.tools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.camera){const op=b.dataset.camera;if(op==='fit')fit(paused);else zoomAt(op==='plus'?1.5:1/1.5,W/2,H/2)}if(b.hasAttribute('data-motion')){paused=!paused;motion()}});
 function motion(){$('[data-motion]').textContent=paused?'Resume motion':'Pause motion'}
 pref.addEventListener('change',()=>{paused=pref.matches;motion()},{signal});


 updateTextNodes();

 for(const id of previous?.expanded || []) if(members[id])setExpanded(id,true);
 const observer=new ResizeObserver(resize);observer.observe(stage);resize();motion();state();
 if(previous?.camera && previous.families===JSON.stringify(visibleBases)) Object.assign(cam,previous.camera);
 if(previous?.selected){const n=nodes.find(x=>(records[x.idx]?.id||x.id)===previous.selected);if(n){select(n.id);if(previous.deep)act('deep')}}
 requestAnimationFrame(frame);
 return {sync,changed:()=>edited,position:()=>({camera:{...cam},families:JSON.stringify(visibleBases),expanded:[...expanded],deep,selected:sel?(records[byId.get(sel).idx]?.id||sel):null}),
   dispose(){lifecycle.abort();observer.disconnect();paletteObserver.disconnect();pref.removeEventListener('change',motion);}};
}

export function mountMap(root, api) {
  root.id = 'wb-map-study';
  let handle = null, key = null;
  const keyOf = () => JSON.stringify([api.draft.clients, api.draft.bases, api.draft.scope, api.draft.items, api.draft.ownSources]);
  function enter() {
    if (api.signal.aborted || !root.isConnected) return;
    const next = keyOf();
    if (next === key && handle) { handle.sync(); return; }
    const previous = handle?.position();
    handle?.dispose();
    key = next;
    handle = mountSetupMap(root, api, previous);
  }
  enter();
  const onSaved = () => requestAnimationFrame(enter);
  window.addEventListener('ws1-saved', onSaved);
  const dispose = () => { window.removeEventListener('ws1-saved', onSaved); handle?.dispose(); handle = null; };
  api.signal.addEventListener('abort', dispose, { once: true });
  return { dispose };
}
