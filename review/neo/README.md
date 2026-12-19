# Machbase Neo 매뉴얼 화면 검수

[한국어](http://localhost:12345/kr/neo/) · [English](http://localhost:12345/neo/) · [日本語](http://localhost:12345/ja/neo/)

로컬 미리보기의 첫 화면과 기능별 본문을 확인하는 순서입니다.
[빌드와 검사 방법](../../tools/neo/README.md)에서 확인 명령을 볼 수 있습니다.

<a id="datasets"></a>

## 실시간 데이터 플랫폼 활용 가이드

[Neo 9.0](http://localhost:12345/kr/neo/)은 수집·분석과 대시보드, [DBMS 9.0](http://localhost:12345/kr/dbms/)은
테이블 설계와 SQL, 운영·복구에서 시작합니다. 공통 표본의 기준일은 2026-01-01 UTC입니다.
[예제 전체](../../static/assets/examples/all.zip)에서 여섯 폴더를 한 번에 받을 수 있습니다.

| 분야 | Neo 실습 | DBMS SQL | 확인할 값 | 화면 | 자료 |
|---|---|---|---|---|---|
| 제조·설비 | [펌프 진동](http://localhost:12345/kr/neo/cookbook/manufacturing/) | [정지 전 ASOF](http://localhost:12345/kr/dbms/cookbook/manufacturing/#analyze) | 8건, 3.5초 정지 직전 7.8 mm/s | [그래프](../../static/images/neo/review/sample-manufacturing.png) | [ZIP](../../static/assets/examples/manufacturing.zip) |
| 금융·시장 데이터 | [체결과 호가](http://localhost:12345/kr/neo/cookbook/finance/) | [분봉과 VWAP](http://localhost:12345/kr/dbms/cookbook/finance/#analyze) | 12건, 첫 분봉 100·104·98·102, 거래량 6, VWAP 101, 전체 VWAP 102.222222 | [그래프](../../static/images/neo/review/sample-finance.png) | [ZIP](../../static/assets/examples/finance.zip) |
| IT·인프라 | [서버와 API 오류](http://localhost:12345/kr/neo/cookbook/it/) | [직전 부하](http://localhost:12345/kr/dbms/cookbook/it/#analyze) | API_01 8건 중 오류 2건, 오류율 25%, 최대 610 ms | [그래프](../../static/images/neo/review/sample-it.png) | [ZIP](../../static/assets/examples/it.zip) |
| 에너지 | [전력 피크](http://localhost:12345/kr/neo/cookbook/energy/) | [누락과 초기화](http://localhost:12345/kr/dbms/cookbook/energy/#analyze) | 6건, 0.6 kWh, 01:00 누락, 01:01은 0 kW | [그래프](../../static/images/neo/review/sample-energy.png) | [ZIP](../../static/assets/examples/energy.zip) |
| 자동차·물류 | [경로와 급제동](http://localhost:12345/kr/neo/cookbook/mobility/) | [정차 시간](http://localhost:12345/kr/dbms/cookbook/mobility/#analyze) | 9건, 550 m, 정차 30초, 평균 24.75 km/h | [그래프](../../static/images/neo/review/sample-mobility.png) | [ZIP](../../static/assets/examples/mobility.zip) |
| 로봇·Physical AI | [두 주기 재생](http://localhost:12345/kr/neo/cookbook/robotics/) | [센서 정렬과 배열](http://localhost:12345/kr/dbms/cookbook/robotics/#analyze) | 8건, 단계 2에서 J1 60° → 85°, 최대 토크 6 N·m | [그래프](../../static/images/neo/review/sample-robotics.png) | [ZIP](../../static/assets/examples/robotics.zip) |

[영어 분봉](../../static/images/neo/review/sample-finance-en.png) ·
[일본어 로봇 관절](../../static/images/neo/review/sample-robotics-ja.png) ·
[모바일 전력량](../../static/images/neo/review/sample-energy-mobile-dark.png) ·
[DBMS SQL 결과](../../static/images/dbms/review/ohlc.png)

### 재현 순서

1. Neo 홈에서 분야를 선택합니다. 브라우저의 그래프를 조작한 뒤 새 탭에서 `preview.dsh`를 열어 원본과 비교합니다.
2. 빈 실습 DB에서 `setup.sql`을 실행합니다. 전송을 확인하려면 별도 빈 DB에 `schema.sql`만 실행하고
   CSV·JSON·MQTT 중 한 가지로 입력합니다. HTTP 파일은 밀리초, MQTT 파일은 나노초입니다.
3. `verify.sql`의 건수와 지표를 확인하고 `dashboard.dsh`에서 동일 시각의 값을 확인합니다.
   `analysis.sql`과 `detail.sql`은 DBMS의 결과표와 대조합니다.
4. `process.tql`과 `example.js`에서 같은 조건으로 추린 건수를 비교합니다.
   `api.tql`을 각 분야의 폴더에 저장한 뒤 `NEO_TOKEN`을 설정해 `client.py`를 실행합니다.
5. `summary.tql` 실행 후 `history.sql`로 실행 시각과 지표를 확인합니다. 시험한 타이머는 중지합니다.
   운영 서버에 등록할 필요가 없습니다.

### 검증 범위

- 공통 표본의 여섯 실습을 SQL, HTTP CSV, HTTP JSON, MQTT CSV로 각각 독립 입력해 24가지 경로의 건수와 지표를 대조했습니다.
  JSH 필터 건수는 표 순서대로 2, 1, 2, 2, 2, 1건입니다.
- Neo 웹 UI에서 `preview.dsh` 6개를 열었습니다. 저장 데이터를 읽는 `dashboard.dsh` 6개는 같은 UI에
  실습 DB의 패널 쿼리 응답만 연결했습니다. 각각의 차트 이미지가 미리보기와 일치했습니다.
- Timer는 임시 테스트 DB에서 1분 간격을 해석하고 실행 함수를 직접 두 번 호출해 기록을 확인했습니다.
  중지 후 등록 목록에서 사라지는 것까지 확인했습니다. 실제 서버의 주기 작업을 등록하지 않았습니다.
- Chromium에서 두 제품의 실습 36쪽을 320px와 1,440px로 조작하고 자바스크립트를 끈 320px 화면에서 표를 점검했습니다.
  7개 아카이브의 HTTP 응답과 저장소 파일이 일치했습니다. 외부 지도 타일과 동영상 재생은 검사에서 제외했습니다.
- 실행 환경과 빌드 구분은 [DBMS 검증 기록](../dbms/verification.md#realtime)에 있습니다.

## 기존 펌프 실습

1. [첫 대시보드](http://localhost:12345/kr/neo/getting-started/first-dashboard/)에서
   [완성 파일](../../static/assets/industrial/pump-preview.dsh)을 열면 테이블 없이 측정값 8건이 표시됩니다.
   **Create New**와 이전 카드 화면에서 모두 새 탭을 사용할 수 있습니다.
2. [수집](http://localhost:12345/kr/neo/ingestion/)과 [저장](http://localhost:12345/kr/neo/storage/)은
   같은 `EDGE_PUMP`를 사용합니다. 입력은 CSV 전송과 준비 SQL 중 하나만 선택하세요.
3. [펌프 Cookbook](http://localhost:12345/kr/neo/cookbook/pump/)에서 3초를 고르고 4초와 8초 집계를 비교합니다.
   [DBMS 기술 가이드](http://localhost:12345/kr/dbms/getting-started/pump/)도 같은 표본을 사용합니다.
4. [분석](http://localhost:12345/kr/neo/analysis/)에서 별도 합성 파형을 FFT로 확인합니다.
   대시보드의 1초 간격 요약값과 원파형의 5 ms 표본을 구분합니다.

[첫 대시보드 화면](../../static/images/neo/review/pump-start.png) · [모바일 그래프](../../static/images/neo/review/pump-mobile.png) · [예제 16개와 실행 안내](../../static/assets/industrial/field-guide.zip)

### 검증 결과

| 경로 | 확인한 값 |
|---|---|
| Neo 웹 UI에서 미리보기 SQL과 대시보드 열기 | UTC 00:00:03, 7.800 mm/s |
| HTTP CSV와 MQTT 토픽 | PUMP_07은 8건, PUMP_08은 1건 |
| DBMS에서 machsql로 입력과 재조회 | 8건, 평균 3.25, 최대 7.8, 전후 차이 +5.5와 -3.7 |
| 4초 구간 평균 | 3.65와 2.85 |
| TQL 필터, JSH, Python HTTP 클라이언트 | 필터 2건, JSH 최고값 7.8, Python 출력 8 7.8 |
| FFT 합성 신호 | 약 16.04 Hz와 32.08 Hz |
| 자동화 예제 | TQL을 한 번 실행해 LOG 테이블에 점검 한 건 기록. 반복 작업은 등록하지 않음 |
| 독립 TQL 실습 | 전력량 0.30 kWh, 기준 이상 전류 2건, STOP 08:02 |

## 화면별 확인 순서

| 동작 | 확인할 내용 | 화면 |
|---|---|---|
| 시작하기와 다운로드 | 공통 버전, 데이터 흐름 그림, 분야별 실습 6개와 작업별 안내 6개 | [한국어](../../static/images/neo/review/home-kr.png) · [영어](../../static/images/neo/review/home-en.png) · [일본어](../../static/images/neo/review/home-ja.png) |
| [쇼케이스](http://localhost:12345/kr/neo/showcases/) | 20개 사례의 그림과 제목, 분야별 필터와 상세 문서 이동 | [목록](../../static/images/neo/review/showcases.png) · [모바일](../../static/images/neo/review/showcases-mobile.png) |
| [SQL 에디터](http://localhost:12345/kr/neo/getting-started/sql-editor/#named-arg-types) | Named Args의 타입과 별칭, 시간대, 부호 없는 정수의 허용 범위 | [타입 지정 화면](../../static/images/neo/review/named-args.png) |
| [HTTP 쿼리](http://localhost:12345/kr/neo/api-http/query/) | Python 탭 선택 후 다른 언어별 예제 그룹의 선택 상태, 코드 복사, 표의 가로 스크롤 | [데스크톱](../../static/images/neo/review/query-kr.png) · [모바일](../../static/images/neo/review/query-mobile.png) |
| [TQL](http://localhost:12345/kr/neo/tql/) | 왼쪽 아래의 언어 선택기와 현재 페이지, 밝은 모드와 어두운 모드 전환 | [일본어 메뉴](../../static/images/neo/review/menu-ja.png) · [다크 모드](../../static/images/neo/review/tql-dark.png) |
| [차트](http://localhost:12345/kr/neo/tql/chart/) | 차트 카드를 선택해 예제로 이동하고 줄 번호 없이 코드를 복사 | [갤러리](../../static/images/neo/review/charts.png) |
| 검색 | `Ctrl+K` 또는 `⌘+K`로 `MQTT` 검색. 이어서 `V$INSERT_ERRORS`를 입력하고 전체 매뉴얼로 바꿔 같은 검색어로 DBMS 참조 확인 | [검색 창](../../static/images/neo/review/search-en.png) |

## SQL 안내 통합

- 첫 화면과 왼쪽의 **SQL DBMS(통합) ↗** 링크는 [통합 SQL 레퍼런스](http://localhost:12345/kr/dbms/sql/)로 이동합니다.
  다른 언어에서도 같은 언어의 레퍼런스가 열립니다.
- **저장과 SQL → SQL 에디터**에서는 [실행과 결과 확인](http://localhost:12345/kr/neo/getting-started/sql-editor/),
  Named Args, 차트, CSV 다운로드와 에디터 단축 명령을 확인할 수 있습니다.
- 검색 창에서 `SQL`을 입력하면 Neo에서는 에디터 안내가, 전체 매뉴얼에서는 통합 SQL 레퍼런스가 먼저 표시됩니다.
- [이전 Named Args 링크](http://localhost:12345/kr/neo/sql/#named-args-사용)와
  [이전 TAG 통계 링크](http://localhost:12345/kr/neo/sql/tag-stat/)로 각각 새 페이지의 해당 절을 확인합니다.
  이전 HTML 8개와 절 138개씩 세 언어에서 총 438개 주소를 검사했습니다.
- [타입 지정](http://localhost:12345/kr/neo/sql/#named-args에-타입-지정하기)과
  [데이터 수정](http://localhost:12345/kr/neo/sql/#데이터-수정) 북마크는 에디터의 해당 절을 엽니다.
  [SQL 가이드](http://localhost:12345/kr/neo/sql/#sql-가이드)는 관련 DBMS 문서 목록을 엽니다.

## 실습과 운영 설정 확인

- [같은 인자로 수정과 삭제](http://localhost:12345/kr/neo/getting-started/sql-editor/#modify-data)에서
  실습용 TAG 테이블을 사용합니다. 각 블록 전체를 선택해 실행하고 처음에는 0건, 수정 후에는
  `1.61` 한 건, 삭제 후에는 0건인지 확인합니다. 삽입 직후 `TABLE_FLUSH`를 실행하는 단계가 포함됩니다.
- [TQL named()](http://localhost:12345/kr/neo/tql/src/#named)의 출력은 `1793577127279628041`입니다.
- [설정 파일 우선순위](http://localhost:12345/kr/neo/operations/server-config/#config-source)에서
  `--config`와 `--config-dir`을 비교합니다. [명령줄](http://localhost:12345/kr/neo/operations/command-line/)에서는
  TCP keepalive와 HTTP 시간 제한의 적용 시점을 확인합니다.
- [JSON 쓰기](http://localhost:12345/kr/neo/api-http/write/#json)는 필드 순서와 재전송 시 중복 위험을,
  [웹 UI 파일 쓰기](http://localhost:12345/kr/neo/api-http/ui-api/#파일-쓰기)는 업로드 중단 시 대상 파일의 상태를 설명합니다.
- Neo와 DBMS 모두 9.0을 표시합니다. JSON 스트리밍과 HTTP 시간 제한도 9.0으로 표기합니다.
  다운로드에는 실제 공개된 패키지 태그 `v8.7.4`를 사용했습니다.

## 확인 범위

- 기존 Neo 230쪽에서 SQL 문서 8쪽을 통합하고 에디터 사용법 1쪽을 추가했습니다.
  작업별 가이드 15쪽과 분야별 실습 6쪽을 더해 언어별 244쪽, 총 732쪽의 HTML 경로와 Markdown을 대조했습니다.
  화면 너비 5종에서 3,660회 렌더링했습니다.
  초안은 공개 검사에서 제외합니다.
- 세 언어의 코드 블록 6,738개, 탭 그룹 285개, 탭 942개, 수식 60개와 Mermaid 도식 24개를 점검합니다.
  같은 문서의 절을 다른 두 언어로 바꾸는 연결은 10,704건입니다.
- 기존에 누락된 타이머 아이콘 4개와 액체 차트 GIF 2개를 저장소 이력에서 복원했습니다.
  세 언어에서 해당 파일을 참조하는 곳은 총 21곳입니다.
- 쇼케이스 목록은 로컬 그림을 사용합니다. 상세 문서의 기존 YouTube 링크를 유지합니다.
  외부 동영상의 실제 재생은 자동 검사 범위에서 제외합니다.
- 첫 화면은 [대시보드 그림](../../static/images/manual/neo-realtime.svg)을 사용합니다.
  제조 사례의 사진 출처는 [사진 정보](../../data/dbms/photos.yaml)에 있습니다.

![Machbase Neo 한국어 첫 화면](../../static/images/neo/review/home-kr.png)
