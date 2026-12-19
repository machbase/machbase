---
type: dbms
toc: true
title: "電力量の計算とメーターリセットの検出"
weight: 4
domain: "energy"
description: "電力量を求め、欠測とメーターのリセットを区別します。"
linkTitle: "エネルギー"
---

{{< dbms_since "v9.0.0" >}} Standard

7 分間に 1 分平均電力（kW）、電圧（V）、電流（A）、累積指示値（kWh）を 6 件取得しました。各行はその時刻からの 1 分を表します。欠測した 1 分の消費量は不明です。

[エネルギー ZIP](/assets/examples/energy.zip) · [sample.csv](/assets/examples/energy/sample.csv) ·
[sample.json](/assets/examples/energy/sample.json) · [setup.sql](/assets/examples/energy/setup.sql) ·
[analysis.sql](/assets/examples/energy/analysis.sql)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを確認する {#sample}

{{< sector-lab >}}

7 分を選びます。01:00（UTC）には行がなく、01:01 は実測値 0 です。観測した 6 分の合計が 0.60 kWh、欠測が 1 分です。01:02 の最大 12 kW と累積値の変化を確認します。

## テーブルとデータの準備 {#load}

`RT_POWER` の `NAME` は `METER_01`、`TIME` は観測時刻、`VALUE` は1 分平均電力（kW）です。

作成する表は `RT_POWER`, `RT_POWER_CHECK` です。`RT_POWER_CHECK` は Neo の自動化演習でのみ使います。

[クイックスタート](/ja/dbms/getting-started/quick-start/)で用意した**空の演習用 DB** で
[setup.sql](/assets/examples/energy/setup.sql) を 1 回実行します。Neo で同じ DB に投入済みの場合は[検証](#verify)から始めます。
次の主テーブル定義は準備ファイルに含まれています。

[schema.sql](/assets/examples/energy/schema.sql) · 主テーブル定義の抜粋

```sql
CREATE TAG TABLE RT_POWER (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    VOLTS DOUBLE,
    AMPS DOUBLE,
    TOTAL_KWH DOUBLE
);
```

### 結果の検証 {#verify}

[verify.sql](/assets/examples/energy/verify.sql) の `METER_01` の結果は **6 件** です。
観測した電力量（kWh）が **0.6** であることを確認します。

```sql
SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_POWER);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

結果表の時刻は UTC です。SQL ツールの[タイムゾーン](/ja/dbms/query/time-zones/)が日本標準時の場合、
最初の観測は 00:57:00 UTC と同じ瞬間の **09:57:00** と表示されます。

## 欠測とメーターのリセットを区別する {#analyze}

[analysis.sql](/assets/examples/energy/analysis.sql)

```sql
SELECT TIME, VALUE AS KW, VALUE / 60.0 AS KWH, TOTAL_KWH,
       (TO_TIMESTAMP(TIME) - TO_TIMESTAMP(PREV_TIME)) / 1000000000 AS GAP_S,
       CASE WHEN TOTAL_KWH < PREV_TOTAL THEN 1 ELSE 0 END AS RESET_FLAG
FROM (
    SELECT TIME, VALUE, TOTAL_KWH,
           LAG(TIME) OVER (ORDER BY TIME) AS PREV_TIME,
           LAG(TOTAL_KWH) OVER (ORDER BY TIME) AS PREV_TOTAL
    FROM RT_POWER WHERE NAME = 'METER_01'
)
ORDER BY TIME;
```

| TIME | KW | KWH | TOTAL_KWH | GAP_S | RESET_FLAG |
|---|---|---|---|---|---|
| 00:57:00 | 3 | 0.05 | 40.05 | NULL | 0 |
| 00:58:00 | 6 | 0.1 | 40.15 | 60 | 0 |
| 00:59:00 | 9 | 0.15 | 40.3 | 60 | 0 |
| 01:01:00 | 0 | 0 | 40.38 | 120 | 0 |
| 01:02:00 | 12 | 0.2 | 0.2 | 60 | 1 |
| 01:03:00 | 6 | 0.1 | 0.3 | 60 | 0 |

平均 3 kW を 1 分間使うと `3 × 1/60 = 0.05 kWh` です。00:59 と 01:01 の差は 120 秒です。9 kW が 2 分続いたとは仮定しません。
01:01 の **0 kW** は平均に含めます。01:02 には `TOTAL_KWH` が 40.38 から 0.20 に低下します。
この例ではリセットです。実データでは交換や逆潮流の有無を確かめてから累積値の差を取ります。

## 時間別・日別の電力量とピーク時刻 {#detail}

[detail.sql](/assets/examples/energy/detail.sql)

```sql
SELECT DATE_TRUNC('hour', TIME) AS HOUR_AT,
       SUM(VALUE) / 60.0 AS KWH, MAX(VALUE) AS PEAK_KW
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY HOUR_AT ORDER BY HOUR_AT;

SELECT DATE_TRUNC('day', TIME) AS DAY_AT, SUM(VALUE) / 60.0 AS KWH,
       COUNT(*) AS OBSERVED_MINUTES
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY DAY_AT ORDER BY DAY_AT;

SELECT TIME, VALUE FROM RT_POWER WHERE NAME = 'METER_01'
ORDER BY VALUE DESC, TIME LIMIT 1;
```

| HOUR_AT | KWH | PEAK_KW |
|---|---|---|
| 00:00:00 | 0.3 | 9 |
| 01:00:00 | 0.3 | 12 |

UTC の 0 時台と 1 時台の観測電力量はそれぞれ 0.30 kWh、最大電力は 9 と 12 kW です。日別合計にも観測した 6 分を表示します。
日付の境界はタイムゾーンによって変わります。画面の区間は最初の標本、SQL の時間集計は正時から始まります。

## 任意演習 · 2 分の ROLLUP {#rollup}

[rollup.sql](/assets/examples/energy/rollup.sql) · 同名の ROLLUP がない演習用 DB で 1 回実行します。1 分単位で作成し 2 分単位で参照します。

```sql
CREATE ROLLUP RT_POWER_MIN ON RT_POWER(VALUE) INTERVAL 1 MIN;
ALTER ROLLUP RT_POWER_MIN FORCE;
SELECT NAME, ROLLUP('min', 2, TIME) AS BUCKET, COUNT(VALUE) AS N, AVG(VALUE) AS MEAN_KW
FROM RT_POWER GROUP BY NAME, BUCKET ORDER BY BUCKET;
```

UTC 00:56、00:58、01:00、01:02 の件数は 1、2、1、2、平均は 3、7.5、0、9 kW です。最初の区間は収集開始前の 1 分を、3 番目は欠測の 1 分を含みます。
確認後、作成した演習用の項目だけを `DROP ROLLUP RT_POWER_MIN;` で削除します。

## 次のステップ {#next}

[Neo でダッシュボードと API を作成](/ja/neo/cookbook/energy/#dashboard) · [ほかの SQL 演習](/ja/dbms/cookbook/)
