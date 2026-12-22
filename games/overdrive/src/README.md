# 오버드라이브

세로 화면에서 손가락을 좌우로 밀어 승용차를 들이받는다. 파괴와 전지 획득으로 부스트가 켜지는 동안 트럭도 격파할 수 있다. 내구도를 지키며 결승선까지 구간별 파괴 목표를 달성한다.

저장소 루트에서 `python games/overdrive/src/build.py` 실행 후 `python -m http.server`로 서비스한다. 게임 경로는 /games/overdrive/src/index.html 이다. WebGL 2와 jsDelivr의 Three.js 0.170.0 모듈을 사용한다.

검증 절차는 [QA 기록](../qa/tests.md)을 참고한다. touch.py는 Python Playwright와 CHROME 실행 파일 경로, three@0.170.0을 설치한 node_modules 경로인 LIBS가 필요하다.
