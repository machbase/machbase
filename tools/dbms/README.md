# DBMS 통합 매뉴얼 유지보수와 검증

문서는 `content/dbms/` 아래의 `*.kr.md`, `*.en.md`, `*.ja.md`에서 편집합니다.
Neo와 공통으로 사용하는 화면은 `layouts/_partials/manual/`과 `assets/manual/`에서 관리합니다.
DBMS 전용 템플릿, 실습과 검색은 `layouts/dbms/`, `layouts/_partials/dbms/`, `assets/dbms/`를 사용합니다.
[검수 안내](../../review/dbms/README.md)에서 언어별 미리보기와 전환 결과를 확인하세요.

[분야별 공통 실습 유지보수](../neo/README.md#여섯-분야의-공통-실습)에서 입력 자료와 ZIP 생성 절차를 확인합니다.
독립 DBMS에서는 분야별 `setup.sql`을 한 번 실행하고 `verify.sql`, `analysis.sql`, `detail.sql` 순서로 결과를 비교합니다.
전력 예제의 `rollup.sql`은 선택 실습이며 `RT_POWER_MIN`을 생성합니다.
기존 `static/assets/dbms/` 및 `static/assets/industrial/`과 공통 분야별 파일 `static/assets/examples/`을 별도로 관리합니다.

## 1. 문서 수정

- 색인은 `_index.kr.md`, 페이지는 `주제.kr.md` 또는 해당 번들의 `index.kr.md`로 작성합니다.
  영문과 일문도 같은 위치에서 언어 접미사만 바꿉니다.
  `type: dbms`, `title`, `weight`, `toc`와 한 줄 설명 `description`을 확인합니다.
  다음 단계는 `nextstep: getting-started/quick-start`처럼 매뉴얼 안의 경로로 지정합니다.
- 기존 문서를 이동하면 세 언어의 `aliases`에 언어 접두사 없이 이전 주소를 남깁니다.
  예를 들어 `/dbms/reference/sql/syntax/copy-syntax/`를 넣으면 Hugo가 언어별 주소를 만듭니다.
  이미 쓰던 별칭도 새 문서로 옮겨 한 번에 연결합니다.
  이전 Neo SQL 문서의 별칭은 [Neo SQL 링크 관리](../neo/README.md#sql-문서와-링크)도 참고하세요.
- 이전 절의 주소를 유지하려면 `data/dbms/<언어>/fragments.json`에 문서 경로, 현재 제목의 식별자,
  예전 식별자 목록을 기록합니다. `layouts/dbms/_markup/render-heading.html`이 같은 제목에 이전 위치를 추가합니다.
  전체 함수 사전이 가져오는 소제목은 개별 함수 문서의 경로에 등록합니다.
- 8.5부터의 설명과 사용 예를 남기고 최초 지원 시점은 `dbms_since`로 표시합니다.
  지원 종료와 동작 변경은 저장소의 `dbms_version_status` 규칙을 따릅니다.
  버전 표시가 다른 문서를 합칠 때는 적용하는 단락 옆으로 옮깁니다.
- `review/dbms/migration*.csv`는 이전 354개 문서 중 공개를 유지하는 353개의 경로, 제목, 버전 안내 수를 보존합니다.
  내장 엔진 문서의 두 주소는 별칭으로 등록하지 않습니다. [제거 기록](../../review/dbms/verification.md#removed-embedded)을 참고하세요.
  제목이나 경로가 바뀐 경우 첫 명령으로 대응표의 현재 제목과 경로를 갱신하고 변경 사항을 검토합니다.
  `inventory.py`는 Python 3.10 이상과 PyYAML이 필요합니다. 검사만 하려면 두 번째 명령을 실행합니다.

```bash
python3 tools/dbms/inventory.py --write
python3 tools/dbms/inventory.py
```

함수의 공통 명세는 함수별 파일에서 `dbms-cut` 이후에 둡니다. 전체 사전은 `dbms-function-part`로
그 내용을 가져옵니다. 각 출력의 HTML과 Markdown에서 예제, 앵커, 버전 정보가 남았는지 확인합니다.
새 숏코드를 만들면 `layouts/_partials/dbms/markdown.html`도 갱신합니다.

## 2. 언어별 링크와 실습 자료

### 같은 절에서 언어 바꾸기

첫 화면과 각 문서의 언어 선택은 `layouts/_partials/manual/language.html`에서 Hugo의 번역 목록을 읽습니다.
같은 번들에 언어별 파일을 두고, 모든 언어에서 같은 경로 이름을 사용합니다.
상위·하위 메뉴와 실습 레이블은 `i18n/{kr,en,ja}.yaml`과 `data/dbms/{kr,en,ja}/`에서 편집합니다.

- 새 절은 가능하면 세 문서에 같은 명시적 식별자를 붙입니다. 예를 들어 `## 제목 {#read-scope}`입니다.
  기존 한국어 링크를 옮겨야 한다면 `data/dbms/anchors.json`에 해당 문서의 경로와
  한국어 식별자에서 공통 식별자로 가는 대응을 추가합니다. 경로의 마지막 `/`도 포함합니다.
- 영문판과 일문판은 같은 식별자를 씁니다. 한국어로 돌아올 때는 대응표를 역으로 읽습니다.
  같은 절 이름을 두 번 쓰거나, 다른 절과 식별자가 겹치지 않는지 확인합니다.
- `assets/manual/ui.js`는 언어를 전환할 때 목차 위치, 오류 번호·속성 이름 등의 `find` 값,
  변경한 실습의 선택값을 보존합니다. `labs.js`는 번역된 화면 표시와 선택 순번을 분리합니다.
  언어별 선택지 순서가 다르면 동일한 실습 조건을 복원할 수 없습니다.
- 번역한 사람 이름, 작업 기록, 검색어, 로그처럼 조회 결과에 영향을 주는 데이터는
  결과 행과 합계, 키워드·벡터·하이브리드 검색 순서도 다시 계산합니다.
  한글 토큰 경계와 문자 인코딩 실습은 동일한 입력을 유지합니다.

### 자료의 위치

| 자료 | 기준과 확인할 사항 |
|---|---|
| `dbms-photo` | `static/images/dbms/`의 원본 파일과 `data/dbms/photos.yaml`의 출처·저자·라이선스·대체 텍스트 |
| `dbms-figure`, `dbms-path` | `data/dbms/<언어>/figures.yaml`의 개념도 또는 설명할 절차. 모바일에서 읽을 텍스트도 제공 |
| `dbms-stage-path` | 소유자, STAGE 이름, 상대 경로를 인자 순서대로 표시. 언어별 용어는 `i18n/`에서 관리 |
| `dbms-lab` | `assets/dbms/labs.js`의 표시 조건과 결과. 브라우저는 내장 데이터로 동작 |
| `sql_syntax` | `data/dbms/<언어>/grammar.json`에 들어가는 문법도, 텍스트 문법, 예외 설명 |
| 실습 자료 | 통합 매뉴얼 파일은 `static/assets/dbms/`, 공통 9.0 실습은 `static/assets/dbms-9.0/`에 유지 |

`grammar.py`는 DBMS 소스의 `qp/src/qpp/parse.ly`, `parse1.ly`, `qppLexer.re`와
힌트용 파서·렉서에서 규칙과 키워드를 확인합니다. STAGE의 문맥별 옵션은 같은 디렉터리의
`qppStage.c`에서도 확인합니다. 실제로 설명할 경로와 사용자용 이름은 스크립트와
`grammar_labels.json`에 명시합니다. 하나의 문법 표현에서 기본 그림, 좁은 화면용 그림과 텍스트를 만들고 토큰 순서를 대조합니다.
`grammar.lock.json`은 입력 해시와 규칙 목록입니다. 파서가 허용해도 자료형·권한·에디션에 따라
실행이 거절될 수 있으므로 사용자 예제도 별도로 확인합니다.

`catalog.py`는 `pm/src/msg/machbaseErrNLogMsg.msg`와 `machbaseSqlState.csv`를 대조합니다.
`--write`는 오류 메시지 보충 표와 다운로드 CSV만 갱신합니다. 예전 메시지·버전 표지와
`reference/sqlstate.<언어>.md`의 행은 변경 내용을 직접 검토합니다.

```bash
export PYTHONDONTWRITEBYTECODE=1
ENGINE="$HOME/work/nfx"
python3 tools/dbms/grammar.py "$ENGINE"
python3 tools/dbms/catalog.py "$ENGINE"
```

파서와 지원 범위 변경을 확인한 경우에만 해당 명령에 `--write`를 붙여 다시 생성합니다.
웹사이트 자체를 빌드할 때 DBMS 소스나 실행 중인 DB는 필요하지 않습니다.

### 실습 ZIP과 본문 대조

같은 내용인 파일은 기존 URL을 그대로 사용합니다. 번역이 필요한 9.0 공통 자료만
`static/assets/dbms/<언어>/9.0/`에 넣고, 통합 매뉴얼 예제는
`static/assets/dbms/<언어>/`에서 번역합니다. 공통 9.0 자료는 `static/assets/dbms-9.0/`에 보관합니다.
SQLSTATE CSV의 기존 주소는 `/dbms/machbase-sqlstate.csv`입니다.

`bundles.py`는 원본 ZIP 안에서 같은 상대 경로에 있는 번역 파일을 사용합니다.
LeRobot은 JSONL과 Parquet의 작업명을 함께 갱신하고 SHA256SUMS를 다시 계산합니다.
Python에 PyYAML과 PyArrow가 필요합니다. 아래 검사에는 DB 접속이 필요 없습니다.

```bash
python3 tools/dbms/translations.py
python3 tools/dbms/bundles.py
python3 tools/dbms/time_series.py
python3 tools/dbms/graph_example.py
```

- `translations.py`는 문서 경로, 헤더, 절 계층, 버전 표시, 숏코드, 링크 대상,
  SQL의 실행 구조와 결과표 경로를 대조합니다. 번역한 SQL 문자열 값 자체는 실행으로 검증합니다.
- `bundles.py --write`는 번역된 입력 자료로 ZIP을 다시 만듭니다. 일반 검사에서는 `--write`를 빼세요.
  Parquet 인코더가 달라져도 스키마와 행의 값, ZIP에 든 파일의 실제 해시가 모두 맞는지 비교합니다.
- `time_series.py`는 `NN.sql`, `NN.json`, 매뉴얼의 예제 번호와 결과 표를 비교합니다.
  `query.now_ns`는 매번 바뀌므로 출처 검증 시 이 필드만 제외합니다.
- GraphRAG 패키지는 독립적으로 관리합니다. `graph_example.py`가 파일 해시, 어휘와 관계 명세의
  실제 인용문, 앞뒤 문맥과 질문의 연결을 검사합니다. 문서·인용의 무결성과 사람의 의미 검토는
  별개입니다. 검토가 없는 상태를 통과로 표시하거나 임의의 검토자 이름을 채워 넣지 않습니다.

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
python3 tools/dbms/walkthroughs.py --port "$PORT" --scratch --lang all
python3 tools/dbms/check_visuals.py --port "$PORT" --scratch
VERIFY=$(mktemp -d)
for LANG_ID in kr en ja; do
  unzip -q "static/assets/dbms/$LANG_ID/9.0/time-series-sql/samples.zip" -d "$VERIFY/$LANG_ID"
  python3 "$VERIFY/$LANG_ID/verify_samples.py" --host 127.0.0.1 --port "$PORT" \
    --user SYS --password-env V2_DB_PASSWORD --output "$VERIFY/sql-$LANG_ID.json" || break
done
unset V2_DB_PASSWORD
python3 tools/dbms/time_series.py --results "$VERIFY"
```

- 첫 명령이 확인하는 범위는 첫 LOG·TAG 조회, 정지 경보 세 시점, 설비와 작업·문서 연결,
  모터와 전력 통계, 공유 계량기 집계입니다. 자동 정리 대상은 이 실행에서 성공적으로 만든 객체입니다.
- 둘째는 7가지 시간 조인, 허용 간격, 표본 선택과 윈도·버킷 결과를
  `data/dbms/series.json`과 비교합니다. 예상한 변경일 때만 `--write`로 갱신합니다.
- 마지막 단계는 언어별 ZIP을 각각 풀어 `TS13_` 일반 조회, 오류 진단과 준비문 재실행을 확인한 뒤
  독립된 실행 기록과 원문 표, 결과 JSON이 일치하는지 검사합니다.
- 원격 HTTP 모의 실습은 [읽기 범위 안내](../../content/dbms/files/read/remote-read/ranges.kr.md),
  전체 프로토콜은 [실습 환경 안내](../../static/assets/dbms-9.0/dfq/remote-read/README.md)를 따릅니다.
  실습 서비스는 마친 뒤 종료하세요. `COPY` 출력은 각 실행마다 새 파일명을 지정합니다.
- [예제 검증표](../../review/dbms/examples.csv)는 해당 검수 시점의 결과 기록입니다.
  새 서버에서 행 수, 예상 오류, 결과 타입이 바뀌었다면 원인을 확인하고 설명과 표를 함께 갱신합니다.

### 백업 실습

`python3 tools/dbms/bundles.py --backup --write`로 [실습 ZIP](../../static/assets/dbms/backup/backup-lab.zip)을
갱신합니다. `--write`를 빼고 실행하면 파일을 대조합니다. `check.py`는 세 언어의 본문과 각 SQL도 대조합니다.
전용 Standard 인스턴스에서 README 순서대로 하나씩 실행하고 2행·42 → 3행·66, 기간 2행·46을 확인합니다.
S3와 STAGE는 별도 테스트 버킷을 사용합니다. 삭제 예제는 복사본 검증 후에만 실행합니다.

### STAGE 전송 실습

`python3 tools/dbms/bundles.py --stage --write`로 전송 ZIP을 갱신한 뒤
`python3 tools/dbms/bundles.py --stage`로 샘플과 대조합니다. `sensor.csv`는 마지막 LF를 포함해 38바이트입니다.
새 실습 계정에서 `01-put-get.msql`을 실행하고 `cmp sensor.csv sensor-copy.csv`로 비교합니다.
`02-validate.sql`의 VALID, NOT_APPLIED, 0행을 확인한 다음 `02-load.sql`을 한 번만 실행합니다.
`03-convert.msql`은 별도 실행하고 두 측정값을 대조합니다. `04-share.sql`은 SYS, `05-shared.msql`은
ALICE 전용입니다. `06-cleanup.sql`은 직접 검토해 필요한 줄만 실행합니다.

### STAGE 실습

전역 STAGE를 지원하는 새 Standard 인스턴스에서 USER1로 `10-personal.sql`, `11-archive.sql`,
`12-share.sql`을 실행합니다. USER2의 `13-shared-read.sql` 결과는 2개, 16바이트이고 다음 경로는
`part-02.csv`입니다. 논리 DB를 바꿔도 STAGE는 유지되므로 같은 이름이 없는지 먼저 확인합니다.

격리한 9.0 Standard 실습 DB에 SYS와 테이블을 생성할 수 있는 ANALYST 계정을 준비합니다.
세 언어가 공유하는 [실습 자료](../../static/assets/dbms/stage/)의 CSV는 LF 줄바꿈을 유지합니다.
경로를 바꾸면 `01-register.sql`의 두 LOCATION만 실제 디렉터리로 바꿉니다.

1. SYS로 등록하고 ANALYST로 `02-read.sql`을 실행합니다. M1 2건·22.0, M2 1건·25.0을 확인합니다.
2. `03-validate.sql`에서 VALID·NOT_APPLIED, 유효 3행·삽입 0행을 확인한 후 `04-load.sql`을 한 번 실행합니다.
3. `05-export.sql`로 저장한 두 행을 다시 읽습니다. 같은 파일명으로 반출하면 기존 파일이 보존되어야 합니다.
4. [목록과 JOIN](../../content/dbms/stage/listing.kr.md), [실효 권한](../../content/dbms/stage/privileges.kr.md),
   [복원 상태](../../content/dbms/stage/operations.kr.md)를 확인합니다. 다른 실습과 경로·사용자·DB를 공유하지 않습니다.

[08장 백업](../../content/dbms/stage/backup.kr.md)과 [09장 보고서](../../content/dbms/files/stage-analysis.kr.md)는
위 실습과 별도로 DATA, LAB_BACKUP, REPORTS가 없는 DB에서 실행합니다. SYS로 `06-register.sql`을 실행한 후
B로 `07-backup.sql`을 실행하고 원본과 반입·반출·백업 파일의 바이트를 대조합니다.
`08-analyze.sql`의 두 평균을 확인한 뒤에만 `09-cleanup.sql`을 실행합니다.
`check.py`는 3개 언어의 본문과 다운로드용 SQL 4개가 일치하는지 검사합니다.

목록 실습의 `list-lab.zip`은 PLC_DATA와 분리한 빈 폴더에 풀어 SYS.LIST_LAB으로 등록합니다.
`list-files.sql`은 SELECT 기반 경로순 페이지 이동 실습, `select-stage.sql`은 SELECT·DESC 실습입니다. JDBC 예제는
`ListStage.java`와 `BrowseStage.java`입니다. 파일을 교체하면 브라우저의 `stage` 실습과
목록 예제의 경로·크기·데이터도 함께 확인하세요. `check.py`가 ZIP과 원본 CSV, SELECT SQL과
본문 예제를 대조합니다.

## 4. Hugo와 브라우저 검사

Hugo Extended 0.156.0에서 전체 사이트를 빈 디렉터리에 생성합니다.
검사 도구는 빌드된 HTML과 Markdown, 앵커, 함께 내려받는 파일, 전체 문서 주소 목록,
전용 검색과 전체 검색 색인, 사이트맵, RSS와 AI용 파일의 문서 목록과 본문을 대조합니다. 검수 안내서와 원문 대응표,
실습 결과표가 가리키는 사이트 경로와 해당 절도 검사합니다.

```bash
OUTPUT=$(mktemp -d)
hugo --gc --minify --printUnusedTemplates --printI18nWarnings --destination "$OUTPUT"
python3 tools/dbms/check.py "$OUTPUT"
hugo server -D --bind 127.0.0.1 --port 12345
```

별도 터미널에서 Playwright와 Chromium으로 검사합니다. 한글을 표시하는 시스템 글꼴이 필요합니다.
`--all`은 좁은 화면·어두운 모드와 데스크톱·밝은 모드에서 모든 DBMS 경로를 엽니다.

```bash
BROWSER=$(mktemp -d)
npm install --prefix "$BROWSER" playwright
"$BROWSER/node_modules/.bin/playwright" install chromium
export NODE_PATH="$BROWSER/node_modules"
node tools/dbms/browser.cjs http://127.0.0.1:12345 --all --widths --navigation
```

`--widths`는 320, 768, 1024px 검사를 추가합니다. `--navigation`은 Neo, 통합 매뉴얼,
DBMS(V8.5), 쇼케이스를 오가며 상단 메뉴 6개와 순서, 현재 위치, 외부 링크를 검사합니다.
키보드와 터치 화면의 언어 선택, 실습값 복원, SQL 복사와 49개 검색어의 경로도 확인합니다.
JavaScript를 끈 상태에서도 모바일 세로·가로와 데스크톱에서 같은 문서로 언어를 전환합니다.
두 옵션 모두 전체 빌드나 전체 Hugo 미리보기에서 사용합니다.

이전 커밋과 현재 커밋을 각각 빈 디렉터리에 빌드하면 기존 HTML 주소, 과거 별칭과 본문 위치를 대조할 수 있습니다.
다른 제품의 검색과 사이트맵 경로도 확인합니다. 로그를 비교할 때는 같은 Hugo 버전과 빌드 옵션을 사용합니다.

```bash
python3 tools/dbms/compare.py /tmp/site-before /tmp/site-after \
  --logs /tmp/before.log /tmp/after.log
```

검토용 화면을 새로 캡처할 때만 `node tools/dbms/capture.cjs http://127.0.0.1:12345`를
실행합니다. `static/images/dbms/review/`의 세 언어 화면 11장을 다시 작성합니다.
