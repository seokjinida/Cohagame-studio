// Weak-point vs facade; last shot order; actual upgrade effects.
const D=require('../src/test/physics.js')
const assert=require('node:assert/strict')
for(let n=0;n<=2;n++){
 const s=D.make(1)
 for(let i=0;i<n;i++)D.shoot(s,-60,.9)
 const event=D.shoot(s,18,.9)
 assert.deepEqual([s.stars,s.remaining,s.shots,s.chain,event.events.length],[3-n,0,2-n,2,2])
}
const facade=D.make(1)
D.shoot(facade,44,.9)
assert.deepEqual([facade.remaining,facade.shots,facade.towers[0].holes.length],[2,2,1])
for(const [key,angle] of [['size',6],['mass',42],['wave',42]]){
 const before=D.make(1),after=D.make(1,{[key]:1})
 D.shoot(before,angle,.7)
 D.shoot(after,angle,.7)
 console.log(key,angle,before.chain,after.chain)
 assert.deepEqual([before.chain,after.chain],[0,2])
}
for(const [n,a,p] of [[8,58,1],[13,69,.58],[15,79,.85],[19,72,.99],[21,61,.54],[24,73,.78]]){
 const s=D.make(n)
 assert.ok(D.shoot(s,a,p).blast && s.chain>=2 && s.bonus===30)
}
