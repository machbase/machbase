---
type: dbms
title: HORIZON JOIN · 여러 시점의 상태 비교
weight: 60
toc: true
description: 알람이 발생하기 전과 후의 상태를 같은 간격으로 대조합니다. 오프셋마다 직전 관측을 새로 찾습니다.
aliases:
  - /dbms/time-series-sql/joins/horizon/
  - /dbms-9.0/time-series-sql/joins/horizon/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · HORIZON" "horizon" >}}

그래프에서 경보 **21초**를 선택하세요. 경보 시각을 중심으로 1분 전, 현재, 1분 후의
세 시각을 만들고 각각 마지막 실측을 찾습니다.

| 경보에 더할 시간 | 조회 시각 | 선택한 실측 | 실측에서 조회 시각까지 |
|---|---:|---|---|
| −1분 | −39초 | 없음 | 첫 관측보다 앞섬 |
| 0 | 21초 | 18초의 324 | 3초 |
| +1분 | 81초 | 50초의 2500 | 31초 |

−39초는 예제의 기준 시각보다 39초 앞선 시점입니다. `+1분`에서도 **81초의 새 실측**을
만들지 않습니다. 마지막 관측 이후에도 설비 상태가 실제로 같았는지는 이 결과만으로 알 수 없습니다.

"알람 1분 전, 알람 시점, 알람 1분 후의 상태를 나란히 보고 싶다"는 요구를 한 번에 처리합니다.
HORIZON JOIN은 이벤트마다 여러 시간 오프셋을 더해 조회 시각을 만들고,
**각 조회 시각에서 [ASOF](/kr/dbms/query/joins/asof/)를 수행**합니다.

`LIST(-1m, 0, 1m) AS h`는 이벤트 하나당 세 행을 만들므로
이벤트 6개면 결과는 18행이 됩니다.
`h.offset`은 나노초 정수이고 `h.timestamp`는 계산된 조회 시각이며,
원래 이벤트 시각은 그대로 유지됩니다.

