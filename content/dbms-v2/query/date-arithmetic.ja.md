---
type: dbms-v2
title: 暦の日付と経過時間の計算
weight: 100
toc: true
original: /ja/dbms/time-series-sql/date-arithmetic/
description: 毎日同じ現地時刻に行う点検と、実際に 24 時間稼働した時点を区別します。
---

{{< v2-path "現地時刻の扱い" "入力時刻" "セッションのタイムゾーン" "暦上の期間または経過時間" "表示する地域" >}}

シフトの勤務日ごとに合計する場合は、先に[地域別の時計](/ja/dbms-v2/query/time-zones/)で夏時間の切り替え日を確認してください。

{{< dbms_since "v9.0.0" >}}

現地の正午を起点にすると、次の定期点検と稼働開始からちょうど 24 時間後では計算方法が異なります。次の SQL にテーブルは不要です。セッションのタイムゾーンを変更するため、専用の接続で実行してください。

| 求めたい時刻 | 加算する期間 | ニューヨークの 2024 年 3 月 10 日 | ニューヨークの 2024 年 11 月 3 日 |
|---|---|---|---|
| 翌日の現地の正午 | `INTERVAL '1 day'` | 12 時、23 時間経過 | 12 時、25 時間経過 |
| ちょうど 24 時間稼働した時点 | `INTERVAL '24 hours'` | 13 時 | 11 時 |

どちらの列も前日の正午から計算します。まず春の結果を比べます。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

3 月 10 日は時計を 1 時間進めます。翌日の正午は 23 時間後で、24 時間後は 13 時です。

| tomorrow | elapsed |
|---|---|
| 2024-03-10 12:00:00 | 2024-03-10 13:00:00 |

秋に同じ時刻が 2 回現れる場合は、切り替え後の UTC オフセットを使います。どちらの時点かを指定するには、入力にオフセットを付けてください。実習には専用の接続を使い、終了後に閉じてください。

[INTERVAL](/ja/dbms-v2/sql/syntax/interval/) · [SAMPLE BY](/ja/dbms-v2/query/sample/)

## 月末とうるう年 {#month-ends-and-leap-years}

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month',
       DATE '2023-01-31' + INTERVAL '1 month',
       DATE '2024-03-31' - INTERVAL '1 month';
SELECT DATE '2024-02-29' + INTERVAL '1 year';
SELECT DATE '2024-01-31' + INTERVAL '1 month' + INTERVAL '1 month' AS twice,
       DATE '2024-01-31' + INTERVAL '2 months' AS once_only;
```

移動先の月に同じ日付がない場合は、その月の末日を使います。結果の日付部分を比較しましょう。

| 計算 | 結果の日付 |
|---|---|
| 2024 年 1 月 31 日 + 1 か月 | 2024-02-29 |
| 2023 年 1 月 31 日 + 1 か月 | 2023-02-28 |
| 2024 年 3 月 31 日 − 1 か月 | 2024-02-29 |
| 2024 年 2 月 29 日 + 1 年 | 2025-02-28 |
| 2024 年 1 月 31 日 + 1 か月 + 1 か月 | 2024-03-29 |
| 2024 年 1 月 31 日 + 2 か月 | 2024-03-31 |

月末に点検する場合、2 か月目も最初の日付を基準にするか確認しましょう。いったん 2 月 29 日に調整された日付に 1 か月を加えると、翌月も 29 日になります。

## 夏時間の終了と複合期間 {#end-of-daylight-saving-and-compound-durations}

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
SELECT TO_DATE('2024-11-02 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-11-02 12:00:00') + INTERVAL '24 hours' AS elapsed;
SELECT TO_DATE('2024-03-09 02:30:00') + INTERVAL '1 day'
       = TO_DATE('2024-03-10T07:30:00Z') AS spring_ok;
SELECT TO_DATE('2024-11-02 01:30:00') + INTERVAL '1 day'
       = TO_DATE('2024-11-03T06:30:00Z') AS autumn_ok;
SELECT TO_DATE('2024-02-10 02:30:00') + INTERVAL '1 month 1 day'
       = TO_DATE('2024-03-11T07:30:00Z') AS mixed_ok;
ALTER SESSION SET TIMEZONE = 'UTC';
```

11 月 3 日の正午は前日の正午から 25 時間後です。24 時間後は 11 時です。最後の 3 つの比較結果はすべて真になります。

- `spring_ok` は現地の時計で飛ばされた 02:30 を UTC の 07:30 と解釈します。
- `autumn_ok` は 2 回現れる 01:30 に切り替え後のオフセットを適用し、UTC の 06:30 と解釈します。
- `mixed_ok` では、2 月 10 日にまず 1 か月を足すときに 3 月の切り替えをまたぎます。複合期間は月、日、経過時間の順に適用します。

最後の `ALTER SESSION` はタイムゾーンを UTC に設定します。元のタイムゾーンが UTC 以外なら、設定を元に戻すか実習用の接続を閉じてください。
