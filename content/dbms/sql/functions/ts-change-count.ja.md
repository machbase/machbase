---
type: dbms
title: TS_CHANGE_COUNT
weight: 328
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 最初の値を 1 区間と数え、同じ値が続く間は新しい区間として数えません。
---

**Machbase 9.0 Standard での実行例**

モーターの停止を 0、運転を 1 として記録します。0、1、1、0 は状態が 2 回変化し、3 つの区間に分かれます。

空の実習用データベースに `V2F_STATE` テーブルがないことを確認し、順番に実行してください。

```sql
CREATE LOG TABLE V2F_STATE (id INTEGER, v INTEGER);
INSERT INTO V2F_STATE VALUES(1,0);
INSERT INTO V2F_STATE VALUES(2,1);
INSERT INTO V2F_STATE VALUES(3,1);
INSERT INTO V2F_STATE VALUES(4,0);
SELECT TS_CHANGE_COUNT(v) FROM V2F_STATE;
```

結果は 3 です。同じ値が続く行をまとめると 0、1、0 の 3 区間になります。

入力テーブルを直接読み取る必要があります。JOIN やインラインビューを使うと順序を保証できずエラーになります。

実習が終わったら、自分で作成したテーブルだけを削除します。

```sql
DROP TABLE V2F_STATE;
```

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

先頭の NULL も 1 区間です。連続する NULL は同じ区間で、NULL と値が切り替わるたびに新しい区間になります。

| 観測順 | 結果 |
|---|---:|
| 1, 1, 2, 2 | 2 |
| NULL, NULL, NULL | 1 |
| NULL, 1, 1, NULL | 3 |
| 入力行なし | NULL |

同じ値が続く区間を数えます。最初の値も最初の区間の始まりとして数えます。

入力データの時刻順を保証できないため、1) JOIN、2) インラインビューとは併用できません。VARCHAR 型はサポートしません。

* **Cluster Edition では使用できません。**

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> CREATE LOG TABLE ipcount_table (id INTEGER, ip IPV4);
Created successfully.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.4');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.4');
1 row(s) inserted.

Mach> SELECT id, TS_CHANGE_COUNT(ip) from ipcount_table GROUP BY id;
id          TS_CHANGE_COUNT(ip)
------------------------------------
2           2
1           4
[2] row(s) selected.
```
