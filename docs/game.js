{
const $=i=>document.getElementById(i),R=Math.random,PI=Math.PI,rad=PI/180,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+R()*(b-a),pick=a=>a[R()*a.length|0],fmt=n=>'$'+n.toLocaleString('id-ID');
const angd=(a,b)=>{let d=(a-b)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
const TOUCH=matchMedia('(pointer:coarse)').matches||/[?&]touch/.test(location.search);
const opt=Object.assign({side:'T',mr:6,diff:1,auto:1,sens:1},(()=>{try{return JSON.parse(localStorage.fb_opt||'{}')}catch(e){return{}}})());
const store=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};

// ---------- Renderer ----------
let ren;try{ren=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'})}catch(e){$('load').textContent='Browser ini gak bisa buka 3D (WebGL mati). Coba browser lain.';throw e}
let pr=Math.min(devicePixelRatio||1,1.75);ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;ren.autoClear=false;
const scene=new THREE.Scene,cam=new THREE.PerspectiveCamera(70,1,.08,400);cam.rotation.order='YXZ';
const vs=new THREE.Scene,vc=new THREE.PerspectiveCamera(52,1,.01,10);vs.add(new THREE.HemisphereLight('#e8f0f0','#b98058',.85));{const l=new THREE.DirectionalLight('#ffe2b4',.75);l.position.set(-2,3,2);vs.add(l)}
buildWorld(scene);ren.shadowMap.needsUpdate=true;
let baseFov=70;
let rot=false,SW=innerWidth,SH=innerHeight;
function size(){if(document.activeElement?.tagName==='INPUT')return;const iw=innerWidth,ih=innerHeight;rot=TOUCH&&ih>iw;const w=SW=rot?ih:iw,h=SH=rot?iw:ih,S=$('stage');S.classList.toggle('rot',rot);S.style.width=rot?w+'px':'';S.style.height=rot?h+'px':'';S.style.setProperty('--vw',w/100+'px');S.style.setProperty('--vh',h/100+'px');document.body.classList.toggle('narrow',w<=620);document.body.classList.toggle('short',h<=480);ren.setPixelRatio(pr);ren.setSize(w,h,false);cam.aspect=vc.aspect=w/h;baseFov=w>h?68:80;vc.fov=w>h?50:62;vc.updateProjectionMatrix()}
addEventListener('resize',size);document.addEventListener('focusout',()=>setTimeout(size,350));size();
const xy=e=>rot?{x:e.clientY,y:innerWidth-e.clientX}:{x:e.clientX,y:e.clientY};

// ---------- Suara ----------
let ac,noise,mg;
function audio(){if(ac){ac.resume();return}try{ac=new(window.AudioContext||webkitAudioContext);mg=ac.createDynamicsCompressor();const v=ac.createGain();v.gain.value=.7;mg.connect(v);v.connect(ac.destination);noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1}catch(e){ac=null}}
function out(pos,vol){let v=vol,pan=0;if(pos){const dx=pos.x-cam.position.x,dz=pos.z-cam.position.z,d=Math.hypot(dx,dz);v*=1/(1+d*d/160);if(v<.004)return null;const a=cam.rotation.y;pan=cl((dx*Math.cos(a)-dz*Math.sin(a))/(d+2),-.85,.85)}const g=ac.createGain();g.gain.value=v;if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(mg)}else g.connect(mg);return g}
function nz(pos,vol,dur,f0,f1,type='lowpass',dl=0){if(!ac||fast>1)return;const o=out(pos,1);if(!o)return;const t=ac.currentTime+dl,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(o);s.start(t,R()*.5,dur+.02)}
function tn(pos,vol,dur,f0,f1,type='sine',dl=0){if(!ac||fast>1)return;const o=out(pos,1);if(!o)return;const t=ac.currentTime+dl,s=ac.createOscillator(),g=ac.createGain();s.type=type;s.frequency.setValueAtTime(f0,t);s.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(g);g.connect(o);s.start(t);s.stop(t+dur+.02)}
function gunSnd(id,p){const g=GUNS[id],pos=p===view()?null:p,big=g.dmg>80||g.pel?1.5:g.cat==='pistol'?.75:1;if(g.melee){nz(pos,.25,.14,3000,700,'bandpass');return}nz(pos,.75*big,.09+.1*big,6500-big*1500,500);nz(pos,.35*big,.3*big,1300,120);tn(pos,.7*big,.11*big,190/big,45)}

// ---------- Efek ----------
const parts=[],PN=180,pGeo=new THREE.BufferGeometry,pPos=new Float32Array(PN*3),pCol=new Float32Array(PN*3);pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));pGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
const pts=new THREE.Points(pGeo,new THREE.PointsMaterial({size:.09,vertexColors:true}));pts.frustumCulled=false;scene.add(pts);let pi=0;for(let i=0;i<PN;i++)parts.push({l:0,x:0,y:-9,z:0,a:0,b:0,c:0});
const puff=(x,y,z,n,c,s=2)=>{const k=new THREE.Color(c);for(let i=0;i<n;i++){const j=pi++%PN,p=parts[j];p.x=x;p.y=y;p.z=z;p.a=rnd(-s,s);p.b=rnd(0,s*1.3);p.c=rnd(-s,s);p.l=rnd(.25,.6);pCol.set([k.r,k.g,k.b],j*3)}pGeo.attributes.color.needsUpdate=true};
const TN2=24,trs=[];for(let i=0;i<TN2;i++){const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));const m=new THREE.Line(g,new THREE.LineBasicMaterial({color:'#fff0b0',transparent:true}));m.frustumCulled=false;m.visible=false;scene.add(m);trs.push(m)}let ti=0;
const tracer=(a,b)=>{const m=trs[ti++%TN2];m.geometry.attributes.position.array.set([a.x,a.y,a.z,b.x,b.y,b.z]);m.geometry.attributes.position.needsUpdate=true;m.visible=true;m.material.opacity=.7};
const DN=90,dec=new THREE.InstancedMesh(new THREE.CircleGeometry(.045,6),new THREE.MeshBasicMaterial({color:'#2a1a14',polygonOffset:true,polygonOffsetFactor:-1}),DN);dec.count=0;dec.frustumCulled=false;scene.add(dec);let di=0;const dO=new THREE.Object3D;
const decal=(x,y,z,n)=>{dO.position.set(x+n.nx*.012,y+n.ny*.012,z+n.nz*.012);dO.lookAt(x+n.nx,y+n.ny,z+n.nz);dO.updateMatrix();dec.setMatrixAt(di%DN,dO.matrix);di++;dec.count=Math.min(di,DN);dec.instanceMatrix.needsUpdate=true};
const soft=tex(128,128,(g)=>{for(let i=0;i<14;i++){const x=64+rnd(-26,26),y=64+rnd(-26,26),r=rnd(20,36),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.34)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}},false);
const glow=tex(64,64,g=>{const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(.3,'#ffe08a');q.addColorStop(1,'#ff800000');g.fillStyle=q;g.fillRect(0,0,64,64)},false);
const spr=(map,o)=>new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({map,transparent:true,depthWrite:false},o)));
const fxs=[]; // {o,t,dur,fn}
const boom=(x,y,z,s)=>{const o=spr(glow,{blending:THREE.AdditiveBlending});o.position.set(x,y,z);scene.add(o);fxs.push({o,t:0,dur:.45,fn:k=>{o.scale.setScalar(s*(.4+k*.8));o.material.opacity=1-k}});for(let i=0;i<5;i++){const m=spr(soft,{color:'#5a4a40'});m.position.set(x+rnd(-1,1)*s*.15,y+R()*s*.15,z+rnd(-1,1)*s*.15);scene.add(m);fxs.push({o:m,t:0,dur:1.4,fn:k=>{m.scale.setScalar(s*(.25+k*.4));m.position.y+=.012;m.material.opacity=.7*(1-k)}})}puff(x,y,z,30,'#ffb54a',7)};

// ---------- Karakter ----------
const L=(c)=>new THREE.MeshLambertMaterial({color:c}),MT_={T:{shirt:L('#c9772e'),leg:L('#5a4630'),cap:L('#7d2f1f')},CT:{shirt:L('#2f7680'),leg:L('#26343f'),cap:L('#1d4f5e')}},mSkin=L('#b97a4e'),mVest=L('#3b4034'),mHelm=L('#4a5240'),mBoot=L('#2a211d'),mEye=L('#17100e');
const cyl=(a,b,h,y,m,s=8)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,s),m);o.position.y=y;return o};
const blob=new THREE.MeshBasicMaterial({map:tex(64,64,g=>{const q=g.createRadialGradient(32,32,4,32,32,32);q.addColorStop(0,'#1a0a06aa');q.addColorStop(1,'#1a0a0600');g.fillStyle=q;g.fillRect(0,0,64,64)},false),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
function mkChar(){const g=new THREE.Group,b=new THREE.Group,m={g,b};g.add(b);
 m.legs=[-1,1].map(s=>{const l=new THREE.Group;l.position.set(s*.11,.88,0);const a=cyl(.1,.075,.8,-.42,null);l.add(a);const f=new THREE.Mesh(new THREE.BoxGeometry(.13,.1,.27),mBoot);f.position.set(0,-.83,-.05);l.add(f);l.m=a;b.add(l);return l});
 m.torso=cyl(.23,.17,.62,1.15,null);m.torso.scale.z=.62;b.add(m.torso);
 m.vest=cyl(.25,.2,.44,1.2,mVest);m.vest.scale.z=.72;b.add(m.vest);for(const x of[-.11,0,.11]){const q=new THREE.Mesh(new THREE.BoxGeometry(.09,.13,.05),mHelm);q.position.set(x,1.08,-.17);m.vest.add(q);q.position.y-=1.2}
 b.add(cyl(.06,.07,.12,1.48,mSkin));
 m.head=new THREE.Mesh(new THREE.SphereGeometry(.145,12,9),mSkin);m.head.scale.set(.9,1.15,1);m.head.position.y=1.63;b.add(m.head);const e=new THREE.Mesh(new THREE.BoxGeometry(.2,.035,.05),mEye);e.position.set(0,.02,-.125);m.head.add(e);
 m.cap=new THREE.Mesh(new THREE.SphereGeometry(.155,12,6,0,7,0,1.45),null);m.cap.scale.set(.95,1.05,1.05);m.cap.position.y=1.655;b.add(m.cap);const br=new THREE.Mesh(new THREE.BoxGeometry(.2,.02,.12),mBoot);br.position.set(0,.02,-.18);m.cap.add(br);
 m.helm=new THREE.Mesh(new THREE.SphereGeometry(.18,12,7,0,7,0,1.65),mHelm);m.helm.scale.set(.95,1.05,1.08);m.helm.position.y=1.645;b.add(m.helm);
 m.arms=new THREE.Group;m.arms.position.y=1.36;b.add(m.arms);m.sl=[];for(const[s,len,ry]of[[-1,.52,-.62],[1,.36,.42]]){const a=cyl(.055,.05,len,0,null,6);a.rotation.set(-PI/2+.14,0,0);const q=new THREE.Group;q.position.set(s*.23,0,0);q.rotation.y=ry;a.position.set(0,-.03,-len/2);q.add(a);const h=new THREE.Mesh(new THREE.SphereGeometry(.058,6,5),mSkin);h.position.set(0,.01,-len);q.add(h);m.arms.add(q);m.sl.push(a);if(s<0)m.la=q}
 m.gun=new THREE.Group;m.gun.position.set(.07,.04,-.36);m.arms.add(m.gun);
 m.fl=spr(glow,{blending:THREE.AdditiveBlending});m.fl.scale.setScalar(.55);m.fl.visible=false;m.gun.add(m.fl);
 m.bomb=new THREE.Mesh(new THREE.BoxGeometry(.24,.3,.12),L('#d8b33a'));m.bomb.position.set(0,1.18,.2);b.add(m.bomb);
 m.sh=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),blob);m.sh.rotation.x=-PI/2;m.sh.position.y=.025;g.add(m.sh);
 m.tag=spr(tex(8,8,x=>{x.fillStyle='#fff';x.beginPath();x.moveTo(0,1);x.lineTo(8,1);x.lineTo(4,7);x.fill()},false),{depthTest:false,color:'#5fd0d6',fog:false,sizeAttenuation:true});m.tag.scale.setScalar(.16);m.tag.position.y=2.08;g.add(m.tag);
 scene.add(g);g.visible=false;return m}
const muzzleX=id=>Math.max(...GUNS[id].p.map(q=>q[0]+q[2]))/100;

// ---------- State ----------
let net=null;const human=e=>e.me||!!e.net,cli=()=>!!net&&net.role==='client'&&net.on,hosting=()=>!!net&&net.role==='host'&&net.on;
const ev=(...a)=>{if(hosting())net.ev.push({s:++net.seq,t:now,a})},WHY=['Bonus kalah','Bom sempat kepasang','Pasang bom','Jinakkan bom','Kill tim CT','Menang, bom meledak','Menang, bom dijinakkan','Menang, waktu habis','Menang, musuh habis','Kalah, selamat pas waktu habis'];
let ents=[],me=null,phase='menu',pt=0,now=0,score=[0,0],round=1,losses=[1,1],hist=[],bomb={state:'none'},plan={},intel=[],smokes=[],nadeL=[],drops=[],fast=1,spec=null,ended=null,match=null,rt=0;
const mySide0=()=>match.side;
const sideOf=t=>{const n=round-1,mr=match.mr;let sw=n>=mr;if(n>=mr*2){const k=Math.floor((n-mr*2)/3);sw=k%2===0}const s=mySide0(),o=s==='T'?'CT':'T';return(t===0)!==sw?s:o};
const alive=t=>ents.filter(e=>e.alive&&e.team===t),foe=(a,b)=>a.team!==b.team,view=()=>me&&!me.alive&&spec?spec:me;
const teamBy=s=>sideOf(0)===s?0:1;
const eyeH=p=>p.y+(1.6-.48*p.cr),eye=p=>({x:p.x,y:eyeH(p),z:p.z});
const gunOf=p=>p.cur==='prim'?p.prim:p.cur==='sec'?p.sec:p.cur==='knife'?{id:'rencong',mag:1,res:0}:null,def=p=>{const g=gunOf(p);return g?GUNS[g.id]:null};
const newGun=id=>({id,mag:GUNS[id].mag,res:GUNS[id].res});
function mkEnt(name,team,isMe){return{name,team,me:isMe,x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,cr:0,hp:100,armor:0,helm:false,kit:false,money:ECO.start,prim:null,sec:null,nades:{he:0,flash:0,smoke:0},cur:'sec',nade:null,alive:false,k:0,d:0,a:0,next:0,rel:0,spray:0,sprT:0,pp:0,py:0,fl:0,inc:[],bought:[],dmgBy:{},m:mkChar(),ai:{},ground:true,step:0,ads:false,dead:0,ack:0}}
function strip(p){p.gv=(p.gv||0)+1;p.prim=null;p.sec=newGun(p.side==='T'?'merpati':'kutilang');p.armor=0;p.helm=false;p.kit=false;p.nades={he:0,flash:0,smoke:0};p.cur='sec'}
function give(p,n,why){if(!n)return;const b=p.money;p.money=Math.min(ECO.cap,b+n);const e=p.inc.find(i=>i[0]===why);e?(e[1]+=n,e[2]++):p.inc.push([why,n,1]);if(p.me)gain(n,why);if(p.net){const w=WHY.indexOf(why);ev('g',p.i,n,w<0?why:w)}}

// ---------- Ekonomi ----------
const primOK=(p,id)=>!GUNS[id].side||GUNS[id].side===p.side;
function price(p,id){ // {c harga, own, no alasan}
 if(GUNS[id]){const g=GUNS[id],own=(g.cat==='pistol'?p.sec:p.prim)?.id===id;return{c:g.price,own,no:primOK(p,id)?'':'khusus '+g.side}}
 if(id==='vest')return{c:ECO.vest,own:p.armor>=100};
 if(id==='helm')return p.helm?{c:ECO.vest,own:p.armor>=100}:{c:p.armor>=100?ECO.helm:ECO.vest+ECO.helm};
 if(id==='kit')return{c:ECO.kit,own:p.kit,no:p.side==='CT'?'':'khusus CT'};
 const n=NADES[id];return{c:n.price,own:p.nades[id]>=n.max}}
function buy(p,id){const q=price(p,id);if(q.own||q.no||p.money<q.c)return false;p.money-=q.c;let undo;
 if(GUNS[id]){const s=GUNS[id].cat==='pistol'?'sec':'prim',old=p[s],ng=newGun(id);p[s]=ng;p.cur=s==='sec'&&p.prim?p.cur:s;undo=()=>{if(p[s]!==ng||ng.mag<GUNS[id].mag)return false;p[s]=old;p.cur=old?s:'sec';return true}}
 else if(id==='vest'||id==='helm'){const a=p.armor,h=p.helm;p.armor=100;if(id==='helm')p.helm=true;undo=()=>{if(p.armor<100)return false;p.armor=a;p.helm=h;return true}}
 else if(id==='kit'){p.kit=true;undo=()=>{p.kit=false;return true}}
 else{p.nades[id]++;undo=()=>{if(!p.nades[id])return false;p.nades[id]--;return true}}
 p.bought.push({id,c:q.c,undo});p.rel=0;p.gv++;return true}
