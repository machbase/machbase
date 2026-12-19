---
type: dbms
title: 日付・時刻関数の選び方
weight: 50
toc: true
description: 文字列の解析、Unix 時刻の変換、区間境界の計算、表示形式の指定を使い分けます。
aliases:
  - /dbms/reference/sql/functions/datetime/
  - /dbms-9.0/reference/sql/functions/datetime/
---

| 入力と目的 | 選択肢 |
|---|---|
| 文字列を DATETIME として読み取る | [TO_DATE](/ja/dbms/sql/functions/to-date/) |
| Unix 時刻のナノ秒数を DATETIME に変換する | [FROM_TIMESTAMP](/ja/dbms/sql/functions/from-timestamp/) |
| Unix 時刻の秒数を DATETIME に変換する | [FROM_UNIXTIME](/ja/dbms/sql/functions/from-unixtime/) |
| 基準時刻を指定した区間 | [DATE_BIN](/ja/dbms/sql/functions/date-bin/) |
| 表示用の文字列 | [TO_CHAR](/ja/dbms/sql/functions/to-char/) |

{{< dbms_since >}}

Machbase の `DATETIME` 型は、1970-01-01 00:00:00 UTC からの経過時間をナノ秒値で内部保存します。日付/時刻関数は、この値を読みやすい形式へ変換したり、算術演算を行ったりします。

