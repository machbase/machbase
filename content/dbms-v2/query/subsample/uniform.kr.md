---
type: dbms-v2
title: "UNIFORM · 목표 개수에 맞춰 고르게 선택"
weight: 40
toc: true
original: /kr/dbms/time-series-sql/subsample/uniform/
description: 전체 행을 고르게 훑어볼 때 사용합니다. 목표 점 수를 줄이면 짧은 이상 신호가 빠질 수 있습니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "원본 8행에서 UNIFORM으로 선택한 점" "uniform" >}}

점선은 원본, 실선은 선택된 관측의 연결입니다. 아래 SQL은 [공통 실습 자료](/kr/dbms-v2/query/#실습-준비)의 `TS13_SUB`를 사용합니다.

UNIFORM은 값을 전혀 보지 않고 **행의 순서 위치**만으로 고르게 솎아냅니다.
전체 추세를 대략 훑어보거나, 값이 어떻든 일정한 개수만 받아야 할 때 씁니다.

값을 보지 않기 때문에 최고점과 최저점이 그대로 빠질 수 있습니다.
예제 1에서 가장 높은 ID 3(V=7)과 가장 낮은 ID 4(V=-1)가 모두 선택되지 않습니다.
극값이 중요하다면 [MINMAX](/kr/dbms-v2/query/subsample/minmax/)나 [M4](/kr/dbms-v2/query/subsample/m4/)를 쓰십시오.

행 위치로 고르므로 수집 간격이 불규칙하면 결과의 시간 간격도 고르지 않습니다.
시간 간격을 일정하게 맞추려면 [SAMPLE BY](/kr/dbms-v2/query/sample/)로 집계하십시오.

구문 인자는 `uniform(target)`입니다. 절 형태는 지정 시각 컬럼을 SELECT에 직접 포함해야 합니다. 아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각 확인용입니다.

## 동작 방식

그래프에서 목표를 4로 두면 입력 8행의 첫 위치 0과 마지막 위치 7 사이를 세 간격으로 나눕니다.
각 위치를 가장 가까운 정수로 반올림합니다.

| 순서 | 계산한 위치 | 선택한 ID | 값 |
|---|---:|---:|---:|
| 첫 점 | 0 | 0 | 0 |
| 두 번째 | 7 ÷ 3 | 2 | 2 |
| 세 번째 | 14 ÷ 3 | 5 | 5 |
| 끝점 | 7 | 7 | 3 |

실습은 ID가 0부터 연속이어서 위치와 ID가 같습니다. 현장 데이터에서 ID가 중간에 비어 있다면
선택 기준은 정렬된 입력 안에서의 위치입니다.
입력 행 수가 `target` 이하면 전체를 그대로 반환합니다([예제 3](#example-3)).

## 인자와 제약

| 항목 | 내용 |
|---|---|
| `target` | 2~2147483647의 정수입니다. `value` 인자는 받지 않습니다. |
| 셈의 대상 | 값과 무관하게 행을 세므로 NULL과 NaN 값 행도 후보에 포함합니다. |
| 유지 대상 | 선택된 행의 DECIMAL, ARRAY, 문자열 payload 컬럼은 그대로 유지합니다. |

값의 크기를 사용하는 [LTTB](/kr/dbms-v2/query/subsample/lttb/), [MINMAX](/kr/dbms-v2/query/subsample/minmax/), [M4](/kr/dbms-v2/query/subsample/m4/)는
반대로 NULL 시각과 NULL, NaN, Inf 값을 후보에서 제외합니다.
작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms-v2/sql/syntax/subsample-syntax/)에 있습니다.

절 형태를 쓸 때는 지정한 시각 컬럼을 SELECT 목록에 직접 포함해야 합니다(예제 5).
아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각을 확인하려고 넣은 컬럼입니다.

![원본 신호와 UNIFORM 선택점 비교](/assets/dbms-9.0/time-series-sql/plots/uniform.svg)

회색 선은 원본, 색 점은 선택 관측입니다.

[공통 준비와 정리](/kr/dbms-v2/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 균등 위치 4행](#example-1) | 정상 |
| 2 | [양끝 포함](#example-2) | 정상 |
| 3 | [입력이 목표보다 적을 때](#example-3) | 정상 |
| 4 | [유효하지 않은 알고리즘 인자](#example-4) | 오류 확인 |
| 5 | [선택 시각을 출력하지 않은 절 형태](#example-5) | 오류 확인 |

## 1. 공통 데이터의 균등 위치 4행 {#example-1}

8행에서 4행을 고르면 양끝 ID 0과 ID 7에 중간 위치 ID 2와 ID 5가 더해집니다.
값을 보지 않으므로 최고점 ID 3(V=7)과 최저점 ID 4(V=-1)는 선택되지 않습니다.
같은 데이터에서 [M4 예제 1](/kr/dbms-v2/query/subsample/m4/#example-1)은 ID 0, 3, 4, 7을 고릅니다.
두 결과를 비교하면 "위치로 고르기"와 "모양으로 고르기"의 차이가 드러납니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/uniform/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/uniform/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4) ORDER BY TIME;
```

결과 **4행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 양끝 포함 {#example-2}

`target` 2는 첫 행과 마지막 행만 남깁니다.
UNIFORM은 양끝을 항상 포함하므로 조회 구간의 시작과 끝 시각을 확인할 때 쓸 수 있습니다.
다만 두 점 사이의 변화는 전부 사라집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/uniform/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/uniform/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(2) ORDER BY TIME;
```

결과 **2행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. 입력이 목표보다 적을 때 {#example-3}

`target` 12는 입력 8행보다 크므로 솎아낼 필요가 없어 8행이 그대로 나옵니다.
행 수를 줄이는 것이 목적이라면 `target`을 실제 데이터 양보다 작게 잡아야 합니다.
화면 가로 픽셀 수처럼 고정값을 쓰면 데이터가 적은 구간에서는 아무 효과가 없습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/uniform/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/uniform/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(12) ORDER BY TIME;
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

`target`은 2 이상이어야 합니다. 양끝 두 행을 담을 수 없는 1은 거부합니다.
알고리즘별 하한은 UNIFORM과 LTTB, MINMAX, M4의 `target`이 2,
CADENCE의 `stride`가 1, SDT의 허용 편차가 유한한 0 이상입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/uniform/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/uniform/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(1);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. 선택 시각을 출력하지 않은 절 형태 {#example-5}

`TIMESTAMP()`로 지정한 시각 컬럼이 SELECT 목록에 없어 거부됩니다.
어떤 시점이 선택됐는지 결과에서 확인할 수 없기 때문입니다.
예제 1처럼 `TIME`을 SELECT에 포함하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/uniform/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/uniform/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
