# RED FRONT — 탱크 전선 🛡️

**갤러그(Galaga) 형식의 2D 탱크 슈팅 게임.** Command & Conquer: **Red Alert**의
비주얼(황동 금속 콘솔, 소비에트 레드, 리벳 장갑판, 레이더, 군용 스텐실 타이포)을 참조해
HTML5 Canvas + 바닐라 JavaScript로 제작했습니다. 외부 이미지 에셋 없이 모든 스프라이트를
캔버스로 **절차적으로** 그려 완전히 오프라인으로 동작합니다.

![gameplay](shots/play.png)

## 플레이 방법

브라우저에서 `index.html`을 열면 됩니다. (로컬 서버 불필요 — `file://`로도 동작)

| 키 | 동작 |
|----|------|
| `← →` / `A D` | 좌우 이동 |
| `↑ ↓` / `W S` | 전·후진 |
| `SPACE` | 발사 |
| `P` / `ESC` | 일시정지 |
| `ENTER` | 시작 / 재시작 |

## 게임 특징

- **갤러그식 편대 전투** — 소비에트 기갑 편대가 진형을 이루며 진입하고, 개별 탱크가
  대열을 이탈해 곡선 강하 공격(dive)을 감행합니다.
- **3종 적 탱크** — 일반(grunt) · 중전차(heavy, HP↑) · 엘리트(elite, 보라색 트윈 배럴).
- **보스전** — 4웨이브마다 트윈 캐논 중전차 사단장이 등장 (확산 + 조준 탄막, HP 게이지).
- **보급 상자(Supply Crates)** — Red Alert의 크레이트 시스템 오마주. 적 격파 시 확률 드롭.

### 아이템 (보급 상자)

| 아이템 | 효과 | RA 레퍼런스 |
|--------|------|-------------|
| 🟡 RAPID | 연사 속도 증가 | — |
| 🔵 SPREAD | 5갈래 확산탄 | — |
| 🟢 IRON CURTAIN | 일시 무적 실드 | **철의 장막** |
| 🟩 REPAIR | 장갑(목숨) +1 | 수리소 |
| 🟨 ORE | 점수/크레딧 보너스 | **광물(Ore)** |
| 🔴 NUKE | 화면 전체 적 섬멸 | **전술 핵** |
| 🟣 SPEED | 이동속도 오버드라이브 | — |

## 프로젝트 구조

```
index.html          콘솔 레이아웃(플레이필드 + RA 사이드바 + 레이더)
css/
  style.css         Red Alert 금속 콘솔 테마
  fonts.css         Orbitron/Rajdhani (자체 호스팅, 오프라인)
js/
  config.js         튜닝 상수 + 팔레트
  utils.js          수학/시드 RNG/캔버스 헬퍼
  sprites.js        절차적 탱크·상자·아이콘 스프라이트
  world.js          전장 배경(지형, 그리드, 광물, 스캔라인)
  input.js          키보드 입력
  entities.js       플레이어/적/보스/탄/상자/파티클
  game.js           상태머신·웨이브·충돌·HUD·레이더·스크린샷 씬
  main.js           부트스트랩
tools/
  screenshot.js     씬별 결정적 스크린샷(비주얼 검사용)
  smoketest.js      헤드리스 플레이 가능성 테스트
shots/              생성된 스크린샷
```

## 개발 도구

```bash
# 비주얼 검사용 스크린샷 생성 (title/play/powerups/boss/gameover)
node tools/screenshot.js

# 실제 플레이 가능성 자동 테스트
node tools/smoketest.js
```

스크린샷 파이프라인은 `?scene=<name>` URL 파라미터로 시드 고정된 **결정적** 장면을 렌더해,
헤드리스 Chromium으로 캡처합니다. "깐깐한 게임디렉터" 비주얼 리뷰에 사용됩니다.
