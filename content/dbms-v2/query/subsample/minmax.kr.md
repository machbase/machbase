---
type: dbms-v2
title: "MINMAX · 구간별 최소와 최대 선택"
weight: 20
toc: true
original: /kr/dbms/time-series-sql/subsample/minmax/
description: 구간에서 작은 값과 큰 값을 함께 확인합니다. 선택한 값의 시각은 원본 행의 시각입니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "원본 8행에서 MINMAX로 선택한 점" "minmax" >}}

점선은 원본, 실선은 선택된 관측의 연결입니다. 아래 SQL은 [공통 실습 자료](/kr/dbms-v2/query/#실습-준비)의 `TS13_SUB`를 사용합니다.

진동이나 전류의 짧은 급등을 그래프에서 확인할 때는 구간마다 최솟값과 최댓값을
기록한 **실제 행**을 고릅니다. 그래프의 목표 행 수를 2에서 4로 바꿔 비교하세요.

| 목표 | 구간 | 선택한 ID와 값 |
|---:|---|---|
| 2 | 입력 전체 | 3번의 7과 4번의 −1 |
| 4 | 앞 구간 0~3번 | 0번의 0과 3번의 7 |
| 4 | 뒤 구간 4~7번 | 4번의 −1과 5번의 5 |

MINMAX는 양끝을 따로 추가하지 않습니다. 위에서 목표 4일 때 첫 행은 구간 최솟값이라 남지만,
마지막 행의 3은 최소도 최대도 아니어서 빠집니다. 양끝까지 후보로 넣으려면
[M4](/kr/dbms-v2/query/subsample/m4/#target-cap)를 검토하세요.
M4도 목표 수가 작으면 마지막 후보가 빠질 수 있습니다.

구문 인자는 `minmax(value, target)`입니다. 절 형태는 지정 시각 컬럼을 SELECT에 직접 포함해야 합니다. 아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각 확인용입니다.

## 동작 방식

유효한 입력이 `target` 이하면 모두 남깁니다. 더 많으면 전체 시간 범위를 **`target / 2`개 구간**으로 나눈 뒤,
구간마다 최솟값 행과 최댓값 행을 고릅니다. 몫만 사용하며 0이면 1개 구간으로 둡니다.
한 행이 최솟값과 최댓값을 겸하면 한 번만 남깁니다.
따라서 목표 수가 홀수이거나 같은 값이 반복되면 결과가 목표 수보다 적을 수 있습니다.

구간은 행 개수가 아니라 시각으로 나누므로, 수집 간격이 불규칙하면
구간마다 들어가는 행 수가 달라집니다.

## 인자와 제약

| 항목 | 내용 |
|---|---|
| `value` | 크기를 비교할 수치 식입니다. DECIMAL 인자는 지원하지 않습니다. |
| `target` | 2–2147483647의 정수입니다. |
| 제외 대상 | NULL 시각과 NULL, NaN, Inf 값은 후보에서 제외합니다. |
| 유지 대상 | 선택된 행의 DECIMAL, ARRAY, 문자열 payload 컬럼은 그대로 유지합니다. |

값의 크기를 쓰지 않는 [UNIFORM](/kr/dbms-v2/query/subsample/uniform/)과 [CADENCE](/kr/dbms-v2/query/subsample/cadence/)는
값과 무관하게 행을 세므로 NULL과 NaN도 셈에 포함합니다.
작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms-v2/sql/syntax/subsample-syntax/)에 있습니다.

절 형태를 쓸 때는 지정한 시각 컬럼을 SELECT 목록에 직접 포함해야 합니다(예제 5).
아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각을 확인하려고 넣은 컬럼입니다.

![원본 신호와 MINMAX 선택점 비교](/assets/dbms-9.0/time-series-sql/plots/minmax.svg)

회색 선은 원본, 색 점은 선택 관측입니다.

[공통 준비와 정리](/kr/dbms-v2/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [두 구간의 최소와 최대](#example-1) | 정상 |
| 2 | [전체 구간의 최고와 최저](#example-2) | 정상 |
| 3 | [세 구간으로 나누어 선택](#example-3) | 정상 |
| 4 | [유효하지 않은 알고리즘 인자](#example-4) | 오류 확인 |
| 5 | [선택 시각을 출력하지 않은 절 형태](#example-5) | 오류 확인 |

## 1. 두 구간의 최소와 최대 {#example-1}

`target` 4는 구간 2개입니다(4 / 2). 7초 범위를 반으로 나누면
앞 구간에 ID 0–3, 뒤 구간에 ID 4–7이 들어갑니다.
앞 구간에서 최솟값 ID 0(V=0)과 최댓값 ID 3(V=7),
뒤 구간에서 최솟값 ID 4(V=-1)와 최댓값 ID 5(V=5)가 선택됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/minmax/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/minmax/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4) ORDER BY TIME;
```

결과 **4행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |


## 2. 전체 구간의 최고와 최저 {#example-2}

`target` 2는 구간 1개이므로 전체에서 최댓값 ID 3(V=7)과 최솟값 ID 4(V=-1)만 남습니다.
첫 관측 ID 0과 마지막 관측 ID 7이 결과에 없다는 점을 확인하십시오.
MINMAX는 양 끝을 보존하지 않으므로 이 결과로 선을 그리면
3초와 4초 사이 구간만 남아 전체 구간이 드러나지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/minmax/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/minmax/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,2) ORDER BY TIME;
```

결과 **2행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |


## 3. 세 구간으로 나누어 선택 {#example-3}

`target` 6은 구간 3개입니다(6 / 2).
구간마다 최소와 최대를 하나씩 골라 ID 0과 1, ID 3과 4, ID 5와 6이 선택되어 6행입니다.
구간을 늘리면 값의 변화를 더 촘촘히 따라가지만, 여기서도 마지막 ID 7은 빠집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/minmax/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/minmax/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,6) ORDER BY TIME;
```

결과 **6행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |


## 4. 유효하지 않은 알고리즘 인자 {#example-4}

`target`은 2 이상이어야 합니다. 1은 최소와 최대를 담을 수 없어 거부합니다.
알고리즘별 하한은 MINMAX와 M4, LTTB의 `target`이 2,
CADENCE의 `stride`가 1, SDT의 허용 편차가 유한한 0 이상입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/minmax/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/minmax/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,1);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. 선택 시각을 출력하지 않은 절 형태 {#example-5}

`TIMESTAMP()`로 지정한 시각 컬럼이 SELECT 목록에 없어 거부됩니다.
어떤 시점이 선택됐는지 결과에서 확인할 수 없기 때문입니다.
예제 1처럼 `TIME`을 SELECT에 포함하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/minmax/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/minmax/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
