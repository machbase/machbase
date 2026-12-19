---
type: dbms
title: 날짜·시각 함수 선택
weight: 50
toc: true
description: 문자열 해석, Unix 시각 변환, 구간 경계 계산과 화면 표시를 분리합니다.
aliases:
  - /dbms/reference/sql/functions/datetime/
  - /dbms-9.0/reference/sql/functions/datetime/
---

| 입력과 목적 | 선택 |
|---|---|
| 문자열을 DATETIME으로 읽기 | [TO_DATE](/kr/dbms/sql/functions/to-date/) |
| Unix 나노초를 DATETIME으로 | [FROM_TIMESTAMP](/kr/dbms/sql/functions/from-timestamp/) |
| Unix 초를 DATETIME으로 | [FROM_UNIXTIME](/kr/dbms/sql/functions/from-unixtime/) |
| 기준점을 지정한 구간 | [DATE_BIN](/kr/dbms/sql/functions/date-bin/) |
| 화면에 표시할 문자열 | [TO_CHAR](/kr/dbms/sql/functions/to-char/) |

{{< dbms_since >}}

Machbase의 `DATETIME` 타입은 1970-01-01 00:00:00 UTC 이후 경과한 나노초 값을 내부적으로 저장합니다. 날짜/시간 함수는 이 값을 인간이 읽을 수 있는 형식으로 변환하거나 산술 연산을 수행합니다.

