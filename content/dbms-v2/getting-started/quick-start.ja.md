---
type: dbms-v2
title: 10 分で始めるクイックスタート
weight: 20
toc: true
original: /ja/dbms/getting-started/quick-start/
description: 起動済みのサーバーに接続してサービス開始イベントを保存し、発生時刻と受信時刻を区別します。
nextstep: getting-started/first-sensor
---

{{< dbms_since >}}

サーバーが用意できたら、まず**読み取りだけで接続を確認**します。書き込み権限があれば実習用の LOG テーブルに 1 行追加し、`サービスを開始しました` が表示されることを確認します。インストール時間は 10 分に含まれません。

{{< v2-path "実習の流れ" "サーバーに接続" "バージョン確認" "テーブルを作成" "1 行挿入" "2 つの時刻を比較" >}}

## 開始位置を選ぶ {#choose-where-to-begin}

| 現在の状況 | 開始する手順 |
|---|---|
| サーバーがない | [Linux にインストール](/ja/dbms-v2/operations/install/standard-edition/#linux)、[Windows にインストール](/ja/dbms-v2/operations/install/standard-edition/#windows)、または[導入方法を選択](/ja/dbms-v2/operations/install/) |
| サーバーがあり、端末を使用中 | [手順 1. 接続](#connect) |
| `Mach>` が表示されている | [手順 2. バージョン確認](#read-only) |
| Neo の SQL エディターを使用中 | [接続先を確認](/ja/neo/sql/)してから[手順 2](#read-only)に進みます。`SHOW`、`DESC`、`EXIT` は machsql だけで実行してください。 |

この例は同じマシン上の `127.0.0.1:5656` に接続します。別のマシンを使う場合はそのアドレスと SQL ポートを指定してください。Cluster Edition では **Broker** に接続します。

### 1. 端末から接続する {#connect}

Linux の端末または Windows のコマンドプロンプトで実行します。ポート番号の指定には大文字の `-P` を使います。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

プロンプトで実習用アカウントのパスワードを入力します。新規インストール時の管理者は `SYS`、初期パスワードは `MANAGER` です。別のアカウントを使う場合は `-u SYS` を変更してください。本番では発行されたアカウントを使い、実際のパスワードをコマンド履歴に残さないでください。

```text
Machbase User Password:
...
Mach>
```

**`Mach>` は入力待ちの表示です。** 次の手順では `Mach>` を除いた SQL だけを入力します。各文の末尾にセミコロン（`;`）を入力して Enter キーを押してください。

### 2. データを変更せずにサーバーを確認する {#read-only}

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

ビルド情報とエディションが 1 行表示されれば、SQL の送信と応答を確認できました。実習用サーバーと異なる場合はここで中止してください。読み取り専用アカウントの場合はここまでとし、[コマンド早見表](/ja/dbms-v2/getting-started/command-cheatsheet/)を参照します。

パッケージによっては `BINARY_SIGNATURE` にビルド識別子が表示されます。DB と META の保存形式番号は製品のリリース番号とは異なります。[パッケージと稼働中のサーバーの照合](/ja/dbms-v2/operations/install/validation-checklist/#version)も参照してください。

## イベントを 1 件保存して読み取る {#store-and-read-one-event}

テーブルの作成・削除と行の挿入・照会ができる**実習用 DB とアカウント**を使います。手順 3～5 を 1 文ずつ実行するか、[SQL ファイルを実行](#script)してください。`machsql` で `SHOW TABLES;` を実行し、`DBMS_GS_QUICK` がないことを確認します。同名のテーブルがある場合は、例全体で別の名前に置き換えてください。

### 3. イベントを記録する LOG テーブルを作る {#3-create-a-log-table-for-events}

```sql
CREATE LOG TABLE DBMS_GS_QUICK (
  EVENT_ID INTEGER,
  EVENT_TIME DATETIME,
  LEVEL VARCHAR(10),
  MESSAGE VARCHAR(40)
);
```

作成に成功したら次に進みます。`machsql` で `DESC DBMS_GS_QUICK;` を実行して、宣言した 4 列と型を確認します。LOG に自動で追加される `_arrival_time` は手順 5 で照会します。

{{< dbms_version_status "changed" "v8.7.0" >}}
テーブルの種類を省略した場合、8.5 では LOG、8.7.0 以降では TRANSACTION が既定です。ログを保存する場合は [CREATE LOG TABLE](/ja/dbms-v2/sql/syntax/ddl-syntax/#table-types) で種類を明示してください。

### 4. サービス開始イベントを挿入する {#4-insert-the-service-start-event}

```sql
INSERT INTO DBMS_GS_QUICK (EVENT_ID, EVENT_TIME, LEVEL, MESSAGE)
VALUES (
  1,
  TO_DATE('2026-07-02 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
  'INFO',
  'サービスを開始しました'
);
```

`TO_DATE` は例の日付と時刻を `DATETIME` 型に変換します。挿入件数が 1 行であることを確認してください。成功後に同じ文をもう一度実行すると、同じイベントの行が増えます。

### 5. 2 つの時刻を比較する {#5-compare-the-two-timestamps}

```sql
SELECT _arrival_time, EVENT_ID, EVENT_TIME, LEVEL, MESSAGE
FROM DBMS_GS_QUICK
ORDER BY EVENT_ID;
```

新しく作ったテーブルからは次のような 1 行が返ります。小数秒は省略しています。

| _arrival_time | EVENT_ID | EVENT_TIME | LEVEL | MESSAGE |
|---|---:|---|---|---|
| サーバーが入力を受け取った時刻 | 1 | 2026-07-02 09:00:00 | INFO | サービスを開始しました |

`EVENT_TIME` は機器やアプリケーションが記録した**発生時刻**です。この例では DBMS が**受信時刻**を `_arrival_time` に自動記録します。昨日のアラームを今日収集した場合、発生日は昨日、受信日は今日です。目的に応じて[照会に使う時刻](/ja/dbms-v2/tables/log/arrival-time-model/)を選んでください。

### 6. 実習テーブルを削除して切断する {#cleanup}

照会を終えたら、**自分で作成した実習テーブルだけ**に次のコマンドを実行します。名前を変えた場合は `DROP TABLE` にも変更後の名前を指定します。保存した行も削除されます。

```sql
DROP TABLE DBMS_GS_QUICK;
```

`machsql` では `EXIT;` で切断します。次の実習に進むときは DBMS サーバーを起動したままにします。

## SQL ファイルで実行する {#script}

[初めての LOG 実習ファイルをダウンロード](/assets/dbms-v2/ja/start/first-log.sql)

ファイルには手順 3～5 の 3 文だけが入っています。**実習用 DB に `DBMS_GS_QUICK` がないことを確認し、1 回だけ実行してください。** 同名のテーブルがある場合は実行しないでください。Linux では、たとえば `/tmp/dbms_gs_quick.sql` として保存します。Windows では `-f` の後に実際のパスを指定します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f /tmp/dbms_gs_quick.sql
```

`-f` はクライアント側の SQL ファイルを読み取ります。結果を確認し、[手順 6](#cleanup)で実習用テーブルを別途削除します。対話形式で実習を終えていれば、このファイルを再実行する必要はありません。

## トラブルシューティング {#troubleshooting}

| 症状 | 次の対処 |
|---|---|
| `machsql` が見つからない | コマンドを実行したマシンのインストール先と `PATH` を確認します。Linux では `"$MACHBASE_HOME/bin/machsql"` で起動できます。 |
| 接続または認証に失敗する | [サーバーの状態、ポート、アカウント](/ja/dbms-v2/troubleshooting/server-connection/)の順に確認します。 |
| テーブルがすでにある | 次の INSERT を実行せず、`DESC DBMS_GS_QUICK;` で確認します。自分で作成した実習テーブルだけを削除するか、新しい名前でやり直してください。 |
| 同じ行が複数表示される | 同じ INSERT を繰り返していないか確認します。LOG は入力のたびに履歴を追加します。 |
| 結果が表示されない | 同じサーバーと DB に接続しているか、INSERT が成功したかを確認します。[入力のトラブルシューティング](/ja/dbms-v2/troubleshooting/item/)を参照してください。 |

次に[センサーデータの保存](/ja/dbms-v2/getting-started/first-sensor/)または [CSV の照会](/ja/dbms-v2/getting-started/first-file/)に進みます。
