---
type: dbms
toc: true
title: "LEAD で車両の停車時間と平均速度を算出"
weight: 5
domain: "mobility"
description: "GPS 経路から停車と急ブレーキの地点を探します。"
linkTitle: "自動車・物流"
---

{{< dbms_since "v9.0.0" >}} Standard

架空の配送車の位置、速度（km/h）、加速度（m/s²）、ヨーレート（°/s）、累積距離（m）を 10 秒間隔で記録しました。速度は次の記録直前まで続くと仮定します。

[自動車・物流 ZIP](/assets/examples/mobility.zip) · [sample.csv](/assets/examples/mobility/sample.csv) ·
[sample.json](/assets/examples/mobility/sample.json) ·
[setup.sql](/assets/examples/mobility/setup.sql) · [analysis.sql](/assets/examples/mobility/analysis.sql)

ファイルがブラウザーでテキスト表示された場合は ZIP を展開します。日時は 2026-01-01 UTC 基準です。

## サンプルを確認する {#sample}

{{< sector-lab >}}

再生後、40 秒に合わせると 18 km/h と −3.5 m/s² が表示されます。50 秒と 60 秒は速度が 0 で位置も変わりません。80 秒で累積距離は 550 m です。再生は早送りです。

## テーブルとデータの準備 {#load}

`RT_TRIP` の `NAME` は `VAN_01`、`TIME` は観測時刻、`VALUE` は速度（km/h）です。

作成する表は `RT_TRIP`, `RT_TRIP_CHECK` です。`RT_TRIP_CHECK` は Neo の自動化演習でのみ使います。

[クイックスタート](/ja/dbms/getting-started/quick-start/)で用意した**空の演習用 DB** で
[setup.sql](/assets/examples/mobility/setup.sql) を 1 回実行します。Neo で同じ DB に投入済みの場合は[検証](#verify)から始めます。
次の主テーブル定義は準備ファイルに含まれています。

[schema.sql](/assets/examples/mobility/schema.sql) · 主テーブル定義の抜粋

```sql
CREATE TAG TABLE RT_TRIP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    LAT DOUBLE,
    LON DOUBLE,
    ACCEL DOUBLE,
    YAW_RATE DOUBLE,
    ODO_M DOUBLE
);
```

### 結果の検証 {#verify}

[verify.sql](/assets/examples/mobility/verify.sql) の `VAN_01` の結果は **9 件** です。走行距離（m）が **550** であることを確認します。

```sql
SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01';
```

すぐに表示されない場合は `EXEC TABLE_FLUSH(RT_TRIP);` 後に再照会します。件数が多い場合は重複投入を確認し、新しい演習用 DB で 1 通りだけ実行します。

結果表の時刻は UTC です。SQL ツールの[タイムゾーン](/ja/dbms/query/time-zones/)が日本標準時の場合、
最初の観測は 00:00:00 UTC と同じ瞬間の **09:00:00** と表示されます。

## 停車時間と平均速度を求める {#analyze}

[analysis.sql](/assets/examples/mobility/analysis.sql)

```sql
SELECT SUM(DT) AS TOTAL_S,
       SUM(CASE WHEN VALUE = 0 THEN DT ELSE 0 END) AS STOP_S,
       SUM(CASE WHEN VALUE > 0 THEN DT ELSE 0 END) AS MOVE_S,
       MAX(ODO_M) - MIN(ODO_M) AS DIST_M,
       (MAX(ODO_M) - MIN(ODO_M)) * 3.6 / SUM(DT) AS AVG_KMH
FROM (
    SELECT VALUE, ODO_M,
           (TO_TIMESTAMP(T2) - TO_TIMESTAMP(TIME)) / 1000000000 AS DT
    FROM (
        SELECT TIME, VALUE, ODO_M, LEAD(TIME) OVER (ORDER BY TIME) AS T2
        FROM RT_TRIP WHERE NAME = 'VAN_01'
    )
);
```

| TOTAL_S | STOP_S | MOVE_S | DIST_M | AVG_KMH |
|---|---|---|---|---|
| 80 | 30 | 50 | 550 | 24.75 |

`LEAD` で次の時刻を求めて現在時刻を引きます。9 地点の間に 8 区間があります。
0～10 秒と 50～70 秒の停車は計 **30 秒** です。80 秒時点も速度は 0 ですが、次の記録がないため時間は加算しません。
80 秒中の走行は 50 秒、全体の平均速度は `550 m ÷ 80 s × 3.6 = 24.75 km/h` です。距離計がリセットされたら前後を分けて計算します。

## 急加速・急ブレーキ・急旋回の地点 {#detail}

[detail.sql](/assets/examples/mobility/detail.sql)

```sql
SELECT TIME, LAT, LON, VALUE AS KMH,
       CASE WHEN ACCEL >= 3 THEN 1 ELSE 0 END AS FAST_START,
       CASE WHEN ACCEL <= -3 THEN 1 ELSE 0 END AS HARD_BRAKE,
       CASE WHEN ABS(YAW_RATE) >= 25 THEN 1 ELSE 0 END AS SHARP_TURN
FROM RT_TRIP WHERE NAME = 'VAN_01'
  AND (ABS(ACCEL) >= 3 OR ABS(YAW_RATE) >= 25) ORDER BY TIME;
```

| TIME | LAT | LON | KMH | FAST_START | HARD_BRAKE | SHARP_TURN |
|---|---|---|---|---|---|---|
| 00:00:10 | 37.5 | 127.01 | 36 | 1 | 0 | 0 |
| 00:00:30 | 37.50135 | 127.01113 | 54 | 0 | 0 | 1 |
| 00:00:40 | 37.5027 | 127.01113 | 18 | 0 | 1 | 0 |
| 00:01:10 | 37.50315 | 127.01113 | 36 | 1 | 0 | 1 |
| 00:01:20 | 37.50315 | 127.01226 | 0 | 0 | 1 | 0 |

演習では加速度 3 m/s² 以上を急加速（10・70 秒）、−3 m/s² 以下を急ブレーキ（40・80 秒）、ヨーレートの絶対値 25 °/s 以上を急旋回（30・70 秒）とします。
70 秒は 2 条件に該当するため、5 時点に 6 個のフラグが立ちます。加速度は独立したセンサー値です。

## 次のステップ {#next}

[Neo でダッシュボードと API を作成](/ja/neo/cookbook/mobility/#dashboard) · [ほかの SQL 演習](/ja/dbms/cookbook/)
