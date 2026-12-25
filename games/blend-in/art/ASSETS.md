# 감쪽같이 — 에셋 목록

모든 에셋은 코드로 만든다. 외부 이미지, 글꼴, 모델, 소리 파일을 쓰지 않는다. 출처는 모두 자체 제작(코드)이고 비용은 없다. 화풍과 수치는 `STYLE.md`를 따른다.

상태: 필요 = 게임에 아직 없음(S1 회색 상자). "시안"은 렌더로 모양과 값을 확인한 것이다. 확인 사진의 번호는 `shots/` 파일 이름의 앞 숫자다.

| ID | 설명 | 규격 | 상태 | 확인 사진 |
|---|---|---|---|---|
| dokkaebi_relief | 도깨비 높낮이 지도(법선 + 두께) | 128 x 136 DataTexture, 실행 중 1번 계산 | 필요(시안) | 01, 14 |
| dokkaebi_mochi | 찰떡 재질 | 조각 셰이더 1개 | 필요(시안) | 01, 13, 14 |
| dokkaebi_faces | 표정 9가지 | 2D 캔버스, H 단위 | 필요(시안) | 14 |
| dokkaebi_jar | 배 통(빈 통, 차오르는 통, 점선 사탕) | 2D 캔버스 | 필요(시안) | 01, 16 |
| arm | 찰떡 팔 | 2D 캔버스 | 필요 | |
| soak | 스미는 물결 가장자리와 방울 | 조각 셰이더 + 2D 캔버스 | 필요 | |
| stamp_4 | 떡살 무늬 4가지(꽃, 마름모, 수레바퀴, 나비 매듭) | 2D 캔버스 | 필요(시안) | 17 |
| surface_hanji, surface_wood, surface_weave | 한지 결, 나뭇결, 천 짜임 | 캔버스 텍스처 300px/H | 필요(시안) | 17 |
| face_book, face_book_v, face_box, face_block, face_drawer, face_tin, face_door | 재는 면의 옷: 누운 책, 꽂힌 책, 떡살 상자, 나무 블록, 서랍, 양철 통, 찬장 문 | 캔버스 텍스처 | 필요(시안) | 17 |
| face_cushion, face_seat, face_towel, face_quilt, face_stripe, face_moonlight | 쿠션과 이불, 의자, 수건·옷·담요, 조각보, 줄무늬(세로, 가로), 달빛 기둥 | 캔버스 텍스처 | 필요(시안) | 17 |
| item_jar, item_butter, item_pot, item_tools, item_board, item_vase, item_plate, item_ricebox, item_lamp, item_frame, item_planter | 배경 자료 표에 있는 소품: 유리병, 버터통, 냄비, 조리 도구 판, 도마, 매화 꽃병, 접시, 쌀통, 갓등, 액자, 화분 | 캔버스 텍스처, 표의 네모를 채움 | 필요(시안) | 05~07, 17 |
| light_rooms | 방별 조명 5벌과 타이틀 | 반구광 1 + 방향광 1 | 필요(시안) | 01, 17 |
| veil | 덮는 빛 | CSS | 필요(시안) | 01, 05~11 |
| prop_window, prop_onggi, prop_moonjar, prop_siru, prop_persimmon, prop_hangwa | 창호 창, 옹기, 달항아리, 시루, 곶감 줄, 한과 탑 | 3D 기본 도형 조합 | 필요(시안) | 01, 08, 17 |
| prop_tiger_picture | 호랑이와 까치 그림(직접 그림, 특정 작품을 베끼지 않음) | 캔버스 420 x 320 + 액자 | 필요(시안) | 08 |
| prop_lantern, prop_kite, prop_ball, prop_top, prop_bear | 등불, 방패연, 색동 공, 팽이, 곰 인형 | 3D 기본 도형 조합 | 필요(시안) | 10, 11, 17 |
| prop_soban, prop_mallet | 옻칠 소반, 떡메 | 3D 기본 도형 조합 | 필요(시안) | 01 |
| owner_door | 미닫이문과 할머니 그림자 | 캔버스 텍스처 | 필요(시안) | 01, 02 |
| owner_hand | 고무장갑과 색동 소매 손 | 2D 캔버스 | 필요(시안) | 12 |
| owner_eyelid | 눈꺼풀과 속눈썹 | 2D 캔버스 | 필요 | |
| owner_face | 걸어오는 얼굴 3가지(콧노래, 갸웃, 안경 없이) | 인라인 SVG 48 x 48 | 필요(시안) | 06, 15 |
| owner_minidoor, footprint | 발소리 줄 끝의 벌어지는 문, 발자국 | 인라인 SVG 30 x 34, 22 x 26 | 필요(시안) | 05, 06 |
| owner_glasses | 안경 | 2D 캔버스 | 필요 | |
| snack_candy, snack_yakgwa, snack_cake | 간식 3종(조각이 하나씩 없어짐), 빈 접시 | 3D 기본 도형 조합 | 필요 | |
| snack_outline | 점선 간식 그림 3종 | 인라인 SVG 24 x 24 | 필요(시안) | 05, 06 |
| feast_cake | 3층 케이크(층이 하나씩 없어짐) | 3D 기본 도형 조합, 0.24 x 0.22H | 필요 | |
| feast_vase, feast_gift, feast_cloth | 매화 꽃병, 보자기 선물 상자, 줄무늬 천 | 캔버스 텍스처 | 필요(시안: 꽃병, 천. 선물 상자는 매듭 필요) | 11 |
| gift_socks, gift_dough, gift_wrap | 선물: 방울 양말, 쫀득 반죽, 찰떡 보자기 | 인라인 SVG 96 x 96 | 필요 | |
| room_shelf | 방 보기 칸장(기둥, 가로대, 안쪽 그림자) | CSS + 자리별 렌더 텍스처 | 필요(시안) | 03, 04 |
| ui_frame | 한지 판과 나무 틀, 버튼 | CSS | 필요(시안) | 05~11 |
| title_logo | 제목 글씨(벽에 스며드는 네 글자) | CSS, 기기 글꼴 | 필요(시안) | 01 |
| photo_frame | 사진 틀: 흰색, 금색, 빈 틀 | CSS | 필요(시안) | 16 |
| end_note | 쪽지(한지, 붉은 도장)와 새벽빛 | CSS | 필요(시안) | 16 |
| thought_bubble | 사탕이 든 생각 풍선 | 인라인 SVG 120 x 104 | 필요(시안) | 01 |
| fx | 쌀가루, 부스러기, 빛살, 김 | 2D 캔버스 | 필요 | |
| font | 시스템 한글 글꼴(Apple SD Gothic Neo, Noto Sans KR, Malgun Gothic) | 기기 글꼴 | 적용 | |

쓰는 라이브러리: three.js r170, MIT(`src/parts/three.iife.min.js`).
