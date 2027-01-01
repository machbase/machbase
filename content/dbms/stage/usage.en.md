---
type: dbms
title: "Storage and quotas"
weight: 85
toc: true
description: "Check owner usage and space reserved by writes."
nextstep: stage/restore
---

{{< dbms_since "v9.0.0" >}} Standard Edition

PUT checks actual usage at the start and before publishing. Each chunk checks reservations against both quotas. [Troubleshoot failures](/dbms/stage/transfer-errors/#errors)

If USER2 has WRITE and writes to `@USER1.REPORTS/`, the bytes count against USER1, the owner. Personal and Internal files share a quota. External storage manages its own capacity.

## Diagnose a quota failure {#quota}

```sql
SELECT OWNER_ID, USED_BYTES, RESERVED_BYTES, USER_QUOTA, TOTAL_QUOTA
FROM M$SYS_STAGE_USAGE ORDER BY OWNER_ID;
```

Regular users see their own usage. SYS sees usage by owner. `USED_BYTES` recounts files at query time. `RESERVED_BYTES` covers writes not yet published.

With 8 GiB used and 1 GiB reserved, another 2 GiB exceeds a 10 GiB quota. On `STAGE_QUOTA`, check active writes and the instance limit before removing unused files or adjusting quotas.

The first reservation rescans file sizes. Each chunk checks concurrent reservations. Large file counts can slow usage queries and the start of writes.

## machbase.conf {#settings}

| Setting | Default | Scope |
|---|---|---|
| STAGE_HOME | `$MACHBASE_HOME/stage` | Dedicated local root for personal and Internal storage |
| STAGE_USER_QUOTA | 10 GiB | Per owner |
| STAGE_TOTAL_QUOTA | 100 GiB | Instance total |

Use bytes or K, M, G and restart the server. Example for a fresh instance.

```ini
DBS_PATH = /data/dbs
STAGE_HOME = /data/stage
STAGE_USER_QUOTA = 10G
STAGE_TOTAL_QUOTA = 100G
```

- Use a dedicated absolute path without symlinks or overlap with DBS_PATH. Here `/data` and `/data/dbs/stage` would prevent startup.
- The 64-character generation in `STAGE_HOME/<generation>/<ownerID>-<stageID>/` is shared across databases. Restore the original mount and ownership after a startup failure. Avoid direct edits or substituting an empty directory.
- The server account must own and be able to read, write and traverse the root and generation directories. On POSIX prefer 0700 and deny group and other writes. On Windows allow writes only to the service account, SYSTEM and built-in Administrators. Existing permissions are not repaired automatically.
