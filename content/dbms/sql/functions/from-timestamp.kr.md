---
type: dbms
title: FROM_TIMESTAMP
weight: 244
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: Unix 기준 나노초를 DATETIME으로 변환합니다. 초 단위 값을 그대로 전달하지 마세요.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT TO_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `1000000000`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

입력은 UTC 1970-01-01부터의 **나노초**입니다. `0`부터 `9223372036854775807`까지 허용합니다. 정확히 `-1` 또는 SQL NULL이면 DATETIME NULL, 그 밖의 음수나 범위 초과는 `ERR-02247`입니다.

UTC 기준 1970-01-01 00:00:00부터 경과한 나노초 값을 datetime 타입으로 변환합니다.

(TO_TIMESTAMP()는 datetime 타입을 같은 기준 시점부터 경과한 나노초 값으로 변환합니다.)

기준 시점은 UTC+09:00에서 1970-01-01 09:00:00으로 표시됩니다.
아래 예제의 날짜와 시각은 UTC+09:00 기준입니다.

```sql
FROM_TIMESTAMP(nanosecond_time_value)
```

```sql
Mach> SELECT FROM_TIMESTAMP(1562302560007248869);
FROM_TIMESTAMP(1562302560007248869)
--------------------------------------
2019-07-05 13:56:00 007:248:869
```

`SYSDATE`와 `NOW`는 현재 시각을 나타내는 DATETIME 값입니다.
아래 예제는 현재 시각을 그대로 변환하는 경우와 1밀리초(1,000,000나노초)를 빼는 경우를 보여줍니다.

```sql
Mach> select sysdate, from_timestamp(sysdate);
sysdate                         from_timestamp(sysdate)
-------------------------------------------------------------------
2019-07-05 14:00:59 722:822:443 2019-07-05 14:00:59 722:822:443
[1] row(s) selected.

Mach> select sysdate, from_timestamp(sysdate-1000000);
sysdate                         from_timestamp(sysdate-1000000)
-------------------------------------------------------------------
2019-07-05 14:01:05 130:939:525 2019-07-05 14:01:05 129:939:525      -- 1 ms (1,000,000 ns) 차이가 발생함
[1] row(s) selected.
```
