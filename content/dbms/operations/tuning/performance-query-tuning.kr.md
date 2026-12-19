---
type: dbms
title: "조회 실행 계획과 시계열 분석 비용"
weight: 50
toc: true
description: "조회 조건을 바꾸면 읽는 행뿐 아니라 결과값도 달라질 수 있습니다. 실행 계획과 결과를 함께 확인하는 사례를 선택하세요."
aliases:
  - /dbms/performance-tuning/performance-query-tuning/
  - /dbms/performance-tuning/query-analysis/
  - /dbms-9.0/performance-tuning/performance-query-tuning/
  - /dbms-9.0/performance-tuning/query-analysis/
---

{{< dbms_since >}}

{{< sql_syntax name="explain" >}}

| 지금 필요한 점검 | 먼저 볼 항목 |
|---|---|
| 특정 오류 코드만 조회해도 느림 | [LOG 인덱스 예제](#검증-가능한-예제), [EXPLAIN 해석](#explain-사용) |
| 테이블을 결합하면 행 수가 달라짐 | [INNER JOIN 키](#다중-inner-join의-연결-조건), [SPLICE의 직전 관측](#splice-plan) |
| 보간 대상이 적어도 읽기량이 많음 | [정수 복합 키](#interpolate-key-cost), [TAG 시간 인덱스](#tag-interpolate-plan) |
| 윈도 함수 정렬과 메모리 문제 | [집계 프레임](#window-frame-cost), [긴 TEXT 키](#text-window-memory) |
| 뒤쪽 페이지가 느려짐 | [인덱스 순서와 LIMIT](#transaction-인덱스-순서와-limit) |
| 하위 설비를 찾는 계층 탐색 | [재귀 CTE와 TAG 결합](#재귀-cte의-실행-계획) |
| 파일의 작은 일부를 읽는데 오래 걸림 | [파일 열기, 변환, 조회 단계](#dfq-파일-조회의-비용) |

종료 조건이나 시간 필터를 고치기 전에 장비, 기간, 입력 행 수와 기대 결과를 기록합니다.
같은 데이터, 조건과 동시성에서 변경 전후의 실행 시간과 결과 건수를 비교합니다.

## 핵심 원칙

1. TAG와 LOG 조회는 필요한 시간 범위를 먼저 제한합니다.
2. 반환할 컬럼만 선택하고 무제한 `SELECT *`를 피합니다.
3. 자주 사용하는 동등 및 범위 조건과 JOIN 키에 적합한 인덱스를 검토합니다.
4. 반복되는 장기 TAG 집계에는 ROLLUP을 사용합니다.
5. 힌트나 설정 속성 변경 전에 `EXPLAIN`으로 실행 계획을 확인합니다.
6. 평균값뿐 아니라 지연 분포, 읽은 행, CPU와 I/O, 동시 쿼리 영향을 기록합니다.

## 검증 가능한 예제

최근 1분 동안 오류 코드 1001이 발생한 설비를 조회합니다. 아래는 테이블과 인덱스를 만들고
삭제하므로 이름이 겹치지 않는 전용 실습 DB에서 실행하세요. 시간 조건은 서버가 기록한
`_ARRIVAL_TIME`에 적용합니다.

```sql
CREATE LOG TABLE perf_event_demo (
    device_id VARCHAR(32),
    level     VARCHAR(16),
    code      INTEGER,
    message   VARCHAR(100)
);

CREATE INDEX idx_perf_event_code
ON perf_event_demo(code) INDEX_TYPE LSM;

INSERT INTO perf_event_demo VALUES ('DEV-01', 'WARN', 1001, 'temperature high');
INSERT INTO perf_event_demo VALUES ('DEV-02', 'INFO', 1000, 'started');
EXEC TABLE_FLUSH(perf_event_demo);

EXPLAIN
SELECT device_id, level, message
FROM perf_event_demo
WHERE code = 1001
  AND _ARRIVAL_TIME >= NOW - 60000000000;

SELECT device_id, level, message
FROM perf_event_demo
WHERE code = 1001
  AND _ARRIVAL_TIME >= NOW - 60000000000;

DROP TABLE perf_event_demo;
```

입력 직후 두 행이 시간 조건 안에 있다면 `DEV-01`, `WARN`, `temperature high` 한 행이
나옵니다. `DEV-02`는 오류 코드가 1000이라 제외됩니다. 단계별로 실행하면서 1분 넘게 지났다면
조건을 만족하는 행이 없을 수 있습니다. 마지막 DROP은 이 실습에서 만든 테이블에만 실행합니다.

작은 표본에서 인덱스 스캔이 항상 더 빠르다고 결론 내리지 않습니다. 운영과 유사한 데이터
분포와 조건 선택도로 인덱스 생성 전후를 비교합니다.

<a id="performance-tuning-select"></a>
<a id="select-join-optimizer"></a>

## SELECT와 JOIN

- 큰 원본 테이블은 시간과 키 조건으로 먼저 범위를 줄입니다.
- 새 조인 키의 자료형과 길이는 전체 값 범위에 맞춰 일관되게 설계합니다. 기존 정수 키는 [보간 조인 조건](#interpolate-key-cost)을 확인한 뒤 변환 여부를 결정합니다.
- WHERE 조건을 함수로 감싸 인덱스 범위를 사용할 수 없게 만드는지 확인합니다.
- OUTER JOIN을 INNER JOIN으로 바꾸기 전에 일치하는 행이 없는 장비가 결과에서 빠지는지 확인합니다.
- 결과 순서가 필요하면 `ORDER BY`를 명시합니다.
- 페이지 나누기는 큰 OFFSET보다 업무 키와 시간을 이용한 이어 읽기를 검토합니다.

옵티마이저가 SQL에 적힌 테이블 순서를 그대로 따른다고 가정하지 마십시오. 조인 순서를
강제하는 힌트는 통계와 데이터 분포가 달라졌을 때 역효과가 날 수 있으므로 실행 계획과 결과를
함께 검증합니다.

[TAG 테이블의 보간 조회](#tag-interpolate-plan) ·
[TAG 테이블에서 특정 센서의 값 보간하기](/kr/dbms/query/joins/interpolate/#tag-interpolation)

### 다중 INNER JOIN의 연결 조건

새 테이블마다 앞선 어느 입력과 어떤 키로 연결되는지 확인합니다. 예를 들어 ID가 같은 행이 한쪽에 2개, 다른 쪽에 3개이면 ID만 비교할 때 6개 조합이 나옵니다. 실제
관계가 장비 키까지 요구하면 그 조건도 포함하세요. 필터를 옮길 때는 미매칭 행을 유지해야 하는 OUTER JOIN의 결과를 확인합니다.
[다중 INNER JOIN에서 앞선 테이블 참조하기](/kr/dbms/sql/syntax/select-syntax/#multi-inner-join)

### 보간 조인의 키 분포와 실행 비용 {#interpolate-key-cost}

[공장별 장비 보간](/kr/dbms/query/joins/interpolate/#factory-device)처럼 실제 식별에 필요한 키를 모두 지정합니다. 공장마다
같은 장비 번호를 쓴다면 장비 번호만으로 조인할 때 다른 공장의 측정값이 섞일 수 있습니다.

| 일반 메모리 탐색 조건 | 확인할 내용 |
|---|---|
| 키가 여러 장비에 분산 | 직접 정수 동등 비교로 후보를 좁힐 수 있습니다. |
| 정수 복합 키 | 모든 조건이 `AND`로 연결된 정수 컬럼 등식이면 여러 키를 함께 활용할 수 있습니다. |
| 한 키에 집중 | 후보 범위가 여전히 클 수 있습니다. [UTC 시계 검증](/kr/dbms/query/provenance/#interpolate-clock)을 반복하는 비용은 줄어들 수 있습니다. |

`ON` 안의 계산식이나 실수·DECIMAL 혼합 조건에는 동일한 최적화를 가정하지 마세요.
[파생 입력](/kr/dbms/query/joins/interpolate/#derived-integer-key)에서 계산한 정수 컬럼의 직접 비교와 구분하세요. TAG
직접 탐색과 시간 인덱스 재탐색은 [별도 조건](#tag-interpolate-plan)을 따릅니다.

### 같은 키에 관측이 집중될 때 {#splice-cost}

SPLICE JOIN에서 한 장치의 관측이 많으면 양쪽의 행 수와 키별 행 수를 함께 확인합니다. 같은 행 수라도 한 키에 몰린 경우와 여러 키에 고르게 퍼진 경우의 비교 비용이
다릅니다.

1. 장치 ID의 자료형을 맞추고 `ON a.k = b.k`처럼 컬럼을 직접 비교합니다. 장치를 구분하는 데 필요한 조건은 모두 유지합니다.
2. [단일 키 최적화](/kr/dbms/query/joins/splice/#key-cost)는 반복 비교를 줄입니다. 키 분류와 시간순 정렬에는 여전히 메모리와
시간이 필요합니다.
3. 출처 추적이나 명시적 시계가 필요하면 같은 설정에서 비교하세요. 출력 행 수와 직전 관측값을 대조하고 전체 시간을 잴 때 결과 수신과 화면 출력의 포함 여부를 맞춥니다.

## EXPLAIN 사용

`EXPLAIN`은 쿼리를 실행하지 않고 실행 계획을 확인합니다. `EXPLAIN FULL`은 실제 질의를 실행하므로 운영 부하가 없는 제한된 환경에서 사용합니다.

실행 계획에서는 다음을 확인합니다.

| 항목 | 질문 |
|------|------|
| 대상 테이블 | 의도한 테이블과 뷰가 선택됐는가 |
| 스캔 종류 | 조건과 인덱스에 맞는 접근 경로인가 |
| 시간 범위 | TAG와 LOG 파티션 범위가 제한되는가 |
| JOIN | 입력 행이 큰 상태에서 불필요한 조인이 수행되는가 |
| 정렬과 집계 | 큰 중간 결과를 저장하거나 정렬하는가 |

버전마다 달라질 수 있는 내부 객체 ID나 실행 계획 전체 문자열을 자동 검사의 고정값으로
사용하지 않습니다. 테이블 이름, 스캔 종류, 주요 조건식처럼 의미가 안정적인 항목을
검사합니다.

<a id="performance-cte"></a>

### 윈도 함수 처리 시간 확인하기 {#window-timing}

[윈도 집계 실습 파일](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[06-explain.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/06-explain.sql)

ZIP을 DB 서버의 빈 `/srv/dfq/window-aggregate` 디렉터리에 풉니다. 경로가 다르면 `READ`의 경로를 바꾸세요. `WIN4718`이 없는 실습 DB에서
`06-explain.sql` 또는 아래 SQL을 실행합니다. 1부터 10,000까지 순차적으로 저장하고 5,011행을 대상으로 비교합니다.

```sql
CREATE LOG TABLE WIN4718 (K INTEGER, TS DATETIME);
INSERT INTO WIN4718 SELECT id, FROM_TIMESTAMP(id*1000000000)
FROM READ('/srv/dfq/window-aggregate/window.csv','format=csv','header=true','type.id=LONG');
EXEC TABLE_FLUSH(WIN4718);
EXPLAIN FULL SELECT K,LAG(K,1) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,SUM(K) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,COUNT(*) OVER() AS VAL FROM WIN4718 WHERE K<=5011;
```

실행 계획에서 `CURSOR_FETCH_WINDOW_SORT` 행의 `ACCUM(ms)`를 비교합니다. 이 시간에는 정렬된 순서로 행을 가져오는 작업도 포함됩니다. 집계 계산만
걸린 시간이나 전체 SQL의 경과 시간과 구분하세요.

같은 입력에 윈도 함수를 하나씩 적용합니다. 각 쿼리를 한 번 예열한 뒤 세 번 이상 실행해 중앙값을 비교하세요. 상한을 500, 1,000, 2,000, 5,011,
10,000으로 바꿀 때는 세 문장에 같은 값을 적용합니다.

결과를 확인하려면 `EXPLAIN FULL`을 빼고 SELECT 끝에 `ORDER BY K`를 붙입니다. 다음 표는 1부터 N까지 빠짐없이 한 번씩 저장한 경우입니다.

| 함수 | K번째 행 | K = N = 5,011 |
|---|---|---:|
| `LAG(K, 1)` | 첫 행은 NULL, 이후 K − 1 | 5,010 |
| `SUM(K)` | K × (K + 1) ÷ 2 | 12,557,566 |
| `COUNT(*)` | N | 5,011 |

비교를 마친 경우에만 실습 데이터를 정리합니다.

```sql
DROP TABLE WIN4718;
```

### SPLICE JOIN의 범위 탐색과 직전 관측 {#splice-plan}

[반복 키 비교를 줄이는 처리](#splice-cost)와 입력 시간 범위를 줄이는 처리는 별개입니다. 두 테이블을 단일 컬럼 동등 조건으로 직접 연결하고 `WHERE`에서 `=`
또는 `IN`으로 대상 키를 지정하고 양쪽 시간축에 상한과 하한을 모두 지정하면 범위 탐색을 사용할 수 있습니다.

시작 직전의 상태를 구하기 위해 키마다 직전 관측 시각의 모든 후보도 읽습니다. 같은 시각의 행은 TIE 규칙으로 대표를 정하는 데 필요합니다. 이 후보들은 초기 상태를 제공하며
별도 사건으로 출력되지 않습니다.

`EXPLAIN`의 `SPLICE JOIN (BOUNDED INPUT, PREDECESSOR)`는 입력 범위가 제한되었다는 뜻입니다. 실제 인덱스 사용은 하위 테이블의
`KEY RANGE`와 `INDEX SCAN`을 확인합니다. `EXPLAIN FULL`은 실제로 쿼리를 실행합니다. TAG는 `SM_CURSOR_READ_FETCH`, LOG는
`SM_CURSOR_READ`도 확인하세요. [필터 위치에 따른 차이](/kr/dbms/query/joins/splice/#splice-range)

### 보간 조인 실행 계획 비교

양쪽이 파생 입력인 쿼리는 `EXPLAIN`에 같은 `TIME JOIN`, `INLINE VIEW`, `FULL SCAN`이 표시되어도 실제 후보 비교 비용이 달라질 수 있습니다.
계획의 이름만으로 `ON` 평가 횟수를 알 수 없습니다.

입력 행 수와 키별 분포를 확인하고 정확 일치와 실제 보간을 구분해 비교합니다. 같은 시계 설정에서 결과 행 수와 값을 먼저 확인한 뒤, 전체 결과 수신을 포함한 실행 시간과
메모리 사용량을 반복 측정하세요.

### TAG 테이블의 보간 조회 {#tag-interpolate-plan}

[기본 실습](/kr/dbms/query/joins/interpolate/#endpoint-range)에서 `EXPLAIN FULL`로 오른쪽 TAG 테이블의 시간
인덱스 탐색을 확인합니다. 실제로 SQL을 실행하므로 먼저 작은 입력으로 시작합니다.

| 실행 계획 | 확인할 내용 |
|---|---|
| `PROBES` | 인덱스 탐색 횟수 |
| `RHS_ROWS` | 탐색 중 오른쪽 입력에서 읽은 행 수 |
| `RANGE` | 처음 세 탐색의 범위. 단위는 epoch 나노초 |
| `OMITTED_RANGES` | 표시를 생략한 탐색 범위 수 |
| `STMT_PEAK_BYTES_AT_PROBE` | 탐색 시점까지의 문장 메모리 최대 사용량(바이트) |

[TAG 보간 실습 파일](/assets/dbms-9.0/time-series-sql/tag-interpolate/samples.zip) ·
[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql)

ZIP을 DB 서버의 빈 `/srv/dfq/tag-interpolate`에 풀고 별도 실습 DB에서 `08-performance.sql`을 실행합니다. 1초마다 태그 A와 B를
번갈아 입력합니다. 전체 20,000행 중 A는 홀수 초에만 10,000행 있습니다. 기준 시각은 epoch부터 10,000초입니다.

| 조건 | RHS_ROWS | LAT |
|---|---:|---:|
| `NEAREST … TOLERANCE 30s` | 30 | 9999 |
| `INTERPOLATE … MAX GAP 30s` | 30 | 10000 |
| `INTERPOLATE … MAX GAP 5s` | 6 | 10000 |

이 데이터에서 5초 범위 안의 A 관측은 과거와 미래에 각각 3개입니다. 두 보간 모두 9,999초와 10,001초의 값을 사용합니다. 표의 읽기 행 수는 이 입력과 실행 계획에서
관측한 값입니다.

`ERR-00132`가 발생하면 기준 행 수, 동등 조인 키와 시간 인덱스 사용 여부를 확인하세요. 한쪽 관측이 없으면 탐색 범위가 넓어질 수 있습니다. `MAX_QPX_MEM`을
조정하기 전에 [양쪽 실측을 유지하는 시간 조건](/kr/dbms/query/joins/interpolate/#prefilter)을 검토합니다.

## CTE

CTE는 복잡한 쿼리를 읽기 쉽게 만들지만 자동으로 성능을 개선하지는 않습니다. 같은 CTE가
반복 평가되는지, 필터가 CTE 안쪽까지 적용되는지, 큰 중간 결과가 만들어지는지 실행 계획으로
확인합니다. DBMS 9.0 Standard Edition은 비재귀 CTE와 WITH RECURSIVE를 지원합니다.

구문과 예제는 [CTE](/kr/dbms/sql/syntax/cte-syntax/)를 참고하십시오.

<a id="performance-operators-tuning"></a>

## 검색 연산자

| 조건 | 점검 |
|------|------|
| 동등과 범위 비교 | 컬럼 타입과 인덱스 종류가 맞는지 |
| `LIKE 'prefix%'` | prefix search 지원과 문자열 인덱스를 사용하는지 |
| leading wildcard | 전체 스캔 비용을 허용할 수 있는지 |
| `SEARCH`, `ESEARCH` | KEYWORD 인덱스와 문법이 맞는지 |
| `REGEXP` | 시간과 다른 인덱스 조건으로 후보 행을 먼저 줄였는지 |
| JSON 경로 | 지원 테이블 타입과 JSON 인덱스를 확인했는지 |
| IP 범위 | IPV4 및 IPV6 타입과 인덱스 지원을 확인했는지 |

조건식의 정확한 의미와 인덱스 사용 조건은
[SEARCH, ESEARCH, REGEXP](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/)와
[JSON 연산자](/kr/dbms/sql/functions/operators-json/)를 참고하십시오.

<a id="performance-window-functions-considerations-pivot"></a>

<a id="window-function과-pivot"></a>

## 윈도 함수와 PIVOT

윈도 파티션과 정렬 키가 길면 정렬 및 메모리 비용이 커질 수 있습니다.
먼저 시간과 업무 키로 입력 범위를 줄이고 같은 윈도를 반복 계산하는지 확인합니다. PIVOT은
출력 범주 수를 제한하고 예상 밖 범주의 처리 방식을 정합니다.

구문은
[윈도 함수](/kr/dbms/sql/syntax/window-function-over-syntax/)와
[PIVOT](/kr/dbms/sql/syntax/pivot-syntax/)을 참고하십시오.

### 집계 목적에 맞는 프레임 선택 {#window-frame-cost}

Machbase 9.0 Standard Edition에서 전체 파티션의 `COUNT(*)`와 `COUNT(expr)`는 파티션마다 한 번 계산한 결과를 재사용합니다. 전체 개수를
표시할 때는 창 안의 정렬을 생략하고, 표시 순서는 SELECT 끝의 `ORDER BY`로 지정하세요.

첫 행부터 현재 행까지 더하는 숫자형 `SUM`은 새 값만 더합니다. 이동 합계는 출력 행마다 프레임을 다시 읽으므로 업무에 필요한 폭을 지정합니다.

| 프레임 | 현재 행을 포함한 최대 행 수 |
|---|---:|
| `ROWS CURRENT ROW` | 1 |
| `ROWS 9 PRECEDING` | 10 |
| `ROWS 99 PRECEDING` | 100 |
| `ROWS 999 PRECEDING` | 1,000 |

`WHERE`로 입력을 줄이면 개수와 누적합도 달라질 수 있습니다. [집계 범위와 표시 범위](/kr/dbms/query/rows/#filter-scope)를 먼저
확인하세요. 입력 행 보관과 정렬에는 별도의 메모리가 필요합니다.

[전체 개수와 누적 합계](/kr/dbms/sql/syntax/window-function-over-syntax/#window-aggregate) ·
[윈도 함수 처리 시간 확인하기](#window-timing)

### 같은 윈도 호출을 반복하는 경우 {#window-reuse}

Machbase 9.0 Standard Edition은 일반 SELECT 결과 식에 연속으로 나타나는 동일한 단순 `LAG` 또는 `LEAD` 호출에서 앞선 결과를 재사용할 수
있습니다. 입력 컬럼, 정수 리터럴로 지정한 이동 행 수, 파티션 키, 정렬 키와 방향, NULL 순서가 모두 일치해야 합니다.

복잡한 인자, 동적 이동 행 수, 중간에 다른 윈도가 있는 경우, ROWS와 출처 추적에는 같은 재사용을 가정하지 마세요.
[변화량과 절댓값 실습](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expressions)에서 직접 식과 하위
쿼리의 값과 NULL 위치를 먼저 비교한 뒤 [윈도 처리 시간](#window-timing)을 확인합니다.

### 긴 TEXT 파티션 키의 메모리 사용량 {#text-window-memory}

긴 TEXT 키는 같은 값이 반복되어도 행마다 보관합니다. 파티션 수가 적어도 입력 행 수와 키 길이가 커지면 `MAX_QPX_MEM` 한도를 초과할 수 있습니다.

예를 들어 40,001바이트 키를 2,048행에 보관하면 키 자체가 약 78.1 MiB입니다. 두 토픽만 반복돼도 이 비용이 들며, 실제 쿼리는 정렬과 결과 처리에도 메모리를 사용합니다.

1. 비교에 필요한 이전 행을 포함해 조회 시간과 장비 범위를 정합니다.
2. 긴 토픽이 반복되면 토픽과 일대일로 대응하는 숫자 ID를 사용합니다. 접두어만 남기는 변환은 파티션을 합칠 수 있습니다.
3. 같은 데이터에서 결과 행 수와 이전 값, 실행 시간, 서버 메모리 사용량을 변경 전후로 비교합니다.

[TEXT로 파티션 나누기](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition)

## 변경 전후 체크리스트

- 같은 결과 행 수와 NULL 분포를 반환하는가
- 같은 시간 범위와 시간대를 사용하는가
- 캐시가 채워지기 전과 채워진 뒤의 조회를 구분했는가
- 단일 실행뿐 아니라 동시 쿼리에서 비교했는가
- 입력 처리량과 메모리 사용량에 부작용이 없는가
- 변경을 되돌릴 DDL 및 설정 속성 값과 기준 측정값을 기록했는가

<a id="관련-sql-정본"></a>

## 관련 SQL 문서

| 주제 | 상세 문서 |
|---|---|
| SELECT와 시간 조건 | [SELECT 문법](/kr/dbms/sql/syntax/select-syntax/) |
| VIEW, CTE, 집합 연산 | [SQL 문법 사전](/kr/dbms/sql/syntax/) |
| 힌트 | [SELECT 힌트](/kr/dbms/sql/syntax/select-hint-syntax/) |
| 함수와 집계 | [함수 사전](/kr/dbms/sql/functions/) |

## TRANSACTION 인덱스 순서와 LIMIT

Linux Standard Edition에서 단일 TRANSACTION 테이블의 동등 조건과 정렬 키가 복합
B-tree 인덱스의 순서에 맞으면 인덱스 순서대로 읽을 수 있습니다. 최종 조건을 통과한
행이 LIMIT에 도달하면 읽기를 종료해 전체 정렬과 불필요한 후보 읽기를 줄입니다.

다음 예제는 전용 실습 DB에서 실행합니다. 같은 이름의 객체가 있으면 먼저 이름을 바꿉니다.

```sql
CREATE TRANSACTION TABLE SORT_SAMPLE(
 ID VARCHAR(40) PRIMARY KEY,KIND VARCHAR(16),WS VARCHAR(40),BODY TEXT
);
CREATE INDEX I_SORT_SAMPLE ON SORT_SAMPLE(KIND,WS,ID) INDEX_TYPE BTREE;
INSERT INTO SORT_SAMPLE VALUES('0003','job','w1','세 번째');
INSERT INTO SORT_SAMPLE VALUES('0001','job','w1','첫 번째');
INSERT INTO SORT_SAMPLE VALUES('0002','job','w1','두 번째');
EXPLAIN SELECT ID,LENGTH(BODY) FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' AND ID>'0002' ORDER BY ID LIMIT 2;
```

첫 조회는 0001과 0002, 마지막 키 이후의 조회는 0003을 반환합니다. 동등 조건인 KIND와 WS를
앞에 놓고 정렬 키 ID를 그 뒤에 배치한 인덱스입니다. 최종 결과를 확인한 뒤 직접 만든
테이블만 `DROP TABLE SORT_SAMPLE`로 정리합니다.

### 적용 조건과 실행 계획

- 단일 테이블의 부호 있는 정수와 VARCHAR 열을 직접 정렬하고 키의 방향을 ASC 또는 DESC 중 하나로 맞춥니다.
- JOIN, 집계, 윈도, ROWNUM/SERIESNUM, 하위 쿼리, 정렬 표현식, 혼합 정렬 방향은 기존 경로를 사용합니다.
- SELECT 목록의 LENGTH, CAST, 상수와 정렬 키 자체에 적용하는 표현식은 구분합니다.
- 실행 계획의 `ORDERED INDEX`, 방향과 키, `FILTER=QP_FINAL`, `EARLY_STOP=QP_LIMIT`를
  확인합니다. 잔여 조건으로 탈락하는 행이 있으면 반환 행보다 많은 후보를 읽습니다.

깊은 OFFSET은 앞의 행을 계속 통과해야 합니다. 예를 들어 OFFSET 4000과 LIMIT 200은
4200행을 통과해야 하므로 연속 목록 조회에서는 마지막 키 이후 조건이 유리할 수 있습니다.
예제는 유일한 ID를 사용합니다. 중복 정렬 키로 페이지를 나누면 유일 키를 함께 정렬하고
이전 페이지의 마지막 키 조합에 맞는 조건을 작성해 누락과 중복을 방지합니다.

VARCHAR 정렬 보조 정보는 인덱스 공간과 쓰기 및 구축 비용을 늘립니다. 실제 쿼리의 결과와
계획, 전체 fetch까지의 시간을 함께 비교합니다. 이 최적화를 벡터 ANN 검색으로 해석하지 않습니다.

## 재귀 CTE의 실행 계획

{{< dbms_since "v9.0.0" >}}

`EXPLAIN`은 실행 전 계획이며 `EXPLAIN FULL`은 실제로 질의를 실행합니다.
큰 관계망에서는 FULL에도 쿼리와 같은 자원이 필요합니다.

| 표시 | 의미 |
|---|---|
| RECURSIVE CTE WORK | 재귀항이 읽는 직전 단계의 작업 집합 |
| RECURSIVE CTE RESULT | 후속 쿼리가 읽는 누적 결과 |
| ITERATIONS / ROWS / DUPLICATES | 실행 후 반복, 행, 중복 통계 |

실제 실행 전에는 통계에 0이 표시될 수 있습니다. `UNION ALL`은 누적 중복 제거를 수행하지 않아
`DUPLICATES=0`으로 표시되며, 중복 행은 결과에 남을 수 있습니다. 한 문장이 같은 재귀 CTE를
여러 번 참조하면 누적 결과를 공유합니다. 일반 비재귀 CTE는 여러 번 평가될 수 있습니다.

[재귀 쿼리 운영과 실행 계획](/kr/dbms/ai-search/operations/)에서 깊이, 경로 폭,
읽기 일관성과 메모리 제약을 함께 확인합니다.

### 계층 탐색 결과로 TAG 조회하기

대시보드에서는 시작 노드와 기간을 바인딩하고 탐색에 필요한 열만 남깁니다.
센서가 여러 경로에 나타나면 측정값을 한 번씩 읽을 때는 `IN`을, 경로별로 표시할 때는 `JOIN`을 사용합니다.
센서 이름의 대소문자와 형식을 일치시켜 직접 비교하고 측정 시각의 범위를 지정합니다.

실행 계획에 `VOLATILE FULL SCAN`이 보여도 센서 등록 정보만 읽는 단계일 수 있습니다.
측정값의 탐색 범위는 `KEYVALUE INDEX SCAN` 아래 `KEY RANGE`에서 이름과 시간 조건을 확인합니다.
재귀 결과는 메모리에 저장되므로 순환 경로와 깊이를 제한합니다. `MAX_QPX_MEM`이나
`QUERY_TIMEOUT`을 초과하거나 실행을 취소하면 오류로 종료됩니다.

[건물별 센서 집계 실습](/kr/dbms/tables/tag/patterns-scenarios/#building-sensors)

## DFQ 파일 조회의 비용

{{< dbms_since "v9.0.0" >}}

READ는 준비 단계의 열 추론, 원본 열기와 변환, SQL 처리, 전체 결과 수신 비용을 구분해 측정합니다.
`LIMIT`이 작아도 전체 스키마 추론이나 TEXT 정렬 비용이 남을 수 있습니다. 메모리 예산에 따라
일부 정렬과 집계는 임시 디스크를 사용합니다. 디코더별로 임시 공간을 사용하는 조건이 다릅니다.
EXPLAIN FULL은 실제 질의를 실행합니다. [DFQ 운영](/kr/dbms/files/read/operations/)을 참고하십시오.

### MCAP 메시지 수를 집계할 때

- 전체 건수만 필요하면 [단일 COUNT(*)](/kr/dbms/files/read/formats/mcap/#count-messages)를 사용합니다. 사용하지 않는 ROS 2 `uint8[]`의 TEXT 변환 비용을 줄일 수 있습니다.
- `COUNT(data)`는 NULL을 제외합니다. `decode=none`은 본문 해석을 끕니다. 성능을 비교할 때 집계 대상과 [오류 검출 범위](/kr/dbms/files/read/troubleshooting/#mcap-decode-errors)를 동일하게 맞추세요.
- 같은 파일과 SQL로 여러 번 실행해 중앙값을 비교합니다. [EXPLAIN FULL](/kr/dbms/files/read/operations/#source-bytes)은 별도로 실행합니다. 입력량이 같아도 결과 생성 비용에 따라 실행 시간은 달라질 수 있습니다.

## 페이지 경계

{{< dbms_since "v9.0.0" >}}

OFFSET으로 건너뛸 행 수와 FETCH로 읽을 행 수를 구분하세요. 측정 시각이 중복된다면 정렬에 고유 키를 추가합니다.
예를 들어 한 시각에 센서 두 개가 측정하면 시각만으로 첫 페이지의 마지막 행을 결정하기 어렵습니다.
같은 시각의 행을 모두 구별할 수 있는 키까지 정한 뒤 페이지별 건수와 ID의 중복 여부를 대조합니다.

[SELECT 문법](/kr/dbms/sql/syntax/select-syntax/) · [앞뒤 페이지 이어 읽기](#transaction-인덱스-순서와-limit)
