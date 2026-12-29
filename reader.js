(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var wrap=$('#wrap'),stage=$('#stage'),leavesEl=$('#leaves'),meas=$('#meas'),flowM=$('#flow'),bar=$('#bar'),
    bPrev=$('#prev'),bNext=$('#next'),locb=$('#locb'),locl=$('#locl'),menu=$('#menu'),rtail=$('#rtail'),bmb=$('#bmb'),toastEl=$('#toast');
var NIGHTS=['Night I','Night II','Night III','Night IV','Night V'];
var LM=[],bm=0,bmN=0,menuOpen=false,toastT=0;
var has3d=false,W=0,N=0,Np=0,Lk=0,maxPos=0,starts=[],spread=false,pos=0,leaves={},tpl=null,busy=false,state='closed',stageW=0;

/* ---------- measuring the story into pages ---------- */
/* phone: how far the page sits from the screen edge, so a turned-past ribbon can hang off it.
   Re-read whenever the layout or the page changes: the first read can happen before the viewer has its final width. */
function syncSl(){var l=spread?0:Math.round(stage.getBoundingClientRect().left);if(wrap.__sl!==l){wrap.__sl=l;wrap.style.setProperty('--sl',l+'px');}}
function measure(){
  spread=window.innerWidth>=760&&window.innerWidth/window.innerHeight>=1.12;
  wrap.classList.toggle('spread',spread);
  W=stage.getBoundingClientRect().width;
  stageW=W;
  syncSl();
  var fr=flowM.getBoundingClientRect();
  N=Math.max(1,Math.ceil((flowM.scrollWidth-1)/W));
  starts=[];
  var hs=flowM.querySelectorAll('.nh');
  for(var i=0;i<hs.length;i++){starts.push(Math.max(0,Math.round((hs[i].getBoundingClientRect().left-fr.left)/W)));}
  LM=[{n:'Title',p:0},{n:'Contents',p:1}];
  for(var s=0;s<starts.length;s++)LM.push({n:NIGHTS[s],p:starts[s]});
  LM.push({n:'End',p:N-1});
  if(bmN&&bmN!==N)bm=remap(bm,bmN,N);
  bm=Math.max(0,Math.min(bm,N-1));bmN=N;
  tpl=flowM.cloneNode(true);tpl.removeAttribute('id');
  /* blank pages at the back, after the story: a two-page spread needs the last leaf to end on a left page (so the inner back cover shows beside it),
     and the first of them carries the copyright notice. Phone: always one such page. */
  if(spread){Np=N+(N%2?1:2);Lk=1+Np/2;maxPos=Lk;}else{Np=N+1;Lk=Np+3;maxPos=Lk-1;}
}
function remap(p,nOld,nNew){if(!nOld||nOld===nNew)return p;return Math.max(0,Math.min(nNew-1,Math.round(p/nOld*nNew)));}
function lmIndex(p){var k=0;for(var i=0;i<LM.length;i++){if(LM[i].p<=p)k=i;}return k;}

/* ---------- faces ---------- */
function pageFace(i,side){
  var d=document.createElement('div');d.className='vp '+side;
  d.setAttribute('data-p',String(i));
  d.innerHTML='<div class="pf"><b></b><b></b><b></b><b></b></div>';
  if(i<N){
    var fl=tpl.cloneNode(true);fl.style.setProperty('--k',String(i));d.appendChild(fl);
  }else if(i===Np-1){
    var e=document.createElement('div');e.className='endpg';var q=document.createElement('p');q.textContent=wrap.getAttribute('data-legal')||'';e.appendChild(q);d.appendChild(e);
  }
  return d;
}
function face(desc,side){
  if(desc===null||desc===undefined)return document.createElement('div');
  var d;
  if(desc==='cf'){d=document.createElement('div');d.className='cv of';var h=document.createElement('div');h.className='hint';return d;}
  if(desc==='if'){d=document.createElement('div');d.className='cv if';return d;}
  if(desc==='ib'){d=document.createElement('div');d.className='cv ib';return d;}
  return pageFace(desc,side);
}
function leafDesc(k){
  if(spread){
    if(k===0)return['cf','if'];
    var j=k-1,a=2*j,b=2*j+1;
    return[a,b];
  }
  if(k===0)return['cf',null];
  if(k===1)return['if',null];
  if(k===Lk-1)return['ib',null];
  return[k-2,null];
}
function setZ(el,k){el.style.zIndex=(k<pos)?(100+k):(400-k);}
function makeLeaf(k){
  var d=leafDesc(k),el=document.createElement('div');
  el.className='leaf';el.setAttribute('data-k',k);
  var f=document.createElement('div');f.className='lf';f.appendChild(face(d[0],'r'));
  var b=document.createElement('div');b.className='lb';if(d[1]!==null)b.appendChild(face(d[1],'l'));
  el.appendChild(f);el.appendChild(b);
  if(k<pos)el.classList.add('turned');
  setZ(el,k);leavesEl.appendChild(el);leaves[k]=el;
  if(k===pbPos())attachRibbon(el,false);
  return el;
}
function ensure(){
  var lo=Math.max(0,pos-3),hi=Math.min(Lk-1,pos+3),k,pb=pbPos();
  for(k=lo;k<=hi;k++)if(!leaves[k])makeLeaf(k);
  if(pb>=0&&pb<Lk&&!leaves[pb])makeLeaf(pb);
  Object.keys(leaves).forEach(function(key){var kk=+key;if(kk!==pb&&(kk<lo-1||kk>hi+1)){leaves[kk].remove();delete leaves[kk];}});
  Object.keys(leaves).forEach(function(key){setZ(leaves[key],+key);});
}
function rebuild(){
  leavesEl.innerHTML='';leaves={};
  if(spread){var s=document.createElement('div');s.className='slot';s.style.cssText='position:absolute;left:0;top:0;width:var(--W);height:var(--H);z-index:1';s.innerHTML='<div class="cv ib"></div>';leavesEl.appendChild(s);}
  ensure();
}

/* ---------- reading position ---------- */
var KEY='firebird-bookmark-v1',OLDKEY='firebird-page-v2';
function loadBookmark(){
  try{
    var v=localStorage.getItem(KEY);
    if(v){var a=v.split('/'),p=parseInt(a[0],10),n=parseInt(a[1],10);if(p>=0){bm=p;bmN=n>0?n:0;return;}}
    var o=localStorage.getItem(OLDKEY);if(o!==null){var q=parseInt(o,10);if(q>=0){bm=q;bmN=0;}}
  }catch(e){}
}
function storeBookmark(){try{localStorage.setItem(KEY,bm+'/'+N);}catch(e){}}
function frac(){return bm/Math.max(1,N-1);}
function setBookmark(p,fresh){
  bm=Math.max(0,Math.min(p,N-1));bmN=N;storeBookmark();
  applyRibbon(fresh);
  if(has3d&&Book3D.setRibbon)Book3D.setRibbon(frac());
  refreshMenu();
}
function attachRibbon(el,fresh,delay){
  var lf=el.querySelector('.lf'),lb=el.querySelector('.lb');
  var f=document.createElement('div');f.className='rb'+(fresh?' fresh':'');f.innerHTML='<i></i>';
  if(fresh&&delay)f.style.setProperty('--rd',delay+'s');
  if(fresh)f.addEventListener('animationend',function(e){if(e.animationName==='rreveal'){f.classList.remove('fresh');f.style.removeProperty('--rd');}});   /* once it has slid down it is just a ribbon: nothing may replay the slide when the page is turned back to */
  lf.appendChild(f);
  var t=document.createElement('div');t.className='rbb';t.innerHTML='<i></i>';lb.appendChild(t);
}
function applyRibbon(fresh){syncSl();
  var olds=leavesEl.querySelectorAll('.rb,.rbb');for(var i=0;i<olds.length;i++)olds[i].remove();
  ensure();
  var el=leaves[pbPos()];if(el)attachRibbon(el,fresh);
}
/* When the book closes the bookmark moves to the page being read. The old ribbon stays on its own page
   (and turns with it if that page is in the turning block); the new one slides down like "Move bookmark here". */
var RDELAY=.4;
function settleRibbon(flipSet,fresh){
  var nl=pbPos(),olds=leavesEl.querySelectorAll('.rb,.rbb'),i;
  for(i=0;i<olds.length;i++){
    var lf=olds[i].closest('.leaf'),k=lf?+lf.getAttribute('data-k'):-1;
    if(k!==nl)olds[i].classList.add('gone');      /* the old ribbon draws up out of sight */
  }
  var el=leaves[nl]||makeLeaf(nl);
  if(!el)return;
  if(fresh){[].forEach.call(el.querySelectorAll('.rb,.rbb'),function(x){x.remove();});attachRibbon(el,true,RDELAY);}   /* the new one slides down just as it goes */
  else if(!el.querySelector('.rb'))attachRibbon(el,false);
}
function goToBookmark(){goToPage(bm);}
function pbPos(){return spread?pageToPos(bm):bm+2;}
function toast(t){toastEl.textContent=t;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('on');},1700);}
/* ---------- navigation ---------- */
function pageToPos(i){
  if(spread)return Math.floor((i+1)/2)+1;
  return i+2;
}
function posToPage(){ // main visible page index (or -1)
  if(spread){if(pos<1)return-1;var r=2*pos-2;return Math.min(r,N-1);}
  return(pos>=2&&pos<Lk-1)?pos-2:-1;
}
function curLM(){
  if(pos===0)return 0;
  if(spread){if(pos>=maxPos)return LM.length-1;return lmIndex(Math.min(2*pos-2,N-1));}
  if(pos===1)return 0;
  if(pos>=Lk-1)return LM.length-1;
  return lmIndex(pos-2);
}
function updateUI(){
  stage.classList.toggle('pos1',pos>=1);
  stage.classList.toggle('keeprb',pos===0&&has3d&&(state==='open'||state==='closing'||state==='opening'));   /* keep the bookmark visible while the front cover swings shut */
  bar.classList.toggle('is-open',pos>=1&&state==='open');
  locl.textContent=LM[curLM()].n;
  refreshMenu();
  bPrev.disabled=false;bNext.disabled=false;
}
function go(np,instant){
  np=Math.max(0,Math.min(maxPos,np));
  if(np===pos)return;
  if(instant||Math.abs(np-pos)!==1){
    pos=np;stage.classList.add('nofx');rebuild();updateUI();
    void stage.offsetWidth;setTimeout(function(){stage.classList.remove('nofx');},30);return;
  }
  if(busy)return;
  busy=true;
  var dir=np>pos?1:-1,k=dir>0?pos:np;
  ensure();
  var el=leaves[k]||makeLeaf(k);
  pos=np;
  Object.keys(leaves).forEach(function(key){setZ(leaves[key],+key);});
  el.style.zIndex=1000;void el.offsetWidth;
  el.classList.add('flipping');
  el.classList.toggle('turned',dir>0);
  updateUI();
  var kk=k;setTimeout(function(){setZ(el,kk);},470);
  setTimeout(function(){el.classList.remove('flipping');busy=false;ensure();},980);
}
/* Multi-page flip-through: a handful of real leaves turn in quick succession, then the final one lands on the destination.
   How many leaves and how fast depends on how far away the destination is. */
