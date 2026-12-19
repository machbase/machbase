---
type: dbms
title: PIVOT · 행을 비교 열로 변환
weight: 80
toc: true
description: 같은 시간의 온도와 진동이 별도 행일 때 한 행의 서로 다른 열로 전개합니다.
aliases:
  - /dbms/time-series-sql/pivot/
  - /dbms-9.0/time-series-sql/pivot/
---

{{< dbms-path "피벗 키 선택" "행의 기준 시각" "열로 옮길 이름" "같은 조합의 집계" "결과 열" >}}

보고서 열이 정해져 있으면 `IN` 목록에 이름과 순서를 적습니다.
새 태그에 맞춰 열을 바꾸려면 [동적 목록](#example-6)을 사용하고 SQL을 다시 준비해
결과의 열 구성을 확인합니다.

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} 단일 집계와 고정 IN 목록은 8.5 계열에서도 지원합니다. 여러 집계, 별칭, 명시적 GROUP BY, IN (SELECT ...)는 9.0 계열부터 지원합니다.

시계열은 보통 "태그 이름, 시각, 값" 형태의 세로형으로 저장됩니다.
그런데 설비 세 대의 온도를 나란히 비교하려면 태그별로 **열**이 필요합니다.
PIVOT은 세로형 관측을 열로 펼쳐 이 모양을 만듭니다.

```text
세로형(저장)                   PIVOT 결과(비교)
K  V                           K1   K2
1  20                          74   12
1  24       ──PIVOT──▶
1  30
2  5
2  7
```

아래 예제는 TS13_PIVOT을 사용합니다. K=1인 세 행의 V는 20, 24, 30이고
K=2인 두 행은 5, 7입니다. K=3인 행은 없습니다.
그림은 시간 열을 빼고 전체 기간을 합산한 예입니다. 시각별 비교표가 필요하다면
안쪽 SELECT에 시각을 남기세요. 장치별 측정 시각이 제각각일 때는
[SAMPLE BY](/kr/dbms/query/sample/)로 구간 시작을 맞춘 결과를 사용할 수 있습니다.

열 이름과 순서는 다음 규칙으로 정해집니다.

- `IN` 목록에 적은 **순서가 그대로 결과 열 순서**입니다(예제 5).
- 집계가 하나면 IN 별칭이 열 이름입니다(`K1`).
- 집계가 여러 개면 `IN별칭_집계별칭`이 됩니다(`K1_TOTAL`, `K1_N`). 예제 3을 보십시오.
- 셀에는 `AVG(V)+1`처럼 집계 결과를 쓰는 식도 지정할 수 있습니다(예제 4).

`GROUP BY`를 생략하면 **입력에 남은 열이 모두 자동으로 그룹 키**가 됩니다.
FOR 키와 집계 인자만 제외하기 때문입니다.
그래서 파생 조회에 필요 없는 열이 하나 섞이면 그룹이 잘게 쪼개져
의도한 비교표가 나오지 않습니다. 예제 1과 예제 7을 비교하면 차이가 분명합니다.
비교할 축을 정확히 지정하려면 `GROUP BY`를 명시하십시오.

## 0과 NULL을 읽는 방법

