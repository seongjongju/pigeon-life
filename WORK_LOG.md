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

## 2026-11-30 — 12차 개발: IndexedDB 상태값 저장 및 복원

### 작업 범위

- 포만감·기분·청결도 세 상태값을 IndexedDB에 저장하고 재접속 시 복원
- 저장 데이터에 버전과 마지막 저장 시간(`lastPlayedAt`) 포함
- 손상·형식 불일치 데이터는 기본값(80/72/90)으로 폴백
- 배경 저장, 오프라인 경과 시간 반영은 이번 범위에서 제외

### 생성한 파일

| 파일 | 역할 |
|---|---|
| `src/game/gameSave.ts` | IndexedDB 열기(`pigeon-life`/`game` 스토어), 저장·읽기, 값 범위/버전 검증 |

- 저장 구조: `{ version: 1, hunger, mood, cleanliness, lastPlayedAt }`
- `indexedDB` 미지원·열기/읽기/쓰기 실패 시 게임 진행을 막지 않고 조용히 무시
- 읽은 값은 유한한 숫자인지 확인 후 0~100으로 clamp

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/App.tsx` | 마운트 시 저장값 복원(복원 완료 전 덮어쓰기 방지용 `statsLoaded`), 상태 변경 시 400ms 디바운스 저장, `pagehide`/`visibilitychange(hidden)`에서 즉시 저장. 기존 `hungerRef`는 `statsRef`로 통합 |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 12/12 통과
  - 최초 실행 시 IndexedDB에 `version: 1`과 초기값 80/72/90 저장, `lastPlayedAt` 기록
  - IndexedDB에 42/55/66을 넣고 새로고침 → 상태창 42/55/66 복원
  - `version: 999` 손상 데이터 → 기본값 80/72/90으로 폴백, 이후 정상 형식으로 덮어씀
  - 포만감 40에서 먹이 주기 → 60으로 증가, IndexedDB에도 60 저장
  - 새로고침 후에도 포만감 60 유지
  - 콘솔/런타임 오류 없음

### 참고

- 상태값 저장만 구현했다. `lastPlayedAt`은 기록하지만 오프라인 경과 시간에 따른 감소 계산은 아직 적용하지 않았다.
- 배경(Garden/Indoor)과 비둘기 이름은 현재 게임에 없으므로 저장 대상에서 제외했다.
- 검증용 서버(5199)와 임시 테스트 스크립트는 검증 후 정리했다.

## 2026-11-30 — 13차 개발: 오프라인 경과 시간 감소 적용

### 작업 범위

- 재접속 시 `lastPlayedAt` 기준 경과 시간만큼 포만감·기분·청결도 감소
- 온라인과 동일한 60초당 -2 적용, 최대 24시간까지만 반영
- 음수 경과(미래 시각)는 0으로 처리, 감소 후 하한 0 유지

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/gameSave.ts` | 복원 데이터에 `lastPlayedAt`을 포함한 `StoredPigeonStats` 반환. `lastPlayedAt`도 유한한 숫자인지 검증 |
| `src/App.tsx` | `applyOfflineDecay` 추가. `Math.min(24시간, 경과)` → `Math.floor(경과 / 60초) * 2`를 세 상태값에서 차감하고 0 하한 적용. 복원 직후 400ms 디바운스 저장으로 `lastPlayedAt` 갱신 |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 9/9 통과
  - 30초 오프라인 → 감소 없음 (80/72/90)
  - 10분 오프라인 → 60초당 -2씩 10회, 60/52/70
  - 90분 오프라인 → 세 값 모두 0 (하한 유지)
  - 48시간 오프라인 → 24시간 상한 적용, 0/0/0
  - 미래 시각 저장값 → 감소 없음
  - 복원 후 `lastPlayedAt`이 현재 시각으로 갱신되어 연속 재접속 시 중복 감소 없음
  - 59분 오프라인 → 118 감소, 하한 0
  - 콘솔/런타임 오류 없음

### 참고

- 기존 dev 서버(5173)가 실행 중이어서 검증용 서버는 `--bypass-lock`으로 5199에 띄웠고, 검증 후 종료했다.
- 탭이 열린 채 PC가 절전/복귀하는 경우의 경과 시간은 아직 반영하지 않는다. 현재는 새로고침·재접속 시점에만 계산한다.

## 2026-11-30 — 14차 개발: Indoor 배경 및 배경 전환

### 작업 범위

- 승인에 따라 이미지 에셋 없이 Phaser Graphics로 Indoor 배경 제작
  - 벽지 줄무늬, 걸레받이, 나무 바닥, 창문과 햇빛, 러그, 액자, 화분
- 먹이 그릇·물그릇(욕조)은 기존처럼 코드로 별도 렌더링
- 설정(⚙) 패널에서 정원/실내 전환, 선택한 배경을 IndexedDB에 저장
- 배경별 레이아웃(가로/세로 × 정원/실내)로 그릇 좌표·기본 위치·이동 범위 분리
- 전환 시 상태값 유지, 배경별 기본 위치로 이동

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | `Environment`, `GardenLayout`/`IndoorLayout` 분리. 정원·실내 × 가로·세로 4개 레이아웃과 `getLayout(environment, isPortrait)` 추가 |
| `src/game/scenes/GardenScene.ts` | `drawBackground()`가 환경에 따라 `drawGarden`/`drawIndoor` 호출. `drawIndoor`, `drawPlant` 추가. 배경 전환으로 씬이 재생성돼도 재접속 대사는 페이지당 1회만 표시 |
| `src/game/gameSave.ts` | `SAVE_VERSION` 2, `environment` 저장·복원. 버전 1 데이터는 정원으로 마이그레이션, 알 수 없는 배경 값도 정원으로 처리 |
| `src/game/createGame.ts` | `environment` 인자를 받아 레이아웃과 배경색 선택 |
| `src/components/GameCanvas.tsx` | `environment` prop 추가, 변경 시 게임 인스턴스 재생성 |
| `src/App.tsx` | 배경 상태·설정 패널 추가, 배경 변경 시 즉시 저장. 상태 복원/저장에 배경 포함, 저장 복원 완료 후 캔버스 마운트 |
| `src/App.css` | 설정 모달, 배경 선택 버튼 스타일 추가 |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 29/29 통과
  - 기본 정원 가로 960×540, 설정 패널 선택 표시
  - 실내 전환 시 가로 960×540·wallHeight 320·정원 전용 필드 제거, 기본 위치 (480,380)
  - 전환 직후 IndexedDB에 `version: 2`, `environment: 'indoor'` 저장
  - 새로고침 후 실내 배경·상태값 복원, 설정 선택 표시 유지
  - 실내에서 먹이 주기 → 포만감 80→100, 그릇 앞 (196,468)으로 이동
  - 정원 복귀 시 기본 위치 (480,340), 상태값 유지
  - 모바일 390×844: 정원/실내 모두 540×720, 기본 위치 (270,360)/(270,470), 가로 스크롤 없음
  - 모바일 실내 전환 저장 후 새로고침 복원, 상태값 유지, 콘솔 오류 없음
