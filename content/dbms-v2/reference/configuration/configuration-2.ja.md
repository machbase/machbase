---
type: dbms-v2
title: "Cluster ノードのアドレスとポート"
weight: 20
toc: true
original: /ja/dbms/reference/configuration/configuration-2/
description: "SQL 接続、内部通信、HTTP 管理、レプリケーション用のポートをノードの役割別に調べ、マイクロ秒単位のタイムアウトを確認します。"
nextstep: operations/install/cluster-edition
---

{{< v2-lookup "ノード設定を探す" "例）PORT、Warehouse" >}}

現場の収集プログラムが Broker に接続できない場合は、**収集プログラムの接続先ポート** を確認してください。同じサーバーでクラスタリンクや管理用のポートが開いていても、そこに SQL を送って接続することはできません。

| 操作 | 一緒に確認する設定とロール |
|---|---|
| 収集プログラムやダッシュボードの SQL 接続 | Broker の `PORT_NO` とクライアントが指定したアドレス |
| ノード登録と内部通信 | 登録対象ノードの `CLUSTER_LINK_HOST` と `CLUSTER_LINK_PORT_NO` |
| 管理ツールでの状態確認 | Coordinator と Deployer の `HTTP_ADMIN_PORT` |
| 保存先と複製状態の確認 | Warehouse の `DBS_PATH`、サービスポート、複製マネージャーのポート |
| 参照データの管理 | Lookup ノードのクラスタリンクと役割を [LOOKUP テーブル](/ja/dbms-v2/tables/lookup/)の用途と区別 |

[インストール例](/ja/dbms-v2/operations/install/cluster-edition/)と[ロール別の構成](/ja/dbms-v2/architecture/cluster/)でノードごとのアドレスを照合してください。Coordinator と Deployer はそれぞれのインストールホームの `conf/machbase.conf` を使います。Broker と Warehouse は、登録時に生成されて対象ノードに配布された設定を確認します。1 台で確認した値が全ノードで同じとは限りません。

{{< dbms_since >}}

## Coordinator 設定 {#coordinator-settings}

Coordinator は、クラスタ全体のメタデータとノードの状態を管理します。

| プロパティ | 既定値 | 説明 |
|----------|--------|------|
| `CLUSTER_LINK_HOST` | localhost | Coordinator のクラスタリンク用アドレス。複数ホストで構成する場合はノード間の通信に使う実際のアドレスを明示 |
| `CLUSTER_LINK_PORT_NO` | 3868 | クラスタ内部通信ポート |
| `CLUSTER_LINK_THREAD_COUNT` | 16 | クラスタリンク処理スレッド数 |
| `CLUSTER_LINK_MAX_LISTEN` | 512 | クラスタリンクで待ち受ける接続の最大数 |
| `CLUSTER_LINK_MAX_POLL` | 4096 | クラスタリンクでの poll イベントの最大数 |
| `CLUSTER_LINK_BUFFER_SIZE` | 33554432 | クラスタリンクのバッファーサイズ（バイト）。既定は 32 MB |
| `HTTP_ADMIN_PORT` | 5779 | Coordinator/Deployer 管理 REST ポート |
| `HTTP_THREAD_COUNT` | 2 | 管理 REST リクエスト処理スレッド数 |

