const asc=[0,3,8,16,28,45],grades=['일반','고급','희귀','영웅','전설','신화'],slots=['블레이드','디스크','드라이버','코어','오라']
function masterData(){
 return {stage:1,record:0,gold:60,levels:[0,0,0],bag:slots.map(()=>[1,0,0,0,0,0]),book:[0,0,0,0,0],skills:[],raid:0,tower:0,souls:0,rebirths:0,skin:0,stamp:0,wins:0,lastDrop:0,sound:true}
}
function grade(d){return asc.filter(x=>d.record>=x).length-1}
function equipped(d){return d.bag.map(row=>row.reduce((k,v,i)=>v?i:k,0))}
function attrs(d){
 const [a,b,c]=d.levels,[blade,disc,driver,core,aura]=equipped(d),tier=grade(d)
 const factor=(1+.22*tier)*(1+.18*d.souls)*(1+.025*d.tower)
 return {atk:10*1.046**a*(1+.24*blade)*(1+.10*core)*factor,hp:100*1.046**b*(1+.29*disc)*(1+.10*aura)*factor,speed:9+.42*driver+Math.min(4,c*.15),crit:Math.min(.74,.1+.013*c+.045*core),tier,skills:d.skills.slice()}
}
function price(d,i){return Math.ceil((i===2?36:20)*1.039**d.levels[i])}
function train(d,i){
 const p=price(d,i)
 if(d.gold<p||i===2&&d.levels[2]>=30||d.levels[i]>=350)return false
 d.gold-=p;d.levels[i]++;return true
}
function grant(d,i,g,count=1){
 d.bag[i][g]+=count;d.book[i]=Math.max(d.book[i],g)
}
function fuse(d){
 let made=0
 for(let i=0;i<5;i++)for(let g=0;g<5;g++){
  const n=Math.floor(d.bag[i][g]/3)
  if(n){d.bag[i][g]-=n*3;grant(d,i,g+1,n);made+=n}
 }
 return made
}
function payment(stage){return Math.floor(55*1.039**Math.min(150,stage-1))}
function payout(d,stage,mode,win){
 const base=payment(mode==='story'?stage:d.stage),gold=win?Math.floor(base*(mode==='story'?stage%10===0?3:1:2)):Math.max(10,Math.floor(base*.32))
 d.gold+=gold
 if(!win)return {gold}
 const previous=grade(d)
 if(mode==='story'){d.record=Math.max(d.record,stage);d.stage=stage+1}
 else if(mode==='raid')d.raid++
 else d.tower++
 const i=d.wins%5,g=Math.min(5,Math.floor(d.record/17)+(mode==='raid'?2:mode==='tower'||stage%10===0?1:0))
 const count=mode==='story'&&stage===1?2:mode==='tower'?2:1
 grant(d,i,g,count);d.wins++;d.lastDrop=i
 return {gold,i,g,count,evolve:grade(d)>previous}
}
function away(d,now){
 const sec=Math.min(28800,Math.floor((now-d.stamp)/1000))
 if(!d.stamp||sec<60)return null
 const gold=Math.floor(sec*payment(d.stage)/65)
 d.gold+=gold;d.stamp=now
 return {gold,sec}
}
function rebirth(d){
 if(d.stage<=20)return false
 d.souls+=Math.floor((d.stage-1)/10);d.rebirths++;d.stage=1;d.gold=60;d.levels=[0,0,0];return true
}
if(typeof module!=='undefined'&&module.exports)module.exports={masterData,asc,grade,equipped,attrs,train,price,grant,fuse,payment,payout,away,rebirth}
