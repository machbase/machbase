# 한국어 DBMS 통합v2 유지보수와 검증

편집 파일은 `content/dbms-v2/` 아래의 `*.kr.md`입니다. 기존 통합본은 `content/dbms/`에 둡니다.
v2 공통 화면은 `layouts/_partials/v2/`, 전용 출력은 `layouts/dbms-v2/`,
스타일과 브라우저 동작은 `assets/dbms-v2/`에서 관리합니다.
[검수 결과와 확인 순서](../../review/dbms-v2/README.md)에서 변경 범위를 볼 수 있습니다.

## 1. 문서 수정

- 색인은 `_index.kr.md`, 페이지는 `주제.kr.md` 또는 해당 번들의 `index.kr.md`로 작성합니다.
  `type: dbms-v2`, `title`, `weight`, `toc`와 한 줄 설명 `description`을 확인합니다.
- 기존 문서에서 이전한 페이지에는 `original`을 한국어 원문 주소로 적습니다.
  `nextstep`은 선택 항목입니다. `/kr/dbms-v2/`를 제외한 경로를 쓰면 됩니다.
  원문의 별칭을 새 페이지에서 재사용하면 기존 주소를 가로챌 수 있습니다.
- 8.5부터의 설명과 사용 예를 남기고 최초 지원 시점은 `dbms_since`로 표시합니다.
  지원 종료와 동작 변경은 저장소의 `dbms_version_status` 규칙을 따릅니다.
  버전 표시가 다른 문서를 합칠 때는 적용하는 단락 옆으로 옮깁니다.
- 섹션별 표지와 연결이 바뀌면 두 명령을 차례로 실행하고 변경된 CSV를 확인합니다.
  `inventory.py`는 Python 3.10 이상과 PyYAML을 사용합니다. 생성 결과 검사는 `--write` 없이 실행합니다.

```bash
python3 tools/dbms-v2/inventory.py --write
python3 tools/dbms-v2/inventory.py
```

함수의 공통 명세는 함수별 파일에서 `v2-cut` 이후에 둡니다. 전체 사전은 `v2-function-part`로
그 내용을 가져옵니다. 각 출력의 HTML과 Markdown에서 예제, 앵커, 버전 정보가 남았는지 확인합니다.
새 숏코드를 만들면 `layouts/_partials/v2/markdown.html`도 갱신합니다.

## 2. 그림과 실습 자료

| 자료 | 기준과 확인할 사항 |
|---|---|
| `v2-photo` | `static/images/dbms-v2/`의 원본 파일과 `data/dbms-v2/photos.yaml`의 출처·저자·라이선스·대체 텍스트 |
| `v2-figure`, `v2-path` | `data/dbms-v2/figures.yaml`의 개념도 또는 설명할 절차. 모바일에서 읽을 텍스트도 제공 |
| `v2-lab` | `assets/dbms-v2/labs.js`의 표시 조건과 결과. 브라우저는 내장 데이터로 동작 |
| `sql_syntax` | `data/dbms-v2/grammar.json`에 들어가는 문법도, 텍스트 문법, 예외 설명 |
| 실습 자료 | v2 전용 파일은 `static/assets/dbms-v2/`, 공통 9.0 실습은 `static/assets/dbms-9.0/`에 유지 |

`grammar.py`는 DBMS 소스의 `qp/src/qpp/parse.ly`, `parse1.ly`, `qppLexer.re`와
힌트용 파서·렉서에서 규칙과 키워드를 확인합니다. 실제로 설명할 경로와 사용자용 이름은 스크립트에
명시합니다. 하나의 문법 표현에서 기본 그림, 좁은 화면용 그림과 텍스트를 만들고 토큰 순서를 대조합니다.
`grammar.lock.json`은 입력 해시와 규칙 목록입니다. 파서가 허용해도 자료형·권한·에디션에 따라
실행이 거절될 수 있으므로 사용자 예제도 별도로 확인합니다.

`catalog.py`는 `pm/src/msg/machbaseErrNLogMsg.msg`와 `machbaseSqlState.csv`를 대조합니다.
`--write`는 오류 메시지 보충 표와 다운로드 CSV만 갱신합니다. 예전 메시지·버전 표지와
`reference/sqlstate.kr.md`의 행은 변경 내용을 직접 검토합니다.

```bash
export PYTHONDONTWRITEBYTECODE=1
ENGINE="$HOME/work/nfx"
python3 tools/dbms-v2/grammar.py "$ENGINE"
python3 tools/dbms-v2/catalog.py "$ENGINE"
```

파서와 지원 범위 변경을 확인한 경우에만 해당 명령에 `--write`를 붙여 다시 생성합니다.
웹사이트 자체를 빌드할 때 DBMS 소스나 실행 중인 DB는 필요하지 않습니다.

## 3. 서버에서 결과 확인

