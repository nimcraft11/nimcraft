(() => {
  if (location.protocol === 'file:') return;
  const canvas=document.querySelector('#canvas'),hud=document.querySelector('#world-hud');
  const joystick=document.querySelector('#world-joystick'),thumb=document.querySelector('#world-joystick-thumb'),cameraButton=document.querySelector('#world-camera-reset');
  const camera={distance:225,height:122,look:22,yaw:0};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  let drag=null,stick=null;
  function configureExport(data){
    if(!data?._h9)return;
    const blackBackgroundRooms=new Set([
      'rm_AlwaysWatching','rm_Keychain','rm_KeychainDepths','rm_Reboot','rm_SOS','rm_Link',
      'rm_The3rdWall','rm_ThirdWallBoss'
    ]);
    data._h9.forEach(room=>{
      if(!blackBackgroundRooms.has(room._c3))return;
      for(const layer of room._u9||[])if(layer.type===1){
        layer._F9=-1;layer._J9=0xff000000|0;layer._z9='';layer._A9=[];
      }
    });
  }
  function actor(){const self=window.GeoMatrixJourney?.getState()?.actor;return self&&[33,34].includes(window._IY3?._S05)&&!self._VW4?self:null;}
  function create3D(self){camera.distance=225;camera.height=122;GeoMatrixJourney.create(self);if(GeoMatrixJourney.getState()?.chapter==='space')camera.distance=310;}
  function dispose(self){GeoMatrixJourney.dispose(self);drag=null;releaseStick();}
  function interactive() { return actor()&&!window.GeoMatrixSettings?.isOpen(); }
  canvas.addEventListener('pointerdown',event=>{
    if(!interactive() || event.button===1)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};canvas.setPointerCapture(event.pointerId);event.preventDefault();
  });
  canvas.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId||!interactive())return;
    camera.yaw+=(event.clientX-drag.x)*.32;
    camera.height=clamp(camera.height+(event.clientY-drag.y)*.35,60,175);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,event=>{if(drag?.id===event.pointerId)drag=null;});
  canvas.addEventListener('wheel',event=>{if(!interactive())return;camera.distance=clamp(camera.distance+event.deltaY*.15,110,320);event.preventDefault();},{passive:false});
  canvas.addEventListener('contextmenu',event=>{if(actor())event.preventDefault();});
  cameraButton.addEventListener('click',()=>{camera.distance=GeoMatrixJourney.getState()?.chapter==='space'?310:225;camera.height=122;camera.yaw=0;});
  function moveStick(event) {
    const rect=joystick.getBoundingClientRect(),radius=rect.width*.32;
    let x=(event.clientX-rect.left-rect.width/2)/radius,y=(event.clientY-rect.top-rect.height/2)/radius;
    const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
    thumb.style.transform=`translate(${x*radius}px,${y*radius}px)`;window.GeoMatrixSettings.setWorldDirection(x,y);
  }
  joystick.addEventListener('pointerdown',event=>{if(!interactive()||stick!==null)return;stick=event.pointerId;joystick.setPointerCapture(stick);moveStick(event);event.preventDefault();event.stopPropagation();});
  joystick.addEventListener('pointermove',event=>{if(event.pointerId===stick)moveStick(event);});
  function releaseStick(){stick=null;thumb.style.transform='';window.GeoMatrixSettings?.setWorldDirection(0,0);}
  for(const name of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(name,releaseStick);
  window.addEventListener('blur',()=>{drag=null;releaseStick();});
  const message=document.querySelector('#world-message'),objective=document.querySelector('#world-objective'),bossPanel=document.querySelector('#world-boss'),echoPanel=document.querySelector('#world-echo');
  hud.after(bossPanel);
  const exit=document.querySelector('#world-exit');exit.addEventListener('click',()=>GeoMatrixJourney.exit());
  const cinema=document.querySelector('#world-cinematic'),caption=document.querySelector('#world-cinema-caption'),skip=document.querySelector('#world-cinema-skip');
  skip.addEventListener('click',()=>{if(!window.GeoMatrixSettings?.isOpen())GeoMatrixJourney.skipIntro();});
  const map=document.querySelector('#world-map'),svgNS='http://www.w3.org/2000/svg';
  function updateHUD(){
    const self=actor(),state=self?GeoMatrixJourney.status():null;
    hud.hidden=!self;cameraButton.hidden=!self;exit.hidden=!self;map.hidden=!self||state?.chapter==='space';message.hidden=!state?.message&&!state?.prompt;bossPanel.hidden=!state?.boss;
    if(!interactive()){drag=null;if(stick!==null)releaseStick();}
    hud.dataset.boss=String(Boolean(state?.boss));
    document.querySelector('#game-ui').dataset.worldPhase=state?.phase||'none';
    cinema.hidden=!state?.cinematic;
    if(state?.cinematic){if(caption.textContent!==state.cinematic.caption)caption.textContent=state.cinematic.caption;skip.disabled=!state.cinematic.canSkip;}
    if(state){
      hud.querySelector('[data-world-title]').textContent=state.title;
      hud.querySelector('[data-world-status]').textContent=`${state.maxHealth>6?'♥ '+state.health+'/'+state.maxHealth+' LIVES':'♥'.repeat(state.health)+'♡'.repeat(state.maxHealth-state.health)} · ${state.chapter==='space'?`PHASE ${state.boss.phase}/3`:state.objectives+'/3 SECURED'} · ${state.dashReady?'DASH READY':'DASH RECHARGING'}`;
      objective.textContent=state.quest;
      const notice=state.prompt||state.message;if(message.textContent!==notice)message.textContent=notice;
      if(state.boss){
        document.querySelector('#world-boss-label').textContent=state.boss.hidden ? `VEYR VANISHED · ${state.boss.echo?'DEFEAT THE SUMMONED BOSS':state.boss.remaining+' MINIONS REMAIN'}` : `VEYR · ${state.boss.shield?'SOUL SHIELD':'EXPOSED — ATTACK!'}`;
        document.querySelector('#world-boss-fill').style.width=`${Math.max(0,state.boss.hp/state.boss.max*100)}%`;
        echoPanel.hidden=!state.boss.echo;
        if(state.boss.echo){document.querySelector('#world-echo-label').textContent=state.boss.echo.name;document.querySelector('#world-echo-fill').style.width=`${Math.max(0,state.boss.echo.hp/state.boss.echo.max*100)}%`;}
      }else echoPanel.hidden=true;
      const markers=document.querySelector('#world-map-markers');markers.replaceChildren();
      const marker=(x,z,col,r=4)=>{const node=document.createElementNS(svgNS,'circle');node.setAttribute('cx',String(100+x/12));node.setAttribute('cy',String(218-z/11));node.setAttribute('r',String(r));node.setAttribute('fill',col);markers.append(node);};
      for(const r of state.markers)marker(r.x,r.z,r.taken?'#68ffb2':'#ffd079',5);
      marker(0,2010,'#b38bff',6);marker(state.player.x,state.player.z,'#fff',4);
      document.querySelector('#world-map-title').textContent=state.chapter==='earth'?'EARTH · CHOOSE YOUR ROUTE':'MOON · LUNAR BEACONS';
      for(const instance of window._jQ4?._X75()||[])if(instance._Z64?.value===1)instance.visible=false;
    }
    requestAnimationFrame(updateHUD);
  }
  window.GeoMatrixWorld={configureExport,create3D,dispose,getActor:actor,isActive:()=>Boolean(actor()),camera,releaseStick,
    step:self=>GeoMatrixJourney.step(self),render:self=>GeoMatrixJourney.render(self),beforeStep(){},afterStep(){},drawSky(){},draw3D(){},
    heightAt:(x,z)=>GeoMatrixJourney.ground(x,z),getSceneInfo:()=>{const s=GeoMatrixJourney.getState();return s?{vertices:s.vertexCount,chapter:s.chapter,boss:Boolean(s.boss),phase:s.phase}:null;}};
  requestAnimationFrame(updateHUD);
})();
