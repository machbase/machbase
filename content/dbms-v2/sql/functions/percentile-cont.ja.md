---
type: dbms-v2
title: PERCENTILE_CONT
weight: 282
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 必要に応じて 2 つの値の間を補間し、連続分位点を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT PERCENTILE_CONT(v, 0.75)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `27.5`

関連項目 · [PERCENTILE_DISC](/ja/dbms-v2/sql/functions/percentile-disc/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

数値入力の正確な分位点を計算する集約関数です。

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

- `value` は数値型である必要があります。
- `ratio` は `0.0` 以上 `1.0` 以下の定数である必要があります。
- `PERCENTILE_CONT` は必要に応じてソート済みの隣接値間を補間します。
- `PERCENTILE_DISC` は対象順位に対応する実際の観測値を選択します。
- 両関数とも戻り値の型は `DOUBLE` です。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS pcont95,
       PERCENTILE_DISC(latency_ms, 0.95) AS pdisc95
FROM V2F_API_LOG;
```
