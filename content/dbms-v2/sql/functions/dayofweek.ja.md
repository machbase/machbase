---
type: dbms-v2
title: DAYOFWEEK
weight: 230
toc: true
hiddenNav: true
funcgroup: 日付と時刻
description: 測定日の曜日番号を取得します。番号と曜日の対応を確認してから営業日の条件を設定してください。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT DAYOFWEEK(TO_DATE('2026-01-05'));
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `1`

2026 年 1 月 5 日は月曜日です。

## 構文と使用条件 {#reference}

{{< v2-cut >}}

DATETIME 値の曜日を整数で返します。

[TO_CHAR (time, 'DAY')](/ja/dbms-v2/sql/functions/to-char/)と意味は同じですが、この関数は整数を返します。

```sql
DAYOFWEEK(date_val)
```

返される整数は、次の表の曜日を表します。

| 戻り値 | 曜日 |
|--|--|
|0|日曜日|
|1|月曜日|
|2|火曜日|
|3|水曜日|
|4|木曜日|
|5|金曜日|
|6|土曜日|
