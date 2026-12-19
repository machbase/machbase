---
type: dbms
title: LOG の発生時刻と _arrival_time
weight: 100
toc: true
description: 前日のイベントが今日届いたケースを調べ、逆順の時刻が補正または拒否される条件を確認します。
nextstep: tables/log/query-analysis
aliases:
  - /dbms/log-table-usage/arrival-time-model/
  - /dbms-9.0/log-table-usage/arrival-time-model/
---

{{< dbms_since "v8.5.0" >}}

1 月 1 日の午後 11 時に発生したアラームが、通信復旧後の 1 月 2 日午前 10 時 1 分に届きました。どの日付でログを探せばよいでしょうか。
障害発生の報告には **1 月 1 日**、収集の確認には **1 月 2 日**を使います。

| 確認する目的 | 例で使う値 |
|---|---|
| 1 日に現場で発生したイベント | ユーザー列 `event_time` が 1 日 0 時以上、2 日 0 時未満 |
| 2 日の午前 10 時から 10 時 1 分までに収集したログ | `DURATION` で `_arrival_time` の両端の時刻を含める |
| 整理処理の対象範囲 | [保存ポリシー](/ja/dbms/tables/log/operations-lifecycle/)と `_arrival_time` を確認 |

<a id="time-model-arrival-time"></a>

<a id="event-time-and-arrival-time-ref"></a>

## 発生時刻と到着時刻 {#event-time-and-arrival-time}

`event_time`などのユーザー定義 DATETIME 列は、イベントが発生した時刻を表します。自動生成される`_arrival_time`は、LOG の時間範囲アクセスと保持期間に基づく削除の基準です。
省略するとサーバー時刻が使われますが、明示的な入力や時刻逆転の補正もあるため、常に実際のネットワーク受信時刻を表すとは限りません。

DATETIME はナノ秒単位の値を表現します。サーバーの時計が毎回ナノ秒精度で時刻を測定するという意味ではありません。保存後に LOG テーブルの UPDATE で時刻を修正することもできません。

<a id="query-late-events-ref"></a>

## 遅延イベントの検索 {#query-late-events}

<figure class="dbms-figure">
<figcaption>異なる日に発生したアラームが同じ区間に到着した場合</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="イベント 2 は 1 日 23 時に発生し、2 日 10 時 1 分に到着。イベント 1 は 2 日 9 時 59 分に発生し、10 時に到着します。" viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg">
<title>異なる日に発生したアラームが同じ区間に到着した場合</title>
<text x="112" y="31" class="flow-label">記録</text>
<text x="263" y="31" class="flow-label">1 月 1 日</text>
<text x="545" y="31" class="flow-label">1 月 2 日</text>
<rect x="169" y="48" width="188" height="156" rx="8" fill="var(--sand)"/>
<rect x="366" y="48" width="367" height="156" rx="8" fill="var(--mist)"/>
<path d="M361 45 V206" fill="none" stroke="var(--dim)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="93" y="100">イベント 1</text>
<text x="93" y="170">イベント 2</text>
<path d="M435 95 H589 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M252 163 H673 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<circle cx="435" cy="95" r="6" fill="var(--b)"/>
<circle cx="252" cy="163" r="6" fill="var(--a)"/>
<text x="435" y="79">09:59 発生</text>
<text x="593" y="79">10:00 到着</text>
<text x="252" y="147">23:00 発生</text>
<text x="675" y="147">10:01 到着</text>
<text x="470" y="187" class="flow-detail">前日のアラームが到着</text>
<text x="265" y="226" class="flow-label">1 日に発生 · 2 番</text>
<text x="550" y="226" class="flow-label">2 日に到着 · 1、2 番</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>イベント 1</strong><br>1 月 2 日 09:59 発生 → 1 月 2 日 10:00 到着</div>
<div><strong>イベント 2</strong><br>1 月 1 日 23:00 発生 → 1 月 2 日 10:01 到着</div>
<div><strong>結果の比較</strong><br>1 日に発生したのは 2 番、2 日の対象期間に到着したのは 1 番と 2 番</div>
</div>
<p>横の位置はイベントの順序を表します。実習では発生時刻との違いを確認するため、到着時刻も明示します。</p>
</figure>

