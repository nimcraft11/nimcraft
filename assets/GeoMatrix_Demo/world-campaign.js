/* The Third Wall: a branching Earth expedition, lunar crossing and final space siege. */
(() => {
  const {Mesh,gm,rgb,shade}=GeoMatrixMeshes;
  const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const C={bone:rgb(224,217,181),dark:rgb(18,16,32),stone:rgb(66,79,92),gold:rgb(208,157,68),mint:rgb(66,255,179),violet:rgb(153,68,240),red:rgb(255,60,100),ice:rgb(87,212,255)};
  const SAVE='geomatrix_third_wall_journey_v1';
  const routes={earth:[{id:'crypt',name:'Bonewood Crypt',x:-720,z:610},{id:'forge',name:'Shattered Forge',x:730,z:960},{id:'spire',name:'Skybridge Citadel',x:0,z:1550}],moon:[{id:'west',name:'Crater Observatory',x:-650,z:580},{id:'east',name:'Fallen Satellite',x:650,z:1050},{id:'north',name:'Eclipse Temple',x:-80,z:1660}]};
  const echoNames=['THE MANY-EYED WATCHER','THE GLITCH DRAGON','THE LOCKKEEPER','THE GRAVITY CORE'];
  let s=null;
  function readSave(){
    try{
      const raw=localStorage.getItem(SAVE);if(!raw||raw.length>4096)return null;
      const d=JSON.parse(raw);
      if(!d||typeof d!=='object'||Array.isArray(d)||d.version!==1||d.finished===true||(d.finished!==undefined&&typeof d.finished!=='boolean'))return null;
      const ids=(value,chapter)=>Array.isArray(value)?[...new Set(value.slice(0,32).filter(id=>routes[chapter].some(r=>r.id===id)))]:[];
      return {stage:['earth','moon','space'].includes(d.stage)?d.stage:'earth',cores:ids(d.cores,'earth'),beacons:ids(d.beacons,'moon')};
    }catch{return null;}
  }
  function save(finished=false){if(!s)return;try{localStorage.setItem(SAVE,JSON.stringify({version:1,stage:s.chapter,cores:s.cores,beacons:s.beacons,finished}));}catch{}}
  function goto(room){gm('room_goto',window.YYASSET_REF(0x03000000+room));}
  function tell(text,seconds=5){s.message=text;s.messageUntil=s.time+seconds*60;}
  function ground(x,z,chapter=s?.chapter){
    if(chapter==='space')return Math.hypot(x,z)<465?0:null;
    if(Math.abs(x)>1040||z< -240||z>2190)return null;
    if(chapter==='earth'){
      if(Math.abs(z-800)<62&&![-720,0,730].some(b=>Math.abs(x-b)<66))return null;
      if(Math.abs(z-1410)<57&&![-700,0,700].some(b=>Math.abs(x-b)<62))return null;
      return 10+9*Math.sin(x*.005)*Math.cos(z*.006)+19*Math.sin(z*.002)**2;
    }
    for(const [cx,cz,r]of [[-220,470,105],[260,750,115],[-350,1110,115],[330,1440,120],[-400,1850,110]])if(Math.hypot(x-cx,z-cz)<r)return null;
    return 5+8*Math.sin(x*.004)*Math.sin(z*.004)+9*Math.sin(z*.003)**2;
  }
  const terrain=(x,z,chapter=s?.chapter)=>ground(x,z,chapter)?? -130;
  const down=k=>Boolean(gm('keyboard_check',k));
  const pressed=k=>Boolean(gm('keyboard_check_pressed',k));
  function create(self){
    dispose();const old=readSave();s={actor:self,previousLives:window._IY3._Xn4,characters:new GeoMatrixCharacters.Characters(self._5n4),chapter:self._Bm4?'space':['moon','space'].includes(old?.stage)?'moon':'earth',cores:old?.cores||[],beacons:old?.beacons||[],time:0,phase:'play',phaseTime:0,buffers:[],staticBuffer:null,skyBuffer:null,dynamic:gm('vertex_create_buffer'),enemies:[],shots:[],hazards:[],corpses:[],particles:[],colliders:[],message:'',messageUntil:0,checkpoint:{x:0,z:0},kills:0,boss:null};
    s.p={x:0,y:10,z:0,vy:0,hp:6,maxHP:6,inv:80,dash:0,dashCD:0,attackCD:0,castCD:0,swing:0,face:Math.PI,moving:false,moveBasis:0,grounded:true};
    self._Gm4=0;self._Im4=0;self._Hm4=10;self._Om4=0;self.browserLandscape=true;
    buildChapter();tell(s.chapter==='space'?'VEYR · THE GRAVE OF STARS — dodge the warnings. Strike when the soul shield opens.':s.chapter==='moon'?'Moon checkpoint restored. Secure the lunar beacons, then enter the star gate.':'Choose your route. Clear all three shrines, claim their cores, then board the rocket. G interacts. X casts rune shots.',8);
  }
  function deleteScenery(){for(const b of [s.staticBuffer,s.skyBuffer])if(b!==null)gm('vertex_delete_buffer',b);s.staticBuffer=s.skyBuffer=null;}
  function buildChapter(playIntro=true){
    deleteScenery();s.enemies=[];s.shots=[];s.hazards=[];s.corpses=[];s.particles=[];s.colliders=[];s.phase='play';s.phaseTime=0;s.checkpoint={x:0,z:0};
    if(window.GeoMatrixWorld?.camera)window.GeoMatrixWorld.camera.yaw=0;
    s.p.maxHP=s.chapter==='space'?15:6;
    Object.assign(s.p,{face:Math.PI,moving:false,moveBasis:0,x:0,z:0,y:terrain(0,0),vy:0,hp:s.p.maxHP,inv:100,grounded:true});
    if(s.chapter==='space'){s.p.z=-210;s.checkpoint={x:0,z:-210};s.boss={hp:260,maxHP:260,x:0,z:170,timer:0,attack:0,cast:null,vulnerable:0,echoIndex:0,echo:null,phase:1,hidden:false,departure:null};s.actor._Xm4=260;if(playIntro)s.phase='boss-intro';}
    else{
      s.boss=null;const taken=s.chapter==='earth'?s.cores:s.beacons;
      for(const [i,r]of routes[s.chapter].entries())if(!taken.includes(r.id)){
        for(let j=0;j<4;j++)spawnEnemy(j===0?'knight':j%2?'skeleton':'wraith',r.x+Math.cos(j*TAU/4)*80,r.z+Math.sin(j*TAU/4)*80,r.id);
        if(s.chapter==='moon')spawnEnemy('knight',r.x,r.z-120,r.id);
      }
      // Crossroads patrols make the routes dangerous even between the objectives.
      for(const [x,z]of [[-330,350],[350,420],[-720,1170],[690,1320],[120,1800]])spawnEnemy('wraith',x,z,null);
      const last=routes[s.chapter].find(r=>r.id===taken.at(-1));if(last)s.checkpoint={x:last.x,z:last.z-110};
      if(taken.length){s.p.x=s.checkpoint.x;s.p.z=s.checkpoint.z;s.p.y=terrain(s.p.x,s.p.z);}
    }
    const m=new Mesh();buildScenery(m);s.staticBuffer=m.upload(s.actor._5n4,null,true);s.vertexCount=m.vertices.length;
    const sky=new Mesh();buildSky(sky);s.skyBuffer=sky.upload(s.actor._5n4,null,true);save();
  }
  function spawnEnemy(kind,x,z,guard=null){
    if(s.enemies.length>=22)return;
    s.enemies.push({kind,x,z,y:terrain(x,z),hp:kind==='knight'?48:kind==='wraith'?24:20,maxHP:kind==='knight'?48:kind==='wraith'?24:20,timer:Math.floor(Math.abs(x+z)%90),guard,hit:0,wind:0});
  }
  function random(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
  function arch(m,x,z,y,col=C.stone,w=96,h=95){m.box(x-w/2,y,z,22,h,28,col);m.box(x+w/2,y,z,22,h,28,col);m.box(x,y+h-14,z,w+40,22,34,col);m.box(x,y+h+8,z,18,12,26,C.gold);}
  function rocket(m,x,y,z,flame=0){
    m.beam([x,y+12,z],[x,y+142,z],25,rgb(207,222,230),12);m.cone(x,y+142,z,25,49,C.red,12);m.beam([x,y+54,z],[x,y+70,z],26,C.red,12);m.sphere(x,y+107,z-23,11,C.ice,10,5,[1,1,.28]);
    for(let i=0;i<4;i++){const a=i*TAU/4,dx=Math.cos(a),dz=Math.sin(a);m.tri([x+dx*22,y+70,z+dz*22],[x+dx*57,y+10,z+dz*57],[x+dx*22,y+10,z+dz*22],C.red);m.beam([x+dx*20,y+15,z+dz*20],[x+dx*43,y,z+dz*43],4,C.stone);}
    if(flame){m.cone(x,y-15-flame,z,17,flame,C.gold,10);m.cone(x,y-8-flame*.65,z,10,flame*.65,rgb(245,252,255),9);}
  }
  function buildScenery(m){
    if(s.chapter==='space'){
      const n=40;for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;m.tri([0,0,0],[Math.cos(a)*465,0,Math.sin(a)*465],[Math.cos(b)*465,0,Math.sin(b)*465],i%2?rgb(28,26,52):rgb(35,32,61));m.quad([Math.cos(a)*465,0,Math.sin(a)*465],[Math.cos(b)*465,0,Math.sin(b)*465],[Math.cos(b)*448,-65,Math.sin(b)*448],[Math.cos(a)*448,-65,Math.sin(a)*448],rgb(15,13,28));}
      m.ring(0,.7,0,437,5,C.gold);m.ring(0,1,0,302,2,C.violet);m.ring(0,1,0,102,2,C.mint);
      for(let i=0;i<8;i++){const a=i/8*TAU,x=Math.cos(a)*405,z=Math.sin(a)*405;m.box(x,0,z,25,55,25,C.stone);m.cone(x,55,z,13,32,C.violet);}
      // Distant ruins and a blue planet hang outside the arena.
      m.sphere(-1100,460,1700,340,rgb(35,86,154),18,10);m.sphere(-1130,500,1425,110,rgb(63,159,124),10,6,[1.1,.5,.2]);
      return;
    }
    const moon=s.chapter==='moon',step=64;
    for(let x=-1088;x<1088;x+=step)for(let z=-256;z<2240;z+=step){
      const x2=x+step,z2=z+step,g=ground(x+step/2,z+step/2);if(g===null)continue;
      const h=(a,b)=>ground(a,b)??g,noise=(Math.sin(x*.022)*Math.cos(z*.017)+1)/2;
      const col=moon?rgb(105+noise*27,113+noise*24,131+noise*26):x<-300?rgb(30+noise*16,66+noise*20,65+noise*15):x>300?rgb(69+noise*18,42+noise*12,40+noise*13):rgb(47+noise*20,58+noise*16,71+noise*20);
      m.quad([x,h(x,z),z],[x2,h(x2,z),z],[x2,h(x2,z2),z2],[x,h(x,z2),z2],col);
      for(const [a,b,nx,nz]of [[[x,h(x,z),z],[x2,h(x2,z),z],x+32,z-33],[[x2,h(x2,z),z],[x2,h(x2,z2),z2],x2+33,z+32],[[x2,h(x2,z2),z2],[x,h(x,z2),z2],x+32,z2+33],[[x,h(x,z2),z2],[x,h(x,z),z],x-33,z+32]])if(ground(nx,nz)===null)m.quad(a,b,[b[0],-125,b[2]],[a[0],-125,a[2]],shade(col,.52));
    }
    // Three paths split, reconnect at bridges, and lead to the launch site.
    const lines=moon?[[[0,0],[-650,580],[-720,1350],[-80,1660],[0,1980]],[[0,0],[650,1050],[700,1420],[-80,1660]]]:[[[0,0],[-720,610],[-720,800],[-700,1410],[0,1550],[0,2010]],[[0,0],[730,560],[730,960],[700,1410],[0,1550]],[[0,0],[0,800],[0,1410],[0,1550]]];
    for(const line of lines)for(let j=0;j<line.length-1;j++){const [ax,az]=line[j],[bx,bz]=line[j+1],n=Math.ceil(Math.hypot(ax-bx,az-bz)/24);for(let k=0;k<n;k++){const t=k/n,t2=(k+1)/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t,x2=ax+(bx-ax)*t2,z2=az+(bz-az)*t2,dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),px=-dz/len*18,pz=dx/len*18,h=ground(x,z),h2=ground(x2,z2);if(h===null||h2===null)continue;m.quad([x+px,h+.9,z+pz],[x-px,h+.9,z-pz],[x2-px,h2+.9,z2-pz],[x2+px,h2+.9,z2+pz],moon?rgb(127,146,162):rgb(104,97,79));}}
    if(!moon)for(const z of [800,1410])for(const x of [-720,0,730]){const y=terrain(x,z);m.box(x,y-5,z,118,5,140,rgb(82,87,90));for(const side of [-1,1])m.beam([x+side*54,y+20,z-70],[x+side*54,y+20,z+70],3,C.gold);}
    const rand=random(moon?1391:7219);
    for(let i=0;i<105;i++){
      const x=(rand()*2-1)*1000,z=rand()*2200,g=ground(x,z);if(g===null||routes[s.chapter].some(r=>Math.hypot(x-r.x,z-r.z)<140)||Math.hypot(x,z)<150||Math.hypot(x,z-2010)<140)continue;
      if(!moon&&x< -240){const h=45+rand()*65;m.beam([x,g,z],[x+8,g+h,z+4],7,rgb(42,34,45));for(let k=0;k<3;k++){const a=k*TAU/3;m.beam([x+4,g+h*.6,z],[x+Math.cos(a)*35,g+h*.9,z+Math.sin(a)*35],4,rgb(49,39,49));}m.cone(x,g+h*.6,z,35,45,rgb(22,82,70));}
      else if(!moon&&x>280){m.cone(x,g,z,20+rand()*22,40+rand()*85,rgb(50,40,51));m.cone(x,g+12,z,6,50,C.red);}
      else{m.sphere(x,g+5,z,12+rand()*20,moon?rgb(84,94,113):C.stone,7,4,[1,.65,1]);}
      s.colliders.push({x,z,r:15});
    }
    for(const r of routes[s.chapter]){const y=terrain(r.x,r.z);m.ring(r.x,y+1,r.z,75,5,C.gold);arch(m,r.x,r.z+45,y,moon?rgb(129,138,154):C.stone);for(const dx of [-85,85]){m.box(r.x+dx,y,r.z,17,50,17,C.stone);m.cone(r.x+dx,y+50,r.z,12,32,moon?C.ice:C.mint);}}
    for(const [x,z]of [[-720,930],[730,710],[-140,1210],[155,1740],[600,1510]]){
      const y=ground(x,z);if(y===null)continue;for(let i=-1;i<=1;i++)m.cone(x+i*27,y,z,13,27,moon?C.bone:C.gold,4);
    }
    const ry=terrain(0,2010);m.ring(0,ry+1,2010,90,9,C.gold);if(moon){arch(m,0,2010,ry,C.stone,112,130);m.ring(0,ry+2,2010,55,5,C.ice);rocket(m,-120,terrain(-120,0),20);}
    if(moon){m.sphere(-1450,780,1800,360,rgb(38,104,187),18,10);m.sphere(-1490,840,1480,110,rgb(73,159,120),10,6,[1.1,.5,.22]);}
    else{
      for(let i=0;i<16;i++){const a=i/16*TAU,x=Math.cos(a)*2200,z=900+Math.sin(a)*2800;m.cone(x,-140,z,400,450+150*Math.sin(i*3),rgb(41,43,64),7);}
      m.sphere(1600,1200,2600,210,rgb(154,175,195),14,8);
    }
  }
  function buildSky(m){
    const rand=random(73013),space=s.chapter!=='earth';

    for(let i=0;i<380;i++){const x=rand()*1366,y=rand()*768,r=.6+rand()*1.8,c=i%5===0?C.gold:i%3===0?C.ice:rgb(213,218,245);m.quad([x-r,y-r,0],[x+r,y-r,0],[x+r,y+r,0],[x-r,y+r,0],c);}
    for(const [cx,cy,r,tilt,hue]of [[330,160,255,.4,C.violet],[1050,245,210,-.5,C.ice]]){
      for(let arm=0;arm<4;arm++)for(let j=0;j<145;j++){const t=j/144,a=t*Math.PI*4+arm/4*TAU,rr=14+t*r,x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr*.31+(Math.cos(a)*rr)*tilt*.25,size=1+5*(1-t),col=shade(hue,.35+.65*(1-t));m.quad([x-size,y-size,0],[x+size,y-size,0],[x+size,y+size,0],[x-size,y+size,0],col);}
      for(let i=12;i>0;i--){const r1=i*2.3;for(let j=0;j<24;j++){const a=j/24*TAU,b=(j+1)/24*TAU;m.tri([cx,cy,0],[cx+Math.cos(a)*r1,cy+Math.sin(a)*r1*.6,0],[cx+Math.cos(b)*r1,cy+Math.sin(b)*r1*.6,0],shade(rgb(250,224,185),1-i*.055));}}
    }
  }
  function syncActor(){const a=s.actor,p=s.p;a._Gm4=p.x;a._Hm4=p.y;a._Im4=p.z;a._Kj4=p.grounded;a._Nm4=p.vy;a._Xm4=s.boss?.hp??0;if(window._IY3._Xn4!==p.hp)window._IY3._Rm4(p.hp);}
  function hurt(n=1){const p=s.p;if(p.inv||p.dash>3||s.phase!=='play')return;p.hp=Math.max(0,p.hp-n);p.inv=65;s.shake=12;tell('Hit! Dash through danger, jump over shockwaves, and keep moving.',2);if(!p.hp){s.phase='dead';s.phaseTime=0;tell('FALLEN · Returning to your checkpoint. The final boss resets on defeat.',3);}syncActor();}
  function respawn(){
    if(s.chapter==='space'){buildChapter(false);tell('The sorcerer reforms. Watch the warning circles and save your dash.',5);return;}
    const p=s.p;Object.assign(p,{x:s.checkpoint.x,z:s.checkpoint.z,y:terrain(s.checkpoint.x,s.checkpoint.z)+2,vy:0,hp:p.maxHP,inv:120,dash:0,grounded:true});s.phase='play';s.phaseTime=0;s.shots=[];s.hazards=[];
  }
  function poof(x,z,colour=C.violet){
    for(let i=0;i<24;i++){const a=i/24*TAU,r=8+(i%5)*6;s.particles.push({x:x+Math.cos(a)*r,y:35+(i%7)*15,z:z+Math.sin(a)*r,vx:Math.cos(a)*(1+i%3),vy:.5+(i%4)*.35,vz:Math.sin(a)*(1+i%3),life:42,max:42,col:colour});}
  }
  function banishBoss(reason){
    const b=s.boss;if(!b)return;
    if(!b.hidden)poof(b.x,b.z);b.hidden=true;b.departure=reason;b.cast=null;b.vulnerable=0;
    s.shots=s.shots.filter(q=>q.friendly);s.hazards=[];
  }
  function returnBoss(){
    const b=s.boss;if(!b?.hidden||s.enemies.some(e=>e.hp>0)||s.hazards.some(h=>h.kind==='raise'&&!h.dead))return false;
    b.hidden=false;b.departure=null;b.echo=null;b.cast=null;b.vulnerable=190;
    s.shots=s.shots.filter(q=>q.friendly);s.hazards=[];poof(b.x,b.z,C.mint);
    tell('POOF! Veyr returns — his soul shield is down. Attack!',4);return true;
  }
  function hitEnemy(e,damage){
    if(e.hp<=0)return;e.hp-=damage;e.hit=10;if(e.hp>0)return;s.kills++;
    if(e.kind==='echo'){s.boss.echo=null;poof(e.x,e.z,C.gold);}
    else{s.corpses.push({x:e.x,y:e.y,z:e.z,age:0,raised:false});if(s.corpses.length>30)s.corpses.shift();if(s.kills%5===0)s.p.hp=Math.min(s.p.maxHP,s.p.hp+1);}
    returnBoss();
  }
  function damageBoss(damage){
    const b=s.boss;if(!b||b.hp<=0||b.hidden)return;
    if(b.echo||b.vulnerable<=0){tell(b.echo?'Defeat the summoned boss to break the shield.':'Soul shield closed — dodge the spell, then strike during recovery.',2);return;}
    const threshold=b.echoIndex<4?Math.ceil(b.maxHP*[.82,.62,.42,.22][b.echoIndex]):0;b.hp=Math.max(threshold,b.hp-damage);
    if(b.echoIndex<4&&b.hp<=threshold)summonEcho();
    if(b.hp<=0){s.phase='victory';s.phaseTime=0;s.shots=[];s.hazards=[];s.enemies=[];save(true);tell('THE GRAVE OF STARS IS SILENT · Earth, Moon, and the galaxies are free.',8);}
  }
  function summonEcho(){
    const b=s.boss,index=b.echoIndex++;banishBoss('echo');b.echo={kind:'echo',echo:index,x:0,z:80,y:0,hp:60+index*12,maxHP:60+index*12,timer:0,hit:0,wind:0};s.enemies.push(b.echo);b.vulnerable=0;b.cast=null;tell(`POOF! Veyr vanishes. Defeat ${echoNames[index]} to bring him back.`,5);
  }
  function aimShot(){
    const p=s.p,a=p.face;let target=null,best=720;
    for(const e of [...s.enemies,...(s.boss&&!s.boss.hidden?[s.boss]:[])]){if(e.hp<=0)continue;const d=dist(p,e),f=((e.x-p.x)*Math.sin(a)+(e.z-p.z)*Math.cos(a))/(d||1);if(d<best&&(f>-.15||d<150)){best=d;target=e;}}
    const dx=target?target.x-p.x:Math.sin(a)*500,dz=target?target.z-p.z:Math.cos(a)*500,len=Math.hypot(dx,dz)||1;
    s.shots.push({x:p.x,y:p.y+19,z:p.z,vx:dx/len*13,vz:dz/len*13,life:65,friendly:true,r:6});
  }
  function playerStep(){
    const p=s.p;p.inv=Math.max(0,p.inv-1);p.dashCD=Math.max(0,p.dashCD-1);p.attackCD=Math.max(0,p.attackCD-1);p.castCD=Math.max(0,p.castCD-1);p.swing=Math.max(0,p.swing-1);
    const camera=window.GeoMatrixWorld.camera;camera.yaw+=((down(81)?1:0)-(down(82)?1:0))*2.6;
    if(pressed(67)){camera.yaw=0;window.GeoMatrixWorld.camera.distance=s.chapter==='space'?310:225;}
    let ix=(down(68)||down(39)?1:0)-(down(65)||down(37)?1:0),iz=(down(87)||down(38)?1:0)-(down(83)||down(40)?1:0),len=Math.hypot(ix,iz)||1;
    if((ix||iz)&&!p.moving)p.moveBasis=camera.yaw;p.moving=Boolean(ix||iz);
    const a=p.moveBasis*Math.PI/180,dx=(ix*Math.cos(a)+iz*Math.sin(a))/len,dz=(iz*Math.cos(a)-ix*Math.sin(a))/len;
    if(ix||iz)p.face=Math.atan2(dx,dz);
    if(pressed(69)&&!p.dashCD){p.dash=11;p.dashCD=52;p.dashX=ix||iz?dx:Math.sin(p.face);p.dashZ=ix||iz?dz:Math.cos(p.face);}
    if((pressed(32)||pressed(74))&&p.grounded){p.vy=s.chapter==='moon'?9.8:8.7;p.grounded=false;}
    const speed=p.dash?10.2:4.2,mx=p.dash?p.dashX:dx,mz=p.dash?p.dashZ:dz;p.dash=Math.max(0,p.dash-1);
    const blocked=(x,z)=>s.colliders.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+10&&p.y<(ground(x,z)??0)+24);
    if(!blocked(p.x+mx*speed,p.z))p.x+=mx*speed;if(!blocked(p.x,p.z+mz*speed))p.z+=mz*speed;
    p.vy-=s.chapter==='moon'?.29:.48;p.y+=p.vy;const floor=ground(p.x,p.z);
    if(floor!==null&&p.y<=floor&&p.vy<=0){p.y=floor;p.vy=0;p.grounded=true;}else p.grounded=false;
    if(p.y< -170){hurt(2);if(s.phase==='play'){p.x=s.checkpoint.x;p.z=s.checkpoint.z;p.y=terrain(p.x,p.z)+5;p.vy=0;p.inv=100;tell('Lost to the chasm. Checkpoint restored.',3);}}
    if(s.phase!=='play')return;
    if(pressed(70)&&!p.attackCD){p.attackCD=18;p.swing=13;for(const e of s.enemies)if(e.hp>0&&dist(p,e)<96&&Math.abs(p.y-e.y)<90)hitEnemy(e,12);if(s.boss&&dist(p,s.boss)<115)damageBoss(12);}
    if((down(88)||down(90))&&!p.castCD){p.castCD=25;aimShot();}
    if(s.chapter!=='space'){
      for(const [x,z]of [[-720,930],[730,710],[-140,1210],[155,1740],[600,1510]])if(Math.hypot(p.x-x,p.z-z)<50&&p.y<(ground(p.x,p.z)??0)+24)hurt();
      if(s.chapter==='moon'&&s.time%140===0)for(let i=0;i<3;i++)addHazard('meteor',p.x+(i-1)*90,p.z+(i%2?80:0),70,76);
      if(s.phase==='play')interact(pressed(71));
    }
  }
  function interact(use){
    const p=s.p,taken=s.chapter==='earth'?s.cores:s.beacons;s.prompt='';
    for(const r of routes[s.chapter])if(dist(p,r)<100&&!taken.includes(r.id)){
      const guards=s.enemies.filter(e=>e.guard===r.id&&e.hp>0);s.prompt=guards.length?`${r.name} · ${guards.length} guardians remain`:`G · ${s.chapter==='earth'?'Claim reactor core':'Activate lunar beacon'}`;
      if(!guards.length&&use){taken.push(r.id);s.checkpoint={x:r.x,z:r.z-110};p.hp=p.maxHP;save();tell(`${r.name} secured · ${taken.length}/3. Checkpoint saved and health restored.`,5);}
    }
    if(Math.hypot(p.x,p.z-2010)<105){s.prompt=taken.length===3?(s.chapter==='earth'?'G · BOARD ROCKET — next stop: the Moon':'G · ENTER THE STAR GATE — final boss'): `${3-taken.length} ${s.chapter==='earth'?'reactor cores':'lunar beacons'} still needed`;
      if(taken.length===3&&use){s.phase=s.chapter==='earth'?'launch':'warp';s.phaseTime=0;s.shots=[];s.hazards=[];tell(s.phase==='launch'?'LIFTOFF · Leaving Earth. Destination: the Moon.':'STAR GATE OPEN · Something ancient waits beyond the galaxies.',7);}}
  }
  function hostileShot(x,z,dx,dz,speed=4,y=undefined,colour=C.mint){const len=Math.hypot(dx,dz)||1;if(s.shots.length<110)s.shots.push({x,y:y??(ground(x,z)??0)+18,z,vx:dx/len*speed,vz:dz/len*speed,life:200,friendly:false,r:7,colour});}
  function addHazard(kind,x,z,r=55,delay=50,extra={}){if(s.hazards.length<55)s.hazards.push({kind,x,z,r,delay,age:0,...extra});}
  function fan(x,z,count,speed,spread=1.1){const a=Math.atan2(s.p.x-x,s.p.z-z);for(let i=0;i<count;i++){const t=a+(i-(count-1)/2)*spread/Math.max(1,count-1);hostileShot(x,z,Math.sin(t),Math.cos(t),speed);}}
  function enemyStep(e){
    if(e.hp<=0)return;e.timer++;e.hit=Math.max(0,e.hit-1);const p=s.p,d=dist(e,p);
    if(e.kind==='echo'){echoStep(e);const radius=Math.hypot(e.x,e.z);if(radius>350){e.x*=350/radius;e.z*=350/radius;}return;}
    if(d>520&&s.chapter!=='space')return;
    const dx=(p.x-e.x)/(d||1),dz=(p.z-e.z)/(d||1),speed=e.kind==='knight'?1.35:e.kind==='wraith'?1.05:1.75;
    if(e.kind==='wraith'){
      if(d>190){const x=e.x+dx*speed,z=e.z+dz*speed;if(ground(x,z)!==null){e.x=x;e.z=z;}}
      if(e.timer%100===0)fan(e.x,e.z,3,3.8,.7);
    }else{
      if(e.timer%115===65){e.wind=32;addHazard('slam',p.x,p.z,e.kind==='knight'?60:37,32);}
      if(d>35&&!e.wind){const x=e.x+dx*speed,z=e.z+dz*speed;if(ground(x,z)!==null){e.x=x;e.z=z;}}
      e.wind=Math.max(0,e.wind-1);if(d<29&&Math.abs(p.y-e.y)<30)hurt();
    }
    e.y=terrain(e.x,e.z)+(e.kind==='wraith'?14+Math.sin(e.timer*.06)*5:0);
  }
  function echoStep(e){
    const p=s.p,d=dist(e,p),dx=(p.x-e.x)/(d||1),dz=(p.z-e.z)/(d||1);e.y=0;
    if(e.echo===0){ // Watcher: twin beam sweeps and eye volleys.
      e.x=Math.sin(e.timer*.015)*210;e.z=80+Math.cos(e.timer*.012)*130;
      if(e.timer%90===0)fan(e.x,e.z,7,4.6,1.7);
      if(e.timer%150===0)addHazard('beam',e.x,e.z,0,48,{angle:Math.atan2(dx,dz)-.7,turn:.012,duration:110});
    }else if(e.echo===1){ // The actual glitch dragon breathes fans and lashes the ground.
      if(d>110){e.x+=dx*1.1;e.z+=dz*1.1;}
      if(e.timer%70===0)fan(e.x,e.z,7,4.4,1.6);
      if(e.timer%95===0)for(let i=0;i<5;i++)addHazard('spike',p.x+(i-2)*42,p.z,35,45+i*7);
      if(e.timer%120===0)addHazard('ring',e.x,e.z,0,30,{speed:4.5});
    }else if(e.echo===2){ // The original gold Lockkeeper charges and slams its hooks.
      if(e.timer%160===1){e.chargeX=dx;e.chargeZ=dz;addHazard('beam',e.x,e.z,0,40,{angle:Math.atan2(dx,dz),duration:12,turn:0});}
      const t=e.timer%160;if(t>40&&t<66){if(!Number.isFinite(e.chargeX)||!Number.isFinite(e.chargeZ)){e.chargeX=dx;e.chargeZ=dz;}e.x=clamp(e.x+e.chargeX*7.5,-350,350);e.z=clamp(e.z+e.chargeZ*7.5,-350,350);if(dist(e,p)<55&&p.y<45)hurt(2);}
      if(t===75||t===105)addHazard('ring',e.x,e.z,0,20,{speed:5});
    }else{ // Singularity: rotating bullet spokes and delayed meteor wells.
      e.x=Math.sin(e.timer*.017)*185;e.z=Math.cos(e.timer*.017)*185;
      if(e.timer%48===0)for(let i=0;i<10;i++){const a=i/10*TAU+e.timer*.008;hostileShot(e.x,e.z,Math.cos(a),Math.sin(a),3.5);}
      if(e.timer%130===0){addHazard('meteor',p.x,p.z,90,75);addHazard('ring',e.x,e.z,0,45,{speed:3.8});}
    }
  }
  function bossStep(){
    const b=s.boss;if(!b||b.hp<=0)return;if(b.hidden){returnBoss();return;}b.timer++;b.vulnerable=Math.max(0,b.vulnerable-1);b.phase=b.hp>170?1:b.hp>85?2:3;
    b.x=Math.sin(b.timer*.008)*190;b.z=140+Math.cos(b.timer*.006)*75;
    if(b.cast){
      b.cast.age++;if(b.cast.age===b.cast.delay)releaseSpell(b.cast.kind);if(b.hidden)return;
      if(b.cast.age>b.cast.delay+24){b.cast=null;b.vulnerable=100-b.phase*8;}
      return;
    }
    if(b.vulnerable>0)return;
    const patterns=['souls','spears','nova','dead','beam','meteors','souls','nova'];
    b.cast={kind:patterns[b.attack++%patterns.length],age:0,delay:55-b.phase*5};tell({souls:'SOUL BARRAGE · Dodge between the green bolts.',spears:'BONE GARDEN · Move away from marked ground.',nova:'DEATH NOVA · Jump over the expanding rings.',dead:'RISE AGAIN · The dead are returning.',beam:'GRAVE BEAM · Dash across the sweeping line.',meteors:'STARFALL · Keep out of the impact circles.'}[b.cast.kind],3);
  }
  function releaseSpell(kind){
    const b=s.boss,p=s.p;if(kind==='souls'){fan(b.x,b.z,5+b.phase*2,4+b.phase*.5,2.2);for(let i=0;i<2;i++)addHazard('volley',b.x,b.z,0,25+i*25);}
    if(kind==='spears')for(let i=0;i<8+b.phase*2;i++){const a=i*2.399,r=35+Math.sqrt(i)*40;addHazard('spike',p.x+Math.cos(a)*r,p.z+Math.sin(a)*r,34,35+i*3);}
    if(kind==='nova')for(let i=0;i<3;i++)addHazard('ring',b.x,b.z,0,15+i*28,{speed:4+b.phase*.5});
    if(kind==='dead')raiseDead(4+b.phase);
    if(kind==='beam'){const a=Math.atan2(p.x-b.x,p.z-b.z);addHazard('beam',b.x,b.z,0,36,{angle:a-.85,turn:.012+b.phase*.003,duration:130});if(b.phase===3)addHazard('beam',b.x,b.z,0,50,{angle:a+1.4,turn:-.017,duration:100});}
    if(kind==='meteors')for(let i=0;i<6+b.phase*2;i++){const a=i*2.399,r=i?80+Math.sqrt(i)*67:0;addHazard('meteor',clamp(p.x+Math.cos(a)*r,-360,360),clamp(p.z+Math.sin(a)*r,-360,360),60+b.phase*7,55+i*7);}
  }
  function raiseDead(n){
    if(s.boss){banishBoss('minions');tell('POOF! Veyr vanishes. Defeat every risen minion to bring him back.',5);}
    const available=s.corpses.filter(c=>!c.raised);for(let i=0;i<n;i++){const c=available[i],a=i/n*TAU+s.time*.01,x=c?c.x:Math.cos(a)*260,z=c?c.z:Math.sin(a)*260;if(c)c.raised=true;addHazard('raise',x,z,28,55,{spawn:i%3===0?'wraith':'skeleton'});}
  }
  function hazardsStep(){
    const p=s.p;for(const h of s.hazards){h.age++;const t=h.age-h.delay;
      if(t<0)continue;
      if(h.kind==='volley'){fan(h.x,h.z,7,4.4,2);h.dead=true;}
      if(h.kind==='raise'){spawnEnemy(h.spawn,h.x,h.z);h.dead=true;}
      if(h.kind==='ring'){const r=t*(h.speed||4);if(Math.abs(Math.hypot(p.x-h.x,p.z-h.z)-r)<14&&p.y<(ground(p.x,p.z)??0)+19)hurt();if(r>950)h.dead=true;}
      if(['spike','slam','meteor'].includes(h.kind)){if(t<20&&dist(p,h)<h.r&&p.y<(ground(p.x,p.z)??0)+(h.kind==='spike'?50:34))hurt(h.kind==='meteor'?2:1);if(t>60)h.dead=true;}
      if(h.kind==='beam'){h.angle+=h.turn;const dx=p.x-h.x,dz=p.z-h.z,along=dx*Math.sin(h.angle)+dz*Math.cos(h.angle),across=Math.abs(dx*Math.cos(h.angle)-dz*Math.sin(h.angle));if(along>0&&along<1050&&across<17&&p.y<34)hurt();if(t>h.duration)h.dead=true;}
    }s.hazards=s.hazards.filter(h=>!h.dead);
  }
  function shotsStep(){
    for(const q of s.shots){q.x+=q.vx;q.z+=q.vz;q.life--;if(q.friendly){const floor=ground(q.x,q.z);if(floor!==null)q.y=floor+22;for(const e of s.enemies)if(e.hp>0&&dist(q,e)<(e.kind==='echo'?43:25)){hitEnemy(e,5);q.life=0;break;}if(q.life&&s.boss&&!s.boss.hidden&&dist(q,s.boss)<40){damageBoss(5);q.life=0;}}
      else if(dist(q,s.p)<18&&Math.abs(q.y-s.p.y-15)<25){hurt();q.life=0;}
    }s.shots=s.shots.filter(q=>q.life>0&&Math.abs(q.x)<2200&&Math.abs(q.z)<3200);
  }
  function finishIntro(){
    if(s?.phase!=='boss-intro')return false;
    s.phase='play';s.phaseTime=0;s.p.inv=120;s.boss.timer=0;s.boss.cast=null;
    Object.assign(window.GeoMatrixWorld.camera,{yaw:0,distance:310,height:122});
    tell('15 lives. Dodge the warnings. Defeat every summon to bring Veyr back.',6);syncActor();return true;
  }
  function introCaption(){
    const t=s.phaseTime;
    if(t<100)return 'Beyond the Moon, the graves of fallen stars awaken.';
    if(t<240)return 'VEYR · THE GRAVE OF STARS';
    if(t<365)return '“The dead remember every battle.”';
    return 'Break his summons. Survive his spells. Your final 15 lives begin here.';
  }
  function step(self){
    if(!s||s.actor!==self)return false;s.time++;s.phaseTime++;
    for(const p of s.particles){p.x+=p.vx;p.y+=p.vy;p.z+=p.vz;p.life--;}s.particles=s.particles.filter(p=>p.life>0);
    s.shake=Math.max(0,(s.shake||0)-1);
    if(pressed(27)){save();goto(8);return true;}
    if(s.phase==='boss-intro'){
      if(s.phaseTime===95)poof(s.boss.x,s.boss.z);
      if(s.phaseTime>480||(s.phaseTime>30&&(pressed(71)||pressed(13))))finishIntro();
      syncActor();return true;
    }
    if(s.phase==='dead'){if(s.phaseTime>105)respawn();syncActor();return true;}
    if(s.phase==='launch'||s.phase==='warp'){
      const duration=s.phase==='launch'?430:170;if(s.phaseTime>duration||(s.phaseTime>140&&pressed(71))){if(s.chapter==='earth'){s.chapter='moon';buildChapter();tell('THE MOON · Low gravity. Activate three beacons to open the star gate. Meteors are falling.',7);}else{s.chapter='space';save();goto(34);}}syncActor();return true;
    }
    if(s.phase==='victory'){if(s.phaseTime>330||(s.phaseTime>100&&pressed(71))){save(true);goto(6);}return true;}
    playerStep();if(s.phase!=='play'){syncActor();return true;}
    for(const e of s.enemies)enemyStep(e);bossStep();hazardsStep();shotsStep();s.enemies=s.enemies.filter(e=>e.hp>0);for(const c of s.corpses)c.age++;
    syncActor();return true;
  }
  function skeleton(m,x,y,z,yaw=0,scale=1,sorcerer=false,casting=false){
    const b=new Mesh(),bone=C.bone,robe=sorcerer?rgb(54,24,86):rgb(41,47,65),t=s.time*.04;
    const limb=(a,c,r=3)=>b.beam(a,c,r,bone,5);
    if(sorcerer){
      b.cone(0,7,0,36,83,robe,10);for(let i=0;i<10;i++){const a=i/10*TAU,aa=(i+1)/10*TAU;b.tri([Math.cos(a)*31,12+8*Math.sin(i*7),Math.sin(a)*31],[Math.cos(aa)*31,12+8*Math.sin((i+1)*7),Math.sin(aa)*31],[Math.cos(a+.3)*18,82,Math.sin(a+.3)*18],i%2?rgb(73,31,109):robe);}
      b.quad([-32,110,15],[32,110,15],[53,9,29],[-47,18,30],rgb(35,18,58));
      for(const side of [-1,1]){b.sphere(side*29,110,0,13,shade(bone,.7),6,3);b.cone(side*31,115,0,9,25,bone,5);}
    }else{for(const side of [-1,1]){const stride=Math.sin(s.time*.16+side*Math.PI),foot=[side*9,Math.max(0,stride)*8,stride*11],knee=[side*10,29+Math.max(0,stride)*4,-stride*5];limb(foot,knee,4);limb(knee,[side*8,57,0],4);}}
    const waist=sorcerer?75:57,shoulder=sorcerer?112:90,head=sorcerer?141:112;
    limb([0,waist,0],[0,shoulder+6,0],4);limb([-19,shoulder,0],[19,shoulder,0],4);
    for(let j=0;j<5;j++){const yy=waist+8+j*5,w=13+j*1.4;for(const side of [-1,1]){limb([0,yy,5],[side*w,yy+1,1],2.5);limb([side*w,yy+1,1],[side*w*.85,yy,-10],2.5);limb([side*w*.85,yy,-10],[side*3,yy-2,-13],2);}}
    const lift=casting?22:Math.sin(t)*5;
    for(const side of [-1,1]){const elbow=[side*37,shoulder-17+lift,0],hand=[side*45,shoulder-37+lift,-9];limb([side*20,shoulder,0],elbow,4);limb(elbow,hand,3);b.sphere(...hand,5,bone,6,3);for(let i=0;i<3;i++)limb([hand[0]+i*2-2,hand[1],hand[2]],[hand[0]+i*2-2,hand[1]-8,hand[2]-3],1);}
    b.sphere(0,head,0,18,bone,10,6,[1,1.2,.85]);
    for(const side of [-1,1]){b.sphere(side*7,head+2,-13,6,C.dark,6,3,[1,1,.45]);b.sphere(side*7,head+2,-16,3,C.mint,6,3);}
    b.tri([-3,head-6,-16],[3,head-6,-16],[0,head-1,-17],C.dark);b.box(0,head-18,-3,22,5,19,bone);for(let i=-2;i<=2;i++)b.box(i*4,head-14,-13,2.5,5,3,bone);
    if(sorcerer){
      b.ring(0,head+17,0,17,4,C.gold,14);for(let i=0;i<7;i++){const a=i/7*TAU;b.cone(Math.cos(a)*18,head+16,Math.sin(a)*18,4,15+(i%2)*11,C.gold,4);}
      b.sphere(0,shoulder-11,-19,5,C.mint,6,3);b.beam([48,7,-8],[48,154,-8],3,C.gold,7);b.ring(48,155,-8,17,3,C.gold,18);b.cone(48,155,-8,10,26,C.mint,6);b.cone(48,155,-8,10,-17,C.ice,6);
      for(let i=0;i<5;i++){const a=t+i/5*TAU;b.box(Math.cos(a)*64,92+Math.sin(a*2)*11,Math.sin(a)*64,4,17,4,bone);}
    }
    const co=Math.cos(yaw),si=Math.sin(yaw);for(const v of b.vertices)m.vertices.push([x+(v[0]*co+v[2]*si)*scale,y+v[1]*scale,z+(v[2]*co-v[0]*si)*scale,v[3],v[4]]);
  }
  function drawDynamic(m){
    const p=s.p,t=s.time;
    if(s.chapter==='earth')rocket(m,0,terrain(0,2010)+(s.phase==='launch'?Math.max(0,s.phaseTime-60)*2.1:0),2010,s.phase==='launch'?55+Math.sin(t*1.7)*15:0);
    if(s.chapter!=='space')for(const r of routes[s.chapter]){const taken=(s.chapter==='earth'?s.cores:s.beacons).includes(r.id),y=terrain(r.x,r.z);m.ring(r.x,y+3,r.z,38+Math.sin(t*.04)*3,3,taken?C.mint:C.gold);if(!taken){m.cone(r.x,y+30+Math.sin(t*.04)*7,r.z,13,30,C.ice,6);m.cone(r.x,y+30+Math.sin(t*.04)*7,r.z,13,-20,C.violet,6);m.beam([r.x,y+70,r.z],[r.x,y+210,r.z],1.4,C.ice);}}
    for(const c of s.corpses)if(!c.raised){m.beam([c.x-13,c.y+2,c.z],[c.x+13,c.y+2,c.z+6],2,shade(C.bone,.65),4);m.sphere(c.x+15,c.y+4,c.z+5,5,shade(C.bone,.65),6,3);}
    for(const e of s.enemies){if(e.kind==='echo'){m.vertices.push(...GeoMatrixBosses.build(e,p,s.time).vertices);continue;}skeleton(m,e.x,e.y,e.z,Math.atan2(p.x-e.x,p.z-e.z)+Math.PI,e.kind==='knight'?.56:.39,false,e.wind>0);if(e.kind==='knight'){m.box(e.x,e.y+35,e.z,29,14,16,shade(C.stone,.8));m.cone(e.x,e.y+65,e.z,11,14,C.gold,5);}if(e.kind==='wraith'){m.cone(e.x,e.y,e.z,18,44,rgb(52,22,87),8);m.ring(e.x,e.y+5,e.z,23,2,C.violet,16);}if(e.hit)m.ring(e.x,e.y+2,e.z,19,4,C.red,12);}
    const b=s.boss;
    if(b){
      const rise=s.phase==='boss-intro'?clamp((s.phaseTime-95)/120,0,1):1;
      const y=12+Math.sin(t*.035)*9-(1-rise)*190,fade=s.phase==='victory'?Math.min(200,s.phaseTime)*.5:0;
      if(!b.hidden&&rise>0&&(s.phase!=='victory'||s.phaseTime<190))skeleton(m,b.x,y+fade,b.z,Math.atan2(p.x-b.x,p.z-b.z)+Math.PI,1.12,true,Boolean(b.cast)||s.phase==='boss-intro');
      if(s.phase==='boss-intro'){m.ring(b.x,2,b.z,35+Math.min(100,s.phaseTime*.25),4,C.violet);for(let i=0;i<7;i++){const a=i/7*TAU+t*.025;m.cone(b.x+Math.cos(a)*65,2,b.z+Math.sin(a)*65,7,15+Math.sin(t*.05+i)*8,C.mint,5);}}
      if(!b.hidden&&rise>.7&&b.hp>0&&!b.vulnerable){for(let i=0;i<3;i++)m.ring(b.x,y+38+i*39,b.z,66+Math.sin(t*.04+i)*8,2.5,C.violet,30);}
      if(!b.hidden&&b.cast){const radius=55+b.cast.age;m.ring(b.x,2,b.z,radius,4,C.mint,36);}
      if(s.phase==='victory')for(let i=0;i<25;i++){const a=i*2.399+t*.02,r=s.phaseTime*1.2;m.box(b.x+Math.cos(a)*r,25+s.phaseTime*.8+Math.sin(i)*30,b.z+Math.sin(a)*r,4,13,4,C.bone);}
    }
    for(const h of s.hazards){
      const time=h.age-h.delay,y=terrain(h.x,h.z)+1,warning=time<0;
      if(h.kind==='ring'){if(warning)m.ring(h.x,y,h.z,28,3,C.gold,24);else m.ring(h.x,y+7,h.z,time*(h.speed||4),9,C.mint,48);}
      else if(h.kind==='beam'){const len=970,end=[h.x+Math.sin(h.angle)*len,warning?y+1:y+15,h.z+Math.cos(h.angle)*len];m.beam([h.x,warning?y+1:y+15,h.z],end,warning?1.7:8,warning?C.red:C.mint,6);}
      else if(h.kind!=='volley'){
        m.ring(h.x,y,h.z,h.r,warning?2:7,warning?C.red:C.mint,22);
        if(h.kind==='meteor'){const yy=warning?Math.max(30,(h.delay-h.age)*6):8;m.sphere(h.x,y+yy,h.z,warning?15:h.r*.45,C.gold,7,4);}
        if(h.kind==='spike'&&!warning&&time<45)m.cone(h.x,y,h.z,18,60,C.bone,5);
        if(h.kind==='raise'){m.ring(h.x,y+3,h.z,17,4,C.violet,18);m.beam([h.x,y,h.z],[h.x,y+Math.max(5,h.age)*.9,h.z],2,C.mint);}
      }
    }
    for(const p of s.particles)m.sphere(p.x,p.y,p.z,14*p.life/p.max,shade(p.col,.45+.55*p.life/p.max),6,3);
    for(const q of s.shots)m.sphere(q.x,q.y,q.z,q.r,q.friendly?C.ice:q.colour,6,3);
    if(p.swing){const a=p.face+(p.swing/13-.5)*2.8;const base=[p.x+Math.sin(a)*18,p.y+18,p.z+Math.cos(a)*18],tip=[p.x+Math.sin(a)*77,p.y+27,p.z+Math.cos(a)*77];m.beam(base,tip,3,C.ice,5);}
    if(p.dash)for(let i=1;i<4;i++)m.sphere(p.x-p.dashX*i*11,p.y+15,p.z-p.dashZ*i*11,9-i*2,C.ice,6,3);
    if(s.chapter==='moon'&&s.beacons.length===3)m.beam([0,terrain(0,2010)+15,2010],[0,terrain(0,2010)+120,2010],24,C.violet,12);
  }
  function render(self){
    if(!s||s.actor!==self)return false;
    const colour=gm('draw_get_colour'),alpha=gm('draw_get_alpha'),shader=gm('shader_current'),view=gm('matrix_get',0),projection=gm('matrix_get',1),world=gm('matrix_get',2);
    gm('gpu_push_state');try{
      gm('shader_reset');gm('draw_set_colour',0xffffff);gm('draw_set_alpha',1);gm('gpu_set_blendmode',0);gm('gpu_set_fog',false,0,0,1);gm('gpu_set_ztestenable',false);gm('gpu_set_zwriteenable',false);gm('matrix_set',2,gm('matrix_build_identity'));
      const space=s.chapter!=='earth'||s.phase==='launch'&&s.phaseTime>200;
      gm('draw_clear',space?rgb(4,3,15):rgb(19,27,43));
      if(space&&s.skyBuffer!==null)gm('vertex_submit',s.skyBuffer,4,-1);
      const p=s.p,camera=window.GeoMatrixWorld.camera,a=camera.yaw*Math.PI/180,viewDistance=s.chapter==='space'?Math.max(170,camera.distance):camera.distance;let eye=[p.x-Math.sin(a)*viewDistance,p.y+camera.height+(s.chapter==='space'?32:0),p.z-Math.cos(a)*viewDistance],target=[p.x+Math.sin(a)*40,p.y+(s.chapter==='space'?65:22),p.z+Math.cos(a)*40];
      if(s.phase==='boss-intro'){
        const t=s.phaseTime,b=s.boss;
        if(t<110){const u=t/110;eye=[440-u*170,220-u*45,-540+u*120];target=[0,55,80];}
        else if(t<350){const u=(t-110)/240,angle=-.7+u*1.35;eye=[b.x+Math.sin(angle)*255,145+Math.sin(u*Math.PI)*28,b.z-Math.cos(angle)*255];target=[b.x,93,b.z];}
        else{const u=clamp((t-350)/130,0,1),ease=u*u*(3-2*u);eye=[180*(1-ease),160-6*ease,-60-460*ease];target=[0,90-25*ease,100-270*ease];}
      }
      if(s.phase==='launch'){const t=s.phaseTime,ry=terrain(0,2010)+Math.max(0,t-60)*2.1,angle=t*.012;eye=[Math.sin(angle)*230,ry+85,2010-Math.cos(angle)*230];target=[0,ry+90,2010];}
      if(s.phase==='warp'){const a=s.phaseTime*.025;eye=[Math.sin(a)*180,terrain(0,2010)+100,2010-Math.cos(a)*180];target=[0,terrain(0,2010)+65,2010];}
      if(s.shake)eye[0]+=Math.sin(s.time*3)*s.shake*.3;
      const perspective=gm('matrix_build_projection_perspective_fov',63,canvas.width/canvas.height,3,11000);perspective[5]*=-1;gm('matrix_set',1,perspective);gm('matrix_set',0,gm('matrix_build_lookat',...eye,...target,0,1,0));
      gm('gpu_set_ztestenable',true);gm('gpu_set_zwriteenable',true);gm('draw_clear_depth',1);
      if(s.chapter==='earth')gm('gpu_set_fog',true,rgb(24,32,49),1100,4800);
      gm('vertex_submit',s.staticBuffer,4,-1);const dynamic=new Mesh();drawDynamic(dynamic);dynamic.upload(self._5n4,s.dynamic);gm('vertex_submit',s.dynamic,4,-1);
      if(!['launch','warp'].includes(s.phase)&&(!p.inv||s.time%10<7))s.characters.drawAvatar(p,s.time);

    }finally{
      gm('gpu_pop_state');gm('matrix_set',2,world);gm('matrix_set',1,projection);gm('matrix_set',0,view);if(shader===-1)gm('shader_reset');else gm('shader_set',shader);gm('draw_set_colour',colour);gm('draw_set_alpha',alpha);
    }return true;
  }
  function status(){
    if(!s)return null;const b=s.boss,taken=s.chapter==='earth'?s.cores:s.beacons;
    return {chapter:s.chapter,phase:s.phase,cinematic:s.phase==='boss-intro'?{caption:introCaption(),canSkip:s.phaseTime>30}:null,title:s.chapter==='earth'?'I · THE SHATTERED EARTH':s.chapter==='moon'?'II · ECHOES OF THE MOON':'III · THE GRAVE OF STARS',health:s.p.hp,maxHealth:s.p.maxHP,objectives:taken.length,quest:s.chapter==='earth'?'Recover 3 reactor cores → board the rocket':s.chapter==='moon'?'Activate 3 lunar beacons → enter the star gate':'Defeat Veyr and his summoned bosses',prompt:s.prompt||'',message:s.time<s.messageUntil?s.message:'',boss:b?{hp:b.hp,max:b.maxHP,phase:b.phase,shield:Boolean(b.hidden||!b.vulnerable),hidden:b.hidden,departure:b.departure,remaining:s.enemies.filter(e=>e.hp>0).length+s.hazards.filter(h=>h.kind==='raise'&&!h.dead).length,echo:b.echo?{name:echoNames[b.echo.echo],hp:b.echo.hp,max:b.echo.maxHP}:null}:null,player:{x:s.p.x,z:s.p.z,yaw:window.GeoMatrixWorld.camera.yaw},markers:s.chapter==='space'?[]:routes[s.chapter].map(r=>({...r,taken:taken.includes(r.id)})),dashReady:s.p.dashCD===0};
  }
  function dispose(self){if(!s||self&&s.actor!==self)return;save(s.phase==='victory');deleteScenery();s.characters.dispose();gm('vertex_delete_buffer',s.dynamic);window._IY3._Rm4(s.previousLives);s=null;}
  window.GeoMatrixJourney={create,step,render,dispose,status,ground,skipIntro:finishIntro,getState:()=>s,save,exit(){save();goto(8);},restart(){if(s){s.cores=[];s.beacons=[];s.chapter='earth';buildChapter();}}};
})();
