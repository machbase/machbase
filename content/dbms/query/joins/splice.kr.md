---
type: dbms
title: SPLICE JOIN · 두 신호의 변화 시점
weight: 80
toc: true
description: 이벤트와 모터 신호 중 하나가 바뀌는 시점마다 양쪽의 최근 상태를 표시합니다.
aliases:
  - /dbms/time-series-sql/joins/splice/
  - /dbms-9.0/time-series-sql/joins/splice/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · SPLICE" "splice" >}}

그래프에서 21초를 선택하면 같은 경보 2번이 네 행에 나타납니다.
이벤트와 모터의 **기록 시각 중 하나라도 새로 나타날 때마다** 양쪽의 마지막 상태를 한 행으로 표시하기 때문입니다.

| 결과가 생긴 시각 | 이 시각에 새로 기록한 쪽 | 경보 ID | 모터 측정 시각 | 값 |
|---:|---|---:|---:|---:|
| 21초 | 경보 | 2 | 18초 | 324 |
| 22초 | 모터 | 2 | 22초 | 484 |
| 24초 | 모터 | 2 | 24초 | 576 |
| 28초 | 모터 | 2 | 28초 | 784 |

21초에 표시된 324는 18초에 측정한 값입니다. 30초에는 경보 3번과 모터 111번이 함께 기록되므로
그때부터 경보 ID도 바뀝니다. 이 네 행의 원본은 [예제 3](#example-3)에서 확인하세요.

Machbase 9.0 Standard Edition의 SPLICE JOIN은 같은 키에 대해 양쪽 입력의 관측 시각을 합친 시간축을 만듭니다. 어느 한쪽에서 새 관측이 들어오면
반대쪽의 가장 최근 값과 실제 관측 시각을 함께 보여 줍니다.

같은 키와 시각에 양쪽 관측이 하나씩 있으면 한 행으로 합칩니다. 같은 쪽에 여러 관측이 있다면 [동일 시각 처리](#splice-tie)를 확인하세요.

한 번의 경보에 한 행만 필요하면 [ASOF JOIN](/kr/dbms/query/joins/asof/)을 사용합니다.
경보 발생 건수는 SPLICE 결과의 행 수가 아니라 원본 경보에서 셉니다.

실습 데이터에서 모터의 관측 시각은 18개, 경보는 6개입니다.
그중 10초와 30초는 양쪽에 모두 있어 한 행으로 합쳐지므로
합집합 시간축은 `18 + 4 = 22`행이 됩니다(예제 1).

모터는 0초부터 기록되지만 첫 경보는 10초이므로,
0, 4, 8초 행에서는 경보 쪽이 NULL입니다(예제 5).
이 3행을 걸러내면 19행이 됩니다(예제 2).
**19행은 필터를 적용한 결과이며 SPLICE가 항상 돌려주는 고정 행 수가 아닙니다.**

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 예제 1–8은 setup.sql 이후 실행합니다.

[같은 장치의 두 센서 결합하기](#single-key) · [같은 키에 관측이 집중될 때](#key-cost) · [시간 범위와 직전 관측](#splice-range)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/01.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/02.json)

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

경보 2번(21초)만 떼어 보면 4행이 나옵니다.
첫 행의 모터 107번은 경보보다 3초 앞선 원본입니다. 새 측정값은 108, 109, 110번입니다.
최종 `WHERE e.ID=2`는 결합이 끝난 행을 거르므로 경보가 다시 울릴 때까지의 모터 기록이 남습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/03.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/04.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/05.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/06.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/07.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/splice/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 같은 장치의 두 센서 결합하기 {#single-key}

[SPLICE 실습 파일](/assets/dbms-9.0/time-series-sql/splice-key/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/splice-key/01-setup.sql) ·
[02-single-key.sql](/assets/dbms-9.0/time-series-sql/splice-key/02-single-key.sql) ·
[05-cleanup.sql](/assets/dbms-9.0/time-series-sql/splice-key/05-cleanup.sql)

예제 1–8과 독립된 실습입니다. 새 실습 DB에서 두 테이블 이름이 비어 있는지 확인하세요. 센서 A와 B는 모두 장치 1을 측정합니다. 10ms 간격으로 측정하며 B가 A보다
3ms 늦습니다.

`FROM_TIMESTAMP`에 전달하는 정수의 단위는 나노초입니다. 예를 들어 10ms는 10,000,000ns입니다.

```sql
CREATE LOG TABLE splice4719_a (k INTEGER, t DATETIME, v INTEGER);
CREATE LOG TABLE splice4719_b (k INTEGER, t DATETIME, v INTEGER);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(10000000), 10);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(20000000), 20);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(13000000), 30);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(23000000), 40);
```

다음 그림에서 ●는 새 실측이고, 괄호 안은 직전 상태입니다. 첫 사건에는 아직 B의 측정값이 없습니다.

```text
      10 ms       13 ms       20 ms       23 ms
A      ● 10 ───── (10) ──────  ● 20 ───── (20)
B      NULL        ● 30 ────── (30) ────── ● 40
```

`ON a.k = b.k`로 장치를 구분하고 `TIMESTAMP(t)`로 각 입력의 시간축을 지정합니다. `event_ns`는 두 관측 중 더 최근 시각을 나노초로 표시하기 위해
이 쿼리에서 계산한 별칭입니다.

```sql
SELECT CASE WHEN b.t IS NULL OR a.t >= b.t THEN TO_TIMESTAMP(a.t)
            ELSE TO_TIMESTAMP(b.t) END AS event_ns,
       TO_TIMESTAMP(a.t) AS a_ns, a.v AS a_val,
       TO_TIMESTAMP(b.t) AS b_ns, b.v AS b_val
FROM splice4719_a a TIMESTAMP(t)
SPLICE JOIN splice4719_b b TIMESTAMP(t) ON a.k = b.k
ORDER BY event_ns;
```

| EVENT_NS | A_NS | A_VAL | B_NS | B_VAL |
| ---: | ---: | ---: | ---: | ---: |
| 10000000 | 10000000 | 10 | NULL | NULL |
| 13000000 | 10000000 | 10 | 13000000 | 30 |
| 20000000 | 20000000 | 20 | 13000000 | 30 |
| 23000000 | 20000000 | 20 | 23000000 | 40 |

20ms에 A의 값은 20으로 바뀝니다. 이때 B의 값 30은 13ms에 측정한 값입니다. `B_NS`에는 13,000,000이 그대로 남으므로 이 값이 얼마나 오래된 것인지 알
수 있습니다. [원본 ID와 시각 확인](/kr/dbms/query/provenance/#splice-sources)

아래 [조회 시작 시각과 직전 관측](#splice-range)의 차이까지 확인한 뒤 이 예제에서 만든 두 테이블만 삭제합니다.

```sql
DROP TABLE splice4719_a;
DROP TABLE splice4719_b;
```

## 같은 키에 관측이 집중될 때 {#key-cost}

한 장치에 관측이 많으면 두 테이블의 장치 ID 자료형을 맞추고 `ON a.k = b.k`처럼 컬럼을 직접 비교하세요. Machbase 9.0 Standard Edition은
조건이 맞으면 오른쪽 관측을 키별로 먼저 묶어 같은 키를 반복해서 비교하는 비용을 줄입니다. SQL에 별도 옵션을 추가할 필요가 없습니다.

다음 조건은 단일 키 최적화의 적용 범위입니다. 다른 조건의 조인 가능 여부는
[SPLICE 문법](/kr/dbms/sql/syntax/time-series-join-syntax/#splice-key)에서 확인하세요.

- 첫 번째 JOIN에서 같은 타입의 컬럼 한 쌍을 `=`로 연결합니다. `ON b.k = a.k`처럼 순서를 바꿔도 됩니다.
- 양측 모두 기본 시계를 사용합니다. `TIMESTAMP(t)`는 입력의 시간축 컬럼을 지정하므로 기본 시계와 함께 사용할 수 있습니다.

| 키 종류 | 최적화 대상 자료형 |
|---|---|
| 부호 있는 정수 | `SHORT`, `INTEGER`, `LONG` |
| 부호 없는 정수 | `USHORT`, `UINTEGER`, `ULONG` |
| 문자열, 시각, 주소 | `VARCHAR`, `DATETIME`, `IPV6` |

복합 조건, 계산식 키, 명시적 SOURCE ID나 시계 설정, `WITH PROVENANCE`는 기존 비교 경로를 사용합니다. 장치 번호가 공장마다 반복되면
`ON a.factory_id = b.factory_id AND a.device_id = b.device_id`처럼 필요한 조건을 모두 유지하세요.
[성능 점검](/kr/dbms/operations/tuning/performance-query-tuning/#splice-cost)

SPLICE JOIN의 단일 키 최적화는 좌우 자료형이 같아야 합니다. [INTERPOLATE JOIN의 혼합 정수 키](/kr/dbms/query/joins/interpolate/#integer-keys)는
다른 조건을 따릅니다.

### 일치하는 키가 없거나 NULL인 경우

한쪽 입력이 비어 있거나 반대쪽에 같은 키가 없으면 각 원본 행을 유지하고 반대쪽 열을 NULL로 표시합니다. 키의 해시가 같아도 실제 값이 다르면 별개로 처리합니다.

키나 시각이 NULL이면 그 행은 반대쪽이 NULL인 상태로 남고 이후 사건에 값을 전달하지 않습니다. 키와 시각이 유효하고 측정값만 NULL인 경우에는 그 NULL이 최신
관측값으로 이어질 수 있습니다.

## 같은 시각의 관측이 여러 개일 때 {#splice-tie}

[04-tie.sql](/assets/dbms-9.0/time-series-sql/splice-key/04-tie.sql) ·
[기대 결과](/assets/dbms-9.0/time-series-sql/splice-key/expected.json)

이 파일은 별도 테이블 두 개를 준비하고 조회한 뒤 삭제합니다. 10ns에 왼쪽 ID는 1, 2이고 오른쪽 ID는 101, 102, 103입니다. 20ns에 왼쪽 ID 10이
추가됩니다.

| 대표 선택 | 왼쪽 ID | 오른쪽 ID |
|---|---|---|
| `FIRST` | `TIE LEFT FIRST BY L.ID` → 1 | `TIE RIGHT FIRST BY R.ID` → 101 |
| `LAST` | `TIE LEFT LAST BY L.ID` → 2 | `TIE RIGHT LAST BY R.ID` → 103 |

```sql
SELECT L.ID AS LI, R.ID AS RI
FROM T4373_SPP_L L TIMESTAMP(TM)
SPLICE JOIN T4373_SPP_R R TIMESTAMP(TM)
ON L.K=R.K
TIE LEFT FIRST BY L.ID
TIE RIGHT FIRST BY R.ID;
```

| LI | RI |
| ---: | ---: |
| 1 | 101 |
| 2 | 102 |
| 1 | 103 |
| 10 | 101 |

표는 짝을 이해하기 위한 순서입니다. SQL 결과의 표시 순서가 중요하면 최종 `ORDER BY`를 지정합니다.

1. 10ns에는 각 측의 ID 오름차순으로 (1, 101), (2, 102)를 짝짓습니다.
2. 남은 오른쪽 103에는 `TIE LEFT FIRST`가 선택한 왼쪽 1을 붙입니다.
3. 20ns에는 `TIE RIGHT FIRST`가 선택한 오른쪽 101을 이어 붙입니다. `TIE RIGHT LAST BY R.ID`를 쓰면 103이 이어집니다.

`LAST`는 대표값을 선택하며 짝을 짓는 순서를 뒤집지 않습니다. 대표를 선택할 때 `BY` 키 조합은 해당 시각에서 NULL이 없고 유일해야 합니다. 기본 `ERROR`는
대표값을 정해야 하는데 후보가 모호한 경우에 발생합니다.

`ERR-02391`의 `left input` 또는 `right input`으로 어느 쪽의 순서가 모호한지 확인합니다. `TIE LEFT FIRST BY L.ID`와
`TIE RIGHT LAST BY R.ID`처럼 해당 측의 규칙을 지정하세요. 양쪽 모두 모호하면 두 절을 함께 사용합니다.
[동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#tie-policies)

## 조회 시작 시각과 직전 관측 {#splice-range}

[두 센서 예제](#single-key)에서 20ms 이후의 상태를 표시한다고 가정합니다. 전체 이력을 결합한 뒤 사건 시각으로 결과를 고르면 20ms에 A는 20, B는
30입니다. 양쪽 입력에서 20ms 이전 행을 먼저 제외하면 13ms의 B 관측이 사라져 B가 NULL이 됩니다.

최종 `WHERE`는 완성된 결과에 적용됩니다. `b.t`에 20ms 이상의 조건을 걸면 20ms 행도 빠집니다. 이 행의 `b.t`는 13ms이기 때문입니다.
`OR b.t IS NULL`을 추가해도 범위 밖의 실제 시각 13ms는 조건을 통과하지 못합니다.
[범위 탐색 확인](/kr/dbms/operations/tuning/performance-query-tuning/#splice-plan)
