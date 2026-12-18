---
type: dbms-v2
title: 'CADENCE: 일정 행 간격으로 선택'
weight: 50
toc: true
original: /kr/dbms/time-series-sql/subsample/cadence/
description: 세 행마다 원본을 남기는 식으로 행 간격을 고정합니다. 측정 시각이 불규칙하면 시간 간격까지 같아지지는 않습니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "원본 8행에서 CADENCE로 선택한 점" "cadence" >}}

점선은 원본, 실선은 선택된 관측의 연결입니다. 아래 SQL은 [공통 실습 자료](/kr/dbms-v2/query/#실습-준비)의 `TS13_SUB`를 사용합니다.

CADENCE는 "n행마다 한 행"처럼 고정 간격으로 솎아냅니다.
값도 시각도 보지 않고 행 순서만 세므로 가장 단순하고 비용이 낮습니다.
로그를 훑어볼 때나 원본을 일정 비율로 표본 추출할 때 적합합니다.

[UNIFORM](/kr/dbms-v2/query/subsample/uniform/)은 "총 몇 개"를 지정하고 CADENCE는 "몇 행마다"를 지정합니다.
데이터가 늘어나면 UNIFORM의 결과 행 수는 그대로지만 CADENCE는 함께 늘어납니다.

## 동작 방식

`cadence(stride[, seed])`는 다음 순서로 선택합니다.

1. **첫 행**을 무조건 남깁니다.
2. `stride + seed` 위치의 행을 남기고, 이후 `stride`마다 한 행씩 남깁니다.
3. **마지막 행**을 무조건 남깁니다.

따라서 결과는 stride의 배수 위치만 모은 것이 아닙니다.
양끝이 항상 포함되고, 마지막 구간이 stride보다 짧으면 그 행과 마지막 행이 붙어 나올 수 있습니다(예제 1).

`seed`는 난수 시드가 아니라 **첫 선택 위치를 뒤로 미루는 오프셋**입니다.
생략하면 0이며, 같은 입력과 같은 값에는 항상 같은 결과가 나옵니다.

`stride`가 입력 행 수보다 크면 첫 행 하나만 남습니다.

## 인자와 제약

| 항목 | 내용 |
|---|---|
| `stride` | 1~2147483647의 정수입니다. |
| `seed` | 선택 사항인 정수 오프셋입니다. 생략하면 0입니다. |
| 셈의 대상 | 값과 무관하게 행을 세므로 NULL과 NaN 값 행도 후보에 포함합니다. |
| 유지 대상 | 선택된 행의 DECIMAL, ARRAY, 문자열 payload 컬럼은 그대로 유지합니다. |

값의 크기를 사용하는 [LTTB](/kr/dbms-v2/query/subsample/lttb/), [MINMAX](/kr/dbms-v2/query/subsample/minmax/), [M4](/kr/dbms-v2/query/subsample/m4/)는
반대로 NULL 시각과 NULL, NaN, Inf 값을 후보에서 제외합니다.
작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms-v2/sql/syntax/subsample-syntax/)에 있습니다.

절 형태를 쓸 때는 지정한 시각 컬럼을 SELECT 목록에 직접 포함해야 합니다(예제 5).
아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각을 확인하려고 넣은 컬럼입니다.

![원본 신호와 CADENCE 선택점 비교](/assets/dbms-9.0/time-series-sql/plots/cadence.svg)

회색 선은 원본, 색 점은 선택 관측입니다.

[공통 준비와 정리](/kr/dbms-v2/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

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
다음 위치는 9행째로 데이터 범위를 넘으므로, 마지막 행 ID 7이 더해져 4행이 됩니다.
ID 6과 ID 7이 한 행 간격으로 붙어 나오는 것은 마지막 행을 항상 보존하기 때문입니다.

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

`seed` 1은 첫 선택 위치를 `stride + seed`인 4행째로 미룹니다.
그래서 ID 3 대신 ID 4가 선택되고, 다음 위치는 범위를 넘어
첫 행 ID 0과 마지막 행 ID 7만 더해져 3행이 됩니다.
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
