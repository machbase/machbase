---
type: docs
title: '14.10 日付と時刻の計算'
weight: 100
toc: true
---

{{< dbms_since "v9.0.0" >}}

毎日正午の点検には暦の1日を足します。機器が24時間稼働した時点には経過時間を足します。ニューヨークの夏時間開始日で違いを確認します。

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

3月10日は時計が1時間進みます。翌日の正午までは23時間で、24時間後は13時です。

| tomorrow | elapsed |
|---|---|
| 2024-03-10 12:00:00 | 2024-03-10 13:00:00 |

秋に同じ時刻が2回現れるときは切り替え後の時差を使います。特定の瞬間を選ぶには時差を明示します。実習用の接続は終了後に閉じます。

[INTERVAL](../../reference/sql/syntax/interval/) · [SAMPLE BY](../sample/)

## 月末とうるう年

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month',
       DATE '2023-01-31' + INTERVAL '1 month',
       DATE '2024-03-31' - INTERVAL '1 month';
SELECT DATE '2024-02-29' + INTERVAL '1 year';
SELECT DATE '2024-01-31' + INTERVAL '1 month' + INTERVAL '1 month' AS twice,
       DATE '2024-01-31' + INTERVAL '2 months' AS once_only;
```

対象月に同じ日がなければ月末になります。2024年1月31日に1か月ずつ2回加算すると2月29日を経て3月29日です。2か月を一度に加算すると3月31日です。

## 夏時間の終了と複合期間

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

11月3日正午は前日の正午から25時間後です。24時間後は11時です。最後の3比較は真で、月、日、経過時間の順に適用します。
