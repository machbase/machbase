---
type: dbms
title: SAMPLING で比率を指定して抽出する
weight: 10
toc: true
description: 結果をすべて転送せずに分布を調べるためのヒントです。返す行数や時間間隔を固定する用途とは区別してください。
aliases:
  - /dbms/reference/sql/syntax/select-hint-syntax/sampling-hint/
  - /dbms-9.0/reference/sql/syntax/select-hint-syntax/sampling-hint/
---

{{< dbms_since >}}

元データの約 1%だけを検索するには `SAMPLING(0.01)` を使います。抽出率 100%を指定するには整数の `1` ではなく実数表記の `1.0` を使います。全結果が必要な場合はヒントを省略してもかまいません。

## 構文 {#syntax}

```text
SELECT /*+ SAMPLING(SamplingRate) */ col1, col2, ...
  FROM table_name
 WHERE ...;
```

| パラメーター | 説明 |
|----------|------|
| `SamplingRate` | 0 より大きく 1 以下の実数の比率 |

抽出割合をパーセントで表すには、`SamplingRate` に 100 を掛けます。

| SamplingRate | 抽出割合 |
|--------------|-----------|
| `1.0` | 100% (全データ) |
| `0.01` | 1% |
| `0.0001` | 0.01% |
| `0.00001` | 0.001% |

## 例 {#examples}

[時間軸 TAG の例](/ja/dbms/sql/syntax/ddl-syntax/#examples)の `tag(name, time, value)` から `TAG_99` の測定値を読み取ります。タグ名の列が `t_name` なら、SELECT リストと WHERE の両方で `name` を置き換えます。

```sql
-- 条件に一致する行を最大100,000行に制限した範囲から1%を抽出
SELECT /*+ SAMPLING(0.01) */ name, time, value
  FROM tag
 WHERE name = 'TAG_99'
 LIMIT 100000;
```

## 注意事項 {#notes}

- `SamplingRate` は時間間隔や返却行数ではなく、抽出割合です。
- 返却行数は実行ごとに変わる場合があり、指定割合に対応する正確な行数は保証しません。
- データが少ない場合や抽出割合が低い場合、結果が 0 行になることがあります。
- 上記の例のように `LIMIT` を併用すると、`LIMIT` で制限した行の範囲からサンプリングします。例えば `SAMPLING(0.5)` と `LIMIT 1000` では、一致するデータが十分にある場合、最大 1,000 行の範囲から約 50%を抽出します。サンプリング結果を 1,000 行まで埋めて返す意味ではありません。

## 関連ドキュメント {#related-documentation}

- [SUBSAMPLE](/ja/dbms/sql/syntax/subsample-syntax/)で目標行数や抽出間隔に基づき元の観測を選択
- [SAMPLE BY](/ja/dbms/sql/syntax/sample-fill-syntax/)で時間区間ごとの新しい集計を作成
- [SELECT ヒント](/ja/dbms/sql/syntax/select-hint-syntax/)で全ヒントの一覧を確認
- [ROLLUP 構文](/ja/dbms/sql/syntax/rollup-syntax/)で正確な時間単位の集計を確認
