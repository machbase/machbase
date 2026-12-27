---
type: dbms
toc: true
title: "Express licensing and storage usage"
weight: 20
description: "The default Express license has a 64 GiB allowance. New SELECT requests are blocked once measured usage exceeds 80 GiB."
nextstep: troubleshooting/express-3038
---

> If error 3038 is already blocking queries, start by [checking the cause in the server log](/dbms/troubleshooting/express-3038/).
> This page describes Express on Standard Edition 9.0. Older installations can differ in check interval, SYS privileges, and log format.

## Which license is active at startup? {#which-license-is-active-at-startup}

The Standard engine starts under default Express if `conf/license.dat` is absent. Default Express sets `PROCESS_MAX_SIZE` to 4 GiB and `CPU_COUNT` to 1. EXPRESS-UP resource and capacity limits depend on the issued license. Editing `machbase.conf` alone cannot increase the licensed capacity.

Default Express lets you change the TRANSACTION shared buffer size (128 MiB by default) with [`TX_TABLE_BUFFER_SIZE`](/dbms/reference/configuration/configuration/#tx-table-buffer-size).
The idle read session pool limit (`TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE`) is fixed at 64 MiB.

Run this SQL while queries are available.

```sql
SELECT TYPE, VIOLATE_STATUS, VIOLATE_MSG
FROM V$LICENSE_INFO;
```

Example output

```text
EXPRESS   0   Valid : DBS storage (32.00/64.00 GiB), limit 80.00 GiB
```

| Value to read | Meaning | Example |
|---|---|---:|
| First number in parentheses | DBS usage at the last successful check | 32 GiB |
| Second number in parentheses | Licensed capacity | 64 GiB |
| limit | New SELECT requests are blocked above this value | 80 GiB |

## Warnings and query restrictions {#thresholds}

{{< dbms-lab "license" "Test query access at different usage levels" >}}

Set the allowance to 64 GiB and usage to 80 GiB. Try adding **one byte** at the boundary. The decision uses byte counts, so the result can change even if the rounded display stays the same.

| Percentage of allowance | Default Express | EXPRESS-UP example with a 100 GiB allowance | Immediately after a successful check |
|---|---|---|---|
| Below 75% | Below 48 GiB | Below 75 GiB | MM-INFO, queries allowed |
| 75% to under 100% | 48 GiB to under 64 GiB | 75 GiB to under 100 GiB | MM-WARN on every check, queries allowed |
| 100% through 125% inclusive | 64 through 80 GiB inclusive | 100 through 125 GiB inclusive | Log warning and eligible for a Neo warning, queries allowed |
| Above 125% | Above 80 GiB | Above 125 GiB | All users, including SYS, are blocked from new SELECT requests. Writes are allowed. |

## How is usage calculated? {#how-is-usage-calculated}

At startup and about every five minutes afterward, the server sums the **logical sizes** of regular files under `DBS_PATH`, including subdirectories. It skips symbolic links. One GiB is 1,073,741,824 bytes.

A `V$STORAGE` query that sums only table, index, DW, and KV table files may omit other files under `transaction.store`. The disk space allocated by the OS can also differ from logical size. When monitoring, record the time of the last decision along with `SELECT=allowed` or `SELECT=blocked`.

| Situation | Decision |
|---|---|
| Limit exceeded at the 10:00 check | New SELECT requests blocked |
| Retention reduces usage at 10:02 | Previous decision stands until the next successful check |
| Measurement fails around 10:05 | Queries remain blocked based on the last successful check |
| Next successful check finds usage at or below the limit | Queries resume on the same connection |

The times are illustrative. Logging in again or executing SQL does not force an immediate measurement. Lifting a storage restriction and changing editions are separate operations. If you replaced the license, follow [license installation and activation](/dbms/operations/admin/server-database/).
