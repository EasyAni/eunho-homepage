# eunho homepage

김은호 개인 홈페이지 프론트엔드. HTML, CSS, JavaScript 정적 사이트입니다.

## 실행과 배포

- 로컬 미리보기는 프로젝트 루트에서 python -m http.server 8000 --directory public 실행 후 http://localhost:8000/ 접속
- 배포 브랜치 main, 빌드 명령 없음, 정적 파일 경로 public, 진입 파일 public/index.html
- 해시 라우팅 사용. /#works, /#about, /#tool 등은 별도 서버 라우팅이 필요 없습니다.
- 기존 banner.html 시안을 public/index.html로 옮겼습니다. 로고 04F 110%, 일반 메뉴 글꼴입니다.

## 공개 전 확인

- /?edit 는 브라우저용 시안 편집 화면이며 인증 기능이 없습니다. 수정은 해당 브라우저에만 남습니다.
- 이미지 교체, 배치 그림, 배너 설정, 글 수정과 방명록은 localStorage 또는 IndexedDB를 사용합니다. 원래 브라우저의 데이터는 포함되지 않습니다.
- 방문자 수는 예시 0입니다. 공용 게시물, 방명록, 방문 집계, 관리자 인증은 백엔드 연결이 필요합니다.
- EasyAni 소개와 판매 경로는 시안 단계입니다. 공개 전 콘텐츠와 외부 링크, 도메인 및 HTTPS를 확인하세요.
- 시안의 구형 오프라인 휴대폰 내보내기는 제외했습니다. 화면 자체는 반응형입니다.
- 작품 및 개인 자료를 포함하는 비공개 저장소입니다. Jua 글꼴 라이선스는 public/assets/Jua-OFL.txt에 있습니다.
