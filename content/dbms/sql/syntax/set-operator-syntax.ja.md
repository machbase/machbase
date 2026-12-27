---
type: dbms
title: UNION ALL で検索結果を連結する
weight: 60
toc: true
description: 複数の SELECT 結果を結合して全体を並べ替え、返す行数を制限します。
aliases:
  - /dbms/reference/sql/syntax/set-operator-syntax/
  - /dbms-9.0/reference/sql/syntax/set-operator-syntax/
---

{{< dbms_since "v8.5.0" >}}

複数の設備から同じ形式で届いた行を 1 つの一覧にするには、`UNION ALL` を使います。2 つの結果を**列位置で対応付けて縦に連結し、重複行も残します**。設備番号を基に 2 つのテーブルの別々の列を横に並べる場合は[JOIN](/ja/dbms/sql/syntax/select-syntax/)を使ってください。

通常の SELECT では `UNION ALL` が使えます。`UNION`、`INTERSECT`、`EXCEPT` は使用できません。[再帰 CTE](/ja/dbms/sql/syntax/cte-syntax/#recursive-cte)で初期項と再帰項をつなぐ場合は、`UNION` と `UNION ALL` の両方を使えます。

## UNION ALL {#union-all}

{{< sql_syntax name="union-all" >}}

2 つのクエリの結果を重複を除かずに連結します。

```text
select_stmt UNION ALL select_stmt
```

```sql
SELECT i1, i2 FROM table_1
UNION ALL
SELECT c1, c2 FROM table_2;
```

### 同じ値を持つ 2 行 {#two-rows-containing-the-same-value}

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0 では `FROM` を省略したリテラルのクエリも連結できます。以前のバージョンでは各 SELECT に入力テーブルを指定します。

```sql
SELECT 1 AS n UNION ALL SELECT 1 AS n;

SELECT DISTINCT n
FROM (SELECT 1 AS n UNION ALL SELECT 1 AS n);
```

最初のクエリは 1 を 2 行、2 番目は重複を除いて 1 行返します。2 番目のように `DISTINCT` を使って複数列を選ぶと、選択した列の値の組み合わせ全体で比較します。

## 使用条件 {#requirements}

2 つの `SELECT` 文が次のすべての条件を満たす必要があります。

1. **列数が同じ**であること。
2. **列の型が同じか互換性がある**こと。

1 つでも条件が合わないとエラーになります。

### 型の互換規則 {#type-compatibility}

| 組み合わせ | 互換性 | 結果の型 |
|------|-----------|-----------|
| 符号付き整数 ↔ 符号なし整数 | X | エラー |
| 整数 ↔ 実数 | O | 実数型 |
| 文字型（異なる長さ） | O | 文字型 |
| IPv6 ↔ IPv4 | X | エラー |

- 結果列名は左側のクエリの列名に従います。

## 例 {#examples}

```sql
-- 2つのテーブルのデータを連結する
SELECT id, name FROM active_devices
UNION ALL
SELECT id, name FROM inactive_devices;

-- 異なる期間の統計を結合
SELECT 'Q1' AS quarter, SUM(value) AS total FROM sales WHERE month BETWEEN 1 AND 3
UNION ALL
SELECT 'Q2' AS quarter, SUM(value) AS total FROM sales WHERE month BETWEEN 4 AND 6;

-- 3つのクエリを連結する
SELECT name, time, value FROM sensor_a WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD')
UNION ALL
SELECT name, time, value FROM sensor_b WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD')
UNION ALL
SELECT name, time, value FROM sensor_c WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD');
```

### 全体から上位 2 行を選択 {#union-tail}

{{< dbms-path "全体の上位 2 行" "入力 30、10、20" "UNION ALL" "降順 30、20、10" "LIMIT 2 → 30、20" >}}

9.0 Standard では末尾の `ORDER BY` と通常の `LIMIT` が結合結果全体に適用されます。最初の SELECT の列名または列番号で並べ替えます。

```sql
SELECT 30 AS V
UNION ALL SELECT 10 AS V
UNION ALL SELECT 20 AS V
ORDER BY V DESC LIMIT 2;
```

3 行をまとめて降順に並べ、30、20 の順で返します。[出典追跡との組み合わせ制限](/ja/dbms/sql/syntax/source-provenance-syntax/#union-provenance)も確認してください。

## 注意事項 {#notes}

- `UNION ALL` は重複行を削除しません。重複除去が必要な場合は `UNION ALL` 結果をサブクエリにし、`DISTINCT` や `GROUP BY` を適用します。
- 9.0 では `FROM` のない各クエリは条件を適用する前に 1 行から始まります。[行数の計算](/ja/dbms/sql/syntax/select-syntax/#select-without-from)を参照してください。
- 2 つの結果で列名が異なっても、位置が同じなら同じ列に入ります。外側のクエリで列名を使う場合は左側の SELECT の名前を指定してください。
- `ORDER BY` がなければ行の順序は保証されません。以前のバージョンでも次の外側のクエリで全体を並べ替えられます。

```sql
-- ソートが必要な場合
SELECT * FROM (
    SELECT id, name, time FROM log_a
    UNION ALL
    SELECT id, name, time FROM log_b
) ORDER BY time DESC;
```

## 関連ドキュメント {#related-documentation}

- [SELECT 構文](/ja/dbms/sql/syntax/select-syntax/) — SELECT の基本構文
- [WITH / CTE 構文](/ja/dbms/sql/syntax/cte-syntax/) — CTE で UNION ALL を使用
- [VIEW 構文](/ja/dbms/sql/syntax/view-syntax/) — UNION ALL を含む VIEW の作成
