---
type: dbms
title: INTERPOLATE JOIN · 앞뒤 실측 사이 보간
weight: 40
toc: true
description: 관측이 없는 시점의 값을 앞뒤 두 측정값으로 추정합니다. 센서가 꺼진 긴 구간은 허용 간격으로 걸러냅니다.
aliases:
  - /dbms/time-series-sql/joins/interpolate/
  - /dbms-9.0/time-series-sql/joins/interpolate/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "모터 실측과 이벤트의 매칭 · INTERPOLATE" "interpolate" >}}

그래프에서 21초를 선택하고 `MAX GAP`을 3초에서 4초로 바꿉니다.
이벤트 시각에 측정값이 없으면 같은 장치의 직전과 직후 실측을 직선으로 연결해 값을 추정합니다.

| 단계 | 이 경보에서 계산하는 값 |
|---|---|
| 앞뒤 실측 찾기 | 18초의 324, 22초의 484 |
| 사이 간격과 한도 비교 | `22 − 18 = 4초`. 한도가 3초이면 여기서 멈추고 NULL |
| 구간에서 경보가 놓인 위치 | `(21 − 18) ÷ (22 − 18) = 3/4` |
| 한도가 4초 이상이면 보간 | `324 + (484 − 324) × 3/4 = 444` |

