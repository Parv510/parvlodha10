/* NET kit: room-code lobby + host-authoritative state over room presence.
   Game supplies: id,name,tag,min,max,start({players,solo})->g,onInput(slot,d),onState(g),rate?
   Host keeps all authoritative state in g and calls NET.publish(g). Players call NET.send(d). */
(function(){
const LS=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const SS=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const N=window.NET={isHost:true,online:false,mySlot:0,pl:[],state:null,esc,started:false};
let lastX={},cfg,lobby=null,rm=null,myPeer=null,joinT=0,lastIn={},inSeq=0,stSeq=0,lastSt=-1,hostPeer=null,ph='menu',lastNet=0,netT=null,code='',unsub=[];
const css=`.nx{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:rgba(8,8,14,.72);backdrop-filter:blur(6px);padding:16px;font:16px/1.5 Inter,system-ui,sans-serif;color:#15161b}
.nx[hidden]{display:none}.nx-card{background:#fffdf8;border-radius:22px;padding:26px;width:min(440px,100%);box-shadow:0 30px 70px rgba(0,0,0,.45);max-height:92vh;overflow:auto}
.nx h2{font:700 32px/1.05 Outfit,system-ui,sans-serif;margin:0 0 4px}.nx-sub{margin:0 0 18px;color:#5b5d66;font-size:15px}
.nx label{display:block;font-size:14px;font-weight:500;margin-bottom:12px}.nx input{display:block;width:100%;margin-top:4px;font:16px Inter,sans-serif;padding:11px 13px;border:1.5px solid #d9d5ca;border-radius:12px;background:#fff;color:#15161b;min-height:44px}
.nx button{font:600 16px Inter,sans-serif;min-height:46px;border:0;border-radius:12px;padding:0 18px;cursor:pointer;background:#ece8de;color:#15161b}
.nx button.p{background:var(--nx-acc,#ff6b2c);color:#fff}.nx button:disabled{opacity:.45;cursor:default}
.nx button:focus-visible,.nx input:focus{outline:3px solid var(--nx-acc,#ff6b2c);outline-offset:2px}
.nx-col{display:grid;gap:10px}.nx-row{display:flex;gap:8px}.nx-row input{margin:0;flex:1;text-transform:uppercase;letter-spacing:.2em;font-weight:600}
.nx-or{text-align:center;color:#8a8c94;font-size:13px;margin:6px 0}.nx-msg{min-height:20px;font-size:14px;color:#b3261e;margin:10px 0 0}
.nx-code{font:700 46px/1 Outfit,sans-serif;letter-spacing:.18em;text-align:center;background:#15161b;color:#fff;border-radius:16px;padding:16px 0 14px;margin:6px 0 4px}
.nx-pl{list-style:none;padding:0;margin:14px 0;display:grid;gap:6px}.nx-pl li{display:flex;align-items:center;gap:10px;background:#f3f0e8;border-radius:10px;padding:8px 12px}
.nx-dot{width:12px;height:12px;border-radius:50%;flex:none}.nx-pl small{margin-left:auto;color:#6b6d75}
.nx-hud{position:fixed;top:10px;right:10px;z-index:40;display:flex;gap:6px;font:600 13px Inter,sans-serif}
.nx-hud span,.nx-hud button{background:rgba(10,10,16,.72);color:#fff;border:0;border-radius:999px;padding:8px 12px;min-height:36px;cursor:pointer;font:inherit}
.nx-off{font-size:13px;color:#6b6d75;margin:4px 0 0}`;
const COL=['#e63946','#2a9d8f','#f4a261','#457b9d','#9b5de5','#ffb703','#06d6a0','#ef476f'];
N.color=i=>COL[i%COL.length];
const $=id=>document.getElementById(id);
function ui(){
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const d=document.createElement('div');d.className='nx';d.id='nx';document.body.appendChild(d);
  const h=document.createElement('div');h.className='nx-hud';h.id='nxh';h.hidden=true;
  h.innerHTML='<span id="nxh-t"></span><button id="nxh-m" type="button">Menu</button>';document.body.appendChild(h);
  $('nxh-m').onclick=()=>{ if(N.online&&N.started){ if(!confirmBox())return; } leave(); menu(); };
}
function confirmBox(){return true}
function name(){return ($('nx-name')&&$('nx-name').value.trim().slice(0,14))||LS('nx-name')||'Player'}
function menu(){
  ph='menu';N.started=false;$('nxh').hidden=true;const d=$('nx');d.hidden=false;
  const can=!!lobby;
  d.innerHTML=`<div class="nx-card"><h2>${esc(cfg.name)}</h2><p class="nx-sub">${esc(cfg.tag)}</p>
  <label>Your name<input id="nx-name" maxlength="14" autocomplete="off"></label>
  <div class="nx-col">${cfg.solo!==false?`<button id="nx-solo" type="button">${esc(cfg.soloLabel||'Play vs computer')}</button>`:''}
  ${cfg.noRooms?`<p class="nx-off" id="nx-cloud">${esc(cfg.roomNote||'')}</p>`:`<div class="nx-or">play online with friends · ${cfg.min}–${cfg.max} players</div>`}
  ${cfg.noRooms?'':`<button id="nx-new" class="p" type="button" ${can?'':'disabled'}>Create a room</button>
  <div class="nx-row"><input id="nx-code" maxlength="4" placeholder="CODE" aria-label="Room code" ${can?'':'disabled'}><button id="nx-join" type="button" ${can?'':'disabled'}>Join</button></div>
  ${can?'':'<p class="nx-off">Online play connects once the game is open on claude.ai. Friends need the game shared with them.</p>'}`}
  </div><p class="nx-msg" id="nx-msg"></p></div>`;
  $('nx-name').value=LS('nx-name')||'';
  if(cfg.noRooms){if($('nx-solo'))$('nx-solo').onclick=()=>{save();solo()};N.cloud().then(c=>{const e=$('nx-cloud');if(e)e.textContent=(c?'✓ Progress saves to your Claude account, so you can continue on any device. ':'Progress saves in this browser. Open the game on claude.ai to save to your account. ')+(cfg.roomNote||'')});return}
  const m=(location.hash||'').match(/^#r-([a-z]{4})$/);if(m)$('nx-code').value=m[1].toUpperCase();
  if($('nx-solo'))$('nx-solo').onclick=()=>{save();solo()};
  $('nx-new').onclick=()=>{save();const a='abcdefghjkmnpqrstuvwxyz';let c='';for(let i=0;i<4;i++)c+=a[Math.random()*a.length|0];go(c)};
  $('nx-join').onclick=()=>{save();const c=$('nx-code').value.trim().toLowerCase();if(!/^[a-z]{4}$/.test(c)){msg('Type the 4-letter code your friend sees.');return}go(c)};
  $('nx-code').onkeydown=e=>{if(e.key==='Enter')$('nx-join').click()};
}
function save(){const n=name();SS('nx-name',n)}
function msg(t){const m=$('nx-msg');if(m)m.textContent=t}
function hud(){const h=$('nxh');h.hidden=false;$('nxh-t').textContent=N.online?`Room ${code.toUpperCase()} · ${N.pl.filter(p=>!p.bot&&!p.off).length} online${N.mySlot<0?' · watching':''}`:'Solo';}
function solo(){
  N.online=false;N.isHost=true;N.mySlot=0;N.pl=[{n:name(),me:1}];
  $('nx').hidden=true;N.started=true;hud();
  const g=cfg.start({players:N.pl.slice(),solo:true});N.pl=g.__pl||N.pl;delete g.__pl;N.publish(g);
}
async function go(c){
  msg('Connecting…');
  try{ rm=await lobby.join(cfg.id+'-'+c); }catch(e){ msg('Could not reach the room. Try again in a moment.'); return; }
  code=c;N.online=true;ph='room';rvKey='';joinT=Date.now();lastIn={};lastSt=-1;stSeq=0;N.started=false;N.state=null;
  try{location.hash='r-'+c}catch(e){}
  rm.presence({n:name(),j:joinT,in:null,st:null,s:null}).catch(()=>{});
  unsub.push(rm.onPeers(onPeers,()=>{msg('Lost the room connection.')}));
  roomView();
}
function leave(){unsub.forEach(u=>{try{u()}catch(e){}});unsub=[];if(rm){rm.leave().catch(()=>{});rm=null}N.online=false;N.isHost=true;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
function present(){return rm?rm.peers().filter(p=>p.kind==='viewer'&&p.presence&&p.presence.j):[]}
function elect(ps){const s=ps.slice().sort((a,b)=>(a.presence.j-b.presence.j)||(a.peer<b.peer?-1:1));return s[0]}
function onPeers(ch){
  const ps=present();const mine=ps.find(p=>p.sameTab);if(mine)myPeer=mine.peer;
  const h=elect(ps);const wasHost=N.isHost;hostPeer=h?h.peer:myPeer;N.isHost=!h||h.sameTab;
  if(N.isHost){
    if(!N.started){ // lobby: seats = present peers by join order
      const np=ps.slice().sort((a,b)=>a.presence.j-b.presence.j).slice(0,cfg.max).map(p=>({p:p.peer,n:String(p.presence.n||'Player').slice(0,14)}));
      if(JSON.stringify(np)!==JSON.stringify(N.pl)||!wasHost){N.pl=np;sendSt();}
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
  if(cfg.onSide&&N.started)ps.forEach(p=>{if(p.sameTab)return;const x=p.presence.x;if(x&&x!==lastX[p.peer]){lastX[p.peer]=x;const sl=N.pl.findIndex(s=>s.p===p.peer);cfg.onSide(sl,x)}});
  if(!N.started&&ph==='room')roomView();
  if(N.started)hud();
}
function sendSt(){if(!rm)return;rm.presence({st:{ph:N.started?'play':'lobby',pl:N.pl,g:N.started?N.state:null},s:++stSeq}).catch(e=>{if(e&&e.code==='invalid_argument')console.warn('state too big',e.message)})}
let rvKey='';
function roomView(force){
  const d=$('nx');d.hidden=false;
  const ps=present();const canStart=N.isHost&&N.pl.length>=cfg.min;
  const key=JSON.stringify([N.pl,N.isHost,hostPeer,ps.length,code]);if(!force&&key===rvKey&&d.querySelector('.nx-code'))return;rvKey=key;
  d.innerHTML=`<div class="nx-card"><h2>${esc(cfg.name)}</h2><p class="nx-sub">Share this code with friends. They tap Join and type it in.</p>
  <div class="nx-code">${esc(code.toUpperCase())}</div>
  <ul class="nx-pl">${N.pl.map((p,i)=>`<li><span class="nx-dot" style="background:${N.color(i)}"></span>${esc(p.n)}${p.p===myPeer?' (you)':''}<small>${p.p===hostPeer?'host':''}</small></li>`).join('')||'<li>Connecting…</li>'}</ul>
  ${ps.length>cfg.max?`<p class="nx-off">${ps.length-cfg.max} more will watch (max ${cfg.max} players).</p>`:''}
  <div class="nx-col">${N.isHost?`<button id="nx-go" class="p" type="button" ${canStart?'':'disabled'}>${canStart?'Start game':`Waiting for ${cfg.min-N.pl.length} more…`}</button>`:'<button disabled type="button">Waiting for host to start…</button>'}
  <button id="nx-copy" type="button">Copy code</button><button id="nx-back" type="button">Leave room</button></div><p class="nx-msg" id="nx-msg"></p></div>`;
  if($('nx-go'))$('nx-go').onclick=()=>{N.started=true;N.mySlot=N.pl.findIndex(s=>s.p===myPeer);const g=cfg.start({players:N.pl.map(p=>({n:p.n,p:p.p})),solo:false});if(g.__pl){N.pl=g.__pl.map((x,i)=>Object.assign({},N.pl[i]||{},x));delete g.__pl}$('nx').hidden=true;hud();N.publish(g,true)};
  $('nx-copy').onclick=()=>{try{navigator.clipboard.writeText(code.toUpperCase()).then(()=>msg('Code copied.'),()=>msg('Code: '+code.toUpperCase()))}catch(e){msg('Code: '+code.toUpperCase())}};
  $('nx-back').onclick=()=>{leave();menu()};
}
N.publish=function(g,now){
  N.state=g;cfg.onState&&cfg.onState(g);
  if(!N.online||!N.isHost||!rm)return;
  const gap=1000/(cfg.rate||12),t=performance.now();
  if(now||t-lastNet>=gap){lastNet=t;clearTimeout(netT);netT=null;sendSt();}
  else if(!netT)netT=setTimeout(()=>{netT=null;lastNet=performance.now();sendSt()},gap-(t-lastNet));
};
N.send=function(d){
  if(N.mySlot<0)return;
  if(!N.online||N.isHost){cfg.onInput&&cfg.onInput(N.mySlot,d);return}
  rm&&rm.presence({in:{k:++inSeq,d}}).catch(()=>{});
};
N.side=function(d){if(N.online&&rm)rm.presence({x:d}).catch(e=>console.warn('side',e&&e.message))};
N.isBot=i=>{const s=N.pl[i];return !!(s&&(s.bot||s.off))};
N.name=i=>(N.pl[i]&&N.pl[i].n)||('Player '+(i+1));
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
let tapN=0,tapT=0;addEventListener('pointerdown',e=>{if(!allowed())return;if(e.clientX>innerWidth-60&&e.clientY>innerHeight-60){const t=Date.now();tapN=t-tapT<500?tapN+1:1;tapT=t;if(tapN>=5){tapN=0;gate(cmenu)}}});
function cmenu(){let m=$('nx-cm');if(m){m.remove();return}m=document.createElement('div');m.id='nx-cm';m.style.cssText='position:fixed;right:10px;bottom:70px;z-index:99;background:#111;border:2px solid #ffd60a;border-radius:14px;padding:10px;display:grid;gap:6px';
  Object.keys(CH).forEach(k=>{const b=document.createElement('button');b.textContent=CH[k][0];b.style.cssText='min-height:40px;border:0;border-radius:10px;background:#ffd60a;color:#111;font:700 14px Inter;padding:0 12px';b.onclick=()=>runCheat(k);m.appendChild(b)});document.body.appendChild(m)}
N.setup=function(c){cfg=c;ui();menu();
  if(window.claude&&typeof claude.use==='function')claude.use('user').then(u=>u&&u.isOwner()).then(v=>{owner=!!v},()=>{});
  const p=(window.claude&&typeof claude.use==='function')?claude.use('room'):Promise.resolve(null);
  p.then(r=>{lobby=r;if(ph==='menu')menu()},()=>{});
};
})();
