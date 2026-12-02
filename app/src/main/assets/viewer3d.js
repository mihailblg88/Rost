/* Рост — 3D-просмотр упражнений. Модель: assets/athlete.js, движок: assets/three.global.js */
(function(){
"use strict";
const T=window.THREE, A=window.ATHLETE;
const S2D=0.0135;                 // метров на единицу 2D-схемы
const STAND_P=[100,105], FLOOR2D=170;
let R=null;                       // {renderer,scene,camera,mesh,bones,...}

function b64(s){ const bin=atob(s), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u.buffer; }

function build(){
  const buf=b64(A.bin), nv=A.nv, nf=A.nf; let o=0;
  const take=(Ctor,n,bytes)=>{ const a=new Ctor(buf.slice(o,o+n*bytes)); o+=n*bytes; return a; };
  const Pq=take(Uint16Array,nv*3,2), Nq=take(Int8Array,nv*3,1), Tq=take(Uint16Array,nv*2,2), I=take(Uint32Array,nf*3,4), SI=take(Uint8Array,nv*4,1), SW=take(Uint8Array,nv*4,1);
  const pos=new Float32Array(nv*3), nor=new Float32Array(nv*3), uv=new Float32Array(nv*2), sw=new Float32Array(nv*4);
  for(let i=0;i<nv;i++) for(let k=0;k<3;k++){ pos[i*3+k]=A.min[k]+Pq[i*3+k]/65535*(A.max[k]-A.min[k]); nor[i*3+k]=Nq[i*3+k]/127; }
  for(let i=0;i<nv*2;i++) uv[i]=Tq[i]/65535;
  for(let i=0;i<nv*4;i++) sw[i]=SW[i]/255;
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.BufferAttribute(pos,3)); g.setAttribute("normal",new T.BufferAttribute(nor,3)); g.setAttribute("uv",new T.BufferAttribute(uv,2));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(Array.from(SI),4)); g.setAttribute("skinWeight",new T.BufferAttribute(sw,4));
  g.setIndex(new T.BufferAttribute(I,1));
  const bones=[], byName={};
  A.bones.forEach(([nm,par,p])=>{ const b=new T.Bone(); b.name=nm; const pp=par>=0?A.bones[par][2]:[0,0,0]; b.position.set(p[0]-pp[0],p[1]-pp[1],p[2]-pp[2]); bones.push(b); byName[nm]=b; if(par>=0) bones[par].add(b); });
  const tex=new T.TextureLoader().load(A.tex); tex.flipY=false; tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshStandardMaterial({map:tex,roughness:0.62,metalness:0,envMapIntensity:0.55});
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace("#include <skinning_pars_vertex>",`#include <skinning_pars_vertex>
      vec4 m2q(mat4 m){ float tr=m[0][0]+m[1][1]+m[2][2]; vec4 q;
        if(tr>0.){ float s=sqrt(tr+1.)*2.; q=vec4((m[1][2]-m[2][1])/s,(m[2][0]-m[0][2])/s,(m[0][1]-m[1][0])/s,.25*s); }
        else if(m[0][0]>m[1][1]&&m[0][0]>m[2][2]){ float s=sqrt(1.+m[0][0]-m[1][1]-m[2][2])*2.; q=vec4(.25*s,(m[1][0]+m[0][1])/s,(m[2][0]+m[0][2])/s,(m[1][2]-m[2][1])/s); }
        else if(m[1][1]>m[2][2]){ float s=sqrt(1.+m[1][1]-m[0][0]-m[2][2])*2.; q=vec4((m[1][0]+m[0][1])/s,.25*s,(m[2][1]+m[1][2])/s,(m[2][0]-m[0][2])/s); }
        else { float s=sqrt(1.+m[2][2]-m[0][0]-m[1][1])*2.; q=vec4((m[2][0]+m[0][2])/s,(m[2][1]+m[1][2])/s,.25*s,(m[0][1]-m[1][0])/s); }
        return q; }
      vec4 qmul(vec4 a,vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz)); }
      void dqb(mat4 m,float w,vec4 q0,inout vec4 r,inout vec4 d){ vec4 q=m2q(m); if(dot(q,q0)<0.) w=-w; vec4 e=.5*qmul(vec4(m[3].xyz,0.),q); r+=w*q; d+=w*e; }`);
    sh.vertexShader=sh.vertexShader.replace("#include <skinnormal_vertex>",`
      vec4 q0=m2q(boneMatX); vec4 dqR=vec4(0.), dqD=vec4(0.);
      dqb(boneMatX,skinWeight.x,q0,dqR,dqD); dqb(boneMatY,skinWeight.y,q0,dqR,dqD); dqb(boneMatZ,skinWeight.z,q0,dqR,dqD); dqb(boneMatW,skinWeight.w,q0,dqR,dqD);
      float dqL=length(dqR); dqR/=dqL; dqD/=dqL;
      objectNormal=objectNormal+2.*cross(dqR.xyz,cross(dqR.xyz,objectNormal)+dqR.w*objectNormal);`);
    sh.vertexShader=sh.vertexShader.replace("#include <skinning_vertex>",`
      transformed=transformed+2.*cross(dqR.xyz,cross(dqR.xyz,transformed)+dqR.w*transformed)+2.*(dqR.w*dqD.xyz-dqD.w*dqR.xyz+cross(dqR.xyz,dqD.xyz));`);
  };
  const mesh=new T.SkinnedMesh(g,mat); mesh.castShadow=true; mesh.receiveShadow=true; mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones)); mesh.frustumCulled=false;
  // направления костей в покое
  const J={}; A.bones.forEach(([nm,,p])=>J[nm]=new T.Vector3(...p));
  const CH={Hips:"Spine",Spine:"Spine1",Spine1:"Spine2",Spine2:"Neck",Neck:"Head",Head:"HeadTop_End"};
  ["Left","Right"].forEach(s=>Object.assign(CH,{[s+"Shoulder"]:s+"Arm",[s+"Arm"]:s+"ForeArm",[s+"ForeArm"]:s+"Hand",[s+"Hand"]:s+"HandEnd",[s+"UpLeg"]:s+"Leg",[s+"Leg"]:s+"Foot",[s+"Foot"]:s+"ToeBase",[s+"ToeBase"]:s+"Toe_End"}));
  const rest={}; for(const k in CH) rest[k]=J[CH[k]].clone().sub(J[k]).normalize();
  const curlAxis={};
  ["Left","Right"].forEach(s=>{ const d=J[s+"HandEnd"].clone().sub(J[s+"Hand"]).normalize(); const med=new T.Vector3(s==="Left"?-1:1,0,0); curlAxis[s]=new T.Vector3().crossVectors(d,med).normalize(); });
  return {mesh,bones,byName,rest,J,curlAxis};
}

