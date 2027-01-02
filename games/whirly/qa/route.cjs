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
run(`floorTexture=()=>document.createElement('canvas')
for(let j=0;j<15;j++){
let start=t;while(!d.won&&t-start<300){
let b=boss||items.reduce((p,q)=>hyp(q.x-x,q.y-y)<hyp(p.x-x,p.y-y)?q:p)
drag={u:(b.x-x)*.8+rand()*55-27,v:(b.y-y)*.8+rand()*55-27}
if(d.coin>=cost(0))buttons[0].onclick()
else if(d.coin>=cost(1)&&d.l[1]<d.l[0]*.6)buttons[1].onclick()
for(let i=0;i<23;i++)step(.016)
fx=[]
}
console.log(d.stage,Math.round(t-start),d.won,d.l,d.n,Math.round(t))
if(!d.won)break
$('#next').onclick()
}`)
