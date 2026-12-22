const {run,mean}=require('./bots.cjs')
for(const mode of ['novice','slow','expert']){
 const rows=[]
 for(let i=0;i<50;i++){
  let stars=0,attempts=0,sec=0,n=1
  for(;n<=12;n++){
   let passed=false
   for(let t=0;t<15;t++){
    const up=[2,5,9,14].filter(v=>v<=stars).length
    const result=run(n,up,5000+i*500+n*20+t,mode)
    attempts++;sec+=result.time+3
    if(result.win){stars+=result.stars;passed=true;break}
   }
   if(!passed)break
  }
  if(n===13)rows.push({sec,attempts,stars})
 }
 console.log(mode,rows.length,'completed of 50',Object.fromEntries(['sec','attempts','stars'].map(k=>[k,mean(rows.map(r=>r[k]))])))
}
