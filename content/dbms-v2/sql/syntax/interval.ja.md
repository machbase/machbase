---
type: dbms-v2
title: INTERVAL と日付・時刻の演算
weight: 460
toc: true
description: 暦上の 1 か月・1 日と経過時間を区別し、日付をまたぐ時刻計算と結果の型を確認します。
original: /ja/dbms/reference/sql/syntax/interval/
---

{{< dbms_since "v9.0.0" >}}

定期点検日を 1 か月遅らせたり、交代勤務の終了時刻に 2 時間を加えたりするには `INTERVAL` を使います。単位なしの `INTERVAL '90'` は 90 秒、`INTERVAL '01:30'` は 1 時間 30 分です。90 分を指定するなら `INTERVAL '90 minutes'` のように単位を付けてください。

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month' AS month_end,
       TIME '23:30' + INTERVAL '2 hours' AS next_time;
```

うるう年の 1 月 31 日の 1 か月後は 2 月 29 日です。TIME は午前 0 時をまたぐと 01:30 に戻ります。

| 式 | 結果 |
|---|---|
| DATETIME ± INTERVAL | DATETIME |
| DATE ± INTERVAL | DATETIME |
| TIME ± INTERVAL | TIME(9) |
| INTERVAL ± INTERVAL | INTERVAL |
| INTERVAL × n, INTERVAL / n | INTERVAL |

DATE はセッションのタイムゾーンの午前 0 時から始まります。複合期間は月、日、経過時間の順に適用します。TIME では月と日の成分を無視します。[夏時間の切り替え日の計算](/ja/dbms-v2/query/date-arithmetic/)

## 期間の入力と単位 {#duration-literals-and-units}

単位の大文字と小文字は区別しません。月は mon、分は m です。同じ単位はまとめて入力し、成分ごとに符号を指定できます。

```sql
SELECT INTERVAL '90 minutes' AS elapsed;
SELECT INTERVAL '1 month -2 days 3 hours' AS mixed;
SELECT INTERVAL '2 months 3 days 04:05:06.123456789' AS span;
SELECT INTERVAL '1 yr 2 mons 1 w 1 d 2 h 30 min 3 s 1 ms 2 us 3 ns' AS span;
```

| 単位 | 表記 |
|---|---|
| 年 | year, years, yr, yrs |
| 月 | month, months, mon, mons |
| 週 | week, weeks, w |
| 日 | day, days, d |
| 時間 | hour, hours, hr, hrs, h |
| 分 | minute, minutes, min, mins, m |
| 秒 | second, seconds, sec, secs, s |
| ms | millisecond, milliseconds, ms |
| µs | microsecond, microseconds, us |
| ns | nanosecond, nanoseconds, ns |

```sql
SELECT INTERVAL '1-2' YEAR TO MONTH AS months,
       INTERVAL '1 02:30:00.123' DAY TO SECOND AS span;
SELECT INTERVAL '90' AS seconds_only, INTERVAL '01:30' AS hour_minute,
       INTERVAL '25:00:00' AS long_span, INTERVAL '1' HOUR AS one_hour;
```

`1-2` は 1 年 2 か月です。時間は 24 を超えられます。分は 0～59 で、秒が正確に 60 なら繰り上げ、60 超はエラーです。従来の固定長表記 `INTERVAL 1 HOUR` も使えます。

```sql
SELECT INTERVAL '0.1 second', INTERVAL '0.123456 second',
       INTERVAL '0.123456789 second';
SELECT INTERVAL '1.5 years', INTERVAL '1.5 months',
       INTERVAL '1.5 weeks', INTERVAL '1.5 days';