function refund(p,id){for(let i=p.bought.length-1;i>=0;i--)if(p.bought[i].id===id){const b=p.bought[i];if(b.undo()){p.money+=b.c;p.gv++;p.bought.splice(i,1);return true}return false}return false}
const lossPay=(t,extra=0)=>ECO.loss[Math.min(4,losses[t]+extra)];
function lastOfHalf(){const n=round-1,m=match.mr;return n<m*2?(n%m===m-1):((n-m*2)%3===2)}
function teamPlan(t){ // full, force, eco
 const b=ents.filter(e=>e.team===t),avg=b.reduce((s,e)=>s+e.money+(e.prim&&GUNS[e.prim.id].price>1500?2700:0),0)/b.length,n=round-1,m=match.mr;
 if(n<m*2&&n%m===0)return'pistol';if(avg>=3950)return'full';const need=Math.floor(target());if(lastOfHalf()||score[1-t]===need-1)return'force';return avg>=2300&&R()<.3?'force':'eco'}
const target=()=>{const m=match.mr,n=Math.max(score[0],score[1]);let g=m+1,lo=Math.min(score[0],score[1]);while(lo>=g-1&&n>=g-1)g+=3;return g};
function botBuy(b,pl){const T=b.side==='T',m=()=>b.money,rich=T?'harimau':'garuda',cheap=T?'musang':'rusa';const arm=()=>{if(!buy(b,'helm'))buy(b,'vest')};
 if(b.ai.awp===undefined)b.ai.awp=R()<.22;
 if(pl==='pistol'){R()<.6?buy(b,'vest'):buy(b,pick(['kolibri','elang','flash']));if(b.side==='CT'&&R()<.3)buy(b,'kit');return}
 const nxt=lossPay(b.team),good=b.prim&&GUNS[b.prim.id].price>=1700;
 if(pl==='eco'){const spare=m()+nxt-4000;if(good)arm();else if(spare>=700&&R()<.7)buy(b,'elang');else if(spare>=500&&R()<.6)buy(b,'kolibri');if(b.money+nxt-4000>=650)buy(b,'vest');return}
 if(!good){if(b.ai.awp&&m()>=5750)buy(b,'komodo');else if(m()>=GUNS[rich].price+650)buy(b,rich);else if(pl==='force'||m()>=2450){if(m()>=GUNS[cheap].price+650)buy(b,cheap);else if(m()>=1850)buy(b,pick(T?['tawon','kumbang','badak']:['lebah','kumbang','badak']));else buy(b,pick(['elang','kolibri']))}}
 arm();if(!T&&m()>=ECO.kit&&R()<.7)buy(b,'kit');for(const n of['smoke','flash','he','flash'])if(m()>=1200||(pl!=='eco'&&R()<.5))buy(b,n)}
function pay(win,why){const lose=1-win,ws=sideOf(win),wl={bom:'Menang, bom meledak',jinak:'Menang, bom dijinakkan',habis:'Menang, waktu habis',bantai:'Menang, musuh habis'}[why],amt=why==='bom'||why==='jinak'?ECO.winObj:ECO.win,lp=lossPay(lose);
 for(const e of ents){if(e.team===win)give(e,amt,wl);else{if(why==='habis'&&sideOf(lose)==='T'&&e.alive){e.inc.push([WHY[9],0,1]);if(e.net)ev('g',e.i,0,9)}else give(e,lp,'Bonus kalah');if(why==='jinak')give(e,ECO.plantLost,'Bom sempat kepasang')}}
 losses[lose]=Math.min(4,losses[lose]+1);losses[win]=Math.max(0,losses[win]-1);return ws}

// ---------- Alur match ----------
function clearMeshes(){for(const s of smokes)s.g.forEach(o=>scene.remove(o));for(const n of nadeL)scene.remove(n.o);for(const d of drops)scene.remove(d.o);smokes=[];nadeL=[];drops=[];bombM.visible=false}
const bombM=new THREE.Group;{const a=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.28),L('#d8b33a'));a.position.y=.07;bombM.add(a);const b=new THREE.Mesh(new THREE.BoxGeometry(.18,.05,.14),L('#22252a'));b.position.set(0,.16,0);bombM.add(b);const l=spr(glow,{color:'#ff3020',blending:THREE.AdditiveBlending});l.position.y=.3;l.scale.setScalar(.5);bombM.add(l);bombM.l=l;bombM.visible=false;scene.add(bombM)}
function newMatch(save){audio();for(const e of ents)scene.remove(e.m.g);match=save?save.match:{side:opt.side,mr:+opt.mr,diff:+opt.diff};score=save?save.score:[0,0];round=save?save.round:1;losses=save?save.losses:[1,1];hist=save?save.hist:[];
 if(net){net.on=true;net.mid=(net.mid||0)+1;net.ev=[];const L_=net.list(),bn=[...NAMES];ents=[];for(const t of[0,1]){const l=L_.filter(p=>(p.side===match.side?0:1)===t).slice(0,5);for(const p of l){const e=mkEnt(p.me?'Kamu':p.name,t,p.me);e.nick=p.name;e.net=p.me?null:p.peer;ents.push(e)}if(net.fill)for(let i=l.length;i<5;i++)ents.push(mkEnt(bn.shift()||'Bot '+i,t,false))}me=ents.find(e=>e.me)}
 else{ents=[mkEnt('Kamu',0,true)];for(let i=0;i<9;i++)ents.push(mkEnt(NAMES[i],i<4?0:1,false));me=ents[0]}ents.forEach((e,i)=>{e.i=i;e.side=sideOf(e.team);strip(e);if(save){Object.assign(e,save.e[i]);e.alive=true}});
 showGame();startRound(!!save)}
function showGame(){$('menu').hidden=true;$('hud').hidden=false;$('btns').hidden=$('touch').hidden=!TOUCH;$('board').hidden=true}
function dress(e){const M=MT_[e.side];e.m.legs.forEach(l=>l.m.material=M.leg);e.m.torso.material=M.shirt;e.m.sl.forEach(s=>s.material=M.shirt);e.m.cap.material=M.cap;e.m.tag.material.color.set(e.side==='T'?'#ffb13d':'#5fd0d6')}
function snap(){return{match,score:[...score],round,losses:[...losses],hist:[...hist],e:ents.map(e=>({money:e.money,prim:e.prim&&{...e.prim},sec:{...e.sec},armor:e.armor,helm:e.helm,kit:e.kit,nades:{...e.nades},k:e.k,d:e.d,a:e.a}))}}
let saved=null;
function startRound(resumed){clearMeshes();dec.count=di=0;$('end').hidden=true;fast=1;spec=null;ended=null;phase='freeze';pt=ECO.freeze;rt=0;intel=[];
 const n=round-1,m=match.mr,half=n===0||n===m||(n>=m*2&&(n-m*2)%3===0);
 if(!resumed&&half){losses=[1,1];for(const e of ents){e.money=n>=m*2?ECO.ot:ECO.start}}
 const cnt={T:0,CT:0};for(const e of ents){e.side=sideOf(e.team);if((half&&!resumed)||!e.alive)strip(e);e.alive=true;e.hp=100;e.inc=[];e.bought=[];e.dmgBy={};e.vx=e.vy=e.vz=0;e.cr=0;e.fl=0;e.rel=0;e.pp=e.py=0;e.ads=false;e.spray=0;e.nade=null;e.act=0;e.cur=e.prim?'prim':'sec';
  for(const s of['prim','sec'])if(e[s]){e[s].mag=GUNS[e[s].id].mag;e[s].res=GUNS[e[s].id].res}
  const S=SPAWN[e.side],k=cnt[e.side]++,c=nearWalk(S.x0+2+k*2,e.side==='T'?S.z1-2-(k%2):S.z0+1+(k%2));const p=cc(c);e.x=p.x;e.z=p.z;e.y=0;e.yaw=e.side==='T'?0:PI;e.pitch=0;
  dress(e);e.ready=false;e.gv++;e.act_=null;e.ai={awp:e.ai.awp,post:0}}
 if(!net){saved=snap();store('fb_save',saved)}
 const ts=ents.filter(e=>e.side==='T'),car=pick(ts);bomb={state:'held',by:car};
 plan={site:pick(['A','B']),go:rnd(15,34),buy:[teamPlan(0),teamPlan(1)]};for(const e of ents)if(!human(e))botBuy(e,plan.buy[e.team]);assign();
 say(n===m?'Ganti sisi. Duit balik ke '+fmt(ECO.start)+'.':n>=m*2&&half?'Overtime! Semua dapat '+fmt(ECO.ot)+'.':car===me?'Kamu bawa bom. Pasang di site A atau B.':'',5);
 openShop()}
const ROUTE={A:[[[4,27],[4,15]],[[19,21],[13,16],[10,14]]],B:[[[35,27],[35,15]],[[19,21],[26,16],[29,14]]]};
const POST={A:[[3,5,4,13],[11,7,10,13],[8,4,4,13],[11,11,10,14]],B:[[36,5,35,13],[29,6,29,13],[33,4,35,13],[28,11,29,14]],M:[[20,13,19,20],[21,12,20,20]]};
function assign(){let r=0;for(const e of ents.filter(e=>e.side==='T'&&!human(e))){const lone=R()<.18,s=lone&&bomb.by!==e?(plan.site==='A'?'B':'A'):plan.site;e.ai.site=s;e.ai.route=ROUTE[s][r++%2===0?0:1];e.ai.wp=0;e.ai.del=R()*2.5}
 const a=[...POST.A].sort(()=>R()-.5),b=[...POST.B].sort(()=>R()-.5),l=[['A',a[0]],['B',b[0]],['M',pick(POST.M)],['A',a[1]],['B',b[1]]];const c=ents.filter(e=>e.side==='CT');c.forEach((e,i)=>{e.ai.site=l[i][0];e.ai.hold=l[i][1];e.ai.del=R()})}
const HOLD={T:{x0:26,x1:54,z0:54,z1:64},CT:{x0:30,x1:50,z0:4,z1:14}},gates=new THREE.Group;scene.add(gates);gates.visible=false;
{const m=new THREE.MeshBasicMaterial({map:tex(64,64,g=>{g.fillStyle='#5fd0d62e';g.fillRect(0,0,64,64);g.fillStyle='#eaffff50';for(let i=-64;i<64;i+=32){g.beginPath();g.moveTo(i,64);g.lineTo(i+64,0);g.lineTo(i+76,0);g.lineTo(i+12,64);g.fill()}}),transparent:true,side:THREE.DoubleSide,depthWrite:false});
 for(const[x,z,w,t]of[[40,54,8,0],[26,57,6,1],[54,57,6,1],[40,14,8,0],[30,10,4,1],[50,10,4,1]]){const g=new THREE.PlaneGeometry(w,3.2),u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u.getX(i)*w/2,u.getY(i)*1.6);const o=new THREE.Mesh(g,m);o.position.set(x,1.6,z);if(t)o.rotation.y=PI/2;gates.add(o)}}
function pen(p){const h=HOLD[p.side];p.x=cl(p.x,h.x0+.45,h.x1-.45);p.z=cl(p.z,h.z0+.45,h.z1-.45)}
const allReady=()=>{if(pt>5.02)pt=5};
let cdN=0;function count(){const n=Math.ceil(pt);if(phase!=='freeze'||n===cdN)return;cdN=n;if(n<=5&&n>0){tn(null,.2,.09,n>1?700:900,n>1?700:900,'triangle');say('Ronde mulai '+n,1.1)}}
function goLive(){phase='live';pt=ECO.round;rt=0;closeShop();say(me.side==='T'?'Serang! '+(bomb.by===me?'Bom di kamu.':(bomb.by?.name||'Tim')+' bawa bom, target site '+plan.site+'.'):'Jaga site A dan B.',3);tn(null,.2,.3,520,780,'triangle')}
function endRound(win,why){if(phase==='end')return;const ws=sideOf(win);phase='end';pt=6.5;fast=1;closeShop();score[win]++;hist.push([win,why]);pay(win,why);ev('e',win,why);showEnd(win,why)}
function showEnd(win,why){const ws=sideOf(win);
 const tx={bom:'Bom meledak.',jinak:'Bom berhasil dijinakkan.',habis:'Waktu habis, bom gak kepasang.',bantai:ws==='T'?'Semua CT tumbang.':'Semua T tumbang.'}[why];
 $('enH').textContent=win===0?'Ronde menang':'Ronde kalah';$('enH').style.background=ws==='T'?'var(--t)':'var(--ct)';$('enP').textContent=tx;const L_=$('enL');L_.textContent='';let sum=0;
 const li=(a,b)=>{const l=document.createElement('li'),s=document.createElement('span'),c=document.createElement('b');s.textContent=a;c.textContent=b;l.append(s,c);L_.append(l)};
 for(const[w,n,c]of me.inc){li(w+(c>1?' ×'+c:''),'+'+fmt(n));sum+=n}li('Duit sekarang',fmt(me.money));$('end').hidden=false;
 if(win===0){tn(null,.22,.18,523,523,'triangle');tn(null,.22,.18,659,659,'triangle',.15);tn(null,.22,.4,784,784,'triangle',.3)}else{tn(null,.22,.25,392,370,'triangle');tn(null,.22,.5,294,277,'triangle',.22)}}
function nextRound(){const tg=target();if(Math.max(...score)>=tg&&score[0]!==score[1]){phase='over';if(!net){store('fb_save',null);saved=null}$('end').hidden=true;unlock();board(true);return}round++;startRound()}
const bombPos=()=>bomb.state==='held'?bomb.by:bomb;
function dropBomb(p){if(bomb.state==='held'&&bomb.by===p){bomb={state:'drop',x:p.x+rnd(-.3,.3),y:0,z:p.z+rnd(-.3,.3)};bombM.position.set(bomb.x,0,bomb.z);bombM.visible=true;if(p.side===me.side&&phase!=='end')say('Bom jatuh di '+areaName(p)+'.',3)}}
function letGo(p){if(bomb.state!=='held'||bomb.by!==p)return;dropBomb(p);bomb.no=now+2;bomb.noBy=p}
function plantBomb(p){bomb={state:'plant',x:p.x,y:p.y,z:p.z,t:ECO.bomb,site:siteOf(p),bt:0,who:p};bombM.position.set(p.x,p.y,p.z);bombM.visible=true;phase='plant';give(p,ECO.plant,'Pasang bom');say('Bom kepasang di site '+bomb.site+'!',3.5);for(const e of ents){e.ai.key=null;e.ai.hold=e.side==='T'?null:e.ai.hold}tn(bomb,.4,.4,880,440,'square')}
function boomBig(){boom(bomb.x,1.5,bomb.z,24);nz(null,1.2,1.8,900,40);tn(null,1.2,1.2,90,25);shake=1;bombM.visible=false}
function explode(){boomBig();ev('x');const w=teamBy('T');for(const e of ents)if(e.alive){const d=Math.hypot(e.x-bomb.x,e.z-bomb.z);if(d<22)hurt(e,Math.max(0,500*(1-d/22)),null,'bom','body',.5)}bomb.state='done';endRound(w,'bom')}

// ---------- Tempur ----------
let shake=0;
function hurt(p,dmg,by,wid,zone,ap){if(!p.alive||cli())return;if(p.net&&by)ev('d',p.i,by.i);let hpd=dmg;const cov=zone==='head'?p.helm:zone!=='legs';if(cov&&p.armor>0){hpd=dmg*ap;const ab=(dmg-hpd)*.5;if(ab>p.armor)hpd=dmg-p.armor*2;p.armor=Math.max(0,p.armor-Math.ceil(ab))}
 hpd=Math.max(1,Math.floor(hpd));if(by&&by!==p)p.dmgBy[by.i]=(p.dmgBy[by.i]||0)+Math.min(p.hp,hpd);p.hp-=hpd;
 if(p.me){hurtA=.75;if(by){dirA=1;dirFrom=by}nz(null,.4,.1,900,200)}
 if(by&&by.me&&by!==p){hitA=1;$('hit').className=p.hp<=0?'k':'';tn(null,.16,.05,zone==='head'?2100:1200,zone==='head'?1700:900,'square')}
 if(!p.me&&by&&!p.ai.tg){p.ai.lookAt={x:by.x,z:by.z,t:now+1.6}}
 if(p.hp<=0)die(p,by,wid,zone)}
