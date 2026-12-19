---
type: dbms
title: Diagnose LOOKUP key, memory, and update errors
weight: 80
toc: true
description: Use error codes to distinguish missing or repeated key definitions, type restrictions, and shared memory limits. Check the scope of changes.
nextstep: tables/lookup/primary-key-policy
aliases:
  - /dbms/lookup-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/lookup-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

First distinguish a rejected table definition, an insertion failure and a successful operation
that changed more rows than expected.

- For `ERR-02322`, `ERR-02171` or `ERR-02176`, check [primary key declaration and modification rules](#error-lookup-primary-key).
- For `ERR-02173`, check [supported column types](#error-lookup-column-type).
- For `ERR-01344`, also check the [memory limit shared](#error-lookup-memory-limit) by LOOKUP and VOLATILE.
- If several rows changed, compare the [predicate](#too-many-lookup-predicate-update-delete-row) with the list of rows it actually selects.

<a id="limitations-lookup-summary"></a>

## Limitation summary {#limitation-summary}

| Item | Limitation | Typical error |
|---|---|---|
| PRIMARY KEY | Required, exactly one | `ERR-02322`, `ERR-02171` |
| PRIMARY KEY column | Cannot be a `SET` target | `ERR-02176` |
| Column types | `TEXT`, `CLOB`, `BLOB`, and `BINARY` unsupported | `ERR-02173` |
| JSON columns | Supported as a regular column. Cannot be a PRIMARY KEY. | — |
| Memory | One limit shared with VOLATILE | `ERR-01344` |
| UPDATE | `WHERE` is required. Omitting it prevents execution. | — |

<a id="error-lookup-primary-key"></a>

## PRIMARY KEY errors {#primary-key-errors}

A LOOKUP table requires exactly one PRIMARY KEY. Both statements below fail independently.

```sql
-- The missing PRIMARY KEY causes ERR-02322.
CREATE LOOKUP TABLE ch9_err_nopk (code VARCHAR(16), label VARCHAR(64));

-- Expected failure with two PRIMARY KEY declarations (ERR-02171)
CREATE LOOKUP TABLE ch9_err_twopk (
    code VARCHAR(16) PRIMARY KEY,
    name VARCHAR(32) PRIMARY KEY
);
```

Neither statement creates a table, so no cleanup is needed. If a composite key is required, encode
it in one column using a delimiter and follow [PRIMARY KEY Policy](/dbms/tables/lookup/primary-key-policy/).

PRIMARY KEY column values cannot be updated.

```sql
CREATE LOOKUP TABLE ch9_err_pk (code VARCHAR(16) PRIMARY KEY, label VARCHAR(64));
INSERT INTO ch9_err_pk VALUES ('KR', 'Republic of Korea');

-- A PRIMARY KEY cannot be a SET target (ERR-02176).
UPDATE ch9_err_pk SET code = 'KO' WHERE code = 'KR';
```

To change a key, delete the existing row and insert it with the new key.

<a id="error-lookup-column-type"></a>

## Unsupported column types {#unsupported-column-types}

LOOKUP columns cannot use `TEXT`, `CLOB`, `BLOB` or `BINARY`. Use `VARCHAR` for longer strings
within the size limit. To retain the full original content separately, use LOG.

If your existing design uses `memo TEXT`, avoid adding a column with that definition. For short
notes, set a maximum length and declare `memo VARCHAR(256)`. Keep long maintenance logs in LOG
and store only the document number and summary in LOOKUP. This separates frequently queried reference
data from an ever-growing maintenance history.

For example, store country-specific notes in LOOKUP as follows.

```sql
CREATE LOOKUP TABLE ch9_note (
    code VARCHAR(16) PRIMARY KEY,
    memo VARCHAR(256)
);
INSERT INTO ch9_note VALUES ('KR', 'Domestic shipment');
SELECT memo FROM ch9_note WHERE code = 'KR';
```

The query returns `Domestic shipment`.

JSON is supported for ordinary columns. For scope, see [JSON Columns and Queries](/dbms/tables/lookup/json-column-query/).

Remove only the practice tables you created. If you skipped the primary key exercise above, skip
the second statement.

```sql
DROP TABLE ch9_note;
DROP TABLE ch9_err_pk;
```

<a id="error-lookup-memory-limit"></a>

## Memory limit {#memory-limit}

LOOKUP persists data on disk but executes queries in memory. Startup loads all rows and indexes into
memory. Exceeding the limit causes `ERR-01344`.

This limit is **shared with VOLATILE tables**. Although the setting name begins with `VOLATILE_`,
LOOKUP is included. Assess the combined usage when using both types.

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';

SELECT * FROM V$STORAGE_DC_VOLATILE_TABLE;
```

Near the limit, reduce retained data, remove unused secondary indexes, or consider another table
type for large reference datasets using the criteria in
[Indexes and Performance](/dbms/tables/lookup/index-performance/).

<a id="too-many-lookup-predicate-update-delete-row"></a>

<a id="when-more-rows-change-than-expected-ref"></a>

## When more rows change than expected {#when-more-rows-change-than-expected}

`UPDATE` and `DELETE` affect every matching row. To change only devices waiting to start in Seoul,
specify both location and status. Compare the predicates in [Check the affected row count](/dbms/tables/lookup/predicate-update-delete/).

<a id="error-lookup-json-path-primary-key"></a>

<a id="when-a-json-column-is-declared-as-the-primary-key-ref"></a>

## When a JSON column is declared as the primary key {#when-a-json-column-is-declared-as-the-primary-key}

Store `JSON` in a regular column and put the primary key on a numeric or string column. See [Query JSON settings](/dbms/tables/lookup/json-column-query/)
to distinguish the device ID from paths in the settings.

<a id="limitations-lookup"></a>

## Limitations and considerations {#limitations-and-considerations}

- For primary key rules, see [PRIMARY KEY Policy](/dbms/tables/lookup/primary-key-policy/).
- Measure memory and index usage in [Indexes and performance](/dbms/tables/lookup/index-performance/).
- Use TAG for raw time series and VOLATILE for caches that may be discarded at restart.
- For bulk ingestion, check [Append support by SDK](/dbms/connect/sdk-support-scope/#append-table-type-matrix).
