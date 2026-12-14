import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Sky} from 'three/addons/objects/Sky.js';
import './style.css';
import {MOMENTS} from './moments.js';
import {makeRig} from './rig.js';
import {store} from './store.js';
{
const $=s=>document.querySelector(s);
const say=t=>{$('#loadMsg').textContent=t};
const tick=()=>new Promise(r=>setTimeout(r,0));


/* ---------- Grunddaten (ESTIMATED wo nicht belegt) ---------- */
const PI=Math.PI,TAU=2*PI,NS=4096,SE=4,AX=41.5,BZ=60,TARGET=53978;
const STANDS={
  W:{name:'Batı · West',lab:'BATI',t0:.75*PI,t1:1.25*PI},
  N:{name:'Kuzey · Nord',lab:'KUZEY',t0:1.25*PI,t1:1.75*PI},
  E:{name:'Doğu · Ost',lab:'DOĞU',t0:1.75*PI,t1:2.25*PI},
  S:{name:'Güney · Süd',lab:'GÜNEY',t0:.25*PI,t1:.75*PI}};
const TIERS=[
  {key:'L',name:'Unterrang',d0:0,h0:1.2,tread:.8,rise:.41,rows:{W:37,N:37,E:37,S:37}},
  {key:'M',name:'Mittelrang',d0:31.2,h0:17.6,tread:.85,rise:.5,rows:{W:8,N:8,E:8,S:8}},
  {key:'U',name:'Oberrang',d0:36.5,h0:25.5,tread:.75,rise:.57,rows:{W:27,N:25,E:27,S:25}}];
const R=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
const BL={
  L:{W:['123','124','125','125V','100','101','101V','102','103'],N:R(104,109),E:R(110,116),S:R(117,122)},
  M:{W:['223','224','225','200','201','202','203'],N:R(204,209),E:R(210,216),S:R(217,222)},
  U:{W:['427','428','429','400','401','402','403'],N:R(404,411),E:R(412,418),S:R(419,426)}};
const cat=id=>{
  if(id==='200')return 'Protokoll';
  if(id==='213')return 'VIP Premium';
  if(id==='212'||id==='214')return 'VIP Delux';
  if(id==='211'||id==='215')return 'VIP Lux';
  if(/^(20[0-3]|22[3-5]|210|216)$/.test(id))return 'VIP';
  const n=parseInt(id);
  if(n>=418&&n<=421)return 'Gästeblock';
  if(n>=422&&n<=426)return 'Kategorie 8';
  if(id.endsWith('V'))return 'V-Block';
  return 'Standard'};

/* ---------- Grundkurve: Superellipse 83 × 120 m (Spielebene) ---------- */
const P=new Float32Array(NS*2),Nr=new Float32Array(NS*2);
const sp=c=>Math.sign(c)*Math.pow(Math.abs(c),2/SE);
for(let i=0;i<NS;i++){const t=i/NS*TAU;P[2*i]=AX*sp(Math.cos(t));P[2*i+1]=BZ*sp(Math.sin(t))}
for(let i=0;i<NS;i++){const a=(i+NS-1)%NS,b=(i+1)%NS;let tx=P[2*b]-P[2*a],tz=P[2*b+1]-P[2*a+1];const l=Math.hypot(tx,tz)||1;Nr[2*i]=tz/l;Nr[2*i+1]=-tx/l}
const md=i=>((i%NS)+NS)%NS;
const pt=(i,d)=>{const j=md(i);return[P[2*j]+Nr[2*j]*d,P[2*j+1]+Nr[2*j+1]*d]};
const nf=fi=>{const i=Math.floor(fi),f=fi-i,a=md(i),b=md(i+1);let x=Nr[2*a]*(1-f)+Nr[2*b]*f,z=Nr[2*a+1]*(1-f)+Nr[2*b+1]*f;const l=Math.hypot(x,z)||1;return[x/l,z/l]};
const ptf=(fi,d)=>{const i=Math.floor(fi),f=fi-i,[ax,az]=pt(i,d),[bx,bz]=pt(i+1,d);return[ax+(bx-ax)*f,az+(bz-az)*f]};
const tIdx=t=>t/TAU*NS;

/* ---------- Blöcke verteilen ---------- */
/* Gästeblöcke schmaler, damit sie zusammen ca. 2.650 Plätze haben (Wikipedia) */
const AWAY={'418':.8,'419':.8,'420':.8,'421':.8};
const blocks=[],aisles=[];
for(const tier of TIERS)for(const sk of ['W','N','E','S']){
  const st=STANDS[sk],ids=BL[tier.key][sk],i0=Math.round(tIdx(st.t0)),i1=Math.round(tIdx(st.t1));
  const dm=tier.d0+tier.tread*10,cum=[0];
  for(let i=i0;i<i1;i++){const[a,b]=pt(i,dm),[c,d]=pt(i+1,dm);cum.push(cum[cum.length-1]+Math.hypot(c-a,d-b))}
  const at=s=>{let lo=0,hi=cum.length-1;while(hi-lo>1){const m=(lo+hi)>>1;cum[m]<s?lo=m:hi=m}return i0+lo+(s-cum[lo])/((cum[hi]-cum[lo])||1)};
  const G=1.4,ws=ids.map(id=>id.endsWith('V')?.5:AWAY[id]||1),W=ws.reduce((a,b)=>a+b,0),use=cum[cum.length-1]-G*ids.length;
  let s=G/2;
  ids.forEach((id,j)=>{const len=use*ws[j]/W;blocks.push({id,tier,stand:sk,a:at(s),b:at(s+len),rows:[],cat:cat(id)});s+=len+G;aisles.push({tier,fi:at(Math.min(s-G/2,cum[cum.length-1]))})});
}
const byId=Object.fromEntries(blocks.map(b=>[b.id,b]));

/* ---------- Szene ---------- */
const canvas=$('#c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new THREE.Scene();
const DAY={bg:0xc9d6e2,fog:0xc9d6e2},NIGHT={bg:0x0a0c18,fog:0x0a0c18};
scene.background=new THREE.Color(DAY.bg);scene.fog=new THREE.Fog(DAY.fog,700,3200);
const camera=new THREE.PerspectiveCamera(50,1,.5,6000);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.maxPolarAngle=1.52;controls.minDistance=15;controls.maxDistance=1300;controls.target.set(0,12,0);
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
const hemi=new THREE.HemisphereLight(0xffffff,0x5a5048,1.3);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffefd6,3.0);sun.position.set(-170,150,120);scene.add(sun);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.5;
{const c=sun.shadow.camera;c.left=-150;c.right=150;c.top=150;c.bottom=-150;c.near=40;c.far=650}
const flood=new THREE.SpotLight(0xfff4e0,0,0,.72,.35,0);flood.position.set(0,150,0);flood.target.position.set(0,0,0);scene.add(flood,flood.target);
/* Himmel: Sonne (Sky-Shader), Wolken, Sterne, Mond */
const sky=new Sky();sky.scale.setScalar(4000);scene.add(sky);const SU=sky.material.uniforms;SU.turbidity.value=4.5;SU.rayleigh.value=1.2;SU.mieCoefficient.value=.004;SU.mieDirectionalG.value=.82;
const sunDir=new THREE.Vector3(),moonDir=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(52),THREE.MathUtils.degToRad(120));
function placeSun(elev,az){sunDir.setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-elev),THREE.MathUtils.degToRad(az));SU.sunPosition.value.copy(sunDir);sun.position.copy(sunDir).multiplyScalar(260)}
placeSun(34,235);scene.background=null;
const stars=(()=>{const n=3000,p=new Float32Array(n*3);for(let i=0;i<n;i++){const th=Math.random()*TAU,ph=Math.acos(1-Math.random()*.97),r=3500;p.set([Math.sin(ph)*Math.cos(th)*r,Math.cos(ph)*r,Math.sin(ph)*Math.sin(th)*r],i*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  return new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:1.7,sizeAttenuation:false,fog:false,transparent:true,opacity:.9,depthWrite:false}))})();
stars.visible=false;scene.add(stars);
const moon=new THREE.Group();{const mt=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
    let g=x.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'rgba(255,250,235,1)');g.addColorStop(.36,'rgba(245,240,225,1)');g.addColorStop(.4,'rgba(200,210,255,.25)');g.addColorStop(1,'rgba(160,180,255,0)');x.fillStyle=g;x.fillRect(0,0,256,256);
    x.fillStyle='rgba(170,165,150,.35)';for(const[a,b,r]of [[110,105,14],[150,140,10],[120,150,8],[140,100,6],[100,135,7]]){x.beginPath();x.arc(a,b,r,0,TAU);x.fill()}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:mt,fog:false,depthWrite:false}));sp.scale.set(420,420,1);sp.position.copy(moonDir).multiplyScalar(3300);moon.add(sp)}
moon.visible=false;scene.add(moon);
const clouds=new THREE.Group();{const ct=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
    for(let i=0;i<14;i++){const cx=30+Math.random()*68,cy=45+Math.random()*38,r=18+Math.random()*24,g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
  window.cloudMat=new THREE.SpriteMaterial({map:ct,fog:false,depthWrite:false,transparent:true,opacity:.85});
  for(let i=0;i<22;i++){const s=new THREE.Sprite(cloudMat),a=Math.random()*TAU,r=900+Math.random()*1700;s.position.set(Math.cos(a)*r,420+Math.random()*380,Math.sin(a)*r);const w=400+Math.random()*500;s.scale.set(w,w*.45,1);clouds.add(s)}}
scene.add(clouds);

const col=h=>new THREE.Color(h);
const tex=(w,h,draw,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping}return t};

const noiseTex=(base,amp,rep,size=256)=>{const t=tex(size,size,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);const im=x.getImageData(0,0,w,h),d=im.data;
  for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*amp;d[i]+=n;d[i+1]+=n;d[i+2]+=n}x.putImageData(im,0,0)},true);t.repeat.set(...rep);return t};
/* Ring-Streifen-Bauer */
const geo=()=>({p:[],c:[],i:[],uv:[]});
function strip(g,d1,y1,d2,y2,c,step=4,urep=1){
  const segs=NS/step,base=g.p.length/3;
  for(let k=0;k<=segs;k++){const i=k*step,[x1,z1]=pt(i,d1),[x2,z2]=pt(i,d2);
    g.p.push(x1,y1,z1,x2,y2,z2);g.c.push(c.r,c.g,c.b,c.r,c.g,c.b);g.uv.push(k/segs*urep,0,k/segs*urep,1);
    if(k<segs){const a=base+2*k;g.i.push(a,a+1,a+2,a+1,a+3,a+2)}}}
function mesh(g,mat){const b=new THREE.BufferGeometry();
  b.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));b.setAttribute('color',new THREE.Float32BufferAttribute(g.c,3));
  b.setAttribute('uv',new THREE.Float32BufferAttribute(g.uv,2));b.setIndex(g.i);b.computeVertexNormals();return new THREE.Mesh(b,mat)}

const concrete=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:noiseTex('#e6e3de',38,[900,1])});
const groups={L:new THREE.Group(),M:new THREE.Group(),U:new THREE.Group(),roof:new THREE.Group(),fac:new THREE.Group()};
Object.values(groups).forEach(g=>scene.add(g));

/* Boden, Spielfeld, Werbebanden */
say('Baue Spielfeld …');await tick();
{
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400),(window.groundMat=new THREE.MeshLambertMaterial({color:0x7b7d7a})));
  ground.rotation.x=-PI/2;ground.position.y=-78;scene.add(ground);
  const g=geo();strip(g,58,.04,80,.04,col(0xbdb8ae));strip(g,-0.6,.02,0,.02,col(0x2d6331));scene.add(mesh(g,concrete));
  const sh=new THREE.Shape();for(let i=0;i<NS;i+=8){const[x,z]=pt(i,0);i?sh.lineTo(x,-z):sh.moveTo(x,-z)}
  const surround=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshLambertMaterial({color:0x2f6b34}));
  surround.rotation.x=-PI/2;surround.position.y=.02;surround.receiveShadow=true;scene.add(surround);
  const pitchTex=tex(1360,2100,(x,w,h)=>{
    for(let i=0;i<14;i++)for(let j=0;j<8;j++){x.fillStyle=(i+j)%2?'#3e8b3f':'#4b9d4c';x.fillRect(j*w/8,i*h/14,w/8+1,h/14+1)}
    const im=x.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*26+(Math.sin(i*.0007)*6);d[i]+=n*.6;d[i+1]+=n;d[i+2]+=n*.5}x.putImageData(im,0,0);
    x.scale(2,2);w/=2;h/=2;
    x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=2.4;
    x.strokeRect(2,2,w-4,h-4);x.beginPath();x.moveTo(0,h/2);x.lineTo(w,h/2);x.stroke();
    x.beginPath();x.arc(w/2,h/2,91.5,0,TAU);x.stroke();
    for(const s of [1,-1]){const y0=s>0?2:h-2;
      x.strokeRect(w/2-201.6,s>0?y0:y0-165,403.2,165);x.strokeRect(w/2-91.6,s>0?y0:y0-55,183.2,55);
      x.beginPath();x.arc(w/2,s>0?y0+110:y0-110,91.5,s>0?.2*PI+.0:1.2*PI,s>0?.8*PI:1.8*PI);x.stroke()}
  });
  const pitch=new THREE.Mesh(new THREE.PlaneGeometry(68,105),new THREE.MeshStandardMaterial({map:pitchTex,roughness:.92}));pitch.receiveShadow=true;
  pitch.rotation.x=-PI/2;pitch.position.y=.05;scene.add(pitch);
  const white=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.35});
  /* Tore nach FIFA-Maß: 7,32 × 2,44 m, Pfosten 12 cm, Torlinie bei z = ±52,5 m; Netz mit Bügeln wie auf den Stadionfotos */
  const netTex=tex(64,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=2;x.beginPath();for(let i=0;i<=64;i+=16){x.moveTo(i,0);x.lineTo(i,64);x.moveTo(0,i);x.lineTo(64,i)}x.stroke()},true);
  const netMat=new THREE.MeshBasicMaterial({map:netTex,transparent:true,alphaTest:.3,side:THREE.DoubleSide,depthWrite:false,opacity:.85});
  const bar=(g,a,b,r=.06)=>{const d=b.clone().sub(a),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),12),white);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());m.castShadow=true;g.add(m)};
  const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
  const netPlane=(g,pts,rx,ry)=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts.flatMap(p=>[p.x,p.y,p.z]),3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,rx,0,rx,ry,0,ry],2));geo.setIndex([0,1,2,0,2,3]);g.add(new THREE.Mesh(geo,netMat))};
  for(const s of [1,-1]){const g=new THREE.Group(),hw=3.66+.06,H=2.44+.06,D=2.0,T=1.0;
    bar(g,V3(-hw,0,0),V3(-hw,H,0));bar(g,V3(hw,0,0),V3(hw,H,0));bar(g,V3(-hw-.06,H,0),V3(hw+.06,H,0));
    for(const x of [-hw,hw]){bar(g,V3(x,H,0),V3(x,H,T),.03);bar(g,V3(x,H,T),V3(x,0,D),.03);bar(g,V3(x,0,0),V3(x,0,D),.025)}
    bar(g,V3(-hw,0,D),V3(hw,0,D),.025);bar(g,V3(-hw,H,T),V3(hw,H,T),.025);
    netPlane(g,[V3(-hw,H,0),V3(hw,H,0),V3(hw,H,T),V3(-hw,H,T)],30,4);
    netPlane(g,[V3(-hw,0,D),V3(hw,0,D),V3(hw,H,T),V3(-hw,H,T)],30,11);
    for(const x of [-hw,hw])netPlane(g,[V3(x,0,0),V3(x,0,D),V3(x,H,T),V3(x,H,0)],8,10);
    g.position.z=s*52.5;if(s<0)g.rotation.y=PI;scene.add(g);
    /* Strafraum-Flaggen an den Ecken */
    for(const x of [-34,34]){const fp=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.5,6),white);fp.position.set(x,.75,s*52.5);scene.add(fp);
      const fl=new THREE.Mesh(new THREE.PlaneGeometry(.45,.32),new THREE.MeshStandardMaterial({color:0xfdb912,side:THREE.DoubleSide}));fl.position.set(x+(x>0?-.23:.23),1.34,s*52.5);scene.add(fl)}}
  const ads=tex(1024,64,(x,w,h)=>{x.fillStyle='#a90432';x.fillRect(0,0,w,h);x.fillStyle='#fdb912';x.font='700 40px "Barlow Condensed",Arial,sans-serif';x.textBaseline='middle';x.fillText('GALATASARAY  ·  RAMS PARK  ·  CİMBOM  ·',16,h/2+2)},true);
  const ag=geo();strip(ag,-3.2,0,-3.2,1,col(0xffffff),4,26);
  scene.add(mesh(ag,new THREE.MeshBasicMaterial({map:ads,side:THREE.DoubleSide,vertexColors:true})));window.adsTex=ads;
  {const bk=geo();strip(bk,-3.12,0,-3.12,1,col(0x1a1a1c),4,1);scene.add(mesh(bk,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})))}
}

