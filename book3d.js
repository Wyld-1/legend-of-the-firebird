(function(){
'use strict';
var T=window.THREE,api={ok:false,ready:false};
window.Book3D=api;
if(!T)return;
api.ok=true;
var canvas,renderer,scene,camera,pitchG,yawG,ribMesh=null,ribMat=null,fitFn,tapCb,raf=0,running=false,hpx=1,lastT=0;
var Wb=1,Hb=1.6176,D=0.182,tb=0.02,ts=0.02,ins=0.012;
var st={yaw:0.55,pitch:0.2,zoom:1.5,yawV:0,auto:true,drag:false,tw:null};
var IDLE_ZOOM=1.5;

var RW=0.06;
function velvetTex(){
  var c=document.createElement('canvas');c.width=128;c.height=256;var g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,128,0);
  gr.addColorStop(0,'#3e0b0a');gr.addColorStop(.14,'#5e1513');gr.addColorStop(.5,'#7a201c');gr.addColorStop(.86,'#5e1513');gr.addColorStop(1,'#3e0b0a');
  g.fillStyle=gr;g.fillRect(0,0,128,256);
  var id=g.getImageData(0,0,128,256),d=id.data;
  for(var i=0;i<d.length;i+=4){var n=(Math.random()-.5)*16;d[i]=Math.max(0,Math.min(255,d[i]+n));d[i+1]=Math.max(0,Math.min(255,d[i+1]+n*.5));d[i+2]=Math.max(0,Math.min(255,d[i+2]+n*.5));}
  g.putImageData(id,0,0);
  var sh=g.createLinearGradient(0,0,128,0);sh.addColorStop(0,'rgba(255,150,120,.16)');sh.addColorStop(.08,'rgba(255,170,140,0)');sh.addColorStop(.92,'rgba(255,170,140,0)');sh.addColorStop(1,'rgba(255,150,120,.16)');
  g.fillStyle=sh;g.fillRect(0,0,128,256);
  var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;
}
// velvet strip of width RW and thickness RT along a path in the (y,z) plane; each row is [y,z,dyRight]
var RT=0.007;
function ribbonGeo(zp){
  var yt=Hb/2-ins,e=0.0018,P=[],dir=zp>=0?1:-1,L=Math.abs(zp),rr=Math.min(0.010,L),i,k;
  P.push([yt+e,0,0]);
  if(L>0.001){
    if(L>rr+1e-4)P.push([yt+e,zp-dir*rr,0]);
    var zc=zp-dir*rr,yc=yt+e-rr;
    for(k=1;k<=5;k++){var a=k/5*Math.PI/2;P.push([yc+rr*Math.cos(a),zc+dir*rr*Math.sin(a),0]);}
  }else{zp=0;}
  P.push([-yt,zp,0]);
  P.push([-yt-0.06,zp+0.003,0]);
  P.push([-0.923,zp+0.006,0.03]);
  var n=P.length,pos=[],uv=[],idx=[],len=[0],tot=0,Nn=[];
  for(i=1;i<n;i++){tot+=Math.sqrt(Math.pow(P[i][0]-P[i-1][0],2)+Math.pow(P[i][1]-P[i-1][1],2));len.push(tot);}
  for(i=0;i<n;i++){
    var p0=P[Math.max(0,i-1)],p1=P[Math.min(n-1,i+1)],ty=p1[0]-p0[0],tz=p1[1]-p0[1],l=Math.sqrt(ty*ty+tz*tz)||1;
    Nn.push([-tz/l,ty/l]);
  }
  var h=RT/2;
  for(i=0;i<n;i++){
    var v=tot>0?len[i]/tot:0,yb=P[i][0],zb=P[i][1],dr=P[i][2],nn=Nn[i];
    var yf=yb+nn[0]*h,zf=zb+nn[1]*h,yk=yb-nn[0]*h,zk=zb-nn[1]*h;
    pos.push(-RW/2,yf,zf, RW/2,yf+dr,zf, -RW/2,yk,zk, RW/2,yk+dr,zk);
    uv.push(0,1-v, 1,1-v, 0,1-v, 1,1-v);
    if(i>0){
      var o=(i-1)*4,q=i*4;
      idx.push(o,o+1,q, o+1,q+1,q,          // front face
               o+2,q+2,o+3, o+3,q+2,q+3,    // back face
               o,q,o+2, o+2,q,q+2,          // left edge
               o+1,o+3,q+1, o+3,q+3,q+1);   // right edge
    }
  }
  idx.push(0,1,2, 1,3,2);                        // top end
  var t=(n-1)*4;idx.push(t,t+2,t+1, t+1,t+2,t+3); // bottom end
  var g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function edgeTex(vertical){
  var c=document.createElement('canvas');c.width=256;c.height=256;var g=c.getContext('2d');
  var gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#ecca78');gr.addColorStop(.5,'#c99c3c');gr.addColorStop(1,'#a67a26');
  g.fillStyle=gr;g.fillRect(0,0,256,256);g.strokeStyle='rgba(84,50,8,.38)';g.lineWidth=1;
  for(var i=0;i<256;i+=4){g.beginPath();if(vertical){g.moveTo(i+.5,0);g.lineTo(i+.5,256);}else{g.moveTo(0,i+.5);g.lineTo(256,i+.5);}g.stroke();}
  var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;
}
function tex(url){
  var t=new T.TextureLoader().load(url);t.encoding=T.sRGBEncoding;
  t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;
}
function leatherMat(map){return new T.MeshStandardMaterial({map:map,roughness:.78,metalness:0});}
api.init=function(cv,fit,onTap){
  canvas=cv;fitFn=fit;tapCb=onTap;
  try{renderer=new T.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});}catch(e){api.ready=false;return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputEncoding=T.sRGBEncoding;
  scene=new T.Scene();
  camera=new T.PerspectiveCamera(30,1,0.1,50);
  scene.add(new T.AmbientLight(0xffffff,.55));
  var key=new T.DirectionalLight(0xfff1e0,.52);key.position.set(-2,3,4);scene.add(key);
  var rim=new T.DirectionalLight(0xffb070,.35);rim.position.set(3,1,-3);scene.add(rim);
  scene.add(new T.HemisphereLight(0xffffff,0x553322,.12));
  var front=tex('cover-front.jpg'),back=tex('cover-back.jpg'),spine=tex('spine.jpg'),board=tex('cover-board.jpg');
  var side=leatherMat(board);side.color=new T.Color(0xc89a86);
  var fm=leatherMat(front),bm=leatherMat(back),sm=leatherMat(spine);
  pitchG=new T.Group();yawG=new T.Group();pitchG.add(yawG);scene.add(pitchG);
  // boards
  var fb=new T.Mesh(new T.BoxGeometry(Wb,Hb,tb),[side,side,side,side,fm,side]);fb.position.z=D/2-tb/2;yawG.add(fb);
  var bk=new T.Mesh(new T.BoxGeometry(Wb,Hb,tb),[side,side,side,side,side,bm]);bk.position.z=-D/2+tb/2;yawG.add(bk);
  // spine
  var sp=new T.Mesh(new T.BoxGeometry(ts,Hb,D-0.004),[side,side,side,side,side,side]);
  sp.material=[side,sm,side,side,side,side];sp.position.x=-Wb/2+ts/2-0.0006;yawG.add(sp);
  // page block with gold edges
  var gv=new T.MeshPhongMaterial({map:edgeTex(true),shininess:70,specular:0x8a6a22});
  var gh=new T.MeshPhongMaterial({map:edgeTex(false),shininess:70,specular:0x8a6a22});
  var inner=new T.MeshStandardMaterial({color:0x6b3a24,roughness:.9});
  var pw=Wb-ts-ins;
  var pg=new T.Mesh(new T.BoxGeometry(pw,Hb-2*ins,D-2*tb),[gv,inner,gh,gh,inner,inner]);
  pg.position.x=(ts-ins)/2;yawG.add(pg);
  // ribbon bookmark (velvet): attached mid-thickness at the head of the spine, bends across the top
  // edge to the depth of the page it marks, runs down between the pages and hangs out of the bottom.
  try{
    ribMat=new T.MeshLambertMaterial({map:velvetTex(),side:T.DoubleSide});
    ribMesh=new T.Mesh(ribbonGeo(0),ribMat);
    ribMesh.position.x=-0.445;
    yawG.add(ribMesh);
  }catch(err){ribMesh=null;}
  // input
  var down=null;
  canvas.addEventListener('pointerdown',function(e){
    st.drag=true;st.auto=false;st.yawV=0;st.tw=null;canvas.setPointerCapture(e.pointerId);
    down={x:e.clientX,y:e.clientY,t:performance.now(),lx:e.clientX,ly:e.clientY,moved:false};
    wrapTouched();
  });
  canvas.addEventListener('pointermove',function(e){
    if(!st.drag||!down)return;
    var dx=e.clientX-down.lx,dy=e.clientY-down.ly;down.lx=e.clientX;down.ly=e.clientY;
    if(Math.abs(e.clientX-down.x)+Math.abs(e.clientY-down.y)>8)down.moved=true;
    st.yaw+=dx*0.009;st.pitch=Math.max(-0.7,Math.min(0.7,st.pitch+dy*0.005));st.yawV=dx*0.009;
  });
  function up(e){
    if(!st.drag)return;st.drag=false;
    if(down&&!down.moved&&performance.now()-down.t<400&&tapCb)tapCb();
    down=null;
  }
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',function(){st.drag=false;down=null;});
  window.addEventListener('resize',api.resize);
  api.resize();api.ready=true;
};
function wrapTouched(){var w=document.getElementById('wrap');if(w)w.classList.add('touched');}
function fitDist(){
  var dom=fitFn?fitFn():hpx*.6;if(!dom||dom<10)dom=hpx*.6;
  var tn=Math.tan(camera.fov*Math.PI/360);
  return D/2+Hb*hpx/(2*dom*tn);
}
api.resize=function(){
  if(!renderer)return;var r=canvas.getBoundingClientRect();
  if(r.width<2||r.height<2)return;
  renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();hpx=r.height;
  render();
};
function render(){
  if(!renderer)return;
  yawG.rotation.y=st.yaw;pitchG.rotation.x=st.pitch;
  camera.position.set(0,0,fitDist()*st.zoom);camera.lookAt(0,0,0);
  renderer.render(scene,camera);
}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;}
function tween(to,ms){
  return new Promise(function(res){
    st.tw={t0:performance.now(),ms:ms,from:{yaw:st.yaw,pitch:st.pitch,zoom:st.zoom},to:to,res:res};
    if(!running)api.run(true);
  });
}
function frame(now){
  if(!running)return;raf=requestAnimationFrame(frame);
  var dt=Math.min(50,now-(lastT||now));lastT=now;
  if(st.tw){
    var p=Math.min(1,(now-st.tw.t0)/st.tw.ms),e=ease(p),f=st.tw.from,t=st.tw.to;
    st.yaw=f.yaw+(t.yaw-f.yaw)*e;st.pitch=f.pitch+(t.pitch-f.pitch)*e;st.zoom=f.zoom+(t.zoom-f.zoom)*e;
    if(p>=1){var r=st.tw.res;st.tw=null;r();}
  }else if(!st.drag){
    st.yaw+=st.yawV;st.yawV*=.94;if(Math.abs(st.yawV)<.0002)st.yawV=0;
    if(st.auto)st.yaw+=dt*0.00022;
  }
  render();
}
api.run=function(on){
  if(on&&!running){running=true;lastT=0;raf=requestAnimationFrame(frame);}
  else if(!on&&running){running=false;cancelAnimationFrame(raf);}
};
api.begin=function(side){
  st.yaw=(side==='back')?Math.PI:0;st.pitch=0;st.zoom=1;st.yawV=0;st.auto=false;st.tw=null;
  var w=document.getElementById('wrap');if(w)w.classList.remove('touched');
  api.resize();api.run(true);render();
};
api.settle=function(){
  var y=st.yaw%(2*Math.PI);st.yaw=y;
  var target=(Math.abs(y-Math.PI)<1)?Math.PI-0.55:0.55;
  tween({yaw:target,pitch:0.2,zoom:IDLE_ZOOM},1100).then(function(){st.auto=true;});
};
api.setRibbon=function(f){
  if(!ribMesh)return;
  f=Math.max(0,Math.min(1,+f||0));
  var zf=D/2-tb-0.006,zb=-D/2+tb+0.006;
  try{var old=ribMesh.geometry;ribMesh.geometry=ribbonGeo(zf-(zf-zb)*f);if(old&&old.dispose)old.dispose();}catch(err){}
  if(renderer)render();
};
api.flyToFront=function(){
  st.auto=false;st.yawV=0;
  var n=Math.round(st.yaw/(2*Math.PI))*2*Math.PI;
  return tween({yaw:n,pitch:0,zoom:1},900);
};
})();
