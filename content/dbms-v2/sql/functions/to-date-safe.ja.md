---
type: dbms-v2
title: TO_DATE_SAFE
weight: 317
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 日付の表記が混在している場合に、変換できない入力を見つけます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_DATE_SAFE('not-a-date');
```

**この入力の結果型**  `DATETIME`

**期待される結果**  `NULL`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

TO_DATE() と同様ですが、変換に失敗するとエラーを出さず NULL を返します。

```sql
TO_DATE_SAFE(date_string [, format_string])
```

```sql
Mach> CREATE LOG TABLE date_table (ts DATETIME);
Created successfully.

Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-01-01', 'YYYY-MM-DD'));
1 row(s) inserted.
Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-01-02', 'YYYY'));
1 row(s) inserted.
Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-12-32', 'YYYY-MM-DD'));
1 row(s) inserted.

Mach> SELECT ts FROM date_table;
ts
----------------------------------
NULL
NULL
2016-01-01 00:00:00 000:000:000
[3] row(s) selected.
```
