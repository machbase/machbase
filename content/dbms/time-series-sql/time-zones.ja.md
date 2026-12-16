---
type: docs
title: '14.11 タイムゾーン別の分析'
weight: 110
toc: true
---

{{< dbms_since "v9.0.0" >}}

同じ測定でもソウルと UTC で集計日が異なることがあります。`AT TIME ZONE` を使って1行で両方の日時を確認します。

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_DATE('2024-05-06T16:30:00.123456789Z') AT TIME ZONE 'Asia/Seoul' AS seoul,
       TO_DATE('2024-05-07T01:30:00.123456789+09:00') AT TIME ZONE 'UTC' AS utc_time;
```

| seoul | utc_time |
|---|---|
| 2024-05-07 01:30:00.123456789 | 2024-05-06 16:30:00.123456789 |

入力は同じ瞬間を表します。`TO_DATE` は明示された時差を優先します。集計用の DATE は地域変換後に取得します。

| 入力 | AT TIME ZONE の結果 |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |

演算子自体はセッション設定を変更しません。逆方向は[予約日時の変換](../../reference/sql/types/local-timestamp/)を参照してください。

## 存在しない時刻と重複する時刻

```sql
SELECT (TIMESTAMP WITHOUT TIME ZONE '2024-03-10 02:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS spring_utc,
       (TIMESTAMP WITHOUT TIME ZONE '2024-11-03 01:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS fall_utc;
```

ニューヨークで春に飛ばされた 02:30 は移行前の時差で UTC 07:30、秋に重なる 01:30 は移行後の時差で UTC 06:30 になります。最初の 01:30 には `-04:00`
を明示します。