function dumbbell(){
  const g=new T.Group(), m=new T.MeshStandardMaterial({color:0x2b2b2b,roughness:.35,metalness:.7});
  const h=new T.Mesh(new T.CylinderGeometry(.014,.014,.16,12),m); h.rotation.z=Math.PI/2; g.add(h);
  [-.07,.07].forEach(x=>{const p=new T.Mesh(new T.CylinderGeometry(.045,.045,.035,6),m); p.rotation.z=Math.PI/2; p.position.x=x; g.add(p);});
  g.traverse(o=>{if(o.isMesh) o.castShadow=true;});
  return g;
}
function to3(x2,y2,front){ return front? new T.Vector3((x2-100)*S2D,(FLOOR2D-y2)*S2D,0) : new T.Vector3(0,(FLOOR2D-y2)*S2D,(x2-100)*S2D); }

function init(host){
  if(!R){
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true}); renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
    renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFShadowMap;
    const scene=new T.Scene();
    // мягкое окружение «студия»
    const env=new T.Scene(), eb=new T.Mesh(new T.SphereGeometry(10,24,16),new T.MeshBasicMaterial({color:0x6d6d6d,side:T.BackSide})); env.add(eb);
    [[0,8,0,6,0xffffff,3],[6,3,4,4,0xfff1e6,2.2],[-6,2,-3,4,0xe6efff,1.4]].forEach(([x,y,z,s,c,k])=>{ const q=new T.Mesh(new T.PlaneGeometry(s,s),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide})); q.position.set(x,y,z); q.lookAt(0,0,0); env.add(q); });
    const pm=new T.PMREMGenerator(renderer); scene.environment=pm.fromScene(env,0.04).texture; pm.dispose();
    scene.add(new T.HemisphereLight(0xffffff,0x9a8f86,0.55));
    const d=new T.DirectionalLight(0xfff4ea,2.4); d.position.set(1.6,3.4,2.2); d.castShadow=true;
    d.shadow.mapSize.set(1024,1024); Object.assign(d.shadow.camera,{left:-1.6,right:1.6,top:2.6,bottom:-1,near:.5,far:8}); d.shadow.bias=-0.0006; d.shadow.normalBias=0.02; d.shadow.radius=4; scene.add(d);
    const rim=new T.DirectionalLight(0xdfe9ff,1.1); rim.position.set(-2.2,2.2,-2.5); scene.add(rim);
    const floor=new T.Mesh(new T.CircleGeometry(1.8,64),new T.MeshStandardMaterial({color:0xe9e6e1,roughness:.95})); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);
    const camera=new T.PerspectiveCamera(32,1,.05,30);
    const M=build(); scene.add(M.mesh);
    const dbR=dumbbell(), dbL=dumbbell(); props0=null; M.byName.RightHand.add(dbR); M.byName.LeftHand.add(dbL);
    [dbR,dbL].forEach((g,i)=>{const h=i?M.byName.LeftHand:M.byName.RightHand, e=M.J[(i?"Left":"Right")+"HandEnd"], w=M.J[(i?"Left":"Right")+"Hand"]; g.position.copy(e.clone().sub(w).multiplyScalar(.45));});
    const props=new T.Group(); scene.add(props);
    R={renderer,scene,camera,M,props,dbR,dbL,yaw:0,pitch:.12,dist:4.2};
    const el=renderer.domElement; el.style.touchAction="none";
    el.addEventListener("webglcontextlost",e=>{ e.preventDefault(); cancelAnimationFrame(raf); const host=el.parentNode; R=null; skel=null; if(cur&&host){ const c=cur; cur=null; setTimeout(()=>window.Rost3D.show(host,c.pose,c.front,c.id),50); } },false); el.style.width="100%"; el.style.display="block";
    let dn=null;
    el.addEventListener("pointerdown",e=>{dn=[e.clientX,e.clientY,R.yaw,R.pitch];el.setPointerCapture(e.pointerId);});
    el.addEventListener("pointermove",e=>{ if(!dn) return; R.yaw=dn[2]-(e.clientX-dn[0])*0.01; R.pitch=Math.max(-.2,Math.min(1.2,dn[3]+(e.clientY-dn[1])*0.006)); R.userMoved=true; });
    el.addEventListener("pointerup",()=>dn=null); el.addEventListener("pointercancel",()=>dn=null);
  }
  host.innerHTML=""; host.appendChild(R.renderer.domElement);
  const w=host.clientWidth||320, h=Math.round(w*1.05);
  R.renderer.setSize(w,h,false); R.renderer.domElement.style.height=h+"px"; R.camera.aspect=w/h; R.camera.updateProjectionMatrix();
}

