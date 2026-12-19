---
type: dbms
title: "インストール後の確認項目"
weight: 50
toc: true
description: "サーバーの稼働状態、実際の接続先、読み書きの順に確認します。Cluster Edition ではレプリケーションの状態も確認します。"
nextstep: getting-started/quick-start
aliases:
  - /dbms/installation-deployment-upgrade/validation-checklist/
  - /dbms-9.0/installation-deployment-upgrade/validation-checklist/
---

{{< dbms_since >}}

新規インストールやアップグレードの後は、**最初に失敗した手順**を探すと原因を絞れます。実際のホスト、ホーム、アドレスとポート、確認時刻を記録し、更新後であれば以前の記録と照合してください。

{{< dbms-path "導入後の検証手順" "プロセス" "ポート" "接続" "バージョンとライセンス" "読み書き" "Cluster のレプリケーション" >}}

| 担当作業 | 実行する項目 | 合格基準 |
|---|---|---|
| DB に接続するアプリの開発 | [手順 3～5](#connect) | 目的のサーバーと DB に接続して読み取りに成功 |
| Standard の新規導入 | [手順 1～6](#standard) | サービスで使う経路から書き込み、同じ値を読み取れる |
| Cluster の新規デプロイ | [手順 7～9](#cluster) と Broker での[手順 4～5](#version) | 各役割の状態が一致し、SQL 実行と複製を確認 |
| 以前のバージョンからの移行 | 環境別の手順と[互換性の点検](#upgrade) | 主なデータの件数、時間範囲、業務クエリの結果を照合 |

## Standard Edition のチェックリスト {#standard}

### 1. サーバープロセスの確認 {#1-check-the-server-process}

サーバーにログインし、対象インスタンスの `MACHBASE_HOME` と実行ファイルを確認します。以下は Linux 端末の例です。Windows ではインストール先の `machadmin.exe -e` を実行します。

```bash
printf '%s\n' "$MACHBASE_HOME"
command -v machadmin
machadmin -e
```

```text
Machbase server is running with PID(<pid>).
```

`<pid>` に稼働中のプロセス番号が表示されます。複数インスタンスがある場合はパスと番号を照合します。Linux では次のコマンドでプロセスを確認できます。

```bash
ps -ef | grep machbased | grep -v grep
```

サーバーが停止している場合、直近の起動ログを先に確認してください。既存 DB の復旧のために `machadmin -c` を再実行しないでください。

### 2. 待ち受けポートを確認する {#2-check-the-listening-port}

```bash
ss -ltnp 'sport = :5656'
```

```text
LISTEN 0 128 0.0.0.0:5656 ...
```

上のアドレスは出力形式の例です。ポートを変更した場合は `5656` を実際の番号に置き換えます。`127.0.0.1` だけで待ち受けると接続できるのは同じホストからだけです。ポートが開いていても、リモートアプリの通信経路や権限は別途確認が必要です。

### 3. machsql の接続テスト {#connect}

アプリを実行するコンピューターから接続します。サーバーとは別の機器なら `127.0.0.1` を**サーバーのアドレス**に変更し、実際のアカウントを使います。新規実習環境の初期管理者とパスワードは `SYS` と `MANAGER` です。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

パスワード入力後に次のように `Mach>` が出ればログイン成功です。

```text
MACHBASE_CONNECT_MODE=INET, PORT=5656 EDITION=STANDARD
Mach>
```

ローカルからしか接続できない場合は、待ち受けアドレス、ポートの対応、アクセス制御、ファイアウォールを確認します。認証に失敗するならユーザー、認証方式、有効期限、接続後のオブジェクト参照に失敗するなら DB の選択と SQL 権限を確認してください。

### 4. 接続先のサーバービルドとエディションを確認する {#version}

ここからは `Mach>` で 1 文ずつ実行します。

```sql
SELECT * FROM V$VERSION;
```

| 列 | 確認事項 |
|---|---|
| `EDITION` | Standard、Cluster など導入したエディションと一致するか |
| `BINARY_SIGNATURE` | 接続先で実行中のバイナリのビルド情報 |
| `BINARY_DB_*`, `BINARY_META_*` | 実行ファイルが使用する DB とメタデータの形式バージョン |
| `FILE_DB_*`, `FILE_META_*` | 実ファイルの DB とメタデータの形式バージョン |

`machbased -v` はコマンドを実行したコンピューター上のバイナリの情報を表示します。製品のリリース番号と内部ファイル形式のバージョン番号も異なります。[V$VERSION の列](/ja/dbms/reference/system-catalog/virtual-table-full/#vversion)を確認してください。

{{< dbms_since "v8.7.0" >}} Standard Edition で作業対象の論理データベースを確認します。
既定のデータベースを使った場合は `MACHBASEDB` が表示されます。

```sql
SELECT CURRENT_DATABASE();
```

### 5. ライセンスの確認 {#5-check-the-license}

```sql
SELECT ID, ISSUE_DATE, TYPE, VIOLATE_STATUS FROM V$LICENSE_INFO;
```

`TYPE` が予定の種類と一致するか確認します。`VIOLATE_STATUS` が 0 なら直近の点検では違反はありません。`ISSUE_DATE` は発行日です。有効期間も[ライセンス管理](/ja/dbms/operations/license/)で別途確認してください。違反があれば `VIOLATE_MSG` とサーバーログを照合します。

既定の Express で容量超過により SELECT が制限されると、管理者もこのビューを照会できません。[エラー 3038 の対処](/ja/dbms/troubleshooting/express-3038/)でサーバーログの確認から始めてください。

### 6. 1 行を入力して照会する {#6-insert-and-query-one-row}

書き込みの確認は、テーブルの作成、入力、検索、削除の権限がある**専用の実習 DB** で行います。`SHOW TABLES;` で `check_test` が存在しないことを確認し、ある場合はすべての文で別の名前を使います。作成に失敗したら次に進まないでください。

```sql
CREATE LOG TABLE check_test (id INTEGER, ts DATETIME);
```

```sql
INSERT INTO check_test (id, ts) VALUES (1, NOW);
SELECT id, ts FROM check_test;
```

`id=1` の 1 行と入力時刻を確認します。保存時刻は実行ごとに異なります。確認後は今回作成した実習用テーブルだけを削除してください。

```sql
DROP TABLE check_test;
```

ここまでで LOG への入力を確認できました。実際のサービスが TAG、TRANSACTION、または SDK の APPEND を使う場合は、同じテーブル種別と入力方法で少量の代表データを入れ、検索結果を照合してください。

## Cluster Edition の追加チェックリスト {#cluster}

### 7. ノードごとの目標状態を確認する {#7-check-each-nodes-desired-state}

Coordinator の管理シェルで確認します。

```bash
machcoordinatoradmin --cluster-status
```

役割別のノード数をデプロイ計画と照合します。正常時の表示は Coordinator の `primary`、Broker の `leader`、Warehouse の複製状態など、役割により異なります。[構成例とコマンド](/ja/dbms/operations/install/cluster-edition/#machclusterctl-status-check-state)を参照してください。

### 8. Broker の接続テスト {#8-test-a-broker-connection}

クライアントから Broker の SQL サービスポートに接続します。管理ポートやリンクポートでは実行できません。

```bash
machsql -s 192.168.1.11 -P 5656 -u SYS
```

`Mach>` で次の **Cluster 専用**ビューを照会します。Standard にはこのビューがないため `ERR-02025` が返る場合があります。Standard なら [Standard の確認項目](#standard)の手順 6 までを実施します。Cluster に接続する予定ならホストと Broker のポートを再確認してください。

```sql
SELECT * FROM V$NODE_STATUS;
```

[V$NODE_STATUS](/ja/dbms/reference/system-catalog/virtual-table-full/#vnode_status) は接続したノードについて 1 行を返します。`NODETYPE` が Broker か確認し、`HOST` と `STATE` を手順 7 の結果と照合します。`COORD_HOST` と `COORD_HTTP_ADMIN_PORT` は Coordinator のアドレスと管理ポートです。全ノードとグループの構成は `machcoordinatoradmin --cluster-status` で確認します。

### 9. データレプリケーションの確認 {#9-check-data-replication}

Broker 経由で実習専用テーブルを作成します。手順 6 と同じく、先に名前が未使用であることを確認します。

```sql
CREATE LOG TABLE cluster_check_test (id INTEGER, ts DATETIME);
```

```sql
INSERT INTO cluster_check_test (id, ts) VALUES (1, NOW);
SELECT COUNT(*) FROM cluster_check_test;
```

最初のクエリで確認する値は 1 です。次の二つは**別々に**確認してください。

- **SQL 経路** — Broker 経由で入力した 1 行を読み取れるか確認します。
- **複製経路** — `machcoordinatoradmin --cluster-status` で同一グループの active と standby のペアを確認します。必要に応じて運用担当者が各ノードのネイティブポートから同じクエリの結果を比較します。異なる Warehouse グループは別のデータを保管している場合があります。

複製診断用の直接接続をアプリの通常接続には使わないでください。検証後は Broker 接続に戻り、実習用テーブルを整理します。

```sql
DROP TABLE cluster_check_test;
```

## 完了基準と問題発生時の対応 {#acceptance-criteria-and-troubleshooting}

| 最初に失敗した確認 | 先に記録する情報 | 対処 |
|---|---|---|
| サーバー起動 | ホームと `machbase.trc` の最初のエラー | [起動失敗](/ja/dbms/troubleshooting/server-connection/) |
| 接続・認証 | クライアントの接続先アドレス、ポート、エラー番号 | [接続と認証](/ja/dbms/troubleshooting/server-connection/#a-connection-cannot-be-established) |
| 検索制限 | 実際のライセンスと直近の確認ログ | [Express のストレージ](/ja/dbms/troubleshooting/express-3038/) |
| テーブル作成・入力 | 所有者、DB、権限、最初に失敗した SQL とエラーコード | [入力の問題](/ja/dbms/troubleshooting/item/) |
| 役割と複製状態 | ノードアドレス、グループ、目標状態と現在の状態 | [Cluster の診断](/ja/dbms/troubleshooting/cluster/) |

既定のログは `$MACHBASE_HOME/trc/machbase.trc` です。サポート依頼にはパスワードやライセンスファイルの原文を含めないでください。[運用と障害診断](/ja/dbms/operations/admin/diagnosis-observability/)を参照してください。

サーバー、接続、権限、代表的な SQL、必要な複製の確認がすべて通ったらサービスの受け入れを進めます。再起動後のデータ保持を確かめるには、別の検証環境で正常停止・再起動の前後の結果を比較します。実データのあるサーバーを実習用に再初期化しないでください。

## 9.0 への移行後の確認 {#upgrade}

{{< dbms_since "v9.0.0" >}}

DDL エラー後の保存行と、日付入力の小数秒および `Z` の解釈を照合します。1 回の要求で SQL は 1 文だけ送り、新しい SDK の結果型とエラーコードも確認します。[バージョン別の変更点](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)を参照してください。
