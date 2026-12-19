---
type: dbms
title: 温度と圧力の元データと区間統計を比較する
weight: 120
toc: true
description: 単位の異なるタグを別々に集計し、直近の実測値と過去の ROLLUP が切り替わる区間の重複を確認します。
nextstep: troubleshooting/rollup
aliases:
  - /dbms/tag-rollup-usage/patterns-scenarios/
  - /dbms-9.0/tag-rollup-usage/patterns-scenarios/
---

{{< dbms_since >}}

同じ 1 分間に温度 20°C と 22°C、圧力 1.02 bar を記録しました。レポートには平均温度 **21°C** と平均圧力 **1.02 bar** がそれぞれ表示されるはずです。
名前でグループ化してセンサーの単位を照合すると、異なる物理量を加算する誤りを防げます。

この実習のデータは固定した日付で入力します。クエリにもその日付を使ってください。直近 5 分に変更すると、実行日によっては結果が空になります。

<a id="storage-sensor-data-rollup"></a>

## センサー別の元データと区間統計 {#source-data-and-interval-statistics-by-sensor}

2 つのセンサーが同じ時刻に測定していても、単位が違えば平均を混ぜないでください。次は現在の単位をメタデータで管理し、タグごとの集計を確認する独立した実習です。

### 1. 作成と入力 {#1-create-and-insert}

```sql
CREATE TAG TABLE ch6_scenario (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
) METADATA (unit VARCHAR(16));
INSERT INTO ch6_scenario METADATA VALUES ('TEMP_01', 'celsius');
INSERT INTO ch6_scenario METADATA VALUES ('PRESS_01', 'bar');
INSERT INTO ch6_scenario VALUES ('TEMP_01', TO_DATE('2026-01-01 10:00:00'), 20);
INSERT INTO ch6_scenario VALUES ('TEMP_01', TO_DATE('2026-01-01 10:00:30'), 22);
INSERT INTO ch6_scenario VALUES ('PRESS_01', TO_DATE('2026-01-01 10:00:00'), 1.02);
CREATE ROLLUP ch6_scenario_ru ON ch6_scenario(value) INTERVAL 1 MIN;
EXEC TABLE_FLUSH(ch6_scenario);
ALTER ROLLUP ch6_scenario_ru FORCE;
```

元データの入力後に ROLLUP を作成しても、残っているデータを初期集計します。作成の完了だけで、初期集計も完了したと判断しないでください。

### 2. 結果の確認 {#2-check-results}

```sql
SELECT name, unit FROM ch6_scenario METADATA ORDER BY name;
SELECT name, DATE_TRUNC('minute', time) AS bucket, COUNT(value), AVG(value)
  FROM ch6_scenario GROUP BY name, bucket ORDER BY name, bucket;
SELECT name, rollup('min', 1, time) AS bucket, COUNT(value), AVG(value)
  FROM ch6_scenario GROUP BY name, bucket ORDER BY name, bucket;
```

machsql では以下のコマンドで集計が追いついていない範囲も確認できます。SDK ではこのコマンドを省略して [V$ROLLUP](/ja/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup) を照会してください。

```text
SHOW ROLLUPGAP;
```

TEMP_01 は 2 件・平均 21°C、PRESS_01 は 1 件・平均 1.02bar です。メタデータ検索で得られるのは現在の単位であり、過去の単位変更履歴は自動的に保持されません。

### 3. 個別の観測値の確認 {#3-inspect-individual-observations}

過去に単位が変更された場合、[METADATA](/ja/dbms/tables/tag/tag-metadata/) から取得した現在の単位だけで過去の集計を解釈しないでください。

```sql
SELECT name, time, value FROM ch6_scenario
 WHERE name = 'TEMP_01'
   AND time >= TO_DATE('2026-01-01 10:00:00')
   AND time < TO_DATE('2026-01-01 10:01:00')
 ORDER BY time;
```

元の値は 20 と 22 です。統計の平均 21 から個々の観測値やその発生順を復元することはできません。

### 4. クリーンアップ {#4-clean-up}

```sql
DROP ROLLUP ch6_scenario_ru;
DROP TABLE ch6_scenario;
```

<a id="use-cases-rollup"></a>

## 業務別の適用 {#rollup-examples-by-workload}

| 要求 | 確認する設計 |
|---|---|
| 正常な品質のデータの統計 | 条件フィルターと候補ヒントを固定して元データと比較 |
| OHLC | 拡張 ROLLUP の FIRST/LAST、または Custom の補助時刻による再集計 |
| 複数センサーの比較 | タグごとの単位を確認し、バケット幅と照会範囲をそろえる |
| 累積メーターの消費量 | 境界の差、リセット、交換、欠測の規則を決め、標本平均と区別 |
| 稼働率 | サンプル比率と時間比率の区別、欠測区間のポリシー |
| 最新の元データと長期集計の結合 | 集計完了を確認した基準点で区間が重複しないよう分割 |

元データと ROLLUP の結果を UNION ALL で結合するときは、境界での重複や欠落、サンプル数の違いを確認します。「直近 2 分は必ず未集計」のような固定の遅れを前提にしないでください。
部分結果を再集計して平均を出す場合は、合計と有効件数を引き継ぎます。

機能別の完結した実習は、[条件付き](/ja/dbms/tables/rollup/conditional-rollup/)、[拡張](/ja/dbms/tables/rollup/extension-rollup/)、 [JSON](/ja/dbms/tables/rollup/json-summarized-rollup/)、[Custom](/ja/dbms/tables/rollup/custom-rollup/)にあります。
問題が発生したら、[診断手順](/ja/dbms/troubleshooting/rollup/)に従って状態と意味を先に確認してください。
