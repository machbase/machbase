---
title: "保存データをダッシュボードで共有する"
linkTitle: "可視化"
weight: 70
toc: true
---

パネルの時間範囲をサンプルのタイムゾーンに合わせます。分野別のファイルに固定値のプレビューと表から読むダッシュボードが入っています。

{{< sector-links "dashboard" >}}

## 操作例 · ポンプ振動 {#pump}

[最初のダッシュボード](/ja/neo/getting-started/first-dashboard/)では SQL 内の固定値を使いました。
今度は[保存したデータ](/ja/neo/storage/)を読み込むパネルを作り、グラフを比較します。

## TAG テーブルの系列を設定する {#series}

**Dashboard → + → Line** を開き、[Series](/ja/neo/dashboard/chart-setting/) で次の項目を設定します。

| 項目 | 設定 | 目的 |
|---|---|---|
| Table / Tag | `EDGE_PUMP` / `PUMP_07` | 他のポンプの値を除外します。 |
| Time field / Value field | `TIME` / `VALUE` | 横軸を測定時刻にします。 |
| Aggregator | `value` | 8 件の実測値から最大値を確認します。 |
| Alias | `PUMP_07 (mm/s)` | 凡例に設備名と単位を表示します。 |

**TIME** は UTC の 2026-01-01 00:00:00 から 00:00:08 まで、日本時間では 09:00:00 から 09:00:08 までです。
**Apply** で最大値が 7.8 であることを確認し、**Save** でパネルを追加します。
**Switch to typing** では次の SQL でも同じ値を表示できます。

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TIME_MS, VALUE AS VIBRATION
FROM EDGE_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

## 次の班に引き継ぐ {#handoff}

1. [パネル設定](/ja/neo/dashboard/panel/)でダッシュボードの時間範囲を上書きしていないか確認します。
2. 過去の事象は絶対時刻とタイムゾーンを記録します。連続収集では `now`、最終保存時刻を基準にする場合は `last` を選びます。
3. 保存後に[共有](/ja/neo/dashboard/board/)から閲覧用リンクをコピーします。受け取る側もログインが必要です。
4. TAG パネルの **Show Taganalyzer** で区間を分析します。映像があれば[再生時刻を同期](/ja/neo/dashboard/video-panel/)します。
