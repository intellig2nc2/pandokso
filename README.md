# 수면시차 계산기

React 18과 Vite로 만든 단일 페이지 수면시차 계산기입니다.
로컬에서는 Node.js 22.12 이상을 사용하세요.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

## Cloudflare Pages 설정

| 설정 | 값 |
| --- | --- |
| 프레임워크 | React (Vite) |
| 빌드 명령 | `npm run build` |
| 빌드 출력 디렉터리 | `dist` |

기본 SEO 주소는 `https://sleep-jetlag.pages.dev`입니다. 프로젝트에 할당된 주소나 대표 도메인이 다르면 Pages 빌드 환경 변수 `SITE_ORIGIN`을 실제 사이트 주소로 설정하세요. 빌드 시 canonical, OG URL, robots.txt, sitemap.xml에 같은 주소가 적용됩니다.

공유 링크 예시 — `/?sleep=08:00&wake=16:00&ts=00:30&tw=08:00&cycle=90&name=@sukkuppi`

보딩패스의 `탑승자`에는 입력한 이름·아이디가 표시되며, 비워두면 `당신의 몸`으로 나옵니다. 목표 기상 시각을 기준으로 기본 90분 수면 사이클의 4·5·6사이클 추천 취침 시각을 보여주고, `cycle` 쿼리로 60~120분 사이의 본인 수면주기를 지정할 수 있습니다. `ts` 쿼리가 없으면 5사이클 취침 시각에서 시작합니다.

도시 매칭과 현지 시각에는 서머타임을 제외한 표준 UTC 오프셋을 사용합니다. 표준 오프셋이 같으면 서울을 우선합니다. 복귀 일정의 날짜는 한국 기준이며, 취침과 기상 모두 앞당기는 방향으로 하루 최대 60분씩 조정합니다.