- v1 저장 호환 4/4 통과: v1 데이터 → 정원·상태값 유지·v2로 재저장, 알 수 없는 배경 값 → 정원
- 스크린샷을 직접 열어 데스크톱/모바일 정원·실내, 설정 패널 외형 확인

### 참고

- 이미지 에셋, 새 라이브러리, Git 명령은 추가하지 않았다.
- 배경 전환은 씬을 다시 만드는 방식이라 진행 중인 먹이/목욕/쓰다듬기는 중단되고 보상은 지급되지 않는다.
- 배경은 전환 즉시 저장하고, 상태값은 기존 400ms 디바운스 저장을 유지했다.
- 기존 dev 서버(5173)가 실행 중이어서 검증용 서버는 5199에 `--bypass-lock`으로 띄웠고 종료했다.

## 2026-11-30 — 15차 개발: 그네(놀아주기) 및 웃는 얼굴 이펙트

### 작업 범위

- 승인된 방향대로 정원·실내 둘 다에 **바닥 스탠드형 그네** 배치
- 하단 버튼 4개 한 줄: 먹이 주기 / 쓰다듬기 / **놀아주기** / 목욕하기
- 놀아주기 시 그릇 앞까지 걸어간 뒤 그네 판으로 올라타고, Idle 스프라이트로 그네째 좌우 흔들기
- 쓰다듬기 하트와 같은 방식의 **노란 웃는 얼굴** 5개 생성 → 상승·좌우漂移·페이드아웃
- 놀아주기 완료 시 기분 +12(쓰다듬기와 동일), 100 상한 유지
- 배경별 그네 좌표를 레이아웃에 분리 저장. 새 스프라이트/이미지 에셋은 추가하지 않음

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/constants.ts` | `BaseLayout.swing` 추가. 정원 가로(340,470)/세로(270,665), 실내 가로(330,470)/세로(200,665) 좌표 지정. `SWING_PIVOT_HEIGHT=170`, `SWING_ROPE_LENGTH=60`, `SWING_DURATION=4000` 추가 |
| `src/game/objects/Pigeon.ts` | `playIdle()`을 public으로 변경해 그네 위에서도 Idle 재생 가능하도록 함 |
| `src/game/scenes/GardenScene.ts` | `createSwing()`로 기둥·가로바·줄·판 렌더링, `swingPivot()`/`swingApproach()` 계산. `play()` → 접근 → 도약 → 사인파 기반 ±10° 흔들기 → 하차 → 콜백 시퀀스 추가. 승차 중 비둘기 좌표·각도를 판에 동기화하고 depth를 1005로 고정해 자동 이동/가림 방지. `spawnSwingFaces()`/`createSwingFace()`/`clearSwingFaces()` 추가, 종료·행동 시작·씬 종료 시 정리 |
| `src/game/createGame.ts` | `GameApi.play`, `GameCallbacks.onPigeonPlayed` 추가 |
| `src/components/GameCanvas.tsx` | `onPigeonPlayed` prop 전달 |
| `src/App.tsx` | `handlePigeonPlayed`(기분 +12) 추가, 놀아주기 버튼 연결 |
| `src/App.css` | 모바일 버튼 4개 한 줄 유지를 위해 `white-space: nowrap`, 글자 크기 15px 조정 |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 **33/33 통과**
  - 버튼 4개가 데스크톱·모바일 모두 같은 줄에 배치되고 가로 스크롤 없음
  - 네 레이아웃(정원/실내 × 가로/세로)의 그네 좌표·피벗·판 위치 확인
  - 놀아주기: 접근 → 승차 → 판 각도 최대 약 ±10° → 4초 흔들기 → 하차 → 원위치/각도 0/이펙트 정리
  - 승차 중 비둘기 y가 판 위치(가로 326.6, 세로 521.6)로 유지되고 busy/자동 이동 차단 확인
  - 얼굴 5개 생성, 위로 상승, alpha 1→0 페이드, 완료 후 0개
  - 기분 72→84→96→100(상한), 다른 상태값과 저장는 기존 로직 유지
  - 실내·모바일에서도 동일 동작, 콘솔/런타임 오류 없음
- 스크린샷을 캡처했으나 이 세션에서는 이미지 열람이 지원되지 않아 PNG를 직접 디코딩해 픽셀 검사
  - 세 장 모두 `0xffd94a` 노란 얼굴 픽셀(59~118개)과 목재 프레임 색상이 렌더링된 것 확인
  - 검증용 디버그 훅(`window.__pigeonGame`)은 제거 후 최종 lint/build 재통과

### 참고

- 이미지 에셋, 새 라이브러리, Git 명령은 추가하지 않았다.
- 그네는 장식용 오브젝트로 클릭 대상이 아니며, 놀아주기는 하단 버튼으로만 실행한다.
- 배경 전환 중에는 씬이 재생성되어 진행 중인 그네 타기가 중단되고 기분 증가도 지급되지 않는다(기존 행동들과 동일).
- 검증용 서버(5199)와 임시 스크립트·스크린샷은 검증 후 정리했다.

## 2026-11-30 — 16차 개발: 음소거 자동 재생 BGM과 소리 설정

### 작업 범위

- 새 라이브러리/오디오 파일 없이 **Web Audio API 코드 합성 BGM** 추가
- 로드 시 **항상 음소거 상태로 BGM 자동 시작**, 첫 입력(pointerdown/touchstart/keydown)에서 AudioContext 재개
- 정원/실내 배경별로 서로 다른旋律·템포·파형의 BGM 사용
- 설정에 **음소거 해제 토글**, **BGM 볼륨 슬라이더**, **효과음 볼륨 슬라이더(비활성)** 추가
- 소리 설정은 `localStorage`에 저장하고 새로고침 시 복원. 이번 작업은 BGM만 구현하고 효과음은 연결하지 않음

### 생성한 파일

| 파일 | 역할 |
|---|---|
| `src/game/audio.ts` | `BgmPlayer`, `loadSoundSettings()`, `saveSoundSettings()`. Web Audio 스케줄러와 배경별 두 곡, 음소거·볼륨·배경 전환 처리 |

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/App.tsx` | `BgmPlayer` 마운트/정리, 배경 변경 시 `setEnvironment()`, 음소거/볼륨 핸들러와 설정 저장 연결. 설정 패널에 소리 섹션 추가 |
| `src/App.css` | 소리 섹션, 토글, 슬라이더, 비활성 효과음 항목, 포커스 스타일 추가 |