function die(p,by,wid,zone){p.hp=0;p.alive=false;p.d++;p.dead=.001;p.fallS=R()<.5?1:-1;dropBomb(p);nz(p,.35,.25,500,120);
 const id=p.prim?.id||(p.sec&&p.sec.id);if(id&&GUNS[id].price>200)drop(p.prim||p.sec,p.x,p.z);
 let as=null;for(const i in p.dmgBy)if(p.dmgBy[i]>=41&&ents[i]!==by)as=ents[i];if(as&&as.team!==p.team)as.a++;
 if(by&&by!==p&&foe(by,p)){by.k++;const g=GUNS[wid];give(by,g?g.rew:ECO.nadeRew,'Kill pakai '+(g?g.n:'granat'));if(by.side==='CT')for(const e of ents)if(e.team===by.team)give(e,ECO.ctKill,'Kill tim CT');if(by.me)tn(null,.2,.12,700,1400,'triangle',.05)}
 feed(p,by,wid,zone==='head');ev('k',p.i,by?by.i:-1,wid,zone==='head'?1:0);intel=intel.filter(i=>i.p!==p);
 if(p.me){spec=alive(0)[0]||alive(1)[0]||null;closeShop();me.ads=false}else if(spec===p)spec=alive(0)[0]||null}
let did=0;function drop(g,x,z){x+=rnd(-.4,.4);z+=rnd(-.4,.4);ev('+',++did,GK.indexOf(g.id),r2(x),r2(z));layGun(did,g,x,z)}
const GK=Object.keys(GUNS),NK=['he','flash','smoke'],r2=v=>Math.round(v*100)/100;
function layGun(id,g,x,z){const o=gunMesh(g.id);o.position.set(x,.06,z);o.rotation.set(0,R()*6,PI/2);scene.add(o);drops.push({id,g,o,x,z})}
function take(p,d){if(cli()){if(now>(p.tk||0)){p.tk=now+.6;act('t',d.id)}return}p.gv++;ev('-',d.id);const s=GUNS[d.g.id].cat==='pistol'?'sec':'prim',old=p[s];p[s]=d.g;p.cur=s;p.rel=0;scene.remove(d.o);drops.splice(drops.indexOf(d),1);if(old&&GUNS[old.id].price>200)drop(old,p.x,p.z);if(p.me)tn(null,.15,.08,500,800,'square')}
function rayEnt(o,d,e,max){const k=1-.27*e.cr,ox=o.x-e.x,oz=o.z-e.z;let best=null;
 const hy=e.y+1.64*k,ly=o.y-hy,b=ox*d.x+ly*d.y+oz*d.z,c=ox*ox+ly*ly+oz*oz-.0324,D=b*b-c;if(D>0){const t=-b-Math.sqrt(D);if(t>0&&t<max)best={t,z:'head'}}
 const A=d.x*d.x+d.z*d.z;if(A>1e-6){const B=ox*d.x+oz*d.z,C=ox*ox+oz*oz-.0729,q=B*B-A*C;if(q>0){const t=(-B-Math.sqrt(q))/A;if(t>0&&t<max&&(!best||t<best.t)){const y=(o.y+d.y*t-e.y)/k;if(y>0&&y<1.5)best={t,z:y<.8?'legs':y<1.05?'perut':'body'}}}}return best}
const dirOf=(yaw,pitch)=>({x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)});
function inacc(p){const g=def(p);if(!g||g.melee)return 0;const v=Math.hypot(p.vx,p.vz)/g.spd,sc=g.scope&&p.ads;return(sc?.04:g.sp)*(p.cr>.5?.72:1)+g.mv*Math.max(0,v-.28)**1.2*1.2+(p.ground?0:6)+Math.min(p.spray,12)*.07*g.kick}
const ZN=['head','body','perut','legs'];
function shoot(p){const w=gunOf(p);if(!w||p.rel>0||now<p.next||!p.alive)return false;const g=GUNS[w.id];
 if(!g.melee&&w.mag<=0){if(p.me&&w.res<=0)tn(null,.1,.04,900,600,'square');reload(p);p.next=now+.25;return false}
 p.next=now+60/g.rpm;if(!g.melee)w.mag--;p.act=0;gunSnd(w.id,p);p.shotT=now;const o=eye(p),y0=p.yaw+p.py*rad,p0=p.pitch+p.pp*rad,ia=inacc(p);
 let end;const tot=new Map;for(let i=0;i<(g.pel||1);i++){const a=R()*2*PI,r=Math.sqrt(R())*ia*rad,d=dirOf(y0+Math.cos(a)*r,p0+Math.sin(a)*r),max=g.melee?2:120,W=cast(o.x,o.y,o.z,d.x,d.y,d.z,max);let hb=null,he=null;
  for(const e of ents)if(e.alive&&foe(e,p)){const h=rayEnt(o,d,e,W.t);if(h&&(!hb||h.t<hb.t)){hb=h;he=e}}
  const t=hb?hb.t:W.t;end={x:o.x+d.x*t,y:o.y+d.y*t,z:o.z+d.z*t};
  if(he){let dm=g.dmg*Math.pow(g.rng||1,t/9.5)*({head:g.melee?1:4,legs:.75,perut:1.25,body:1})[hb.z];if(g.melee&&Math.cos(angd(he.yaw,p.yaw))>.5)dm*=4;puff(end.x,end.y,end.z,5,'#b3261c',1.4);const q=tot.get(he)||{d:0,z:hb.z};q.d+=dm;if(hb.z==='head')q.z='head';tot.set(he,q)}
  else if(W.hit&&!g.melee){decal(end.x,end.y,end.z,W);puff(end.x+W.nx*.05,end.y+W.ny*.05,end.z+W.nz*.05,g.pel?1:4,'#e8cba4',1.3)}
  if(!g.melee&&(i%3===0)){const s=dirOf(p.yaw-.25,p.pitch-.12);tracer({x:o.x+s.x*.9+Math.cos(p.yaw)*.05,y:o.y+s.y*.9-.06,z:o.z+s.z*.9},end)}}
 if(cli()){act('s',GK.indexOf(w.id),r2(end.x),r2(end.y),r2(end.z),...[...tot].flatMap(([e,q])=>[e.i,Math.round(q.d),ZN.indexOf(q.z)]));if(tot.size){hitA=1;$('hit').className='';const h=[...tot.values()].some(q=>q.z==='head');tn(null,.16,.05,h?2100:1200,h?1700:900,'square')}}
 else{for(const[e,q]of tot)hurt(e,q.d,p,w.id,q.z,g.ap);ev('s',p.i,GK.indexOf(w.id),r2(end.x),r2(end.y),r2(end.z))}
 p.spray=now-p.sprT<.32+60/g.rpm?p.spray+1:0;p.sprT=now;if(p.me&&!g.melee){p.pp+=g.kick*(.55+Math.min(p.spray,8)*.05);p.py+=g.kick*(p.spray>3?Math.sin(p.spray*.75)*.45:rnd(-.12,.12));vk=1}
 if(!g.melee)for(const e of ents)if(!e.me&&e.alive&&foe(e,p)&&!e.ai.tg&&Math.hypot(e.x-p.x,e.z-p.z)<26&&R()<.35)e.ai.lookAt={x:p.x,z:p.z,t:now+1.5};
 if(g.scope&&p.me)p.ads=false;return true}
function reload(p){const w=gunOf(p);if(!w||GUNS[w.id].melee||p.rel>0||w.mag>=GUNS[w.id].mag||w.res<=0)return;const L_=RL[w.id];p.shN=L_.shell?Math.min(GUNS[w.id].mag-w.mag,w.res):0;p.rel=p.relD=L_.shell?.7+p.shN*.42:GUNS[w.id].rt;p.ads=false;p.act=0;relSnd(p,w.id)}
// Gaya reload tiap senjata. m: bagian magasin, tilt: [angkat, belok, miring], h: posisi tuas [x,y] cm,
// rock: magasin diayun, slap: tuas ditampar, first: tuas ditarik dulu, R: tangan kanan narik bolt
const RL={kutilang:{gm:[-1,-10,4,9],sl:1,tilt:[.35,.15,.35]},merpati:{gm:[-1,-10,4,9],sl:1,tilt:[.2,-.1,.75]},kolibri:{gm:[-1,-10,4,9],sl:1,tilt:[.55,.1,.1]},elang:{gm:[-2,-11,5,10],sl:1,tilt:[.7,.25,.45]},
 tawon:{m:1,h:[12,5],tilt:[.5,.1,.3]},lebah:{m:1,h:[28,3],tilt:[.35,.2,.55],first:1,slap:1},kumbang:{m:1,h:[20,5],tilt:[.25,.1,.7]},badak:{shell:1,pump:3,tilt:[.12,.35,1]},
 musang:{m:3,h:[4,4],tilt:[.3,.1,.85],rock:1},rusa:{m:3,h:[8,3],tilt:[.65,.35,.3]},harimau:{m:3,h:[6,4],tilt:[.25,.15,.6],rock:1},garuda:{m:4,h:[2,5],tilt:[.45,.2,.45],slap:1},
 rajawali:{m:5,h:[-2,3],tilt:[.3,.15,.5],R:1},komodo:{m:5,h:[-4,4],tilt:[.2,.2,.75],R:1}};
const relP=p=>p.rel<=0?0:p.net||cli()&&!p.me?Math.min(.99,p.relA||0):cl(1-p.rel/(p.relD||1),0,.999);
const relTick=(p,dt)=>{p.relA=p.rel>0?(p.relA||0)+dt/(GUNS[gunOf(p)?.id]?.rt||3):0};
function relSnd(p,id){const q=p.me?null:p,c=RL[id],D=p.relD,k=(t,a,b,v=.17)=>nz(q,v,.06,a,b,'bandpass',D*t);if(c.shell){for(let i=0;i<p.shN;i++)k((.3+i*.42+.26)/D,1700,900,.2);k(1-.27/D,1500,600,.25);k(1-.13/D,2600,900,.25);return}
 if(c.first)k(.1,3000,1100);k(.2,2500,900,.14);k(.29,900,500,.08);k(.57,1900,1100,.22);if(c.slap)k(.78,3600,700,.3);else{k(.76,2800,1300);k(.84,3300,800,.24)}}
function swap(p,to){if(!to){const o=['prim','sec','knife'].filter(s=>s==='knife'||p[s]);to=o[(o.indexOf(p.cur)+1)%o.length]}if(to==='prim'&&!p.prim||to===p.cur)return;p.cur=to;p.rel=0;p.ads=false;p.spray=0;p.next=Math.max(p.next,now+.45);if(p.me){vk=-1.4;nz(null,.1,.08,1800,900,'bandpass')}}
function selNade(p){const l=['he','flash','smoke'].filter(k=>p.nades[k]);if(!l.length){if(p.me)say('Granat kosong. Beli dulu di toko.',1.5);return}const i=p.cur==='nade'?(l.indexOf(p.nade)+1)%l.length:0;p.nade=l[i];p.cur='nade';p.rel=0;p.ads=false;p.next=now+.3}
const NC={he:'#4f5d3a',flash:'#c9d0d8',smoke:'#6f8790'};
function toss(p,k,yaw,pitch,pw=17){p.nades[k]--;if(cli()){act('n',NK.indexOf(k),r2(yaw),r2(pitch));return}const o=eye(p),d=dirOf(yaw,pitch+.16);p.gv++;const a=[o.x+d.x*.3,o.y,o.z+d.z*.3,d.x*pw+p.vx*.5,d.y*pw+1.5,d.z*pw+p.vz*.5].map(r2);ev('n',p.i,NK.indexOf(k),...a);flyNade(p,k,a)}
function flyNade(p,k,a){const m=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.14,7),L(NC[k]));scene.add(m);nadeL.push({k,by:p,o:m,x:a[0],y:a[1],z:a[2],vx:a[3],vy:a[4],vz:a[5],t:k==='smoke'?2:1.6});nz(p.me?null:p,.12,.15,1500,500,'bandpass')}
function nadeStep(n,dt){n.t-=dt;n.vy-=14*dt;const bl=(x,y,z)=>hAt(Math.floor(x/CS),Math.floor(z/CS))>y;let b=false;if(bl(n.x+n.vx*dt,n.y,n.z)){n.vx*=-.45;b=true}else n.x+=n.vx*dt;if(bl(n.x,n.y,n.z+n.vz*dt)){n.vz*=-.45;b=true}else n.z+=n.vz*dt;const g=hAt(Math.floor(n.x/CS),Math.floor(n.z/CS));n.y+=n.vy*dt;if(n.y<g+.06){n.y=g+.06;b=n.vy<-2;n.vy*=-.38;n.vx*=.62;n.vz*=.62}if(b)tn(n,.1,.05,900,500,'square');n.o.position.set(n.x,n.y,n.z);n.o.rotation.x+=dt*9;n.o.rotation.z+=dt*6;
 if(n.t>0)return true;scene.remove(n.o);const at={x:n.x,y:n.y+.3,z:n.z};
 if(n.k==='he'){boom(n.x,n.y+.6,n.z,6);nz(n,1.3,.8,2500,60);tn(n,1,.4,120,30);for(const e of ents)if(e.alive&&(foe(e,n.by)||e===n.by)){const d=Math.hypot(e.x-n.x,e.z-n.z);if(d<9&&clearLine(at,{x:e.x,y:e.y+1.2,z:e.z}))hurt(e,98*Math.exp(-d*d/22),n.by,'he','body',.57)}}
 else if(n.k==='flash'){boom(n.x,n.y+.5,n.z,3);nz(n,1,.3,7000,900);for(const e of ents)if(e.alive){const q=eye(e),dx=n.x-q.x,dy=at.y-q.y,dz=n.z-q.z,d=Math.hypot(dx,dy,dz);if(d>32||!clearLine(q,at))continue;const f=dirOf(e.yaw,e.pitch),c=(f.x*dx+f.y*dy+f.z*dz)/d,s=(c>.45?1:c>-.1?.45:.15)*(1-d/40)*3.6;e.fl=Math.max(e.fl,s);if(e.me&&s>1)tn(null,.13,2.2,3800,3500)}}
 else{nz(n,.5,1.3,3000,500,'bandpass');const g=[];for(let i=0;i<22;i++){const s=spr(soft,{color:['#cfc8bd','#bdb5a9','#ddd6ca'][i%3]});const a=i*2.4,r=Math.sqrt(i/22)*2.6;s.userData={x:n.x+Math.cos(a)*r,y:.7+(i*.618%1)*2.2,z:n.z+Math.sin(a)*r,s:rnd(2.6,3.6)};s.material.rotation=R()*6;scene.add(s);g.push(s)}smokes.push({x:n.x,z:n.z,t:0,g})}
 return false}
function smoked(a,b){for(const s of smokes){if(s.t<.6||s.t>17.3)continue;const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=dx*dx+dy*dy+dz*dz||1,t=cl(((s.x-a.x)*dx+(1.5-a.y)*dy+(s.z-a.z)*dz)/l,0,1);if(Math.hypot(a.x+dx*t-s.x,a.y+dy*t-1.5,a.z+dz*t-s.z)<2.9)return true}return false}
const sees=(a,b)=>{const o=eye(a),h={x:b.x,y:b.y+1.6-.45*b.cr,z:b.z},c={x:b.x,y:b.y+1.1-.3*b.cr,z:b.z};if(smoked(o,h))return 0;return clearLine(o,c)?2:clearLine(o,h)?1:0};

// ---------- Gerak ----------
function move(p,wx,wz,dt,jump){const ac_=p.ground?12:2.2,k=Math.min(1,ac_*dt);p.vx+=(wx-p.vx)*k;p.vz+=(wz-p.vz)*k;const r=.34;
 const bl=(x,z)=>{for(let j=Math.floor((z-r)/CS);j<=Math.floor((z+r)/CS);j++)for(let i=Math.floor((x-r)/CS);i<=Math.floor((x+r)/CS);i++)if(hAt(i,j)>p.y+.3)return true;return false};
 const nx=p.x+p.vx*dt;if(bl(nx,p.z))p.vx=0;else p.x=nx;const nz_=p.z+p.vz*dt;if(bl(p.x,nz_))p.vz=0;else p.z=nz_;
 let g=0;for(let j=Math.floor((p.z-r)/CS);j<=Math.floor((p.z+r)/CS);j++)for(let i=Math.floor((p.x-r)/CS);i<=Math.floor((p.x+r)/CS);i++){const h=hAt(i,j);if(h<=p.y+.31)g=Math.max(g,h)}
 if(p.ground&&jump){p.vy=5.5;p.ground=false}p.vy-=14*dt;p.y+=p.vy*dt;if(p.y<=g){if(p.vy<-4)nz(p.me?null:p,.12,.1,500,150);p.y=g;p.vy=0;p.ground=true}else if(p.y>g+.05)p.ground=false;
 const sp=Math.hypot(p.vx,p.vz);p.step+=sp*dt;if(sp>3.4&&p.ground&&p.step>2.3){p.step=0;nz(p.me?null:p,p.me?.05:.2,.08,700,200)}}

