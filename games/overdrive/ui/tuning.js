// One shared set of parts. Each vehicle has an independent set of installed slots.
function makeTuning(parent,d,save,onBack,onPreview){
 const panel=document.createElement('section')
 panel.id='tuning';panel.hidden=true;panel.setAttribute('aria-label','차량 튜닝')
 const costs=[0,60,120,210,330],tier=['','일반','고급','희귀','영웅','전설']
 const colors=['','#c8d3e9','#62e7b2','#64caff','#cc92ff','#ffbd54']
 const vehicles=['아펙스 GT','랠리 RS','볼트 EV','타이탄 V8']
 const parts=[
  ['엔진','주행 속도',lv=>'+'+(3.6*lv).toFixed(1)+' km/h',
   '<path d="M12 10h31v6h-7v6h11l5 5v9h5V22h6v23h-6v-4h-6v6H24l-6-7h-7V27h7v-6h6v-5H12z"/><path fill="#ff862d" d="M31 25h7l-5 7h6L27 45l4-10h-6z"/><path d="M4 23v22m0-12h7M24 16h12"/>'],
  ['범퍼','차량 날리기 거리',lv=>(32+lv*4)+' m',
   '<path d="M4 16l9 3h38l9-3-2 22-11 6H17L6 38z"/><path fill="#ff8b33" d="M6 22l11 3-4 8-6-2zm52 0-11 3 4 8 6-2z"/><path d="M16 39l6-11h20l6 11z" fill="#111b30"/><path d="M24 33h16m-18 4h20"/>'],
  ['부스터','부스트 지속 시간',lv=>'+'+(lv*.2).toFixed(1)+'초',
   '<g transform="rotate(25 32 27)"><path d="M25 4h14v6h-4v5c5 1 9 4 9 8v22q0 7-12 7t-12-7V23q0-6 9-8v-5h-4z"/><path d="M20 24h24v18H20z" fill="#0e5778"/><path d="M26 35l6-7 6 7m-12 5 6-7 6 7" fill="none"/><path d="M29 10h6"/></g><path d="M6 33l8-16M44 49l8-16" fill="none" stroke="#ff8b33"/>'],
  ['타이어','좌우 이동 속도',lv=>'+'+lv*8+'%',
   '<path d="M26 5h11a19 22 0 0 1 0 44H26a19 22 0 0 1 0-44z"/><path d="M10 16l11 1M7 24l11 1M8 32l11 1m-6 8 11 1"/><ellipse cx="37" cy="27" rx="19" ry="22" fill="#101827"/><ellipse cx="37" cy="27" rx="13" ry="16" fill="#233753"/><path d="M37 11v16l11-7m-11 7 8 12m-8-12-8 12m8-12-11-7"/><circle cx="37" cy="27" r="4" fill="#ff8b33"/>']
 ]
 panel.innerHTML=`<style>
 #tuning{position:absolute;inset:0;z-index:8;display:flex;flex-direction:column;justify-content:center;gap:clamp(9px,2vh,16px);padding:14px 19px;background:radial-gradient(ellipse at 75% 0%,#303954,transparent 52%),repeating-linear-gradient(-48deg,#ffffff03 0 1px,transparent 1px 6px),#0a1020;color:#fff;container-type:size}
 #tuning header,#tuneVehicle,#tuneStats,#tuneButtons,#tuning .tTop,#tuning .tBot{display:flex;align-items:center;justify-content:space-between}
 #tuning header{gap:12px}#tuning header strong{font-size:26px;font-weight:950;flex:1;letter-spacing:-1.6px}
 #tuneBack{width:46px;padding:0;font:32px Arial;line-height:42px}
 #tuning #tuneWallet{display:flex;align-items:center;gap:8px;border-radius:30px;padding:7px 13px 7px 8px;background:#0c1126bd;box-shadow:inset 0 0 0 1px #ffffff20;color:#ffdb89;font:bold 18px Arial;letter-spacing:0}
 #tuneWallet i{background:#ffbc3e;border:2px solid #ffdf79;color:#804315;line-height:18px;border-radius:50%;width:22px;text-align:center;font:900 italic 15px Arial}
 #tuneVehicle{font-size:15px}#tuneVehicle small{font-size:13px;color:#a9bedb}
 #tuneGrid{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:9px;flex:1;max-height:365px;min-height:210px}
 #tuning .tPart{padding:9px 11px;border:1px solid #39415b;border-radius:14px;display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;background:linear-gradient(145deg,#222d45,#12192b);min-height:0}
 #tuning .tPart[aria-pressed=true]{border-color:#ff9143;box-shadow:0 0 0 1px #ff7830,inset 0 0 24px #ff670022;background:linear-gradient(145deg,#412939,#1a1929)}
 #tuning .tTop{font-size:17px;font-weight:900}#tuning .tTop small{font-size:12px;color:#9aabc4}
 #tuning .tTop small.active{color:#6df3ff}#tuning .tBot{font-size:13px}
 #tuning .tBot b{font:bold italic 15px Arial;letter-spacing:0}
 #tuning svg{width:100%;flex:1;min-height:0;max-height:94px;filter:drop-shadow(0 4px 2px #070a1499)}
 #tuneDetails{background:#161f34;border-radius:14px;padding:14px;border-top:2px solid #49597d}
 #tuneDesc{color:#c9d4ea;font-size:15px}#tuneStats{font-size:21px;letter-spacing:-.7px;margin-top:6px}
 #tuneStats b{color:#61efff}#tuneStats i{color:#8190aa;font:22px Arial}
 #tuneBars{display:flex;gap:5px;transform:skew(-13deg);margin:12px 0 15px}
 #tuneBars i{height:6px;background:#3b4761;flex:1}
 #tuneButtons{gap:10px}#tuneButtons button{height:54px;padding:0;flex:1;font-size:17px;background:#304362;border:1px solid #586f95}
 #tuneButtons #tuneUpgrade{flex:1.55;background:linear-gradient(120deg,#ff7d2d,#ec4710);border-color:#ff9b5b;box-shadow:0 3px #962e11}
 #tuneButtons #tuneUpgrade:disabled{opacity:1;color:#b3bed0;background:#253047;border-color:#3c465a;box-shadow:none}
 #tuneNotice{text-align:center;font-size:14px;line-height:20px;color:#b6c6df;min-height:20px}
 @container(max-height:610px){#tuning #tuneDetails{padding:11px 13px}#tuning #tuneButtons button{height:48px}}
 </style>
 <header><button id="tuneBack" aria-label="돌아가기">‹</button><strong>차량 튜닝</strong><div id="tuneWallet"><i>C</i><span id="tuneCoins"></span></div></header>
 <div id="tuneVehicle"></div>
 <div id="tuneGrid">${parts.map(([name,,,icon],i)=>`<button class="tPart" id="part${i}"><span class="tTop">${name}<small></small></span><svg viewBox="0 0 66 55" fill="#394763" stroke="#d3e8ff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span class="tBot"></span></button>`).join('')}</div>
 <div id="tuneDetails"><div id="tuneDesc"></div><div id="tuneStats"></div><div id="tuneBars"></div>
 <div id="tuneButtons"><button id="tuneEquip"></button><button id="tuneUpgrade"></button></div></div>
 <div id="tuneNotice" role="status"></div>`
 parent.append(panel)
 const get=id=>panel.querySelector('#'+id),active=()=>d.loadouts[d.vehicle]
 let selected=0
 function draw(notice=''){
  const car=active(),i=selected,lv=d.levels[i],price=costs[lv],max=lv===5
  const [name,stat,value]=parts[i]
  get('tuneCoins').textContent=d.coins.toLocaleString()
  get('tuneVehicle').innerHTML='<b>'+vehicles[d.vehicle]+' · '+car.filter(Boolean).length+'/4 장착</b><small>강화 레벨은 모든 차량에 공유</small>'
  parts.forEach((p,n)=>{
   const btn=get('part'+n),level=d.levels[n],tag=btn.querySelector('small')
   btn.setAttribute('aria-pressed',n===i)
   tag.textContent=car[n]?'✓ 장착 중':'미장착';tag.className=car[n]?'active':''
   btn.querySelector('.tBot').innerHTML='<span style="color:'+colors[level]+'">'+tier[level]+'</span><b>Lv.'+level+'</b>'
  })
  get('tuneDesc').textContent=name+' · '+stat+' '+(max?'':'(강화 전 → 후)')
  get('tuneStats').innerHTML=value(lv)+'<i>→</i><b>'+(max?'최고 등급':value(lv+1))+'</b>'
  get('tuneBars').innerHTML=Array.from({length:5},(_,j)=>j<lv?'<i style="background:'+colors[lv]+'"></i>':'<i></i>').join('')
  get('tuneEquip').textContent=car[i]?'해제':'장착'
  get('tuneUpgrade').disabled=max||d.coins<price
  get('tuneUpgrade').textContent=max?'강화 완료':'강화  ·  '+price+' C'
  get('tuneNotice').textContent=notice||(!max&&d.coins<price?(price-d.coins)+' C 부족 · 차량을 파괴해 코인을 모으세요':car[i]?'차량별로 원하는 부품을 장착할 수 있어요':'장착해야 주행에 효과가 적용돼요')
  get('tuneNotice').style.color=notice?'#79f2fa':''
 }
 function commit(text){save.save();draw(text);onPreview()}
 parts.forEach((_,i)=>get('part'+i).onclick=()=>{selected=i;draw()})
 get('tuneEquip').onclick=()=>{
  const car=active();car[selected]=!car[selected]
  commit(parts[selected][0]+(car[selected]?' 장착 완료':' 해제 완료'))
 }
 get('tuneUpgrade').onclick=()=>{
  const lv=d.levels[selected],cost=costs[lv]
  if(!cost||d.coins<cost)return
  d.coins-=cost;d.levels[selected]++
  commit(parts[selected][0]+' Lv.'+(lv+1)+' 강화 완료'+(active()[selected]?'':' · 장착하면 적용돼요'))
 }
 get('tuneBack').onclick=()=>{panel.hidden=true;onBack()}
 return function openTuning(){selected=0;draw();panel.hidden=false}
}
