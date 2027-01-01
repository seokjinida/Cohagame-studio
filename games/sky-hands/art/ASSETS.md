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
| kind_dog | 강아지(귀는 견본, 코·꼬리·헤엄 동작은 필요) | 1,200 삼각형 이하 | 필요 | `personGeometry({kind:'dog'})` |
| kind_big | 덩치 | 크기 1.28 | 필요 | |
| kind_umbrella | 우산 소품 | 120 삼각형, 인스턴스 1번 | 필요 | |
| kind_octopus | 문어 | 1,200 삼각형 이하 | 필요 | |
| wardrobe_9 | 옷장의 옷 9가지 | 색 조합과 소품 1개씩 | 필요 | |

## 하늘과 땅
| ID | 설명 | 규격 | 상태 | 함수 / 사진 |
|---|---|---|---|---|
| themes_5 | 점프 5번의 빛과 색 | 표 | 견본(morning, storm, night의 사람과 구름. noon, peaks는 색만) | `THEMES` / 03~05 |
| sky_dome | 하늘, 해, 먼 산 | 560 삼각형 이하 | 견본 | `makeSky` / 09 |
| ground_morning | 꽃밭, 숲, 강, 길, 마을 | 2048 x 2048 한 번 굽기 | 견본 | `bakeFields`, `makeGround` / 01 |
| ground_noon | 얕은 바다와 섬 | 같음 | 필요 | |
| ground_peaks | 눈 덮인 봉우리 | 같음 | 필요 | |
| ground_storm | 남보라 들판 | `bakeFields`에 `storm` 색 | 견본 | 04 |
| ground_night | 도시와 강, 켜지는 불빛 | 2048 x 2048 | 필요 | |
| cloud_field | 아래 구름밭과 땅의 그늘 | 1024 x 1024 한 번 굽기 | 견본 | `bakeCloudField`, `makeGround` / 01 |
| cloud_sprites | 스쳐 가는 구름 4가지 | 1024 x 1024, 1번 그리기 | 견본 | `makeCloudSprites` / 09 |
| cloud_deck | 구멍 난 구름 판 | 3번 그리기, 구멍당 7,700 삼각형 이하 | 견본 | `bakeHole`, `makeCloudDeck` / 03~05 |
| cloud_dent | 친구 모양으로 눌린 자국 | | 필요 | |
| cloud_bed | 구름 침대 | | 필요 | |
| airship_door | 비행선 문(타이틀, 뛰기 전) | 800 삼각형 이하 | 필요 | |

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
| edge_face | 화면 밖 친구 얼굴 44px | 필요 | |

## 효과와 화면
| ID | 설명 | 상태 |
|---|---|---|
| fx_wind, fx_open, fx_clap, fx_bump, fx_gold, fx_pass | 바람 줄, 공기 고리, 착, 별, 금빛 꼬리, 구멍 통과 | 필요 |
| fx_bolt | 번개 줄기와 번쩍임 | 필요 |
| fx_petals, fx_firework | 꽃잎 조각, 점프 5 불꽃 | 필요 |
| parachute | 낙하산(여덟 폭, 옷 색과 크림색) | 필요 |
| photo_frame, stamp_sun, stamp_cloud | 사진 틀과 도장 | 필요 |
| title_logo | 제목 글씨, CSS | 견본(00) |
| thumbnail | 게임 목록 그림. 00의 구도로 게임 화면에서 찍는다 | 필요 |
| font | 기기의 한글 글꼴 | 견본 |

## 쓰는 라이브러리
three.js r170, MIT(`src/parts/three.iife.min.js`).