// ---------- Bot ----------
const SK=[{re:.85,er:6.5,hd:.08},{re:.5,er:4.2,hd:.2},{re:.3,er:2.7,hd:.38}],ALLY={re:.5,er:4,hd:.22};
const skill=b=>b.team===0?ALLY:SK[match.diff];
function goTo(b,x,z,key,jit=0){const a=b.ai;if(a.key===key)return;a.key=key;a.path=findPath(b.x,b.z,x,z,jit);a.stk=0}
const cells=(cx,cz,r0,r1)=>{const o=[];for(let z=cz-r1;z<=cz+r1;z++)for(let x=cx-r1;x<=cx+r1;x++)if(walk(x,z)&&Math.hypot(x-cx,z-cz)>=r0)o.push([x,z]);return o};
function think(b){const a=b.ai,sk=skill(b);a.nt=now+rnd(.1,.16);
 let tg=null,bd=1e9;if(b.fl<.8)for(const e of ents)if(e.alive&&foe(e,b)){const dx=e.x-b.x,dz=e.z-b.z,d=Math.hypot(dx,dz);const an=Math.abs(angd(Math.atan2(-dx,-dz),b.yaw));if(an>1.05&&!(d<7&&Math.hypot(e.vx,e.vz)>3.4)&&a.tg!==e)continue;const v=sees(b,e);if(v&&d<bd){bd=d;tg=e;a.vis=v}}
 if(tg){if(a.tg!==tg){a.tg=tg;a.see=now+sk.re*rnd(.7,1.3)*(bd>30?1.25:1);const er=sk.er*rad;a.ex=rnd(-er,er);a.ey=rnd(-er,er)*.6;a.hd=R()<sk.hd;a.stT=0}a.last={x:tg.x,z:tg.z,t:now};
  const i=intel.find(i=>i.p===tg);i?Object.assign(i,{x:tg.x,z:tg.z,t:now,by:b.team}):intel.push({p:tg,x:tg.x,z:tg.z,t:now,by:b.team})}
 else if(a.tg){a.tg=null;a.lookAt={...a.last,t:now+2};if(a.last&&R()<.4){const d=Math.hypot(a.last.x-b.x,a.last.z-b.z),k=['he','flash'].find(k=>b.nades[k]);if(k&&d>9&&d<26)a.toss={k,t:now+.35}}}
 if(phase==='freeze'||phase==='end')return;
 const w=gunOf(b),g=def(b);if(!a.tg&&w&&w.mag<g.mag*.45)reload(b);if(w&&w.mag===0&&w.res===0)swap(b,b.cur==='prim'?'sec':'knife');
 if(!b.prim)for(const d of drops)if(GUNS[d.g.id].cat!=='pistol'&&Math.hypot(d.x-b.x,d.z-b.z)<1.6){take(b,d);break}
 if(rt<a.del)return;const T=b.side==='T';
 if(bomb.state==='plant'){const bc=[Math.floor(bomb.x/CS),Math.floor(bomb.z/CS)];
  if(T){if(!a.hold){let c=cells(...bc,2,5).filter(c=>{const q=cc(c);return clearLine({x:q.x,y:1.5,z:q.z},{x:bomb.x,y:.6,z:bomb.z})});a.hold=c.length?[...pick(c),...bc]:[...bc,...bc]}const h=cc(a.hold);goTo(b,h.x,h.z,'post');a.face={x:bomb.x,z:bomb.z}}
  else{const al=alive(b.team).length,en=alive(1-b.team).length,left=bomb.t,need=b.kit?5:10,dist=Math.hypot(b.x-bomb.x,b.z-bomb.z);
   if(left<need+dist/5||(al===1&&en>=3&&b.prim&&GUNS[b.prim.id].price>=2700)){const s=bomb.site==='A'?[24,4]:[15,4],q=cc(s);goTo(b,q.x,q.z,'save');return}
   goTo(b,bomb.x,bomb.z,'def');a.face=null}return}
 if(T){if(bomb.state==='drop'){const n=alive(b.team).filter(e=>!human(e)).sort((p,q)=>Math.hypot(p.x-bomb.x,p.z-bomb.z)-Math.hypot(q.x-bomb.x,q.z-bomb.z))[0];if(n===b){goTo(b,bomb.x,bomb.z,'pick'+bomb.x);return}}
  if(a.wp<a.route.length){const last=a.wp===a.route.length-1,q=cc(a.route[a.wp]);goTo(b,q.x+rnd(-1,1),q.z+rnd(-1,1),'wp'+a.wp+a.site,.4);if(!a.path.length&&(!last||rt>plan.go||pt<45))a.wp++;const s=cc([a.site==='A'?7:33,7]);a.face=s;return}
  if(bomb.state==='held'&&bomb.by===b){a.pl=a.pl||pick(SITE[a.site].plant);const q=cc(a.pl);goTo(b,q.x+.4,q.z,'plant');return}
  if(!a.hold)a.hold=[...pick(cells(a.site==='A'?7:33,7,1,4)),a.site==='A'?13:27,5];const h=cc(a.hold);goTo(b,h.x,h.z,'site');a.face=cc([a.hold[2],a.hold[3]]);return}
 // CT: jaga pos, rotasi kalau ada info
 const f={A:0,B:0};for(const i of intel)if(i.by===b.team&&now-i.t<5){const s=i.x<30?'A':i.x>50?'B':null;if(s)f[s]++}const hot=f.A>=2&&f.A>f.B?'A':f.B>=2&&f.B>f.A?'B':null;
 if(hot&&a.site!==hot&&!a.rot&&(a.site==='M'||R()<.03)){a.rot=1;a.site=hot;a.hold=pick(POST[hot]);a.key=null}
 const h=cc(a.hold);goTo(b,h.x,h.z,'hold'+a.site);a.face=cc([a.hold[2],a.hold[3]])}
function turn(b,ty,tp,sp,dt){b.yaw+=cl(angd(ty,b.yaw),-sp*dt,sp*dt);b.pitch+=cl(tp-b.pitch,-sp*dt,sp*dt)}
function botStep(b,dt){const a=b.ai,sk=skill(b);if(now>(a.nt||0))think(b);let wx=0,wz=0,cr=0;const g=def(b)||GUNS.rencong,fz=phase==='freeze';
 if(a.toss&&now>a.toss.t){if(b.nades[a.toss.k]&&a.last)toss(b,a.toss.k,Math.atan2(b.x-a.last.x,b.z-a.last.z),.05,cl(Math.hypot(a.last.x-b.x,a.last.z-b.z)*.75,8,17));a.toss=null}
 b.act_=null;
 if(a.tg&&a.tg.alive&&!fz){b.act=0;const t=a.tg,o=eye(b),dx=t.x-b.x,dz=t.z-b.z,d=Math.hypot(dx,dz);const ty=(a.hd||a.vis===1?t.y+1.62-.45*t.cr:t.y+1.2-.35*t.cr);const dc=Math.exp(-dt*(1.7));a.ex*=dc;a.ey*=dc;const wob=sk.er*rad*.16,wy=Math.sin(now*2.3+b.i)*wob,wp=Math.cos(now*1.7+b.i*2)*wob*.6;
  const Y=Math.atan2(-dx,-dz)+a.ex+wy,P=Math.atan2(ty-o.y,d)+a.ey+wp;turn(b,Y,P,7,dt);
  if(now>a.see&&!g.melee){a.stT=a.stT||0;const sn=g.scope;b.ads=!!sn;if(now>a.stT){a.stT=now+rnd(.35,.9);a.st=sn||R()<.45?0:pick([-1,1])}
   const far=d>22;if(a.st&&!(far&&now%1<.6)){const s=g.spd*(g.cat==='rifle'?.55:.85);wx=Math.cos(b.yaw)*a.st*s;wz=-Math.sin(b.yaw)*a.st*s}
   if(g.cat==='smg'&&d>9){wx+=dx/d*3;wz+=dz/d*3}
   if(far&&match.diff>0&&b.i%2)cr=1;const burst=!g.auto||d<14||(now*1.25+b.i*.3)%1<.55;if(Math.abs(angd(Y,b.yaw))<.06&&burst&&(g.auto||now>b.next+(sn?.25:rnd(.06,.22))))shoot(b)}
  else if(g.melee){wx=dx/d*6;wz=dz/d*6;if(d<1.8)shoot(b)}}
 else{b.ads=false;let mv=!fz&&a.path&&a.path.length;const own=bomb.state==='held'&&bomb.by===b;
  if(!fz&&!a.tg&&phase!=='end'){
   if(own&&siteOf(b)&&a.key==='plant'&&!mv){b.act_='plant'}
   if(b.side==='CT'&&bomb.state==='plant'&&a.key==='def'&&Math.hypot(b.x-bomb.x,b.z-bomb.z)<1.9&&!ents.some(e=>e!==b&&e.alive&&e.side==='CT'&&e.act_==='defuse'&&e.i<b.i)&&!ents.some(e=>human(e)&&e.alive&&e.act_==='defuse')){b.act_='defuse';mv=0}}
  if(mv){const q=a.path[0],dx=q.x-b.x,dz=q.z-b.z,d=Math.hypot(dx,dz);if(d<.55)a.path.shift();else{const s=g.spd*.88;wx=dx/d*s;wz=dz/d*s;for(const e of ents)if(e!==b&&e.alive){const ex=b.x-e.x,ez=b.z-e.z,l=ex*ex+ez*ez;if(l<.8&&l>.001){wx+=ex/l*1.2;wz+=ez/l*1.2}}}
   const nn=a.path[Math.min(3,a.path.length-1)];if(a.lookAt&&now<a.lookAt.t)turn(b,Math.atan2(b.x-a.lookAt.x,b.z-a.lookAt.z),0,6,dt);else if(nn)turn(b,Math.atan2(b.x-nn.x,b.z-nn.z),0,5,dt);
   a.stk=(a.stk||0)+dt;if(a.stk>1){const m=Math.hypot(b.x-(a.lx||0),b.z-(a.lz||0));a.lx=b.x;a.lz=b.z;a.stk=0;if(m<.5){a.key=null;a.nt=0;b.vx+=rnd(-4,4);b.vz+=rnd(-4,4)}}}
  else{const l=a.lookAt&&now<a.lookAt.t?a.lookAt:a.face;if(l)turn(b,Math.atan2(b.x-l.x,b.z-l.z)+Math.sin(now*.7+b.i)*.3,0,4,dt)}
  if(b.act_)cr=1}
 if(b.act_)wx=wz=0;b.cr+=(cr-b.cr)*Math.min(1,dt*9);if(b.fl>.8){wx*=.3;wz*=.3}move(b,wx,wz,dt,false)}

// ---------- Input ----------
const K={},inp={jx:0,jy:0,fire:0,edge:0,jump:0,cr:0,use:0,tap:0};let locked=false,lockFail=false,ever=false,vk=0;
const playing=()=>me&&me.alive&&$('shop').hidden&&$('board').hidden&&$('menu').hidden&&phase!=='over';
function look(dx,dy,s){if(!playing())return;const z=me.ads&&def(me)?.scope?.28:1;let k=s*opt.sens*z;if(TOUCH&&near)k*=.55;me.yaw-=dx*k;me.pitch=cl(me.pitch-dy*k,-1.45,1.45)}
const lock=()=>{if(TOUCH||lockFail)return;try{const r=$('c').requestPointerLock();if(r&&r.catch)r.catch(()=>{if(!ever)lockFail=true})}catch(e){lockFail=true}},unlock=()=>{if(document.pointerLockElement)document.exitPointerLock()};
document.addEventListener('pointerlockchange',()=>{locked=!!document.pointerLockElement;if(locked)ever=true;else inp.fire=0});document.addEventListener('pointerlockerror',()=>{if(!ever)lockFail=true});
if(!TOUCH){addEventListener('mousemove',e=>{if(locked||lockFail)look(e.movementX,e.movementY,.0022)});
 addEventListener('mousedown',e=>{if(e.target!==$('c')||!playing())return me&&!me.alive&&e.target===$('c')&&nextSpec();if(!locked&&!lockFail){lock();return}if(e.button===0){inp.fire=1;inp.edge=1}if(e.button===2)scope()});
 addEventListener('mouseup',e=>{if(e.button===0)inp.fire=0});addEventListener('contextmenu',e=>e.preventDefault());
 addEventListener('wheel',e=>{if(playing())swap(me)},{passive:true})}
function scope(){if(me.alive&&def(me)?.scope&&me.rel<=0){me.ads=!me.ads;tn(null,.06,.05,1500,1900)}}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||$('hud').hidden)return;const c=e.code;if(['Tab','Space','ArrowUp','ArrowDown'].includes(c)&&e.target.tagName!=='BUTTON'||c==='Tab')e.preventDefault();if(e.repeat)return;K[c]=1;
 if(c==='Tab')return board();if(c==='KeyB')return $('shop').hidden?openShop():(closeShop(),lock());if(c==='Escape'&&!$('shop').hidden)return closeShop();if(!me.alive){if(c==='Space')nextSpec();return}
 if(c==='KeyR')reload(me);if(c==='Digit1')swap(me,'prim');if(c==='Digit2')swap(me,'sec');if(c==='Digit3')swap(me,'knife');if(c==='Digit4')selNade(me);if(c==='KeyQ')swap(me);if(c==='KeyE')useTap();if(c==='KeyG'&&bomb.by===me){cli()?act('g'):letGo(me)}if(c==='Space')inp.jump=1});
addEventListener('keyup',e=>{K[e.code]=0;if(e.code==='Tab'&&phase!=='over')$('board').hidden=true});addEventListener('blur',()=>{for(const k in K)K[k]=0;inp.fire=0});
function useTap(){if(!playing())return;const d=nearDrop();if(d&&!ctxAct())take(me,d)}
const nearDrop=()=>{let b=null,m=1.7;for(const d of drops){const l=Math.hypot(d.x-me.x,d.z-me.z);if(l<m){m=l;b=d}}return b};
const ctxAct=()=>phase==='live'&&bomb.state==='held'&&bomb.by===me&&siteOf(me)&&me.ground?'plant':bomb.state==='plant'&&phase==='plant'&&me.side==='CT'&&Math.hypot(me.x-bomb.x,me.z-bomb.z)<2?'defuse':null;
if(TOUCH){const st=$('stick'),nub=st.firstElementChild,P={},ta=$('touch');
 ta.addEventListener('pointerdown',e=>{e.preventDefault();if(me&&!me.alive)return;ta.setPointerCapture(e.pointerId);const q=xy(e);if(q.x<SW*.46&&!Object.values(P).some(p=>p.j)){P[e.pointerId]={j:1,...q};st.style.left=q.x-56+'px';st.style.top=q.y-56+'px';st.style.bottom='auto'}else P[e.pointerId]=q});
 const mv=e=>{const p=P[e.pointerId];if(!p)return;const q=xy(e),dx=q.x-p.x,dy=q.y-p.y;if(p.j){const l=Math.hypot(dx,dy),k=Math.min(l,50)/(l||1);inp.jx=dx*k/50;inp.jy=dy*k/50;nub.style.transform=`translate(${dx*k}px,${dy*k}px)`}else{look(dx,dy,.0062);p.x=q.x;p.y=q.y}};
 const up=e=>{const p=P[e.pointerId];if(p&&p.j){inp.jx=inp.jy=0;nub.style.transform='';st.style.left=st.style.top=st.style.bottom=''}delete P[e.pointerId]};
 ta.addEventListener('pointermove',mv);ta.addEventListener('pointerup',up);ta.addEventListener('pointercancel',up);
 const f=$('bFire');f.addEventListener('pointerdown',e=>{e.preventDefault();f.setPointerCapture(e.pointerId);P[e.pointerId]=xy(e);inp.fire=inp.edge=1});f.addEventListener('pointermove',mv);for(const k of['pointerup','pointercancel'])f.addEventListener(k,e=>{delete P[e.pointerId];inp.fire=0});
 const tap=(i,fn)=>$(i).addEventListener('pointerdown',e=>{e.preventDefault();if(playing())fn()});tap('bJump',()=>inp.jump=1);tap('bCrouch',()=>{inp.cr^=1;$('bCrouch').classList.toggle('on',!!inp.cr)});tap('bAds',scope);tap('bRel',()=>reload(me));tap('bSwap',()=>swap(me));tap('bNade',()=>selNade(me));
 const u=$('bUse');u.addEventListener('pointerdown',e=>{e.preventDefault();u.setPointerCapture(e.pointerId);inp.use=1;useTap()});for(const k of['pointerup','pointercancel'])u.addEventListener(k,()=>inp.use=0);
 $('bBuy').onclick=()=>openShop();$('bMenu').onclick=()=>toMenu()}
document.addEventListener('gesturestart',e=>e.preventDefault());

