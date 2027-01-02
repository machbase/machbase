---
type: dbms
title: Choose a data type
weight: 20
toc: true
description: Match data types to sensor ranges, precision, device states, event times, and recurring schedules. Check table and driver support.
aliases:
  - /dbms/reference/sql/types/
  - /dbms-9.0/reference/sql/types/
---

{{< dbms_since >}}

A **data type** determines a column’s range, precision and how its values compare or take part
in calculations. Store `0012` as text for an equipment code that needs its leading zeros, or as
an integer for a quantity you want to sum.

Even one row collected at the edge can contain very different values, such as temperature, motor state, local production date, and measurement timestamp. First decide what each value represents and how to record missing data.

| Value to store | Choice | Decision |
|---|---|---|
| Device number, cumulative pulses | [Integers](#integer-types) | Negative values, upper bound, and reserved NULL value |
| Temperature, vibration | [FLOAT·DOUBLE](#floating-point-types) | Required precision and acceptable rounding error |
| Cost and unit price | [DECIMAL](/dbms/sql/types/decimal-numeric-fixed-point/) | Precision and scale |
| Running, stopped, no response | [BOOLEAN](/dbms/sql/types/boolean/) | Distinguish `FALSE` from `NULL` |
| Readings from several channels | [ARRAY](/dbms/sql/types/array/) | Element count, missing channels, and empty arrays |
| Instant when a sensor sent data | [DATETIME](#datetime) | Source and display time zones |
| Production date or recurring start time | [DATE](/dbms/sql/types/date/) · [TIME](/dbms/sql/types/time/) | Whether to store the date and time separately |
| Local date and time | [TIMESTAMP WITHOUT TIME ZONE](/dbms/sql/types/local-timestamp/) | Whether to preserve the region name as well |
| Device settings, raw frames, and messages | [JSON](#json-type) · [BINARY](#binary) · [Strings](#string-types) | Path queries, byte preservation, and keyword search |
| Embeddings for document search | [VECTOR](/dbms/sql/types/vector/) | Model and fixed dimension |

Check [support by table type](#supported-data-types-by-table-type) before declaring columns. The examples for each data type are independent. If a table name is in use, prepare a separate practice database.

Choose a type for the required value range and precision. Values reserved for `NULL`, such as an
integer type's minimum or maximum, cannot be ordinary data. The table's NULL Value column shows
internal representations. Use SQL NULL to insert and `IS NULL` to test.

## Data type summary {#data-type-summary}

| Type | Size | Value Range | NULL Value |
|------|------|---------|---------|
| `SHORT` | 2 bytes | -32,767 ~ 32,767 | -32,768 |
| `USHORT` | 2 bytes | 0 ~ 65,534 | 65,535 |
| `INTEGER` | 4 bytes | -2,147,483,647 ~ 2,147,483,647 | -2,147,483,648 |
| `UINTEGER` | 4 bytes | 0 ~ 4,294,967,294 | 4,294,967,295 |
| `LONG` | 8 bytes | -9,223,372,036,854,775,807 ~ 9,223,372,036,854,775,807 | -9,223,372,036,854,775,808 |
| `ULONG` | 8 bytes | 0 ~ 18,446,744,073,709,551,614 | 18,446,744,073,709,551,615 |
| `FLOAT` | 4 bytes | 32-bit single-precision floating-point | Maximum positive value |
| `DOUBLE` | 8 bytes | 64-bit double-precision floating-point | Maximum positive value |
| `DECIMAL(M,D)` | Varies by precision | Fixed-point decimal. M is 1–65, D is 0–30, and D ≤ M. | Tracked separately |
| `ARRAY` | Varies by element type and count | One-dimensional numeric array in 9.0, with a declared maximum of 1 to 65,536 elements | Tracked separately for the whole array and individual elements |
| `VECTOR(n)` {{< dbms_since "v9.0.0" >}} | Depends on the dimension | 1 to 65,536 finite FLOAT32 elements | Entire vector |
| `DATETIME` | 8 bytes | 1970-01-01 – 2262-04-11 (nanosecond precision) | - |
| [BOOLEAN](/dbms/sql/types/boolean/) {{< dbms_since "v9.0.0" >}} | — | TRUE, FALSE | NULL |
| [DATE](/dbms/sql/types/date/) {{< dbms_since "v9.0.0" >}} | — | 0001-01-01 – 9999-12-31 | NULL |
| [TIME](/dbms/sql/types/time/) {{< dbms_since "v9.0.0" >}} | — | 00:00:00 – 23:59:59.999999999 | NULL |
| [TIMESTAMP WITHOUT TIME ZONE](/dbms/sql/types/local-timestamp/) {{< dbms_since "v9.0.0" >}} | — | DATE + TIME | NULL |
| `VARCHAR(n)` | Variable | Up to n bytes (1–32,767 in LOG declarations) | - |
| `IPV4` | 4 bytes | 0.0.0.0 ~ 255.255.255.255 | - |
| `IPV6` | 16 bytes | 0000:...:0000 ~ FFFF:...:FFFF | - |
| `TEXT` | Variable | 0–64MB (full-text indexing supported) | - |
| `BINARY` | Variable or fixed | LOG up to 64 MB, TRANSACTION variable length, TAG fixed length of 1–32,767 bytes | - |
| `JSON` | Variable | 1–32,768 bytes per document and 1–512 bytes per path | - |

---

Use matching types for device IDs on both sides of a SPLICE JOIN. The single-key optimization applies to nine data types, including integer types of the same signedness and width. See [Many observations for one key](/dbms/query/joins/splice/#key-cost).

## Integer types {#integer-types}

### Choose integer join keys {#integer-join-key}

Check whether device IDs can be negative and how high they can grow. Choose a type covering the
whole range, accounting for reserved NULL values. Use a consistent type for new columns holding the
same identifier.

Existing `LONG` or `ULONG` keys may exceed the range of `INTEGER`. In Machbase 9.0 Standard Edition,
[INTERPOLATE JOIN](/dbms/query/joins/interpolate/#integer-keys) can compare different
integer types directly.

### SHORT {#short}

Signed 16-bit integer. Storage size matches C `int16_t`, but the minimum value (-32,768) is
reserved for NULL. `INT16` is also accepted in SQL.

```sql
CREATE LOG TABLE t (c1 SHORT);
INSERT INTO t VALUES (-32767);  -- Valid minimum
INSERT INTO t VALUES (-32768);  -- Treated as NULL
SELECT COUNT(*), COUNT(c1), MIN(c1) FROM t;
```

The results are 2, 1, and −32767, respectively. There are two rows, but only one has a value in `c1`. If your equipment reports −32768 as a valid reading, use a wider `INTEGER` column.

### USHORT {#ushort}

Unsigned 16-bit integer (`uint16_t`). The maximum value (65,535) represents NULL.

### INTEGER {#integer}

Signed 32-bit integer. Storage size matches C `int32_t`, but the minimum is reserved for NULL.
`INT32` and `INT` are SQL aliases.

### UINTEGER {#uinteger}

Unsigned 32-bit integer (`uint32_t`).

### LONG {#long}

Signed 64-bit integer. Storage size matches C `int64_t`, but the minimum is reserved for NULL.
`INT64` is a SQL alias.

### ULONG {#ulong}

Unsigned 64-bit integer (`uint64_t`).

### Integer storage limits and NULL sentinels {#integer-storage}

{{< dbms_since "v9.0.0" >}}

Check the **destination type** before writing integers. These limits apply to direct inserts into scalar integer columns.

| Type | Numeric range | Reserved for NULL |
|---|---:|---:|
| SHORT | −32767 … 32767 | −32768 |
| INTEGER | −2147483647 … 2147483647 | −2147483648 |
| LONG | −9223372036854775807 … 9223372036854775807 | −9223372036854775808 |
| USHORT | 0 … 65534 | 65535 |
| UINTEGER | 0 … 4294967294 | 4294967295 |
| ULONG | 0 … 18446744073709551614 | 18446744073709551615 |

In a `SHORT` column, `-32768` stores a row that matches `IS NULL`. Inserting `32768` raises an overflow error.
Check the target range for `INSERT SELECT`, `UPDATE` and `ADD COLUMN ... DEFAULT` as well. A reserved value can also fail in a [cast](/dbms/sql/functions/cast/) or [array](/dbms/sql/types/array/#array-min).

**Mixed signs** need care. Although `ULONG` rejects negative literals, some expression and binding paths can store `3 - 8` as a large positive value or `0 - 1` as NULL.
To keep negative and large unsigned values, widen before evaluation, for example `NVL(CAST(U AS DECIMAL(20,0)), L)`, and store the result as DECIMAL.

---

## Floating-point types {#floating-point-types}

### FLOAT {#float}

Equivalent to C's 32-bit `float`. The maximum positive value represents NULL.

### DOUBLE {#double}

Equivalent to C's 64-bit `double`. The maximum positive value represents NULL.

---

## Fixed-point types {#fixed-point-types}

### DECIMAL / NUMERIC {#decimal--numeric}

This fixed-point type stores decimals exactly within the declared precision and scale. Extra fractional digits may be rounded, so choose the precision you need for prices and rates in advance. `NUMERIC`, `DEC`, `FIXED`, and `NUMBER` are aliases for `DECIMAL`.

```sql
CREATE TRANSACTION TABLE sample_invoice (
    id     LONG PRIMARY KEY,
    amount DECIMAL(18,2),
    rate   NUMERIC(7,4)
);
```

`DECIMAL` means `DECIMAL(10,0)`. `DECIMAL(M)` means `DECIMAL(M,0)`. For declarations, rounding, indexes,
aggregation, and client mappings, see [DECIMAL and NUMERIC Fixed-point Types](/dbms/sql/types/decimal-numeric-fixed-point/).

---

## ARRAY types {#array-types}

In 8.7, numeric arrays have a fixed length of 1 to 1,024 elements. In 9.0, declare `TYPE[N]` and store 0 to N elements in each row. The following `acceleration` array holds up to three values. Its first value is `acceleration[0]`.

```sql
CREATE LOG TABLE sensor_axes (
    id INTEGER,
    location DOUBLE[2],
    acceleration FLOAT[3]
);
```

For element types, NULL distinctions, ingestion/query syntax, and SDK representations, see
[Numeric ARRAY Types](/dbms/sql/types/array/).

---

## Date/Time types {#date-time-types}

`TIMESTAMP` and `TIMESTAMP WITH TIME ZONE` are treated as DATETIME. Use `TIMESTAMP WITHOUT TIME ZONE` explicitly to preserve a local date and time without a time zone. Use DATETIME for `BASETIME` on TAG tables.

### DATETIME {#datetime}

The internal value is the number of nanoseconds since midnight on January 1, 1970. The range is 1970-01-01 00:00:00 000:000:000 through 2262-04-11 23:47:16.854:775:807.

- Supports nanosecond precision
- Internally, the value is an 8-byte integer counting nanoseconds since the epoch.
- The string representation is `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`.

```sql
-- Convert string to DATETIME
SELECT TO_DATE('2024-01-15 10:30:00 000:000:000');

-- Display the same instant as a string with second precision
SELECT TO_CHAR(TO_DATE('2024-01-15 10:30:00', 'YYYY-MM-DD HH24:MI:SS'),
               'YYYY-MM-DD HH24:MI:SS');
```

---

## String types {#string-types}

### VARCHAR(n) {#varcharn}

A variable-length string. `n` specifies the byte limit and ranges from 1 to 32,767 on a LOG table. UTF-8 characters vary in byte length. Account for the encoded size when storing Korean text or emoji, for example. The Korean word `온도` takes 6 bytes in UTF-8. Before loading a file, [validate the target lengths](/dbms/ingestion/validate-load/) to identify rows that might be rejected.

```sql
CREATE LOG TABLE text_label (name VARCHAR(100), description VARCHAR(1000));
```

### TEXT {#text}

Stores large text beyond VARCHAR capacity, up to 64MB. Distinguish text storage support
from KEYWORD index support. Index availability depends on
table type.

- Supported in LOG and Standard Edition TRANSACTION tables
- LOG tables support keyword search with a KEYWORD index and the `SEARCH` operator.
- Unavailable in TAG, LOOKUP, and VOLATILE tables.

Standard Edition supports ORDER BY, GROUP BY, and DISTINCT on entire TEXT values. Sorting and grouping long text can consume memory and temporary disk space. Consider separate selective columns for codes and times. This support does not extend to Cluster Edition. You cannot use `MODIFY COLUMN` to change TEXT to VARCHAR.

```sql
CREATE LOG TABLE log_table (ts DATETIME, message TEXT);
-- Create a keyword index
CREATE INDEX idx_msg ON log_table (message) INDEX_TYPE KEYWORD;
```

In Machbase 9.0 Standard Edition, window `PARTITION BY` compares the full length and bytes of TEXT
values. Casting long topics to a short VARCHAR can merge distinct groups.
[Partition by a TEXT value](/dbms/sql/syntax/window-function-over-syntax/#text-partition)

---

## Binary types {#binary-types}

### BINARY {#binary}

{{< dbms_since "v9.0.0" >}}

Select a field with `project.image=data` and retrieve bytes with `type.image=BINARY` or
`type.image=VARBINARY`. Use numeric ARRAY for element-wise calculations.
[Read field bytes as BINARY](/dbms/files/read/read-options/#binary-fields)

Stores unstructured binary data such as images and documents.

- **LOG** stores variable-length values up to 64 MB.
- **TRANSACTION** stores variable-length binary values in Standard Edition.
- **TAG** uses fixed-length `BINARY(n)` values of 1–32,767 bytes.
- Not supported in LOOKUP or VOLATILE

**`BINARY(n)` on TAG tables**
- Supports `X'...'`, `B'...'`, and `O'...'` literals, including lowercase prefixes
- Supports `'0x...'` for compatibility
- Exceeding the declared length causes `ERR-02233`

---

## Network address types {#network-address-types}

### IPV4 {#ipv4}

Stores an IPv4 address in 4 bytes, ranging from `"0.0.0.0"` through `"255.255.255.255"`.

```sql
CREATE LOG TABLE access_log (ts DATETIME, src_ip IPV4, dst_ip IPV4);
INSERT INTO access_log VALUES (NOW, '192.168.0.1', '10.0.0.1');
SELECT * FROM access_log WHERE src_ip = TO_IPV4('192.168.0.1');
```

### IPV6 {#ipv6}

Stores IPv6 addresses in 16 bytes. Abbreviated notation is supported.

- `"::FFFF:1232"` with leading zeros omitted
- `"::FFFF:192.168.0.3"` — IPv4-compatible notation
- `"::192.168.3.1"` — IPv4-compatible notation (deprecated)

```sql
CREATE LOG TABLE v6_log (ts DATETIME, src_ip IPV6);
INSERT INTO v6_log VALUES (NOW, '21DA:D3:0:2F3B:2AA:FF:FE28:9C5A');
```

---

## JSON type {#json-type}

Store device-specific properties such as temperature and humidity in one document and retrieve the values you need using [JSON paths](/dbms/sql/functions/operators-json/).

- A JSON document can contain up to 32,768 bytes.
- A JSON path can contain up to 512 bytes.
- Supported in TAG, LOG, LOOKUP, and TRANSACTION
- VOLATILE cannot create JSON columns
- LOOKUP JSON columns cannot be primary keys

```sql
CREATE LOG TABLE sensor_data (
    ts   DATETIME,
    data JSON
);
INSERT INTO sensor_data VALUES (NOW, '{"temp":23.5,"hum":60}');
SELECT data -> '$.temp' AS temperature FROM sensor_data;
```

The result is 23.5. In this document, omitting the root as in `data -> 'temp'` returns NULL. For numeric comparisons, use a typed function such as `JSON_EXTRACT_DOUBLE(data, '$.temp')`.

For details by table type, see [JSON Support by Table Type](/dbms/sql/types/table-types-type-support-scope-json/).

---

## SQL data type mappings {#sql-data-type-mappings}

Mappings between Machbase types, SQL standard types, and C types.

| Machbase Type | Machbase CLI Type | SQL Type | C Type | Native C Type |
|--------------|------------------|----------|--------|------------|
| `short` | SQL_SMALLINT | SQL_SMALLINT | SQL_C_SSHORT | `int16_t` |
| `ushort` | SQL_USMALLINT | SQL_SMALLINT | SQL_C_USHORT | `uint16_t` |
| `integer` | SQL_INTEGER | SQL_INTEGER | SQL_C_SLONG | `int32_t` |
| `uinteger` | SQL_UINTEGER | SQL_INTEGER | SQL_C_ULONG | `uint32_t` |
| `long` | SQL_BIGINT | SQL_BIGINT | SQL_C_SBIGINT | `int64_t` |
| `ulong` | SQL_UBIGINT | SQL_BIGINT | SQL_C_UBIGINT | `uint64_t` |
| `float` | SQL_FLOAT | SQL_REAL | SQL_C_FLOAT | `float` |
| `double` | SQL_DOUBLE | SQL_FLOAT, SQL_DOUBLE | SQL_C_DOUBLE | `double` |
| `decimal` | SQL_DECIMAL | SQL_DECIMAL, SQL_NUMERIC | SQL_C_NUMERIC | decimal-preserving value |
| `datetime` | SQL_TIMESTAMP | SQL_TYPE_TIMESTAMP | SQL_C_TYPE_TIMESTAMP | `char *` (YYYY-MM-DD ...) |
| `boolean` | SQL_BIT | SQL_BIT | SQL_C_BIT | SQLCHAR |
| `date` | SQL_TYPE_DATE | SQL_TYPE_DATE | SQL_C_TYPE_DATE | SQL_DATE_STRUCT |
| `time` | SQL_TYPE_TIME | SQL_TYPE_TIME | SQL_C_TYPE_TIME / SQL_C_MACHBASE_TIME_NS | SQL_TIME_STRUCT / SQLBIGINT |
| `timestamp without time zone` | SQL_TYPE_TIMESTAMP | SQL_TYPE_TIMESTAMP | SQL_C_TYPE_TIMESTAMP | SQL_TIMESTAMP_STRUCT |
| `varchar` | SQL_VARCHAR | SQL_VARCHAR | SQL_C_CHAR | `char *` |
| `ipv4` | SQL_IPV4 | SQL_VARCHAR | SQL_C_CHAR | `char *` (IP string) |
| `ipv6` | SQL_IPV6 | SQL_VARCHAR | SQL_C_CHAR | `char *` (IP string) |
| `text` | SQL_TEXT | SQL_LONGVARCHAR | SQL_C_CHAR | `char *` |
| `binary` | SQL_BINARY | SQL_BINARY | SQL_C_BINARY | `char *` |
| `json` | SQL_JSON | SQL_JSON | SQL_C_CHAR | `json_t` |
| [Numeric ARRAY](/dbms/sql/types/array/#c-sqlcli) | SQL_MACHBASE_ARRAY | Dedicated type | SQL_C_MACHBASE_ARRAY | `SQL_MACHBASE_ARRAY_DESC` |
| [VECTOR](/dbms/ai-search/application-integration/) | SQL_MACHBASE_VECTOR | Dedicated type | SQL_C_CHAR or SQL_C_BINARY | Numeric JSON or FLOAT32 bytes |

---

## Supported data types by table type {#supported-data-types-by-table-type}

| Type | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| SHORT | O | O | O | O | O |
| USHORT | O | O | O | O | O |
| INTEGER | O | O | O | O | O |
| UINTEGER | O | O | O | O | O |
| LONG | O | O | O | O | O |
| ULONG | O | O | O | O | O |
| FLOAT | O | O | O | O | O |
| DOUBLE | O | O | O | O | O |
| DECIMAL / NUMERIC | O | O | O | O | O |
| [Numeric ARRAY](/dbms/sql/types/array/#add-column-support) | O | O | O | O | O |
| VECTOR (9.0) | X | X | X | X | O |
| DATETIME | O | O | O | O | O |
| BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE (9.0) | O | O | O | O | O |
| VARCHAR | O | O | O | O | O |
| IPV4 | O | O | O | O | O |
| IPV6 | O | O | O | O | O |
| TEXT | X | O | X | X | O |
| JSON | O | O | O | X | O |
| BINARY | O (fixed length) | O | X | X | O |

The table above lists what you can declare as ordinary columns. Check restrictions on primary keys, time axes, aggregate targets, and columns added later separately. For instance, you can declare an ordinary ARRAY column when creating a TAG table but cannot add it later with `ALTER TABLE`.

All five table types support DECIMAL. TRANSACTION tables require Standard Edition. Cluster Edition supports DECIMAL columns in LOG and TAG tables and propagates DDL.


## AI vector search {#ai-vector-search}

{{< dbms_since "v9.0.0" >}}

- [The VECTOR type](/dbms/sql/types/vector/)
- [Vector, text, and Hybrid search](/dbms/sql/syntax/search-syntax/)
- [Recursive CTE](/dbms/sql/syntax/cte-syntax/#recursive-cte)

## DFQ and TEXT SQL operations {#dfq-and-text-sql-operations}

{{< dbms_since "v9.0.0" >}}

The TEXT string functions, and full-length ordering, GROUP BY, and DISTINCT, are supported not only in
READ but in Standard's ordinary tables, views, and CTEs. LENGTH, INSTR, SUBSTR, and the others keep
their existing byte rules and distinguish a genuinely empty value from SQL NULL. The supported string
results, TEXT among them, apply a 64 MiB limit, and the CSV record budget is separate. This does not
extend GROUP_CONCAT's 32 KiB result limit.
See [the supported functions and runnable examples](/dbms/files/read/analysis-load/).