[날짜와 시간 구간 표본 준비](/assets/dbms/functions/clocks.sql) · [실습 범위와 정리](/kr/dbms/sql/functions/sample-data/#clocks)

`V2F_UNIX_TABLE`은 빈 상태로 준비됩니다. INSERT는 한 번만 실행합니다. 아래 출력은 UTC+09:00 기준입니다.

## 빠른 참조

| 함수 | 문법 | 설명 |
|------|------|------|
| SYSDATE / NOW | `SYSDATE`, `NOW` | 현재 시스템 시간 반환 |
| [CURRENT_TIMESTAMP, LOCALTIME, UTC_DATE](#clocks) | `CURRENT_TIMESTAMP`, `LOCALTIME(3)`, `UTC_DATE()` | {{< dbms_since "v9.0.0" >}} 기준 시각과 지역 선택 |
| [AT TIME ZONE](/kr/dbms/query/time-zones/) | `expr AT TIME ZONE 'UTC'` | {{< dbms_since "v9.0.0" >}} 지역 시각 변환 |
| TO_DATE | `TO_DATE(str [, fmt])` | 문자열을 DATETIME으로 변환 |
| TO_DATE_SAFE | `TO_DATE_SAFE(str [, fmt])` | 변환 실패 시 NULL 반환 |
| TO_CHAR | `TO_CHAR(col [, fmt])` | DATETIME을 문자열로 변환 |
| ADD_TIME | `ADD_TIME(col, diff)` | 날짜/시간 증감 |
| DATE_TRUNC | `DATE_TRUNC(unit, col [, count])` | 지정 단위로 시간 절사 |
| DATE_BIN | `DATE_BIN(unit, count, col [, origin])` | 지정 기준으로 시간 버킷 처리 |
| DAYOFWEEK | `DAYOFWEEK(col)` | 요일 번호 반환 (0=일요일) |
| YEAR / MONTH / DAY | `YEAR(col)`, `MONTH(col)`, `DAY(col)` | 연, 월, 일 추출 |
| FROM_UNIXTIME | `FROM_UNIXTIME(unix_ts)` | Unix 타임스탬프(32비트)를 DATETIME으로 변환 |
| UNIX_TIMESTAMP | `UNIX_TIMESTAMP(col)` | DATETIME을 Unix 타임스탬프(32비트)로 변환 |
| FROM_TIMESTAMP | `FROM_TIMESTAMP(ns)` | 나노초 정수를 DATETIME으로 변환 |
| TO_TIMESTAMP | `TO_TIMESTAMP(col)` | DATETIME을 나노초 정수로 변환 |

---

## SYSDATE / NOW

현재 시스템 시간을 반환하는 의사 컬럼입니다. `SYSDATE`와 `NOW`는 동일한 값을 반환합니다.

```sql
SYSDATE
NOW
```

```sql
Mach> SELECT SYSDATE, NOW;
SYSDATE                         NOW
-------------------------------------------------------------------
2017-01-16 14:14:53 310:973:000 2017-01-16 14:14:53 310:973:000
```

---

## TO_DATE

지정한 포맷 문자열에 따라 문자열을 `DATETIME` 타입으로 변환합니다. 포맷을 생략하면 기본값 `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`을 사용합니다.

```sql
TO_DATE(date_string [, format_string])
```

```sql
Mach> SELECT TO_DATE('2014-12-30 11:22:33 444:555:666');
2014-12-30 11:22:33 444:555:666

Mach> SELECT TO_DATE('1999-12-31 13:12:32', 'YYYY-MM-DD HH24:MI:SS');
1999-12-31 13:12:32 000:000:000

Mach> SELECT TO_DATE('1999', 'YYYY');
1999-01-01 00:00:00 000:000:000
```

변환 실패 시 오류 없이 NULL을 반환하는 `TO_DATE_SAFE()`도 제공합니다.

```sql
Mach> SELECT TO_DATE_SAFE('2016-12-32', 'YYYY-MM-DD');
NULL
```

---

## TO_CHAR (DATETIME)

`DATETIME` 컬럼 값을 임의의 문자열로 변환합니다. 포맷을 생략하면 기본값 `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`을 사용합니다.

```sql
TO_CHAR(datetime_col [, format_string])
```

### 포맷 문자열

| 포맷 표현식 | 설명 |
|------------|------|
| `YYYY` | 연도 4자리 |
| `YY` | 연도 2자리 |
| `MM` | 월 2자리 (`01~12`) |
| `MON` | 월 3자리 영문 약어 (JAN, FEB, ...) |
| `DD` | 일 2자리 |
| `DAY` | 요일 3자리 영문 약어 (SUN, MON, ...) |
| `IW` | ISO 8601 주차 (`1~53`, 월요일 기준) |
| `WW` | 연간 주차 (`1~53`, 요일 무관) |
| `W` | 월간 주차 (`1~5`, 요일 무관) |
| `HH` | 시간 2자리 |
| `HH12` | 시간 12시간제 (`1~12`) |
| `HH24` | 시간 24시간제 (`0~23`) |
| `HH2`, `HH3`, `HH6` | 지정 단위로 시간 절사 |
| `MI` | 분 2자리 |
| `MI2`, `MI5`, `MI10`, `MI20`, `MI30` | 지정 단위로 분 절사 |
| `SS` | 초 2자리 |
| `SS2`, `SS5`, `SS10`, `SS20`, `SS30` | 지정 단위로 초 절사 |
| `AM` | AM/PM |
| `mmm` | 밀리초 3자리 (`0~999`) |
| `uuu` | 마이크로초 3자리 (`0~999`) |
| `nnn` | 나노초 3자리 (`0~999`) |

```sql
Mach> SELECT TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS') FROM V2F_DATETIME_TABLE;
2014-12-30 11:22:33
2013-11-11 01:02:03

Mach> SELECT TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS mmm.uuu.nnn') FROM V2F_DATETIME_TABLE;
2014-12-30 11:22:33 444.555.666
2013-11-11 01:02:03 000.000.000
```

---

## ADD_TIME

`DATETIME` 컬럼에 년/월/일/시/분/초 단위의 증감 연산을 수행합니다. 밀리초, 마이크로초, 나노초 단위는 지원하지 않습니다.

```sql
ADD_TIME(column, time_diff_format)
```

`time_diff_format` 형식: `"Year/Month/Day Hour:Minute:Second"` (각 항목은 양수 또는 음수)

```sql
-- 1년 후
Mach> SELECT ADD_TIME(dt, '1/0/0 0:0:0') FROM V2F_TIME_BINS;

-- 1시간 1분 1초 후
Mach> SELECT ADD_TIME(dt, '0/0/0 1:1:1') FROM V2F_TIME_BINS;

-- 1년 1개월 1일 전
Mach> SELECT ADD_TIME(dt, '-1/-1/-1 0:0:0') FROM V2F_TIME_BINS;
```

---

## DATE_TRUNC

주어진 `DATETIME` 값을 지정 시간 단위로 절사하여 반환합니다. `count`를 지정하면 해당 배수 단위로 절사합니다.

```sql
DATE_TRUNC(field, date_val [, count])
```

### 지원 시간 단위 및 최대 범위

| 시간 단위 | 최대 범위 |
|-----------|----------|
| `nanosecond` (`nsec`) | 1,000,000,000 (1초) |
| `microsecond` (`usec`) | 60,000,000 (60초) |
| `millisecond` (`msec`) | 60,000 (60초) |
| `second` (`sec`) | 86,400 (1일) |
| `minute` (`min`) | 1,440 (1일) |
| `hour` | 24 (1일) |
| `day` | 1 |
| `week` | 1 (일요일 시작) |
| `month` | 1 |
| `year` | 1 |

```sql
-- 초 단위 절사
Mach> SELECT COUNT(*), DATE_TRUNC('second', i2) tm FROM V2F_TIME_BINS GROUP BY tm ORDER BY 2;

-- 2초 단위 절사
Mach> SELECT COUNT(*), DATE_TRUNC('second', i2, 2) tm FROM V2F_TIME_BINS GROUP BY tm ORDER BY 2;

-- 2분 단위 절사 (DATE_TRUNC('second', time, 120)과 동일)
Mach> SELECT COUNT(*), DATE_TRUNC('minute', ts, 2) tm FROM V2F_TIME_BINS GROUP BY tm;
```

---

## DATE_BIN

지정한 기준 시각(`origin`)을 기준으로 `DATETIME` 값을 시간 단위와 범위로 버킷 처리합니다. `origin`을 생략하면 로컬 타임존 기준 `1970-01-01 00:00:00`을 사용합니다.

```sql
DATE_BIN(field, count, source [, origin])
```

```sql
-- 2시간 버킷 (특정 origin 기준)
SELECT DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00')) FROM V2F_TIME_BINS ORDER BY time;

-- 3시간 버킷 (로컬 타임존 경계 기준)
SELECT DATE_BIN('hour', 3, ts) FROM V2F_TIME_BINS ORDER BY ts;
```

---

## DAYOFWEEK

`DATETIME` 값의 요일을 정수로 반환합니다.

```sql
DAYOFWEEK(date_val)
```

| 반환값 | 요일 |
|--------|------|
| 0 | 일요일 |
| 1 | 월요일 |
| 2 | 화요일 |
| 3 | 수요일 |
| 4 | 목요일 |
| 5 | 금요일 |
| 6 | 토요일 |

```sql
SELECT DAYOFWEEK(dt) FROM V2F_TIME_BINS;
```

---

## YEAR / MONTH / DAY

입력 `DATETIME` 값에서 연, 월, 일을 추출해 정수로 반환합니다.

```sql
YEAR(datetime_col)
MONTH(datetime_col)
DAY(datetime_col)
```

```sql
Mach> SELECT YEAR(c1), MONTH(c1), DAY(c1) FROM V2F_EXTRACT_TABLE;
year(c1)    month(c1)   day(c1)
---------------------------------
2001        1           1
```

---

## FROM_UNIXTIME / UNIX_TIMESTAMP

`FROM_UNIXTIME`은 32비트 Unix 타임스탬프 정수를 `DATETIME`으로 변환합니다. `UNIX_TIMESTAMP`는 반대로 `DATETIME`을 32비트 Unix 타임스탬프로 변환합니다.

```sql
FROM_UNIXTIME(unix_timestamp_value)
UNIX_TIMESTAMP(datetime_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671);
1980-01-01 11:11:11 000:000:000

Mach> INSERT INTO V2F_UNIX_TABLE VALUES (UNIX_TIMESTAMP('2001-01-01'));
Mach> SELECT * FROM V2F_UNIX_TABLE;
C1
-----------
978274800
```

---

## FROM_TIMESTAMP / TO_TIMESTAMP

`FROM_TIMESTAMP`는 UTC 기준 1970-01-01 00:00:00부터 경과한 나노초 정수를 `DATETIME`으로 변환합니다.
`TO_TIMESTAMP`는 반대로 `DATETIME`을 같은 기준 시점부터 경과한 나노초 정수로 변환합니다.

기준 시점은 UTC+09:00에서 1970-01-01 09:00:00으로 표시됩니다.
아래 예제의 날짜와 시각은 UTC+09:00 기준입니다.

```sql
FROM_TIMESTAMP(nanosecond_time_value)
TO_TIMESTAMP(datetime_value)
```

```sql
Mach> SELECT FROM_TIMESTAMP(1562302560007248869);
2019-07-05 13:56:00 007:248:869

Mach> SELECT TO_TIMESTAMP(c1) FROM V2F_DATETIME_TBL;
to_timestamp(c1)
-----------------------
1262308210000000000
```

나노초 단위 산술 연산 예시:

```sql
-- 현재 시각에서 1ms (1,000,000 ns) 전
SELECT FROM_TIMESTAMP(SYSDATE - 1000000);
```

## 현재 시각 선택 {#clocks}

아래는 시간대를 바꾸어 보는 실습입니다. 별도 연결을 사용하세요. `UTC`로 설정한 뒤
UTC+09:00 기준의 예제와 대조하려면 새로 연결하거나 세션 시간대를 `Asia/Seoul`로 되돌립니다.

{{< dbms_since "v9.0.0" >}}

명시적 트랜잭션에서는 BEGIN 시각이 기준입니다. 그 밖에는 문장 시작 시각을 사용합니다. 현재 문장이나 함수 호출마다 시각이 필요하면 아래 표에서 기준을 선택하세요.

| 함수 | 타입 | 기준 |
|---|---|---|
| `CURRENT_TIMESTAMP`, `TRANSACTION_TIMESTAMP()`, `NOW()` | DATETIME | 기준 순간 |
| `STATEMENT_TIMESTAMP()` | DATETIME | 문장 시작 |
| `CLOCK_TIMESTAMP()` | DATETIME | 호출 시점 |
| `CURRENT_DATE`, `LOCALTIME`, `LOCALTIMESTAMP` | DATE, TIME, TIMESTAMP WITHOUT TIME ZONE | 세션 지역 |
| `UTC_DATE()`, `UTC_TIME()`, `UTC_TIMESTAMP()` | DATE, TIME, TIMESTAMP WITHOUT TIME ZONE | UTC |

```sql
SELECT CURRENT_TIMESTAMP, TRANSACTION_TIMESTAMP(), NOW(),
       STATEMENT_TIMESTAMP(), CLOCK_TIMESTAMP();
SELECT UTC_DATE(), UTC_TIME(3), UTC_TIMESTAMP(6), LOCALTIMESTAMP;
```

괄호 없는 기존 `NOW`와 `SYSDATE`는 한 실행에서 처음 읽은 시각을 재사용합니다. `CURRENT_TIMESTAMP(p)`, `LOCALTIME(p)`,
`LOCALTIMESTAMP(p)`, `UTC_TIME(p)`, `UTC_TIMESTAMP(p)`의 p는 0–9이며 기본값은 9입니다. 소수 초를 반올림합니다.

### 기준 시각의 수명

```sql
SELECT NOW = SYSDATE AS legacy_same;
SELECT NOW() = CURRENT_TIMESTAMP AS same_instant;
SELECT CURRENT_TIMESTAMP = TRANSACTION_TIMESTAMP() AS same_tx;
SELECT CURRENT_DATE = CAST(CURRENT_TIMESTAMP AS DATE) AS same_day;
SELECT LOCALTIME = CAST(CURRENT_TIMESTAMP AS TIME) AS same_time;
SELECT CURRENT_TIMESTAMP(0), CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(9);
SELECT LOCALTIME(0), LOCALTIME(6), LOCALTIME;
BEGIN;
SELECT CURRENT_TIMESTAMP AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
SELECT NOW() AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
COMMIT;
SELECT CURRENT_TIMESTAMP AS next_start;
```

앞의 다섯 비교는 참입니다. BEGIN 안의 두 tx_start는 같고 stmt_start는 문장마다 결정됩니다. SAVEPOINT로 되돌려도 BEGIN 시각은 유지됩니다. 준비
시점에는 고정되지 않으며 같은 커서의 FETCH는 새 실행이 아닙니다.

정밀도는 원래 값에서 바로 반올림합니다. LOCALTIME은 자정에서 순환하고 CURRENT_DATE는 반올림 전 날짜를 사용합니다. 자정 근처에는 초 단위로 반올림한 시점의
날짜와 다를 수 있습니다. 밀리초 단위는 `CURRENT_TIMESTAMP(3)`을 씁니다. CLOCK_TIMESTAMP()는 시스템 시계 해상도 안에서 같은 값이 나올 수
있습니다.

```sql
ALTER SESSION SET TIMEZONE = 'Asia/Seoul';
SELECT CURRENT_DATE, UTC_DATE(), LOCALTIME, UTC_TIME(3);
SELECT CURRENT_TIMESTAMP, LOCALTIMESTAMP, UTC_TIMESTAMP();
SELECT (UTC_TIMESTAMP() AT TIME ZONE 'UTC') = CURRENT_TIMESTAMP AS same_instant;
```

마지막 비교는 참입니다. UTC_TIMESTAMP()를 UTC 지역의 시각으로 해석하면 같은 기준 순간이 됩니다.

## ISO 8601 및 RFC 3339 입력 {#iso90}

{{< dbms_version_status "changed" "v9.0.0" >}}

날짜와 시각은 공백 또는 `T`로 구분합니다. `Z`는 UTC, `+09:00`은 UTC보다 9시간 앞선 지역을 뜻합니다. 시차를 생략하면 세션 시간대를 사용합니다. 소수 초는
1–9자리입니다.

```sql
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1Z')) -
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00Z')) AS elapsed_ns;
```

결과는 100,000,000나노초입니다. 기존 입력의 `.1`이 1밀리초라면 `YYYY-MM-DD HH24:MI:SS.mmm`을 명시하세요. ISO 서식 끝의 Z를 문자로 붙였던
현지 시각은 입력과 서식에서 Z를 제거하세요. [이전
안내](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

### 소수 초 표시

`mmm`, `uuu`, `nnn`은 차례로 밀리초, 마이크로초, 나노초 부분을 표시합니다. UTC로 설정한 실습 연결에서 확인합니다.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(TO_DATE('2024-05-06T16:30:00.123456789Z'),
               'YYYY-MM-DD HH24:MI:SS.mmmuuunnn') AS utc_text,
       TO_CHAR(TIME '12:34:56.123456789', 'HH24:MI:SS.mmmuuu') AS clock_text;
```

| utc_text | clock_text |
|---|---|
| 2024-05-06 16:30:00.123456789 | 12:34:56.123456 |

## AT TIME ZONE {#at-zone}

{{< dbms_since "v9.0.0" >}}

`expression AT TIME ZONE zone`

| expression | 결과 |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |
| NULL | NULL |

지역 이름 또는 고정 시차를 지정합니다. 잘못된 지역은 오류이며 현재 설정은 유지됩니다. 아래 TO_CHAR의 세 번째 인자도 다른 지역을 표시할 때 유용합니다. 결과는
`2024-05-07 01:30:00.123.456.789`입니다.

```sql
SELECT TO_CHAR(TO_DATE('2024-05-06T16:30:00.123456789Z'),
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn', 'Asia/Seoul') AS label;
```

## 입력 서식 선택 {#format90}

{{< dbms_since "v9.0.0" >}}

자동 인식은 날짜와 시각 사이에 T, t 또는 공백 한 칸을 받습니다. 시각 바로 뒤에는 Z, z, ±HH:MM, ±HHMM 또는 ±HH를 쓸 수 있습니다. 시차의 시간은
00–23, 분은 00–59입니다.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00Z')) AS UTC_NS,
       TO_TIMESTAMP(TO_DATE('2024-05-06T16:00:00+09:00')) AS SEOUL_NS;
SELECT TO_CHAR(TO_DATE('2024-05-06T07:00:00.123456Z'),
               'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn') AS T;
SELECT TO_CHAR(
    TO_DATE('06/05/2024 16:07:08', 'DD/MM/YYYY HH24:MI:SS'),
    'YYYY-MM-DD HH24:MI:SS'
) AS formatted_time;
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456Z')) AS auto_ns,
       TO_TIMESTAMP(TO_DATE('2024-05-06 07:00:00 123:456:000 +00:00',
                            'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn TZH:TZM')) AS format_ns;
```

두 나노초 비교에서 각각 `1714978800000000000`과 `1714978800123456000`이 양쪽에 표시됩니다. MM은 월이고 MI는 분입니다. YY의 00–69는
2000–2069년, 70–99는 1970–1999년입니다.

```sql
SELECT TO_DATE('2024-05-06 16:00:00 +09:00', 'YYYY-MM-DD HH24:MI:SS TZH:TZM');
SELECT TO_DATE('2024-05-06 16:00:00 +0900',  'YYYY-MM-DD HH24:MI:SS TZHTZM');
SELECT TO_DATE('2024-05-06 16:00:00 +09',    'YYYY-MM-DD HH24:MI:SS TZH');
SELECT TO_DATE('2024-05-06T07:00:00Z',       'YYYY-MM-DDTHH24:MI:SSZ');
```

각 시차 표기는 같은 UTC 07시입니다. 소수 초는 오른쪽을 0으로 채워 나노초로 바꿉니다. 아래 결과의 마지막 9자리는 100000000, 120000000, …,
123456789입니다.

```sql
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1Z')) AS ns1,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12Z')) AS ns2,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123Z')) AS ns3,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1234Z')) AS ns4,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12345Z')) AS ns5,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456Z')) AS ns6,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1234567Z')) AS ns7,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12345678Z')) AS ns8,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456789Z')) AS ns9;
```

잘못된 날짜, 24시, 윤초, 소수 초 10자리 이상, +24:00, +09:60, 접미사 중복은 거절됩니다. 변환은 300, INSERT는 2233 오류가 날 수 있습니다. 아래
결과는 NULL입니다. SAMPLE BY의 ISO 경계에는 대문자 T와 Z 또는 ±HH:MM을 사용합니다.

```sql
SELECT TO_DATE_SAFE('2024-02-30T07:00:00Z');
```

시간대 기호는 서식 끝에 한 번만 씁니다. TZH는 부호와 두 자리 시, TZM은 분이며 단독으로 사용할 수 없습니다. 입력의 공백을 서식에도 넣으세요. 자릿수가 달라지는 소수
초는 자동 인식을 사용합니다.
