---
type: dbms
title: "ROWS · 이동 평균과 누적 집계"
weight: 60
toc: true
description: 같은 파티션 안에서 현재 행의 위치에 따라 바뀌는 계산 범위를 확인합니다.
aliases:
  - /dbms/time-series-sql/rows/
  - /dbms-9.0/time-series-sql/rows/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "rows" "앞쪽 행 수에 따른 이동 합계" >}}

한 행의 합계나 평균을 구할 때 함께 계산할 범위를 **프레임**이라고 합니다.
위 그래프에서는 `TS13_SUB`의 8행을 사용합니다. 현재 ID를 3으로 놓고 앞쪽 행 수를 바꾸세요.

| 앞쪽 행 수 | 프레임에 들어가는 ID | 계산한 합 |
|---:|---|---|
| 1 | 2, 3 | 2 + 7 = 9 |
| 2 | 1, 2, 3 | 4 + 2 + 7 = 13 |
| 3 | 0, 1, 2, 3 | 0 + 4 + 2 + 7 = 13 |
| 7 | 0, 1, 2, 3 | 13. 첫 행보다 더 거슬러 가지 않음 |

현재 행까지 포함하므로 앞쪽 2행을 지정하면 최대 3행을 집계합니다.
ID 0으로 옮기면 앞쪽에 행이 없어 현재 행 하나만 사용합니다.

[WINDOW JOIN](/kr/dbms/query/joins/window/)과 혼동하기 쉽습니다. 둘의 기준이 다릅니다.

| 기능 | 범위 기준 |
|---|---|
| ROWS 프레임 | 정렬된 **행 개수**. "앞 2행" |
| [WINDOW JOIN](/kr/dbms/query/joins/window/) | **시간 길이**. "지난 60초" |

수집 간격이 일정하면 두 방식이 비슷하지만, 간격이 불규칙하면 결과가 크게 달라집니다.
측정이 드문 구간에서 "앞 2행"은 훨씬 먼 과거까지 거슬러 갈 수 있습니다.

`PARTITION BY`는 장치별 계산을 분리하고, 프레임은 파티션 경계에서 잘립니다(예제 9).

프레임 경계는 다음과 같이 조합합니다.

| 작성 | 범위 |
|---|---|
| `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` | 앞 2행 + 현재 행 = 3행 이동 집계 |
| `ROWS 2 PRECEDING` | 위와 같은 뜻의 축약형(예제 5) |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | 처음부터 현재까지 누적 |
| `ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING` | 앞뒤 1행을 포함한 중심 이동 집계 |
| `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` | 현재부터 끝까지 역방향 누적 |

양끝을 포함하며 폭은 0 이상의 정수형 문장 상수나 정수 바인드입니다. NULL, 음수, 비정수, 입력 행에 의존하는 폭은 허용하지 않습니다. 프레임이 파티션 밖에 있으면 빈 프레임이며 COUNT는 0, 다른 집계는 빈 입력 규칙을 따릅니다.

`ROWS` 프레임에서 `OVER` 안의 `ORDER BY`는 행을 **유일하게** 구분해야 합니다.
같은 시각의 행이 있으면 ID 같은 보조 키를 `OVER` 안에 함께 적으십시오.
맨 끝의 최종 `ORDER BY`는 출력 순서만 정할 뿐 프레임 계산의 동률을 해결하지 못합니다(예제 7).

[SAMPLE과 FILL](/kr/dbms/query/sample/fill/) 뒤에 적용하면 채워진 구간도 프레임의 한 행을 차지합니다.
가령 세 구간의 값이 10, NULL, 20이면 `AVG`는 값이 있는 두 건을 평균 내어 15를 반환합니다.
빈 구간을 0으로 채우면 10, 0, 20의 세 건으로 평균이 10이 됩니다.

