---
type: dbms-v2
title: QUANTILE
weight: 287
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 0 から 1 までの割合で位置を指定し、分位点を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT QUANTILE(v, 0.5)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `20`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`QUANTILE(value, ratio)` は数値入力の正確な連続分位点を計算します。

```sql
QUANTILE(value, ratio)
```

- `value` は数値型である必要があります。
- `ratio` は `0.0` 以上 `1.0` 以下の定数である必要があります。
- 戻り値の型は `DOUBLE` です。
- `PERCENTILE_CONT` と同じ連続分位点の規則を使用します。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT QUANTILE(cpu_usage, 0.75)
FROM V2F_HOST_METRIC;
```