[日付と時間区間のサンプルを準備](/assets/dbms/ja/functions/clocks.sql)・[実習範囲と後片付け](/ja/dbms/sql/functions/sample-data/#clocks)

`V2F_UNIX_TABLE` は空の状態で準備されます。INSERT の実行は一度だけにしてください。以下は UTC+09:00 での出力です。

## クイックリファレンス {#quick-reference}

| 関数 | 構文 | 説明 |
|------|------|------|
| SYSDATE / NOW | `SYSDATE`, `NOW` | 現在のシステム時刻を返す |
| [CURRENT_TIMESTAMP, LOCALTIME, UTC_DATE](#clocks) | `CURRENT_TIMESTAMP`, `LOCALTIME(3)`, `UTC_DATE()` | {{< dbms_since "v9.0.0" >}} 時刻と地域の選択 |
| [AT TIME ZONE](/ja/dbms/query/time-zones/) | `expr AT TIME ZONE 'UTC'` | {{< dbms_since "v9.0.0" >}} 現地日時の変換 |
| TO_DATE | `TO_DATE(str [, fmt])` | 文字列を DATETIME へ変換 |
| TO_DATE_SAFE | `TO_DATE_SAFE(str [, fmt])` | 変換失敗時に NULL を返す |
| TO_CHAR | `TO_CHAR(col [, fmt])` | DATETIME を文字列へ変換 |
| ADD_TIME | `ADD_TIME(col, diff)` | 日付/時刻の加減算 |
| DATE_TRUNC | `DATE_TRUNC(unit, col [, count])` | 指定単位で時刻を切り捨て |
| DATE_BIN | `DATE_BIN(unit, count, col [, origin])` | 指定した基準で時刻をバケット化 |
| DAYOFWEEK | `DAYOFWEEK(col)` | 曜日番号を返す（0=日曜日） |
| YEAR / MONTH / DAY | `YEAR(col)`, `MONTH(col)`, `DAY(col)` | 年、月、日を抽出 |
| FROM_UNIXTIME | `FROM_UNIXTIME(unix_ts)` | Unix タイムスタンプ（32 ビット）を DATETIME へ変換 |
| UNIX_TIMESTAMP | `UNIX_TIMESTAMP(col)` | DATETIME を Unix タイムスタンプ（32 ビット）へ変換 |
| FROM_TIMESTAMP | `FROM_TIMESTAMP(ns)` | ナノ秒整数を DATETIME へ変換 |
| TO_TIMESTAMP | `TO_TIMESTAMP(col)` | DATETIME をナノ秒整数へ変換 |

---

## SYSDATE / NOW {#sysdate--now}

現在のシステム時刻を返す疑似列です。`SYSDATE` と `NOW` は同じ値を返します。

```sql
SYSDATE
NOW
```

```sql
Mach> SELECT SYSDATE, NOW;
SYSDATE                         NOW
-------------------------------------------------------------------
2017-01-16 14:14:53 310:973:000 2017-01-16 14:14:53 310:973:000
```

---

## TO_DATE {#to_date}

指定した書式文字列に従って文字列を `DATETIME` 型へ変換します。書式を省略すると、デフォルトの `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn` を使用します。

```sql
TO_DATE(date_string [, format_string])
```

```sql
Mach> SELECT TO_DATE('2014-12-30 11:22:33 444:555:666');
2014-12-30 11:22:33 444:555:666

Mach> SELECT TO_DATE('1999-12-31 13:12:32', 'YYYY-MM-DD HH24:MI:SS');
1999-12-31 13:12:32 000:000:000

Mach> SELECT TO_DATE('1999', 'YYYY');
1999-01-01 00:00:00 000:000:000
```

変換失敗時にエラーではなく NULL を返す `TO_DATE_SAFE()` も提供します。

```sql
Mach> SELECT TO_DATE_SAFE('2016-12-32', 'YYYY-MM-DD');
NULL
```

---

## TO_CHAR (DATETIME) {#to_char-datetime}

`DATETIME` 列の値を指定形式の文字列へ変換します。書式を省略すると、デフォルトの `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn` を使用します。

```sql
TO_CHAR(datetime_col [, format_string])
```

### 書式文字列 {#format-strings}

| 書式指定子 | 説明 |
|------------|------|
| `YYYY` | 4 桁の年 |
| `YY` | 2 桁の年 |
| `MM` | 2 桁の月（`01~12`） |
| `MON` | 月の英語 3 文字略称（JAN, FEB, ...） |
| `DD` | 2 桁の日 |
| `DAY` | 曜日の英語 3 文字略称（SUN, MON, ...） |
| `IW` | ISO 8601 の週番号（`1~53`、月曜日基準） |
| `WW` | 年内の週番号（`1~53`、曜日に依存しない） |
| `W` | 月内の週番号（`1~5`、曜日に依存しない） |
| `HH` | 2 桁の時 |
| `HH12` | 12 時間制の時（`1~12`） |
| `HH24` | 24 時間制の時（`0~23`） |
| `HH2`, `HH3`, `HH6` | 指定単位で時刻を切り捨て |
| `MI` | 2 桁の分 |
| `MI2`, `MI5`, `MI10`, `MI20`, `MI30` | 指定単位で分を切り捨て |
| `SS` | 2 桁の秒 |
| `SS2`, `SS5`, `SS10`, `SS20`, `SS30` | 指定単位で秒を切り捨て |
| `AM` | AM/PM |
| `mmm` | 3 桁のミリ秒（`0~999`） |
| `uuu` | 3 桁のマイクロ秒（`0~999`） |
| `nnn` | 3 桁のナノ秒（`0~999`） |

```sql
Mach> SELECT TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS') FROM V2F_DATETIME_TABLE;
2014-12-30 11:22:33
2013-11-11 01:02:03

Mach> SELECT TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS mmm.uuu.nnn') FROM V2F_DATETIME_TABLE;
2014-12-30 11:22:33 444.555.666
2013-11-11 01:02:03 000.000.000
```

---

## ADD_TIME {#add_time}

`DATETIME` 列に年/月/日/時/分/秒単位の加減算を行います。ミリ秒・マイクロ秒・ナノ秒単位はサポートしません。

```sql
ADD_TIME(column, time_diff_format)
```

`time_diff_format` の形式は `"Year/Month/Day Hour:Minute:Second"` です。各項目は正数または負数で指定できます。

```sql
-- 1年後
Mach> SELECT ADD_TIME(dt, '1/0/0 0:0:0') FROM V2F_TIME_BINS;

-- 1時間1分1秒後
Mach> SELECT ADD_TIME(dt, '0/0/0 1:1:1') FROM V2F_TIME_BINS;

-- 1年1か月1日前
Mach> SELECT ADD_TIME(dt, '-1/-1/-1 0:0:0') FROM V2F_TIME_BINS;
```

---

## DATE_TRUNC {#date_trunc}

`DATETIME` 値を指定時間単位に切り捨てて返します。`count` を指定すると、その倍数単位で切り捨てます。

```sql
DATE_TRUNC(field, date_val [, count])
```

### 対応する時間単位と最大範囲 {#supported-units-and-maximum-ranges}

| 時間単位 | 最大範囲 |
|-----------|----------|
| `nanosecond` (`nsec`) | 1,000,000,000 (1 秒) |
| `microsecond` (`usec`) | 60,000,000 (60 秒) |
| `millisecond` (`msec`) | 60,000 (60 秒) |
| `second` (`sec`) | 86,400 (1 日) |
| `minute` (`min`) | 1,440 (1 日) |
| `hour` | 24 (1 日) |
| `day` | 1 |
| `week` | 1 (日曜日開始) |
| `month` | 1 |
| `year` | 1 |

```sql
-- 秒単位で切り捨て
Mach> SELECT COUNT(*), DATE_TRUNC('second', i2) tm FROM V2F_TIME_BINS GROUP BY tm ORDER BY 2;

-- 2秒単位で切り捨て
Mach> SELECT COUNT(*), DATE_TRUNC('second', i2, 2) tm FROM V2F_TIME_BINS GROUP BY tm ORDER BY 2;

-- 2分単位で切り捨て（DATE_TRUNC('second', time, 120)と同じ）
Mach> SELECT COUNT(*), DATE_TRUNC('minute', ts, 2) tm FROM V2F_TIME_BINS GROUP BY tm;
```

---

## DATE_BIN {#date_bin}

基準時刻 `origin` を基点に、`DATETIME` 値を指定した時間単位と幅のバケットへ割り当てます。`origin` を省略すると、ローカルタイムゾーンの `1970-01-01 00:00:00` を使用します。

```sql
DATE_BIN(field, count, source [, origin])
```

```sql
-- 2時間バケット（指定したorigin基準）
SELECT DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00')) FROM V2F_TIME_BINS ORDER BY time;

-- 3時間バケット（ローカルタイムゾーンの境界基準）
SELECT DATE_BIN('hour', 3, ts) FROM V2F_TIME_BINS ORDER BY ts;
```

---

## DAYOFWEEK {#dayofweek}

`DATETIME` 値の曜日を整数で返します。

```sql
DAYOFWEEK(date_val)
```

| 戻り値 | 曜日 |
|--------|------|
| 0 | 日曜日 |
| 1 | 月曜日 |
| 2 | 火曜日 |
| 3 | 水曜日 |
| 4 | 木曜日 |
| 5 | 金曜日 |
| 6 | 土曜日 |

```sql
SELECT DAYOFWEEK(dt) FROM V2F_TIME_BINS;
```

---

## YEAR / MONTH / DAY {#year--month--day}

入力 `DATETIME` 値から年、月、日を抽出して整数で返します。

```sql
YEAR(datetime_col)
MONTH(datetime_col)
DAY(datetime_col)
```

```sql
Mach> SELECT YEAR(c1), MONTH(c1), DAY(c1) FROM V2F_EXTRACT_TABLE;
year(c1)    month(c1)   day(c1)
---------------------------------
2001        1           1
```

---

## FROM_UNIXTIME / UNIX_TIMESTAMP {#from_unixtime--unix_timestamp}

`FROM_UNIXTIME` は 32 ビットの Unix タイムスタンプ整数を `DATETIME` へ変換します。`UNIX_TIMESTAMP` は逆に `DATETIME` を 32 ビットの Unix タイムスタンプへ変換します。

```sql
FROM_UNIXTIME(unix_timestamp_value)
UNIX_TIMESTAMP(datetime_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671);
1980-01-01 11:11:11 000:000:000

Mach> INSERT INTO V2F_UNIX_TABLE VALUES (UNIX_TIMESTAMP('2001-01-01'));
Mach> SELECT * FROM V2F_UNIX_TABLE;
C1
-----------
978274800
```

---

## FROM_TIMESTAMP / TO_TIMESTAMP {#from_timestamp--to_timestamp}

`FROM_TIMESTAMP` は 1970-01-01 00:00:00 UTC からの経過ナノ秒数を表す整数を `DATETIME` へ変換します。
`TO_TIMESTAMP` は逆に `DATETIME` を同じ基準時点からの経過ナノ秒数の整数へ変換します。

基準時点は UTC+09:00 では 1970-01-01 09:00:00 と表示されます。次の例の日付と時刻は UTC+09:00 基準です。

```sql
FROM_TIMESTAMP(nanosecond_time_value)
TO_TIMESTAMP(datetime_value)
```

```sql
Mach> SELECT FROM_TIMESTAMP(1562302560007248869);
2019-07-05 13:56:00 007:248:869

Mach> SELECT TO_TIMESTAMP(c1) FROM V2F_DATETIME_TBL;
to_timestamp(c1)
-----------------------
1262308210000000000
```

**ナノ秒単位の算術演算例**

```sql
-- 現在時刻の1ms（1,000,000 ns）前
SELECT FROM_TIMESTAMP(SYSDATE - 1000000);
```

## 現在時刻の選択 {#clocks}

以下はタイムゾーンを変更する実習です。専用の接続を使ってください。`UTC` に設定した後で UTC+09:00 の例と比較するには、新しく接続するかセッションのタイムゾーンを `Asia/Seoul` に戻します。

{{< dbms_since "v9.0.0" >}}

明示的なトランザクションでは BEGIN、その他では文の開始時刻を基準にします。値を更新したいタイミングで関数を選びます。

| 関数 | 型 | 基準 |
|---|---|---|
| `CURRENT_TIMESTAMP`, `TRANSACTION_TIMESTAMP()`, `NOW()` | DATETIME | 基準時刻 |
| `STATEMENT_TIMESTAMP()` | DATETIME | 文の開始 |
| `CLOCK_TIMESTAMP()` | DATETIME | 評価時 |
| `CURRENT_DATE`, `LOCALTIME`, `LOCALTIMESTAMP` | DATE, TIME, TIMESTAMP WITHOUT TIME ZONE | セッション地域 |
| `UTC_DATE()`, `UTC_TIME()`, `UTC_TIMESTAMP()` | DATE, TIME, TIMESTAMP WITHOUT TIME ZONE | UTC |

```sql
SELECT CURRENT_TIMESTAMP, TRANSACTION_TIMESTAMP(), NOW(),
       STATEMENT_TIMESTAMP(), CLOCK_TIMESTAMP();
SELECT UTC_DATE(), UTC_TIME(3), UTC_TIMESTAMP(6), LOCALTIMESTAMP;
```

従来の括弧なしの `NOW` と `SYSDATE` は、1 回の実行で最初に読み取った時刻を再利用します。`CURRENT_TIMESTAMP(p)`、`LOCALTIME(p)`、`LOCALTIMESTAMP(p)`、`UTC_TIME(p)`、`UTC_TIMESTAMP(p)` の p には 0～9 を指定し、既定値は 9 です。秒の小数部は丸められます。

### 基準時刻が変わるタイミング {#when-the-reference-time-changes}

```sql
SELECT NOW = SYSDATE AS legacy_same;
SELECT NOW() = CURRENT_TIMESTAMP AS same_instant;
SELECT CURRENT_TIMESTAMP = TRANSACTION_TIMESTAMP() AS same_tx;
SELECT CURRENT_DATE = CAST(CURRENT_TIMESTAMP AS DATE) AS same_day;
SELECT LOCALTIME = CAST(CURRENT_TIMESTAMP AS TIME) AS same_time;
SELECT CURRENT_TIMESTAMP(0), CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(9);
SELECT LOCALTIME(0), LOCALTIME(6), LOCALTIME;
BEGIN;
SELECT CURRENT_TIMESTAMP AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
SELECT NOW() AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
COMMIT;
SELECT CURRENT_TIMESTAMP AS next_start;
```

最初の 5 つの比較は真です。BEGIN 内の 2 つの tx_start は同じで、stmt_start は文ごとに決まります。SAVEPOINT まで戻っても BEGIN の時刻は維持されます。準備時点では時刻が確定せず、同じカーソルの FETCH は新たな実行にはなりません。

指定した精度へ元の値から直接丸めます。LOCALTIME は午前 0 時で折り返し、CURRENT_DATE は丸める前の日付を使います。日付が変わる直前では秒単位に丸めた時点の日付と異なる場合があります。ミリ秒単位には `CURRENT_TIMESTAMP(3)` を使います。CLOCK_TIMESTAMP() はシステム時計の分解能の範囲内で同じ値を返すことがあります。

```sql
ALTER SESSION SET TIMEZONE = 'Asia/Seoul';
SELECT CURRENT_DATE, UTC_DATE(), LOCALTIME, UTC_TIME(3);
SELECT CURRENT_TIMESTAMP, LOCALTIMESTAMP, UTC_TIMESTAMP();
SELECT (UTC_TIMESTAMP() AT TIME ZONE 'UTC') = CURRENT_TIMESTAMP AS same_instant;
```

最後は真です。UTC_TIMESTAMP() を UTC の日時として解釈すると同じ基準時刻になります。

## ISO 8601 と RFC 3339 の入力 {#iso90}

{{< dbms_version_status "changed" "v9.0.0" >}}

日付と時刻は空白または `T` で区切ります。`Z` は UTC、`+09:00` は UTC より 9 時間進んだ地域です。時差を省略するとセッション地域を使います。小数秒は 1～9 桁です。

```sql
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1Z')) -
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00Z')) AS elapsed_ns;
```

差は 100,000,000 ナノ秒です。以前の `.1` が 1 ミリ秒なら `YYYY-MM-DD HH24:MI:SS.mmm` を指定します。現地時刻の末尾に文字 Z を追加していた場合は ISO
入力と書式の両方から削除します。[移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

### 小数秒の表示 {#display-fractional-seconds}

`mmm`、`uuu`、`nnn` は順にミリ秒、マイクロ秒、ナノ秒の部分を表示します。UTC に設定した実習用接続で確認します。

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(TO_DATE('2024-05-06T16:30:00.123456789Z'),
               'YYYY-MM-DD HH24:MI:SS.mmmuuunnn') AS utc_text,
       TO_CHAR(TIME '12:34:56.123456789', 'HH24:MI:SS.mmmuuu') AS clock_text;
```

| utc_text | clock_text |
|---|---|
| 2024-05-06 16:30:00.123456789 | 12:34:56.123456 |

## AT TIME ZONE {#at-zone}

{{< dbms_since "v9.0.0" >}}

`expression AT TIME ZONE zone`

| expression | 結果 |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |
| NULL | NULL |

地域名または固定の時差を指定します。不正な地域名はエラーになり、現在の設定は変わりません。次のように TO_CHAR の第 3 引数を使うと、別の地域の時刻を表示できます。結果は `2024-05-07 01:30:00.123.456.789` です。

```sql
SELECT TO_CHAR(TO_DATE('2024-05-06T16:30:00.123456789Z'),
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn', 'Asia/Seoul') AS label;
```

## 入力書式の選択 {#format90}

{{< dbms_since "v9.0.0" >}}

自動認識では日付と時刻の間に T、t、または空白 1 つを入れます。時刻の直後には Z、z、±HH:MM、±HHMM または±HH を指定できます。時差の時は 00～23、分は 00～59 です。

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00Z')) AS UTC_NS,
       TO_TIMESTAMP(TO_DATE('2024-05-06T16:00:00+09:00')) AS SEOUL_NS;
SELECT TO_CHAR(TO_DATE('2024-05-06T07:00:00.123456Z'),
               'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn') AS T;
SELECT TO_CHAR(
    TO_DATE('06/05/2024 16:07:08', 'DD/MM/YYYY HH24:MI:SS'),
    'YYYY-MM-DD HH24:MI:SS'
) AS formatted_time;
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456Z')) AS auto_ns,
       TO_TIMESTAMP(TO_DATE('2024-05-06 07:00:00 123:456:000 +00:00',
                            'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn TZH:TZM')) AS format_ns;
```

ナノ秒の比較は順に両方とも `1714978800000000000`、`1714978800123456000` です。MM は月、MI は分です。YY
の 00～69 は 2000～2069 年、70～99 は 1970～1999 年です。

```sql
SELECT TO_DATE('2024-05-06 16:00:00 +09:00', 'YYYY-MM-DD HH24:MI:SS TZH:TZM');
SELECT TO_DATE('2024-05-06 16:00:00 +0900',  'YYYY-MM-DD HH24:MI:SS TZHTZM');
SELECT TO_DATE('2024-05-06 16:00:00 +09',    'YYYY-MM-DD HH24:MI:SS TZH');
SELECT TO_DATE('2024-05-06T07:00:00Z',       'YYYY-MM-DDTHH24:MI:SSZ');
```

どの時差表記も同じ UTC の 07 時を表します。秒の小数部は末尾を 0 で埋めてナノ秒に変換します。以下の結果の末尾 9 桁は 100000000、120000000、…、123456789 です。

```sql
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1Z')) AS ns1,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12Z')) AS ns2,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123Z')) AS ns3,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1234Z')) AS ns4,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12345Z')) AS ns5,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456Z')) AS ns6,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1234567Z')) AS ns7,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12345678Z')) AS ns8,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456789Z')) AS ns9;
```

無効な日付、24 時、うるう秒、小数 10 桁以上、+24:00、+09:60、接尾辞の重複は拒否されます。変換では 300、INSERT では 2233 になる場合があります。次の結果は NULL
です。SAMPLE BY の ISO 境界は大文字 T と Z または ±HH:MM を使います。

```sql
SELECT TO_DATE_SAFE('2024-02-30T07:00:00Z');
```

タイムゾーン記号は書式の末尾で一度だけ使います。TZH は符号と 2 桁の時を表します。TZM は分を表し、単独では使えません。入力に空白があれば書式にも入れます。秒の小数部の桁数が一定でない場合は自動認識を使います。
