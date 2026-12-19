---
type: dbms
title: サーバーログの検索と時間別のエラー集計
weight: 90
toc: true
description: web-02 の timeout を探し、同じ時間帯のほかのエラーを調べて重要度別に集計します。
nextstep: tables/log/operations-lifecycle
aliases:
  - /dbms/log-table-usage/patterns-scenarios/
  - /dbms-9.0/log-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

10 時 20 分に `web-02` でデータベースの応答が遅かったという報告が届きました。`timeout` を含むログだけを見ると、同じ時間帯に起きたほかのエラーを見落とすことがあります。

1. [5 件のサンプルと単語インデックス](#storage-log-text-search-logs)を用意します。
2. [特定の単語とレベルでそれぞれ検索](#query-by-error-and-time-range-ref)し、3 番と 4 番の違いを確認します。
3. [時間とレベルごとに集計](#aggregate-by-hour-and-severity-ref-2)して、問題が起きた区間をほかの時間帯と比較します。

<a id="use-cases-log"></a>

<a id="source-events-and-current-state-ref"></a>

## 元のイベントと現在の状態 {#source-events-and-current-state}

LOG にはイベントが発生するたびに新しい行を追加します。機器の現在の名前・場所などの変更可能なマスターデータは LOOKUP に分離できますが、過去の状態も必要なら、その時点の値をイベントに記録するか、履歴を別途設計する必要があります。

セキュリティイベントや処理の追跡にも同じ方法を適用できます。センサー名ごとの計測値の集計が中心なら TAG、業務行の更新やトランザクションが中心なら TRANSACTION を先に検討してください。

<a id="storage-log-text-search-logs"></a>

<a id="create-logs-and-indexes-ref"></a>

## ログとインデックスの作成 {#create-logs-and-indexes}

実行日に依存せず時間条件を比較できるよう、到着時刻を明示します。空のテーブルに昇順で入力する実習です。通常の収集では、元の発生時刻を別の DATETIME 列に保持することを推奨します。

```sql
CREATE LOG TABLE ch7_app (
    event_id INTEGER,
    host     VARCHAR(32),
    level    VARCHAR(16),
    message  TEXT
);
CREATE INDEX ch7_app_message ON ch7_app(message) INDEX_TYPE KEYWORD;

INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        1, 'web-01', 'INFO', 'service started');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:10:00', 'YYYY-MM-DD HH24:MI:SS'),
        2, 'web-01', 'WARN', 'slow response');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:20:00', 'YYYY-MM-DD HH24:MI:SS'),
        3, 'web-02', 'ERROR', 'database timeout');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:30:00', 'YYYY-MM-DD HH24:MI:SS'),
        4, 'web-02', 'ERROR', 'connection refused');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        5, 'web-01', 'INFO', 'normal service');

EXEC TABLE_FLUSH(ch7_app);
EXEC INDEX_FLUSH(ch7_app);
SELECT COUNT(*) AS received_rows FROM ch7_app;
```

入力件数は 5 です。実習を繰り返す前に、最後の DROP まで実行したことを確認してください。単純な再送は重複行につながる場合があります。

<a id="query-by-error-and-time-range-ref"></a>

## エラーと時間帯による検索 {#query-by-error-and-time-range}

```sql
SELECT event_id, host, message FROM ch7_app
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND message SEARCH 'timeout'
 ORDER BY event_id;

SELECT event_id, host, level, message FROM ch7_app
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND level = 'ERROR'
 ORDER BY event_id;
```

最初のクエリは web-02 の 3 番を、2 番目は 3 番と 4 番を選択します。特定の単語から調べ始め、同じホストの同じ時間帯に発生したほかのエラーも確認します。
検索範囲を広げるときは、時間条件をすべて外さず必要な区間だけを広げてください。

<a id="aggregate-by-hour-and-severity-ref"></a>

<a id="aggregate-by-hour-and-severity-ref-2"></a>

## 時間と重大度ごとの集計 {#aggregate-by-hour-and-severity}

```sql
SELECT TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24') AS event_hour,
       level, COUNT(*) AS event_count
  FROM ch7_app
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 GROUP BY TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24'), level
 ORDER BY event_hour, level;
```

| event_hour | level | event_count |
|---|---|---|
| 2026-01-01 10 | ERROR | 2 |
| 2026-01-01 10 | INFO | 1 |
| 2026-01-01 10 | WARN | 1 |
| 2026-01-01 11 | INFO | 1 |

このクエリは元の LOG を読み取って集計します。TAG の ROLLUP を自動的に使用するクエリではありません。データが増えたら、検索区間と実行計画を確認し、事前集計が必要かを別途判断してください。

固定時刻のデータに`DURATION 1 HOUR`を適用しないよう注意してください。この条件は現在時刻を基準にするため、実行日が変わるとサンプルが選択されない場合があります。
運用時の直近ログ検索と、再現用の固定時刻検索を区別してください。

<a id="collection-and-retention-ref"></a>

## 収集と保存の管理 {#collection-and-retention}

継続的な収集は[Append 入力](/ja/dbms/tables/log/data-input-mutation/)を参照して構成できます。長期運用では[保持ポリシー](/ja/dbms/tables/log/operations-lifecycle/)も定めてください。
元のログ、バックアップ、別途作成する集計データでは、必要な保持期間が異なる場合があります。

```sql
DROP TABLE ch7_app;
```

ここまでの結果が一致したら、実際のログ数件でフィールドとメッセージを置き換えてください。収集全体を一度に移行するより、小さなサンプルで同じ問いに答えられるか確認すると、問題を見つけやすくなります。
