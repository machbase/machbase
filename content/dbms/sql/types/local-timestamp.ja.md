---
type: dbms
title: TIMESTAMP WITHOUT TIME ZONE
weight: 90
toc: true
description: 予定表の現地日時を保存し、地域名を指定して実際の時点を求めます。UTC への変換で日付が変わる場合も確認します。
aliases:
  - /dbms/reference/sql/types/local-timestamp/
---

{{< dbms_since "v9.0.0" >}}

{{< sql_syntax name="local-time" >}}

各工場の現地時間で午前 9 時に点検を予約する場合は、日付と時刻を `TIMESTAMP(p) WITHOUT TIME ZONE` で保存し、地域名は別の列に保存します。年は 0001～9999、小数秒の桁数は 0～9 で、デフォルトは 9 です。

| 保存する情報 | 例 | 使用する型 |
|---|---|---|
| 現地の予定 | 5 月 7 日のソウル工場の営業開始時刻 | `TIMESTAMP WITHOUT TIME ZONE` と地域名 |
| 毎日同じ時刻 | 午前 9 時 | [TIME](/ja/dbms/sql/types/time/) |
| センサーが実際に値を送信した瞬間 | UTC の 5 月 7 日 0 時 | `DATETIME` |

`TIMESTAMP` と `TIMESTAMP WITH TIME ZONE` は DATETIME を意味します。地域を持たない日時に `Z` や時差は付けられません。実際の瞬間を求めるには地域を指定します。

```sql
SELECT CAST('2024-05-07 01:30:00' AS TIMESTAMP WITHOUT TIME ZONE)
       AT TIME ZONE 'Asia/Seoul' AS instant;
```

結果は UTC の 5 月 6 日 16 時 30 分に相当する DATETIME です。表示はセッションのタイムゾーンによって変わります。[タイムゾーンを指定した双方向の変換](/ja/dbms/query/time-zones/)を参照してください。

## 地域ごとの営業開始予定 {#opening-schedules-by-region}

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

| 段階 | 結果 |
|---|---|
| 小数秒を 3 桁に丸めて保存 | `2024-05-07 09:00:00.124` |
| `AT TIME ZONE zone_name` | ソウルの午前 9 時に相当する実際の瞬間 |
| `AT TIME ZONE 'UTC'` | `2024-05-07 00:00:00.124` |

`written_utc` は行を挿入した時点の UTC の日付と時刻です。営業開始時刻とは別です。

```sql
SELECT CAST(opens_at AS DATE), CAST(opens_at AS TIME),
       opens_at + INTERVAL '1 month' AS next_month,
       opens_at - TIMESTAMP WITHOUT TIME ZONE '2024-05-07 08:00:00' AS elapsed
FROM MB90_store_hours
WHERE opens_at >= TIMESTAMP WITHOUT TIME ZONE '2024-05-07 00:00:00'
ORDER BY opens_at;
```

翌月の営業開始時刻と経過時間を確認したら、この実習で作成したテーブルだけを削除します。

```sql
DROP TABLE MB90_store_hours;
```

同じ型同士で比較、ソート、グループ化ができます。08:00 との差は `01:00:00.124` です。地域情報を持たないため、期間の計算に夏時間の影響はありません。DATE をこの型に変換すると時刻は午前 0 時になります。TIME だけでは日付は決まりません。DATETIME と直接 CAST で相互変換する場合は、セッションのタイムゾーンを使います。

日付と時刻の区切りは空白または T で、秒は必須、小数秒は任意です。丸めで 9999 年を超えるとエラーです。

```sql
SELECT TO_CHAR(TIMESTAMP WITHOUT TIME ZONE '2024-02-29 12:34:56.123456789',
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn') AS stored_value;
```

## 丸め後の範囲確認 {#round-limit}

`TIME(p)` と `TIMESTAMP(p) WITHOUT TIME ZONE` は、指定した小数秒精度での**丸め後の値**が範囲内に収まる必要があります。
たとえば `23:59:59.9999` は `TIME(3)` で翌日に繰り上がります。範囲外では INSERT と APPEND がともに `ERR-02040` を報告します。APPEND の失敗行と[時刻型の変換](/ja/dbms/query/time-zones/#mixed-time)を確認します。
