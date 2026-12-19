---
type: dbms
title: FILL · 빈 구간 처리 방법
weight: 20
toc: true
description: 센서가 끊긴 구간을 값 0으로 보일지, 결측으로 남길지, 직전 상태를 유지할지 정합니다.
aliases:
  - /dbms/time-series-sql/sample/fill/
  - /dbms-9.0/time-series-sql/sample/fill/
---

| 상황 | 후보 | 주의 |
|---|---|---|
| 전혀 수집되지 않음 | NULL | 실제 측정값 0과 구분 |
| 운전 상태 유지 | PREV | 유효 시간의 상한 필요 |
| 연속적인 물리량 | LINEAR | 보간이 타당한 구간만 선택 |
| 측정이 있는 행만 분석 | 빈 버킷 생략 | 장비 간 행 수가 달라질 수 있음 |

{{< dbms_since "v9.0.0" >}}

센서가 잠시 멈추거나 네트워크가 끊기면 그 시간대의 버킷에는 관측이 없습니다.
SAMPLE BY만 쓰면 그런 버킷은 결과에서 **아예 빠지므로**, 차트에서 선이 끊기거나
데이터가 없었다는 사실 자체가 보이지 않습니다.
FILL은 관측이 없는 버킷을 어떤 값으로 출력할지 정합니다. 실제 관측의 집계값이 NULL인 경우와 관측 자체가 없는 버킷은 구분합니다.

| 정책 | 빈 버킷 처리 |
|---|---|
| 생략 또는 NONE | 해당 행을 생략 |
| NULL | NULL로 출력 |
| 상수 | 해당 집계 출력 타입으로 검사한 값 |
| PREV MAX AGE 2s | 원래 관측 버킷에서 2초 이내이면 이전값 |
| LINEAR MAX GAP 3s | 앞뒤 관측 버킷 간격이 3초 이내이면 선형 보간 |

정책을 하나만 쓰면 전체 집계 열에 적용합니다. 여러 정책은 집계 열의 순서에 맞춥니다.
`AVG(VALUE), COUNT(*)`에 `FILL(NULL,0)`을 주면 빈 구간의 평균은 NULL, 건수는 0입니다.
시각과 장치 이름은 정책 개수에 포함하지 않습니다. `NONE`은 다른 정책과 함께 쓸 수 없습니다.

### 세 번의 누락을 여섯 방식으로 표시하기

`TS13_FILL`의 A는 0초에 20, 2초에 24, 5초에 30을 보냈습니다. 0초부터 6초 직전까지
1초 간격으로 표시할 때 원래 실측이 **없는** 1초, 3초, 4초만 비교합니다.

