---
type: docs
title: 'TIMESTAMP WITHOUT TIME ZONE'
weight: 90
toc: true
---

{{< dbms_since "v9.0.0" >}}

予約の現地日時には `TIMESTAMP(p) WITHOUT TIME ZONE` を使います。年は0001～9999、小数秒は0～9桁（既定9）です。必要なら地域名を別の列に保存します。

`TIMESTAMP` と `TIMESTAMP WITH TIME ZONE` は DATETIME を意味します。地域を持たない日時に `Z` や時差は付けられません。実際の瞬間を求めるには地域を指定します。

```sql
SELECT CAST('2024-05-07 01:30:00' AS TIMESTAMP WITHOUT TIME ZONE)
       AT TIME ZONE 'Asia/Seoul' AS instant;
```

結果は UTC 5月6日16時30分に相当する DATETIME
です。表示はセッションのタイムゾーンに従います。[逆方向の変換](../../../../time-series-sql/time-zones/)

## 地域ごとの開店予定

```sql
CREATE LOG TABLE MB90_store_hours (
    id INTEGER,
    opens_at TIMESTAMP(3) WITHOUT TIME ZONE,
    zone_name VARCHAR(64),
    written_utc TIMESTAMP WITHOUT TIME ZONE DEFAULT UTC_TIMESTAMP()
);
INSERT INTO MB90_store_hours(id, opens_at, zone_name)
VALUES (1, '2024-05-07 09:00:00.1235', 'Asia/Seoul');
SELECT opens_at,
       (opens_at AT TIME ZONE zone_name) AT TIME ZONE 'UTC' AS opens_utc
FROM MB90_store_hours WHERE id = 1;
```

ソウルの09:00:00.1235は3桁で09:00:00.124です。地域名を指定して瞬間を求め、UTC に変換すると00:00:00.124です。written_utc の既定値は入力時の UTC
日時です。

```sql
SELECT CAST(opens_at AS DATE), CAST(opens_at AS TIME),
       opens_at + INTERVAL '1 month' AS next_month,
       opens_at - TIMESTAMP WITHOUT TIME ZONE '2024-05-07 08:00:00' AS elapsed
FROM MB90_store_hours
WHERE opens_at >= TIMESTAMP WITHOUT TIME ZONE '2024-05-07 00:00:00'
ORDER BY opens_at;
DROP TABLE MB90_store_hours;
```

同じ型で比較、整列、グループ化できます。差は `01:00:00.124` です。期間演算に夏時間は影響しません。DATE は午前0時になり、TIME だけでは日付を決定できません。DATETIME
との明示的 CAST はセッション地域を使います。

日付と時刻の区切りは空白または T で、秒は必須、小数秒は任意です。丸めで9999年を超えるとエラーです。

```sql
SELECT TO_CHAR(TIMESTAMP WITHOUT TIME ZONE '2024-02-29 12:34:56.123456789',
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn') AS stored_value;
```
