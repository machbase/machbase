---
type: dbms-v2
title: YEAR
weight: 333
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 測定日時から年を取り出します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT YEAR(TO_DATE('2026-05-02'));
```

**この入力の結果型**  `SHORT`

**期待される結果**  `2026`

関連項目 · [MONTH](/ja/dbms-v2/sql/functions/month/) · [DAY](/ja/dbms-v2/sql/functions/day/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

入力 datetime 列から年、月、日をそれぞれ抽出して整数で返します。

```sql
YEAR(datetime_col)
MONTH(datetime_col)
DAY(datetime_col)
```

```sql
Mach> CREATE LOG TABLE extract_table(c1 DATETIME, c2 INTEGER);
Created successfully.

Mach> INSERT INTO extract_table VALUES (to_date('2001-01-01 12:30:00 000:000:000'), 1);
1 row(s) inserted.

Mach> SELECT YEAR(c1), MONTH(c1), DAY(c1) FROM extract_table;
year(c1)    month(c1)   day(c1)
----------------------------------------
2001        1           1
```
