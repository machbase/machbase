---
type: dbms-v2
toc: true
title: Machbase Neo から DBMS の機能を調べる
weight: 115
description: Web エディターで実行した SQL とアプリが書き込んだデータのテーブルおよび時間範囲を照合します。
---

## 収集から表示までの流れ {#connect-ingestion-to-visualization}

{{< v2-path "Neo と DBMS" "装置のメッセージ" "Neo API" "DBMS のテーブル" "分析 SQL" "ダッシュボード" >}}

| Neo での作業 | DBMS 側で確認する項目 |
|---|---|
| [SQL エディター](/ja/neo/sql/) | [SELECT](/ja/dbms-v2/query/select/)のタイムゾーンとフィルター、[分析 SQL](/ja/dbms-v2/query/)の対応エディション |
| [MQTT](/ja/neo/api-mqtt/) | [TAG](/ja/dbms-v2/tables/tag/)の名前・測定時刻、[LOG](/ja/dbms-v2/tables/log/)の受信時刻 |
| [HTTP API](/ja/neo/api-http/) | [NULL とデータ型](/ja/dbms-v2/sql/types/)、時刻値とエラー応答 |
| [ダッシュボード](/ja/neo/dashboard/) | [SAMPLE BY](/ja/dbms-v2/query/sample/)で区間集計、[SUBSAMPLE](/ja/dbms-v2/query/subsample/)で表示点を選択 |
| [TQL](/ja/neo/tql/) | [ファイルの直接検索](/ja/dbms-v2/files/read/)と集約 SQL の結果項目 |
| [インポートとエクスポート](/ja/neo/import-export/) | [COPY FROM FILE](/ja/dbms-v2/ingestion/copy/)のサーバー側のファイル権限と[拒否された行](/ja/dbms-v2/ingestion/retry/) |
| [JSH](/ja/neo/jsh/) | 戻り値の型と[接続の有効期間](/ja/dbms-v2/connect/concepts-common/) |
| [Neo の運用](/ja/neo/operations/) | [バックアップ対象と復旧の確認](/ja/dbms-v2/architecture/recovery/) |

## Neo で同じ結果が得られないとき {#when-neo-shows-a-different-result}

1. 接続中の Neo のバージョンと、内蔵または接続先 DBMS の実際のバージョンとエディションを確認します。
2. ユーザー、接続先 DB、セッションのタイムゾーン、入力パラメーターをそろえます。
3. SQL が返した元の値と、JSON やグラフで丸められた表示値を区別します。
4. 複数の要求に分けて送信する場合は、同じ接続に依存する一時的な診断ビューを引き続き参照できるかを確認します。

Neo の API と旧バージョンの DBMS の HTTP 機能は別のインターフェースです。[既存連携の移行方法](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)も確認してください。
