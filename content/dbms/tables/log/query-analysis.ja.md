---
type: dbms
title: LOG の時間境界、DURATION、機器情報との結合
weight: 50
toc: true
description: 連続区間の WHERE と両端を含む DURATION を比較し、同時刻のイベントを並べて機器名を結合します。
nextstep: tables/log/text-search-keyword-index
aliases:
  - /dbms/log-table-usage/query-analysis/
  - /dbms-9.0/log-table-usage/query-analysis/
---

{{< dbms_since >}}

午前 10 時から正午までのアラームを時間ごとに数えます。午前 11 時ちょうどに 2 件が届きました。両方の区間に 11 時を含めると、この 2 件を二重に数えてしまいます。

| 目的 | 区間の決め方 |
|---|---|
| 連続するレポートで各行を 1 回だけ集計 | 各クエリに[開始を含み終了を除く](#consecutive-intervals-and-time-boundaries-ref)条件を指定 |
| 両端の時刻に到着した記録も確認 | [DURATION](#original-85-select-time-data) で到着時刻の範囲を指定 |
| 同じ時刻の行に一貫した順序を付与 | 到着時刻、イベント番号の順に並べ替え |
| 現在の機器名と対応付け | [LOOKUP との結合](#original-85-simple-join)で未登録の機器が除外されるかを確認 |

<a id="original-85-select-data"></a>

<a id="prepare-example-data-ref"></a>

## 実習データの準備 {#prepare-example-data}

```sql
CREATE LOG TABLE ch7_query (
    event_id INTEGER,
    device   VARCHAR(32),
    value    DOUBLE
);

INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1, 'DEV-01', 10);
INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 2, 'DEV-01', 20);
INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 'DEV-02', 30);
INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 4, 'DEV-02', 40);

SELECT _arrival_time, event_id, device, value
  FROM ch7_query
 ORDER BY _arrival_time, event_id;
```

結果はイベント 1・2・3・4 の順です。イベント 2 と 3 のように同時刻の行もあるため、順序を固定するには、時刻に加えてイベント番号もソート条件に指定します。
この番号は例の中で明示的に管理する値で、LOG の自動的な一意キーではありません。

<a id="consecutive-intervals-and-time-boundaries-ref"></a>

## 連続区間と時間境界 {#consecutive-intervals-and-time-boundaries}

```sql
SELECT event_id, value
  FROM ch7_query
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

イベント 1・2・3 が選択されます。次の区間を 12:00 から始めると、イベント 4 はその区間でのみ集計されます。 `BETWEEN`は両端を含むため、このような連続区間とは意味が異なります。
ユーザー定義の`event_time`を基準に分析する場合も、同じ WHERE パターンを使用できます。

<a id="original-85-select-time-data"></a>

<a id="duration-queries-ref"></a>

## DURATION による検索 {#duration-queries}

```sql
SELECT event_id FROM ch7_query
 DURATION 1 HOUR BEFORE TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;

SELECT event_id FROM ch7_query
 DURATION 1 HOUR AFTER TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;

SELECT event_id FROM ch7_query
 DURATION FROM TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

| クエリ | 時間範囲 | 選択される event_id |
|---|---|---|
| 12:00 以前の 1 時間 | 11:00～12:00、両端を含む | 2, 3, 4 |
| 10:00 以後の 1 時間 | 10:00～11:00、両端を含む | 1, 2, 3 |
| 10:00 から 12:00 まで | 両端を含む | 1, 2, 3, 4 |

`DURATION 1 HOUR`のように基準時刻を省略すると、現在時刻を基準にします。そのため、過去の固定時刻を使う実習にそのまま適用すると、結果が得られない場合があります。
構文上の位置は WHERE の後、GROUP BY・ORDER BY の前です。

DURATION がすべての時間列に適用される条件だと誤解しないでください。DURATION は LOG 専用で、`_arrival_time`を使用します。
TAG の時間列やユーザー定義 DATETIME の条件は WHERE で指定してください。詳細な構文は[相対時間・DURATION リファレンス](/ja/dbms/sql/relative-time/#log-duration)を参照してください。

<a id="scan-direction-and-sorting-ref"></a>

## スキャン方向とソート {#scan-direction-and-sorting}

DURATION の BEFORE は新しい側から、AFTER は古い側から読む方向を指定します。FROM … TO の場合は 2 つの時刻の順序で方向が変わります。
次の例では逆順の範囲と両端に同じ時刻を指定した場合を確認します。

```sql
SELECT event_id FROM ch7_query
 DURATION FROM TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id DESC;

SELECT event_id FROM ch7_query
 DURATION FROM TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

最初の結果は 4、3、2、1 番、同じ時刻を指定した 2 番目の結果は 2、3 番です。ここではスキャン方向にかかわらず ORDER BY を明示して出力順を固定しています。

集計や結合を含む最終結果の順序が必要な場合は、ORDER BY を明示してください。特に LIMIT だけを指定して、どの行が返されるかを推測しないでください。

グローバル設定`TABLE_SCAN_DIRECTION`は他のクエリにも影響する場合があります。画面の出力順序を変えるために、先にサーバー設定を変更しないでください。 [クエリチューニング](/ja/dbms/operations/tuning/performance-query-tuning/)で実行計画を確認してから、必要なアクセス経路を調整してください。

<a id="original-85-simple-join"></a>

<a id="join-with-lookup-ref"></a>

## LOOKUP との結合 {#join-with-lookup}

```sql
CREATE LOOKUP TABLE ch7_query_device (
    device VARCHAR(32) PRIMARY KEY,
    label  VARCHAR(64)
);
INSERT INTO ch7_query_device VALUES ('DEV-01', 'Boiler');
INSERT INTO ch7_query_device VALUES ('DEV-02', 'Pump');

SELECT q.event_id, d.label, q.value
  FROM ch7_query q
  JOIN ch7_query_device d ON q.device = d.device
 WHERE q._arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND q._arrival_time <  TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY q.event_id;
```

結果は`(1, Boiler, 10)`、`(2, Boiler, 20)`、`(3, Pump, 30)`です。LOG と LOOKUP を組み合わせるクエリのため、DURATION の代わりに LOG 列の WHERE 範囲条件を使用します。
この INNER JOIN では、対応するマスターデータがないイベントは結果から除外される点も確認してください。

また、現在の LOOKUP 値を結合しても、過去の機器説明が復元されるわけではありません。履歴が必要なら、その時点の説明をイベントに保存するか、有効期間を持つ履歴を別途設計する必要があります。

```sql
DROP TABLE ch7_query_device;
DROP TABLE ch7_query;
```

件数が期待と異なる場合は、先に時間の境界と結合前の件数を確認してください。条件を 1 つずつ加えると、どこで行が除外されたかを見つけやすくなります。
