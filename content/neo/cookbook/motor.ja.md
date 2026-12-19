---
title: "モーター電流が基準以上の行を探す"
linkTitle: "モーター電流"
weight: 30
toc: true
---

10:00 から 1 分間隔で 2.1、4.2、4.5 A を測定しました。**TQL** で 2 列目を数値に変換し、演習用の基準 4 A 以上の行を残します。

## 実行する {#run}

[motor.tql](/assets/industrial/motor.tql)

```js
FAKE(csv('10:00,2.1\n10:01,4.2\n10:02,4.5'))
FILTER(parseFloat(value(1)) >= 4)
CSV()
```

## 結果を読む {#result}

`10:01,4.2` と `10:02,4.5` が残ります。基準を 4.5 にすると最後の 1 件だけが残ります。
2 点の間も電流が高かったかは判断できません。測定周期を確かめてから[直前値との差](/ja/dbms/cookbook/temperature-delta/)を調べます。
