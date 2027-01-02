---
type: dbms
title: "コマンドラインツール"
description: "SQL 接続、ファイルの取り込み、サーバー管理、クラスタ運用に使うコマンドを探します。"
weight: 40
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/
---

**コマンドラインツール**は、端末から名前とオプションを指定して操作するプログラムです。`machadmin` でサーバー状態を確認し、`machsql` で接続して SQL を実行し、`machloader` でファイルの行を取り込めます。

{{< dbms_since >}}

コマンドラインツールは **OS の端末** で実行します。`Mach>` が表示されていれば SQL クライアントの中です。`EXIT;` で終了するか、別の端末を開いてコマンドを実行してください。

## 作業に合うツールを選ぶ {#choose-a-tool-for-the-task}

| 質問 | ツールと最初の確認 | 実行場所 |
|---|---|---|
| サーバーは起動していますか。 | [machadmin](/ja/dbms/reference/command-line-tools/machadmin/) · `machadmin -e` | 対象のインストールホームを指定したサーバー |
| どのサーバーと DB に接続していますか。 | [machsql](/ja/dbms/reference/command-line-tools/machsql/) · 接続情報を確認し、接続後に `SELECT * FROM V$VERSION;` | クライアント |
| このマシンの CSV を転送したい | [csvimport / csvexport](/ja/dbms/reference/command-line-tools/csvimport-csvexport/) · ヘッダーの有無を確認 | ファイルを読み書きするクライアント |
| データ型と日付形式を維持したい | [machloader](/ja/dbms/reference/command-line-tools/machloader/) · 形式ファイルを確認 | ファイルを読み書きするクライアント |
| センサー名と単位を事前に登録したい | [tagmetaimport](/ja/dbms/reference/command-line-tools/tagmetaimport/) · メタデータの列順を確認 | CSV があるクライアント |
| クラスタのノードの状態を確認するにはどうしますか。 | [machclusterctl](/ja/dbms/reference/command-line-tools/machclusterctl/) · `machclusterctl status` | Primary Coordinator の管理シェル |

PUT・GET は [machsql 組み込みコマンド](/ja/dbms/reference/command-line-tools/machsql/#put) です。アプリでは専用 API を使います。 [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)

{{< dbms_since "v9.0.0" >}}
Standard で DB サーバーが直接アクセスできるファイルを保存前に検査するには、[VALIDATE COPY](/ja/dbms/ingestion/validate-load/) を使います。`machloader` はクライアントでファイルを読みますが、SQL のファイルパスと読み取り権限はサーバー側で確認します。

## ツール一覧 {#tools}

| ツール | エディション | 説明 |
|------|--------|------|
| [machadmin](/ja/dbms/reference/command-line-tools/machadmin/) | Standard / Cluster | サーバーの起動/終了、データベースの作成/削除、ライセンス管理 |
| [machsql](/ja/dbms/reference/command-line-tools/machsql/) | Standard / Cluster | 対話型 SQL ターミナル |
| [machloader](/ja/dbms/reference/command-line-tools/machloader/) | Standard / Cluster | CSV などのテキストファイルのインポート/エクスポート |
| [csvimport / csvexport](/ja/dbms/reference/command-line-tools/csvimport-csvexport/) | Standard / Cluster | CSV ファイル専用の簡易インポート/エクスポートラッパー |
| [tagmetaimport](/ja/dbms/reference/command-line-tools/tagmetaimport/) | Standard / Cluster | TAG テーブルのメタデータの一括インポート |
| [machclusterctl](/ja/dbms/reference/command-line-tools/machclusterctl/) | Cluster | クラスタ全体の起動/終了/管理 |
| [machcoordinatoradmin](/ja/dbms/reference/command-line-tools/machcoordinatoradmin/) | Cluster | Coordinator ノードの管理とクラスタ構成 |
| [machdeployeradmin](/ja/dbms/reference/command-line-tools/machdeployeradmin/) | Cluster | Deployer ノードの管理 |

## machsql の接続オプションと管理コマンドを区別する {#distinguish-machsql-connection-options-from-management-commands}

以下は `machsql` の接続オプションです。オプション名と既定値はツールごとに異なるので、ほかのツールを使う場合はそのオプション一覧か `--help` の出力を確認してください。たとえば **`machsql -s` はサーバーアドレスの指定**、**`machadmin -s` はサーバーの停止** です。また、`machsql -f` は SQL ファイルの実行、`machadmin -f` はライセンス情報の表示です。

| オプション | 既定値 | 説明 |
|------|--------|------|
| `-s`, `--server` | 127.0.0.1 | サーバー IP アドレス |
| `-P`, `--port` | 5656 | サーバーポート番号 |
| `-u`, `--user` | SYS | ユーザー名 |
| `-p`, `--password` | 初期アカウントの例では MANAGER | ユーザーパスワード。省略すると対話形式で入力 |

## ツールの場所 {#tool-location}

インストールパッケージのツールは `$MACHBASE_HOME/bin/` ディレクトリにあります。使用できるツールはインストールした Edition とパッケージによって異なります。

```bash
ls "$MACHBASE_HOME/bin/"
# machadmin  machsql  machloader  csvimport  csvexport  tagmetaimport  ...
```

PATH に `$MACHBASE_HOME/bin` が登録されていれば、ツール名だけで実行できます。

```bash
export PATH="$MACHBASE_HOME/bin:$PATH"
command -v machsql
command -v machadmin
```

どちらのパスも意図したインストールホームを指していれば、[接続から最初の検索まで](/ja/dbms/getting-started/quick-start/)に進んでください。

## WebAdmin / MWA {#webadmin--mwa}

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 の WebAdmin や静的な ClusterAdmin UI を使っていた運用手順と起動スクリプトは、サーバーとクラスタのコマンドラインツールに移行してください。

[8.5 からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Collector {#collector}

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5 と 8.7 で使われていた Collector ツールは、`machcollector`、`machcollectord`、`machcollectoradmin`、正規表現ユーティリティの `machregex` です。アップグレード前に収集経路、解析規則、対象を記録してください。

[9.0.0 以降でサポートされない機能](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)
