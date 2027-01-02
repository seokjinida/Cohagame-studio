// Original procedural artwork for Whirly. No third-party assets.
function spinner(c,angle,rpm,level,time){
 const tau=Math.PI*2, tier=Math.min(5,Math.floor((level-1)/5)),hot=rpm>1
 if(!spinner.cache||spinner.cache.tier!==tier){
  const layer=(draw)=>{
   const el=document.createElement('canvas');el.width=el.height=320
   const g=el.getContext('2d');g.translate(160,160);g.scale(4,4)
   const paint=(s,...colors)=>{colors.forEach((v,i)=>s.addColorStop(i/(colors.length-1),v));return s}
   const line=(r,...colors)=>paint(g.createLinearGradient(-r,-r,r,r),...colors)
   const disk=(r,fill,x=0,y=0)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=fill;g.fill()}
   const shape=(fill,...p)=>{g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fillStyle=fill;g.fill()}
   const silver=['#3d4b5a','#e5f6ff','#788a9b','#fff','#35404e','#b4ccd4','#fafaff','#415261','#e3efff','#3d4b5a']
   const gold=['#753509','#ffe29b','#ffa434','#fff5c8','#a54a08','#ffc145','#fff7cb','#753509']
   const metal=paint(g.createConicGradient(-.2,0,0),...silver)
   const trim=paint(g.createConicGradient(.7,0,0),...(tier>=2?gold:silver))
   draw(g,disk,line,shape,metal,trim,paint);return el
  }
  const base=layer((g,disk,line,shape,metal,trim,paint)=>{
   disk(31,paint(g.createRadialGradient(5,9,6,5,9,31),'#160e09ef','#1b0e07a4','#190b0200'),5,9)
   disk(21,'#161519',1,5);disk(23,metal,0,3);disk(23,'#0c1017',0,1)
  })
  const wheel=layer((g,disk,line,shape,metal,trim,paint)=>{
   disk(23,metal);disk(22,'#13151e');disk(20,trim);disk(19,'#540815')
   const n=[3,4,4,5,5,6][tier]
   for(let i=0;i<n;i++){
    g.rotate(tau/n)
    shape('#101321',12,-11,25,-10,28,0,24,11,15,14)
    shape(trim,13,-10,25,-9,28,-1,24,9,15,12)
    shape('#fff8df',25,-9,28,-1,24,9,26,-1)
    shape('#1d2936',19,-5,24,-5,23,3,17,7)
    shape(line(15,'#ff9b6c','#ff3022','#9a0011','#ff472d'),2,-9,20,-13,24,-7,18,5,5,11)
    shape('#ff9e86',3,-8,20,-13,24,-7,19,-11)
    shape('#760414',8,10,24,-7,18,6)
    disk(1.8,'#5a040e',17,-6);disk(1.3,metal,17,-6)
    if(tier%2||tier===4) shape(tier>=3?'#75ffff':'#ffdc6b',21,5,25,-3,24,3)
   }
   disk(14,'#300514');disk(13,trim);disk(11,'#121625')
   for(let i=0;i<6;i++){g.rotate(tau/6);shape(trim,6,-3,9,-3,10,2,6,4)}
   disk(7.6,'#161820');disk(7,metal)
   disk(5.8,paint(g.createRadialGradient(-2,-3,0,0,0,6),...(tier>=3?['#fff','#53ffff','#0046bd','#45dfff']:['#fff','#ff7456','#ab001a','#ff4829'])))
   shape('#fff4bd',-3,1,2,-4,1,-1,3,-1,-2,4,-1,1)
  })
  const light=layer((g,disk,line,shape,metal,trim,paint)=>{
   disk(26,line(18,'#fff9','#fff0','#18050855','#fff2'))
   disk(7,paint(g.createRadialGradient(-14,-16,0,-14,-16,7),'#fff','#fff0'),-14,-16)
  })
  spinner.cache={tier,base,wheel,light}
 }
 const {base,wheel,light}=spinner.cache
 c.save()
 c.scale(1,.91)
 c.drawImage(base,-40,-40,80,80)
 c.translate(0,-3)
 c.save();c.rotate(angle);c.drawImage(wheel,-40,-40,80,80);c.restore()
 c.drawImage(light,-40,-40,80,80)
 if(rpm>.23){
  c.globalAlpha=Math.min(1,rpm*.85)
  for(let i=0;i<(hot?9:4);i++){
   const a=time*(i%2?9:13)+i*2.4
   c.beginPath();c.arc(0,0,28+i*1.45+Math.sin(time*9+i),a,a+.3+rpm)
   c.strokeStyle=i%2?'#fffce9':hot?'#ffab17':'#ff6243';c.lineWidth=hot?3:1.35;c.stroke()
  }
 }
 c.restore()
}