### 주요 구현 내용

- `pigeon-life-audio` 키에 `version: 1`, `{ muted, volume, sfxVolume }` 저장. 기본값은 음소거 `true`, BGM `0.6`, 효과음 `0.7`
- 마스터 게인은 생성 시 `0`으로 고정하고, 첫 입력 후에만 저장된 음소거/볼륨 값을 적용해 자동재생 정책과 충돌하지 않게 함
- 배경 전환 시 260ms 페이드아웃 후 곡 시작점을 초기화하고 다시 페이드인
- 노트는 `setTargetAtTime`으로 예약된 스케줄러(25ms lookahead, 0.12초 ahead)가 생성하고, 종료된 oscillator/envelope는 즉시 연결 해제
- 효과음 볼륨은 UI에 함께 표시하지만 실제 효과음이 없으므로 `disabled` 상태로 유지

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 **19/19 통과**
  - 로드 직후 AudioContext와 마스터 게인이 생성되고 게인 목표값은 아직 없음(음소거)
  - 첫 실제 입력에서 AudioContext가 `running`이 되고, 기본音乐소거 상태에서는 게인 목표 0 유지
  - 스케줄러가 oscillator를 생성하고 정원 전용 784Hz 음표 재생 확인
  - 음소거 해제 시 게인 목표 0.192(0.6 × 0.32), 저장값 `muted: false`
  - BGM 슬라이더 변경 시 게인 목표 0.0928(0.29 × 0.32), 저장값/UI 29% 일치
  - 효과음 슬라이더 `disabled: true`
  - 실내 전환 후 실내 전용 440Hz 음표가 새로 생성됨
  - 새로고침 후 저장값 복원, 단 로드 직후에는 다시 음소거로 시작
  - 새로고침 후 첫 입력에서 저장 볼륨 0.29 적용, UI 토글/슬라이더/비활성 상태 복원
  - 콘솔 오류 없음
- CDP 검증은 `Page.addScriptToEvaluateOnNewDocument`로 AudioContext/Gain/Oscillator를 감싸 진행했고, 프로젝트에 디버그 훅을 남기지 않았다.
- 검증용 서버(5199), 임시 프로필, 임시 스크립트는 검증 후 모두 정리했다.

### 참고

- 오디오 파일, 새 라이브러리, Git 명령, 서버/DB 추가는 없었다.
- 브라우저 자동재생 정책 때문에 저장된 음소거 해제 상태라도 새로고침 직후에는 소리가 나지 않고, 첫 입력 이후 적용된다.
- 효과음은 이번 범위에서 제외했으므로 슬라이더는 비활성 상태이며 저장값만 준비해 두었다.

## 2026-11-30 — 17차 개발: 효과음 및 BGM/효과음 분리 설정

### 작업 범위

