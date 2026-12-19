---
type: dbms
title: LOG の入力と再送処理
weight: 40
toc: true
description: 同じイベントが二重に保存される例を確認し、SQL、Append、ファイル入力のどこから再試行するかを決めます。
nextstep: tables/log/arrival-time-model
aliases:
  - /dbms/log-table-usage/data-input-mutation/
  - /dbms-9.0/log-table-usage/data-input-mutation/
---

{{< dbms_since >}}

コレクターが応答を受け取れず、同じ `evt-001` を再送します。最初の入力をサーバーがすでに処理していれば、LOG には同じ ID で **2 行**が残ります。
再送回数と実際の発生件数を区別するため、元の ID の有効範囲とコレクターの再試行ポリシーを一緒に決めてください。

{{< dbms-path "入力経路の確認" "イベントを 1 件入力" "発生・到着時刻を確認" "同じ ID を再送" "件数を照合" >}}

最初の実習では SQL を使います。続いて[継続収集の Append](#append-transmission-and-error-handling-ref) と[ファイル入力](/ja/dbms/ingestion/)を確認してください。

<a id="original-85-inserting-data"></a>

<a id="sql-insert-ref"></a>

## SQL INSERT {#sql-insert}

```sql
CREATE LOG TABLE ch7_input (
    event_time DATETIME,
    event_id   VARCHAR(32),
    device     VARCHAR(32),
    message    VARCHAR(128)
);

INSERT INTO ch7_input(event_time, event_id, device, message)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        'evt-001', 'DEV-01', 'connection timeout');

SELECT _arrival_time, event_time, event_id, device, message
  FROM ch7_input;
```

結果は 1 行で、`event_time` は固定した発生時刻です。`_arrival_time` を省略したため、入力処理ではサーバー時刻を使います。
既定の設定では時刻が逆転すると補正される場合があり、必ずしも実際の受信時刻とは一致しません。詳しい規則は[時刻モデル](/ja/dbms/tables/log/arrival-time-model/)を確認してください。

同じイベントを再度入力した場合の動作も確認します。

```sql
INSERT INTO ch7_input(event_time, event_id, device, message)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        'evt-001', 'DEV-01', 'connection timeout');

SELECT event_id, COUNT(*) AS received_rows
  FROM ch7_input
 GROUP BY event_id;

DROP TABLE ch7_input;
```

`evt-001`の件数は 2 です。名前が同じでも LOG は重複を除去しません。収集アプリケーションの「送信完了」と、元のイベントを「一度だけ保存すること」は別の問題です。

<a id="choose-an-ingestion-method-ref"></a>

## 入力方法の選択 {#choose-an-ingestion-method}

| 状況 | 最初に検討する方法 | 併せて確認する項目 |
|---|---|---|
| 少量入力・機能確認 | SQL INSERT | 列リスト、型、日付書式 |
| アプリケーションからの継続的な大量入力 | SDK Append | バッファ送信、行単位の失敗、再接続ポリシー |
| クライアントが読み込む CSV | csvimport と machloader | 列マッピング、失敗行ファイル |
| サーバーから読み込めるロード用ファイル | LOAD DATA INFILE | サーバー上のパスとファイルアクセス権限 |

SQL INSERT には文ごとの処理コストがあります。継続的な大量入力には、複数行をまとめて送信する Append API を検討してください。言語別の実行コードは[開発とアプリケーション連携](/ja/dbms/connect/)から選択できます。

<a id="append-transmission-and-error-handling-ref"></a>

## Append の送信とエラー処理 {#append-transmission-and-error-handling}

Appender に行を渡した時点では、データがクライアントバッファに残っている場合があります。使用する SDK の flush・close の動作を確認し、正常終了時だけでなく例外発生時にも、残りのバッファと接続を処理してください。

呼び出しが成功しても、すべての行が保存されたとは限りません。SDK によって、戻り値、エラーコールバック、終了時の成功・失敗件数など、結果の確認方法が異なります。
長さ超過、NULL、日付変換エラーを意図的に含めた小さなバッチで、先に確認することを推奨します。

応答を受け取る前に接続が切れる場合は特に注意が必要です。保存済みのバッチを再送する可能性があるため、元のイベント ID と処理位置を記録してください。LOG の INSERT・Append は、TRANSACTION テーブルのトランザクションの ROLLBACK 対象でもありません。

<a id="file-loading-and-mapping-ref"></a>

## ファイルロードとマッピング {#file-loading-and-mapping}

韓国語・空文字列・NULL・長いメッセージ・異なるタイムゾーンを含むサンプルを用意してください。元のフィールド数と対象列の順序が一致することを確認してから、ファイル全体を処理します。
同じエラーを再分析できるよう、失敗行ファイルとログも保存してください。

コマンド全体は[データ入力・ロード・エクスポート](/ja/dbms/connect/data-input-load-export/)を参照してください。
過去データの移行で`_arrival_time`を保持するには、ソート順と移行先の既存データも確認する必要があります。通常の収集で過去の発生時刻を扱う場合は、別の`event_time`に保存するほうが安全です。

バッチが失敗したら、まず失敗した元の 1 行を確認してください。フィールド値、格納先の型、使用した入力 API を一緒に見ると原因を見つけやすくなります。

## 時差のあるデータの入力 {#input-with-time-zone-offsets}

{{< dbms_since "v9.0.0" >}}

まず Z と明示した時差を確認します。時差のない DATETIME は入力セッションの地域に従います。自動認識で .1 は 100 ミリ秒です。

[ISO 8601](/ja/dbms/sql/functions/datetime/#iso90)
