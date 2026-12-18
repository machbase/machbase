---
type: dbms-v2
title: TO_NUMBER
weight: 324
toc: true
hiddenNav: true
funcgroup: 変換
description: 文字列で受け取った数値を数値型に変換します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TO_NUMBER('17.5');
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `17.5`

関連項目 · [TO_NUMBER_SAFE](/ja/dbms-v2/sql/functions/to-number-safe/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

指定した文字列を数値（double）へ変換します。文字列を数値へ変換できない場合、TO_NUMBER() はエラーを返して処理を停止します。

TO_NUMBER_SAFE() はエラー時に NULL を返すため、処理を継続できます。

```sql
TO_NUMBER(string_value)
TO_NUMBER_SAFE(string_value)
```

```sql
Mach> CREATE LOG TABLE number_table (id varchar(100));
Created successfully.

Mach> INSERT INTO number_table VALUES('10');
1 row(s) inserted.

Mach> INSERT INTO number_table VALUES('20');
1 row(s) inserted.

Mach> INSERT INTO number_table VALUES('30');
1 row(s) inserted.

Mach> SELECT TO_NUMBER(id) from number_table;
TO_NUMBER(id)
------------------------------
30
20
10
[3] row(s) selected.

Mach> CREATE LOG TABLE safe_table (id varchar(100));
Created successfully.

Mach> INSERT INTO safe_table VALUES('invalidnumber');
1 row(s) inserted.

Mach> SELECT TO_NUMBER(id) from safe_table;
TO_NUMBER(id)
------------------------------
[ERR-02145 : The string cannot be converted to number value.(invalidnumber)]
[0] row(s) selected.

Mach> SELECT TO_NUMBER_SAFE(id) from safe_table;
TO_NUMBER_SAFE(id)
------------------------------
NULL
[1] row(s) selected.
```
