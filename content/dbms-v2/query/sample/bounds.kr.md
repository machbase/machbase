---
type: dbms-v2
title: WHERE 입력 범위와 FROM·TO 출력 범위
weight: 40
toc: true
original: /kr/dbms/time-series-sql/sample/bounds/
description: 표시할 기간의 경계에서 이전 값을 이어받거나 구간을 채울 때 조회 입력과 출력의 역할을 나눕니다.
---

자정 이전의 실측으로 자정 직후를 채우려면 앞쪽의 관측이 입력에 남아 있어야 합니다. `WHERE`로 자정 이후만 남기면 채우기 전에 후보가 사라질 수 있습니다.

{{< dbms_since "v9.0.0" >}}

시간 범위를 정하는 자리가 두 곳이고 역할이 다릅니다. 이 구분이 이 절의 핵심입니다.

| 절 | 역할 |
|---|---|
| `WHERE` | 집계와 채움에 **사용할 원본 관측**을 고릅니다. |
| `FROM` / `TO` | **출력할 버킷 범위**를 정합니다. `[FROM, TO)`이며 TO는 제외합니다. |

둘은 서로 자동으로 맞춰지지 않습니다.
`WHERE`의 종료 시각을 넓혀도 출력 축이 그 시각까지 늘어나지 않고(예제 1),
`FROM`을 넓혀도 그 구간의 원본 관측이 자동으로 들어오지 않습니다.

실무에서는 **입력은 넉넉하게, 출력은 원하는 구간으로 좁게** 지정하는 조합을 씁니다.
그러면 구간 첫 버킷을 채울 근거가 확보됩니다(예제 3).

출력 구간의 첫 버킷을 보간하려면 `FROM` **이전**의 실측이 필요합니다.
그 실측이 `WHERE`를 통과했다면 출력 범위 밖이라도 채움 근거로 사용합니다(예제 3).
반대로 `WHERE`에서 걸러낸 실측은 FILL이 다시 읽지 않으므로 그 자리는 NULL이 됩니다(예제 4).
두 예제를 나란히 비교하면 차이가 분명합니다.

`FROM`과 `TO`가 같으면 범위가 비어 0행입니다(예제 5). 역순 범위는 오류입니다(예제 7).
명시 `FROM`/`TO`는 CALENDAR 정렬이나 기본 정렬에서만 쓸 수 있고
`ALIGN TO FIRST OBSERVATION`과는 함께 쓸 수 없습니다(예제 8).
첫 관측에 맞춰 정렬하는 것과 출력 범위를 직접 지정하는 것은 서로 다른 기준이기 때문입니다.

아래 예제는 날짜 문자열의 세션별 해석 차이를 피하려고 `FROM_TIMESTAMP`의 절대 나노초를 씁니다.
입력 TS13_FILL의 A는 0, 2, 5초에 각각 20, 24, 30을 관측했습니다.

작성 순서와 인자 제약의 전체 정의는
[SAMPLE, FILL, ALIGN, EXPECT KEYS 전체 BNF](/kr/dbms-v2/sql/syntax/sample-fill-syntax/)에 있습니다.

