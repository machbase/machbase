---
type: dbms-v2
title: TO_TIMESTAMP
weight: 326
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: DATETIME を Unix エポックからのナノ秒数に変換します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**この入力の結果型**  `LONG`

**期待される結果**  `1000000000`

1 秒は 1,000,000,000 ナノ秒です。秒単位の[UNIX_TIMESTAMP](/ja/dbms-v2/sql/functions/unix-timestamp/)と区別してください。

## 構文と使用条件 {#reference}

{{< v2-cut >}}

datetime 型を 1970-01-01 00:00:00 UTC からの経過ナノ秒数へ変換します。

次の例の日付と時刻は UTC+09:00 基準です。

```sql
TO_TIMESTAMP(datetime_value)
```

```sql
Mach> create table datetime_tbl (c1 datetime);
Created successfully.

Mach> insert into datetime_tbl values ('2010-01-01 10:10:10');
1 row(s) inserted.

Mach> select to_timestamp(c1) from datetime_tbl;
to_timestamp(c1)
-----------------------
1262308210000000000
[1] row(s) selected.
```
