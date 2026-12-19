---
type: dbms
title: NEAREST JOIN · 가장 가까운 관측
weight: 30
toc: true
description: 두 수집기의 시계가 어긋난 경우 시간 차가 가장 작은 실측을 고릅니다. 이벤트 뒤의 값도 선택될 수 있습니다.
aliases:
  - /dbms/time-series-sql/joins/nearest/
  - /dbms-9.0/time-series-sql/joins/nearest/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · NEAREST" "nearest" >}}

21초에서 NEAREST는 22초의 484를, ASOF는 18초의 324를 고릅니다. 사건의 원인을 분석할 때 미래 값이 섞이지 않아야 한다면 ASOF가 적합합니다.

NEAREST는 같은 장치의 앞뒤 실측에서 **시각 차이의 절댓값**이 가장 작은 행을 고릅니다.
이벤트 순간의 값을 새로 계산하지 않습니다. 정지처럼 값이 갑자기 달라지는 곳에서는
1초 뒤 관측이 시간상 가깝더라도 정지 전 상태를 나타내지 못할 수 있습니다.

- 경보 시점까지의 마지막 값만 필요하면 [ASOF](/kr/dbms/query/joins/asof/)를 사용합니다.
- 경보와 같은 시각도 제외하려면 [LT](/kr/dbms/query/joins/lt/)를 사용합니다.
- 전후 비교가 목적이면 NEAREST를 사용하되 늦게 도착한 실측이 다음 조회의 선택을 바꿀 수 있음을 고려합니다.

시간차가 같으면 **과거를 먼저** 선택합니다(예제 6).
이 과거 우선 규칙은 "어느 시각을 고를지"에 대한 것이고,
같은 시각에 행이 여러 개일 때의 TIE 정책(예제 7, 8)과는 별개입니다.

`TOLERANCE 5s`는 과거와 미래 양쪽에서 각각 5초 이내를 허용합니다.
생략하면 시간차 제한 없이 가장 가까운 관측을 선택합니다.
값 자체가 NULL인 실제 관측과, 후보가 없어 미매칭된 경우는
[SOURCE와 PROVENANCE](/kr/dbms/query/provenance/)의 출처 정보로 구분할 수 있습니다.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

