---
type: dbms
title: 선택 집계와 보정 합계
weight: 70
toc: true
description: 최대값이 발생한 시각을 구하거나, 합계에 작은 값이 묻히는 문제를 다룹니다.
aliases:
  - /dbms/time-series-sql/aggregates/
  - /dbms-9.0/time-series-sql/aggregates/
---

{{< dbms_since "v9.0.0" >}}

경보가 가장 심했던 순간의 **온도**를 찾는다면, 심각도를 나타내는 `Q`로 행을 고르고
그 행의 온도 `V`를 가져옵니다. `MAX(V)`를 사용하면 온도가 가장 높은 행을
찾게 되므로 질문이 달라집니다.

| 어떤 결과가 필요한가요 | 사용할 식 |
|---|---|
| 가장 높은 온도 | `MAX(V)` |
| 심각도 Q가 가장 높은 행의 온도 | [ARG_MAX(V,Q)](/kr/dbms/sql/functions/arg-max/) |
| 시간순으로 읽을 때 처음 확인된 유효 온도 | [FIRST_NOT_NULL(V)](/kr/dbms/sql/functions/first-not-null/) |
| 큰 양수와 음수가 상쇄되는 동안 작은 값이 빠졌는지 확인 | [SUM, KSUM, NSUM 비교](#example-7) |

| 함수 | 의미 |
|---|---|
| FIRST_NOT_NULL(value) | 입력 순서의 처음 NULL 아닌 값 |
| LAST_NOT_NULL(value) | 입력 순서의 마지막 NULL 아닌 값 |
| ARG_MIN(value,key) | 최소 유효 key 행의 value |
| ARG_MAX(value,key) | 최대 유효 key 행의 value |
| KSUM(value) | 보정 항을 사용하는 부동소수점 합계 |
| NSUM(value) | 크기가 다른 값의 누적을 보정하는 합계 |

`FIRST_NOT_NULL`과 `LAST_NOT_NULL`의 "처음"과 "마지막"은 **시각이 아니라 입력 순서**입니다.
시각으로 자동 정렬하지 않으므로, 파생 조회에 `ORDER BY`를 지정해 순서를 고정해야 합니다.
지정하지 않으면 결과가 달라질 수 있습니다(예제 1과 2를 비교하십시오).

`ARG_MIN`과 `ARG_MAX`에는 두 가지 규칙이 있습니다.

- 비교할 키가 같으면 **집계에 먼저 전달된 행**을 유지합니다. 예제 2처럼 입력 정렬을 바꾸면 선택 결과가 달라집니다.
- 선택한 행의 값이 NULL이면 **그대로 NULL을 반환**합니다.
  값이 있는 다음 후보로 넘어가지 않습니다(예제 1의 `ARG_MAX`).

비교할 키가 NULL이거나 NaN인 행은 후보에서 제외합니다.

결과는 선택한 값의 타입을 유지합니다. DECIMAL의 전체 자릿수와 소수 자릿수, 배열의 원소도 보존됩니다.
입력이 없으면 NULL입니다. 배열 자체를 `ARG_MIN`이나 `ARG_MAX`의 비교 키로는 사용할 수 없습니다.

KSUM은 Kahan, NSUM은 Neumaier 알고리즘을 사용하며 입력을 DOUBLE로 변환해 결과도 DOUBLE로 반환합니다. NULL과 비유한 값은 제외합니다. 유효 입력이 없거나 누적과 최종 결과가 비유한 값이면 NULL입니다.

보정 합계도 유한 정밀도의 부동소수점 계산입니다.
오차를 줄일 뿐 모든 입력에서 수학적으로 정확한 답을 보장하지는 않습니다(예제 7).
금액처럼 정확한 소수 계산이 필요하면 보정 합계가 아니라 DECIMAL 타입을 검토하십시오.

작성 순서와 인자 제약의 전체 정의는
[선택 집계 및 보정 합계 함수 문법](/kr/dbms/sql/functions/aggregation/#first_not_null)에 있습니다.

`TS13_AGG`의 열을 위 예처럼 온도와 심각도로 읽으면 다음과 같습니다.

| ID | 그룹 K | 온도 V | 심각도 Q | 행을 고를 때 확인할 점 |
|---:|---:|---:|---:|---|
| 1 | 1 | NULL | 4 | 최고 심각도. 이 순간의 측정값은 없음 |
| 2 | 1 | 20 | 2 | ID 오름차순에서 심각도 2인 첫 행 |
| 3 | 1 | 30 | 2 | ID 내림차순에서 심각도 2인 첫 행 |
| 4 | 1 | 40 | NULL | 온도는 있지만 심각도 비교에서 제외 |
| 5 | 2 | NULL | NULL | 값도 비교 키도 없는 별도 그룹 |

[보정 합계 예제](#example-7)는 같은 준비 파일에서 만든 별도의 `TS13_SUM`을 사용합니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [입력 순서와 극값 key로 선택](#example-1) | 정상 |
| 2 | [입력 순서를 뒤집은 동률 선택](#example-2) | 정상 |
| 3 | [NULL value를 입력에서 명시 제외](#example-3) | 정상 |
| 4 | [모든 value와 key가 NULL](#example-4) | 정상 |
| 5 | [입력이 없는 집계](#example-5) | 정상 |
| 6 | [DECIMAL payload 타입 보존](#example-6) | 정상 |
| 7 | [큰 값의 상쇄에서 KSUM과 NSUM 비교](#example-7) | 정상 |
| 8 | [일반 유효 관측의 보정 합계](#example-8) | 정상 |
| 9 | [ARRAY를 선택 key로 사용 거부](#example-9) | 오류 확인 |
| 10 | [인자 수가 맞지 않는 선택 집계](#example-10) | 오류 확인 |

## 1. 입력 순서와 극값 key로 선택 {#example-1}

`ORDER BY ID`로 순서를 고정했습니다. 네 결과를 하나씩 보십시오.

- `FIRST_NOT_NULL(V)`는 첫 행의 NULL을 건너뛰고 20을 반환합니다.
- `LAST_NOT_NULL(V)`는 마지막 비NULL인 40입니다.
- `ARG_MIN(V,Q)`는 Q가 가장 작은 2인 행을 찾습니다. 2가 둘이라 먼저 입력된 행의 V인 20입니다.
- `ARG_MAX(V,Q)`는 Q가 가장 큰 4인 첫 행을 고르는데, 그 행의 V가 NULL이라 **NULL**입니다.

마지막 결과가 특히 중요합니다. 값이 있는 다른 행으로 넘어가지 않으므로,
`ARG_MAX`가 NULL이면 "후보가 없다"가 아니라 "고른 행의 값이 NULL이다"일 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/01.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

결과 **1행**입니다.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | NULL |


## 2. 입력 순서를 뒤집은 동률 선택 {#example-2}

`ORDER BY ID DESC`로 순서만 뒤집었는데 세 결과가 바뀝니다.
`FIRST_NOT_NULL`은 40, `LAST_NOT_NULL`은 20으로 예제 1과 정반대가 되고,
`ARG_MIN(V,Q)`도 동률인 두 행 중 이 순서에서 먼저 오는 행의 V인 30이 됩니다.

같은 데이터인데 결과가 달라지므로, 이 함수들을 쓸 때는 반드시 `ORDER BY`로
입력 순서를 고정하십시오. 순서를 지정하지 않으면 실행마다 결과가 바뀔 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/02.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID DESC) s;
```

결과 **1행**입니다.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 40 | 20 | 30 | NULL |


## 3. NULL value를 입력에서 명시 제외 {#example-3}

`WHERE V IS NOT NULL`로 V가 NULL인 행을 먼저 걸렀습니다.
예제 1에서 NULL이던 `ARG_MAX(V,Q)`가 이제 20을 반환합니다.
Q=4인 행이 입력에서 빠지면서 남은 최대 key가 2가 되었기 때문입니다.
"값이 있는 행 중 key가 가장 큰 것"을 원한다면 이렇게 입력에서 미리 거르십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/03.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE V IS NOT NULL ORDER BY ID) s;
```

결과 **1행**입니다.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | 20 |


## 4. 모든 value와 key가 NULL {#example-4}

K=2인 행 하나는 V와 Q가 모두 NULL이어서 네 결과가 전부 NULL입니다.
`FIRST_NOT_NULL`은 비NULL 값이 없어 NULL이고,
`ARG_MIN`과 `ARG_MAX`는 유효한 key가 없어 NULL입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/04.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE K=2 ORDER BY ID) s;
```

결과 **1행**입니다.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 5. 입력이 없는 집계 {#example-5}

`ID<0`으로 한 행도 남지 않게 하면 역시 모두 NULL입니다.
예제 4와 결과가 같으므로, NULL만 보고 "입력이 없었다"와
"입력은 있었지만 값이 NULL이었다"를 구분할 수 없습니다.
둘을 구분해야 하면 `COUNT(*)`를 함께 조회하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/05.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE ID<0 ORDER BY ID) s;
```

결과 **1행**입니다.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 6. DECIMAL payload 타입 보존 {#example-6}

DECIMAL 컬럼 P로 같은 집계를 수행하면 20.25, 40.25, 20.25가 나옵니다.
선택 집계는 고른 값을 DOUBLE로 바꾸지 않고 **원래 타입과 정밀도를 그대로 유지**합니다.
ARRAY payload도 마찬가지로 보존됩니다.
금액 컬럼을 선택할 때 자리수가 깎이지 않는다는 뜻입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/06.json)

```sql
SELECT FIRST_NOT_NULL(P),LAST_NOT_NULL(P),ARG_MIN(P,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

결과 **1행**입니다.

| FIRST_NOT_NULL(P) | LAST_NOT_NULL(P) | ARG_MIN(P,Q) |
| --- | --- | --- |
| 20.25 | 40.25 | 20.25 |


## 7. 큰 값의 상쇄에서 KSUM과 NSUM 비교 {#example-7}

입력은 `1e16`, `1`, `-1e16`이고 수학적으로 정확한 답은 **1**입니다.
1e16에 1을 더하면 DOUBLE의 표현 한계 때문에 1이 그대로 사라지는데,
그 상태에서 1e16을 빼면 0이 남습니다.

| 함수 | 결과 | 설명 |
|---|---|---|
| `SUM` | 0 | 보정 없이 더해 1을 잃습니다. |
| `KSUM` | 0 | Kahan 보정도 이 순서에서는 1을 되살리지 못합니다. |
| `NSUM` | 1 | Neumaier 보정이 1을 되살려 정확한 답을 냅니다. |

KSUM이 항상 SUM보다 낫고 NSUM이 항상 정확한 것은 아닙니다.
값의 크기 차이가 큰 합계에서는 이렇게 실제 데이터로 세 결과를 비교해 보십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/07.json)

```sql
SELECT SUM(V),KSUM(V),NSUM(V) FROM (SELECT ID,V FROM TS13_SUM ORDER BY ID) s;
```

결과 **1행**입니다.

| SUM(V) | KSUM(V) | NSUM(V) |
| --- | --- | --- |
| 0 | 0 | 1 |


## 8. 일반 유효 관측의 보정 합계 {#example-8}

K=1인 V는 NULL, 20, 30, 40이고 KSUM과 NSUM이 모두 90입니다.
NULL은 제외하고 더하며, 자릿수 차이가 크지 않으면 두 알고리즘의 결과가 같습니다.
평범한 계측값 합계에서는 굳이 보정 합계를 쓸 필요가 없다는 뜻입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/08.json)

```sql
SELECT KSUM(V),NSUM(V) FROM TS13_AGG WHERE K=1;
```

결과 **1행**입니다.

| KSUM(V) | NSUM(V) |
| --- | --- |
| 90 | 90 |


## 9. ARRAY를 선택 key로 사용 거부 {#example-9}

ARRAY는 크기를 한 줄로 세울 수 없어 비교 key로 쓸 수 없습니다.
value로는 ARRAY를 쓸 수 있지만 key로는 쓸 수 없다는 점에서,
value와 key의 지원 타입이 다릅니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/09.json)

```sql
SELECT ARG_MIN(V,AR) FROM TS13_RAW;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2037 - Function [ARG_MIN] argument data type does not match.
```


## 10. 인자 수가 맞지 않는 선택 집계 {#example-10}

`ARG_MAX`는 value와 key 두 인자를 받습니다.
인자 하나로 호출하면 무엇을 기준으로 고를지 알 수 없어 거부됩니다.
단순히 최댓값만 필요하면 `MAX`를 쓰십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/aggregates/10.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/aggregates/10.json)

```sql
SELECT ARG_MAX(V) FROM TS13_AGG;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2036 - Function [ARG_MAX] has an invalid argument.
```