function whenIdle(fn){if(!busy)fn();else setTimeout(function(){whenIdle(fn);},40);}
function cascade(np){
  var d=Math.abs(np-pos),fwd=np>pos,from=pos;
  var m=Math.min(d,Math.max(2,Math.round(2.6+1.7*Math.sqrt(d))));
  if(m>13)m=13;
  var dur=Math.max(.28,.5-.035*Math.sqrt(d));
  var mb=d<2?0:Math.min(6,.9*Math.pow(d-1,.55));   /* blur in pixels at mid-flight: none for one page, light for a Night, heavy for the whole book */       /* seconds per leaf */
  var gap=dur*.3;             /* seconds between leaf starts */
  var F=[],i,k;
  for(i=0;i<m;i++){var off=m>1?Math.round(i*(d-1)/(m-1)):0;F.push(fwd?from+off:from-1-off);}
  var under=fwd?np:np-1,keep={};
  F.forEach(function(x){keep[x]=1;});keep[under]=1;
  busy=true;closeMenu();
  F.concat([under]).forEach(function(x){if(!leaves[x])makeLeaf(x);});
  var lo=fwd?from:np-1,hi=fwd?np:from-1;                /* range whose leaves are hidden unless used */
  Object.keys(leaves).forEach(function(key){var x=+key;if(x>=lo&&x<=hi&&!keep[x])leaves[x].style.display='none';});
  F.forEach(function(x,j){var el=leaves[x];el.style.setProperty('--fd',dur+'s');el.style.zIndex=1000-j;});
  leaves[under].style.zIndex=900;
  pos=np;updateUI();
  void leavesEl.offsetWidth;
  F.forEach(function(x,j){
    setTimeout(function(){
      var el=leaves[x];if(!el)return;
      el.style.zIndex=1000+j;if(mb>.3){el.style.setProperty('--mb',mb.toFixed(2)+'px');el.classList.add('mb');}
      el.classList.add('flipping');el.classList.toggle('turned',fwd);
      setTimeout(function(){setZ(el,x);},Math.round(dur*480));
    },Math.round(j*gap*1000));
  });
  var total=Math.round(((m-1)*gap+dur)*1000)+90;
  setTimeout(function(){
    stage.classList.add('nofx');rebuild();updateUI();
    void stage.offsetWidth;
    setTimeout(function(){stage.classList.remove('nofx');busy=false;},30);
  },total);
  return total;
}
/* Open or shut the book straight from a page: the cover and every page before the spread turn together as one block. */
function blockFlip(np,opening,done,oldLeaf,fresh){
  var dur=1.15,set=[0],cnt=Math.min(Math.max(np-2,0),3),i;
  for(i=1;i<=cnt;i++){var mk=Math.round(i*(np-1)/(cnt+1));if(mk>0&&mk<np-1&&set.indexOf(mk)<0)set.push(mk);}
  if(np-1>0)set.push(np-1);
  if(!opening&&oldLeaf>0&&oldLeaf<np&&set.indexOf(oldLeaf)<0){set.push(oldLeaf);set.sort(function(a,b){return a-b;});}
  var keep={};set.forEach(function(x){keep[x]=1;});keep[np]=1;if(!opening&&oldLeaf>0)keep[oldLeaf]=1;
  busy=true;closeMenu();
  if(!opening)stage.classList.add('slide0');   /* the book slides back to the centre as it shuts */
  set.concat([np]).forEach(function(x){if(!leaves[x])makeLeaf(x);});
  if(!opening)settleRibbon(set,fresh);
  Object.keys(leaves).forEach(function(key){if(!keep[key])leaves[key].style.display='none';});
  set.forEach(function(x,j){leaves[x].style.zIndex=opening?1000-j:1000+j;leaves[x].style.setProperty('--fd',dur+'s');});
  leaves[np].style.zIndex=900;
  if(opening){pos=np;updateUI();}
  void leavesEl.offsetWidth;
  set.forEach(function(x,j){var el=leaves[x];if(!opening&&x>0)el.classList.add('hf');if(opening&&j<set.length-1)el.classList.add('hb');el.classList.add('flipping');el.classList.toggle('turned',opening);});
  setTimeout(function(){set.forEach(function(x,j){leaves[x].style.zIndex=opening?1000+j:1000-j;});},Math.round(dur*500));
  setTimeout(function(){
    if(opening){
      stage.classList.add('nofx');rebuild();updateUI();
      void stage.offsetWidth;
      setTimeout(function(){stage.classList.remove('nofx');busy=false;if(done)done();},30);
    }else{busy=false;if(done)done();}
  },Math.round(dur*1000)+100);
}
/* Shut the back cover: it turns over onto the pages and shows its outside. */
function backFold(done){
  busy=true;closeMenu();
  var el,ob=document.createElement('div');ob.className='cv ob';
  if(spread){
    el=document.createElement('div');el.className='leaf';
    var f=document.createElement('div');f.className='lf';f.appendChild(face('ib','r'));
    var b=document.createElement('div');b.className='lb';b.appendChild(ob);
    el.appendChild(f);el.appendChild(b);leavesEl.appendChild(el);
    var sl=leavesEl.querySelector('.slot');if(sl)sl.style.visibility='hidden';   /* the turning cover replaces the inner back cover */
  }else{
    el=leaves[Lk-1]||makeLeaf(Lk-1);
    var lb=el.querySelector('.lb');if(!lb.firstChild)lb.appendChild(ob);
  }
  el.style.zIndex=1000;el.style.setProperty('--fd','1.05s');
  stage.classList.add('pos2');
  void el.offsetWidth;
  el.classList.add('flipping');el.classList.add('turned');
  setTimeout(function(){busy=false;done();},1150);
}
function goToPage(i){
  var np=pageToPos(i);
  if(np===pos||busy)return;
  if(state==='open'&&Math.abs(np-pos)===1){go(np);return;}
  if(state==='open'&&Math.abs(np-pos)>1){cascade(np);return;}
  leavesEl.style.transition='opacity .14s';leavesEl.style.opacity='0';
  setTimeout(function(){go(np,true);leavesEl.style.opacity='1';},150);
}
function next(){
  if(state!=='open')return;
  if(pos>=maxPos){closeBook('back',true);return;}
  go(pos+1);
}
function prev(){
  if(state!=='open')return;
  if(pos<=0)return;
  if(pos===1){closeBook('front');return;}
  go(pos-1);
}

