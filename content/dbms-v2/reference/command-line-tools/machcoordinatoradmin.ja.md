---
type: dbms-v2
title: "machcoordinatoradmin"
description: "Coordinator プロセスの状態とクラスタ全体の状態を区別し、役割別の管理コマンドを確認します。"
nextstep: operations/admin/cluster
weight: 80
toc: true
original: /ja/dbms/reference/command-line-tools/machcoordinatoradmin/
---

{{< dbms_since >}}

Cluster Edition の管理ツールです。Coordinator のインストールホームでコマンドを実行します。同じホストに別のロールがあってもシェルと環境変数を分けてください。

## 状態確認から始める {#start-with-a-status-check}

以下は[クラスタのインストール例](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin)の Coordinator ホームを使う場合です。最初のコマンドのパスを実際のインストール環境に合わせます。

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
"$MACHBASE_COORDINATOR_HOME/bin/machcoordinatoradmin" -e
```

| 対象 | オプション | 結果の解釈 |
|---|---|---|
| ローカルの Coordinator | `-e` | ローカルプロセスの状態と PID を確認 |
| 全ノード | `--cluster-status` | 登録済みノードとロール別の状態を照合 |
| Deployer を含む詳細な状態 | `--cluster-status-full --verbose` | 目標状態、実際の状態、複製経路を確認 |
| 個別のノード | `--list-node=node` | 指定するノードのアドレスとインストールホームを確認 |
| 登録済みパッケージ | `--list-package` | 変更対象のノードが使用するパッケージ名を確認 |

`-e` が成功しても、Broker 経由の SQL と Warehouse の複製状態は[インストールの検証](/ja/dbms-v2/operations/install/validation-checklist/#cluster)で個別に確認します。状態変更コマンドは現在のクラスタを確認し、保守の影響と復旧方法を検討してから使ってください。

## オプション一覧 {#options}

```bash
machcoordinatoradmin -h
```

### 基本管理オプション {#basic-administration}

| オプション | 説明 |
|------|------|
| `-u`, `--startup` | Coordinator プロセスの起動 |
| `-s`, `--shutdown` | Coordinator プロセスの正常終了 |
| `-k`, `--kill` | Coordinator プロセスの強制停止 |
| `-c`, `--createdb` | Coordinator メタデータの作成 |
| `-d`, `--destroydb` | Coordinator のメタデータとパッケージファイルの削除 |
| `-e`, `--check` | Coordinator プロセスが実行中か確認 |
| `-i`, `--silent` | バナーを表示せずに実行 |
| `--home-path=path` | Machbase ホームパスの指定 |

### 設定参照オプション {#configuration-queries}

| オプション | 説明 |
|------|------|
| `--configuration[=name]` | 設定のキーと値を表示。特定キーのみの表示も可能 |
| `--configure[=name]` | システムプロパティの一覧または指定したプロパティを表示 |

### クラスタ状態の制御 {#cluster-state-control}

| オプション | 説明 |
|------|------|
| `--activate` | クラスタ状態を Service へ変更 |
| `--deactivate` | クラスタ状態を Deactivate へ変更 |
| `--cluster-status` | クラスタの各ノードの状態概要を表示 |
| `--cluster-status-full` | クラスタの各ノードの詳細状態を表示 |
| `--cluster-node` | クラスタ情報を表示 |
| `--verbose` | 状態表示に Deployer の状態を含める |

### パッケージ管理 {#package-management}

| オプション | 説明 |
|------|------|
| `--list-package[=package]` | 登録済みパッケージ一覧を表示。特定パッケージのみの表示も可能 |
| `--add-package=package` | パッケージの追加 |
| `--remove-package=package` | パッケージの削除 |

### ノード管理 {#node-management}

| オプション | 説明 |
|------|------|
| `--list-node[=node]` | ノード情報一覧を表示 |
| `--add-node=node` | ノードの追加 |
| `--remove-node=node` | ノードの削除 |
| `--attach-node=node` | 既存ノードをクラスタのメタデータに接続 |
| `--detach-node=node` | ノードをクラスタのメタデータから切り離す |
| `--upgrade-node=node` | ノードのアップグレード |
| `--startup-node=node` | 特定ノードの起動 |
| `--shutdown-node=node` | 特定ノードの正常終了 |
| `--kill-node=node` | 特定ノードの強制停止 |

### Lookup ノード管理 {#lookup-node-management}

| オプション | 説明 |
|------|------|
| `--startup-lookup` | Lookup ノードの起動 |
| `--shutdown-lookup` | Lookup ノードの終了 |
| `--set-lookup-master=node` | Lookup master ノードの指定 |

### Warehouse のグループ/状態管理 {#warehouse-group-and-state-management}

| オプション | 説明 |
|------|------|
| `--set-group-state=[normal\|readonly]` | 特定 Warehouse グループの状態変更 |
| `--set-warehouse-state=[normal\|scrapped]` | `--node` で指定した Warehouse ノードの状態変更 |
| `--force-restore-warehouse=node` | scrapped 状態の Warehouse ノードを強制復旧 |

### Broker 管理 {#broker-management}

| オプション | 説明 |
|------|------|
| `--deactivate-broker=node` | 指定ノードを inactive 状態へ変更 |
| `--activate-broker=node` | 指定ノードを normal 状態へ変更 |

### スナップショット管理 {#snapshot-management}

| オプション | 説明 |
|------|------|
| `--snapshot-interval=sec` | スナップショット実行間隔（秒）の設定 |
| `--exec-snapshot` | スナップショットの即時実行（`--group` が必要） |
| `--snapshot-recover=node` | 指定ノードをスナップショットから復旧 |
| `--exec-sync=node` | 指定ノードの同期を実行 |
| `--snapshot-clean` | スナップショットの整理 |

### ホストリソース監視 {#monitoring-host-resources}

| オプション | 説明 |
|------|------|
| `--get-host-resource` | 各ノードのホストリソース情報を表示 |
| `--host-resource-enable` | ホストリソース情報の収集開始 |
| `--host-resource-disable` | ホストリソース情報の収集停止 |

### 追加オプション（他のオプションと併用） {#additional-options-for-use-with-other-options}

| 追加オプション | 必須オプション | 説明 |
|----------|----------|------|
| `--file-name=filename` | `--add-package` | パッケージファイル名 |
| `--port-no=portno` | `--add-node`, `--attach-node` | サービスポート番号 |
| `--http-admin-port=portno` | Coordinator/Deployer `--add-node`, `--attach-node` | 管理 REST ポート番号 |
| `--deployer=node` | `--add-node` | Deployer ノード名 |
| `--package-name=name` | `--add-node`, `--upgrade-node` | インストール元のパッケージ名 |
| `--home-path=path` | `--add-node`, `--attach-node` | ノードのインストール先 |
| `--node-type=種類` | `--add-node`, `--attach-node` | データノードには `broker`、`warehouse`、`lookup` を指定。管理ノードの登録はインストール例を参照 |
| `--lookup-type=[master\|slave\|monitor]` | `--add-node`, `--attach-node` | Lookup ノードタイプ |
| `--node=node` | `--set-warehouse-state` | 状態変更の対象ノード |
| `--alias=alias` | `--add-node`, `--attach-node` | ノードのエイリアス |
| `--dbs-path=path` | `--add-node` (Broker/Warehouse) | データベースファイルのパス |
| `--group=groupname` | `--add-node`, `--attach-node`, `--set-group-state`, `--exec-snapshot` | ノードのグループ名 |
| `--replication=host:port` | `--add-node`, `--attach-node` | 該当 Warehouse 自身の複製マネージャーの host:port |
| `--no-replicate` | 新規 Warehouse ノードの登録 | 既存ノードからデータを複製せずに登録。既存グループのレプリカ交換時には安易に使用しない |
| `--primary=host:port` | `-u`, `--startup` | Secondary Coordinator の Primary を指定 |
| `--host=host` | `--get-host-resource` | 特定ホストを指定 |
| `--metric=[cpu\|memory\|disk\|network]` | `--get-host-resource` | 表示するメトリクスの種類 |

## 使用例 {#examples}

以下はそれぞれ独立したコマンドです。照会結果を確認してから必要な操作だけを選びます。シェルの `PATH` に対象 Coordinator の `bin` ディレクトリを含めてください。

### 実行状態を確認する {#check-job-status}

```bash
machcoordinatoradmin -e
```

### クラスタの状態確認 {#checking-cluster-status}

```bash
machcoordinatoradmin --cluster-status
machcoordinatoradmin --cluster-status-full
```

### クラスタの有効化/無効化 {#activating-deactivating-the-cluster}

サービスの有効化には `machcoordinatoradmin --activate` を使います。サービスを停止状態にするのは `machcoordinatoradmin --deactivate` です。両者は逆の操作です。実行の前後に状態とクライアントへの影響を確認してください。

### Warehouse ノードの追加 {#adding-a-warehouse-node}

以下はホスト `192.168.0.32` の例です。IP、グループ、Deployer、パッケージ、ディレクトリを実際の値に置き換えてください。グループを新規作成する場合と、既存の複製グループにノードを追加する場合とでは条件が異なります。[手動デプロイ例](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-lookup-broker-warehouse)のノード登録と複製設定を先に照合し、登録前にデータのパスも確認します。

```bash
machcoordinatoradmin \
  --add-node=192.168.0.32:5401 \
  --node-type=warehouse \
  --deployer=192.168.0.32:5201 \
  --package-name=machbase \
  --home-path=/home/machbase/warehouse_a1 \
  --port-no=5400 \
  --replication=192.168.0.32:5402 \
  --group=Group1 \
  --alias=warehouse-a1 \
  --dbs-path=/data/machbase/warehouse_a1_dbs
