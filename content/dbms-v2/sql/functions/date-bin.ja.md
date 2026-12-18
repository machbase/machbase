---
type: dbms-v2
title: DATE_BIN
weight: 227
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 基準時刻を指定し、観測時刻が属する時間区間の開始時刻を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT DATE_BIN('hour', 2, TO_DATE('2026-01-01 10:07:23'), TO_DATE('2026-01-01 01:00:00'));
```

**この入力の結果型**  `DATETIME`

**期待される結果**  `2026-01-01 09:00:00`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

指定した基準時刻 `origin` を基点に、DATETIME 値を `time unit` と `time range` の区間（bin）に割り当てます。

```sql
DATE_BIN(field, count, source [, origin])
```

- `origin` を指定すると、その時刻を基点にバケットを計算します。
- `origin` を省略すると、サーバーのローカルタイムゾーンの `1970-01-01 00:00:00` を基点に計算します。
- `count` は 1 以上の整数である必要があります。

`DATE_TRUNC()` や `ROLLUP()` と同じローカルタイムゾーンの境界にそろえるには、`origin` を省略した 3 引数形式を使用します。サーバーのタイムゾーンに関係なく常に同じ境界を使用するには、4 引数形式で `origin` を明示してください。

例えばサーバーのタイムゾーンが `UTC+09:00` の場合、従来は `DATE_BIN(..., 0)` の代わりにタイムゾーン補正済みの `origin` 値を直接指定してローカル時刻の境界にそろえる必要がありました。現在は `DATE_BIN(field, count, source)` だけで同じ結果を得られます。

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

ローカルタイムゾーンの境界でバケットを計算する例は次のとおりです。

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

時間単位別の許容範囲は次のとおりです。

* nanosecond、microsecond、millisecond 単位とその略称は 5.5.6 以降で使用できます。
* week は 7 日と同じです。

|時間単位|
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
