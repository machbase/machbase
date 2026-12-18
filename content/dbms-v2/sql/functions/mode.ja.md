---
type: dbms-v2
title: MODE
weight: 271
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 最も頻繁に現れる測定値を調べます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT MODE(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `20`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`MODE(value)` は入力集合で最も頻度の高い数値を返します。

```sql
MODE(value)
```

- `value` は数値型である必要があります。
- `NULL` 値は無視します。
- 最頻値が複数あれば、最小の値を返します。
- 戻り値の型は `DOUBLE` です。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT MODE(alarm_code)
FROM V2F_EVENT_LOG;
```