/* ---------- 3D handoff ---------- */
function openBook(){
  if(state==='closed'){
    state='opening';
    var sv=bm;
    if(has3d){
      stage.classList.add('shut');
      Book3D.flyToFront().then(function(){
        pos=0;rebuild();updateUI();
        wrap.classList.remove('on3d');
        setTimeout(function(){
          Book3D.run(false);state='open';
          var np=(sv>0&&sv<N)?pageToPos(sv):0;
          if(np>1)blockFlip(np,true);else go(1);
          void stage.offsetWidth;stage.classList.remove('shut');
        },460);
      });
    }else{state='open';var np=(sv>0&&sv<N)?pageToPos(sv):0;if(np>1)blockFlip(np,true);else go(1);}
  }else if(state==='open'&&pos===0){go(1);}
}
function closeBook(side,toStart){
  if(state!=='open')return;
  closeMenu();
  var pg=toStart?0:posToPage();if(pg<0)pg=0;
  var oldLeaf=pbPos(),moved=!toStart&&Math.max(0,Math.min(pg,N-1))!==bm;
  if(has3d){bm=Math.max(0,Math.min(pg,N-1));bmN=N;storeBookmark();if(Book3D.setRibbon)Book3D.setRibbon(frac());refreshMenu();}   /* the on-screen ribbon is settled during the fold */
  else setBookmark(pg,false);
  state='closing';bar.classList.remove('is-open');
  if(!has3d){state='closed';go(0,true);return;}
  if(side==='front')stage.classList.add('shut');   /* the ribbon eases to where the 3D one hangs */
  function finish(){
    Book3D.begin(side);wrap.classList.add('on3d');
    setTimeout(function(){stage.classList.add('nofx');pos=0;rebuild();stage.classList.remove('pos1');stage.classList.remove('pos2');stage.classList.remove('slide0');stage.classList.remove('keeprb');stage.classList.remove('shut');state='closed';Book3D.settle();void stage.offsetWidth;setTimeout(function(){stage.classList.remove('nofx');},60);},460);
  }
  if(side==='back'){backFold(finish);return;}
  if(side==='front'&&pos>=1){
    if(pos===1){whenIdle(function(){settleRibbon(null,moved);go(0);setTimeout(finish,1020);});}
    else blockFlip(pos,false,finish,oldLeaf,moved);
    return;
  }
  if(side==='front')settleRibbon(null,false);
  finish();
}

