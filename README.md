# eunho homepage

김은호 개인 홈페이지. HTML, CSS, JavaScript 정적 사이트이며 빌드 과정이 없습니다. 방명록, 방문자 수, Journal 글, 관리자 편집은 Supabase에 저장합니다.

- 로컬 미리보기: `python -m http.server 8000 --directory public` 실행 후 http://localhost:8000/
- 테스트: `node --test`
- 구조: `public/boot.js`가 게시된 내용을 불러온 뒤 나머지 스크립트를 순서대로 실행합니다.

## 1. Supabase 연결 (처음 한 번)

1. [supabase.com](https://supabase.com)에서 프로젝트를 만듭니다.
2. SQL Editor에서 `supabase/schema.sql`, `supabase/comments.sql`, `supabase/guest-owners.sql`, `supabase/activity.sql` 순서로 실행합니다. 이미 방명록 본인 삭제를 쓰는 사이트는 마지막 파일만 실행합니다.
3. Authentication > Users에서 관리자 계정을 이메일과 비밀번호로 추가합니다.
4. SQL Editor에서 그 계정을 관리자로 등록합니다.
   ```sql
   insert into public.admins select id from auth.users where email = '관리자 이메일';
   ```
5. Project Settings의 URL과 공개(publishable 또는 anon) 키를 `public/config.js`에 넣습니다. 공개 키는 브라우저에 보여도 되지만 `secret`, `service_role` 키는 절대 넣지 마세요.
6. 관리자 외의 가입을 막으려면 Authentication 설정에서 새 사용자 가입을 끕니다.

`config.js`가 비어 있으면 방명록과 `?edit` 수정은 각자의 브라우저에만 남고, 방문자 수는 숨겨집니다.

관리자에게는 새 댓글이 달린 글과 메뉴에 빨간 점이 표시됩니다. 해당 글을 열면 그 글만, 방명록 목록을 열면 최신 방명록 글까지 읽음 처리합니다. 읽음 상태는 관리자 계정별로 공유되며 화면을 다시 볼 때와 보이는 동안 1분 간격으로 확인합니다. 상단 로고를 누르면 메인으로 돌아가 최신 저널과 방명록을 불러오고 관리자 알림도 갱신합니다.

## 2. GitHub Pages 배포

1. 무료 플랜에서는 저장소를 공개로 바꾸거나, 유료 플랜(Team 이상)으로 올려야 Pages를 쓸 수 있습니다. 공개하면 작품 원본과 커밋 기록도 모두 보입니다.
2. Settings > Pages > Source를 **GitHub Actions**로 바꿉니다.
3. `main`에 push하면 `public/`이 배포됩니다. 주소는 `https://easyani.github.io/eunho-homepage/`입니다. Pages를 켜기 전에는 배포 작업이 실패로 표시됩니다.

## 관리자 사용법

`/?edit`로 접속해 로그인합니다.

- 색, 글, 그림, 배너, 로고: 수정하면 이 브라우저에 초안으로 남고, 시안 설정 창의 **게시하기**를 누르면 모든 방문자에게 보입니다.
- Journal: Journal 화면의 **＋ 글쓰기**. 굵게, 소제목, 인용, 목록, 링크, 사진을 쓸 수 있습니다. 저장하면 바로 공개되고, 최신 글은 첫 화면에도 나옵니다.
- 방명록: 각 글의 **삭제** 버튼. 방문자는 가입 없이 닉네임과 댓글만 남깁니다. 도배를 막기 위해 같은 IP는 1시간에 4개, 전체는 1분에 10개까지만 받습니다.
- 파일 하나의 최대 크기는 20MB입니다.
- 저널·만화·게임의 새 글은 **댓글 허용**이 기본으로 선택됩니다. 공개한 만화·게임의 댓글 설정은 저장 즉시 반영되며 나머지 수정은 초안으로 남습니다. 새 만화·게임과 예시 저널은 에딧에서 게시해야 공개됩니다. 체크를 풀면 기존 댓글이 숨겨지며 다시 켜면 복원됩니다. 만화는 첫 장부터 모든 페이지에서 작품별 댓글을 볼 수 있습니다.
- 댓글은 글당 1분에 6개, 사이트 전체 1분에 12개로 제한합니다. 같은 글에 같은 문구를 2분 이내에 다시 남길 수 없습니다. 닉네임은 Guest와 임의의 숫자 네 자리로 채우며 25자까지 바꿀 수 있습니다. 댓글 테이블에는 IP를 기록하지 않습니다. 댓글은 Supabase에서만 관리하며 공개 GitHub 백업에 포함하지 않습니다.
- 새 댓글과 방명록은 작성한 브라우저에 각 글의 삭제 키를 저장합니다. 서버에는 확인용 해시만 보관합니다. 기기나 브라우저를 바꾸거나 사이트 데이터를 지우면 직접 삭제할 수 없습니다. 키가 없는 예전 글은 관리자가 삭제할 수 있습니다.

## 백업

매시간 Supabase의 글, 방명록, 방문자 수, 게시한 설정과 사진을 `backup` 브랜치에 저장합니다.

- 커밋을 항상 하나만 두고 덮어쓰므로, 삭제한 글과 방명록은 다음 백업 때 GitHub에서도 빠집니다. 바로 빼려면 Actions > Back up Supabase > Run workflow를 누르세요.
- 글이 절반 넘게 줄거나 DB가 초기화된 것처럼 보이면 백업을 덮어쓰지 않고 실패합니다. 직접 지운 것이 맞으면 **force**를 켜고 실행하세요.

Jua 글꼴 라이선스는 `public/assets/Jua-OFL.txt`에 있습니다.
