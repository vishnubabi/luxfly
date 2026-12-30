(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const header=$('header'), menu=$('nav'), toggle=$('.toggle'), motion=$('.motion');
  const flight=$('#flight'), canvas=$('canvas'), atlas=$('#specimen');
  const compact=matchMedia('(max-width:760px)'), reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const links=all('nav a'), stops=all('.perch'), obstacles=all('.protect,footer');
  const clamp=(t,lo=0,hi=1)=>Math.max(lo,Math.min(hi,t));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>t*t*(3-2*t);
  const smooth=t=>ease(clamp(t));
  let W,H,topInset,rects,anchors,chapters,end,active,dirty=true;
  let fullWidth;
  let render,frame=0,paused=false,clock=0,phase=-1,previous=0,lastY=scrollY;
  let pointerX=0,pointerY=0,yaw=0,pitch=0,speed=0;
  document.body.classList.add('enhanced');
  toggle.hidden=false;
  function openMenu(open) {
    menu.classList.toggle('open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close menu':'Open menu');
    header.classList.toggle('solid',open||scrollY>18);
    flight.hidden=open;
    if(!open)request();
  }
  toggle.onclick=()=>openMenu(!menu.classList.contains('open'));
  document.addEventListener('click',e=>{
    if(menu.classList.contains('open')&&!toggle.contains(e.target)) openMenu(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && menu.classList.contains('open')){openMenu(false);toggle.focus()}
  });
  header.addEventListener('focusout',e=>{
    if(menu.classList.contains('open')&&!header.contains(e.relatedTarget)) openMenu(false);
  });
  matchMedia('(max-width:900px)').onchange=()=>openMenu(false);
  function measure(){
    W=document.documentElement.clientWidth;
    H=innerHeight;
    topInset=header.offsetHeight;
    end=Math.max(0,document.documentElement.scrollHeight-H);
    const box=el=>{
      const r=el.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+scrollY+r.height/2,w:r.width,h:r.height};
    };
    rects=obstacles.map(box);
    anchors=stops.map(box);
    chapters=links.map(link=>$(link.hash).getBoundingClientRect().top+scrollY);
    fullWidth=Math.round(Math.min(1550,anchors[0].w*Math.min(devicePixelRatio,1.65)*1.25));
    dirty=false;
  }
  function setNav(y){
    const current=y>end-H*.3 ? -1 : chapters.filter(start=>start<=y+H*.42).length-1;
    if(active!==current){
      links.forEach((link,i)=>i===current?link.setAttribute('aria-current','location'):link.removeAttribute('aria-current'));
      active=current;
    }
    header.classList.toggle('solid',y>18||menu.classList.contains('open'));
    $('.atmosphere').style.setProperty('--light',1-.84*smooth(Math.min(y,end-y)/(H*.88)));
  }

  // The hero and contact area have dedicated space. Between them, travel in arcs
  // across the gaps between chapters, then follow the outside margin.
  function route(y){
    const first=anchors[0], last=anchors.at(-1), small=compact.matches;
    const middle=H*.5+topInset*.35;
    const from=first.y, to=last.y;
    const start=anchors[1].y, finish=anchors.at(-2).y;
    const lane=small?0:W*.038;
    let x,cy,r,bank;
    if(y < start-middle){
      const t=smooth(y/Math.max(1,start-middle));
      cy=mix(from-y,start-y,t);
      x=mix(first.x,W*.45,smooth((t-.46)/.54));
      bank=mix(-.36,-.65,t);
      r=mix(Math.min(first.w*.60,first.h*.72),anchors[1].h*.56,t);
    } else if(y>finish-middle){
      const t=smooth((y+middle-finish)/Math.max(1,end+middle-finish));
      x=mix(W*.5,last.x,smooth(t*2));
      cy=mix(finish-y,to-y,t);
      bank=mix(.45,-.3,t);
      r=mix(anchors.at(-2).h*.55,Math.min(last.w*.57,last.h*.68),t);
    } else {
      let i=1;
      while(i<anchors.length-2 && anchors[i+1].y<y+middle) i++;
      const a=anchors[i], b=anchors[i+1];
      const t=clamp((y+middle-a.y)/(b.y-a.y));
      const side=i%2===1?1:-1;
      const k=Math.abs(2*t-1), turn=1-smooth(k*1.28);
      const edge=side===1?W*.039:W*.961;
      x=mix(edge,W*(i===1&&t<.5?.45:.5),turn);
      const near=t<.5?a:b;
      cy=mix(middle,near.y-y,1-smooth((k-.4)/.6));
      r=mix(lane,near.h*.56,1-smooth((k-.25)/.75));
      bank=side*(.28-.93*turn);
    }
    return {x,cy,r,bank};
  }

  function draw(y,dt){
    const path=route(y), tiny=compact.matches;
    const drift=Math.min(1,path.r/190);
    const x=path.x+Math.sin(clock*1.1)*7*drift;
    const cy=path.cy+Math.sin(clock*1.6)*9*drift+Math.cos(phase)*3*drift;
    // Inscribe the entire drawing buffer in empty space, including wing tips.
    const aspect=1.30/1.08;
    let radius=Math.min(path.r,x-2,W-x-2,(cy-topInset-3)*aspect,(H-cy-3)*aspect);
    for(const box of rects){
      const dx=Math.abs(x-box.x)-box.w/2;
      const dy=Math.abs(y+cy-box.y)-box.h/2;
      radius=Math.min(radius,Math.max(dx-9,(dy-9)*aspect));
    }
    if(!tiny && x>W*.5) radius=Math.min(radius,Math.max(W-78-x,(H-84-cy)*aspect));
    const opacity=smooth((radius-(tiny?32:21))/30);
    if(!opacity){flight.style.visibility='hidden';return}
    // Keep small chapter transitions inexpensive without resizing the buffer each frame.
    const width=radius<135?Math.min(fullWidth,420):fullWidth;
    if(canvas.width!==width){
      canvas.width=width;
      canvas.height=Math.round(width*1.08/1.30);
    }
    flight.style.visibility='visible';
    flight.style.opacity=opacity;
    flight.style.width=canvas.width+'px';
    flight.style.height=canvas.height+'px';
    flight.style.transformOrigin='0 0';
    flight.style.transform='translate3d('+(x-radius)+'px,'+(cy-radius/aspect)+'px,0) scale('+(2*radius/canvas.width)+')';
    yaw=mix(yaw,pointerX,1-Math.exp(-dt*4));
    pitch=mix(pitch,pointerY,1-Math.exp(-dt*4));
    render(phase,.44+.17*Math.sin(clock*1.76)+speed*.39,
      path.bank+.052*Math.sin(clock*.93)+yaw*.04,
      -.29+.12*Math.cos(clock*.82)+yaw*.13,
      .17+pitch*.12+.048*Math.sin(clock));
  }
  function tick(now){
    frame=0;
    const dt=previous?Math.min(.06,(now-previous)/1000):0;
    previous=now;
    const y=scrollY;
    const changed=dirty||lastY!==y;
    if(dirty) measure();
    if(changed) setNav(y);
    if(render&&!paused&&!document.hidden){
      speed=mix(speed,clamp(Math.abs(lastY-y)/Math.max(1,dt*950)),1-Math.exp(-dt*8));
      clock+=dt;
      phase+=dt*(6.8+1.7*Math.sin(clock*1.8)+speed*7);
      draw(y,dt);
      if(!flight.hidden && (flight.style.visibility!=='hidden'||changed)) request();
    }
    lastY=y;
  }
  function request(){if(!frame)frame=requestAnimationFrame(tick)}
  function invalidate(){dirty=true;request()}
  function setPause(value){
    paused=value;
    previous=0;
    atlas.style.visibility=render&&!paused?'hidden':'visible';
    flight.style.visibility='hidden';
    motion.hidden=!render;
    motion.classList.toggle('paused',paused);
    const label=paused?'Play animation':'Pause animation';
    motion.setAttribute('aria-label',label);
    motion.title=label;
    invalidate();
  }
  // Keep the photograph and its keyboard-accessible captions in sync.
  const pins=all('[data-part]');
  function markPins(){
    for(const pin of pins){
      const panel=document.getElementById(pin.dataset.part);
      pin.setAttribute('aria-pressed',String(panel.open));
    }
  }
  for(const pin of pins){
    const panel=document.getElementById(pin.dataset.part);
    pin.hidden=false;
    pin.setAttribute('aria-controls',panel.id);
    pin.onclick=()=>{
      panel.open=true;
      markPins();
      if(panel.getBoundingClientRect().bottom>innerHeight || panel.getBoundingClientRect().top<topInset)
        panel.scrollIntoView({block:'center'});
    };
    panel.addEventListener('toggle',()=>{
      if(panel.open){
        for(const other of all('.notes details')) if(other!==panel) other.open=false;
      }
      markPins();
      invalidate();
    });
  }
  markPins();
  function initialise(){
    try{render=window.createButterfly?.(canvas,atlas)}catch(error){console.warn('Using still artwork',error)}
    let saved;
    try{saved=localStorage.getItem('luxfly-paused')}catch{}
    setPause(reduced.matches||saved==='true');
  }
  motion.onclick=()=>{
    setPause(!paused);
    try{localStorage.setItem('luxfly-paused',String(paused))}catch{}
  };
  reduced.onchange=()=>setPause(reduced.matches);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();render=null;setPause(true)});
  canvas.addEventListener('webglcontextrestored',initialise);
  addEventListener('scroll',request,{passive:true});
  addEventListener('resize',invalidate);
  addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'){pointerX=e.clientX/W*2-1;pointerY=e.clientY/H*2-1}
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{previous=0;request()});
  if(window.ResizeObserver){
    const observer=new ResizeObserver(invalidate);
    [...stops,...obstacles,document.body].forEach(el=>observer.observe(el));
  }
  document.fonts?.ready.then(invalidate);
  invalidate();
  if(atlas.complete && atlas.naturalWidth) initialise();
  else atlas.addEventListener('load',initialise,{once:true});
})();