- Web Audio 코드 합성으로 여섯 가지 효과음 추가 (새 라이브러리/오디오 파일 없음)
- 대사, 먹이, 목욕, 쓰다듬기, 그네, 잠에서 깰 때 콧물 방울 터짐에 각각 다른 소리 적용
- 기존 단일 음소거 토글을 `BGM 음소거 해제` / `효과음 음소거 해제` 두 개로 교체
- 효과음 볼륨 슬라이더를 활성화하고 BGM과 독립적으로 저장·복원
- BGM/효과음 모두 기본 음소거 유지, 효과는 시작되는 순간에 재생

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/audio.ts` | `BgmPlayer`를 `SoundPlayer`로 확장. 여섯 효과음 합성, `sfxGain` 분리, BGM/효과음 개별 음소거·볼륨 API, 설정 `version: 2` 저장 및 v1 마이그레이션 추가. 효과음 음소거 시 노드 생성을 건너뜀 |
| `src/App.tsx` | 분리 토글/슬라이더 핸들러와 `handlePlaySfx` 추가. `SoundPlayer` 생명주기와 `GameCanvas` 연결 |
| `src/App.css` | 소리 그룹 스타일 추가, 비활성 효과음 스타일 제거 |
| `src/game/createGame.ts` | `GameCallbacks.playSfx` 전달 |
| `src/components/GameCanvas.tsx` | `playSfx` prop 전달 |
| `src/game/scenes/GardenScene.ts` | 여섯 효과음의 재생 시점 연결 |

### 주요 구현 내용

- 설정 키는 `pigeon-life-audio`를 유지하고 스키마를 `version: 2`로 올림
  - 기본값: `bgmMuted: true`, `bgmVolume: 0.6`, `sfxMuted: true`, `sfxVolume: 0.7`
  - v1 데이터의 `muted`/`volume`은 BGM 설정으로 옮기고 효과음은 기본 음소거로 둠
- 게인 체인: `master → bgmGain → musicGain`, `master → sfxGain`
  - `MASTER_GAIN = 0.32`, `SFX_GAIN = 0.5`
  - 로드 시 마스터/BGM/효과음 게인 모두 0, 첫 입력 후 마스터만 1로 재개하고 저장된 채널 설정 적용
- 효과음 재생 지점
  - 대사: 말풍선 생성 시(`requestDialogue`) 520→620Hz 구구
  - 먹이: `playPeck` 직전 880Hz 톡톡 3회 + highpass 노이즈
  - 목욕: `splashWater` 직전 360Hz 물소리 + bandpass 노이즈 3회
  - 쓰다듬기: 하트 생성 직전 660→880Hz 부드러운 톤
  - 그네: 그네 승차 이펙트 시작 시 560→700→880Hz 밝은 울음
  - 콧물 방울: `popBubble` 직후 900Hz + highpass 노이즈 짧은 pop
- 효과음은 음소거 상태면 오디오 노드를 만들지 않고, 해제 상태에서도 슬라이더 볼륨과 별도 게인을 통해서만 출력됨

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 **22/22 통과**
  - AudioContext/게인 체인 생성과 로드 직후 3채널 음소거, 첫 입력 후 마스터만 재개 확인
  - 두 토글 모두 기본 음소거, BGM만/효과음만 개별 해제 시 게인 목표값(0.192, 0.35) 확인
  - `version: 2` 저장, 두 슬라이더 독립 반영, 효과음 슬라이더 활성화 확인
  - 여섯 효과음별 주파수·노이즈 필터·노드 수를 실제 오디오 그래프에서 확인
  - 효과음 음소거 시 게인 0 및 효과음 노드 미생성, BGM 게인 유지 확인
  - 새로고침 후 저장값 복원, 로드 시 재음소거, 첫 입력 후 저장 채널만 재개, UI 반영 확인
  - 콘솔/런타임 오류 없음
- 검증용 디버그 훅(`window.__pigeonScene`)은 제거 후 최종 lint/build 재통과
- 검증용 서버(5199), 임시 프로필, 임시 CDP 스크립트는 검증 후 모두 정리

### 참고

- 오디오 파일, 새 라이브러리, Git 명령, 서버/DB 추가는 없었다.
- 브라우저 자동재생 정책 때문에 저장된 음소거 해제 상태라도 새로고침 직후에는 소리가 나지 않고, 첫 입력 이후 적용된다.
- BGM 슬라이더와 효과음 슬라이더는 서로 독립이며 한쪽을 음소거해도 다른 쪽 설정은 유지된다.

## 2026-11-30 — 18차 개발: 첫 이름 설정, 설명서, 이름 표시와 변경 확인

### 작업 범위

- IndexedDB 저장에 `name` 필드 추가(저장 버전 3) 및 기존 버전 1·2 데이터 마이그레이션
- 저장 기록이 없거나 `lastPlayedAt`이 0이면 첫 플레이로 보고 이름 입력 모달 표시
- 이름 입력 완료 직후 설명서 모달을 한 번 자동 표시, 이후에는 설정에서 다시 열기
- 이름 규칙은 공백 불가·1~12자, 기존 저장의 기본 이름은 `비둘기`
- 설정에서 이름 변경 가능, 변경 버튼 누르면 커스텀 확인 모달(`정말 변경하시겠습니까?`) 표시 후 확인 시에만 반영
- 게임 화면 좌측 상단에 `이름 : OOO` 고정 표시(비둘기 이동과 무관)
- 쿠키/캐시 삭제 주의문구를 앱 최하단, 설정 모달 하단, 설명서 모달 하단에 강조 표시

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/gameSave.ts` | `SAVE_VERSION` 3, 이름 저장/정규화, 버전 1·2 마이그레이션, 저장 API에 이름 포함 |
| `src/game/createGame.ts` | `GameApi.setName`, `GameCallbacks.getName` 추가 |
| `src/components/GameCanvas.tsx` | `getName` 전달로 씬 재생성 없이 현재 이름을 읽도록 연결 |
| `src/game/scenes/GardenScene.ts` | 좌측 상단 이름표 생성·갱신, `setName()` API 연결 |
| `src/App.tsx` | 이름/설명서/확인 모달 상태, 첫 플레이 감지, 이름 변경 흐름, 공통 주의문구와 모달 컴포넌트 추가 |
| `src/App.css` | 모달·이름 입력·주의문구·앱 푸터 스타일과 모바일 대응 추가 |

### 주요 구현 내용

- 첫 플레이 판정은 `loadGameSave()` 결과가 `null`이거나 `lastPlayedAt === 0`인 경우
- 이름 입력 전에는 자동 저장을 막아 새로고침해도 첫 플레이 흐름이 유지되도록 함
- 이름 제출 시 즉시 IndexedDB에 저장하고 씬의 이름표도 갱신한 뒤 설명서를 자동 표시
- 설정의 이름 변경은 입력만으로 반영하지 않고, 확인 모달에서 `변경`을 눌렀을 때만 상태·저장·이름표를 함께 갱신
- 설명서에는 상태 상승 규칙(먹이→포만감, 쓰다듬기·놀아주기→기분, 목욕→청결도), 웹 접근성/자동 재생 정책으로 첫 입력 후 음소거 해제, 60초당 감소, 오프라인 24시간 제한, 상태 0에서도 죽거나 아프지 않음을 포함
- 주의문구는 정확히 `이 앱을 접속한 브라우저의 쿠키 또는 캐시를 삭제할 경우 기록이 지워집니다.`를 세 곳에 표시

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 **31/31 통과**
  - 첫 실행 시 저장 레코드 없음, 이름 입력 모달과 좌측 상단 기본 이름표 표시 확인
  - 빈 이름 제출 시 오류 유지, 유효한 이름 제출 후 `version: 3` 저장 및 설명서 자동 표시 확인
  - 설명서 필수 안내 문구와 하단 주의문구 확인
  - 설정에서 현재 이름·설명서 버튼·분리 음소거 토글·주의문구 확인
  - 설정 위에서 설명서 재열기 및 닫기 후 설정 유지 확인
  - 이름 작성만으로는 변경되지 않고, 확인 모달 취소 시에도 유지되는 것 확인
  - 확인 후 이름 상태·IndexedDB·이름표·설정 입력이 함께 갱신되는 것 확인
  - 비둘기를 이동시켜도 이름표 좌표(14, 14)가 유지되는 고정 표시 확인
  - 새로고침 후 이름/설명서 모달 없이 이름표·저장값·주의문구가 복원되는 것 확인
  - 콘솔/런타임 오류 없음
- 검증용 디버그 훅(`window.__pigeonScene`)은 제거 후 최종 lint/build 재통과
- 검증용 서버(5199), 임시 프로필, 임시 CDP 스크립트는 검증 후 모두 정리

### 참고

- 새 라이브러리, Git 명령, 서버/DB 추가는 없었다.
- 이름표는 요청에 따라 비둘기를 따라다니지 않고 게임 화면 좌측 상단에 고정된다.
- 기존 v1·v2 저장 데이터는 상태값과 배경을 유지하고 기본 이름 `비둘기`로 이어진다.