/* ---- поза из 2D-схемы ---- */
const qTmp=new T.Quaternion(), qPar=new T.Quaternion(), vA=new T.Vector3();
function dirs(P,front){
  const D={}, v=(a,b,lat)=>{ if(!P[a]||!P[b]) return null; const dx=P[b][0]-P[a][0], dy=P[b][1]-P[a][1];
    const L=Math.hypot(dx,dy)||1;
    return (front? new T.Vector3(dx,-dy,0) : new T.Vector3((lat||0)*L,-dy,dx)).normalize(); };
  const torso=v("p","n"); ["Hips","Spine","Spine1","Spine2"].forEach(k=>D[k]=torso);
  D.Neck=v("n","h")||torso; D.Head=D.Neck;
  // ближние (в профиль) = правые; на виде спереди: левая часть экрана = правая сторона тела
  const far=s=>P[s+"2"]?s+"2":s;
  if(front){
    D.RightArm=v("n","e"); D.RightForeArm=v("e","w"); D.LeftArm=v("n",far("e")); D.LeftForeArm=v(far("e"),far("w"));
    D.RightUpLeg=v("p","k"); D.RightLeg=v("k","f"); D.LeftUpLeg=v("p",far("k")); D.LeftLeg=v(far("k"),far("f"));
  } else {
    D.RightArm=v("n","e",-.2); D.RightForeArm=v("e","w",-.12);
    D.LeftArm=P.e2?v("n","e2",.2):v("n","e",.2); D.LeftForeArm=P.e2?v("e2","w2",.12):v("e","w",.12);
    D.RightUpLeg=v("p","k",-.06); D.RightLeg=v("k","f",-.03);
    D.LeftUpLeg=P.k2?v("p","k2",.06):v("p","k",.06); D.LeftLeg=P.k2?v("k2","f2",.03):v("k","f",.03);
    if(P.t){ D.RightFoot=D.LeftFoot=v("f","t"); }
  }
  // стопы стоят ровно, если нога на полу
  const flat=(f)=>P[f]&&P[f][1]>158&&!(P.p&&P.p[1]>140);
  if(R&&R.plank){ const fw=new T.Vector3(0,-0.25,1).normalize(); D.RightHand=D.LeftHand=fw; }
  if(!D.RightFoot&&flat("f")) D.RightFoot="rest";
  if(!D.LeftFoot&&flat(far("f"))) D.LeftFoot="rest";
  return D;
}
function applyPose(P,front){
  const M=R.M, D=dirs(P,front);
  const order=["Hips","Spine","Spine1","Spine2","Neck","Head","LeftShoulder","LeftArm","LeftForeArm","LeftHand","LeftFingers","RightShoulder","RightArm","RightForeArm","RightHand","RightFingers","LeftUpLeg","LeftLeg","LeftFoot","LeftToeBase","RightUpLeg","RightLeg","RightFoot","RightToeBase"];
  const world={};
  order.forEach(nm=>{
    const b=M.byName[nm], par=b.parent&&b.parent.isBone?b.parent.name:null;
    const pw=par?world[par]:new T.Quaternion();
    let qw;
    const d=D[nm];
    if(/Shoulder$/.test(nm)){
      const arm=D[nm.replace("Shoulder","Arm")];
      const elev=arm?Math.acos(Math.max(-1,Math.min(1,-arm.y))):0;   // 0 — рука вниз, π — вверх
      const fwd=arm?Math.max(0,arm.z):0;
      const lift=Math.max(0,elev-1.0)*0.32, prot=fwd*0.18, sg=nm[0]==="L"?1:-1;
      qw=pw.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0,-sg*prot,sg*lift)));
    }
    else if(/Fingers$/.test(nm)){
      const s=nm.startsWith("Left")?"Left":"Right";
      const grip=R.grip?(R.grip[s]||0):0;
      qw=pw.clone().multiply(new T.Quaternion().setFromAxisAngle(M.curlAxis[s],grip));
    }
    else if(d==="rest") qw=new T.Quaternion();
    else if(d) qw=new T.Quaternion().setFromUnitVectors(M.rest[nm],d);
    else qw=pw.clone();
    world[nm]=qw;
    b.quaternion.copy(pw.clone().invert().multiply(qw));
  });
  // корень
  const p=P.p, base=M.J.Hips;
  const off=front? new T.Vector3((p[0]-STAND_P[0])*S2D,-(p[1]-STAND_P[1])*S2D,0) : new T.Vector3(0,-(p[1]-STAND_P[1])*S2D,(p[0]-STAND_P[0])*S2D);
  M.byName.Hips.position.copy(base).add(off);
  M.mesh.updateMatrixWorld(true);
  if(R.plank){ // повернуть тело вокруг носков, чтобы ладони легли на пол
    const t1=new T.Vector3(), t2=new T.Vector3(), h1=new T.Vector3(), h2=new T.Vector3();
    M.byName.LeftToe_End.getWorldPosition(t1); M.byName.RightToe_End.getWorldPosition(t2); M.byName.LeftFingers.getWorldPosition(h1); M.byName.RightFingers.getWorldPosition(h2);
    const pv=t1.add(t2).multiplyScalar(.5), hd=h1.add(h2).multiplyScalar(.5);
    const ang=Math.atan2(hd.y-pv.y-0.03,hd.z-pv.z);
    const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),ang), hp=M.byName.Hips;
    hp.position.sub(pv).applyQuaternion(q).add(pv); hp.quaternion.premultiply(q);
    M.mesh.updateMatrixWorld(true);
  }
}
function lowestY(){
  const m=R.M.mesh, v=new T.Vector3(), n=m.geometry.attributes.position.count; let mn=1e9;
  for(let i=0;i<n;i+=13){ m.getVertexPosition(i,v); if(v.y<mn) mn=v.y; }
  return mn;
}
function handY(){ const a=new T.Vector3(), b=new T.Vector3(); R.M.byName.RightHand.getWorldPosition(a); R.M.byName.LeftHand.getWorldPosition(b); return (a.y+b.y)/2; }