기준 시각 전후 1초에 각각 실측이 있으면 `TOLERANCE 1s`는 과거 실측을 선택합니다. 두 관측 사이의 간격은 2초이므로 `INTERPOLATE JOIN`에서
`MAX GAP 1s`를 사용하면 NULL입니다. [결과 비교](/kr/dbms/query/joins/interpolate/#nearest-or-interpolate)

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 5초 허용차](#example-1) | 정상 |
| 2 | [정확 시각과 0초 허용차](#example-2) | 정상 |
| 3 | [허용차 2초의 포함 경계](#example-3) | 정상 |
| 4 | [허용차를 생략한 조회](#example-4) | 정상 |
| 5 | [최종 WHERE로 선택 결과 제한](#example-5) | 정상 |
| 6 | [같은 거리이면 과거 관측 선택](#example-6) | 정상 |
| 7 | [동일 시각은 논리 순서로 FIRST 선택](#example-7) | 정상 |
| 8 | [동일 시각은 논리 순서로 LAST 선택](#example-8) | 정상 |
| 9 | [기본 TIE ERROR의 중복 진단](#example-9) | 오류 확인 |
| 10 | [시간축 없는 LOG 입력 거부](#example-10) | 오류 확인 |

## 1. 공통 데이터의 5초 허용차 {#example-1}

[ASOF 예제 1](/kr/dbms/query/joins/asof/#example-1)과 비교하면 미래를 보는 효과가 드러납니다.
21초 이벤트는 과거 18초(3초 차)보다 가까운 미래 22초(1초 차)의 484를 선택하고,
41초 이벤트도 미래 42초의 1764를 선택합니다.
46초 이벤트는 44초와 48초가 모두 2초 차이여서 과거인 44초의 1936을 고릅니다.
60초 이벤트는 가장 가까운 관측이 50초뿐이어서 허용차를 넘겨 NULL입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 108 | 22 | 484 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 115 | 42 | 1764 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. 정확 시각과 0초 허용차 {#example-2}

`TOLERANCE 0s`는 시각이 정확히 같은 관측만 허용합니다.
10초와 30초 이벤트만 같은 초의 관측을 찾고 나머지는 NULL입니다.
LT와 달리 NEAREST는 같은 시각을 후보로 받으므로 결과가 전부 NULL이 되지는 않습니다.
[LT 예제 2](/kr/dbms/query/joins/lt/#example-2)와 비교해 보십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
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

허용차의 경계는 포함입니다. 46초 이벤트는 2초 차이인 44초 관측을 선택합니다.
21초와 41초 이벤트는 미래 쪽이 1초 차이여서 2초 이내에 들어옵니다.
60초 이벤트만 10초 차이로 제외되어 NULL입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. 허용차를 생략한 조회 {#example-4}

TOLERANCE를 생략하면 거리 제한이 없어져 모든 이벤트가 값을 받습니다.
60초 이벤트도 10초 떨어진 50초의 2500을 선택합니다.
제한이 없으면 아무리 먼 관측이라도 "가장 가까운" 값으로 채워지므로,
거리 자체가 의미 있는 분석에서는 허용차를 지정하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. 최종 WHERE로 선택 결과 제한 {#example-5}

최종 WHERE는 선택이 끝난 뒤 적용됩니다.
예제 4에서 이벤트 1과 2가 고른 100과 484가 `m.VALUE>500`에 걸러져 4행만 남습니다.
조건을 만족하는 다른 후보를 다시 찾지 않으므로 두 이벤트는 NULL이 아니라 사라집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

결과 **4행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. 같은 거리이면 과거 관측 선택 {#example-6}

46초 이벤트만 따로 조회해 동점 처리를 확인합니다.
과거 44초와 미래 48초가 모두 2초 차이로 같은 거리인데, 과거인 44초의 1936이 선택됩니다.
이때 44초와 48초는 서로 다른 시각입니다. 같은 거리라는 이유만으로 `TIE ERROR`가 발생하지는 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=5 ORDER BY e.ID;
```

결과 **1행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 5 | 116 | 1936 |


## 7. 동일 시각은 논리 순서로 FIRST 선택 {#example-7}

`TS13_TIES`의 18초에는 SEQ 1(324)과 SEQ 2(325)가 함께 있습니다.
아래 오른쪽 하위 쿼리에서는 `TIME < 20초`로 22초의 관측을 먼저 제외합니다.
따라서 21초 경보에 가장 가까운 후보 시각은 18초입니다. 그 시각에 두 행이 있어 순서를 지정합니다.
이 필터를 빼면 더 가까운 22초가 먼저 선택되어 18초의 중복을 비교하지 않습니다. `TIE FIRST BY r.SEQ`는 SEQ가 작은 324를 선택합니다.
"가장 가까운 시각 고르기"와 "그 시각 안에서 한 행 고르기"는 별개의 단계입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

결과 **1행**입니다.

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. 동일 시각은 논리 순서로 LAST 선택 {#example-8}

`TIE LAST BY r.SEQ`는 같은 18초 그룹에서 SEQ가 큰 325를 선택합니다.
기준은 VALUE의 크기나 INSERT 순서가 아니라 지정한 순서 키의 값입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

결과 **1행**입니다.

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. 기본 TIE ERROR의 중복 진단 {#example-9}

TIE를 지정하지 않으면 기본값은 `TIE ERROR`입니다.
18초에 후보가 둘이므로 하나를 임의로 고르지 않고 오류로 알립니다.
예제 7이나 8처럼 FIRST 또는 LAST와 고유한 순서 키를 지정하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: NEAREST JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

과거와 미래가 같은 거리이면 과거를 먼저 선택합니다. 선택된 시각에 여러 관측이 있을 때 `TIE LAST BY r.SEQ` 등으로 한 행을 고릅니다.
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
LOG와 파생 조회는 `TIMESTAMP(TIME)`으로 어느 컬럼이 시간축인지 직접 선언해야 합니다.
예제 7처럼 선언하면 정상 실행됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/nearest/10.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/nearest/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e NEAREST JOIN TS13_TIES r ON e.NAME=r.NAME;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
