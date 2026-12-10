/* NET kit v2 (shared): room-code lobby + host-authoritative state over room presence.
   Game supplies: id,name,tag,min,max,start({players,solo})->g,onInput(slot,d),onState(g),rate?
   Host keeps all authoritative state in g and calls NET.publish(g). Players call NET.send(d).
   v2 adds: cfg.local (button '2 players · this device'; start gets {local:true}, players all on this device;
   send input for a given seat with NET.send(d,slot)), cfg.localMax (2-4), cfg.onMenu(), NET.isLocal(i),
   NET.local, NET.again(), NET.cover(title,cb,btn) pass-the-device screen. RACE (below) = score race helper. */
(function(){
const HOME=/claude\.ai|claudeusercontent/.test(location.host)?'':'../';
const LS=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const SS=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const N=window.NET={isHost:true,online:false,mySlot:0,pl:[],state:null,esc,started:false};
/* Online host in a background tab: browsers pause requestAnimationFrame there, which froze the game for every player.
   While this tab is hidden and hosting an online game, frames are also driven by a worker timer (~30/s), whichever fires first. */
(function(){const nr=window.requestAnimationFrame&&window.requestAnimationFrame.bind(window),nc=window.cancelAnimationFrame&&window.cancelAnimationFrame.bind(window);if(!nr||!window.Worker||!window.Blob)return;
  const pend=new Map();let seq=0,w=null,on=false;const need=()=>document.hidden&&N.online&&N.isHost&&N.started;
  const tick=()=>{if(!need()){if(w&&on){w.postMessage(0);on=false}return}const now=performance.now(),cbs=[...pend.values()];pend.clear();cbs.forEach(o=>{nc(o.r);try{o.cb(now)}catch(e){setTimeout(()=>{throw e})}})};
  const run=()=>{if(on||!need())return;if(!w){try{w=new Worker(URL.createObjectURL(new Blob(['let t=0;onmessage=e=>{clearInterval(t);t=e.data?setInterval(()=>postMessage(0),33):0}'],{type:'text/javascript'})));w.onmessage=tick}catch(e){w=null;return}}w.postMessage(1);on=true};
  window.requestAnimationFrame=function(cb){const id=++seq,o={cb};o.r=nr(t=>{pend.delete(id);cb(t)});pend.set(id,o);if(document.hidden)run();return id};
  window.cancelAnimationFrame=function(id){const o=pend.get(id);if(o){nc(o.r);pend.delete(id)}else nc(id)};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&pend.size)run()});N._bg=()=>{if(document.hidden&&pend.size)run()};
})();
let lastX={},cfg,lobby=null,rm=null,myPeer=null,joinT=0,lastIn={},inSeq=0,stSeq=0,lastSt=-1,hostPeer=null,ph='menu',lastNet=0,netT=null,code='',unsub=[];
const css=`.nx *,.nx{box-sizing:border-box}.nx input{max-width:100%;letter-spacing:normal}.nx button{text-transform:none;letter-spacing:normal}
.nx{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(8,8,14,.72);backdrop-filter:blur(6px);padding:16px;font:16px/1.5 Inter,system-ui,sans-serif;color:#15161b}
.nx[hidden]{display:none}.nx-home{display:inline-flex;align-items:center;gap:6px;font:600 14px system-ui,sans-serif;color:#5b5470;text-decoration:none;margin:-6px 0 10px;padding:6px 0}.nx-home::before{content:"";width:8px;height:8px;border-left:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg)}.nx-home:hover{color:#1e1a3c}.nx-card{background:#fffdf8;border-radius:22px;padding:26px;width:min(440px,100%);box-shadow:0 30px 70px rgba(0,0,0,.45);max-height:92vh;overflow:auto}
.nx h2{font:700 32px/1.05 Outfit,system-ui,sans-serif;margin:0 0 4px}.nx-sub{margin:0 0 18px;color:#5b5d66;font-size:15px}
.nx label{display:block;font-size:14px;font-weight:500;margin-bottom:12px}.nx input{display:block;width:100%;margin-top:4px;font:16px Inter,sans-serif;padding:11px 13px;border:1.5px solid #d9d5ca;border-radius:12px;background:#fff;color:#15161b;min-height:44px}
.nx button{font:600 16px Inter,sans-serif;min-height:46px;border:0;border-radius:12px;padding:0 18px;cursor:pointer;background:#ece8de;color:#15161b}
.nx button.p{background:var(--nx-acc,#ff6b2c);color:#fff}.nx button:disabled{opacity:.45;cursor:default}
.nx button:focus-visible,.nx input:focus{outline:3px solid var(--nx-acc,#ff6b2c);outline-offset:2px}
.nx-col{display:grid;gap:10px}.nx-row{display:flex;gap:8px}.nx-row input{margin:0;flex:1;text-transform:uppercase;letter-spacing:.2em;font-weight:600}
.nx-or{text-align:center;color:#8a8c94;font-size:13px;margin:6px 0}.nx-msg{min-height:20px;font-size:14px;color:#b3261e;margin:10px 0 0}
.nx-code{font:700 46px/1 Outfit,sans-serif;letter-spacing:.18em;text-align:center;background:#15161b;color:#fff;border-radius:16px;padding:16px 0 14px;margin:6px 0 4px}
.nx-pl{list-style:none;padding:0;margin:14px 0;display:grid;gap:6px}.nx-pl li{display:flex;align-items:center;gap:10px;background:#f3f0e8;border-radius:10px;padding:8px 12px}
.nx-dot{width:12px;height:12px;border-radius:50%;flex:none}.nx-pl.many{grid-template-columns:repeat(auto-fill,minmax(120px,1fr));max-height:40vh;overflow:auto}.nx-pl.many li{padding:6px 10px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nx-cnt{font-size:13px;color:#6b6d75;margin:10px 0 -6px}.nx-pl small{margin-left:auto;color:#6b6d75}
.nx-hud{position:fixed;top:10px;right:10px;z-index:40;display:flex;gap:6px;font:600 13px Inter,sans-serif}
.nx-hud span,.nx-hud button{background:rgba(10,10,16,.72);color:#fff;border:0;border-radius:999px;padding:8px 12px;min-height:36px;cursor:pointer;font:inherit}
.nx-off{font-size:13px;color:#6b6d75;margin:4px 0 0}`;
const COL=['#e63946','#2a9d8f','#f4a261','#457b9d','#9b5de5','#ffb703','#06d6a0','#ef476f'];
N.color=i=>i<COL.length?COL[i]:`hsl(${Math.round((i*137.508)%360)} 68% 56%)`;
const $=id=>document.getElementById(id);
function ui(){
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const d=document.createElement('div');d.className='nx';d.id='nx';document.body.appendChild(d);
  const h=document.createElement('div');h.className='nx-hud';h.id='nxh';h.hidden=true;
  h.innerHTML='<span id="nxh-t"></span><button id="nxh-m" type="button">Menu</button>';document.body.appendChild(h);if(cfg.hudStyle)Object.assign(h.style,cfg.hudStyle);
  $('nxh-m').onclick=()=>{ if(N.online&&N.started){ if(!confirmBox())return; } leave(); menu(); };
}
function confirmBox(){return true}
function name(){return ($('nx-name')&&$('nx-name').value.trim().slice(0,14))||LS('nx-name')||'Player'}
function menu(){
  ph='menu';N.started=false;N.local=false;if(cfg.onMenu){try{cfg.onMenu()}catch(e){console.warn(e)}}$('nxh').hidden=true;const d=$('nx');d.hidden=false;
  const can=!!lobby;
  d.innerHTML=`<div class="nx-card">${HOME?`<a class="nx-home" href="${HOME}">All games</a>`:''}<h2>${esc(cfg.name)}</h2><p class="nx-sub">${esc(cfg.tag)}</p>
  <label>Your name<input id="nx-name" maxlength="14" autocomplete="off"></label>
  <div class="nx-col">${cfg.solo!==false?`<button id="nx-solo" type="button">${esc(cfg.soloLabel||'Play vs computer')}</button>`:''}
  ${cfg.local?`<button id="nx-local" type="button">${esc(cfg.localLabel||'2 players · this device')}</button>`:''}
  ${cfg.noRooms?`<p class="nx-off" id="nx-cloud">${esc(cfg.roomNote||'')}</p>`:`<div class="nx-or">play online with friends · ${cfg.min}–${cfg.max} players</div>`}
  ${cfg.noRooms?'':`<button id="nx-new" class="p" type="button" ${can?'':'disabled'}>Create a room</button>
  <div class="nx-row"><input id="nx-code" maxlength="4" placeholder="CODE" aria-label="Room code" ${can?'':'disabled'}><button id="nx-join" type="button" ${can?'':'disabled'}>Join</button></div>
  ${can?'':'<p class="nx-off">Online play needs the game opened from a website (not a saved file).</p>'}`}
  </div><p class="nx-msg" id="nx-msg"></p></div>`;
  $('nx-name').value=LS('nx-name')||'';
  if($('nx-local'))$('nx-local').onclick=()=>{save();if((cfg.localMax||2)>2)pickLocal();else local(2)};
  if(cfg.noRooms){if($('nx-solo'))$('nx-solo').onclick=()=>{save();solo()};N.cloud().then(c=>{const e=$('nx-cloud');if(e)e.textContent=(c?'✓ Progress saves to your Claude account, so you can continue on any device. ':'Progress saves in this browser. Open the game on claude.ai to save to your account. ')+(cfg.roomNote||'')});return}
  const m=(location.hash||'').match(/^#r-([a-z]{4})/);if(m)$('nx-code').value=m[1].toUpperCase();
  if($('nx-solo'))$('nx-solo').onclick=()=>{save();solo()};
  $('nx-new').onclick=()=>{save();const a='abcdefghjkmnpqrstuvwxyz';let c='';for(let i=0;i<4;i++)c+=a[Math.random()*a.length|0];go(c)};
  $('nx-join').onclick=()=>{save();const c=$('nx-code').value.trim().toLowerCase();if(!/^[a-z]{4}$/.test(c)){msg('Type the 4-letter code your friend sees.');return}go(c,true)};
  $('nx-code').onkeydown=e=>{if(e.key==='Enter')$('nx-join').click()};
}
function save(){const n=name();SS('nx-name',n)}
function msg(t){const m=$('nx-msg');if(m)m.textContent=t}
function hud(){const h=$('nxh');h.hidden=false;$('nxh-t').textContent=N.local?'Same device':N.online?`Room ${code.toUpperCase()} · ${N.pl.filter(p=>!p.bot&&!p.off).length} online${N.mySlot<0?' · watching':''}`:'Solo';}
function pickLocal(){const d=$('nx');const mx=Math.min(cfg.localMax||2,4);let bs='';for(let k=2;k<=mx;k++)bs+=`<button type="button" class="${k===2?'p':''}" data-k="${k}">${k} players</button>`;
  d.innerHTML=`<div class="nx-card"><h2>${esc(cfg.name)}</h2><p class="nx-sub">How many players on this device?</p><div class="nx-col">${bs}<button type="button" id="nx-lb">Back</button></div></div>`;
  d.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>local(+b.dataset.k));$('nx-lb').onclick=menu}
