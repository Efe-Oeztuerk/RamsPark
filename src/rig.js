// Einfache Spielerfiguren mit Lauf- und Jubelanimation (InstancedMesh pro Körperteil)
export function makeRig(THREE,n){
  const mat=new THREE.MeshStandardMaterial({roughness:.75,metalness:0}),g=new THREE.Group();
  const mk=geo=>{const m=new THREE.InstancedMesh(geo,mat,n);m.castShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);g.add(m);return m};
  const half=a=>new THREE.CylinderGeometry(.2,.23,.6,8,1,false,a,Math.PI);
  const P={tL:mk(half(0)),tR:mk(half(Math.PI)),head:mk(new THREE.SphereGeometry(.12,10,8)),
    lL:mk(new THREE.BoxGeometry(.15,.9,.17).translate(0,-.45,0)),lR:mk(new THREE.BoxGeometry(.15,.9,.17).translate(0,-.45,0)),
    aL:mk(new THREE.BoxGeometry(.09,.62,.1).translate(0,-.31,0)),aR:mk(new THREE.BoxGeometry(.09,.62,.1).translate(0,-.31,0))};
  const st=Array.from({length:n},()=>({x:0,y:0,z:0,yaw:0,roll:0,phase:Math.random()*6,swing:0,arms:0,vis:false}));
  const M=new THREE.Matrix4(),W=new THREE.Matrix4(),T=new THREE.Matrix4(),R=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),Z=new THREE.Matrix4().makeScale(0,0,0),C=new THREE.Color();
  const put=(m,i,ox,oy,oz,ax)=>{W.copy(M).multiply(T.makeTranslation(ox,oy,oz));if(ax)W.multiply(R.makeRotationX(ax));m.setMatrixAt(i,W)};
  function kit(i,a,b,shorts,skin=0x8a5a3c){const c=(m,h)=>m.setColorAt(i,C.setHex(h));c(P.tL,a);c(P.aL,a);c(P.tR,b);c(P.aR,b);c(P.lL,shorts);c(P.lR,shorts);c(P.head,skin);
    for(const m of Object.values(P))m.instanceColor.needsUpdate=true}
  for(let i=0;i<n;i++)kit(i,0xffffff,0xffffff,0x222222);
  function update(){for(let i=0;i<n;i++){const s=st[i];
    if(!s.vis){for(const m of Object.values(P))m.setMatrixAt(i,Z);continue}
    M.compose(V.set(s.x,s.y,s.z),Q.setFromEuler(E.set(0,s.yaw,0)),S);if(s.roll)M.multiply(R.makeRotationZ(s.roll));
    const sw=Math.sin(s.phase)*s.swing,arm=s.arms?-s.arms:-sw*.8;
    put(P.tL,i,0,1.2,0);put(P.tR,i,0,1.2,0);put(P.head,i,0,1.66,0);
    put(P.lL,i,.09,.92,0,sw);put(P.lR,i,-.09,.92,0,-sw);
    put(P.aL,i,.27,1.45,0,s.arms?-s.arms:arm);put(P.aR,i,-.27,1.45,0,s.arms?-s.arms:-arm)}
    for(const m of Object.values(P))m.instanceMatrix.needsUpdate=true}
  return {group:g,st,kit,update};
}
