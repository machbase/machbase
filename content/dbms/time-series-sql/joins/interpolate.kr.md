---
type: docs
title: '13.1.4 INTERPOLATE JOIN: 실측 사이의 선형 보간'
weight: 40
toc: true
aliases:
  - /dbms-8.9/time-series-sql/joins/interpolate/
---

{{< dbms_since "v8.9.0" >}}

앞의 세 JOIN은 저장된 관측 하나를 **고릅니다**.
INTERPOLATE JOIN은 기준 시각을 사이에 둔 두 실측으로 값을 **계산합니다**.
온도나 압력처럼 연속적으로 변하는 신호에서 이벤트 시점의 값을 추정할 때 씁니다.

반환값은 저장된 관측이 아니라 계산된 값입니다.
원본 관측과 섞이면 "측정하지 않은 값"이 측정값처럼 보일 수 있으므로,
어느 행이 보간값인지 구분해야 하면 [SOURCE와 PROVENANCE](../../provenance/)를 함께 쓰십시오.
상태 코드나 밸브 열림 여부처럼 중간값이 없는 신호에는 쓰지 말고 ASOF나 LT를 쓰십시오.

21초의 계산은 `324 + (484 - 324) × (21 - 18) / (22 - 18) = 444`입니다.

`MAX GAP`은 **좌우 두 실측 사이의 전체 시간차**에 대한 한계입니다.
기준 시각에서 양쪽으로 각각 재는 반경이 아니므로, 21초 기준에 3초와 1초가 떨어져 있어도
검사 대상은 두 실측 사이의 4초입니다. 경계와 같은 간격은 허용합니다(예제 2).

정확히 같은 시각의 실측이 있으면 그 값을 사용하며 두 번째 실측이 필요하지 않습니다. 정확 일치가 없고 한쪽 실측이 없거나 간격이 너무 크면 NULL입니다. 끝값을 연장하는 외삽은 하지 않습니다.

## 타입과 입력 범위

수치 scalar와 같은 길이의 수치 ARRAY를 보간합니다. 정수, FLOAT, DOUBLE 결과는 DOUBLE로, 수치 ARRAY는 DOUBLE ARRAY로 승격됩니다. DECIMAL은 정수 자리수를 유지하면서 보간 정밀도를 확장합니다. 문자열을 보간하지 않습니다. NULL endpoint는 해당 값을 보간할 수 없습니다.

오른쪽에서 직접 참조할 수 있는 출력은 `COLUMNS`에 적은 것으로 제한됩니다(예제 8).
보간하지 않는 컬럼을 암묵적으로 가져오지 않기 때문입니다.
입력 범위를 좁히려면 `m.TIME`을 최종 WHERE에 추가하는 대신
오른쪽 입력 서브쿼리 안에서 거르십시오.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](../../../reference/sql/syntax/time-series-join-syntax/)에 있습니다.

