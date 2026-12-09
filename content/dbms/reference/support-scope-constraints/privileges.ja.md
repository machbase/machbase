---
type: docs
title: '19.6.7 権限別機能サポート表'
weight: 70
toc: true
aliases:
  - /dbms-8.9/reference/support-scope-constraints/privileges/
---

{{< dbms_since >}}

Machbaseの権限は、適用範囲に応じて**データベース権限**と**テーブル権限**に分かれます。

## データベース権限

データベース権限は、指定したアクティブデータベースの範囲に適用します。`MOUNT`は
`MACHBASEDB`に付与します。マウント済みデータベースへのアクセスには、`USAGE`と
テーブルの`SELECT`権限を個別に付与します。

| 権限 | 許可する操作 | デフォルトで保有 |
|------|-------------|:--------:|
| `CONNECT` | アクティブデータベースへの接続、`USE`、オブジェクトの探索 | O（MACHBASEDB互換） |
| `CREATE` | テーブル、ビュー、インデックス、ロールアップ、テーブルスペース、保持ポリシーの作成 | O |
| `DROP` | テーブル、ビュー、インデックス、ロールアップ、テーブルスペース、保持ポリシーの削除 | O |
| `ALTER` | テーブル構造の変更、`ALTER SYSTEM`の実行 | X |
| `BACKUP` | `BACKUP DATABASE`の実行 | X |
| `MOUNT` | `MOUNT DATABASE` / `UMOUNT DATABASE`の実行 | X |
| `USAGE` | マウント済みデータベースの探索 | X |
| `DDL` | CREATE + DROPの組み合わせ（複合権限） | — |
| `ALL` | CONNECT、CREATE、DROP、ALTER、BACKUPを一括付与 | — |

> 「デフォルトで保有 O」は、`CREATE USER`で作成したユーザーの`MACHBASEDB`に対する互換性維持用のデフォルト権限です。
> 他の論理データベースの権限は個別に付与します。

## テーブル権限

テーブル権限は、特定テーブルに対するDML操作を制御します。

| 権限 | 許可する操作 |
|------|-------------|
| `SELECT` | 特定テーブルのSELECTによる参照 |
| `INSERT` | 特定テーブルへのINSERT |
| `DELETE` | 特定テーブルのDELETE |
| `UPDATE` | 特定テーブルのUPDATE |
| ALL | SELECT、INSERT、DELETE、UPDATEの組み合わせ |

## DFQのREAD権限

{{< dbms_since "v8.9.0" >}}

| 権限 | 許可する操作 |
|---|---|
| READ ON DIRECTORY | 指定サーバーディレクトリーと配下のローカルファイル読込 |
| READ ON ENDPOINT | 実接続先と認証元の組み合わせに対応するリモート読込 |

Standard Editionで、現在のDBと利用者ごとに付与します。
VIEWでも実行者のREAD権限を検査します。
[DFQファイル読込の権限](../../../security-access-control/privileges/#dfq-파일-읽기)で付与・回収・検証を確認してください。

## GRANT / REVOKE構文

```sql
-- データベース権限を付与
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO app_user;
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT ALL ON DATABASE factory_a TO admin_user;

-- テーブル権限を付与
GRANT SELECT ON sys.sensor_data TO reader_user;
GRANT INSERT ON sys.sensor_data TO writer_user;

-- 権限を取り消す
REVOKE SELECT ON sys.sensor_data FROM reader_user;
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

## 権限が必要な主な操作

| 操作 | 必要な権限の種類 | 必要な権限 |
|------|-------------|---------|
| `CREATE TABLE` | データベース | CREATE |
| `DROP TABLE` | データベース | DROP |
| `ALTER TABLE` | データベース | ALTER |
| `BACKUP DATABASE` | データベース | BACKUP |
| `MOUNT DATABASE` | データベース | MOUNT |
| テーブルのSELECT | テーブル | SELECT |
| テーブルのINSERT | テーブル | INSERT |
| テーブルのUPDATE | テーブル | UPDATE |
| テーブルのDELETE | テーブル | DELETE |
| ローカルファイルのREAD | サーバーディレクトリー | READ ON DIRECTORYとサーバーOSの読込権限 |
| リモートファイルのREAD | リモート接続先 | READ ON ENDPOINTと対応する認証元 |

## 権限の状態確認

```sql
SELECT NAME, USER_ID FROM M$SYS_USERS ORDER BY USER_ID;

-- データベースとテーブルの権限記録
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

SYSは全権限の記録、通常ユーザーは自身の記録を参照します。
DFQのファイル権限は[対象アカウントでREADを実行](../../../security-access-control/privileges/#dfq-privilege-verification)して確認してください。

## 詳細リファレンス

権限モデル全体の説明と例は、[権限管理](/dbms/security-access-control/privileges/)を参照してください。
