---
type: dbms-v2
title: SERIESNUM
weight: 299
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: SERIES BY の条件を連続して満たす区間を識別します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

空の実習用データベースに `V2F_SECTIONS` テーブルがないことを確認し、順番に実行してください。

```sql
CREATE LOG TABLE V2F_SECTIONS (id INTEGER, v INTEGER);
INSERT INTO V2F_SECTIONS VALUES(1,0);
INSERT INTO V2F_SECTIONS VALUES(2,1);
INSERT INTO V2F_SECTIONS VALUES(3,1);
INSERT INTO V2F_SECTIONS VALUES(4,0);
SELECT SERIESNUM(), id, v FROM V2F_SECTIONS ORDER BY id SERIES BY v > 0;
```

ID 2 と 3 は連続して条件を満たすため、どちらにも区間番号 1 が付きます。

実習が終わったら、自分で作成したテーブルだけを削除します。

```sql
DROP TABLE V2F_SECTIONS;
```

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`SERIES BY` で区別した連続区間のうち、各行が属する区間の番号を返します。同じ区間の行には同じ番号を付けるため、区間内の行番号とは異なります。戻り値の型は BIGINT で、`SERIES BY` 句を使用しない場合は常に 1 を返します。

```sql
SERIESNUM()
```

```sql
Mach> CREATE LOG TABLE V2F_INTERVAL_LOG (C1 INTEGER, C2 INTEGER);
Created successfully.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (0, 1);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (2, 3);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (3, 2);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (4, 1);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (5, 2);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (6, 3);
1 row(s) inserted.

Mach> INSERT INTO V2F_INTERVAL_LOG VALUES (7, 1);
1 row(s) inserted.


Mach> SELECT SERIESNUM(), C1, C2 FROM V2F_INTERVAL_LOG ORDER BY C1 SERIES BY C2 > 1;
SERIESNUM() C1 C2
-------------------------------------------------
1 1 2
1 2 3
1 3 2
2 5 2
2 6 3
[5] row(s) selected.
```

実習後は、8 行の例で自分が作ったテーブルだけを削除します。

```sql
DROP TABLE V2F_INTERVAL_LOG;
```
