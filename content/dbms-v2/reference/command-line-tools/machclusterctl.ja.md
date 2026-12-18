---
type: dbms-v2
title: "machclusterctl"
weight: 70
toc: true
original: /ja/dbms/reference/command-line-tools/machclusterctl/
description: "Cluster の導入計画を検証します。デプロイ後はノードの状態を確認し、構成やパッケージの変更を管理します。"
nextstep: operations/install/cluster-edition
---

{{< dbms_since >}}

このページは `machclusterctl` が含まれる Cluster Edition パッケージが対象です。初回のデプロイ時には[クラスタのインストール手順](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl)を先に読んでください。稼働中のクラスタを確認する場合は **最初に `status` を実行** します。

## 主なコマンド {#main-commands}

| 目的 | コマンド | 先に確認する条件 |
|---|---|---|
| YAML の形式とポート競合を検査 | [validate](#validate) | YAML ファイル |
| 新しい環境への初回デプロイ | [install](#install) | 空のインストール先、パッケージ、SSH アクセス |
| 既存クラスタの構成変更 | [apply](#apply) | 稼働中のクラスタと変更後の構成との差分 |
| 実行ファイルの交換 | [upgrade](#upgrade) | 対応するアップグレード経路と対象ロール |
| ロールごとの稼働状態を照会 | [status](#status) | 現在の Primary Coordinator のホーム |
| ノードの別名で SQL 接続 | [connect](#connect) | Broker または Warehouse の別名と `machsql` |
| ログの確認と収集 | [monitor, collect trc](#trace) | 対象の別名またはローカル出力パス |
| 全ノードまたは一部のノードを起動・停止 | [start](#start), [stop](#stop) | ノードの役割とサービスへの影響 |
| 稼働中の構成を YAML として保存 | [export](#export) | 書き込み可能な出力先 |
| クラスタを削除 | [destroy](#destroy) | 削除対象の全範囲と復旧用バックアップ |

## 使用方法 {#usage}

```text
machclusterctl <command> [options]
```

管理コマンドは Primary Coordinator のホストで実行することを推奨します。デプロイ前に YAML 内のパスとアドレスを実際の環境に合わせてください。デプロイ後は次のように Primary のインストールホームを指定します。

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl --help
```

## コマンドの詳細 {#command-details}

### status {#status}

```bash
machclusterctl status
```

複数のインストールホームを管理する場合は、`machclusterctl status --coordinator /home/machbase/coordinator` で対象を明示できます。[ロール別の状態](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl-status-check-state)と [SQL・複製の検証](/ja/dbms-v2/operations/install/validation-checklist/#cluster)を両方確認してください。

### connect {#connect}

サンプル YAML に登録した Broker の **別名** を指定します。IP とポートの組み合わせや、別名を省略した `connect` は使えません。

```bash
machclusterctl connect broker-1
```

実際に接続するプログラムは `machsql` です。通常の SQL は Broker を使います。Warehouse への直接接続は、運用担当者による複製診断などに限定します。

### monitor と collect trc {#trace}

```bash
machclusterctl monitor broker-1
```

上記のコマンドは対象ノードの直近のログを表示します。新しいログを追い続けるには `machclusterctl monitor -f broker-1` を使います。`monitor` の `-f` はリアルタイムの追跡です。YAML パスは `--file` で指定します。

```bash
machclusterctl collect trc -o ./trc-output
```

最初に収集先の書き込み権限と空き容量を確認します。ログを共有する前に業務データや接続情報が含まれていないか確認してください。

### export {#export}

```bash
machclusterctl export -o cluster_backup.yaml
```

現在のノードとパッケージの構成を YAML として保存します。データファイルは別途バックアップしてください。`registered_path` は Coordinator が保管するコピーの現在のパスです。別の環境に再インストールするときは、実際のパッケージの `origin_path`、対象ホスト、SSH 設定を確認する必要があります。

### validate {#validate}

```bash
machclusterctl validate -f cluster.yaml
```

正常な結果は `Validation passed.` です。YAML の構文、必須値、別名の重複、構成の関係、ファイルに宣言されたポートの競合を検査します。実際のサーバーでのポート使用状況とディレクトリへのアクセス可否はインストール前に別途確認します。

### install {#install}

新しく用意した空のインストール環境で実行します。先にリモートアクセス権限と実行計画を確認します。

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

対象が正しく、新規インストールの予定であることを確認したときだけ、本番のコマンド `machclusterctl install -f cluster.yaml` を実行します。インストールはノードの準備と起動を行います。完了後は `status` で点検し、`start` を繰り返し実行しません。

### apply {#apply}

稼働中のクラスタ構成と YAML を比較します。ノードを追加または削除する場合は、先に変更対象を確認してください。

```bash
machclusterctl apply -f cluster.yaml --dry-run
```

実際に変更を適用するコマンドは `machclusterctl apply -f cluster.yaml` です。入力の一時停止やデータの移動が必要かを[クラスタの運用](/ja/dbms-v2/operations/admin/cluster/)で確認してください。

### upgrade {#upgrade}

| モード | 対象 | 注意事項 |
|---|---|---|
| `--online` | Broker と Warehouse | 既定のモード。ノード交換中、一時的に読み取り専用になったり接続が切れたりする場合がある |
| `--full-stop` | Coordinator、Deployer、Lookup を含む全ロール | 全体の停止時間を確保し、フルパッケージを使用 |

2 つのオプションから片方だけを選びます。次のコマンドは実行計画を確認する例です。

```bash
machclusterctl upgrade -f cluster.yaml --online --dry-run
```

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --dry-run
```

`--online` の後にロール名を付けて Broker だけを指定することはできません。実際に適用する前に[バージョンの互換性とアップグレード手順](/ja/dbms-v2/operations/install/upgrade/#cluster-edition)を確認します。

### start {#start}

停止したクラスタを再起動します。全体の起動には管理ノード、Lookup、Broker、Warehouse が含まれます。一部のノードだけを起動するには `--node` または `--type` で範囲を指定します。

```bash
machclusterctl start
```

起動時に YAML のノード情報が必要な場合は上記のコマンドの代わりに `machclusterctl start -f cluster.yaml` を使います。Warehouse ノードだけを対象にするには `machclusterctl start --type warehouse` を使います。

### stop {#stop}

次のコマンドは Broker を 1 台だけ停止します。他の Broker とアプリケーションの再接続先を先に確認してください。

```bash
machclusterctl stop --node broker-1
```

`machclusterctl stop` のようにノードを省略すると **クラスタ全体が停止** します。作業後は `status` で結果を照合します。

### destroy {#destroy}

**インストールファイルとデータを削除する操作です。** 一時的に停止する場合は `stop` を選んでください。廃止する環境の名前、YAML、ノードごとのパス、バックアップを照合した場合だけ `machclusterctl destroy -f cluster.yaml` を使います。`-f` を省略した `machclusterctl destroy` は、現在のディレクトリの `cluster.yaml` を読みます。実行時に表示されるクラスタ名と確認メッセージを読み、対象に確信が持てない場合は中止してください。

## YAML 設定ファイルの構造 {#yaml-configuration-structure}

以下は[インストール実習の 3 ホスト](/ja/dbms-v2/operations/install/cluster-edition/#machclusterctl-cluster-yaml)を簡潔に示した例です。`cluster.yaml` として保存し、先に `validate` で検査できます。IP、パス、パッケージファイル名は例です。実際のデプロイには該当するエディションのパッケージを使ってください。

```yaml
version: "1"
cluster:
  name: mc-prod
  hosts:
    node1: {address: machbase@192.168.1.10}
    node2: {address: machbase@192.168.1.11}
    node3: {address: machbase@192.168.1.12}
  package:
    name: machbase
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
  ssh:
    key_file: /home/machbase/.ssh/id_rsa
  defaults:
    coordinator: {home_path: /home/machbase/coordinator, cluster_link_port: 5101, http_admin_port: 5102}
    deployer: {home_path: /home/machbase/deployer, cluster_link_port: 5201, http_admin_port: 5202}
    lookup: {home_path: /home/machbase/lookup, cluster_link_port: 5301}
    broker: {home_path: /home/machbase/broker, cluster_link_port: 5401, service_port: 5656}
    warehouse: {home_path: /home/machbase/warehouse, cluster_link_port: 5501, service_port: 5500}
  coordinators:
    - {alias: coord-primary-1, host: node1, role: primary}
    - {alias: coord-secondary-1, host: node2, role: secondary}
  deployers:
    - {alias: deployer-1, host: node1}
    - {alias: deployer-2, host: node2}
    - {alias: deployer-3, host: node3}
  lookup:
    - {alias: lookup-master-1, host: node1, deployer: deployer-1, type: master}
    - {alias: lookup-monitor-1, host: node2, deployer: deployer-2, type: monitor}
  brokers:
    - alias: broker-1
      host: node1
      deployer: deployer-1
      dbs_path: /data/machbase/broker-1/dbs
    - {alias: broker-2, host: node2, deployer: deployer-2}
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

`defaults` にロール別の既定値を指定し、実際のノード一覧は `coordinators`、`deployers`、`lookup`、`brokers`、`warehouse_groups` に記載します。`coordinator` など既定値用の単数形キーをノード一覧に使うと、`field ... not found` エラーになります。

## オプション {#option}

| オプション | 適用範囲 |
|---|---|
| `-f`, `--file` | YAML パス。`monitor` での `-f` はリアルタイムの追跡 |
| `-s`, `--silent` | 対応するコマンドの進行ログを抑制 |
| `-v`, `--verbose` | 詳細な進行ログを表示 |
| `--dry-run` | インストール、構成変更、アップグレードの実行計画を確認 |
| `--yes` | 確認を省略。対象と復旧手順を検証済みの自動化でのみ使用 |
| `--coordinator` | 管理対象の Primary Coordinator のホームを指定 |
| `--node` | `start`、`stop` の対象ノードの別名 |
| `--type` | `start`、`stop` の対象ロール |
| `-o`, `--output` | `export` の出力ファイル |
| `-o`, `--output-dir` | `collect trc` の出力ディレクトリ |
| `-h`, `--help` | ヘルプ |

## 使用例 {#examples}

たとえば Broker 1 を追加してから接続エラーが出た場合、`install` を再実行する前に状態を確認します。

```bash
machclusterctl status
machclusterctl monitor broker-1
```

ノードの状態が正常で、SQL ポートとアクセス経路が正しければ `machclusterctl connect broker-1` で接続します。失敗が続く場合は[クラスタのトラブルシューティング](/ja/dbms-v2/troubleshooting/cluster/)で、最初のエラーとノードごとの状態を照合します。