/* ---------- location menu ---------- */
function buildMenu(){
  menu.innerHTML='';
  LM.forEach(function(m,i){
    var b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.setAttribute('data-i',String(i));
    var s=document.createElement('span');s.textContent=m.n;var k=document.createElement('span');k.className='mk';k.setAttribute('aria-hidden','true');
    b.appendChild(s);b.appendChild(k);menu.appendChild(b);
  });
}
function bookmarkHere(){var pg=posToPage();if(state!=='open'||pg<0)return false;return bm===pg||(spread&&pg+1<N&&bm===pg+1);}
function refreshMenu(){
  var on=bookmarkHere();bmb.classList.toggle('on',on);bmb.setAttribute('aria-pressed',on?'true':'false');bmb.setAttribute('aria-label',on?'Bookmark is on this page':'Bookmark this page');
  if(!menu.firstChild)return;
  var cur=state==='open'?curLM():-1,has=lmIndex(bm),items=menu.querySelectorAll('button[data-i]');
  for(var i=0;i<items.length;i++){items[i].classList.toggle('cur',i===cur);items[i].classList.toggle('has',i===has);}
}
function openMenu(){if(state!=='open')return;menuOpen=true;menu.hidden=false;locb.setAttribute('aria-expanded','true');refreshMenu();var c=menu.querySelector('.cur')||menu.querySelector('button');if(c)c.focus();}
function closeMenu(){if(!menuOpen)return;menuOpen=false;menu.hidden=true;locb.setAttribute('aria-expanded','false');}
var moveT=0;
function moveHere(){
  var pg=posToPage();if(pg<0)return;
  var np=Math.max(0,Math.min(pg,N-1));
  toast('Bookmark moved here');
  if(np===bm)return;
  clearTimeout(moveT);
  var olds=leavesEl.querySelectorAll('.rb,.rbb'),i;
  for(i=0;i<olds.length;i++)olds[i].classList.add('gone');   /* old ribbon draws up out of sight */
  bm=np;bmN=N;storeBookmark();
  if(has3d&&Book3D.setRibbon)Book3D.setRibbon(frac());
  refreshMenu();
  moveT=setTimeout(function(){applyRibbon(true);},RDELAY*1000+20);   /* then the new one slides down */
}

