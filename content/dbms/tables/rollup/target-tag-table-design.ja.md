---
type: dbms
title: ROLLUP の集計元と階層を設計する
weight: 20
toc: true
description: 時間軸 TAG から秒・分・時の階層を作り、集計元、整数倍の間隔、集計モード、保存容量を確認します。
nextstep: tables/rollup/create-delete-rollup
aliases:
  - /dbms/tag-rollup-usage/target-tag-table-design/
  - /dbms-9.0/tag-rollup-usage/target-tag-table-design/
---

{{< dbms_since >}}

分ごとの傾向と時間ごとのレポートの両方が必要なら、最も短い間隔から設計します。元データを 1 秒単位で集計し、順に 1 分、1 時間単位の統計にまとめられます。

{{< dbms-path "集計元" "時間軸 TAG" "ON · 1 秒" "FROM · 1 分" "FROM · 1 時間" >}}

この例の `TEMP_01` は最初の分に 10 と 20、次の分に 30 が入ります。時間単位にまとめると**合計 60、有効件数 3、平均 20** です。
上位の間隔は下位の間隔より大きく、かつその整数倍である必要があります。先に下位の処理を終えてから上位の結果を確認してください。

<a id="design-rollup-on"></a>

## ON と FROM {#on-and-from}

`ON source(column)`は元の時間軸 TAG の列を集計します。 `FROM rollup_name`は既存の通常・拡張 ROLLUP の統計を、より大きい区間に合算します。
Custom の出力先も TAG ですが、次の Custom 段階は出力先 TAG を SELECT する INTO...AS 構文で構成します。

## 階層の実習 {#hierarchy-exercise}

```sql
CREATE TAG TABLE ch6_design (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_design_sec ON ch6_design(value) INTERVAL 1 SEC;
CREATE ROLLUP ch6_design_min FROM ch6_design_sec INTERVAL 1 MIN;
CREATE ROLLUP ch6_design_hour FROM ch6_design_min INTERVAL 1 HOUR;
INSERT INTO ch6_design VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_design VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_design VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_design VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_design);
ALTER ROLLUP ch6_design_sec FORCE;
ALTER ROLLUP ch6_design_min FORCE;
ALTER ROLLUP ch6_design_hour FORCE;

SELECT name, rollup('hour', 1, time) AS bucket,
       SUM(value), COUNT(value), AVG(value)
  FROM ch6_design
 GROUP BY name, bucket ORDER BY name, bucket;
```

TEMP_01 は合計 60、件数 3、平均 20、TEMP_02 は 100、1、100 です。下位から FORCE を実行すると、上位が新しく作成された下位の結果も処理できます。

### 階層の制約 {#hierarchy-constraints}

- 上位の間隔はソースの間隔より大きい整数倍である必要があります。同じ間隔も許可されません。
- FROM を使って通常の ROLLUP を拡張 ROLLUP に変更したり、その逆に変更したりすることはできません。階層内の EXTENSION 属性を一致させてください。
- JSON パス・ドキュメントモードもソースと一致する必要があります。
- 必要なクエリの最小区間より粗い統計から、より細かい元データは復元できません。

次は、それぞれ意図的に失敗する作成例です。

```sql
CREATE ROLLUP ch6_design_bad_same FROM ch6_design_min INTERVAL 1 MIN;
CREATE ROLLUP ch6_design_bad_divisor FROM ch6_design_min INTERVAL 90 SEC;
CREATE ROLLUP ch6_design_bad_ext FROM ch6_design_sec INTERVAL 1 MIN EXTENSION;
```

| 作成するジョブ | 想定エラー | 修正方法 |
|---|---|---|
| `ch6_design_bad_same` | `ERR-02653` | 下位の 1 分と同じ 1 分です。より長い間隔を使ってください。 |
| `ch6_design_bad_divisor` | `ERR-02655` | 90 秒は 60 秒の整数倍ではありません。たとえば 2 分にまとめてください。 |
| `ch6_design_bad_ext` | `ERR-02682` | 通常集計の上に拡張集計を指定しています。最初と最後の値が必要なら最初の階層から [EXTENSION](/ja/dbms/tables/rollup/extension-rollup/) で構成してください。 |

3 文とも失敗するため、追加の削除対象は生じません。以下の整理手順には成功した操作だけを含めています。

## 間隔と保存量の決定 {#choose-intervals-and-estimate-storage}

全タグがすべての区間に値を持つと仮定すると、論理バケット数はおよそ `(保存期間 / バケット幅) × タグ数` です。1 万タグの 1 秒バケットを 365 日保存すると約 3,154 億バケットです。
実際の保存行数は部分集計、空の区間、列数の影響を受けます。ディスク容量は圧縮と保存時のオーバーヘッドも含めて測定してください。

秒単位の観測値を分単位でしか検索しない場合は、最初からすべての秒階層が必要かを検討してください。作成間隔は SEC/MIN/HOUR で表しますが、DAY/WEEK/MONTH/YEAR はクエリのバケット単位です。
特に、日単位のクエリに 24 HOUR の保存間隔をそのまま適用できるとは考えず、[候補選択規則](/ja/dbms/tables/rollup/query-syntax-rollup/)を確認してください。

新しい ROLLUP はソースに残る既存データも初期集計するため、初期処理量と gap を確認します。元データの補正は FORCE で巻き戻して処理されません。
[REBUILD のサポート範囲](/ja/dbms/tables/rollup/rollup-rebuild/)に従ってください。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_design_hour;
DROP ROLLUP ch6_design_min;
DROP ROLLUP ch6_design_sec;
DROP TABLE ch6_design;
```
