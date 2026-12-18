---
type: dbms-v2
title: UPPER
weight: 330
toc: true
hiddenNav: true
funcgroup: 文字列
description: 英字のコードを大文字に統一します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT UPPER('lineA');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `LINEA`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

英字文字列を大文字へ変換します。

```sql
UPPER(string_value)
```

```sql
Mach> CREATE LOG TABLE upper_table(id INTEGER,name VARCHAR(10));
Created successfully.

Mach> INSERT INTO upper_table VALUES(1, '');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(2, 'James');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(3, 'sarah');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(4, 'THOMAS');
1 row(s) inserted.

Mach> SELECT id, UPPER(name) FROM upper_table;
id          UPPER(name)
----------------------------
4           THOMAS
3           SARAH
2           JAMES
1           NULL
[4] row(s) selected.
```
