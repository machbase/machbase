---
type: dbms
title: ROWID and business identifiers
weight: 60
toc: true
description: Compare an internal row identifier with a declared primary key and see when you can use each.
aliases:
  - /dbms/reference/sql/rowid/
  - /dbms/application-integration/rowid-generated-id/
  - /dbms/development-tools-integration/rowid-generated-id/
  - /dbms-9.0/reference/sql/rowid/
  - /dbms-9.0/application-integration/rowid-generated-id/
  - /dbms-9.0/development-tools-integration/rowid-generated-id/
---

Several devices can report at the same instant. Use a separate device number and sequence number for [breaking ties](/dbms/troubleshooting/tie-conflict/) or as a business identifier that needs to remain valid across servers.

{{< dbms_since "v8.7.0" >}} Available since Machbase 8.7.0

`ROWID` is a 64-bit identifier used to locate a row within a table. This page defines its SQL
meaning, per-table predicates, INSERT results, and lifetime. For SDK access APIs and code,
see [SDK Feature Support](/dbms/connect/sdk-support-scope/) and the relevant
language page.

This feature is supported in Standard Edition. Update both the server and SDK to versions
supporting ROWID. It is unavailable in Cluster Edition.

## ROWID and business keys {#rowid-and-business-keys}

ROWID identifies a stored row's location in the current table. It is not a permanent business key
such as an order number or device ID.

- It is not an ordinary column and is excluded from `SELECT *`. Select it explicitly when needed.
- Do not compare ROWIDs across tables or use one table's ROWID to query another table.
- Do not decompose ROWID values or use them in arithmetic.
- Numeric order does not indicate ingestion order across the entire table.
- New tables cannot define a real column named `ROWID`.
- For legacy tables with a real `ROWID` column, that column takes precedence. Rename the existing
  column to use the ROWID pseudocolumn.

```sql
SELECT ROWID, name, time, value
  FROM sensor_tag
 WHERE name = 'TAG-01';
```

In this example, `sensor_tag` is a TAG table with a tag name, timestamp, and measurement. Use the number returned by the query above to retrieve **one row from the same table**. In the following SQL, `?` is where you bind the number in a [prepared statement](/dbms/connect/jdbc/prepared-types/). To start with an empty database, use the [business key example](#rowid-lab) first.

## Support by table type {#support-by-table-type}

| Table | ROWID Meaning | Predicates | Single-row INSERT Result |
|--------|--------------|-----------|------------------|
| LOG | Identifier of a stored log row | `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY` | Returns generated ROWID |
| TAG | Identifier of the stored source TAG row | A single `ROWID = value` in a top-level `AND` condition | Returns generated ROWID |
| TRANSACTION | Single `LONG`/`INT64` PRIMARY KEY value | Predicates supported by the existing PK | Returns PK as ROWID |
| LOOKUP | Single `LONG`/`INT64` PRIMARY KEY value | Predicates supported by the existing PK | Returns PK as ROWID |
| VOLATILE | Single `LONG`/`INT64` PRIMARY KEY value | Predicates supported by the existing PK | Returns PK as ROWID |

TRANSACTION, LOOKUP, and VOLATILE use a single `LONG`/`INT64` PRIMARY KEY with a value of `0`
or greater as ROWID, regardless of `AUTO_INCREMENT`. If the application supplies the PK, that
value is returned. If an `AUTO_INCREMENT` PK is omitted or NULL, the server-generated value
is returned. Negative PK values cannot be used as ROWIDs.

LOG and TAG ROWIDs range from `0..UINT64_MAX-1`. The three PRIMARY KEY-based table types use
`0..INT64_MAX`. `0` is valid. `UINT64_MAX` cannot be used as
ROWID.

### LOG queries {#log-queries}

LOG ROWIDs support range queries and ordering. Because `_ARRIVAL_TIME` can be equal in multiple
rows, use ROWID to locate a specific row again.

```sql
SELECT ROWID, message
  FROM app_log
 WHERE ROWID >= ?
   AND ROWID < ?
 ORDER BY ROWID;
```

`ROWID IN (...)` is not supported.

### TAG queries {#tag-queries}

TAG supports only single-ROWID equality lookup. You can combine tag name, time, and value predicates
with `AND`. A row is returned only when every condition matches.

```sql
SELECT ROWID, name, time, value
  FROM sensor_tag
 WHERE ROWID = ?
   AND name = 'TAG-01'
   AND time >= TO_DATE('2026-08-10 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

For TAG ROWID, the conditions marked X in the table are unavailable. Only equality with a single ROWID is supported.

| Usage | Support |
|--------|:---------:|
| `ROWID = ?` | O |
| `ROWID > ?`, `BETWEEN`, and other ranges | X |
| `ROWID IN (...)` | X |
| `ROWID = ? OR ...` | X |
| `ORDER BY ROWID` | X |
| `DELETE ... WHERE ROWID = ?` | X |
| Combined with rollup, custom rollup, or stat results | X |

### Comparing TRANSACTION, LOOKUP, and VOLATILE {#comparing-transaction-lookup-and-volatile}

<a id="rowid-lab"></a>

All three tables below use `AUTO_INCREMENT`. In a practice database where those names are available, supply an explicit number and compare the primary key with the ROWID.

```sql
CREATE TRANSACTION TABLE V2R_ORDERS (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100), customer VARCHAR(32)
);

