---
type: dbms
title: 일반 JOIN · 같은 키를 가진 행 결합
weight: 70
toc: true
description: 한 장비에 여러 경보와 여러 작업이 연결될 때 일반 JOIN으로 생기는 조합을 확인합니다.
aliases:
  - /dbms/time-series-sql/joins/ordinary/
  - /dbms-9.0/time-series-sql/joins/ordinary/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} 이 장의 실습은 9.0 Standard Edition을 사용합니다. 일반 JOIN 문법은 8.5 계열에서도 지원합니다.

설비 하나에 작업 기록 두 건이 있고 두 건 모두 표시해야 한다면 일반 JOIN이 맞습니다.
`ON` 조건을 만족하는 **모든 조합**이 결과가 됩니다. 경보가 울릴 때의 마지막 실측
한 건만 필요하다면 [ASOF JOIN](/kr/dbms/query/joins/asof/)이 적합합니다.

| 오른쪽 측정 18건과 왼쪽 경보 6건을 같은 장치명으로 연결 | 결과 | 이유 |
|---|---:|---|
| 일반 INNER JOIN, `ON e.NAME=m.NAME` | 108행 | 경보 한 건마다 같은 장치의 실측 18건을 붙임 |
| ASOF JOIN, 같은 이름과 5초 허용차 | 6행 | 경보별로 한 행. 60초 경보는 오른쪽만 NULL |
| [HORIZON JOIN](/kr/dbms/query/joins/horizon/#example-1), 경보당 세 시점 | 18행 | 경보 6건에 시점 세 개씩 |
| [SPLICE JOIN](/kr/dbms/query/joins/splice/#example-1) | 22행 | 서로 겹치는 기록 시각 두 개는 하나씩 합침 |

INNER는 일치하는 조합만, LEFT는 왼쪽 미매칭 행까지, RIGHT는 오른쪽 미매칭 행까지 보존합니다.
공통 실습 데이터는 모든 행의 NAME이 같아 세 방식 모두 108행이므로 차이가 드러나지 않습니다.

그래서 차이를 보기 위한 별도 데이터 TS13_L과 TS13_R을 사용합니다.

| 테이블 | 내용 |
|---|---|
| TS13_L | ID 1(K=A), 2(K=B), 3(K=NULL) |
| TS13_R | ID 101(K=A, V=5), 102(K=A, V=6), 103(K=C, V=7), 104(K=NULL, V=8) |

A는 양쪽에 있고, B는 왼쪽만, C는 오른쪽만 있으며 양쪽에 NULL 키가 하나씩 있습니다.

조건을 `ON`에 두는지 `WHERE`에 두는지에 따라 결과가 달라집니다. 이 절의 핵심입니다.

| 위치 | 효과 |
|---|---|
| `ON`에 조건 추가 | 짝지을 **후보**를 줄입니다. 보존 측의 미매칭 행은 남습니다. |
| `WHERE`에 조건 추가 | **완성된 결과**에서 조건이 참인 행만 남습니다. NULL인 열에 어떤 조건을 거는지에 따라 미매칭 행의 유지 여부가 달라집니다. |

그래서 LEFT JOIN 뒤 `WHERE`에서 오른쪽 컬럼이 NULL이 아니기를 요구하면
NULL 확장 행이 모두 사라져 사실상 INNER JOIN과 같아집니다(예제 7).
LEFT JOIN을 썼는데도 왼쪽 행이 사라진다면 이 경우를 의심하십시오.

**NULL 키끼리는 일치하지 않습니다.** 일반 동등 비교에서 `NULL = NULL`은 참이 아니므로,
양쪽의 NULL 키 행은 서로 짝지어지지 않고 각각 미매칭으로 남습니다.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

### 세 테이블 이상을 연결할 때

Machbase 9.0 Standard Edition의
[다중 INNER JOIN](/kr/dbms/sql/syntax/select-syntax/#multi-inner-join)은 앞선 입력의 여러 컬럼으로 새
테이블을 연결할 수 있습니다. [범위 자기 조인](/kr/dbms/sql/syntax/select-syntax/#inner-self-range)은 구간 안에서
일치하는 행을 모두 반환합니다.

시계열 JOIN은 종류에 따라 직전 관측을 선택하거나, 값을 보간하거나, 양쪽의 변화 시각을 합칩니다. 각 방식의 시간 조건과 `TIE` 규칙은
[시계열 JOIN 문법](/kr/dbms/sql/syntax/time-series-join-syntax/)을 따릅니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [INNER의 전체 조합과 미매칭](#example-1) | 정상 |
| 2 | [INNER의 ON에서 후보 값 제한](#example-2) | 정상 |
| 3 | [INNER JOIN 뒤에서 두 ID의 NULL 여부 확인](#example-3) | 정상 |
| 4 | [INNER 공통 데이터의 108행](#example-4) | 정상 |
| 5 | [LEFT의 전체 조합과 미매칭](#example-5) | 정상 |
| 6 | [LEFT의 ON에서 후보 값 제한](#example-6) | 정상 |
| 7 | [LEFT 뒤 WHERE가 NULL 확장을 제거](#example-7) | 정상 |
| 8 | [LEFT 공통 데이터의 108행](#example-8) | 정상 |
| 9 | [RIGHT의 전체 조합과 미매칭](#example-9) | 정상 |
| 10 | [RIGHT의 ON에서 후보 값 제한](#example-10) | 정상 |
| 11 | [RIGHT 뒤 WHERE가 NULL 확장을 제거](#example-11) | 정상 |
| 12 | [RIGHT 공통 데이터의 108행](#example-12) | 정상 |

## 1. INNER의 전체 조합과 미매칭 {#example-1}

K=A인 왼쪽 ID 1이 오른쪽 ID 101과 102 **둘 다**와 짝지어져 2행이 됩니다.
둘 중 어느 한 행을 남기는 기준은 이 조인에 없습니다. 시간상 마지막 한 행을 원하면 시간축을 지정하고 ASOF를 검토하세요.

왼쪽 ID 2(K=B)는 짝이 없어 INNER에서 제외되고,
ID 3(K=NULL)도 오른쪽 NULL 키와 일치하지 않아 제외됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

결과 **2행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 2. INNER의 ON에서 후보 값 제한 {#example-2}

`ON`에 `r.V>5`를 더하면 V=5인 ID 101이 후보에서 빠져 1행만 남습니다.
INNER에는 보존할 측이 없으므로 조건을 `ON`에 두든 `WHERE`에 두든 결과가 같습니다.
차이는 LEFT와 RIGHT에서 나타납니다(예제 6, 10).

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

결과 **1행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |


## 3. INNER JOIN 뒤에서 두 ID의 NULL 여부 확인 {#example-3}

INNER JOIN은 애초에 NULL 확장 행을 만들지 않으므로,
`WHERE`에서 양쪽 ID가 NULL이 아니기를 요구해도 예제 1과 결과가 같습니다.
이 조건이 의미를 갖는 것은 LEFT와 RIGHT입니다(예제 7, 11).

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.sql) · [전체 결과 JSON](/assets/dbms/kr/9.0/time-series-sql/joins/ordinary/03.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

결과 **2행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 4. INNER 공통 데이터의 108행 {#example-4}

공통 실습 데이터로 돌아와 `ON e.NAME=m.NAME`만으로 조인하면 108행이 나옵니다.
이벤트 6행과 motor 18행의 NAME이 모두 같아 `6 × 18` 조합이 전부 만들어지기 때문입니다.

같은 데이터에서 [ASOF 예제 1](/kr/dbms/query/joins/asof/#example-1)은 6행입니다.
이 ASOF 조회에는 오른쪽 실측을 하나 선택하거나 오른쪽을 NULL로 채운 행이 경보마다 하나씩 있습니다.
시각 조건 없이 키만으로 조인하면 결과 행 수가 데이터 양의 곱으로 늘어납니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e INNER JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

결과 **108행** 중 앞 8행입니다.

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |


## 5. LEFT의 전체 조합과 미매칭 {#example-5}

LEFT JOIN이므로 짝이 없는 왼쪽 행도 남아 4행이 됩니다.
ID 1은 101과 102 두 행으로 펼쳐지고, ID 2와 ID 3은 오른쪽이 NULL로 채워집니다.
ID 3(K=NULL)이 오른쪽 NULL 키와 짝지어지지 않는다는 점을 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

결과 **4행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 6. LEFT의 ON에서 후보 값 제한 {#example-6}

`ON`에 `r.V>5`를 더해 ID 101이 후보에서 빠졌지만 **3행이 남습니다**.
ID 1은 102와만 짝지어지고, ID 2와 ID 3은 여전히 NULL 확장으로 보존됩니다.
조건을 `ON`에 두면 후보만 줄고 왼쪽 행은 사라지지 않기 때문입니다.
"조건을 만족하는 오른쪽이 있으면 붙이고, 없으면 비워 둔다"가 이 형태입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

결과 **3행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 7. LEFT 뒤 WHERE가 NULL 확장을 제거 {#example-7}

[예제 5](#example-5)의 LEFT JOIN 뒤에서 두 ID가 모두 있는 행만 선택합니다.
왼쪽 2번과 3번은 짝이 없어 `r.ID`가 NULL이므로 제외됩니다. 남는 두 행은
왼쪽 1번과 오른쪽 101, 102번의 조합입니다.

[예제 6](#example-6)의 `r.V>5` 조건은 여기서 쓰지 않습니다. 따라서 값이 5인 101번도 포함됩니다.
LEFT JOIN을 썼는데 왼쪽 행이 사라지면 최종 `WHERE` 조건을 먼저 확인하세요.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

결과 **2행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 8. LEFT 공통 데이터의 108행 {#example-8}

공통 데이터는 모든 이벤트에 짝이 있어 LEFT도 INNER와 같은 108행입니다.
미매칭이 없으면 LEFT와 INNER의 차이가 드러나지 않습니다.
그래서 차이를 확인할 때는 TS13_L과 TS13_R처럼 미매칭이 있는 데이터가 필요합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e LEFT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

결과 **108행** 중 앞 8행입니다.

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |


## 9. RIGHT의 전체 조합과 미매칭 {#example-9}

RIGHT JOIN은 반대로 짝이 없는 오른쪽 행을 보존해 4행이 됩니다.
K=C인 ID 103과 K=NULL인 ID 104가 왼쪽 NULL로 남습니다.
예제 5의 LEFT 결과와 비교하면 보존되는 쪽이 바뀐 것을 알 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

결과 **4행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 103 |
| NULL | 104 |
| 1 | 101 |
| 1 | 102 |


## 10. RIGHT의 ON에서 후보 값 제한 {#example-10}

`ON`에 `r.V>5`를 더했는데도 **4행이 그대로**입니다. 다만 내용이 바뀝니다.
V=5인 ID 101은 조건을 만족하지 못해 짝을 잃었지만, RIGHT가 보존하는 쪽이므로
사라지지 않고 왼쪽이 NULL인 행으로 남습니다.

보존 측 자신의 값을 `ON`에서 제한하면 행이 줄지 않고 짝만 끊어집니다.
오른쪽 행 수를 줄이려면 `WHERE`에 두거나 입력 서브쿼리에서 걸러야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

결과 **4행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 101 |
| NULL | 103 |
| NULL | 104 |
| 1 | 102 |


## 11. RIGHT 뒤 WHERE가 NULL 확장을 제거 {#example-11}

[예제 9](#example-9)의 RIGHT JOIN에 두 ID가 모두 있어야 한다는 `WHERE` 조건을 추가했습니다.
왼쪽 ID가 NULL인 103, 104번이 빠지고 101, 102번이 남습니다.
[예제 10](#example-10)은 `ON`에서 `r.V>5`로 후보를 제한해 101번 자체를 오른쪽에 보존한 별도 경우입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

결과 **2행**입니다.

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 12. RIGHT 공통 데이터의 108행 {#example-12}

공통 데이터에서는 RIGHT도 108행으로 INNER, LEFT와 같습니다.
세 방식의 차이는 미매칭이 있을 때만 나타납니다.

정리하면, 시계열 데이터를 키만으로 조인하면 어느 방식이든 조합이 곱으로 늘어납니다.
"그 시점의 값 하나"가 필요하면 [ASOF](/kr/dbms/query/joins/asof/), [LT](/kr/dbms/query/joins/lt/), [NEAREST](/kr/dbms/query/joins/nearest/)를,
"구간의 집계"가 필요하면 [WINDOW](/kr/dbms/query/joins/window/)를 사용하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e RIGHT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

결과 **108행** 중 앞 8행입니다.

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |
