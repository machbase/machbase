---
type: dbms
title: LT JOIN · 같은 시각을 제외한 직전 값
weight: 20
toc: true
description: 설정 변경 직전의 상태를 찾을 때 변경 시각에 이미 반영된 값은 비교에서 제외합니다.
aliases:
  - /dbms/time-series-sql/joins/lt/
  - /dbms-9.0/time-series-sql/joins/lt/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · LT" "lt" >}}

10초를 선택하고 ASOF와 LT를 번갈아 보세요. 같은 시각을 허용하면 100, 제외하면 8초의 값 64가 남습니다.

[ASOF JOIN](/kr/dbms/query/joins/asof/)과 거의 같지만 한 가지가 다릅니다.
ASOF는 이벤트와 **같은 시각**의 관측도 후보로 받아들이는 반면,
LT는 이벤트 시각보다 **엄격히 이전**인 관측만 봅니다.

이 차이는 "변화가 일어나기 직전의 값"이 필요할 때 중요합니다.
설비가 10초에 정지했고 같은 10초에 센서가 정지 상태를 기록했다면,
ASOF는 그 정지 상태를 가져오지만 LT는 정지 직전인 8초의 값을 가져옵니다.
어느 쪽을 쓸지는 같은 시각의 값이 상태 변경 **전**인지 **후**인지에 달려 있습니다.
같은 초에 기록된 행이라도 소수 초가 다르면 실제 시각을 비교합니다.

실습 데이터에서 10초 이벤트는 ASOF가 10초의 100을, LT가 8초의 64를 선택합니다.
30초 이벤트도 30초 관측을 건너뛰고 28초의 784를 선택합니다.

예를 들어 `TOLERANCE 2s`로 10초 경보를 조회하면 **8초 이상, 10초 미만**에서 찾습니다.
8초는 허용 시간의 경계라 포함하고 10초는 경보와 같은 시각이라 제외합니다.
그 사이에 관측이 없으면 왼쪽을 유지하고 오른쪽을 NULL로 반환합니다.
같은 후보 시각의 중복 처리와 입력 필터, 출력 필터의 차이는 ASOF와 같으므로
[ASOF JOIN](/kr/dbms/query/joins/asof/)의 설명을 함께 보십시오.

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

같은 조건의 [ASOF 예제 1](/kr/dbms/query/joins/asof/#example-1)과 비교해 보십시오.
10초 이벤트는 10초 관측을 쓰지 못해 8초의 64를, 30초 이벤트는 28초의 784를 선택합니다.
시각이 정확히 겹치지 않는 21, 41, 46초 이벤트의 결과는 ASOF와 같습니다.
60초 이벤트는 50초와 10초 차이여서 허용차를 넘겨 NULL입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 103 | 8 | 64 |
| 2 | 21 | 107 | 18 | 324 |
| 3 | 30 | 110 | 28 | 784 |
| 4 | 41 | 114 | 38 | 1444 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. 정확 시각과 0초 허용차 {#example-2}

왼쪽 이벤트 여섯 행은 모두 남고 오른쪽의 관측 ID와 값이 전부 NULL입니다.
이벤트보다 엄격히 이전이면서 시간차가 0인 관측은 존재할 수 없습니다.
같은 시각의 관측을 쓰려면 [ASOF의 0초 허용차](/kr/dbms/query/joins/asof/#example-2)를 사용하세요.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | NULL | NULL |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. 허용차 2초의 포함 경계 {#example-3}

허용차의 경계는 포함입니다. 10, 30, 46초 이벤트는 각각 2초 전 관측을 찾아
`TOLERANCE 2s`를 만족하므로 64, 784, 1936을 선택합니다.
3초 전이 가장 가까운 21초와 41초 이벤트는 NULL입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 103 | 64 |
| 2 | NULL | NULL |
| 3 | 110 | 784 |
| 4 | NULL | NULL |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. 허용차를 생략한 조회 {#example-4}

`TOLERANCE`를 생략하면 과거 방향의 거리 제한이 사라집니다. 이 예제는 각 이벤트보다 앞선 실측이 있어 여섯 건 모두 값을 받습니다.
60초 이벤트도 50초의 2500을 선택합니다.
다만 "엄격히 이전"이라는 조건은 그대로여서, 10초 이벤트는 여전히 8초의 64입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 103 | 64 |
| 2 | 107 | 324 |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. 최종 WHERE로 선택 결과 제한 {#example-5}

최종 WHERE는 선택이 끝난 뒤 적용됩니다.
예제 4에서 이벤트 1과 2가 고른 64와 324가 `m.VALUE>500`에 걸러져 4행만 남습니다.
조건을 만족하는 더 오래된 관측을 다시 찾지 않으므로 두 이벤트는 NULL이 아니라 사라집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

결과 **4행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. 오른쪽 입력을 먼저 필터링 {#example-6}

같은 조건을 오른쪽 서브쿼리에 두면 후보 집합 자체가 좁아집니다.
값이 500을 넘는 관측은 24초부터 나타나므로 10초와 21초 이벤트는 후보가 없어 NULL입니다.
예제 5는 4행, 이 예제는 NULL을 포함한 6행입니다.
"조건을 만족하는 직전 값"이 필요하면 이 형태를, "직전 값이 조건을 만족하는 경우"만
보려면 예제 5의 형태를 사용하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN (
 SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE VALUE>500
) m TIMESTAMP(TIME) ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 7. 동일 시각은 논리 순서로 FIRST 선택 {#example-7}

`TS13_TIES`의 18초에는 SEQ 1(324)과 SEQ 2(325)가 함께 있습니다.
21초 이벤트가 이 18초 그룹을 고르면 후보가 둘이므로 순서를 정해야 합니다.
`TIE FIRST BY r.SEQ`는 SEQ가 작은 324를 선택합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

결과 **1행**입니다.

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. 동일 시각은 논리 순서로 LAST 선택 {#example-8}

`TIE LAST BY r.SEQ`는 같은 18초 그룹에서 SEQ가 큰 325를 선택합니다.
기준은 VALUE의 크기나 INSERT 순서가 아니라 지정한 순서 키의 값입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LT JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

기준 시각보다 앞선 직전 시각에 여러 관측이 있습니다. `TIE LAST BY r.SEQ`로 가장 큰 순번을 선택할 수 있습니다.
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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/lt/10.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/lt/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e LT JOIN TS13_TIES r ON e.NAME=r.NAME;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
