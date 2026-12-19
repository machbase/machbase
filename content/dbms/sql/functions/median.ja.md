---
type: dbms
title: MEDIAN
weight: 268
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 有効な測定値を大きさの順に並べ、中央値を求めます。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT MEDIAN(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `20`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

`MEDIAN(value)` は数値式の正確な中央値を返し、`PERCENTILE_CONT(value, 0.5)` と同じ方式で動作します。

```sql
MEDIAN(value)
```

- `value` は数値型である必要があります。
- `NULL` 値は無視します。
- 戻り値の型は `DOUBLE` です。

[設備・イベントのサンプルを準備](/assets/dbms/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms/sql/functions/sample-data/#sensors)

```sql
SELECT MEDIAN(temp_c)
FROM V2F_SENSOR_LOG;
```