function buildProps(pr,front){
  const g=R.props; while(g.children.length){ const o=g.children[0]; g.remove(o); o.traverse(x=>{ if(x.geometry) x.geometry.dispose(); }); }
  const gray=new T.MeshStandardMaterial({color:0xbdbdbd,roughness:.8}), dark=new T.MeshStandardMaterial({color:0x555555,roughness:.4,metalness:.5});
  let bar=null;
  pr.forEach(x=>{
    if(x.startsWith("bar:")){ const y=2.45; bar=y;
      const c=new T.Mesh(new T.CylinderGeometry(.016,.016,1.4,16),dark); c.rotation.z=Math.PI/2; c.position.set(0,y,0); g.add(c);
      [-.7,.7].forEach(xx=>{const s=new T.Mesh(new T.BoxGeometry(.05,y+0.3,.05),gray); s.position.set(xx,(y+0.3)/2,0); g.add(s);});
    } else if(x.startsWith("bench:")){ const [bx,by,bw,bh]=x.slice(6).split(",").map(Number);
      const a=to3(bx,by,front), b=to3(bx+bw,by+bh,front);
      const box=new T.Mesh(new T.BoxGeometry(front?Math.abs(b.x-a.x):0.42,Math.abs(a.y-b.y),front?0.42:Math.abs(b.z-a.z)),gray);
      box.position.set(front?(a.x+b.x)/2:(x.includes("128,")?0.18:0),(a.y+b.y)/2,front?0:(a.z+b.z)/2); g.add(box);
    } else if(x==="table"){ const a=to3(58,76), b=to3(168,82);
      const top=new T.Mesh(new T.BoxGeometry(0.9,0.04,b.z-a.z),gray); top.position.set(0,(a.y+b.y)/2,(a.z+b.z)/2); g.add(top);
      [[-.4,a.z+.05],[.4,a.z+.05],[-.4,b.z-.05],[.4,b.z-.05]].forEach(([xx,zz])=>{const l=new T.Mesh(new T.BoxGeometry(.04,a.y,.04),gray); l.position.set(xx,a.y/2,zz); g.add(l);});
    }
  });
  R.dbR.visible=pr.includes("db"); R.dbL.visible=pr.includes("db")&&!ONE_DB[R.curId];
  const holds=s=>(s==="Right"?R.dbR.visible:R.dbL.visible)||pr.some(x=>x.startsWith("bar:"))||R.curId==="row_bw";
  const flatHand={pushup:1,pushup_n:1,pike:1,row:0};
  R.grip={Left:flatHand[R.curId]?0.05:holds("Left")?1.25:0.35, Right:flatHand[R.curId]?0.05:holds("Right")?1.25:0.35};
  if(R.curId==="row") R.grip.Left=0.1;
  g.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } });
  return bar;
}

