---
type: dbms
title: Troubleshoot VOLATILE memory, keys and empty results
weight: 80
toc: true
description: Distinguish an empty cache after a restart from memory limits and JSON or key errors, then recover state from the source.
nextstep: tables/volatile/operations-lifecycle
aliases:
  - /dbms/volatile-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/volatile-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

If you can query the table but rows have disappeared, first check for a server restart. If only
certain devices are missing after the initial load, check memory limits and duplicate keys.

| Symptom | Where to start |
|---|---|
| The table has 0 rows | [Restart history and reloading the source](#error-volatile-restart-loss) |
| Only some rows loaded | [Memory use and shared limits](#error-volatile-memory) |
| Reinserting a device or a conditional update fails | [Primary key conditions](#error-volatile-primary-key) |
| JSON column declaration fails | [Supported types](#limitations-volatile) and [LOOKUP JSON](/dbms/tables/lookup/json-column-query/) |

<a id="limitations-volatile"></a>

## Limitations {#limitations}

Consider the following limitations when using VOLATILE tables.

| Item | Limitation |
|------|------|
| Storage | Memory |
| Data after restart | Lost |
| Backup and mount | Unsupported |
| JSON columns | Unsupported |
| PRIMARY KEY | Optional, at most one |
| UPDATE | A `PRIMARY KEY = value` predicate is required |
| DELETE | Only `PRIMARY KEY = value` is supported for a conditional deletion. Omitting the condition deletes all rows. |
| Memory limit | Subject to the combined memory limit for VOLATILE and LOOKUP tables |

```sql
-- This fails because VOLATILE tables do not support JSON columns.
CREATE VOLATILE TABLE ch10_err_json (
    session_id VARCHAR(64) PRIMARY KEY,
    payload    JSON
);
```

For variable attributes, move frequently queried values into regular columns. Consider a [LOOKUP JSON column](/dbms/tables/lookup/json-column-query/)
for per-device settings, [TAG](/dbms/tables/tag/) for raw JSON that varies across observations
and [TRANSACTION](/dbms/tables/transaction/) for frequently edited business documents.

<a id="error-volatile-memory"></a>

## Insufficient memory {#insufficient-memory}

VOLATILE table data and indexes consume memory. Increasing row counts or too many indexes can
exhaust the memory limit.

Diagnose the issue in the following order. The example tables are cleaned up at the end of this page.

```sql
-- Create a table for the diagnostic example.
CREATE VOLATILE TABLE ch10_diag (
    device_id VARCHAR(64) PRIMARY KEY,
    value     DOUBLE
);
INSERT INTO ch10_diag VALUES ('DEV-01', 10.0);

-- 1. Check the target table row count.
SELECT COUNT(*) FROM ch10_diag;
```

```sql
-- 2. Check memory usage across VOLATILE tables.
SELECT *
FROM V$STORAGE_DC_VOLATILE_TABLE;
```

If needed, check the `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` setting.

```sql
SELECT NAME, VALUE
FROM V$PROPERTY
WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';
```

The following steps can reduce memory use.

- Delete unnecessary rows.
- Reduce the amount of data retained in the cache.
- Remove unused indexes.
- Move important data to persistent tables before rebuilding the VOLATILE table.
- Consider adjusting the memory limit according to operational policy.

<a id="error-volatile-primary-key"></a>

## PRIMARY KEY errors {#primary-key-errors}

`ON DUPLICATE KEY UPDATE`, [PK-based UPDATE](/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)
and PK-based DELETE all require a PRIMARY KEY.

```sql
CREATE VOLATILE TABLE ch10_err_device (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    updated_at DATETIME
);
```

PRIMARY KEY values must be unique. Use `ON DUPLICATE KEY UPDATE` for duplicate inserts on tables
without AUTO_INCREMENT.

```sql
INSERT INTO ch10_err_device VALUES ('DEV-01', 'ONLINE', NOW)
ON DUPLICATE KEY UPDATE SET status = 'ONLINE', updated_at = NOW;
```

The PRIMARY KEY column itself cannot be updated. To change a key, delete the existing row and insert
it with the new key.

<a id="error-volatile-restart-loss"></a>

## Data loss after restart {#data-loss-after-restart}

Losing data on a normal shutdown, unexpected termination or restart is expected behavior for VOLATILE tables.

When an issue occurs, check the following.

1. Check whether the server has restarted.
2. Inspect the table definition. It survives a restart, so create it only on initial installation.
3. Check whether the initial load query completed successfully.
4. Rebuild the cache from the source TAG/LOG/TRANSACTION table.

```sql
SELECT COUNT(*) FROM ch10_diag;
```

If you followed this example without restarting, one row for `DEV-01` remains. No server restart
is required for this exercise. If a production restart leaves 0 rows, check that the source exists
as described in the [initial load procedure](/dbms/tables/volatile/operations-lifecycle/#data-loss).

Clean up the example tables as follows.

```sql
DROP TABLE ch10_diag;
DROP TABLE ch10_err_device;
```

<a id="troubleshooting-volatile-checklist"></a>

## Troubleshooting checklist {#troubleshooting-checklist}

- Confirm that the stored data can be rebuilt.
- Check whether the operation requires a PRIMARY KEY.
- Use `COUNT(*)` and `V$STORAGE_DC_VOLATILE_TABLE` to check size and memory usage.
- Run the initial load SQL again after restart. The table does not need to be recreated.
- For persistent retention, use TAG, LOG, LOOKUP, or TRANSACTION tables instead of VOLATILE.
