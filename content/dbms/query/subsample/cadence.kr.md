---
type: dbms
title: "CADENCE · 일정한 행 간격으로 선택"
weight: 50
toc: true
description: 세 행마다 원본을 남기는 식으로 행 간격을 고정합니다. 측정 시각이 불규칙하면 시간 간격까지 같아지지는 않습니다.
aliases:
  - /dbms/time-series-sql/subsample/cadence/
  - /dbms-9.0/time-series-sql/subsample/cadence/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "원본 8행에서 CADENCE로 선택한 점" "cadence" >}}

점선은 원본, 실선은 선택된 관측의 연결입니다. 아래 SQL은 [공통 실습 자료](/kr/dbms/query/#실습-준비)의 `TS13_SUB`를 사용합니다.

로그에서 세 행마다 하나씩 읽으려면 `CADENCE(3)`을 사용합니다.
**행 위치를 0부터** 셉니다. 측정이 불규칙하면 세 행이 서로 몇 초 떨어져 있는지는 매번 달라집니다.
전체에서 몇 점을 남길지 정하려면 [UNIFORM](/kr/dbms/query/subsample/uniform/)을 사용합니다.

## 동작 방식

`cadence(stride[, seed])`에서 `stride`는 행 간격이고 `seed`는 시작 위치를 정하는 데 쓰입니다.
원본이 8행일 때 그래프에서 간격을 바꿔 다음 결과를 비교하세요.

| 행 간격 | 남는 ID | 확인할 점 |
|---:|---|---|
| 2 | 0, 2, 4, 6, 7 | 6번 다음에는 마지막 7번도 포함 |
| 3 | 0, 3, 6, 7 | 세 행마다 선택해도 끝의 두 점이 붙을 수 있음 |
| 4 | 0, 4, 7 | 마지막 간격은 세 행 |
| 8 | 0, 7 | 간격이 입력 건수와 같아 양끝만 선택 |

1. 입력이 있으면 첫 행을 남깁니다. **간격이 입력 건수보다 크면 여기서 끝납니다.**
2. 간격이 입력 건수 이하면 `stride + 시작 위치 보정값`부터 시작해 `stride`마다 고릅니다.
3. 마지막 행이 선택되지 않았다면 추가합니다. 이미 선택한 행은 두 번 출력하지 않습니다.

`seed`를 생략하거나 0을 지정하면 보정값은 0입니다. 다른 정수는 그 값과 간격으로
보정값을 계산하므로 `seed` 자체가 건너뛸 행 수는 아닙니다.
같은 순서의 입력과 같은 정수 설정이면 같은 행이 선택됩니다. SQL에 `NULL`을 직접
지정하면 실행마다 시작 위치가 달라질 수 있습니다. 매개변수에 NULL을 바인딩하면 오류입니다.

## 인자와 제약

| 항목 | 내용 |
|---|---|
| `stride` | 1~2147483647의 정수입니다. |
| `seed` | 선택 위치를 정하는 정수입니다. 생략하면 첫 행 이후 `stride` 위치에서 시작합니다. |
| 셈의 대상 | 값과 무관하게 행을 세므로 NULL과 NaN 값 행도 후보에 포함합니다. |
| 유지 대상 | 선택된 행의 DECIMAL, ARRAY, 문자열 payload 컬럼은 그대로 유지합니다. |

값의 크기를 사용하는 [LTTB](/kr/dbms/query/subsample/lttb/), [MINMAX](/kr/dbms/query/subsample/minmax/), [M4](/kr/dbms/query/subsample/m4/)는
반대로 NULL 시각과 NULL, NaN, Inf 값을 후보에서 제외합니다.
작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms/sql/syntax/subsample-syntax/)에 있습니다.

절 형태를 쓸 때는 지정한 시각 컬럼을 SELECT 목록에 직접 포함해야 합니다(예제 5).
아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각을 확인하려고 넣은 컬럼입니다.

![원본 신호와 CADENCE 선택점 비교](/assets/dbms-9.0/time-series-sql/plots/cadence.svg)

회색 선은 원본, 색 점은 선택 관측입니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [세 행 간격과 마지막 행](#example-1) | 정상 |
| 2 | [명시 seed 0과 두 행 간격](#example-2) | 정상 |
| 3 | [stride 1은 모든 행](#example-3) | 정상 |
| 4 | [유효하지 않은 알고리즘 인자](#example-4) | 오류 확인 |
| 5 | [선택 시각을 출력하지 않은 절 형태](#example-5) | 오류 확인 |
| 6 | [stride 3과 명시 seed 1](#example-6) | 정상 |

## 1. 세 행 간격과 마지막 행 {#example-1}

첫 행 ID 0을 남기고 3행마다 ID 3, ID 6을 고릅니다.
다음 위치 9는 0~7을 벗어납니다. 이때 간격 3은 입력 8행보다 작으므로 마지막 ID 7도 추가합니다.
그래서 ID 6과 ID 7은 한 행 간격으로 붙어 나옵니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/cadence/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/cadence/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3) ORDER BY TIME;
```

결과 **4행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 명시 seed 0과 두 행 간격 {#example-2}

`seed` 0은 생략한 것과 같습니다. 2행마다 ID 0, 2, 4, 6을 고르고
마지막 행 ID 7이 더해져 5행이 됩니다.
stride를 줄이면 결과 행 수가 늘어납니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/cadence/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/cadence/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(2,0) ORDER BY TIME;
```

결과 **5행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. stride 1은 모든 행 {#example-3}

`stride` 1은 한 행마다 고르는 것이므로 입력 8행이 모두 남습니다.
솎아내지 않는 것과 같아 결과가 줄지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/cadence/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/cadence/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(1) ORDER BY TIME;
```

결과 **8행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 4. 유효하지 않은 알고리즘 인자 {#example-4}

`stride`는 1 이상이어야 합니다. 0은 간격이 없다는 뜻이어서 거부합니다.
알고리즘별 하한은 CADENCE의 `stride`가 1, LTTB와 MINMAX, M4, UNIFORM의 `target`이 2,
SDT의 허용 편차가 유한한 0 이상입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/cadence/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/cadence/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(0);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. 선택 시각을 출력하지 않은 절 형태 {#example-5}

`TIMESTAMP()`로 지정한 시각 컬럼이 SELECT 목록에 없어 거부됩니다.
어떤 시점이 선택됐는지 결과에서 확인할 수 없기 때문입니다.
예제 1처럼 `TIME`을 SELECT에 포함하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/cadence/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/cadence/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. stride 3과 명시 seed 1 {#example-6}

`stride=3`과 `seed=1`에서 보정값은 1입니다. 첫 행 ID 0을 남긴 다음
위치 4인 다섯 번째 행(ID 4)을 선택합니다. 다음 위치 7이 이미 마지막 행이므로
추가 행 없이 ID 0, 4, 7의 세 행이 나옵니다.
예제 1과 비교하면 `seed`가 전체 선택 위치를 어떻게 밀어내는지 알 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/cadence/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/cadence/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3,1) ORDER BY TIME;
```

결과 **3행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |
