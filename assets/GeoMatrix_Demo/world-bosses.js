/* Articulated 3D interpretations of the original bosses: no sprite standees. */
(() => {
  const {Mesh,rgb,shade}=GeoMatrixMeshes,TAU=Math.PI*2;
  const C={armour:rgb(22,28,49),blue:rgb(42,71,116),eye:rgb(35,198,255),dark:rgb(5,10,23),gold:rgb(194,132,38),trim:rgb(255,206,85),steel:rgb(127,141,157),pink:rgb(224,36,126),teal:rgb(21,151,161),red:rgb(222,51,79),bone:rgb(245,226,173)};
  function eye(m,x,y,z,r,col=C.eye){m.sphere(x,y,z,r*1.18,C.dark,7,4,[1,1,.65]);m.sphere(x,y,z+r*.55,r,col,7,4,[.8,.95,.42]);m.sphere(x,y,z+r*.94,r*.35,C.dark,6,3,[.5,1,.3]);}
  function watcher(m,e,t){
    const bob=Math.sin(t*2)*3;
    m.sphere(0,64+bob,0,43,C.armour,12,7,[1.1,.74,1]);m.sphere(0,52+bob,-33,35,C.blue,10,6,[1,.7,1.15]);
    // Eight independently stepping, jointed legs, with luminous armour seams.
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const phase=t*4+i*Math.PI*.65+(side>0?Math.PI:0),lift=Math.max(0,Math.sin(phase))*16,z=(i-1.5)*19;
      const hip=[side*27,61+bob,z],knee=[side*(58+i*4),66+lift*.5,z-16+i*5],ankle=[side*(86+i*5),24+lift,z+Math.cos(phase)*12],toe=[side*(101+i*4),3+lift,z+19+Math.cos(phase)*15];
      m.sphere(...hip,7,C.blue,7,4);m.beam(hip,knee,7,C.armour,6);m.beam(knee,ankle,5,C.blue,6);m.beam(ankle,toe,3,C.armour,5);m.beam([knee[0],knee[1]+2,knee[2]+2],[ankle[0],ankle[1]+2,ankle[2]+2],1.3,C.eye,4);m.sphere(...knee,4,C.eye,6,3);
    }
    // The original triangular face is a deep, faceted shield covered in eyes.
    m.tri([-44,63+bob,28],[44,63+bob,28],[0,124+bob,10],C.blue);m.tri([-44,63+bob,28],[0,124+bob,10],[-32,70+bob,-10],C.armour);m.tri([44,63+bob,28],[32,70+bob,-10],[0,124+bob,10],C.armour);
    for(let row=0;row<4;row++){const count=7-row*2;for(let i=0;i<count;i++)eye(m,(i-(count-1)/2)*11,70+row*15+bob,30-row*4,4.7);}
    for(const side of [-1,1]){const open=8+Math.sin(t*3)*5;m.beam([side*22,48+bob,27],[side*(31+open),27+bob,58],7,C.blue,6);m.cone(side*(31+open),25+bob,60,6,-23,C.eye,5);}
  }
  function dragon(m,e,t){
    const flap=Math.sin(t*3.6),breath=e.timer%70<14,bodyY=49+Math.sin(t*2.4)*3;
    m.sphere(0,bodyY,-12,33,C.teal,12,7,[1,.85,1.65]);m.sphere(0,bodyY-7,3,26,C.pink,10,6,[.8,.75,1.4]);
    let tail=[0,bodyY,-50];for(let i=1;i<=6;i++){const end=[Math.sin(t*2-i*.55)*i*4,bodyY-i*4,-50-i*19];m.beam(tail,end,Math.max(2,13-i*1.8),i%2?C.teal:C.pink,7);tail=end;}
    m.beam([0,bodyY+7,19],[0,82,43],17,C.teal,8);m.sphere(0,92,63,23,C.red,10,6,[1.13,.65,1.55]);m.box(0,87,83,33,10,31,C.red);
    const jawY=breath?71:82;m.box(0,jawY,80,28,6,34,C.pink);m.box(0,jawY+5,86,23,Math.max(3,87-jawY),23,C.dark);
    for(const side of [-1,1]){eye(m,side*15,99,76,6,C.trim);m.beam([side*13,105,54],[side*24,127,34],4,C.eye,6);for(let i=0;i<4;i++)m.cone(side*12,87,76+i*6,2,-6,C.bone,4);}
    for(let i=0;i<6;i++)m.cone(0,bodyY+25,-45+i*15,6,13+i%2*6,C.pink,5);
    for(const side of [-1,1]){
      const shoulder=[side*24,bodyY+15,-5],elbow=[side*73,85+flap*22,-12],tip=[side*132,70+flap*45,-52],back=[side*92,43+flap*32,-92];
      m.beam(shoulder,elbow,5,C.teal,6);m.beam(elbow,tip,3,C.teal,6);m.beam(elbow,back,3,C.teal,6);m.tri(shoulder,elbow,back,C.pink);m.tri(elbow,tip,back,shade(C.pink,.75));m.tri(shoulder,back,[side*21,bodyY,-42],shade(C.teal,.8));
      for(const z of [-28,23]){const phase=t*4+side+z*.04,lift=Math.max(0,Math.sin(phase))*8,knee=[side*30,23+lift,z],foot=[side*36,5+lift,z+Math.cos(phase)*11];m.beam([side*21,bodyY-9,z],knee,7,C.teal,6);m.beam(knee,foot,5,C.red,6);for(let i=-1;i<=1;i++)m.beam(foot,[foot[0]+i*4,foot[1]-2,foot[2]+13],2,C.trim,4);}
    }
    if(breath)m.sphere(0,81,107,8+Math.sin(t*13)*2,C.trim,7,4);
  }
  function lockkeeper(m,e,t){
    const bob=Math.abs(Math.sin(t*3))*3,charge=e.timer%160>40&&e.timer%160<66;
    m.box(0,35+bob,0,78,69,48,C.gold);m.box(0,43+bob,26,65,50,6,C.trim);m.box(0,48+bob,30,48,40,3,C.gold);
    m.sphere(0,77+bob,34,12,C.dark,8,5,[1,1,.28]);m.box(0,48+bob,34,8,24,3,C.dark);m.sphere(0,78+bob,38,4,C.trim,7,4,[1,1,.3]);
    // A thick steel U-shackle, genuinely rounded in depth and visible from behind.
    m.beam([-28,99+bob,0],[-28,129+bob,0],7,C.steel,8);m.beam([28,99+bob,0],[28,129+bob,0],7,C.steel,8);
    for(let i=0;i<12;i++){const a=i/12*Math.PI,b=(i+1)/12*Math.PI;m.beam([Math.cos(a)*28,129+bob+Math.sin(a)*28,0],[Math.cos(b)*28,129+bob+Math.sin(b)*28,0],7,C.steel,8);}
    for(const side of [-1,1]){
      const swing=Math.sin(t*3+side*Math.PI)*10,shoulder=[side*45,88+bob,0],elbow=[side*63,65+bob,charge?15:swing],wrist=[side*73,43+bob,charge?40:swing+8];
      m.sphere(...shoulder,10,C.trim,8,5);m.beam(shoulder,elbow,7,C.gold,6);m.sphere(...elbow,8,C.steel,8,5);m.beam(elbow,wrist,6,C.gold,6);
      for(let i=0;i<15;i++){const a=.4+i/15*5.3,b=.4+(i+1)/15*5.3,point=q=>[wrist[0]+Math.cos(q)*12,wrist[1]-14+Math.sin(q)*12,wrist[2]];m.beam(point(a),point(b),4,C.steel,6);}
      const lift=Math.max(0,Math.sin(t*4+side*Math.PI))*8,knee=[side*23,24+lift,0],foot=[side*27,5+lift,Math.cos(t*4+side*Math.PI)*10];m.beam([side*23,40+bob,0],knee,7,C.steel,6);m.beam(knee,foot,6,C.gold,6);m.box(foot[0],foot[1]-4,foot[2]+4,24,11,29,C.steel);
      for(const yy of [48,92])m.sphere(side*28,yy+bob,32,4,C.steel,6,3);
    }
  }
  function gravity(m,e,t){
    const purple=rgb(125,72,231),ice=rgb(119,244,255);m.sphere(0,80,0,43,purple,14,9);m.sphere(0,80,38,22,ice,10,6,[1,1,.55]);m.sphere(0,80,49,10,0xffffff,8,5);
    const point=(a,r,depth)=>[Math.cos(a)*r,80+Math.sin(a)*r,depth+Math.sin(a*2+t)*13];
    for(let i=0;i<6;i++){const a=i/6*TAU+t,tip=point(a,91,2),l=point(a-.36,55,2),r=point(a+.36,55,2),tb=point(a,91,-13),lb=point(a-.36,55,-13),rb=point(a+.36,55,-13);m.tri(tip,l,r,ice);m.tri(tb,rb,lb,purple);m.quad(tip,l,lb,tb,purple);m.quad(tip,tb,rb,r,purple);m.beam(tip,l,1.7,0xffffff,4);}
  }
  function build(e,p,time){
    const local=new Mesh(),out=new Mesh(),t=e.timer*.035,builders=[watcher,dragon,lockkeeper,gravity];builders[e.echo](local,e,t);
    const yaw=Math.atan2(p.x-e.x,p.z-e.z),c=Math.cos(yaw),si=Math.sin(yaw);
    for(const [x,y,z,col,a]of local.vertices)out.vertices.push([e.x+x*c+z*si,e.y+y,e.z+z*c-x*si,e.hit?shade(col,1.3):col,a]);
    return out;
  }
  window.GeoMatrixBosses={build};
})();
