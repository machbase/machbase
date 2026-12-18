---
type: dbms-v2
title: FROM_UNIXTIME
weight: 245
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 秒単位の Unix 時刻を DATETIME に変換します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_TIMESTAMP(FROM_UNIXTIME(1));
```

**この入力の結果型**  `LONG`

**期待される結果**  `1000000000`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

整数で入力した 32 ビット UNIXTIME 値を datetime 型へ変換します。UNIX_TIMESTAMP は datetime データを 32 ビット UNIXTIME 整数へ変換します。

次の例の日付と時刻は UTC+09:00 基準です。

```sql
FROM_UNIXTIME(unix_timestamp_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671);
FROM_UNIXTIME(315540671)
----------------------------------
1980-01-01 11:11:11 000:000:000

Mach> SELECT FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'));
FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'))
------------------------------------------
2001-01-01 00:00:00 000:000:000
```
