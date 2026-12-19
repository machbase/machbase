---
type: dbms
toc: true
title: "ASOF JOIN でポンプ停止直前の状態を照会"
weight: 1
domain: "manufacturing"
description: "ポンプ停止直前の振動と電流を調べます。"
linkTitle: "製造・設備"
---

{{< dbms_since "v9.0.0" >}} Standard

振動速度、電流、温度は 1 秒間隔、停止信号は 3.5 秒時点です。停止後の値が原因調査に混ざらないように時刻をそろえます。

[製造・設備 ZIP](/assets/examples/manufacturing.zip) ·
[sample.csv](/assets/examples/manufacturing/sample.csv) ·
[sample.json](/assets/examples/manufacturing/sample.json) ·
[setup.sql](/assets/examples/manufacturing/setup.sql) ·
[analysis.sql](/assets/examples/manufacturing/analysis.sql)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを確認する {#sample}

{{< sector-lab >}}

3 秒の点を選びます。2.3 から 7.8 mm/s に上昇します。平均は 4 秒間で 3.65、8 秒間で 3.25 となり、平均だけではピークを見落とします。

{{< dbms-photo "assembly" "同じラインの各装置に固有の ID を割り当て NAME に記録します。" >}}

## テーブルとデータの準備 {#load}

`RT_PUMP` の `NAME` は `PUMP_07`、`TIME` は観測時刻、`VALUE` は振動速度（mm/s）です。

作成する表は `RT_PUMP`, `RT_STOP`, `RT_PUMP_CHECK` です。`RT_PUMP_CHECK` は Neo の自動化演習でのみ使います。

[クイックスタート](/ja/dbms/getting-started/quick-start/)で用意した**空の演習用 DB** で
[setup.sql](/assets/examples/manufacturing/setup.sql) を 1 回実行します。
Neo で同じ DB に投入済みの場合は[検証](#verify)から始めます。 次の主テーブル定義は準備ファイルに含まれています。

[schema.sql](/assets/examples/manufacturing/schema.sql) · 主テーブル定義の抜粋

```sql
CREATE TAG TABLE RT_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    AMPS DOUBLE,
    TEMP_C DOUBLE
);
```

### 結果の検証 {#verify}

[verify.sql](/assets/examples/manufacturing/verify.sql) の `PUMP_07` の結果は **8 件** です。
最大振動速度（mm/s）が **7.8** であることを確認します。

```sql
SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_PUMP);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

結果表の時刻は UTC です。SQL ツールの[タイムゾーン](/ja/dbms/query/time-zones/)が日本標準時の場合、
最初の観測は 00:00:00 UTC と同じ瞬間の **09:00:00** と表示されます。

## 停止直前のセンサー値を求める {#analyze}

[analysis.sql](/assets/examples/manufacturing/analysis.sql)

```sql
SELECT s.STATE, TO_TIMESTAMP(s.TIME) AS EVENT_NS,
       TO_TIMESTAMP(p.TIME) AS SAMPLE_NS, p.VALUE AS MM_S, p.AMPS, p.TEMP_C
FROM RT_STOP s ASOF JOIN RT_PUMP p
ON s.NAME = p.NAME TOLERANCE 1s
ORDER BY s.TIME;
```

| STATE | EVENT_NS | SAMPLE_NS | MM_S | AMPS | TEMP_C |
|---|---|---|---|---|---|
| STOP | 1767225603500000000 | 1767225603000000000 | 7.8 | 4.6 | 47 |
| RUN | 1767225607500000000 | 1767225607000000000 | 2.6 | 2.3 | 47.1 |

`RT_STOP` の STOP は開始 3.5 秒、RUN は 7.5 秒です。`ASOF JOIN` は同じポンプでイベント時刻以前の最新値を選びます。
許容差 1 秒の STOP には **3 秒、7.8 mm/s、4.6 A、47 °C** が対応します。4 秒の 4.1 は未来の値です。
RUN は 7 秒の 2.6 と対応します。許容差を `100ms` にすると両方とも右側が NULL になります。

## 変化量と区間平均の比較 {#detail}

[detail.sql](/assets/examples/manufacturing/detail.sql)

```sql
SELECT TIME, VALUE, VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM RT_PUMP WHERE NAME = 'PUMP_07'
) ORDER BY TIME;
SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM RT_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;
```

| BUCKET | N | MEAN_V | PEAK |
|---|---|---|---|
| 00:00:00 | 4 | 3.65 | 7.8 |
| 00:00:04 | 4 | 2.85 | 4.1 |

最初の差分は NULL です。3 秒時点で 5.5 上がり、4 秒時点で 3.7 下がります。
最初の 4 秒間は平均 3.65、最大 7.8、次の 4 秒間は平均 2.85、最大 4.1 です。
同じ 8 件を使う [SQL 基礎演習](/ja/dbms/getting-started/pump/)も参照してください。

## 次のステップ {#next}

[Neo でダッシュボードと API を作成](/ja/neo/cookbook/manufacturing/#dashboard) · [ほかの SQL 演習](/ja/dbms/cookbook/)