/* ---------- wiring ---------- */
bmb.addEventListener('click',function(){if(bookmarkHere())toast('Bookmark is on this page');else moveHere();});
locb.addEventListener('click',function(){if(menuOpen)closeMenu();else openMenu();});
menu.addEventListener('click',function(e){
  var t=e.target.closest('button');if(!t)return;
  if(t.id==='mvhere'){closeMenu();moveHere();return;}
  var i=t.getAttribute('data-i');if(i===null)return;
  closeMenu();goToPage(LM[+i].p);
});
document.addEventListener('click',function(e){
  if(!menuOpen)return;
  if(e.target.closest&&e.target.closest('#loc'))return;
  closeMenu();e.stopPropagation();e.preventDefault();
},true);
rtail.addEventListener('click',function(e){
  e.stopPropagation();
  if(state==='open')goToBookmark();else if(state==='closed')openBook();
});
$('#open').addEventListener('click',openBook);
$('#close').addEventListener('click',function(){closeBook('front');});
bPrev.addEventListener('click',prev);bNext.addEventListener('click',next);
stage.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-toc]');
  if(t){goToPage(starts[+t.getAttribute('data-toc')]);return;}
  var rbn=e.target.closest&&e.target.closest('.rb,.rbb');
  if(rbn&&state==='open'&&e.clientY>stage.getBoundingClientRect().bottom){goToBookmark();return;}
  if(state==='closed'||(state==='open'&&pos===0)){openBook();return;}
  if(state!=='open')return;
  var r=stage.getBoundingClientRect(),x=e.clientX;
  if(spread){if(x>r.left)next();else prev();}
  else{if(x>r.left+r.width*0.35)next();else prev();}
});
var tx=null;
stage.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;},{passive:true});
stage.addEventListener('touchend',function(e){
  if(tx===null||state!=='open')return;
  var dx=e.changedTouches[0].clientX-tx;tx=null;
  if(Math.abs(dx)>50){e.preventDefault&&0;if(dx<0)next();else prev();stage._swiped=1;setTimeout(function(){stage._swiped=0;},350);}
},{passive:true});
stage.addEventListener('click',function(e){},true);
document.addEventListener('keydown',function(e){
  if(e.target&&e.target.tagName==='INPUT')return;
  if(menuOpen){
    if(e.key==='Escape'){closeMenu();locb.focus();e.preventDefault();}
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      var its=[].slice.call(menu.querySelectorAll('button')),ix=its.indexOf(document.activeElement);
      ix=e.key==='ArrowDown'?(ix+1)%its.length:(ix<=0?its.length-1:ix-1);its[ix].focus();e.preventDefault();
    }
    return;
  }
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){if(state==='closed')openBook();else next();e.preventDefault();}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){prev();e.preventDefault();}
  else if(e.key==='Escape'){closeBook('front');}
  else if(e.key==='Enter'&&state==='closed'){openBook();}
});
var rz=0;
window.addEventListener('resize',function(){
  clearTimeout(rz);rz=setTimeout(function(){
    var anchor=posToPage(),wasPos=pos,oldN=N;
    measure();
    if(wasPos>=1&&anchor>=0)pos=pageToPos(remap(anchor,oldN,N));else pos=Math.min(pos,maxPos);
    rebuild();updateUI();
    if(has3d&&Book3D.setRibbon)Book3D.setRibbon(frac());
    if(has3d)Book3D.resize();
  },180);
});

