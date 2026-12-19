---
type: dbms
title: SAMPLE BY · 구간별 관측 집계
weight: 10
toc: true
description: 한 시간의 원본을 5분 통계로 바꿀 때 각 결과가 어느 구간의 값인지 확인합니다.
aliases:
  - /dbms/time-series-sql/sample/basic/
  - /dbms-9.0/time-series-sql/sample/basic/
---

5분 동안 들어온 모든 값을 평균 내면 한 개의 통계가 됩니다. [원본 중 일부만 남기는 방식](/kr/dbms/query/subsample/)과 비교한 뒤 최신값·최댓값·평균 중 화면에서 필요한 의미를 선택하세요.

{{< dbms_since "v9.0.0" >}}

장치별로 값을 모은 뒤 `AVG`, `MIN`, `MAX`, `SUM`, `COUNT` 중 필요한 집계를 고릅니다.
한 구간의 시작을 포함하고 끝을 제외하므로 경계의 관측은 다음 구간으로 넘어갑니다.
구간별로 요약한 결과의 시각은 **구간의 시작 시각**입니다.

[공통 실습](/kr/dbms/query/#실습-준비)의 `TS13_FILL`에서 장치 A는
0초에 20, 2초에 24, 5초에 30을 보냈습니다. [예제 3](#example-3)처럼
2초 단위로 묶으면 다음과 같습니다.

| 집계할 구간 | 들어온 시각 | 표시 시각 | 평균 |
|---|---|---|---:|
| 0초 이상 2초 미만 | 0초 | 0초 | 20 |
| 2초 이상 4초 미만 | 2초 | 2초 | 24 |
| 4초 이상 6초 미만 | 5초 | 4초 | 30 |

마지막 행의 시각만 보고 4초에 센서가 값을 보냈다고 해석하지 마세요.
실제 측정 시각을 보존해야 한다면 [원본 행 선택](/kr/dbms/query/subsample/)을 확인합니다.
여러 장치가 같은 버킷에 값을 넣어도 `NAME`을 집계하지 않는 키로 포함하면 장치별로 나뉩니다.

## 간격

간격은 양수 한 개와 단위 하나를 붙입니다. `ns`, `us`, `ms`, `s`, `m`, `h`, `d`, `w`, `mo`, `y`를 씁니다.
`15m`은 15분이고 `1mo`는 달력 기준 한 달입니다. `SAMPLE BY`의 간격과
[FILL의 최대 기간](/kr/dbms/query/sample/fill/)은 역할과 허용 단위가 다릅니다.

TAG는 BASETIME을 기본 시간축으로 사용합니다. LOG와 파생 입력은 `TIMESTAMP(TM)`으로 DATETIME 축을 지정합니다. 집계 전 WHERE를 적용하고, 집계가 끝난 뒤 FILL을 적용합니다.

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms/sql/syntax/sample-fill-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 관측 버킷만 반환](#example-1) | 정상 |
| 2 | [COUNT로 관측 수 집계](#example-2) | 정상 |
| 3 | [2초 버킷의 집계](#example-3) | 정상 |
| 4 | [모든 관측을 10초 버킷으로 집계](#example-4) | 정상 |
| 5 | [버킷별 합계](#example-5) | 정상 |
| 6 | [다른 장치와 분리된 버킷](#example-6) | 정상 |
| 7 | [0 간격 거부](#example-7) | 오류 확인 |
| 8 | [분리한 숫자와 단위 거부](#example-8) | 오류 확인 |

## 1. 공통 데이터의 관측 버킷만 반환 {#example-1}

1초 간격이므로 관측이 있는 0, 2, 5초 버킷만 3행으로 나옵니다.
관측이 없는 1, 3, 4초 버킷은 FILL을 지정하지 않아 행 자체가 만들어지지 않습니다.
버킷마다 관측이 하나뿐이라 AVG 값은 원래 관측값과 같습니다.
빈 구간도 0이나 직전 값으로 채우려면 [FILL](/kr/dbms/query/sample/fill/)을 사용하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. COUNT로 관측 수 집계 {#example-2}

같은 1초 버킷에 COUNT를 적용하면 세 버킷이 모두 1입니다.
버킷마다 원본 관측이 한 건씩만 들어갔다는 뜻입니다.
AVG나 MAX 값만 보면 몇 건을 근거로 계산한 평균인지 알 수 없으므로,
표본이 희박한 구간을 찾을 때는 COUNT를 함께 조회하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,COUNT(*) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 1 |
| A | 2 | 1 |
| A | 5 | 1 |


## 3. 2초 버킷의 집계 {#example-3}

간격을 2초로 늘리면 버킷은 `[0,2)`, `[2,4)`, `[4,6)`이 됩니다.
5초 관측은 `[4,6)`에 들어가므로 BUCKET이 5가 아니라 **4**로 출력됩니다.
이때 표시되는 4초는 해당 버킷의 시작 시각입니다.
차트의 x축을 이 값으로 쓸 때는 구간의 시작을 가리킨다는 점을 유의하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |


## 4. 모든 관측을 10초 버킷으로 집계 {#example-4}

간격을 10초로 하면 관측 3건이 모두 `[0,10)` 버킷 하나에 들어가 1행만 남습니다.
값은 (20 + 24 + 30) / 3 = 24.66666667입니다.
간격을 넓히면 행 수는 줄지만 구간 안의 변화는 평균에 섞여 보이지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 10s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **1행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 24.66666667 |


## 5. 버킷별 합계 {#example-5}

2초 버킷에 SUM을 적용했지만 결과는 예제 3의 AVG와 같은 20, 24, 30입니다.
버킷마다 관측이 한 건씩이어서 합계와 평균이 일치하기 때문입니다.
두 집계의 차이는 한 버킷에 여러 관측이 들어갈 때 드러나므로,
집계 함수를 고를 때는 예제 2의 COUNT로 버킷당 건수를 먼저 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,SUM(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |


## 6. 다른 장치와 분리된 버킷 {#example-6}

NAME은 집계 대상이 아닌 시리즈 키이므로 A와 B의 버킷이 섞이지 않습니다.
A는 0, 2, 5초에서 3행, B는 1, 4초에서 2행이 나와 모두 5행입니다.
시리즈별로 관측이 있는 버킷만 반환하므로, A에는 1초 행이 없고 B에는 0초 행이 없습니다.
장치마다 같은 버킷 집합을 채워야 한다면 [FILL](/kr/dbms/query/sample/fill/)과 [EXPECT KEYS](/kr/dbms/query/sampling-advanced/)를 사용하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **5행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |


## 7. 0 간격 거부 {#example-7}

간격은 0보다 커야 합니다. `0s`는 버킷 폭이 없어 구간을 만들 수 없으므로 거부됩니다.
오류 메시지가 허용 단위와 작성 예시를 함께 알려 줍니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 0s
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```


## 8. 분리한 숫자와 단위 거부 {#example-8}

숫자와 단위는 반드시 붙여 써야 합니다. `1 s`처럼 공백을 넣으면 하나의 간격으로 읽지 못합니다.
`1s`, `15m`, `1mo`처럼 지정하십시오. 예제 7과 같은 진단이 나옵니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/basic/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/basic/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1 s
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```
