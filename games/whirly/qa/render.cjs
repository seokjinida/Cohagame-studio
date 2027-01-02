const fs=require('fs'),vm=require('vm'),{createCanvas,DOMMatrix,Path2D}=require('@napi-rs/canvas')
const canvas=createCanvas(390,844),nodes={canvas},btns=[],get=s=>nodes[s]??={style:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){}}
for(let i=0;i<3;i++)btns.push(get('button'+i))
let cb
Object.assign(canvas,{clientWidth:390,clientHeight:844,setPointerCapture(){}})
Object.assign(globalThis,{window:globalThis,devicePixelRatio:1,DOMMatrix,Path2D,document:{querySelector:get,querySelectorAll:()=>btns,createElement:()=>createCanvas(10,10),addEventListener(){}},localStorage:{setItem(k,v){this[k]=v},getItem(k){return this[k]},removeItem(k){delete this[k]}},addEventListener(){},requestAnimationFrame(f){cb=f},setInterval(){}})
const run=s=>vm.runInThisContext(s)
const root='games/whirly/src/'
if(fs.existsSync(root+'index.html')&&!process.env.FILES)for(let m of fs.readFileSync(root+'index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1])
else for(let n of ['../../_common/meta','floor','objects','top','game'])run(fs.readFileSync(root+n+'.js','utf8'))
let ms=100
function snap(id,count=1){
 for(let i=0;i<count;i++)cb(ms+=33)
 fs.writeFileSync('/tmp/'+id+'.png',canvas.toBuffer('image/png'))
 console.log(id,run('[d.stage,d.n,d.coin,x,y,rpm,boost]'))
}
if(cb){
 snap('first',2)
 canvas.onpointerdown({pointerId:1,offsetX:185,offsetY:610})
 canvas.onpointermove({pointerId:1,offsetX:185,offsetY:500})
 snap('moving',20)
 snap('later',60)
 canvas.onlostpointercapture({pointerId:1})
 snap('stop',25)
 if(process.env.EXTRA)run(process.env.EXTRA)
}else{console.log('waiting for game');run('c.drawImage(floorTexture(0),0,0,512,512);c.translate(180,200);prop(c,"block",0);c.translate(0,90);spinner(c,1,.7,1,1)');fs.writeFileSync('/tmp/sample.png',canvas.toBuffer('image/png'))}