[공통 준비와 정리](../../#실습-준비)를 먼저 확인합니다. 아래 SQL은 setup.sql 이후 실행합니다.

두 끝점의 ARRAY는 실제 원소 수가 같아야 합니다. 선언 상한이 같아도 실제 길이가 다르면
보간 오류를 반환합니다. 길이가 같은 배열은 원소별로 보간하며 NULL 원소의 위치를 보존합니다.

## 예제 선택

| 번호 | 목적 | 실행 |
| --- | --- | --- |
| 1 | [공통 데이터의 원본 관측 보간](#example-1) | 정상 |
| 2 | [MAX GAP과 같은 간격 허용](#example-2) | 정상 |
| 3 | [최대 간격을 넘는 보간은 NULL](#example-3) | 정상 |
| 4 | [정확 일치는 다른 endpoint 없이 반환](#example-4) | 정상 |
| 5 | [ARRAY와 DECIMAL의 원소별 보간](#example-5) | 정상 |
| 6 | [빈 오른쪽 입력에서도 왼쪽 유지](#example-6) | 정상 |
| 7 | [0인 MAX GAP 거부](#example-7) | 오류 확인 |
| 8 | [COLUMNS 밖의 오른쪽 상태 직접 선택 거부](#example-8) | 오류 확인 |

## 1. 공통 데이터의 원본 관측 보간 {#example-1}

10초와 30초 이벤트는 같은 시각의 실측이 있어 그 값 100과 900을 그대로 씁니다.
21초는 18초(324)와 22초(484) 사이에서 444,
41초는 38초(1444)와 42초(1764) 사이에서 1684,
46초는 44초(1936)와 48초(2304) 사이에서 2120이 계산됩니다.
60초 이벤트는 오른쪽 실측이 없어 NULL입니다. 끝값을 연장하는 외삽은 하지 않습니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/01.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 120s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | EVENT_S | INTERPOLATED_VALUE |
| --- | --- | --- |
| 1 | 10 | 100 |
| 2 | 21 | 444 |
| 3 | 30 | 900 |
| 4 | 41 | 1684 |
| 5 | 46 | 2120 |
| 6 | 60 | NULL |


## 2. MAX GAP과 같은 간격 허용 {#example-2}

보간에 쓰인 세 쌍의 간격은 18–22초, 38–42초, 44–48초로 모두 정확히 4초입니다.
`MAX GAP 4s`는 경계를 포함하므로 예제 1과 결과가 같습니다.
경계값이 포함인지 확인할 때 이 예제를 기준으로 삼으십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/02.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | 444 |
| 3 | 900 |
| 4 | 1684 |
| 5 | 2120 |
| 6 | NULL |


## 3. 최대 간격을 넘는 보간은 NULL {#example-3}

`MAX GAP 3s`로 줄이면 4초 간격인 세 쌍이 모두 한계를 넘어 21, 41, 46초가 NULL이 됩니다.
반면 10초와 30초는 같은 시각의 실측이 있어 두 번째 실측이 필요하지 않으므로 그대로 남습니다.
측정이 드문 구간에서 억지로 보간하지 않으려면 `MAX GAP`을 실제 수집 주기에 맞춰 지정하십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/03.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 3s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

결과 **6행**입니다.

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | NULL |
| 3 | 900 |
| 4 | NULL |
| 5 | NULL |
| 6 | NULL |


## 4. 정확 일치는 다른 endpoint 없이 반환 {#example-4}

`MAX GAP`을 1나노초까지 줄여도 10초 이벤트는 100을 받습니다.
같은 시각의 실측이 있으면 보간할 필요가 없어 두 번째 실측을 찾지 않기 때문입니다.
`MAX GAP`은 보간이 필요한 경우에만 적용되는 한계입니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/04.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 1ns WHERE e.ID=1;
```

결과 **1행**입니다.

| ID | VALUE |
| --- | --- |
| 1 | 100 |


## 5. ARRAY와 DECIMAL의 원소별 보간 {#example-5}

수치 scalar뿐 아니라 수치 ARRAY와 DECIMAL도 보간합니다.
ID 1은 0초와 2초의 중간이므로 V는 20과 24 사이의 22,
ARRAY는 `[0,10]`과 `[2,12]`를 원소별로 보간한 `[1.0, 11.0]`,
DECIMAL은 20.50과 24.50 사이의 22.5가 됩니다.
ID 2는 2초와 5초 사이의 3초 지점이라 V가 26입니다.

ID 3은 마지막 실측 5초를 넘어선 9초라서 오른쪽 끝점이 없고,
ID 4는 K가 2여서 짝이 되는 오른쪽 입력이 없으므로 둘 다 NULL입니다.
정수와 ARRAY는 DOUBLE 계열로 승격되고 DECIMAL은 정수 자리수를 유지한 채 정밀도가 확장됩니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/05.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/05.json)

```sql
SELECT l.ID,r.V,r.AR,r.D FROM TS13_REF l TIMESTAMP(TIME) WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_RAW r TIMESTAMP(TIME) WITH SOURCE(ID(ID)) ON l.K=r.K COLUMNS(r.V,r.AR,r.D) MAX GAP 4s ORDER BY l.ID;
```

결과 **4행**입니다.

| ID | V | AR | D |
| --- | --- | --- | --- |
| 1 | 22 | [1.0, 11.0] | 22.500000000000000 |
| 2 | 26 | [3.0, 13.0] | 26.500000000000000 |
| 3 | NULL | NULL | NULL |
| 4 | NULL | NULL | NULL |


## 6. 빈 오른쪽 입력에서도 왼쪽 유지 {#example-6}

오른쪽 입력을 `ID<0`으로 걸러 한 행도 남지 않게 했습니다.
그래도 왼쪽 이벤트는 유지되고 값만 NULL입니다.
보간할 근거가 없을 때 0이나 직전 값으로 조용히 대체하지 않습니다.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/06.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN (SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE ID<0) m TIMESTAMP(TIME) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2;
```

결과 **1행**입니다.

| ID | VALUE |
| --- | --- |
| 2 | NULL |


## 7. 0인 MAX GAP 거부 {#example-7}

`MAX GAP`은 0보다 커야 합니다. 0은 보간을 허용할 구간이 없다는 뜻이어서 거부합니다.
`5m`처럼 양수 고정 기간을 쓰거나, 괄호 안에 양수 정수 나노초 식을 지정하십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/07.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 0s;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2379 - INTERPOLATE JOIN MAX GAP requires a positive fixed duration, such as 5m, or a positive integer nanosecond expression in parentheses.
```


## 8. COLUMNS 밖의 오른쪽 상태 직접 선택 거부 {#example-8}

`COLUMNS(m.VALUE)`에 VALUE만 적고 SELECT에서 `m.ID`를 함께 조회해 거부됩니다.
보간값에는 "어느 행에서 왔다"고 말할 수 있는 원본 행이 없기 때문입니다.
두 실측 사이에서 계산된 값이므로 ID 하나를 붙일 수 없습니다.
상태 코드처럼 보간할 수 없는 컬럼이 필요하면 [ASOF](../asof/)나 [LT](../lt/)로 따로 조회하십시오.

[SQL 다운로드](/assets/dbms-8.9/time-series-sql/joins/interpolate/08.sql) · [전체 결과 JSON](/assets/dbms-8.9/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```
