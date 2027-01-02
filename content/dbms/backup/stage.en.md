---
type: dbms
title: "Use an S3 stage"
weight: 50
toc: true
description: "Register VAULT and delegate access"
nextstep: backup/full
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Online SQL accepts an **External S3 stage**. Personal, Internal and local stages, DISK and offline restore cannot use this notation. The stage identifies a location. Existing stage files are excluded from database backups.

Configure region and any HTTPS endpoint in `[profile vault]` in `~/.aws/config`. Put matching credentials under `[vault]` in the credentials file. Use READ_REMOTE_CA_FILE for a private CA. Run as SYS.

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

The second URI is `s3://my-bucket/archives/sales/inc1`. End LOCATION with / and avoid wildcards. Keep the registration and profile endpoint stable. Recreating a stage changes its ID.

SYS can delegate to a user with [DB grants](/dbms/backup/disk/#grants). Incremental backups, policies, deletion and reclaim need both READ and WRITE. Direct URI grants are separate.

```sql
GRANT READ, WRITE ON STAGE VAULT TO BACKUP_USER;
```
