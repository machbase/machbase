---
type: dbms
title: 기준 시각의 전체 설비 상태판
weight: 60
toc: true
description: 같은 시각의 실측이 없는 설비도 화면에서 사라지지 않도록 대상 목록부터 만듭니다.
aliases:
  - /dbms/time-series-sql/sample/tag-targets/
  - /dbms-9.0/time-series-sql/sample/tag-targets/
---

{{< dbms-path "설비 상태판" "등록 태그" "목표 시각 지정" "시간 JOIN" "미매칭은 NULL" >}}

{{< dbms_since "v9.0.0" >}}

경보가 발생한 시각에 모든 설비의 상태를 나란히 보여 주려면 **등록된 태그를 먼저 조회**하세요.
측정 이력에서 시작하면 보고 싶은 시간에 데이터가 없던 장치가 목록에서 빠질 수 있습니다.

1. `METADATA`에서 표시할 태그를 고릅니다. 아래 예제 1~6의 `WHERE NAME='edu27_main'`은
   한 장치의 처리 과정을 보기 위한 제한입니다. 전체를 보려면 이 이름 제한을 빼고 대상 목록을 확인합니다.
2. 태그마다 목표 시각을 DATETIME으로 만들어 `TIMESTAMP(TARGET_TIME)`으로 지정합니다.
3. 이 목록을 조인의 왼쪽에 둡니다. 오른쪽 실측을 찾지 못해도 이름과 목표 시각은 남습니다.
4. 최종 `WHERE`에서 오른쪽 값이 있는 행만 요구하면 미수신 장치가 빠집니다.
   먼저 왼쪽 태그 수와 결과 행 수를 비교하세요.

무엇을 보여 줄지에 따라 JOIN을 고릅니다.

| 원하는 값 | 사용 |
|---|---|
| 특정 시각까지 확인된 마지막 실측 | [ASOF JOIN](/kr/dbms/query/joins/asof/)과 허용차 |
| 실제로 측정된 값 중 가장 가까운 것 | [NEAREST JOIN](/kr/dbms/query/joins/nearest/) + `TOLERANCE` |
| 앞뒤 관측으로 계산한 추정값 | [INTERPOLATE JOIN](/kr/dbms/query/joins/interpolate/) + `COLUMNS`, `MAX GAP` |

모든 태그에 같은 목표 시각을 적용할 수도 있고, 태그마다 다른 DATETIME을 만들어도 됩니다.

파생 입력의 목표 컬럼은 `TIMESTAMP(TARGET_TIME)`으로 **직접 선언**해야 합니다(예제 7).
그리고 그 컬럼은 문자열이 아니라 DATETIME이어야 합니다(예제 8).
`'2027-01-01'` 같은 문자열은 세션 설정에 따라 해석이 달라지므로,
`FROM_TIMESTAMP`로 DATETIME을 만들어 노출하십시오.

공통 실습의 `TS13_MOTOR`에는 2초 또는 4초 간격으로 관측 18건이 들어 있습니다. 값은 지난 초의 제곱입니다.
10초=100, 18초=324, 22초=484, 44초=1936, 48초=2304, 50초=2500입니다.

