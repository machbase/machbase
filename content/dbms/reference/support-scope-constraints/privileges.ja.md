---
type: dbms
title: "作業別の権限一覧"
weight: 70
toc: true
description: "接続、スキーマ変更、入力、検索に必要な権限を、それぞれ必要な対象にだけ付与します。"
aliases:
  - /dbms-9.0/reference/support-scope-constraints/privileges/
---

たとえば工場 A のファイルを開けてもロードが拒否される場合は、ファイルを読み取るアカウントと対象テーブルの所有者を個別に確認してください。`VALIDATE` で検査するだけでも実際のロードに必要な権限が確認されます。[ローカルファイルのロード権限](/ja/dbms/files/read/operations/#load-access) · [アカウントと権限](/ja/dbms/operations/security/)

{{< dbms_since >}}

## 権限エラーの確認順序 {#how-to-investigate-a-privilege-error}

1. アプリがどのサーバーのどの DB に **どのユーザー** で接続したかを確認します。8.7 以降の Standard では[現在の DB の照会](/ja/dbms/sql/syntax/database-syntax/#checking-the-current-database)を利用できます。
2. データベースに接続できても、別のユーザーのテーブルを照会したり変更したりする権限は別です。`factory_a.sys.sensor_log` は `factory_a` DB で `SYS` が所有する `sensor_log` を指します。
3. [テーブルごとの対応表](/ja/dbms/reference/support-scope-constraints/table-types-type/)で操作自体がサポート対象か確認します。LOG に対する通常の `UPDATE` は、権限を追加しても実行できません。
4. ファイルを扱う作業では、以下の[読み取りと書き込みの方向](#file-actions)を区別します。

## データベース権限 {#database-privileges}

アクティブなデータベースには直接接続するか `USE` で切り替えられます。バックアップを接続する `MOUNT` 権限は `MACHBASEDB` に対して付与します。すでにマウント済みのバックアップを読むユーザーには、その DB の `USAGE` と対象テーブルの `SELECT` を付与します。[マウント済みのバックアップ](/ja/dbms/reference/support-scope-constraints/backup-mount/#image-type)は読み取り専用であり、`USE` による切り替えや書き込みはできません。

| 権限 | 許可する操作 | 既定付与 |
|------|-------------|:--------:|
| `CONNECT` | アクティブ DB への接続、`USE`、オブジェクトの参照 | O（MACHBASEDB 互換） |
| `CREATE` | テーブル、ビュー、インデックス、ROLLUP、テーブルスペース、保持ポリシーの作成 | O |
| `DROP` | テーブル、ビュー、インデックス、ROLLUP、テーブルスペース、保持ポリシーの削除 | O |
| `ALTER` | テーブル構造の変更、`ALTER SYSTEM` の実行 | X |
| `BACKUP` | `BACKUP DATABASE` の実行 | X |
| `MOUNT` | `MOUNT DATABASE` / `UMOUNT DATABASE` の実行 | X |
| `USAGE` | マウントした DB の参照 | X |
| `DDL` | CREATE + DROP の組み合わせ（複合権限） | — |
| `ALL` | CONNECT、CREATE、DROP、ALTER、BACKUP を一括付与 | — |

> 既定付与欄の O は、`CREATE USER` で作成したユーザーが `MACHBASEDB` に対して既定で持つ互換用権限を示します。
> 他の論理データベースの権限は個別に付与します。

`DDL` は `CREATE` と `DROP` をまとめた権限です。列の追加には別途 `ALTER` が必要です。データベースの `ALL` にも、ほかのユーザーのテーブルで行を読み書きする DML 権限、`MOUNT`、`USAGE`、ファイルへのアクセス権限は含まれません。

## テーブル権限 {#table-privileges}

テーブル権限は、特定テーブルに対する DML 操作を制御します。

| 権限 | 許可する操作 |
|------|-------------|
| `SELECT` | 特定テーブルの SELECT による参照 |
| `INSERT` | 特定テーブルへの INSERT |
| `DELETE` | 特定テーブルの DELETE |
| `UPDATE` | 特定テーブルの UPDATE |
| `ALL` | `SELECT`、`INSERT`、`DELETE`、`UPDATE` の組み合わせ |

## DFQ の READ 権限 {#dfq-read-privileges}

{{< dbms_since "v9.0.0" >}}

| 権限 | 許可する操作 |
|---|---|
| `READ ON DIRECTORY` | 指定されたサーバーのディレクトリと配下のローカルファイルの読み取り |
| `READ ON ENDPOINT` | 実際の接続先と認証元の組み合わせが一致するリモートファイルの読み取り |
| `READ ON STAGE` | 登録先の一覧、構造、内容の照会 |
| `WRITE ON STAGE` | ファイルと空フォルダーの作成・削除。[移動と再帰削除](/ja/dbms/stage/privileges/#changes)には READ も必要 |

Standard Edition で、現在の DB と利用者ごとに付与します。 VIEW でも実行者の READ 権限を検査します。 [DFQ ファイル読込の権限](/ja/dbms/operations/security/privileges/#dfq-file-reads)で付与・回収・検証を確認してください。

### ファイル操作ごとの権限 {#file-actions}

9.0 Standard では、入力ファイルには `READ` が必要です。出力は直接パス・URI に `COPY`、[ステージ](/ja/dbms/stage/privileges/#actions)に `WRITE` を付与します。両者は独立しています。

| 作業 | 入力元で確認すること | 出力先で確認すること |
|---|---|---|
| ファイルを読み取って照会だけを実行 | 入力元の `READ` | 結果をクライアントへ返す |
| `VALIDATE COPY` または `COPY ... FROM FILE` | 入力元の `READ` | 対象テーブルの `INSERT` |
| `VALIDATE INSERT` または `INSERT ... SELECT` | 入力元テーブルの `SELECT` またはファイルの `READ` | 対象テーブルの `INSERT` |
| 検索結果を `COPY ... TO FILE` で保存 | 入力元テーブルの `SELECT` | 直接指定は `COPY`、ステージは `WRITE` |
| ファイルを別の形式に変換 | 入力元の `READ` | 直接指定は `COPY`、ステージは `WRITE` |

ローカルパスでは DB サーバープロセスにも適切な読み取り・書き込み権限が必要です。リモートの場合は、実際の接続先のスキーム、ホスト、ポート、認証方式を照合します。[ディレクトリとエンドポイントの出力権限](/ja/dbms/sql/syntax/user-auth-syntax/#grant-copy--revoke-copy)と[ロード検証の実習](/ja/dbms/ingestion/validate-load/)を確認してください。

## GRANT / REVOKE 構文 {#grant-revoke-syntax}

以下のコマンドはアカウントごとに異なる目的で使う例です。既存の DB、ユーザー、テーブルが必要です。`GRANT CONNECT ON DATABASE factory_a` は権限を付与するだけで、実行したセッションの DB は切り替えません。`sys.sensor_data` は **現在の DB** にあるテーブルです。正しい DB で必要な文だけを実行してください。

```sql
-- データベース権限を付与
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO app_user;
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT ALL ON DATABASE factory_a TO admin_user;

-- テーブル権限を付与
GRANT SELECT ON sys.sensor_data TO reader_user;
GRANT INSERT ON sys.sensor_data TO writer_user;

```

次の文は権限を取り消す場合だけ使います。DB、対象テーブル、ユーザーが正しいことを先に確認してください。

```sql
-- 権限を取り消す
REVOKE SELECT ON sys.sensor_data FROM reader_user;
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

## 権限が必要な主な操作 {#privileges-for-common-operations}

| 操作 | 必要な権限の種類 | 必要な権限 |
|------|-------------|---------|
| `CREATE TABLE` | データベース | CREATE |
| `DROP TABLE` | データベース | DROP |
| `ALTER TABLE` | データベース | ALTER |
| `BACKUP DATABASE` | データベース | BACKUP |
| `MOUNT DATABASE` | データベース | MOUNT |
| テーブルの SELECT | テーブル | SELECT |
| テーブルの INSERT | テーブル | INSERT |
| テーブルの UPDATE | テーブル | UPDATE |
| テーブルの DELETE | テーブル | DELETE |
| ローカルファイルの READ | サーバーのディレクトリ | READ ON DIRECTORY とサーバー OS の読込権限 |
| リモートファイルの READ | リモートのエンドポイント | READ ON ENDPOINT と対応する認証元 |

## 権限の状態確認 {#checking-privileges}

```sql
SELECT NAME, USER_ID FROM M$SYS_USERS ORDER BY USER_ID;

-- データベースとテーブルの権限記録
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

上の 2 番目の照会は `APP_USER` が対象です。例の `reader_user` を調べる場合は条件を `READER_USER` に変更してください。`DB_NAME`、`OWNER_NAME`、`TABLE_NAME` で対象を照合します。SYS は全権限の記録を、一般ユーザーは自分の記録を照会します。ファイルの読み取り権限は[対象アカウントで READ を実行](/ja/dbms/operations/security/privileges/#verifying-dfq-privileges)して確認します。

## 詳細リファレンス {#detailed-reference}

権限モデル全体の説明と例は、[権限管理](/ja/dbms/operations/security/privileges/)を参照してください。

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[対象別の権限](/ja/dbms/backup/disk/#grants) · [S3 接続先](/ja/dbms/backup/s3/#endpoint) · [ステージ](/ja/dbms/backup/stage/) · [テーブル別名の所有者](/ja/dbms/backup/mount-table/)
