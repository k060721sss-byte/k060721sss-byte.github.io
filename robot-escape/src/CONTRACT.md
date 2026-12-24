# 에셋 약속 (로봇청소기 탈출)

공통
- 단위 m. 블렌더에서 앞 = -Y, 위 = +Z → glTF/three.js에서 앞 = +Z, 위 = +Y. 원점은 바닥 중심.
- 블렌더 파이썬: `/tmp/claude-0/s/183381342805/scratchpad/bl/v/bin/python script.py` (bpy 5.3.1, 헤드리스, CPU 4코어를 여럿이 나눠 쓴다. Cycles `threads_mode='FIXED', threads=1~2`).
- 만드는 스크립트는 `robot-escape/src/`, 결과물은 `robot-escape/assets/` 또는 `robot-escape/audio/`. 미리보기 그림은 저장소가 아니라 스크래치패드에.
- git 명령은 쓰지 않는다 (합치기·커밋은 메인이 한다). 자기 파일만 만진다.
- 최종 GLB: `/tmp/claude-0/s/183381342805/scratchpad/web/node_modules/.bin/gltf-transform` 로 webp 텍스처 + meshopt 압축. 압축 뒤에도 노드·애니메이션 이름이 그대로인지 확인한다.

화풍: 프리미엄 장난감 디오라마. 픽사 단편처럼 둥글고 통통한 형태, 넉넉한 베벨, 제대로 된 PBR 재질(천 짜임, 플라스틱 광택, 고무). 싸구려 로우폴리·각진 원기둥 느낌 금지. 배경은 크리스마스이브 밤의 한국 아파트, 카메라는 바닥에서 20~50cm 높이.
색: 크림 화이트 로봇, 따뜻한 주황 포인트, 남색 밤, 트리의 앰버 불빛.
