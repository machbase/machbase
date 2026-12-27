---
type: dbms
title: DATE で暦日を扱う
weight: 70
toc: true
description: 生産日を記録し、うるう年の日数の違い、日付と時刻を組み合わせた結果、セッションタイムゾーンの影響を確認します。
aliases:
  - /dbms/reference/sql/types/date/
---

{{< dbms_since "v9.0.0" >}}

製造日のように、カレンダー上の日付だけを保存します。`DATE 'YYYY-MM-DD'` の年は 4 桁、月と日は 2 桁です。範囲は 0001-01-01 から 9999-12-31 までです。

```sql
SELECT DATE '2024-02-29', DATE '2024-03-01' - DATE '2024-02-28';
```

2024 年はうるう年なので、2 月 29 日と日数差 `2` が返ります。存在しない日付は入力できません。

## 時刻が必要かを判断する {#decide-whether-you-need-a-time-of-day}

| 値 | 表現方法 | 基準 |
|---|---|---|
| 製造日 | `DATE '2024-02-29'` | カレンダー上の日付だけを保存。セッションのタイムゾーンを変更しても同じ日付 |
| 製造日の作業開始 | `DATE '2024-02-29' + TIME '09:00'` | [セッションのタイムゾーンでの日付の開始時刻](/ja/dbms/sql/types/time/#work-plan) |
| 特定の地域での予定 | [TIMESTAMP WITHOUT TIME ZONE](/ja/dbms/sql/types/local-timestamp/) | 地域名と現地の日付・時刻を一緒に記録 |

`CAST(d AS DATETIME)` や DATETIME との比較では、セッションのタイムゾーンの午前 0 時を使います。[DATETIME の表現範囲](/ja/dbms/sql/types/#datetime)を超えると変換に失敗します。たとえば 1900 年の製造日は DATE として読み取れますが、DATETIME には変換できません。

## 日付の演算と書式 {#calendar-arithmetic-and-formatting}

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

| 計算 | 結果 | 型 |
|---|---|---|
| 2 月 28 日 + 1 | 2024-02-29 | DATE |
| 2 月 29 日 + 1 | 2024-03-01 | DATE |
| 3 月 1 日 − 2 月 29 日 | 1 | 日数を表す整数 |
| 3 月 1 日 − 2 月 28 日 | 2 | 日数を表す整数 |

`TO_CHAR` の `DAY` は曜日、`DD` は日付の日を表します。`TO_DATE` は DATETIME を返します。日付だけが必要な場合は、上の `CAST(... AS DATE)` を使ってください。月末の日付に加算する方法は、[月単位の移動と INTERVAL](/ja/dbms/sql/syntax/interval/)を参照してください。

## 日時との比較 {#date-time}

代入や `BETWEEN`、`IN` による比較では[セッションタイムゾーンと変換規則](/ja/dbms/query/time-zones/#mixed-time)を確認します。