let near=null;
function playerStep(dt){const p=me,g=def(p),fz=phase==='freeze',ok=playing();let f=0,r=0;if(ok){f=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0)-inp.jy;r=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0)+inp.jx}
 const l=Math.hypot(f,r);if(l>1){f/=l;r/=l}const cr=ok&&(K.ControlLeft||K.KeyC||inp.cr)?1:0;p.cr+=(cr-p.cr)*Math.min(1,dt*10);let s=(g?g.spd:5.8)*(p.cr>.5?.42:K.ShiftLeft?.52:1)*(p.ads?.5:1);
 // aksi bom
 const ca=ok?ctxAct():null,want=ca&&(K.KeyE||inp.use);p.act_=want?ca:null;if(want)s=0;
 const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw);move(p,(-sy*f+cy*r)*s,(-cy*f-sy*r)*s,dt,ok&&inp.jump&&!want);inp.jump=0;if(fz)pen(p);
 // bantuan bidik (touch) dan tembak otomatis
 near=null;let on=false;if(TOUCH&&ok&&!fz){const o=eye(p),d=dirOf(p.yaw+p.py*rad,p.pitch+p.pp*rad);let bd=.11;for(const e of ents)if(e.alive&&foe(e,p)){const dx=e.x-p.x,dz=e.z-p.z,di_=Math.hypot(dx,dz),ay=angd(Math.atan2(-dx,-dz),p.yaw+p.py*rad),ap=Math.atan2(e.y+1.25-.35*e.cr-o.y,di_)-(p.pitch+p.pp*rad),a=Math.hypot(ay,ap*.7);if(a<bd+.25/di_&&sees(p,e)){near=e;bd=a;const pl=Math.min(1,dt*2.6);p.yaw+=ay*pl;if(Math.abs(ap)>.02)p.pitch+=ap*pl*.6;if(rayEnt(o,d,e,90))on=true}}
  if(!+opt.auto||p.cur==='nade'||g?.scope&&!p.ads)on=false}
 aut=on?aut+dt:0;const fire=ok&&!fz&&!want&&!(net&&phase==='over')&&(inp.fire||aut>.09);
 if(p.cur==='nade'){if(fire&&inp.edge&&now>p.next){toss(p,p.nade,p.yaw,p.pitch);vk=1.5;p.next=now+.6;if(!p.nades[p.nade])swap(p,p.prim?'prim':'sec')}}
 else if(fire&&g&&(g.auto||g.melee||inp.edge||aut>.09)&&phase!=='over')shoot(p);inp.edge=0;
 if(!fz&&!p.prim){const d=nearDrop();if(d&&GUNS[d.g.id].cat!=='pistol'&&Math.hypot(d.x-p.x,d.z-p.z)<1)take(p,d)}
 const kk=Math.exp(-dt*(now-p.sprT<.2?3.2:9));p.pp*=kk;p.py*=kk}
let aut=0;

function beep(dt){bomb.t-=dt;bomb.bt-=dt;if(bomb.bt<=0){bomb.bt=cl(bomb.t/28,.1,1);tn(bomb,.5,.08,2300,2300,'square');bombM.l.scale.setScalar(1)}bombM.l.visible=true;bombM.l.scale.multiplyScalar(1-dt*4)}
let spT=0;function spot(){if(now<spT)return;spT=now+.22;for(const e of ents)if(e.alive&&e.team===1)for(const p of ents)if(p.alive&&p.team===0&&human(p)&&Math.abs(angd(Math.atan2(p.x-e.x,p.z-e.z),p.yaw))<.8&&sees(p,e)){const i=intel.find(i=>i.p===e&&i.by===0);i?Object.assign(i,{x:e.x,z:e.z,t:now}):intel.push({p:e,x:e.x,z:e.z,t:now,by:0});break}}
// ---------- Langkah simulasi ----------
function acts(p,dt){if(!p.act_){p.act=0;return}p.act=(p.act||0)+dt;if(p.act_==='plant'){if(p.act>ECO.plantT){p.act=0;p.act_=null;plantBomb(p)}else if((p.act*4|0)!==((p.act-dt)*4|0))tn(p.me?null:p,.12,.05,1500,1500,'square')}
 else{if(p.act===dt){nz(p,.3,.2,2500,900,'bandpass');if(p.side==='CT'&&!p.me&&p.team===0)say(p.name+' lagi jinakkan bom. Cover!',2)}if(p.act>=(p.kit?ECO.defuse5:ECO.defuse10)){give(p,ECO.defuse,'Jinakkan bom');bomb.state='safe';bombM.l.visible=false;endRound(p.team,'jinak')}}}
function step(dt){if(phase==='menu'||phase==='over')return;if(cli())return cliStep(dt);now+=dt;spot();pt-=dt;if(phase==='live'||phase==='plant')rt+=dt;
 for(const p of ents){if(p.fl>0)p.fl-=dt;if(!p.alive){if(p.dead)p.dead=Math.min(1,p.dead+dt*2.6);continue}if(p.rel>0&&!p.net){p.rel-=dt;if(p.rel<=0){const w=gunOf(p),g=GUNS[w.id],n=Math.min(g.mag-w.mag,w.res);w.mag+=n;w.res-=n}}p.me?playerStep(dt):p.net?netStep(p,dt):botStep(p,dt);if(phase==='live'||phase==='plant')acts(p,dt)}
 nadeL=nadeL.filter(n=>nadeStep(n,dt));smokes=smokes.filter(s=>{s.t+=dt;if(s.t>18.5){s.g.forEach(o=>scene.remove(o));return false}return true});
 if(bomb.state==='drop')for(const p of ents)if(p.alive&&p.side==='T'&&Math.hypot(p.x-bomb.x,p.z-bomb.z)<1.1&&!(bomb.noBy===p&&bomb.no>now)){bomb={state:'held',by:p};bombM.visible=false;p.ai.key=null;p.ai.pl=null;p.gv++;say(p.me?'Kamu bawa bom.':p.team===0?p.name+' ambil bom.':'',2);break}
 if(phase==='freeze'){count();if(pt<=0)goLive()}
 else if(phase==='live'||phase==='plant'){const T=teamBy('T'),C=1-T,at=alive(T).length,act=alive(C).length;
  if(phase==='plant'){beep(dt);if(bomb.t<=0)return explode();if(!act)endRound(T,'bantai')}
  else if(!at)endRound(C,'bantai');else if(!act)endRound(T,'bantai');else if(pt<=0)endRound(C,'habis')}
 else if(phase==='end'&&pt<=0)nextRound()}

// ---------- HUD ----------
let hurtA=0,hitA=0,dirA=0,dirFrom=null,msgT=0,hudT=0;const C_=[...$('cross').children];
function say(t,s=2){$('msg').textContent=t;msgT=s}
function gain(n,why){const d=document.createElement('div');d.textContent='+'+fmt(n)+' '+why;$('gains').append(d);while($('gains').children.length>4)$('gains').firstChild.remove();setTimeout(()=>d.remove(),3000)}
function feed(p,by,wid,hs){const d=document.createElement('div');const nm=e=>{const s=document.createElement('span');s.textContent=e.name;s.className=e.side.toLowerCase();return s};if(by&&by!==p)d.append(nm(by));if(GUNS[wid]){const c=document.createElement('canvas');gunIcon(c,wid,'#fff4e2');d.append(c)}else{const s=document.createElement('span');s.textContent=wid==='he'?'HE':'bom';d.append(s)}if(hs){const s=document.createElement('span');s.textContent='HS';s.style.color='var(--bad)';d.append(s)}d.append(nm(p));if(by&&by.me||p.me)d.className='me';$('feed').append(d);while($('feed').children.length>5)$('feed').firstChild.remove();setTimeout(()=>d.remove(),6000)}
const rd=$('radar'),rg=rd.getContext('2d'),rbg=document.createElement('canvas');rbg.width=224;rbg.height=192;{const g=rbg.getContext('2d'),s=5.6;for(let z=0;z<GH;z++)for(let x=0;x<GW;x++){const k=KIND[gi(x,z)];if(k===1)continue;g.fillStyle=k?'#8a5a38':'#d9b48acc';g.fillRect(x*s,z*s,s+.3,s+.3)}g.font='800 30px "Saira Semi Condensed",sans-serif';g.textAlign='center';g.fillStyle='#a5341f';g.fillText('A',7.5*s,9.5*s);g.fillText('B',33*s,9.5*s)}
function radar(){rg.clearRect(0,0,224,192);rg.drawImage(rbg,0,0);const s=2.8,dot=(x,z,c,r=5)=>{rg.fillStyle=c;rg.beginPath();rg.arc(x*s,z*s,r,0,7);rg.fill();rg.strokeStyle='#2a1512';rg.lineWidth=1.5;rg.stroke()};const v=view();
 for(const m of smokes)dot(m.x,m.z,'#ffffff80',9);if(bomb.state==='plant'||bomb.state==='drop'&&me.side==='T'){dot(bomb.x,bomb.z,'#ff3a2a',7)}
 for(const e of alive(0)){if(e===v)continue;dot(e.x,e.z,bomb.by===e&&bomb.state==='held'?'#ffe45a':e.side==='T'?'#ff9a1f':'#2fb3bb')}
 for(const i of intel)if(i.by===0&&now-i.t<1.2)dot(i.x,i.z,'#e0201a');
 if(v){rg.save();rg.translate(v.x*s,v.z*s);rg.rotate(-v.yaw);rg.fillStyle='#fff';rg.strokeStyle='#2a1512';rg.lineWidth=2;rg.beginPath();rg.moveTo(0,-11);rg.lineTo(7,8);rg.lineTo(0,4);rg.lineTo(-7,8);rg.closePath();rg.fill();rg.stroke();rg.restore()}}
const tx=(i,v)=>{const e=typeof i==='string'?$(i):i;if(e.textContent!==String(v))e.textContent=v};
function canBuy(){return me&&me.alive&&(phase==='freeze'||phase==='live'&&rt<ECO.buy&&inBox(me,SPAWN[me.side]))}
function hud(){const v=view()||me,g=def(v),w=gunOf(v);radar();tx('hp',Math.max(0,v.hp));$('hp').className=v.hp<=25?'low':'';tx('ar',v.armor);tx('arL',v.helm?'Armor + helm':'Armor');tx('cash',fmt(me.money));
 const kn=!g||g.melee;tx('gname',g?g.n:NADES[v.nade]?.n||'');tx('mag',kn?(g?'':'×'+v.nades[v.nade]):v.rel>0?'···':w.mag);tx('res',kn?'':'/ '+w.res);tx('inv',[v.nades.he?'HE':'',v.nades.flash?'Flash'+(v.nades.flash>1?' ×2':''):'',v.nades.smoke?'Smoke':'',v.kit?'Kit':'',bomb.state==='held'&&bomb.by===v?'BOM':''].filter(Boolean).join(' · '));
 [['sL',0],['sR',1]].forEach(([i,t])=>{const e=$(i),s=sideOf(t).toLowerCase();e.className=s;tx(e.firstChild,score[t]);const h=ents.filter(q=>q.team===t).map(q=>q.alive?'<i></i>':'<i class="x"></i>').join('');if(e.lastChild.dataset.h!==h){e.lastChild.dataset.h=h;e.lastChild.innerHTML=h}});
 const c=$('clock'),q=phase==='plant'?bomb.t:Math.max(0,pt),bm=phase==='plant';c.className='num'+(bm?' bomb':'');tx(c,phase==='end'?'Selesai':(phase==='freeze'?'Beli ':'')+(bm?'Bom ':'')+(bm?Math.ceil(q):Math.floor(Math.ceil(q)/60)+':'+String(Math.ceil(q)%60).padStart(2,'0')));
 const pa=v.act_&&v.act>0;$('prog').hidden=!pa;if(pa){const T=v.act_==='plant'?ECO.plantT:v.kit?5:10;tx($('prog').firstChild,v.act_==='plant'?'Masang bom':'Jinakkan bom'+(v.kit?' (kit)':''));$('prog').lastChild.style.setProperty('--p',v.act/T*100+'%')}
 $('fast').hidden=!!net;$('spec').hidden=me.alive||phase==='end'||phase==='over';if(!me.alive&&spec)tx('specN','Nonton '+spec.name);$('fast').textContent=fast>1?'Normal 1×':'Percepat 4×';
 const ca=me.alive&&playing()&&ctxAct(),nd=!ca&&me.alive&&me.prim&&playing()&&nearDrop();
 if(TOUCH){$('bUse').hidden=!(ca||nd);if(ca||nd)tx('bUse',ca==='plant'?'Tahan: pasang':ca?'Tahan: jinak':'Ambil '+GUNS[nd.g.id].n);$('bBuy').hidden=!canBuy();$('bAds').hidden=!me.alive||!def(me)?.scope;for(const b of['bFire','bJump','bCrouch','bRel','bSwap','bNade'])$(b).style.visibility=me.alive?'':'hidden';$('stick').style.visibility=me.alive?'':'hidden'}
 else if(msgT<=0&&playing()){if(ca)say(ca==='plant'?'Tahan E buat pasang bom':'Tahan E buat jinakkan bom',.2);else if(nd)say('E: ambil '+GUNS[nd.g.id].n,.2);else if(!locked&&!lockFail)say('Klik buat kunci kursor',.2)}
 if(!$('shop').hidden){if(!canBuy())closeShop();else shopHead()}}
function nextSpec(){const l=alive(0);if(l.length)spec=l[(l.indexOf(spec)+1)%l.length]}
$('specNext').onclick=nextSpec;$('fast').onclick=()=>{fast=fast>1?1:4};$('top').onclick=()=>board();

// ---------- Toko ----------
let poor=false;const PLN={pistol:'Ronde pistol',full:'Full buy',force:'Force buy',eco:'Eco, nabung'};
function itemIcon(c,id){if(GUNS[id])return gunIcon(c,id);c.width=150;c.height=60;const g=c.getContext('2d');g.translate(75,30);const r=(x,y,w,h,f)=>{g.fillStyle=f;g.fillRect(x,y,w,h)};
 if(id==='vest'||id==='helm'){const x=id==='helm'?-24:0;g.fillStyle='#8c9a70';g.beginPath();g.moveTo(x-20,-24);g.lineTo(x-9,-24);g.quadraticCurveTo(x,-12,x+9,-24);g.lineTo(x+20,-24);g.lineTo(x+18,-4);g.lineTo(x+20,26);g.lineTo(x-20,26);g.lineTo(x-18,-4);g.fill();for(let i=0;i<3;i++)r(x-16+i*11,4,9,13,'#5f6b4a');if(id==='helm'){g.fillStyle='#8c9a70';g.beginPath();g.arc(28,8,20,PI,0);g.lineTo(48,14);g.lineTo(8,14);g.fill();r(6,12,46,4,'#5f6b4a')}}
 else if(id==='kit'){g.lineWidth=7;g.lineCap='round';g.strokeStyle='#d9412f';g.beginPath();g.moveTo(-34,-14);g.quadraticCurveTo(-10,-12,4,0);g.moveTo(-34,14);g.quadraticCurveTo(-10,12,4,0);g.stroke();g.strokeStyle='#c9d0d8';g.beginPath();g.moveTo(4,0);g.lineTo(28,-8);g.moveTo(4,0);g.lineTo(28,8);g.stroke()}
 else{const c1={he:'#8c9a70',flash:'#c9d0d8',smoke:'#7f9aa4'}[id];if(id==='he'){g.fillStyle=c1;g.beginPath();g.ellipse(0,6,17,20,0,0,7);g.fill()}else r(-12,-14,24,42,c1);r(-6,-24,12,10,'#4a4e57');r(4,-24,16,4,'#d8b33a');if(id==='flash')for(let i=0;i<3;i++)r(-8,-6+i*11,16,5,'#4a4e57');if(id==='smoke')r(-12,2,24,6,'#fff4e2')}}
function shopHead(){tx('shCash',fmt(me.money));tx('shInfo',(phase==='freeze'?'Fase beli, sisa '+Math.ceil(pt)+' dtk':'Sisa waktu beli '+Math.ceil(ECO.buy-rt)+' dtk')+'. Ketuk barang yang baru dibeli buat refund.');tx('shGo',phase==='freeze'?'Siap':'Tutup');$('shX').hidden=phase!=='freeze'}
function drawShop(){shopHead();const w=Math.min(ECO.cap,me.money+ECO.win),l=Math.min(ECO.cap,me.money+lossPay(0)),lv=Math.min(5,losses[0]+1);
 $('fore').innerHTML=`<div>Kalau menang<b class="num">${fmt(w)}</b>ronde depan, minimal</div><div>Kalau kalah<b class="num">${fmt(l)}</b>${lastOfHalf()?'tapi duit direset':l>=(me.side==='T'?3700:3900)?'masih bisa full buy':'belum bisa full buy'}</div><div>Bonus kalah<b class="num">${fmt(lossPay(0))}</b><span class="lad">${[1,2,3,4,5].map(i=>`<i class="${i<=lv?'on':''}"></i>`).join('')}</span></div>`;
 const item=(id,n,d)=>{const q=price(me,id);if(q.no)return'';const b=me.bought.some(x=>x.id===id),own=q.own||(b&&id!=='flash');const cls=own?'own':me.money<q.c?'no':'';return`<button class="it ${cls}" data-id="${id}"><canvas data-ic="${id}"></canvas><span class="r"><b>${n}</b><span class="p num">${own?(b?'Refund':'Punya'):fmt(q.c)}</span></span><small>${d}</small></button>`};
 let h='<h3>Armor dan alat</h3><div class="grid">'+item('vest','Rompi','badan aman, kepala nggak')+item('helm','Rompi + helm','kepala ikut kelindung')+item('kit','Kit jinak','defuse 5 detik, bukan 10')+Object.entries(NADES).map(([k,n])=>item(k,n.n+(me.nades[k]&&n.max>1?' ('+me.nades[k]+'/2)':''),n.like)).join('')+'</div>';
 const G=SHOP.map(([t,l])=>`<h3>${t}</h3><div class="grid">`+l.map(id=>item(id,GUNS[id].n,GUNS[id].like+'. Kill '+fmt(GUNS[id].rew))).join('')+'</div>');h=poor?h+G[0]+G[1]+G[2]+G[3]:G[2]+h+G[1]+G[3]+G[0];
 $('shItems').innerHTML=h;$('shItems').querySelectorAll('[data-ic]').forEach(c=>itemIcon(c,c.dataset.ic));
 tx('mateH','Duit tim. Rencana tim: '+PLN[plan.buy[0]]);$('mates').innerHTML=ents.filter(e=>e.team===0&&!e.me).map(e=>`<div>${e.name} <b>${fmt(e.money)}</b><br>${e.prim?GUNS[e.prim.id].n:GUNS[e.sec.id].n}${e.armor?', armor':''}</div>`).join('')}
