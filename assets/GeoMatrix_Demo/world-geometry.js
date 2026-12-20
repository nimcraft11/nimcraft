/* Small native GameMaker mesh builder. All geometry stays local to this game. */
(() => {
  const gm=(name,...args)=>{const fn=window[window._fR4?.[name]];if(typeof fn!=='function')throw Error(`Missing graphics API: ${name}`);return fn(...args);};
  const rgb=(r,g,b)=>Math.max(0,Math.min(255,Math.round(r)))|(Math.max(0,Math.min(255,Math.round(g)))<<8)|(Math.max(0,Math.min(255,Math.round(b)))<<16);
  const shade=(c,t)=>rgb((c&255)*t,((c>>8)&255)*t,((c>>16)&255)*t);
  class Mesh {
    constructor(){this.vertices=[];}
    tri(a,b,c,col,alpha=1){for(const p of [a,b,c])this.vertices.push([...p,col,alpha]);}
    quad(a,b,c,d,col,alpha=1){this.tri(a,b,c,col,alpha);this.tri(a,c,d,col,alpha);}
    box(x,y,z,w,h,d,col){
      const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],d1=[x-w/2,y,z+d/2],up=p=>[p[0],p[1]+h,p[2]];
      this.quad(up(a),up(b),up(c),up(d1),shade(col,1.12));this.quad(a,d1,up(d1),up(a),shade(col,.68));this.quad(d1,c,up(c),up(d1),shade(col,.85));this.quad(c,b,up(b),up(c),col);this.quad(b,a,up(a),up(b),shade(col,.78));
    }
    cone(x,y,z,r,h,col,n=9){for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;this.tri([x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x,y+h,z],[x+Math.cos(b)*r,y,z+Math.sin(b)*r],shade(col,.7+.3*(Math.cos(a)+1)/2));}}
    sphere(x,y,z,r,col,n=10,rings=6,scale=[1,1,1]){
      const p=(a,b)=>[x+Math.sin(b)*Math.cos(a)*r*scale[0],y+Math.cos(b)*r*scale[1],z+Math.sin(b)*Math.sin(a)*r*scale[2]];
      for(let j=0;j<rings;j++)for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,t=j/rings*Math.PI,t2=(j+1)/rings*Math.PI;this.quad(p(a,t),p(b,t),p(b,t2),p(a,t2),shade(col,.65+.35*(Math.cos(a-.7)*Math.sin(t)+1)/2));}
    }
    beam(a,b,r,col,n=6){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz)||1,u=Math.hypot(dx,dz)>1e-4?[-dz/Math.hypot(dx,dz),0,dx/Math.hypot(dx,dz)]:[1,0,0];
      const v=[dy*u[2]/len,(dz*u[0]-dx*u[2])/len,-dy*u[0]/len],p=(o,t)=>o.map((c,i)=>c+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
      for(let i=0;i<n;i++){const t=i/n*Math.PI*2,t2=(i+1)/n*Math.PI*2;this.quad(p(a,t),p(a,t2),p(b,t2),p(b,t),shade(col,.72+.28*i/n));}
    }
    ring(x,y,z,r,width,col,n=36){for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,p=(t,d)=>[x+Math.cos(t)*d,y,z+Math.sin(t)*d];this.quad(p(a,r),p(b,r),p(b,r+width),p(a,r+width),col);}}
    upload(format,buffer=null,freeze=false){
      if(buffer===null)buffer=gm('vertex_create_buffer');gm('vertex_begin',buffer,format);
      for(const [x,y,z,c,a] of this.vertices){gm('vertex_position_3d',buffer,x,y,z);gm('vertex_colour',buffer,c,a);}
      gm('vertex_end',buffer);if(freeze)gm('vertex_freeze',buffer);return buffer;
    }
  }
  window.GeoMatrixMeshes={Mesh,gm,rgb,shade};
})();
