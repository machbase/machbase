---
type: dbms
title: ASOF JOIN · 직전 상태
weight: 10
toc: true
description: "경보 시각 이하에서 같은 장치의 가장 늦은 측정을 찾습니다. 같은 시각을 포함하고 허용 시간을 넘긴 실측은 제외합니다."
aliases:
  - /dbms/time-series-sql/joins/asof/
  - /dbms-9.0/time-series-sql/joins/asof/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · ASOF" "asof" >}}

10초, 21초, 60초를 차례로 선택하세요. 허용차가 5초이면
**경보 5초 전부터 경보 시각까지** 양 끝을 포함해 찾습니다.

| 경보 시각 | 후보를 찾는 구간 | 구간 안의 실측 시각 | 선택 |
|---|---|---|---|
| 10초 | 5초 이상, 10초 이하 | 8초, 10초 | 10초의 100 |
| 21초 | 16초 이상, 21초 이하 | 16초, 18초 | 18초의 324 |
| 60초 | 55초 이상, 60초 이하 | 없음 | 오른쪽 열만 NULL |

경보와 모터가 서로 다른 간격으로 기록될 때, ASOF는 같은 장치의 실측 중
**경보 시각 이하에서 가장 늦은 행**을 고릅니다. 두 기록의 시각이 같아도 선택됩니다.
측정 시각을 기준으로 조회하면 서버에 나중에 들어온 과거 실측도 다음 조회의 후보가 될 수 있습니다.

`TOLERANCE 5s`는 선택 관측과 이벤트의 차이가 5초 이하인 경우만 허용합니다. 생략하면 과거 방향의 시간차에 제한이 없습니다. 후보가 없거나 허용 시간을 넘으면 왼쪽 이벤트를 유지하고 오른쪽을 NULL로 반환합니다.

이 장의 실습 데이터로 보면 21초에 발생한 이벤트는 18초 관측을 선택합니다.
22초 관측이 더 가깝지만 이벤트보다 미래이므로 후보가 아닙니다.
아래 예제에서 허용차 값을 바꾸며 이 동작을 확인합니다.

## 중복과 필터 위치

동일 키와 시각의 후보가 여러 개이면 기본 `TIE ERROR`는 오류를 반환합니다. `TIE FIRST BY m.SEQ` 또는 `TIE LAST BY m.SEQ`로 논리적 순서를 지정합니다. 순서 키가 NULL이거나 끝까지 동률이면 선택하지 않고 오류를 반환합니다. 물리 저장 순서에 의존하지 마십시오.

