---
type: dbms-v2
title: "Cluster Edition のインストールとデプロイ"
description: "3 台のホストに役割とポートを割り当てます。デプロイ方法を一つ選び、Broker への接続とレプリケーションを確認します。"
nextstep: operations/install/validation-checklist
weight: 30
toc: true
original: /ja/dbms/installation-deployment-upgrade/cluster-edition/
---

{{< dbms_since >}}

**アプリケーションは Broker の SQL ポートに接続します。** クラスタの導入と管理は Primary Coordinator で、実データとレプリケーションは Warehouse で確認します。同一ホストで複数の役割を実行できるため、アドレスに加え、役割とポートも分けて記録します。

{{< v2-path "SQL の要求と実行" "SQL クライアント" "Broker に接続" "Warehouse で実行" "Broker が結果を返す" >}}

## 環境に合う手順の選択 {#choose-a-procedure-for-your-environment}

| 状況 | 開始箇所 | 完了の目安 |
|---|---|---|
| 初めて構築するサーバー | [ノードの役割と配置](#overview) | ホストごとの実行ユーザー、ポート、インストール先を決定 |
| `machclusterctl` を含む新規インストール | [YAML による自動デプロイ](#machclusterctl) | 静的検証とインストール計画の確認後に一括起動 |
| 個別の管理ツールで構築 | [手動デプロイ](#manual-machcoordinatoradmin) | 管理ノード、パッケージ、データノードの順に登録 |
| 稼働中のクラスタ | [構成変更](/ja/dbms-v2/operations/admin/cluster/)または[アップグレード](/ja/dbms-v2/operations/install/upgrade/#cluster-edition) | 既存ノードと変更計画を照合 |
| ユーザーが接続できる状態 | [インストールの検証](/ja/dbms-v2/operations/install/validation-checklist/#cluster) | SQL の実行とレプリケーションを個別に確認 |

**自動デプロイと手動デプロイは別々の例です。** 自動デプロイが完了したら手動インストール用のコマンドは実行しないでください。

## ノードの役割 {#node-roles}

| ノード | 役割 |
|------|------|
| **Coordinator** | クラスタメタ情報の管理、ノード状態の監視 |
| **Deployer** | パッケージの配布とノード初期化の中継 |
| **Lookup** | 参照データと検索処理 |
| **Broker** | SQL の解析とクエリの分配、クライアントの接続先 |
| **Warehouse** | 実データの保存とクエリ実行 |

以下の[自動デプロイ例](#machclusterctl-cluster-yaml)では 3 台のホストに Coordinator 2 台、Deployer 3 台、Lookup 2 台（master 1 台、monitor 1 台）、Broker 2 台、Warehouse 2 台を配置します。Warehouse は 2 台とも同じレプリケーショングループに属します。実際のノード数と配置は可用性、処理能力、障害時に必要な残存容量を基に決めます。

## デプロイ方式 {#deployment-methods}

| 方式 | 説明 | 適している場合 |
|------|------|------------|
| [machclusterctl](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl) | cluster.yaml による自動デプロイ | 推奨。新規構築 |
| [手動（machcoordinatoradmin）](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin) | Coordinator コマンドによるノード登録・デプロイ | 細かい制御が必要な場合 |

## インストール手順 {#installation-sequence}

1. [Cluster Edition の構成概要](/ja/dbms-v2/operations/install/cluster-edition/#overview)を理解
2. [環境の準備](/ja/dbms-v2/operations/install/cluster-edition/#preparation-environment-cluster-edition)（SSH 鍵、カーネルパラメーター、NTP）
3. パッケージ・パスと[ライセンス](/ja/dbms-v2/operations/install/pre-install-preparation/#license)の適用方式を準備
4. デプロイ方式を選択してインストール・起動し、ライセンスを確認
5. [インストールの検証](/ja/dbms-v2/operations/install/validation-checklist/)

---

<a id="overview"></a>

## Cluster Edition の構成概要 {#cluster-configuration-overview}

役割を分離した Coordinator、Deployer、Lookup、Broker、Warehouse ノードで構成されます。各ノードの役割と相互関係を理解してからデプロイ計画を立ててください。

### ノードの役割の詳細 {#node-roles-in-detail}

#### Coordinator {#coordinator}

クラスタメタデータ、ノード登録、状態監視を担当します。Primary/Secondary による冗長化を検討してください。稼働中のデータ処理経路と管理経路は分かれていますが、Coordinator 障害時に全 SQL の継続動作が保証されるわけではありません。他ノードの状態とクライアントへの影響も確認し、検証済みの障害対応手順を使用します。

- 設定ファイル `$MACHBASE_COORDINATOR_HOME/conf/machbase.conf`
- 管理ツール `machcoordinatoradmin`
- 主なポート `CLUSTER_LINK_PORT_NO`、`HTTP_ADMIN_PORT`

既定値は `CLUSTER_LINK_PORT_NO=3868` と `HTTP_ADMIN_PORT=5779` です。この例ではポートの競合を避けるため、Coordinator のリンクポートと管理ポートにそれぞれ `5101` と `5102` を明示します。

#### Deployer {#deployer}

Coordinator の指示に従い、各ノードへのパッケージ配布と初期化の仲介を行います。ノードがあるホストごとに一つ配置するか、専用のデプロイサーバーを使います。

- 管理ツール `machdeployeradmin`

#### Lookup {#lookup}

参照データと検索処理のためのノードです。構成に応じて `master`、`monitor`、`slave` の役割を指定します。

#### Broker {#broker}

クライアントの SQL 要求を受け取り、解析して適切な Warehouse へ分配します。通常のアプリケーションは Broker のアドレスに接続します。Warehouse への直接接続はレプリケーション状態の比較など管理診断手順だけで使用し、アプリケーションの接続経路と区別します。Broker の冗長化を推奨します。

- クライアントの接続ポートは既定で 5656

#### Warehouse {#warehouse}

データを保存しクエリを実行します。同じグループの Warehouse 同士でデータを複製します。レプリケーションを使う場合はグループ内の 2 ノードを別々のホストに配置してください。`machclusterctl apply` ではグループごとに最大 2 ノードを指定できます。

### 構成例 {#configuration-illustration}

**自動デプロイ計画**は次の 3 ホストで構成します。同じ IP で実行する役割ごとに、別のホームを使います。

| ホストと IP | 管理の役割 | データ処理の役割 |
|---|---|---|
| node1 · 192.168.1.10 | Coordinator Primary, Deployer 1 | Lookup master, Broker 1 |
| node2 · 192.168.1.11 | Coordinator Secondary, Deployer 2 | Lookup monitor, Broker 2, Warehouse 1 |
| node3 · 192.168.1.12 | Deployer 3 | Warehouse 2 |

```text
SQL クライアント
   ├─ Broker 1  192.168.1.10:5656
   └─ Broker 2  192.168.1.11:5656
                  ↓ クエリを分配
      group1   ┌ Warehouse 1  192.168.1.11
               └ Warehouse 2  192.168.1.12
                   同じグループ内で複製
```

| 確認する接続 | ポート例 | 使用箇所 |
|---|---:|---|
| SQL サービス | 5656 | アプリまたは `machsql` → Broker |
| Coordinator | 5101 / 5102 | クラスタリンク / HTTP 管理 |
| Deployer | 5201 / 5202 | クラスタリンク / HTTP 管理 |
| Lookup | 5301 | クラスタリンク |
| Broker | 5401 | クラスタリンク |
| Warehouse | 5500 / 5501 / 5502 | サービス / クラスタリンク / レプリケーション管理 |

例えば `192.168.1.11:5401` は Broker 登録用のアドレスです。この Broker に SQL を送るには `192.168.1.11:5656` を使います。`machclusterctl` は Warehouse 自身の `service_port + 2` をレプリケーション管理ポートとします。上の例では `5500 + 2 = 5502` です。

グループを追加するとデータがグループ間に分散されます。同じグループの複製は同一のデータを保管しますが、異なるグループの行数が同じである必要はありません。

### Edition の比較 {#edition-comparison}

Standard Edition との詳細比較は [Edition の違い](/ja/dbms-v2/concepts/concepts-edition/)を参照してください。

---

<a id="preparation-environment-cluster-edition"></a>

## Cluster Edition のインストール環境の準備 {#prepare-the-cluster-environment}

デプロイ前に全ノードで次の環境を準備します。

### OS ユーザーの作成 {#create-os-users}

各ホストにサーバー実行用のアカウントがなければ、専用アカウントを作成します。

```bash
sudo useradd -m machbase --home-dir /home/machbase
sudo passwd machbase
```

### ファイルディスクリプターの上限 {#file-descriptor-limit}

各ノードのサーバー実行ユーザーで `ulimit -Sn` と `ulimit -Hn` を確認します。以下は `machbase` ユーザーの例です。現在の上限で十分なら変更しないでください。

```bash
sudo vi /etc/security/limits.conf
```

```
machbase  hard  nofile  65535
machbase  soft  nofile  65535
```

サーバー実行アカウントで新しいログインセッションを開き、確認します。サービスマネージャーから起動する場合は、サービス自体のファイルディスクリプター上限も確認します。

```bash
ulimit -Sn
# 65535
```

### SSH 鍵認証 {#ssh-key-authentication}

`machclusterctl` を使う場合は、デプロイサーバーから各ノードに SSH 接続できることを確認します。以下は 2 台目のホストの例です。既存の鍵は上書きせず、YAML の `key_file` にそのパスを指定してください。

```bash
# デプロイサーバーでSSH鍵を生成（既存なら省略）
ssh-keygen -t rsa -b 4096

# 各ノードに公開鍵を登録
ssh-copy-id machbase@192.168.1.11
```

登録後、パスワードなしで接続できるか確認します。

```bash
ssh machbase@192.168.1.11 'hostname'
```

### ネットワークのカーネルパラメーター {#network-kernel-parameters}

以下はネットワークバッファの調整例であり、全サーバーに適用する必須値ではありません。現在のカーネル設定、メモリ使用量、ネットワークのボトルネックを先に測定します。値を増やした後はスループットだけでなくメモリと遅延も比較し、効果を確認した項目だけを永続化します。

```bash
sudo sysctl -w net.core.rmem_default=33554432
sudo sysctl -w net.core.wmem_default=33554432
sudo sysctl -w net.core.rmem_max=268435456
sudo sysctl -w net.core.wmem_max=268435456
sudo sysctl -w 'net.ipv4.tcp_rmem=262144 33554432 268435456'
sudo sysctl -w 'net.ipv4.tcp_wmem=262144 33554432 268435456'
sudo sysctl -w 'net.ipv4.tcp_mem=8388608 8388608 8388608'
```

負荷試験で効果を確認した設定だけをシステムの永続設定に反映します。

### 時刻同期（NTP） {#time-synchronization-ntp}

全ノードのシステム時刻が一致する必要があります。NTP または `chrony` で同期してください。

```bash
# chronyの使用例
sudo systemctl enable chronyd
sudo systemctl start chronyd
chronyc tracking
```

タイムサーバーを使用できない隔離されたインストール環境では、初期時刻を直接設定できます。次の値は書式例なので実際の現在時刻に置き換えてください。手動設定だけではノード間の時刻差を継続的に補正できないため、本番投入前に時刻同期経路を用意します。

```bash
sudo date -s "2025-01-02 12:34:56"
```

### ポートの予約 {#reserve-ports}

各ノードで Machbase が使用するポートを予約します。

```bash
current=$(cat /proc/sys/net/ipv4/ip_local_reserved_ports)
ports=5101-5110,5201-5202,5301-5302,5401,5500-5503,5656
sudo sysctl -w net.ipv4.ip_local_reserved_ports="${current:+$current,}$ports"
```

既存の予約ポートは上書きせず、カンマで区切って統合します。クラスタ構成に応じてポート範囲を調整してください。 Cluster link、Coordinator/Deployer の管理、サービス、Warehouse のレプリケーション管理ポートなどをすべて含める必要があります。

---

<a id="machclusterctl"></a>

## machclusterctl によるデプロイ {#deploy-with-machclusterctl}

先に[ツール別のオプションと実行対象](/ja/dbms-v2/reference/command-line-tools/machclusterctl/)を確認してください。

`machclusterctl` は 1 個の `cluster.yaml` ファイルでクラスタ全体を自動デプロイし、管理するツールです。各ノードに SSH で接続し、パッケージ配布、初期化、起動、停止を一括処理します。

### 前提条件 {#prerequisites}

- Primary Coordinator をインストールするホストでコマンドを実行し、そのホストからパッケージと SSH 秘密鍵を読み取れる必要があります。
- Primary ホストから全対象ホストへ SSH 鍵認証が設定されている必要があります。
- 新規インストール時は各ノードの `home_path` の親ディレクトリに書き込める必要があります。
- `dbs_path` を個別に指定した場合、ノード追加時に対象ホスト上にそのディレクトリが存在し、書き込みが可能である必要があります。
- 別のライセンスが必要な場合は、自動起動前に配布パッケージとライセンス適用手順を準備します。 YAML に任意のライセンスプロパティは追加しません。
- [Cluster Edition のインストール環境の準備](/ja/dbms-v2/operations/install/cluster-edition/#preparation-environment-cluster-edition)の完了

### 作業手順 {#workflow}

| 段階 | ドキュメント |
|------|------|
| 1. cluster.yaml の作成 | [cluster.yaml の作成](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl-cluster-yaml) |
| 2. YAML を検証する | [YAML の検証](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl-validation-yaml) |
| 3. 初回インストールと起動 | [初回インストール](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl-initial) |
| 4. 状態確認 | [初回インストールと状態確認](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl-initial) |
| 5. 以降の構成変更 | [Cluster 運用](/ja/dbms-v2/operations/admin/cluster/) |
| 6. 障害からの復旧 | [Cluster のトラブルシューティング](/ja/dbms-v2/troubleshooting/cluster/) |

---

<a id="machclusterctl-cluster-yaml"></a>

### cluster.yaml の作成 {#write-cluster-yaml}

以下の YAML は前述の 3 ホスト、11 ノードの構成です。`192.168.1.10` でファイルを作成し、パッケージ、アドレス、鍵のパスを実環境の値に置き換えてください。共通の `defaults` を先に確認し、ノードごとの上書き部分を比べると設定の違いが分かります。

`cluster.yaml` はインストールするノード構成とパスを宣言します。以下のアドレスは例のため実ホストに置き換えます。`origin_path` はコマンドを実行する Primary Coordinator ホストから読み取るアーカイブ、 `home_path` と `dbs_path` は該当ノードホスト上のパスです。`deployer` はそのノードを配置・制御する Deployer を参照します。

#### ファイル構造の例 {#example-file}

```yaml
version: "1"

cluster:
  name: mc-prod

  hosts:
    node1:
      address: machbase@192.168.1.10
    node2:
      address: machbase@192.168.1.11
    node3:
      address: machbase@192.168.1.12

  package:
    name: machbase
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz

  ssh:
    key_file: /home/machbase/.ssh/id_rsa

  defaults:
    coordinator:
      home_path: /home/machbase/coordinator
      cluster_link_port: 5101
      http_admin_port: 5102
    deployer:
      home_path: /home/machbase/deployer
      cluster_link_port: 5201
      http_admin_port: 5202
    lookup:
      home_path: /home/machbase/lookup
      cluster_link_port: 5301
    broker:
      home_path: /home/machbase/broker
      cluster_link_port: 5401
      service_port: 5656
    warehouse:
      home_path: /home/machbase/warehouse
      cluster_link_port: 5501
      service_port: 5500

  coordinators:
    - alias: coord-primary-1
      host: node1
      role: primary

    - alias: coord-secondary-1
      host: node2
      role: secondary

  deployers:
    - alias: deployer-1
      host: node1

    - alias: deployer-2
      host: node2

    - alias: deployer-3
      host: node3

  lookup:
    - alias: lookup-master-1
      host: node1
      deployer: deployer-1
      type: master

    - alias: lookup-monitor-1
      host: node2
      deployer: deployer-2
      type: monitor

  brokers:
    - alias: broker-1
      host: node1
      deployer: deployer-1
      dbs_path: /data/machbase/broker-1/dbs

    - alias: broker-2
      host: node2
      deployer: deployer-2

  warehouse_groups:
    - name: group1
      nodes:
        - alias: warehouse-group1-1
          host: node2
          deployer: deployer-2
          dbs_path: /data/machbase/warehouse-group1-1/dbs

        - alias: warehouse-group1-2
          host: node3
          deployer: deployer-3
          dbs_path: /data/machbase/warehouse-group1-2/dbs
```

#### 主な項目の説明 {#field-reference}

| 項目 | 説明 |
|------|------|
| `version` | YAML スキーマのバージョンです。現在は `"1"` を指定します。 |
| `cluster.name` | クラスタ名です。`destroy` の確認などで使います。 |
| `cluster.hosts` | 各ノードから参照するホストの別名と SSH 接続先です。`address` には `user@host` 形式を使います。 |
| `cluster.package.name` | Coordinator へ登録するパッケージ名。 |
| `cluster.package.origin_path` | `install`、`apply`、`upgrade` の実行時に入力するパッケージアーカイブのパスです。 |
| `cluster.package.registered_path` | `export` が記録する Coordinator のパッケージ保管場所です。実行時の入力には使いません。 |
| `cluster.ssh.key_file` | 対象サーバーへの接続に使う秘密鍵のパスです。パスワードフィールドは使いません。 |
| `cluster.defaults` | ノードタイプ別の `home_path`、`cluster_link_port`、`service_port` の既定値。 |
| `cluster.coordinators` | Coordinator ノードの一覧です。`role` は `primary` または `secondary` です。 |
| `cluster.deployers` | Deployer ノード一覧。 |
| `cluster.lookup` | Lookup ノードの一覧です。`type` は `master`、`monitor`、`slave` のいずれかです。 |
| `cluster.brokers` | Broker ノードの一覧です。クライアントの SQL 接続ポートは `service_port` です。 |
| `cluster.warehouse_groups` | Warehouse グループとグループ別ノード一覧。 |

#### 推奨構成 {#redundancy-and-placement}

- Coordinator は 2 台（HA 用の Primary と Secondary）
- Deployer は 1 台以上
- Lookup は `master` が 1 台、`monitor` が 1 台以上
- Broker は負荷分散用に 2 台以上
- Warehouse はレプリケーションで可用性を確保するため各グループ 2 台

1 台のサーバーに同じ種類のノードを 2 台以上配置する場合は、2 台目以降の `home_path` とポートを明示して競合を避けます。

Coordinator と Deployer の管理ポートには `http_admin_port` を使います。

Broker と Warehouse では必要に応じて `dbs_path` を指定できます。`dbs_path` はノードを設置するサーバー上のデータファイルパスです。省略時は `machcoordinatoradmin --add-node` の既定の `DBS_PATH` の動作に従います。

互換性のため従来の `cluster.package.path` も入力に使えます。新規 YAML では `origin_path` を使ってください。

`http_admin_port` は Coordinator と Deployer だけで使用します。Broker、Lookup、Warehouse には HTTP ポートの項目を指定しません。

作成が終わったら設定を検証します。

---

<a id="machclusterctl-validation-yaml"></a>

### YAML の検証 {#validate-the-yaml}

`cluster.yaml` は実際にインストールで使う前に検証します。`validate` では YAML 構文、必須値、別名、ポート競合、トポロジーの関係を静的に検査します。

#### 検証コマンド {#validation-command}

```bash
machclusterctl validate -f cluster.yaml
```

#### 検証項目 {#checks}

| 項目 | 説明 |
|------|------|
| YAML 構文 | ファイルの解析エラー |
| 環境変数の置換 | `${VAR}` または `${VAR:-default}` 式を解釈できるか |
| 必須フィールド | クラスタ名、ホスト、パッケージ、ノード別の必須値の欠落 |
| 別名 | ノード別名の重複 |
| ポート競合 | 同じホスト内の宣言ポートの競合 |
| トポロジー | Primary Coordinator、Lookup master/monitor、Deployer の参照関係 |

#### 出力例 {#example-output}

```text
Validation passed.
```

エラーがあれば、メッセージの項目を修正して再検証します。

#### インストール前の実行計画確認 {#inspect-the-installation-plan}

新規インストール前に SSH 接続、パッケージの存在、リモートディレクトリ権限まで確認するには、 `install --dry-run --verbose` を使用します。

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

インストール後の構成変更を検証する場合は `apply --dry-run` を使用します。現在のクラスタ状態と YAML の差を計算して実行計画を表示し、実際のリモート変更は行いません。

```bash
machclusterctl apply -f cluster.yaml --dry-run --verbose
```

#### 一般的なエラーと解決方法 {#common-errors}

| エラー | 原因 | 解決方法 |
|------|------|------|
| `field ... not found` | 未対応の YAML キーを使用 | 現行スキーマの `cluster.*` 項目に修正 |
| `required field ...` | 必須値の欠落 | メッセージのフィールドを追加 |
| `duplicate alias` | ノード別名の重複 | 全ノードの別名を一意に変更 |
| `port conflict` | 同一ホストで同じポートを使用 | 競合ポートを別に指定。ホームパスだけの変更では解決しない |
| `deployer ... not found` | Lookup/Broker/Warehouse が存在しない Deployer を参照 | `deployer` 値を Deployer の別名またはホスト:ポートに修正 |

---

<a id="machclusterctl-initial"></a>

### 初回インストール {#initial-installation}

`cluster.yaml` を作成して検証したら、インストール計画を確認したうえでクラスタを導入します。

#### 1. クラスタのインストール {#1-install-the-cluster}

パッケージを配布して各ノードを初期化する前に、実行計画と事前点検の結果を確認します。

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

問題がなければ実際にインストールします。

```bash
machclusterctl install -f cluster.yaml --yes --verbose
```

このコマンドは次の処理を自動実行します。

1. 各ノードへのパッケージコピーと展開
2. 各ノードの `machbase.conf` 作成とポート設定
3. Coordinator データベースの初期化
4. ノード登録（Coordinator に各ノードを追加）

#### 2. クラスタの起動 {#2-start-the-cluster}

`install` は Coordinator、Deployer、Lookup、Broker、Warehouse を準備して起動します。インストール直後は手順 3 に進みます。後で停止したクラスタを再起動するときだけ、Primary のホームを指定して以下のコマンドを実行します。

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl start
```

<a id="machclusterctl-status-check-state"></a>

#### 3. 状態確認 {#3-check-state}

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl status
```

一つのサーバーで複数の Coordinator ホームを切り替えて確認するときは、対象を明示します。

```bash
machclusterctl status --coordinator /home/machbase/coordinator
```

出力形式は `machcoordinatoradmin --cluster-status-full --verbose` と同じです。以下は列を示すための抜粋です。実際の画面ではすべての役割のノードを確認してください。Coordinator や Broker では `primary` や `leader` といった役割固有の状態もあります。すべての行が `normal` かどうかだけでなく、登録ノード数と役割ごとの目標状態・実際の状態を照合します。

| 役割 | 例のリンクアドレス | 確認事項 |
|---|---|---|
| Coordinator | 192.168.1.10:5101, 192.168.1.11:5101 | Primary・Secondary の状態と接続 |
| Deployer | 192.168.1.10:5201, 192.168.1.11:5201, 192.168.1.12:5201 | 3 ホストのデプロイノードが起動していること |
| Lookup | 192.168.1.10:5301, 192.168.1.11:5301 | master と monitor の登録状態 |
| Broker | 192.168.1.10:5401, 192.168.1.11:5401 | 2 ノードの役割と SQL 接続の可否 |
| Warehouse | 192.168.1.11:5501, 192.168.1.12:5501 | 両ノードが group1 に属し、レプリケーションが動作すること |

画面の `Desired & Actual State` で目標状態と現在の状態を照合します。`RP State`、ディスク使用率、応答の遅れもあわせて確認します。

#### 4. クライアント接続テスト {#4-test-client-connections}

Broker ノードの IP とポートに接続します。

```bash
machsql -s 192.168.1.11 -P 5656 -u SYS
# Mach>
```

パスワード入力後、`Mach>` で [Broker 経由の SQL とグループ内レプリケーションの検証](/ja/dbms-v2/operations/install/validation-checklist/#cluster)を行います。運用に移すクラスタでは以下の停止コマンドを実行しないでください。

#### クラスタの終了 {#stop-the-cluster}

正常停止が必要なときだけ、SQL クライアントを終了して Primary の管理シェルから実行します。サービス全体の接続に影響します。

```bash
machclusterctl stop
```

---

<a id="cluster-post-install-operations"></a>

<a id="machclusterctl-configuration-change-alter"></a>
<a id="machclusterctl-failure-recovery"></a>

### インストール後の運用 {#after-installation}

初回インストールと接続検証後のノード構成変更、追加・削除、状態復旧は [Cluster 運用](/ja/dbms-v2/operations/admin/cluster/)に従います。障害原因の分類と復旧判断は[Cluster のトラブルシューティング](/ja/dbms-v2/troubleshooting/cluster/)を参照してください。

<a id="manual-machcoordinatoradmin"></a>

## machcoordinatoradmin による手動デプロイ {#deploy-manually-with-machcoordinatoradmin}

`machclusterctl` を使えない場合は Coordinator と Deployer を手動で準備し、パッケージとノードを登録します。自動デプロイ済みの環境で以下の作成コマンドを再実行しないでください。手動の例では前の YAML と異なる IP 構成を使います。役割ごとに指定のホストとシェルに切り替えてください。

{{< v2-path "手動デプロイ手順" "パッケージの準備" "Coordinator" "Deployer" "パッケージ登録" "データノード" "検証" >}}

| ホスト | 役割 |
|---|---|
| `192.168.1.10` | Primary Coordinator, Deployer, Lookup master |
| `192.168.1.11` | Deployer, Lookup monitor, Broker |
| `192.168.1.13` | Deployer、Warehouse group1 の最初のノード |
| `192.168.1.14` | Deployer、Warehouse group1 のレプリカノード |
| `192.168.1.20` | 任意の Secondary Coordinator |

同一ホストの役割ごとにホームとポートを分けます。Deployer はデータ処理ノードをインストールする各ホストで準備し、以下の `--deployer` アドレスも対象ホストに合わせます。

### 手動デプロイ手順 {#manual-deployment-sequence}

1. [パッケージの準備と登録](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-package) — 完全パッケージのインストールと軽量パッケージの登録準備
2. [Coordinator / Deployer のインストール](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-coordinator-deployer) — 主要な管理ノードを起動
3. [パッケージ登録](#register-package) — 稼働中の Coordinator に軽量パッケージを登録
4. [Lookup / Broker / Warehouse のインストール](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-lookup-broker-warehouse) — データ処理ノードを登録・起動
5. [全体状態の確認](#manual-machcoordinatoradmin-status-check-node-state) — 登録・起動後の初回状態検証

### machclusterctl との違い {#comparison-with-machclusterctl}

| 項目 | machclusterctl | 手動デプロイ |
|------|---------------|----------|
| 設定方式 | 単一の cluster.yaml ファイル | 各ノードの machbase.conf を直接編集 |
| パッケージ配布 | 自動リモートコピー | Coordinator/Deployer は直接インストール、Broker/Warehouse は Deployer が配布 |
| ノード登録 | 自動 | `machcoordinatoradmin --add-node` を手動実行 |
| 一括起動・終了 | `machclusterctl start/stop` | ノードごとに個別実行 |

手動デプロイは柔軟ですが、ミスの可能性も高くなります。新規構築には `machclusterctl` を推奨します。

---

<a id="manual-machcoordinatoradmin-package"></a>

### パッケージの準備と登録 {#package-preparation-and-registration}

Cluster Edition を手動でデプロイする場合のパッケージ準備・登録手順です。Coordinator と Deployer にはフルパッケージをインストールし、環境変数を設定します。Broker と Warehouse 向けの軽量パッケージは Coordinator を起動したあとで登録します。

#### パッケージの種類 {#package-types}

Cluster Edition には 2 種類のパッケージがあります。

| パッケージ | 対象ノード | 特徴 |
|--------|-----------|------|
| フルパッケージ | Coordinator, Deployer | 全実行ファイルを含む |
| 軽量パッケージ（lightweight） | Broker, Warehouse | データ処理に必要なファイルだけを含み、小容量 |

ファイル名の例
- フルパッケージ `machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz`
- 軽量パッケージ `machbase-cluster-8.7.0.official-LINUX-X86-64-release-lightweight.tgz`

#### Coordinator と Deployer へのパッケージ配布 {#install-full-packages}

フルパッケージを Coordinator と Deployer の各ノードにコピーし、展開します。

##### Coordinator ノード {#coordinator-host}

```bash
# Coordinatorノードで実行
mkdir -p /home/machbase/coordinator
scp machbase@package-host:/path/to/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz /home/machbase/
tar zxf /home/machbase/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz -C /home/machbase/coordinator
```

##### Deployer ノード {#each-deployer-host}

```bash
mkdir -p /home/machbase/deployer
scp machbase@package-host:/path/to/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz /home/machbase/
tar zxf /home/machbase/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz -C /home/machbase/deployer
```

この段階では Broker と Warehouse へ軽量パッケージを直接展開しません。Coordinator へ軽量パッケージを登録すると、後で `--add-node` で指定した Deployer が対象ノードの `--home-path` へパッケージを配布します。

#### 環境変数の設定 {#set-role-specific-environments}

`package-host` と `/path/to/` は実際のパッケージ保存場所に置き換えます。Coordinator と Deployer を同じホストで管理する場合も、別々のシェルで役割に合う環境を使用します。以下は各シェルに適用する値で、サービスやログイン初期化ファイルにも同じ値を反映します。

```bash
# Coordinatorノード
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
export MACHBASE_HOME=$MACHBASE_COORDINATOR_HOME
export PATH=$MACHBASE_HOME/bin:$PATH
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

```bash
# 別のDeployer管理シェル
export MACHBASE_DEPLOYER_HOME=/home/machbase/deployer
export MACHBASE_HOME=$MACHBASE_DEPLOYER_HOME
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

---

<a id="manual-machcoordinatoradmin-coordinator-deployer"></a>

### Coordinator / Deployer のインストール {#install-coordinator-and-deployers}

パッケージ配布後、Coordinator を先にインストール・起動してから Deployer を登録します。

#### Coordinator のインストール {#coordinator-2}

##### 1. machbase.conf の設定 {#1-configure-machbase-conf}

`$MACHBASE_COORDINATOR_HOME/conf/machbase.conf` を編集します。

```bash
vi $MACHBASE_COORDINATOR_HOME/conf/machbase.conf
```

主な設定

```
CLUSTER_LINK_HOST    = 192.168.1.10   # このノードの IP
CLUSTER_LINK_PORT_NO = 5101
HTTP_ADMIN_PORT      = 5102
```

##### 2. メタデータベースの作成とサービス起動 {#2-create-metadata-and-start}

```bash
machcoordinatoradmin -c
machcoordinatoradmin -u
```

##### 3. 自身を Coordinator ノードとして登録 {#3-register-the-coordinator-itself}

```bash
machcoordinatoradmin --add-node="192.168.1.10:5101" \
  --node-type=coordinator \
  --http-admin-port=5102
```

##### 4. 登録の確認 {#4-verify-registration}

```bash
machcoordinatoradmin --cluster-status
```

#### Secondary Coordinator のインストール（任意） {#optional-secondary-coordinator}

高可用性のため Secondary Coordinator を追加します。

Secondary ノードにパッケージを配布して `machbase.conf` を設定したら、先に **Primary Coordinator で**ノードを登録します。

```bash
# Primary Coordinatorで先に登録
machcoordinatoradmin --add-node="192.168.1.20:5101" \
  --node-type=coordinator \
  --http-admin-port=5102

# 次に Secondary ノードで起動（--primary で Primary を指定）
machcoordinatoradmin -u --primary=192.168.1.10:5101
```

Secondary の起動前に、必ず Primary でノード登録を完了する必要があります。

#### Deployer のインストール {#install-the-deployer}

手動構成表の各 Deployer ホストでこの手順を行います。以下の設定の `CLUSTER_LINK_HOST` は、そのホスト自身の IP に置き換えます。他ホストのアドレスをそのままコピーすると、ノードの通信アドレスと実際の実行場所が異なってしまいます。

##### 1. machbase.conf の設定 {#1-configure-machbase-conf-2}

```
CLUSTER_LINK_HOST    = 192.168.1.10   # Deployer ノードの IP
CLUSTER_LINK_PORT_NO = 5201
HTTP_ADMIN_PORT      = 5202
```

##### 2. 起動 {#2-start-the-deployer}

```bash
machdeployeradmin -c
machdeployeradmin -u
```

##### 3. Coordinator への Deployer ノード登録 {#3-register-deployers-with-the-coordinator}

全 Deployer が起動したら、Primary Coordinator の管理シェルで登録します。

```bash
machcoordinatoradmin --add-node="192.168.1.10:5201" \
  --node-type=deployer \
  --http-admin-port=5202

machcoordinatoradmin --add-node="192.168.1.11:5201" \
  --node-type=deployer --http-admin-port=5202
machcoordinatoradmin --add-node="192.168.1.13:5201" \
  --node-type=deployer --http-admin-port=5202
machcoordinatoradmin --add-node="192.168.1.14:5201" \
  --node-type=deployer --http-admin-port=5202
```

### Coordinator へのパッケージ登録 {#register-package}

Coordinator から Broker と Warehouse を起動するには、Coordinator への軽量パッケージ登録が必要です。 Coordinator と Deployer をインストールし、Coordinator が稼働中の状態で次のコマンドを実行します。

```bash
$MACHBASE_COORDINATOR_HOME/bin/machcoordinatoradmin --add-package=machbase \
  --file-name="/home/machbase/machbase-cluster-8.7.0.official-LINUX-X86-64-release-lightweight.tgz"
```

登録したパッケージは、後で `--add-node` を使って Broker や Warehouse を登録するときに `--package-name=machbase` で参照します。

---

<a id="manual-machcoordinatoradmin-lookup-broker-warehouse"></a>

### Lookup / Broker / Warehouse のインストール {#install-lookup-broker-and-warehouse}

Coordinator と Deployer の準備後、Lookup、Broker、Warehouse を Coordinator に登録して起動します。 Broker と Warehouse の登録前に、軽量パッケージを Coordinator へ `--add-package` で登録する必要があります。

<a id="lookup-nodes-ref"></a>

#### Lookup ノード {#lookup-nodes}

Lookup master と monitor をそれぞれ登録して起動します。次の例は Primary ホストと Broker ホストへ配置し、各ホストの Deployer を使用します。同じホームが既存の Lookup で使用中でないことを確認します。

```bash
machcoordinatoradmin --add-node="192.168.1.10:5301" \
  --node-type=lookup \
  --lookup-type=master \
  --deployer="192.168.1.10:5201" \
  --home-path="/home/machbase/lookup"

machcoordinatoradmin --add-node="192.168.1.11:5301" \
  --node-type=lookup \
  --lookup-type=monitor \
  --deployer="192.168.1.11:5201" \
  --home-path="/home/machbase/lookup"

machcoordinatoradmin --startup-node="192.168.1.10:5301"
machcoordinatoradmin --startup-node="192.168.1.11:5301"
```


#### Broker のインストール {#broker-2}

##### 1. 登録パラメーターの確認 {#1-check-registration-settings}

Broker 設定ファイルは `--add-node` 時に生成され、Deployer 経由で対象ノードへ配布されます。登録前にクラスタ通信ポートとサービスポートを確定します。Broker に HTTP 管理ポートは指定しません。

```
CLUSTER_LINK_HOST    = 192.168.1.11   # Broker ノードの IP
CLUSTER_LINK_PORT_NO = 5401
PORT_NO              = 5656           # クライアント接続ポート
```

##### 2. Coordinator へのノード登録 {#2-register-from-the-coordinator}

Coordinator ノードで実行します。

```bash
machcoordinatoradmin --add-node="192.168.1.11:5401" \
  --node-type=broker \
  --deployer="192.168.1.11:5201" \
  --package-name=machbase \
  --home-path="/home/machbase/broker" \
  --dbs-path="/data/machbase/broker_dbs" \
  --port-no=5656
```

| パラメーター | 説明 |
|---------|------|
| `--add-node` | 登録するノードの IP:CLUSTER_LINK_PORT_NO |
| `--node-type` | `broker` / `warehouse` / `lookup` |
| `--deployer` | そのノードをインストール・制御する Deployer の IP:CLUSTER_LINK_PORT_NO |
| `--package-name` | Coordinator に登録したパッケージ名 |
| `--home-path` | ノードのホームディレクトリ |
| `--dbs-path` | Broker/Warehouse のデータファイルパス。省略時はデフォルト `DBS_PATH` |
| `--port-no` | クライアントまたはノードのサービスポート |
| `--replication` | この Warehouse 自身のレプリケーション管理アドレスです。相手ノードのアドレスと区別し、`host:port` 形式で指定します。 |

##### 3. ノードの起動 {#3-start-the-nodes}

Coordinator で該当ノードを起動します。

```bash
machcoordinatoradmin --startup-node="192.168.1.11:5401"
```

#### Warehouse のインストール {#warehouses}

Warehouse ノードはグループ単位で構成します。同じグループ内のノード間でデータを複製します。

##### 1. 登録パラメーターの確認 {#1-check-registration-settings-2}

`--add-node` 実行時に Warehouse の設定ファイルが作成され、Deployer 経由で対象ノードに配布されます。登録前にクラスタ通信ポート、サービスポート、レプリケーション管理アドレスを決めておきます。

```
CLUSTER_LINK_HOST    = 192.168.1.13
CLUSTER_LINK_PORT_NO = 5501
PORT_NO              = 5500
```

##### 2. ノードの登録 {#2-register-the-nodes}

```bash
machcoordinatoradmin --add-node="192.168.1.13:5501" \
  --node-type=warehouse \
  --deployer="192.168.1.13:5201" \
  --package-name=machbase \
  --home-path="/home/machbase/warehouse_g1_1" \
  --dbs-path="/data/machbase/warehouse_g1_1_dbs" \
  --port-no=5500 \
  --replication=192.168.1.13:5502 \
  --group=group1 \
  --no-replicate

machcoordinatoradmin --add-node="192.168.1.14:5501" \
  --node-type=warehouse \
  --deployer="192.168.1.14:5201" \
  --package-name=machbase \
  --home-path="/home/machbase/warehouse_g1_2" \
  --dbs-path="/data/machbase/warehouse_g1_2_dbs" \
  --port-no=5500 \
  --replication=192.168.1.14:5502 \
  --group=group1
```

別途 `--add-group` コマンドは使用しません。Warehouse グループ名は各 Warehouse ノードの登録時に `--group` で指定します。

##### 3. ノードの起動 {#3-start-the-nodes-2}

```bash
machcoordinatoradmin --startup-node="192.168.1.13:5501"
machcoordinatoradmin --startup-node="192.168.1.14:5501"
```

<a id="manual-machcoordinatoradmin-status-check-node-state"></a>

#### 全体状態の確認 {#check-all-nodes}

すべてのノードを登録してから状態を確認します。

```bash
machcoordinatoradmin --cluster-status
```

Coordinator、Lookup、Broker、Warehouse が各役割に合う正常状態で表示されれば、クラスタは正常に稼働しています。Coordinator は `primary`、Broker は `leader`、Warehouse は `normal`、`sync-active`、 `sync-standby` などで表示されます。


#### 初回接続の確認 {#verify-the-first-connection}

手動例の Broker `192.168.1.11:5656` に接続し、`SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;` と[サンプル検索とグループの確認](/ja/dbms-v2/operations/install/validation-checklist/#cluster)を実行します。初回の導入検証後に個別ノードを起動・停止したり状態を回復したりする場合は、[クラスタの運用](/ja/dbms-v2/operations/admin/cluster/)と [Cluster の障害対応](/ja/dbms-v2/troubleshooting/cluster/)を参照してください。
