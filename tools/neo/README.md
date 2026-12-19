# Machbase Neo 매뉴얼 화면과 검증

세 언어의 문서는 `content/neo/`에서 편집합니다. 각 언어의 첫 페이지가 `neo-manual` 레이아웃을
하위 페이지에 적용합니다. 섹션 주소와 개별 Markdown 주소는 Hugo가 기존 규칙대로 생성합니다.
[검토용 화면과 결과](../../review/neo/README.md)를 함께 확인할 수 있습니다.

## 화면을 수정할 때

- Neo와 DBMS가 공유하는 상단 바, 목차, 언어 선택기, 검색 창과 코드 복사는
  `layouts/_partials/manual/`, `assets/manual/`에서 관리합니다.
  첫 화면과 검색 순위는 제품별 템플릿과 스크립트가 담당합니다.
- 상단과 모바일 제품 메뉴는 모든 매뉴얼이 `hugo.yaml`의 항목을 순서대로 사용합니다.
  표시 이름과 활성 탭은 `layouts/_partials/navbar-link.html`에서 결정합니다.
  쇼케이스 상세 문서에서는 쇼케이스만 강조합니다. Apps 문서는 기존 URL과 전체 검색에서 찾을 수 있습니다.
- 왼쪽 13개 장은 `data/neo/navigation.yaml`에 정의합니다. `guide`는 장의 첫 문서이고
  `sections`에는 기존 경로를 기준으로 상세 문서를 나열합니다. 명시한 문서는 다른 장에 중복 표시하지 않습니다.
  `layouts/_partials/neo/outline.html`에서 목차, 현재 위치, 이전·다음 문서에 같은 순서를 제공합니다.
  `field-pages.txt`에는 기존 작업별 가이드 15개 주소를 기록했습니다.
  `sidebar.exclude`가 있는 차트 문서는 차트 갤러리를 통해 열고, 현재 문서만 목차에 추가합니다.
- 첫 화면과 버튼 표시는 `i18n/`에서, 검색어와 바로 가기는 `data/neo/`에서 관리합니다.
  두 제품의 공통 기준 버전은 `hugo.yaml`의 `manualVersion`에서 가져옵니다.
  `dbmsVersion`은 기존 DBMS 문서의 수록 범위입니다. `neoPackageTag`는 실제 내려받는 배포 파일의 태그입니다.
  릴리스 때는 해당 태그의 패키지 파일이 모두 올라왔는지 확인하고 다운로드 링크를 갱신합니다.
- 제목의 표시 순서가 같을 때 번역 페이지의 절 주소를 자동으로 연결합니다.
  세 언어의 절 순서를 맞추고 기존에 공개한 제목 식별자를 보존하세요.
  `releases`의 최신 버전과 변경 사항은 각각 `#latest-version`, `#changes`로 이동합니다.
- 탭은 Hextra의 키보드 이동과 탭 그룹 동기화를 사용합니다. 예제의 코드와 실행 결과는 원문에서
  수정합니다. 화면에서 보이는 HTTP 구분 기호와 줄 번호는 코드 복사 대상에서 제외합니다.
- Neo 검색은 해당 언어의 `neo/search.json`을 먼저 읽습니다. 전체 매뉴얼을 선택하면
  기존 사이트 색인을 추가로 읽고 Neo 밖의 결과를 합칩니다.

## SQL 문서와 링크

Neo의 SQL 메뉴와 첫 화면은 같은 언어의 DBMS SQL 레퍼런스를 엽니다.
공통 문법과 테이블 기능은 `content/dbms/`에서 관리하고,
에디터의 화면 조작과 `-- env:` 타입 바인딩 실습은 `content/neo/getting-started/sql-editor.*.md`에서 안내합니다.
`named()`의 TQL 사용법은 `content/neo/tql/src.*.md`에서 설명하며, 타입 표는 에디터 문서로 연결합니다.

- 이전 Neo SQL 주소는 해당 DBMS 문서의 `aliases`에 있습니다.
  `data/neo/<언어>/sql_redirects.json`에서 빈 키는 기본 도착점이고, 나머지 키는 이전 절 식별자입니다.
  도착 경로는 언어 접두사와 절 식별자를 포함합니다. 기존 절 이름이 없으면 해당 주제의 기본 위치로 이동합니다.
- `layouts/alias.html`은 기존 HTML 주소의 쿼리 문자열을 유지합니다. JavaScript를 사용할 수 없을 때는
  해당 주제의 DBMS 페이지를 엽니다. 이전 Markdown 본문은 따로 발행하지 않습니다.

## 쇼케이스

세 언어의 목록은 `data/neo/showcases.yaml`의 순서와 분야, 짧은 설명을 사용합니다.
`id`는 상세 문서 경로와 `assets/neo/gallery.svg`의 그림 ID에 맞춥니다.
제목과 동영상은 해당 언어의 상세 문서에서 관리합니다. 여섯 분야명은 `data/sectors.json`에서 번역합니다.
`sectors`에 여러 값을 지정할 수 있습니다. `general`은 공통 사례입니다. 이전 필터 URL을 위해 `group` 값을 보존합니다.
`layouts/_partials/neo/related.html`은 상세 화면과 Markdown에 같은 실습 링크를 제공합니다.

## 여섯 분야의 공통 실습

