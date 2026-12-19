---
type: dbms
title: 基本コマンド早見表
weight: 30
toc: true
description: サーバー側で実行する管理コマンド、クライアント側の接続コマンド、接続後の SQL を区別します。
nextstep: getting-started/choose-next-doc
aliases:
  - /dbms-9.0/getting-started/command-cheatsheet/
---

{{< dbms_since >}}

## どこに入力するか {#where-do-i-type-a-command}

| 画面に表示されるもの | 入力先 | 実行できる操作 |
|---|---|---|
| `$`、`C:\>`、`PS>` など | OS の端末 | `machsql` で DB に接続。サーバー上では `machadmin` で状態を確認 |
| `Mach>` | machsql | SQL と `SHOW TABLES;`、`DESC` などの組み込みコマンドを実行 |
| [Neo SQL エディター](/ja/neo/getting-started/sql-editor/) または SDK | SQL 実行画面またはプログラム | 接続先 DB で SQL を実行。OS コマンドは端末で実行 |

以下はプロンプトを除いた入力内容です。対話形式のクライアントでは各 SQL 文の末尾にセミコロンを付けます。
{{< dbms_version_status "changed" "v9.0.0" >}}
9.0 では [1 回の実行要求につき SQL を 1 文](/ja/dbms/sql/syntax/#one-statement)送信します。`machsql` はスクリプト中の文を 1 つずつサーバーに送ります。

### クライアントから接続する {#connect-from-the-client}

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

`-s` はサーバーのアドレス、大文字の `-P` はポート、`-u` は DB アカウントです。小文字の `-p` はパスワードの指定で、省略すると入力を求められます。`127.0.0.1` はコマンドを実行するマシンです。リモートなら実際のサーバーアドレス、Cluster なら Broker のアドレスに変更してください。

作成済みの SQL ファイルを実行するには、`-f` に**クライアント側のファイルパス**を指定します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f file.sql
```

新規インストール時の管理者は `SYS`、初期パスワードは `MANAGER` です。実際の接続には発行されたアカウントを使います。アカウントと認証方法は [machsql オプション](/ja/dbms/reference/command-line-tools/machsql/)で確認してください。

### サーバーのホストで稼働状態を確認する {#check-the-server-on-its-host}

サーバーの管理アカウントで `MACHBASE_HOME` が対象インスタンスを指しているか確認してから実行します。

```bash
machadmin -e
```

サーバーが稼働中なら PID が表示されます。これだけではリモート接続を確認できません。[インストールの検証](/ja/dbms/operations/install/validation-checklist/)で接続経路も確認します。

## 接続と現在時刻の確認 {#check-the-connection-and-current-time}

`Mach>` で次の SQL を実行します。ビルドとエディションを確認し、そのバージョンに合う文を使用してください。

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

{{< dbms_since "v8.7.0" >}} Standard Edition で現在選択している論理データベースを確認します。

```sql
SELECT CURRENT_DATABASE();
```

{{< dbms_since >}} テーブルがなくても接続と照会を確認できます。結果は 1 です。

```sql
SELECT 1;
```

{{< dbms_since "v9.0.0" >}} 現在の日付、現地時刻、現在のタイムスタンプを比較します。

```sql
SELECT CURRENT_DATE, LOCALTIME, CURRENT_TIMESTAMP;
```

## machsql で実行する SQL {#sql-to-run-in-machsql}

### 組み込みコマンド {#built-in-command}

| 操作 | 入力 | 確認内容 |
|---|---|---|
| テーブル一覧 | `SHOW TABLES;` | 実習用の名前がすでに使われていないか確認 |
| 列と型 | `DESC DBMS_GS_QUICK;` | クイックスタートのテーブルを削除する前に実行 |
| ライセンス | `SHOW LICENSE;` | ライセンスの種類と日付 |
| 接続の終了 | `EXIT;` | 端末に戻る。サーバーは引き続き稼働 |

### よく使う SQL のひな型 {#common-sql-patterns}

`table_name`、`n`、`...` は実際の名前や値に置き換えます。そのまま実行できる例は [10 分で始めるクイックスタート](/ja/dbms/getting-started/quick-start/)を参照してください。

| 操作 | SQL の書式 |
|---|---|
| TAG テーブルの作成 | `CREATE TAG TABLE table_name (name VARCHAR(n) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE);` |
| LOG テーブルの作成 | `CREATE LOG TABLE table_name (...);` |
| TRANSACTION テーブルの作成 | `CREATE TRANSACTION TABLE table_name (...);` |
| データ入力 | `INSERT INTO table_name VALUES (...);` |
| 条件に一致するデータの検索 | `SELECT ... FROM table_name WHERE ...;` |
| 結果の並べ替え | `SELECT ... FROM table_name ORDER BY ...;` |
| 実習用テーブルとデータの削除 | `DROP TABLE table_name;` |

{{< dbms_version_status "changed" "v8.7.0" >}}
既定のテーブルの種類は 8.5 の LOG から 8.7.0 以降の TRANSACTION に変わりました。TRANSACTION は Standard Edition で利用できます。複数バージョンで使う例では種類を明示します。[DDL 構文](/ja/dbms/sql/syntax/ddl-syntax/#table-types)を参照してください。

`DROP TABLE` を実行する前に接続先 DB とテーブル所有者を確認します。今回の実習で自分が作成したテーブルだけを削除してください。