/* Ränge (Beton) */
say('Baue Ränge …');await tick();
const tierGeo={};
for(const t of TIERS){
  const g=geo(),n=Math.max(...Object.values(t.rows)),tr=col(0x9d9a94),rs=col(0x7f7c77),dk=col(0x5d5a56);
  const dE=t.d0+n*t.tread,hL=t.h0+(n-1)*t.rise;
  for(let r=0;r<n;r++){const d=t.d0+r*t.tread,y=t.h0+r*t.rise;strip(g,d,y,d+t.tread,y,tr);if(r<n-1)strip(g,d+t.tread,y,d+t.tread,y+t.rise,rs)}
  if(t.key==='L'){
    const hz=tex(256,32,(x,w,h)=>{x.fillStyle='#f2c418';x.fillRect(0,0,w,h);x.fillStyle='#111';for(let i=-2;i<12;i++){x.beginPath();x.moveTo(i*24,h);x.lineTo(i*24+12,0);x.lineTo(i*24+24,0);x.lineTo(i*24+12,h);x.fill()}},true);
    const fw=geo();strip(fw,t.d0,0,t.d0,t.h0,col(0xffffff),4,180);
    groups.L.add(mesh(fw,new THREE.MeshLambertMaterial({map:hz,vertexColors:true,side:THREE.DoubleSide})));
    strip(g,dE,hL,31.2,hL,tr);
  }
  if(t.key==='M'){strip(g,t.d0,15.96,t.d0,t.h0,dk);strip(g,t.d0,15.96,dE,hL-.6,dk);strip(g,dE,hL,38.4,hL,tr)}
  if(t.key==='U'){strip(g,t.d0,t.h0-1.8,t.d0,t.h0,dk);strip(g,t.d0,t.h0-1.8,dE,hL-1.2,dk);strip(g,dE,hL-1.2,dE,hL+1.4,dk)}
  tierGeo[t.key]={dE,hL};
  groups[t.key].add(mesh(g,concrete));
}
/* Logenband + LED */
{
  /* 221 Logen (Wikipedia) mit unterschiedlicher Breite (6–27 Personen), Glasfront, Licht innen */
  const lodgeCv=document.createElement('canvas');lodgeCv.width=4096;lodgeCv.height=64;
  {const x=lodgeCv.getContext('2d'),W=[];let sum=0;for(let i=0;i<221;i++){const w=.6+((i*7919)%97)/97;W.push(w);sum+=w}
   x.fillStyle='#14181c';x.fillRect(0,0,4096,64);let px=0;
   W.forEach((w,i)=>{const pw=w/sum*4096,l=['#f3d9a8','#e8c58c','#fbe7c2','#9aa7b3','#d9b27a'][(i*5)%5];x.fillStyle=l;x.fillRect(px+2,8,pw-4,48);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(px+2,40,pw-4,16);x.fillStyle='#2a2f35';x.fillRect(px,0,2,64);px+=pw})}
  window.lodgeTex=new THREE.CanvasTexture(lodgeCv);lodgeTex.colorSpace=THREE.SRGBColorSpace;
  const lodge=geo();strip(lodge,38.4,21.1,38.4,25.1,col(0xffffff));
  window.lodgeMat=new THREE.MeshStandardMaterial({map:lodgeTex,emissiveMap:lodgeTex,emissive:0xffffff,emissiveIntensity:.18,roughness:.08,metalness:.35,vertexColors:true,side:THREE.DoubleSide});
  groups.M.add(mesh(lodge,lodgeMat));
  window.ledCv=document.createElement('canvas');ledCv.width=1024;ledCv.height=48;
  window.ledTex=new THREE.CanvasTexture(ledCv);ledTex.colorSpace=THREE.SRGBColorSpace;ledTex.wrapS=THREE.RepeatWrapping;
  window.ledMat=new THREE.MeshBasicMaterial({map:ledTex,color:0xdddddd,side:THREE.DoubleSide,vertexColors:true});
  const led=geo();strip(led,38.2,25.1,38.2,26.1,col(0xffffff),4,36);groups.M.add(mesh(led,ledMat));
  const led2=geo();strip(led2,36.42,23.75,36.42,24.75,col(0xffffff),4,36);groups.U.add(mesh(led2,ledMat));
}

/* ---------- Sitze ---------- */
say('Setze Sitze …');await tick();
/* Mundlöcher (Lage geschätzt): Unterrang Reihen 13–18, Oberrang Reihen 10–13, je Block mittig */
const VOM={L:[12,17],U:[9,12]};
const hasVom=bl=>bl.tier.key!=='M'&&!bl.id.endsWith('V');
function rowPoly(a,b,d){
  const fis=[a];for(let i=Math.floor(a)+1;i<b;i++)fis.push(i);fis.push(b);
  const xs=[],zs=[],cum=[0];
  fis.forEach((fi,k)=>{const[x,z]=ptf(fi,d);xs.push(x);zs.push(z);if(k)cum.push(cum[k-1]+Math.hypot(x-xs[k-1],z-zs[k-1]))});
  return{fis,xs,zs,cum,L:cum[cum.length-1]}}
const rowsAll=[];
for(const bl of blocks){const t=bl.tier,nr=t.rows[bl.stand];
  for(let r=0;r<nr;r++){const d=t.d0+r*t.tread+t.tread*.5,y=t.h0+r*t.rise,poly=rowPoly(bl.a,bl.b,d);
    const f=(t.key==='M'&&(bl.stand==='W'||bl.stand==='E'))?1.25:1;
    const vg=hasVom(bl)&&r>=VOM[t.key][0]&&r<=VOM[t.key][1]?3.4:0;rowsAll.push({bl,r,y,poly,f,vg})}}
const sumL=rowsAll.reduce((s,o)=>s+(o.poly.L-o.vg)/o.f,0);
const SW=Math.min(.8,Math.max(.5,sumL/TARGET));

/* Schriftzug-Maske: Unterrang Doğu, gegenüber Spielertunnel und Bänken (laut Efe) */
const mask=document.createElement('canvas');mask.width=2400;mask.height=300;
{const x=mask.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,2400,300);x.fillStyle='#fff';x.font='900 250px "Arial Black",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('GALATASARAY',1200,160,2300)}
const md2=mask.getContext('2d').getImageData(0,0,2400,300).data;
const nI0=tIdx(STANDS.E.t0),nI1=tIdx(STANDS.E.t1);
const RED=col(0xb3122e),YEL=col(0xf2b51c),tmpC=new THREE.Color();

const seatGeo=mergeGeometries([
  new THREE.BoxGeometry(.44,.07,.38).translate(0,.42,.03),
  new THREE.BoxGeometry(.44,.44,.06).translate(0,.62,-.17)]);
const seatMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.38,metalness:0});
const S={};for(const t of TIERS)S[t.key]={pos:[],yaw:[],ref:[],mesh:null};
const lookup=new Map();
for(const o of rowsAll){
  const{bl,r,y,poly,f,vg}=o,LU=poly.L-vg,n=Math.round(LU/(SW*f));bl.rows[r]=n;if(!n)continue;
  const sp=LU/n;let j=0;
  for(let k=0;k<n;k++){const s0=(k+.5)*sp,s=s0<LU/2?s0:s0+vg;while(j<poly.cum.length-2&&poly.cum[j+1]<s)j++;
    const u=(s-poly.cum[j])/((poly.cum[j+1]-poly.cum[j])||1);
    const x=poly.xs[j]+(poly.xs[j+1]-poly.xs[j])*u,z=poly.zs[j]+(poly.zs[j+1]-poly.zs[j])*u,fi=poly.fis[j]+(poly.fis[j+1]-poly.fis[j])*u;
    const[nx,nz]=nf(fi),T=S[bl.tier.key],idx=T.yaw.length;
    T.pos.push(x,y,z);T.yaw.push(Math.atan2(-nx,-nz));T.ref.push([bl,r+1,k+1,nx,nz]);
    lookup.set(bl.id+'|'+(r+1)+'|'+(k+1),[bl.tier.key,idx]);
    let c=RED;
    if(bl.tier.key==='L'&&bl.stand==='E'&&r>=4&&r<=33){const uu=(fi-nI0)/(nI1-nI0),vv=(r-4)/29;
      const px=Math.floor(uu*2399),py=Math.floor((1-vv)*299);if(md2[(py*2400+px)*4]>128)c=YEL}
    T.ref[idx].c=c}}
let total=0;const dummy=new THREE.Object3D();
for(const t of TIERS){const T=S[t.key],n=T.yaw.length;total+=n;
  const m=new THREE.InstancedMesh(seatGeo,seatMat,n);
  for(let i=0;i<n;i++){dummy.position.set(T.pos[3*i],T.pos[3*i+1],T.pos[3*i+2]);dummy.rotation.set(0,T.yaw[i],0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
    const v=.94+((i*7919)%13)/100;tmpC.copy(T.ref[i].c).multiplyScalar(v);m.setColorAt(i,tmpC)}
  m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;T.mesh=m;groups[t.key].add(m)}
$('#stat').textContent=`${total.toLocaleString('de-DE')} Sitze im Modell · Sitzbreite ${SW.toFixed(2).replace('.',',')} m (kalibriert) · Maße teils geschätzt`;

/* ---------- Treppen, Mundlöcher, Tunnel, Bänke ---------- */
say('Baue Treppen und Mundlöcher …');await tick();
{
  const stepMat=new THREE.MeshLambertMaterial({color:0xc4c0b9}),darkMat=new THREE.MeshLambertMaterial({color:0x141214}),wallMat=new THREE.MeshLambertMaterial({color:0xa9a59e});
  const place=(im,k,x,y,z,yw,sx=1,sy=1,sz=1)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,yw,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();im.setMatrixAt(k,dummy.matrix)};
  for(const t of TIERS){
    const n=Math.max(...Object.values(t.rows)),list=aisles.filter(a=>a.tier===t);
    const st=new THREE.InstancedMesh(new THREE.BoxGeometry(1.1,t.rise/2,t.tread/2),stepMat,list.length*n);let k=0;
    for(const a of list){const[nx,nz]=nf(a.fi),yw=Math.atan2(-nx,-nz);
      for(let r=0;r<n;r++){const[x,z]=ptf(a.fi,t.d0+r*t.tread+t.tread*.75);place(st,k++,x,t.h0+r*t.rise+t.rise/4,z,yw)}}
    groups[t.key].add(st);
    if(!VOM[t.key])continue;
    const[r0,r1]=VOM[t.key],vb=blocks.filter(b=>b.tier===t&&hasVom(b));
    const dk=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),darkMat,vb.length),wl=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),wallMat,vb.length*3);let w=0;
    const dA=t.d0+r0*t.tread,dB=t.d0+(r1+1)*t.tread,yA=t.h0+r0*t.rise-1.8,yB=t.h0+r1*t.rise+.05,dm=(dA+dB)/2,len=dB-dA;
    vb.forEach((b,i)=>{const fi=(b.a+b.b)/2,[nx,nz]=nf(fi),yw=Math.atan2(-nx,-nz),[x,z]=ptf(fi,dm),tx=-nz,tz=nx;
      place(dk,i,x,(yA+yB)/2,z,yw,3.2,yB-yA,len);
      for(const sgn of [-1,1])place(wl,w++,x+tx*1.7*sgn,(yA+yB+1)/2,z+tz*1.7*sgn,yw,.2,yB-yA+1,len);
      const[fx,fz]=ptf(fi,dA+.1);place(wl,w++,fx,yB+.5,fz,yw,3.6,1,.15)});
    dummy.scale.set(1,1,1);groups[t.key].add(dk,wl);
  }
  /* Spielertunnel und Trainerbänke an der Batı-Seite (Lage laut Efe gegenüber dem Schriftzug, Maße geschätzt) */
  const red=new THREE.MeshLambertMaterial({color:0xa90432}),wht=new THREE.MeshLambertMaterial({color:0xf2efea}),glass=new THREE.MeshLambertMaterial({color:0xdfe8ee,transparent:true,opacity:.45,depthWrite:false});
  const blk=new THREE.MeshLambertMaterial({color:0x1a1a1c}),yel=new THREE.MeshLambertMaterial({color:0xe9a81a});
  const box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);groups.L.add(o);return o};
  box(5,3,4.6,red,-39.4,1.5,0);box(5.1,.25,4.7,wht,-39.4,3.1,0);
  {const mouth=new THREE.Mesh(new THREE.PlaneGeometry(3.6,2.4),darkMat);mouth.position.set(-36.86,1.3,0);mouth.rotation.y=PI/2;groups.L.add(mouth);
   const inn=new THREE.MeshLambertMaterial({color:0x2a2a2e,side:THREE.DoubleSide}),lit=new THREE.MeshBasicMaterial({color:0xfff3d6});
   for(const sz of [-1,1]){const w=new THREE.Mesh(new THREE.PlaneGeometry(5,2.6),inn);w.position.set(-39.4,1.3,sz*1.85);groups.L.add(w)}
   const ce=new THREE.Mesh(new THREE.PlaneGeometry(5,3.7),inn);ce.rotation.x=PI/2;ce.position.set(-39.4,2.6,0);groups.L.add(ce);
   for(let k=0;k<3;k++){const l=new THREE.Mesh(new THREE.PlaneGeometry(.9,.25),lit);l.rotation.x=PI/2;l.position.set(-41+k*1.6,2.58,0);groups.L.add(l)}}
  for(const s of [1,-1]){const z=s*10.5;
    box(2.2,.35,7,wht,-37.6,.18,z);box(.15,1.9,7,red,-38.65,1.1,z);box(2.4,.08,7.2,glass,-37.5,2.05,z);
    for(const e of [-1,1])box(2.2,1.9,.08,glass,-37.6,1.1,z+e*3.5);
    box(.6,.5,6.6,blk,-38.1,.6,z);box(.14,.7,6.6,blk,-38.42,1.1,z);box(.05,1.2,6.6,yel,-38.56,1.25,z)}
}

