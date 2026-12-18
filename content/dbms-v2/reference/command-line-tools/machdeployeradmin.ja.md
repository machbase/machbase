---
type: dbms-v2
title: "machdeployeradmin"
description: "Cluster ノードが動作するホストで、Deployer の稼働状態とメタデータを確認します。"
nextstep: reference/command-line-tools/machcoordinatoradmin
weight: 90
toc: true
original: /ja/dbms/reference/command-line-tools/machdeployeradmin/
---

{{< dbms_since >}}

Cluster Edition で **対象ホストの Deployer プロセス** を管理します。クラスタ全体の通常の制御には [Coordinator の管理ツール](/ja/dbms-v2/reference/command-line-tools/machcoordinatoradmin/)を使います。インストール直後や Coordinator から Deployer に接続できない場合は、まずローカルの状態を確認してください。

## どのホストで実行しますか。 {#which-host-should-i-use}

たとえば、Broker があるサーバーの Deployer だけが応答しない場合は、そのサーバーで次の順に確認します。

1. デプロイ記録で、そのホストの Deployer のインストール先とポートを確認します。
2. サーバーを起動した OS アカウントで Deployer の管理シェルを開きます。
3. 以下のインストールホームを実際のパスに置き換え、プロセスの状態を照会します。

```bash
export MACHBASE_DEPLOYER_HOME=/home/machbase/deployer
export MACHBASE_HOME="$MACHBASE_DEPLOYER_HOME"
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
machdeployeradmin -e
```

PID が表示されればプロセスは稼働中です。Coordinator に表示される状態と異なる場合は、アドレス、リンクポート、デプロイ記録と `trc` ディレクトリのログを照合します。[クラスタの診断](/ja/dbms-v2/troubleshooting/cluster/)を参照してください。

## オプション一覧 {#options}

```bash
machdeployeradmin -h
```

| オプション | 説明 |
|------|------|
| `-u`, `--startup` | Deployer プロセスの起動 |
| `-s`, `--shutdown` | Deployer プロセスの正常終了 |
| `-k`, `--kill` | Deployer プロセスの強制停止 |
| `-c`, `--createdb` | Deployer メタデータの作成 |
| `-d`, `--destroydb` | Deployer メタデータの削除 |
| `-e`, `--check` | Deployer プロセスが実行中か確認 |
| `-i`, `--silent` | バナーを表示せずに実行 |

## プロセス管理 {#process-management}

以下のコマンドはそれぞれ異なる操作です。現在の状態を確認してから 1 つを選びます。

### 起動 {#start}

初期化済みで現在停止している Deployer を起動します。

```bash
machdeployeradmin -u
```

### 正常終了 {#graceful-shutdown}

パッケージのデプロイやノードの変更が進行中なら、先に完了を確認してください。

```bash
machdeployeradmin -s
```

### 強制停止 {#forced-stop}

正常終了できない例外的な場合に限り、対象プロセスと進行中のデプロイへの影響を確認してから使います。

```bash
machdeployeradmin -k
```

### 実行状態を確認する {#check-job-status}

```bash
machdeployeradmin -e
```

実行中の場合は PID を表示します。

```
Machbase Deployer is running with pid(29373)!
```

## メタデータ管理 {#metadata-management}

専用のホームに新しい Deployer を手動でインストールする場合にだけメタデータを作成します。

```bash
machdeployeradmin -c
```

**`machdeployeradmin -d` は Deployer のメタデータを削除します。** 一時的な通信エラーや接続障害だけを理由に初期化しないでください。廃止するインストールホームと復旧手段を確認してから進めます。

## Deployer の役割 {#deployer-responsibilities}

Deployer は Coordinator の指示に従って次の作業を行います。

- Broker、Warehouse、Lookup ノードへの Machbase パッケージの配布とインストール
- ノードの設定ファイルの作成と管理
- ノードの起動/終了指示の転送
- ノードのアップグレードの支援

## 使用例 {#examples}

| 操作 | 順序 |
|---|---|
| 新しい Deployer のインストール | 専用ホームを確認 → `-c` の成功を確認 → `-u` → `-e` → Coordinator で登録と状態を確認 |
| 停止した Deployer の再起動 | `-e` で停止を確認 → `-u` → `-e` → Coordinator の状態と照合 |
| 正常終了 | 進行中の作業を確認 → `-s` → `-e` で最終状態を確認 |

[手動インストールと登録](/ja/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-coordinator-deployer)で Coordinator と Deployer のコマンドを実行する場所を比較できます。

## 参考 {#notes}

クラスタ構成とノード管理の大部分は `machcoordinatoradmin` で行います。`machdeployeradmin` は Coordinator と通信できない場合や Deployer 自体に問題がある場合に直接操作するために使用します。

クラスタ管理の詳細は[machcoordinatoradmin](/ja/dbms-v2/reference/command-line-tools/machcoordinatoradmin/)を参照してください。
