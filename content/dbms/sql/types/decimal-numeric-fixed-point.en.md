---
type: dbms
title: Fixed-point numbers with DECIMAL and NUMERIC
weight: 20
toc: true
description: Choose precision and scale for unit prices, tax rates, and measurements. Check the range after rounding.
aliases:
  - /dbms/reference/sql/types/decimal-numeric-fixed-point/
  - /dbms-9.0/reference/sql/types/decimal-numeric-fixed-point/
---

{{< dbms_since "v8.7.0" >}}

To store monetary amounts with exactly two decimal places, use `DECIMAL(M,2)`. `M` counts the digits on both sides of the decimal point. For example, `DECIMAL(5,2)` stores values from −999.99 to 999.99, with three integer digits and two fractional digits.

`NUMERIC`, `DEC`, `FIXED`, and `NUMBER` are aliases for `DECIMAL`. Machbase provides `NUMBER` for compatibility. `DESC`, `SHOW`, and result metadata display the canonical name `DECIMAL`.

## Declaration syntax {#declaration-syntax}

```text
DECIMAL
DECIMAL(precision)
DECIMAL(precision, scale)

NUMERIC
NUMERIC(precision)
NUMERIC(precision, scale)
```

| Declaration | Interpretation |
|------|------|
| `DECIMAL` | `DECIMAL(10,0)` |
| `DECIMAL(M)` | `DECIMAL(M,0)` |
| `DECIMAL(M,D)` | precision `M`, scale `D` |

- Precision is the total number of significant digits, from `1` through `65`.
- Scale is the number of fractional digits, from `0` through `30`.
- Scale cannot exceed precision.
- `UNSIGNED` and `ZEROFILL` are not supported.
- Adding `DEFAULT` after `DECIMAL(M,D)` in `CREATE TABLE` causes a syntax error. To supply a value, include the column and its value explicitly in the INSERT lists.

```sql
CREATE TRANSACTION TABLE invoice_rate (
    invoice_id LONG PRIMARY KEY,
    amount     DECIMAL(18,2),
    tax_rate   NUMERIC(7,4)
);
```

## Rounding and overflow {#rounding-and-overflow}

When the input has more fractional digits than the scale allows, Machbase rounds to the nearest value, with ties rounded away from zero (round-half-away-from-zero).

```sql
CREATE TRANSACTION TABLE decimal_rounding (
    id     INTEGER PRIMARY KEY,
    amount DECIMAL(5,2)
);

INSERT INTO decimal_rounding VALUES (1, 1.235);   -- 1.24
INSERT INTO decimal_rounding VALUES (2, -1.235);  -- -1.24
```

Rounding can increase the number of integer digits. All of the following examples use `DECIMAL(5,2)`.

| Input | Rounded value | Storage result |
|---:|---:|---|
| 1.235 | 1.24 | Stored |
| −1.235 | −1.24 | Stored |
| 999.994 | 999.99 | Stored |
| 999.995 | 1000.00 | Four integer digits exceed the limit, causing `ERR-02053` |

Out-of-range values raise an error. Machbase tracks NULL separately from numbers, so you can distinguish a measured value of 0.00 from an unknown reading.

## Support by table type {#support-by-table-type}

| Table Type | DECIMAL Columns | Main Uses |
|------------|:------------:|----------------|
| LOG | O | Exact aggregation of amounts and settlement events |
| TAG | O | Measurements and aggregate columns with a fixed number of decimal places |
| VOLATILE | O | State, cached values, and primary keys |
| LOOKUP | O | Reference amounts and rates, primary keys, and secondary indexes |
| TRANSACTION | O | Relational business data and PK/UNIQUE/ordinary indexes |

```sql
CREATE LOG TABLE payment_log (
    occurred_at DATETIME,
    amount      DECIMAL(18,2)
);

CREATE TAG TABLE meter_value (
    name   VARCHAR(80) PRIMARY KEY,
    time   DATETIME BASETIME,
    value  DECIMAL(24,6)
);

CREATE VOLATILE TABLE exchange_cache (
    rate_key DECIMAL(12,6) PRIMARY KEY,
    label    VARCHAR(32)
);

CREATE LOOKUP TABLE price_rule (
    rule_id LONG PRIMARY KEY,
    amount  DECIMAL(18,2)
);
```

Cluster Edition supports DECIMAL columns in LOG/TAG tables and DDL propagation. TRANSACTION
tables remain exclusive to Standard Edition regardless of DECIMAL support.

## Comparison and indexes {#comparison-and-indexes}

All table engines use the same DECIMAL comparison rules. Numerically equal values compare equal
regardless of their represented scale.

```sql
-- 1, 1.0, and 1.00 are equal in equality, PK, and UNIQUE comparisons.
SELECT * FROM price_rule WHERE amount = 1.00;
```

You can use DECIMAL in primary key indexes on VOLATILE and LOOKUP tables and in regular, UNIQUE, and PRIMARY KEY indexes on TRANSACTION tables. Equality comparisons, range searches, and sorting on TRANSACTION indexes use the same numeric order.

DECIMAL columns returned by views retain their precision and scale. Check these separately in `DESC`, `SHOW`, `M$SYS_COLUMNS`, and client result metadata.

## Expressions and aggregates {#expressions-and-aggregates}

DECIMAL values support `+`, `-`, `*`, `/`, `ROUND`, `TRUNC`, [CAST](/dbms/sql/functions/functions-full/#cast), and the
following aggregate and ordering operations.

- `SUM`, `AVG`, `MIN`, `MAX`
- `GROUP BY`, `ORDER BY`, `DISTINCT`

Advanced statistical functions, percentiles, and functions such as `TOP_K` that lack fixed-point support convert DECIMAL values to DOUBLE for calculation. Results may be approximate.

## Input/Output and client mappings {#input-output-and-client-mappings}

machloader `.fmt` files, CSV import/export, and Append preserve sign, NULL, precision, and scale.
Pass values as strings or language-native decimal types,
without converting through floating-point types.

| Interface | Recommended Mapping |
|-----------|-----------|
| ODBC | `SQL_DECIMAL` / `SQL_NUMERIC`, `SQL_C_NUMERIC` |
| JDBC | `java.math.BigDecimal` |
| Python | `decimal.Decimal` |
| Node.js | Decimal-compatible string or connector decimal representation |
| .NET | `decimal`, `DbType.Decimal` |

In Go, pass NUMERIC values as a driver-provided fixed-point type or a string. Avoid an intermediate `float64` conversion.

## Choosing a type {#choosing-a-type}

- Use `DECIMAL` for exact decimal values such as currency amounts, tax rates, and settlement totals.
- Use `FLOAT` or `DOUBLE` for approximate values such as sensor readings that require a wide exponent range.
- Converting DECIMAL to DOUBLE during storage, comparison, or calculation can introduce rounding differences.
