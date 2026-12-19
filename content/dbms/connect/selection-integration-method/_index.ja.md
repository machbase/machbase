---
type: dbms
title: 連携方法の選び方
description: アプリの実行場所と結果の扱いを決め、チームが使う言語に適したインターフェースを選びます。
nextstep: connect/concepts-common
weight: 10
toc: true
aliases:
  - /dbms/development-tools-integration/selection-integration-method/
  - /dbms/application-integration/selection-integration-method/
  - /dbms/application-integration/guide-drivers/
  - /dbms-9.0/development-tools-integration/selection-integration-method/
  - /dbms-9.0/application-integration/selection-integration-method/
  - /dbms-9.0/application-integration/guide-drivers/
---

{{< dbms_since >}}

## アプリの目的を決める {#start-with-the-application-s-task}

| 現場での作業 | 推奨方法 | 成功の判断基準 |
|---|---|---|
| 現場装置からの連続測定 | [Append API](/ja/dbms/connect/data-input-load-export/#append) | 送信件数とサーバーの処理結果を照合 |
| 条件別のグラフをダッシュボードに表示 | [プリペアドステートメント](/ja/dbms/connect/concepts-common/#prepared-statement) | タイムゾーン、検索範囲、NULL の扱い、結果型を確認 |
| 1 つの処理内の複数の変更をまとめて確定または取り消し | [TRANSACTION テーブルのトランザクション](/ja/dbms/tables/transaction/transaction/) | 同じ物理接続で開始・終了することを確認 |
| アプリ側の CSV を一括入力 | [machloader](/ja/dbms/reference/command-line-tools/machloader/) | クライアントの入力ファイル、ログ、失敗行を照合 |
| DB サーバーが読み取るファイルを事前に検証 | [VALIDATE COPY](/ja/dbms/ingestion/validate-load/) | 検証後の保存件数 0 と正常・拒否件数を確認 |
| アプリ内でエンジンを使用 | [Embedded API](/ja/dbms/connect/concepts-common/embedded/) | エンジンの初期化、ハンドルの解放、データパスの有効期間を管理 |

例えば生産ラインの入力プログラムとグラフアプリを一緒に作る場合は、入力用に Append 専用接続、グラフ用に読み取り専用接続を割り当てます。収集と長時間のレポート検索を同じ接続で交互に実行しないでください。

<a id="selection-guide-integration-method"></a>

## 選択基準 {#selection-criterion}

| 要件 | 優先して検討する方式 |
|----------|------------------|
| C/C++ ネイティブのコレクター | SQLCLI |
| ODBC マネージャー・DSN ベースのアプリケーション | ODBC |
| Java・Spring | JDBC |
| Python による分析・自動化 | `machbaseapi` |
| C#・VB.NET | .NET Connector |
| Go の収集プログラムとサービス | [neo-client](/ja/dbms/connect/go/)の `database/sql`。旧 v1 の `machgo` と v2 を区別 |
| Node.js・TypeScript バックエンド | `@machbase/ts-client` |
| R 分析環境 | Machbase ODBC ドライバーと RODBC |
| 大きなファイルの一括入力・エクスポート | machloader, csvimport, csvexport |
| 継続的な TAG・LOG の大量入力 | 選択した SDK の Append API |

ブラウザーからポート 5656 に直接接続しないでください。バックエンドで必要なクエリだけを実行し、結果を Web 画面に渡します。[Neo HTTP](/ja/neo/api-http/)と[Neo MQTT](/ja/neo/api-mqtt/)は Neo のサービスです。DBMS のネイティブポートとは区別してください。

## 決定手順 {#how-to-choose}

1. アプリケーションの言語で保守可能な公式ドライバーを選びます。
2. 5656 ポートへの接続、OS とランタイムの互換性を確認します。
3. SQL、プリペアドステートメント、Append、トランザクションの必要な機能を決めます。
4. [SDK 機能のサポート表](/ja/dbms/connect/sdk-support-scope/)で実際のサポート状況を確認します。
5. サンプルデータでタイムスタンプ、NULL、数値、文字列の往復を検証します。
6. 目標の行サイズ・同時接続数・バッチサイズで負荷テストします。

Append ではフラッシュのタイミング、サーバー応答、再接続、失敗行の扱いを実際に使う SDK で確認します。TRANSACTION の DML は明示的トランザクションの対応範囲を確認し、TAG や LOG の Append が同じ単位でロールバックされるとは考えないでください。

<a id="distinction-sdk-api-canonical-owner"></a>

<a id="detailed-documentation-by-topic-ref"></a>

## トピック別の詳細ドキュメント {#detailed-documentation-by-topic}

| 内容 | 詳細ドキュメント |
|------|------|
| SDK のインストール・接続・API・完全なコード | [言語別の最初の検索](/ja/dbms/connect/#sdk) |
| 共通の認証・バインディング・トランザクション・再試行 | [共通の連携概念](/ja/dbms/connect/concepts-common/) |
| SDK 別の機能サポート状況 | [SDK 機能のサポート範囲](/ja/dbms/connect/sdk-support-scope/) |
| SQL・設定・コマンドラインの詳細 | [SQL リファレンス](/ja/dbms/sql/)、[システムリファレンス](/ja/dbms/reference/) |
| 入力・エクスポート方式の選択 | [データの入力とエクスポート](/ja/dbms/connect/data-input-load-export/) |

連携方式を選んだら、該当 SDK ページのインストールと接続例を実行します。機能のサポート状況は、ドキュメントに記載されたバージョンと実際の配布成果物を合わせて確認します。
