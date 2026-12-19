---
type: dbms
title: WINDOW JOIN · 이벤트 주변의 집계
weight: 50
toc: true
description: 한 이벤트에 여러 측정값이 대응할 때 구간 내의 건수와 평균을 계산합니다.
aliases:
  - /dbms/time-series-sql/joins/window/
  - /dbms-9.0/time-series-sql/joins/window/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · WINDOW" "window" >}}

같은 60초 창이라도 경보가 울린 시각에 따라 집계할 행 수가 달라집니다.
그래프에서 21초와 60초를 선택해 보세요. `WINDOW JOIN`은 왼쪽의 경보 한 건마다
오른쪽 실측의 시간 범위를 새로 정하고, 그 범위에 든 관측을 **모두 모아 집계**합니다.

| 경보 | 60초 창 | 포함한 관측 | 해석 |
|---|---|---|---|
| 21초 | −39초 이상 21초 이하 | 0·4·8·10·12·16·18초, 7건 | 합계 904, 평균 약 129.143 |
| 60초 | 0초 이상 60초 이하 | 0~50초의 전체 18건 | 0초의 값 0도 건수에 포함 |

`RANGE BETWEEN 60s PRECEDING AND CURRENT ROW`는 **양끝을 포함**합니다.
같은 시각의 오른쪽 행도 각각 셉니다. 오른쪽 측정값과 시각은 `AVG(m.VALUE)`,
`MAX(m.TIME)`처럼 집계합니다. 경보별로 이미 범위가 정해지므로
[첫 예제](#example-1)에는 별도의 `GROUP BY`가 없습니다.

### 행이 없을 때와 값만 없을 때

| 집계 대상 | COUNT(*) | COUNT(m.VALUE) | AVG(m.VALUE) |
|---|---:|---:|---:|
| 관측이 없는 창 | 0 | 0 | NULL |
| 측정값이 NULL인 관측 하나 | 1 | 0 | NULL |
| 실제로 0을 측정한 관측 하나 | 1 | 1 | 0 |

창이 비면 `SUM`도 NULL입니다. 수집이 중단된 구간을 실제 정지값 0과 구분하려면
두 COUNT를 함께 표시하세요. [경보 전 1분의 평균 조회](/kr/dbms/cookbook/window/)에서
경보 한 건을 따로 확인합니다.

## 창의 경계와 이전 상태

경계에는 PRECEDING, CURRENT ROW, FOLLOWING을 사용합니다. WINDOW JOIN에서 UNBOUNDED는 지원하지 않습니다. NULL 경계는 빈 창이 되며 음수 폭은 0으로 보정됩니다. 역순 범위는 오류입니다.

기본값 `EXCLUDE PREVAILING`은 창 안의 행만 집계합니다.
`INCLUDE PREVAILING`은 유효한 창의 **시작 시각에 정확히 일치하는 관측이 없을 때**
같은 키의 직전 상태 한 행을 추가합니다. 창 안에 다른 측정이 있어도 적용됩니다.

| 창과 관측 | 추가되는 행 | 이유 |
|---|---|---|
| 21초 경보, 19~21초 창 | 18초 | 창이 비어 있고 19초 직전 관측이 있음 |
| 10초 경보, 8~10초 창 | 없음 | 8초에 정확히 일치하는 실측이 있음 |
| 10초 경보, 7~10초 창 | 4초 | 8초와 10초가 들어 있어도 7초에는 관측이 없음 |

세 번째 경우 4초 관측을 더하면 계산 대상은 4·8·10초입니다. 시작 전의 상태를 더한 평균은
창 안의 측정값만 사용한 평균과 다릅니다. `AVG`는 각 행에 같은 가중치를 줍니다.

직전 상태로 선택할 시각에 여러 행이 있으면 `INCLUDE PREVAILING TIE LAST BY r.SEQ`처럼
오른쪽 입력의 고유한 순번으로 한 행을 정합니다. 이 정책은 창 안의 여러 행을 줄이지 않습니다.
[ERR-02391과 동률 처리](/kr/dbms/troubleshooting/tie-conflict/#tie-policies)를 확인하세요.

이 절의 창은 **시간 범위** 기준입니다. 행 개수로 범위를 정하는
[ROWS 윈도 프레임](/kr/dbms/query/rows/)과는 다른 기능입니다.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 과거 1분 창](#example-1) | 정상 |
| 2 | [양끝이 같은 정확 시각 창](#example-2) | 정상 |
| 3 | [3초 창의 하한 포함](#example-3) | 정상 |
| 4 | [관측 없는 창](#example-4) | 정상 |
| 5 | [하한 이전 상태를 추가](#example-5) | 정상 |
| 6 | [4초 창과 COUNT(expr)](#example-6) | 정상 |
| 7 | [WINDOW JOIN의 UNBOUNDED 경계 거부](#example-7) | 오류 확인 |
| 8 | [집계하지 않은 오른쪽 원시값 거부](#example-8) | 오류 확인 |

## 1. 공통 데이터의 과거 1분 창 {#example-1}

창이 60초로 넓어 대부분의 관측이 포함됩니다.
21초 이벤트의 창에는 0, 4, 8, 10, 12, 16, 18초의 7행이 들어가고
평균은 `904 / 7 = 129.1428571`입니다.
이벤트가 뒤로 갈수록 창에 들어오는 행이 4 → 7 → 11 → 14 → 16 → 18로 늘어납니다.
창의 시작이 데이터 시작보다 앞서면 있는 관측만 집계하므로, 초기 구간의 평균은
표본 수가 적다는 점을 N으로 함께 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/01.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 4 | 45 |
| 2 | 7 | 129.1428571 |
| 3 | 11 | 331.6363636 |
| 4 | 14 | 529.4285714 |
| 5 | 16 | 694.5 |
| 6 | 18 | 884.2222222 |


## 2. 양끝이 같은 정확 시각 창 {#example-2}

`0s PRECEDING`은 창의 하한과 상한이 모두 이벤트 시각인 한 점짜리 창입니다.
같은 시각에 관측이 있는 10초와 30초 이벤트만 1행을 집계하고,
나머지는 창이 비어 `COUNT(*)`가 0, AVG는 NULL입니다.
0행과 NULL 평균이 함께 나오면 "그 시점에 측정이 없었다"는 뜻입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/02.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 0s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 1 | 100 |
| 2 | 0 | NULL |
| 3 | 1 | 900 |
| 4 | 0 | NULL |
| 5 | 0 | NULL |
| 6 | 0 | NULL |


## 3. 3초 창의 하한 포함 {#example-3}

21초 이벤트의 창은 `[18, 21]`이고 하한을 포함하므로 18초 관측 1행이 들어갑니다.
10초 이벤트는 `[7, 10]`에서 8초와 10초 2행을 모아 평균 82,
30초 이벤트는 `[27, 30]`에서 28초와 30초 2행을 모아 842가 됩니다.
하한이 포함인지 확인할 때 21초 이벤트를 기준으로 삼으십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/03.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 3s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |


## 4. 관측 없는 창 {#example-4}

창을 2초로 더 좁히면 21초 이벤트의 창이 `[19, 21]`이 되어 18초 관측이 빠집니다.
21, 41, 60초 이벤트의 창이 비어 `COUNT(*)`가 0이고 평균은 NULL입니다.
창 폭이 수집 주기보다 좁으면 이렇게 빈 창이 자주 생깁니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/04.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 0 | NULL |
| 3 | 2 | 842 |
| 4 | 0 | NULL |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |


## 5. 하한 이전 상태를 추가 {#example-5}

예제 4와 같은 2초 창에 `INCLUDE PREVAILING`만 더했습니다.
비어 있던 21초 이벤트의 창에 하한 직전 상태인 18초의 324가 추가되고,
41초에는 38초의 1444, 60초에는 50초의 2500이 추가되어 더 이상 NULL이 없습니다.
10, 30, 46초 이벤트의 결과는 변하지 않습니다. 각각 하한인 8, 28, 44초에 정확히 일치하는 실측이 있습니다.
추가된 행은 창 밖의 관측이므로, 구간 평균의 의미가 달라지는 점을 유의하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/05.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW
INCLUDE PREVAILING
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 1 | 2500 |


## 6. 4초 창과 COUNT(expr) {#example-6}

창을 4초로 하면 46초 이벤트의 창이 `[42, 46]`이 되어 42초와 44초 2행이 들어가고
평균은 `(1764 + 1936) / 2 = 1850`입니다.
예제 4의 2초 창에서는 1행뿐이어서 1936이었습니다.
창 폭을 바꾸면 표본 수와 평균이 함께 달라지므로 N을 함께 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/06.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 4s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 2 | 1850 |
| 6 | 0 | NULL |


## 7. WINDOW JOIN의 UNBOUNDED 경계 거부 {#example-7}

WINDOW JOIN은 `UNBOUNDED` 경계를 지원하지 않습니다.
시간창은 이벤트 시각을 기준으로 한 유한한 범위여야 하기 때문입니다.
`60s PRECEDING`처럼 구체적인 기간을 지정하십시오.
처음부터 누적하는 집계가 필요하면 [ROWS 윈도 프레임](/kr/dbms/query/rows/)을 사용하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/07.json)

```sql
SELECT COUNT(*) FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_WINDOW_UNBOUNDED).
```


## 8. 집계하지 않은 오른쪽 원시값 거부 {#example-8}

`m.VALUE`를 집계 없이 조회해 거부됩니다.
창에는 행이 여러 개 들어올 수 있어 어느 행의 값을 보여 줄지 정할 수 없기 때문입니다.
`AVG(m.VALUE)`나 `MAX(m.VALUE)`처럼 집계하거나,
한 행만 필요하면 [ASOF](/kr/dbms/query/joins/asof/)를 사용하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/window/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/window/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN 1s PRECEDING AND CURRENT ROW;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_WINDOW_AGGREGATE).
```
