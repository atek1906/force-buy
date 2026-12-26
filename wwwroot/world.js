// Peta: grid 40x34 sel, 1 sel = 2 m. H = tinggi benda di tiap sel (0 = lantai)
const GW=40,GH=34,CS=2,H=new Float32Array(GW*GH),KIND=new Uint8Array(GW*GH); // KIND 0 lantai 1 tembok 2 peti
const gi=(x,z)=>z*GW+x,inG=(x,z)=>x>=0&&z>=0&&x<GW&&z<GH;
const hAt=(x,z)=>inG(x,z)?H[gi(x,z)]:9;
const hash=(a,b)=>{let h=(a*374761393+b*668265263)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296};
const REG=(x,z)=>[Math.floor((x+(Math.floor(z/4)%2)*2)/4),Math.floor(z/4)];
const ROOMS=[[15,2,24,6],[2,3,12,12],[28,3,37,12],[12,4,15,5],[24,4,28,5],[13,27,26,31],[3,12,6,29],[3,27,13,29],[33,12,36,29],[26,27,36,29],[18,6,21,27],[16,14,23,19],[9,15,16,17],[9,12,11,17],[23,15,30,17],[28,12,30,17]];
const CRATES=[[5,6,1.1],[6,6,2.2],[6,7,1.1],[10,9,2.2],[10,10,1.1],[3,11,1.1],[9,4,1.1],[31,6,2.2],[32,6,1.1],[31,7,1.1],[35,9,2.2],[36,9,1.1],[29,10,1.1],[34,4,1.1],
 [20,8,2.2],[21,8,2.2],[18,10,2.2],[19,10,2.2],[18,15,2.2],[18,16,1.1],[21,18,2.2],[16,19,1.1],[23,14,1.1],[20,23,2.2],[21,23,2.2],[18,25,2.2],[19,25,2.2],[3,20,2.2],[4,20,1.1],[6,24,1.1],[36,21,2.2],[35,21,1.1],[33,17,1.1],[33,25,1.1],[12,16,1.1],[26,15,1.1],[17,5,1.1],[22,3,2.2],[13,30,1.1],[24,30,2.2]];
for(let z=0;z<GH;z++)for(let x=0;x<GW;x++){const r=REG(x,z);KIND[gi(x,z)]=1;H[gi(x,z)]=4.6+Math.floor(hash(r[0]+9,r[1]+3)*4)*.75}
for(const[a,b,c,d]of ROOMS)for(let z=b;z<=d;z++)for(let x=a;x<=c;x++){KIND[gi(x,z)]=0;H[gi(x,z)]=0}
for(const[x,z,h]of CRATES){KIND[gi(x,z)]=2;H[gi(x,z)]=h}
const SITE={A:{x0:2,z0:3,x1:12,z1:12,plant:[[7,9],[5,8],[8,6]]},B:{x0:28,z0:3,x1:37,z1:12,plant:[[33,8],[32,9],[33,5]]}};
const SPAWN={T:{x0:13,z0:27,x1:26,z1:31},CT:{x0:15,z0:2,x1:24,z1:6}};
const inBox=(p,b)=>{const x=p.x/CS,z=p.z/CS;return x>=b.x0&&x<b.x1+1&&z>=b.z0&&z<b.z1+1};
const siteOf=p=>inBox(p,SITE.A)?'A':inBox(p,SITE.B)?'B':null;
const cc=c=>({x:(c[0]+.5)*CS,z:(c[1]+.5)*CS});
const areaName=p=>{const x=p.x/CS,z=p.z/CS;const s=siteOf(p);if(s)return'Site '+s;if(inBox(p,SPAWN.T))return'Markas T';if(inBox(p,SPAWN.CT))return'Markas CT';if(x<8)return'Lorong A';if(x>32)return'Lorong B';if(x>15&&x<24)return'Tengah';return x<16?'Tembusan A':'Tembusan B'};

