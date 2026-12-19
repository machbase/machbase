---
type: dbms
title: DATABASE の作成・選択・削除
weight: 220
toc: true
description: 接続中のインスタンスで論理データベースを選び、別のデータベースのテーブル名と権限を確認します。
aliases:
  - /dbms/reference/sql/syntax/database-syntax/
  - /dbms-9.0/reference/sql/syntax/database-syntax/
---

{{< dbms_since "v8.7.0" >}}

Standard Edition では同じサーバーを使う工場 A と B を別の論理データベースに分けられます。サーバーインスタンスの物理ストレージを作成・削除する `machadmin -c`、`machadmin -d` とは区別してください。

| 目的 | 文 | 実行後の確認 |
|---|---|---|
| 工場 A の論理 DB を作成 | `CREATE DATABASE factory_a` | [DB 一覧](#checking-the-current-database)に名前があるか確認 |
| 現在の接続で工場 A を選択 | `USE factory_a` | `CURRENT_DATABASE()` の結果が `FACTORY_A` |
| 接続を切り替えずに工場 A のログを読む | `SELECT * FROM factory_a.sys.sensor_log` | 指定した所有者のテーブルか確認 |
| 書き込みを一時的に制限 | `ALTER DATABASE factory_a READ ONLY` | 変更対象の DB を引き続き参照できるか確認 |

一連の実習は[工場別の論理 DB 運用](/ja/dbms/operations/admin/multi-database/)で行います。以下は各コマンドの例です。

## CREATE DATABASE {#create-database}

{{< sql_syntax name="database" >}}

```text
create_database_stmt ::=
    'CREATE DATABASE' ['IF NOT EXISTS'] database_name
```

`CREATE DATABASE` は現在のインスタンスにアクティブな論理データベースを作成します。新しいデータベースの既定のアクセスモードは `READ WRITE` です。ユーザーと認証情報はインスタンス全体で共有し、テーブル、ビュー、インデックス、オブジェクト権限はデータベースごとに管理します。

```sql
CREATE DATABASE factory_a;
CREATE DATABASE IF NOT EXISTS factory_b;
```

## ALTER DATABASE {#alter-database}

```text
alter_database_stmt ::=
    'ALTER DATABASE' database_name ( 'READ ONLY' | 'READ WRITE' )
```

`READ ONLY` のデータベースは参照できますが、書き込み DML、Append、変更 DDL は実行できません。実行中の書き込みを終了してからモードを切り替えてください。最初の文は書き込みを制限する際に、2 番目は作業後に書き込みを再び許可する際に実行します。

```sql
ALTER DATABASE factory_a READ ONLY;
ALTER DATABASE factory_a READ WRITE;
```

## DROP DATABASE {#drop-database}

```text
drop_database_stmt ::=
    'DROP DATABASE' ['IF EXISTS'] database_name
    [ 'RESTRICT' | 'CASCADE' | 'FORCE' | 'CASCADE FORCE' | 'FORCE CASCADE' ]
```

> **削除前の確認** `MACHBASEDB` と現在の接続で選択中のデータベースは削除できません。
> `USE MACHBASEDB` などで別のアクティブな DB を選び、`CURRENT_DATABASE()` で切り替えを確認してください。
> 対象のバックアップを実際に読めることを確認し、その DB に書き込むアプリやジョブを停止します。

| オプション | 削除範囲と注意点 |
|---|---|
| `RESTRICT` | オブジェクトや使用中の参照が残っている場合は削除しない |
| `CASCADE` | 対象のオブジェクト、メタデータ、DB 固有の権限も削除 |
| `FORCE` | 終了可能なセッション、実行中の文、カーソル、ジョブの参照を解除。接続中のアプリに影響 |
| `CASCADE FORCE` または `FORCE CASCADE` | オブジェクトと参照の両方を削除 |

削除に失敗したら残っているオブジェクトと接続を調べてください。原因を把握せずにオプションを追加して再実行すると、参照中のデータまで失う可能性があります。

## USE {#use}

```text
use_database_stmt ::= 'USE' ['DATABASE'] database_name
```

`USE` と `USE DATABASE` は現在の接続のデータベースだけを切り替えます。進行中のトランザクションがある場合や、マウントした読み取り専用のバックアップを選んだ場合は失敗します。以下の 2 文を両方実行すると、現在の接続で最後に選択された DB は `FACTORY_B` です。

```sql
USE factory_a;
USE DATABASE factory_b;
```

## 現在のデータベースの確認 {#checking-the-current-database}

```sql
SELECT CURRENT_DATABASE();
SELECT DATABASE();
SELECT CURRENT_CATALOG;
SHOW CURRENT DATABASE;
SHOW DATABASES;
```

アプリでは `CURRENT_DATABASE()` で実際の DB を確認します。接続オプションで初期 DB を指定した場合やプールから接続を借り直した場合も、最初のクエリ前に確認すると別の DB への誤入力を防げます。`SHOW` の例は machsql で実行します。

## オブジェクト名 {#object-names}

テーブル・ビューと DML の対象は、次の形式で指定できます。

```text
table_name                         -- 現在のデータベース、現在のユーザー
owner.table_name                   -- 現在のデータベース、指定した所有者
database_name.owner.table_name    -- 指定したデータベース、指定した所有者
```

2 つの部分からなる名前は常に `所有者.テーブル` を表します。`factory_a.sensor_log` は現在の DB でユーザー `factory_a` が所有するテーブルです。別の DB を指定する場合は `factory_a.sys.sensor_log` のように 3 つの部分すべてを記述します。次の例では両方のテーブルがすでに存在する必要があります。

```sql
SELECT * FROM factory_a.sys.sensor_log;
INSERT INTO factory_b.app.orders VALUES (1, 'ready');
```

別のアクティブな DB を直接参照するには、対象 DB に対する `CONNECT` とテーブルに必要な DML 権限の両方が必要です。インデックス名や `LOAD DATA` の対象などには各構文の名前の制約が適用されます。

## 権限構文とデータベース範囲 {#privilege-syntax-and-database-scope}

DB 権限とテーブル権限は別です。以下の最後の `REVOKE` は `app_a` の接続権限を取り消す場合だけ実行します。

```sql
GRANT CONNECT ON DATABASE factory_a TO app_a;
GRANT CREATE, ALTER ON DATABASE factory_a TO deployer;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_a;
REVOKE CONNECT ON DATABASE factory_a FROM app_a;
```

マウントした DB の参照には、その DB に対する `USAGE` とテーブルに対する `SELECT` の両方が必要です。`MOUNT DATABASE` と `UMOUNT DATABASE` を実行する権限は[USER と AUTH の構文](/ja/dbms/sql/syntax/user-auth-syntax/#grant-revoke)および[複数データベースの運用ガイド](/ja/dbms/operations/admin/multi-database/)を参照してください。

## BACKUP/RESTORE との関係 {#relationship-to-backup-restore}

論理 DB の復元には[単一論理 DB のバックアップ](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#restore)を使います。複数のアクティブな DB を含むインスタンス全体のイメージは、単一の論理 DB としてマウント・復元できません。[テーブルバックアップをマウントして確認](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database)する場合も、先に対象とイメージの種類を確認してください。
