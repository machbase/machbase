---
type: dbms-v2
title: ISNAN
weight: 250
toc: true
hiddenNav: true
funcgroup: 条件とNULL
description: 計算結果が NaN かどうかを調べます。SQL NULL の判定とは区別します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ISNAN(3.5);
```

**この入力の結果型**  `SHORT`

**期待される結果**  `0`

関連項目 · [ISINF](/ja/dbms-v2/sql/functions/isinf/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`ISNAN` は計算結果が NaN かどうかを、`ISINF` は正または負の無限大かどうかを調べます。それぞれ該当すれば 1、該当しなければ 0、入力が SQL NULL なら NULL を返します。

```sql
ISNAN(number)
ISINF(number)
```

### Python で特殊な値を準備する {#prepare-special-values-in-python}

SQL では `nan` や `inf` をそのまま値として入力できません。[Python DB-API の接続例](/ja/dbms-v2/connect/python/#first-query)の最初のクエリを次のコードに置き換えます。カーソルが開いている間に実行できるよう、`with closing(conn.cursor(...)) as cur:` ブロックの**内側**にインデントして入れます。同名のテーブルがない環境で一度だけ実行してください。

```python
cur.execute("CREATE LOG TABLE V2F_NAN_TEST (i1 DOUBLE, i2 DOUBLE, i3 INTEGER)")
rows = [
    (None, None, None),
    (float("nan"), float("inf"), 0),
    (1.0, 1.0, 1),
]
for row in rows:
    cur.execute("INSERT INTO V2F_NAN_TEST VALUES (?, ?, ?)", row)
```

### 判定結果を比較する {#compare-the-test-results}

2 行目の `i1` は NaN なので `ISNAN(i1)` は 1 です。`i2` は無限大なので `ISNAN(i2)` は 0、`ISINF(i2)` は 1 です。

```sql
Mach> SELECT * FROM V2F_NAN_TEST;
I1                          I2                          I3
------------------------------------------------------------------------
1                           1                           1
nan                         inf                         0
NULL                        NULL                        NULL
[3] row(s) selected.


Mach> SELECT ISNAN(i1), ISNAN(i2), ISNAN(i3), i3 FROM V2F_NAN_TEST ;
ISNAN(i1)   ISNAN(i2)   ISNAN(i3)   i3
-----------------------------------------------------
0           0           0           1
1           0           0           0
NULL        NULL        NULL        NULL
[3] row(s) selected.

Mach> SELECT * FROM V2F_NAN_TEST WHERE ISNAN(i1) = 1;
I1                          I2                          I3
------------------------------------------------------------------------
nan                         inf                         0
[1] row(s) selected.
```

最後に次の 2 列の値を照合してください。順に 0、1 となります。

```sql
SELECT ISNAN(i2), ISINF(i2) FROM V2F_NAN_TEST WHERE i3 = 0;
```

自分が作成した実習用テーブルだけを削除します。

```sql
DROP TABLE V2F_NAN_TEST;
```
