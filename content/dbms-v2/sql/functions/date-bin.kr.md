---
type: dbms-v2
title: DATE_BIN
weight: 227
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 조회 기준점을 지정해 일관된 시간 구간의 시작값을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT DATE_BIN('hour', 2, TO_DATE('2026-01-01 10:07:23'), TO_DATE('2026-01-01 01:00:00'));
```

**이 입력의 결과 타입**  `DATETIME`

**예상 결과**  `2026-01-01 09:00:00`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

지정한 기준 시각(`origin`)을 기준으로 DATETIME 값을 `time unit`과 `time range`로 구간(bin) 처리합니다.

```sql
DATE_BIN(field, count, source [, origin])
```

- `origin`을 지정하면 해당 시각을 기준으로 버킷을 계산합니다.
- `origin`을 생략하면 서버 로컬 타임존의 `1970-01-01 00:00:00`을 기준으로 버킷을 계산합니다.
- `count`는 1 이상의 정수여야 합니다.

`DATE_TRUNC()` 또는 `ROLLUP()`과 같은 로컬 타임존 경계로 버킷을 맞추고 싶으면
`origin`을 생략한 3-인자 형식을 사용하면 됩니다. 반대로 서버 타임존과 무관하게 항상
동일한 경계를 사용해야 하면 4-인자 형식으로 `origin`을 명시해야 합니다.

예를 들어, 서버 타임존이 `UTC+09:00`일 때 과거에는 `DATE_BIN(..., 0)` 대신
타임존 보정이 적용된 `origin` 값을 직접 넣어야 로컬 시간 경계에 맞출 수 있었지만,
이제는 `DATE_BIN(field, count, source)`만으로 같은 효과를 얻을 수 있습니다.

```sql
Mach> CREATE LOG TABLE log (time DATETIME);
Created successfully.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 00:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 01:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 02:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 03:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 04:00:00'));
1 row(s) inserted.

Mach> SELECT TIME, DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00')) FROM log ORDER BY time;
TIME                            DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00'))
---------------------------------------------------------------------------------------------
2000-01-01 00:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 01:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 02:00:00 000:000:000 2000-01-01 02:00:00 000:000:000
2000-01-01 03:00:00 000:000:000 2000-01-01 02:00:00 000:000:000
2000-01-01 04:00:00 000:000:000 2000-01-01 04:00:00 000:000:000
[5] row(s) selected.
```

로컬 타임존 경계를 기준으로 버킷을 계산하는 예는 다음과 같습니다.

```sql
Mach> CREATE LOG TABLE t3521 (ts DATETIME);
Created successfully.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 00:30:00'));
1 row(s) inserted.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 02:59:59'));
1 row(s) inserted.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 03:00:00'));
1 row(s) inserted.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 08:00:00'));
1 row(s) inserted.

Mach> SELECT ts,
             DATE_BIN('hour', 3, ts) AS date_bin_3arg,
             DATE_TRUNC('hour', ts, 3) AS date_trunc_3arg
        FROM t3521
    ORDER BY ts;
ts                              date_bin_3arg                   date_trunc_3arg
----------------------------------------------------------------------------------------------------
2000-01-01 00:30:00 000:000:000 2000-01-01 00:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 02:59:59 000:000:000 2000-01-01 00:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 03:00:00 000:000:000 2000-01-01 03:00:00 000:000:000 2000-01-01 03:00:00 000:000:000
2000-01-01 08:00:00 000:000:000 2000-01-01 06:00:00 000:000:000 2000-01-01 06:00:00 000:000:000
[4] row(s) selected.
```

시간 단위별 허용 범위는 다음과 같습니다.

* nanosecond, microsecond, millisecond 단위 및 약어는 5.5.6부터 사용할 수 있습니다.
* week는 7일과 같습니다.

|시간 단위|
|----:|
|nanosecond (nsec)|
|microsecond (usec)|
|millisecond (msec)|
|second (sec)|
|minute (min)|
|hour|
|day|
|week|
|month|
|year|
