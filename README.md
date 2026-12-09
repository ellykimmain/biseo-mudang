# 비서무당 (Biseo Mudang) v0.3 — v3 딥그린 UI

Next.js 15 (App Router) + Tailwind 기반 모바일 퍼스트 PWA.

- 저장소: https://github.com/ellykimmain/biseo-mudang
- 배포(프로덕션): https://biseo-mudang.vercel.app
- Vercel 프로젝트: `ellykimmain-2107/biseo-mudang` (main 브랜치 push 시 자동 배포)
- 환경변수: `GEMINI_API_KEY`는 선택 사항. 없으면 규칙 기반 4체계 문장으로 동작합니다.
「비서무당」의 **1단계**: 모의 데이터를 걷어내고 **사주·베딕·수비학·타로를 실제로 계산**해
오늘의 판단, 월간 택일, 인물 궁합을 렌더링합니다. 온보딩에서 받은 이름·생년월일·출생시간(모름 지원)·직군이
저장되고 그 값으로 모든 화면이 계산됩니다.

## 실행

```bash
npm install
cp .env.example .env.local   # 선택: GEMINI_API_KEY
npm run dev                  # http://localhost:3000
npm run build && npm start   # 프로덕션 빌드 확인
```

## 1단계에서 구현된 것

### 1. 실제 계산 엔진 (`lib/server/` — 서버 전용)
계산모듈은 전부 `lib/server/` 아래에 있고 첫 줄에 `import "server-only"` 가 붙습니다.
클라이언트 컴포넌트가 실수로 import 하면 빌드가 바로 실패하고, 브라우저 번들에는 들어가지 않습니다.

| 파일 | 내용 |
| --- | --- |
| `server/ganji.ts` + `server/jieqi-table.ts` | 만세력. 1930–2035년 12절(節) 입절일 표로 월건을 나누고, 율리우스일로 일진을 계산. 시주는 일간·시지로 산출, 출생시간이 없으면 삼주 분석 |
| `engine.ts` 사주 파트 | 오행 분포·과다/결핍, 일간과 오늘 천간의 생극, 일지·월지·세운의 충·육합·삼합 |
| `server/vedic.ts` | Meeus 급수로 태양·달 황경, 지평 고도 스캔으로 상승궁, 라히리 아얀암사, 27 나크샤트라·파다, 티티, 비므쇼타리 다샤 |
| `server/numerology.ts` | 운명수·개인년/월/일수, 한글 이름 획수(초성·중성·종성) 수비학, 숫자 궁합표 |
| `server/tarot.ts` | 메이저 아르카나 22장. 날짜·이름 시드로 결정적 추첨(같은 날 같은 결과), 정/역방향 해석 |
| `server/engine.ts` | 4체계 교차 검증 → 의사결정 지수·3색 판정, 업무 시간대 택일 슬롯, 인물 궁합, 월간 캘린더 |
| `server/ai.ts` | Gemini로 문장만 다듬음. 계산값 밖의 사실을 만들지 않도록 프롬프트 고정, 실패 시 규칙 문장 폴백 |

### 2. 저장소 추상화 (`lib/repository.ts`)
화면은 `FortuneRepository` 인터페이스만 봅니다. 지금은 `LocalRepository`(localStorage:
명식·인물·택일 후보·일일 결과 캐시). Supabase로 옮길 때 `SupabaseRepository`만 채우고
`getRepository("supabase")`로 바꾸면 됩니다. 테이블 초안: `profiles`, `people`, `slots`, `fortunes`.

### 3. 직군 `직장인·팀장` 추가
온보딩 5번째 선택지. 같은 계산값이라도 판정·행동·택일 라벨이 역할 언어로 바뀝니다
(보고·승진·미팅·이직 / 서명·협상 / 임대차·채용 / 개원·장비 / 제안·견적).

### 4. 화면 (v3 딥그린 UI)
디자인 시스템: 바탕 `#F6F7F9` · 무테두리 순백 카드 · `28px` 라운드 · `0 4px 20px rgba(0,0,0,.04)` 그림자 · 포인트 컬러 딥그린 `#00704A` 단일 · 굵은 검정(`#111`)과 회색(`#767676`)의 대비.

