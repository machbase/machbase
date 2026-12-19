---
title: "データで選ぶ 6 つの演習"
linkTitle: "分野別 Cookbook"
weight: 110
toc: true
---

**どの記録を調べますか。** サンプルを操作し、Neo のダッシュボードで確認します。
同じデータで収集、保存、TQL・JSH、SQL 分析、API、定期実行までを試せます。

[サンプル一式 ZIP](/assets/examples/all.zip) · [同じデータの DBMS 演習](/ja/dbms/cookbook/)

{{< sector-cards >}}

## 短い演習 · ポンプ、電力、モーター、停止信号 {#quick}

ポンプの例は前の演習用テーブルを使います。他の 3 例は TQL に標本を含むのでテーブルは不要です。
例全体を新しいタブに貼り付け、結果を確認してからしきい値を変えます。

| 現場の課題 | ツール | 期待する結果 |
|---|---|---|
| [ポンプの振動が最大になった時刻は？](/ja/neo/cookbook/pump/) | SQL、TQL、Tag Analyzer | 開始 3 秒後に 7.8 mm/s |
| [1 分平均の電力から電力量を求めるには？](/ja/neo/cookbook/power/) | TQL、区間集計 | 3 分間で 0.30 kWh |
| [モーター電流が基準を超えた測定は？](/ja/neo/cookbook/motor/) | TQL のフィルター | 2 件 |
| [設備が停止した時刻は？](/ja/neo/cookbook/stops/) | 状態イベント | 08:02 |

## 自分のデータに適用する {#adapt}

識別子、単位、時刻の精度をサンプルと照合します。[チュートリアル](/ja/neo/tutorials/)で接続とアプリの構成、
[ショーケース](/ja/neo/showcases/)で分野別の活用例を確認できます。保存した行の SQL 分析は [DBMS Cookbook](/ja/dbms/cookbook/)で扱います。
