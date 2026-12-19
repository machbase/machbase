---
title: "1 分平均電力から電力量を求める"
linkTitle: "電力と電力量"
weight: 20
toc: true
---

電力計から連続する 3 区間の 1 分平均電力 3、6、9 kW を受信しました。各時刻は区間の開始です。
各値に 1/60 時間を掛けて合計します。**TQL** を開きます。

## 実行する {#run}

[power.tql](/assets/industrial/power.tql)

```js
FAKE(csv('00:00,3\n00:01,6\n00:02,9'))
MAPVALUE(1, parseFloat(value(1)) / 60)
GROUP(sum(value(1)))
CSV()
```

## 結果を読む {#result}

各区間の電力量は 0.05、0.10、0.15 kWh で、合計は **0.30 kWh** です。中央の行を除くと 0.20 になります。
欠落した 1 分間の消費量は不明として記録します。不等間隔なら各区間の実際の長さを使います。
[電力量の計算](/ja/dbms/cookbook/energy-total/)と[最大電力](/ja/dbms/cookbook/power-peak/)も参照してください。
