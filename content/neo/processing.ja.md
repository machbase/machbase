---
title: "TQL と JSH で条件に合う行を探す"
linkTitle: "データ処理"
weight: 40
toc: true
---

約定価格、CPU 使用率、関節角度に同じ抽出条件を適用します。TQL で保存値を読み、JSH で小さい配列を調べて比較します。

{{< sector-links "process" >}}

## 操作例 · ポンプ振動 {#pump}

振動速度が **4 mm/s 以上**の行を抽出します。4 は演習用です。実際の許容値には設備の仕様を使ってください。

## TQL で時刻と値を保持する {#tql}

[収集の演習](/ja/neo/ingestion/)または[準備用 SQL](/ja/neo/storage/) のどちらかで `EDGE_PUMP` を用意します。
新しいタブで **TQL** を選び、[pump-events.tql](/assets/industrial/pump-events.tql) を実行します。

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM EDGE_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME")
FILTER(value(1) >= 4)
CSV()
```

```text
1767225603000000000,7.8
1767225604000000000,4.1
```

`value(0)` はナノ秒の時刻、`value(1)` は振動速度です。`FILTER` が 2 列目を判定し、`CSV()` が該当する 2 行を出力します。
`>= 4` を `>= 5` にすると 7.8 の 1 件だけが残ります。元の 8 件は変わりません。

## JSH で同じ条件を試す {#jsh}

オフラインでは [pump.js](/assets/industrial/pump.js) をダウンロードし、そのディレクトリで `machbase-neo jsh -C @./pump.js` を実行します。

```js
const values = [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6];
const hits = values.filter(v => v >= 4);
console.println(JSON.stringify({ count: hits.length, peak: Math.max(...hits) }));
```

出力は `{"count":2,"peak":7.8}` です。時刻が必要な場合は元の TQL の行を使います。
単位の変換には [MAP](/ja/neo/tql/map/)、集計には [GROUP](/ja/neo/tql/group/)、外部装置との通信には [JSH モジュール](/ja/neo/jsh/modules/)を使います。
