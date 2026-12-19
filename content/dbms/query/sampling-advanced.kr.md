---
type: dbms
title: "EXPECT KEYS · 다른 열의 PREV와 표본 필터"
weight: 50
toc: true
description: "미관측 장치를 표시하는 방법, 직전의 다른 집계값을 쓰는 방법, 표본을 고른 뒤 표시 범위만 줄이는 방법을 비교합니다."
aliases:
  - /dbms/time-series-sql/sampling-advanced/
  - /dbms-9.0/time-series-sql/sampling-advanced/
---

{{< dbms_since "v9.0.0" >}}

대시보드에 장치가 아예 보이지 않을 때와 시간축 중간에 값만 빠졌을 때는 확인할 곳이 다릅니다.

| 증상이나 목표 | 사용할 기능 |
|---|---|
| 장치 Z가 기간 내내 한 건도 보내지 않음 | [EXPECT KEYS와 명시적 출력 기간](#example-1) |
| 장치 A의 빈 구간을 확인 | [FILL의 채움 규칙](/kr/dbms/query/sample/fill/) |
| 빈 구간에 직전의 다른 집계 열 사용 | [PREV(별칭)와 MAX AGE](#example-5) |
| 어떤 원본을 선택했고 무엇이 빠졌는지 확인 | [윈도 함수로 선택 여부 계산](#example-6) |
| 전부에서 고른 뒤 화면에 표시할 범위만 제한 | [선택 뒤 바깥 WHERE](#keep-filter) |

## EXPECT KEYS와 교차 PREV

`EXPECT KEYS`는 관측된 키 집합에 기대 키를 **추가**합니다.
출력할 키를 그 목록으로 **제한하는 조건이 아닙니다**.
그래서 `EXPECT KEYS('A','Z')`를 적어도 입력에 C가 있으면 C도 함께 출력됩니다.
특정 키만 보려면 입력 `WHERE`를 함께 써야 합니다. 아래 예제가 그 형태입니다.

명시 `FROM`/`TO`와 **하나의** 시리즈 키가 필요하고(예제 7), NULL 기대 키는 쓸 수 없습니다.
`FILL(NONE)`은 빈 구간의 행을 만들지 않습니다. 같은 `EXPECT KEYS('A','Z')`라도
[예제 1](#example-1)은 두 장치 × 여섯 시점으로 12행, [예제 3](#example-3)은 A의 실측만 3행입니다.

`PREV(alias) MAX AGE 기간`은 같은 SELECT의 **다른** 집계 별칭을 가리킵니다.
`PREV(B)`를 A 자리의 정책에 적으면, A의 빈 버킷이 B의 직전 값으로 채워집니다(예제 5).
원본과 대상의 타입이 맞아야 하고, 기간은 **값을 받는 쪽** 출력의 정책에 지정합니다.
존재하지 않는 별칭을 참조하면 거부됩니다(예제 8).

## SUBSAMPLE 윈도 형태

[SUBSAMPLE 절](/kr/dbms/query/subsample/)은 행을 바로 솎아내지만, 윈도 형태는
원래 행마다 "선택됐는가"를 BOOL로 반환합니다.
바깥 SELECT에서 그 값을 `WHERE`로 거르면 같은 결과를 얻습니다(예제 6).
선택되지 않은 행까지 함께 보거나 다른 조건과 조합해야 할 때 이 형태가 편합니다.

`OVER`에는 `ORDER BY`가 필요합니다.
`lttb`, `minmax`, `m4`, `sdt`에는 시각 인자가 추가되고,
`uniform`과 `cadence`는 `OVER`의 정렬 순서를 그대로 사용합니다.
`PARTITION BY`는 `sdt`만 지원하며 별도의 ROWS/RANGE 프레임과는 결합하지 않습니다.

작성 순서와 인자 제약의 전체 정의는
[SUBSAMPLE 절과 윈도 형태 전체 BNF](/kr/dbms/sql/syntax/subsample-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [미관측 장치 Z의 공통 축](#example-1) | 정상 |
| 2 | [미관측 버킷의 상수 표현](#example-2) | 정상 |
| 3 | [EXPECT KEYS라도 NONE은 빈 행을 만들지 않음](#example-3) | 정상 |
| 4 | [키별 LINEAR와 FROM/TO](#example-4) | 정상 |
| 5 | [교차 PREV와 출력별 서로 다른 기간](#example-5) | 정상 |
| 6 | [SUBSAMPLE 윈도 형태로 선택 여부 필터](#example-6) | 정상 |
| 7 | [EXPECT KEYS의 출력 범위 누락](#example-7) | 오류 확인 |
| 8 | [PREV 대상 별칭 부재](#example-8) | 오류 확인 |

## 1. 미관측 장치 Z의 공통 축 {#example-1}

입력은 `WHERE NAME='A'`로 A만 받았는데 결과에는 Z도 나옵니다.
`EXPECT KEYS('A','Z')`가 Z를 출력 키에 추가했기 때문입니다.
A는 6버킷, Z는 6버킷으로 모두 12행입니다.

Z에는 관측이 하나도 없어 모든 버킷이 NULL입니다.
값이 없는 키에 가짜 근거를 만들지 않으므로, "데이터가 안 올라온 설비"를
화면에서 누락시키지 않고 NULL로 드러낼 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

결과 **12행** 중 앞 8행입니다.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |
| Z | 0 | NULL |
| Z | 1 | NULL |


## 2. 미관측 버킷의 상수 표현 {#example-2}

`FILL(0)`으로 바꾸면 Z의 모든 버킷이 0이 됩니다.
건수를 세는 집계라면 0이 맞지만, 여기처럼 MAX 값이라면
"측정값이 0이었다"로 오해될 수 있습니다.
미관측 키를 0으로 채울 때는 그 0의 뜻이 업무상 맞는지 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

결과 **12행** 중 앞 8행입니다.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |
| Z | 0 | 0 |
| Z | 1 | 0 |


## 3. EXPECT KEYS라도 NONE은 빈 행을 만들지 않음 {#example-3}

`FILL(NONE)`은 빈 버킷의 행을 아예 만들지 않습니다.
그래서 `EXPECT KEYS`에 Z를 적었어도 Z는 결과에 전혀 나타나지 않고,
A도 관측이 있는 0, 2, 5초 3행만 남습니다.
`EXPECT KEYS`는 FILL이 행을 만들어 줄 때만 효과가 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 4. 키별 LINEAR와 FROM/TO {#example-4}

A와 B를 입력으로 받고 기대 키를 더해 3개 키 × 6버킷 = 18행이 나옵니다.
보간은 **키마다 따로** 계산됩니다.
A는 0초 관측이 있어 20부터 30까지 채워지지만,
B의 첫 관측은 1초이므로 0초 버킷은 왼쪽 끝점이 없어 NULL입니다.
한 쿼리 안에서도 키별로 보간 가능 구간이 다릅니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME IN('A','B') SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
 EXPECT KEYS('A','B','Z')) s ORDER BY NAME,B;
```

결과 **18행** 중 앞 8행입니다.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| B | 0 | NULL |
| B | 1 | 10 |


## 5. 교차 PREV와 출력별 서로 다른 기간 {#example-5}

여기서 `A`와 `B`는 앞 예제의 장치 이름이 아닙니다. `TS13_MIX`에서 계산한
두 집계 열의 별칭으로 `A`는 평균, `B`는 최댓값입니다.
0초 버킷에는 10과 30이 들어가 AVG는 20, MAX는 30입니다.
1초 버킷은 비어 있는데, 정책이 `FILL(PREV(B) ..., PREV(A) ...)`이므로 값이 **교차**합니다.

- A 열은 `PREV(B)`를 받아 직전 버킷의 B인 **30**이 됩니다.
- B 열은 `PREV(A)`를 받아 직전 버킷의 A인 **20**이 됩니다.

2초 버킷은 관측 40이 있어 둘 다 40이고, 비어 있는 3초 버킷은 다시 교차해 둘 다 40입니다.
두 출력에 서로 다른 `MAX AGE`를 줄 수 있으며,
채운 값이 새 근거 시각이 되지는 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.json)

```sql
SELECT CAST((TO_TIMESTAMP(BUCKET)-1798729200000000000)/1000000000 AS LONG) AS SECOND,A,B
FROM (SELECT TIME AS BUCKET,AVG(V) AS A,MAX(V) AS B FROM TS13_MIX TIMESTAMP(TIME)
 SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729204000000000)
 FILL(PREV(B) MAX AGE 2s,PREV(A) MAX AGE 1s)) s ORDER BY BUCKET;
```

결과 **4행**입니다.

| SECOND | A | B |
| --- | --- | --- |
| 0 | 20 | 30 |
| 1 | 30 | 20 |
| 2 | 40 | 40 |
| 3 | 40 | 40 |


## 6. SUBSAMPLE 윈도 형태로 선택 여부 필터 {#example-6}

`lttb(TIME,V,4) OVER(ORDER BY TIME)`은 행마다 선택 여부를 BOOL로 돌려주고,
바깥 `WHERE KEEP`이 선택된 행만 남깁니다.
결과 ID 0, 3, 4, 7은 [LTTB 절 형태의 예제 1](/kr/dbms/query/subsample/lttb/#example-1)과 같습니다.

`KEEP`을 거르지 않고 그대로 조회하면 어느 행이 선택됐는지 전체를 볼 수 있어,
알고리즘의 선택 결과를 검증할 때 유용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.json)

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

결과 **4행**입니다.

| ID | V |
| --- | --- |
| 0 | 0 |
| 3 | 7 |
| 4 | -1 |
| 7 | 3 |

### 선택한 뒤 필터링하기 {#keep-filter}

공통 실습의 `TS13_SUB`에서 이번에는 앞의 LTTB 대신 `UNIFORM(4)`로 비교합니다.
ID 0부터 7까지 여덟 행에서 고른 결과와, 처음부터 다섯 행만 남긴 뒤 고른 결과가 다릅니다.

| ID 조건 위치 | 선택할 입력 | 선택 후 화면에 남는 ID |
|---|---|---|
| 바깥 SELECT | 0~7에서 0, 2, 5, 7을 고르고 5 이상 제외 | 0, 2 |
| 안쪽 SELECT | 0~4에서 네 행 선택 | 0, 1, 3, 4 |

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
) q WHERE KEEP AND ID < 5 ORDER BY ID;
```

선택과 범위 조건을 별도 단계로 확인하려면 아래처럼 나눕니다. 결과는 같습니다.

```sql
SELECT ID FROM (
    SELECT ID FROM (
        SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
    ) q WHERE KEEP
) picked WHERE ID < 5 ORDER BY ID;
```

ID 조건을 윈도 함수와 같은 SELECT 안에 넣으면 입력이 다섯 행으로 줄어듭니다. 이 다섯 행에서 네 점을 선택하므로 **0, 1, 3, 4**가 남습니다.

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB WHERE ID < 5
) q WHERE KEEP ORDER BY ID;
```

## 7. EXPECT KEYS의 출력 범위 누락 {#example-7}

`FROM`과 `TO` 없이 `EXPECT KEYS`만 적어 거부됩니다.
관측이 없는 키에는 버킷을 만들 근거가 전혀 없으므로,
어느 구간을 채울지 출력 범위로 직접 알려 줘야 합니다.
시리즈 키도 하나여야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.json)

```sql
SELECT NAME,TIME,MAX(VALUE) FROM TS13_FILL SAMPLE BY 1s FILL(NULL) EXPECT KEYS('A','Z');
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2010 - Syntax error: near token (EXPECT KEYS requires one key and FROM/TO).
```


## 8. PREV 대상 별칭 부재 {#example-8}

`PREV(MISSING)`이 가리키는 `MISSING` 별칭이 SELECT에 없어 거부됩니다.
교차 PREV는 같은 SELECT에 **공개된 집계 별칭**만 참조할 수 있습니다.
오류 메시지가 문제의 별칭 이름을 그대로 알려 주므로 오타를 찾기 쉽습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.json)

```sql
SELECT TIME,AVG(V) AS A FROM TS13_MIX TIMESTAMP(TIME) SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV(MISSING) MAX AGE 2s);
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2374 - Invalid FILL PREV reference (MISSING). The alias does not exist in the SELECT outputs.
```

## 달력 기준 집계

{{< dbms_since "v9.0.0" >}}

Standard에서 `ALIGN TO CALENDAR TIME ZONE`에 지역을 명시하면 그 지역의 날짜 경계로 버킷을 정렬합니다. 여름 시간 전환일에는 하루가 23시간 또는
25시간일 수 있습니다.

[하루와 24시간](/kr/dbms/query/date-arithmetic/)

## 서울 자정부터 하루 집계

{{< dbms_since "v9.0.0" >}}

공통 실습과 별개입니다. Standard의 별도 연결에서 `MB90_motor`가 없는지 확인합니다.
세션 시간대는 입력 시각을 해석하는 데 쓰고 `ALIGN TO CALENDAR TIME ZONE`은 집계 날짜 경계를 정합니다.
아래는 두 곳 모두 서울입니다.

```sql
ALTER SESSION SET TIMEZONE = 'Asia/Seoul';
CREATE TAG TABLE MB90_motor (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO MB90_motor VALUES ('tag1','2020-01-01 08:00:00',10);
INSERT INTO MB90_motor VALUES ('tag1','2020-01-01 12:00:00',20);
EXEC TABLE_FLUSH(MB90_motor);
SELECT NAME, TIME, AVG(VALUE)
FROM MB90_motor
WHERE NAME = 'tag1'
  AND TIME >= '2020-01-01 00:00:00'
  AND TIME <  '2020-01-02 00:00:00'
SAMPLE BY 1d
ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
ORDER BY TIME;
```

태그 `tag1`의 2020년 1월 1일 08시와 12시 측정은 같은 날짜에 들어갑니다.
결과는 서울 자정으로 표시되는 한 행이며 평균은 `(10 + 20) ÷ 2 = 15`입니다.
결과를 확인한 뒤 이번에 만든 테이블만 삭제하고 실습 연결을 닫습니다.

```sql
DROP TABLE MB90_motor;
```
