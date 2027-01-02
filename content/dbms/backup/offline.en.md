---
type: dbms
title: "Offline instance restore"
weight: 150
toc: true
description: "Recover the server with machadmin in a separate home"
nextstep: backup/transfer
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Use only instance images made without a database name from the default DB. Select a full, incremental or range point. On the source use fresh names for these commands.

[06-instance.sql](/assets/dbms/backup/06-instance.sql)

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE AFTER '/backup/server/full' INTO DISK = '/backup/server/inc1';
VERIFY BACKUP '/backup/server/inc1';
```

> **Use a separate recovery home.** Stop the target server and leave its database uncreated. Check external paths, space, port and MACHBASE_HOME. Pause deletion, reclaim and policies on the backup path.

```bash
"$MACHBASE_HOME/bin/machadmin" -r /backup/server/inc1 &&
  "$MACHBASE_HOME/bin/machadmin" -u
```

For an S3 instance backup use the next example instead. Offline recovery cannot resolve stages. Configure [the URI, region and credentials](/dbms/backup/s3/) for the machadmin account.

After [registering VAULT](/dbms/backup/stage/), run this on the source. Use a separate prefix from the SALES lab.

[12-instance-s3.sql](/assets/dbms/backup/12-instance-s3.sql)

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO S3 = '@SYS.VAULT/server/full';
BACKUP DATABASE AFTER '@SYS.VAULT/server/full' INTO S3 = '@SYS.VAULT/server/inc1';
VERIFY BACKUP '@SYS.VAULT/server/inc1';
```

Run in the recovery home.

```bash
"$MACHBASE_HOME/bin/machadmin" -r s3://my-bucket/archives/server/inc1 &&
  "$MACHBASE_HOME/bin/machadmin" -u
```

Check data, accounts, privileges, writes and restart. [Reimport files](/dbms/stage/restore/#verify) and register External stages again. Restored policies have new IDs and start disabled. Check targets before enabling. Recreate policies referencing changed stage IDs.