한 시점의 실측이나 보간값은 [시계열 JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/)으로 구합니다.
여러 시점의 구간 평균을 채울 때는 [SAMPLE과 EXPECT KEYS](/kr/dbms/sql/syntax/sample-fill-syntax/)를 확인하세요.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [태그 집합의 기준 시각에 최근접 관측](#example-1) | 정상 |
| 2 | [동일 거리의 과거 관측 선택](#example-2) | 정상 |
| 3 | [허용차 밖이면 태그 행 유지](#example-3) | 정상 |
| 4 | [정확 시각만 허용](#example-4) | 정상 |
| 5 | [정확 시각이 없으면 NULL](#example-5) | 정상 |
| 6 | [태그 집합의 기준 시각에 원본 보간](#example-6) | 정상 |
| 7 | [DATETIME 목표 컬럼을 지정하지 않음](#example-7) | 오류 확인 |
| 8 | [문자열을 지정 시간축으로 사용 거부](#example-8) | 오류 확인 |

## 1. 태그 집합의 기준 시각에 최근접 관측 {#example-1}

목표 시각 21초에서 가장 가까운 실제 관측을 찾습니다.
과거 18초는 3초 차이, 미래 22초는 1초 차이이므로 22초의 484가 선택됩니다.
`METADATA`에서 태그를 뽑아 왼쪽에 두었으므로 결과는 태그 수만큼 나옵니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/01.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

결과 **1행**입니다.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | 484 |


## 2. 동일 거리의 과거 관측 선택 {#example-2}

목표 시각 46초에서 44초와 48초가 모두 2초 차이로 같은 거리입니다.
NEAREST는 동점일 때 과거를 선택하므로 44초의 1936이 나옵니다.
같은 거리에서 어느 쪽이 나올지 추측하지 말고 이 규칙에 기대십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/02.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729246000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

결과 **1행**입니다.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:46 | 1936 |


## 3. 허용차 밖이면 태그 행 유지 {#example-3}

목표 시각 60초에서 가장 가까운 관측은 50초이고 10초 차이여서 `TOLERANCE 5s`를 넘깁니다.
값은 NULL이지만 **태그 행은 사라지지 않습니다**.
화면에 설비는 그대로 두고 값만 "데이터 없음"으로 표시할 수 있습니다.
허용차를 넓히면 10초 전의 값이 현재 값처럼 보이므로, NULL로 두는 편이 안전한 경우가 많습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/03.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729260000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

결과 **1행**입니다.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:01:00 | NULL |


## 4. 정확 시각만 허용 {#example-4}

`TOLERANCE 0s`는 목표 시각과 정확히 같은 관측만 허용합니다.
10초에는 실제 관측이 있어 100이 나옵니다.
목표 시각과 정확히 일치하는 실측만 인정할 때 사용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/04.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729210000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

결과 **1행**입니다.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:10 | 100 |


## 5. 정확 시각이 없으면 NULL {#example-5}

같은 `TOLERANCE 0s`로 21초를 조회하면 그 시각에 관측이 없어 NULL입니다.
예제 1은 같은 21초에서 484를 반환했습니다. 허용차만 달랐습니다.
두 방식 모두 실제로 측정한 값을 사용합니다. 허용차는 목표 시각과 다른 시각의 실측도 표시할지 결정합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/05.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

결과 **1행**입니다.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | NULL |


## 6. 태그 집합의 기준 시각에 원본 보간 {#example-6}

같은 21초를 INTERPOLATE JOIN으로 조회하면 444가 나옵니다.
18초의 324와 22초의 484를 직선으로 이어 21초 지점을 계산한 값입니다.
예제 1의 484는 실제 관측이고 이 444는 계산값이라는 점이 다릅니다.

이 보간은 **원본 관측 사이**를 잇습니다.
SAMPLE 버킷의 평균을 보간하는 [LINEAR](/kr/dbms/query/sample/linear-gap/)와는 다른 연산입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/06.json)

```sql
SELECT t.NAME,m.VALUE AS INTERPOLATED_VALUE
FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main') t TIMESTAMP(TARGET_TIME)
INTERPOLATE JOIN TS13_MOTOR m ON t.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

결과 **1행**입니다.

| NAME | INTERPOLATED_VALUE |
| --- | --- |
| edu27_main | 444 |


## 7. DATETIME 목표 컬럼을 지정하지 않음 {#example-7}

파생 입력에 `TARGET_TIME`이라는 DATETIME 컬럼이 있어도 `TIMESTAMP()` 선언이 없어 거부됩니다.
컬럼 이름만으로 시간축을 추론하지 않기 때문입니다.
`t TIMESTAMP(TARGET_TIME)`처럼 어느 컬럼이 기준 시각인지 직접 적으십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/07.json)

```sql
SELECT t.NAME FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA) t NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 8. 문자열을 지정 시간축으로 사용 거부 {#example-8}

`'2027-01-01'`은 문자열이므로 시간축으로 쓸 수 없습니다.
문자열은 세션의 날짜 형식과 시간대 설정에 따라 다르게 해석될 수 있기 때문입니다.
`FROM_TIMESTAMP`나 `TO_DATE`로 DATETIME을 만들어 노출하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/tag-targets/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/tag-targets/08.json)

```sql
SELECT t.NAME FROM (SELECT NAME,'2027-01-01' AS TARGET_TIME FROM TS13_MOTOR METADATA) t TIMESTAMP(TARGET_TIME) NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
