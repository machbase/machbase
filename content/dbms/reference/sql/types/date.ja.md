---
type: docs
title: 'DATE'
weight: 70
toc: true
---

{{< dbms_since "v9.0.0" >}}

製造日など、暦の日付だけを保存します。`DATE 'YYYY-MM-DD'` の年は4桁、月と日は各2桁で、範囲は 0001-01-01 から 9999-12-31 までです。

```sql
SELECT DATE '2024-02-29', DATE '2024-03-01' - DATE '2024-02-28';
```

2024年はうるう年なので、2月29日と日数差 `2` が返ります。存在しない日付は入力できません。

セッションのタイムゾーンを変えても日付は変わりません。`CAST(d AS DATETIME)` と DATETIME との比較では、セッションの地域の午前0時を使います。DATETIME
の範囲外に変換するとエラーになります。

## 日付の演算と書式

```sql
SELECT DATE '2024-02-29' AS d;
SELECT CAST('2024-05-06' AS DATE) AS d;
SELECT DATE '2024-02-29' + 1 AS d,
       DATE '2024-03-01' - DATE '2024-02-29' AS n;
SELECT DATE '2024-02-28' + 1 AS leap_day,
       DATE '2024-03-01' - DATE '2024-02-28' AS elapsed_days;
SELECT TO_CHAR(DATE '2024-05-06', 'YYYY/MM/DD DAY') AS day_label,
       TO_CHAR(TIME '12:34:56.123456789', 'HH24:MI:SS.mmmuuu') AS clock_label;
```

2024年2月28日に1を加えると2月29日です。日付の差は整数の日数です。`TO_CHAR` の `DAY` は曜日、`DD` は日です。`TO_DATE` は DATETIME を返します。