/* ---------- start ---------- */
function start(){
  loadBookmark();measure();buildMenu();pos=0;rebuild();
  if(window.Book3D&&Book3D.ok){
    try{Book3D.init($('#c3d'),function(){return stage.getBoundingClientRect().height;},openBook);has3d=Book3D.ready;}catch(err){has3d=false;}
    if(has3d&&Book3D.setRibbon)Book3D.setRibbon(frac());
  }
  if(has3d){wrap.classList.add('on3d');Book3D.begin('front');Book3D.settle();state='closed';}
  else{state='closed';}
  updateUI();window.__ready=true;
}
if(window.ResizeObserver){var roSl=new ResizeObserver(syncSl);roSl.observe(wrap);roSl.observe(stage);roSl.observe(document.documentElement);}
setInterval(syncSl,800);
var fontsOk=(document.fonts&&document.fonts.ready)?Promise.race([document.fonts.ready,new Promise(function(r){setTimeout(r,2500);})]):Promise.resolve();
fontsOk.then(function(){requestAnimationFrame(start);});
window.__book={get busy(){return busy;},ensure:ensure,go:go,get pos(){return pos;},get N(){return N;},get starts(){return starts;},open:openBook,close:closeBook,next:next,prev:prev,state:function(){return state;},get bookmark(){return bm;},get landmarks(){return LM;},setBookmark:setBookmark,moveHere:moveHere,curLM:curLM};
})();
