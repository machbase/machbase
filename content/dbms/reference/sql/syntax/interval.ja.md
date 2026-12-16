---
type: docs
title: 'INTERVAL と日時演算'
weight: 460
toc: true
---

{{< dbms_since "v9.0.0" >}}

`INTERVAL` は期間を表します。`INTERVAL '6 hours'` のように単位を指定します。`INTERVAL '90'` は90秒、`INTERVAL '01:30'` は1時間30分です。

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month' AS month_end,
       TIME '23:30' + INTERVAL '2 hours' AS next_time;
```

1月31日の1か月後はうるう年の2月29日です。TIME は午前0時を過ぎて 01:30 になります。

| 式 | 結果 |
|---|---|
| DATETIME ± INTERVAL | DATETIME |
| DATE ± INTERVAL | DATETIME |
| TIME ± INTERVAL | TIME(9) |
| INTERVAL ± INTERVAL | INTERVAL |
| INTERVAL × n, INTERVAL / n | INTERVAL |

DATE はセッション地域の午前0時を起点にします。月、日、経過時間の順に適用します。TIME
は月と日を無視します。[夏時間の計算例](../../../../time-series-sql/date-arithmetic/)

## 期間の入力と単位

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

`1-2` は1年2か月です。時間は24を超えられます。分は0～59で、秒が正確に60なら繰り上げ、60超はエラーです。従来の固定長表記 `INTERVAL 1 HOUR` も使えます。

```sql
SELECT INTERVAL '0.1 second', INTERVAL '0.123456 second',
       INTERVAL '0.123456789 second';
SELECT INTERVAL '1.5 years', INTERVAL '1.5 months',
       INTERVAL '1.5 weeks', INTERVAL '1.5 days';
```

年の小数部は月に換算して丸めます。月の端数は30日、日の端数は24時間で換算します。1.5か月は1か月15日、1.5週は10日12時間です。小数秒は9桁までです。

## 演算と結果型

```sql
SELECT INTERVAL '1 month' + INTERVAL '2 days';
SELECT INTERVAL '1 day' - INTERVAL '24 hours';
SELECT -INTERVAL '23:00:00';
SELECT 3 * INTERVAL '5 minutes', INTERVAL '1 day' * 0.5,
       INTERVAL '1 hour' / 2;
```

暦の1日から24時間を引くと `1 day -24:00:00` が残ります。倍率計算は月と日の整数部をゼロ方向に取り、端数を小さい単位に換算してナノ秒で丸めます。有限の値だけ使えます。

```sql
SELECT CAST('1 mon -2 days +03:00:00' AS INTERVAL) AS span;
SELECT CAST(NULL AS INTERVAL) IS NULL AS is_missing;
SELECT TIME '12:00' + (TIME '01:00' - TIME '23:00') AS t;
```

式内では期間として演算し SELECT の最終結果は VARCHAR です。ビュー、CTE、派生テーブルの文字列は CAST
で戻します。期間自体の比較、整列、グループ化には対応しません。同じ基準日に加算した結果を比較します。

### 日付と時刻を結合する順序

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

DATE と TIME を先に足すとセッション基準の DATETIME で5月7日01:30になります。TIME
を先に計算すると午前0時で折り返し5月6日01:30になります。時刻の差は符号付き期間です。時刻同士の加算と期間からの TIME の減算はできません。NULL は伝播します。

### 不正な件数と期間

1文ずつ実行すると順に2852、2853、2854、2855、2856のエラーになります。

```sql
SELECT 1 FETCH FIRST -1 ROWS ONLY;
SELECT 1 OFFSET -1;
SELECT INTERVAL '01:60:00';
SELECT INTERVAL '1 hour 2 hours';
SELECT INTERVAL '1 day' / 0;
```

件数、分の範囲、重複単位、ゼロ除算を修正します。

```sql
SELECT 1 FETCH FIRST ROW ONLY;
SELECT 1 OFFSET 0;
SELECT INTERVAL '2 hours';
SELECT INTERVAL '3 hours';
SELECT INTERVAL '1 day' / 2;
```
