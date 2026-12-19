---
type: dbms
title: LINEAR · 보간할 수 있는 간격
weight: 30
toc: true
description: 연속 신호의 짧은 누락을 추정하되 센서 정지 구간에 긴 직선이 생기지 않도록 제한합니다.
aliases:
  - /dbms/time-series-sql/sample/linear-gap/
  - /dbms-9.0/time-series-sql/sample/linear-gap/
---

{{< dbms_since "v9.0.0" >}}

예를 들어 장치 A의 1초 집계값이 0초에 20, 2초에 24, 5초에 30입니다.
관측이 없었던 1·3·4초에 얼마를 표시할까요? `LINEAR`는 **관측이 있는 두 버킷 사이**를
직선으로 잇습니다. 긴 수집 중단까지 채우지 않도록 `MAX GAP`으로 두 끝점의 간격을 제한합니다.

| 빈 구간 | 계산에 쓰는 버킷 | 간격 | 한도 2초 | 한도 3초 이상 |
|---|---|---:|---:|---:|
| 1초 | 0초, 2초 | 2초 | 22 | 22 |
| 3초 | 2초, 5초 | 3초 | NULL | 26 |
| 4초 | 2초, 5초 | 3초 | NULL | 28 |

3초 버킷은 직전 실측에서 1초밖에 떨어져 있지 않아도 두 끝점 사이가 3초입니다.
따라서 `MAX GAP 2s`에서는 채우지 않습니다.
반대로 한도가 정확히 3초이면 `24 + (30 − 24) × (3 − 2) ÷ (5 − 2) = 26`을 표시합니다.

각 구간에 관측이 여러 건이면 `LINEAR`는 집계가 끝난 값으로 계산합니다.
경보가 울린 시각을 기준으로 양옆 **원본 측정값**을 찾아 계산하려면
[INTERPOLATE JOIN](/kr/dbms/query/joins/interpolate/)을 사용하세요.

한쪽 끝점이 없거나 그 값이 NULL이면 보간하지 않습니다. 양끝 밖으로 외삽하지도 않습니다(예제 5).
실제 관측이 있었지만 값이 NULL인 버킷은 빈 버킷으로 취급해 덮어쓰지 않습니다(예제 6).
"측정하지 않았다"와 "측정했으나 값이 NULL이었다"를 구분해 보존하는 것입니다.
NULL 관측 예제는 NULL 측정값을 허용하는 LOG 테이블 TS13_NULL을 사용합니다.

숫자 값과 숫자 배열을 보간합니다. 정수와 부동소수점은 DOUBLE 계열로 변환합니다.
DECIMAL은 정수 자릿수를 보존하면서 소수 자릿수를 확장합니다.

`MAX GAP`에는 `ns`, `us`, `ms`, `s`, `m`, `h`, `d`, `w`와 복합 기간을 쓸 수 있습니다.
길이가 일정하지 않은 `mo`와 `y`는 쓸 수 없습니다(예제 8).
LINEAR의 시리즈 키는 숨은 GROUP 키를 포함해 최대 하나입니다.

