# Machbase DBMS 통합 매뉴얼 검수 안내

각 언어의 **DBMS(통합)** 메뉴에서 고성능 실시간 데이터베이스 설계, SQL, 파일 처리, 운영과 개발 자료를 찾을 수 있습니다.
한국어·영어·일본어 각각 563쪽입니다. DBMS 8.5의 별도 보존판은 제품 메뉴에서 계속 열 수 있습니다.

[펌프 진동 SQL](http://localhost:12345/kr/dbms/getting-started/pump/)은 독립 DBMS에서 실행할 수 있습니다.
[Neo 활용 가이드](../neo/README.md)에서 같은 시각과 측정값을 사용합니다.

## 통합 매뉴얼 열기

저장소 루트에서 다음 명령을 실행하면 아래 주소로 미리 볼 수 있습니다.

```bash
hugo server --bind 127.0.0.1 --port 12345
```

| 언어 | 통합 매뉴얼 | 이전 경로와 현재 문서 | 실습 결과표 |
|---|---|---|---|
| 한국어 | [DBMS(통합)](http://localhost:12345/kr/dbms/) | [353개 경로](migration.csv) | [496건](examples.csv) |
| English | [DBMS(Unified)](http://localhost:12345/dbms/) | [353 URLs](migration-en.csv) | [496 checks](examples-en.csv) |
| 日本語 | [DBMS(統合)](http://localhost:12345/ja/dbms/) | [旧 URL 353 件](migration-ja.csv) | [確認結果 496 件](examples-ja.csv) |

**언어 선택은 왼쪽 메뉴 맨 아래**에 있습니다. 작은 화면에서는 왼쪽 위의 메뉴 버튼으로 엽니다.
다른 언어를 고르면 같은 문서가 열립니다. 절 링크로 이동한 뒤 언어를 바꾸면 대응하는 절로 이동합니다.
실습의 선택값도 유지하므로 같은 그래프를 다른 언어로 비교할 수 있습니다.
JavaScript를 끄면 언어 선택으로 같은 문서를 열 수 있습니다. 절 위치와 실습값을 유지하려면 JavaScript가 필요합니다.

[경로 대응표](migration.csv)에는 이전 제목과 경로, 현재 제목과 대표 경로, 관련 문서, 종전의 버전 표시 수가 있습니다.
[실습 결과표](examples.csv)에서는 문서 위치와 입력 자료, 확인한 값과 예상 오류를 찾을 수 있습니다.
CSV에 있는 경로를 열려면 앞에 `http://localhost:12345`를 붙이세요.

## 08장 화일 공유/조회/반출

[한국어](http://localhost:12345/kr/dbms/files/) · [English](http://localhost:12345/dbms/files/) · [日本語](http://localhost:12345/ja/dbms/files/)

- [첫 번째 STAGE 실습](http://localhost:12345/kr/dbms/files/stage/quick-start/)에서 SYS가 등록한 위치를 ANALYST로 읽고, 집계한 값 두 개를 반출합니다.
- [화일 목록 처리](http://localhost:12345/kr/dbms/files/stage/listing/)에서 LIST의 6개 파일과 SELECT의 루트 4개 항목을 비교합니다.
  [탐색기](http://localhost:12345/kr/dbms/files/stage/listing/#explorer)에서 `logs/`를 열고 하위 폴더 포함, `*.csv`, LIMIT 2를 선택합니다.
  두 번째 페이지에서 `logs/shift-b/part-02.csv`를 선택하면 25.0과 27.0을 미리 볼 수 있습니다.
  [한국어 화면](../../static/images/dbms/review/stage-browser-kr.png) · [일본어 모바일](../../static/images/dbms/review/stage-browser-ja.png) · [검증 결과](verification.md#stage-listing)
- [목록과 다중 파일](http://localhost:12345/kr/dbms/files/stage/listing/#join)에서 보고서와 새 측정값의 차이 3.0과 2.0을 대조합니다.
- [명령별 구문도](http://localhost:12345/kr/dbms/sql/syntax/stage-syntax/)와 [실효 권한·부여 내역](http://localhost:12345/kr/dbms/reference/system-catalog/meta/#stages)을 확인합니다.
- [실습 검증 결과와 범위](verification.md#stage)

[08장 첫 화면](../../static/images/dbms/review/stage.png) ·
[영어판 CREATE STAGE 문법도](../../static/images/dbms/review/stage-syntax-en.png) ·
[일본어판 모바일 경로 설명](../../static/images/dbms/review/stage-mobile-ja.png)

## 이전 링크와 새 주소 확인

- [내장 엔진 전용 문서와 이전 주소](verification.md#removed-embedded)는 세 언어 모두 404를 반환합니다.

- [이전 COPY 주소](http://localhost:12345/kr/dbms/reference/sql/syntax/copy-syntax/#copy-from)를 열면
  [현재 COPY FROM FILE 절](http://localhost:12345/kr/dbms/sql/syntax/copy-syntax/#copy-from)로 연결됩니다.
- [이전 에디션 비교 주소](http://localhost:12345/kr/dbms-9.0/core-concepts/concepts-edition/#differences-standard-edition-cluster)를
  열고 영어로 바꾸면 Standard와 Cluster 비교 절을 읽을 수 있습니다.
- 문서를 수집하는 프로그램은 해당 언어의 [문서 색인](http://localhost:12345/kr/llms-chunks.json)을 새로 받아
  `url`과 `markdown_url`을 함께 갱신하세요. 대응표에 남은 HTML 주소와 별칭은 새 페이지로 연결됩니다.
  이전 Markdown 파일과 검토용 경로는 유지하지 않습니다.

[검증 환경과 결과](verification.md) · [유지보수와 검사 방법](../../tools/dbms/README.md)

## 언어를 바꿔 볼 만한 곳

| 확인할 동작 | 경로 | 기대 결과 |
|---|---|---|
| 이벤트 수신 조건 유지 | [한국어 PRESS-07](http://localhost:12345/kr/dbms/getting-started/press-incident/#비교할-세-관측) | 수신 시각을 `10:00:03`으로 바꾸고 영어·일본어로 전환합니다. 같은 절과 79°C가 유지됩니다. |
| 검색어에 따른 순위 | [English](http://localhost:12345/dbms/ai-search/search-indexes/#hybrid-rank) · [日本語](http://localhost:12345/ja/dbms/ai-search/search-indexes/#hybrid-rank) | 6행 예제에서 영문 `pump`는 1·2·6, 일문 `ポンプ`는 2·1·6 순으로 하이브리드 검색됩니다. 두 표의 텍스트 순위와 합산식을 비교합니다. |
| 그래프에서 선택한 SQL 복사 | [日本語 MINMAX](http://localhost:12345/ja/dbms/query/subsample/minmax/) | 방법을 UNIFORM으로 바꾸고 목표를 8로 지정합니다. 영어로 바꾼 뒤 제목, 남은 점 수, 복사한 SQL의 `uniform(8)`을 확인합니다. |
| 설정 이름으로 검색 | [영어 설정 문서](http://localhost:12345/dbms/reference/configuration/configuration/?find=READ_REMOTE_MAX_SPOOL_BYTES) | 표의 항목으로 이동합니다. 언어를 바꿔도 같은 속성을 찾을 수 있습니다. |
| 준비 파일과 실습 본문 대조 | [English](http://localhost:12345/dbms/query/#exercise-setup) · [日本語](http://localhost:12345/ja/dbms/query/#exercise-setup) | 해당 언어의 ZIP을 받습니다. 실행 순서와 `NN.sql`, `NN.json`을 같은 번호의 본문 예제와 대조합니다. |

## 분야별 실습 비교

[분야별 SQL Cookbook](http://localhost:12345/kr/dbms/cookbook/)의 여섯 실습은
[Neo의 같은 데이터](../neo/README.md#datasets)로 이어집니다. 기존 SQL 실습 25개도 같은 주소에 있습니다.

- [분야 선택](../../static/images/dbms/review/sectors.png)에서 기능 이름을 몰라도 데이터로 실습을 찾을 수 있습니다.
- [분봉 SQL과 결과표](../../static/images/dbms/review/ohlc.png)에서 시가와 종가를 정하는 순번, 거래량과 VWAP을 대조합니다.
- [검증 기록](verification.md#realtime)에 독립 서버와 내장 엔진의 실행 범위를 구분했습니다.

## 먼저 확인할 여섯 장면

| 독자의 질문 | 확인할 경로 | 기대하는 결과 |
|---|---|---|
| 설비 데이터로 어떤 일을 할 수 있나? | [에지부터 기업 서버까지 배치 설계](http://localhost:12345/kr/dbms/getting-started/edge-platform/) → [PRESS-07 정지 조사](http://localhost:12345/kr/dbms/getting-started/press-incident/) | 측정과 수신의 차이로 72°C와 79°C를 설명하고 작업 21과 모델 MX7의 문서 연결 |
| 처음 접속해 값을 확인하려면? | [처음 시작하기](http://localhost:12345/kr/dbms/getting-started/) → 첫 센서 → 두 모터 → Python | 한 번 입력한 다섯 행을 같은 계정으로 조회하고 두 모터의 건수·최저·최고 비교 |
| 적재 전에 거부 행을 알 수 있나? | [오류 행 찾기](http://localhost:12345/kr/dbms/cookbook/validate-csv/) → [정상 행부터 반영](http://localhost:12345/kr/dbms/ingestion/validate-load/#load) | 같은 세션에서 읽기 오류 1건과 대상 오류 2건을 구분. 중복을 빼고 ID 1~4 확인 |
| 21초의 경보에서 어떤 값을 표시하나? | [보간과 시각 조인](http://localhost:12345/kr/dbms/query/joins/interpolate/) | ASOF 324, NEAREST 484, 보간 444. 허용 간격을 3초로 낮추면 NULL |
| 파일에서 처음 몇 행만 요청하면 어떻게 되나? | [범위 요청 시각화](http://localhost:12345/kr/dbms/files/read/remote-read/ranges/) | 같은 세 행을 받는 두 조회에서 HTTP 206과 200, 첫 응답과 총 전송량을 구분 |
| 장애가 나면 무엇부터 확인하나? | [Express 조회 제한](http://localhost:12345/kr/dbms/troubleshooting/express-3038/) → [백업과 복원 결과](http://localhost:12345/kr/dbms/cookbook/check-restore/) | 조회가 막힌 동안 사용할 로그와 복원 뒤 원본을 대조할 기준 확인 |

### 탐색과 표시

- [문서 지도](http://localhost:12345/kr/dbms/reference/manual-map/)는 기존 20개 장을 17개 분야로 연결합니다.
- `Ctrl+K` 또는 `⌘+K`로 `보간`, `V$INSERT_ERRORS`, `READ_REMOTE_MAX_SPOOL_BYTES`, `ERR-02393`,
  `42P01`을 찾습니다. 설정·카탈로그·오류 표에서 해당 항목을 고르면 본문으로 이동합니다.
- [SQL 문법도](http://localhost:12345/kr/dbms/sql/grammar/)의 파란 항목을 선택해 관련 문서로 이동합니다.
  좁은 화면에서 확대와 텍스트 문법도 확인합니다.
- [함수 찾기](http://localhost:12345/kr/dbms/sql/functions/)에서 `AVG`를 선택하고 첫 SQL, 문법 형식과 실행 기록을 구분합니다.
  **SQL만 복사**가 있는 기록에서 프롬프트와 출력 행이 제외되는지 확인합니다.
- [버전 안내](http://localhost:12345/kr/dbms/release-notes/)에서 최초 지원, 동작 변경, 지원 종료를 구분합니다.
  예제에 표시한 실행 환경과 기능의 최소 지원 시점도 따로 확인합니다.

## 화면 기록

| 비교할 화면 | 캡처 |
|---|---|
| 첫 화면과 왼쪽 아래 언어 선택 | [영어 첫 화면](../../static/images/dbms/review/home-en.png) · [일본어 첫 화면](../../static/images/dbms/review/home-ja.png) · [모바일 언어 메뉴](../../static/images/dbms/review/menu-mobile-ja.png) |
| 본문과 실습 | [영어 구문도](../../static/images/dbms/review/syntax-en.png) · [일본어 정지 경보](../../static/images/dbms/review/press-mobile-ja.png) · [영어 표본 선택과 SQL](../../static/images/dbms/review/sample-en.png) |

### 한국어 화면

[첫 화면](../../static/images/dbms/review/home.png) ·
[데스크톱 구문도](../../static/images/dbms/review/syntax.png) ·
[모바일 구문도](../../static/images/dbms/review/syntax-mobile.png) ·
[모바일 정지 경보](../../static/images/dbms/review/press-mobile.png) ·
[어두운 모드의 시간 조인](../../static/images/dbms/review/join-dark.png)

![고성능 실시간 데이터베이스 기술 가이드 첫 화면](../../static/images/dbms/review/home.png)

첫 화면에는 [실시간 데이터 흐름 그림](../../static/images/manual/dbms-realtime.svg)을 사용합니다.
[제조·설비 실습](http://localhost:12345/kr/dbms/cookbook/manufacturing/)에 사용한 로봇 사진은 [Mixabest의 KUKA Industrial Robots IR](https://commons.wikimedia.org/wiki/File:KUKA_Industrial_Robots_IR.jpg)입니다.
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 조건과
[전체 사진의 저자·출처](../../data/dbms/photos.yaml)를 함께 확인할 수 있습니다.
