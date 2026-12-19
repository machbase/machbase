---
title: "関数・API・設定の索引"
linkTitle: "リファレンス"
weight: 120
toc: true
---

データから探す場合は分野を選びます。関数名や API 名が分かる場合は下の表から仕様を参照できます。

{{< sector-links "sample" >}}

TQL 関数、JSH モジュール、API、設定を探します。順に学ぶ場合は [Neo の概要](/ja/neo/introduction/)から始めます。

|目的|参照先|
|---|---|
| センサーから受信 | [HTTP](/ja/neo/api-http/) · [MQTT](/ja/neo/api-mqtt/) · [Bridge](/ja/neo/bridges/) |
| HTTP リクエスト | [/db/query](/ja/neo/api-http/query/) · [/db/write](/ja/neo/api-http/write/) · [Watch](/ja/neo/api-http/watch/) · [UI API](/ja/neo/api-http/ui-api/) |
| メッセージ送信 | [MQTT 3.1.1](/ja/neo/api-mqtt/write/) · [MQTT 5](/ja/neo/api-mqtt/writev5/) · [WebSocket](/ja/neo/api-mqtt/mqtt-websocket/) |
| 認証と時刻 | [API tokens](/ja/neo/security/) · [timeformat](/ja/neo/options/timeformat/) · [tz](/ja/neo/options/tz/) |
| TQL 入力・変換・出力 | [SRC](/ja/neo/tql/src/) · [MAP](/ja/neo/tql/map/) · [GROUP](/ja/neo/tql/group/) · [SINK](/ja/neo/tql/sink/) · [SCRIPT](/ja/neo/tql/script/) |
| 分析と可視化 | [FFT](/ja/neo/tql/fft/) · [CHART](/ja/neo/tql/chart/) · [GEOMAP](/ja/neo/tql/geomap/) · [Tag Analyzer](/ja/neo/tag-analyzer/) |
| JSH 開発 | [JSH](/ja/neo/jsh/) · [Globals](/ja/neo/jsh/global/) · [Modules](/ja/neo/jsh/modules/) · [Commands](/ja/neo/jsh/commands/) |
| 外部接続 | [OPC UA](/ja/neo/jsh/modules/opcua/) · [MQTT](/ja/neo/jsh/modules/mqtt/) · [HTTP](/ja/neo/jsh/modules/http/) · [machcli](/ja/neo/jsh/modules/machcli/) |
| 実行と運用 | [Shell](/ja/neo/shell/) · [CLI](/ja/neo/operations/command-line/) · [HCL](/ja/neo/operations/server-config/) · [Timer](/ja/neo/timer/) |
| SQL 実行と構文 | [Neo SQL Editor](/ja/neo/getting-started/sql-editor/) · [DBMS SQL](/ja/dbms/sql/) · [DDL](/ja/dbms/sql/syntax/ddl-syntax/) · [DML](/ja/dbms/sql/syntax/dml-syntax/) |


## 製品ごとの適用範囲 {#scope}

Neo への HTTP 入力は [Neo HTTP API](/ja/neo/api-http/) を参照します。
従来の DBMS HTTP/REST の履歴は [DBMS 互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)で確認します。
`-- env:` は Neo エディターが処理します。SQL 構文は [DBMS リファレンス](/ja/dbms/sql/)で管理します。