아래 예제의 A는 0, 2, 5초에 각각 20, 24, 30을 관측했고 출력 버킷은 0~5초입니다.

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms/sql/syntax/sample-fill-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [3초 endpoint 간격을 허용](#example-1) | 정상 |
| 2 | [최대 간격 경계 포함](#example-2) | 정상 |
| 3 | [간격 초과 구간은 NULL](#example-3) | 정상 |
| 4 | [모든 비정확 버킷의 간격 초과](#example-4) | 정상 |
| 5 | [양끝 밖으로 외삽하지 않음](#example-5) | 정상 |
| 6 | [실제 관측 NULL을 덮어쓰지 않음](#example-6) | 정상 |
| 7 | [LINEAR 기간 누락](#example-7) | 오류 확인 |
| 8 | [고정 기간에 월 사용 거부](#example-8) | 오류 확인 |

## 1. 3초 endpoint 간격을 허용 {#example-1}

`MAX GAP 4s`는 두 간격을 모두 허용합니다.
0초와 2초 사이(2초 간격)에서 1초=22,
2초와 5초 사이(3초 간격)에서 3초=26과 4초=28이 계산되어 6행이 모두 채워집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/01.json)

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


## 2. 최대 간격 경계 포함 {#example-2}

`MAX GAP 3s`는 2초와 5초 사이의 간격 3초와 **정확히 같습니다**.
경계를 포함하므로 예제 1과 결과가 같습니다.
경계값이 포함인지 확인할 때 이 예제를 기준으로 삼으십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 3s)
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


## 3. 간격 초과 구간은 NULL {#example-3}

`MAX GAP 2s`로 줄이면 3초와 4초가 NULL이 됩니다.
2초와 5초 사이의 전체 간격 3초가 한계를 넘기 때문입니다.

3초 버킷은 2초 관측에서 1초밖에 떨어져 있지 않은데도 NULL입니다.
`MAX GAP`이 **출력점까지의 거리가 아니라 두 관측 버킷 사이의 간격**임을 보여 주는
가장 중요한 예제입니다. 반면 0초와 2초 사이(2초)는 허용되어 1초=22가 남습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 2s)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |


## 4. 모든 비정확 버킷의 간격 초과 {#example-4}

두 실측 구간의 간격이 각각 2초, 3초여서 모두 `MAX GAP 1s`를 초과합니다. 따라서 보간되는 행이 없습니다.
관측이 있는 0, 2, 5초만 값이 있고 나머지는 NULL입니다.
`MAX GAP`을 수집 주기보다 작게 잡으면 FILL이 사실상 `FILL(NULL)`과 같아집니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1s)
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


## 5. 양끝 밖으로 외삽하지 않음 {#example-5}

출력 범위를 -1초부터 6초까지로 넓혔습니다.
-1초는 왼쪽 끝점이 없고 6초는 오른쪽 끝점이 없어 둘 다 NULL입니다.
LINEAR는 두 관측 **사이**만 채우고 바깥으로 직선을 연장하지 않습니다.
마지막 관측 이후의 추세를 이어 보여 주지 않으므로, 예측이 필요하면 별도로 계산하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

결과 **8행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| A | 6 | NULL |


## 6. 실제 관측 NULL을 덮어쓰지 않음 {#example-6}

TS13_NULL의 0초에는 관측이 있지만 값이 NULL입니다.
이 NULL은 보간값으로 덮어쓰지 않고 그대로 유지합니다.
1초 버킷도 NULL인데, 왼쪽 끝점의 값이 NULL이어서 보간할 수 없기 때문입니다.
NULL인 끝점을 건너뛰고 더 먼 관측을 근거로 찾지는 않습니다.
3초와 4초는 2초(24)와 5초(30) 사이에서 26과 28로 정상 보간됩니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_NULL TIMESTAMP(TIME)
WHERE NAME='N'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

결과 **6행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| N | 0 | NULL |
| N | 1 | NULL |
| N | 2 | 24 |
| N | 3 | 26 |
| N | 4 | 28 |
| N | 5 | 30 |


## 7. LINEAR 기간 누락 {#example-7}

`FILL(LINEAR)`처럼 `MAX GAP`을 빼면 거부됩니다.
"제한 없이 보간"이라는 기본값이 없기 때문입니다.
세션 설정으로 대체되는 값도 없으므로 항상 명시해야 합니다.
무제한 보간을 기본으로 두면 오래 끊긴 구간이 조용히 채워지기 때문입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR)
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2369 - Specify a duration in the FILL policy, for example FILL(LINEAR MAX GAP 2s).
```


## 8. 고정 기간에 월 사용 거부 {#example-8}

`MAX GAP`은 고정 길이 기간이어야 하므로 월 단위는 쓸 수 없습니다.
달마다 길이가 달라 같은 `1mo`가 28~31일로 바뀌기 때문입니다.
`30d`처럼 고정 기간으로 지정하십시오.
SAMPLE BY의 간격은 `mo`를 받지만 `MAX GAP`은 받지 않는다는 점에서 두 인자가 다릅니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/linear-gap/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/linear-gap/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1mo)
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
