---
type: dbms
title: JSON パスと文書全体の ROLLUP
weight: 80
toc: true
description: 3 文書のうち数値のある 2 件から平均を求め、JSON フィールドの null と SQL の NULL 入力を区別します。
nextstep: tables/rollup/custom-rollup
aliases:
  - /dbms/tag-rollup-usage/json-summarized-rollup/
  - /dbms-9.0/tag-rollup-usage/json-summarized-rollup/
---

{{< dbms_since >}}

機器から JSON 文書が 3 件届きましたが、測定値 `metric` に数値があるのは 2 件です。文書の件数と平均に使う数値の個数を区別してください。

| 計測時刻 | 入力する値 | 保存された文書 | `metric` の平均に含むか |
|---|---|---|---|
| 00:00:00 | 数値 10 を含む文書 | 例 | 10 |
| 00:00:10 | 数値 20 を含む文書 | 例 | 20 |
| 00:00:20 | `metric` が JSON の `null` である文書 | 例 | 除外 |
| 00:00:30 | 文書全体を SQL NULL として入力 | [入力拒否](#json-column-null) | 除外 |

最初の 3 行を入力すると、[文書全体の集計](#json-rollup-count)での件数は **3** です。`metric` パスの数値は **2 個**なので、平均は (10 + 20) ÷ 2 = **15** です。

<a id="json-summarized-rollup"></a>

## JSON パスと文書全体の集計 {#json-path-and-whole-document-aggregation}

JSON パス ROLLUP は指定パスの数値を集計します。ドキュメント全体の ROLLUP は、JSON SUMMARIZED 列内の数値パスごとの統計を保持します。
パスが存在しない値、JSON null、SQL NULL、配列を同じサンプルとして解釈しないでください。

## 準備 {#preparation}

```sql
CREATE TAG TABLE ch6_json (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value JSON SUMMARIZED
);
CREATE ROLLUP ch6_json_metric ON ch6_json(value.metric) INTERVAL 1 MIN;
CREATE ROLLUP ch6_json_whole ON ch6_json(value) INTERVAL 1 MIN;
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:00'),
    '{"metric":10,"nested":{"x":2},"status":"OK","items":[1,2]}');
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:10'),
    '{"metric":20,"nested":{"x":4},"status":"WARN","items":[3,4]}');
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:20'),
    '{"metric":null,"status":false}');
EXEC TABLE_FLUSH(ch6_json);
ALTER ROLLUP ch6_json_metric FORCE;
ALTER ROLLUP ch6_json_whole FORCE;
```

<a id="json-column-null"></a>

### JSON の null と SQL の NULL を区別する {#distinguish-json-null-from-sql-null}

3 番目の文書は `{"metric":null,"status":false}` です。文書自体は存在するため保存され、`metric` パスの数値集計だけから除外されます。

次は**失敗を確認する任意の実習**です。Machbase 9.0 で上のように作成した `value JSON SUMMARIZED` 列に SQL NULL を入力すると `ERR-01345` が発生します。
元データは 3 行のままなので、この文をスキップしても以後の結果は同じです。

```sql
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:30'), NULL);
```

通常の JSON 列に SQL NULL と JSON の `null` を両方格納する場合は、[TRANSACTION のバックアップと復元の例](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)で比較します。

## パス集計の比較 {#compare-path-aggregates}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       COUNT(JSON_EXTRACT_DOUBLE(value, '$.metric')),
       AVG(JSON_EXTRACT_DOUBLE(value, '$.metric'))
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_json_metric) */
       rollup('min', 1, time) AS bucket,
       COUNT(value.metric), AVG(value.metric)
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_json_metric) */
       rollup('min', 1, time) AS bucket, AVG(value->'$.metric')
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

`metric` の有効な数値は 10 と 20 で、平均は 15 です。`value.metric` と `value->'$.metric'` は同じパスを表します。
配列の特定要素をパスで指定することと、文書全体の集計で配列を自動展開することは別です。パスの宣言にはたとえば `value.items[0]."metric-id"` を使えますが、該当する JSON 構造と数値サンプルが実際にあることを先に確認してください。

<a id="json-rollup-count"></a>

## 文書全体の集計と COUNT {#whole-document-aggregation-and-count}

```sql
SELECT COUNT(*) AS raw_rows, COUNT(value) AS raw_documents FROM ch6_json;

SELECT /*+ ROLLUP_TABLE(ch6_json_whole) */
       rollup('min', 1, time) AS bucket,
       COUNT(value), AVG(value), MIN(value), MAX(value), SUM(value)
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

| 集計対象 | 結果 | 解釈 |
|---|---:|---|
| 元データの `COUNT(*)` | 3 | 保存に成功した 3 行 |
| 元データの `COUNT(value)` | 3 | 3 行とも JSON 文書がある |
| 文書全体の ROLLUP の `COUNT(value)` | 3 | 保存済みの文書集計件数を合算 |
| `metric` パスの ROLLUP の `COUNT(value.metric)` | 2 | 該当パスに数値がある 2 文書 |

特定のパスの平均計算に文書全体の件数を使わないでください。文書内の JSON `null` を数値の 0 と扱うと、平均が誤って 10 になります。

AVG の結果は metric が 15、nested.x が 3 で、パスごとの有効な数値サンプルから計算します。文字列、ブール値、JSON null、配列は数値集計から除外され、非数値パスは null になったり省略されたりする場合があります。
JSON のキー順を固定した文字列として結果を比較しないでください。数値パスが 1 つもない文書は別のサンプルで結果を確認します。

JSON パス集計とドキュメント全体の集計は候補モードが異なります。異なるモードの ROLLUP をヒントで強制しても同じ結果になるとは考えないでください。無効な JSON は入力エラーになります。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_json_whole;
DROP ROLLUP ch6_json_metric;
DROP TABLE ch6_json;
```