// Raycast ke dunia. d harus ternormalisasi.
function cast(ox,oy,oz,dx,dy,dz,max){
 let best=max,nx=0,ny=0,nz=0,hit=false;
 if(dy<0){const t=-oy/dy;if(t<best){best=t;ny=1;hit=true}}
 let cx=Math.floor(ox/CS),cz=Math.floor(oz/CS);const sx=dx>0?1:-1,sz=dz>0?1:-1;
 const ix=dx?1/dx:1e9,iz=dz?1/dz:1e9;
 let tx=dx?((cx+(dx>0?1:0))*CS-ox)*ix:1e9,tz=dz?((cz+(dz>0?1:0))*CS-oz)*iz:1e9;const ddx=Math.abs(CS*ix),ddz=Math.abs(CS*iz);
 let t0=0,ax=-1;
 for(let k=0;k<90&&t0<best;k++){
  const h=hAt(cx,cz),t1=Math.min(tx,tz);
  if(h>0){const y0=oy+dy*t0;
   if(y0<h&&k){if(t0<best){best=t0;hit=true;nx=ax===0?-sx:0;nz=ax===1?-sz:0;ny=0}break}
   if(dy<0&&y0>=h){const tt=(h-oy)/dy;if(tt<=t1&&tt<best){best=tt;hit=true;nx=nz=0;ny=1;break}}}
  if(tx<tz){cx+=sx;t0=tx;tx+=ddx;ax=0}else{cz+=sz;t0=tz;tz+=ddz;ax=1}
 }
 return{t:best,hit,nx,ny,nz};
}
function clearLine(a,b){const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.hypot(dx,dy,dz)||.001;return cast(a.x,a.y,a.z,dx/l,dy/l,dz/l,l).t>=l-.01}
// A* di grid (8 arah, gak motong sudut)
const walk=(x,z)=>inG(x,z)&&KIND[gi(x,z)]===0;
function nearWalk(x,z){x=Math.max(0,Math.min(GW-1,x));z=Math.max(0,Math.min(GH-1,z));if(walk(x,z))return[x,z];for(let r=1;r<8;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(walk(x+i,z+j))return[x+i,z+j];return[x,z]}
const gS=new Float32Array(GW*GH),from=new Int16Array(GW*GH);
function findPath(px,pz,tx,tz,jit=0){
 const s=nearWalk(Math.floor(px/CS),Math.floor(pz/CS)),e=nearWalk(Math.floor(tx/CS),Math.floor(tz/CS));
 gS.fill(1e9);from.fill(-1);const S=gi(...s),E=gi(...e),open=[[0,S]];gS[S]=0;const done=new Uint8Array(GW*GH);
 while(open.length){let b=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[b][0])b=i;const c=open[b][1];open[b]=open[open.length-1];open.pop();
  if(c===E)break;if(done[c])continue;done[c]=1;const x=c%GW,z=(c/GW)|0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){if(!i&&!j||!walk(x+i,z+j))continue;if(i&&j&&(!walk(x+i,z)||!walk(x,z+j)))continue;
   const n=gi(x+i,z+j),g=gS[c]+(i&&j?1.41:1)+jit*hash(n,jit*99|0);if(g<gS[n]){gS[n]=g;from[n]=c;open.push([g+Math.hypot(x+i-e[0],z+j-e[1]),n])}}}
 if(E!==S&&from[E]<0)return[];const out=[];for(let c=E;c!==S&&c>=0;c=from[c])out.push(cc([c%GW,(c/GW)|0]));return out.reverse();
}

// ---------- Visual ----------
function tex(w,h,fn,rep=true){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
function speck(g,w,h,n,a,s=2){for(let i=0;i<n;i++){g.fillStyle=`rgba(${Math.random()<.5?'60,30,20':'255,245,225'},${Math.random()*a})`;const r=1+Math.random()*s;g.fillRect(Math.random()*w,Math.random()*h,r,r)}}
class Geo{constructor(){this.p=[];this.u=[];this.c=[];this.n=[];this.i=[]}
 quad(v,n,uv,col,sh){const b=this.p.length/3;for(let k=0;k<4;k++){this.p.push(...v[k]);this.n.push(...n);this.u.push(...uv[k]);const s=sh?sh[k]:1;this.c.push(col.r*s,col.g*s,col.b*s)}this.i.push(b,b+1,b+2,b,b+2,b+3)}
 mesh(mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);return new THREE.Mesh(g,mat)}}
