# WORK LOG

## 2026-11-30 — 1차 개발: React + Phaser 기본 게임 화면

### 작업 범위

- React + Vite 프로젝트에 Phaser 3 연결
- 임시 정원 배경, 임시 도형 비둘기, 먹이 그릇/물그릇 렌더링
- 비둘기 Idle / Walk / 클릭 / 마우스·터치 드래그
- React UI 기본 레이아웃 (타이틀, 설정 버튼, 상태창, 하단 버튼)
- PC 가로 / 모바일 세로 반응형

### 설치한 라이브러리

- `phaser@3.90.0` (dependencies)
- 그 외 라이브러리 추가 없음

### 생성한 파일

| 파일 | 역할 |
|---|---|
| `src/game/constants.ts` | 게임 크기, 그릇/비둘기 좌표, 이동 범위 |
| `src/game/createGame.ts` | Phaser 게임 인스턴스 생성 (Scale.FIT, pixelArt) |
| `src/game/scenes/GardenScene.ts` | 배경/그릇/비둘기 생성, 클릭·드래그 입력 처리 |
| `src/game/objects/Pigeon.ts` | 도형 기반 임시 비둘기, Idle/Walk, 방향 전환 |
| `src/components/GameCanvas.tsx` | Phaser 인스턴스 생성 및 언마운트 시 `destroy(true)` 정리 |

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/App.tsx` | Vite 템플릿 화면을 Pigeon Life 레이아웃으로 교체 |
| `src/App.css` | 상단/게임/상태창/하단 버튼 스타일, 반응형 처리 |
| `src/index.css` | 템플릿 전역 스타일을 프로젝트 기본 스타일로 교체 |
| `index.html` | `lang="ko"`, title `Pigeon Life` |
| `package.json` / `package-lock.json` | phaser 의존성 추가 |

기존 `src/assets/*`(Vite 템플릿 이미지)와 `public/*`는 삭제하지 않고 그대로 두었다. 현재 코드에서 참조하지 않는다.

### 주요 구현 내용

- Phaser 캔버스: 논리 해상도 960×540, `Phaser.Scale.FIT` + `CENTER_BOTH`, `pixelArt`/`roundPixels` 적용.
- 배경: 하늘, 수풀, 나무, 울타리, 잔디 줄무늬, 꽃을 Graphics 도형으로 임시 표현.
- 비둘기: Container 안에 Graphics 도형(몸통, 머리, 부리, 눈, 날개, 다리, 꼬리, 목 광택)을 그려 스프라이트로 교체하기 쉽게 분리. 그림자와 Idle bob은 분리된 자식으로 처리.
- Idle: `art` 컨테이너만 위아래로 반복 트윈. Walk: 루트 좌표 트윈 + 좌우 방향 전환 + 살짝 흔들리는 트윈, 도착 시 Idle 복귀.
- 입력: 빈 바닥 클릭 → 해당 좌표로 걷기, 비둘기 클릭/드래그 → 이동 및 드롭. 이동 범위를 clamp하여 화면 밖으로 나가지 않게 처리. 화면 아래쪽일수록 depth가 커지도록 정렬.
- React/Phaser 분리: React는 레이아웃과 상태 표시(임시값)만 담당하고, 게임 로직은 `src/game`에 위치.
- 버튼(설정/먹이/쓰다듬기/목욕)은 배치만 하고 기능을 연결하지 않음.

### 확인한 항목

- `npm run lint` 통과
- `npm run build` 통과 (Phaser 포함으로 1.4MB 청크 경고만 발생, 오류 아님)
- `npm run dev` 개발 서버 200 응답, 콘솔 오류 없음
- `npm run preview`(프로덕션 빌드) 200 응답, 화면 렌더링 확인
- Headless Chrome + CDP로 실제 입력 검증:
  - 바닥 클릭 → 비둘기가 클릭 지점으로 이동 (도착 좌표 확인)
  - 비둘기 마우스 드래그 → 드롭 지점으로 이동 (도착 좌표 확인)
  - 모바일 뷰포트(390×844)에서 터치 드래그 → 드롭 지점으로 이동
  - StrictMode 이중 마운트 후에도 캔버스 1개 유지 (Phaser 인스턴스 정리 확인)
  - 런타임 예외/콘솔 에러 없음
- PC(1200×900) 및 모바일(390×844) 스크린샷으로 레이아웃 확인

### 참고

- `npm run preview`를 개발 서버와 동시에 실행하면 Vite devtools 플러그인의 `node_modules/.vite/devtools/inspect` 정리 오류(ENOTEMPTY)가 발생했다. 개발 서버를 종료한 뒤 실행하면 정상 동작한다. 프로젝트 설정은 변경하지 않았다.
- Phaser가 포함되어 번들 크기가 500kB를 넘는다는 Vite 경고가 출력된다. 이번 범위에서는 코드 스플리팅을 적용하지 않았다.

### 아직 구현하지 않은 항목 (이번 작업 제외 범위)

- 실제 픽셀 아트 에셋, 배경 이미지
- 먹이 주기/쓰다듬기/목욕 기능 및 상태값 변화
- 자율 행동, IndexedDB 저장, 오프라인 시간 계산
- 배경 전환, PWA, 사운드
- 버튼 및 설정 기능

### 실행 방법

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 프로덕션 빌드
npm run preview  # 빌드 결과 미리보기
```

## 2026-11-30 — 2차 개발: 픽셀 아트 비둘기 스프라이트 제작 및 Phaser 적용

### 작업 범위

- Graphics 기반 임시 비둘기를 직접 작성한 SVG 픽셀 아트 스프라이트로 교체
- Idle 4프레임 / Walk 6프레임 애니메이션 제작 및 이동 상태 전환
- 기존 클릭·드래그·마우스/터치 조작과 이동 좌표/범위 유지

### 생성한 파일

| 파일 | 규격 |
|---|---|
| `public/assets/pigeons/pigeon-idle.svg` | 256×64px, 4프레임 가로 배열 (정수 좌표 `<rect>`만 사용, 투명 배경) |
| `public/assets/pigeons/pigeon-walk.svg` | 384×64px, 6프레임 가로 배열 (정수 좌표 `<rect>`만 사용, 투명 배경) |

- AI 이미지 생성/외부 다운로드 없이 SVG 코드로 직접 제작. 곡선·그라데이션 없이 17색 공통 팔레트의 1px 단위 사각형으로만 구성.
- `shape-rendering="crispEdges"` 적용. 프레임별 그려지는 영역은 `3,13~56,54`로 통일 (일부 프레임만 1px 위로 bob).
- Idle: 미세한 몸통 움직임 + 마지막 프레임 눈 깜빡임(7px 차이). Walk: 좌우 발 번갈아 움직임 + 1px body bob.
- 임시 Node 스크립트로 SVG를 생성했고, 게임 런타임 코드에는 SVG 생성 로직을 넣지 않았다.

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/objects/Pigeon.ts` | Graphics 도형을 `Phaser.GameObjects.Sprite`로 교체. `walkTo()`/`stopMoving()`에서 Walk↔Idle 전환, `flipX`로 방향 처리. 그림자 타원은 기존처럼 별도 자식으로 유지. |
| `src/game/scenes/GardenScene.ts` | `preload()`에서 SVG 2개 로드, `registerPigeonAnimations()`에서 64px 프레임 분할 후 애니메이션 등록(Idle 6fps / Walk 12fps, 모두 `repeat: -1`). 스프라이트 실제 영역에 맞춰 클릭 제외 범위 조정. |

### 확인한 항목

- `npm run lint` 통과, `npm run build` 통과 (기존 Phaser 번들 경고만 발생)
- SVG 구조 검사: 프레임 수·전체 크기·정수 좌표·공통 팔레트·프레임 간 픽셀 차이 확인
- Headless Chrome + CDP 실제 브라우저 검증:
  - 텍스처 256×64(4프레임) / 384×64(6프레임) 로딩 확인
  - Idle 프레임 순환(1→2→3→0→1→2), Walk 재생 및 도착 후 Idle 복귀 확인
  - 바닥 클릭 좌표 이동(150,450), 마우스 드래그(700,280), 모바일 터치 드래그(≈250,400) 정상
  - 캔버스 1개 유지, `pixelArt: true`, 캔버스 `imageRendering: pixelated`, 콘솔 오류 없음

### 참고

- 검증용 스크린샷(PC/모바일)은 캡처했으나 이 환경에서는 이미지 내용을 시각적으로 확인할 수 없어, 색감·외형의 주관적 검토는 사용자가 직접 확인해야 한다.
- 개발 서버 시작 시 Vite devtools 플러그인의 `ENOTEMPTY` 오류가 재발했으나 기존 서버가 이미 200 응답 중이어서 검증에는 영향이 없었다. 발생한 임시 파일은 삭제했고 프로젝트 설정은 변경하지 않았다.
- 새로운 라이브러리 설치, Git 명령, 서버/DB 추가는 없었다.

## 2026-11-30 — 3차 개발: 먹이 주기 기능

### 작업 범위

- 먹이 그릇 클릭 → 지정 위치 이동 → 먹기 애니메이션 → Idle 복귀 → 포만감 회복
- 포만감 상태를 React 상태창과 연동, 중복 입력 방지
- 목욕/쓰다듬기/자율 행동, IndexedDB는 이번 범위에서 제외

### 생성한 파일

| 파일 | 규격 |
|---|---|
| `public/assets/pigeons/pigeon-peck.svg` | 256×64px, 4프레임 가로 배열, 정수 좌표 `<rect>`만 사용 |

- 기존 17색 팔레트와 신체 비율 유지. 몸/날개/발은 고정, 머리와 부리를 프레임마다 3px씩 숙여 쪼는 동작 표현.
- 기존 idle/walk SVG는 내용 변경 없음(생성 스크립트만 확장).

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/objects/Pigeon.ts` | `feedTo()`/`isBusy()` 추가. 먹이 시퀀스 동안 busy 상태로 일반 이동·드래그를 차단하고, 먹기 완료 후 Idle 복귀 및 콜백 실행. |
| `src/game/scenes/GardenScene.ts` | 먹기 SVG 로드/애니메이션 등록(4프레임 6fps, 1회 재생), 그릇 클릭 감지 및 `FEED_STAND`로 이동, busy 중 입력 무시. |
| `src/game/constants.ts` | `FEED_STAND` 좌표(먹이 그릇 오른쪽 44px) 추가. |
| `src/game/createGame.ts` | Scene 등록 시 `onPigeonFed` 콜백을 init data로 전달. |
| `src/components/GameCanvas.tsx` | `onPigeonFed` prop 전달. |
| `src/App.tsx` | 포만감 React 상태 추가, 먹이 완료 시 +20(최대 100) 반영. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 번들 경고만 발생)
- SVG 구조 검사: 4프레임/256×64, 17색 팔레트, 정수 좌표, 프레임 간 픽셀 차이 확인
- Headless Chrome + CDP 실제 브라우저 검증:
  - 그릇 클릭 → Walk로 `(192,450)` 접근 → Peck 재생 → Idle 복귀
  - 포만감 80 → 100 반영, 재섭취 시 100 상한 유지
  - Peck 중 그릇 재클릭·바닥 클릭 무시, 상태/좌표 유지
  - 완료 후 바닥 클릭으로 `(700,280)` 정상 이동
  - 모바일(390×844) 터치로 동일 시퀀스 확인
  - 콘솔 오류 없음

### 참고

- 하단 "먹이 주기" 버튼은 연결하지 않았다. 요청된 진입점은 먹이 그릇 클릭이었기 때문이다.
- 스크린샷(PC/모바일)은 캡처했으나 이 환경에서 시각 확인은 불가능하다. 외형 검토는 사용자가 직접 확인해야 한다.

## 2026-11-30 — 4차 개발: 먹이 연출 및 포만감 게이지 애니메이션

### 작업 범위

- 먹기 애니메이션을 약 4초 동안 반복 재생, 완료 시점에 포만감 회복
- 포만감 실제 값과 화면 표시값을 분리해 게이지/숫자를 1.2초 동안 보간
- 100 상한, 입력 차단 등 기존 동작 유지. 포화 상태 차단/대사/말풍선은 제외

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/objects/Pigeon.ts` | `play({ key: 'pigeon-peck', repeat: 5 })`로 기존 4프레임 애니메이션을 6회 반복(약 4초). 완료 콜백/ busy 처리는 기존 로직 재사용. |
| `src/App.tsx` | `hunger`(실제값)와 `displayHunger`(표시값) 분리. `requestAnimationFrame`으로 1.2초 보간, 숫자와 게이지 폭을 표시값에서 계산. 값 변경 중 새 보간 시작 시 현재 표시값에서 이어가고 최종값을 정확히 설정. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 번들 경고만 발생)
- Headless Chrome + CDP 실측:
  - Peck 유지 시간: PC 3890ms, 재섭취 3929ms, 모바일 3945ms (약 4초)
  - Peck 중 그릇 재클릭·바닥 클릭·드래그 입력 후에도 Peck 유지, 좌표 `(194,450)` 및 busy 유지
  - 완료 후 Idle 복귀, 포만감 80 → 100, 재섭취 시 100 유지
  - 게이지 샘플(0/300/600/900/1300ms): 80.3 → 85.6 → 91.2 → 97.0 → 100%, 숫자도 80 → 86 → 91 → 97 → 100으로 함께 증가
  - 모바일(390×844) 터치에서도 동일 동작, 콘솔 오류 없음

### 참고

- 새 스프라이트나 이미지는 만들지 않았다. CSS transition 대신 숫자까지 함께 보간할 수 있는 rAF 방식을 사용했다.

## 2026-11-30 — 개발 서버 ENOTEMPTY 오류 수정

### 원인

- Vite DevTools의 `vite` 통합 플러그인이 `node_modules/.vite/devtools/inspect/payloads.bin`을 공유 저장소로 사용한다.
- Windows에서는 실행 중인 dev 서버가 해당 파일을 점유하고 있어, 다른 dev 서버가 시작될 때 플러그인의 `rmSync`가 실패하며 `ENOTEMPTY`가 발생했다.

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `vite.config.ts` | `devtools.builtinDevTools.integrations.vite = false` 추가. 게임에서 쓰지 않는 Vite DevTools 통합만 비활성화하여 공유 inspect 저장소를 만들지 않도록 함. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과
- 새 설정으로 dev 서버 시작 → 200 응답, `node_modules/.vite/devtools/inspect`에 `payloads.bin` 생성되지 않음
- 실행 중 서버를 강제 종료한 뒤 다시 시작 → `ENOTEMPTY` 없이 정상 기동
- 두 번째 dev 서버를 동시에 띄우면 Vite 자체 락이 "Found another Vite dev process"를 명확히 표시함 (기존 모호한 `ENOTEMPTY`는 사라짐)

### 참고

- 같은 프로젝트의 dev 서버를 동시에 두 개 띄우려면 Vite의 `--bypass-lock`이 필요하다. 일반적으로는 기존 서버를 종료한 뒤 실행하면 된다.

## 2026-11-30 — 5차 개발: 버튼 상호작용, 자동 이동, 오브젝트/폰트 개선

### 작업 범위

- 하단 버튼으로만 먹이·목욕·쓰다듬기를 실행하고, 먹이 그릇/욕조 직접 클릭 동작은 제거
- 먹이 붓기 → 이동 → Peck 시퀀스, 목욕 시퀀스, 손 UI 쓰다듬기 시퀀스 추가
- Idle 중 자연스러운 자동 이동 추가, 수동 클릭/드래그 및 행동과 상호 배타 처리
- 먹이 그릇/욕조를 깊이감 있는 형태로 다시 그림
- Google Fonts Jua 적용, 행동 중 버튼 비활성화 및 상태 정리 보강

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | `FEED_PECK_STAND`, `BATH_STAND` 추가. 기존 좌표와 `WALK_AREA`는 유지. |
| `src/game/objects/Pigeon.ts` | `beginAction`/`endAction`, `walkForAction`, `playPeck`, `playBath`, `stopMoving` 추가. 기존 `walkTo`/`busy`/완료 콜백 구조 재사용. `moveTo`는 Phaser Container 기본 메서드와 충돌해 `walkForAction`으로 명명. |
| `src/game/scenes/GardenScene.ts` | 버튼 API 브리지(`feed`/`bathe`/`pet`), 행동 시퀀스, 자동 이동 타이머, 모이/물방울 파티클, 손 UI, Scene 종료 시 정리, 먹이 그릇/욕조 재설계, 목욕 스프라이트 등록. |
| `src/game/createGame.ts` | `GameApi`, `GameCallbacks` 타입 추가. Scene init-data로 React 콜백 전달. |
| `src/components/GameCanvas.tsx` | `onBusyChange`, `onReady` 콜백 전달. 안정적인 `useCallback` 덕분에 게임 재생성 없음. |
| `src/App.tsx` | 게임 API를 state로 보관해 버튼에 연결, `busy` 동안 세 버튼 비활성화. 게이지 보간 로직은 유지. |
| `src/App.css` | 비활성 버튼 스타일 추가. |
| `src/index.css` | `:root` 폰트를 Jua 우선, 시스템 폰트 폴백으로 변경. |
| `index.html` | Google Fonts Jua preconnect/stylesheet 링크 추가. |
| `public/assets/pigeons/pigeon-bath.svg` | 기존 비둘기 팔레트/비율을 그대로 사용한 4프레임 256×64 목욕 스프라이트 신규 제작. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 30/30 통과
  - 먹이 버튼 클릭 → 모이 낙하 관측 975ms → Peck 시작 2379ms → Idle 복귀 6418ms, 포만감 80 → 100
  - 목욕 버튼 → Bath 애니메이션/물방울 관측 후 Idle 복귀
  - 쓰다듬기 버튼 → 손 x 500 → 450으로 머리에서 등 방향 이동, 완료 후 손 제거
  - 먹이 그릇/욕조 클릭은 Peck/Bath를 유발하지 않고 기존 수동 이동만 수행
  - 자동 이동은 Idle 시작 약 3.8초 후 관측, `WALK_AREA` 내 유지, 수동 입력 후 약 2.5초 뒤 재개
  - 행동 중 자동 이동 타이머 없음, 행동 중 세 버튼 모두 비활성, 더블 클릭 시 Peck 에피소드 1회
  - Jua 계산 스타일 및 `document.fonts.check('16px Jua')` true
  - 모바일(390×844) 터치로 세 버튼과 캔버스 드래그 모두 동작, 콘솔 오류 없음

### 참고

- 새 목욕 스프라이트는 AI 이미지 생성/외부 다운로드 없이 기존 SVG 생성 스크립트로 직접 만들었다. 다른 스프라이트는 변경하지 않았다.
- PC/모바일 스크린샷을 캡처했으나 이 환경에서는 이미지 열람이 불가능해 외형을 시각적으로 검토하지 못했다. 그릇/욕조의 최종 외형은 사용자가 직접 확인해야 한다.
- 검증용 임시 디버그 훅(`window.__pigeon`, `window.__scene`)은 제거 후 최종 lint/build를 다시 통과했다.

## 2026-11-30 — 6차 개발: 연출 가림 수정, 욕조/소품, 하트, 기분·청결도 게이지

### 작업 범위

- 먹이/목욕 중 비둘기가 그릇·욕조에 가려지는 문제 수정
- 욕조 확대 및 샴푸·비누·수건·거품 소품 추가
- 쓰다듬기 시 하트가 떠오르며 사라지는 연출 추가
- 기분/청결도 게이지에 포만감과 동일한 보간 애니메이션 적용

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | `FEED_STAND`, `FEED_PECK_STAND`, `BATH_STAND`를 오브젝트 앞쪽(y + 16~18)으로 이동. |
| `src/game/scenes/GardenScene.ts` | `update()`에서 오브젝트와의 전후 관계에 따라 비둘기 depth 결정, 목욕 완료 콜백 추가, 하트 생성/상승/정리, 욕조 확대 및 소품 배치, 종료 시 하트 정리. |
| `src/game/createGame.ts` | `GameCallbacks`에 `onPigeonPetted`, `onPigeonBathed` 추가. |
| `src/components/GameCanvas.tsx` | 새 완료 콜백 전달. |
| `src/App.tsx` | 게이지 보간 로직을 `useAnimatedStat` 훅으로 공통화, 기분 +12/청결도 +20(100 상한), 실제 값과 표시 값 분리 유지. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 21/21 통과
  - Peck 중 비둘기 depth 506 > 먹이 그릇 458, y=466으로 그릇 앞에 위치
  - Bath 중 비둘기 depth 508 > 욕조 458, 소품 depth 454 < 비둘기 depth
  - 욕조 타원 크기 56이 먹이 그릇 31보다 1.8배 큼
  - 하트 5개 생성, y 332→293 및 alpha 1→0으로 상승·소멸, 행동 종료 시 0개
  - 기분 72→84, 청결도 90→100 모두 목표 시점에만 실제 값 변경, 게이지 1.2초 보간 후 표시값=실제값
  - 목욕 중 청결도는 90 유지, 완료 후에만 상승
  - 자동 이동·수동 드래그 유지, 모바일(390×844) 터치에서도 하트/게이지/depth 정상, 콘솔 오류 없음

### 참고

- 하트는 기존 17색 팔레트의 분홍/흰색/짙은 회색으로 픽셀 그래픽을 직접 그렸다. 새 이미지 에셋은 추가하지 않았다.
- 기분 증가량은 기존에 명시된 수치가 없어 초기값 72를 고려해 +12로 설정했고, 청결도는 먹이와 같은 +20으로 설정했다.
- 검증용 임시 디버그 훅(`window.__pigeon`, `window.__scene`, `window.__stats`)은 제거 후 최종 lint/build를 다시 통과했다.
- 스크린샷은 캡처했으나 이 환경에서는 이미지 열람이 불가능해 최종 외형은 사용자가 직접 확인해야 한다.

## 2026-11-30 — 7차 개발: 졸음·수면·깨우기 시스템

### 작업 범위

- 자동 이동/Idle 중 자연스럽게 졸기 → 잠들기 → 사용자 입력으로 깨우기 상태 머신 추가
- 콧구멍 추적 콧물방울, 수면 중 호흡/방울 맥동, 터짐 물방울 파티클 구현
- 클릭·드래그·바닥 클릭으로 깨우고, 이동 명령은 깬 뒤 실행하도록 보존

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | 수면 타이밍 상수 `SLEEP_CHECK_MIN/MAX`, `SLEEPY_DURATION`, `SLEEP_DURATION`, `WAKEUP_DURATION` 추가. |
| `src/game/objects/Pigeon.ts` | `playSleepy`, `playSleep`, `playWakeUp`, `getNostrilPosition` 추가. Phaser 프레임 인덱스(1-based) 보정으로 방울이 고개를 정확히 따라가도록 처리. |
| `src/game/scenes/GardenScene.ts` | Sleepy/Sleep/WakeUp 상태 머신, 별도 수면 타이머, 방울 생성·추적·맥동·터짐 파티클, 입력별 깨우기, 이동 명령 보존, 종료 시 정리 추가. 행동 중 수면 진입 차단. |
| `public/assets/pigeons/pigeon-sleepy.svg` | 4프레임 256×64, 기존 17색 팔레트의 고개 끄덕임 스프라이트 신규 제작. |
| `public/assets/pigeons/pigeon-sleep.svg` | 4프레임 256×64, 엎드린 자세·호흡 스프라이트 신규 제작. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- SVG 구조 검사: 두 스프라이트 모두 4프레임, `viewBox 0 0 256 64`, `shape-rendering`, rect-only, 17색 팔레트 유지
- Headless Chrome + CDP 실측 31/31 통과
  - 자동 이동 중 졸음 진입, 방울이 콧구멍과 동일 좌표에서 시작해 프레임별 고개 움직임 추적
  - 졸림 프레임 4종 반복, 방울 scale 1→1.6 맥동
  - 수면 스프라이트로 전환, 호흡 프레임 4종, 방울 scale 1.25→2.2, 좌표 고정
  - 클릭 시 물방울 8개 생성 후 방울 제거, Idle 복귀 및 버튼 재활성화
  - 드래그·바닥 클릭으로도 깨우기, 목표 좌표(700,300)까지 이동 완료 후 대기
  - 먹이 실행 중 수면 미진입, 수면 중 API 호출 차단, 각성 후 쓰다듬기 정상
  - 수면/자동 타이머 중복 없음, 모바일(390×844) 터치 깨우기·이동 정상, 콘솔 오류 없음

### 참고

- Sleepy/Sleep 스프라이트는 AI 이미지 생성이나 외부 다운로드 없이 기존 SVG 생성 스크립트로 직접 제작했다.
- WakeUp은 별도 스프라이트 없이 Idle + 짧은 놀람 스케일 트윈과 방울 터짐 효과로 구현했다.
- 자동 깨우기는 만들지 않았다. 잠든 뒤에는 SLEEP_DURATION 이후 호흡 리듬만 느려지고, 입력 대기는 무한정 유지된다.
- 검증용 임시 디버그 훅은 제거 후 최종 lint/build를 다시 통과했다.
- 스크린샷은 캡처했으나 이 환경에서는 이미지 열람이 불가능해 최종 외형은 사용자가 직접 확인해야 한다.

## 2026-11-30 — 8차 개발: 콧물방울 위치 및 Sleepy 고개 동작 수정

### 작업 범위

- 방울을 얼굴 앞(부리 끝 바깥)으로 옮기고 콧구멍→방울 연결선을 추가
- Sleepy를 멈춤→숙임→유지→복귀 2회 반복(2회차가 더 깊음)으로 재제작
- 가장 깊이 숙인 프레임에서 Sleep 자세로 전환

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | `SLEEPY_DURATION`을 3500ms로 조정해 최고 깊이 프레임에서 잠들도록 맞춤. |
| `src/game/objects/Pigeon.ts` | `getNostrilPosition`을 `getBubbleAnchors`로 교체. 머리 로컬 좌표에서 콧구멍/방울 중심을 계산하고 좌우 반전 반영. Sleepy 12프레임 자세 표 추가. |
| `src/game/scenes/GardenScene.ts` | 방울 앞 배치, 콧구멍→방울 Graphics 연결선, 프레임별 갱신 및 깨우기 시 정리. Sleepy 시트 768px/12프레임·3fps 등록. |
| `public/assets/pigeons/pigeon-sleepy.svg` | 12프레임 768×64로 재제작. 머리·목·부리·눈을 함께 앞/아래로 이동, 깊은 숙임에서 부리 각도 변경. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- SVG 구조 검사: Sleepy 12프레임/768×64, rect-only, 17색 팔레트 유지. 프레임별 bounding box가 아래·앞으로 이동 후 복귀
- Headless Chrome + CDP 실측 36/36 통과
  - 방울이 콧구멍보다 앞으로 26px(월드) 떨어져 부리와 겹치지 않음, 연결선 생성 확인
  - 좌우 반전 시 방울과 연결선도 반대 방향으로 이동
  - Sleepy 프레임 10종 순환, 깊은 숙임 프레임에서 부리 아래향, 2회차 숙임이 1회차보다 6px 깊음
  - 방울이 고개 y 변화와 동일하게 이동, 마지막 숙임 프레임에서 Sleep 전환
  - 기존 깨우기/이동 명령 보존/먹이·쓰다듬기/모바일 터치/타이머 중복 없음, 콘솔 오류 없음

### 참고

- 기존 Idle/Walk/Peck/Bath 스프라이트는 `drawPigeon`의 기본 머리 오프셋을 0으로 유지해 좌표가 바뀌지 않도록 했다.
- 7차 기록의 `getNostrilPosition`, 4프레임 설명은 이번 수정으로 대체됐다.
- 스크린샷은 캡처했으나 이 환경에서는 이미지 열람이 불가능해 최종 외형은 사용자가 직접 확인해야 한다.

## 2026-11-30 — 9차 개발: 콧물방울만 이전 상태로 복구

### 작업 범위

- 8차에서 앞으로 옮긴 방울 위치와 콧구멍→방울 연결선을 제거하고, 방울을 다시 콧구멍에 붙인다.
- 8차의 12프레임 Sleepy 고개 동작은 유지한다.

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/objects/Pigeon.ts` | `getBubbleAnchors` → `getNostrilPosition` 복구. 12프레임 자세 표를 이용해 콧구멍 좌표만 반환. |
| `src/game/scenes/GardenScene.ts` | `bubbleStream` 필드·생성·갱신·정리 제거. 방울 위치를 콧구멍으로 되돌림. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 35/35 통과
  - 방울과 콧구멍 좌표 일치, 좌우 반전에서도 일치
  - Sleepy 12프레임·깊어지는 숙임·부리 각도· deepest frame 전환은 8차 내용 유지
  - 깨우기/이동 명령/먹이·쓰다듬기/모바일 터치 정상, 콘솔 오류 없음

## 2026-11-30 — 10차 개발: 대사 시스템 및 스플래시 화면

### 작업 범위

- 네 종류 대사(평상시/졸음/배고픔/재접속)와 우선순위·쿨다운·단일 말풍선 처리
- Phaser Loader 진행률을 실제 값으로 표시하는 스플래시 화면과 페이드아웃 전환
- 승인에 따라 기존 포만감 외 기분·청결도까지 완만한 시간 감소 추가

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/App.tsx` | 세 상태값 60초마다 -2 감소, `localStorage` 방문 여부로 최초/재접속 구분, 로딩 진행률·게임 준비 상태·스플래시 표시 관리, 새 콜백 전달. |
| `src/App.css` | 전체 화면 스플래시, 기존 Walk 시트를 `steps(6)`로 제자리걸음시키는 스타일, 프로그레스 바·퍼센트, 모바일 크기 조정. |
| `src/components/GameCanvas.tsx` | `getHunger`, `reconnect`, 로딩 콜백 props를 `createGame`으로 전달. |
| `src/game/createGame.ts` | `GameCallbacks`에 상태 조회·재접속·로딩 콜백 추가. |
| `src/game/constants.ts` | 대사 간격·배고픔 기준/쿨다운·표시 시간 상수 추가. |
| `src/game/objects/Pigeon.ts` | 말풍선 방향 보정을 위한 `isFacingLeft` 추가. |
| `src/game/scenes/GardenScene.ts` | Loader `progress`/`complete` 연결, 대사 우선순위·쿨다운·표시/이동/클램프/페이드, 수면 진입 시 졸음 대사, 종료 시 정리. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 35/35 통과
  - 스플래시 선표시, 0%→99%→100% 실제 로딩 반영, 완료 후에만 100%, 페이드 후 DOM 제거
  - 기존 Walk 시트 제자리걸음, 데스크톱 192px/모바일 144px, 모바일 가로 넘침 없음
  - 최초 실행 재접속 대사 없음, 새로고침 시 재접속 대사 1회, 중복 말풍선 없음
  - Idle 15~30초 스케줄, 졸음 진입 대사, 배고픔 대사와 회복 후 중단, 우선순위 치환, 위치 추적·캔버스 클램프
  - 포만감/기분/청결도 60초 후 각 -2, 깨우기·기존 조작 정상, 콘솔 오류 없음

### 참고

- 검증용 임시 디버그 훅은 제거 후 최종 lint/build를 다시 통과했다.
- 말풍선 텍스트가 아래로 밀려 보이는 문제를 텍스트 로컬 y를 `-height / 2`로 두어 수정했다(실측 텍스트 범위 -28.5~-7.5, 말풍선 -36~0).
- 스크린샷은 캡처했으나 이 환경에서는 이미지 열람이 불가능해 최종 외형은 사용자가 직접 확인해야 한다.

## 2026-11-30 — 11차 개발: 모바일 세로 게임 세계 전환

### 작업 범위

- 승인된 방식대로 640px 이하에서 CSS 비율만 바꾸지 않고 Phaser 세계 자체를 세로(540×720)로 전환한다.
- 세로 비율에 맞춰 그릇·비둘기·이동 범위·하늘/나무/꽃·말풍선과 주변 UI 크기를 조정한다.
- 데스크톱 가로 세계(960×540)와 기존 상호작용/대사/스플래시/상태값은 유지한다.

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | `GameLayout`/`getLayout` 추가, 가로·세로 좌표와 오브젝트 배치를 별도 레이아웃으로 분리. |
| `src/game/createGame.ts` | 레이아웃을 받아 Phaser 세계 크기를 생성하고 씬에 전달하도록 변경. |
| `src/components/GameCanvas.tsx` | `matchMedia('(max-width: 640px)')` 변경을 감지해 게임 인스턴스를 재생성. |
| `src/game/scenes/GardenScene.ts` | 모든 고정 좌표를 `this.layout.*`로 전환, 세로 배경 그리기, 세로용 말풍선 크기(22px/42px) 적용. |
| `src/App.css` | 모바일 게임 영역 `3 / 4`, 스플래시 180×60·20px, 버튼 최소 높이 60px·16px, 상태 라벨 13px 적용. |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 40/40 통과
  - 데스크톱 960×540/16:9, 모바일 540×720/3:4, 캔버스 백버퍼·컨테이너 비율·단일 캔버스·가로 넘침 없음
  - 가로/세로 그릇·스폰·이동 범위·나무/꽃 좌표, 비둘기 scale 1.5 유지
  - 모바일 스플래시 180×60·20px·기존 Walk 시트, 버튼 60px/16px, 타이틀 22px
  - 데스크톱/모바일 말풍선 텍스트 중앙 정렬과 각 세계 경계 내 클램프
  - 모바일 먹이 완료(포만감 회복·그릇 앞 이동), 졸음/깨우기, 터치 이동과 이동 범위 유지
  - 브레이크포인트 왕복 시 세계 재생성·상태값 유지·스플래시 중복 표시 없음, 콘솔 오류 없음

### 참고

- 검증용 임시 디버그 훅은 제거 후 최종 lint/build를 다시 통과했다.
- 스크린샷은 캡처했으나 이 환경에서는 이미지 열람이 불가능해 최종 외형은 사용자가 직접 확인해야 한다.
