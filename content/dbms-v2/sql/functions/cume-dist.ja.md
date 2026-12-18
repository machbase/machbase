---
type: dbms-v2
title: CUME_DIST
weight: 224
toc: true
hiddenNav: true
funcgroup: 集約関数
description: しきい値以下の値が全体に占める割合を調べます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT CUME_DIST(v, 20)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `0.75`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`CUME_DIST(value, threshold)` は、`value` が `threshold` 以下の行の累積比率を返します。

```sql
CUME_DIST(value, threshold)
```

- ウィンドウ関数ではなく集約関数です。
- 両方の引数が数値型である必要があります。
- `threshold` は定数である必要があります。
- 戻り値は `0.0` 以上 `1.0` 以下の `DOUBLE` です。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT CUME_DIST(latency_ms, 100)
FROM V2F_API_LOG;
```
