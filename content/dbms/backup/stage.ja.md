---
type: dbms
title: "S3 ステージへのバックアップ"
weight: 50
toc: true
description: "VAULT の登録と権限の委任"
nextstep: backup/full
---

{{< dbms_since "v9.0.0" >}} Standard Edition

オンライン SQL では **S3 External ステージ**を指定できます。個人・Internal・ローカルステージ、DISK、オフライン復元は対象外です。保存先を指定してもステージ内の既存ファイルはバックアップされません。

`~/.aws/config` の `[profile vault]` にリージョンと必要な HTTPS エンドポイントを設定し、認証ファイルの `[vault]` にキーを設定します。独自 CA は READ_REMOTE_CA_FILE で指定します。SYS で実行します。

[09-vault.sql](/assets/dbms/backup/09-vault.sql)

```sql
USE MACHBASEDB;
CREATE STAGE VAULT LOCATION 's3://my-bucket/archives/' PROFILE 'vault' READ WRITE;
BACKUP DATABASE SALES INTO S3 = '@SYS.VAULT/sales/full';
BACKUP DATABASE SALES AFTER '@SYS.VAULT/sales/full' INTO S3 = '@SYS.VAULT/sales/inc1';
SHOW BACKUP '@SYS.VAULT/sales';
VERIFY BACKUP '@SYS.VAULT/sales/inc1';
MOUNT DATABASE '@SYS.VAULT/sales/inc1' TO SALES_BK;
SELECT COUNT(*) FROM SALES_BK.SYS.SENSOR;
UMOUNT DATABASE SALES_BK;
```

2 件目は `s3://my-bucket/archives/sales/inc1` です。LOCATION の末尾は / としワイルドカードは使いません。登録とプロファイルの接続先を維持します。同名で作り直すと ID が変わります。

SYS が [DB 権限](/ja/dbms/backup/disk/#grants)のある利用者に付与します。増分・ポリシー・削除・回収には READ と WRITE が必要です。直接 URI の権限とは別です。

```sql
GRANT READ, WRITE ON STAGE VAULT TO BACKUP_USER;
```
