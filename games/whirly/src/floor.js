// Original procedural materials for Whirly. No third-party assets or licenses.
function floorTexture(zone){
 const canvas=document.createElement('canvas'),N=1024
 canvas.width=canvas.height=N
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(N,N),pixels=im.data
 let seed=103357+zone
 function rand(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
 const field=Float32Array.from({length:65536},()=>rand()-.5)
 // Repeat the lattice in both directions. All frequencies are powers of two.
 function n(x,y,w,h){
  const u=x*w/1024,v=y*h/1024,i=Math.floor(u),j=Math.floor(v)
  let a=u-i,b=v-j
  a*=a*(3-2*a);b*=b*(3-2*b)
  const l=i&(w-1),r=(i+1)&(w-1),t=(j&(h-1))*256,d=((j+1)&(h-1))*256
  return (field[t+l]*(1-a)+field[t+r]*a)*(1-b)+(field[d+l]*(1-a)+field[d+r]*a)*b
 }
 const [red,green,blue]=[[200,151,100],[126,77,50],[220,219,214],[121,126,131],[172,156,133]][zone]
 const wood=zone<2,oak=zone===0
 let k=0
 for(let y=0;y<N;y++){
  const row=y>>7,py=y%128
  const shift=[110,640,400,885,240,732,30,532][row]
  for(let x=0;x<N;x++){
   const grit=rand()-.5
   let m=0,tone=0
   if(wood){
    const px=(x+shift)%1024,xx=x+(oak?row*343:0)
    const bow=n(xx,y,2,8)*42+n(xx,y,8,16)*7
    const grain=y+bow+n(xx,y,16,64)*1.3
    const swell=n(xx,grain,4,64)
    const ring=Math.sin(grain*.78539816+swell*3.5)
    const pore=n(xx,grain,128,256)
    m=n(xx,grain,4,16)*30+swell*19+n(xx,grain,16,256)*20+
      grit*9-(ring>.45?Math.pow(ring,5)*10:0)-Math.max(0,pore-.23)*100
    if(oak){
     m+=field[row]*29
     const edge=Math.min(py,127-py,px,1023-px)
     m+=edge===0?-80:edge===1?-23:edge===2?(py<3||px<3?17:-10):0
     tone=field[row]*8
    }else m+=11*n(x,grain,8,128)
   }else{
    const cloud=n(x,y,4,4)*.55+n(x,y,8,8)*.26+n(x,y,16,16)*.12+
     n(x,y,32,32)*.06+n(x,y,64,64)*.03+n(x,y,128,128)*.016
    if(zone===2){
     const vein=Math.abs(n(x+cloud*325,y+cloud*180,2,4)+cloud*.24)
     m=cloud*43+grit*6-48/(1+vein*130)-15/(1+vein*12)
     tone=cloud*13
    }else if(zone===3){
     const hole=n(x,y,256,256)
     m=grit*22+cloud*47+hole*22-(hole>.37?50:0)+(grit>.485?22:0)
     const seam=Math.min(x,y)
     if(seam<5)m+=seam===4?18:-46
    }else{
     const xx=(x+(y>>7)%2*128)%1024,px=xx%256
     const margin=Math.min(px,255-px,py,127-py)+n(x,y,128,128)*3+grit
     m=cloud*46+grit*20+field[row*4+(xx>>8)]*32
     if(margin<4){m=-78+grit*52;tone=-20}
     else if(margin<9)m+=(9-margin)*(px<10||py<10?6:-8)
    }
   }
   pixels[k++]=red+m+tone;pixels[k++]=green+m;pixels[k++]=blue+m*(wood?.79:1)-tone;pixels[k++]=255
  }
 }
 ctx.putImageData(im,0,0)
 return canvas
}
