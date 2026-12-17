// Standalone, deterministic shot planner. The renderer consumes the resulting event timeline.
const Demo = (() => {
  const x=82, y=568, g=650, speed=660, pull=72, floor=650;
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  // Columns: center, support height, number of floors. The toppling side follows the striped chevron.
  const plans=[
    [[221,541,5],[301,559,7]],
    [[198,497,6],[281,530,5]],
    [[242,595,7],[325,568,5]],
    [[210,459,5],[296,478,7]],
    [[186,598,4],[336,439,6]],
    [[202,420,4],[346,600,7]],
    [[171,477,6],[335,495,5]],
    [[209,566,5],[347,407,5]],
    [[173,539,6],[239,560,4],[343,406,5]],
    [[163,417,4],[275,585,6],[341,601,7]],
    [[175,565,5],[241,548,7],[345,521,6]],
    [[169,488,6],[280,405,4],[346,427,6]],
    [[160,582,5],[268,433,5],[334,460,6]],
    [[176,430,4],[242,451,6],[348,597,7]],
    [[162,506,6],[259,599,5],[349,413,5]],
    [[165,454,5],[258,535,7],[350,612,6]],
    [[165,588,7],[221,578,5],[293,457,6],[353,477,4]],
    [[157,419,5],[217,436,6],[290,586,5],[348,570,7]],
    [[161,556,5],[222,404,5],[284,426,6],[350,566,7]],
    [[154,433,5],[211,539,7],[268,558,5],[348,417,5]],
    [[164,597,6],[220,575,5],[288,424,5],[350,583,6]],
    [[151,493,5],[212,610,8],[284,391,4],[348,420,5]],
    [[166,451,5],[227,471,6],[295,600,5],[353,423,5]],
    [[154,568,7],[216,402,5],[276,417,6],[348,558,8]]
  ];
  function make(level,up={}){
    const plan=plans[level-1], w=[0,0,61,48,42][plan.length];
    const towers=plan.map(([x,y,rows],i)=>({
      x,y,rows,w,h:rows*32,alive:true,id:i,
      dir: i>0 && (level===7 || level===16 || level>=17 && i===plan.length-1) ? -1:1
    }));
    if([8,13,15,19,21,24].includes(level))towers[0].bomb=2;
    return {level,towers,remaining:towers.length,shots:level<=4?3:level<=14?4:5,
      r:14*(1+.15*(up.size||0)),force:1+.15*(up.mass||0),wave:38*(1+.15*(up.wave||0)),
      chain:0,stars:0};
  }
  function cast(s,angle,power){
    const a=clamp(angle,-75,88)*Math.PI/180, v=speed*clamp(power,0,1);
    const vx=Math.cos(a)*v,vy=-Math.sin(a)*v;
    for(let i=1;i<600;i++){
      const t=i/300, px=x+vx*t,py=y+vy*t+g*t*t/2;
      if(px>390+s.r||py>floor-s.r) return {px,py,vx,vy,t};
      for(const b of s.towers){
        if(!b.alive)continue;
        const dx=Math.abs(px-b.x)-b.w/2, dy=py-b.y;
        if(dx>s.r)continue;
        if(Math.hypot(Math.max(0,dx),Math.max(0,Math.abs(dy)-18))<=s.r){
          return {px,py,vx,vy,t,b,weak:true};
        }
        if(dy>18+s.r || dy< -18-s.r){
          if(dy>0&&px<b.x)continue; if(dy>0)return {px,py,vx,vy,t,b,base:true};
          const row=Math.floor((-dy-18)/32);
          if(row<b.rows && !(b.holes||[]).includes(row))return {px,py,vx,vy,t,b,row};
        }
      }
    }
    return {px:390,py:floor,vx,vy,t:2};
  }
  function shoot(s,angle,power){
    if(!s.shots || !s.remaining)return;
    const hit=cast(s,angle,power), {px,py,b}=hit;
    s.shots--;s.chain=0;
    const events=[];
    function fall(t,time,dir){
      if(!t||!t.alive)return;
      t.alive=false;s.chain++;s.remaining--;
      const next=s.towers[t.id+dir];
      const height=t.h+18;
      const gap=next?Math.abs(next.x-t.x)-(t.w+next.w)/2:Infinity;
      // Falling leading edge travels horizontally until it runs out of drop distance.
      const reach=.29*height+.14*(floor-t.y)+.16*s.wave;
      const contact=next && next.alive && gap<=reach && Math.abs(next.y-t.y)<=s.wave+8;
      const delay=contact ? .18+.27*gap/reach : .48;
      events.push({id:t.id,time,dir,contact,delay});
      if(contact)fall(next,time+delay,dir);
    }
    if(b){
      if(hit.row===b.bomb && b.bomb!==undefined){
        hit.blast=true;s.bonus=30;fall(b,0,1);fall(s.towers[1],.28,1);
      }else if(hit.weak || Math.abs(py-b.y)<s.wave*.87*s.force){
        fall(b,0,b.dir);
      }else if(!hit.base){
        b.holes=b.holes||[];
        for(let j=0;j<Math.floor(s.force+.55)&&hit.row+j<b.rows;j++){
          if(!b.holes.includes(hit.row+j))b.holes.push(hit.row+j);
        }
        if(b.holes.length>=b.rows)fall(b,0,b.dir);
      }
    }
    if(!s.remaining)s.stars=Math.min(3,s.shots+1);
    return {...hit,events};
  }
  return {x,y,g,speed,pull,floor,make,cast,shoot,clamp};
})();
if(typeof module!=='undefined')module.exports=Demo;
else window.Demo=Demo;
