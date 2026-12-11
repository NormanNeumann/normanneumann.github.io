// Lloyd iterations on RGB pixels, fixed initial sample positions.
let pixels,centers,step;
onmessage=({data})=>{
 if(data.pixels){
   pixels=data.pixels;step=0;
   centers=Array.from({length:data.k},(_,j)=>{const i=4*Math.floor((j+.5)*pixels.length/(4*data.k));return Array.from(pixels.slice(i,i+3))})
 }
 const out=new Uint8ClampedArray(pixels.length),sums=centers.map(()=>[0,0,0,0]);let error=0;
 const stride=97, points=new Uint8Array(Math.ceil(pixels.length / (4*stride))*3);
 for(let i=0;i<pixels.length;i+=4){
   let best=Infinity,index=0;
   for(let j=0;j<centers.length;j++){
     const c=centers[j],d=(pixels[i]-c[0])**2+(pixels[i+1]-c[1])**2+(pixels[i+2]-c[2])**2;
     if(d<best){best=d;index=j}
   }
   if((i/4)%stride===0){
     const j=i/(4*stride)*3;
     points[j]=pixels[i];points[j+1]=pixels[i+1];points[j+2]=index;
   }
   error+=best;
   for(let m=0;m<3;m++){sums[index][m]+=pixels[i+m];out[i+m]=centers[index][m]}
   sums[index][3]++;out[i+3]=255
 }
 centers=sums.map((r,i)=>r[3]?r.slice(0,3).map(v=>v/r[3]):centers[i]);
 postMessage({image:out,points,step:++step,loss:error/(pixels.length/4*3*255**2),sizes:sums.map(r=>r[3])},[out.buffer,points.buffer])
}