양의 오프셋도 ASOF를 사용하므로 **조회 시각과 같거나 그보다 앞선** 실측을 선택합니다.
너무 오래된 실측을 제외하려면 각 HORIZON JOIN에 [허용차](/kr/dbms/sql/syntax/time-series-join-syntax/#horizon)를 지정합니다.
이때 기준은 오프셋을 더한 조회 시각입니다. 위 예에서 허용차가 5초이면 21초의 선택은 남고,
81초의 선택은 31초 차이라 NULL이 됩니다.
조회 시각에 후보가 없으면 그 오프셋 행은 사라지지 않고 오른쪽만 NULL이 됩니다.

오프셋을 적는 방법은 두 가지입니다.

| 형태 | 설명 |
|---|---|
| `LIST(-1s, 0, 1s)` | 오프셋을 직접 나열합니다. 중복 없이 오름차순이어야 합니다(예제 7). |
| `RANGE FROM -1s TO 4s STEP 2s` | `FROM`부터 `STEP`씩 더해 `TO` **이하**인 마지막 오프셋까지 만듭니다. |

`RANGE`는 `TO`를 넘지 않는 지점까지만 만듭니다. 위 예에서 오프셋은 -1초, 1초, 3초이며
다음 값 5초는 `TO` 4초를 넘으므로 제외됩니다(예제 2).

오프셋 단위는 `ns`, `us`, `ms`, `s`, `m`, `h`, `d`입니다.
길이가 일정하지 않은 월과 년, 그리고 주 단위와 복합 오프셋은 쓸 수 없습니다(예제 8).
시간대를 바꾸는 용도로 사용하지 마십시오.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

각 오프셋에서 선택한 시각에 여러 후보가 있어 `ERR-02391`이 발생하면 해당 후보를 구별할 수 있는 고유한 `TIE FIRST BY` 또는 `TIE LAST BY` 키를
지정합니다. [동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#tie-policies)

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 전, 현재, 후 조회](#example-1) | 정상 |
| 2 | [RANGE의 마지막 TO 이하 offset](#example-2) | 정상 |
| 3 | [현재 시각 한 점](#example-3) | 정상 |
| 4 | [초 단위 전후 상태](#example-4) | 정상 |
| 5 | [FROM과 TO가 같은 한 점](#example-5) | 정상 |
| 6 | [양끝을 포함하는 일정 간격](#example-6) | 정상 |
| 7 | [역순 LIST 거부](#example-7) | 오류 확인 |
| 8 | [HORIZON의 월 단위 거부](#example-8) | 오류 확인 |

## 1. 공통 데이터의 전, 현재, 후 조회 {#example-1}

오프셋 -1분, 0, +1분으로 이벤트마다 3행씩, 모두 18행이 나옵니다.
21초 이벤트의 조회 시각은 -39초, 21초, 81초입니다.
-39초에는 그 이전 관측이 없어 NULL, 21초에는 18초의 324,
81초에는 마지막 관측인 50초의 2500이 선택됩니다.
QUERY_S와 MOTOR_S를 나란히 보면 조회 시각과 실제로 선택된 관측 시각의 차이가 드러납니다.
81초 조회가 50초 값을 가져온 것처럼, 오프셋이 멀면 한참 전의 값이 올 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 h.offset AS OFFSET_NS,CAST((TO_TIMESTAMP(h.timestamp)-1798729200000000000)/1000000000 AS LONG) AS QUERY_S,
 CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1m,0,1m) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

결과 **18행** 중 앞 8행입니다.

| EVENT_ID | EVENT_S | OFFSET_NS | QUERY_S | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- | --- |
| 1 | 10 | -60000000000 | -50 | NULL | NULL |
| 1 | 10 | 0 | 10 | 10 | 100 |
| 1 | 10 | 60000000000 | 70 | 50 | 2500 |
| 2 | 21 | -60000000000 | -39 | NULL | NULL |
| 2 | 21 | 0 | 21 | 18 | 324 |
| 2 | 21 | 60000000000 | 81 | 50 | 2500 |
| 3 | 30 | -60000000000 | -30 | NULL | NULL |
| 3 | 30 | 0 | 30 | 30 | 900 |


## 2. RANGE의 마지막 TO 이하 offset {#example-2}

`RANGE FROM -1s TO 4s STEP 2s`는 -1초, 1초, 3초 세 오프셋을 만듭니다.
다음 값인 5초는 `TO` 4초를 넘으므로 제외되어, `TO`가 4초인데도 오프셋에 4초는 없습니다.
10초 이벤트는 9초, 11초, 13초에서 각각 8초(64), 10초(100), 12초(144)를 선택합니다.
`TO`를 포함하는 오프셋을 원하면 `STEP`으로 정확히 도달하도록 값을 맞추십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/02.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -1s TO 4s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

결과 **18행** 중 앞 8행입니다.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -1000000000 | 64 |
| 1 | 1000000000 | 100 |
| 1 | 3000000000 | 144 |
| 2 | -1000000000 | 324 |
| 2 | 1000000000 | 484 |
| 2 | 3000000000 | 576 |
| 3 | -1000000000 | 784 |
| 3 | 1000000000 | 900 |


## 3. 현재 시각 한 점 {#example-3}

`LIST(0)`은 오프셋이 하나뿐이라 이벤트마다 1행씩 6행이 나옵니다.
결과는 [ASOF 예제 4](/kr/dbms/query/joins/asof/#example-4)와 같습니다.
HORIZON은 오프셋이 0 하나일 때 ASOF와 같아지므로,
비교 기준선을 만들 때 이 형태를 함께 조회하면 편리합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/03.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(0) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

결과 **6행**입니다.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 0 | 100 |
| 2 | 0 | 324 |
| 3 | 0 | 900 |
| 4 | 0 | 1444 |
| 5 | 0 | 1936 |
| 6 | 0 | 2500 |


## 4. 초 단위 전후 상태 {#example-4}

오프셋을 -1초, 0, +1초로 좁혔습니다.
10초 이벤트를 보면 9초에서 8초의 64, 10초에서 100, 11초에서도 **100**입니다.
11초에는 새 관측이 없고 다음 관측이 12초이기 때문입니다.
오프셋을 더해도 그 사이에 관측이 없으면 값이 바뀌지 않습니다.
같은 측정이 반복되면 `MOTOR_S`를 확인해 새 실측이 없었는지 먼저 판단합니다. 필요하면 수집 주기에 맞춰 비교 간격을 늘립니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/04.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1s,0,1s) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

결과 **18행** 중 앞 8행입니다.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -1000000000 | 64 |
| 1 | 0 | 100 |
| 1 | 1000000000 | 100 |
| 2 | -1000000000 | 324 |
| 2 | 0 | 324 |
| 2 | 1000000000 | 484 |
| 3 | -1000000000 | 784 |
| 3 | 0 | 900 |


## 5. FROM과 TO가 같은 한 점 {#example-5}

`RANGE FROM 1s TO 1s STEP 1s`는 오프셋 1초 하나만 만들어 6행이 됩니다.
`FROM`과 `TO`를 같게 두면 `LIST(1s)`와 같은 결과입니다.
46초 이벤트는 47초에서 조회해 44초의 1936을 선택합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/05.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM 1s TO 1s STEP 1s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

결과 **6행**입니다.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 1000000000 | 100 |
| 2 | 1000000000 | 484 |
| 3 | 1000000000 | 900 |
| 4 | 1000000000 | 1764 |
| 5 | 1000000000 | 1936 |
| 6 | 1000000000 | 2500 |


## 6. 양끝을 포함하는 일정 간격 {#example-6}

`RANGE FROM -2s TO 2s STEP 2s`는 -2초, 0, 2초로 양끝이 모두 포함됩니다.
`FROM`에서 `STEP`을 더해 `TO`에 정확히 도달하므로 예제 2와 달리 상한이 빠지지 않습니다.
10초 이벤트는 8초, 10초, 12초에서 각각 64, 100, 144를 선택합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/06.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -2s TO 2s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

결과 **18행** 중 앞 8행입니다.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -2000000000 | 64 |
| 1 | 0 | 100 |
| 1 | 2000000000 | 144 |
| 2 | -2000000000 | 324 |
| 2 | 0 | 324 |
| 2 | 2000000000 | 484 |
| 3 | -2000000000 | 784 |
| 3 | 0 | 900 |


## 7. 역순 LIST 거부 {#example-7}

`LIST(1s,0)`은 오프셋이 내림차순이어서 거부됩니다.
LIST는 중복 없이 오름차순으로 적어야 합니다.
`LIST(0,1s)`처럼 작은 값부터 쓰십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1s,0) AS h;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_HORIZON_ORDER).
```


## 8. HORIZON의 월 단위 거부 {#example-8}

`1mo`는 달마다 길이가 달라 고정 오프셋으로 쓸 수 없어 거부됩니다.
오프셋은 `ns`, `us`, `ms`, `s`, `m`, `h`, `d` 중 하나의 단일 단위여야 합니다.
정확히 30일 뒤를 비교하려면 `30d`를 사용하세요. 달력상 다음 달의 같은 날짜와는 다를 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/horizon/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/08.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1mo) AS h;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2382 - Invalid HORIZON offset. Use a signed literal with one unit (ns, us, ms, s, m, h, d), or 0 without a unit.
```
