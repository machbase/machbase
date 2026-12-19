---
title: "状態イベントから停止区間を確認する"
linkTitle: "設備の停止履歴"
weight: 40
toc: true
---

設備は状態が変わったときにだけイベントを送ります。同じ日、同じタイムゾーンの 3 件を **TQL** で時刻順に読みます。

## 実行する {#run}

[stops.tql](/assets/industrial/stops.tql)

```js
FAKE(csv('08:00,RUN\n08:02,STOP\n08:05,RUN'))
FILTER(value(1) == 'STOP')
CSV()
```

## 結果を読む {#result}

`08:02,STOP` が停止開始です。`FILTER` 行を除いて再実行すると次の RUN は 08:05 です。
停止時間は **3 分間**です。次の RUN がなければ終了未確認とします。
[停止直前の測定](/ja/dbms/cookbook/before-stop/)と[映像の同期](/ja/neo/dashboard/video-panel/)で原因を調べます。
