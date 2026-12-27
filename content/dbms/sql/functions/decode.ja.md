---
type: dbms
title: DECODE
weight: 231
toc: true
hiddenNav: true
funcgroup: 条件とNULL
description: 装置の状態コードを作業者が読みやすい表示名に変換します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT DECODE(1, 1, 'RUN', 0, 'STOP', 'UNKNOWN');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `RUN`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

一致する分岐がなく既定値も NULL なら `INSERT` と `UPDATE` でも NULL を保存します。0 が必要なら結果を [NVL](/ja/dbms/sql/functions/nvl/) で囲みます。

列値を search 値と比較し、一致すると対応する return 値を返します。一致する search 値がなければ default 値を、default を省略した場合は NULL を返します。

```sql
DECODE(column, [search, return],.. default)
```

```sql
Mach> CREATE LOG TABLE decode_table (id1 VARCHAR(11));
Created successfully.

Mach> INSERT INTO decode_table VALUES('decodetest1');
1 row(s) inserted.

Mach> INSERT INTO decode_table VALUES('decodetest2');
1 row(s) inserted.

Mach> SELECT id1, DECODE(id1, 'decodetest1', 'result1', 'decodetest2', 'result2', 'DEFAULT') FROM decode_table;
id1          DECODE(id1, 'decodetest1', 'result1', 'decodetest2', 'result2', 'DEFAULT')
---------------------------------------------------------
decodetest2  result2
decodetest1  result1
[2] row(s) selected.

Mach> SELECT id1, DECODE(id1, 'codetest', 2, 99) FROM decode_table;
id1          DECODE(id1, 'codetest', 2, 99)
-----------------------------------------------
decodetest2  99
decodetest1  99
[2] row(s) selected.

Mach> SELECT DECODE(id1, 'decodetest1', 2) FROM decode_table;
DECODE(id1, 'decodetest1', 2)
--------------------------------
NULL
2
[2] row(s) selected.

Mach> SELECT DECODE(id1, 'codetest', 2) FROM decode_table;
DECODE(id1, 'codetest', 2)
-----------------------------
NULL
NULL
[2] row(s) selected.
```