- **온보딩 2단계**: 직군 → 이름·생년월일(8자리 직접 입력)·출생시간(모름 토글)
- **오늘(첫 페이지)**: 카드 없는 비대칭 히어로 — 날짜·일진, 초대형 점수, 딥그린 상태 배지, 2줄 핵심 판단, 3D 라벤더 마스코트(터치 시 스프링 반응·호흡 모션) / `오늘 베스트 액션` 카드(최적 시간대·행동 지침·이유·피할 시간대) / 궁합 유도 블랙 배너
- **3색 달력**: 월 이동, 3색 택일 그리드, 날짜별 판정·이유·행동, 4체계 교차 검증, 슬롯 후보 등록(로컬 저장), 이번 달 최고 권장일
- **궁합(내 명함첩)**: 명함첩 목록(회사·직책·연락처·메모 + 오늘 궁합 점수), 관계 필터, 명함 등록 시트(사진 촬영/앨범 → OCR 자동 채움), 생일 3단계(연·월·일 / 월·일만 / 모름), 생시는 기본 '모름', 4체계/3체계 궁합 점수, 먹히는 접근·피할 마찰, 미팅 적기, 삭제 확인
- **설정**: 명식 수정, 직군(모드) 변경, 엔진 상태, 등록 인물 수, 요금제(무료 + 프로 월 3,900원 · 12월 한정 첫 달 100원), 데이터 초기화
- **하단 4탭**: 오늘 · 3색 달력 · 궁합 · 설정 (활성 탭 딥그린)

### 5. API
| 라우트 | 요청 | 응답 |
| --- | --- | --- |
| `POST /api/fortune/daily` | `{ profile, date }` | `DailyFortune` (AI 또는 규칙 문장, `source` 표시) |
| `POST /api/fortune/calendar` | `{ profile, year, month }` | `CalendarMonth` (31일 판정·점수·근거) |
| `POST /api/fortune/compatibility` | `{ profile, person, date?, interpret? }` | `Compatibility` (점수·등급·접근/마찰·타이밍·근거). `interpret:false`면 AI 문장 생략 |
| `POST /api/ocr/card` | `{ image: dataURL }` | `{ ok, method: "gemini", card: {...} }` — 키가 없으면 `{ ok:false, reason:"no_key" }` 로 돌려주고 화면이 브라우저 OCR 로 넘어감 |

화면은 이 API만 봅니다(`lib/api-client.ts`). 브라우저에서 계산하는 경로는 없앴습니다 —
네트워크가 끊기면 계산을 대신하지 않고 "다시 확인해 달라"는 안내만 띄웁니다.
`/api/fortune/daily` 는 `interpret:false` 를 주면 Gemini 없이 규칙 문장만 돌려줍니다(달력 미리보기·비용 절약).

### 6. 보안 — 계산 로직 서버 잠금

F12로 클라이언트 번들을 열어도 만세력·베딕·수비학·타로 공식과 해석 문구가 나오지 않습니다.

| 구분 | 위치 | 브라우저 노출 |
| --- | --- | --- |
| 계산 엔진·해석 카피 | `lib/server/{engine,ganji,jieqi-table,vedic,numerology,tarot,ai,industry-copy}.ts` (`import "server-only"`) | ✗ (서버 번들에만) |
| 화면·상태·GA4 | `components/*`, `lib/{date,store,repository,mascot,status,gtag,industries,api-client}.ts` | ○ |

- `lib/industries.ts` 에는 화면에 그대로 보이는 이름표(모드·운 이름·설명)만 남기고,
  판정/택일/미팅 문구는 `lib/server/industry-copy.ts` 로 옮겼습니다.
- 빌드 뒤 검사: `npm run verify:bundle` — `.next/static/chunks` 를 훑어 계산식·문구 원문이 있으면 실패합니다.
  동시에 서버 번들에 엔진이 들어 있는지도 확인합니다(검사가 헛돌지 않게).
- API 결과 회귀: `npm run snapshot:api -- <url> <out.json>` 로 이관 전후 응답을 비교합니다.

## 계산 검증

- **사주**: 1930–2035년 무작위 3,000일을 만세력 라이브러리(sxtwl)와 대조 — 년주·월주·일주 **불일치 0건**.
- **베딕**: 태양 황경을 알려진 분점·지점 시각으로 검증(2026-03-20 14:46 UTC → 0.006°, 2026-06-21 08:25 UTC → 90.003°),
  달 황경은 개기일식·신월 4건에서 태양-달 이각 0.07~0.10°. 상승궁은 황도점의 지평 고도를 직접 0으로 만드는
  교차점을 이분법으로 찾아 계산.