次の例では、空の実習用テーブルに到着時刻を昇順で指定して挿入します。

```sql
CREATE LOG TABLE ch7_time (
    event_id   INTEGER,
    event_time DATETIME,
    message    VARCHAR(64)
);

INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1,
        TO_DATE('2026-01-02 09:59:00', 'YYYY-MM-DD HH24:MI:SS'), 'normal arrival');
INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 2,
        TO_DATE('2026-01-01 23:00:00', 'YYYY-MM-DD HH24:MI:SS'), 'delayed arrival');

SELECT event_id
  FROM ch7_time
 WHERE event_time >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
   AND event_time <  TO_DATE('2026-01-02', 'YYYY-MM-DD')
 ORDER BY event_id;

SELECT event_id
  FROM ch7_time
 DURATION FROM TO_DATE('2026-01-02 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-02 10:01:00', 'YYYY-MM-DD HH24:MI:SS');
```

発生時刻による検索ではイベント 2 だけが、到着時刻による検索ではイベント 1 と 2 が選択されます。遅れて到着したイベントの発生時刻を変更する必要はありません。

<a id="adjustments-for-out-of-order-timestamps-ref"></a>

## 時刻の逆転と補正 {#adjustments-for-out-of-order-timestamps}

`DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` は直前の到着時刻よりも早い時刻が入力された場合の処理を決めます。Standard Edition での設定ごとの動作を比較してください。

| 値 | 時刻が逆転した入力の処理 |
|---|---|
| 1、既定値（`TRUE`） | 直前に保存した`_arrival_time`より 1ns 大きい値に補正 |
| 0 (`FALSE`) | 時刻逆転エラーとして入力を拒否 |

同じ時刻は逆転に該当しないため、この規則だけで各行の時刻が一意になるわけではありません。同時刻の行にも固定の順序が必要なら、イベント番号などの追加条件を ORDER BY に指定してください。

次は先ほどの実習用テーブルをそのまま使う任意の実習です。先に設定を照会し、値が `TRUE` または 1 の実習環境でだけ実行してください。この例のために運用サーバーの設定を変更しないでください。

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME = 'DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE';
```

`V$PROPERTY` で `TRUE` と表示されれば、下のコメントの設定値 1 に相当します。`FALSE` なら次の入力をスキップしてください。

```sql
-- 設定値 1 で実行します。0 の場合は入力エラーが想定されます。
INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3,
        TO_DATE('2026-01-02 08:59:00', 'YYYY-MM-DD HH24:MI:SS'), 'inverted arrival');

SELECT event_id,
       TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn') AS stored_time
  FROM ch7_time
 ORDER BY event_id;
```

設定値が 1 の場合、イベント 3 の保存時刻は入力した 09:00 ではなく、 `2026-01-02 10:01:00 000:000:001`になります。
発生時刻は入力値のままです。したがって、時刻逆転の「許可」は、過去の時刻を無条件に保持するという意味ではありません。

<a id="data-migration-considerations-ref"></a>

## データ移行時の注意事項 {#data-migration-considerations}

元の`_arrival_time`を保持するには、空の移行先に昇順で入力することが基本です。ソート済みでも、移行先により新しい時刻の行がある場合や、別の入力が割り込む場合は補正やエラーが発生し得ます。
同じテーブルで移行と通常のリアルタイム収集を混在させないでください。

`DURATION`は`event_time`ではなく`_arrival_time`を使用します。タイムゾーンと日付書式を合わせても範囲が異なる場合は、クエリが参照する時間列を再確認してください。
境界と出力順序については、[クエリの実習](/ja/dbms/tables/log/query-analysis/)で説明します。

```sql
DROP TABLE ch7_time;
```

時刻のずれを問い合わせる際は、元の時刻、保存された時刻、該当する設定値をそろえてください。3 つを並べて比較すると、変換と補正のどちらで差が生じたかを切り分けやすくなります。