| 상황 | SUM(V) | COUNT(V) | 해석 |
|---|---:|---:|---|
| 현재 그룹에서 해당 키의 값 0이 한 건 | 0 | 1 | 실측 0 |
| 해당 키의 값이 전부 NULL | NULL | 0 | 더할 값 없음 |
| 그룹은 있지만 해당 키의 입력 행이 없음 | NULL | 0 | [예제 3](#example-3)의 K3 |
| 외부 조인에서 피벗 결과 행을 찾지 못함 | NULL | NULL | 결과 행 전체가 미매칭 |

`COUNT(V)`는 값이 있는 행만 셉니다. NULL만 들어온 경우와 한 건도 들어오지 않은 경우를
구분해야 한다면 원본 행 수도 함께 확인하세요.

## 조회 결과로 열 목록 만들기

`IN` 자리에 SELECT를 써서 키 목록을 조회할 수도 있습니다([예제 6](#example-6)).
다만 **결과 열 구성은 prepare 시점에 고정**됩니다.
같은 준비문을 다시 실행해도 그 사이에 새로 생긴 키의 열은 추가되지 않습니다.

| 순서 | 원본에 있는 키 | 준비된 조회의 결과 열 |
|---|---|---|
| 최초 준비 | 1, 2 | 1, 2 |
| 키 3이 추가된 뒤 같은 준비문 재실행 | 1, 2, 3 | 1, 2 |
| SQL을 새로 준비 | 1, 2, 3 | 1, 2, 3 |

앱에서는 SQL을 다시 준비한 뒤 새 열 목록도 다시 읽으세요. 저장해 둔 VIEW의 열을 늘리려면
[뷰 정의를 교체](/kr/dbms/sql/syntax/view-syntax/#기존-view-정의-교체)합니다.

따라서 동적 IN은 "실행마다 열이 늘어나는 기능"이 아닙니다.
키 목록을 코드에 적지 않아도 되게 해 주는 기능입니다.
열 순서는 IN SELECT의 `ORDER BY`로 정하며, 이 SELECT에는 바인드를 쓸 수 없습니다.

같은 키를 두 번 적으면 ERR-02385입니다(예제 8).
서로 다른 키가 같은 열 이름을 만드는 경우, IN 목록이 빈 경우,
동적 IN이 여러 열을 반환하는 경우(예제 9)도 오류입니다.
문자열 `'NULL'`과 SQL NULL은 서로 다른 키입니다.

작성 순서와 인자 제약의 전체 정의는
[PIVOT 전체 BNF](/kr/dbms/sql/syntax/pivot-syntax/#pivot-bnf)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [정적 시리즈 열과 빈 셀](#example-1) | 정상 |
| 2 | [빈 셀 COUNT는 0](#example-2) | 정상 |
| 3 | [복수 집계와 출력 열 순서](#example-3) | 정상 |
| 4 | [집계 결과를 사용하는 셀 표현식](#example-4) | 정상 |
| 5 | [IN 순서가 결과 열 순서](#example-5) | 정상 |
| 6 | [prepare에서 결정하는 동적 IN](#example-6) | 정상 |
| 7 | [명시 GROUP BY로만 그룹 구성](#example-7) | 정상 |
| 8 | [중복 pivot 값 거부](#example-8) | 오류 확인 |
| 9 | [동적 IN의 다중 열 거부](#example-9) | 오류 확인 |

## 1. 정적 시리즈 열과 빈 셀 {#example-1}

K 값 1, 2, 3을 열 K1, K2, K3으로 펼쳤습니다.
K1은 `20 + 24 + 30 = 74`, K2는 `5 + 7 = 12`입니다.
K=3인 행이 하나도 없어 K3은 NULL입니다.
`GROUP BY`를 쓰지 않았고 파생 조회가 K와 V만 반환하므로
남는 그룹 키가 없어 전체가 1행으로 집계됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/01.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

결과 **1행**입니다.

| K1 | K2 | K3 |
| --- | --- | --- |
| 74 | 12 | NULL |


## 2. 빈 셀 COUNT는 0 {#example-2}

같은 구성에서 집계만 `COUNT(V)`로 바꿨습니다.
K3이 예제 1에서는 NULL이었지만 여기서는 **0**입니다.
`COUNT(V)`의 0은 집계에 쓸 값이 없었다는 뜻입니다. `SUM(V)`가 0인 경우와는 다르므로 두 값을 함께 조회하세요.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/02.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(COUNT(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

결과 **1행**입니다.

| K1 | K2 | K3 |
| --- | --- | --- |
| 3 | 2 | 0 |


## 3. 복수 집계와 출력 열 순서 {#example-3}

집계가 둘이면 열 이름이 `IN별칭_집계별칭`이 되어
`K1_TOTAL`, `K1_N`, `K2_TOTAL`, `K2_N` … 순서로 나옵니다.
키 하나마다 집계식 순서대로 열이 붙으므로, 키별로 묶여 출력됩니다.
K3은 TOTAL이 NULL이고 N은 0으로, 예제 1과 2의 차이가 한 행에 함께 보입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/03.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) AS TOTAL,COUNT(V) AS N FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

결과 **1행**입니다.

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
| --- | --- | --- | --- | --- | --- |
| 74 | 3 | 12 | 2 | NULL | 0 |


## 4. 집계 결과를 사용하는 셀 표현식 {#example-4}

셀에 `AVG(V)+1`처럼 집계 결과를 쓰는 식을 넣을 수 있습니다.
K1은 `74 / 3 + 1 = 25.66666667`, K2는 `12 / 2 + 1 = 7`입니다.
보정값을 더하거나 단위를 바꿔 출력할 때 사용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/04.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(AVG(V)+1 AS ADJUSTED FOR K IN (1 AS K1,2 AS K2));
```

결과 **1행**입니다.

| K1_ADJUSTED | K2_ADJUSTED |
| --- | --- |
| 25.66666667 | 7 |


## 5. IN 순서가 결과 열 순서 {#example-5}

IN 목록을 `2 AS K2, 1 AS K1` 순서로 적으면 결과 열도 K2, K1 순서가 됩니다.
키 값의 크기나 이름순이 아니라 **적은 순서**를 따릅니다.
화면에 보여 줄 순서대로 IN 목록을 작성하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/05.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (2 AS K2,1 AS K1));
```

결과 **1행**입니다.

| K2 | K1 |
| --- | --- |
| 12 | 74 |


## 6. prepare에서 결정하는 동적 IN {#example-6}

`IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K)`로 키 목록을 조회했습니다.
별칭을 주지 않았으므로 열 이름은 키 값 그대로 `1`과 `2`입니다.
이 열 구성은 prepare 시점에 고정되므로, 나중에 K=3 데이터가 들어와도
같은 준비문을 재실행하는 것만으로는 열이 추가되지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/06.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K));
```

결과 **1행**입니다.

| 1 | 2 |
| --- | --- |
| 74 | 12 |


## 7. 명시 GROUP BY로만 그룹 구성 {#example-7}

`GROUP BY ID`를 지정해 ID마다 한 행이 나옵니다.
각 ID에는 K가 하나씩만 있으므로 열 하나만 채워지고 나머지는 NULL입니다.
ID 1–3은 K1에, ID 4–5는 K2에 값이 들어갑니다.

여기서 `GROUP BY`를 생략했다면 입력에 남은 ID가 자동으로 그룹 키가 되어
같은 결과가 나옵니다. 즉 비교표를 만들려면 파생 조회에서 ID를 빼거나
`GROUP BY`로 원하는 축만 지정해야 합니다. 예제 1이 그 형태입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/07.json)

```sql
SELECT * FROM (SELECT ID,K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS K1,2 AS K2) GROUP BY ID) ORDER BY ID;
```

결과 **5행**입니다.

| ID | K1 | K2 |
| --- | --- | --- |
| 1 | 20 | NULL |
| 2 | 24 | NULL |
| 3 | 30 | NULL |
| 4 | NULL | 5 |
| 5 | NULL | 7 |


## 8. 중복 pivot 값 거부 {#example-8}

`IN(1 AS A, 1 AS B)`는 같은 키 1을 두 번 적어 거부됩니다.
별칭이 달라도 어느 열에 값을 넣을지 정할 수 없기 때문입니다.
IN 목록의 키는 서로 달라야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/08.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS A,1 AS B));
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2385 - PIVOT IN values must be distinct.
```


## 9. 동적 IN의 다중 열 거부 {#example-9}

동적 IN의 SELECT가 K와 V 두 열을 반환해 거부됩니다.
이 조회는 "어떤 키로 열을 만들지"만 정하므로 한 열이어야 합니다.
`SELECT DISTINCT K ...`처럼 키 열 하나만 반환하도록 작성하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/pivot/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/pivot/09.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(SELECT K,V FROM TS13_PIVOT));
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_PIVOT_SCHEMA_ARITY).
```