$('shItems').onclick=e=>{const b=e.target.closest('.it');if(!b||!canBuy())return;const id=b.dataset.id,has=me.bought.some(x=>x.id===id);let ok;if(price(me,id).own||has&&id!=='flash')ok=cli()?act('b',id,1):refund(me,id);else ok=cli()?!price(me,id).no&&me.money>=price(me,id).c&&act('b',id,0):buy(me,id);ok?(tn(null,.15,.07,700,1100,'square'),nz(null,.1,.08,3000,1200,'bandpass',.05)):tn(null,.12,.12,220,160,'square');drawShop();hud()};
function openShop(){if(!canBuy()){say(rt>=ECO.buy?'Waktu beli udah lewat.':'Beli cuma bisa di markas.',1.5);return}unlock();inp.fire=0;poor=me.money<1700;drawShop();$('shop').hidden=false;$('shop').scrollTop=0}
function closeShop(){$('shop').hidden=true}
$('shX').onclick=()=>{closeShop();say('Masih fase beli. Buka toko lagi: '+(TOUCH?'tombol Beli':'B')+'.',3);lock()};$('shGo').onclick=()=>{if(phase==='freeze'){if(net){me.ready=true;if(cli())act('y');closeShop();say(ents.filter(human).length>1?'Siap. Nunggu pemain lain atau waktu habis.':'Siap.',4)}else{allReady();closeShop()}}else closeShop();lock()};

// ---------- Papan skor ----------
function board(over){const b=$('board');if(over!==true&&!b.hidden&&phase!=='over'){b.hidden=true;return}const HC={bom:'B',jinak:'J',habis:'W',bantai:'K'};
 const tb=t=>`<table class="num"><thead><tr><th class="${sideOf(t).toLowerCase()}">${t?'Musuh':'Tim kamu'} (${sideOf(t)})</th><th>K</th><th>D</th><th>A</th><th>Duit</th></tr></thead><tbody>${ents.filter(e=>e.team===t).sort((a,b)=>b.k-a.k).map(e=>`<tr class="${e.me?'me ':''}${e.alive?'':'dead'}"><td>${e.name}</td><td>${e.k}</td><td>${e.d}</td><td>${e.a}</td><td>${t&&phase!=='over'?'?':fmt(e.money)}</td></tr>`).join('')}</tbody></table>`;
 $('boardIn').innerHTML=`<h2>${over===true?(score[0]>score[1]?'Menang ':'Kalah '):'Skor '}${score[0]} : ${score[1]}</h2><div id="hist">${hist.map(([w,y])=>`<i style="background:${w?'#c9786a':'#b5d977'}">${HC[y]}</i>`).join('')}</div>${tb(0)}${tb(1)}<button class="btn" id="bdA">${over===true?'Main lagi':'Tutup'}</button> <button class="btn alt" id="bdM">Menu</button>`;b.hidden=false;
 if(over===true&&cli()){$('bdA').textContent='Nunggu host mulai lagi';$('bdA').disabled=true}$('bdA').onclick=()=>{if(phase==='over')newMatch();else b.hidden=true};$('bdM').onclick=toMenu}

// ---------- Render ----------
const vG=new THREE.Group,vH=[];vs.add(vG);const vGun=new THREE.Group;vG.add(vGun);let vId='';const vFl=spr(glow,{blending:THREE.AdditiveBlending});vFl.scale.setScalar(.17);vG.add(vFl);for(let i=0;i<2;i++){const h=new THREE.Group,a=cyl(.034,.044,.42,-.21,null),k=new THREE.Mesh(new THREE.SphereGeometry(.046,8,6),mSkin);h.add(a,k);h.a=a;vG.add(h);vH.push(h)}
let vY=0,vP=0,bob=0,vR=null;const vRig={};
// Rakit senjata tangan pertama jadi potongan yang bisa gerak: badan, magasin, slide/pompa, tuas
function rig(id){if(vRig[id])return vRig[id];const P=GUNS[id].p,c=RL[id]||{},o={g:new THREE.Group,c},mv=new Set;const M=(l,cx=0,cy=0)=>{const m=new THREE.Mesh(partGeo(l),gunMat);m.geometry.translate(0,-cy,cx);const g=new THREE.Group;g.add(m);g.position.set(0,cy,-cx);g.userData={y:cy,z:-cx};o.g.add(g);return g};
 const mp=c.m!==undefined?P[c.m]:c.gm?[...c.gm,'#3a3d44',2.2,-.2]:null;if(c.m!==undefined)mv.add(c.m);if(c.sl!==undefined){mv.add(c.sl);o.slide=M([P[c.sl]])}if(c.pump!==undefined){mv.add(c.pump);o.pump=M([P[c.pump]])}
 if(mp){const cx=(mp[0]+mp[2]/2)/100,cy=(mp[1]+mp[3])/100;o.mag=M([mp],cx,cy);o.len=mp[3]/100}
 if(c.h){const[x,y]=c.h;o.bolt=M(c.R?[[x,y,2,2,'#9aa1ab',5,0,4.5],[x-1,y-1,4,4,'#24262b',3,0,7]]:[[x,y,3,1.6,'#8a909a',3,0,c.slap?-3.2:3.2]])}
 if(c.shell)o.sh=M([[0,-1.5,6,3,'#d3392c',3],[-2,-1.6,2.4,3.2,'#d8b33a',3.2]]);
 o.g.add(new THREE.Mesh(partGeo(P.filter((_,i)=>!mv.has(i))),gunMat));return vRig[id]=o}
const sm=(a,b,t)=>{const x=cl((t-a)/(b-a),0,1);return x*x*(3-2*x)},pulse=(a,b,c,d,t)=>sm(a,b,t)*(1-sm(c,d,t)),mixV=(o,a,b,k)=>o.set(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k);
function viewModel(v,dt){const id=v.cur==='nade'?'n:'+v.nade:gunOf(v).id;if(id!==vId){vId=id;vGun.clear();vR=null;if(id[1]===':'){const m=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.12,10),L(NC[v.nade]));m.position.set(0,.03,-.05);vGun.add(m)}else{vR=rig(id);vGun.add(vR.g)}}
 const g=GUNS[id],long=g&&!g.melee&&g.cat!=='pistol',a=Math.min(1,cam.aspect);const sp=Math.hypot(v.vx,v.vz);bob+=sp*dt*1.9;vk*=Math.exp(-dt*9);
 vY+=(angd(v.yaw,vY))*Math.min(1,dt*14);vP+=(v.pitch-vP)*Math.min(1,dt*14);const sw=cl(angd(v.yaw,vY),-.1,.1);
 const q=g&&!g.melee?relP(v):0,env=q?sm(0,.13,q)*(1-sm(.88,1,q)):0,c=vR?.c||{},T_=c.tilt||[0,0,0],since=now-(v.shotT??-9);
 // posisi istirahat tangan kiri dan kanan
 const Lr=long?[-.02,-.015,-.3]:[-.03,-.06,.01],Rr=[0,-.045,.02];let Lp=[...Lr],Rp=[...Rr],Lk=0,jolt=0;
 if(vR){const R_=vR,rs=o=>{if(o){o.position.set(0,o.userData.y,o.userData.z);o.rotation.set(0,0,0);o.visible=true}};[R_.mag,R_.slide,R_.pump,R_.bolt].forEach(rs);if(R_.sh)R_.sh.visible=false;
  if(c.shell){ // satu peluru per satu peluru, lalu pompa
   const n=v.shN||4,D=.7+n*.42;let pull=since<.75?pulse(.18,.34,.42,.6,since):0;
   if(q){const t=q*D,k=(t-.3)/.42,i=Math.floor(k),f=k-i;if(k>=0&&i<n){const u=sm(.05,.6,f),port=[0,-.02,-.1],low=[-.06,-.26,.04],s=[low[0]+(port[0]-low[0])*u,low[1]+(port[1]-low[1])*u,low[2]+(port[2]-low[2])*u];const push=sm(.6,.8,f);R_.sh.visible=f<.82;R_.sh.position.set(s[0],s[1]+.012,s[2]-push*.06);Lp=f<.82?[s[0]-.01,s[1]-.03,s[2]+.02-push*.04]:[port[0]+(low[0]-port[0])*sm(.82,1,f),port[1]-.03+(low[1]-port[1])*sm(.82,1,f),port[2]+(low[2]-port[2])*sm(.82,1,f)];jolt=pulse(.6,.72,.75,.95,f)*.012}else if(k<0)mixV(tv,Lr,[-.06,-.26,.04],sm(.05,.3,t)),Lp=tv.toArray();else{const e=D-t;mixV(tv,Lr,[-.06,-.26,.04],sm(.3,.4,e));Lp=tv.toArray();pull=pulse(.02,.12,.18,.3,.32-e)}}
   if(R_.pump){R_.pump.position.z+=pull*.1;if(!q||pull)Lp=[Lr[0],Lr[1],R_.pump.position.z-.33+pull*0];jolt+=pull*.01}}
  else if(q){const m=R_.mag,mz=m.userData.z,my=m.userData.y,L0=R_.len;
   const grab=[-.005,my-L0*.75,mz+.01],far=[-.1,my-.42,mz+.14];
   const f0=c.first?.13:0,out_=sm(.17+f0*.4,.31,q),inn=sm(.4,.56,q),d=q<.36?out_:1-inn; // 0 terpasang, 1 di luar layar
   m.position.set(far[0]*d,my+(far[1]-my)*d,mz+(.14)*d);if(c.rock){const rk=q<.36?pulse(.14,.2,.26,.36,q):pulse(.42,.5,.53,.6,q);m.rotation.x=rk*.75;m.position.z-=rk*.03;m.position.y-=rk*.035}m.rotation.z=d*.5;m.visible=d<.98;
   const hand=[m.position.x+grab[0],m.position.y-L0*.75,m.position.z+.015];
   const B=c.h?[c.slap?-.045:.03,c.h[1]/100+.01,-c.h[0]/100]:[0,.06,.0],rest=q=>Lp=q;
   if(c.first&&q<.16){const k=pulse(0,.05,.12,.16,q);mixV(tv,Lr,[B[0],B[1],B[2]+sm(.05,.1,q)*.08],k);Lp=tv.toArray();if(R_.bolt)R_.bolt.position.z+=sm(.05,.1,q)*.08}
   else if(q<.62){const s0=c.first?.16:.06,k=sm(s0,s0+.09,q);mixV(tv,Lr,hand,k);Lp=tv.toArray();if(c.first&&R_.bolt)R_.bolt.position.z+=.08}
   else{ // tarik tuas, slide atau bolt
    const back=c.slap&&c.first?(q<.78?1:1-sm(.78,.8,q)):c.slap?pulse(.74,.77,.78,.8,q)*.3:pulse(.72,.78,.8,.84,q),tr=c.sl!==undefined?.055:c.R?.1:.08;
    if(R_.slide)R_.slide.position.z+=back*tr;if(R_.bolt){R_.bolt.position.z+=back*tr;if(c.R)R_.bolt.rotation.z=pulse(.66,.71,.84,.88,q)*.9}
    if(c.R){const k=pulse(.6,.67,.88,.95,q);mixV(tv,Rr,[.09,c.h[1]/100-.01,-c.h[0]/100+back*tr],k);Rp=tv.toArray();mixV(tv,hand,Lr,sm(.6,.7,q));Lp=tv.toArray()}
    else{const reach=[B[0],B[1]+(c.sl!==undefined?.02:0)+(c.slap?pulse(.66,.73,.74,.78,q)*.07:0),B[2]+back*tr],k=sm(.61,.7,q),e=sm(.85,.94,q);mixV(tv,hand,reach,k);const w=tv.toArray();mixV(tv,w,Lr,e);Lp=tv.toArray()}
    jolt+=(c.slap?pulse(.77,.785,.79,.85,q)*.025:pulse(.82,.84,.845,.9,q)*.015)}
   jolt+=pulse(.54,.565,.57,.63,q)*.022;Lk=env}
  else{ // gerakan habis nembak
   if(R_.slide&&since<.13)R_.slide.position.z+=pulse(0,.02,.05,.12,since)*.045;
   if(R_.bolt&&c.R&&since<1.15){const k=pulse(.22,.36,.92,1.1,since),bk=pulse(.44,.58,.66,.8,since);R_.bolt.rotation.z=pulse(.36,.44,.8,.9,since)*.9;R_.bolt.position.z+=bk*.1;mixV(tv,Rr,[.09,c.h[1]/100-.01,-c.h[0]/100+bk*.1],k);Rp=tv.toArray();Lk=k*.25;jolt+=k*.006}
   else if(R_.bolt&&!c.R&&since<.08)R_.bolt.position.z+=.04}}
 const lift=env*(long?.075:.1);
 vG.position.set(.045+.095*a+Math.sin(bob)*.006*Math.min(1,sp/5)+sw*.2-env*(long?.05:.07),-.155-Math.abs(Math.cos(bob))*.007*Math.min(1,sp/5)+lift+jolt+Math.min(0,vk)*.16,(long?-.3:-.4)+Math.max(0,vk)*.045-env*.05);
 vG.scale.setScalar(.72+.2*a);vG.rotation.set(Math.max(0,vk)*(long?.03:.1)+T_[0]*env*.8+jolt*2+Math.min(0,vk)*.4,.04+sw*.5+T_[1]*env,-T_[2]*env*.75-Lk*0);
 const M=MT_[v.side].shirt;vH.forEach(h=>h.a.material=M);vH[0].position.set(...Rp);vH[0].rotation.set(-1.15,0,.28);vH[1].visible=id[1]!==':'&&!g?.melee;vH[1].position.set(...Lp);vH[1].rotation.set(-.42,0,-.5+env*T_[2]*.6);if(g?.melee)vG.rotation.y+=.5-Math.max(0,vk)*.9;
 vFl.visible=!!g&&!g.melee&&since<.045;if(g)vFl.position.set(0,.04,-muzzleX(id));vFl.material.rotation=R()*6}