let lastK=2;
function local(k){
  ph='play';N.online=false;N.isHost=true;N.local=true;N.mySlot=0;
  k=Math.max(2,Math.min(k||lastK,cfg.localMax||2,4));lastK=k;
  N.pl=[];for(let i=0;i<k;i++)N.pl.push({n:i?('Player '+(i+1)):name(),me:1,loc:1});
  $('nx').hidden=true;N.started=true;hud();
  const g=cfg.start({players:N.pl.slice(),solo:true,local:true});N.pl=g.__pl||N.pl;delete g.__pl;N.publish(g);
}
function solo(){
  ph='play';N.local=false;N.online=false;N.isHost=true;N.mySlot=0;N.pl=[{n:name(),me:1}];
  $('nx').hidden=true;N.started=true;hud();
  const g=cfg.start({players:N.pl.slice(),solo:true});N.pl=g.__pl||N.pl;delete g.__pl;N.publish(g);
}
let going=false;
async function go(c,must){
  if(going)return;going=true;msg('Connecting…');
  try{ rm=await (must&&lobby.peer?lobby.join(cfg.id+'-'+c,{mustExist:true}):lobby.join(cfg.id+'-'+c)); }catch(e){ msg(e&&e.code==='no_room'?'No room with the code '+c.toUpperCase()+' yet. Check it with your friend, or create a room.':e&&e.code==='blocked'?'Found the room, but the two devices could not link up. One network is blocking game connections: try the same Wi-Fi, or switch between Wi-Fi and mobile data.':'Could not connect. Check your internet and try again.'); return; }finally{going=false}
  code=c;N.online=true;N.local=false;ph='room';rvKey='';joinT=Date.now();lastIn={};lastSt=-1;stSeq=0;N.started=false;N.state=null;
  try{location.hash='r-'+c}catch(e){}
  rm.presence({n:name(),j:joinT,in:null,st:null,s:null}).catch(()=>{});
  unsub.push(rm.onPeers(onPeers,()=>{msg('Lost the room connection.')}));
  roomView();
}
function capMax(){return Math.max(cfg.min,Math.min(cfg.max,N.cap||cfg.max))}
function leave(){N.cap=0;siteRoom(null);unsub.forEach(u=>{try{u()}catch(e){}});unsub=[];if(rm){rm.leave().catch(()=>{});rm=null}N.online=false;N.isHost=true;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
function present(){return rm?rm.peers().filter(p=>p.kind==='viewer'&&p.presence&&p.presence.j):[]}
function elect(ps){const s=ps.slice().sort((a,b)=>(a.presence.j-b.presence.j)||(a.peer<b.peer?-1:1));return s[0]}
function onPeers(ch){
  const ps=present();const mine=ps.find(p=>p.sameTab);if(mine)myPeer=mine.peer;
  const h=elect(ps);const wasHost=N.isHost;hostPeer=h?h.peer:myPeer;N.isHost=!h||h.sameTab;
  if(N.isHost){
    if(!N.started){ // lobby: seats = present peers by join order
      const np=ps.slice().sort((a,b)=>a.presence.j-b.presence.j).slice(0,capMax()).map(p=>({p:p.peer,n:String(p.presence.n||'Player').slice(0,14)}));
      if(JSON.stringify(np)!==JSON.stringify(N.pl)||!wasHost){N.pl=np;sendSt();}
      if(N.cap&&N.pl.length>=capMax()&&N.pl.length>=cfg.min&&ph==='room'){setTimeout(()=>{if(!N.started&&N.isHost&&ph==='room'&&N.pl.length>=capMax())startGame()},900)}
    }else{
      let ch2=false;
      N.pl.forEach(s=>{if(s.bot)return;const on=ps.some(p=>p.peer===s.p);if(!on&&!s.off){s.off=1;ch2=true}if(on&&s.off){delete s.off;ch2=true}});
      ps.forEach(p=>{if(N.pl.some(s=>s.p===p.peer))return;const nm=String(p.presence.n||'');const s=N.pl.find(s=>s.off&&s.n===nm);if(s){s.p=p.peer;delete s.off;ch2=true}});
      if(!wasHost&&N.state)ch2=true;
      if(ch2){N.mySlot=N.pl.findIndex(s=>s.p===myPeer);sendSt();cfg.onState&&cfg.onState(N.state);}
      ps.forEach(p=>{if(p.sameTab)return;const i=p.presence.in;if(!i||typeof i!=='object')return;const k=+i.k||0;if(k>(lastIn[p.peer]||0)){lastIn[p.peer]=k;const sl=N.pl.findIndex(s=>s.p===p.peer);if(sl>=0&&cfg.onInput)cfg.onInput(sl,i.d)}});
    }
    if(!wasHost&&N.started&&cfg.onBecomeHost)cfg.onBecomeHost();
  }else if(h){
    const st=h.presence.st,s=h.presence.s;
    if(st&&typeof st==='object'&&s!==lastSt){lastSt=s;
      N.pl=Array.isArray(st.pl)?st.pl:[];N.mySlot=N.pl.findIndex(x=>x.p===myPeer);
      if(st.ph==='play'){ if(!N.started){N.started=true;$('nx').hidden=true;} N.state=st.g;cfg.onState&&cfg.onState(st.g); }
      else if(N.started&&st.ph==='lobby'){N.started=false;}
    }
  }
  if(cfg.onSide&&N.started)ps.forEach(p=>{if(p.sameTab)return;const x=p.presence.x;if(x&&x!==lastX[p.peer]){lastX[p.peer]=x;const sl=N.pl.findIndex(s=>s.p===p.peer);cfg.onSide(sl,x)}});
  if(!N.started&&ph==='room')roomView();
  if(N.started)hud();
}
function sendSt(){if(!rm)return;rm.presence({st:{ph:N.started?'play':'lobby',pl:N.pl,g:N.started?N.state:null},s:++stSeq}).catch(e=>{if(e&&e.code==='invalid_argument')console.warn('state too big',e.message)})}
let rvKey='';
function roomView(force){
  const d=$('nx');d.hidden=false;siteRoom(N.isHost&&!N.started?{g:FOLDER,c:code,n:N.pl.length,m:capMax()}:null);
  const ps=present();const canStart=N.isHost&&N.pl.length>=cfg.min;
  const key=JSON.stringify([N.pl,N.isHost,hostPeer,ps.length,code]);if(!force&&key===rvKey&&d.querySelector('.nx-code'))return;rvKey=key;
  d.innerHTML=`<div class="nx-card"><h2>${esc(cfg.name)}</h2><p class="nx-sub">Share this code with friends. They tap Join and type it in.</p>
  <div class="nx-code">${esc(code.toUpperCase())}</div>
  ${N.pl.length>6?`<p class="nx-cnt">${N.pl.length} / ${capMax()} players</p>`:''}<ul class="nx-pl${N.pl.length>8?' many':''}">${N.pl.map((p,i)=>`<li><span class="nx-dot" style="background:${N.color(i)}"></span>${esc(p.n)}${p.p===myPeer?' (you)':''}<small>${p.p===hostPeer?'host':''}</small></li>`).join('')||'<li>Connecting…</li>'}</ul>
  ${ps.length>capMax()?`<p class="nx-off">${ps.length-capMax()} more will watch (max ${capMax()} players).</p>`:''}${N.cap?`<p class="nx-off">Starts by itself when ${capMax()} players are in.</p>`:''}
  <div class="nx-col">${N.isHost?`<button id="nx-go" class="p" type="button" ${canStart?'':'disabled'}>${canStart?'Start game':`Waiting for ${cfg.min-N.pl.length} more…`}</button>`:'<button disabled type="button">Waiting for host to start…</button>'}
  <button id="nx-copy" type="button">Copy invite link</button><button id="nx-back" type="button">Leave room</button></div><p class="nx-msg" id="nx-msg"></p></div>`;
  if($('nx-go'))$('nx-go').onclick=startGame;
  $('nx-copy').onclick=()=>{try{navigator.clipboard.writeText(location.href.split('#')[0]+'#r-'+code).then(()=>msg('Invite link copied.'),()=>msg('Code: '+code.toUpperCase()))}catch(e){msg('Code: '+code.toUpperCase())}};
  $('nx-back').onclick=()=>{leave();menu()};
}
function startGame(){if(N.started)return;N.started=true;setTimeout(()=>N._bg&&N._bg(),0);siteRoom(null);N.mySlot=N.pl.findIndex(s=>s.p===myPeer);const g=cfg.start({players:N.pl.map(p=>({n:p.n,p:p.p})),solo:false});if(g.__pl){N.pl=g.__pl.map((x,i)=>Object.assign({},N.pl[i]||{},x));delete g.__pl}$('nx').hidden=true;hud();N.publish(g,true)}
N.publish=function(g,now){
  N.state=g;cfg.onState&&cfg.onState(g);
  if(!N.online||!N.isHost||!rm)return;
  const gap=1000/(cfg.rate||12),t=performance.now();
  if(now||t-lastNet>=gap){lastNet=t;clearTimeout(netT);netT=null;sendSt();}
  else if(!netT)netT=setTimeout(()=>{netT=null;lastNet=performance.now();sendSt()},gap-(t-lastNet));
};
N.send=function(d,slot){
  const me=(N.local&&slot!=null)?slot:N.mySlot;
  if(me<0)return;
  if(!N.online||N.isHost){cfg.onInput&&cfg.onInput(me,d);return}
  rm&&rm.presence({in:{k:++inSeq,d}}).catch(()=>{});
};
N.side=function(d){if(N.online&&rm)rm.presence({x:d}).catch(e=>console.warn('side',e&&e.message))};
N.isLocal=i=>!!(N.local&&N.pl[i]&&N.pl[i].loc);
N.isBot=i=>{const s=N.pl[i];return !!(s&&(s.bot||s.off))};
N.name=i=>(N.pl[i]&&N.pl[i].n)||('Player '+(i+1));
N.again=function(){ if(N.local)local(); else if(!N.online)solo(); else N.backToRoom(); };
N.cover=function(title,cb,btn,sub){let w=$('nx-cv');if(w)w.remove();w=document.createElement('div');w.id='nx-cv';w.className='nx';w.style.zIndex=60;
  w.innerHTML=`<div class="nx-card" style="text-align:center"><h2>${esc(title)}</h2><p class="nx-sub">${esc(sub==null?'Hand the device over. No peeking!':sub)}</p><button class="p" type="button" style="width:100%">${esc(btn||"I'm ready")}</button></div>`;
  document.body.appendChild(w);const b=w.querySelector('button');b.onclick=()=>{w.remove();cb&&cb()};setTimeout(()=>b.focus(),30)};
N.uncover=()=>{const w=$('nx-cv');if(w)w.remove()};
N.backToRoom=function(){ if(N.online&&N.isHost){N.started=false;sendSt();roomView(true)} else if(!N.online) menu(); };
N.menu=()=>{leave();menu()};
/* Saved progress: tied to the viewer's Claude account, so it follows them to any device. */
let dbP=null,uid=null;
function dbInit(){if(dbP)return dbP;const has=window.claude&&typeof claude.use==='function';
  dbP=has?Promise.all([claude.use('db'),claude.use('user')]).then(async([db,u])=>{if(!db||!u)return null;uid=await u.id();return uid?db:null}).catch(()=>null):Promise.resolve(null);return dbP}
N.load=async function(){let loc=null;try{loc=JSON.parse(LS('nx-save2-'+cfg.id)||'null')}catch(e){}
  const db=await dbInit();let cl=null;
  if(db){try{const sn=await Promise.race([db.collection('data/users/'+uid).doc(cfg.id).get(),new Promise((_,r)=>setTimeout(()=>r(0),10000))]);const v=sn&&sn.exists!==false&&sn.data?sn.data():null;if(v&&v.save)cl={save:JSON.parse(v.save),at:+v.at||0}}catch(e){}}
  const best=[loc,cl].filter(Boolean).sort((a,b)=>b.at-a.at)[0];return best?best.save:null};
let saveT=null,saveBusy=false,savePend=null;
N.save=function(obj){savePend=obj;SS('nx-save2-'+cfg.id,JSON.stringify({save:obj,at:Date.now()}));clearTimeout(saveT);saveT=setTimeout(flush,1500)};
async function flush(){if(saveBusy||!savePend)return;const db=await dbInit();if(!db)return;saveBusy=true;const o=savePend;savePend=null;
  try{await db.collection('data/users/'+uid).doc(cfg.id).set({save:JSON.stringify(o),at:Date.now()})}catch(e){if(e&&e.code==='invalid_argument')console.warn('cloud save refused',e.message)}saveBusy=false;if(savePend)flush()}
N.cloud=async()=>!!(await dbInit());
addEventListener('pagehide',()=>{if(savePend)flush()});
N.board=async function(score,label){const db=await dbInit();if(!db)return[];const nm=LS('nx-name')||'Player';
  try{const ref=db.collection('board').doc(uid);const cur=await ref.get().catch(()=>null);const v=cur&&(cur.data?cur.data():cur);
   if(score!=null&&(!v||!(v.score>=score)))await ref.set({n:nm.slice(0,14),score,label:String(label||'').slice(0,40),at:Date.now()});
   const q=await db.collection('board').orderBy('score','desc').limit(10).get();return (q.docs||q||[]).map(d=>d.data?d.data():d)}catch(e){return[]}};

/* Cheats: owner-only on claude.ai, and locked behind a password (only its SHA-256 is stored here). */
let CH={},owner=false,kb='',unlocked=false;const PH='05e9609fbffea5170ac4e8842f3d01cfa0377c5a08801bfbf62e46b75059d7ef';
try{unlocked=sessionStorage.getItem('nx-ul')==='1'}catch(e){}
N.cheats=m=>{CH=Object.assign(CH,m)};
N.owner=()=>owner;N.toast=t=>ctoast(t);
const allowed=()=>owner||!(window.claude&&typeof claude.use==='function');
function ctoast(t){let e=$('nx-ct');if(!e){e=document.createElement('div');e.id='nx-ct';e.style.cssText='position:fixed;left:50%;top:70px;transform:translateX(-50%);background:#111;color:#ffd60a;font:700 15px Inter,sans-serif;padding:10px 16px;border-radius:12px;z-index:99;border:2px solid #ffd60a;max-width:90vw;white-space:pre-line;text-align:center';document.body.appendChild(e)}e.textContent=t;e.hidden=false;clearTimeout(ctoast.t);ctoast.t=setTimeout(()=>e.hidden=true,t.length>60?6000:2400)}
async function sha(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function askPw(then){if($('nx-pw'))return;const w=document.createElement('div');w.id='nx-pw';w.style.cssText='position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.7);display:grid;place-items:center;padding:16px';
  w.innerHTML='<form style="background:#111;border:2px solid #ffd60a;border-radius:16px;padding:18px;width:min(340px,100%);display:grid;gap:10px;font:600 15px Inter,sans-serif;color:#fff"><b style="color:#ffd60a;font-size:18px">Cheat password</b><input type="password" autocomplete="off" style="font:16px Inter;padding:10px;border-radius:10px;border:0;min-height:44px" aria-label="Cheat password"><div style="display:flex;gap:8px"><button style="flex:1;min-height:44px;border:0;border-radius:10px;background:#ffd60a;font:700 15px Inter">Unlock</button><button type="button" style="min-height:44px;border:0;border-radius:10px;padding:0 14px;font:600 15px Inter">Cancel</button></div><small style="color:#ff8a8a;min-height:18px"></small></form>';
  document.body.appendChild(w);const f=w.querySelector('form'),i=f.querySelector('input');setTimeout(()=>i.focus(),30);
  f.querySelectorAll('button')[1].onclick=()=>w.remove();
  f.onsubmit=async e=>{e.preventDefault();e.stopPropagation();let ok=false;try{ok=(await sha(i.value))===PH}catch(err){}if(ok){unlocked=true;try{sessionStorage.setItem('nx-ul','1')}catch(err){}w.remove();ctoast('Cheats unlocked');then&&then()}else{f.querySelector('small').textContent='Wrong password';i.value='';i.focus()}}}
function gate(fn){if(!allowed())return;if(unlocked)fn();else askPw(fn)}
function runCheat(k){if(N.online&&!N.isHost){ctoast('Cheats work when you host the room');return}try{CH[k][1]();ctoast('Cheat: '+CH[k][0])}catch(err){}}
addEventListener('keydown',e=>{if(!allowed()||e.key.length!==1)return;const tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA')return;kb=(kb+e.key.toLowerCase()).slice(-16);
  if(kb.endsWith('parvcheat')){kb='';gate(()=>ctoast('Cheat codes:\n'+Object.keys(CH).map(k=>k+' — '+CH[k][0]).join('\n')));return}
  for(const k in CH){if(kb.endsWith(k)){kb='';gate(()=>runCheat(k));return}}},true);
let tapN=0,tapT=0;addEventListener('pointerdown',e=>{if(!allowed())return;if(e.target&&e.target.closest&&e.target.closest('button,a,input,select,textarea,[role=button]'))return;if(e.clientX>innerWidth-60&&e.clientY>innerHeight-60){const t=Date.now();tapN=t-tapT<500?tapN+1:1;tapT=t;if(tapN>=5){tapN=0;gate(cmenu)}}});
function cmenu(){let m=$('nx-cm');if(m){m.remove();return}m=document.createElement('div');m.id='nx-cm';m.style.cssText='position:fixed;right:10px;bottom:70px;z-index:99;background:#111;border:2px solid #ffd60a;border-radius:14px;padding:10px;display:grid;gap:6px';
  Object.keys(CH).forEach(k=>{const b=document.createElement('button');b.textContent=CH[k][0];b.style.cssText='min-height:40px;border:0;border-radius:10px;background:#ffd60a;color:#111;font:700 14px Inter;padding:0 12px';b.onclick=()=>runCheat(k);m.appendChild(b)});document.body.appendChild(m)}

/* Off claude.ai (e.g. GitHub Pages): rooms over WebRTC with PeerJS. The room creator relays everyone's presence. */
function peerLobby(){return new Promise(res=>{if(window.Peer)return res(mkLobby());
  const srcs=['https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js','https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'];
  const load=i=>{if(i>=srcs.length)return res(null);const sc=document.createElement('script');sc.src=srcs[i];sc.onload=()=>res(window.Peer?mkLobby():null);sc.onerror=()=>load(i+1);document.head.appendChild(sc)};load(0)})}
/* join(name,{mustExist}) : mustExist only joins a room somebody already opened (rejects with code 'no_room').
   Every step that can hang has a timeout and is tried again, so a slow or blocked connection never leaves the player on "Connecting…" forever. */
/* PeerJS's built-in relay (TURN) servers no longer exist, and looking them up only slows connecting down, so list working STUN servers here.
   window.__peerOpts can replace this (for example to add a relay server). */
const peerOpts=()=>window.__peerOpts||{config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'}]}};
function mkLobby(){return{peer:true,join:(name,jo)=>new Promise((ok,bad)=>{const hid='parvarcade-'+name,must=!!(jo&&jo.mustExist);
  let me=null,hostConn=null,conns=new Map(),pres={},subs=[],snap=[],myId='',isHost=false,dead=false,done=false,tries=0,blocked=false;
  const fire=()=>{snap=Object.keys(pres).map(id=>Object.freeze({peer:id,by:null,isMe:id===myId,sameTab:id===myId,kind:'viewer',guest:false,presence:pres[id],updatedAt:Date.now()}));const ch={peers:snap,joined:[],left:[],updated:[]};subs.forEach(f=>setTimeout(()=>f(ch),0))};
  let bt=null;const bcast=()=>{if(bt)return;bt=setTimeout(()=>{bt=null;const m=JSON.stringify({t:'all',p:pres});conns.forEach(c=>{try{c.send(m)}catch(e){}})},33)};
  const drop=p=>{if(!p)return;p._x=1;try{p.destroy()}catch(e){}};
  const R={name,peers:()=>snap,onPeers(f){subs.push(f);setTimeout(fire,0);return()=>{subs=subs.filter(x=>x!==f)}},emit:()=>Promise.resolve(),on:()=>()=>{},connected:()=>!dead,onConnection(f){setTimeout(()=>f(!dead));return()=>{}},
    presence(patch){const p=Object.assign({},pres[myId]||{});for(const k in patch){if(patch[k]===null)delete p[k];else p[k]=patch[k]}pres[myId]=p;fire();
      if(isHost)bcast();else if(hostConn&&hostConn.open){try{hostConn.send(JSON.stringify({t:'me',p}))}catch(e){}}return Promise.resolve()},
    leave(){dead=true;drop(me);return Promise.resolve()}};
  const fail=c=>{if(done||dead)return;dead=true;drop(me);bad({code:c||'upstream_error'})};
  const settle=()=>{tries=0;if(!done){done=true;ok(R)}};
  const take=id=>{const mine=pres[myId];myId=id;pres={};pres[myId]=mine||{}};
  /* start over (as host, or as guest when the room must already exist) after ms, unless something else already did */
  const again=ms=>{const p=me;if(dead||!p||p._r)return;p._r=1;if(!done&&++tries>(blocked?2:5))return fail(blocked?'blocked':'');
    setTimeout(()=>{if(dead||me!==p)return;drop(p);(must&&!done)?asGuest():asHost()},ms+Math.min(tries,8)*400)};
  /* the link to the matchmaking server can drop (wifi blip, phone sleep): reconnect so new players can still find the room */
  const keep=p=>{p.on('disconnected',()=>{setTimeout(()=>{if(!dead&&me===p&&!p.destroyed&&p.disconnected){try{p.reconnect()}catch(e){}}},2500)});
    p.on('close',()=>{if(!dead&&me===p&&!p._x)again(1000)})};
  const asHost=()=>{const p=me=new Peer(hid,peerOpts());let up=false;keep(p);
    p.on('open',id=>{if(me!==p||up)return;up=true;take(id);isHost=true;hostConn=null;conns=new Map();fire();settle()});
    p.on('connection',c=>{c.on('data',d=>{let m;try{m=JSON.parse(d)}catch(e){return}if(m.t==='me'&&m.p&&typeof m.p==='object'){pres[c.peer]=m.p;fire();bcast()}});
      c.on('open',()=>{conns.set(c.peer,c);bcast()});
      c.on('close',()=>{if(conns.get(c.peer)===c)conns.delete(c.peer);delete pres[c.peer];fire();bcast()})});
    p.on('error',e=>{if(me!==p||up)return;if(e&&e.type==='unavailable-id'){drop(p);asGuest()}else again(700)})};
  const asGuest=()=>{const p=me=new Peer(peerOpts());let c=null,up=false;keep(p);
    const t=setTimeout(()=>{if(me===p&&!up){if(p.open&&c)blocked=true;again(0)}},10000);
    p.on('open',id=>{if(me!==p||c)return;take(id);isHost=false;c=hostConn=p.connect(hid,{reliable:true});
      c.on('open',()=>{if(me!==p)return;up=true;clearTimeout(t);fire();try{c.send(JSON.stringify({t:'me',p:pres[myId]}))}catch(e){}settle()});
      c.on('data',d=>{let m;try{m=JSON.parse(d)}catch(e){return}if(m.t==='all'&&m.p){const mine=pres[myId];pres=m.p;pres[myId]=mine;fire()}});
      c.on('close',()=>{if(me!==p)return;clearTimeout(t);pres={[myId]:pres[myId]};fire();again(up?800+Math.random()*1500:300)})});
    p.on('error',e=>{if(me!==p)return;const ty=e&&e.type;
      if(ty==='peer-unavailable'){clearTimeout(t);if(must&&!done)return fail('no_room');again(200+Math.random()*600)}
      else if(!up&&!p.open)again(700)})};
  addEventListener('pagehide',e=>{if(!e.persisted&&!dead){dead=true;drop(me)}});
  must?asGuest():asHost();setTimeout(()=>fail(blocked?'blocked':''),25000)})}}
/* Room service for games with their own online code: resolves to an object with join(name) (claude.ai room or PeerJS). */
N.getLobby=function(){return (window.claude&&typeof claude.use==='function')?claude.use('room'):(location.protocol.startsWith('http')&&!window.__noPeer?peerLobby():Promise.resolve(null))};
N.setup=function(c){cfg=c;ui();menu();
  if(/[?&]preview\b/.test(location.search)){const st=document.createElement('style');st.textContent='#nx,#nxh,.nx-hud{display:none!important}';document.head.appendChild(st);if(cfg.solo!==false)setTimeout(solo,60)}
  if(window.claude&&typeof claude.use==='function')claude.use('user').then(u=>u&&u.isOwner()).then(v=>{owner=!!v},()=>{});
  const p=(window.claude&&typeof claude.use==='function')?claude.use('room'):(location.protocol.startsWith('http')&&!window.__noPeer?peerLobby():Promise.resolve(null));
  const H=hashOpts();const pv=/[?&]preview\b/.test(location.search);
  if(!pv&&H.play==='solo'&&cfg.solo!==false){clearHash();setTimeout(()=>{if(ph==='menu')solo()},60)}
  else if(!pv&&H.play==='local'&&cfg.local){clearHash();setTimeout(()=>{if(ph==='menu')local(+H.n||2)},60)}
  p.then(r=>{lobby=r;if(ph==='menu'){menu();if(r&&H.room&&H.go!=null){N.cap=+H.n||0;go(H.room)}}},()=>{});
  N.site(cfg.name);
};
function hashOpts(){const h=(location.hash||'').slice(1),o={};h.split('&').forEach(kv=>{const i=kv.indexOf('=');if(i>0)o[kv.slice(0,i)]=decodeURIComponent(kv.slice(i+1));else if(kv)o[kv]=''});const m=h.match(/^r-([a-z]{4})/);if(m)o.room=m[1];return o}
function clearHash(){try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
N.hashOpts=hashOpts;
/* Site-wide "online now": every open page joins one shared room and shows who is around and what they are playing.
   Invites ride on presence: {inv:{to:peerId,g:folder,c:code,n:count,game:name,k:stamp}}. */
let siteP=null,siteRm=null,seenInv={},siteSubs=[],myChat=[],chatSubs=[],chatSeen={},chatLog=[],lastChat=0;
try{chatLog=JSON.parse(sessionStorage.getItem('nx-chat')||'[]');chatLog.forEach(m=>chatSeen[m[0]]=1)}catch(e){chatLog=[]}
N.site=function(status,opts){opts=opts||{};
  if(window.claude&&typeof claude.use==='function')return Promise.resolve(null);
  if(!location.protocol.startsWith('http'))return Promise.resolve(null);
  if(siteP){siteP.then(r=>r&&r.presence({at:status||'',n:LS('nx-name')||'Player'}));return siteP}
  const base=opts.base!=null?opts.base:'../';
  siteP=N.getLobby().then(l=>l?l.join('site-hub'):null).then(r=>{if(!r)return null;siteRm=r;
    r.presence({n:LS('nx-name')||'Player',av:LS('nx-av')||'',lv:+LS('nx-lv')||1,at:status||'',j:Date.now(),ch:myChat.slice(-20),rm:curRoom});
    r.onPeers(()=>{const ps=r.peers();const me=ps.find(p=>p.isMe);
      let newMsg=false;ps.forEach(p=>{const c=p.presence&&p.presence.ch;if(Array.isArray(c))c.forEach(m=>{if(Array.isArray(m)&&m.length>=3&&!chatSeen[m[0]]){chatSeen[m[0]]=1;chatLog.push([+m[0]||0,String(m[1]).slice(0,200),String(m[2]||'Player').slice(0,14),String(m[3]||'').slice(0,4)]);newMsg=true}})});
      if(newMsg){chatLog.sort((a,b)=>a[0]-b[0]);if(chatLog.length>150)chatLog.splice(0,chatLog.length-150);try{sessionStorage.setItem('nx-chat',JSON.stringify(chatLog))}catch(e){}chatSubs.forEach(f=>{try{f(chatLog)}catch(e){}})}
      ps.forEach(p=>{const v=p.presence&&p.presence.inv;if(!me||!v||v.to!==me.peer||seenInv[v.k])return;seenInv[v.k]=1;if(Date.now()-v.k<120000)inviteCard(p.presence.n,v,base)});
      siteSubs.forEach(f=>{try{f(ps.filter(p=>p.presence&&p.presence.j))}catch(e){}})});
    return r}).catch(()=>null);
  siteP.then(r=>{if(r)return;siteP=null;siteTry=(siteTry||0)+1;if(siteTry<6)setTimeout(()=>{if(!siteP)N.site(status,opts)},3000*siteTry)});
  return siteP};
let siteTry=0;
const FOLDER=(location.pathname.replace(/\/index\.html$/,'').replace(/\/$/,'').split('/').pop()||'');let lastRoomKey='';
let curRoom=null;
function siteRoom(v){const k=JSON.stringify(v);if(k===lastRoomKey)return;lastRoomKey=k;curRoom=v;if(siteRm)siteRm.presence({rm:v});else if(siteP)siteP.then(r=>{if(r&&lastRoomKey===k)r.presence({rm:v})})}
N.onSite=f=>{siteSubs.push(f);if(siteRm)f(siteRm.peers().filter(p=>p.presence&&p.presence.j))};
N.invite=function(peer,inv){if(!siteRm)return false;inv.to=peer;inv.k=Date.now()+Math.random();siteRm.presence({inv});return true};
N.siteName=n=>{if(siteRm)siteRm.presence({n,av:LS('nx-av')||''})};
/* Site chat: each page publishes its own last 20 messages in presence; everyone merges what they see. */
N.chatSend=function(t){t=String(t||'').replace(/\s+/g,' ').trim().slice(0,200);if(!t||!siteRm)return false;const now=Date.now();if(now-lastChat<800)return false;lastChat=now;
  const m=[now+Math.random()/10,t,(LS('nx-name')||'Player').slice(0,14),LS('nx-av')||''];myChat.push(m);if(myChat.length>20)myChat.shift();siteRm.presence({ch:myChat.slice()});return true};
N.onChat=f=>{chatSubs.push(f);f(chatLog)};
function inviteCard(from,v,base){const id='nx-inv';let w=document.getElementById(id);if(!w){w=document.createElement('div');w.id=id;w.style.cssText='position:fixed;right:16px;bottom:16px;z-index:120;display:grid;gap:10px;max-width:calc(100vw - 32px);width:340px';document.body.appendChild(w)}
  const c=document.createElement('div');c.style.cssText='background:#fffdf8;color:#15161b;border-radius:18px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.45);font:15px/1.45 Hind,Inter,system-ui,sans-serif;animation:nxIn .35s cubic-bezier(.2,.9,.3,1.2)';
  c.innerHTML=`<style>@keyframes nxIn{from{opacity:0;transform:translateY(20px) scale(.96)}}</style><b style="font-size:17px">${esc(from||'A friend')} invited you</b><div style="color:#5b5d66;margin:2px 0 12px">to play ${esc(v.game||v.g)}${v.n?` · ${+v.n} players`:''}</div><div style="display:flex;gap:8px"><button type="button" data-a="y" style="flex:1;min-height:44px;border:0;border-radius:12px;background:#f6a91f;color:#241400;font:700 16px Hind,Inter,sans-serif;cursor:pointer">Join</button><button type="button" data-a="n" style="min-height:44px;border:0;border-radius:12px;background:#ece8de;padding:0 16px;font:600 15px Hind,Inter,sans-serif;cursor:pointer">Not now</button></div>`;
  w.appendChild(c);const t=setTimeout(()=>c.remove(),90000);
  c.querySelector('[data-a=y]').onclick=()=>{clearTimeout(t);const u=base+encodeURIComponent(v.g)+'/index.html#r-'+String(v.c).replace(/[^a-z]/g,'').slice(0,4)+'&go';if(location.href.split('#')[0].endsWith('/'+v.g+'/index.html')||location.pathname.endsWith('/'+v.g+'/')){location.hash='r-'+v.c+'&go';location.reload()}else location.href=u};
  c.querySelector('[data-a=n]').onclick=()=>{clearTimeout(t);c.remove()}}
})();

/* RACE: turn any single-player game into a score race on top of NET.
   RACE.setup({id,name,tag,max:4,unit:'points',low:false,timeLimit:0,
     begin(info){...}   // start a fresh run now. info={mode:'solo'|'local'|'online',slot,name}
     stop(){...}        // optional: abort the current run (menu / race over)
     score(){...}       // needed when timeLimit>0: current score when time runs out
     solo(){...}        // optional: what the Solo button does (default begin({mode:'solo'}))
     soloLabel, localLabel })
   The game calls RACE.done(score) when a run ends, and may call RACE.live(score) any time (online live board).
   bare:true = fmt() already says everything, don't append the unit.
   RACE.active() is true during a local or online race; RACE.mode() gives 'solo'|'local'|'online'. */
(function(){
const N=window.NET,esc=N.esc;let C=null,G=null,began=-1,liveT=0,liveV=null,timer=null,endAt=0,doneSent=-1;
const $=id=>document.getElementById(id);
function css(){const s=document.createElement('style');s.textContent=`.nx-hud{top:calc(50% - 112px)!important;right:auto!important;left:8px!important;font-size:12px!important}.nx-hud span,.nx-hud button{padding:6px 10px!important;min-height:30px!important;line-height:1.2!important}
.rc-hud{position:fixed;left:8px;top:calc(50% - 46px);opacity:.92;z-index:45;background:rgba(10,10,16,.78);color:#fff;border-radius:14px;padding:8px 12px;font:600 13px/1.5 Inter,system-ui,sans-serif;min-width:150px;pointer-events:none}
.rc-hud b{font:700 14px Outfit,Inter,sans-serif;display:block;margin-bottom:2px}.rc-hud div{display:flex;gap:10px;justify-content:space-between}.rc-hud i{font-style:normal;opacity:.7}
.rc-hud .t{font:700 18px Outfit,Inter,sans-serif;color:#ffd166}.rc-res{list-style:none;padding:0;margin:14px 0;display:grid;gap:6px}.rc-res li{display:flex;gap:10px;align-items:center;background:#f3f0e8;border-radius:10px;padding:9px 12px;font-weight:600}
.rc-res li:first-child{background:#ffe08a}.rc-res small{margin-left:auto}`;document.head.appendChild(s)}
const unit=()=>C.unit||'points';
const fmt=v=>v==null?'…':(C.fmt?C.fmt(v):String(Math.round(v*100)/100));
function rank(g){const r=g.pl.map((n,i)=>({n,i,s:g.sc[i]}));r.sort((a,b)=>a.s==null?1:b.s==null?-1:C.low?a.s-b.s:b.s-a.s);return r}
function hud(g){let h=$('rc-hud');if(!h){h=document.createElement('div');h.id='rc-hud';h.className='rc-hud';document.body.appendChild(h)}
  if(!g||g.mode==='solo'||g.ph==='done'){h.hidden=true;return}h.hidden=false;
  const left=endAt?Math.max(0,Math.ceil((endAt-Date.now())/1000)):0;
  const big=g.mode==='online'&&g.pl.length>8;let order=g.pl.map((_,i)=>i);if(big){const val=i=>g.sc[i]!=null?g.sc[i]:g.live[i]||0;order.sort((a,b)=>C.low?val(a)-val(b):val(b)-val(a));const me=N.mySlot;order=order.slice(0,6).concat(order.slice(6).includes(me)?[me]:[])}
  const rows=order.map(i=>[g.pl[i],i]).map(([n,i])=>{if(g.mode==='online'&&N.isBot(i)&&g.sc[i]==null)return `<div><span>${esc(n)}</span><i>left</i></div>`;
    const v=g.sc[i]!=null?fmt(g.sc[i])+' ✓':g.mode==='local'?(i===g.turn?'playing':i<g.turn?'':'waiting'):fmt(g.live[i]);return `<div><span>${esc(n)}${(g.mode==='online'?i===N.mySlot:i===g.turn)?' ◀':''}</span><i>${v}</i></div>`}).join('');
  h.innerHTML=`<b>${g.mode==='local'?esc(g.pl[g.turn])+"'s turn":'Race · '+esc(unit())+(big?' · '+g.pl.length+' racers':'')}</b>${left?`<div class="t">${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}</div>`:''}${rows}`}
function startTimer(){clearInterval(timer);endAt=0;if(!C.timeLimit)return;endAt=Date.now()+C.timeLimit*1000;timer=setInterval(()=>{hud(G);if(Date.now()>=endAt){clearInterval(timer);endAt=0;let v=0;try{v=+C.score()||0}catch(e){}RACE.done(v)}},500)}
function run(info){N.uncover&&N.uncover();doneSent=-1;try{C.begin(info)}catch(e){console.error(e)}startTimer();hud(G)}
function stop(){clearInterval(timer);endAt=0;if(C.stop){try{C.stop()}catch(e){}}}
function results(g){stop();hud(null);let w=$('rc-done');if(w)w.remove();w=document.createElement('div');w.id='rc-done';w.className='nx';w.style.zIndex=61;
  const r=rank(g);const canAgain=g.mode==='local'||N.isHost;
  w.innerHTML=`<div class="nx-card"><h2>${esc(r[0]&&r[0].s!=null?r[0].n+' wins!':'Race over')}</h2><p class="nx-sub">${esc(C.name)} · ${C.low?'lowest':'highest'} ${esc(unit())} wins</p>
  <ol class="rc-res" style="max-height:46vh;overflow:auto">${r.map((x,k)=>`<li>${k+1}. ${esc(x.n)}<small>${x.s==null?'did not finish':fmt(x.s)+(C.bare?'':' '+esc(unit()))}</small></li>`).join('')}</ol>
  <div class="nx-col">${canAgain?'<button class="p" id="rc-again" type="button">Race again</button>':'<button disabled type="button">Waiting for the host…</button>'}<button id="rc-menu" type="button">Menu</button></div></div>`;
  document.body.appendChild(w);if($('rc-again'))$('rc-again').onclick=()=>{w.remove();if(g.mode==='local')N.again();else{const ng=fresh(g.pl.length,g.pl);N.publish(ng,true)}};
  $('rc-menu').onclick=()=>{w.remove();N.menu()}}
function fresh(n,names){return{mode:'online',pl:names.slice(0,n),sc:Array(n).fill(null),live:Array(n).fill(0),ph:'play',t:Date.now()}}
function onState(g){G=g;if(!g)return;
  if(g.mode==='online'&&g.ph==='play'&&began!==g.t&&N.mySlot>=0){began=g.t;const w=$('rc-done');if(w)w.remove();run({mode:'online',slot:N.mySlot,name:N.name(N.mySlot)})}
  if(g.ph==='done'){if(!$('rc-done'))results(g)}else hud(g)}
function finish(g){if(g.mode==='online'){g.ph=g.pl.every((_,i)=>g.sc[i]!=null||N.isBot(i))?'done':'play'}}
window.RACE={
  setup(c){C=c;css();
    N.setup({id:c.id,name:c.name,tag:c.tag,min:2,max:c.max||50,rate:4,local:true,localMax:c.localMax||4,
      soloLabel:c.soloLabel||'Play solo',localLabel:c.localLabel||'Take turns · this device (2–4)',
      onMenu(){G=null;began=-1;stop();hud(null);const w=$('rc-done');if(w)w.remove()},
      start({players,solo,local}){const names=players.map(p=>p.n);
        if(solo&&!local){G={mode:'solo',pl:names,sc:[null]};setTimeout(()=>{N.uncover();hud(null);if(C.solo)C.solo();else run({mode:'solo',slot:0,name:names[0]})},0);return G}
        if(local){const g={mode:'local',pl:names,sc:Array(names.length).fill(null),live:[],turn:0,ph:'play'};setTimeout(()=>N.cover(names[0]+' goes first',()=>run({mode:'local',slot:0,name:names[0]}),'Start'),0);return g}
        began=-1;return fresh(names.length,names)},
      onInput(slot,d){const g=G;if(!g||g.mode!=='online'||!d)return;
        if(d.a==='live'&&g.ph==='play'){g.live[slot]=+d.s||0;N.publish(g)}
        if(d.a==='done'&&g.ph==='play'&&g.sc[slot]==null){g.sc[slot]=+d.s||0;finish(g);N.publish(g,true)}},
      onState,
      onBecomeHost(){if(G){finish(G);N.publish(G,true)}}});
    setInterval(()=>{const g=G;if(g&&g.mode==='online'&&N.isHost&&g.ph==='play'){const was=g.ph;finish(g);if(g.ph!==was)N.publish(g,true)}},1500)},
  done(score){const g=G;if(!g||g.mode==='solo')return;clearInterval(timer);endAt=0;
    if(g.mode==='local'){if(g.ph!=='play'||g.sc[g.turn]!=null)return;g.sc[g.turn]=+score||0;const who=g.pl[g.turn];g.turn++;
      if(g.turn>=g.pl.length){g.ph='done';stop();setTimeout(()=>results(g),900);return}
      stop();const nx=g.pl[g.turn];setTimeout(()=>N.cover(nx+"'s turn",()=>run({mode:'local',slot:g.turn,name:nx}),'Start',`${who} scored ${fmt(score)}${C.bare?'':' '+unit()}. Hand the device to ${nx}.`),900);hud(g);return}
    if(doneSent===g.t)return;doneSent=g.t;N.send({a:'done',s:+score||0});stop()},
  live(score){const g=G;if(!g||g.mode!=='online'||g.ph!=='play')return;liveV=+score||0;const t=Date.now();if(t-liveT<700)return;liveT=t;N.send({a:'live',s:liveV})},
  active(){return !!(G&&G.mode!=='solo'&&G.ph==='play')},
  mode(){return G?G.mode:'solo'},
  info(){return G}
};
})();