실습 신호의 원본은 초의 제곱으로 만들었습니다. 보간은 두 값 사이를 **직선으로** 잇기 때문에
21의 제곱 441과 다른 444가 나옵니다. 온도나 압력처럼 연속으로 변하는 값에 사용할 때도
보간값과 같은 시각의 실측을 [출처 정보](/kr/dbms/query/provenance/#example-5)로 구분하세요.
열림·닫힘처럼 중간 상태가 없는 값은 ASOF나 LT로 직전 실측을 찾습니다.

`MAX GAP`은 **좌우 두 실측 사이의 전체 시간차**에 대한 한계입니다.
기준 시각에서 양쪽으로 각각 재는 반경이 아니므로, 21초 기준에 3초와 1초가 떨어져 있어도
검사 대상은 두 실측 사이의 4초입니다. 경계와 같은 간격은 허용합니다(예제 2).

정확히 같은 시각의 실측이 있으면 그 값을 사용하며 두 번째 실측이 필요하지 않습니다. 정확 일치가 없고 한쪽 실측이 없거나 간격이 너무 크면 NULL입니다. 끝값을 연장하는 외삽은 하지 않습니다.

```text
09:59:59        10:00:00        10:00:01
   ●───────────────┼───────────────●
  V=10            V=?            V=14
   └────────────── 2 s ────────────┘
```

기준 시각 10:00:00은 두 관측의 중간입니다. `MAX GAP 2s`이면 `10 + (14 - 10) × 1/2 = 12`입니다. `MAX GAP 1s`이면 양쪽 모두 기준
시각에서 1초 거리여도 두 관측 사이가 2초이므로 NULL입니다.

[TAG 보간 실습](#tag-interpolation) · [실행 계획](#endpoint-range) · [시간 범위 제한](#prefilter)

[공장과 장비를 함께 구분하기](#factory-device) · [파생 입력의 정수 키](#derived-integer-key)

정확히 일치하는 시각에 관측이 여러 개이면 해당 시각에서 동률을 해소합니다. 일치하는 관측이 없으면 양쪽 끝점을 각각 확인합니다. `ERR-02391`의
`left endpoint`는 기준 시각 이하, `right endpoint`는 이후의 관측을 가리킵니다. `MAX GAP`은 두 실측의 간격을 제한하고 `TIE`는 각 끝점의
후보를 선택합니다. [동률 해결 방법](/kr/dbms/troubleshooting/tie-conflict/#resolve)

## 타입과 입력 범위

| 양쪽 실측값 | 보간 결과 |
|---|---|
| 정수, FLOAT, DOUBLE | DOUBLE |
| DECIMAL | 정수 자릿수를 유지하면서 소수 자릿수를 확장 |
| 실제 길이가 같은 숫자 배열 | 같은 위치씩 계산한 DOUBLE 배열 |
| 양쪽 중 필요한 값 하나가 NULL | 해당 값은 NULL |
| 문자열 | 보간 불가 |

오른쪽에서 직접 참조할 수 있는 출력은 `COLUMNS`에 적은 것으로 제한됩니다(예제 8).
보간하지 않는 컬럼을 암묵적으로 가져오지 않기 때문입니다.
오른쪽 입력을 시간으로 제한할 때는 [첫 시각의 과거 관측과 마지막 시각의 미래 관측](#prefilter)을 남기세요.

작성 순서와 인자 제약의 전체 정의는
[시계열 JOIN, TIMESTAMP, TIE 전체 BNF](/kr/dbms/sql/syntax/time-series-join-syntax/)에 있습니다.

### 시작할 실습 선택

| 확인할 내용 | 준비 |
|---|---|
| [보간값과 MAX GAP](#example-1) | [공통 setup.sql](/kr/dbms/query/#실습-준비) 한 번으로 예제 1~8 실행 |
| [공장별 장치 번호](#factory-device) | 별도 REQUESTS4720과 OBSERVATIONS4720 준비 |
| [계산한 정수 키](#derived-integer-key) | 서버가 읽을 수 있는 CSV와 별도 KEYS4720 사용 |
| [TAG의 시각 경계와 동률](#tag-interpolation) | DOC_GAP 계열 전용 준비 파일 사용 |

두 끝점의 ARRAY는 실제 원소 수가 같아야 합니다. 선언 상한이 같아도 실제 길이가 다르면
보간 오류를 반환합니다. 길이가 같은 배열은 원소별로 보간하며 NULL 원소의 위치를 보존합니다.

### 서로 다른 정수 타입으로 보간하기 {#integer-keys}

Machbase 9.0 Standard Edition에서는 `INTERPOLATE JOIN`의 정수 키를 자료형이 달라도 직접 비교할 수 있습니다. 예를 들어 요청 테이블의
`INTEGER`와 관측 테이블의 `LONG`을 `ON L.DEVICE_ID = R.DEVICE_ID`로 연결합니다.

메모리에서 보간 후보를 찾을 때는 아래 여섯 타입의 컬럼을 등호로 직접 연결하면 키를 이용해 후보를 좁힐 수 있습니다. 이 표는 `ON`의 키에 적용됩니다. `COLUMNS`에서
보간할 측정값의 타입은 별도로 정합니다.

| 바이트 | 부호 있음 | 부호 없음 |
|---:|---|---|
| 2 | `SHORT` | `USHORT` |
| 4 | `INTEGER` | `UINTEGER` |
| 8 | `LONG` | `ULONG` |

`INTEGER`의 7과 `UINTEGER`의 7은 일치합니다. 음수는 부호 없는 정수와 일치하지 않습니다. 같은 비트 패턴이라도 실제 수치가 다르면 구분하며, 키가 NULL이면
양쪽 모두 NULL이어도 매칭되지 않습니다.

타입을 맞추기 위해 `CAST(R.DEVICE_ID AS INTEGER)`로 범위를 줄이면 큰 ID를 잃을 수 있습니다. 원본의
[정수 값 범위](/kr/dbms/sql/types/#integer-join-key)를 유지하세요. [TAG 시간 인덱스 탐색](#endpoint-range)은
별도 조건을 따릅니다.

### 공장과 장비를 함께 구분하기 {#factory-device}

[정수 키 보간 실습 파일](/assets/dbms-9.0/time-series-sql/interpolate-key/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/01-setup.sql) ·
[02-mixed-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/02-mixed-key.sql) ·
[04-cleanup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/04-cleanup.sql)

공장 1과 공장 2에서 모두 장비 번호 7을 사용합니다. 장비 번호만 비교하면 다른 공장의 값이 섞이므로 공장 번호도 함께 비교합니다. 예제 1–8 및 TAG 실습과 독립된
예제입니다. 두 테이블이 없는 실습 DB에서 실행하세요.

| 키 | REQUESTS4720 | OBSERVATIONS4720 |
|---|---|---|
| `FACTORY_ID` | SHORT | LONG |
| `DEVICE_ID` | INTEGER | UINTEGER |

`FROM_TIMESTAMP`의 인자는 나노초입니다. 예를 들어 10,000,000은 10ms입니다.

```sql
CREATE LOG TABLE REQUESTS4720 (
    ID INTEGER, FACTORY_ID SHORT, DEVICE_ID INTEGER, TM DATETIME
);
CREATE LOG TABLE OBSERVATIONS4720 (
    FACTORY_ID LONG, DEVICE_ID UINTEGER, TM DATETIME, SEQ INTEGER, V DOUBLE
);

INSERT INTO REQUESTS4720 VALUES (1, 1, 7, FROM_TIMESTAMP(10000000));
INSERT INTO REQUESTS4720 VALUES (2, 1, 7, FROM_TIMESTAMP(20000000));
INSERT INTO REQUESTS4720 VALUES (3, 3, 7, FROM_TIMESTAMP(10000000));
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(0), 1, 10);
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(20000000), 2, 26);
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(20000000), 3, 30);
INSERT INTO OBSERVATIONS4720 VALUES (2, 7, FROM_TIMESTAMP(10000000), 4, 99);
EXEC TABLE_FLUSH(REQUESTS4720);
EXEC TABLE_FLUSH(OBSERVATIONS4720);
```

공장 1의 장비 7에는 20ms에 측정값이 두 개 있습니다. `TIE LAST BY R.SEQ`는 순번이 가장 큰 3번의 값 30을 선택합니다.

```text
FACTORY_ID  DEVICE_ID     0 ms       10 ms       20 ms
     1          7          10 ─────────?────────── 30 (SEQ 3)
     2          7                      99
```

```sql
SELECT L.ID, R.V
FROM REQUESTS4720 L TIMESTAMP(TM)
INTERPOLATE JOIN OBSERVATIONS4720 R TIMESTAMP(TM)
ON L.FACTORY_ID = R.FACTORY_ID AND L.DEVICE_ID = R.DEVICE_ID
COLUMNS(R.V) MAX GAP 20ms TIE LAST BY R.SEQ
ORDER BY L.ID;
```

| ID | V | 선택 기준 |
|---:|---:|---|
| 1 | 20 | 공장 1의 두 실측 사이를 보간합니다. 10ms에 기록된 99는 공장 2의 값입니다. |
| 2 | 30 | 20ms에 정확히 일치하므로 SEQ 3의 값을 사용합니다. |
| 3 | NULL | 공장 3의 관측이 없어 요청 행만 유지합니다. |

첫 요청에서 양끝의 간격은 `MAX GAP 20ms`와 같아 허용됩니다. 10ms의 값은 `10 + (30 - 10) × 10 / 20 = 20`입니다. 실습이 끝나면 이 예제에서
만든 두 테이블을 삭제합니다.

```sql
DROP TABLE REQUESTS4720;
DROP TABLE OBSERVATIONS4720;
```

### 파생 입력에서 구간 키 만들기 {#derived-integer-key}

[03-derived-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/03-derived-key.sql) ·
[기대 결과](/assets/dbms-9.0/time-series-sql/interpolate-key/expected.json)

두 파생 테이블에서 계산한 정수 컬럼을 `ON L.K = R.K`로 직접 비교할 수 있습니다. 모든 조건이 정수 컬럼의 직접 동등 비교이고 `AND`로 연결되어 있으면 여러 키를
함께 사용해 후보를 좁힐 수 있습니다.

`03-derived-key.sql`은 독립 실습입니다. ZIP을 DB 서버의 빈 `/srv/dfq/interpolate-key`에 풀고
`keys.csv`와 [서버 경로 읽기 권한](/kr/dbms/files/read/operations/#load-access)을 확인합니다.
`KEYS4720`이 없는 실습 DB에서 시작하세요. 스크립트는 데이터 입력, 아래 조회, 테이블 삭제까지 수행합니다.

```sql
SELECT L.SEQ, R.V
FROM (
    SELECT SEQ, TS, CAST(FLOOR(SEQ/30.0) AS INTEGER) AS K
    FROM KEYS4720
) L TIMESTAMP(TS)
INTERPOLATE JOIN (
    SELECT TS, V, SEQ, CAST(FLOOR(SEQ/30.0) AS LONG) AS K
    FROM KEYS4720
) R TIMESTAMP(TS)
ON L.K = R.K
COLUMNS(R.V) MAX GAP 30s TIE LAST BY R.SEQ
ORDER BY L.SEQ;
```

이 파일은 1초마다 `SEQ`가 1씩 증가하므로 `FLOOR(SEQ/30.0)`이 30초 구간을 나타냅니다. 예를 들어 29번의 키는 0이고 30번의 키는 1입니다. 측정 간격이
일정하지 않으면 순번만으로 시간 구간을 정할 수 없습니다.

같은 테이블을 양쪽에서 읽으므로 모든 기준 시각에 일치하는 실측이 있습니다. 3,601행 모두 `V = SEQ`입니다.
[키 분포와 성능](/kr/dbms/operations/tuning/performance-query-tuning/#interpolate-key-cost) ·
[UTC와 시계 오류](/kr/dbms/query/provenance/#interpolate-clock)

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
60초 이벤트는 이후의 실측이 없어 NULL입니다. 간격 한도를 120초로 늘려도 마지막 실측 50초의 값을 연장하지 않습니다.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.json)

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

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.json)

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
상태 코드처럼 보간할 수 없는 컬럼이 필요하면 [ASOF](/kr/dbms/query/joins/asof/)나 [LT](/kr/dbms/query/joins/lt/)로 따로 조회하십시오.

[SQL 다운로드](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.sql) · [전체 결과 JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

이 SQL은 오류 동작을 확인하는 예제입니다. 실제 진단:

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```

## TAG 테이블에서 특정 센서의 값 보간하기 {#tag-interpolation}

[TAG 보간 실습 파일](/assets/dbms-9.0/time-series-sql/tag-interpolate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/01-setup.sql) ·
[02-basic.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/02-basic.sql)

Machbase 9.0 Standard Edition에서 두 시각의 센서 A 값을 구합니다. 예제 1–8과 독립된 실습입니다. 새 실습 DB에서 `01-setup.sql` 또는
아래 준비 SQL을 한 번만 실행합니다. 같은 이름의 테이블이 이미 있으면 다른 이름을 사용하세요.

```sql
CREATE LOG TABLE DOC_GAP_CLOCK (ts DATETIME);
CREATE TAG TABLE DOC_GAP_SENSOR (
    name VARCHAR(32) PRIMARY KEY,
    ts DATETIME BASETIME,
    v DOUBLE SUMMARIZED,
    seq LONG
) TAG_DUPLICATE_CHECK_DURATION=0;

INSERT INTO DOC_GAP_CLOCK VALUES ('2026-12-16 10:00:00');
INSERT INTO DOC_GAP_CLOCK VALUES ('2026-12-16 10:05:00');
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 09:59:59', 10, 1);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:00:01', 14, 2);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:04:59', 20, 3);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:05:01', 26, 4);
EXEC TABLE_FLUSH(DOC_GAP_SENSOR);
```

`DOC_GAP_CLOCK`에는 기준 시각만 있습니다. `'A' AS ka`로 모든 행에 센서 이름을 붙이고 `ON c.ka = s.name`으로 태그 A의 관측을 선택합니다.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

`TIMESTAMP(ts)`는 각 입력에서 비교할 시각을 지정합니다. `COLUMNS(s.v)`는 보간할 값입니다. 같은 시각에 여러 관측이 있으면
`TIE LAST BY s.seq`로 가장 큰 순번을 선택합니다.

| 기준 시각 | 앞뒤 실측 | MAX GAP 2s | MAX GAP 1s |
|---|---|---:|---:|
| 10:00:00 | 10, 14 | 12 | NULL |
| 10:05:00 | 20, 26 | 23 | NULL |

`02-basic.sql`은 두 조건을 차례로 실행합니다. 간격을 1초로 줄여도 두 기준 행은 모두 남습니다.

### 시간 인덱스 탐색 확인하기 {#endpoint-range}

오른쪽 TAG 이름과 같은 타입의 키를 동등 조건으로 연결하고 시간 인덱스에 상한과 하한을 모두 적용할 수 있으면 기준 시각 양쪽을 탐색할 수 있습니다. 왼쪽에서 직접 투영한
문자열 상수도 이 경로를 사용할 수 있습니다. 함수나 계산식으로 키를 만드는 경우에는 실행 계획을 확인하세요.

1. 기준 시각과 정확히 일치하는 값이 있으면 그 실측을 사용합니다.
2. 일치하는 값이 없으면 우선 과거와 미래를 각각 MAX GAP만큼 탐색합니다.
3. 양쪽 관측 사이의 실제 간격을 확인한 뒤 보간 여부를 결정합니다.

한쪽에서 후보를 찾지 못하면 가장 가까운 관측의 중복 여부와 출처를 확인하기 위해 그 방향으로 탐색 범위를 넓힐 수 있습니다. 관측 밀도와 중복에 따라 읽는 행 수가 달라집니다.

[03-explain.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/03-explain.sql)

위 SELECT 앞에 `EXPLAIN FULL`을 붙입니다. `TIME JOIN INDEX ENDPOINT RANGE` 또는
`TIME JOIN INDEX ENDPOINT RANGE REPLAY`가 표시되는지 확인하세요. 이 예제에서 `MAX GAP 2s`로 실행한 결과의 일부입니다.

```text
PROBES=6 RHS_ROWS=4
```

두 기준 시각에서 각각 정확 시각, 과거, 미래를 탐색해 총 6회입니다. 오른쪽 입력에서는 실측 4행을 읽었습니다.
[대용량 TAG 조회의 실행 계획](/kr/dbms/operations/tuning/performance-query-tuning/#tag-interpolate-plan)도
확인하세요.

### 오른쪽 입력의 시간 범위 제한하기 {#prefilter}

먼저 별도 시간 필터 없이 실행 계획을 확인합니다. 직접 필터링할 때는 첫 기준 시각에서 MAX GAP을 뺀 시각부터 마지막 기준 시각에 MAX GAP을 더한 시각까지 양끝을 포함합니다.

| 기준 시각 | 필요한 실측 | `MAX GAP 2s`를 적용한 경계 |
|---|---|---|
| 10:00:00 | 09:59:59 | 09:59:58 |
| 10:05:00 | 10:05:01 | 10:05:02 |

오른쪽 TAG의 기준 시간 열에 직접 적용되는 다음 `BETWEEN` 조건은 이 예제에서 보간 후보를 제한합니다. 두 실측을 모두 남겨 12와 23을 얻습니다.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
WHERE s.ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
ORDER BY c.ts;
```

같은 범위를 오른쪽 입력 서브쿼리에서 먼저 지정할 수도 있습니다.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN (
    SELECT name, ts, v, seq FROM DOC_GAP_SENSOR
    WHERE ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
) s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

이 범위에서는 12와 23이 유지됩니다. 10:00:00부터 10:05:00까지만 남기면 첫 행의 과거 관측과 마지막 행의 미래 관측을 잃어 두 값 모두 NULL이 됩니다.

수동 필터는 원본 후보를 제거합니다. 먼 시각의 중복 관측으로 인한 `TIE` 오류나 [출처 정보](/kr/dbms/query/provenance/#gap-sources)까지 확인할 때는 해당 관측도
남기세요.

| 이 실습의 조건 | 실행 계획 | 10:00:00 | 10:05:00 |
|---|---|---:|---:|
| 자동 탐색 | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| `WHERE s.ts BETWEEN …` | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| 오른쪽 입력 서브쿼리 | `TIME JOIN` | 12 | 23 |

두 필터 모두 09:59:58부터 10:05:02까지를 포함한 결과입니다. 이 시간 조건의 동작을 다른 오른쪽 열이나 다른 JOIN에 일반화하지 마세요. 보간 결과에 조건을
적용하려면 보간 쿼리를 서브쿼리로 감싸고 바깥 SELECT에서 필터링합니다.

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### 가까운 실측과 보간값 비교하기 {#nearest-or-interpolate}

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
NEAREST JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
TOLERANCE 1s TIE LAST BY s.seq
ORDER BY c.ts;
```

| 조건 | 10:00:00 | 10:05:00 |
|---|---:|---:|
| `NEAREST` · `TOLERANCE 1s` | 10 | 20 |
| `INTERPOLATE` · `MAX GAP 1s` | NULL | NULL |
| `INTERPOLATE` · `MAX GAP 2s` | 12 | 23 |

앞뒤 실측까지 거리가 같으면 [NEAREST](/kr/dbms/query/joins/nearest/#example-6)는 과거를 선택합니다. `TIE`는 같은 시각에 실측이 여러 개일 때 적용합니다.

[05-nearest.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/05-nearest.sql) ·
[06-boundaries.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/06-boundaries.sql) ·
[07-tie.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/07-tie.sql)

`06-boundaries.sql`에서 정확히 일치하는 첫 행은 10입니다. 나머지 기준 행은 한쪽 관측 부재, 허용 간격 초과, NULL 키 또는 미등록 태그로 인해 NULL입니다.

`SUMMARIZED` 열에는 NULL을 넣을 수 없습니다. 그래서 이 스크립트는 별도의 LOG 테이블 `DOC_GAP_NULL`을 오른쪽에 연결해 한쪽 실측값이 NULL인 경우도
확인합니다. 이때 보간값은 NULL입니다.

`07-tie.sql`에서는 태그 C의 같은 시각에 순번 7과 8의 값이 각각 10과 12입니다. 미래 값 14와 보간하면 `TIE FIRST BY s.seq`는 12,
`TIE LAST BY s.seq`는 13입니다.

[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql) ·
[09-cleanup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/09-cleanup.sql)

`08-performance.sql`은 별도 데이터를 사용하는 선택 실습입니다. 기본 실습을 마치면 `09-cleanup.sql`에서 삭제할 이름을 확인한 뒤 직접 만든 두 테이블만 정리합니다.