## 2026-11-30 — 19차 개발: 홈화면 추가 안내와 앱 아이콘/파비콘

### 작업 범위

- 설명서에 모바일 브라우저 공유 메뉴의 `홈화면에 추가` 안내 한 줄 추가
- 게임 속 16비트 픽셀 비둘기(첫 Idle 프레임)를 그대로 사용한 앱 아이콘 제작
- 아이콘 배경은 크림색(`#fff8e8`)으로 통일
- iOS 홈화면용 `apple-touch-icon`, Android/PWA용 192·512 아이콘, PC 탭용 SVG/PNG 파비콘 추가
- `manifest.webmanifest`와 모바일 웹 앱 메타 태그 추가

### 생성·수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `public/favicon.svg` | 기존 Vite 보라색 아이콘을 크림 배경 + 게임 속 픽셀 비둘기 250개 사각형으로 교체 |
| `public/favicon.png` | PC 탭용 32×32 PNG 파비콘 추가 |
| `public/apple-touch-icon.png` | iOS 홈화면용 180×180 PNG 아이콘 추가 |
| `public/icon-192.png` / `public/icon-512.png` | Android/PWA용 192×192, 512×512 PNG 아이콘 추가 |
| `public/manifest.webmanifest` | 앱 이름, `standalone` 표시, 아이콘 목록, 테마/배경색 추가 |
| `index.html` | SVG/PNG 파비콘, apple touch icon, manifest, 테마·홈화면 메타 태그 연결 |
| `src/App.tsx` | 설명서에 `홈화면 추가` 안내 항목 추가 |
| `WORK_LOG.md` | 19차 개발 기록 추가 |

### 주요 구현 내용

- `pigeon-idle.svg`의 첫 프레임에서 실제 비둘기 픽셀 250개를 추출해 `favicon.svg`에 그대로 복사
- `viewBox="0 0 64 64"` 전체에 크림색 배경을 깔고, 기존 프레임 좌표를 유지해 비둘기 크기·비율이 게임과 동일
- SVG를 기준으로 32, 180, 192, 512픽셀 PNG를 렌더링해 모든 플랫폼에서 같은 모양 사용
- `apple-mobile-web-app-capable=yes`, `apple-mobile-web-app-title=Pigeon Life`, `mobile-web-app-capable=yes`, `theme-color=#eaf3df` 추가
- manifest는 `display: standalone`으로 설정해 홈화면 추가 시 브라우저 UI 없이 앱처럼 열림

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측 **14/14 통과**
  - PNG 4종(32/180/192/512) 파일 존재 및 정확한 픽셀 크기 확인
  - `favicon.svg`에 크림 배경과 250개 비둘기 픽셀(배경 포함 251개 rect) 존재 확인
  - manifest의 이름·display·192/512 아이콘 항목 확인
  - PC 탭용 SVG/PNG 링크, iOS apple touch icon/홈화면 메타, Android manifest/테마 메타 확인
  - 첫 실행 이름 입력 후 자동 설명서에 홈화면 추가 안내 표시 확인
  - 설명서 기존 내용(상태 상승, 소리 접근성, 24시간 제한, 주의문구) 유지 확인
  - 설정에서 설명서 재열기에도 홈화면 안내 표시 확인
  - 콘솔/런타임 오류 없음
- 검증용 서버(5199), 임시 프로필, 임시 스크립트는 검증 후 모두 정리

### 참고

- 새 라이브러리, Git 명령, 서버/DB 추가는 없었다.
- 아이콘 생성은 프로젝트에 설치된 도구가 아닌 임시 Headless Chrome 렌더링만 사용했고, 임시 파일은 정리했다.
- 투명 배경 요청 이후 크림색 배경으로 변경해 최종 반영했다.

## 2026-11-30 — 20차 개발: README 작성과 전체 메타태그 보강

### 작업 범위

- Vite 템플릿 README를 Pigeon Life 프로젝트 문서로 교체
- 향후 도메인 연결을 고려해 SEO·Open Graph·Twitter Card·모바일/PWA 메타태그 전체 추가
- 도메인 미정 상태이므로 URL은 `https://pigeon-life.example.com/` placeholder로 설정

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `README.md` | 프로젝트 개요, 실행/조작, 상태·저장·소리·아이콘·구조·주의사항 문서화 |
| `index.html` | canonical/hreflang, 설명·키워드·robots, 색상/형식 감지, 모바일 웹 앱, Open Graph, Twitter Card 메타 추가 |

### 주요 구현 내용

- `README.md`에 19차까지의 구현 내용과 검증 결과를 반영
- `index.html`에 placeholder 도메인 주석을 넣고, 도메인 확정 후 한 번에 교체하도록 안내
- OG/Twitter 이미지는 기존 `icon-512.png`(크림 배경 픽셀 비둘기)를 절대 URL로 참조
- `theme-color`는 기본 연두색과 다크 모드용 짙은 색상을 media 조건으로 함께 지정

### 확인한 항목

- `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- `index.html` 필수 메타 토큰 16/16 존재 확인
- placeholder 도메인 문자열 8곳 사용 확인
- `README.md`에서 placeholder 교체 방법 안내 확인

### 참고

- 새 라이브러리, Git 명령, 서버/DB 추가는 없었다.
- 실제 도메인 배포나 외부 공유 서비스 크롤링은 아직 확인하지 않았다.

## 2026-11-30 — 21차 개발: 전용 OG 이미지 추가

### 작업 범위

- 공유 카드용 1200×630 OG 이미지 제작
- 기존 아이콘(`icon-512.png`) 대신 전용 이미지를 OG/Twitter 카드에 연결
- Twitter 카드를 `summary_large_image`로 변경

### 생성·수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `public/og-image.svg` | 크림 배경 + 픽셀 비둘기 + 제목/설명+키워드 문구 원본 추가 |
| `public/og-image.png` | 1200×630 공유 이미지 렌더링 결과 추가 |
| `index.html` | `og:image`, `og:image:secure_url`, 크기/alt, `twitter:card`, `twitter:image`를 전용 이미지로 교체 |
| `README.md` | OG 이미지 파일과 공유 이미지 설명 추가 |
| `WORK_LOG.md` | 21차 개발 기록 추가 |

### 주요 구현 내용

- 게임 Idle 첫 프레임의 비둘기 픽셀 250개를 5배 확대해 이미지 왼쪽에 배치
- `#fff8e8` 크림 배경, `#eaf3df` 연두 패널, `#5a9e3a` 강조 띠 사용
- 오른쪽에 `Pigeon Life`, `비둘기와 함께하는 작은 다마고치`, `2D PIXEL TAMAGOTCHI`, 상호작용 항목 표기
- OG 이미지 URL도 도메인 placeholder(`https://pigeon-life.example.com/og-image.png`)를 사용