const tv=new THREE.Vector3;
function draw(dt){const v=view();gates.visible=phase==='freeze';
 for(const p of ents){const m=p.m,vis=phase!=='menu'&&!(p===v&&phase!=='over')&&(p.alive||p.dead);m.g.visible=!!vis;if(!vis)continue;m.g.position.set(p.x,p.alive?p.y:p.y,p.z);m.g.rotation.y=p.yaw;const s=Math.hypot(p.vx,p.vz),sw=Math.sin(p.step*2.7+p.i)*Math.min(1,s/4)*.75;m.ph=(m.ph||0)+s*dt*2.4;const q=Math.sin(m.ph)*Math.min(1,s/3.5)*.7;m.legs[0].rotation.x=q;m.legs[1].rotation.x=-q;m.b.scale.y=1-.26*p.cr;{const q=p.alive?relP(p):0,k=q?Math.sin(Math.min(1,q*1.05)*PI)**.5:0;m.arms.rotation.x=p.pitch-k*.25;m.la.rotation.x=-k*(.55+.45*Math.sin(q*PI*4));m.gun.rotation.z=k*.5}m.head.rotation.x=p.pitch*.6;
  m.vest.visible=p.armor>0;m.helm.visible=p.helm;m.cap.visible=!p.helm;m.bomb.visible=bomb.state==='held'&&bomb.by===p;m.tag.visible=p.team===0&&p.alive&&!p.me;
  const id=gunOf(p)?.id||'rencong';if(m.gid!==id){m.gid=id;if(m.gm)m.gun.remove(m.gm);m.gm=gunMesh(id);m.gun.add(m.gm);m.fl.position.set(0,.04,-muzzleX(id)-.1)}m.fl.visible=now-(p.shotT??-9)<.05&&id!=='rencong'&&p.alive;
  if(!p.alive){const k=1-(1-p.dead)**2;m.b.rotation.set(0,0,k*1.52*p.fallS);m.b.position.y=k*.16;m.arms.rotation.x=.8*k}else{m.b.rotation.set(0,0,0);m.b.position.y=0}}
 for(const s of smokes)for(const o of s.g){const u=o.userData,k=Math.min(1,s.t/1.1),e=1-(1-k)**2;o.position.set(s.x+(u.x-s.x)*e,.3+(u.y-.3)*e,s.z+(u.z-s.z)*e);o.scale.setScalar(u.s*(.3+.7*e));o.material.opacity=Math.min(1,(18.5-s.t)/1.4)*.95}
 for(let i=fxs.length-1;i>=0;i--){const f=fxs[i];f.t+=dt;if(f.t>f.dur){scene.remove(f.o);f.o.material.dispose();fxs.splice(i,1)}else f.fn(f.t/f.dur)}
 for(let i=0;i<PN;i++){const p=parts[i];if(p.l>0){p.l-=dt;p.b-=9*dt;p.x+=p.a*dt;p.y+=p.b*dt;p.z+=p.c*dt;if(p.l<=0)p.y=-9}pPos[i*3]=p.x;pPos[i*3+1]=p.y;pPos[i*3+2]=p.z}pGeo.attributes.position.needsUpdate=true;
 for(const t of trs)if(t.visible){t.material.opacity-=dt*7;if(t.material.opacity<=0)t.visible=false}
 let fov=baseFov;if(phase==='menu'||!v){const a=mt*.05;cam.position.set(40+Math.sin(a)*7,6.4,55-Math.cos(a)*2);cam.rotation.set(-.2,Math.sin(a)*.22,0)}
 else{shake*=Math.exp(-dt*2.5);const sh=shake*.05;cam.position.set(v.x,eyeH(v),v.z);if(!v.me){sYaw+=angd(v.yaw,sYaw)*Math.min(1,dt*12);sP+=(v.pitch-sP)*Math.min(1,dt*12);cam.rotation.set(sP,sYaw,0)}else cam.rotation.set(v.pitch+v.pp*rad+rnd(-sh,sh),v.yaw+v.py*rad+rnd(-sh,sh),0);if(v.me&&v.ads&&def(v)?.scope)fov=baseFov*.27}
 if(Math.abs(cam.fov-fov)>.05||cam.a_!==cam.aspect){cam.a_=cam.aspect;cam.fov=fov;cam.updateProjectionMatrix()}
 ren.clear();ren.render(scene,cam);const sc=v&&v.me&&v.ads&&def(v)?.scope;if(v&&v.alive&&phase!=='menu'&&!sc){viewModel(v,dt);ren.clearDepth();ren.render(vs,vc)}
 if(phase==='menu'||!v)return;$('scope').hidden=!sc;$('cross').hidden=!!sc||!me.alive||!$('shop').hidden;
 hurtA*=Math.exp(-dt*3);hitA-=dt*5;dirA-=dt*.9;$('hurt').style.opacity=hurtA;$('hit').style.opacity=cl(hitA*2,0,1);const dd=$('dmgdir');dd.style.opacity=cl(dirA*1.5,0,1);if(dirA>0&&dirFrom)dd.style.transform=`rotate(${-angd(Math.atan2(v.x-dirFrom.x,v.z-dirFrom.z),v.yaw)}rad)`;
 $('flash').style.opacity=cl(v.fl/1.3,0,1);let sf=0;for(const s of smokes)sf=Math.max(sf,cl((3.3-Math.hypot(v.x-s.x,v.z-s.z))/1,0,.93)*cl(s.t,0,1)*cl(18.5-s.t,0,1));$('smokeFx').style.opacity=sf;
 const gp=4+inacc(v)*rad/(fov*rad)*SH*.9,G=cl(gp,4,70);[[-1,-G-8,2,8],[-1,G,2,8],[-G-8,-1,8,2],[G,-1,8,2]].forEach(([x,y,w,h],i)=>{const s=C_[i].style;s.transform=`translate(${x}px,${y}px)`;s.width=w+'px';s.height=h+'px'});
 msgT-=dt;if(msgT<=0&&$('msg').textContent)$('msg').textContent='';hudT-=dt;if(hudT<=0){hudT=.08;hud()}}
let sYaw=0,sP=0,mt=0,lt=0,slow=0,fN=0;
function loop(t){requestAnimationFrame(loop);const raw=(t-lt)/1000;lt=t;const dt=Math.min(.05,raw);mt+=dt;const pause=!$('menu').hidden&&phase!=='menu'&&!net?.on;if(net)netTick(raw);if(!pause)for(let i=0;i<fast;i++)step(dt);draw(dt);
 if(raw<.2){slow+=raw;if(++fN>=90){if(slow/fN>.024&&pr>.7){pr=Math.max(.7,pr*.85);size()}slow=fN=0}}}

// ---------- Online ----------
// Host menjalankan simulasi penuh. Semua data lewat presence room: host kirim snapshot + event,
// pemain lain kirim posisi + antrian aksi yang diulang sampai host mengakui (ack).
const PH=['menu','freeze','live','plant','end','over'],BS=['none','held','drop','plant','done','safe'],BU=['pistol','full','force','eco'],HW=['bom','jinak','habis','bantai'];
const clean=v=>String(v??'').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,12)||'Pemain',nu=v=>Number.isFinite(+v)?+v:0;
let room=null,roomWait=null,myPeer='',netT=0;
const act=(...a)=>{if(net){net.q.push([++net.qs,...a]);if(net.q.length>40)net.q.shift()}return true};
const mine=()=>room?.peers().find(p=>p.sameTab)?.peer||'';
const inRoom=()=>room.peers().filter(p=>p.presence.rm===net.code||p.peer===net.code);
function getRoom(){return roomWait||(roomWait=(async()=>{const r=await window.claude?.use?.('room');if(!r)return null;room=r;r.onPeers(onPeers,e=>{room=null;roomWait=null;if(net)netOut('Koneksi online putus. Muat ulang halaman buat coba lagi.');else msgOn('Belum bisa nyambung. Cek internetnya, gue coba lagi otomatis.')});return r})().catch(()=>null))}
const msgOn=t=>{$('onMsg').textContent=t};
async function openOnline(){$('on').hidden=false;paint();$('nick').value=opt.nick||'';msgOn('Nyambung…');if(!room)$('mkRoom').disabled=true;$('on').scrollIntoView?.({block:'nearest'});const slow=setTimeout(()=>msgOn('Masih nyambung…'),6000);const r=await getRoom();clearTimeout(slow);if(!r){msgOn('Belum bisa nyambung. Cek internetnya, gue coba lagi otomatis.');$('mkRoom').disabled=true;roomWait=null;setTimeout(()=>{if(!room&&!$('on').hidden)openOnline()},3000);return}$('mkRoom').disabled=false;myPeer=mine();if(!net)msgOn('Bikin room, atau gabung ke room teman yang lagi buka halaman ini.');paintOn()}
function join(code){myPeer=mine();if(!myPeer){msgOn('Belum nyambung, coba lagi sebentar.');return}opt.nick=clean($('nick').value||'Pemain '+(100+R()*899|0));$('nick').value=opt.nick;store('fb_opt',opt);if(phase!=='menu')quit();
 const h=code===myPeer;net={role:h?'host':'client',code,on:false,q:[],qs:Date.now()%1e6,ev:[],seq:0,seen:0,side:h?opt.side:'',fill:true,hb:0,key:''};
 net.list=()=>inRoom().map(p=>({peer:p.peer,me:p.peer===myPeer,name:p.peer===myPeer?opt.nick:clean(p.presence.n),side:p.peer===myPeer?net.side:p.presence.sd==='CT'?'CT':'T'}));
 if(!h){const c={T:0,CT:0};for(const p of net.list())if(p.peer!==myPeer)c[p.side]++;net.side=c.T<=c.CT?'T':'CT'}pubLobby();paint();paintOn()}
const pubLobby=()=>room.presence({n:opt.nick,rm:net.code,sd:net.side,host:net.role==='host'?{on:net.on?1:0,fill:net.fill?1:0}:null}).catch(()=>{});
function netOut(msg){if(!net)return;net=null;try{room?.presence({rm:null,sd:null,host:null,h:null,c:null}).catch(()=>{})}catch(e){}if(phase!=='menu')quit();unlock();$('menu').hidden=false;$('on').hidden=false;msgOn(msg||'Kamu keluar dari room.');paint();paintOn()}
function onPeers(ch){if(!net){if(!$('on').hidden)paintOn();return}
 if(net.role==='host'){for(const p of ch.left){const e=ents.find(e=>e.net===p.peer);if(e&&net.on)unplug(e)}
  if(net.on){for(const p of ch.peers){if(p.presence.rm!==net.code||p.peer===myPeer)continue;let e=ents.find(e=>e.net===p.peer);if(!e){const T=p.presence.sd==='CT'?'CT':'T',f=ents.filter(e=>!human(e));e=f.find(e=>sideOf(e.team)===T)||f[0];if(e){e.net=p.peer;e.nick=e.name=clean(p.presence.n);e.ack=0;e.act_=null;e.act=0;e.gv++;e.rk=0;say(e.name+' gabung.',2)}}if(e&&p.presence.c)hearClient(e,p.presence.c)}
   for(const e of ents)if(e.net&&!ch.peers.some(p=>p.peer===e.net&&p.presence.rm===net.code))unplug(e)}
 }else{const h=ch.peers.find(p=>p.peer===net.code);if(h&&h.presence.host){net.gone=0;const s=h.presence.h;if(s&&s!==net.last){net.last=s;net.hb=0;try{hearHost(s)}catch(e){console.error(e)}}else if(!s&&net.on){net.on=false;quit();$('menu').hidden=false;paint()}}else if(!net.gone)net.gone=performance.now()}
 if(!$('menu').hidden)paintOn()}
function unplug(e){say((e.nick||e.name)+' keluar, digantiin bot.',2.5);e.net=null;e.act_=null;e.ai={post:0,site:pick(['A','B']),del:0,wp:0};e.ai.route=ROUTE[e.ai.site][0];e.ai.hold=e.side==='CT'?pick(POST[e.ai.site]):null}
// host: terima data pemain
function hearClient(e,c){if(!c||c===e.lc)return;e.lc=c;const s=c.s,rk=net.mid*1000+round;
 if(c.r===rk&&Array.isArray(s)&&e.alive){const x=cl(nu(s[0]),4,GW*CS-4),z=cl(nu(s[2]),4,GH*CS-4);e.tx=x;e.ty=cl(nu(s[1]),0,5);e.tz=z;if(!e.rk){e.x=x;e.z=z}e.rk=rk;if(phase==='freeze'){const h=HOLD[e.side];e.tx=cl(x,h.x0+.4,h.x1-.4);e.tz=cl(z,h.z0+.4,h.z1-.4)}e.tw=nu(s[3]);e.tp=cl(nu(s[4]),-1.5,1.5);e.tc=s[5]?1:0;const g=GK[s[6]];if(g==='rencong')e.cur='knife';else if(g)e.cur=GUNS[g].cat==='pistol'?'sec':e.prim?'prim':'sec';else if(NK[s[6]-50]){e.cur='nade';e.nade=NK[s[6]-50]}e.rel=s[8]?.5:0;e.ads=!!s[7];
  const w=s[9],B=bomb,ok=w===1?phase==='live'&&B.state==='held'&&B.by===e&&siteOf(e):w===2?phase==='plant'&&B.state==='plant'&&e.side==='CT'&&Math.hypot(e.x-B.x,e.z-B.z)<2.6:false;e.act_=ok?(w===1?'plant':'defuse'):null}
 if(Array.isArray(c.g)&&c.g[0]===e.gv){if(e.prim){e.prim.mag=cl(nu(c.g[1]),0,GUNS[e.prim.id].mag);e.prim.res=cl(nu(c.g[2]),0,GUNS[e.prim.id].res)}if(e.sec){e.sec.mag=cl(nu(c.g[3]),0,GUNS[e.sec.id].mag);e.sec.res=cl(nu(c.g[4]),0,GUNS[e.sec.id].res)}}
 if(Array.isArray(c.q))for(const a of c.q)if(Array.isArray(a)&&a[0]>e.ack){e.ack=a[0];if(c.r===rk)doAct(e,a.slice(1))}}
function doAct(e,[k,...a]){
 if(k==='y')e.ready=true;else if(k==='b'){const id=String(a[0]),can=e.alive&&(phase==='freeze'||phase==='live'&&rt<ECO.buy+1&&inBox(e,SPAWN[e.side]));if(can&&(Object.hasOwn(GUNS,id)||Object.hasOwn(NADES,id)||['vest','helm','kit'].includes(id))&&id!=='rencong')a[1]?refund(e,id):buy(e,id)}
 else if(k==='g')letGo(e);else if(k==='t'){const d=drops.find(d=>d.id===a[0]);if(d&&e.alive&&Math.hypot(d.x-e.x,d.z-e.z)<3)take(e,d)}
 else if(k==='n'){const n=NK[a[0]];if(n&&e.alive&&phase!=='freeze'&&e.nades[n]>0)toss(e,n,nu(a[1]),cl(nu(a[2]),-1.5,1.5))}
 else if(k==='s'){const id=GK[a[0]];if(!id||phase==='freeze'||!e.alive&&!(e.dead<.9))return;const has=id==='rencong'||e.prim?.id===id||e.sec?.id===id;if(!has)return;const g=GUNS[id],E={x:nu(a[1]),y:nu(a[2]),z:nu(a[3])};e.shotT=now;seeShot(e,id,E);ev('s',e.i,a[0],r2(E.x),r2(E.y),r2(E.z));
  for(let i=4;i+2<a.length&&i<20;i+=3){const t=ents[a[i]],z=ZN[a[i+2]];if(t&&z&&t.alive&&foe(t,e))hurt(t,cl(nu(a[i+1]),1,g.dmg*4*(g.pel||1)),e,id,z,g.ap)}
  for(const b of ents)if(!human(b)&&b.alive&&foe(b,e)&&!b.ai.tg&&Math.hypot(b.x-e.x,b.z-e.z)<26&&R()<.35)b.ai.lookAt={x:e.x,z:e.z,t:now+1.5}}}
function seeShot(p,id,E){gunSnd(id,p);if(!GUNS[id].melee){tracer({x:p.x-Math.sin(p.yaw)*.8,y:eyeH(p)-.15,z:p.z-Math.cos(p.yaw)*.8},E);puff(E.x,E.y,E.z,3,'#e8cba4',1.2)}}
function glide(p,dt,k=13){const a=Math.min(1,dt*k),ox=p.x,oz=p.z;if(Math.hypot(p.tx-p.x,p.tz-p.z)>6){p.x=p.tx;p.z=p.tz}else{p.x+=(p.tx-p.x)*a;p.z+=(p.tz-p.z)*a}p.y+=((p.ty||0)-p.y)*a;p.yaw+=angd(p.tw||0,p.yaw)*a;p.pitch+=((p.tp||0)-p.pitch)*a;p.cr+=((p.tc||0)-p.cr)*a;
 const f=Math.min(1,dt*10);p.vx+=((p.x-ox)/dt-p.vx)*f;p.vz+=((p.z-oz)/dt-p.vz)*f;const s=Math.hypot(p.vx,p.vz);p.step+=s*dt;if(s>3.4&&s<9&&p.step>2.3){p.step=0;nz(p,.2,.08,700,200)}}
function netStep(p,dt){relTick(p,dt);if(p.tx!==undefined&&p.rk===net.mid*1000+round)glide(p,dt);else p.vx=p.vz=0}
const readyN=()=>{const h=ents.filter(human);return[h.filter(e=>e.ready).length,h.length]};
function gunIx(e){return e.cur==='nade'?50+NK.indexOf(e.nade):Math.max(0,GK.indexOf(gunOf(e)?.id))}
function pack(){const g3=g=>g?[GK.indexOf(g.id),g.mag,g.res]:0;net.ev=net.ev.filter(e=>now-e.t<(e.a[0]==='s'?.7:4));
 const o={m:[net.mid,PH.indexOf(phase),Math.round(pt*10),Math.round(rt*10),round,...score,...losses,match.side==='T'?0:1,match.mr,match.diff,BU.indexOf(plan.buy[0]),BU.indexOf(plan.buy[1]),plan.site==='A'?0:1,...readyN()],
  h:hist.map(([w,y])=>w+''+HW.indexOf(y)).join(''),t:ents.map(e=>e.team).join(''),n:ents.map(e=>[e.nick||e.name,e.net||(e.me?myPeer:0)]),
  b:bomb.state==='none'?[0]:[BS.indexOf(bomb.state),bomb.by?bomb.by.i:-1,r2(nu(bomb.x)),r2(nu(bomb.y)),r2(nu(bomb.z)),Math.round(nu(bomb.t)*10),bomb.site==='B'?1:0],
  e:ents.map(e=>[r2(e.x),r2(e.y),r2(e.z),r2(angd(e.yaw,0)),r2(e.pitch),Math.max(0,e.hp),e.armor,(e.alive?1:0)|(e.helm?2:0)|(e.kit?4:0)|(e.cr>.5?8:0)|(e.rel>0?16:0)|(e.act_?32:0),gunIx(e),e.money,e.k,e.d,e.a]),
  p:Object.fromEntries(ents.filter(e=>e.net).map(e=>[e.i,[e.gv,g3(e.prim),g3(e.sec),NK.map(k=>e.nades[k]),e.bought.map(b=>b.id),e.ack||0]])),v:net.ev.map(e=>[e.s,...e.a])};
 let n=JSON.stringify(o).length;while(n>3700&&o.v.length){let i=o.v.findIndex(v=>v[1]==='s');if(i<0)i=0;n-=JSON.stringify(o.v[i]).length+1;o.v.splice(i,1)}return o}