오른쪽 입력의 서브쿼리 WHERE는 후보를 먼저 제한합니다. 최종 WHERE는 이미 선택된 결과를 거릅니다. 최종 WHERE가 선택 관측을 제거해도 그다음 후보를 다시 선택하지 않습니다. 여러 시간 JOIN을 연결할 때의 기준 시각은 최초 왼쪽 행의 시각입니다.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 5초 허용차](#example-1) | 정상 |
| 2 | [정확 시각과 0초 허용차](#example-2) | 정상 |
| 3 | [허용차 2초의 포함 경계](#example-3) | 정상 |
| 4 | [허용차를 생략한 조회](#example-4) | 정상 |
| 5 | [최종 WHERE로 선택 결과 제한](#example-5) | 정상 |
| 6 | [오른쪽 입력을 먼저 필터링](#example-6) | 정상 |
| 7 | [동일 시각은 논리 순서로 FIRST 선택](#example-7) | 정상 |
| 8 | [동일 시각은 논리 순서로 LAST 선택](#example-8) | 정상 |
| 9 | [기본 TIE ERROR의 중복 진단](#example-9) | 오류 확인 |
| 10 | [시간축 없는 LOG 입력 거부](#example-10) | 오류 확인 |

## 1. 공통 데이터의 5초 허용차 {#example-1}

`TOLERANCE 5s`는 이벤트와 같은 시각의 관측과 그보다 최대 5초 앞선 관측을 허용합니다.
21초 이벤트는 18초 관측(324)을 고르고, 22초 관측은 미래이므로 보지 않습니다.
60초 이벤트가 쓸 수 있는 가장 늦은 관측은 50초뿐이어서 10초 차이로 허용차를 넘겨 NULL입니다.
오른쪽이 NULL이어도 왼쪽 이벤트 6행은 모두 남습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 107 | 18 | 324 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 114 | 38 | 1444 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. 정확 시각과 0초 허용차 {#example-2}

`TOLERANCE 0s`는 시각이 정확히 같은 관측만 허용합니다.
10초와 30초 이벤트만 같은 시각의 관측(104, 111)을 찾습니다. 나머지 네 행의 오른쪽 열은 NULL입니다.
허용차를 0으로 두면 ASOF가 사실상 동일 시각 조회로 좁혀집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. 허용차 2초의 포함 경계 {#example-3}

허용차의 경계는 **포함**입니다. 46초 이벤트는 44초 관측과 정확히 2초 차이인데
`TOLERANCE 2s`를 만족해 1936을 선택합니다.
3초 차이인 21초와 41초 이벤트는 행이 남고 오른쪽 실측 열만 NULL입니다.
경계값이 포함인지 확인할 때 이 예제를 기준으로 삼으십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. 허용차를 생략한 조회 {#example-4}

TOLERANCE를 생략하면 과거 방향 시간차에 제한이 없습니다.
예제 1에서 NULL이던 60초 이벤트도 10초 전인 50초 관측(2500)을 선택하므로 NULL이 사라집니다.
같은 키의 이전 관측 자체가 없다면 허용차를 생략해도 NULL입니다.
측정이 멈춘 구간에서는 한참 전의 값이 현재 상태처럼 보일 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 107 | 324 |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. 최종 WHERE로 선택 결과 제한 {#example-5}

최종 WHERE는 JOIN이 **선택을 마친 뒤** 적용됩니다.
예제 4에서 이벤트 1과 2가 고른 값은 100과 324여서 `m.VALUE>500`에 걸러지고 4행만 남습니다.
이때 조건을 만족하는 더 오래된 관측을 다시 찾지는 않으므로,
이벤트 1과 2는 NULL로 남는 것이 아니라 결과에서 아예 빠집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

결과 **4행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. 오른쪽 입력을 먼저 필터링 {#example-6}

같은 `VALUE>500` 조건을 오른쪽 서브쿼리에 두면 후보 집합 자체가 바뀝니다.
값이 500을 넘는 관측은 24초부터 나타나므로 10초와 21초 이벤트는 고를 후보가 없어 NULL이 됩니다.
조건은 같지만 예제 5는 4행, 이 예제는 NULL을 포함한 6행입니다.
조건을 **후보 제한**에 쓸 것인지 **결과 필터**에 쓸 것인지 먼저 정하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN (
 SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE VALUE>500
) m TIMESTAMP(TIME) ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 7. 동일 시각은 논리 순서로 FIRST 선택 {#example-7}

`TS13_TIES`에는 18초에 SEQ 1(324)과 SEQ 2(325)가 함께 들어 있습니다.
21초 이벤트가 이 18초 그룹을 고르면 후보가 둘이므로 순서를 정해야 합니다.
`TIE FIRST BY r.SEQ`는 SEQ가 작은 쪽인 324를 선택합니다.
순서 키는 비어 있지 않고 그룹 안에서 고유해야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

결과 **1행**입니다.

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. 동일 시각은 논리 순서로 LAST 선택 {#example-8}

같은 데이터에 `TIE LAST BY r.SEQ`를 지정하면 SEQ가 큰 쪽인 325를 선택합니다.
기준은 VALUE의 크기나 INSERT 순서가 아니라 지정한 순서 키의 값입니다.
어느 쪽이 업무상 "나중 기록"인지는 데이터를 넣는 쪽에서 SEQ로 표현해야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

결과 **1행**입니다.

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. 기본 TIE ERROR의 중복 진단 {#example-9}

TIE를 지정하지 않으면 기본값은 `TIE ERROR`입니다.
18초에 후보가 둘이므로 둘 중 하나를 조용히 고르지 않고 오류로 알립니다.
예제 7이나 8처럼 FIRST 또는 LAST와 고유한 순서 키를 지정해 해결하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ASOF JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

기준 시각 이하에서 선택한 시각에 관측이 여러 개입니다. `TIE FIRST BY r.SEQ`로 가장 작은 순번을 선택할 수 있습니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#resolve)

<details>
<summary>이전 진단 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[이전 서버와의 호환성](/kr/dbms/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. 시간축 없는 LOG 입력 거부 {#example-10}

`TS13_TIES`는 LOG 테이블이고 TIME이라는 컬럼도 있지만, 이름만으로 시간축이 되지는 않습니다.
TAG 테이블은 BASETIME을 시간축으로 쓰는 반면, LOG와 파생 조회는 어느 컬럼이 시간축인지
`TIMESTAMP(TIME)`으로 직접 선언해야 합니다. 예제 7처럼 선언하면 정상 실행됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/asof/10.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/asof/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e ASOF JOIN TS13_TIES r ON e.NAME=r.NAME;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
