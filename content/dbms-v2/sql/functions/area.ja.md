---
type: dbms-v2
title: AREA
weight: 208
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 観測値と軸上の位置から区間の面積を求めます。測定値だけを足す SUM とは単位が異なります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT AREA(v, id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `70`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`AREA(y, x)` は数値の `(x, y)` 点からなる曲線の下の面積を正確に計算する集約関数です。

```sql
AREA(y, x)
```

- 両方の引数が数値型である必要があります。
- どちらかが `NULL` の行は無視します。
- 有効な点が 2 つ未満なら結果は `NULL` です。
- 戻り値の型は `DOUBLE` です。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT AREA(power_kw, sample_sec)
FROM V2F_POWER_LOG;
```
