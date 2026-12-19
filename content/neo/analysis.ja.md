---
title: "時間区間と信号の分析"
linkTitle: "データ分析"
weight: 60
toc: true
---

分足の始値と終値、障害直前の負荷、電力の欠測では時刻の基準が異なります。目的を決めてから必要な区間を選びます。

{{< sector-links "analyze" >}}

## 操作例 · ポンプ振動 {#pump}

振動が**いつ増えたか**は 1 秒ごとの振動速度で、**どの周波数成分を含むか**はより細かく測定した波形で確認します。

## Tag Analyzer で区間を絞る {#interval}

1. [保存の演習](/ja/neo/storage/)を済ませ、**Tag Analyzer → New Chart → Line** を選びます。
2. 演習用 DB、所有者、`EDGE_PUMP` を選択します。Time は `TIME`、Value は `VALUE`、Tag は `PUMP_07` です。
3. [8 秒間の表示例](/ja/neo/getting-started/first-dashboard/#build)に合わせ、**Stat Query** で 2 秒から 4 秒までの 3 点を囲みます。
4. 2.3、7.8、4.1 の平均は約 4.73、全 8 件の平均は 3.25 です。

[Overlap Chart](/ja/neo/tag-analyzer/) では単位と時間軸を確認します。最初に選択したグラフの時間範囲が適用されます。

## FFT で波形を調べる {#spectrum}

1 秒間隔の 8 点から 16 Hz と 32 Hz は識別できません。ここでは**別の合成波形**を使います。
TQL タブで [pump-spectrum.tql](/assets/industrial/pump-spectrum.tql) を実行します。

```js
FAKE(oscillator(freq(16, 1.0), freq(32, 0.5), range('now', '2s', '5ms')))
MAPKEY('PUMP_07')
GROUPBYKEY()
FFT(minHz(1), maxHz(50))
CHART_LINE(size("640px", "320px"), xAxis(0, "Hz"), yAxis(1, "Amplitude"))
```

![合成波形の 16 Hz と 32 Hz 付近のピーク](/images/neo/pump-spectrum.png)

5 ms 間隔で毎秒 200 点、2 秒間の 400 点を 1 グループにまとめて FFT を実行します。
16 Hz と 32 Hz 付近にピークがあり、前者の方が高くなります。
実機の診断には標本間隔、回転数、正常時の基準波形も必要です。

[FFT の詳細](/ja/neo/tql/fft/) · [フィルター](/ja/neo/tql/filters/) · [ベアリングの事例](/ja/neo/showcases/bearing_vib/)
