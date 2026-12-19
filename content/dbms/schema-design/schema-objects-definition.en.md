---
type: dbms
title: Design columns, keys, indexes, and views
weight: 20
toc: true
description: Define the meaning and units of one reading, choose data types and defaults, and match indexes and views to your queries.
nextstep: schema-design/alter-data-mutation-policy
aliases:
  - /dbms/data-modeling-table-design/schema-objects-definition/
  - /dbms-9.0/data-modeling-table-design/schema-objects-definition/
---

{{< dbms_since >}}

Define keys and times first so that readings from the same device still have the same meaning tomorrow.
A temperature of `35` alone cannot tell you whether it is °C or °F, or whether it is a single reading
or an hourly average.

| Decision order | Question to check | Example |
|---|---|---|
| [Tables](#create-delete) | What belongs in one row? | Separate per-second raw data from daily aggregates |
| [Types](#selection-type-column-data-types) | What range and precision do I need? | DECIMAL for amounts, DATETIME for instants |
| [Constraints and defaults](#constraints-defaults-condition) | Do 0, NULL and omitted input mean the same thing? | Distinguish an absent reading from a measured 0 |
| [Indexes](#index-create-delete) | Which keys do recurring queries use? | Equipment ID and query time range |
| [Views](#create-view) | How should I separate stored values and display conversions? | Unit conversion by sensor |
| [Order of changes](#alter) | How does a new column affect existing applications? | Verify positional file and Append mappings |

See [Work schedules and actual measurements](#schedule) for distinctions between the date and time
types introduced in 9.0. For the exact syntax, see [SQL syntax](/dbms/sql/syntax/).

<a id="create-delete"></a>

## Create and drop tables {#create-and-drop-tables}

First [choose a table type](/dbms/schema-design/table-types-selection-type/). Then define
table names, columns, keys, constraints, indexes and VIEWs for that type.

### Row granularity and column roles {#row-granularity-and-column-roles}

Keep the meaning of a row consistent within one table. Mixing daily equipment summaries and per-second
readings makes `COUNT` and `AVG` hard to interpret. Give the raw data and the aggregates clearly
defined row units and distinct names for queries.

| Column role | Example | Design principle |
|---|---|---|
| Target identity | `sensor_id`, `equipment_id` | Use stable values separate from display names |
| Time basis | `measured_at`, `event_time` | Specify whether this is event time or arrival time |
| Measurement | `temperature_c`, `pressure_kpa` | Define units, valid ranges, and correction methods |
| Quality | `quality_code` | Distinguish missing values, failed measurements and valid 0 readings |
| Reference attributes | Location, equipment type | Decide between tag metadata and a separate reference table |

An identifier already used in your business, such as an external device code, is a natural key.
A separately issued number is a surrogate key. If codes can change or recur across sources, clarify
their scope or consider a surrogate key. A generated number reflects generation order. It cannot
establish event time or prevent duplicate ingestion automatically. A TAG name identifies a tag
shared by multiple measurement rows.

Use table names that begin with a letter and contain letters, digits, and underscores. Avoid
reserved words and names that resemble system objects. Before dropping a table, check
dependent views, indexes, ROLLUPs, and retention policies.

The following pages show how to create each table type.

- [Create TAG Tables](/dbms/tables/tag/create-alter-drop/)
- [Create LOG Tables](/dbms/tables/log/create-alter-drop/)
- [TRANSACTION Tables](/dbms/tables/transaction/)
- [LOOKUP Tables](/dbms/tables/lookup/)
- [VOLATILE Tables](/dbms/tables/volatile/)

<a id="alter"></a>

## Alter tables {#alter-tables}

For example, before adding `quality_code` after `temperature_c`, decide how to show quality for
existing rows. Check whether files and SDKs depend on column order. Compare rows stored before
and after the change, columns returned by existing views and identical input from old and new clients.

Support for adding, dropping, renaming and changing the type of a column depends on the table type
and whether rows already exist. Work through these checks before altering a live table.

1. Check that the edition and table type support the intended `ALTER TABLE` operation.
2. Check dependencies on existing data, indexes, views, and application column order.
3. Measure execution time and locking effects in a test environment with the same schema and volume of data as production.
4. If rollback is difficult, create a new table, validate it, and then switch over.

After adding a column, query existing and newly inserted rows separately to check NULL and DEFAULT
behavior. Some table types do not fill existing rows with the default. VOLATILE’s existing rows
and automatically registered TAG metadata rows have their own rules. Check table-specific creation
and alteration rules, including [ARRAY defaults](/dbms/sql/types/array/#default-and-existing-rows-ref).

Also define application deployment and schema change order. Specify column lists where the
ingestion path supports them, and compare positional Append and binding code with the new
schema. For migration to a new table, compare per-key counts, time ranges, NULL rates, and
representative aggregates as well as total rows. Define how to prevent missing or duplicate
rows arriving during the switch.

For exact support and syntax, see the [ALTER TABLE Reference](/dbms/sql/syntax/)
and [Support by Table Type](/dbms/reference/support-scope-constraints/table-types-type/).

<a id="selection-type-column-data-types"></a>

## Choose columns and data types {#choose-columns-and-data-types}

Choose the smallest suitable type based on actual value ranges and operations. Distinguish
display formats from storage types.

| Data | Types to consider | Considerations |
| --- | --- | --- |
| Integer measurements and codes | `SHORT`, `INTEGER`, `LONG` families | Check reserved NULL values and ranges |
| Floating-point measurements | `FLOAT`, `DOUBLE` | Check precision, aggregate error, and reserved NULL values |
| Values requiring exact decimal arithmetic | `DECIMAL` | Define precision, scale, and rounding rules first |
| Timestamps | `DATETIME` | Check the representable range and time zone against client and session policies. |
| Short strings | `VARCHAR` | Check maximum length and encoding |
| Long text | `TEXT` | Check table support, sorting/aggregation restrictions, and index cost |
| Network addresses | `IPV4`, `IPV6` | Consider address types instead of strings |
| Structured documents | `JSON` | Check size limits, which keys warrant separate columns and table-type support. |
| Binary data | `BINARY` | Variable or fixed length depends on table type |
| A fixed number of measurements | Numeric `ARRAY` | Check element types and lengths. Distinguish a NULL element from a NULL array. |

`VARCHAR(n)` measures bytes, which may differ from character counts for Korean text or emoji.
Integer types reserve some boundary values for NULL, so do not assume general-purpose
programming-language integer ranges. FLOAT and DOUBLE also recognize their positive maximum
values as NULL. Valid ranges and operation semantics take priority over choosing a small type.

### DECIMAL for exact values {#decimal-for-exact-values}

Use `DECIMAL` for amounts, tax rates, settlements and other exact decimal values. For measurements
that tolerate rounding error and need a wide exponent range, use `FLOAT` or `DOUBLE`. Choose according
to what the value represents. When a business rule uses the rounded result directly, choose DECIMAL
even if a different type takes less space.

Decide the following during schema design.

| Decision | Rule |
|---|---|
| precision | Total significant digits, 1–65 |
| scale | Fractional digits from 0 to 30, up to the precision |
| Omitted parameters | `DECIMAL` means `DECIMAL(10,0)` and `DECIMAL(M)` means `DECIMAL(M,0)` |

At insertion, fractional digits beyond the scale are rounded to the nearest value, with ties away
from zero. Check that this rounding at storage time matches your business rules. Values exceeding
precision raise an error without truncation or conversion to floating point, so allow enough digits.

`SUM`, `AVG`, `MIN`, `MAX`, `GROUP BY`, `ORDER BY`, and `DISTINCT` use exact processing.
Operations without an exact DECIMAL path, such as percentiles or advanced statistics, convert
to DOUBLE and return approximate results. Distinguish exact aggregates from informational statistics.

Converting through floating point in the application can lose precision regardless of the storage
type. Send a decimal representation or string, such as `BigDecimal` for JDBC, `decimal.Decimal`
for Python and `SQL_NUMERIC` for ODBC. See [DECIMAL and NUMERIC fixed-point types](/dbms/sql/types/decimal-numeric-fixed-point/)
for declarations, indexes and client mappings.

### JSON for structured documents {#json-for-structured-documents}

Use `JSON` for additional attributes whose keys vary by source or grow over time. You can add fields
without changing the schema. Move values used frequently in `WHERE` or `GROUP BY` to separate columns.
JSON columns cannot be primary keys. LOOKUP does not support JSON path indexes.

Account for size limits in the design. A document can contain up to 32,768 bytes and a JSON path
up to 512 bytes. Reserve JSON for queryable attributes and keep the entire original payload separately if needed.

| Table type | JSON column | Considerations |
|---|:---:|---|
| TAG, LOG, TRANSACTION | O | JSON functions and path queries supported |
| LOOKUP | O | Supported as a regular column. JSON path indexes are unsupported. |
| VOLATILE | X | JSON columns cannot be created |

Query JSON with `->` and the `JSON_EXTRACT_*` functions. Use the `JSON_SET` family for changes
where permitted. LOG does not support row updates. A TAG DATA `UPDATE` cannot reference existing
columns on the right-hand side of `SET`. In both cases, complete the JSON document before inserting
it. See [JSON support by table type](/dbms/sql/types/table-types-type-support-scope-json/)
for individual functions.

### Restrictions to check before choosing a type {#restrictions-to-check-before-choosing-a-type}

| Type | Design considerations |
|---|---|
| `TEXT` | Supported in LOG and Standard Edition TRANSACTION tables. Standard supports `ORDER BY` and `GROUP BY` on full TEXT values. `MODIFY COLUMN` cannot change TEXT to VARCHAR. |
| `BINARY` | LOG allows variable-length values up to 64 MB. TAG uses fixed-length `BINARY(n)` with 1–32,767 bytes. LOOKUP and VOLATILE do not support this type. |
| `DATETIME` | Represents 1970-01-01 through 2262-04-11 with nanosecond precision. Do not use arbitrary far-future dates to mean expiration or no expiration. |
| `ARRAY` | A variable-length, one-dimensional numeric array. Declare a maximum length from 1 to 65,536. Distinguish a NULL array from a NULL element. |

For complete ranges and table support, use the [Data Type Reference](/dbms/sql/types/).

<a id="constraints-defaults-condition"></a>

## Constraints and defaults {#constraints-and-defaults}

Support for `PRIMARY KEY`, `NOT NULL` and `DEFAULT` depends on table type. In a TAG table, the `PRIMARY KEY`
identifies a tag. In LOOKUP, VOLATILE and TRANSACTION tables, the `PRIMARY KEY` identifies an individual
row and determines how you can update it.

NULL represents an unknown or absent value. It differs from 0 and from an empty interval. Replacing
a failed measurement with DEFAULT 0 can distort averages and hide faults. `COUNT(*)` counts rows. `COUNT(value)`
counts only rows with a non-NULL value in that column. Distinguish the two when reporting sample counts.

Defaults define what happens when you omit values. Validate data separately. Enforce constraints
unsupported by a table in the ingestion process or application. Check [TRANSACTION support](/dbms/reference/support-scope-constraints/rdb/)
before relying on features such as foreign keys from other DBMSs.

Do not use system columns such as `_ARRIVAL_TIME` or `_RID` as application business keys.
Reference them only for documented query semantics, without depending on their storage
structure or generation mechanism.

<a id="index-create-delete"></a>

## Index design {#index-design}

Indexes reduce query costs but add ingestion and storage costs.

Write down representative queries first and check their selectivity, the fraction of rows that
match. A monthly average across all machines and an order lookup for one machine call for different
access paths. Compare `EXPLAIN` and actual execution times to decide which indexes on filters and
join columns help.

- Do not start with extra indexes when tag and time-range access is sufficient for TAG queries.
- For frequently filtered LOG columns, inspect the actual plans and measure selectivity before adding indexes.
- Design LOOKUP, VOLATILE, and TRANSACTION indexes around key lookups and joins.
- For word searches in long text, consider `KEYWORD` indexes supported by the table type.

For creation, removal and supported index types, see [Index syntax](/dbms/sql/syntax/index-syntax/).

<a id="create-view"></a>

## Design a VIEW {#design-a-view}

A view names a reusable query but does not store its results. Avoid unintended fixed time
ranges or unnecessary all-column reads in view definitions. Check dependent views before
changing base tables or columns.

Views can consistently expose frequently used columns and unit conversions. Creating a
view alone does not copy data or reduce query cost. A view joining historical events to
current reference data can change historical results when the reference data changes.
For attributes as they were at event time, use versioned reference data or attributes
recorded with the original event.

For creating, querying and dropping views and the associated restrictions, see [VIEW syntax](/dbms/sql/syntax/view-syntax/).

## Work schedules and measurement times {#schedule}

{{< dbms_since "v9.0.0" >}}

Keeping the scheduled work date and start time separate makes it easier to search by date. Store
a scheduled local date and time together in one column and the actual measurement instant as DATETIME.
Choose a new name and run one statement at a time on the same connection.

```sql
CREATE LOG TABLE doc90_plan (
    id INTEGER, enabled BOOLEAN DEFAULT TRUE, work_day DATE,
    starts_at TIME(6) DEFAULT TIME '09:00',
    booked TIMESTAMP WITHOUT TIME ZONE DEFAULT LOCALTIMESTAMP,
    measured_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO doc90_plan (id, work_day) VALUES (1, DATE '2024-02-29');
INSERT INTO doc90_plan (id, enabled, starts_at) VALUES (2, 0, NULL);
INSERT INTO doc90_plan (id, starts_at) VALUES (3, TIME '08:30:00.123456789');
SELECT id, enabled, starts_at FROM doc90_plan ORDER BY id;
```

| id | enabled | starts_at |
|---|---|---|
| 1 | true | 09:00:00.000000 |
| 2 | false | NULL |
| 3 | true | 08:30:00.123457 |

Row 1 uses defaults for omitted columns. Row 2 keeps its explicit NULLs. The start time in row
3 is rounded to six fractional digits.

Query the last 6 hours of readings. Excluding the end time avoids counting rows on consecutive
interval boundaries twice.

```sql
SELECT id, measured_at FROM doc90_plan
WHERE measured_at >= NOW() - INTERVAL '6 hours' AND measured_at < NOW()
ORDER BY measured_at, id;
```

Skip the first row in ID order to get 2 and 3. Drop the example table when finished.

```sql
SELECT id FROM doc90_plan ORDER BY id
OFFSET 1 ROW FETCH NEXT 2 ROWS ONLY;
```

```sql
DROP TABLE doc90_plan;
```