### 확인한 항목

- `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- `og-image.png` 1200×630, 45,781bytes 확인
- `og-image.svg`에 배경·패널·비둘기 포함 254개 rect 확인
- OG/Twitter 메타 토큰 5/5 확인

### 참고

- 새 라이브러리, Git 명령, 서버/DB 추가는 없었다.
- 이미지 렌더링은 임시 Headless Chrome만 사용했고, 임시 스크립트·프로필은 정리했다.
- 실제 카드 미리보기는 도메인 연결 후 확인해야 한다.

## 2026-11-30 — 22차 개발: 웹 푸시 알림과 VAPID 서버

### 작업 범위

- 사용자 승인 후 서버 푸시 범위로 알림 기능 구현
- 설정에서 알림 켜기/끄기, 권한 요청, 푸시 구독/해제
- 포만감·기분·청결도가 60 이하로 떨어질 때 상태별 알림 1회 전송
- 60 초과로 회복되면 다시 알림을 보낼 수 있게 초기화
- 설명서에 브라우저 알림 미허용 시 수신 불가 안내 추가
- 로컬 JSON 기반 VAPID 키/구독/알림 상태 저장

### 승인 받은 결정

- 권한 요청은 설정의 `알림 켜기` 버튼에서만 수행
- 발송 규칙은 임계값 경계에서 1회, 회복 시 초기화
- 알림 표시는 서비스 워커 `showNotification` 사용
- 제목 `Pigeon Life`, 아이콘 `/icon-192.png`, 알림 클릭 시 앱 탭 이동
- 서버 푸시 허용, `web-push` 라이브러리 추가, 로컬 JSON 저장
- 서버는 24시간 운영 목표, VAPID subject는 예시 주소 사용
- 클라이언트가 상태 변경 시 서버로 상태 전송

### 생성·수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `server/index.js` | VAPID 키 생성, 구독/상태 API, 10초 간격 상태 검사, 푸시 전송 서버 추가 |
| `public/sw.js` | `push` 이벤트에서 알림 표시, `notificationclick`에서 앱 포커스/열기 |
| `src/game/pushNotifications.ts` | 권한 요청, 서비스 워커 등록, 푸시 구독, 상태 동기화, 구독 해제 |
| `src/App.tsx` | 알림 상태/버튼/안내 문구, 상태 변경 시 서버 동기화, 설명서 항목 추가 |
| `src/App.css` | 설정 알림 안내 문구 스타일 추가 |
| `vite.config.ts` | dev/preview의 `/api`를 `http://localhost:8787`로 프록시 |
| `package.json` | `web-push` 의존성과 `push-server` 스크립트 추가 |
| `.gitignore` | `server/data/` 제외 추가 |
| `README.md` | 알림 동작, 서버 실행, 환경/저장 구조, 주의사항 반영 |
| `WORK_LOG.md` | 22차 개발 기록 추가 |

### 주요 구현 내용

- 서버는 첫 실행 시 VAPID 키를 생성해 `server/data/push-state.json`에 저장하고, 공개키는 `/api/vapid-public-key`로 제공
- `/api/subscribe`로 구독을 등록하고 클라이언트 ID를 발급, `/api/state`로 상태값 갱신, `DELETE /api/subscribe`로 구독 해제
- 서버는 게임과 같은 규칙으로 60초당 2씩 감소시키고 오프라인 감소는 24시간으로 제한
- 60 이하 경계에서 `주인님 배고파요~`, `주인님 보고싶어요~`, `목욕 준비중...` 전송
- 전송 실패 시 404/410이면 만료된 구독을 삭제하고, 그 외 오류는 60초 후 재시도
- 푸시 알림 문구는 서버에, 표시/클릭 처리는 서비스 워커에 분리
- 브라우저 알림 미허용 안내를 설명서와 설정 버튼 아래에 표시

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- 푸시 서버 API 실측 통과
  - `/api/health` 200, `/api/vapid-public-key` 공개키 87자
  - `/api/subscribe` 200, `/api/state` 200, `DELETE /api/subscribe` 200
  - 로컬 JSON에 VAPID 공개/개인키와 subject 저장, 구독 제거 후 클라이언트 0명 확인
- Headless Chrome + CDP 실측 **13/13 통과**
  - 서비스 워커 `push`/`notificationclick` 핸들러와 서버 알림 문구 확인
  - 설명서 알림 거부 안내와 기존 안내 유지 확인
  - 설정에 알림 섹션과 기본 문구 표시 확인
  - 권한 허용 후 `알림 켜기` → `알림 끄기` 전환 확인
  - 푸시 클라이언트 ID 저장, 서비스 워커 스코프 확인
  - 푸시 서버 구독 1명 등록과 저장된 상태값(80/72/90) 확인
  - `알림 끄기` 후 서버 구독 0명 확인
  - 콘솔/런타임 오류 없음
- 검증용 서버(8788/8787), Preview(5199), Chrome 프로필, 임시 스크립트는 모두 정리
- 실제 24시간 호스팅 배포와 외부 푸시 서비스 송수신은 아직 확인하지 않았다.

### 참고

- 새 라이브러리는 승인 받은 `web-push` 1개뿐이다.
- 서버 추가와 VAPID subject 예시 주소 사용은 사용자 승인을 받았다.
- Git 명령, 외부 DB, 실제 배포는 하지 않았다.

## 2026-11-30 — 23차 개발: Pages 도메인 반영과 푸시 보안 기본 보강

### 작업 범위

- `https://pigeon-life.pages.dev/`를 사이트 주소로 확정하고 메타태그 placeholder 교체
- Cloudflare Pages는 정적 호스팅이므로 푸시 서버는 별도 Node 호스팅으로 분리하는 구조로 정리
- 클라이언트가 `VITE_PUSH_API_BASE`로 푸시 API 주소를 설정할 수 있도록 변경
- 푸시 서버 CORS를 허용 출처 목록으로 제한
- VAPID 공개/개인키를 환경변수로 주입할 수 있도록 변경
- 환경변수 예시와 Git 제외 규칙 추가

