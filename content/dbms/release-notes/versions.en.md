---
type: dbms
toc: true
title: Changes and compatibility by release
weight: 10
description: Start with the release series you run. Check the minimum patch level and edition for each feature.
---

## Machbase 9.0 {#machbase-90}

{{< dbms_since "v9.0.0" >}}

- Explore [time series analysis](/dbms/query/), [file queries and exports](/dbms/files/), and [vector and knowledge search](/dbms/ai-search/) by task.
- Regular accounts can use [personal storage `@~`](/dbms/stage/first/) and [Internal stages](/dbms/stage/internal/). Stages and grants are instance-wide. [Listing and restore changes](/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)
- [ALTER STAGE](/dbms/sql/syntax/stage-syntax/#file-actions) copies, moves and deletes files and directories and creates folders. Try the [backup tutorial](/dbms/stage/backup/).
- [Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/)
- [Chapter 16 · Backup and restore](/dbms/backup/) · Even with one DB, omitting the name saves the entire instance. Specify the name as in `BACKUP DATABASE MACHBASEDB` for mounts and online restore. [Migrate older images](/dbms/backup/migration/)
- [Browse stage files](/dbms/stage/listing/) with SELECT, match file names and sum file sizes.
- Retest [SQL request boundaries](/dbms/sql/syntax/#one-statement), [error classification](/dbms/reference/sqlstate/), [date and time types](/dbms/sql/types/), and [read and write boundaries](/dbms/architecture/visibility/).
- Set [`TCP_LINGER_TIMEOUT`](/dbms/reference/configuration/configuration/#tcp-linger-timeout) to control how long the server waits for pending sends at TCP close. Omitting it preserves immediate close.
- Migrate applications and data separately using the [9.0 upgrade checklist](/dbms/whats-new/upgrade/).

## Machbase 8.7 {#machbase-87}

{{< dbms_since "v8.7.0" >}}

- 8.7.4 does not support [`TCP_LINGER_TIMEOUT`](/dbms/reference/configuration/configuration/#tcp-linger-timeout). On later patches, check `V$PROPERTY` before adding the setting. Supported builds enable [`TCP_NODELAY`](/dbms/connect/concepts-common/#tcp-transfer) automatically.
- Use [TRANSACTION](/dbms/tables/transaction/) to commit related business changes together. Check the applicable release and edition.
- Check support for [CAST](/dbms/sql/functions/cast/), [numeric arrays](/dbms/sql/types/array/), and appending selected columns.
- For HTTP, WebAdmin, STREAM, Result Cache, and MachCLI, review [features no longer supported](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) and their migration paths.

## Machbase 8.5 series {#machbase-8-5-series}

{{< dbms_since >}}

8.5.15 does not support [`TCP_LINGER_TIMEOUT`](/dbms/reference/configuration/configuration/#tcp-linger-timeout). On later patches, check `V$PROPERTY` before adding the setting. Supported builds enable [`TCP_NODELAY`](/dbms/connect/concepts-common/#tcp-transfer) automatically.

For existing installations, also refer to the [8.5 manual](/dbms-8.5/). Compare [accounts and authentication](/dbms/operations/security/) and [compatibility](/dbms/reference/support-scope-constraints/compatibility-version/) for patch-specific authentication methods and SDK support.

For a list of fixes in a particular package, consult its release notes. This page covers the changes that affect migration.
