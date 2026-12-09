---
type: docs
title: '13.1.8 SPLICE JOIN: 양쪽 관측의 변화 시점'
weight: 80
toc: true
aliases:
  - /dbms-8.9/time-series-sql/joins/splice/
---

{{< dbms_since "v8.9.0" >}}

지금까지의 JOIN은 **왼쪽 행마다 하나씩** 결과를 만들었습니다.
SPLICE JOIN은 기준을 한쪽에 두지 않고, **양쪽 시각을 모두 합친 시간축**을 만듭니다.
어느 쪽이든 새 관측이 생긴 시점마다 행이 하나 생기고,
반대쪽은 그 시점의 직전 상태를 그대로 유지합니다.

두 신호를 같은 시간축에 나란히 놓고 "이 순간 양쪽이 각각 어떤 상태였는지"
빠짐없이 보려 할 때 씁니다. 같은 시각의 사건은 한 행으로 합쳐집니다.

그래서 **같은 event가 여러 행에 반복될 수 있습니다**.
21초 이벤트는 motor가 22, 24, 28초에 바뀔 때마다 다시 나타납니다(예제 3).
왼쪽 행 수와 결과 행 수가 같지 않다는 점이 다른 JOIN과 가장 크게 다릅니다.

실습 데이터에서 motor의 관측 시각은 18개, event는 6개입니다.
그중 10초와 30초는 양쪽에 모두 있어 한 행으로 합쳐지므로
합집합 시간축은 `18 + 4 = 22`행이 됩니다(예제 1).

motor는 0초부터 기록되지만 첫 event는 10초이므로,
0, 4, 8초 행에서는 event 쪽이 NULL입니다(예제 5).
이 3행을 걸러내면 19행이 됩니다(예제 2).
**19행은 필터를 적용한 결과이며 SPLICE가 항상 돌려주는 고정 행 수가 아닙니다.**

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](../../../reference/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](../../#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [전체 사건 시간축 22행](#example-1) | 정상 |
| 2 | [공통 데이터의 event 존재 조건 19행](#example-2) | 정상 |
| 3 | [21초 이벤트가 carry되는 구간](#example-3) | 정상 |
| 4 | [오른쪽 없는 사건 확인](#example-4) | 정상 |
| 5 | [첫 event 이전 motor 사건](#example-5) | 정상 |
| 6 | [마지막 이벤트와 직전 motor 상태](#example-6) | 정상 |
| 7 | [동등 관계가 아닌 ON 키 거부](#example-7) | 오류 확인 |
| 8 | [명시 시간축 없는 입력 거부](#example-8) | 오류 확인 |

## 1. 전체 사건 시간축 22행 {#example-1}

필터 없이 조회한 전체 합집합입니다.
앞의 3행은 첫 event(10초) 이전의 motor 관측이라 EVENT_ID가 NULL입니다.
event 1(10초)은 motor 104, 105, 106, 107과 짝지어 4행에 걸쳐 나타납니다.
10초에 event가 생긴 뒤 motor가 12, 16, 18초에 세 번 더 바뀌었기 때문입니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/01.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/01.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

결과 **22행** 중 앞 8행입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |


## 2. 공통 데이터의 event 존재 조건 19행 {#example-2}

`e.ID IS NOT NULL`로 event가 없는 앞의 3행을 걸러 19행이 됩니다.
"이벤트가 한 번이라도 발생한 뒤의 구간"만 보려 할 때 쓰는 형태입니다.
반대로 양쪽을 모두 보고 싶으면 예제 1처럼 필터 없이 조회하십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/02.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NOT NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

결과 **19행** 중 앞 8행입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |


## 3. 21초 이벤트가 carry되는 구간 {#example-3}

event 2(21초)만 떼어 보면 4행이 나옵니다.
21초 사건에서는 motor의 직전 상태인 18초의 324가 붙고,
이후 motor가 22, 24, 28초에 바뀔 때마다 **같은 event 2가 다시 나타납니다**.
event 행을 세어 발생 횟수를 계산하면 중복으로 과다 집계되므로,
건수가 필요하면 원본 테이블을 직접 집계하십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/03.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=2 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

결과 **4행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |


## 4. 오른쪽 없는 사건 확인 {#example-4}

`m.ID IS NULL`인 행은 0행입니다.
motor가 0초부터 기록되어 모든 event 시각에 이미 직전 상태가 존재하기 때문입니다.
반대로 한쪽 기록이 늦게 시작하면 그 구간에서 NULL이 생깁니다(예제 5).

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/04.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE m.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

결과 **0행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |


## 5. 첫 event 이전 motor 사건 {#example-5}

`e.ID IS NULL`로 조회하면 motor만 있던 0, 4, 8초 3행이 나옵니다.
SPLICE는 양쪽을 합치므로 한쪽만 존재하는 구간도 결과에 남습니다.
이 3행은 "아직 이벤트가 없었다"는 사실을 보여 줍니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/05.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

결과 **3행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |


## 6. 마지막 이벤트와 직전 motor 상태 {#example-6}

event 6(60초)은 1행만 나옵니다. 60초 이후에 motor 관측이 없기 때문입니다.
값은 마지막 motor 관측인 50초의 2500이 유지됩니다.
10초 전의 값이 현재 상태로 보이므로, 시간축 끝에서는 상태가 얼마나 오래된 것인지
motor 쪽 시각을 함께 조회해 확인하십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/06.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=6 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

결과 **1행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 6 | 118 | 2500 |


## 7. 동등 관계가 아닌 ON 키 거부 {#example-7}

`ON e.VALUE>m.VALUE`처럼 부등호 조건은 거부됩니다.
SPLICE는 "어느 시리즈끼리 묶을지"를 정해야 하므로 ON은 동등 비교여야 합니다.
값 조건으로 입력을 좁히려면 오른쪽 입력 서브쿼리의 WHERE에 두십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/07.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.VALUE>m.VALUE;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_JOIN_ON_OP).
```


## 8. 명시 시간축 없는 입력 거부 {#example-8}

`TS13_L`과 `TS13_R`은 LOG 테이블이라 시간축이 자동으로 정해지지 않습니다.
양쪽 모두 `TIMESTAMP(TIME)`으로 시간축을 선언해야 합니다.
SPLICE는 두 입력의 시각을 합치므로 한쪽만 선언해도 부족합니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/splice/08.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