**실습 전용 로컬 Standard 인스턴스**를 사용합니다. 아래 검사는 실습 테이블과 ROLLUP을
만들고 정리합니다. 이미 업무에 사용하는 서버를 대상으로 실행하지 마세요.
현재 서버에 맞는 `machbaseAPI`를 설치하고 실습용 SYS 암호를 환경 변수로 전달합니다.
파일명과 포트는 예시입니다. 한 DB에서 여러 DDL 실습을 동시에 실행하면 서로 충돌할 수 있습니다.

```bash
export PYTHONDONTWRITEBYTECODE=1
PORT=35678
read -r -s -p "실습 DB의 SYS 암호 " V2_DB_PASSWORD
export V2_DB_PASSWORD
python3 tools/dbms-v2/walkthroughs.py --port "$PORT" --scratch
python3 tools/dbms-v2/check_visuals.py --port "$PORT" --scratch
python3 static/assets/dbms-9.0/time-series-sql/verify_samples.py \
  --host 127.0.0.1 --port "$PORT" --user SYS --password-env V2_DB_PASSWORD \
  --output /tmp/dbms-v2-timeseries-results.json
unset V2_DB_PASSWORD
```

- 첫 명령이 확인하는 범위는 첫 LOG·TAG 조회, 정지 경보 세 시점, 설비와 작업·문서 연결,
  모터와 전력 통계, 공유 계량기 집계입니다. 자동 정리 대상은 이 실행에서 성공적으로 만든 객체입니다.
- 둘째는 7가지 시간 조인, 허용 간격, 표본 선택과 윈도·버킷 결과를
  `data/dbms-v2/series.json`과 비교합니다. 예상한 변경일 때만 `--write`로 갱신합니다.
- 셋째는 `TS13_` 표본의 일반 조회, 오류 조회와 준비문 재실행을 확인합니다.
- 원격 HTTP 모의 실습은 [읽기 범위 안내](../../content/dbms-v2/files/read/remote-read/ranges.kr.md),
  전체 프로토콜은 [실습 환경 안내](../../static/assets/dbms-9.0/dfq/remote-read/README.md)를 따릅니다.
  실습 서비스는 마친 뒤 종료하세요. `COPY` 출력은 각 실행마다 새 파일명을 지정합니다.
- [예제 검증표](../../review/dbms-v2/examples.csv)는 해당 검수 시점의 결과 기록입니다.
  새 서버에서 행 수, 예상 오류, 결과 타입이 바뀌었다면 원인을 확인하고 설명과 표를 함께 갱신합니다.

## 4. Hugo와 브라우저 검사

Hugo Extended 0.156.0에서 전체 사이트를 빈 디렉터리에 생성합니다.
검사 도구는 빌드된 HTML과 Markdown, 앵커, 함께 내려받는 파일, 전체 문서 주소 목록,
전용 검색 색인 및 기존 검색·언어·LLM 출력의 분리를 확인합니다.

```bash
OUTPUT=$(mktemp -d)
hugo --gc --minify --printUnusedTemplates --printI18nWarnings --destination "$OUTPUT"
python3 tools/dbms-v2/check.py "$OUTPUT"
hugo server -D --bind 127.0.0.1 --port 12345
```

별도 터미널에서 Playwright와 Chromium으로 검사합니다. 한글을 표시하는 시스템 글꼴이 필요합니다.
`--all`은 좁은 화면·어두운 모드와 데스크톱·밝은 모드에서 모든 v2 경로를 엽니다.

```bash
BROWSER=$(mktemp -d)
npm install --prefix "$BROWSER" playwright
"$BROWSER/node_modules/.bin/playwright" install chromium
export NODE_PATH="$BROWSER/node_modules"
node tools/dbms-v2/browser.cjs http://127.0.0.1:12345 --all --widths --navigation
```

`--widths`는 320, 768, 1024px 검사를 추가합니다. `--navigation`은 기존 통합본의 제품 메뉴에서 v2로
접속하고 기존 통합본으로 돌아오는 동작과 다른 언어의 제품 목록을 점검합니다.
두 옵션 모두 전체 빌드나 전체 Hugo 미리보기에서 사용합니다.

기준 브랜치와 리뷰 브랜치를 별도의 빈 디렉터리에 빌드했다면 다음 검사로 기존 3개 언어의
Markdown·공개 검색·사이트맵 URL 목록과 LLM 파일을 대조할 수 있습니다. 두 로그는 같은 옵션으로 생성합니다.

```bash
python3 tools/dbms-v2/compare.py /tmp/site-before /tmp/site-after \
  --logs /tmp/before.log /tmp/after.log
```

검토용 화면을 새로 캡처할 때만 `node tools/dbms-v2/capture.cjs http://127.0.0.1:12345`를
실행합니다. `static/images/dbms-v2/review/`의 다섯 장을 다시 작성합니다.