// sisi vertikal sel: titik bawah kiri & kanan dilihat dari luar
const SIDES=[[1,0,[1,1],[1,0]],[-1,0,[0,0],[0,1]],[0,1,[0,1],[1,1]],[0,-1,[1,0],[0,0]]];
function buildWorld(scene){
 const T={
  wall:tex(256,256,(g,w,h)=>{g.fillStyle='#f3ece0';g.fillRect(0,0,w,h);speck(g,w,h,2600,.13,3);for(let i=0;i<9;i++){g.fillStyle='rgba(120,70,40,.10)';g.beginPath();g.ellipse(Math.random()*w,Math.random()*h,20+Math.random()*30,8+Math.random()*18,0,0,7);g.fill()}
   g.fillStyle='#c98a6a';for(let k=0;k<2;k++){const x=30+k*130,y=60+k*90;for(let r=0;r<3;r++)for(let q=0;q<3-(r%2);q++)g.fillRect(x+q*20+(r%2)*10,y+r*10,18,8)}}),
  floor:tex(256,256,(g,w,h)=>{g.fillStyle='#b98f6c';g.fillRect(0,0,w,h);for(let y=0;y<8;y++)for(let x=0;x<4;x++){const s=195+Math.random()*50|0;g.fillStyle=`rgb(${s},${s*.82|0},${s*.64|0})`;g.fillRect(x*64+(y%2)*32+1,y*32+1,62,30);g.fillRect(x*64+(y%2)*32-255,y*32+1,62,30)}speck(g,w,h,1800,.14,3)}),
  crate:tex(128,128,(g,w,h)=>{g.fillStyle='#d79a55';g.fillRect(0,0,w,h);for(let i=0;i<5;i++){g.fillStyle=i%2?'#c98a47':'#dda362';g.fillRect(0,i*26,w,25)}g.fillStyle='#8a5526';for(const y of[25,51,77,103])g.fillRect(0,y,w,2);g.fillStyle='#b0733a';g.fillRect(0,0,14,h);g.fillRect(w-14,0,14,h);g.fillRect(0,0,w,12);g.fillRect(0,h-12,w,12);g.strokeStyle='#7a481f';g.lineWidth=2;g.strokeRect(1,1,w-2,h-2);g.strokeRect(14,12,w-28,h-24);speck(g,w,h,300,.15)}),
  shut:tex(128,128,(g,w,h)=>{g.fillStyle='#e8e2d6';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=8){g.fillStyle='#0003';g.fillRect(0,y,w,3);g.fillStyle='#fff5';g.fillRect(0,y+3,w,1)}g.strokeStyle='#5a3a2a';g.lineWidth=8;g.strokeRect(0,0,w,h);speck(g,w,h,250,.2)}),
  roof:tex(64,64,(g,w,h)=>{g.fillStyle='#b4482c';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=16){g.fillStyle='#8d3220';g.fillRect(x,0,3,h);g.fillStyle='#d06242';g.fillRect(x+6,0,5,h)}for(let y=0;y<h;y+=16){g.fillStyle='#7a2a1a88';g.fillRect(0,y,w,3)}}),
  awn:tex(64,32,(g,w,h)=>{for(let i=0;i<4;i++){g.fillStyle=i%2?'#fff':'#bbb';g.fillRect(i*16,0,16,h)}})
 };
 const mat=t=>new THREE.MeshLambertMaterial({map:t,vertexColors:true});
 const W=new Geo,F=new Geo,C=new Geo,S=new Geo,R=new Geo,A=new Geo,col=h=>new THREE.Color(h),white=col('#fff');
 const PAL=['#e7a07a','#f2d9ae','#8fc0b8','#eab765','#d98468','#f0e4cf'].map(col),SH=['#3f8f8f','#c4502f','#d99a35','#567a4a'].map(col),AW=['#d9412f','#2f8d92','#e6a52c'].map(col);
 const solid=(x,z)=>!inG(x,z)||KIND[gi(x,z)]===1?1:0;
 for(let z=0;z<GH;z++)for(let x=0;x<GW;x++){
  const k=KIND[gi(x,z)],h=H[gi(x,z)],X=x*CS,Z=z*CS;
  if(k!==1){const ao=(i,j)=>{const n=solid(x+i,z)+solid(x,z+j)+solid(x+i,z+j)+(hAt(x+i,z)>0&&!solid(x+i,z)?.6:0)+(hAt(x,z+j)>0&&!solid(x,z+j)?.6:0);return 1-Math.min(.42,n*.17)};
   F.quad([[X,0,Z+2],[X+2,0,Z+2],[X+2,0,Z],[X,0,Z]],[0,1,0],[[x/2,-z/2-.5],[x/2+.5,-z/2-.5],[x/2+.5,-z/2],[x/2,-z/2]],white,[ao(-1,1),ao(1,1),ao(1,-1),ao(-1,-1)])}
  if(k===0)continue;
  const G=k===1?W:C,r=REG(x,z),cw=k===1?PAL[Math.floor(hash(r[0],r[1])*PAL.length)]:white;
  for(const[nx,nz,a,b]of SIDES){const hn=k===1&&!inG(x+nx,z+nz)?h:hAt(x+nx,z+nz);if(hn>=h-.01)continue;
   const ax=X+a[0]*2,az=Z+a[1]*2,bx=X+b[0]*2,bz=Z+b[1]*2,u0=(nx?z:x)*.5,n=[nx,0,nz],face=(y0,y1,c,s0,s1,o=0,g=G)=>g.quad([[ax+nx*o,y0,az+nz*o],[bx+nx*o,y0,bz+nz*o],[bx+nx*o,y1,bz+nz*o],[ax+nx*o,y1,az+nz*o]],n,[[u0,y0/4],[u0+.5,y0/4],[u0+.5,y1/4],[u0,y1/4]],c,[s0,s0,s1,s1]);
   if(k===2){C.quad([[ax,hn,az],[bx,hn,bz],[bx,h,bz],[ax,h,az]],n,[[0,0],[1.8,0],[1.8,h/1.1],[0,h/1.1]],white,[.6,.6,1,1]);continue}
   if(hn<.1){face(0,.9,col('#a5452e'),.55,.9);face(.9,h,cw,.86,1)}else face(hn,h,cw,.8,1);
   face(h-.28,h+.12,col('#f7ead2'),.95,1,.09);
   if(hn<.1){const q=hash(x*3+nx+7,z*5+nz+1),mx=(ax+bx)/2+nx*.03,mz=(az+bz)/2+nz*.03,tx=(bx-ax)/2,tz=(bz-az)/2;
    const pl=(w,y0,y1,c,o=0)=>S.quad([[mx-tx*w+nx*o,y0,mz-tz*w+nz*o],[mx+tx*w+nx*o,y0,mz+tz*w+nz*o],[mx+tx*w+nx*o,y1,mz+tz*w+nz*o],[mx-tx*w+nx*o,y1,mz-tz*w+nz*o]],n,[[0,0],[1,0],[1,1],[0,1]],c);
    const sc=SH[Math.floor(q*97)%SH.length];
    if(q<.3)pl(.82,0,2.5,sc);else if(q<.5)pl(.5,1.4,2.7,sc);
    if(q<.18||(q>.9)){const ac=AW[Math.floor(q*61)%3],y=2.95,d=1.05;A.quad([[ax+nx*d,y-.45,az+nz*d],[bx+nx*d,y-.45,bz+nz*d],[bx,y,bz],[ax,y,az]],[nx*.4,.9,nz*.4],[[0,0],[1,0],[1,1],[0,1]],ac);A.quad([[ax+nx*d,y-.7,az+nz*d],[bx+nx*d,y-.7,bz+nz*d],[bx+nx*d,y-.45,bz+nz*d],[ax+nx*d,y-.45,az+nz*d]],n,[[0,0],[1,0],[1,1],[0,1]],ac)}
    if(h>5.2&&q>.35)pl(.42,3.4,4.5,sc)}
  }
  (k===1?R:C).quad([[X,h,Z+2],[X+2,h,Z+2],[X+2,h,Z],[X,h,Z]],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],white);
 }
 const sm=(G,t,cast=true,o={})=>{const m=G.mesh(Object.assign(mat(t),o));m.castShadow=cast;m.receiveShadow=true;m.matrixAutoUpdate=false;scene.add(m);return m};
 sm(W,T.wall);sm(F,T.floor,false);sm(C,T.crate);sm(S,T.shut,false);sm(R,T.roof);sm(A,T.awn,true,{side:THREE.DoubleSide});
 // huruf site di lantai
 for(const s of'AB'){const t=tex(256,256,(g)=>{g.strokeStyle=g.fillStyle='#d8321fdd';g.lineWidth=16;g.beginPath();g.arc(128,128,108,0,7);g.stroke();g.font='800 170px "Saira Semi Condensed",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s,128,138)},false);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(5,5),new THREE.MeshLambertMaterial({map:t,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));const p=cc(SITE[s].plant[0]);m.rotation.x=-Math.PI/2;m.position.set(p.x,.02,p.z);m.receiveShadow=true;scene.add(m)}
 // papan petunjuk & nama warung
 const sign=(txt,x,y,z,ry,w,bg,fg)=>{const t=tex(512,128,(g)=>{g.fillStyle=bg;g.fillRect(0,0,512,128);g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(8,8,496,112);g.fillStyle=fg;g.font='800 74px "Saira Semi Condensed",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,256,70,470)},false);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshLambertMaterial({map:t}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m)};
 const PI=Math.PI;
 sign('WARUNG BU TINI',40,3.4,64-.05,PI,5,'#d9412f','#fff4e2');sign('← SITE A',34,3.3,54.06,0,3.4,'#fff4e2','#a5341f');sign('SITE B →',46,3.3,54.06,0,3.4,'#fff4e2','#a5341f');
 sign('PASAR LAMA',40,3.7,4.06,0,6,'#1f6f74','#fff4e2');sign('SITE A',10,3.6,6.06,0,4,'#fff4e2','#a5341f');sign('SITE B',66,3.6,6.06,0,4,'#fff4e2','#a5341f');sign('ES CENDOL',47.94,3.4,38,-PI/2,3.6,'#e6a52c','#4a1c12');sign('BENGKEL MOTOR',32.06,3.4,38,PI/2,3.8,'#1f6f74','#fff4e2');
 // umbul-umbul melintang gang
 const fl=new Geo,cols=['#e23a2a','#fff6ea','#2f9a9d','#f0b030'].map(col);
 const bunt=(x0,z0,x1,z1,y)=>{const n=14;for(let i=0;i<n;i++){const f=t=>[x0+(x1-x0)*t,y-Math.sin(t*PI)*.7,z0+(z1-z0)*t],a=f(i/n),b=f((i+.8)/n),m=[(a[0]+b[0])/2,(a[1]+b[1])/2-.5,(a[2]+b[2])/2];fl.quad([a,m,m,b],[0,.6,.8],[[0,0],[0,0],[0,0],[0,0]],cols[i%4])}};
 bunt(36,20,44,20,4.3);bunt(36,44,44,44,4.3);bunt(36,50,44,48,4.4);bunt(6,32,14,34,4.3);bunt(66,32,74,30,4.3);bunt(32,30,48,34,4.4);bunt(30,8,50,10,4.4);bunt(4,14,26,16,4.4);bunt(56,16,76,14,4.4);bunt(28,58,52,60,4.4);
 const fm=fl.mesh(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));scene.add(fm);
 // langit
 const sky=new THREE.Mesh(new THREE.SphereGeometry(180,32,16),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,map:tex(1024,512,(g,w,h)=>{
  const q=g.createLinearGradient(0,0,0,h*.55);q.addColorStop(0,'#2f7f95');q.addColorStop(.5,'#8cc0b6');q.addColorStop(.8,'#f6cf97');q.addColorStop(1,'#f7a765');g.fillStyle=q;g.fillRect(0,0,w,h);
  const s=g.createRadialGradient(300,190,4,300,190,150);s.addColorStop(0,'#fffbe8');s.addColorStop(.12,'#fff0c0');s.addColorStop(.2,'#ffe0a066');s.addColorStop(1,'#ffd08000');g.fillStyle=s;g.fillRect(0,0,w,h);
  for(let i=0;i<20;i++){const x=Math.random()*w,y=120+Math.random()*90;for(let k=0;k<7;k++){g.fillStyle='rgba(255,240,220,.10)';g.beginPath();g.ellipse(x+k*14-40,y+Math.sin(k)*4,30,7,0,0,7);g.fill()}}
  g.fillStyle='#c98463';g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=8)g.lineTo(x,236-Math.abs(Math.sin(x*PI/w*3))*26-Math.sin(x*PI/w*8)*5);g.lineTo(w,h);g.fill();
  for(let i=0;i<26;i++){const x=i*40+Math.random()*20,y=212+Math.random()*14;g.strokeStyle=g.fillStyle='#7a4536';g.lineWidth=2;g.beginPath();g.moveTo(x,262);g.quadraticCurveTo(x+4,235,x+2,y);g.stroke();for(let k=0;k<7;k++){g.beginPath();const a=k/6*PI;g.moveTo(x+2,y);g.quadraticCurveTo(x+2+Math.cos(a)*9,y-Math.sin(a)*9-3,x+2+Math.cos(a)*15,y-Math.sin(a)*7+6);g.stroke()}}
 },true)}));sky.position.set(40,-4,34);scene.add(sky);
 scene.fog=new THREE.Fog('#f2c596',45,150);
 scene.add(new THREE.HemisphereLight('#cfe6ea','#c98e63',.72));
 const sun=new THREE.DirectionalLight('#ffdca6',.78);sun.position.set(6,46,62);sun.target.position.set(40,0,34);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const c=sun.shadow.camera;c.left=-52;c.right=52;c.top=46;c.bottom=-46;c.near=1;c.far=130;sun.shadow.bias=-.0008;sun.shadow.normalBias=.05;scene.add(sun,sun.target);
}
// Model senjata dari daftar bagian; skala cm -> m
const gunGeo={},gunMat=new THREE.MeshLambertMaterial({vertexColors:true});
function partGeo(list){const pos=[],nor=[],colr=[];for(const[x,y,w,h,c,d,r=0,ox=0]of list){const b=new THREE.BoxGeometry(d,h,w).toNonIndexed();if(r)b.rotateX(r);b.translate(ox,y+h/2,-(x+w/2));const k=new THREE.Color(c),P=b.attributes.position,N=b.attributes.normal;for(let i=0;i<P.count;i++){pos.push(P.getX(i)/100,P.getY(i)/100,P.getZ(i)/100);nor.push(N.getX(i),N.getY(i),N.getZ(i));colr.push(k.r,k.g,k.b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));return g}
function gunMesh(id){return new THREE.Mesh(gunGeo[id]||(gunGeo[id]=partGeo(GUNS[id].p)),gunMat)}
function gunIcon(cv,id,flat){const P=GUNS[id].p;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const[x,y,w,h]of P){a=Math.min(a,x);b=Math.max(b,x+w);c=Math.min(c,y-2);d=Math.max(d,y+h+1)}const s=2.2;cv.width=(b-a)*s+6;cv.height=(d-c)*s+6;const g=cv.getContext('2d');
 for(const[x,y,w,h,co,,r=0]of P){g.save();g.translate((x+w/2-a)*s+3,(d-y-h/2)*s+3);g.rotate(-r);g.fillStyle=flat||co;g.fillRect(-w*s/2,-h*s/2,w*s,h*s);if(!flat){g.fillStyle='#ffffff30';g.fillRect(-w*s/2,-h*s/2,w*s,Math.min(3,h*s/3))}g.restore()}}