/* ---------- Dach ---------- */
say('Baue Dach …');await tick();
const roofY=d=>46-(d-6)*(2/55);
const roofUnder=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x000000});
const fasciaMat=new THREE.MeshLambertMaterial({color:0xeae6e0,side:THREE.DoubleSide,emissive:0x000000});
{
  const solar=tex(256,256,(x,w,h)=>{x.fillStyle='#1b2a44';x.fillRect(0,0,w,h);x.strokeStyle='#8f9bb0';x.lineWidth=3;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*w/4,0);x.lineTo(i*w/4,h);x.stroke();x.beginPath();x.moveTo(0,i*h/4);x.lineTo(w,i*h/4);x.stroke()}x.fillStyle='rgba(255,255,255,.06)';x.fillRect(0,0,w/2,h/2)},true);
  solar.repeat.set(1,5);
  const top=geo();strip(top,20,roofY(20)+.06,53,roofY(53)+.06,col(0xffffff),4,140);
  groups.roof.add(mesh(top,new THREE.MeshLambertMaterial({map:solar,vertexColors:true,side:THREE.BackSide})));
  const rim=geo();strip(rim,15,roofY(15)+.04,20,roofY(20)+.04,col(0xf2f0ec));strip(rim,53,roofY(53)+.04,61,roofY(61)+.04,col(0xf2f0ec));
  groups.roof.add(mesh(rim,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.BackSide})));
  const under=geo();strip(under,15,roofY(15),61,roofY(61),col(0xd9d4cc));groups.roof.add(mesh(under,roofUnder));
  const clear=geo();strip(clear,6,roofY(6),15,roofY(15),col(0xffffff));
  groups.roof.add(mesh(clear,new THREE.MeshLambertMaterial({color:0xf3f5f7,transparent:true,opacity:.45,side:THREE.DoubleSide,vertexColors:true,depthWrite:false})));
  const fas=geo();strip(fas,61,42.5,61,47.6,col(0xffffff));groups.roof.add(mesh(fas,fasciaMat));
  /* Stahl: Innenring + 76 Radialträger (laut TUCSA) */
  const steel=new THREE.MeshLambertMaterial({color:0xcfd3d6});
  const ring=(d,y)=>{const pts=[];for(let i=0;i<NS;i+=16){const[x,z]=pt(i,d);pts.push(new THREE.Vector3(x,y,z))}
    groups.roof.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),512,.45,6,true),steel))};
  ring(6,46);ring(7,40);ring(7.2,43);
  const bars=[],up=new THREE.Vector3(0,1,0);
  const bar=(a,b,r)=>bars.push([a,b,r]);
  const V=(i,d,y)=>{const[x,z]=pt(i,d);return new THREE.Vector3(x,y,z)};
  for(let k=0;k<128;k++){const i=k*32;bar(V(i,6,46),V(i+16,7,40),.32);bar(V(i+16,7,40),V(i+32,6,46),.32)}
  for(let k=0;k<76;k++){const i=Math.round(k*NS/76);
    bar(V(i,7,40),V(i,58,42.8),.38);bar(V(i,6.5,roofY(6.5)-.35),V(i,60,roofY(60)-.35),.3);
    for(let s=1;s<6;s++){const d=7+s*8.5;bar(V(i,d,40+.055*(d-7)),V(i,d,roofY(d)-.35),.13)}
    for(let s=0;s<6;s++){const d1=7+s*8.5,d2=d1+8.5;bar(V(i,d1,s?40+.055*(d1-7):40),V(i,d2,roofY(d2)-.3),.18)}}
  const cyl=new THREE.CylinderGeometry(1,1,1,6),im=new THREE.InstancedMesh(cyl,steel,bars.length),q=new THREE.Quaternion();
  bars.forEach(([a,b,r],k)=>{const dir=b.clone().sub(a),len=dir.length();q.setFromUnitVectors(up,dir.normalize());
    dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.copy(q);dummy.scale.set(r,len,r);dummy.updateMatrix();im.setMatrixAt(k,dummy.matrix)});
  dummy.scale.set(1,1,1);dummy.quaternion.identity();groups.roof.add(im);
  /* Anzeigetafeln: 2 × 77,41 m² (Wikipedia), Lage in den Ecken der Güney-Seite nach Fotos geschätzt */
  window.scrCv=document.createElement('canvas');scrCv.width=1024;scrCv.height=456;
  window.scrTex=new THREE.CanvasTexture(scrCv);scrTex.colorSpace=THREE.SRGBColorSpace;
  for(const t of [.3*PI,.7*PI]){const[x,z]=pt(tIdx(t),24),m=new THREE.Mesh(new THREE.PlaneGeometry(13.2,5.9),new THREE.MeshBasicMaterial({map:scrTex}));
    m.position.set(x,36.5,z);m.lookAt(0,30,0);groups.roof.add(m);
    const back=new THREE.Mesh(new THREE.BoxGeometry(13.8,6.5,.8),new THREE.MeshLambertMaterial({color:0x1c1c1e}));back.position.copy(m.position);back.quaternion.copy(m.quaternion);back.translateZ(-.45);groups.roof.add(back)}
}

/* ---------- Fassade (nach Außenfotos angenähert) ---------- */
const strutMat=new THREE.MeshLambertMaterial({color:0xd9d4cc,emissive:0x000000});
{
  const g=geo(),pod=col(0x4b4f55),rec=col(0x34373c),con=col(0xd6d0c6);
  strip(g,58,0,58,14,pod);strip(g,56.5,15.6,56.5,41.5,rec);strip(g,56.5,41.5,61,42.6,rec);
  strip(g,56.5,14,60.2,14,con);strip(g,56.5,15.6,60.2,15.6,con);strip(g,60.2,14,60.2,15.6,con);strip(g,60.2,15.6,60.2,16.7,con);strip(g,58,14,56.5,14,pod);
  groups.fac.add(mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  const bandTex=tex(512,64,(x,w,h)=>{x.fillStyle='#4b4f55';x.fillRect(0,0,w,h);x.fillStyle='#9fb4c4';for(let i=0;i<8;i++)x.fillRect(i*64+6,22,52,18)},true);
  const band=geo();strip(band,58.05,6,58.05,9,col(0xffffff),4,60);groups.fac.add(mesh(band,new THREE.MeshLambertMaterial({map:bandTex,vertexColors:true,side:THREE.DoubleSide})));
  const glow=geo();strip(glow,60.25,15.8,60.25,16.5,col(0xffffff));
  window.glowMat=new THREE.MeshBasicMaterial({color:0x6a6e74,vertexColors:true,side:THREE.DoubleSide});groups.fac.add(mesh(glow,glowMat));
  /* V-Streben vom Umgang zum Dachrand */
  const n=64,cyl=new THREE.CylinderGeometry(.42,.42,1,8),im=new THREE.InstancedMesh(cyl,strutMat,n*2),up=new THREE.Vector3(0,1,0);let q=0;
  for(let k=0;k<n;k++){const i=Math.round(k*NS/n),j=Math.round((k+.5)*NS/n),[ax,az]=pt(i,59),a=new THREE.Vector3(ax,15.6,az);
    for(const jj of [Math.round((k-.5)*NS/n),j]){const[bx,bz]=pt(jj,60.8),b=new THREE.Vector3(bx,42.6,bz),dir=b.clone().sub(a),len=dir.length();
      dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,dir.normalize());dummy.scale.set(1,len,1);dummy.updateMatrix();im.setMatrixAt(q++,dummy.matrix)}}
  dummy.scale.set(1,1,1);dummy.quaternion.identity();groups.fac.add(im);
  /* Treppentürme */
  const tw=new THREE.MeshLambertMaterial({color:0x5a5e64});
  for(let k=0;k<12;k++){const[x,z]=pt(Math.round((k+.5)*NS/12),62.5),c=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,14,24),tw);c.position.set(x,7,z);groups.fac.add(c)}
  /* Schriftzug RAMS PARK an der Doğu-Seite (Haupteingang zum Vorplatz, Lage aus Karte und Fotos geschätzt) */
  const st=tex(1024,128,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#ffffff';x.font='700 104px "Barlow Condensed",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('RAMS PARK',w/2,h/2+4)});
  const sg=new THREE.Mesh(new THREE.PlaneGeometry(30,3.75),new THREE.MeshBasicMaterial({map:st,transparent:true}));const[sx,sz]=pt(0,60.4);sg.position.set(sx,20,sz);sg.rotation.y=PI/2;groups.fac.add(sg);
  window.logoMat=new THREE.MeshBasicMaterial({transparent:true,visible:false});for(const o of [-18.5,18.5]){const lp=new THREE.Mesh(new THREE.PlaneGeometry(4.6,4.6),logoMat);lp.position.set(sx+.05,20,sz+o);lp.rotation.y=PI/2;groups.fac.add(lp)}
  /* Tribünen-Schilder */
  for(const[k,st]of Object.entries(STANDS)){const t=tex(512,128,(x,w,h)=>{x.fillStyle='rgba(169,4,50,.92)';x.fillRect(0,0,w,h);x.fillStyle='#fdb912';x.font='700 96px "Barlow Condensed",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(st.lab,w/2,h/2+4)});
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t}));const[x,z]=pt(tIdx((st.t0+st.t1)/2),74);s.position.set(x,54,z);s.scale.set(22,5.5,1);groups.fac.add(s)}
}

