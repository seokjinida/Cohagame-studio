const D=require('./physics.js');
let seed=8008;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let level=1;level<=24;level++){
 let wins=0,stars=0;
 for(let n=0;n<200;n++){
  const s=D.make(level);
  while(s.shots && s.remaining){
   const b=s.towers.find(t=>t.alive),d=b.x-D.x,h=D.y-b.y,v=D.speed*.95;
   const a=Math.atan((v*v-Math.sqrt(v**4-D.g*(D.g*d*d+2*h*v*v)))/(D.g*d))*180/Math.PI;
   D.shoot(s,a+rand()*3-1.5,.95*(1+.1*(rand()-.5)));
  }
  wins+=s.remaining===0;stars+=s.stars===3;
 }
 console.log(level,wins/2,stars/2);
 if(wins<160||stars<100)process.exitCode=1;
}
