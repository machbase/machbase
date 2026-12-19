---
type: dbms
title: ALIGN TO · 구간 시작점과 시간대
weight: 50
toc: true
description: 첫 관측의 시각을 기준으로 삼을지, 달력 경계에 맞출지 결정합니다.
aliases:
  - /dbms/time-series-sql/sample/alignment/
  - /dbms-9.0/time-series-sql/sample/alignment/
---

오전 9시 2분에 수집을 시작했다면 5분 간격의 첫 구간을 9시 정각부터 열 수도, 9시 2분부터 열 수도 있습니다. 여러 장비를 같은 시각에 비교한다면 동일한 시간대와 정렬 기준을 유지하세요.

{{< dbms_since "v9.0.0" >}}

"일별 집계"를 하려면 먼저 **하루가 언제 시작하는지** 정해야 합니다.
서울의 자정과 방콕의 자정은 같은 순간이 아니므로, 같은 데이터에서도
어느 자정을 쓰는지에 따라 집계 결과가 달라집니다.
`ALIGN TO`는 이 버킷 원점을 정합니다.

기본 `CALENDAR`는 **세션의 UTC 오프셋**을 사용합니다.
따라서 접속한 클라이언트 설정에 따라 결과가 바뀔 수 있습니다.
실행 환경과 무관하게 같은 경계를 얻으려면
`ALIGN TO CALENDAR TIME ZONE 'UTC'`처럼 지역을 **명시**하십시오.
배치 집계나 리포트에서는 반드시 명시하는 편이 안전합니다.

`SAMPLE BY`의 `TIME ZONE`은 **버킷 경계만** 바꿉니다.
`WHERE`의 날짜 문자열 해석이나 화면에서 DATETIME을 표시하는 시간대는 바뀌지 않습니다.

아래 첫 세 예제의 모터 관측은 **서울 2027년 1월 1일 0시**부터 50초 사이에 있습니다.
같은 18행을 어느 날짜로 집계하는지 비교해 보세요.

