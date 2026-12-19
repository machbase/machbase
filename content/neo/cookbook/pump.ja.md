---
title: "保守前のポンプ振動の急上昇を特定する"
linkTitle: "ポンプ振動"
weight: 10
toc: true
---

引き継ぎには平均 3.25 mm/s だけが記録されています。最大値の時刻と前後の測定を保守担当に伝えます。
[演習用データ](/ja/neo/storage/)を用意し、SQL を開きます。

## 実行する {#run}

[pump-peak.sql](/assets/industrial/pump-peak.sql)

```sql
SELECT TO_TIMESTAMP(TIME) AS TS_NS, VALUE
FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
ORDER BY VALUE DESC, TIME LIMIT 1;
```

## 結果を読む {#result}

`1767225603000000000` は 2026-01-01 00:00:03 UTC です。最大値は 7.8 mm/s です。同値なら先の時刻を返します。

{{< pump-signal >}}

[フィルター演習](/ja/neo/processing/)で 4 以上の 2 件を抽出し、[Tag Analyzer](/ja/neo/analysis/) で前後 1 秒を含めます。
2.3 → 7.8 → 4.1 と、5.5 上昇した後 3.7 低下しました。ピークだけで故障原因を特定することはできません。
[ベアリングの事例](/ja/neo/showcases/bearing_vib/)と [SQL 区間分析](/ja/dbms/getting-started/pump/)に進みます。
