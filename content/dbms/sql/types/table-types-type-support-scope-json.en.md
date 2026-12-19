---
type: dbms
title: Read and update JSON by table type
weight: 10
toc: true
description: Choose a table for JSON documents, query values by path, update device settings, and check the meaning of SQL NULL.
aliases:
  - /dbms/reference/sql/types/table-types-type-support-scope-json/
  - /dbms-9.0/reference/sql/types/table-types-type-support-scope-json/
---

{{< dbms_since >}}

Use JSON to store settings with a different structure for each device in a single column. For frequent changes, consider a JSON column in a LOOKUP table and a [conditional UPDATE](/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/). To keep a history of changes, insert a new row into a LOG table for each change. The table’s [DML policy](/dbms/sql/syntax/dml-syntax/) determines whether you can update the original row, even when JSON functions are available.

## Support summary {#support-summary}

| Table type | Create a JSON column | Query by path | JSON primary key | Notes |
|------------|:-------------:|:---------------:|:-------:|------|
| TAG | O | O | X | Supports JSON columns and functions. A JSON column cannot serve as a primary key. |
| LOG | O | O | X | JSON columns and functions supported |
| LOOKUP | O | O | X | Supports regular JSON columns without JSON path indexes. |
| VOLATILE | X | X | X | Cannot create JSON columns |
| TRANSACTION | O | O | X | JSON columns and functions supported |

## LOOKUP tables {#lookup-tables}

Use the device ID as the primary key and store settings in a JSON column. This example registers devices at the Seoul site, then selects only devices whose region is `kr` and whose grade is at least 3. Run it in an empty practice database.

```sql
CREATE LOOKUP TABLE config_lookup (
    key    VARCHAR(64) PRIMARY KEY,
    site   VARCHAR(32),
    config JSON
);

INSERT INTO config_lookup VALUES (
    'device-001',
    'SEOUL',
    '{"region":"kr","level":3,"state":"ready"}'
);

SELECT key
FROM config_lookup
WHERE config->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(config, '$.level') >= 3;
```

The query returns `device-001`. It compares the region as a string and extracts the grade as a number for comparison. Next, set all devices at the Seoul site to `active`. You can use functions such as `JSON_SET`, `JSON_SET_JSON`, and `JSON_REMOVE` in update expressions.

```sql
UPDATE config_lookup
SET config = JSON_SET(config, '$.state', 'active')
WHERE site = 'SEOUL';

SELECT key, config->'$.state' AS device_state
FROM config_lookup
WHERE site = 'SEOUL';
```

Running the steps in order in an empty practice database updates one row. Check that `DEVICE_STATE` is `active` for `device-001`.

The next example is expected to fail. A table cannot use a JSON column as its primary key.

```sql
-- Error
CREATE LOOKUP TABLE invalid_lookup (
    config JSON PRIMARY KEY
);
```

## VOLATILE tables {#volatile-tables}

The following `CREATE` fails because it declares a JSON column in a VOLATILE table. You can still check a string’s JSON syntax with `JSON_IS_VALID`. For queries and updates by path, use the LOOKUP example above.

```sql
CREATE VOLATILE TABLE session_data (
    session_id VARCHAR(64) PRIMARY KEY,
    payload    JSON
);
```

## JSON functions by table type {#json-functions-by-table-type}

| Function/Operator | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|-------------|:---:|:---:|:------:|:--------:|:---:|
| `->` operator | O | O | O | X | O |
| `JSON_EXTRACT*` | O | O | O | X | O |
| `JSON_TYPEOF` | O | O | O | X | O |
| `JSON_IS_VALID` | O | O | O | O | O |
| `JSON_SET` | O | O | O | X | O |
| `JSON_SET_JSON` | O | O | O | X | O |
| `JSON_REMOVE` | O | O | O | X | O |

## SQL NULL and null in a JSON document {#sql-null-and-null-in-a-json-document}

In a Standard Edition TRANSACTION table, distinguish a missing JSON column value from the JSON value `null`. This example uses the same setup as [Compare original values after a backup](/dbms/operations/admin/backup-restore-mount/#backup-period). If you still have `ZZ_J` from that exercise, run only the queries and skip table creation.

```sql
CREATE TRANSACTION TABLE ZZ_J (ID LONG PRIMARY KEY, J JSON);
INSERT INTO ZZ_J VALUES (1, NULL);
INSERT INTO ZZ_J VALUES (2, 'null');
INSERT INTO ZZ_J VALUES (3, '{"k":1}');
```

```sql
SELECT COUNT(*) FROM ZZ_J WHERE ID = 1 AND J IS NULL;
SELECT COUNT(*), COUNT(J) FROM ZZ_J;
```

The first result is 1. Of the three rows, only row 1 contains SQL NULL, so `COUNT(J)` excludes it and the second query returns 3 and 2. The value `'null'` in row 2 is valid JSON. For a missing path, see [JSON paths and operators](/dbms/sql/functions/operators-json/).

## Usage notes {#usage-notes}

- Enclose JSON path strings in single quotes (`'$.key'`).
- For numeric comparisons, use type-specific functions such as `JSON_EXTRACT_INTEGER` and `JSON_EXTRACT_DOUBLE`.
- LOOKUP tables have no dedicated index for each JSON path. Store frequently searched values in separate columns.
