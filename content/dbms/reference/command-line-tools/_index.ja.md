---
type: docs
title: '20.4 コマンドラインツールリファレンス'
weight: 40
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/
---

{{< dbms_since >}}

Machbaseはサーバー管理、データのインポート/エクスポート、クエリ実行のためのコマンドラインツールを提供します。このセクションでは各ツールのオプションと使用方法を確認できます。

## ツール一覧

| ツール | Edition | 説明 |
|------|--------|------|
| [machadmin](./machadmin/) | Standard / Cluster | サーバーの起動/終了、データベースの作成/削除、ライセンス管理 |
| [machsql](./machsql/) | Standard / Cluster | 対話型SQLターミナル |
| [machloader](./machloader/) | Standard / Cluster | CSVなどのテキストファイルのインポート/エクスポート |
| [csvimport / csvexport](./csvimport-csvexport/) | Standard / Cluster | CSVファイル専用の簡易インポート/エクスポートラッパー |
| [tagmetaimport](./tagmetaimport/) | Standard / Cluster | TAGテーブルのメタデータの一括インポート |
| [machclusterctl](./machclusterctl/) | Cluster | クラスター全体の起動/終了/管理 |
| [machcoordinatoradmin](./machcoordinatoradmin/) | Cluster | Coordinatorノードの管理とクラスター構成 |
| [machdeployeradmin](./machdeployeradmin/) | Cluster | Deployerノードの管理 |

## 共通の接続オプション

次は`machsql`の接続オプションです。オプション名とデフォルト値はツールごとに異なるため、
別のツールではそのオプションリファレンスや`--help`の出力を確認してください。特に、サーバーを
直接管理する`machadmin`のオプションとSQLクライアントの接続オプションを混同しないでください。

| オプション | デフォルト値 | 説明 |
|------|--------|------|
| `-s`, `--server` | 127.0.0.1 | サーバーIPアドレス |
| `-P`, `--port` | 5656 | サーバーポート番号 |
| `-u`, `--user` | SYS | ユーザー名 |
| `-p`, `--password` | MANAGER | ユーザーパスワード |

## ツールの場所

インストールパッケージのツールは`$MACHBASE_HOME/bin/`ディレクトリにあります。
使用できるツールはインストールしたEditionとパッケージによって異なります。

```bash
ls $MACHBASE_HOME/bin/
# machadmin  machsql  machloader  csvimport  csvexport  tagmetaimport  ...
```

PATHに`$MACHBASE_HOME/bin`が登録されていれば、ツール名だけで実行できます。

```bash
export PATH=$MACHBASE_HOME/bin:$PATH
machadmin -e
```

## WebAdmin / MWA

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5のWebAdminと静的ClusterAdmin UIを利用した手順と起動スクリプトは、サーバーとクラスタのコマンドラインツールへ移行します。

[8.5からの移行](../../reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Collector

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5と8.7では`machcollector`、`machcollectord`、`machcollectoradmin`と正規表現ツール`machregex`を使用しました。更新前に収集パス、解析規則、宛先を記録します。

[9.0.0以降でサポートされない機能](../support-scope-constraints/compatibility-version/#removed-features-900)