// pemain: terapkan snapshot host
function hearHost(s){const m=s.m.map(nu),mi=s.n.findIndex(n=>n[1]===myPeer);if(mi<0){if(!net.on)msgOn('Match lagi jalan dan slotnya penuh. Kamu masuk pas match berikutnya.');return}
 const fl=+s.t[mi]===1?1:0,key=m[0]+':'+mi,fresh=key!==net.key;
 if(fresh){net.key=key;net.on=true;net.rk=-1;net.q=[];net.gv=-1;audio();for(const e of ents)scene.remove(e.m.g);match={};ents=s.n.map((n,i)=>{const e=mkEnt(i===mi?'Kamu':clean(n[0]),(+s.t[i]?1:0)^fl,i===mi);e.i=i;e.sec=newGun('merpati');return e});me=ents[mi];net.seen=Math.max(0,...s.v.map(v=>nu(v[0])));paint();showGame()}
 const f2=(a,b)=>fl?[b,a]:[a,b];match.side=(m[9]?1:0)^fl?'CT':'T';match.mr=m[10]||6;match.diff=m[11];round=m[4];score=f2(m[5],m[6]);losses=f2(m[7],m[8]);plan={buy:f2(BU[m[12]]||'eco',BU[m[13]]||'eco'),site:m[14]?'B':'A'};pt=m[2]/10;rt=m[3]/10;net.rdy=[m[15],m[16]];hist=[];for(let i=0;i+1<s.h.length;i+=2)hist.push([(+s.h[i]?1:0)^fl,HW[+s.h[i+1]]]);
 const nr=m[0]*1000+round,newR=nr!==net.rk;net.rk=nr;const op=phase,np=PH[m[1]]||'live';
 if(newR){clearMeshes();dec.count=di=0;$('end').hidden=true;$('board').hidden=true;fast=1;spec=null;intel=[];for(const e of ents){e.side=sideOf(e.team);dress(e);e.dead=0;e.alive=true;e.hp=100;e.fl=0;e.inc=[];e.rel=0;e.ads=false;e.act_=null;e.act=0;e.pp=e.py=0;e.cr=0;e.tx=undefined}me.ready=false}
 phase=np;
 s.e.forEach((a,i)=>{const e=ents[i];if(!e)return;a=a.map(nu);const al=!!(a[7]&1);e.name=e.me?'Kamu':clean(s.n[i][0]);e.net=s.n[i][1]&&!e.me?1:null;
  if(!e.me||newR){if(e.tx===undefined||newR){e.x=a[0];e.y=a[1];e.z=a[2];e.yaw=a[3];e.pitch=a[4];e.vx=e.vy=e.vz=0}e.tx=a[0];e.ty=a[1];e.tz=a[2];e.tw=a[3];e.tp=a[4]}
  if(e.me&&a[5]<e.hp&&!newR){hurtA=.75;nz(null,.4,.1,900,200)}e.hp=a[5];e.armor=a[6];e.helm=!!(a[7]&2);e.kit=!!(a[7]&4);e.money=a[9];e.k=a[10];e.d=a[11];e.a=a[12];
  if(!e.me){e.tc=a[7]&8?1:0;e.rel=a[7]&16?.5:0;e.act_=a[7]&32?(e.side==='T'?'plant':'defuse'):null;const g=GK[a[8]];if(g==='rencong')e.cur='knife';else if(g){const q={id:g,mag:'–',res:'–'};if(GUNS[g].cat==='pistol'){e.sec=q;e.cur='sec';if(newR)e.prim=null}else{e.prim=q;e.cur='prim'}}else if(NK[a[8]-50]){e.cur='nade';e.nade=NK[a[8]-50]}}
  if(e.alive&&!al){e.alive=false;e.dead=.001;e.fallS=R()<.5?1:-1;nz(e,.35,.25,500,120);if(e.me){spec=alive(0)[0]||alive(1)[0]||null;closeShop();me.ads=false}else if(spec===e)spec=alive(0).find(q=>q!==e)||null}else if(al&&!e.alive){e.alive=true;e.dead=0}});
 const b=s.b.map(nu),ob=bomb.state,oby=bomb.by;bomb={state:BS[b[0]]||'none',by:ents[b[1]]||null,x:b[2],y:b[3],z:b[4],t:ob==='plant'&&b[0]===3?bomb.t+(b[5]/10-bomb.t)*.2:b[5]/10,bt:bomb.bt||0,site:b[6]?'B':'A'};bombM.visible=bomb.state==='drop'||bomb.state==='plant'||bomb.state==='safe';if(bombM.visible)bombM.position.set(bomb.x,bomb.y,bomb.z);if(bomb.state==='safe'||bomb.state==='drop')bombM.l.visible=false;
 if(!newR){if(bomb.state==='plant'&&ob!=='plant'){say('Bom kepasang di site '+bomb.site+'!',3.5);tn(bomb,.4,.4,880,440,'square')}else if(bomb.state==='drop'&&ob==='held'&&me.side==='T')say('Bom jatuh di '+areaName(bomb)+'.',3);else if(bomb.state==='held'&&ob==='drop'&&bomb.by&&bomb.by.team===0)say(bomb.by.me?'Kamu bawa bom.':bomb.by.name+' ambil bom.',2)}
 const p=s.p?.[mi];if(p){const ack=nu(p[5]);net.q=net.q.filter(a=>a[0]>ack);const gun=a=>{const id=a&&GK[a[0]];return id?{id,mag:nu(a[1]),res:nu(a[2])}:null};
  if(p[0]!==net.gv&&!net.q.some(a=>a[1]!=='s')){const first=net.gv===-1||newR,op_=me.prim?.id;net.gv=p[0];const keep=(o,n)=>o&&n&&o.id===n.id&&!first&&phase!=='freeze'?o:n;me.prim=keep(me.prim,gun(p[1]));me.sec=keep(me.sec,gun(p[2]));NK.forEach((k,i)=>me.nades[k]=nu(p[3]?.[i]));me.bought=(p[4]||[]).map(id=>({id}));
   if(first||me.prim?.id!==op_&&me.prim){me.cur=me.prim?'prim':'sec';me.rel=0}if(me.cur==='prim'&&!me.prim||me.cur==='nade'&&!me.nades[me.nade])me.cur=me.prim?'prim':'sec';if(!$('shop').hidden)drawShop()}}
 for(const v of s.v)if(nu(v[0])>net.seen){net.seen=nu(v[0]);hearEv(v.slice(1),fl)}
 if(newR){const n=round-1,mr=match.mr;say(n===mr?'Ganti sisi. Duit balik ke '+fmt(ECO.start)+'.':bomb.by===me&&bomb.state==='held'?'Kamu bawa bom. Pasang di site A atau B.':'',5);if(phase==='freeze'&&$('menu').hidden)openShop()}
 if(op!==phase||newR){if(phase==='live'&&!newR&&op==='freeze'){const a=pt,b=rt;goLive();pt=a;rt=b}if(phase==='over'){$('end').hidden=true;unlock();closeShop();board(true)}}
 if(!$('shop').hidden)shopHead()}
function hearEv([k,...a],fl){const E=ents[a[0]];
 if(k==='s'){const id=GK[a[1]];if(E&&!E.me&&id){E.shotT=now;seeShot(E,id,{x:nu(a[2]),y:nu(a[3]),z:nu(a[4])})}}
 else if(k==='n'){const n=NK[a[1]];if(E&&n){flyNade(E,n,a.slice(2,8).map(nu))}}
 else if(k==='+'){const id=GK[a[1]];if(id)layGun(a[0],{id},nu(a[2]),nu(a[3]))}
 else if(k==='-'){const d=drops.find(d=>d.id===a[0]);if(d){scene.remove(d.o);drops.splice(drops.indexOf(d),1)}}
 else if(k==='k'&&E){const by=ents[a[1]];feed(E,by,String(a[2]),!!a[3]);intel=intel.filter(i=>i.p!==E);if(by?.me&&!E.me){hitA=1;$('hit').className='k';tn(null,.2,.12,700,1400,'triangle',.05)}}
 else if(k==='d'){if(E?.me&&ents[a[1]]){dirA=1;dirFrom=ents[a[1]]}}
 else if(k==='g'){if(E?.me){const w=typeof a[2]==='number'?WHY[a[2]]||'':String(a[2]).slice(0,40),n=nu(a[1]),i=me.inc.find(i=>i[0]===w);i?(i[1]+=n,i[2]++):me.inc.push([w,n,1]);if(n)gain(n,w)}}
 else if(k==='x')boomBig();
 else if(k==='e'){closeShop();showEnd((a[0]?1:0)^fl,HW.includes(a[1])?a[1]:'bantai')}}
function cliStep(dt){now+=dt;pt=Math.max(0,pt-dt);count();if(phase==='live'||phase==='plant')rt+=dt;for(const p of ents){if(p.fl>0)p.fl-=dt;if(!p.alive){if(p.dead)p.dead=Math.min(1,p.dead+dt*2.6);continue}if(p.me){if(p.rel>0){p.rel-=dt;if(p.rel<=0){const w=gunOf(p),g=w&&GUNS[w.id];if(g&&!g.melee){const n=Math.min(g.mag-w.mag,w.res);w.mag+=n;w.res-=n}}}playerStep(dt)}else if(p.tx!==undefined)glide(p,dt),relTick(p,dt);p.act=p.act_?(p.act||0)+dt:0}
 nadeL=nadeL.filter(n=>nadeStep(n,dt));smokes=smokes.filter(s=>{s.t+=dt;if(s.t>18.5){s.g.forEach(o=>scene.remove(o));return false}return true});if(bomb.state==='plant'&&phase==='plant')beep(dt);spot()}
function netTick(dt){if(!room||!net)return;netT+=dt;if(net.role==='host'&&net.on&&phase==='freeze'){const[a,b]=readyN();if(a>=b)allReady()}
 if(net.role==='client'){net.hb+=dt;if(net.on&&net.hb>2&&net.hb<14&&phase!=='over')say('Koneksi ke host macet, nunggu…',.5);if(net.gone&&performance.now()-net.gone>5000||net.on&&net.hb>20&&phase!=='over')return netOut('Host keluar, match selesai.')}
 if(netT<.066||!net.on)return;netT=0;
 if(net.role==='host')room.presence({h:pack()}).catch(()=>{});
 else if(me){const p=me,g=(a)=>a?[a.mag,a.res]:[0,0];room.presence({c:{r:net.rk,s:[r2(p.x),r2(p.y),r2(p.z),r2(angd(p.yaw,0)),r2(p.pitch),p.cr>.5?1:0,gunIx(p),p.ads?1:0,p.rel>0?1:0,p.act_==='plant'?1:p.act_==='defuse'?2:0],g:[net.gv,...g(p.prim),...g(p.sec)],q:net.q}}).catch(()=>{})}}
let onSig='';
function paintOn(){if($('on').hidden||!room)return;const ps=room.peers(),rs=ps.filter(p=>p.presence.host&&!p.sameTab),L_=net?net.list():[];const sig=JSON.stringify([!!net,net?.on,net?.fill,net?.side,L_,rs.map(p=>[p.peer,p.presence.n,p.presence.host.on,ps.filter(q=>q.presence.rm===p.peer).length]),ps.length]);if(sig===onSig)return;onSig=sig;
 $('lob').hidden=!!net;$('rm').hidden=!net;
 if(!net){const box=$('rooms');box.textContent='';for(const p of rs){const d=document.createElement('div'),s=document.createElement('span'),b=document.createElement('button');s.textContent='Room '+clean(p.presence.n)+', '+ps.filter(q=>q.presence.rm===p.peer).length+' pemain'+(p.presence.host.on?', lagi main':'');b.className='btn';b.textContent='Gabung';b.onclick=()=>join(p.peer);d.append(s,b);box.append(d)}if(!rs.length){const d=document.createElement('div');d.textContent=ps.length>1?ps.length-1+' orang lain lagi buka halaman ini, belum ada room.':'Belum ada room. Undang teman, lalu bikin room.';box.append(d)}return}
 const T=$('teams');T.textContent='';for(const s of['T','CT']){const d=document.createElement('div'),h=document.createElement('b');h.className=s.toLowerCase();h.textContent=s==='T'?'Penyerang (T)':'Penjaga (CT)';d.append(h);for(const p of L_.filter(p=>p.side===s)){const q=document.createElement('span');q.textContent=p.name+(p.peer===net.code?' (host)':'')+(p.me?', kamu':'');d.append(q)}T.append(d)}
 const H=net.role==='host';$('rStart').hidden=!H||net.on;$('rBot').hidden=!H||net.on;$('rSide').hidden=!!net.on;$('rBot').textContent='Slot kosong: '+(net.fill?'bot':'dibiarin');msgOn(net.on?'Match lagi jalan.':H?'Room kamu udah kebuka. Mulai kalau semua udah masuk.':'Nunggu host mulai match.')}
$('online').onclick=()=>openOnline();$('mkRoom').onclick=()=>join(mine());$('rOut').onclick=()=>netOut('');$('rSide').onclick=()=>{net.side=net.side==='T'?'CT':'T';pubLobby();paintOn()};$('rBot').onclick=()=>{net.fill=!net.fill;pubLobby();paintOn()};
$('rStart').onclick=()=>{const l=net.list(),t=l.filter(p=>p.side==='T').length;if(!net.fill&&(!t||t===l.length)){msgOn('Tanpa bot, dua tim harus ada pemainnya.');return}opt.side=net.side;newMatch();pubLobby()};
document.addEventListener('visibilitychange',()=>{if(hosting()&&!document.hidden)say('Host jangan pindah aplikasi, match ikut berhenti.',3)});

// ---------- Menu ----------
function quit(){phase='menu';bombM.visible=false;$('board').hidden=$('end').hidden=$('shop').hidden=$('hud').hidden=$('btns').hidden=$('touch').hidden=$('scope').hidden=true;for(const i of['hurt','flash','smokeFx'])$(i).style.opacity=0}
function toMenu(){unlock();if(phase==='over'){if(net)netOut('');quit()}$('board').hidden=true;$('menu').hidden=false;paint()}
function paint(){const on=!!net?.on;$('opts').hidden=!!net&&net.role==='client';document.querySelectorAll('.seg[data-k]').forEach(s=>s.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(opt[s.dataset.k])===b.dataset.v)));$('sensV').textContent=(+opt.sens).toFixed(1);$('resume').hidden=net?!on:!saved;$('play').hidden=!!net;$('online').hidden=!!net||!$('on').hidden;$('play').textContent=saved?'Match baru':'Main lawan bot';$('play').classList.toggle('alt',!!saved);$('resume').classList.toggle('alt',!saved);if(on)$('resume').textContent='Balik ke match';else if(saved)$('resume').textContent='Lanjut '+saved.score.join(' : ');$('load').hidden=true}
document.querySelectorAll('.seg[data-k]').forEach(s=>s.onclick=e=>{const b=e.target.closest('button');if(b){opt[s.dataset.k]=b.dataset.v;store('fb_opt',opt);paint()}});$('sens').onclick=e=>{const b=e.target.closest('button');if(b){opt.sens=cl(Math.round((+opt.sens+ +b.dataset.d)*10)/10,.3,2.5);store('fb_opt',opt);paint()}};
$('play').onclick=()=>newMatch();$('resume').onclick=()=>{if(phase==='menu'&&!net)newMatch(saved);else{$('menu').hidden=true;lock()}};
$('full').hidden=!document.documentElement.requestFullscreen;$('full').onclick=()=>{const p=document.documentElement.requestFullscreen();p&&p.then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{$('full').textContent='Layar penuh ditolak'})};
$('autoF').hidden=!TOUCH;$('keys').textContent=TOUCH?'Jempol kiri buat jalan, geser sisi kanan buat bidik. Miringin HP ke kiri kalau tampilannya nyamping.':'WASD jalan, mouse bidik, klik kanan scope, R reload, B beli, 1-4 ganti senjata, E pasang/jinak/ambil, G jatuhin bom, Shift jalan pelan, Ctrl atau C jongkok, Tab skor.';
if(!TOUCH)document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing()&&phase!=='end')setTimeout(()=>{if(playing()&&!locked)toMenu()},60)});
window.fb={reload,viewShot(id,t,D){const m=me;const g=GUNS[id],s=g.cat==='pistol'?'sec':'prim';m[s]={id,mag:1,res:30};m.cur=s;m.rel=0;now+=9;m.next=0;reload(m);m.rel=m.relD*(1-t);},get net(){return net},act,netTick,openOnline,step,draw,get s(){return{phase,pt,rt,score,round,losses,ents,me,bomb,hist,plan,opt,smokes,drops}},newMatch,goLive,buy,refund,look,toss,shoot,setFast:v=>fast=v,setSaved:v=>{saved=v}};
const boot=d=>{let s=d&&d.saved;if(!s)try{s=JSON.parse(localStorage.fb_save||'null')}catch(e){}if(s&&s.e?.length===10)saved=s;paint();if(!window.__noloop)requestAnimationFrame(loop)};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({saved}));hot?.ready?hot.ready(boot):boot(hot?.data??{});
}
