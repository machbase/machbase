---
type: dbms
title: 初めての ROLLUP と元データの集計を比較する
weight: 10
toc: true
description: 温度測定値を 1 分単位に分け、元データの DATE_TRUNC 集計と ROLLUP がどちらも 15 と 30 を返すか確認します。
nextstep: tables/rollup/target-tag-table-design
aliases:
  - /dbms/tag-rollup-usage/overview-use-criteria/
  - /dbms-9.0/tag-rollup-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

センサー `TEMP_01` の値が 00 時 00 分台に 2 回、01 分台に 1 回届きます。最初の 1 分平均は (10 + 20) ÷ 2 = **15**、次の 1 分平均は **30** です。
同じ時刻に別のセンサーが送った 100 が混ざらないよう、条件にセンサー名を含めます。

[下の実習](#first-rollup)では `DATE_TRUNC` で元データを集計し、`rollup()` で保存済みの統計を読み出します。ROLLUP に残るのは事前に選択した統計だけです。
個々の観測値を必要とする期間は元の TAG データを保持してください。

<a id="original-85-rollup-tables"></a>
<a id="rollup"></a>

## 選択基準 {#when-to-use-this-table}

| 要求 | 検討する方式 |
|---|---|
| 数値 1 列の繰り返し区間統計 | 通常の ROLLUP |
| 特定の品質条件を満たすサンプルだけを集計 | 条件付き ROLLUP |
| 区間の最初・最後の値が必要 | EXTENSION ROLLUP |
| 複数の集計式を別の TAG に保存 | Custom ROLLUP（Standard Edition 専用） |
| JSON パスやドキュメント内の数値を集計 | JSON パスまたはドキュメント全体の ROLLUP |
| 距離軸 TAG | [距離ごとの区間集計](/ja/dbms/tables/tag/query-analysis/#tag-query-distance)を使用。ROLLUP は非対応 |

通常の数値列を明示して作成する ROLLUP では、SUMMARIZED は必須ではありません。WITH ROLLUP による自動作成と JSON ドキュメント全体の集計には、別途 SUMMARIZED の条件があります。
詳細は[作成構文](/ja/dbms/tables/rollup/create-delete-rollup/)を参照してください。

<a id="first-rollup"></a>

## 基本実習 {#basic-exercise}

### 1. 作成と入力 {#1-create-and-insert}

```sql
CREATE TAG TABLE ch6_basic (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_basic_ru ON ch6_basic(value) INTERVAL 1 MIN;
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
```

### 2. 集計完了範囲の確認 {#2-check-how-much-aggregation-has-completed}

```sql
EXEC TABLE_FLUSH(ch6_basic);
ALTER ROLLUP ch6_basic_ru FORCE;
```

machsql では以下のコマンドで集計が追いついていない範囲も確認できます。SDK ではこのコマンドを省略して [V$ROLLUP](/ja/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup) を照会してください。

```text
SHOW ROLLUPGAP;
```

`TABLE_FLUSH` は格納バッファの処理、`FORCE` は指定した ROLLUP を現在の処理対象範囲まで進める操作です。継続入力中に、今後到着する行まで処理が完了するわけではありません。

### 3. 元データとの比較 {#3-compare-with-source-data}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       COUNT(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_basic
 WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('min', 1, time) AS bucket,
       COUNT(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_basic
 WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| バケット | COUNT(value) | MIN | MAX | AVG |
|---|---:|---:|---:|---:|
| 2026-01-01 00:00:00 | 2 | 10 | 20 | 15 |
| 2026-01-01 00:01:00 | 1 | 30 | 30 | 30 |

2 つのクエリの結果は一致する必要があります。ROLLUP を作成しても `DATE_TRUNC` を使えば元データを集計します。保存済みの統計を読み出すには `rollup()` を明示してください。

### 4. クリーンアップ {#4-clean-up}

```sql
DROP ROLLUP ch6_basic_ru;
DROP TABLE ch6_basic;
```

## 導入前の確認 {#before-adoption}

代表的なタグ数、入力量、検索頻度、許容できる集計遅延を決めます。必要な最小の区間と元データの保持期間を先に決め、[階層設計](/ja/dbms/tables/rollup/target-tag-table-design/)に進んでください。
長期間の性能は本番に近いデータで測定し、この小さなサンプルの実行時間から推定しないでください。