/* ---------- Umgebung aus Kartendaten (Overture, ODbL) ---------- */
say('Lade Umgebung …');await tick();
const env=new THREE.Group();scene.add(env);
try{const res=await fetch('data/umgebung.json');if(!res.ok)throw new Error(res.status);buildEnv(await res.json())}catch(e){console.warn('Umgebung nicht geladen',e)}
function buildEnv(U){
  const phi=U.bearing*PI/180,c=Math.cos(phi),s=Math.sin(phi);env.rotation.y=phi;
  const TR=U.terrain,Hh=(x,z)=>{if(!TR)return 0;const nx=TR.nx||TR.n,nz=TR.nz||TR.n,z0=TR.z0??TR.x0,fx=Math.max(0,Math.min(nx-1.001,(x-TR.x0)/TR.step)),fz=Math.max(0,Math.min(nz-1.001,(z-z0)/TR.step)),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,h=TR.h;
    return (h[j*nx+i]*(1-u)+h[j*nx+i+1]*u)*(1-v)+(h[(j+1)*nx+i]*(1-u)+h[(j+1)*nx+i+1]*u)*v};
  window.__H=Hh;
  { /* Gelände aus Höhenlinien (GEM-15, CC BY 4.0), Stadionfläche eben */
    const GP=U.green.map(r=>{const o=r[0];let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<o.length;i+=2){a=Math.min(a,o[i]);b=Math.max(b,o[i]);c=Math.min(c,o[i+1]);d=Math.max(d,o[i+1])}return{o,a,b,c,d}});
    const inPoly=(x,z)=>GP.some(g=>{if(x<g.a||x>g.b||z<g.c||z>g.d)return false;let ins=false;const o=g.o;for(let i=0,j=o.length-2;i<o.length;j=i,i+=2){if((o[i+1]>z)!==(o[j+1]>z)&&x<(o[j]-o[i])*(z-o[i+1])/(o[j+1]-o[i+1])+o[i])ins=!ins}return ins});
    const dens=new Map(),cell=(x,z)=>Math.floor(x/30)+','+Math.floor(z/30);for(const[h,mh,rings]of U.buildings){const k=cell(rings[0][0],rings[0][1]);dens.set(k,(dens.get(k)||0)+1)}
    const tg=new THREE.PlaneGeometry(3200,3000,320,300);tg.translate(50,50,0);tg.rotateX(-PI/2);const P=tg.attributes.position,cols=new Float32Array(P.count*3);
    for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),h=Hh(x,z);P.setY(i,h-.08);const n=(Math.sin(x*.05)*Math.cos(z*.043)+Math.sin(x*.21+z*.17)*.3+1.3)*.4,r=Math.hypot(x,z),urb=dens.get(cell(x,z))||0;
      let c;if(r>120&&r<190)c=[.2+n*.1,.3+n*.08,.14];else if(inPoly(x,z))c=[.13+n*.06,.24+n*.08,.11];else if(urb>1)c=[.42+n*.08,.36+n*.06,.32];else if(r<120)c=[.5,.49,.46];else c=[.22+n*.1,.3+n*.1,.16];
      cols.set(c,i*3)}
    tg.setAttribute('color',new THREE.BufferAttribute(cols,3));tg.computeVertexNormals();
    const tm=new THREE.Mesh(tg,new THREE.MeshLambertMaterial({vertexColors:true,map:tex(256,256,(x,w,h)=>{x.fillStyle='#d8d8d8';x.fillRect(0,0,w,h);for(let i=0;i<5000;i++){const v=150+Math.random()*105|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,1+Math.random()*3)}},true)}));tm.material.map.repeat.set(320,300);tm.receiveShadow=true;env.add(tm)}
  const inStad=(x,z)=>{const X=x*c+z*s,Z=-x*s+z*c;return (X/101)**2+(Z/121)**2<1};
  const shape=(rings)=>{const sh=new THREE.Shape(),o=rings[0];for(let i=0;i<o.length;i+=2)i?sh.lineTo(o[i],-o[i+1]):sh.moveTo(o[i],-o[i+1]);
    for(const r of rings.slice(1)){const p=new THREE.Path();for(let i=0;i<r.length;i+=2)i?p.lineTo(r[i],-r[i+1]):p.moveTo(r[i],-r[i+1]);sh.holes.push(p)}return sh};
  const bg=[];
  for(const[h,mh,rings]of U.buildings){if(rings[0].length<6||inStad(rings[0][0],rings[0][1]))continue;
    let base=1e9;const o=rings[0];for(let i=0;i<o.length;i+=2)base=Math.min(base,Hh(o[i],o[i+1]));
    const g=new THREE.ExtrudeGeometry(shape(rings),{depth:Math.max(2,h-mh)+2,bevelEnabled:false});g.rotateX(-PI/2);g.translate(0,mh+base-2,0);g.clearGroups();g.computeVertexNormals();
    const N=g.attributes.normal,cc=new Float32Array(N.count*3),roof=h>40?[.55,.58,.62]:[.62,.3,.22],wall=h>40?[.5,.55,.6]:[.86,.82,.76];const UV=g.attributes.uv;for(let q=0;q<N.count;q++){const top=N.getY(q)>.5;cc.set(top?roof:wall,q*3);if(top)UV.setXY(q,.2,11.9)}g.setAttribute('color',new THREE.BufferAttribute(cc,3));bg.push(g)}
  const win=tex(128,128,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);for(let r=0;r<4;r++)for(let c=0;c<4;c++)if(Math.random()<.5&&!(r===3&&c===0)){x.fillStyle=['#ffd9a0','#fff1d0','#ffc98a'][(r+c)%3];x.fillRect(c*32+8,r*32+9,16,14)}},true);win.repeat.set(1/12,1/12);
  const fac=tex(128,128,(x,w,h)=>{x.fillStyle='#f2efe9';x.fillRect(0,0,w,h);const im=x.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*18;d[i]+=n;d[i+1]+=n;d[i+2]+=n}x.putImageData(im,0,0);
    x.fillStyle='rgba(0,0,0,.12)';for(let r=0;r<4;r++)x.fillRect(0,r*32+29,w,3);
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){if(r===3&&c===0)continue;x.fillStyle='#4b5866';x.fillRect(c*32+8,r*32+9,16,14);x.fillStyle='rgba(255,255,255,.25)';x.fillRect(c*32+8,r*32+9,16,3);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(c*32+7,r*32+23,18,2)}},true);fac.repeat.set(1/12,1/12);
  const bldMat=new THREE.MeshStandardMaterial({vertexColors:true,map:fac,roughness:.8,emissiveMap:win,emissive:0xffffff,emissiveIntensity:0});
  if(bg.length){const bm=new THREE.Mesh(mergeGeometries(bg),bldMat);bm.castShadow=bm.receiveShadow=true;env.add(bm)}
  for(const[key,color,y]of []){const gs=U[key].filter(r=>!inStad(r[0][0],r[0][1])).map(r=>{const g=new THREE.ShapeGeometry(shape(r));g.rotateX(-PI/2);g.translate(0,y,0);return g});
    if(gs.length)env.add(new THREE.Mesh(mergeGeometries(gs),new THREE.MeshLambertMaterial({color})))}
  const rd=geo(),RC={Highway:[0x46474b,.16],Major:[0x55565a,.14],Minor:[0x66676a,.12],Service:[0x707174,.11],Footway:[0xcdc6ba,.09]};
  const ribbon=(pts,w,y,cl)=>{for(let i=0;i+3<pts.length;i+=2){const ax0=pts[i],az0=pts[i+1],bx0=pts[i+2],bz0=pts[i+3];if(inStad(ax0,az0)&&inStad(bx0,bz0))continue;
    const L0=Math.hypot(bx0-ax0,bz0-az0),ns=Math.max(1,Math.ceil(L0/10));
    for(let q=0;q<ns;q++){const ax=ax0+(bx0-ax0)*q/ns,az=az0+(bz0-az0)*q/ns,bx=ax0+(bx0-ax0)*(q+1)/ns,bz=az0+(bz0-az0)*(q+1)/ns;
    const l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*w/2,nz=(bx-ax)/l*w/2,b=rd.p.length/3,ya=y+Hh(ax,az),yb=y+Hh(bx,bz);
    rd.p.push(ax+nx,ya,az+nz,bx+nx,yb,bz+nz,ax-nx,ya,az-nz,bx-nx,yb,bz-nz);for(let k=0;k<4;k++)rd.c.push(cl.r,cl.g,cl.b);rd.uv.push(0,0,0,1,1,0,1,1);rd.i.push(b,b+1,b+2,b+1,b+3,b+2)}}};
  for(const[w,t,pts]of U.roads){const[h,y]=RC[t]||RC.Minor;ribbon(pts,t==='Footway'?Math.min(w,3):w,y,col(h))}
  for(const pts of U.rails)ribbon(pts,3,.17,col(0x6b5a4e));
  const asph=tex(64,128,(x,w,h)=>{x.fillStyle='#c9c9c9';x.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=150+Math.random()*90|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(Math.random()*w,Math.random()*h,1,1)}x.fillStyle='#fff';x.fillRect(w/2-1,0,2,h*.55)},true);asph.repeat.set(1,1);
  if(rd.p.length)env.add(mesh(rd,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:asph})));
  /* Straßenlaternen und Verkehr */
  const glowT=tex(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
  const lamps=[];for(const[w,t,pts]of U.roads){if(!['Highway','Major','Minor'].includes(t))continue;let acc=0;for(let i=0;i+3<pts.length;i+=2){const l=Math.hypot(pts[i+2]-pts[i],pts[i+3]-pts[i+1]);acc+=l;if(acc>38){acc=0;const x=pts[i+2],z=pts[i+3];if(!inStad(x,z))lamps.push(x,Hh(x,z)+9,z)}}}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lamps,3));
  const lampPts=new THREE.Points(lg,new THREE.PointsMaterial({map:glowT,color:0xffb866,size:16,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));lampPts.visible=false;env.add(lampPts);
  const lanes=U.roads.filter(r=>r[1]==='Highway'||r[1]==='Major').map(r=>{const p=r[2],c=[0];for(let i=2;i<p.length;i+=2)c.push(c[c.length-1]+Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]));return{p,c,L:c[c.length-1],w:r[0]}}).filter(l=>l.L>120);
  const NC=Math.min(180,lanes.length*5),cars=[];
  for(let k=0;k<NC;k++){const l=lanes[k%lanes.length];cars.push({l,s:Math.random()*l.L,v:(10+Math.random()*10)*(k%2?1:-1),off:(k%2?1:-1)*Math.max(1.6,Math.min(3.5,l.w/4))})}
  const carM=new THREE.InstancedMesh(new THREE.BoxGeometry(1.8,1.35,4.4).translate(0,.68,0),new THREE.MeshStandardMaterial({roughness:.3,metalness:.5}),NC);carM.castShadow=true;
  const CC=[0xf2f2f2,0x1d1d1f,0x8a8d91,0xb3122e,0x2a4a7a,0xd8d2c4,0x3c3c3c];cars.forEach((c,k)=>carM.setColorAt(k,tmpC.setHex(CC[k%CC.length])));env.add(carM);
  const hp=new Float32Array(NC*3),tp=new Float32Array(NC*3),hg=new THREE.BufferGeometry(),tg2=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.BufferAttribute(hp,3));tg2.setAttribute('position',new THREE.BufferAttribute(tp,3));
  const headPts=new THREE.Points(hg,new THREE.PointsMaterial({map:glowT,color:0xfff4dd,size:5,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})),tailPts=new THREE.Points(tg2,new THREE.PointsMaterial({map:glowT,color:0xff2a2a,size:3.5,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  headPts.visible=tailPts.visible=false;headPts.frustumCulled=tailPts.frustumCulled=false;env.add(headPts,tailPts);
  const M4=new THREE.Matrix4(),Qc=new THREE.Quaternion(),Up=new THREE.Vector3(0,1,0),Vp=new THREE.Vector3(),S1=new THREE.Vector3(1,1,1);
  window.__envUpd=dt=>{cars.forEach((c,k)=>{const l=c.l;c.s=((c.s+c.v*dt)%l.L+l.L)%l.L;let i=1;while(i<l.c.length-1&&l.c[i]<c.s)i++;
    const p=l.p,u=(c.s-l.c[i-1])/((l.c[i]-l.c[i-1])||1),ax=p[2*i-2],az=p[2*i-1],bx=p[2*i],bz=p[2*i+1],dl=Math.hypot(bx-ax,bz-az)||1,dx=(bx-ax)/dl*Math.sign(c.v),dz=(bz-az)/dl*Math.sign(c.v);
    const x=ax+(bx-ax)*u+dz*c.off,z=az+(bz-az)*u-dx*c.off,y=Hh(x,z)+.15;
    M4.compose(Vp.set(x,y,z),Qc.setFromAxisAngle(Up,Math.atan2(dx,dz)),S1);carM.setMatrixAt(k,M4);
    hp.set([x+dx*2.3,y+.7,z+dz*2.3],k*3);tp.set([x-dx*2.3,y+.8,z-dz*2.3],k*3)});
    carM.instanceMatrix.needsUpdate=true;if(headPts.visible){hg.attributes.position.needsUpdate=true;tg2.attributes.position.needsUpdate=true}};
  window.__envNight=t=>{bldMat.emissiveIntensity=t==='night'?.45:t==='eve'?.25:0;lampPts.visible=headPts.visible=tailPts.visible=t!=='day'};
  const T=U.trees,keep=[];for(let i=0;i<T.length;i+=4)if(!inStad(T[i],T[i+1]))keep.push(i);
  const tm=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshLambertMaterial({color:0xffffff}),keep.length);
  keep.forEach((i,k)=>{const h=Math.max(3,Math.min(30,T[i+2])),cd=Math.max(2,Math.min(18,T[i+3]));dummy.position.set(T[i],h*.6+Hh(T[i],T[i+1]),T[i+1]);dummy.rotation.set(0,0,0);dummy.scale.set(cd/2,h*.42,cd/2);dummy.updateMatrix();tm.setMatrixAt(k,dummy.matrix);
    tm.setColorAt(k,tmpC.setHex(0x4f7a3e).multiplyScalar(.85+((k*37)%30)/100))});
  dummy.scale.set(1,1,1);if(keep.length)env.add(tm);
  const nt=tex(128,128,(x,w,h)=>{x.fillStyle='#a90432';x.beginPath();x.arc(64,64,60,0,TAU);x.fill();x.fillStyle='#fff';x.font='700 84px "Barlow Condensed",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('N',64,70)});
  const ns=new THREE.Sprite(new THREE.SpriteMaterial({map:nt}));ns.position.set(0,30+Hh(0,-330),-330);ns.scale.set(22,22,1);env.add(ns);
}

/* ---------- Flutlicht, Glasgeländer ---------- */
{
  const n=120,im=new THREE.InstancedMesh(new THREE.BoxGeometry(1.6,.6,.9),new THREE.MeshBasicMaterial({color:0xfff6dc}),n),gp=new Float32Array(n*3);
  for(let k=0;k<n;k++){const i=Math.round(k*NS/n),[x,z]=pt(i,7.6),[nx,nz]=nf(i);dummy.position.set(x,39.4,z);dummy.rotation.set(-.5,Math.atan2(-nx,-nz),0);dummy.updateMatrix();im.setMatrixAt(k,dummy.matrix);gp.set([x-nx*.6,39,z-nz*.6],k*3)}
  groups.roof.add(im);
  const gt=tex(64,64,(x)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,250,235,1)');g.addColorStop(.25,'rgba(255,240,210,.5)');g.addColorStop(1,'rgba(255,240,210,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(gp,3));
  window.glowPts=new THREE.Points(pg,new THREE.PointsMaterial({map:gt,size:10,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));glowPts.visible=false;groups.roof.add(glowPts);
  const gm=new THREE.MeshLambertMaterial({color:0xcfe3ee,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false});
  const a=geo();strip(a,36.4,25.5,36.4,26.6,col(0xffffff));groups.U.add(mesh(a,gm));
  const b=geo();strip(b,31.15,17.6,31.15,18.6,col(0xffffff));groups.M.add(mesh(b,gm));
}

/* Lichtkegel nachts */
const beams=new THREE.Group();{const bm=new THREE.MeshBasicMaterial({color:0xfff2d8,transparent:true,opacity:.035,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  for(let k=0;k<28;k++){const i=Math.round(k*NS/28),[x,z]=pt(i,7.6),[tx,tz]=pt(i,-18),a=new THREE.Vector3(x,39.2,z),b=new THREE.Vector3(tx,0,tz),d=b.clone().sub(a),len=d.length();
    const c=new THREE.Mesh(new THREE.CylinderGeometry(.8,9,len,14,1,true),bm);c.position.copy(a).add(b).multiplyScalar(.5);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),d.normalize());c.userData.noCast=true;beams.add(c)}}
beams.visible=false;groups.roof.add(beams);

/* ---------- Spieltag: Fans, Choreo, Klang, Anzeigen ---------- */
const fanU={uTime:{value:0},uJump:{value:.12}};
const fanMat=new THREE.MeshLambertMaterial({color:0xffffff});
fanMat.onBeforeCompile=sh=>{sh.uniforms.uTime=fanU.uTime;sh.uniforms.uJump=fanU.uJump;
  sh.vertexShader='uniform float uTime;uniform float uJump;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ph=float(gl_InstanceID)*1.37;transformed.y+=max(0.,sin(uTime*(5.+mod(ph,3.))+ph))*uJump;')};
const fanGeo=mergeGeometries([new THREE.CylinderGeometry(.19,.21,.62,7).toNonIndexed().translate(0,.82,0),new THREE.IcosahedronGeometry(.12,0).translate(0,1.24,0)]);
const PAL=[];for(const[c,w]of [[0xb3122e,30],[0xf2b51c,15],[0xe8641c,20],[0xf2f2f2,10],[0x1d1d1f,10],[0x4a3434,15]])for(let i=0;i<w;i++)PAL.push(c);
blocks.forEach((b,k)=>b.k=k);
const fans={};
for(const t of TIERS){const T=S[t.key],idx=[];
  for(let i=0;i<T.yaw.length;i++){const h=Math.abs(Math.sin(i*12.9898+t.h0*78.233)*43758.5453)%1;if(h<.86)idx.push([h,i])}
  idx.sort((a,b)=>(a[0]*997)%1-(b[0]*997)%1);
  const m=new THREE.InstancedMesh(fanGeo,fanMat,idx.length);
  idx.forEach(([h,i],k)=>{dummy.position.set(T.pos[3*i],T.pos[3*i+1],T.pos[3*i+2]);dummy.rotation.set(0,T.yaw[i],0);dummy.scale.set(1,1,1);dummy.updateMatrix();m.setMatrixAt(k,dummy.matrix)});
  m.visible=false;fans[t.key]={m,idx,T,map:new Map(idx.map(([h,i],k)=>[i,k]))};groups[t.key].add(m)}
let hidFan=null;const Z0=new THREE.Matrix4().makeScale(0,0,0);
function hideFan(k,i){if(hidFan){const f=fans[hidFan[0]];f.m.setMatrixAt(hidFan[1],hidFan[2]);f.m.instanceMatrix.needsUpdate=true;hidFan=null}
  const f=fans[k],q=f?.map.get(i);if(q===undefined)return;const keep=new THREE.Matrix4();f.m.getMatrixAt(q,keep);f.m.setMatrixAt(q,Z0);f.m.instanceMatrix.needsUpdate=true;hidFan=[k,q,keep]}
function paintFans(choreo){for(const{m,idx,T}of Object.values(fans)){idx.forEach(([h,i],k)=>{let c=PAL[Math.floor(h*1e4)%PAL.length];
    if(choreo){const bl=T.ref[i][0];c=(bl.k%2)?0xf2b51c:0xb3122e;if(T.ref[i].c===YEL)c=0xf2b51c}m.setColorAt(k,tmpC.setHex(c))});m.instanceColor.needsUpdate=true}}
paintFans(false);
let momBoard=null,mom=null,crowdBase=.32;
let match=false,goals=0,goalUntil=0,clock0=0,lastScr=0,AC=null,crowd=null,soundOn=true;
function startCrowd(){if(AC||!soundOn)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();
  const len=AC.sampleRate*4,buf=AC.createBuffer(2,len,AC.sampleRate);
  for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);let b0=0,b1=0,b2=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;d[i]=(b0+b1+b2+w*.1848)*.16}}
  const src=AC.createBufferSource();src.buffer=buf;src.loop=true;const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=850;bp.Q.value=.55;
  const g=AC.createGain();g.gain.value=0;const lfo=AC.createOscillator();lfo.frequency.value=.12;const lg=AC.createGain();lg.gain.value=.07;lfo.connect(lg);lg.connect(g.gain);
  src.connect(bp);bp.connect(g);g.connect(AC.destination);src.start();lfo.start();g.gain.setTargetAtTime(crowdBase,AC.currentTime,1.2);crowd={g,bp,buf}}catch(e){AC=null}}
function stopCrowd(){for(const k in playing){try{playing[k]?.stop()}catch{}playing[k]=null}if(AC){AC.close().catch(()=>{});AC=null;crowd=null}}
function roar(){if(!crowd)return;const t=AC.currentTime;crowd.g.gain.cancelScheduledValues(t);crowd.g.gain.setTargetAtTime(1.05,t,.12);crowd.g.gain.setTargetAtTime(crowdBase,t+4.5,1.3);
  crowd.bp.frequency.cancelScheduledValues(t);crowd.bp.frequency.setTargetAtTime(1500,t,.15);crowd.bp.frequency.setTargetAtTime(850,t+4.5,1)}