[공통 준비와 정리](/kr/dbms-v2/query/#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [WHERE만으로 출력 축이 늘어나지 않음](#example-1) | 정상 |
| 2 | [출력 TO는 제외](#example-2) | 정상 |
| 3 | [FROM 밖 실제 근거로 첫 출력 보간](#example-3) | 정상 |
| 4 | [WHERE가 endpoint를 제거하면 다시 찾지 않음](#example-4) | 정상 |
| 5 | [빈 출력 범위](#example-5) | 정상 |
| 6 | [왼쪽 바깥 출력은 PREV 근거가 없으면 NULL](#example-6) | 정상 |
| 7 | [역순 출력 범위 거부](#example-7) | 오류 확인 |
| 8 | [FIRST OBSERVATION과 명시 범위 충돌](#example-8) | 오류 확인 |

## 1. WHERE만으로 출력 축이 늘어나지 않음 {#example-1}

`FROM`과 `TO`를 지정하지 않으면 출력 축은 **관측이 있는 버킷**으로만 만들어집니다.
그래서 0, 2, 5초 3행만 나오고 사이의 1, 3, 4초는 없습니다.
조회 구간을 결과에 그대로 드러내려면 `FROM`과 `TO`를 직접 지정해야 합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s  FILL(NONE)
) s ORDER BY NAME,B;
```

결과 **3행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. 출력 TO는 제외 {#example-2}

`FROM` 0초, `TO` 5초로 지정해 버킷 0~4초 5행이 나옵니다.
`TO`는 **제외**이므로 5초 버킷이 결과에 없고, 그 자리의 관측 30도 출력되지 않습니다.
5초까지 보려면 `TO`를 6초로 지정하십시오.
"마지막 시각이 빠졌다"는 문제는 대부분 이 반열린 구간 때문입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

결과 **5행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |


## 3. FROM 밖 실제 근거로 첫 출력 보간 {#example-3}

출력은 1초부터인데 첫 버킷 1초의 값이 22로 채워졌습니다.
`WHERE`가 0초 관측을 걸러내지 않았으므로, 출력 범위 **밖**인 0초의 20이
보간 근거로 쓰여 20과 24 사이의 22가 계산된 것입니다.
이것이 "입력은 넓게, 출력은 좁게" 지정하는 이유입니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

결과 **4행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |


## 4. WHERE가 endpoint를 제거하면 다시 찾지 않음 {#example-4}

예제 3과 출력 범위는 같지만 `WHERE`에 `TIME>=2초`를 추가했습니다.
0초 관측이 입력에서 빠지면서 1초 버킷의 왼쪽 근거가 사라져 NULL이 됩니다.
FILL은 `WHERE`가 제거한 관측을 다시 읽지 않습니다.
구간 첫 버킷이 예상과 달리 NULL이면 `WHERE` 범위부터 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A' AND TIME>=FROM_TIMESTAMP(1798729202000000000)
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

결과 **4행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |


## 5. 빈 출력 범위 {#example-5}

`FROM`과 `TO`가 모두 2초로 같습니다. `[2, 2)`는 빈 구간이므로 0행입니다.
`TO`가 제외라는 규칙의 결과이며 오류가 아닙니다.
한 버킷만 보려면 `TO`를 간격만큼 뒤로 지정하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729202000000000) TO FROM_TIMESTAMP(1798729202000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

결과 **0행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |


## 6. 왼쪽 바깥 출력은 PREV 근거가 없으면 NULL {#example-6}

`FROM`을 첫 관측보다 이른 -1초로 지정했습니다.
-1초 버킷에는 물려받을 직전 관측이 없어 NULL이고,
0초부터는 관측과 PREV 채움으로 20, 20, 24가 나옵니다.
출력 범위를 데이터 시작보다 앞으로 넓혀도 그 구간이 채워지지는 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

결과 **4행**입니다.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |


## 7. 역순 출력 범위 거부 {#example-7}

`FROM` 6초, `TO` 0초처럼 시작이 끝보다 늦으면 거부됩니다.
빈 구간을 뜻하는 `FROM = TO`(예제 5)와 달리 역순은 오류로 처리합니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729206000000000) TO FROM_TIMESTAMP(1798729200000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2229 - Invalid argument value for function (SAMPLE FROM/TO).
```


## 8. FIRST OBSERVATION과 명시 범위 충돌 {#example-8}

`ALIGN TO FIRST OBSERVATION`은 첫 관측 시각에 버킷 경계를 맞추고,
`FROM`/`TO`는 경계를 직접 지정합니다. 두 기준이 충돌하므로 함께 쓸 수 없습니다.
`FROM`/`TO`를 쓸 때는 `ALIGN TO CALENDAR`나 기본 정렬을 사용하십시오.
정렬 방식의 차이는 [버킷 정렬](/kr/dbms-v2/query/sample/alignment/)에서 확인하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/sample/bounds/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/sample/bounds/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL) ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2384 - SAMPLE BY FROM/TO requires ALIGN TO CALENDAR or the default alignment.
```