| 경계 기준 | 관측이 속하는 현지 날짜 | 해당 날짜의 시작을 UTC로 표시 |
|---|---|---|
| [UTC](#example-1) | 2026-12-31 | 2026-12-31 00:00 |
| [서울](#example-2) | 2027-01-01 | 2026-12-31 15:00 |
| [방콕](#example-3) | 2026-12-31 | 2026-12-30 17:00 |

세 조회 모두 건수는 18입니다. 서울 기준으로는 새해 첫날이고 방콕 기준으로는 아직 전날입니다.

서울 자정은 UTC 기준 전날 15시, 방콕 자정은 전날 17시입니다.
그래서 **일간** 집계는 지역에 따라 달라집니다.
반면 두 지역의 오프셋 차이가 정수 시간이므로 **1시간** 버킷의 경계는 같을 수 있습니다.
다른 지역까지 비교할 때는 두 지역의 시차가 집계 간격의 정수배인지 확인하세요.

정렬 방식은 세 가지입니다.

| 지정 | 버킷 원점 |
|---|---|
| `ALIGN TO CALENDAR TIME ZONE '지역'` | 그 지역의 달력 경계(자정, 정시 등) |
| `... WITH OFFSET '00:30'` | 달력 경계를 30분 이동 |
| `ALIGN TO FIRST OBSERVATION` | **시리즈별** 최소 관측 시각 |

`FIRST OBSERVATION`은 시리즈마다 원점이 달라지므로 버킷 시각이 시리즈별로 어긋납니다(예제 6).
여러 설비를 같은 시간축에 나란히 비교하려면 `CALENDAR`를 쓰십시오.
`FIRST OBSERVATION`의 기준은 `WHERE`를 통과한 관측 중 가장 빠른 시각입니다.
이 정렬에는 명시 `FROM`/`TO`를 함께 쓸 수 없습니다.

`CALENDAR`에서 `FROM`을 명시하면 그 시각이 **출력 시작이자 버킷 원점**이 됩니다(예제 7).
달력 경계와 다른 원점이 필요할 때 사용합니다.

지역 달력의 하루는 항상 24시간이 아닙니다.
베를린에서 2024년 3월 31일은 두 자정 사이가 23시간이고,
10월 27일은 25시간입니다([예제 8](#example-8), [예제 9](#example-9)).
각 결과표의 두 번째 버킷에서 다음 버킷까지 시각 차이를 나노초로 구한 뒤
`3,600,000,000,000`으로 나누면 실제 시간 수를 확인할 수 있습니다.
`MAX AGE`와 `MAX GAP`의 `1d`는 고정 24시간이므로 지역 달력 하루와 구분해야 합니다.

`TIME ZONE`에는 제품에 포함된 IANA 지역 이름을 씁니다.
예제는 `Asia/Seoul`, `Asia/Bangkok`, `Europe/Berlin`, `UTC`를 사용합니다.
`'+09:00'` 같은 숫자 오프셋은 지역 이름이 아니므로 쓸 수 없습니다(예제 10).
숫자 오프셋에는 DST 정보가 없어 달력 경계를 정할 수 없기 때문입니다.
경계를 조금 옮기려면 `WITH OFFSET`을 사용하십시오.

아래 1일 버킷 예제는 결과를 절대 나노초로 출력합니다.
값의 차이를 보면 지역마다 자정 경계가 어디인지 확인할 수 있습니다.

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms/sql/syntax/sample-fill-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [UTC 자정 기준](#example-1) | 정상 |
| 2 | [서울 자정 기준](#example-2) | 정상 |
| 3 | [방콕 자정 기준](#example-3) | 정상 |
| 4 | [OFFSET으로 자정 경계 30분 이동](#example-4) | 정상 |
| 5 | [달력 경계의 공통 2초 버킷](#example-5) | 정상 |
| 6 | [시리즈별 첫 관측의 2초 버킷](#example-6) | 정상 |
| 7 | [FROM으로 1초 원점의 2초 축 지정](#example-7) | 정상 |
| 8 | [DST 전환의 23시간 달력 하루](#example-8) | 정상 |
| 9 | [DST 전환의 25시간 달력 하루](#example-9) | 정상 |
| 10 | [숫자 offset을 TIME ZONE 이름으로 쓰지 않음](#example-10) | 오류 확인 |
| 11 | [OFFSET의 잘못된 시각 형식](#example-11) | 오류 확인 |

## 1. UTC 자정 기준 {#example-1}

`TIME ZONE 'UTC'`로 1일 버킷을 만들면 경계가 UTC 자정입니다.
실습 데이터의 기준 시각은 2027-01-01 00:00 +09:00이고 UTC로는 2026-12-31 15시이므로,
버킷 시작은 2026-12-31 00:00 UTC인 `1798675200000000000`입니다.
관측 18건이 모두 이 하루에 들어갑니다. 아래 예제들과 이 값을 비교하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/01.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY BUCKET;
```

결과 **1행**입니다.

| BUCKET_NS | N |
| --- | --- |
| 1798675200000000000 | 18 |


## 2. 서울 자정 기준 {#example-2}

`Asia/Seoul`로 바꾸면 버킷 시작이 `1798729200000000000`입니다.
예제 1보다 15시간 늦은 값이고, 기준 시각과 정확히 같습니다.
데이터는 그대로인데 하루의 시작점이 달라졌습니다.
같은 데이터의 "일별 집계"가 지역마다 다른 답을 주는 이유입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/02.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
) s ORDER BY BUCKET;
```

결과 **1행**입니다.

| BUCKET_NS | N |
| --- | --- |
| 1798729200000000000 | 18 |


## 3. 방콕 자정 기준 {#example-3}

`Asia/Bangkok`(UTC+7)의 자정 경계는 `1798650000000000000`입니다.
서울보다 2시간 늦게 자정이 오므로, 기준 시각이 포함되는 하루는
서울 기준보다 22시간 이른 날에서 시작합니다.
리포트의 "하루"가 어느 지역 기준인지 관계자와 먼저 합의하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/03.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Bangkok'
) s ORDER BY BUCKET;
```

결과 **1행**입니다.

| BUCKET_NS | N |
| --- | --- |
| 1798650000000000000 | 18 |


## 4. OFFSET으로 자정 경계 30분 이동 {#example-4}

`WITH OFFSET '00:30'`은 서울 자정 경계를 30분 뒤로 옮깁니다.
그러면 하루의 경계가 00:30이 되고, 기준 시각 00:00은 **전날 00:30에 시작한 버킷**에 들어갑니다.
그래서 버킷 시작이 예제 2보다 23시간 30분 이른 `1798644600000000000`입니다.
교대 근무가 00:30에 시작하는 공장처럼 업무상 하루가 자정과 다를 때 사용합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/04.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR WHERE NAME='edu27_main'
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul' WITH OFFSET '00:30'
) s ORDER BY BUCKET;
```

결과 **1행**입니다.

| BUCKET_NS | N |
| --- | --- |
| 1798644600000000000 | 18 |


## 5. 달력 경계의 공통 2초 버킷 {#example-5}

A와 B를 함께 2초 버킷으로 집계했습니다.
`CALENDAR` 정렬이므로 두 시리즈가 **같은 경계**(0, 2, 4초)를 공유합니다.
A는 0, 2, 4초에서 20, 24, 30이고 B는 0, 4초에서 10, 16입니다.
버킷 시각이 같으므로 두 설비의 값을 같은 행에 놓고 비교할 수 있습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **5행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 0 | 10 |
| B | 4 | 16 |


## 6. 시리즈별 첫 관측의 2초 버킷 {#example-6}

`ALIGN TO FIRST OBSERVATION`으로 바꾸면 결과가 달라집니다.
A의 첫 관측은 0초라서 버킷이 0, 2, 4초로 예제 5와 같지만,
B의 첫 관측은 1초이므로 B의 버킷은 **1초와 3초**가 됩니다.

시리즈마다 원점이 다르면 버킷 시각이 어긋나 나란히 비교할 수 없습니다.
여러 설비를 함께 볼 때는 `CALENDAR`를, 설비 하나의 가동 시작점부터
구간을 세고 싶을 때는 `FIRST OBSERVATION`을 쓰십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

결과 **5행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 1 | 10 |
| B | 3 | 16 |


## 7. FROM으로 1초 원점의 2초 축 지정 {#example-7}

`FROM` 1초를 지정하면 버킷 원점이 1초가 되어 `[1,3)`, `[3,5)`, `[5,7)`이 됩니다.
`[1,3)` 버킷에 2초 관측이 들어가 24, `[3,5)`는 비어 NULL, `[5,7)`은 5초 관측으로 30입니다.
0초 관측은 원점보다 이르므로 출력에 나타나지 않습니다.
달력 경계와 다른 원점이 필요할 때 이렇게 `FROM`으로 축을 직접 정합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(NULL) ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 24 |
| A | 3 | NULL |
| A | 5 | 30 |


## 8. DST 전환의 23시간 달력 하루 {#example-8}

`Europe/Berlin`의 봄 일광 절약 시간 전환 구간입니다.
버킷 시작값의 차이를 계산하면 첫 하루는 86400초(24시간)인데
다음 하루는 82800초, 즉 **23시간**입니다.
시계를 1시간 앞당기는 날이라 그 하루가 짧아진 것입니다.
일별 집계의 분모를 24시간으로 가정해 계산하면 이 날짜에서 틀립니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/08.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1711670400000000000) AND TIME<FROM_TIMESTAMP(1712016000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

결과 **3행**입니다.

| BUCKET_NS | N |
| --- | --- |
| 1711753200000000000 | 1 |
| 1711839600000000000 | 1 |
| 1711922400000000000 | 1 |


## 9. DST 전환의 25시간 달력 하루 {#example-9}

가을 전환 구간에서는 반대로 90000초, 즉 **25시간**짜리 하루가 나옵니다.
시계를 1시간 되돌리면서 같은 시각이 두 번 지나가기 때문입니다.
달력 기준 집계가 필요하면 `ALIGN TO CALENDAR`를 쓰고,
정확히 24시간 단위가 필요하면 고정 기간을 쓰는 다른 방법을 선택하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/09.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/09.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1729814400000000000) AND TIME<FROM_TIMESTAMP(1730160000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

결과 **3행**입니다.

| BUCKET_NS | N |
| --- | --- |
| 1729893600000000000 | 1 |
| 1729980000000000000 | 1 |
| 1730070000000000000 | 1 |


## 10. 숫자 offset을 TIME ZONE 이름으로 쓰지 않음 {#example-10}

`'+09:00'`은 지역 이름이 아니라 숫자 오프셋이므로 거부됩니다.
숫자 오프셋에는 DST 전환 정보가 없어 달력 경계를 정할 수 없습니다.
`'Asia/Seoul'`처럼 IANA 지역 이름이나 `'UTC'`를 사용하십시오.
경계를 일정하게 옮기려면 `WITH OFFSET`을 쓰십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/10.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/10.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE '+09:00'
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2229 - Invalid argument value for function (TIME ZONE).
```


## 11. OFFSET의 잘못된 시각 형식 {#example-11}

`WITH OFFSET`에는 유효한 시각을 `HH:MI`로 적습니다. 25시는 유효하지 않습니다. 경계를 30분 늦추려면 [예제 4](#example-4)처럼 `00:30`을 사용하세요.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/alignment/11.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/alignment/11.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR WITH OFFSET '25:00'
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2229 - Invalid argument value for function (SAMPLE WITH OFFSET).
```