const F='"Barlow Condensed",Arial,sans-serif';
function drawLed(goal){const x=ledCv.getContext('2d'),w=ledCv.width,h=ledCv.height;x.fillStyle=goal?'#fdb912':'#b3122e';x.fillRect(0,0,w,h);
  x.fillStyle=goal?'#a90432':'#fdb912';x.font=`700 38px ${F}`;x.textBaseline='middle';const t=goal?'GOL!     ':'GALATASARAY  ★  RAMS PARK  ★  CİMBOM  ★  ',tw=x.measureText(t).width;
  for(let px=0;px<w;px+=tw)x.fillText(t,px,h/2+2);ledTex.needsUpdate=true}
function drawScreen(now){const x=scrCv.getContext('2d'),w=1024,h=456;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#08080a';x.fillRect(0,0,w,h);
  if(now<goalUntil){const f=Math.floor(now/250)%2;x.fillStyle=f?'#fdb912':'#a90432';x.fillRect(0,0,w,h);x.fillStyle=f?'#a90432':'#fdb912';x.font=`700 260px ${F}`;x.fillText('GOL!',w/2,h/2+10)}
  else if(momBoard){x.fillStyle='#a90432';x.fillRect(0,0,w,120);x.fillStyle='#fff';x.font=`700 84px ${F}`;x.fillText('GALATASARAY',w/2,64);x.font=`700 140px ${F}`;x.fillText(momBoard,w/2,262);
    x.font=`600 64px ${F}`;x.fillStyle='#fdb912';x.fillText(mom&&mom.m.minute?mom.m.minute+". dk":'',w/2,392)}
  else if(match){x.fillStyle='#a90432';x.fillRect(0,0,w,120);x.fillStyle='#fff';x.font=`700 84px ${F}`;x.fillText('GALATASARAY',w/2,64);
    x.font=`700 170px ${F}`;x.fillText(`GS  ${goals} – 0  GAST`,w/2,250);const m=Math.floor((now-clock0)/1000);x.font=`600 70px ${F}`;x.fillStyle='#fdb912';
    x.fillText(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),w/2,388)}
  else{x.fillStyle='#a90432';x.fillRect(10,10,w-20,h-20);x.fillStyle='#fdb912';x.font=`700 150px ${F}`;x.fillText('GALATASARAY',w/2,190);x.fillStyle='#fff';x.font=`600 80px ${F}`;x.fillText('RAMS PARK',w/2,330)}
  if(logoImg){x.drawImage(logoImg,24,20,96,96);x.drawImage(logoImg,w-120,20,96,96)}
  scrTex.needsUpdate=true}
let logoImg=null;
drawLed(false);drawScreen(0);
function setMatch(on,quiet){match=on;for(const f of Object.values(fans))f.m.visible=on;flags.visible=on;wander.on=on&&!mom;ball.visible=on;if(!on)for(const s of rig.st)s.vis=false;rig.update();clock0=performance.now();goals=0;$('[data-a=match]').setAttribute('aria-pressed',on);
  for(const a of ['choreo','goal','sound'])$(`[data-a=${a}]`).hidden=!on;
  if(on){startCrowd();if(AC&&!quiet){whistle(AC.currentTime+.6,1.1);setTimeout(()=>match&&playOwn('kick'),1900)}}else{for(const k in playing)playing[k]?.stop();stopCrowd();setChoreo(false)}applyQual()}
function setChoreo(on){$('[data-a=choreo]').setAttribute('aria-pressed',on);paintFans(on)}
function goal(){if(!match)return;const now=performance.now();goals++;goalUntil=now+6000;fanU.uJump.value=.45;drawLed(true);roar();scream();playOwn('goal');
  wander.from.copy(ball.position);wander.t0=now;wander.cele=now+7000;wander.bt=now+7000;flare.until=now+9000}
function goalFx(){const now=performance.now();goalUntil=now+6000;fanU.uJump.value=.45;drawLed(true);roar();scream();playOwn('goal');flare.until=now+9000}

/* ---------- Spieler (Rig), Ball, Bengalos, Rauch, Fahnen ---------- */
const rig=makeRig(THREE,22);scene.add(rig.group);
const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(.11,2),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.45}));ball.castShadow=true;ball.visible=false;scene.add(ball);
const KIT={gs:[0xf2b51c,0xb3122e,0x8f0f22],gsgk:[0x1c1c1c,0x1c1c1c,0x1c1c1c],opp:[0x1f2a44,0x1f2a44,0x1f2a44],gk:[0x2fbf4f,0x2fbf4f,0x1a1a1a]};
const wander={on:false,base:[],t0:0,bt:0,from:new THREE.Vector3(0,.11,0),to:new THREE.Vector3(0,.11,0),cele:0,prev:[]};
{const F=[[0,-47],[-24,-31],[-8,-34],[8,-34],[24,-31],[-22,-12],[-7,-15],[7,-15],[22,-12],[-7,-2],[7,-3]];
 for(const side of [1,-1])F.forEach(([x,z],k)=>{wander.base.push([x*side,z*side,Math.random()*9]);rig.kit(wander.base.length-1,...KIT[side>0?(k?'gs':'gsgk'):(k?'opp':'gk')])})}
function updWander(now,dt){if(!wander.on)return;const t=now/1000;
  if(now>wander.bt){wander.from.copy(ball.position);const b=wander.base[Math.floor(Math.random()*22)];wander.to.set(b[0]+Math.sin(t+b[2])*3,.11,b[1]+Math.cos(t*.8+b[2])*4+wander.from.z*.25);wander.t0=now;wander.bt=now+1300+Math.random()*900}
  let u=Math.min(1,(now-wander.t0)/1100);if(wander.cele>now){wander.to.set(0,1.2,53.2);u=Math.min(1,(now-wander.t0)/900)}
  ball.position.lerpVectors(wander.from,wander.to,u);ball.position.y=.11+Math.sin(u*PI)*(wander.cele>now?2.2:.6);ball.rotation.x+=dt*6;
  const bz=ball.position.z;
  wander.base.forEach((b,k)=>{const s=rig.st[k],home=k<11;let x=b[0]+Math.sin(t*.7+b[2])*3,z=b[1]+Math.cos(t*.6+b[2])*4+bz*.3;
    if(wander.cele>now&&home&&k>0){x=28+Math.sin(k)*2.5;z=46+Math.cos(k*1.7)*2.5}
    const pv=wander.prev[k]||[x,z],sp=dt>0?Math.hypot(x-pv[0],z-pv[1])/dt:0;wander.prev[k]=[x,z];
    Object.assign(s,{vis:true,x,z,y:0,roll:0,swing:Math.min(.9,sp*.13),arms:wander.cele>now&&home?2.8:0,yaw:Math.atan2(ball.position.x-x,ball.position.z-z)});s.phase+=dt*(2+sp*1.6)})}
const flare={pts:null,until:0};
{
  const list=[];for(const t of [TIERS[0]]){const T=S[t.key];for(let i=0;i<T.yaw.length;i+=37){const bl=T.ref[i][0],r=T.ref[i][1];if((bl.stand==='S'||bl.stand==='N')&&r<14)list.push(T.pos[3*i],T.pos[3*i+1]+1.9,T.pos[3*i+2])}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(list,3));
  const ft=tex(64,64,x=>{const r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,240,200,1)');r.addColorStop(.2,'rgba(255,80,40,.9)');r.addColorStop(1,'rgba(255,40,20,0)');x.fillStyle=r;x.fillRect(0,0,64,64)});
  flare.pts=new THREE.Points(g,new THREE.PointsMaterial({map:ft,size:3.2,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));flare.pts.visible=false;groups.L.add(flare.pts);
  flare.base=list;
}
/* Rauch der Bengalos */
const smoke={pts:null,age:null,n:0};
{const n=flare.base.length/3*3,pos=new Float32Array(n*3);smoke.n=n;smoke.age=new Float32Array(n).map((_,i)=>(i%3)*2);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const st=tex(64,64,x=>{const r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(210,190,190,.55)');r.addColorStop(1,'rgba(200,180,180,0)');x.fillStyle=r;x.fillRect(0,0,64,64)});
 smoke.pts=new THREE.Points(g,new THREE.PointsMaterial({map:st,size:14,transparent:true,depthWrite:false,opacity:0}));smoke.pts.visible=false;groups.L.add(smoke.pts)}
function updSmoke(now,dt){const on=flare.until>now-6000&&flare.until>0;smoke.pts.visible=on;if(!on)return;const p=smoke.pts.geometry.attributes.position,B=flare.base;
  smoke.pts.material.opacity=Math.min(.8,Math.max(0,(flare.until+6000-now)/6000));
  for(let i=0;i<smoke.n;i++){let a=smoke.age[i]+dt;if(a>6)a-=6;smoke.age[i]=a;const j=Math.floor(i/3)*3;p.setXYZ(i,B[j]+Math.sin(i)*a*.8,B[j+1]+a*2.2,B[j+2]+Math.cos(i*1.3)*a*.8-a*.6)}p.needsUpdate=true}
/* Fahnen in den Kurven */
const flagU={uTime:{value:0}};
{const T=S.L,idx=[];for(let i=0;i<T.yaw.length;i+=61){const bl=T.ref[i][0],r=T.ref[i][1];if((bl.stand==='N'||bl.stand==='S')&&r>=2&&r<=9)idx.push(i)}
 const ftx=tex(128,64,(x,w,h)=>{x.fillStyle='#f2b51c';x.fillRect(0,0,w/2,h);x.fillStyle='#b3122e';x.fillRect(w/2,0,w/2,h)});
 const fm=new THREE.MeshStandardMaterial({map:ftx,side:THREE.DoubleSide,roughness:.8});
 fm.onBeforeCompile=sh=>{sh.uniforms.uTime=flagU.uTime;sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z+=sin(position.x*3.+uTime*6.+float(gl_InstanceID))*.14*position.x;')};
 const fg=new THREE.PlaneGeometry(1.6,1,8,1).translate(.8,0,0);
 window.flags=new THREE.InstancedMesh(fg,fm,idx.length);
 idx.forEach((i,k)=>{dummy.position.set(T.pos[3*i],T.pos[3*i+1]+2.2,T.pos[3*i+2]);dummy.rotation.set(0,T.yaw[i],0);dummy.scale.set(1,1,1);dummy.updateMatrix();flags.setMatrixAt(k,dummy.matrix)});
 flags.visible=false;groups.L.add(flags)}
function updFx(now,dt){updWander(now,dt);if(wander.on||mom)rig.update();
  updSmoke(now,dt);
  if(flare.until>now){flare.pts.visible=true;flare.pts.material.size=2.6+Math.random()*1.4}else flare.pts.visible=false}

/* ---------- Eigene Klänge (IndexedDB, nur dieser Browser) ---------- */
const own={kick:null,goal:null},buf={},playing={};
async function loadOwn(){for(const k of ['kick','goal']){try{own[k]=await store.get('audio',k)}catch{own[k]=null}}showOwn()}
function showOwn(){$('#nKick').textContent=own.kick?.name||'–';$('#nGoal').textContent=own.goal?.name||'–'}
async function playOwn(k,vol=1){if(!own[k])return;if(!AC){startCrowd();if(!AC)return}
  try{if(!buf[k])buf[k]=await AC.decodeAudioData(await own[k].blob.arrayBuffer());playing[k]?.stop();const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=vol;s.buffer=buf[k];s.connect(g);g.connect(AC.destination);s.start();s.g=g;playing[k]=s}
  catch(e){$(k==='kick'?'#nKick':'#nGoal').textContent=(own[k]?.name||'')+' – '+L('noPlay')}}
for(const[k,id]of [['kick','#fKick'],['goal','#fGoal']])$(id).addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;own[k]={name:f.name,blob:f};delete buf[k];showOwn();try{await store.put('audio',k,own[k])}catch{}});
$('#snd').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.play){const k=b.dataset.play;if(playing[k]){playing[k].stop();playing[k]=null}else playOwn(k)}
  if(b.dataset.del){const k=b.dataset.del;playing[k]?.stop();own[k]=null;delete buf[k];showOwn();try{await store.del('audio',k)}catch{}}});
$('#sdClose').onclick=()=>{$('#snd').hidden=true};
loadOwn();
function fadeOwn(k,sec=1.2){const s=playing[k];if(!s||!AC)return;playing[k]=null;try{s.g.gain.setTargetAtTime(0,AC.currentTime,sec/3);s.stop(AC.currentTime+sec+.2)}catch{}}
function whistle(t0,d){const o=AC.createOscillator(),g=AC.createGain(),lf=AC.createOscillator(),lg=AC.createGain();o.frequency.value=2900;lf.frequency.value=32;lg.gain.value=160;lf.connect(lg);lg.connect(o.frequency);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.22,t0+.03);g.gain.setValueAtTime(.22,t0+d-.06);g.gain.linearRampToValueAtTime(0,t0+d);o.connect(g);g.connect(AC.destination);o.start(t0);lf.start(t0);o.stop(t0+d+.1);lf.stop(t0+d+.1)}
function scream(){if(!AC||!crowd)return;const t=AC.currentTime,s=AC.createBufferSource(),bp=AC.createBiquadFilter(),g=AC.createGain();s.buffer=crowd.buf;s.loop=true;bp.type='bandpass';bp.frequency.value=2100;bp.Q.value=.7;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.75,t+.25);g.gain.setTargetAtTime(0,t+3.5,1.6);s.connect(bp);bp.connect(g);g.connect(AC.destination);s.start(t);s.stop(t+12)}

/* ---------- Kamera, Auswahl, Sitzsicht ---------- */
let mode='orbit',tab='3d',tween=null,yaw=0,pitch=0,sel=null,exT=0,ex=0,night=false,ignoreHash=null;
const marker=new THREE.Mesh(new THREE.TorusGeometry(.55,.12,8,24),new THREE.MeshBasicMaterial({color:0xfdb912}));marker.rotation.x=PI/2;marker.visible=false;scene.add(marker);
const off=k=>groups[k].position.y;
function homePos(){const a=innerWidth/innerHeight,f=a<1?1+(1-a)*.9:1;return new THREE.Vector3(150*f,125*f,190*f)}
function fly(pos,target,dur=1.1,after){const far=pos.distanceTo(target)>2;controls.minDistance=far?15:.01;controls.enableZoom=far;controls.enablePan=far;const t=new THREE.PerspectiveCamera();t.position.copy(pos);t.lookAt(target);
  tween={p0:camera.position.clone(),p1:pos.clone(),q0:camera.quaternion.clone(),q1:t.quaternion.clone(),t:0,dur,target:target.clone(),after};controls.enabled=false}
const seatBase=(k,i)=>{const T=S[k];return new THREE.Vector3(T.pos[3*i],T.pos[3*i+1],T.pos[3*i+2])};
const seatWorld=(k,i)=>seatBase(k,i).add(new THREE.Vector3(0,off(k),0));

/* Auswahl-Leiste: Tribüne · Block · Reihe · Platz */
const sT=$('#sT'),sB=$('#sB'),sR=$('#sR'),sS=$('#sS');
const opt=(v,t)=>`<option value="${v}">${t??v}</option>`;
const bSort=(a,b)=>parseInt(a.id)-parseInt(b.id)||a.id.length-b.id.length;
sT.innerHTML=['W','N','E','S'].map(k=>opt(k,STANDS[k].name)).join('');
const fillB=()=>{sB.innerHTML=TIERS.map(t=>`<optgroup label="${L(t.key)}">`+blocks.filter(b=>b.stand===sT.value&&b.tier===t).sort(bSort).map(b=>opt(b.id)).join('')+'</optgroup>').join('')};
const fillR=()=>{sR.innerHTML=byId[sB.value].rows.map((n,i)=>n?opt(i+1):'').join('')};
const fillS=()=>{const n=byId[sB.value].rows[sR.value-1]||0;sS.innerHTML=Array.from({length:n},(_,i)=>opt(i+1)).join('')};
const choose=fl=>{const hit=lookup.get(sB.value+'|'+sR.value+'|'+sS.value);if(hit)select(...hit,{fly:fl})};
sT.onchange=()=>{fillB();fillR();fillS();choose(true)};
sB.onchange=()=>{fillR();fillS();choose(true)};
sR.onchange=()=>{const v=sS.value;fillS();if(+v<=sS.options.length)sS.value=v;choose(false)};
sS.onchange=()=>choose(false);

