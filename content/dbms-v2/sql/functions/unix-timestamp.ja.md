---
type: dbms-v2
title: UNIX_TIMESTAMP
weight: 329
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: DATETIME から秒単位の Unix 時刻を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT UNIX_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**この入力の結果型**  `UINTEGER`

**期待される結果**  `1`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`UNIX_TIMESTAMP` は時刻を 1970 年 1 月 1 日 00 時 UTC からの経過秒数に変換します。`FROM_UNIXTIME` はこの整数値を DATETIME に変換します。

時差のない文字列は**現在のセッションのタイムゾーン**で解釈します。`2001-01-01` の午前 0 時はソウル（UTC+09:00）なら 978274800、UTC なら 978307200 です。以下はソウル時間の実行記録です。[タイムゾーン別の表示比較](/ja/dbms-v2/query/time-zones/)で違いを確認してください。

```sql
UNIX_TIMESTAMP(datetime_value)
```

```sql
Mach> CREATE table unix_table (c1 int);
Created successfully.

Mach> INSERT INTO unix_table VALUES (UNIX_TIMESTAMP('2001-01-01'));
1 row(s) inserted.

Mach> SELECT * FROM unix_table;
C1
--------------
978274800
[1] row(s) selected.
```
