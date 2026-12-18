# DBMS 통합v2 다국어 검수 안내

Machbase 9.0을 에지에서 동작하는 산업용 데이터 플랫폼으로 소개합니다.
장비 곁에서 측정값과 작업 기록을 연결하고, 정비 문서에서 근거를 찾는 과정을 세 언어로 따라갈 수 있습니다.
각 언어에는 **기존 통합본 354쪽과 통합v2 549쪽**이 함께 있습니다.

## 두 매뉴얼 열기

아래 주소는 현재 브랜치의 로컬 미리보기용입니다. 다른 포트를 사용하면 주소의 포트만 바꿉니다.

```bash
hugo server -D --bind 127.0.0.1 --port 12345
```

| 언어 | 통합v2 | 기존 통합본 | 원문 대응표 | 실습 결과표 |
|---|---|---|---|---|
| 한국어 | [DBMS(통합v2)](http://localhost:12345/kr/dbms-v2/) | [DBMS(통합)](http://localhost:12345/kr/dbms/) | [354개 원문](migration.csv) | [496개 항목](examples.csv) |
| English | [DBMS(Unified v2)](http://localhost:12345/dbms-v2/) | [DBMS(Unified)](http://localhost:12345/dbms/) | [354 source pages](migration-en.csv) | [496 checks](examples-en.csv) |
| 日本語 | [DBMS(統合v2)](http://localhost:12345/ja/dbms-v2/) | [DBMS(統合)](http://localhost:12345/ja/dbms/) | [原文 354 件](migration-ja.csv) | [確認結果 496 件](examples-ja.csv) |

**언어 선택은 왼쪽 메뉴 맨 아래**에 있습니다. 작은 화면에서는 왼쪽 위의 메뉴 버튼으로 엽니다.
다른 언어를 고르면 같은 문서가 열립니다. 절 링크로 이동한 뒤 언어를 바꾸면 대응하는 절로 이동합니다.
실습의 선택값도 유지하므로 같은 그래프를 다른 언어로 비교할 수 있습니다.
JavaScript를 끄면 언어 선택으로 같은 문서를 열 수 있습니다. 절 위치와 실습값을 유지하려면 JavaScript가 필요합니다.

대응표에서 원문별 대표 경로와 추가 설명, 버전 표지 수를 찾을 수 있습니다.
실습 결과표에는 예제 위치, 사용한 입력 또는 파일, 관찰한 결과와 의도한 오류가 있습니다.
CSV의 경로 앞에 `http://localhost:12345`를 붙여 엽니다. 기존 문서를 옮긴 페이지에는 같은 언어의
원문으로 이동하는 비교 링크도 있습니다.

- [설치본, 검증 결과, 확인 범위](verification.md)
- [다시 검사하는 방법](../../tools/dbms-v2/README.md)

## 언어를 바꿔 볼 만한 곳

| 확인할 동작 | 경로 | 기대 결과 |
|---|---|---|
| 이벤트 수신 조건 유지 | [한국어 PRESS-07](http://localhost:12345/kr/dbms-v2/getting-started/press-incident/#비교할-세-관측) | 수신 시각을 `10:00:03`으로 바꾸고 영어·일본어로 전환합니다. 같은 절과 79°C가 유지됩니다. |
| 검색어에 따른 순위 | [English](http://localhost:12345/dbms-v2/ai-search/search-indexes/#hybrid-rank) · [日本語](http://localhost:12345/ja/dbms-v2/ai-search/search-indexes/#hybrid-rank) | 6행 예제에서 영문 `pump`는 1·2·6, 일문 `ポンプ`는 2·1·6 순으로 하이브리드 검색됩니다. 두 표의 텍스트 순위와 합산식을 비교합니다. |
| 그래프에서 선택한 SQL 복사 | [日本語 MINMAX](http://localhost:12345/ja/dbms-v2/query/subsample/minmax/) | 방법을 UNIFORM으로 바꾸고 목표를 8로 지정합니다. 영어로 바꾼 뒤 제목, 남은 점 수, 복사한 SQL의 `uniform(8)`을 확인합니다. |
| 설정 이름으로 검색 | [영어 설정 문서](http://localhost:12345/dbms-v2/reference/configuration/configuration/?find=READ_REMOTE_MAX_SPOOL_BYTES) | 표의 항목으로 이동합니다. 언어를 바꿔도 같은 속성을 찾을 수 있습니다. |
| 준비 파일과 실습 본문 대조 | [English](http://localhost:12345/dbms-v2/query/#exercise-setup) · [日本語](http://localhost:12345/ja/dbms-v2/query/#exercise-setup) | 해당 언어의 ZIP을 받습니다. 실행 순서와 `NN.sql`, `NN.json`을 같은 번호의 본문 예제와 대조합니다. |

## 먼저 확인할 여섯 장면

| 독자의 질문 | 확인할 경로 | 기대하는 결과 |
|---|---|---|
| 설비 데이터로 어떤 일을 할 수 있나? | [에지 산업용 데이터 플랫폼](http://localhost:12345/kr/dbms-v2/getting-started/edge-platform/) → [PRESS-07 정지 조사](http://localhost:12345/kr/dbms-v2/getting-started/press-incident/) | 측정과 수신의 차이로 72°C와 79°C를 설명하고 작업 21과 모델 MX7의 문서 연결 |
| 처음 접속해 값을 확인하려면? | [처음 시작하기](http://localhost:12345/kr/dbms-v2/getting-started/) → 첫 센서 → 두 모터 → Python | 한 번 입력한 다섯 행을 같은 계정으로 조회하고 두 모터의 건수·최저·최고 비교 |
| 적재 전에 거부 행을 알 수 있나? | [오류 행 찾기](http://localhost:12345/kr/dbms-v2/cookbook/validate-csv/) → [정상 행부터 반영](http://localhost:12345/kr/dbms-v2/ingestion/validate-load/#load) | 같은 세션에서 읽기 오류 1건과 대상 오류 2건을 구분. 중복을 빼고 ID 1~4 확인 |
| 21초의 경보에서 어떤 값을 표시하나? | [보간과 시각 조인](http://localhost:12345/kr/dbms-v2/query/joins/interpolate/) | ASOF 324, NEAREST 484, 보간 444. 허용 간격을 3초로 낮추면 NULL |
| 파일에서 처음 몇 행만 요청하면 어떻게 되나? | [범위 요청 시각화](http://localhost:12345/kr/dbms-v2/files/read/remote-read/ranges/) | 같은 세 행을 받는 두 조회에서 HTTP 206과 200, 첫 응답과 총 전송량을 구분 |
| 장애가 나면 무엇부터 확인하나? | [Express 조회 제한](http://localhost:12345/kr/dbms-v2/troubleshooting/express-3038/) → [백업과 복원 결과](http://localhost:12345/kr/dbms-v2/cookbook/check-restore/) | 조회가 막힌 동안 사용할 로그와 복원 뒤 원본을 대조할 기준 확인 |

### 탐색과 표시

- [문서 지도](http://localhost:12345/kr/dbms-v2/reference/manual-map/)는 기존 20개 장을 17개 분야로 연결합니다.
- `Ctrl+K` 또는 `⌘+K`로 `보간`, `V$INSERT_ERRORS`, `READ_REMOTE_MAX_SPOOL_BYTES`, `ERR-02393`,
  `42P01`을 찾습니다. 설정·카탈로그·오류 표에서 해당 항목을 고르면 본문으로 이동합니다.
- [SQL 문법도](http://localhost:12345/kr/dbms-v2/sql/grammar/)의 파란 항목을 선택해 관련 문서로 이동합니다.
  좁은 화면에서 확대와 텍스트 문법도 확인합니다.
- [함수 찾기](http://localhost:12345/kr/dbms-v2/sql/functions/)에서 `AVG`를 선택하고 첫 SQL, 문법 형식과 실행 기록을 구분합니다.
  **SQL만 복사**가 있는 기록에서 프롬프트와 출력 행이 제외되는지 확인합니다.
- [버전 안내](http://localhost:12345/kr/dbms-v2/release-notes/)에서 최초 지원, 동작 변경, 지원 종료를 구분합니다.
  예제에 표시한 실행 환경과 기능의 최소 지원 시점도 따로 확인합니다.

## 화면 기록

| 비교할 화면 | 캡처 |
|---|---|
| 첫 화면과 왼쪽 아래 언어 선택 | [영어 첫 화면](../../static/images/dbms-v2/review/home-en.png) · [일본어 첫 화면](../../static/images/dbms-v2/review/home-ja.png) · [모바일 언어 메뉴](../../static/images/dbms-v2/review/menu-mobile-ja.png) |
| 본문과 실습 | [영어 구문도](../../static/images/dbms-v2/review/syntax-en.png) · [일본어 정지 경보](../../static/images/dbms-v2/review/press-mobile-ja.png) · [영어 표본 선택과 SQL](../../static/images/dbms-v2/review/sample-en.png) |

### 한국어 화면

[첫 화면](../../static/images/dbms-v2/review/home.png) ·
[데스크톱 구문도](../../static/images/dbms-v2/review/syntax.png) ·
[모바일 구문도](../../static/images/dbms-v2/review/syntax-mobile.png) ·
[모바일 정지 경보](../../static/images/dbms-v2/review/press-mobile.png) ·
[어두운 모드의 시간 조인](../../static/images/dbms-v2/review/join-dark.png)

![에지에서 시작하는 산업용 데이터 플랫폼 첫 화면](../../static/images/dbms-v2/review/home.png)

화면에 사용한 로봇 사진은 [Mixabest의 KUKA Industrial Robots IR](https://commons.wikimedia.org/wiki/File:KUKA_Industrial_Robots_IR.jpg)입니다.
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 조건과
[전체 사진의 저자·출처](../../data/dbms-v2/photos.yaml)를 함께 확인할 수 있습니다.
