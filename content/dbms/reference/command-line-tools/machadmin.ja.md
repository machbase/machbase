---
type: dbms
title: "machadmin"
weight: 10
toc: true
description: "サーバーの状態を確認し、起動、停止、データベースの新規作成、復元、ライセンス管理のコマンドを使い分けます。"
nextstep: operations/install/validation-checklist
aliases:
  - /dbms-9.0/reference/command-line-tools/machadmin/
---

{{< dbms_since >}}

`machadmin` はサーバーで実行します。まず **対象のインストールホームとデータのパス** を確認してください。複数のインスタンスがあるマシンで別のホームを選ぶと、稼働状態を誤認したり、別の DB を停止したりするおそれがあります。

## サーバーの実行状態確認 {#checking-server-status}

Linux では現在の端末でインストールホームと実行ファイルを照合します。

```bash
printf 'MACHBASE_HOME=%s\n' "$MACHBASE_HOME"
command -v machadmin
machadmin -e
```

| 確認結果 | 意味と次の操作 |
|---|---|
| `Machbase server is running with PID(14098).` | PID が表示されます。番号は実行ごとに異なります。[SQL 接続の確認](/ja/dbms/operations/install/validation-checklist/#connect)に進みます。 |
| `Machbase server is not running.` | 対象のホームと起動ログを確認します。既存の DB がある場合、状態確認のために `-c` を実行しないでください。 |
| その他のエラー | サーバーを起動したアカウント、ホームの設定と権限を確認し、最初のメッセージを記録します。 |

## オプション一覧 {#options}

```bash
machadmin --help
```

| オプション | 動作 |
|---|---|
| `-e`, `--check` | サーバープロセスの稼働を確認 |
| `-u`, `--startup` | サーバーの起動 |
| `--recovery[=simple,complex,reset]` | 起動時の復旧モードを指定。既定は `simple` |
| `-s`, `--shutdown` | サーバーの正常終了 |
| `-k`, `--kill` | サーバーの強制終了 |
| `-c`, `--createdb` | 物理 DB を新規作成 |
| `-d`, `--destroydb` | 物理 DB を削除 |
| `-i`, `--silent` | バナーなどの出力を抑制 |
| `-r`, `--restore` | バックアップから DB を復元 |
| `-x`, `--extract` | バックアップファイルをバックアップディレクトリに変換 |
| `-w`, `--viewimage` | バックアップイメージファイルの情報を確認 |
| `-t`, `--licinstall` | ライセンスファイルのインストール |
| `-f`, `--licinfo` | インストール済みライセンスの情報を確認 |
| `--home-path=path` | 管理対象のインストールホームを指定 |

## サーバーの起動 {#start-the-server}

インストールが完了し、すでに DB が作成されている場合は次のコマンドを実行します。

```bash
machadmin -u
```

`Machbase server started successfully.` が表示されたら `machadmin -e` で再確認します。失敗した場合は[サーバーの起動に関する問題](/ja/dbms/troubleshooting/server-connection/)でログとパスを確認してください。

### 復旧モードの指定 {#specifying-a-recovery-mode}

起動時の復旧モードとバックアップから DB を復元する `-r` は目的が異なります。以下のコマンドから適切なものを選びます。復旧作業の前に元データとサーバーログを保全してください。

| モード | 起動コマンド | 用途 |
|---|---|---|
| `simple` | `machadmin -u --recovery=simple` | 正常終了後の既定の復旧 |
| `complex` | `machadmin -u --recovery=complex` | 停電などの異常終了後の復旧。既定のモードより時間がかかる場合がある |
| `reset` | `machadmin -u --recovery=reset` | 全体を検査。**一部のデータを失う可能性あり** |

既定の復旧で失敗した場合は、エラーとバックアップの状態を先に確認します。起動に失敗したという理由だけで `reset` を繰り返し実行しないでください。

## サーバーの終了 {#stop-the-server}

処理中のクライアントの書き込みを完了させてから、正常終了を要求します。

```bash
machadmin -s
```

`Machbase server shut down successfully.` のメッセージとプロセスの実際の終了を確認します。`machadmin -k` はプロセスを強制終了します。次回の起動時に復旧が必要になる場合があるため、正常終了ができず、影響を確認した場合にだけ使ってください。

## データベースの作成と削除 {#creating-and-deleting-the-database}

**新規インストール** で `DBS_PATH` が新しい DB 専用であることを確認し、1 回だけ実行します。

```bash
machadmin -c
```

`Database created successfully.` は作成が完了したことを示します。接続前にサーバーを起動してください。論理 DB だけを追加する場合は [CREATE DATABASE](/ja/dbms/sql/syntax/database-syntax/) を確認します。

**`machadmin -d` は対象インスタンスの物理 DB を削除します。** 再起動、切断、実習テーブル 1 つの削除とは別の操作です。既存データとバックアップを確認し、インスタンスを廃止する場合に限り、対象パスと削除の確認メッセージを照合してください。

## データベースの復元 {#restoring-the-database}

[オフライン復元](/ja/dbms/operations/admin/backup-restore-mount/#offline-restore-2)では対象サーバーを停止します。空の復元用ホームを別に用意し、そのホームと実際の `DBS_PATH` がいずれも復元元と重ならないようにします。復元前に新しい DB を作成するコマンドは実行しません。

```bash
machadmin -r /path/to/backup
```

[第 16 章 バックアップと復元](/ja/dbms/backup/) · DB が 1 個でも名前省略はインスタンス全体です。マウントやオンライン復元には `BACKUP DATABASE MACHBASEDB` のように名前を明記します。

9.0 Standard は `machadmin -r s3://my-bucket/archives/server/inc1` のように実 URI を指定します。オフラインで @STAGE は使えません。[ホームと認証](/ja/dbms/backup/offline/)

たとえば、バックアップの場所が `/home/mach/backup/machbase_backup_20240101` なら、その絶対パスを使います。コマンドが失敗した場合はサーバーを起動せず、終了コードとログを調べてください。成功後も、必要なテーブルの件数、業務上重要なキー、時刻範囲が元データと一致するか確認します。

## ライセンス管理 {#manage-licenses}

現在インストールされているライセンス情報を確認します。

```bash
machadmin -f
```

新しいファイルを適用する必要がある場合にだけ、発行されたファイルの実際のパスを指定します。

```bash
machadmin -t /path/to/license.dat
```

もう一度 `machadmin -f` で適用を確認してください。エディションの変更でリソース設定を新たに適用する必要がある場合は、正常終了後の再起動を計画します。[ライセンスのインストール](/ja/dbms/operations/install/pre-install-preparation/#license)では SQL でのインストールと検証方法を確認できます。

## サイレントモード {#silent-mode}

自動化では `-i` で出力を減らせます。`machadmin -i -e` は状態確認、`machadmin -i -u` は起動、`machadmin -i -s` は正常終了です。起動と終了を続けて呼び出さないでください。出力量にかかわらず各コマンドの終了コードとサーバーの状態を確認します。

## 使用例 {#examples}

| 目的 | 実行順序 |
|---|---|
| サーバーの新規インストール | `-c` の成功を確認 → `-u` → `-e` → SQL 接続 |
| 計画停止 | `-e` → 入力終了 → `-s` → プロセス終了の確認 |
| 停止後のライセンス交換 | `-s` の成功を確認 → `-t new_license.dat` → `-f` → `-u` → `-e` |
| DB の復元 | 対象パスを分離 → `-r` の成功を確認 → `-u` → テーブルとデータの検証 |
