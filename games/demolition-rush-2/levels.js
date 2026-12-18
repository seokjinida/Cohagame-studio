// Factory plans. Read rows from ground up. A bay is 48 wide; a storey is 56 + 16.
const LEVELS=(()=>{
  const list=[], mat={b:'brick',g:'glass',w:'wood',c:'concrete',s:'steel',t:'tnt',X:'core'};
  let blocks;
  function site(name,hint,goal,shots){
    blocks=[];list.push({name,hint,goal,shots,blocks});
  }
  function put(x,y,w,h,key){blocks.push({x,y,w,h,k:mat[key]})}
  function bay(left,base,rows,slabs='cccc'){
    rows.forEach((row,i)=>{
      const bottom=base-i*72;
      [...row].forEach((k,j)=>{if(k!=='.')put(left+24+48*j,bottom-28,48,56,k)});
      if(slabs[i]&&slabs[i]!=='.')put(left+24*row.length,bottom-64,48*row.length,16,slabs[i]);
    });
  }
  function tower(left,rows,slabs){bay(left,412,rows,slabs)}
  site('점화 창고','왼쪽 폭약을 맞혀 연쇄 폭발을 일으키세요',65,4);
  tower(538,['btwtb','tgtXg','wtgtw'],'wwc');
  site('유리 온실','유리 기둥 너머의 폭약을 노리세요',60,4);
  tower(452,['g.g','wXw'],'gc');
  tower(652,['gtg','gXg','btb'],'wgc');
  site('장갑 보일러','관통탄으로 콘크리트 벽을 뚫어 보세요',60,4);
  tower(444,['c','c','c'],'ccc');
  tower(532,['bwtwb','ctXtc','ggtgg'],'wcw');
  site('운반 교량','연결교 아래의 두 교각을 끊으세요',95,4);
  tower(442,['wg','bg'],'wc');tower(730,['gb','bw'],'wc');
  put(570,348,20,128,'s');put(634,384,48,56,'X');put(634,258,384,20,'g');bay(514,248,['wXgXw'],'c');
  site('계단식 제련소','계단 안쪽의 폭약을 따라가세요',65,5);
  tower(378,['bX'],'w');tower(506,['gXg','bgb'],'wc');
  tower(682,['wwgw','gXtg','bgbb'],'cwc');
  site('방화 격벽','강철 벽 위로 포물선을 그리세요',80,5);
  tower(362,['bXb','gwb'],'wc');put(574,343,32,138,'s');
  tower(652,['wtw','btb','gXg','wtw'],'gwcc');
  site('고가 배전탑','높은 받침대 위의 폭약과 유리를 노리세요',60,5);
  put(526,289,42,62,'s');put(778,289,42,62,'s');
  put(652,248,472,20,'c');
  bay(436,238,['ggg','bXb'],'wc');bay(724,238,['wtw','gXg'],'wc');
  tower(604,['Xb','gw'],'wc');
  site('저온 저장고','지붕과 지하층의 코어를 모두 찾아보세요',65,5);
  tower(396,['cXwc','wggw','bgtb'],'ccg');
  put(617,342,24,140,'s');tower(648,['bwgwb','ggggg','c.X.c','bwtwb'],'wccc');
  site('쌍둥이 굴뚝','가까운 굴뚝을 먼저 무너뜨려 시야를 확보하세요',60,5);
  tower(430,['cX','wb','tg','gb'],'cwgc');put(544,380,18,64,'s');tower(566,['wgXgw'],'c');
  tower(818,['tg','wb','wg','cX'],'wcgc');
  site('분리 조립선','강철 기둥 사이를 통과하거나 위로 넘기세요',60,6);
  tower(354,['gt','Xb'],'wc');put(494,370,24,84,'s');
  tower(542,['bXb','wtw','gtg'],'cwc');put(730,332,24,160,'s');
  tower(792,['wX','bg','gw','tg'],'wcgc');
  site('공중 관제실','양쪽 탑과 중앙 관제실을 잇는 유리 다리를 끊으세요',90,6);
  tower(382,['bXg','wgw','ggg'],'wcg');tower(766,['gXc','wgw','bbg'],'wcg');
  put(646,186,432,20,'g');bay(550,176,['gwXg'],'c');put(562,346,18,132,'s');tower(598,['Xw','gg'],'wc');
  site('최후의 용광로','층마다 숨은 폭약을 이용해 세 코어를 모두 부수세요',70,6);
  tower(350,['cbX','ggw','btg'],'cwc');
  put(510,372,18,80,'s');put(742,362,18,100,'s');tower(528,['wbgw','cgXc','ggbg','btwb'],'wcgc');
  tower(766,['bgb','wXw','gtb'],'cwc');
  return list;
})();
