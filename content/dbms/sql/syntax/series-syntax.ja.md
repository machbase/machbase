---
type: dbms
title: SERIES BY で連続区間を区別する
weight: 90
toc: true
description: 圧力がしきい値を超え続けた区間を探します。条件を続けて満たした一連の行に同じ番号を付けます。
aliases:
  - /dbms/reference/sql/syntax/series-syntax/
  - /dbms-9.0/reference/sql/syntax/series-syntax/
---

{{< dbms_since >}}

例えば測定値 2、3、2、1、2、3 に `値 > 1` を適用すると、先頭の 3 行と末尾の 2 行は別の区間になります。途中の 1 が区切りです。先に `WHERE` でこの行を取り除くと、区間の境界を判定する際に含まれないため結果が変わることがあります。

## 構文 {#syntax}

{{< sql_syntax name="series" >}}

```text
SELECT ...
  FROM table_name
 [WHERE ...]
 ORDER BY col [ASC | DESC]
 SERIES BY condition_expr
```

- `ORDER BY` 句がなければ、`_ARRIVAL_TIME` 列でソートします。
- `GROUP BY` を使用する場合や、`_ARRIVAL_TIME` 列がない VOLATILE / LOOKUP テーブルでは、必ず `ORDER BY` を明示してください。
- `SERIES BY` 条件を連続して満たす同一区間の行は、同じ `SERIESNUM()` 値を持ちます。

## 例 {#examples}

### 基本的な使用方法 {#basic-usage}

空の実習用 DB でテーブルを一度だけ作成します。`t1` がすでにあれば別のテーブル名を選び、以下の文と次の例でも同じ名前を使います。入力が重複すると区間ごとの行数が変わります。

```sql
CREATE LOG TABLE t1 (c1 INTEGER, c2 INTEGER);
INSERT INTO t1 VALUES (0, 1);
INSERT INTO t1 VALUES (1, 2);
INSERT INTO t1 VALUES (2, 3);
INSERT INTO t1 VALUES (3, 2);
INSERT INTO t1 VALUES (4, 1);
INSERT INTO t1 VALUES (5, 2);
INSERT INTO t1 VALUES (6, 3);
INSERT INTO t1 VALUES (7, 1);

SELECT c1, c2
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

以下の 5 行が残ります。C1 が 4 の行は条件を満たさないため、途中の区切りになります。

```text
C1          C2
---------------------------
1           2
2           3
3           2
5           2
6           3
```

### SERIESNUM() で区間番号を確認 {#identifying-intervals-with-seriesnum}

```sql
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

C1 が 1 から 3 までは区間 1、5 と 6 は区間 2 です。

```text
C1          C2          GRP
-----------------------------------
1           2           1
2           3           1
3           2           1
5           2           2
6           3           2
```

### TAG テーブルで連続区間を分析 {#contiguous-intervals-in-tag-tables}

以下の例では別の `tag` テーブルで PRESSURE-01 の観測値を時刻順に読み取ります。内側で連続区間に番号を付け、外側で区間ごとの開始時刻、終了時刻、最大値を集計します。条件から外れた観測も内側の入力に残してください。

```sql
-- 100を超える連続区間ごとの開始/終了時刻と最大値を参照
SELECT MIN(time) AS start_time,
       MAX(time) AS end_time,
       MAX(value) AS peak_value,
       series_id
  FROM (
      SELECT time, value, SERIESNUM() AS series_id
        FROM tag
       WHERE name = 'PRESSURE-01'
         AND time >= TO_DATE('2024-01-01', 'YYYY-MM-DD')
       ORDER BY time
       SERIES BY value > 100.0
  )
 GROUP BY series_id
 ORDER BY series_id;
```

## 関連ドキュメント {#related-documentation}

- [SELECT ヒント](/ja/dbms/sql/syntax/select-hint-syntax/)の構文と使用例
- [ウィンドウ関数と OVER](/ja/dbms/sql/syntax/window-function-over-syntax/)でウィンドウ分析との違いを確認