CREATE LOOKUP TABLE V2R_LOOKUP_ORDERS (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);

CREATE VOLATILE TABLE V2R_VOLATILE_ORDERS (
    id   LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

```sql
INSERT INTO V2R_ORDERS VALUES (41, 'motor', 'LINE-A');
INSERT INTO V2R_LOOKUP_ORDERS VALUES (41, 'motor');
INSERT INTO V2R_VOLATILE_ORDERS VALUES (41, 'motor');

SELECT ROWID, id, item FROM V2R_ORDERS WHERE id = 41;
SELECT ROWID, id, item FROM V2R_LOOKUP_ORDERS WHERE id = 41;
SELECT ROWID, id, item FROM V2R_VOLATILE_ORDERS WHERE id = 41;
```

Each query prints `41, 41, motor`. The `LONG` primary key is 41, so the ROWID in all three tables is also 41. Rows numbered 41 in separate tables need not refer to the same order. See [Auto-increment values after a restart](/dbms/sql/syntax/auto-increment-syntax/#differences-by-table-type).

| Feature | TRANSACTION | LOOKUP | VOLATILE |
|------|-------------|--------|----------|
| Rows and next automatic value survive restart | O | O | X |
| Explicit transactions | O | X | X |
| Generate automatic values with `INSERT ... SELECT` | O | X | X |
| UPSERT on AUTO_INCREMENT tables | O (no ROWID return) | X | X |
| ROWID result from single `INSERT ... VALUES` | O | O | O |

LOOKUP `PROPERTY(SEQUENCE)` and `NEXTVAL()` are separate from `AUTO_INCREMENT`. Do not configure
both mechanisms on the same column.

{{< dbms_version_status "changed" "v9.0.0" >}}

In 9.0 pending changes commit before covered DDL runs.

[Check the committed rows](/dbms/tables/transaction/transaction/#ddl90)

The following restriction applies to TRANSACTION tables in the **8.7 series**. DDL on TRANSACTION tables cannot run during an explicit transaction. If `CREATE TRANSACTION TABLE` fails with `ERR-02362`, run `COMMIT` or `ROLLBACK` before trying again.

### JOIN, aggregation, and views {#join-aggregation-and-views}

Link two items to order 41. A JOIN result has no single ROWID for the whole result, so select the ROWID of each source table using its alias.

```sql
CREATE TRANSACTION TABLE V2R_ORDER_ITEMS (
    line_no LONG PRIMARY KEY, order_id LONG, item VARCHAR(100)
);
INSERT INTO V2R_ORDER_ITEMS VALUES (501, 41, 'motor');
INSERT INTO V2R_ORDER_ITEMS VALUES (502, 41, 'bearing');

SELECT a.ROWID AS order_rowid,
       b.ROWID AS item_rowid,
       a.customer, b.item
  FROM V2R_ORDERS a JOIN V2R_ORDER_ITEMS b ON a.id = b.order_id
 ORDER BY b.line_no;
```

| Query Form | ROWID Handling |
|-----------|------------|
| JOIN | Specify `alias.ROWID` for each required source table |
| Aggregation, `GROUP BY`, `DISTINCT`, set operations | No new ROWID is generated for result rows |
| View, CTE, inline view | ROWID is passed through only when selected explicitly in the inner SELECT. |

For both items, the order number is 41. Only the item numbers differ.

| order_rowid | item_rowid | customer | item |
|---:|---:|---|---|
| 41 | 501 | LINE-A | motor |
| 41 | 502 | LINE-A | bearing |

When the exercise is complete, drop only the objects you created above.

```sql
DROP TABLE V2R_ORDER_ITEMS;
DROP TABLE V2R_ORDERS;
DROP TABLE V2R_LOOKUP_ORDERS;
DROP TABLE V2R_VOLATILE_ORDERS;
```

## When INSERT returns a ROWID {#when-insert-returns-a-rowid}

Do not use `INSERT ... RETURNING ROWID`. Supported SDKs return ROWID with the execution result
of a successful single-row `INSERT ... VALUES`.

| Input method | generated ROWID | Description |
|-----------|:---------------:|------|
| Single direct `INSERT ... VALUES` | O | One row successfully created |
| Single prepared INSERT | O | Returns the current result on each execution |
| `INSERT ... SELECT` | X | May create multiple rows and returns no single ROWID |
| execute-array, batch, `executemany()` | X | Does not expose the last internal row as a representative value |
| Append API, append batch | X | Not returned on the high-speed ingestion path |
| loader | X | Not returned on the file ingestion path |
| UPSERT | X | A single ROWID does not represent both INSERT and UPDATE outcomes |
| Failed INSERT | X | Also clears ROWID from the previous execution |

Generated ROWID is a per-statement result. There is no SQL function that retrieves the latest
value for the entire connection.

## Distinguish query results from errors {#distinguish-query-results-from-errors}

A valid ROWID that is absent from the current table returns zero rows. The same applies to a deleted row or one that does not match an additional condition. NULL, a negative primary key, `UINT64_MAX`, a value that cannot be converted to a number, or an unsupported TAG range, IN, OR, or ordering condition causes an error.

## Lifetime and retries {#lifetime-and-retries}

Do not use ROWID as a long-term business key.

| Situation | Existing ROWID |
|------|------------|
| Normal restart | Retained for preserved rows |
| Product backup/restore supporting ROWID preservation | Retained for preserved rows |
| Row DELETE | Invalid |
| transaction ROLLBACK | ROWID of that INSERT becomes invalid |
| Row discarded by snapshot recovery | Invalid |
| LOG TRUNCATE | Old values may be reused |
| Table DROP and recreation | Old values may identify different rows |
| Export/import or row reinsertion | Not preserved |

An INSERT may succeed without the application receiving its ROWID if the network response is lost.
Automatically repeating the INSERT can create duplicate rows. First verify whether it was applied
using a business key or a separate idempotency policy.

## Related documentation {#related-documentation}

- [SDK Feature Support](/dbms/connect/sdk-support-scope/)
- [AUTO_INCREMENT](/dbms/sql/syntax/auto-increment-syntax/)
- [LOG Data Ingestion](/dbms/tables/log/data-input-mutation/)
- [TAG Data Ingestion](/dbms/tables/tag/data-input-mutation/)