let raf=0, cur=null, props0;
let skel=null;
function buildSkel(){
  const g=new T.Group(), M=R.M, mb=new T.MeshStandardMaterial({color:0xf2efe6,roughness:.55}), mj=new T.MeshStandardMaterial({color:0xc23b2e,roughness:.5});
  const links=[]; const CH={};
  A.bones.forEach(([nm,par])=>{ if(par>=0) (CH[A.bones[par][0]]=CH[A.bones[par][0]]||[]).push(nm); });
  const thick=n=>/Spine|Hips/.test(n)?.035:/UpLeg|Leg$/.test(n)?.03:/Arm$|Neck/.test(n)?.024:/ForeArm/.test(n)?.02:.015;
  A.bones.forEach(([nm])=>{ (CH[nm]||[]).forEach(c=>{ if(/Shoulder/.test(c)&&nm==="Spine2"){} const m=new T.Mesh(new T.CylinderGeometry(1,1,1,10),mb); m.userData={a:nm,b:c,r:thick(nm)}; g.add(m); links.push(m); }); });
  const joints=[]; A.bones.forEach(([nm])=>{ if(/End|Toe_End/.test(nm)) return; const s=new T.Mesh(new T.SphereGeometry(/Head$/.test(nm)?0.0:/Hips|Spine/.test(nm)?.04:.032,14,10),mj); s.userData.b=nm; g.add(s); joints.push(s); });
  const head=new T.Mesh(new T.SphereGeometry(.1,20,16),mb); head.scale.set(.85,1.05,1); g.add(head);
  return {g,links,joints,head};
}
const va=new T.Vector3(), vb=new T.Vector3(), up=new T.Vector3(0,1,0);
function updSkel(){
  const M=R.M;
  skel.links.forEach(m=>{ M.byName[m.userData.a].getWorldPosition(va); M.byName[m.userData.b].getWorldPosition(vb);
    const d=vb.clone().sub(va), L=d.length(); m.position.copy(va).addScaledVector(d,.5); m.scale.set(m.userData.r,L,m.userData.r); m.quaternion.setFromUnitVectors(up,d.normalize()); });
  skel.joints.forEach(s=>M.byName[s.userData.b].getWorldPosition(s.position));
  M.byName.Head.getWorldPosition(va); M.byName.HeadTop_End.getWorldPosition(vb); skel.head.position.copy(va).lerp(vb,.45); skel.head.quaternion.setFromUnitVectors(up,vb.clone().sub(va).normalize());
}
const ONE_DB={goblet:1,row:1,ext:1};
window.Rost3D={

  show(host,pose,front,id){
    init(host); R.curId=id; R.plank={pushup:1,pushup_n:1,pike:1}[id]||0; R.mode=window.ROST_MODE||"skin";
    const bar=buildProps(pose.pr,front);
    // смещения по высоте для крайних поз
    const ground=P=>{ applyPose(P,front); return bar!=null? bar-0.02-handY() : -lowestY(); };
    const keys=[...new Set([...Object.keys(pose.A),...Object.keys(pose.B)])];
    const gB=ground(pose.B), gA=ground(pose.A);
    if(id==="row"){ // скамья под опорной рукой
      const hp=new T.Vector3(); R.M.byName.LeftHand.getWorldPosition(hp); hp.y+=gA;
      R.props.children.forEach(o=>{ if(o.geometry&&o.geometry.type==="BoxGeometry"){ o.geometry.dispose(); o.geometry=new T.BoxGeometry(0.4,hp.y-0.05,0.5); o.position.set(hp.x,(hp.y-0.05)/2,hp.z+0.12); } });
    }
    const lying=pose.A.p&&pose.A.p[1]>130;
    R.yaw=front?0.35:(-Math.PI/2+0.45); R.pitch=lying?0.45:0.12; R.dist=lying?3.6:(bar!=null?5.6:4.3); R.userMoved=false;
    cur={pose,front,id,keys,gA,gB,ty:lying?0.35:(bar!=null?1.3:0.85),t0:performance.now()};
    cancelAnimationFrame(raf);
    const frame=now=>{
      if(!cur) return;
      const ph=((now-cur.t0)%2600)/2600;
      let k=ph<0.15?0:ph<0.5?(ph-0.15)/0.35:ph<0.65?1:1-(ph-0.65)/0.35; k=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
      const P={}; cur.keys.forEach(j=>{const a=pose.A[j]||pose.B[j], b=pose.B[j]||pose.A[j]; P[j]=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];});
      applyPose(P,front);
      R.M.byName.Hips.position.y+=cur.gA+(cur.gB-cur.gA)*k;
      const ty=cur.ty, c=R.camera;
      c.position.set(Math.sin(R.yaw)*Math.cos(R.pitch)*R.dist, ty+Math.sin(R.pitch)*R.dist, Math.cos(R.yaw)*Math.cos(R.pitch)*R.dist);
      c.lookAt(0,ty,0);
      if(R.mode==="skel"){ if(!skel){ skel=buildSkel(); R.scene.add(skel.g);} skel.g.visible=true; R.M.mesh.material.visible=false; updSkel(); }
      else { R.M.mesh.material.visible=true; if(skel) skel.g.visible=false; }
      R.renderer.render(R.scene,c);
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
  },
  stop(){ cur=null; cancelAnimationFrame(raf); },
  mode(m){ if(R) R.mode=m; }
};
})();