- **수비학·타로**: 시드 기반 결정적 계산(새로고침해도 같은 날 결과 동일).

## 분석 (GA4)

- 속성 `biseo-mudang` · 웹 스트림 `https://biseo-mudang.vercel.app` · 측정 ID **`G-QYC2785TTZ`** (계정 `ellykimmain@gmail.com`).
- `app/layout.tsx` → `components/GoogleAnalytics.tsx`가 `gtag.js`를 `afterInteractive`로 1회 로드하고 `lib/gtag.ts`의 `trackEvent()`로 이벤트를 보냅니다.
- 측정 ID는 `NEXT_PUBLIC_GA_ID` 환경변수로 교체할 수 있고, 없으면 코드 기본값(`lib/gtag.ts`)을 씁니다.

| 이벤트 | 발생 지점 | 파라미터 |
| --- | --- | --- |
| `birth_submit` | 온보딩 `계산 시작`, 설정의 명식 수정 저장 | `entry`(onboarding/settings_edit), `industry`, `has_birth_time` |
| `tab_switch` | 하단 4탭 전환 | `tab`, `from` |
| `feature_select` | 업종·역할(모드) 선택 — 헤더 시트·설정 | `feature`, `industry` |
| `compatibility_check` | 궁합 인물 선택·추가로 궁합 계산 실행 | `relation`, `has_birth_date` |
| `calendar_date_select` | 3색 달력 날짜 선택 | `date`, `status` |
| `share_or_cta_click` | 오늘 화면 궁합 유도 배너(CTA) | `target` |

실시간 확인: GA4 → 보고서 → 실시간(Realtime)에서 `이벤트 이름` 카드로 확인. 배포 직후에는 최대 수십 분 지연될 수 있습니다.

## 알려진 한계

- 절입 **당일** 출생은 절입 시각을 날짜 단위로 반올림해 월건이 하루 어긋날 수 있습니다(그 외 날짜 정확).
- 자시(23:00–00:59)는 날짜 기준 일진으로 계산합니다(야자시/조자시 논쟁 미적용).
- 베딕은 정밀 천문력이 아닌 간이 계산입니다(나크샤트라 경계 1파다 정도 흔들림 가능). 상승궁·다샤는 '경향'으로 읽어야 합니다.
- Gemini 키가 없으면 규칙 문장으로 동작합니다. 실제 AI 문장 품질은 키를 넣고 확인해야 합니다.
- 캘린더 후보 등록은 로컬 상태만 바꿉니다(구글 캘린더 쓰기는 2단계).
- 요금제는 화면만 있습니다(프로 결제 연동 전). PDF·푸시도 아직 화면만 있습니다.
- 명함 OCR: `GEMINI_API_KEY`가 있으면 서버 Gemini Vision이, 없으면 기기에서 tesseract.js(kor+eng)가 읽습니다.
  · 브라우저 OCR 은 워커·코어를 jsdelivr에서, 언어 데이터(`public/tessdata/*.traineddata.gz`)를 같은 사이트에서 받습니다.
  · 첫 한 장은 내려받느라 2~5초, 다음부터는 1초 안쪽입니다(기기 성능에 따라 달라짐). 네트워크가 막히면 읽지 못합니다.
  · 서버 함수에서 tesseract 를 돌리면 콜드 스타트·메모리 때문에 응답이 끊겨(Vercel 60초 초과) 기기 연산으로 옮겼습니다.
  · 손글씨·비뚤어진 촬영은 정확도가 떨어지니 저장 전 화면에서 반드시 확인해야 합니다.
- 생일이 월·일만 있으면 사주 대신 태양궁·계절·생일 수비학·타로 3체계로 계산합니다(연도를 넣으면 4체계로 올라감).

## 다음 단계

1. (완료) GitHub 저장소 `ellykimmain/biseo-mudang` 푸시, Vercel 프로젝트 연결·프로덕션 배포.
2. (선택) Vercel → Settings → Environment Variables에 `GEMINI_API_KEY` 등록 후 재배포.
3. Supabase 프로젝트 생성 → `profiles`/`people`/`slots`/`fortunes` 테이블 → `SupabaseRepository` 구현,
   `NEXT_PUBLIC_STORAGE=supabase`로 전환. (기기 간 동기화·로그인은 이때)
4. 구글 캘린더 연동(택일 후보 → 실제 일정 등록), 07:00 브리핑 푸시.
