---
type: dbms
title: 品質条件を指定した ROLLUP
weight: 50
toc: true
description: 品質の低い値 90 を含めた平均 40 と除外した平均 15 を比べ、使用する集計を明示します。
nextstep: tables/rollup/extension-rollup
aliases:
  - /dbms/tag-rollup-usage/conditional-rollup/
  - /dbms-9.0/tag-rollup-usage/conditional-rollup/
---

{{< dbms_since "v8.5.0" >}}

`TEMP_01` が同じ 1 分間に 10、20、90 を送信しました。最後の値の品質コードは 0 です。全件の平均は **40**、`quality = 1` の正常なサンプルだけを使うと **15** です。

この実習では元データをそのままにし、全件用と正常データ用の ROLLUP を別々に作成します。両方の結果を提示するときは使ったサンプルの範囲をレポートに明記し、[ROLLUP_TABLE ヒント](#rollup-quality-pick)で対象の集計を指定してください。

<a id="original-85-rollup-conditional"></a>

## 元データをフィルタリングしてから集計 {#filter-source-rows-before-aggregation}

条件付き ROLLUP は、元データの品質・状態の条件を適用した統計を保持します。計算済みの平均から後で不良サンプルだけを除く処理とは異なります。条件で使用した quality 列自体が集計結果に保持されるわけでもありません。

## 1. テーブルと 2 つの ROLLUP を用意する {#1-set-up-a-table-and-two-rollups}

```sql
CREATE TAG TABLE ch6_condition (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_condition_all
  ON ch6_condition(value) INTERVAL 1 MIN EXTENSION;
CREATE ROLLUP ch6_condition_good
  ON ch6_condition(value) INTERVAL 1 MIN EXTENSION WHERE quality = 1;
INSERT INTO ch6_condition VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_condition VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_condition VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_condition VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
INSERT INTO ch6_condition VALUES
    ('TEMP_01', TO_DATE('2026-01-01 00:00:50', 'YYYY-MM-DD HH24:MI:SS'), 90.0, 0);
EXEC TABLE_FLUSH(ch6_condition);
ALTER ROLLUP ch6_condition_all FORCE;
ALTER ROLLUP ch6_condition_good FORCE;
```

## 2. 元データの条件と ROLLUP の比較 {#2-compare-the-source-predicate-and-rollup}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket, COUNT(value), AVG(value),
       MIN(value), MAX(value), FIRST(time, value), LAST(time, value)
  FROM ch6_condition
 WHERE name = 'TEMP_01' AND quality = 1
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_condition_good) */
       rollup('min', 1, time) AS bucket, COUNT(value), AVG(value),
       MIN(value), MAX(value), FIRST(time, value), LAST(time, value)
  FROM ch6_condition WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_condition_all) */
       rollup('min', 1, time) AS bucket, COUNT(value), AVG(value),
       MIN(value), MAX(value), FIRST(time, value), LAST(time, value)
  FROM ch6_condition WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| バケット・集合 | COUNT | AVG | MIN | MAX | FIRST | LAST |
|---|---:|---:|---:|---:|---:|---:|
| 00:00 全件 | 3 | 40 | 10 | 90 | 10 | 90 |
| 00:00 quality=1 | 2 | 15 | 10 | 20 | 10 | 20 |
| 00:01 両集合共通 | 1 | 30 | 30 | 30 | 30 | 30 |

このサンプルでは、不良値が区間の最後にあるため LAST も異なります。FIRST/LAST が返すのは、時刻と値の組ではなく、選択された value です。

<a id="rollup-quality-pick"></a>

## 候補の明示的な選択 {#explicit-candidate-selection}

この例では、全件統計と正常値の統計の結果集合を固定するためにヒントを使用します。自動選択は条件なしの候補を優先しますが、条件付き候補しかない場合はフィルタリング済み統計を選択し得ます。 「条件付き ROLLUP は常に無視される」「EXTENSION では常にヒントが必須」という規則と解釈しないでください。

<a id="rollup-conditional-extension-tc"></a>
<a id="original-85-rollup-conditional-extension"></a>
<a id="condition-conditional-rollup"></a>

## 構文と制約 {#syntax-and-constraints}

通常の ROLLUP のフィルターは、INTERVAL・EXTENSION の後の WHERE に記述します。比較、BETWEEN、IN、LIKE、論理演算、サポートされるスカラー関数を使用できますが、サブクエリ、集計関数、タグ名 PRIMARY KEY の条件はサポートしていません。
Custom は SELECT 内の WHERE を使用するため、構文を混同しないでください。

## 状態確認とクリーンアップ {#check-status-and-clean-up}

```sql
SELECT DISTINCT ROLLUP_NAME, PREDICATE, ENABLED
  FROM V$ROLLUP WHERE ROOT_TABLE = 'CH6_CONDITION';
DROP ROLLUP ch6_condition_good;
DROP ROLLUP ch6_condition_all;
DROP TABLE ch6_condition;
```

業務の品質基準が変わったら、条件と再集計計画も更新してください。既存の集計が新しい条件に自動的に切り替わることはありません。 [制御](/ja/dbms/tables/rollup/ingestion-control-rollup/)と[再構築範囲](/ja/dbms/tables/rollup/rollup-rebuild/)を確認してください。