管理ポートがファイルの値と異なる場合は、サーバー起動環境の `MACHBASE_HTTP_ADMIN_PORT` も確認してください。有効な数値が指定されていれば環境変数が優先されます。8.7 でサポートが終了した DB の HTTP サービス設定 [HTTP_PORT_NO](/ja/dbms-v2/reference/configuration/configuration/#removed-properties-870) と、クラスタ管理用の `HTTP_ADMIN_PORT` は用途が異なります。

## クラスタリンクのタイムアウト設定 {#cluster-link-timeouts}

以下は **マイクロ秒**（μs）単位です。たとえば 5 秒は `5000000` と入力します。1 回の接続試行の制限時間、失敗後に再試行を続ける期間、すでに開いている接続で応答を待つ時間を区別してください。SQL の実行時間を秒単位で指定する [QUERY_TIMEOUT](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#set-query_timeout) とは別の設定です。

| プロパティ | 既定値(μs) | 説明 |
|----------|-----------|------|
| `CLUSTER_LINK_ACCEPT_TIMEOUT` | 5000000 | accept タイムアウト（5 秒） |
| `CLUSTER_LINK_CHECK_INTERVAL` | 1000000 | 接続状態の確認間隔（1 秒） |
| `CLUSTER_LINK_CONNECT_RETRY_TIMEOUT` | 60000000 | 接続再試行の最大時間（60 秒） |
| `CLUSTER_LINK_CONNECT_TIMEOUT` | 5000000 | 接続タイムアウト（5 秒） |
| `CLUSTER_LINK_HANDSHAKE_TIMEOUT` | 5000000 | ハンドシェイクタイムアウト（5 秒） |
| `CLUSTER_LINK_RECEIVE_TIMEOUT` | 30000000 | 受信タイムアウト（30 秒） |
| `CLUSTER_LINK_SEND_TIMEOUT` | 30000000 | 送信タイムアウト（30 秒） |
| `CLUSTER_LINK_REQUEST_TIMEOUT` | 60000000 | リクエストタイムアウト（60 秒） |
| `CLUSTER_LINK_SESSION_TIMEOUT` | 3600000000 | セッションタイムアウト（1 時間） |
| `CLUSTER_LINK_LONG_WAIT_INTERVAL` | 1000000 | 長時間待機の間隔（1 秒） |
| `CLUSTER_LINK_LONG_TERM_CALLBACK_INTERVAL` | 1000000 | 長期コールバック間隔（1 秒） |

## Broker 設定 {#broker-settings}

Broker はクライアントのクエリを受け付け、Warehouse に分散して処理します。Broker の `machbase.conf` にはサーバー共通の設定とクラスタ設定を指定します。対応するプロパティと既定値はエディションやノードの役割で異なるため、Standard Edition の設定ファイルをそのまま適用しないでください。

| プロパティ | 既定値 | 説明 |
|----------|--------|------|
| `PORT_NO` | 5656 | クライアント接続ポート |
| `QUERY_PARALLEL_FACTOR` | 4 | 並列クエリ処理スレッド数（Cluster の既定値） |
| `CLUSTER_LINK_HOST` | localhost | 登録する Broker のクラスタリンク用アドレスを明示 |
| `CLUSTER_LINK_PORT_NO` | 3868 | デプロイ時に指定した Broker のクラスタ通信ポートを確認 |

## Warehouse 設定 {#warehouse-settings}

Warehouse は実データを保存・処理するノードです。ストレージ設定と併せて次のクラスタ設定を使用します。`DDL_LOCK_TIMEOUT` など Standard Edition 専用のプロパティは、Cluster Edition ではサポートしません。

| プロパティ | 既定値 | 説明 |
|----------|--------|------|
| `PORT_NO` | 5656 | Warehouse のサービスポート |
| `CLUSTER_LINK_HOST` | localhost | 登録する Warehouse のクラスタリンク用アドレスを明示 |
| `CLUSTER_LINK_PORT_NO` | 3868 | デプロイ時に指定した Warehouse のクラスタ通信ポートを確認 |
| `DBS_PATH` | ?/dbs | Warehouse のデータファイル保存先 |

## クラスタの状態確認 {#checking-cluster-status}

Coordinator のシステムプロパティの一覧を表示するには、次のコマンドを使います。先にインストールホームと対象 Coordinator を確認してください。

```bash
machcoordinatoradmin --configure
```

次は Coordinator が管理する構成キー `decision` を選ぶ例です。システムプロパティの一覧に使う `--configure` と、構成キーに使う `--configuration` を区別してください。

```bash
machcoordinatoradmin --configuration=decision
```

## クラスタのポート構成例 {#example-cluster-port-allocation}

以下の 2 つの例ではポートの割り当てが異なります。実際にインストールした構成に合う片方を基準に照合してください。サービス、リンク、HTTP 管理のポートを入れ替えて使うことはできません。

### インストールガイドと同じ構成 {#configuration-from-the-installation-guide}

| 役割 | SQL サービスまたはノードサービス | クラスタリンク | HTTP 管理 | 複製マネージャー |
|---|---:|---:|---:|---:|
| Coordinator | — | 5101 | 5102 | — |
| Deployer | — | 5201 | 5202 | — |
| Lookup | — | 5301 | — | — |
| Broker | 5656 | 5401 | — | — |
| Warehouse | 5500 | 5501 | — | 5502 |

この構成では Broker の登録に 5401、アプリからの SQL 実行に 5656 を使います。`machclusterctl` での Warehouse 複製マネージャーのポート番号は、サービスポート番号に 2 を加えた値です。[ノード登録と状態確認](/ja/dbms-v2/reference/command-line-tools/machcoordinatoradmin/)も参照してください。

### 1 ホストでサービスポートを分ける構成 {#different-service-ports-on-one-host}

従来の単一ホスト例で Broker と 2 台の Warehouse のサービス・リンクポートの組み合わせを維持した構成です。2 台の Warehouse が同じホストにあるので、サービスポートもそれぞれ 5400 と 5500 に分けます。

| ノード | サービスポート | HTTP 管理ポート | クラスタリンクポート | 複製マネージャーのポート |
|---|---:|---:|---:|---:|
| Coordinator | — | 5102 | 5101 | — |
| Deployer | — | 5202 | 5201 | — |
| Broker | 5757 | — | 5301 | — |
| Warehouse-A1 | 5400 | — | 5401 | 5402 |
| Warehouse-A2 | 5500 | — | 5501 | 5502 |

この例では 5301 を Broker のリンクに使います。同じホストに Lookup ノードを追加するとき、最初の例の 5301 をそのまま使うと競合します。Broker に専用の HTTP 管理ポート 5302 は指定しません。表にないノード、ホスト別のアドレス、起動順は [Cluster のインストール手順](/ja/dbms-v2/operations/install/cluster-edition/)で確認してください。
