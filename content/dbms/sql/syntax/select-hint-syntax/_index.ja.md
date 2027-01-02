---
type: dbms
title: SELECT ヒント
weight: 40
toc: true
description: SELECT の直後にヒントを置き、インデックスの選択、並列処理、サンプリング、ファイルのスキーマ推論範囲を調整します。
aliases:
  - /dbms/reference/sql/syntax/select-hint-syntax/
  - /dbms/reference/sql/hint-dictionary-select/
  - /dbms-9.0/reference/sql/syntax/select-hint-syntax/
  - /dbms-9.0/reference/sql/hint-dictionary-select/
---

{{< dbms_since >}}

**SELECT ヒント**は照会の実行方法について SQL に付け加える指示です。例えば狭い範囲を調べる場合、特定の索引を指定して、既定の計画と読み取り行数や実行時間を比較できます。

まずヒントなしの SQL と結果を記録します。特定のアクセス経路が必要な理由を確認し、同じ条件でヒントを加えた実行計画と比較してください。構文が正しく実行できても、意図したインデックスを使ったかは[実行計画](/ja/dbms/operations/tuning/performance-query-tuning/#use-explain)で確認します。

## ヒント構文 {#hint-syntax}

{{< sql_syntax name="hint-index" >}}

{{< sql_syntax name="hint-sampling" >}}

```text
SELECT /*+ hint_clause */ ...
SELECT /*+ hint1 hint2 */ ...
```

ヒントは `SELECT` キーワードの直後の `/*+ ... */` ブロックに記述します。

## 主なヒント一覧 {#main-hints}

### 実行計画を制御するヒント {#execution-plan-hints}

| ヒント | 構文 | 説明 |
|------|------|------|
| `PARALLEL` | `/*+ PARALLEL(table, n) */` | 並列処理係数を指定 |
| `NOPARALLEL` | `/*+ NOPARALLEL(table) */` | 並列処理を無効化 |
| `FULL` | `/*+ FULL(table) */` | インデックススキャンの代わりにフルスキャンを強制 |
| `INDEX` | `/*+ INDEX(table, index) */` | 指定テーブルとインデックスのアクセス経路を要求 |
| `NO_INDEX` | `/*+ NO_INDEX(table, index) */` | 特定インデックスの使用を無効化 |
| `ROLLUP_TABLE` | `/*+ ROLLUP_TABLE(rollup_table) */` | 特定 ROLLUP テーブルを強制選択 |
| `RID_RANGE` | `/*+ RID_RANGE(table, start, end) */` | RID 範囲を指定 |
| `SCAN_FORWARD` | `/*+ SCAN_FORWARD(table) */` | 古いレコードからスキャン（LOG テーブル） |
| `SCAN_BACKWARD` | `/*+ SCAN_BACKWARD(table) */` | 新しいレコードからスキャン（LOG テーブル） |

複合 FIRST/LAST は EXTENSION であるだけでなく、キー・方向も一致する必要があります。存在するが不一致の ROLLUP_TABLE 対象は `ERR-02813`
（`Token = ROLLUP ordering mismatch, Unit = 0`）、存在しない対象は `ERR-02025` です。先行する ROLLUP 検証のエラーが優先される場合もあります。

### データ処理ヒント {#data-processing-hints}

| ヒント | 構文 | 説明 |
|------|------|------|
| `SAMPLING` | `/*+ SAMPLING(0.01) */` | 条件に合う入力から指定比率で抽出 |

{{< dbms_since "v9.0.0" >}}

Standard Edition で SELECT の 1 列を[READ への入力](/ja/dbms/sql/syntax/read-syntax/#sql-result-input-and-read-infer)にする場合は、`/*+ READ_INFER(src, FULL) */` または `/*+ READ_INFER(src, SAMPLE, 32, 20480) */` のように外側の READ の別名と推論範囲を指定します。ファイルから読む実際のデータ行数を減らす SAMPLING と区別してください。

インラインビューの別名に付けた `INDEX` と `NO_INDEX` は無視されます。元テーブルを読む SELECT 内に指定します。LOG・KV では索引を使える条件がない場合に全件走査します。`EXPLAIN` で確認してください。

## 例 {#examples}

例ごとに必要な入力が異なります。

| ヒント | 準備するもの |
|---|---|
| `PARALLEL`, `NO_INDEX` | `sensor_log` の測定名 `sensor`、時刻 `ts`、測定値 `value`、およびインデックス `idx_ts` |
| `ROLLUP_TABLE` | `tag.value` を集計する分単位のロールアップ。実際の名前を `V$ROLLUP` で確認 |
| `SAMPLING` | 名前列が `name` の TAG テーブル。既存の列名が `t_name` なら SELECT リストと WHERE の両方を変更 |

並列度、時刻条件、ロールアップ名は環境に合わせて変更します。元データしかなく保存済みの集計がないときは[ロールアップの作成と選択の例](/ja/dbms/tables/rollup/query-syntax-rollup/)から確認してください。

```sql
-- 8スレッドで並列処理
SELECT /*+ PARALLEL(sensor_log, 8) */ sensor, AVG(value)
  FROM sensor_log
 WHERE ts BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
               AND TO_DATE('2024-01-31', 'YYYY-MM-DD')
 GROUP BY sensor;

-- 特定インデックスを使用しない
SELECT /*+ NO_INDEX(sensor_log, idx_ts) */ *
  FROM sensor_log
 WHERE ts > TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- ロールアップテーブルを指定して選択。登録済みの集計名に置き換える
SELECT /*+ ROLLUP_TABLE(_rollup_tag_value_min) */
       name, rollup('min', 5, time) AS t, AVG(value)
  FROM tag
 WHERE name = 'TEMP-01'
 GROUP BY name, t;

-- 条件に一致する行を最大100,000行に制限した範囲から1%を抽出
SELECT /*+ SAMPLING(0.01) */ name, time, value
  FROM tag
 WHERE name = 'TAG_99'
 LIMIT 100000;
```

## 下位項目 {#subsections}

- [SAMPLING ヒント](/ja/dbms/sql/syntax/select-hint-syntax/sampling-hint/) — 割合を指定するサンプリングヒントの詳細

## 関連ドキュメント {#related-documentation}

- [クエリのパフォーマンスチューニング](/ja/dbms/operations/tuning/performance-query-tuning/) — 実行計画とヒントの適用基準
