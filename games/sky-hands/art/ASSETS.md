# 손에 손잡고 — 에셋 목록

모든 에셋은 코드로 만든다. 외부 이미지, 모델, 글꼴, 소리 파일을 쓰지 않는다. 출처는 모두 자체 제작(코드)이고 비용은 없다. 화풍과 수치는 `STYLE.md`를 따른다.

상태: **견본** = `skylook.js`에 함수가 있고 사진으로 확인했다. **필요** = `STYLE.md`에 모양만 정했고 아직 코드가 없다. **적용** = 게임에 들어갔다.

## 사람
| ID | 설명 | 규격 | 상태 | 함수 / 사진 |
|---|---|---|---|---|
| person_body | 패딩 인형(나와 친구 6색) | 1,114 삼각형, 인스턴스 1번 | 견본 | `personGeometry`, `makePeople` / 07 |
| person_low | 가벼운 모양(그림자, 미리 보기, 15명 이상) | 354 삼각형 | 견본 | `personGeometry({low:true})` |
| person_outline | 윤곽선 | 918 삼각형, 인스턴스 1번 | 견본 | `personMaterial(th,'hull')` / 01 |
| person_faces | 표정 8칸 | 캔버스 1024 x 512 | 견본 | `faceSheet` / 07 |
| person_poses | 펴기, 접기, 한 손, 두 손, 벌림, 가림 | 팔마다 숫자 4개 | 견본 | `armPose`, `bodyQuat`, `headQuat` / 07 |
| person_grips | 손잡는 규칙 | 계산 | 견본 | `grips`, `reach` / 00, 08 |
| me_scarf | 나의 목도리와 꼬리 | person_body 안 | 견본 | 07 |
| kind_dog | 강아지: 늘어진 귀, 코, 짧은 꼬리 | 1,200 삼각형 안팎, 따로 한 묶음 | 견본 | `makePeople(S, th, 12, {kind:'dog'})` / 15 |
| kind_big | 덩치 | `scale` 1.28, 접을 때 `stretch` (1.15, 1.15, 0.9) | 견본 | `people.add({stretch})` / 15 |
| kind_umbrella | 우산 소품 | 여덟 폭, 반지름 0.86, 모두 한 번에 그리기 | 견본 | `makeCanopies(S, th, 'umbrella')`, `umbrellaAt` / 15 |
| kind_octopus | 문어: 큰 머리, 손잡는 긴 팔 둘과 다리 여섯 | 따로 한 묶음 | 견본 | `makePeople(S, th, 12, {kind:'octopus'})`, `PAL.octopus` / 15 |
| wardrobe_9 | 옷장의 옷 9가지 | `makeOutfits`, 옷 색은 `SUITS`. 번호는 `LOOK3D.OUTFITS`와 같은 순서 | 견본 | 35, 36 |