```

### ノード一覧の確認 {#listing-nodes}

```bash
machcoordinatoradmin --list-node
machcoordinatoradmin --list-node=192.168.0.32:5401
```

### Warehouse グループを読み取り専用に変更 {#setting-a-warehouse-group-to-read-only}

このコマンドを実行すると対象グループへの書き込みが制限されます。入力クライアントの再試行ポリシーを先に確認してください。

```bash
machcoordinatoradmin --set-group-state=readonly --group=Group1
```

変更結果と作業の完了を確認したら、運用手順に従って `--set-group-state=normal --group=Group1` でサービス状態を元に戻します。

### 設定の参照 {#querying-configuration}

```bash
machcoordinatoradmin --configuration
machcoordinatoradmin --configuration=decision
```

### ホストリソース監視 {#monitoring-host-resources-2}

すでに有効なら状態を変更せず、必要な指標だけを照会します。新たに収集を開始するときは `machcoordinatoradmin --host-resource-enable` を使います。

```bash
machcoordinatoradmin --get-host-resource
machcoordinatoradmin --get-host-resource --metric=cpu
machcoordinatoradmin --get-host-resource --host=192.168.0.33
```

この作業のために一時的に有効にした場合だけ、`machcoordinatoradmin --host-resource-disable` で収集を停止します。