```

年の小数部は月に換算して丸めます。月の端数は 30 日、日の端数は 24 時間で換算します。1.5 か月は 1 か月 15 日、1.5 週は 10 日 12 時間です。小数秒は 9 桁までです。

## 演算と結果型 {#arithmetic-and-result-types}

```sql
SELECT INTERVAL '1 month' + INTERVAL '2 days';
SELECT INTERVAL '1 day' - INTERVAL '24 hours';
SELECT -INTERVAL '23:00:00';
SELECT 3 * INTERVAL '5 minutes', INTERVAL '1 day' * 0.5,
       INTERVAL '1 hour' / 2;
```

夏時間の切り替え日には、翌日の同じ現地時刻まで 23 時間または 25 時間かかる場合があります。そのため暦上の 1 日から 24 時間を引くと `1 day -24:00:00` が残ります。倍率の計算では月と日の整数部分を 0 方向に切り捨て、残りを小さい単位に換算してナノ秒で丸めます。指定できるのは有限の数値だけです。

```sql
SELECT CAST('1 mon -2 days +03:00:00' AS INTERVAL) AS span;
SELECT CAST(NULL AS INTERVAL) IS NULL AS is_missing;
SELECT TIME '12:00' + (TIME '01:00' - TIME '23:00') AS t;
```

式内では期間として演算し SELECT の最終結果は VARCHAR です。ビュー、CTE、派生テーブルの文字列は CAST
で戻します。期間自体の比較、整列、グループ化には対応しません。同じ基準日に加算した結果を比較します。

### 日付と時刻を結合する順序 {#order-of-date-and-time-operations}

```sql
SELECT DATE '2024-05-06' - TIME '01:00' AS previous_hour,
       TIME '11:00' + DATE '2024-05-06' AS meeting;
SELECT DATE '2024-05-06' + TIME '23:30' + INTERVAL '2 hours' AS finish_at,
       DATE '2024-05-06' + (TIME '23:30' + INTERVAL '2 hours') AS same_day;
SELECT TIME '00:30' - INTERVAL '1 hour' AS previous,
       TIME '10:00' + INTERVAL '1 month 1 day 2 hours' AS hours_only,
       TIME '01:00' - TIME '23:00' AS elapsed;
SELECT TIME '10:30:00.123456' + INTERVAL '0.000000789 second';
SELECT CAST(TIME '10:30:00.1' + INTERVAL '0.12356 second' AS TIME(3));
SELECT CAST(NULL AS TIME) + INTERVAL '1 hour',
       TIME '01:00' - CAST(NULL AS TIME);
```

| 計算順序 | 5 月 6 日 23:30 に 2 時間を加えた結果 |
|---|---|
| `DATE + TIME + INTERVAL` | 日付を先に付けて DATETIME で計算。5 月 7 日 01:30 |
| `DATE + (TIME + INTERVAL)` | 時刻だけを先に計算し、午前 0 時で折り返す。5 月 6 日 01:30 |

日付をまたぐ夜勤の記録には最初の順序を使います。TIME 同士の差は符号付きの期間です。TIME 同士を足したり、期間から TIME を引いたりはできません。NULL は結果にも伝わります。

### 不正な件数と期間 {#invalid-counts-and-durations}

先頭の 2 文は[行数と開始位置](/ja/dbms-v2/sql/syntax/select-syntax/)の指定が誤っている例です。残りは INTERVAL の分の範囲、単位の重複、0 による除算のエラーです。順にエラー 2852、2853、2854、2855、2856 が発生します。1 文ずつ確認してください。

```sql
SELECT 1 FETCH FIRST -1 ROWS ONLY;
SELECT 1 OFFSET -1;
SELECT INTERVAL '01:60:00';
SELECT INTERVAL '1 hour 2 hours';
SELECT INTERVAL '1 day' / 0;
```

件数、分の範囲、単位の重複、0 による除算を修正した例です。

```sql
SELECT 1 FETCH FIRST ROW ONLY;
SELECT 1 OFFSET 0;
SELECT INTERVAL '2 hours';
SELECT INTERVAL '3 hours';
SELECT INTERVAL '1 day' / 2;
```