## 하늘과 땅
| ID | 설명 | 규격 | 상태 | 함수 / 사진 |
|---|---|---|---|---|
| themes_6 | 점프 6번의 빛과 색 | 표, 점프 번호 순서는 `JUMPS` | 견본 | `THEMES`, `JUMPS` / 01, 10~13, 27 |
| sky_dome | 점프마다 다른 하늘 끝: 언덕, 바다와 섬, 눈 봉우리, 비구름, 도시와 별과 달 | 560 삼각형 이하 | 견본 | `makeSky` / 09, 22~25, 34 |
| ground_morning | 꽃밭, 숲, 강, 길, 마을 | 2048 x 2048 한 번 굽기 | 견본 | `bakeFields`, `makeGround` / 01 |
| ground_noon | 얕은 바다, 모래 섬과 야자, 돛단배 | 같음 | 견본 | `bakeSea` / 10 |
| ground_sunset | 노을 골짜기: 계단 논, 강, 마을 | 같음, 투명도 칸이 마을 불빛 | 견본 | `bakeValley`, `land.light` / 27 |
| balloon | 위에서 본 푹신한 열기구, 무늬 4가지, 눌림, 불빛 | 800 삼각형 안팎, 8개까지 한 번에 | 견본 | `makeBalloons(S, th, 8)`: `update(t)`, `set([{x,y,z,r,kind,rot,press,px,pz,glow}])`, `top(q)` / 32 |
| lantern | 종이 등불: 꺼짐, 표시됨, 켜짐 | 170 삼각형, 240개까지 두 번에 | 견본 | `makeLanterns(S, th, 240)`: `update(t, 화면높이)`, `set`, `move`, `hint`, `light`, `wave`, `hide`, `clear` / 28~31 |
| lantern_sky | 마지막 장면의 하늘 가득 등불 | 1,800 삼각형, 한 번에 | 견본 | `makeLanternSky(S, th)`: `update(t, k, x, y, z, 화면높이)` / 33 |
| ground_peaks | 눈 봉우리, 골짜기 숲, 호수 | 같음 | 견본 | `bakePeaks` / 11 |
| ground_storm | 잿빛 들판, 구름 사이로 번지는 번개 빛 | `bakeFields`에 `storm` 색 | 견본 | `land.light` / 04, 12 |
| ground_night | 도시, 굽은 강, 켜지는 불빛 | 2048 x 2048, 투명도 칸이 불빛 | 견본 | `bakeCity`, `land.light` / 05, 13, 14 |
| cloud_field | 아래 구름밭과 땅의 그늘 | 1024 x 1024 한 번 굽기 | 견본 | `bakeCloudField`, `makeGround` / 01 |
| cloud_sprites | 스쳐 가는 구름 4가지 | 1024 x 1024, 1번 그리기 | 견본 | `makeCloudSprites` / 09 |
| cloud_deck | 구멍 난 구름 판 | 3번 그리기, 구멍당 7,700 삼각형 이하 | 견본 | `bakeHole`, `makeCloudDeck` / 03~05 |
| cloud_dent | 친구 모양으로 눌린 자국 | 한 번에 16개 | 견본 | `makeDents` / 26 |
| cloud_bed | 구름 침대 | 1,440 삼각형, 눌림 계산 | 견본 | `makeCloudBed` / 17 |
| airship_door | 비행선 문 안쪽, 깃발 | 10번 그리기. 뛰기 전 장면에서만 쓴다 | 견본 | `makeDoor` / 16 |

## 놀이 표시
| ID | 설명 | 상태 | 함수 / 사진 |
|---|---|---|---|
| smoke_column, smoke_tip | 연기 기둥과 끝 고리 | 견본 | `makeSmoke`, `makeMark('tip')` / 01 |
| release_hoop | 떼는 고리 | 견본 | `makeHoop` / 01, 02 |
| catch_ring | 잡는 원 4가지(사진은 실선과 노랑) | 견본 | `makeMark` / 01, 02 |
| star_shadow | 내 그림자, 걸릴 친구 빨강 | 견본 | `people.cast` / 01, 03 |
| link_preview | 노란 붙을 자리 | 견본 | `people.preview` / 06 |
| hole_frame | 구멍 틀과 빛 커튼 | 견본 | `makeFrame` / 03~05 |
| badge_cross, badge_dot | ✕와 노란 점 | 견본 | `makeBadges` / 03 |
| shape_card | 96px 모양 그림 | 견본 | `drawShape` / 03 |
| edge_face | 화면 밖 친구 얼굴 44px | 견본 | `drawFace` / 26 |

## 효과와 화면
| ID | 설명 | 상태 |
|---|---|---|
| fx_wind, fx_open, fx_clap, fx_bump, fx_gold, fx_pass | 바람 줄, 공기 고리, 착, 별, 금빛 꼬리, 구멍 통과. 모두 합쳐 한 번 그리기 | 견본: `makeFx` / 18, 19 |
| fx_lantern, fx_swarm | 등불 하나 켜짐, 무리 다 켜짐 | 견본: `fx.lantern(p)`, `fx.swarm(p, r)` / 29 |
| fx_bolt | 번개 줄기와 번쩍임(흰색 35%까지, 0.28초) | 견본: `makeBolt` / 12 |
| fx_petals, fx_firework | 꽃잎 조각, 대형과 같은 모양의 불꽃 | 견본: `fx.bloom`, `fx.burst`, `fireworkFlower` / 13, 20 |
| parachute | 낙하산(여덟 폭, 옷 색과 크림색) | 견본: `makeCanopies(S, th, 'chute')` / 21 |
| stamp_sun, stamp_cloud | 도장 | 견본: `drawStamp` / 26 |
| photo_frame | 사진 틀 여섯 가지(점프마다 하나). `drawPhotoFrame`, 사진 37 | 견본 |
| title_logo | 제목 글씨, CSS | 견본(00) |
| thumbnail | 게임 목록 그림 240x520, `art/thumbnail.jpg`. 큰 그림은 38. 견본 화면 `?view=thumb`에서 찍는다 | 견본 |
| font | 기기의 한글 글꼴 | 견본 |

## 쓰는 라이브러리
three.js r170, MIT(`src/parts/three.iife.min.js`).
