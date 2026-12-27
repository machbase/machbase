---
type: dbms
title: SLOPE
weight: 303
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 測定の順番に対して値がどのように変化するかを直線の傾きで求めます。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT SLOPE(v, id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `12`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

積算値が `9007199254740992` から 1 ずつ増えると、隣り合う値が同じ DOUBLE になることがあります。
小さな変化を調べる場合は LONG または ULONG の原値を渡します。先に DOUBLE に変換するとばらつきや傾きが変わることがあります。

`SLOPE(y, x)` は、数値の `(x, y)` 点に対する線形回帰直線の傾きを計算します。

```sql
SLOPE(y, x)
```

- 両方の引数が数値型である必要があります。
- `NULL` 値は無視します。
- 有効なデータが不足する場合や `x` の分散が 0 の場合、結果は `NULL` です。
- 戻り値の型は `DOUBLE` です。

[設備・イベントのサンプルを準備](/assets/dbms/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms/sql/functions/sample-data/#sensors)

```sql
SELECT SLOPE(temp_c, sample_sec)
FROM V2F_SENSOR_LOG;
```