- `data/sectors.json`에 분야명, 단위, 시간 원점과 밀리초 단위 편차, 관측값, 조건 및 검산값을 둡니다.
  첫 두 열은 시각 편차와 `VALUE`입니다. 이후 열은 `fields` 순서이며 같은 시각의 체결도 입력 순서를 유지합니다.
- `layouts/shortcodes/sector-cards.html`과 `sector-links.html`은 현재 제품과 언어에 맞는 주소를 만듭니다.
  `sector-lab.html`은 표본 표를 HTML로 제공하고 `assets/manual/sectors.js`가 그래프와 조작을 추가합니다.
  `layouts/_partials/llms/localized-markdown.html`에서 Markdown용 표와 링크를 만듭니다.
- `content/neo/cookbook/`과 `content/dbms/cookbook/`에 같은 파일 이름과 `domain`을 사용합니다.
  세 언어에서 공통 절 ID를 유지합니다. SQL 해설과 결과는 DBMS, 수집과 대시보드·TQL·앱 사용법은 Neo에 둡니다.
- `python3 tools/neo/build_examples.py --write`는 `static/assets/examples/` 아래의 6개 폴더와 ZIP 7개를 갱신합니다.
  `--write` 없이 실행하면 생성 결과, 각 언어의 다운로드 링크와 본문 코드를 대조합니다.
  SQL 검산값과 두 대시보드의 일치는 별도 실습 서버에서도 확인합니다.
- `sample.csv`와 `sample.json`은 유닉스 밀리초입니다. 헤더가 없는 `mqtt.csv`와 SQL의 `FROM_TIMESTAMP`에는 나노초를 사용합니다.
  독립 서버에서는 `setup.sql`, HTTP·MQTT 입력에서는 `schema.sql`과 입력 경로 하나를 사용합니다.
  예제마다 다른 새 실습 환경을 사용하거나 직접 만든 실습 테이블을 확인하세요.

[결과와 재현 순서](../../review/neo/README.md#datasets)에서 각 분야의 입력 건수와 지표를 확인합니다.

## 기존 펌프 실습 자료

- 원본 8건은 `static/assets/industrial/pump.csv`에 있습니다. 시각의 단위는 밀리초입니다.
  `pump.sql`은 나노초로 변환해 입력하고 `pump-preview.sql`은 패널용 밀리초를 사용합니다.
- `pump-preview.dsh`는 고정된 8건을 그리는 대시보드입니다. 실습 DB를 변경하지 않습니다.
- `layouts/shortcodes/pump-signal.html`은 같은 파일로 그래프를 만듭니다.
  `assets/manual/pump.js`는 선택한 점과 구간의 평균을 계산하고 Markdown 다운로드는 원본 표를 제공합니다.
- 파일 수정 후 `python3 tools/neo/check_examples.py --bundle`로 본문과 파일을 대조하고
  `field-guide.zip`을 갱신합니다. ZIP의 세 언어 시작 안내는 `tools/neo/examples.md`입니다.

## 빌드와 정적 검사

Hugo Extended 0.156.0, Python 3.10 이상과 lxml을 사용합니다. 변경 전 빌드가 있으면
`--baseline`으로 경로와 Markdown, 코드, 탭 이름, 버전 배지, DBMS 출력을 대조합니다.
이 비교에는 의도한 본문 수정과 버전 변경도 차이로 표시됩니다.

```bash
OUTPUT=$(mktemp -d)
hugo --gc --minify --printUnusedTemplates --printI18nWarnings --destination "$OUTPUT"
python3 tools/neo/check.py "$OUTPUT"
python3 tools/neo/check_examples.py
python3 tools/neo/build_examples.py
python3 tools/dbms/check.py "$OUTPUT"
```

이전 빌드를 `BEFORE`에 지정한 경우 다음 명령을 추가합니다.

```bash
python3 tools/neo/check.py "$OUTPUT" --baseline "$BEFORE"
python3 tools/dbms/compare.py "$BEFORE" "$OUTPUT"
```

## 브라우저 검사

Playwright와 Chromium이 설치된 환경에서 진행합니다. 한국어·일본어 글꼴이 필요합니다.
첫 터미널에서 `hugo server --bind 127.0.0.1 --port 12345`를 실행하고 두 번째 터미널에서 검사합니다.

```bash
node tools/neo/browser.cjs http://127.0.0.1:12345 --all --widths
node tools/neo/sectors.cjs http://127.0.0.1:12345
node tools/dbms/browser.cjs http://127.0.0.1:12345 --all --widths --navigation
```

기본 검사는 주요 사용자 동작과 대표 화면을 점검합니다. 두 매뉴얼의 버전 표시, 펌프 그래프, 다운로드 패키지,
이전 SQL 북마크, 새 명령줄 옵션과 Named Args의 검색 결과도 확인합니다. `--all`은 공개된 전 페이지,
`--widths`는 320·390·768·1024·1440px를 선택합니다. 외부 사이트 요청은 차단하여
쇼케이스 20개와 분야별 필터를 확인합니다. 외부 동영상 재생은 별도로 확인하세요.

`sectors.cjs`는 세 언어와 두 매뉴얼의 표본 36쪽을 자바스크립트 없이 열고,
320px와 1,440px에서 그래프 조작과 예상값을 대조합니다. ZIP 7개는 저장소 원본과 바이트 단위로 비교합니다.

화면을 갱신할 때만 `node tools/neo/capture.cjs http://127.0.0.1:12345`를 실행합니다.
이 명령은 `static/images/neo/review/`의 캡처 14장을 다시 만듭니다.
