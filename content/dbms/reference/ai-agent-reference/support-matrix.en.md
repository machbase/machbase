---
type: dbms
title: "Check version, edition, and SDK support"
weight: 40
toc: true
description: "Verify both the syntax the server accepts and the result formats an application can read."
nextstep: reference/ai-agent-reference/constraints-index
aliases:
  - /dbms-9.0/reference/ai-agent-reference/support-matrix/
---

{{< dbms_since >}}

If you ask, “Why does my application show only seven fractional digits when the server stores nanoseconds?”, check the server column type, the type returned by the driver and the display format, in that order. Compare the same value at each step to find where precision changes.

## What to check first {#what-to-check-first}

1. Verify your actual connection target in [Check the server and edition](/dbms/operations/install/validation-checklist/#version).
2. Check the [edition support matrix](/dbms/reference/support-scope-constraints/edition/) for Standard and Cluster coverage.
3. Use [Support by table type](/dbms/reference/support-scope-constraints/table-types-type/) to check the SQL and APIs available for the target table.
4. Check the required calls against the installed version in the [SDK support matrix](/dbms/connect/sdk-support-scope/). See also [Server and driver compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/).

When reading `O`, `△` and `X` in a table, check **which operations you can perform under which conditions**.

| Feature Group | First question | Conditions to include in the answer |
|---|---|---|
| [TAG data UPDATE](/dbms/reference/support-scope-constraints/tag-data-update/) | Are you correcting a temperature or changing the measurement time? | Edition, tag and time conditions, and columns you can change |
| [ROLLUP](/dbms/reference/support-scope-constraints/rollup/) | Are you aggregating new data or recalculating a period you already aggregated? | Aggregate type, rebuild range and whether the raw data is still available |
| [TRANSACTION](/dbms/reference/support-scope-constraints/rdb/) | Do you need to roll back changes to two rows together? | Table type in Standard and transaction boundaries |
| [Backup and MOUNT](/dbms/reference/support-scope-constraints/backup-mount/) | Do you want to query the backup or restore it on a separate server? | Backup type, storage format, permitted operations and edition |
| [Privileges](/dbms/reference/support-scope-constraints/privileges/) | Do you only read a table, or do you also open or write server files? | Database access, object privileges, and file and endpoint permissions |

## New column types {#new-column-types}

{{< dbms_since "v9.0.0" >}}

You can declare `BOOLEAN`, `DATE`, `TIME` and `TIMESTAMP WITHOUT TIME ZONE` for ordinary columns of TAG, LOG, LOOKUP, VOLATILE and TRANSACTION tables. Keep `DATETIME` for the `BASETIME` column of a TAG table. Use TRANSACTION in Standard. See [Data type ranges and restrictions](/dbms/sql/types/).

### When nanosecond digits appear truncated {#when-nanosecond-digits-appear-truncated}

If your .NET application displays only seven digits of the fractional seconds `123456789`, try asking the following question.

> This is a TIME column in Machbase 9.0 Standard. The application uses TimeOnly in .NET 8 to read it.
> How do I check the value stored in the database? Which API can return all the nanosecond digits?

As shown in [SDK precision](/dbms/connect/sdk-support-scope/#type-compatibility-and-precision), `TimeOnly` and `DateTime` represent up to seven fractional digits of a second. If your provider supports it, compare `GetTimeNanoseconds` or `GetString` for the same row. For `TIMESTAMP WITHOUT TIME ZONE`, also check whether a time zone conversion occurred. Precision and time zone differences require different fixes.
