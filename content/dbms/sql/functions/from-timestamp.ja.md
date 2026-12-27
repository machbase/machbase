---
type: dbms
title: FROM_TIMESTAMP
weight: 244
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: Unix エポックからのナノ秒数を DATETIME に変換します。秒単位の値は先にナノ秒に換算してください。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**この入力の結果型**  `LONG`

**期待される結果**  `1000000000`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

1970-01-01 UTC からの**ナノ秒**を `0`～`9223372036854775807` で指定します。ちょうど `-1` または SQL NULL は DATETIME の NULL、その他の負数や範囲外の値は `ERR-02247` になります。

1970-01-01 00:00:00 UTC からの経過ナノ秒数を datetime 型へ変換します。

TO_TIMESTAMP() は、datetime 型を同じ基準時点からの経過ナノ秒数へ変換します。

基準時点は UTC+09:00 では 1970-01-01 09:00:00 と表示されます。次の例の日付と時刻は UTC+09:00 基準です。

```sql
FROM_TIMESTAMP(nanosecond_time_value)
```

```sql
Mach> SELECT FROM_TIMESTAMP(1562302560007248869);
FROM_TIMESTAMP(1562302560007248869)
--------------------------------------
2019-07-05 13:56:00 007:248:869
```

`SYSDATE` と `NOW` は現在時刻を表す DATETIME 値です。次の例は現在時刻をそのまま変換する場合と、1 ミリ秒（1,000,000 ナノ秒）を引く場合を示します。

```sql
Mach> select sysdate, from_timestamp(sysdate);
sysdate                         from_timestamp(sysdate)
-------------------------------------------------------------------
2019-07-05 14:00:59 722:822:443 2019-07-05 14:00:59 722:822:443
[1] row(s) selected.

Mach> select sysdate, from_timestamp(sysdate-1000000);
sysdate                         from_timestamp(sysdate-1000000)
-------------------------------------------------------------------
2019-07-05 14:01:05 130:939:525 2019-07-05 14:01:05 129:939:525      -- 1 ms (1,000,000 ns) の差がある
[1] row(s) selected.
```