function select(k,i,o={}){
  if(sel){S[sel[0]].mesh.setColorAt(sel[1],sel[2]);S[sel[0]].mesh.instanceColor.needsUpdate=true}
  const m=S[k].mesh,old=new THREE.Color();m.getColorAt(i,old);m.setColorAt(i,col(0xffffff));m.instanceColor.needsUpdate=true;sel=[k,i,old];
  const[bl,row,num,nx,nz]=S[k].ref[i];
  sT.value=bl.stand;fillB();sB.value=bl.id;fillR();sR.value=row;fillS();sS.value=num;
  showInfo(bl,row);hideFan(k,i);
  marker.visible=mode==='orbit';planMark(bl.id);updSaved();
  const h='sitz-'+bl.id.toLowerCase()+'-'+row+'-'+num;if(location.hash.slice(1)!==h){ignoreHash=h;location.hash=h}
  if(mode==='seat')return seatView();
  if(o.fly&&tab==='3d'){const p=seatWorld(k,i);fly(new THREE.Vector3(p.x-nx*55,p.y+30,p.z-nz*55),p)}
}
function seatView(){if(!sel)return;document.body.classList.add('imm');$('#panel').hidden=true;if(tab!=='3d')setTab('3d');if(exT)setBoom(false);
  const[k,i]=sel,[, , ,nx,nz]=S[k].ref[i],p=seatBase(k,i),eye=new THREE.Vector3(p.x+nx*.05,p.y+(match?1.62:1.18),p.z+nz*.05);
  const dx=-eye.x,dy=-eye.y,dz=-eye.z;yaw=Math.atan2(-dx,-dz);pitch=Math.atan2(dy,Math.hypot(dx,dz));
  const look=eye.clone().add(new THREE.Vector3(dx,dy,dz).normalize().multiplyScalar(20));
  marker.visible=false;$('#chips').hidden=true;$('#seatbar').hidden=false;
  fly(eye,look,mode==='seat'?.9:1.6,()=>{mode='seat';camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);camera.fov=62;camera.updateProjectionMatrix()})}