### 승인 받은 결정

- 배포 구조는 `Pages + 별도 Node 서버`
- 메타태그 도메인을 `https://pigeon-life.pages.dev/`로 교체
- 보안 보강은 기본 범위(API 주소 설정, CORS 제한, VAPID 키 환경변수화)까지 진행

### 생성·수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `index.html` | canonical/hreflang/OG/Twitter URL 7곳을 pages.dev로 교체 |
| `src/game/pushNotifications.ts` | `VITE_PUSH_API_BASE` 기반 API URL 생성 적용 |
| `server/index.js` | `PUSH_ALLOWED_ORIGINS` CORS 제한, `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` 환경변수 지원 |
| `.env.example` | 클라이언트/서버 환경변수 예시 추가 |
| `.gitignore` | `.env`, `.env.*`, `server/data/` 제외 규칙 정리 |
| `README.md` | Pages + 별도 서버 배포 구조, 환경변수, 보안 주의사항 반영 |
| `WORK_LOG.md` | 23차 개발 기록 추가 |

### 주요 구현 내용

- `VITE_PUSH_API_BASE` 기본값은 `/api`로 유지해 로컬 dev/preview 프록시는 그대로 동작
- 운영 빌드 시 `VITE_PUSH_API_BASE=https://<푸시 서버>/api`를 주입하면 Pages에서 별도 서버를 호출
- CORS 기본 허용 출처는 `https://pigeon-life.pages.dev`, localhost dev/preview 주소
- 허용되지 않은 `Origin`은 403으로 거부하고 CORS 헤더를 보내지 않음
- VAPID 키 환경변수가 있으면 서버가 해당 키를 사용하고, JSON 파일에 개인키를 저장하지 않음
- VAPID 키 환경변수가 없으면 기존처럼 첫 실행 때 생성해 로컬 JSON에 저장

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- 보안 설정 실측 **5/5 통과**
  - 환경변수 VAPID 공개키를 `/api/vapid-public-key`가 그대로 반환
  - 허용 출처는 CORS 헤더 반환, 미허용 출처는 403
  - 허용 출처 preflight 204
  - VAPID 개인키가 로컬 JSON에 저장되지 않음
- Headless Chrome + CDP 실측 **8/8 통과**
  - 메타 도메인이 pages.dev로 교체되고 example.com이 없음
  - 설명서 알림 안내 유지
  - 알림 켜기/끄기 동작
  - 푸시 클라이언트 ID 저장
  - 서비스 워커 등록
  - 푸시 서버 구독 등록/제거
  - 콘솔/런타임 오류 없음
- 검증용 서버, Preview, Chrome 프로필, 임시 스크립트는 모두 정리

### 참고

- 개인정보(이름/이메일/연락처)는 푸시 서버에 저장하지 않는다.
- 푸시 구독 정보와 VAPID 개인키는 민감 값이므로 운영 환경에서는 시크릿과 CORS 제한이 필요하다.
- 실제 Pages 배포와 별도 푸시 서버 24시간 운영, 외부 푸시 수신은 아직 확인하지 않았다.
- Git 명령과 외부 DB는 사용하지 않았다.

## 2026-12-01 — 24차 개발: Cloudflare Workers 포팅

### 작업 범위

- 운영 푸시 API를 Node 서버에서 Cloudflare Worker로 포팅
- 로컬 개발용 Node 서버는 유지하고, 운영은 Worker + Workers KV + Cron으로 분리
- `web-push`가 Worker에서 동작하지 않는 문제를 Web Crypto 직접 구현으로 해결
- 배포 설정, 시크릿 절차, 문서 반영

### 승인 받은 결정

- 저장소는 Workers KV + Cron (최소 1분 간격)
- `wrangler`는 devDependency로 추가
- VAPID 키는 환경변수/시크릿 필수, Worker가 생성하지 않음
- 기존 `server/index.js`는 로컬용으로 유지

### 생성·수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `worker/index.js` | Worker API 5개 엔드포인트, VAPID JWT 서명, `aes128gcm` 암호화, KV 저장, Cron 검사 추가 |
| `wrangler.toml` | Worker/KV 바인딩, `*/1 * * * *` Cron Trigger 설정 추가 |
| `package.json` | `wrangler` devDependency와 `worker:dev`/`worker:deploy`/`worker:tail` 스크립트 추가 |
| `.env.example` | Worker 시크릿과 운영 `VITE_PUSH_API_BASE` 예시 추가 |
| `README.md` | Cloudflare Worker 배포 절차, KV/시크릿, 1분 Cron 안내 반영 |
| `WORK_LOG.md` | 24차 개발 기록 추가 |

### 주요 구현 내용

- 엔드포인트는 `/api/health`, `/api/vapid-public-key`, `/api/subscribe`, `/api/state`, `DELETE /api/subscribe`로 Node 서버와 동일
- CORS 허용 출처, 64KB 본문 제한, 상태 0~100 검증, 24시간 오프라인 감소 제한도 동일
- `web-push`/`http_ece` 대신 Web Crypto로 ECDH P-256, HKDF-SHA256, AES-128-GCM, ES256 JWT 서명 구현
- VAPID JWT는 DER 인코딩된 서명을 사용하고, audience는 구독 endpoint의 origin
- 알림 제목·문구·아이콘·태그·클릭 URL은 Node 서버와 완전히 동일하게 유지
- Workers KV에 `client:<id>` 형태로 저장하고, Cron이 전체 구독을 순회하며 60 이하 경계에서 1회 전송
- 404/410 응답은 만료 구독으로 보고 KV에서 삭제, 그 외 실패는 60초 후 재시도
- VAPID 시크릿이 없으면 공개키 요청은 500, Cron은 아무 작업도 하지 않음

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- `npx wrangler deploy --dry-run` 통과, KV 바인딩과 Worker 번들 16.98KiB 확인
- Worker 로컬 실측 **20/20 통과**
  - `aes128gcm` 암호화 결과를 `http_ece`로 복호화해 원문 일치 확인
  - VAPID Authorization 형식, audience/sub/exp 클레임, ES256 서명 검증
  - health/vapid-public-key/subscribe/state/DELETE 흐름
  - 임계값 도달 시 1회 전송, 중복 알림 없음, 회복 후 재알림
  - 1분 Cron이 오래된 상태를 감소시켜 알림 전송
  - 허용되지 않은 Origin 거부
