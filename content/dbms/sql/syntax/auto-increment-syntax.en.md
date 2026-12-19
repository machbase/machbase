---
type: dbms
title: Generate sequence numbers with AUTO_INCREMENT
weight: 230
toc: true
description: Check how omitted values, NULL, and explicit numbers affect the next primary key and what changes after a restart.
aliases:
  - /dbms/reference/sql/syntax/auto-increment-syntax/
  - /dbms/rdb-table-usage/auto-increment/
  - /dbms-9.0/reference/sql/syntax/auto-increment-syntax/
  - /dbms-9.0/rdb-table-usage/auto-increment/
---

{{< dbms_since >}}

Define a `LONG PRIMARY KEY AUTO_INCREMENT` column to let the server assign device IDs. Omit the column when inserting a row and the server supplies a 64-bit integer key.

{{< dbms_since "v8.7.0" >}} Also supported on LOOKUP and VOLATILE since Machbase 8.7.0

## Support scope {#support-scope}

| Item | Support |
|---|---|
| Edition | Standard Edition |
| Tables | TRANSACTION, LOOKUP, VOLATILE |
| Column types | `LONG`, `INT64` |
| Key | Single column-level `PRIMARY KEY` |

Table-level and composite primary keys are unsupported. Do not combine `PROPERTY(SEQUENCE)` on the
same LOOKUP column or use `NEXTVAL()`.

```sql
CREATE TRANSACTION TABLE device_master (
    id          LONG PRIMARY KEY AUTO_INCREMENT,
    device_name VARCHAR(80),
    site_code   VARCHAR(32)
);

CREATE LOOKUP TABLE lookup_order (
    id   INT64 PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);

CREATE VOLATILE TABLE volatile_order (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

{{< dbms_version_status "changed" "v9.0.0" >}}

In 9.0, [preceding DML is committed](/dbms/tables/transaction/transaction/#ddl90) before the table is created. In the 8.5 and 8.7 series, DDL on TRANSACTION tables is rejected during an explicit transaction. Resolve pending work with `COMMIT` or `ROLLBACK` before creating a table.

## Automatic value generation {#automatic-value-generation}

Omit the automatic column or insert `NULL` to have the server generate a value.

```sql
INSERT INTO device_master(device_name, site_code)
VALUES ('compressor-01', 'SEOUL-A');

INSERT INTO device_master(id, device_name, site_code)
VALUES (NULL, 'pump-02', 'SEOUL-A');

SELECT id, device_name FROM device_master ORDER BY id;
```

These are the results after inserting only those two rows into a new `device_master` table.

| ID | DEVICE_NAME | Input method |
|---:|---|---|
| 1 | compressor-01 | Omit the column |
| 2 | pump-02 | Specify NULL |

A non-`NULL` value can also be specified directly. If it is at least the next automatic value,
numbering advances beyond it. Smaller values do not move numbering backward. `0` is valid. After
`INT64_MAX`, no more values can be generated and automatic INSERT fails.

Do not depend on numbers being reused after a duplicate key error or a failed INSERT. These numbers identify rows and can contain gaps, so they cannot provide a reliable row count.

## Differences by table type {#differences-by-table-type}

| Behavior | TRANSACTION | LOOKUP | VOLATILE |
|---|:---:|:---:|:---:|
| Rows and next automatic value survive restart | O | O | X |
| Explicit transactions | O | X | X |
| Automatic values in `INSERT ... SELECT` | O | X | X |
| Single INSERT result ROWID | O | O | O |

For example, insert two rows with automatic numbers 1 and 2 into each of the three tables. The following differences appear after a normal server shutdown and restart. You do not need to restart a production server to try this example.

| When you reopen the table | IDs returned by a query | Automatic number for the next row |
|---|---|---:|
| TRANSACTION | 1, 2 | 3 |
| LOOKUP | 1, 2 | 3 |
| VOLATILE | 0 rows | 1 |

VOLATILE retains the table definition across restarts, but loses the rows and next generated number. The same number can refer to a different object after restart. Avoid storing it as a permanent key in an external system. After startup, [repopulate the cache from reference data](/dbms/tables/volatile/operations-lifecycle/).

Only TRANSACTION tables support omitting the auto-increment column during an `INSERT ... SELECT` migration. In the example, `staging_device` is the source table with `device_name` and `site_code` columns.

```sql
INSERT INTO device_master(device_name, site_code)
SELECT device_name, site_code
  FROM staging_device
 ORDER BY device_name;
```

## Checking INSERT results {#checking-insert-results}

Supported SDKs can return a generated identifier after a successful single `INSERT ... VALUES` statement. Batch, Append, loaders, `INSERT ... SELECT`, and UPSERT do not return a single value. See [ROWID](/dbms/sql/rowid/) for the conditions and [SDK feature support](/dbms/connect/sdk-support-scope/) for language APIs.

## Related documentation {#related-documentation}

- [TRANSACTION Table Structure](/dbms/tables/transaction/table-structure-schema/)
- [LOOKUP Table Structure](/dbms/tables/lookup/table-structure-schema/)
- [VOLATILE Table Structure](/dbms/tables/volatile/table-structure-schema/)
- [LOOKUP SEQUENCE](/dbms/tables/lookup/sequence-column/)
