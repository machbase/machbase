---
type: dbms
title: "LTTB · 파형의 굴곡을 보여 줄 점 선택"
weight: 10
toc: true
description: 꺾은선의 모양을 적은 수의 원본 점으로 근사합니다. 목표 수를 바꾸며 봉우리와 골짜기가 남는지 확인합니다.
aliases:
  - /dbms/time-series-sql/subsample/lttb/
  - /dbms-9.0/time-series-sql/subsample/lttb/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "원본 8행에서 LTTB로 선택한 점" "lttb" >}}

점선은 원본, 실선은 선택된 관측의 연결입니다. 아래 SQL은 [공통 실습 자료](/kr/dbms/query/#실습-준비)의 `TS13_SUB`를 사용합니다.

LTTB는 차트에서 굴곡이 잘 드러나는 원본 행을 남깁니다. 이름은
Largest Triangle Three Buckets의 약자로, 세 구간에서 만든 삼각형의 면적을 비교하는 방식입니다.

그래프에서 목표 행 수를 4에서 3으로 내려보세요.

| 목표 행 수 | 선택 ID | 최댓값 7 | 최솟값 −1 |
|---:|---|---|---|
| 4 | 0, 3, 4, 7 | 포함 | 포함 |
| 3 | 0, 3, 7 | 포함 | 제외 |

양끝에는 유효한 첫 관측과 마지막 관측을 둡니다. 목표를 줄이면 중간에 남길 수 있는 점이 줄어듭니다.
진동의 하한을 넘겼는지 판단해야 한다면 원본을 확인하거나
[MINMAX](/kr/dbms/query/subsample/minmax/)의 구간별 극값도 비교하세요.
[M4](/kr/dbms/query/subsample/m4/)는 양끝과 극값을 함께 후보로 삼습니다.

## 동작 방식

`lttb(value, target[, gap])`

1. 유효한 관측 수 `N`이 `target` 이하면 모두 반환합니다. 그보다 많으면 첫 점과 끝점을 남깁니다. `target=2`이면 여기서 끝납니다.
2. 중간점 수 `N - 2`가 `8 × (target - 2)`보다 크면 MinMax로 후보를 먼저 줄입니다. 같거나 작으면 중간점을 모두 사용합니다.
3. 중간 후보를 `target - 2`개 구간으로 나눕니다. 직전에 고른 점과 현재 후보, 다음 구간의 평균점으로 만든 삼각형의 면적이 가장 큰 후보를 구간마다 선택합니다.

### MinMax로 후보를 줄이는 예 {#preselection}

사전 선별은 중간점을 순서대로 `2 × (target - 2)`개 구간으로 나눕니다. 각 구간에서 최솟값과 최댓값의 원본 행을 순서대로 남기고 같은 행은 한 번만 사용합니다.
`gap`이 있으면 나뉜 구간마다 배정된 목표 수로 판단합니다.

아래는 위 그래프와 다른 `DOC_LTTB` 12행을 쓰는 독립 예제입니다.
먼저 이름이 겹치지 않는지 확인합니다. 생성이나 입력에 실패했다면 중단하세요.
공통 8행의 예제만 따라가려면 [목표 4행](#example-1)부터 실행합니다.

```sql
CREATE LOG TABLE DOC_LTTB (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_LTTB VALUES (0, FROM_TIMESTAMP(0), 44);
INSERT INTO DOC_LTTB VALUES (1, FROM_TIMESTAMP(1000000000), 43);
INSERT INTO DOC_LTTB VALUES (2, FROM_TIMESTAMP(2000000000), 15);
INSERT INTO DOC_LTTB VALUES (3, FROM_TIMESTAMP(3000000000), 31);
INSERT INTO DOC_LTTB VALUES (4, FROM_TIMESTAMP(4000000000), 4);
INSERT INTO DOC_LTTB VALUES (5, FROM_TIMESTAMP(5000000000), 40);
INSERT INTO DOC_LTTB VALUES (6, FROM_TIMESTAMP(6000000000), 13);
INSERT INTO DOC_LTTB VALUES (7, FROM_TIMESTAMP(7000000000), 17);
INSERT INTO DOC_LTTB VALUES (8, FROM_TIMESTAMP(8000000000), 48);
INSERT INTO DOC_LTTB VALUES (9, FROM_TIMESTAMP(9000000000), 27);
INSERT INTO DOC_LTTB VALUES (10, FROM_TIMESTAMP(10000000000), 43);
INSERT INTO DOC_LTTB VALUES (11, FROM_TIMESTAMP(11000000000), 9);
SELECT id, tm, v FROM DOC_LTTB TIMESTAMP(tm) SUBSAMPLE LTTB(v, 3) ORDER BY tm;
```

`N=12`, `target=3`이면 중간점 10개가 기준 8개를 넘습니다. 두 구간의 후보는 다음과 같습니다.

| ID | 최소 ID (값) | 최대 ID (값) |
|---|---|---|
| 1–5 | 4 (4) | 1 (43) |
| 6–10 | 6 (13) | 8 (48) |

전체에서 면적이 가장 큰 ID 10은 사전 선별에서 빠집니다.
남은 후보 1, 4, 6, 8 중 ID 8의 면적이 가장 커서 **0, 8, 11**을 반환합니다.
결과를 확인한 뒤 이 예제에서 만든 테이블만 정리하세요.

```sql
DROP TABLE DOC_LTTB;
```

## gap: 끊긴 구간 나누기

수집이 중단된 구간을 직선으로 이어 버리면 없는 데이터가 있는 것처럼 보입니다.
`gap`은 이웃한 유효 관측의 시각 차이가 지정한 값보다 클 때 구간을 나누는 선택 인자입니다.
결과를 그릴 때도 이 시간 차이를 확인해 긴 공백을 실선으로 잇지 않도록 처리하세요.
간격을 넘으면 그 지점에서 구간을 끊고 각 구간의 양끝을 보존하므로,
최종 행 수가 `target`보다 많아질 수 있습니다(예제 7).

`'2s'`처럼 양수 정수에 `s`, `m`, `h`, `d` 중 한 글자 단위를 붙인 문자열로 씁니다.
`ms`, `us`, `ns`는 쓸 수 없어 SAMPLE BY의 단위 범위와 다릅니다(예제 8).

## 인자와 제약

| 항목 | 내용 |
|---|---|
| `value` | 크기를 비교할 수치 식입니다. DECIMAL 인자는 지원하지 않습니다. |
| `target` | 2~2147483647의 정수입니다. |
| `gap` | 선택 사항입니다. 양수 정수 + `s`/`m`/`h`/`d` 문자열입니다. |
| 제외 대상 | NULL 시각과 NULL, NaN, Inf 값은 후보에서 제외합니다. |
| 유지 대상 | 선택된 행의 DECIMAL, ARRAY, 문자열 payload 컬럼은 그대로 유지합니다. |

값의 크기를 쓰지 않는 [UNIFORM](/kr/dbms/query/subsample/uniform/)과 [CADENCE](/kr/dbms/query/subsample/cadence/)는
값과 무관하게 행을 세므로 NULL과 NaN도 셈에 포함합니다.
작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms/sql/syntax/subsample-syntax/)에 있습니다.

절 형태를 쓸 때는 지정한 시각 컬럼을 SELECT 목록에 직접 포함해야 합니다(예제 5).
아래 SQL의 TIME_NS는 표시 시간대에 영향받지 않는 원본 시각을 확인하려고 넣은 컬럼입니다.

![원본 신호와 LTTB 선택점 비교](/assets/dbms-9.0/time-series-sql/plots/lttb.svg)

회색 선은 원본, 색 점은 선택 관측입니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 target=4](#example-1) | 정상 |
| 2 | [양끝 2개만 선택](#example-2) | 정상 |
| 3 | [입력보다 큰 target](#example-3) | 정상 |
| 4 | [유효하지 않은 알고리즘 인자](#example-4) | 오류 확인 |
| 5 | [선택 시각을 출력하지 않은 절 형태](#example-5) | 오류 확인 |
| 6 | [목표 개수와 선택 위치 변경](#example-6) | 정상 |
| 7 | [간격 경계에서 원본 구간 분리](#example-7) | 정상 |
| 8 | [gap의 밀리초 문자열은 허용하지 않음](#example-8) | 오류 확인 |

## 1. 공통 데이터의 target=4 {#example-1}

양끝 ID 0과 ID 7에 더해 최고점 ID 3(V=7)과 최저점 ID 4(V=-1)가 선택됩니다.
이 데이터에서는 [M4 예제 1](/kr/dbms/query/subsample/m4/#example-1)과 결과가 같지만 고른 방식은 다릅니다.
M4는 구간의 첫·끝·최소·최대를 규칙대로 뽑았고, LTTB는 삼각형 면적이 가장 큰 점을 찾았습니다.
값이 더 완만한 데이터에서는 두 결과가 갈립니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```

결과 **4행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 양끝 2개만 선택 {#example-2}

`target` 2는 중간 구간이 0개(`2 - 2`)이므로 양끝만 남습니다.
LTTB에서 지정할 수 있는 가장 작은 값이며, 이때 굴곡 정보는 모두 사라집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,2) ORDER BY TIME;
```

결과 **2행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. 입력보다 큰 target {#example-3}

`target` 12는 입력 8행보다 크므로 솎아낼 것이 없어 8행이 그대로 나옵니다.
행 수를 줄이려면 `target`을 실제 데이터 양보다 작게 지정해야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,12) ORDER BY TIME;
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
알고리즘별 하한은 LTTB와 MINMAX, M4, UNIFORM의 `target`이 2,
CADENCE의 `stride`가 1, SDT의 허용 편차가 유한한 0 이상입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,1);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. 선택 시각을 출력하지 않은 절 형태 {#example-5}

`TIMESTAMP()`로 지정한 시각 컬럼이 SELECT 목록에 없어 거부됩니다.
어떤 시점이 선택됐는지 결과에서 확인할 수 없기 때문입니다.
예제 1처럼 `TIME`을 SELECT에 포함하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. 목표 개수와 선택 위치 변경 {#example-6}

`target`을 3으로 줄이면 중간 구간이 1개(`3 - 2`)뿐이어서 한 점만 고를 수 있습니다.
최고점 ID 3(V=7)이 선택되고, 예제 1에서 함께 남았던 최저점 ID 4(V=-1)는 빠집니다.
`target`을 줄일 때 어떤 특징이 먼저 사라지는지 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,3) ORDER BY TIME;
```

결과 **3행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 7. 간격 경계에서 원본 구간 분리 {#example-7}

같은 값을 2초 간격으로 다시 배치한 입력에 `gap`을 1초로 지정했습니다.
모든 이웃 관측이 2초 떨어져 있어 **모든 지점이 끊긴 구간 경계**가 됩니다.
구간마다 양끝을 보존하므로 결과는 `target` 4를 넘어 8행 전체가 남습니다.
`gap`을 실제 수집 주기보다 작게 잡으면 이렇게 솎아내기가 전혀 되지 않으므로,
정상 수집 주기보다 넉넉한 값을 지정하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/07.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM (SELECT ID,FROM_TIMESTAMP(1798729200000000000+ID*2000000000) AS TIME,V FROM TS13_SUB) S TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'1s') ORDER BY TIME;
```

결과 **8행**입니다.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:02 | 4 | 1798729202000000000 |
| 2 | 2027-01-01 00:00:04 | 2 | 1798729204000000000 |
| 3 | 2027-01-01 00:00:06 | 7 | 1798729206000000000 |
| 4 | 2027-01-01 00:00:08 | -1 | 1798729208000000000 |
| 5 | 2027-01-01 00:00:10 | 5 | 1798729210000000000 |
| 6 | 2027-01-01 00:00:12 | 1 | 1798729212000000000 |
| 7 | 2027-01-01 00:00:14 | 3 | 1798729214000000000 |


## 8. gap의 밀리초 문자열은 허용하지 않음 {#example-8}

`gap`에는 `s`, `m`, `h`, `d`만 쓸 수 있어 `500ms`는 거부됩니다.
`1ms`나 `1ns`까지 받는 SAMPLE BY의 간격 단위와 범위가 다르므로,
두 기능의 단위를 같은 것으로 가정하지 마십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/subsample/lttb/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/subsample/lttb/08.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'500ms') ORDER BY TIME;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```
