---
type: dbms-v2
title: 집계 함수 선택
weight: 10
toc: true
original: /kr/dbms/reference/sql/functions/aggregation/
description: 한 개의 요약값이 필요한지, 특정 행의 다른 컬럼도 필요한지 구분합니다.
---

[공통 측정값](/kr/dbms-v2/sql/functions/sample-data/)에서 `MAX(v)`는 50, `ARG_MAX(id,v)`는 4를 반환합니다. 전체 5행에서 값이 있는 측정은 4건입니다.

[건수](/kr/dbms-v2/sql/functions/count/) · [중앙값](/kr/dbms-v2/sql/functions/median/) · [빈도 상위](/kr/dbms-v2/sql/functions/top-k/) · [표준편차](/kr/dbms-v2/sql/functions/stddev/)

{{< dbms_since >}}

집계 함수는 여러 행의 값을 하나의 결과로 계산합니다. `GROUP BY` 절과 함께 사용하면 그룹별 집계 결과를 얻을 수 있습니다. NULL 처리는 함수별 규칙을 따릅니다. FIRST/LAST는 선택된 행의 NULL 반환값을 유지합니다.

[SUM부터 값 변경 집계까지 통계 표본 준비](/assets/dbms-v2/functions/stats.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#stats)

두 입력을 한 번씩 준비합니다. 예를 들어 `FIRST`의 복합 정렬 키 예제는 `sensors.sql`의
`V2F_RAW_TAB`을 읽고, 단일 정렬 키 예제는 `stats.sql`의 `V2F_FIRSTLAST_TABLE`을 읽습니다. `TS13_`는 [시계열 분석 실습](/kr/dbms-v2/query/#실습-준비)에서 별도로 준비합니다. `COUNT` 예제는 자체 테이블을 만듭니다.

[설비·이벤트 표본 준비](/assets/dbms-v2/functions/sensors.sql) · [실습 범위와 정리](/kr/dbms-v2/sql/functions/sample-data/#sensors)

## 빠른 참조

| 함수 | 문법 | 설명 |
|------|------|------|
| COUNT | `COUNT(*) / COUNT(col)` | 전체 행 수 또는 NULL이 아닌 행 수 |
| SUM | `SUM(col)` | 합계 |
| KSUM | `KSUM(col)` | Kahan 보정 합계, DOUBLE 반환 |
| NSUM | `NSUM(col)` | Neumaier 보정 합계, DOUBLE 반환 |
| FIRST_NOT_NULL | `FIRST_NOT_NULL(value)` | 입력 순서의 처음 NULL 아닌 값 |
| LAST_NOT_NULL | `LAST_NOT_NULL(value)` | 입력 순서의 마지막 NULL 아닌 값 |
| ARG_MIN | `ARG_MIN(value,key)` | 최소 유효 key 행의 value |
| ARG_MAX | `ARG_MAX(value,key)` | 최대 유효 key 행의 value |
| AVG | `AVG(col)` | 평균 |
| MIN | `MIN(col)` | 최솟값 |
| MAX | `MAX(col)` | 최댓값 |
| STDDEV | `STDDEV(col)` | 표본 표준편차 |
| STDDEV_POP | `STDDEV_POP(col)` | 모표준편차 |
| VARIANCE | `VARIANCE(col)` | 표본 분산 |
| VAR_POP | `VAR_POP(col)` | 모분산 |
| FIRST | `FIRST(sort_expr, return_expr)` / `FIRST((key1, key2, ...), return_expr)` | 정렬 기준 첫 번째 레코드 값 |
| LAST | `LAST(sort_expr, return_expr)` / `LAST((key1, key2, ...), return_expr)` | 정렬 기준 마지막 레코드 값 |
| SUMSQ | `SUMSQ(col)` | 제곱합 |
| MEDIAN | `MEDIAN(col)` | 중앙값 |
| MODE | `MODE(col)` | 최빈값 |
| AREA | `AREA(y, x)` | 곡선 아래 면적 (사다리꼴 적분) |
| SLOPE | `SLOPE(y, x)` | 선형 회귀 기울기 |
| GROUP_CONCAT | `GROUP_CONCAT(col ...)` | 그룹 내 값을 문자열로 연결 |
| TS_CHANGE_COUNT | `TS_CHANGE_COUNT(col)` | 연속된 값의 구간 수. 첫 구간 포함 |
| TOP_K | `TOP_K(col, k)` | 상위 k개 빈도 값 |
| PERCENTILE_CONT | `PERCENTILE_CONT(col, ratio)` | 연속 분위수 |
| PERCENTILE_DISC | `PERCENTILE_DISC(col, ratio)` | 이산 분위수 |
| APPROX_PERCENTILE | `APPROX_PERCENTILE(col, ratio)` | 근사 분위수 |
| CUME_DIST | `CUME_DIST(value, threshold)` | 누적 분포 비율 |

선택 집계는 ARG_MIN/ARG_MAX의 key가 동률이면 먼저 입력된 행을 유지하며, 선택된 value가
NULL이면 그대로 반환합니다. FIRST_NOT_NULL/LAST_NOT_NULL은 입력의 명시적 정렬 순서가
필요합니다. KSUM/NSUM은 DOUBLE로 변환해 누적하므로 정확한 DECIMAL 합계의 대체가 아닙니다.
KSUM과 NSUM은 NULL과 비유한 입력을 제외하고 유효 입력이 없거나 결과가 비유한 값이면 NULL입니다.
전체 데이터와 결과 비교는 [선택 집계와 보정 합계](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

---

## FIRST_NOT_NULL {#first_not_null}

{{< dbms_since "v9.0.0" >}}

```bnf
<first_not_null_call> ::= "FIRST_NOT_NULL" "(" <value> ")"
```

입력 순서에서 처음인 NULL 아닌 value를 반환합니다. 입력을 자동으로 시각순 정렬하지 않습니다.

value 타입을 보존하며 DECIMAL 정밀도, 스케일과 ARRAY payload도 유지합니다.
빈 입력은 NULL입니다. 모든 value가 NULL이면 NULL입니다. FLOAT/DOUBLE의 NaN 및 Inf value는 SQL NULL과 구분합니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT FIRST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT는 20입니다.

## LAST_NOT_NULL {#last_not_null}

{{< dbms_since "v9.0.0" >}}

```bnf
<last_not_null_call> ::= "LAST_NOT_NULL" "(" <value> ")"
```

입력 순서에서 마지막인 NULL 아닌 value를 반환합니다. 결정적인 입력 순서는 정렬한 파생 조회로 지정합니다.

value 타입을 보존하며 DECIMAL 정밀도, 스케일과 ARRAY payload도 유지합니다.
빈 입력은 NULL입니다. 모든 value가 NULL이면 NULL입니다. FLOAT/DOUBLE의 NaN 및 Inf value는 SQL NULL과 구분합니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT LAST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT는 40입니다.

## ARG_MIN {#arg_min}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_min_call> ::= "ARG_MIN" "(" <value> "," <key> ")"
```

NULL과 NaN이 아닌 key가 가장 작은 행의 value를 반환합니다. 동일 key이면 먼저 입력된 행을 유지합니다.

value 타입을 보존하며 DECIMAL 정밀도, 스케일과 ARRAY payload도 유지합니다.
빈 입력은 NULL입니다. 선택 행의 value가 NULL이면 그대로 반환합니다. key는 정수, 부동소수점, DECIMAL,
DATETIME, VARCHAR, IPv4/IPv6를 허용합니다. BOOL, TEXT, BINARY, JSON, VECTOR, ARRAY key는 오류입니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT ARG_MIN(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT는 20입니다.

## ARG_MAX {#arg_max}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_max_call> ::= "ARG_MAX" "(" <value> "," <key> ")"
```

NULL과 NaN이 아닌 key가 가장 큰 행의 value를 반환합니다. 동일 key이면 먼저 입력된 행을 유지합니다.

value 타입을 보존하며 DECIMAL 정밀도, 스케일과 ARRAY payload도 유지합니다.
빈 입력은 NULL입니다. 선택 행의 value가 NULL이면 그대로 반환합니다. key는 정수, 부동소수점, DECIMAL,
DATETIME, VARCHAR, IPv4/IPv6를 허용합니다. BOOL, TEXT, BINARY, JSON, VECTOR, ARRAY key는 오류입니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT ARG_MAX(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT는 NULL입니다.

## KSUM {#ksum}

{{< dbms_since "v9.0.0" >}}

```bnf
<ksum_call> ::= "KSUM" "(" <value> ")"
```

Kahan 알고리즘으로 부동소수점 누적 오차를 보정합니다.

입력 수치를 DOUBLE로 변환하며 결과도 DOUBLE입니다. NULL과 비유한 입력은 제외합니다.
유효 입력이 없거나 누적과 최종 결과가 비유한 값이면 NULL입니다. 정수와 DECIMAL도 DOUBLE
변환의 정밀도 제약을 받으며 모든 입력에서 정확한 합계를 보장하지 않습니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT KSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT는 0입니다.

## NSUM {#nsum}

{{< dbms_since "v9.0.0" >}}

```bnf
<nsum_call> ::= "NSUM" "(" <value> ")"
```

Neumaier 알고리즘으로 크기가 다른 값의 누적 오차를 보정합니다.

입력 수치를 DOUBLE로 변환하며 결과도 DOUBLE입니다. NULL과 비유한 입력은 제외합니다.
유효 입력이 없거나 누적과 최종 결과가 비유한 값이면 NULL입니다. 정수와 DECIMAL도 DOUBLE
변환의 정밀도 제약을 받으며 모든 입력에서 정확한 합계를 보장하지 않습니다.

일반 GROUP, SAMPLE 집계와 지원 ROWS 프레임에서 사용합니다.
[ROWS 문법](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)과
[실제 데이터, NULL, 동률, 타입 예제](/kr/dbms-v2/query/aggregates/)를 참고하십시오.

예제는 [공통 실습 준비](/kr/dbms-v2/query/#실습-준비) 후 실행합니다.

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT는 1입니다.

## COUNT

주어진 컬럼의 레코드 개수를 구합니다. `COUNT(*)`는 NULL을 포함한 전체 행 수를, `COUNT(col)`은 NULL이 아닌 행 수를 반환합니다.

```sql
COUNT(*)
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE v2f_count_three (id1 INTEGER, id2 INTEGER);
Mach> INSERT INTO v2f_count_three VALUES(1, 1);
Mach> INSERT INTO v2f_count_three VALUES(2, 2);
Mach> INSERT INTO v2f_count_three VALUES(null, 4);

Mach> SELECT COUNT(*) FROM v2f_count_three;
COUNT(*)
---------
3

Mach> SELECT COUNT(id1) FROM v2f_count_three;
COUNT(id1)
-----------
2
```

`v2f_count_three`는 세 행을 입력합니다. [COUNT 상세 예제](/kr/dbms-v2/sql/functions/count/)의 일곱 행과
구분하세요. 세 행을 확인한 뒤 이 실습에서 직접 만든 테이블만 삭제합니다.

```sql
DROP TABLE v2f_count_three;
```

각 행에 전체 행 수를 표시하려면 `COUNT(*) OVER ()`를 사용합니다. 센서별 개수는 `COUNT(*) OVER (PARTITION BY sensor)`로, NULL이
아닌 측정값의 개수는 `COUNT(v) OVER (PARTITION BY sensor)`로 구합니다.
[전체 개수와 누적 합계](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)

---

## SUM

숫자 컬럼의 합계를 반환합니다.

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 윈도 합계는 다른 값과 직접 계산할 수 있습니다. 윈도 결과들을 다시
일반 SUM으로 합산하려면 쿼리를 분리하세요.
[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> SELECT c1, SUM(c2) FROM V2F_SUM_TABLE GROUP BY c1;
c1          SUM(c2)
--------------------
1           6
2           6
3           4
```

각 측정 행을 유지하면서 센서별로 누적하려면 `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)`를 사용합니다. 최근 몇 행만 더할 때는
`ROWS`로 범위를 지정합니다. [전체 개수와 누적 합계](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#window-aggregate)

---

## AVG

숫자형 컬럼의 평균값을 반환합니다.

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 측정값에서 이동 평균을 직접 뺄 수 있습니다.
[이동 평균과의 차이](/kr/dbms-v2/query/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> SELECT id1, AVG(id2) FROM V2F_AVG_TABLE GROUP BY id1;
id1         AVG(id2)
---------------------
1           2
2           2
NULL        4
```

---

## MIN

지정한 숫자 컬럼의 최솟값을 반환합니다.

```sql
MIN(column_name)
```

```sql
Mach> SELECT MIN(c1) FROM V2F_MIN_TABLE;
MIN(c1)
--------
1
```

---

## MAX

지정한 숫자 컬럼의 최댓값을 반환합니다.

```sql
MAX(column_name)
```

```sql
Mach> SELECT MAX(c) FROM V2F_MAX_TABLE;
MAX(c)
-------
30
```

---

## STDDEV / STDDEV_POP

입력 컬럼의 표본 표준편차(STDDEV)와 모표준편차(STDDEV_POP)를 반환합니다.

```sql
STDDEV(column)
STDDEV_POP(column)
```

```sql
Mach> SELECT c2, STDDEV(c1) FROM V2F_STDDEV_TABLE GROUP BY c2;
c2          STDDEV(c1)
-----------------------
1           0.707107
2           0.707107

Mach> SELECT c2, STDDEV_POP(c1) FROM V2F_STDDEV_TABLE GROUP BY c2;
c2          STDDEV_POP(c1)
---------------------------
1           0.5
2           0.5
```

---

## VARIANCE / VAR_POP

표본 분산(VARIANCE)과 모분산(VAR_POP)을 반환합니다.

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> SELECT VARIANCE(c1) FROM V2F_VAR_TABLE;
VARIANCE(c1)
--------------
0.333333

Mach> SELECT VAR_POP(c1) FROM V2F_VAR_TABLE;
VAR_POP(c1)
-------------
0.25
```

---

## FIRST / LAST

각 그룹에서 `sort_expr` 기준으로 정렬했을 때 가장 앞(FIRST) 또는 마지막(LAST) 레코드의 `return_expr` 값을 반환합니다. 시계열 데이터에서 특정 시점의 값을 가져올 때 유용합니다.

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### 복합 정렬 키

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 복합 키 FIRST/LAST와 정렬 EXTENSION ROLLUP은 8.5 계열에서는 8.5.13부터, 8.7 계열에서는 8.7.3부터 지원합니다. 아래의 에디션별 제약을 확인하세요.

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

첫 번째 인자에 괄호로 묶은 2개 이상의 키를 지정합니다. 키를 왼쪽부터 비교하고,
같은 값이면 다음 키를 비교합니다. 방향 생략은 ASC이며 FIRST는 지정한 순서의 첫 행,
LAST는 마지막 행의 반환식을 반환합니다. 키 개수를 3개로 제한하는 문법은 아닙니다.

- 첫 키가 NULL인 행은 후보에서 제외합니다. 보조 키의 NULL 비교는 해당 타입의 ORDER BY 규칙을 따릅니다.
- 선택된 행의 반환값이 NULL이면 그대로 NULL을 반환합니다.
- 모든 키가 같으면 특정 행 선택을 보장하지 않습니다. 결정적인 결과에는 고유한 업무 키가 필요합니다.
- 정수형, FLOAT/DOUBLE, DECIMAL, DATETIME, VARCHAR, IPV4/IPV6 정렬 키를 지원합니다.
  BINARY 키와 복합 키 형태의 DISTINCT는 지원하지 않습니다.
- 일반 SELECT의 키는 BASETIME으로 제한되지 않으며 `seq + 1` 같은 비교 가능한 표현식도 사용할 수 있습니다.
  정렬 EXTENSION ROLLUP 정의와 ROLLUP 조회에는 원본 컬럼만 사용합니다.
- 외부 ORDER BY는 출력 행을 정렬하며 함수 내부의 선택 기준을 대신하지 않습니다.
- 추가 키의 읽기, 비교, 복사, 상태 유지 비용이 있으므로 성능 무저하를 보장하지 않습니다.

시간과 seq가 같은 행은 event_id로 구분합니다. time은 ASC로 유지하고 event_id만 DESC로 바꿀 수도 있습니다.

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM V2F_RAW_TAB
 GROUP BY code;
```

SELECT와 ORDER BY에서 다른 키 방향을 지정하면 각각 별도 후보를 선택합니다. 출력한 집계값으로 정렬할 때는 해당 별칭을 사용합니다.

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM V2F_RAW_TAB
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

8.7.3 Standard에서는 `FIRST((time, ROWID), price)`처럼 공개 ROWID를 두 번째 이후의
명시적 보조 키로 사용할 수 있습니다. 원본 저장 행을 식별하며 업무 순서나 입력 순서를
뜻하지 않습니다. Cluster에서는 공개 ROWID 키를 지원하지 않습니다.
[ROWID 예제와 제약](/kr/dbms-v2/tables/rollup/extension-rollup/#standard-rowid-key)을 확인하십시오.

[전체 데이터와 정렬 ROLLUP 예제](/kr/dbms-v2/tables/rollup/extension-rollup/#composite-first-last).

### 단일 키 예제

```sql
Mach> SELECT group_no, FIRST(id, name) FROM V2F_FIRSTLAST_TABLE GROUP BY group_no;
group_no    first(id, name)
----------------------------
0           John
1           Grey

Mach> SELECT group_no, LAST(id, name) FROM V2F_FIRSTLAST_TABLE GROUP BY group_no;
group_no    last(id, name)
---------------------------
0           Ryan
1           Kyle
```

---

## SUMSQ

숫자 값들의 제곱합을 반환합니다.

```sql
SUMSQ(value)
```

```sql
Mach> SELECT c1, SUMSQ(c2) FROM V2F_SUMSQ_TABLE GROUP BY c1;
c1          SUMSQ(c2)
----------------------
1           14
2           41
```

---

## MEDIAN

숫자식의 정확한 중앙값을 반환합니다.

```sql
MEDIAN(value)
```

```sql
SELECT MEDIAN(temp_c) FROM V2F_SENSOR_LOG;
```

---

## MODE

입력 집합에서 가장 자주 나타나는 숫자 값(최빈값)을 반환합니다. 최빈값이 여러 개면 더 작은 값을 반환합니다.

```sql
MODE(value)
```

```sql
SELECT MODE(alarm_code) FROM V2F_EVENT_LOG;
```

---

## AREA

숫자형 `(x, y)` 점들로 이루어진 곡선 아래 면적을 사다리꼴 적분으로 계산합니다. 유효한 점이 2개 미만이면 NULL을 반환합니다.

```sql
AREA(y, x)
```

```sql
SELECT AREA(power_kw, sample_sec) FROM V2F_POWER_LOG;
```

---

## SLOPE

숫자형 `(x, y)` 점들에 대한 선형 회귀 직선의 기울기를 계산합니다. `x` 분산이 0이거나 유효 데이터가 부족하면 NULL을 반환합니다.

```sql
SLOPE(y, x)
```

```sql
SELECT SLOPE(temp_c, sample_sec) FROM V2F_SENSOR_LOG;
```

---

## GROUP_CONCAT

그룹 내 컬럼 값들을 문자열로 이어 붙여 반환합니다.

{{< callout type="warning" >}}
Cluster Edition에서는 사용할 수 없습니다.
{{< /callout >}}

```sql
GROUP_CONCAT(
    [DISTINCT] column
    [ORDER BY column [ASC | DESC] [, ...]]
    [SEPARATOR str_val]
)
```

```sql
Mach> SELECT GROUP_CONCAT(name) FROM V2F_CONCAT_TABLE GROUP BY id2;
G_NAMES
---------
Jack,Jack,Ram
Jill,Zara,John

Mach> SELECT GROUP_CONCAT(DISTINCT name SEPARATOR '.') FROM V2F_CONCAT_TABLE GROUP BY id2;
G_NAMES
---------
Jack.Ram
Jill.Zara.John
```

---

## TS_CHANGE_COUNT

첫 값부터 시작해 같은 값이 이어지는 구간을 셉니다. 예를 들어 0, 1, 1, 0의 결과는 3입니다. VARCHAR 타입은 지원하지 않습니다.

{{< callout type="warning" >}}
Cluster Edition에서는 사용할 수 없습니다.
{{< /callout >}}

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> SELECT id, TS_CHANGE_COUNT(ip) FROM V2F_IPCOUNT_TABLE GROUP BY id;
id          TS_CHANGE_COUNT(ip)
--------------------------------
1           4
2           2
```

---

## TOP_K

가장 자주 등장한 `k`개의 숫자 값을 `value:count` 형식의 문자열로 반환합니다. 빈도 내림차순, 동일 빈도 시 값 오름차순으로 정렬됩니다.

```sql
TOP_K(value, k)
```

```sql
SELECT TOP_K(alarm_code, 3) FROM V2F_EVENT_LOG;
-- 경보 코드 2가 세 번, 1이 두 번, 3이 한 번 나옵니다.
-- 2:3,1:2,3:1
```

---

## PERCENTILE_CONT / PERCENTILE_DISC

정확한 분위값을 계산하는 집계 함수입니다. `ratio`는 0.0 이상 1.0 이하의 상수여야 합니다.

- `PERCENTILE_CONT`: 인접한 정렬 값 사이를 보간합니다.
- `PERCENTILE_DISC`: 실제 관측값 중 하나를 선택합니다.

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

축약형으로 `P05`, `P10`, `P90`, `P95` 함수도 제공합니다.

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS p95,
       PERCENTILE_DISC(latency_ms, 0.50) AS p50
FROM V2F_API_LOG;

-- 축약형
SELECT P05(response_ms), P95(response_ms) FROM V2F_WEB_LOG;
```

---

## APPROX_PERCENTILE

근사 분위수 함수입니다. 데이터가 매우 크고 작은 오차를 허용할 때 유용합니다. `APPROX_MEDIAN`, `APPROX_P05`, `APPROX_P10`, `APPROX_P90`, `APPROX_P95` 축약형도 있습니다.

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P95(value)
```

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms)            AS amedian
FROM V2F_API_LOG;
```

---

## CUME_DIST

`value`가 `threshold` 이하인 행의 누적 비율(0.0 ~ 1.0)을 반환합니다. 윈도 함수가 아닌 집계 함수입니다.

```sql
CUME_DIST(value, threshold)
```

```sql
SELECT CUME_DIST(latency_ms, 100) FROM V2F_API_LOG;
```
