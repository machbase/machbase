---
type: dbms
title: "Migrate from earlier versions"
weight: 210
toc: true
description: "Review older images and scripts"
nextstep: troubleshooting/recovery-backup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

> **Older disk and S3 images cannot be read or converted directly.** The current manifest uses MBBACK01 and the split index MBINDX01. Renaming or moving media does not convert them.

1. Preserve the previous runtime, backups and parent chain. Recover in a separate environment running that version.
2. Export logically and [migrate to a fresh DB](/dbms/whats-new/upgrade/). Compare schemas, counts, totals, users and grants.
3. Create a fresh full point. Verify and rehearse restore before starting policies and incrementals. Old images cannot be mounted, verified, restored or used with AFTER.

## Review existing scripts {#scripts}

{{< dbms_version_status "changed" "v9.0.0" >}}

| Former intent | Current operation |
|---|---|
| Mount a backup of the default DB | Specify `BACKUP DATABASE MACHBASEDB`. Omission always means instance. |
| Omit the name after USE SALES | Specify `BACKUP DATABASE SALES` |
| Incremental after a LOG range | Start with a new unrestricted full point for every type |

Use DATABASE without a name instead of draft BACKUP INSTANCE or ON INSTANCE. Use `SHOW BACKUP 'path'` instead of SHOW BACKUPS IN. REPOSITORY and ATTACH are unsupported. [Version history](/dbms/reference/support-scope-constraints/compatibility-version/#backup-format)