- `npm run worker:dev` 로컬 에뮬레이션 `/api/health` 200, `{"ok":true,"clients":0}` 확인
- 실제 Cloudflare 배포, KV ID/시크릿 설정, 외부 푸시 서비스 송수신은 아직 확인하지 않았다.

### 참고

- 새 런타임 의존성은 추가하지 않았고, `wrangler`만 devDependency로 설치했다.
- `wrangler.toml`의 KV ID는 자리표시자이므로 배포 전 실제 ID로 교체해야 한다.
- `compatibility_date`는 설치된 wrangler가 미래 날짜를 거부해 `2026-11-01`로 설정했다.
- Git 명령, 실제 배포, 외부 DB는 사용하지 않았다.

## 2026-12-01 — 25차 개발: 첫 진입 스플래시 멈춤 안전장치

### 작업 범위

- 첫 진입 시 진행바가 0%에서 멈추고 메인으로 넘어가지 않는 문제 수정
- 저장 로드 대기와 스플래시 종료에 시간 제한 추가

### 승인 받은 결정

- 저장 로드 타임아웃과 스플래시 페일세이프를 둘 다 추가

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/game/gameSave.ts` | `loadGameSave()`가 2초 안에 끝나지 않으면 저장 데이터가 없는 것으로 처리 |
| `src/App.tsx` | 스플래시가 8초 뒤에는 상태와 무관하게 닫히도록 안전장치 추가 |
| `WORK_LOG.md` | 25차 개발 기록 추가 |

### 확인한 항목

- `npm run lint`, `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- Headless Chrome + CDP 실측
  - 정상 첫 진입: 0% → 100% → 이름 입력 모달 전환 확인
  - IndexedDB 응답 없음 강제 재현: 0%로 멈췄다가 2초 후 게임 마운트, 4초 안에 이름 입력 모달 진입 확인
  - 콘솔 예외 없음

## 2026-12-01 — 26차 개발: 모바일 설정 모달 스크롤과 iOS 소리 재생 수정

### 작업 범위

- 모바일에서 설정 모달의 위아래가 잘리는 문제 수정
- iOS Safari에서 BGM/효과음이 나지 않는 문제 수정

### 확인한 원인

- `.settings-panel`에는 `.modal-panel`과 달리 `max-height`/`overflow-y`가 없어 화면보다 긴 패널이 잘림
- iOS는 Web Audio를 벨소리 채널로 라우팅하고, 첫 제스처에서 오디오 세션/컨텍스트 잠금 해제가 필요함

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/App.css` | 설정 패널에 `max-height: calc(100svh - 32px)`, `overflow-y: auto`, 관성 스크롤 추가 |
| `src/game/audio.ts` | 첫 제스처에서 `navigator.audioSession.type = 'playback'` 설정, 무음 버퍼 재생, 잠금 해제 재시도 및 이벤트 확대 |
| `WORK_LOG.md` | 26차 개발 기록 추가 |

### 확인한 항목

- `npm run lint`, `npm run build` 통과
- Headless Chrome + CDP 모바일 에뮬레이션(390×844) 실측
  - 설정 패널 상단 16px, 하단 828px로 화면(844px) 안에 완전히 들어옴
  - `clientHeight` 806, `scrollHeight` 854, `overflow-y: auto`로 스크롤 가능 확인
  - 터치 제스처에서 `audioSession.type = 'playback'` 설정 확인
- 실제 iOS 기기에서의 음소거 스위치 동작은 별도 확인이 필요하다.

## 2026-12-01 — 27차 개발: 푸시/KV/서버 제거와 백그라운드 소리 일시중단

### 작업 범위

- 웹 푸시 알림, KV/Worker/Node 푸시 서버, 관련 설정·의존성·문서 제거
- 앱이 백그라운드/숨김 상태가 되면 BGM·효과음을 일시중단하고, 복귀 시 기존 설정 복원

### 삭제한 파일

| 파일 | 이유 |
|---|---|
| `server/index.js` | 로컬 Node 푸시 서버 제거 |
| `worker/index.js` | Cloudflare Worker 푸시 API 제거 |
| `wrangler.toml` | Worker/KV/Cron 설정 제거 |
| `src/game/pushNotifications.ts` | 푸시 권한·구독·상태 동기화 제거 |
| `public/sw.js` | push/notificationclick 전용 서비스 워커 제거 |
| `.env.example`, `.env.production` | 푸시 API/VAPID 환경변수 제거 |

### 수정한 파일

| 파일 | 변경 내용 |
|---|---|
| `src/App.tsx` | 알림 상태/토글/설정 섹션/설명서 알림 항목 제거, push 상태 동기화 제거, 기존 등록 서비스 워커 unregister 정리 추가 |
| `src/game/audio.ts` | `visibilitychange` 처리 추가. hidden 시 `AudioContext.suspend()`, visible+unlocked 시 `resume()` 후 `nextNoteTime` 재설정 및 gain 복원. unlock 재시도 허용 |
| `package.json` | `web-push`, `wrangler`, push/worker 스크립트 제거 |
| `vite.config.ts` | `/api` 프록시 제거 |
| `.gitignore` | `.env*`, `server/data/`, `.wrangler/` 규칙 정리 |
| `README.md` | 푸시/Worker/KV/서버 문서 제거, 서버 없는 로컬 저장 구조로 정리, 백그라운드 소리 일시중단 설명 추가 |

### 확인한 항목

- `npm install` 후 `npm ls web-push wrangler` 결과 비어 있음
- 소스에서 push/worker/VAPID 관련 참조 제거 확인 (`WORK_LOG.md`, `package-lock.json`, `node_modules` 제외)
- `npm run lint` 통과
- `npm run build` 통과 (기존 Phaser 번들 크기 경고만 존재)
- 실제 모바일 기기 백그라운드 전환/iOS 오디오 복귀는 이 환경에서 실기기 확인하지 못했다.

### 참고

- PWA manifest/아이콘/메타태그는 유지했다.
- 기존 사용자 브라우저에 남아 있을 수 있는 push 서비스 워커는 앱 로드 시 unregister 시도한다.
