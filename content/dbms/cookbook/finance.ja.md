---
type: dbms
toc: true
title: "約定データから分足と VWAP を算出"
weight: 2
domain: "finance"
description: "約定と直前の気配値を照合し、分足と VWAP を求めます。"
linkTitle: "金融・市場データ"
---

{{< dbms_since "v9.0.0" >}} Standard

架空銘柄 DEMO_A の 3 分間の約定 12 件と気配値 11 件です。価格は米ドル、数量は株数です。実際の相場ではありません。

[金融・市場データ ZIP](/assets/examples/finance.zip) · [sample.csv](/assets/examples/finance/sample.csv) ·
[sample.json](/assets/examples/finance/sample.json) · [setup.sql](/assets/examples/finance/setup.sql)
· [analysis.sql](/assets/examples/finance/analysis.sql)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを確認する {#sample}

{{< sector-lab >}}

1 分を選び最初の約定に合わせます。最初の足は **100 · 104 · 98 · 102**、出来高 6、青の破線の VWAP は 101 です。
3 分では出来高 18、VWAP 102.2222 です。MA3 は選択した約定までの最大 3 件の単純平均です。18 秒の 2 件は連番で区別します。

## テーブルとデータの準備 {#load}

`RT_TRADE` の `NAME` は `DEMO_A`、`TIME` は観測時刻、`VALUE` は約定価格（USD）です。

作成する表は `RT_TRADE`, `RT_QUOTE`, `RT_TRADE_CHECK` です。`RT_TRADE_CHECK` は Neo の自動化演習でのみ使います。

[クイックスタート](/ja/dbms/getting-started/quick-start/)で用意した**空の演習用 DB** で
[setup.sql](/assets/examples/finance/setup.sql) を 1 回実行します。Neo で同じ DB に投入済みの場合は[検証](#verify)から始めます。
次の主テーブル定義は準備ファイルに含まれています。

[schema.sql](/assets/examples/finance/schema.sql) · 主テーブル定義の抜粋

```sql
CREATE TAG TABLE RT_TRADE (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    QTY INTEGER,
    SEQ INTEGER
);
```

### 結果の検証 {#verify}

[verify.sql](/assets/examples/finance/verify.sql) の `DEMO_A` の結果は **12 件** です。
全約定の VWAP（USD）が **102.222222** であることを確認します。

```sql
SELECT COUNT(*) AS N, CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS METRIC FROM RT_TRADE WHERE NAME = 'DEMO_A';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_TRADE);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

結果表の時刻は UTC です。SQL ツールの[タイムゾーン](/ja/dbms/query/time-zones/)が日本標準時の場合、
最初の観測は 00:00:05 UTC と同じ瞬間の **09:00:05** と表示されます。

## 1 分足と出来高加重平均価格（VWAP）を求める {#analyze}

[analysis.sql](/assets/examples/finance/analysis.sql)

```sql
SELECT BAR_TIME,
       MAX(CASE WHEN RN_OPEN = 1 THEN VALUE END) AS OPEN_PX,
       MAX(VALUE) AS HIGH_PX, MIN(VALUE) AS LOW_PX,
       MAX(CASE WHEN RN_CLOSE = 1 THEN VALUE END) AS CLOSE_PX,
       SUM(QTY) AS VOL,
       CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS VWAP
FROM (
    SELECT BAR_TIME, VALUE, QTY,
           ROW_NUMBER() OVER (PARTITION BY BAR_TIME ORDER BY TIME, SEQ) AS RN_OPEN,
           ROW_NUMBER() OVER (PARTITION BY BAR_TIME ORDER BY TIME DESC, SEQ DESC) AS RN_CLOSE
    FROM (
        SELECT TIME, DATE_TRUNC('minute', TIME) AS BAR_TIME, VALUE, QTY, SEQ
        FROM RT_TRADE WHERE NAME = 'DEMO_A'
    )
)
GROUP BY BAR_TIME ORDER BY BAR_TIME;
```

| BAR_TIME | OPEN_PX | HIGH_PX | LOW_PX | CLOSE_PX | VOL | VWAP |
|---|---|---|---|---|---|---|
| 00:00:00 | 100 | 104 | 98 | 102 | 6 | 101 |
| 00:01:00 | 103 | 108 | 101 | 104 | 6 | 104.166667 |
| 00:02:00 | 104 | 104 | 99 | 103 | 6 | 101.5 |

OHLC は始値・高値・安値・終値、VWAP は出来高を重みとして計算した平均価格です。
同時刻では小さい `SEQ` が先です。分ごとに昇順と降順の順位を付けて始値と終値を求めます。
最初の四本値は **100、104、98、102**、出来高は 6、VWAP は `(100×2 + 104×1 + 98×1 + 102×2) / 6 = 101` です。
続く 2 分の VWAP は 104.166667 と 101.5 です。複数銘柄では順位と集計のキーに銘柄も加えます。

## 直前の気配値・騰落率・変動性 {#detail}

[detail.sql](/assets/examples/finance/detail.sql)

```sql
SELECT t.SEQ, t.VALUE AS PRICE, q.SEQ AS QUOTE_SEQ,
       q.VALUE AS BID_PX, q.ASK_PX, q.ASK_PX - q.VALUE AS SPREAD
FROM RT_TRADE t ASOF JOIN RT_QUOTE q
ON t.NAME = q.NAME TOLERANCE 10s TIE LAST BY q.SEQ
WHERE t.NAME = 'DEMO_A' ORDER BY t.SEQ;

SELECT SEQ, VALUE, MA3,
       100.0 * (VALUE - PREV) / PREV AS RETURN_PCT, SIGMA3
FROM (
    SELECT SEQ, VALUE, LAG(VALUE) OVER (ORDER BY TIME, SEQ) AS PREV,
           AVG(VALUE) OVER (ORDER BY TIME, SEQ ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS MA3,
           STDDEV_POP(VALUE) OVER (ORDER BY TIME, SEQ ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS SIGMA3
    FROM RT_TRADE WHERE NAME = 'DEMO_A'
) ORDER BY SEQ;

SELECT CASE WHEN SUM(QTY) > 0 THEN SUM(VALUE * QTY) / SUM(QTY) END AS VWAP
FROM (SELECT 100.0 AS VALUE, 0 AS QTY);
```

最初のクエリから約定 1～5 を抜粋します。

| SEQ | PRICE | QUOTE_SEQ | BID_PX | ASK_PX | SPREAD |
|---|---|---|---|---|---|
| 1 | 100 | NULL | NULL | NULL | NULL |
| 2 | 104 | 3 | 102 | 103 | 1 |
| 3 | 98 | 3 | 102 | 103 | 1 |
| 4 | 102 | NULL | NULL | NULL | NULL |
| 5 | 103 | 4 | 102 | 104 | 2 |

5 秒の約定 1 に 6 秒の気配値は使いません。18 秒の約定 2、3 には 16 秒の 2 件のうち連番が後の 3 を使います。買い 102、売り 103 でスプレッドは 1 です。
約定 4 は 10 秒の許容差を超えるので気配値が NULL です。約定 5 は同時刻に一致します。
次のクエリで直前価格からの騰落率（%）、直近最大 3 件の移動平均と価格の母標準偏差を求めます。
最後の例は出来高が 0 のとき VWAP を NULL とします。[ASOF の同時刻処理](/ja/dbms/query/joins/asof/)も参照してください。

## 次のステップ {#next}

[Neo でダッシュボードと API を作成](/ja/neo/cookbook/finance/#dashboard) · [ほかの SQL 演習](/ja/dbms/cookbook/)