| 정책 | 1초 | 3초 | 4초 | 전체 행 수 |
|---|---:|---:|---:|---:|
| [NONE](#example-1) | 행 없음 | 행 없음 | 행 없음 | 3 |
| [NULL](#example-2) | NULL | NULL | NULL | 6 |
| [상수 0](#example-3) | 0 | 0 | 0 | 6 |
| [PREV MAX AGE 2s](#example-4) | 20 | 24 | 24 | 6 |
| [PREV MAX AGE 1s](#example-5) | 20 | 24 | NULL | 6 |
| [LINEAR MAX GAP 4s](#example-6) | 22 | 26 | 28 | 6 |

`PREV`의 유효 시간은 **직전 실측 버킷**부터 계산합니다. 3초를 채웠더라도 4초의 기준은 2초입니다.
`LINEAR`는 **양쪽 실측 버킷 사이의 전체 간격**을 비교합니다.
두 방식 모두 한도와 같은 경우는 허용합니다.

`PREV`에는 `MAX AGE`, `LINEAR`에는 `MAX GAP`이 필요합니다.
기간 누락은 `ERR-02369`, 0이나 월·년처럼 고정 기간으로 쓸 수 없는 단위는 `ERR-02370`입니다.

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms/sql/syntax/sample-fill-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [빈 버킷 행 생략](#example-1) | 정상 |
| 2 | [빈 버킷을 NULL로 표현](#example-2) | 정상 |
| 3 | [상수 0으로 표현](#example-3) | 정상 |
| 4 | [원래 관측으로부터 2초까지 유지](#example-4) | 정상 |
| 5 | [채운 값으로 유효 기간을 갱신하지 않음](#example-5) | 정상 |
| 6 | [버킷 집계 사이를 선형 보간](#example-6) | 정상 |
| 7 | [집계 출력마다 다른 정책](#example-7) | 정상 |
| 8 | [PREV 기간 누락](#example-8) | 오류 확인 |
| 9 | [0인 LINEAR 최대 간격](#example-9) | 오류 확인 |

## 1. 빈 버킷 행 생략 {#example-1}

`FILL(NONE)`은 FILL을 생략한 것과 같아 관측이 있는 0, 2, 5초만 3행으로 나옵니다.
1, 3, 4초 버킷은 행이 만들어지지 않으므로, 결과만 보면 그 시각에 측정이 없었는지
아니면 조회 범위 밖이었는지 구분할 수 없습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. 빈 버킷을 NULL로 표현 {#example-2}

`FILL(NULL)`은 빈 버킷도 행으로 만들고 값만 NULL로 둡니다. 6행이 모두 나옵니다.
1, 3, 4초에 측정이 없었다는 사실이 결과에 드러나므로, 결측 구간을 찾을 때 가장 안전합니다.
값을 꾸며내지 않으면서 버킷 집합은 빠짐없이 채우는 방식입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |


## 3. 상수 0으로 표현 {#example-3}

`FILL(0)`은 빈 버킷을 0으로 채웁니다.
건수나 발생량처럼 "없었으면 0"이 맞는 값에는 적절합니다.
온도나 압력에 쓰면 0을 실제로 측정한 구간과 구분할 수 없습니다.
이 예제에서 표시한 여섯 값을 다시 평균 내면 `74 ÷ 6`으로 관측 세 건의 평균 `74 ÷ 3`과 달라집니다.
음수 측정만 있는 경우 0이 오히려 평균을 높일 수도 있습니다. 상수는 집계 출력 타입으로 검사합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |


## 4. 원래 관측으로부터 2초까지 유지 {#example-4}

`FILL(PREV MAX AGE 2s)`는 직전 관측값을 최대 2초까지 끌고 갑니다.
1초는 0초의 20을, 3초와 4초는 2초의 24를 물려받습니다.
4초는 관측 버킷 2초로부터 정확히 2초 떨어져 있지만 **경계를 포함**하므로 채워집니다.
밸브 상태처럼 다음 변화까지 값이 유지되는 신호에 적합합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | 24 |
| A | 5 | 30 |


## 5. 채운 값으로 유효 기간을 갱신하지 않음 {#example-5}

허용 나이를 1초로 줄이면 4초가 NULL이 됩니다.
3초는 2초의 값을 받아 24로 채워지지만, 그 **채운 값이 새 기준점이 되지는 않습니다**.
4초의 나이는 3초가 아니라 원래 관측 버킷인 2초로부터 계산하므로 2초가 되어
`MAX AGE 1s`를 넘깁니다. 그래서 PREV가 연쇄적으로 무한히 이어지지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 1s)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | NULL |
| A | 5 | 30 |


## 6. 버킷 집계 사이를 선형 보간 {#example-6}

`FILL(LINEAR MAX GAP 4s)`는 앞뒤 관측 버킷을 직선으로 이어 중간값을 계산합니다.
1초는 20과 24의 중간인 22이고, 3초와 4초는 24에서 30으로 가는 직선 위의 26과 28입니다.
2초와 5초 사이 간격이 3초로 `MAX GAP 4s` 이내여서 보간이 허용됐습니다.
보간값은 측정값이 아니므로, 원본 관측과 구분해야 하면 [SOURCE와 PROVENANCE](/kr/dbms/query/provenance/)를 함께 쓰십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |


## 7. 집계 출력마다 다른 정책 {#example-7}

`AVG(VALUE), COUNT(*)`에 `FILL(NULL,0)`을 주면 정책이 집계 출력 순서대로 하나씩 대응합니다.
빈 버킷의 평균은 NULL, 건수는 0이 됩니다. 측정이 없었으므로 평균은 알 수 없지만
건수는 0이라고 말하는 것이 정확하기 때문입니다.
정책 개수를 셀 때 시각 컬럼과 시리즈 키는 포함하지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/07.json)

```sql
SELECT CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V,N FROM (
 SELECT TIME AS B,AVG(VALUE) AS V,COUNT(*) AS N FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL,0)
) s ORDER BY B;
```

결과 **6행**입니다.

| BUCKET | V | N |
| --- | --- | --- |
| 0 | 20 | 1 |
| 1 | NULL | 0 |
| 2 | 24 | 1 |
| 3 | NULL | 0 |
| 4 | NULL | 0 |
| 5 | 30 | 1 |


## 8. PREV 기간 누락 {#example-8}

PREV는 `MAX AGE` 기간을 반드시 함께 지정해야 합니다.
기간이 없으면 값을 언제까지 유지할지 정할 수 없어 거부합니다.
기간을 두지 않고 끝까지 끌고 가는 기본값은 제공하지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV)
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2369 - Specify a duration in the FILL policy, for example FILL(PREV MAX AGE 2s).
```


## 9. 0인 LINEAR 최대 간격 {#example-9}

`MAX GAP`은 0보다 커야 합니다. 0은 보간을 허용할 구간이 없다는 뜻이므로 거부합니다.
`2s`나 `1m30s`처럼 양수 고정 기간을 지정하십시오. 월이나 년은 길이가 일정하지 않아 쓸 수 없습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/fill/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/fill/09.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 0s)
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
