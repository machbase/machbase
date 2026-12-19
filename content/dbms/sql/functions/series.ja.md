---
type: dbms
title: 行番号と連続区間の番号
weight: 20
toc: true
description: 行を識別する連番と、条件を続けて満たす複数の行に共通の区間番号を比べます。
aliases:
  - /dbms/reference/sql/functions/series/
  - /dbms-9.0/reference/sql/functions/series/
---

センサー値がしきい値を超えた行数と、超えた状態が続いた区間の数は異なる場合があります。[SERIESNUM](/ja/dbms/sql/functions/seriesnum/)で連続する 2 行に同じ番号が付く例を確認してください。

{{< dbms_since >}}

このページでは、結果行に番号を付ける `ROWNUM()` と連続区間を区別する `SERIESNUM()` を説明します。
`SERIES BY` は、ソート済みデータ内で条件を連続して満たす区間の分析に使用します。
`LAG()` や `LEAD()` など `OVER` 句を使用する関数は、
[ウィンドウ関数構文](/ja/dbms/sql/syntax/window-function-over-syntax/)を参照してください。

移動・累積集計は[OVER と ROWS の全構文](/ja/dbms/sql/syntax/window-function-over-syntax/#rows-bnf)、元行の選択は[LTTB、MINMAX、M4、UNIFORM、CADENCE、SDT](/ja/dbms/sql/functions/subsample/)を参照してください。

## クイックリファレンス {#quick-reference}

| 関数 | 構文 | 説明 |
|------|------|------|
| ROWNUM | `ROWNUM()` | SELECT 結果の行番号を付与 |
| SERIESNUM | `SERIESNUM()` | 行が属する連続区間の番号（同じ区間の行は同じ番号） |

---

## ROWNUM {#rownum}

`SELECT` の結果行に連番を付けます。サブクエリやインラインビュー内でも使用できます。インラインビューの選択リストで使用する場合は、外部から参照できるように別名を指定してください。

```sql
ROWNUM()
```

### 4 行のサンプルを準備する {#prepare-four-sample-rows}

行番号が変わる理由を確認するため、入力順と名前順が異なる LOG テーブルを作成します。

```sql
CREATE LOG TABLE V2F_ROWS (c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
INSERT INTO V2F_ROWS VALUES (1, 1.0, NULL);
INSERT INTO V2F_ROWS VALUES (2, 2.0, 'John');
INSERT INTO V2F_ROWS VALUES (3, 3.3, 'Sarah');
INSERT INTO V2F_ROWS VALUES (4, 4.3, 'Micheal');
```

### 使用できる句 {#allowed-clauses}

| 使用可能 | 使用不可 |
|-----------|----------|
| SELECT Target List, GROUP BY, ORDER BY | WHERE, HAVING |

`WHERE` / `HAVING` で行番号を使って絞り込むには、インラインビューで `ROWNUM()` を計算し、外側のクエリから参照します。

```sql
-- 先頭2行のみ選択
Mach> SELECT INNER_RANK, c3 AS NAME
        FROM (SELECT ROWNUM() AS INNER_RANK, * FROM V2F_ROWS)
       WHERE INNER_RANK < 3;
INNER_RANK           NAME
--------------------------
1                    Micheal
2                    Sarah
```

### ORDER BY との併用 {#using-order-by}

`ORDER BY` を含むクエリをインラインビューにし、外側の `SELECT` で `ROWNUM()` を呼び出すと、ソート順に番号が付きます。

```sql
Mach> SELECT ROWNUM(), c2 AS SORT, c3 AS NAME
        FROM (SELECT * FROM V2F_ROWS ORDER BY c3);
ROWNUM()    SORT    NAME
--------------------------
1           1       NULL
2           2       John
3           4.3     Micheal
4           3.3     Sarah
```

---

## SERIESNUM {#seriesnum}

`SERIES BY` 句でグループ化された系列で、各レコードが属する系列の番号を返します。`SERIES BY` 句を使用しない場合は常に 1 を返します。戻り値の型は `BIGINT` です。

```sql
SERIESNUM()
```

```sql
Mach> CREATE LOG TABLE V2F_SERIES_LOG (C1 INTEGER, C2 INTEGER);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (0, 1);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (1, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (2, 3);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (3, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (4, 1);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (5, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (6, 3);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (7, 1);

-- C2 > 1を満たす連続区間を系列に分割
Mach> SELECT SERIESNUM(), C1, C2 FROM V2F_SERIES_LOG ORDER BY C1 SERIES BY C2 > 1;
SERIESNUM()  C1  C2
--------------------
1            1   2
1            2   3
1            3   2
2            5   2
2            6   3
[5] row(s) selected.
```

- `C1=1,2,3`（C2>1 を満たす連続区間）→ 系列 1
- `C1=4`（C2=1、条件を満たさない）→ 系列の境界
- `C1=5,6`（C2>1 を満たす連続区間）→ 系列 2

---

## SERIES BY 句の概要 {#series-by-overview}

`SERIES BY` 句を `ORDER BY` と組み合わせると、指定した条件を続けて満たす行を 1 つの区間にまとめられます。`SERIESNUM()` で区間を識別し、集約関数と組み合わせて区間ごとの統計を計算できます。

[設備・イベントのサンプルを準備](/assets/dbms/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms/sql/functions/sample-data/#sensors)

区間ごとの統計は、内側のクエリで区間番号を付け、外側のクエリで集計します。下の例の `threshold` はサンプルに保存したしきい値 24 です。測定値が時刻順に 20、25、27、20、28 なら、24 を超える区間は 2 つあります。

```sql
SELECT series_id, COUNT(*), AVG(value)
  FROM (
      SELECT value, SERIESNUM() AS series_id
        FROM V2F_SENSOR_LOG
       ORDER BY ts
       SERIES BY value > threshold
  )
 GROUP BY series_id
 ORDER BY series_id;
```

行番号と区間番号の実習が終わったら、自分で作ったテーブルだけを削除します。

```sql
DROP TABLE V2F_ROWS;
DROP TABLE V2F_SERIES_LOG;
```
