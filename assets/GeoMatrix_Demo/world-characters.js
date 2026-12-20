/* Rounded, painted avatar meshes with a single front face and layered equipment. */
(() => {
  const {Mesh,gm,rgb,shade}=GeoMatrixMeshes;
  class Characters {
    constructor(format){this.format=format;this.frames=new Map();this.revision=-1;}
    clearFrames(){for(const frame of this.frames.values())for(const buffer of Object.values(frame))if(buffer!==null)gm('vertex_delete_buffer',buffer);this.frames.clear();}
    // Merge horizontal pixel runs; only silhouette edges receive extrusion walls.
    prism(front,width,height,{back=front,scale=.55,depth=12,frontZ=depth/2,baseY=0}={}){
      const m=new Mesh(),solid=(x,y)=>x>=0&&x<width&&y>=0&&y<height&&front[(y*width+x)*4+3]>=100;
      const colour=(data,x,y)=>{const i=(y*width+x)*4;return rgb(data[i],data[i+1],data[i+2]);};
      const px=x=>(x-width/2)*scale,py=y=>baseY+(height-y)*scale,backZ=frontZ-depth;
      for(let y=0;y<height;y++)for(let x=0;x<width;){
        if(!solid(x,y)){x++;continue;}const start=x,col=colour(front,x,y),bc=colour(back,x,y);
        while(x+1<width&&solid(x+1,y)&&colour(front,x+1,y)===col&&colour(back,x+1,y)===bc)x++;
        const end=x+1,l=px(start),r=px(end),top=py(y),bottom=py(y+1);
        m.quad([l,bottom,frontZ],[r,bottom,frontZ],[r,top,frontZ],[l,top,frontZ],col);
        m.quad([r,bottom,backZ],[l,bottom,backZ],[l,top,backZ],[r,top,backZ],shade(bc,.85));
        for(let xx=start;xx<end;xx++){
          const a=px(xx),b=px(xx+1),side=shade(colour(back,xx,y),.7);
          if(!solid(xx,y-1))m.quad([a,top,backZ],[a,top,frontZ],[b,top,frontZ],[b,top,backZ],side);
          if(!solid(xx,y+1))m.quad([a,bottom,frontZ],[a,bottom,backZ],[b,bottom,backZ],[b,bottom,frontZ],side);
        }
        if(!solid(start-1,y))m.quad([l,bottom,backZ],[l,bottom,frontZ],[l,top,frontZ],[l,top,backZ],shade(bc,.7));
        if(!solid(end,y))m.quad([r,bottom,frontZ],[r,bottom,backZ],[r,top,backZ],[r,top,frontZ],shade(bc,.7));
        x++;
      }
      return m;
    }
    volume(front,back,width,height,{scale=.55,depth=16,baseY=0}={}){
      const m=new Mesh(),solid=(x,y)=>x>=0&&x<width&&y>=0&&y<height&&front[(y*width+x)*4+3]>=100;
      let left=width,right=0,top=height,bottom=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(solid(x,y)){left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);}
      if(left>=right)return m;
      const cx=(left+right)/2,cy=(top+bottom)/2,rx=(right-left)/2,ry=(bottom-top)/2;
      const point=(x,y,side)=>[(x-width/2)*scale,baseY+(height-y)*scale,side*depth*Math.sqrt(Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2))];
      const colour=(data,x,y)=>{const i=(y*width+x)*4;return rgb(data[i],data[i+1],data[i+2]);};
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)if(solid(x,y)){
        const f=[point(x,y,1),point(x+1,y,1),point(x+1,y+1,1),point(x,y+1,1)],b=[point(x,y,-1),point(x+1,y,-1),point(x+1,y+1,-1),point(x,y+1,-1)];
        const light=.76+.24*(1-(x-left)/(right-left));m.quad(f[3],f[2],f[1],f[0],shade(colour(front,x,y),light));m.quad(b[2],b[3],b[0],b[1],shade(colour(back,x,y),light*.9));
        for(const [edge,nx,ny]of[[0,x,y-1],[1,x+1,y],[2,x,y+1],[3,x-1,y]])if(!solid(nx,ny)){const next=(edge+1)%4;m.quad(f[edge],f[next],b[next],b[edge],shade(colour(back,x,y),.65));}
      }
      return m;
    }
    avatar(frame){
      const a=window.GeoMatrixAvatar?.getWorldAppearance(frame);if(!a)return null;
      if(a.revision!==this.revision){this.clearFrames();this.revision=a.revision;}
      if(this.frames.has(a.frame))return this.frames.get(a.frame);
      const buffer=mesh=>mesh.vertices.length?mesh.upload(this.format,null,true):null;
      const result={body:buffer(this.volume(a.front,a.back,64,64)),
        left:buffer(this.volume(a.leftHand,a.leftHand,64,64,{depth:5,baseY:-10})),right:buffer(this.volume(a.rightHand,a.rightHand,64,64,{depth:5,baseY:-10})),
        hat:buffer(this.prism(a.hat,64,64,{depth:3,frontZ:20})),front:buffer(this.prism(a.frontItem,64,64,{depth:2,frontZ:18})),back:buffer(this.prism(a.backItem,64,64,{depth:2,frontZ:-17}))};
      this.frames.set(a.frame,result);return result;
    }
    matrix(x,y,z,yaw){
      const m=gm('matrix_build_identity'),c=Math.cos(yaw),s=Math.sin(yaw);
      m[0]=c;m[2]=-s;m[8]=s;m[10]=c;m[12]=x;m[13]=y;m[14]=z;return m;
    }
    drawAvatar(p,time){
      const frame=this.avatar(Math.floor(time/9));if(!frame)return false;
      gm('matrix_set',2,this.matrix(p.x,p.y,p.z,p.face));
      for(const key of ['back','body','front','hat'])if(frame[key]!==null)gm('vertex_submit',frame[key],4,-1);
      for(const [key,side]of[['left',-1],['right',1]]){
        if(frame[key]===null)continue;
        const sway=Math.sin(time*.1)*1.2+(p.moving?Math.sin(time*.18+side)*2:0);gm('matrix_set',2,this.matrix(p.x+Math.cos(p.face)*side*22,p.y+sway,p.z-Math.sin(p.face)*side*22,p.face));gm('vertex_submit',frame[key],4,-1);
      }
      gm('matrix_set',2,gm('matrix_build_identity'));return true;
    }
    dispose(){this.clearFrames();}
  }
  window.GeoMatrixCharacters={Characters};
})();
