---
type: dbms
title: LEAST
weight: 260
toc: true
hiddenNav: true
funcgroup: 条件とNULL
description: 同じ行の複数の値から最小値を求めます。複数行を比較するときは MIN を使います。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LEAST(3, 9, 4);
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `3`

関連項目 · [GREATEST](/ja/dbms/sql/functions/greatest/)

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

SELECT で型を決められない `LEAST(NULL, NULL)` などはエラーになる場合があります。`LEAST(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER))` のように型を指定すると NULL になります。

引数の順序を変えても共通の数値型は同じです。引数に NULL があれば結果は NULL です。

| 入力の組み合わせ | 結果 |
|---|---|
| SHORT / INTEGER / USHORT / UINTEGER + FLOAT / DOUBLE | DOUBLE |
| LONG / ULONG + FLOAT / DOUBLE | DECIMAL |
| DECIMAL + 数値 | DECIMAL |
| 符号あり整数 + 符号なし整数 | 両方を表せる整数型、なければ DECIMAL |

`9007199254740993` のような LONG の末尾まで保持します。DECIMAL への変換で値が変わるとエラーになります。[CASE の規則](/ja/dbms/sql/syntax/select-syntax/#case-number)と比較してください。

複数の列/値を入力すると、LEAST は最小値、GREATEST は最大値を返します。

入力値が 1 つ、またはない場合はエラーです。入力値が NULL なら NULL を返すため、入力が列の場合は事前に関数で変換してください。比較できない列（BLOB、TEXT など）が含まれる場合や、比較のための型変換ができない場合はエラーです。

```sql
LEAST(value_list, value_list,...)
GREATEST(value_list, value_list,...)
```

```sql
Mach> CREATE LOG TABLE lgtest_table(c1 INTEGER, c2 LONG, c3 VARCHAR(10), c4 VARCHAR(5));
Created successfully.

Mach> INSERT INTO lgtest_table VALUES (1, 2, 'abstract', 'ace');
1 row(s) inserted.

Mach> INSERT INTO lgtest_table VALUES (null, 100, null, 'bag');
1 row(s) inserted.

Mach> SELECT LEAST (c1, c2) FROM lgtest_table;
LEAST (c1, c2)
-----------------------
NULL
1
[2] row(s) selected.

Mach> SELECT LEAST (c1, c2, -1) FROM lgtest_table;
LEAST (c1, c2, -1)
-----------------------
NULL
-1
[2] row(s) selected.

Mach> SELECT GREATEST(c3, c4) FROM lgtest_table;
GREATEST(c3, c4)
--------------------
NULL
ace
[2] row(s) selected.

Mach> SELECT LEAST(c3, c4) FROM lgtest_table;
LEAST(c3, c4)
-----------------
NULL
abstract
[2] row(s) selected.

Mach> SELECT LEAST(NVL(c3, 'aa'), c4) FROM lgtest_table;
LEAST(NVL(c3, 'aa'), c4)
----------------------------
aa
abstract
[2] row(s) selected.
```