function leaveSeat(){$('#msheet').hidden=true;if(typeof mus!=='undefined'&&!mom)stopMus();$('#save').hidden=false;if(mode!=='seat')return;document.body.classList.remove('imm');if(!mom)$('#panel').hidden=false;mode='orbit';camera.fov=50;camera.updateProjectionMatrix();$('#seatbar').hidden=true;$('#chips').hidden=tab!=='3d';marker.visible=!!sel}
function home(){leaveSeat();fly(homePos(),new THREE.Vector3(0,12,0),1.3)}
function toBlock(){const tun=tunnelRun.on;tunnelRun.on=false;leaveSeat();if(!sel||tun)return home();const[k,i]=sel,[, , ,nx,nz]=S[k].ref[i],p=seatWorld(k,i);fly(new THREE.Vector3(p.x-nx*55,p.y+30,p.z-nz*55),p)}
function pick(cx,cy){
  const r=canvas.getBoundingClientRect(),ndc=new THREE.Vector2((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(ndc,camera);
  const o=ray.ray.origin,v=ray.ray.direction;let best=null,bt=1e9;
  for(const t of TIERS){const T=S[t.key],oy=off(t.key),p=T.pos;
    for(let i=0;i<T.yaw.length;i++){const wx=p[3*i]-o.x,wy=p[3*i+1]+oy+.5-o.y,wz=p[3*i+2]-o.z,tp=wx*v.x+wy*v.y+wz*v.z;if(tp<0||tp>bt)continue;
      const d2=wx*wx+wy*wy+wz*wz-tp*tp,lim=.12+tp*.004;if(d2<lim*lim){bt=tp;best=[t.key,i]}}}
  if(best)return select(...best,{fly:true});
  if(v.y<0){const t=-o.y/v.y,px=o.x+v.x*t,pz=o.z+v.z*t;if(Math.abs(px)<34&&Math.abs(pz)<52.5)goCenter()}}
function goCenter(){const d=new THREE.Vector3().subVectors(controls.target,camera.position).setY(0).normalize();if(!d.lengthSq())d.set(0,0,-1);
  fly(new THREE.Vector3(0,1.8,0),new THREE.Vector3(d.x*.05,1.85,d.z*.05),1.6);marker.visible=false;toast(L('center'))}

/* Eingabe */
let down=null;
canvas.addEventListener('pointerdown',e=>{if(mode==='moment'&&mom){const eu=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');if(!mom.free){mom.yaw=eu.y;mom.pitch=eu.x}}down={x:e.clientX,y:e.clientY,t:performance.now(),yaw,pitch,my:mom?.yaw,mp:mom?.pitch}});
canvas.addEventListener('pointermove',e=>{if(down&&mode==='moment'&&mom&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4){mom.free=true;mom.yaw=down.my+(e.clientX-down.x)*.005;mom.pitch=Math.max(-1.3,Math.min(.9,down.mp+(e.clientY-down.y)*.005));$('#mFollow').hidden=$('#pFollow').hidden=false;return}
  if(down&&mode==='seat'&&!tween){yaw=down.yaw+(e.clientX-down.x)*.005;pitch=Math.max(-1.25,Math.min(.7,down.pitch+(e.clientY-down.y)*.005));camera.rotation.set(pitch,yaw,0)}});
canvas.addEventListener('pointerup',e=>{if(down&&mode==='orbit'&&!tween&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<8&&performance.now()-down.t<600)(plan3d.on?planPick:pick)(e.clientX,e.clientY);down=null});
function setBoom(on){exT=on?1:0;$('[data-a=boom]').setAttribute('aria-pressed',on)}
let tod='day';
function setNight(on,t=on?'night':'day'){night=on;tod=t;const lights=t!=='day',nb=$('[data-a=night]');nb.setAttribute('aria-pressed',lights);nb.textContent=L({day:'tDay',eve:'tEve',night:'tNight'}[t]);
  sky.visible=t!=='night';stars.visible=moon.visible=t==='night';clouds.visible=t!=='night';
  if(t==='day'){placeSun(34,235);sun.color.setHex(0xffefd6);sun.intensity=3;hemi.intensity=1.3;hemi.color.setHex(0xffffff);scene.background=null;scene.fog.color.setHex(0xb9c9d8);renderer.toneMappingExposure=1.0;cloudMat.color.setHex(0xffffff)}
  if(t==='eve'){placeSun(3,252);sun.color.setHex(0xff9a55);sun.intensity=1.7;hemi.intensity=.6;hemi.color.setHex(0xffc9a0);scene.background=null;scene.fog.color.setHex(0xc79579);renderer.toneMappingExposure=.95;cloudMat.color.setHex(0xffb08a)}
  if(t==='night'){sun.position.copy(moonDir).multiplyScalar(260);sun.color.setHex(0x9fb4ff);sun.intensity=.35;hemi.intensity=.22;hemi.color.setHex(0x8899cc);scene.background=new THREE.Color(0x060914);scene.fog.color.setHex(0x0a0d1a);renderer.toneMappingExposure=1.1}
  flood.intensity=t==='night'?1.9:t==='eve'?.9:0;
  roofUnder.emissive.setHex(lights?0x6a3a08:0);fasciaMat.emissive.setHex(lights?0x8a0a1c:0);strutMat.emissive.setHex(lights?0xb3122e:0);ledMat.color.setHex(lights?0xffffff:0xdddddd);glowPts.visible=lights;lodgeMat.emissiveIntensity=lights?1.1:.18;glowMat.color.setHex(lights?0xff3355:0x6a6e74);
  beams.visible=t==='night';if(window.__envNight)__envNight(t)}
const SHEETS=['#info','#saved','#chron','#snd','#gal','#more','#msheet','#music'];const only=id=>{for(const x of SHEETS)if(x!==id)$(x).hidden=true;if(id)$(id).hidden=!$(id).hidden};
function chipAct(e){const b=e.target.closest('button'),a=b?.dataset.a;if(!a)return;
  if(a==='more')return only('#more');if(b.closest('#more')&&!['roof','env','qual','sound'].includes(a))$('#more').hidden=true;
  if(a==='boom'){setBoom(!exT);if(exT)fly(homePos().multiplyScalar(1.45).setY(185),new THREE.Vector3(0,34,0),1.2)}
  if(a==='roof'){groups.roof.visible=!groups.roof.visible;b.setAttribute('aria-pressed',groups.roof.visible)}
  if(a==='env'){env.visible=!env.visible;b.setAttribute('aria-pressed',env.visible)}
  if(a==='night'){const n={day:'eve',eve:'night',night:'day'}[tod];setNight(n==='night',n)}
  if(a==='match')setMatch(!match);
  if(a==='choreo')setChoreo(b.getAttribute('aria-pressed')!=='true');
  if(a==='goal')goal();
  if(a==='sound'){soundOn=!soundOn;b.setAttribute('aria-pressed',soundOn);soundOn?startCrowd():stopCrowd()}
  if(a==='run')tunnelRun();
  if(a==='qual'){qual=(qual+1)%3;applyQual()}
  if(a==='snd'||a==='snd2')only('#snd');
  if(a==='chron')only('#chron');
  if(a==='info')only('#info')}
$('#chips').addEventListener('click',chipAct);$('#more').addEventListener('click',chipAct);$('#moClose').onclick=()=>{$('#more').hidden=true};
$('#cClose').onclick=()=>{$('#chron').hidden=true};
$('#zoom').addEventListener('click',e=>{const z=e.target.closest('button')?.dataset.z;if(!z||tween)return;
  if(mode==='seat'){camera.fov=z==='reset'?62:Math.max(22,Math.min(85,camera.fov*(z==='in'?.8:1.25)));camera.updateProjectionMatrix();return}
  if(z==='reset')return home();
  const t=controls.target.clone(),v=camera.position.clone().sub(t).multiplyScalar(z==='in'?.72:1.38),L=v.length();
  if(L>=controls.minDistance&&L<=controls.maxDistance)fly(t.clone().add(v),t,.45)});
$('#iClose').onclick=()=>{$('#info').hidden=true};
$('#svClose').onclick=()=>{$('#saved').hidden=true};
$('#view').onclick=()=>{if(!sel){$('#pMore').hidden=false;$('#pEdit').setAttribute('aria-expanded',true);return toast(L('pickFirst'))}seatView()};
$('#back').onclick=toBlock;

/* Tabs + Tribünenplan */
function setTab(t){if(mom&&t!=='3d')stopMoment();only(null);tab=t;$('#moms').hidden=t!=='mom';for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===t);
  $('#plan').hidden=t!=='plan';$('#chips').hidden=t!=='3d'||mode==='seat'||!!mom;$('#zoom').hidden=t!=='3d';$('#seatbar').hidden=t==='mom'||mode!=='seat';
  $('#plan').hidden=true;if((t==='plan')!==plan3d.on)setPlan3d(t==='plan');$('#zoom').hidden=t==='mom';
  renderer.setAnimationLoop(t==='mom'?null:frame)}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>setTab(b.dataset.tab);
{
  const f=v=>v.toFixed(1),pp=(fi,d)=>{const[x,z]=ptf(fi,d);return f(x)+','+f(z)};
  let h='',sur='';for(let i=0;i<NS;i+=32){const[x,z]=pt(i,0);sur+=(i?'L':'M')+f(x)+','+f(z)}
  h+=`<path d="${sur}Z" class="sur"/><rect x="-34" y="-52.5" width="68" height="105" class="pitch"/><path d="M-34 0H34M-20.16 -52.5V-36H20.16V-52.5M-20.16 52.5V36H20.16V52.5" class="ln"/><circle r="9.15" class="ln"/>`;
  for(const b of blocks){const t=b.tier,d1=t.key==='U'?39.6:t.d0,d2=t.d0+b.rows.length*t.tread,pts=[];
    for(let s=0;s<=8;s++)pts.push(pp(b.a+(b.b-b.a)*s/8,d1));for(let s=8;s>=0;s--)pts.push(pp(b.a+(b.b-b.a)*s/8,d2));
    const[lx,lz]=ptf((b.a+b.b)/2,(d1+d2)/2);
    h+=`<g class="blk t${t.key}" data-id="${b.id}"><polygon points="${pts.join(' ')}"/><text x="${f(lx)}" y="${f(lz)}"${b.id.endsWith('V')?' style="font-size:2.6px"':''}>${b.id}</text></g>`}
  for(const s of Object.values(STANDS)){const[x,z]=pt(tIdx((s.t0+s.t1)/2),66);h+=`<text class="stl" x="${f(x)}" y="${f(z)}">${s.lab}</text>`}
  $('#planSvg').innerHTML=h;
  $('#planSvg').addEventListener('click',e=>{const g=e.target.closest('.blk');if(!g)return;const b=byId[g.dataset.id];
    sT.value=b.stand;fillB();sB.value=b.id;fillR();fillS();choose(false)});
}
/* 3D-Tribünenplan: Blockflächen und Nummern */
const plan3d={meshes:[],labels:[],on:false,roofWas:true};
{const COL={L:0x8e1029,M:0x64091d,U:0xb3122e};
 for(const b of blocks){const t=b.tier,d1=t.d0+.1,d2=t.d0+b.rows.length*t.tread-.1,slope=t.rise/t.tread,P=[],I=[];
  for(let k=0;k<=10;k++){const fi=b.a+(b.b-b.a)*k/10;for(const d of [d1,d2]){const[x,z]=ptf(fi,d);P.push(x,t.h0+(d-t.d0)*slope+1.4,z)}if(k<10){const q=k*2;I.push(q,q+1,q+2,q+1,q+3,q+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:COL[t.key],transparent:true,opacity:.72,depthWrite:false,side:THREE.DoubleSide}));m.userData.block=b;m.userData.base=COL[t.key];m.visible=false;m.renderOrder=2;groups[t.key].add(m);plan3d.meshes.push(m);
  const fm=(b.a+b.b)/2,dm=(d1+d2)/2,[lx,lz]=ptf(fm,dm),lt=tex(128,64,(x,w,h)=>{x.fillStyle='rgba(18,7,8,.85)';x.beginPath();x.roundRect(4,8,w-8,h-16,12);x.fill();x.fillStyle='#fff';x.font=`700 34px "Barlow Condensed",Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(b.id,w/2,h/2+2)});
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:lt,depthTest:false,transparent:true}));sp.position.set(lx,t.h0+(dm-t.d0)*slope+4,lz);sp.scale.set(b.id.endsWith('V')?7:10,5,1);sp.renderOrder=3;sp.visible=false;sp.userData.block=b;groups[t.key].add(sp);plan3d.labels.push(sp)}}
function setPlan3d(on){plan3d.on=on;for(const m of plan3d.meshes)m.visible=on;for(const l of plan3d.labels)l.visible=on;
  if(on){plan3d.roofWas=groups.roof.visible;groups.roof.visible=false;const a=innerWidth/innerHeight;fly(new THREE.Vector3(0,a<1?300:220,a<1?40:90),new THREE.Vector3(0,0,0),1.2)}
  else groups.roof.visible=plan3d.roofWas}
function planPick(cx,cy){const r=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1),camera);
  const hit=ray.intersectObjects([...plan3d.meshes,...plan3d.labels],false)[0];if(!hit)return;const b=hit.object.userData.block;
  sT.value=b.stand;fillB();sB.value=b.id;fillR();fillS();choose(false);$('#pMore').hidden=false;$('#pEdit').setAttribute('aria-expanded',true)}
function planMark(id){for(const m of plan3d.meshes){const on=m.userData.block.id===id;m.material.color.setHex(on?0xfdb912:m.userData.base);m.material.opacity=on?.95:.72}for(const g of document.querySelectorAll('.blk.on'))g.classList.remove('on');document.querySelector(`.blk[data-id="${id}"]`)?.classList.add('on')}

/* Meine Plätze (nur in diesem Browser) */
const STORE='rp3d.saved',okKey=k=>/^\d+V?\|\d+\|\d+$/.test(k);
let saved=[];try{saved=JSON.parse(localStorage.getItem(STORE)||'[]').filter(okKey)}catch{}
const keyOf=()=>{const[bl,r,n]=S[sel[0]].ref[sel[1]];return bl.id+'|'+r+'|'+n};
function updSaved(){$('#nSaved').textContent=saved.length;if(sel)$('#save').textContent=saved.includes(keyOf())?'Gespeichert ★':'Platz speichern';
  $('#svList').innerHTML=saved.length?saved.map(k=>{const[b,r,n]=k.split('|');return `<li><button data-k="${k}">Block ${b} · Reihe ${r} · Platz ${n}</button></li>`}).join(''):'<li>Noch keine Plätze gespeichert. Wähle einen Platz, öffne die Sitzsicht und tippe auf „Platz speichern“.</li>'}
$('#save').onclick=()=>{if(!sel)return;const k=keyOf();saved=saved.includes(k)?saved.filter(x=>x!==k):[...saved,k];try{localStorage.setItem(STORE,JSON.stringify(saved))}catch{}updSaved()};
$('#svList').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;const hit=lookup.get(k);if(hit){$('#saved').hidden=true;select(...hit);seatView()}};
$('#bSaved').onclick=()=>only('#saved');

function fromHash(){const h=location.hash.slice(1);if(h===ignoreHash){ignoreHash=null;return}
  const m=/^sitz-(\d+v?)-(\d+)-(\d+)$/i.exec(h);if(!m)return;const hit=lookup.get(m[1].toUpperCase()+'|'+m[2]+'|'+m[3]);if(hit){select(...hit);seatView()}}
addEventListener('hashchange',fromHash);

/* Einlauf durch den Spielertunnel */
function tunnelRun(){if(tab!=='3d')setTab('3d');if(exT)setBoom(false);leaveSeat();document.body.classList.add('imm');$('#panel').hidden=true;tunnelRun.on=true;marker.visible=false;$('#chips').hidden=true;$('#seatbar').hidden=false;$('#save').hidden=true;
  for(const id of ['#info','#saved','#chron'])$(id).hidden=true;
  const P=(x,y,z)=>new THREE.Vector3(x,y,z);camera.fov=58;camera.updateProjectionMatrix();camera.position.set(-41.6,1.7,0);camera.lookAt(-30,1.7,0);
  fly(P(-36.6,1.72,0),P(-20,1.8,0),2.4,()=>fly(P(-22,1.85,-2.5),P(10,3,-8),2.8,()=>{mode='seat';camera.rotation.order='YXZ';const e=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');pitch=e.x;yaw=e.y}))}

/* Qualität */
let qual=0;const mobile=Math.min(innerWidth,innerHeight)<700;
function applyQual(){const lv=qual===0?(mobile?1:2):qual===1?2:0;renderer.setPixelRatio(Math.min(devicePixelRatio,[1,1.25,1.75][lv]));
  const sh=lv>0;if(renderer.shadowMap.enabled!==sh){renderer.shadowMap.enabled=sh;sun.castShadow=sh;scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)})}
  for(const f of Object.values(fans))f.m.count=Math.floor(f.idx.length*[.4,.75,1][lv]);
  $('#qual').textContent=L('qual')+': '+L(['qAuto','qHigh','qLow'][qual]);size()}

/* Sprachen */
const I18N={
 de:{sub:'Seyrantepe · İstanbul · Prototyp',tab3d:'3D-Stadion',tabPlan:'Tribünenplan',match:'Spieltag',choreo:'Choreo',goal:'Tor!',sound:'Ton',run:'Einlauf',boom:'Tribünen öffnen',roof:'Dach',night:'Nacht',env:'Umgebung',chron:'Chronik',info:'Was ist geschätzt?',qual:'Qualität',qAuto:'Auto',qHigh:'Hoch',qLow:'Niedrig',back:'← Zurück',save:'Platz speichern',savedT:'Meine Plätze',tribune:'Tribüne',block:'Block',row:'Reihe',seat:'Platz',view:'Koltuktan bak',rowHas:'Reihe {r} hat {n} Plätze',snd:'Eigene Klänge',sndNote:'Lade eigene Audio- oder Videodateien. Sie bleiben nur in diesem Browser und werden nirgends hochgeladen.',sndKick:'Anpfiff (z. B. Üçlü)',sndGoal:'Tor-Musik',test:'Anhören',del:'Entfernen',noPlay:'kann nicht abgespielt werden',L:'Unterrang',M:'Mittelrang',U:'Oberrang',tabMom:'Momente',linkBad:'Bitte einen Link mit https:// einfügen',linkWa:'WhatsApp-Links enthalten meist keine Audiodatei. Speichere die Sprachnachricht besser in „Dateien“ und füge sie oben hinzu.',linkErr:'Dieser Link lässt sich nicht abspielen',musEmpty:'Noch keine Lieder. Füge eigene Audiodateien hinzu, zum Beispiel Fangesänge.',center:'Du stehst auf dem Rasen. Schau dich um und tippe auf einen Platz.',pick:'Platz wählen',pickSub:'Tippe auf einen Sitz, einen Block im Plan oder hier',pickFirst:'Wähle zuerst einen Platz',tDay:'Tag',tEve:'Abend',tNight:'Nacht',gal:'Galerie',galEmpty:'Noch keine Fotos für diesen Block. Füge eigene Fotos hinzu; sie bleiben nur in diesem Browser.',momIntro:'Tore in Rams Park, nachgestellt mit 3D-Figuren. Bewegungen nach Spielberichten und Videos angenähert.'},
 tr:{sub:'Seyrantepe · İstanbul · Prototip',tab3d:'3B Stadyum',tabPlan:'Tribün Planı',match:'Maç Günü',choreo:'Koreografi',goal:'Gol!',sound:'Ses',run:'Sahaya Çıkış',boom:'Tribünleri aç',roof:'Çatı',night:'Gece',env:'Çevre',chron:'Tarihçe',info:'Neler tahmini?',qual:'Kalite',qAuto:'Otomatik',qHigh:'Yüksek',qLow:'Düşük',back:'← Geri',save:'Koltuğu kaydet',savedT:'Koltuklarım',tribune:'Tribün',block:'Blok',row:'Sıra',seat:'Koltuk',view:'Koltuktan bak',rowHas:'{r}. sırada {n} koltuk',snd:'Kendi sesler',sndNote:'Kendi ses veya video dosyalarını yükle. Sadece bu tarayıcıda kalır, hiçbir yere yüklenmez.',sndKick:'Başlama düdüğü (ör. Üçlü)',sndGoal:'Gol müziği',test:'Dinle',del:'Kaldır',noPlay:'oynatılamıyor',L:'Alt kat',M:'Orta kat',U:'Üst kat',tabMom:'Anlar',linkBad:'Lütfen https:// ile başlayan bir bağlantı ekle',linkWa:'WhatsApp bağlantılarında genelde ses dosyası olmaz. Sesli mesajı “Dosyalar”a kaydedip yukarıdan ekle.',linkErr:'Bu bağlantı çalınamıyor',musEmpty:'Henüz şarkı yok. Kendi ses dosyalarını ekle, örneğin tribün besteleri.',center:'Sahanın ortasındasın. Etrafına bak ve bir koltuğa dokun.',pick:'Koltuk seç',pickSub:'Bir koltuğa, plandaki bloğa ya da buraya dokun',pickFirst:'Önce bir koltuk seç',tDay:'Gündüz',tEve:'Akşam',tNight:'Gece',gal:'Galeri',galEmpty:'Bu blok için henüz fotoğraf yok. Kendi fotoğraflarını ekle; sadece bu tarayıcıda kalır.',momIntro:'Rams Park’ta atılan goller, 3B figürlerle canlandırıldı. Hareketler maç raporları ve videolara göre yaklaşık.'},
 en:{sub:'Seyrantepe · İstanbul · Prototype',tab3d:'3D Stadium',tabPlan:'Seating plan',match:'Matchday',choreo:'Choreo',goal:'Goal!',sound:'Sound',run:'Walk-out',boom:'Open stands',roof:'Roof',night:'Night',env:'Surroundings',chron:'History',info:'What is estimated?',qual:'Quality',qAuto:'Auto',qHigh:'High',qLow:'Low',back:'← Back',save:'Save seat',savedT:'My seats',tribune:'Stand',block:'Block',row:'Row',seat:'Seat',view:'View from seat',rowHas:'Row {r} has {n} seats',snd:'Own sounds',sndNote:'Load your own audio or video files. They stay in this browser only and are never uploaded.',sndKick:'Kick-off (e.g. Üçlü)',sndGoal:'Goal music',test:'Play',del:'Remove',noPlay:'cannot be played',L:'Lower tier',M:'Middle tier',U:'Upper tier',tabMom:'Moments',linkBad:'Please paste a link starting with https://',linkWa:'WhatsApp links usually contain no audio file. Save the voice message to Files and add it above.',linkErr:'This link cannot be played',musEmpty:'No songs yet. Add your own audio files, for example fan chants.',center:'You are on the pitch. Look around and tap a seat.',pick:'Choose a seat',pickSub:'Tap a seat, a block on the plan or here',pickFirst:'Choose a seat first',tDay:'Day',tEve:'Evening',tNight:'Night',gal:'Gallery',galEmpty:'No photos for this block yet. Add your own; they stay in this browser only.',momIntro:'Goals at Rams Park, recreated with 3D figures. Movements approximated from match reports and videos.'}};
let lang='de';try{lang=localStorage.getItem('rp3d.lang')||'de'}catch{}if(!I18N[lang])lang='de';
const L=k=>I18N[lang][k]??I18N.de[k]??k;
function setLang(l){lang=l;try{localStorage.setItem('rp3d.lang',l)}catch{}document.documentElement.lang=l;$('#lang').textContent=l.toUpperCase();
  for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=L(el.dataset.i18n);
  $('#svClose');for(const g of document.querySelectorAll('optgroup'))g.label=L({Unterrang:'L',Mittelrang:'M',Oberrang:'U'}[g.label]||g.label);
  applyQual();$('[data-a=night]').textContent=L({day:'tDay',eve:'tEve',night:'tNight'}[tod]);if(sel){const[k,i]=sel;showInfo(...S[k].ref[i])}}
$('#lang').onclick=()=>setLang({de:'tr',tr:'en',en:'de'}[lang]);
function showInfo(bl,row){const[, ,num]=sel?S[sel[0]].ref[sel[1]]:[];$('#pSum').textContent=`Block ${bl.id} · ${L('row')} ${row} · ${L('seat')} ${num??''}`;$('#pSub').textContent=STANDS[bl.stand].name+' · '+L(bl.tier.key);$('#pInfo').textContent=`${STANDS[bl.stand].name} · ${L(bl.tier.key)} · ${bl.cat} · `+L('rowHas').replace('{r}',row).replace('{n}',bl.rows[row-1])}

/* ---------- Momente: nachgestellte Tore ---------- */
const cr=(a,b,c,d,u)=>.5*(2*b+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u*u*u);
function ballAt(K,t){let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const p1=K[i],p2=K[i+1]||p1,p0=K[i-1]||p1,p3=K[i+2]||p2,u=Math.max(0,Math.min(1,(t-p1[0])/((p2[0]-p1[0])||1)));return[1,2,3].map(j=>cr(p0[j],p1[j],p2[j],p3[j],u))}
function keyAt(K,t){let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const a=K[i],b=K[i+1]||a;let u=Math.max(0,Math.min(1,(t-a[0])/((b[0]-a[0])||1)));u=u*u*(3-2*u);const l=(j)=>(a[j]||0)+((b[j]||0)-(a[j]||0))*u;return[l(1),l(2),l(3),l(4)]}
{const box=$('#momList');box.innerHTML=MOMENTS.map((m,i)=>`<button class="mcard" data-m="${i}"><b>${m.scorer}</b><span>${m.opp} · ${m.date}</span><small>${[m.comp,m.minute?m.minute+'. Minute':'',m.score?'→ '+m.score:''].filter(Boolean).join(' · ')}</small></button>`).join('');
 box.onclick=e=>{const b=e.target.closest('[data-m]');if(b)startMoment(MOMENTS[+b.dataset.m])};
 $('#msList').innerHTML=box.innerHTML;$('#msList').onclick=e=>{const b=e.target.closest('[data-m]');if(b)startMoment(MOMENTS[+b.dataset.m],'seat')};
 $('#seatMom').onclick=()=>{$('#msheet').hidden=!$('#msheet').hidden};$('#msClose').onclick=()=>{$('#msheet').hidden=true}}
function startMoment(m,cam){if(mus.audio)stopMus();const fromSeat=cam==='seat'&&!!sel;setTab('3d');leaveSeat();document.body.classList.add('imm');if(exT)setBoom(false);for(const id of ['#info','#saved','#chron','#snd','#gal'])$(id).hidden=true;
  mom={m,fromSeat,t:0,speed:mom?.speed||1,cam:cam||mom?.cam||'tv',playing:true,goalDone:false,prev:[],look:null,snap:true};
  if(!match)setMatch(true,true);wander.on=false;
  for(const s of rig.st)s.vis=false;m.actors.forEach((a,i)=>rig.kit(i,...KIT[a.team]));
  ball.visible=true;mode='moment';controls.enabled=false;tween=null;marker.visible=false;
  $('#chips').hidden=true;$('#panel').hidden=true;$('#mbar').hidden=true;$('#mpill').hidden=false;$('#mFollow').hidden=$('#pFollow').hidden=true;$('#pTitle').textContent=`${m.scorer} – ${m.opp}`;$('#tags').hidden=false;$('#tags').innerHTML=m.actors.map((a,i)=>a.n?`<span data-i="${i}" class="${a.scorer?'sc':a.team==='gs'?'gs':'op'}">${a.num?a.num+' · ':''}${a.n}</span>`:'').join('');$('#msheet').hidden=true;
  $('#mTitle').textContent=`${m.scorer} – ${m.opp}`;$('#mMeta').textContent=[m.date,m.comp,m.minute?m.minute+'. Minute':'',m.score?'→ '+m.score:''].filter(Boolean).join(' · ');$('#mNote').textContent=m.note;
  $('#mSrc').innerHTML=m.src.map(u=>`<a href="${u}" target="_blank" rel="noopener">Quelle</a>`).join(' ');
  momBoard=m.board[0];drawScreen(performance.now());updMbar();size()}
function stopMoment(){if(!mom)return;fadeOwn('goal',.6);$('#mpill').hidden=true;document.body.classList.remove('imm');const back=mom.fromSeat;mom=null;momBoard=null;$('#mbar').hidden=true;$('#panel').hidden=false;$('#chips').hidden=tab!=='3d';$('#tags').hidden=true;
  for(const s of rig.st)s.vis=false;rig.kit&&wander.base.forEach((b,k)=>rig.kit(k,...KIT[k<11?(k?'gs':'gsgk'):(k>11?'opp':'gk')]));wander.on=match;mode='orbit';if(back&&sel)seatView();else fly(homePos(),new THREE.Vector3(0,12,0),1.2);size()}
function updMbar(){if(!mom)return;$('#mPlay').textContent=$('#pPlay').textContent=mom.playing?'❚❚':(mom.t>=mom.m.dur?'↺':'▶');$('#mSlow').setAttribute('aria-pressed',mom.speed<1);
  for(const b of document.querySelectorAll('[data-cam]'))b.setAttribute('aria-pressed',b.dataset.cam===mom.cam)}
$('#mpill').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!mom)return;
  if(b.id==='pPlay'){if(mom.t>=mom.m.dur){mom.t=0;mom.goalDone=false;momBoard=mom.m.board[0];mom.prev=[]}mom.playing=!mom.playing;updMbar()}
  if(b.id==='pOpen'){$('#mpill').hidden=true;$('#mbar').hidden=false;updMbar();size()}
  if(b.id==='pClose')stopMoment();
  if(b.id==='pFollow'){mom.free=false;b.hidden=true;$('#mFollow').hidden=true}});
$('#mbar').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!mom)return;
  if(b.id==='mPlay'){if(mom.t>=mom.m.dur){fadeOwn('goal',.3);mom.t=0;mom.goalDone=false;momBoard=mom.m.board[0]}mom.playing=!mom.playing}
  if(b.id==='mRe'){fadeOwn('goal',.3);mom.t=0;mom.goalDone=false;mom.playing=true;momBoard=mom.m.board[0];mom.prev=[]}
  if(b.id==='mSlow')mom.speed=mom.speed<1?1:.4;
  if(b.dataset.cam){mom.cam=b.dataset.cam;mom.look=null;mom.snap=true;if(mom.cam==='seat'&&!sel)mom.cam='tv'}
  if(b.id==='mClose')return stopMoment();
  if(b.id==='mFollow'){mom.free=false;b.hidden=true;$('#pFollow').hidden=true}
  if(b.id==='mMin'){$('#mbar').hidden=true;$('#mpill').hidden=false;size();return}
  if(b.id==='mInfo'){$('#mbar').classList.toggle('full');return}
  updMbar()});
const tagV=new THREE.Vector3();
function updMoment(now,dt){if(!mom)return;const m=mom.m;
  if(mom.playing){mom.t+=dt*mom.speed;if(mom.t>=m.dur){mom.t=m.dur;mom.playing=false;fadeOwn('goal');updMbar()}}
  const t=mom.t,[bx,by,bz]=ballAt(m.ball,t),sd=dt*mom.speed;ball.position.set(bx,Math.max(.11,by),bz);ball.rotation.x+=sd*9;
  let sc=null;
  m.actors.forEach((a,i)=>{const s=rig.st[i],[x,z,roll,y]=keyAt(a.k,t),pv=mom.prev[i]||[x,z],sp=sd>0?Math.hypot(x-pv[0],z-pv[1])/sd:0;mom.prev[i]=[x,z];
    const run=sp>1.4;Object.assign(s,{vis:true,x,z,y,roll,swing:Math.min(.95,sp*.13),arms:a.scorer&&t>m.goalT+.25?2.8:0,
      yaw:a.team==='gk'&&!run?Math.atan2(bx-x,bz-z):run?Math.atan2(x-pv[0],z-pv[1]):Math.atan2(bx-x,bz-z)});s.phase+=sd*(2+sp*1.6);if(a.scorer)sc=s});
  if(!mom.goalDone&&t>=m.goalT){mom.goalDone=true;momBoard=m.board[1];goalFx()}
  let P,Lk=new THREE.Vector3(bx,Math.max(.6,by*.6),bz);const cam=mom.cam;
  if(cam==='tor')P=new THREE.Vector3(0,9.5,77);
  else if(cam==='seat'&&sel){const p=seatBase(sel[0],sel[1]);P=new THREE.Vector3(p.x,p.y+1.62,p.z)}
  else if(cam==='spieler'&&sc){P=new THREE.Vector3(sc.x-Math.sin(sc.yaw)*7,3,sc.z-Math.cos(sc.yaw)*7);Lk.set(sc.x+Math.sin(sc.yaw)*4,1.2,sc.z+Math.cos(sc.yaw)*4)}
  else P=new THREE.Vector3(-58,21,Math.max(-30,bz*.85));
  const k=mom.snap?1:1-Math.exp(-dt*(cam==='seat'?30:3));mom.snap=false;camera.position.lerp(P,k);mom.look=(mom.look||Lk.clone()).lerp(Lk,1-Math.exp(-dt*5));if(mom.free){camera.rotation.order='YXZ';camera.rotation.set(mom.pitch,mom.yaw,0)}else camera.lookAt(mom.look);
  for(const el of $('#tags').children){const s=rig.st[+el.dataset.i];tagV.set(s.x,s.y+2.15,s.z).project(camera);el.style.display=tagV.z>1||Math.abs(tagV.x)>1.1||Math.abs(tagV.y)>1.1?'none':'';el.style.transform=`translate(${(tagV.x*.5+.5)*innerWidth}px,${(-tagV.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`}}

/* ---------- Galerie pro Block (eigene Fotos, nur dieser Browser) ---------- */
let galUrls=[];
async function showGal(){if(!sel)return;const bl=S[sel[0]].ref[sel[1]][0];$('#galT').textContent='Galerie · Block '+bl.id;
  galUrls.forEach(u=>URL.revokeObjectURL(u));galUrls=[];let list=[];try{list=(await store.get('photos',bl.id))||[]}catch{}
  $('#galGrid').innerHTML=list.length?list.map((p,i)=>{const u=URL.createObjectURL(p.blob);galUrls.push(u);return `<figure><img src="${u}" alt=""><button data-del="${i}" aria-label="Foto entfernen">×</button></figure>`}).join(''):`<p>${L('galEmpty')}</p>`;
  for(const id of ['#info','#saved','#chron','#snd'])$(id).hidden=true;$('#gal').hidden=false}
$('#pEdit').onclick=()=>{const o=$('#pMore').hidden;$('#pMore').hidden=!o;$('#pEdit').setAttribute('aria-expanded',o)};
$('#galBtn').onclick=()=>{if(!sel)return toast(L('pickFirst'));if(!$('#gal').hidden)return $('#gal').hidden=true;showGal()};$('#galClose').onclick=()=>{$('#gal').hidden=true};
$('#galIn').addEventListener('change',async e=>{if(!sel)return;const bl=S[sel[0]].ref[sel[1]][0];let list=[];try{list=(await store.get('photos',bl.id))||[]}catch{}
  for(const f of e.target.files)if(f.type.startsWith('image/'))list.push({name:f.name,blob:f});try{await store.put('photos',bl.id,list)}catch{}e.target.value='';showGal()});
$('#galGrid').addEventListener('click',async e=>{const b=e.target.closest('[data-del]');if(!b||!sel)return;const bl=S[sel[0]].ref[sel[1]][0];let list=(await store.get('photos',bl.id))||[];list.splice(+b.dataset.del,1);await store.put('photos',bl.id,list);showGal()});

/* Eigenes Logo (nur dieser Browser, wird nirgends hochgeladen) */
async function applyLogo(blob){if(!blob){logoImg=null;logoMat.visible=false;logoMat.needsUpdate=true;drawScreen(performance.now());return}
  try{logoImg=await createImageBitmap(blob);const t=new THREE.CanvasTexture(logoImg);t.colorSpace=THREE.SRGBColorSpace;logoMat.map=t;logoMat.visible=true;logoMat.needsUpdate=true;drawScreen(performance.now())}catch{logoImg=null}}
store.get('photos','__logo').then(v=>{if(v){applyLogo(v.blob);$('#logoName').textContent=v.name}}).catch(()=>{});
$('#logoIn').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;$('#logoName').textContent=f.name;applyLogo(f);try{await store.put('photos','__logo',{name:f.name,blob:f})}catch{}});
$('#allIn').addEventListener('change',async e=>{const fs=[...e.target.files],aud=[];let msg=[];
  for(const f of fs){const n=f.name.toLowerCase();if(f.type.startsWith('image/')){$('#logoName').textContent=f.name;applyLogo(f);store.put('photos','__logo',{name:f.name,blob:f}).catch(()=>{});msg.push('Logo')}
    else aud.push([f,/tor|gol|goal/.test(n)?'goal':/u[cç]l|kick|anpfiff|start/.test(n)?'kick':null])}
  for(const pair of aud)if(!pair[1])pair[1]=aud.some(a=>a[1]==='kick')?'goal':'kick';
  for(const[f,k]of aud){own[k]={name:f.name,blob:f};delete buf[k];store.put('audio',k,own[k]).catch(()=>{});msg.push(k==='kick'?'Anpfiff':'Tor-Musik')}
  showOwn();e.target.value='';toast(msg.length?'Geladen: '+msg.join(', '):'Keine passenden Dateien')});
function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,2600)}
$('#logoDel').onclick=async()=>{try{await store.del('photos','__logo')}catch{}applyLogo(null);$('#logoName').textContent='–'};

/* Stimmung in der Sitzsicht: eigene Lieder (bleiben im Browser) */
const mus={list:[],cur:-1,audio:null,url:null};
store.get('audio','lib').then(v=>{mus.list=v||[];showMus()}).catch(()=>{});
function showMus(){$('#musList').innerHTML=mus.list.length?mus.list.map((t,i)=>`<li><button data-mp="${i}" class="${i===mus.cur&&mus.audio&&!mus.audio.paused?'on':''}">${i===mus.cur&&mus.audio&&!mus.audio.paused?'❚❚':'▶'}</button><span></span><button data-md="${i}" aria-label="Entfernen">×</button></li>`).join(''):`<li class="empty">${L('musEmpty')}</li>`;
  [...$('#musList').querySelectorAll('li span')].forEach((el,i)=>el.textContent=mus.list[i].name.replace(/\.[^.]+$/,''))}
function playMus(i){if(mus.audio){mus.audio.pause();if(mus.url)URL.revokeObjectURL(mus.url)}if(i<0||i>=mus.list.length){mus.cur=-1;mus.audio=null;return showMus()}
  mus.cur=i;const t=mus.list[i];mus.url=t.url?null:URL.createObjectURL(t.blob);mus.audio=new Audio(t.url||mus.url);mus.audio.onerror=()=>toast(L('linkErr'));mus.audio.volume=.9;
  mus.audio.onended=()=>playMus($('#musLoop').checked?(i+1)%mus.list.length:i+1);mus.audio.play().catch(()=>{});startCrowd();showMus()}
function stopMus(){if(mus.audio){mus.audio.pause();if(mus.url)URL.revokeObjectURL(mus.url);mus.audio=null}mus.cur=-1;showMus()}
$('#musList').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.mp){const i=+b.dataset.mp;if(i===mus.cur&&mus.audio){mus.audio.paused?mus.audio.play():mus.audio.pause();showMus()}else playMus(i)}
  if(b.dataset.md){const i=+b.dataset.md;if(i===mus.cur)stopMus();mus.list.splice(i,1);showMus();store.put('audio','lib',mus.list).catch(()=>{})}});
$('#musIn').addEventListener('change',e=>{for(const f of e.target.files)mus.list.push({name:f.name,blob:f});e.target.value='';showMus();store.put('audio','lib',mus.list).catch(()=>{})});
$('#musAll').onclick=()=>playMus(0);
$('#musUrlAdd').onclick=()=>{const u=$('#musUrl').value.trim();if(!/^https?:\/\//i.test(u))return toast(L('linkBad'));if(/whatsapp|wa\.me/i.test(u))toast(L('linkWa'));
  let n=u.split('/').pop().split('?')[0]||'Link';try{n=decodeURIComponent(n)}catch{}mus.list.push({name:n,url:u});$('#musUrl').value='';showMus();store.put('audio','lib',mus.list).catch(()=>{})};$('#musStop').onclick=stopMus;
$('#musCrowd').onchange=e=>{soundOn=e.target.checked;soundOn?startCrowd():stopCrowd()};
$('#musBtn').onclick=()=>{only('#music');showMus()};$('#muClose').onclick=()=>{$('#music').hidden=true};

/* Raumklang: im Innenraum lauter als draußen */
function updCrowdPos(){if(!crowd||!AC)return;const inside=Math.hypot(camera.position.x,camera.position.z)<120&&camera.position.y<60,tgt=inside?.36:.14;
  if(Math.abs(tgt-crowdBase)>.01){crowdBase=tgt;crowd.g.gain.setTargetAtTime(tgt,AC.currentTime,.8)}}

/* Schatten an alle Bauteile */
for(const k of ['L','M','U','roof','fac'])groups[k].traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;o.castShadow=!o.material.transparent&&!o.userData.noCast&&!(o.isInstancedMesh&&o.count>3000)});
for(const f of Object.values(fans))f.m.castShadow=false;

/* Größe + Schleife */
function size(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--ht',$('header').offsetHeight+'px');document.documentElement.style.setProperty('--pb',$('#panel').offsetHeight+'px')}
addEventListener('resize',size);
camera.position.copy(homePos());camera.lookAt(0,12,0);
let last=performance.now();
function frame(now){
  const raw=(now-last)/1000,dt=Math.min(.05,raw),dtT=Math.min(.25,raw);last=now;
  ex+=(exT-ex)*Math.min(1,dt*3.2);if(Math.abs(exT-ex)<.001)ex=exT;
  groups.M.position.y=16*ex;groups.U.position.y=36*ex;groups.roof.position.y=82*ex;groups.fac.visible=ex<.08;
  if(tween){tween.t+=dtT/tween.dur;const k=Math.min(1,tween.t),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
    camera.position.lerpVectors(tween.p0,tween.p1,e);camera.quaternion.slerpQuaternions(tween.q0,tween.q1,e);
    if(k>=1){const t=tween;tween=null;if(t.after)t.after();else{controls.target.copy(t.target);controls.enabled=true}}}
  else if(mode==='orbit')controls.update();
  ledTex.offset.x=(ledTex.offset.x+dt*.025)%1;adsTex.offset.x=(adsTex.offset.x-dt*.02)%1;fanU.uTime.value=now/1000;
  if(goalUntil&&now>goalUntil){goalUntil=0;fanU.uJump.value=.12;drawLed(false)}
  if(now-lastScr>400){lastScr=now;drawScreen(now)}
  updFx(now,dt);updMoment(now,dt);if(window.__envUpd&&env.visible)__envUpd(dt);clouds.rotation.y+=dt*.002;flagU.uTime.value=now/1000;updCrowdPos();
  if(sel&&marker.visible){const p=seatWorld(sel[0],sel[1]);marker.position.set(p.x,p.y+1.6+Math.sin(now/300)*.25,p.z)}
  renderer.render(scene,camera)}
window.__frame=frame;window.__proj=(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera);return[(v.x*.5+.5)*innerWidth,(-v.y*.5+.5)*innerHeight]};
size();
new ResizeObserver(size).observe($('#panel'));
setLang(lang);
window.__bt=Object.fromEntries(blocks.map(b=>[b.id,b.rows.reduce((a,c)=>a+c,0)]));
sT.value='E';fillB();fillR();fillS();$('#pSum').textContent=L('pick');$('#pSub').textContent=L('pickSub');
if(/^#sitz-/i.test(location.hash))fromHash();
renderer.setAnimationLoop(frame);
$('#load').classList.add('off');
}