작성 순서와 인자 제약의 전체 정의는
[OVER 및 ROWS 전체 BNF](/kr/dbms/sql/syntax/window-function-over-syntax/#rows-bnf)에 있습니다.

### 사용할 테이블 확인

| 확인할 결과 | 입력 |
|---|---|
| 맨 위 그래프 | 공통 `TS13_SUB`. ID 0~7의 8행 |
| [이동 합계](#example-1)와 예제 2~6 | 공통 `TS13_MOTOR`. ID 101~118의 18행 |
| [동률 오류](#example-7), [장치별 집계](#example-9) | 각각 공통 `TS13_TIES`와 `TS13_FILL` |
| [센서 6행](#frame-cost), [이동 평균과 차이](#window-deviation) | 각각 링크에 있는 별도 `01-setup.sql` 사용 |
| [필터를 적용할 위치](#filter-scope) | 해당 절에서 `measurements`를 직접 생성 |

모터 테이블의 측정값은 0, 16, 64, 100, 144, 256, 324, 484 순으로 시작합니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [앞 2행과 현재의 이동 합계](#example-1) | 정상 |
| 2 | [처음부터 현재까지 누적 합계](#example-2) | 정상 |
| 3 | [앞뒤 1행의 이동 평균](#example-3) | 정상 |
| 4 | [빈 프레임의 COUNT=0](#example-4) | 정상 |
| 5 | [축약된 ROWS 표현](#example-5) | 정상 |
| 6 | [현재부터 끝까지 합계](#example-6) | 정상 |
| 7 | [윈도 내부의 모호한 정렬 순서](#example-7) | 오류 확인 |
| 8 | [음수 프레임 폭](#example-8) | 오류 확인 |
| 9 | [장치별 프레임은 서로 넘나들지 않음](#example-9) | 정상 |

## 1. 앞 2행과 현재의 이동 합계 {#example-1}

3행 이동 합계입니다. ID 103은 `0 + 16 + 64 = 80`, ID 104는 `16 + 64 + 100 = 180`입니다.
첫 두 행은 앞에 모을 행이 부족해 있는 행만 더합니다.
ID 101은 자기 값 0뿐이고 ID 102는 `0 + 16 = 16`입니다.
프레임이 부족하다고 NULL이 되지 않으므로, 구간 앞쪽의 이동 평균은
표본 수가 적다는 점을 유의하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/01.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

결과 **18행** 중 앞 8행입니다.

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 308 |
| 106 | 500 |
| 107 | 724 |
| 108 | 1064 |


## 2. 처음부터 현재까지 누적 합계 {#example-2}

`UNBOUNDED PRECEDING`은 파티션의 첫 행부터 현재까지 모두 더합니다.
ID 105에서 예제 1과 갈립니다. 이동 합계는 `64 + 100 + 144 = 308`인데
누적 합계는 `0 + 16 + 64 + 100 + 144 = 324`입니다.
생산량 누계처럼 처음부터 쌓아 올리는 값에 사용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/02.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

결과 **18행** 중 앞 8행입니다.

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 324 |
| 106 | 580 |
| 107 | 904 |
| 108 | 1388 |

### 전체 행 수와 누적 개수 비교 {#frame-cost}

[윈도 집계 실습 파일](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[02-count.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/02-count.sql) ·
[03-running-sum.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/03-running-sum.sql)

아래 두 쿼리는 [센서 6행 예제](/kr/dbms/sql/syntax/window-function-over-syntax/#sensor-counts)를 사용합니다.
`01-setup.sql`로 준비하고 두 쿼리를 마친 뒤 `07-cleanup.sql`로 정리합니다.

```sql
SELECT id, sensor,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       COUNT(*) OVER (PARTITION BY sensor ORDER BY tick, id) AS running_count
FROM DOC_WIN4718
ORDER BY id;

SELECT id, sensor, v,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id) AS running_sum
FROM DOC_WIN4718
ORDER BY id;
```

두 쿼리의 결과를 `id`로 맞춰 비교하면 다음과 같습니다.

| id | sensor | v | total_rows | n_rows | n_values | running_count | running_sum |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | A | 5 | 6 | 4 | 3 | 1 | 5 |
| 2 | A | 7 | 6 | 4 | 3 | 2 | 12 |
| 3 | A | 3 | 6 | 4 | 3 | 3 | 15 |
| 4 | A | NULL | 6 | 4 | 3 | 4 | 15 |
| 5 | B | NULL | 6 | 2 | 1 | 1 | NULL |
| 6 | B | 9 | 6 | 2 | 1 | 2 | 9 |

`n_rows`는 센서별 전체 행 수입니다. `running_count`는 윈도 안에서 `tick, id` 순으로 현재 행까지 셉니다. `COUNT(*)`는 측정값이 NULL인
행도 세므로 5번 행에서 개수는 1이고 합은 NULL입니다.

전체 파티션의 COUNT는 파티션마다 한 번 계산합니다. 첫 행부터 현재까지의 숫자형 SUM은 새로 포함된 값만 더합니다. `ROWS`는 한 행씩, `RANGE`는 정렬 키가 같은
행을 함께 포함합니다. 이동 프레임은 각 출력 행에서 범위를 다시 읽습니다.

### 현재 값과 이동 평균의 차이 {#window-deviation}

[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expressions)
· [01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) ·
[05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql) ·
[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

앞의 6행 실습과 별도로 `01-setup.sql`의 `DOC_LAG_SENSOR`를 사용합니다. 각 행에서 현재 값과 직전 값의 평균을 구하고 현재 값에서 뺍니다.

```sql
SELECT name, time, value,
       value - AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS deviation
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

첫 프레임에는 100 하나만 있어 차이는 0입니다. 다음 두 행은 `110 − 105 = 5`와 `120 − 115 = 5`입니다.

### 집계 범위와 표시 범위 {#filter-scope}

[05-filter.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/05-filter.sql)

100번 측정부터 표시할 때 99번 측정값도 누적합에 포함할지 먼저 정합니다. 아래는 별도 실습입니다. `measurements`가 없는 실습 DB에서 실행하세요. 장치 안에서
`sample_id`는 고유합니다.

```sql
CREATE LOG TABLE measurements (device_id VARCHAR(16), sample_id INTEGER, value INTEGER);
INSERT INTO measurements VALUES ('A', 99, 10);
INSERT INTO measurements VALUES ('A', 100, 5);
```

**선택한 행만 더하기**

같은 SELECT의 `WHERE`에서 99번 행을 제외하면 100번의 누적합은 **5**입니다.

```sql
SELECT device_id, sample_id,
       SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
FROM measurements
WHERE sample_id >= 100
ORDER BY device_id, sample_id;
```

**이전 이력을 포함하고 표시할 행만 고르기**

인라인 뷰에서 먼저 누적하면 99번의 10과 100번의 5를 더합니다. 바깥 SELECT에서 100번만 표시해도 누적합은 **15**입니다.

```sql
SELECT device_id, sample_id, running_sum
FROM (
    SELECT device_id, sample_id,
           SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
    FROM measurements
) m
WHERE sample_id >= 100
ORDER BY device_id, sample_id;
```

| WHERE 위치 | device_id | sample_id | running_sum |
|---|---|---:|---:|
| 집계 전 | A | 100 | 5 |
| 집계 후 | A | 100 | 15 |

같은 원리가 전체 개수에도 적용됩니다. 오늘의 측정 횟수만 필요하면 집계 전에 기간을 제한합니다. 전체 측정 횟수와 함께 오늘의 행만 표시하려면 전체 개수를 구한 뒤 바깥
SELECT에서 기간을 제한합니다.

```sql
DROP TABLE measurements;
```

## 3. 앞뒤 1행의 이동 평균 {#example-3}

`1 PRECEDING AND 1 FOLLOWING`은 **미래 행도** 포함하는 중심 이동 평균입니다.
ID 103은 `(16 + 64 + 100) / 3 = 60`입니다.
첫 행 ID 101은 앞 행이 없어 `(0 + 16) / 2 = 8`로 2행만 평균합니다.

이동 평균에 다음 측정이 필요하므로 원본 뒤에 행이 추가되면 직전의 마지막 행을 다시 계산한 값도 달라질 수 있습니다.
미래 데이터 없이 판정해야 할 때는 현재 행에서 범위를 끝내세요.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/03.json)

```sql
SELECT ID,AVG(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

결과 **18행** 중 앞 8행입니다.

| ID | RESULT |
| --- | --- |
| 101 | 8 |
| 102 | 26.66666667 |
| 103 | 60 |
| 104 | 102.6666667 |
| 105 | 166.6666667 |
| 106 | 241.3333333 |
| 107 | 354.6666667 |
| 108 | 461.3333333 |


## 4. 빈 프레임의 COUNT=0 {#example-4}

`BETWEEN 2 FOLLOWING AND 2 FOLLOWING`은 현재 행에서 정확히 2행 뒤 한 행만 가리킵니다.
표에 보이는 앞 8행은 2행 뒤가 모두 존재해 COUNT가 1입니다.
결과표 아래에 생략된 ID 117과 118에는 두 행 뒤가 없어 프레임이 비고 COUNT가 0이 됩니다.
[전체 결과의 마지막 두 행](/assets/dbms-9.0/time-series-sql/rows/04.json)을 확인하세요.
빈 프레임에서 COUNT는 0이지만 AVG나 SUM은 NULL이므로,
두 결과를 함께 보면 프레임이 비었는지 판별할 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/04.json)

```sql
SELECT ID,COUNT(*) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 FOLLOWING AND 2 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

결과 **18행** 중 앞 8행입니다.

| ID | RESULT |
| --- | --- |
| 101 | 1 |
| 102 | 1 |
| 103 | 1 |
| 104 | 1 |
| 105 | 1 |
| 106 | 1 |
| 107 | 1 |
| 108 | 1 |


## 5. 축약된 ROWS 표현 {#example-5}

`ROWS 2 PRECEDING`은 `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW`의 축약형입니다.
결과가 예제 1과 완전히 같습니다.
상한을 적지 않으면 현재 행까지가 기본입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/05.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS 2 PRECEDING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

결과 **18행** 중 앞 8행입니다.

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 308 |
| 106 | 500 |
| 107 | 724 |
| 108 | 1064 |


## 6. 현재부터 끝까지 합계 {#example-6}

`CURRENT ROW AND UNBOUNDED FOLLOWING`은 방향을 뒤집은 누적 합계입니다.
첫 행 ID 101의 값은 전체 합인 15916이고,
ID 103은 앞의 0과 16이 빠진 15900입니다.
"남은 작업량"처럼 뒤쪽으로 쌓는 값에 사용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/06.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

결과 **18행** 중 앞 8행입니다.

| ID | RESULT |
| --- | --- |
| 101 | 15916 |
| 102 | 15916 |
| 103 | 15900 |
| 104 | 15836 |
| 105 | 15736 |
| 106 | 15592 |
| 107 | 15336 |
| 108 | 15012 |


## 7. 윈도 내부의 모호한 정렬 순서 {#example-7}

`TS13_TIES`에는 같은 시각의 행이 있어 `ORDER BY TIME`만으로는 순서가 정해지지 않습니다.
어느 행이 "앞 1행"인지 알 수 없으므로 거부됩니다.
`OVER(ORDER BY TIME, ID ...)`처럼 **OVER 안에** 보조 키를 추가해야 합니다.
맨 끝의 최종 `ORDER BY`를 고쳐도 해결되지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/07.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME ROWS 1 PRECEDING) FROM TS13_TIES;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ROWS found duplicate ORDER BY keys within a partition. Add a unique secondary key to ORDER BY inside OVER.]
```

`OVER` 안에 `ORDER BY TIME, SEQ`처럼 보조 키를 지정합니다. 같은 시각을 함께 누적하려면 `RANGE`를 사용합니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#row-order)

<details>
<summary>이전 진단 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[이전 서버와의 호환성](/kr/dbms/troubleshooting/tie-conflict/#compatibility)

</details>

## 8. 음수 프레임 폭 {#example-8}

프레임 폭은 0 이상이어야 합니다. `-1 PRECEDING`은 뜻을 정의할 수 없어 거부됩니다.
폭은 정수형 문장 상수이거나 정수 바인드여야 하며,
행마다 달라지는 식은 쓸 수 없습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/08.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME,ID ROWS BETWEEN -1 PRECEDING AND CURRENT ROW) FROM TS13_MOTOR;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_ROWS_BOUND).
```


## 9. 장치별 프레임은 서로 넘나들지 않음 {#example-9}

`PARTITION BY NAME`이 있으면 프레임이 장치 경계에서 잘립니다.
장치 B의 첫 행은 "앞 1행"이 없으므로 자기 값만 집계하며,
앞서 출력된 장치 A의 마지막 값을 끌어오지 않습니다.
`PARTITION BY`를 빼면 서로 다른 장치의 값이 한 이동 평균에 섞이므로 반드시 지정하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/rows/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/rows/09.json)

```sql
SELECT NAME,ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_FILL ORDER BY NAME,TIME,ID;
```

결과 **5행**입니다.

| NAME | ID | RESULT |
| --- | --- | --- |
| A | 201 | 20 |
| A | 202 | 44 |
| A | 203 | 54 |
| B | 204 | 10 |
| B | 205 | 26 |

## TEXT 토픽별 이동 합계와 평균 {#topic-rows}

Machbase 9.0 Standard Edition에서 `PARTITION BY topic`은 토픽 전체가 같은 행을 묶습니다. 각 토픽에서 직전 행과 현재 행으로 합계와 평균을
구합니다. 이 예제는 독립적으로 실행합니다.

```sql
CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       SUM(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_sum,
       AVG(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM DOC_MQTT
ORDER BY seq;
```

| seq | topic | reading | moving_sum | moving_avg |
|---:|---|---:|---:|---:|
| 1 | factory/line01/motor/temperature | 25 | 25 | 25 |
| 2 | factory/line02/motor/temperature | 80 | 80 | 80 |
| 3 | factory/line01/motor/temperature | 27 | 52 | 26 |
| 4 | factory/line02/motor/temperature | 85 | 165 | 82.5 |

3번 행의 평균은 같은 라인의 25와 27을 사용해 26입니다. 각 토픽의 첫 행은 이전 값이 없어 현재 값 하나로 계산합니다.

```sql
DROP TABLE DOC_MQTT;
```

[06-rows.sql](/assets/dbms-9.0/time-series-sql/text-partition/06-rows.sql) ·
[TEXT로 파티션 나누기](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition)

## 결측값 순서

{{< dbms_since "v9.0.0" >}}

윈도 안에서 누락된 값을 마지막에 처리하려면 정렬 키에 NULLS LAST를 지정합니다. 같은 값에는 고유한 보조 키로 순서를 정하세요.

[순위 예제](/kr/dbms/sql/syntax/window-function-over-syntax/)
