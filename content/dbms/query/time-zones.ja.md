---
type: dbms
title: タイムゾーン別のデータ分析
weight: 110
toc: true
description: 1 つのイベントを複数の地域の時計で表示し、夏時間が切り替わる日を比較します。
aliases:
  - /dbms/time-series-sql/time-zones/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "timezone" "同じ UTC の瞬間を現地時刻で表示" >}}

表示タイムゾーンを `America/New_York` に変更し、11 月 3 日の 2 つの UTC 時刻を順に選びます。現地の時計ではどちらも 01:30 と表示されます。実際には 1 時間の差があります。

| 基準 UTC | ニューヨークの現地時刻 | 適用される UTC オフセット | ソウルの現地時刻 |
|---|---|---|---|
| 2024-11-03 05:30 | 11 月 3 日 01:30 | UTC−04:00 | 11 月 3 日 14:30 |
| 2024-11-03 06:30 | 11 月 3 日 01:30 | UTC−05:00 | 11 月 3 日 15:30 |

現地時刻だけをキーにして結合すると、異なるイベントが同じ時刻に見えることがあります。元の時刻は UTC で保存し、レポートで現地時刻に変換して表示してください。上の図はブラウザーのタイムゾーンデータを使います。計算環境にインストールされたデータの版によって、地域の切り替え規則が異なる場合があります。[サーバーのタイムゾーン情報](/ja/dbms/reference/configuration/configuration-timezone/)も確認してください。

## 同じ瞬間が異なる日付になる場合 {#when-one-instant-falls-on-different-dates}

以下の SQL は実習用のテーブルなしで実行できます。`ALTER SESSION` は現在の接続の設定を変えるため、専用の接続で実行してください。同じ瞬間の測定でも、ソウルと UTC では集計日が異なる場合があります。`AT TIME ZONE` で各地域の時刻を 1 行に並べます。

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

演算子自体はセッション設定を変更しません。逆方向は[予約日時の変換](/ja/dbms/sql/types/local-timestamp/)を参照してください。

## 存在しない時刻と重複する時刻 {#skipped-and-repeated-hours}

```sql
SELECT (TIMESTAMP WITHOUT TIME ZONE '2024-03-10 02:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS spring_utc,
       (TIMESTAMP WITHOUT TIME ZONE '2024-11-03 01:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS fall_utc;
```

ニューヨークで春に飛ばされる 02:30 は切り替え前のオフセットで解釈され、UTC の 07:30 になります。秋に 2 回現れる 01:30 は切り替え後のオフセットが適用され、UTC の 06:30 になります。1 回目の 01:30 を記録するには、`2024-11-03T01:30:00-04:00` のようにオフセット付きの時刻を `TO_DATE` で読み取ります。

期間ごとのレポートには[現地の暦の起点](/ja/dbms/query/sample/alignment/)を指定し、稼働時間は[実際の経過時間](/ja/dbms/query/date-arithmetic/)で計算します。最後に専用の接続を閉じるか、セッションのタイムゾーンを元に戻してください。

## 異なる日付・時刻型の比較 {#mixed-time}

9.0 Standard では `DATE`、`TIMESTAMP WITHOUT TIME ZONE`、`DATETIME` を相互に代入・比較できます。

| 操作 | 基準 |
|---|---|
| DATE → TIMESTAMP | その日の午前 0 時 |
| TIMESTAMP → DATE | 日付のみ |
| DATETIME ↔ DATE / TIMESTAMP | セッションのタイムゾーンで現地時刻と絶対時刻を変換 |
| TIME ↔ DATETIME | 直接比較不可。日付も指定 |

`BETWEEN` と `IN` でも同じタイムゾーンを使います。ニューヨークで 2 回現れる `2024-11-03 01:30` は DATETIME との比較で 2 回目の `06:30 UTC` に一致します。
バッチとダッシュボードで日付を比較する前に、両方の接続のセッションタイムゾーンを揃えます。
