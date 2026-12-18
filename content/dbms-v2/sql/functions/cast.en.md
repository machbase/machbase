---
type: dbms-v2
title: CAST
weight: 220
toc: true
hiddenNav: true
funcgroup: Conversion
description: Convert a device number received as text to an integer for numeric comparisons.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT CAST('007' AS INTEGER);
```

**Result type for this input**  `INTEGER`

**Expected result**  `7`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}} Available since Machbase 8.7.0

`CAST` explicitly converts a value, column, or expression to the specified data type. It is available
in `SELECT`, predicates, `CASE`, `UNION ALL`, VIEW definitions, and prepared statements.

### CAST syntax {#cast-syntax}

```sql
CAST(expression AS data_type)
CAST(expression AS data_type(length))
CAST(expression AS DECIMAL(precision[, scale]))
CAST(array_expression AS numeric_type[cardinality])
CAST(array_expression AS DECIMAL(precision[, scale])[cardinality])
```

- `expression` is the value, column, or SQL expression to convert.
- `array_expression` is a numeric `ARRAY` or SQL `NULL`.
- `data_type` is a target type or alias listed below.
- Type names are case-insensitive.
- `length`, `precision`, and `scale` are allowed only for target types that support them.
- The actual ARRAY length must fit the target declaration limit and is preserved by the conversion.

### Supported types and aliases {#supported-types-and-aliases}

| Category | Target Type | Accepted Names |
|------|-----------|---------------------|
| Signed integer | 16-bit | `INT16`, `SHORT` |
|  | 32-bit | `INT32`, `INT`, `INTEGER` |
|  | 64-bit | `INT64`, `LONG` |
| Unsigned integer | 16-bit | `UINT16`, `USHORT` |
|  | 32-bit | `UINT32`, `UINTEGER` |
|  | 64-bit | `UINT64`, `ULONG` |
| Floating-point | Single/double precision | `FLOAT`, `DOUBLE` |
| Fixed-point | DECIMAL | `DECIMAL`, `NUMERIC`, `DEC`, `FIXED`, `NUMBER` |
| Character | Variable length and alias | `CHAR` (alias for VARCHAR), `VARCHAR` |
| Character LOB | Text | `TEXT`, `CLOB` |
| Date/time | Nanosecond precision | `DATETIME` |
| Network address | IP address | `IPV4`, `IPV6` |
| Binary | Binary/binary LOB | `BINARY`, `BLOB` |
| Document | JSON | `JSON` |

Names in the same row represent the same type. For example, `INTEGER`, `INT`, and `INT32` all
represent signed 32-bit integers. Result column metadata may display the canonical
type name.

### Length and precision {#length-and-precision}

#### CHAR, VARCHAR, BINARY {#char-varchar-binary}

| Type | Default Length | Allowed Length | Overflow Handling |
|------|-------------------:|-----------|----------------|
| `CHAR(n)` | 1 byte | 1–32,767 bytes | Keep complete UTF-8 characters up to the byte limit. |
| `VARCHAR(n)` | 32,767 bytes | 1–32,767 bytes | Keep complete UTF-8 characters up to the byte limit. |
| `BINARY(n)` | 1 byte | 1–67,108,864 bytes | Keep the first `n` bytes. |

Length is measured in bytes, not characters. A valid UTF-8 string is preserved only up to the
complete characters that fit within the stated bytes. When not even one character fits, the result is
a genuinely empty result rather than NULL.
When the character input is itself invalid UTF-8, the existing byte-wise truncation is kept, so do
not use this behavior as a means of validating or repairing a malformed string. BLOB and BINARY input
follows the strict UTF-8 checking rules below.

`CHAR` is an alias for VARCHAR. It leaves unused space unpadded and the result metadata reports VARCHAR. If constant folding determines the result in advance, the reported length can shrink to the actual length of the constant result.

```sql
SELECT CAST('가나다' AS VARCHAR(4));
-- 가 occupies 3 bytes in UTF-8
SELECT LENGTH(CAST('😀A' AS VARCHAR(3)));
-- 0: a genuinely empty result, with not even one character fitting
SELECT CAST('😀A' AS VARCHAR(4));
-- 😀: UTF-8 4 bytes
```

```sql
SELECT '[' || CAST('abc' AS CHAR) || ']' AS char_default;
-- [a]

SELECT '[' || CAST('abc' AS CHAR(5)) || ']' AS char_value;
-- [abc] (no spaces added)

SELECT CAST('abcdef' AS VARCHAR(3)) AS varchar_value;
-- abc

SELECT CAST('414243' AS BINARY(2)) AS binary_value;
-- 4142
```

`TEXT`, `CLOB`, `BLOB`, and `JSON` do not accept a `length`. CAST results of these types currently
support up to 32,767 bytes. If exceeding the permitted limit would damage the result's meaning,
conversion returns an error rather than truncating it automatically.

#### DECIMAL {#decimal}

| Syntax | Interpretation |
|------|------|
| `DECIMAL` | `DECIMAL(10,0)` |
| `DECIMAL(p)` | `DECIMAL(p,0)` |
| `DECIMAL(p,s)` | precision `p`, scale `s` |

- The valid precision range for `p` is `1~65`.
- The valid scale range for `s` is `0~30`. The scale cannot exceed the precision.
- If the input has more fractional digits than the scale allows, round to the nearest value, with ties away from zero.
- Precision and scale are allowed only for DECIMAL-family types.

```sql
SELECT CAST('12.34' AS DECIMAL(5,2));
-- 12.34

SELECT CAST(123.456 AS NUMERIC(6,2));
-- 123.46
```

### NULL and empty strings {#null-and-empty-strings}

- `NULL` input returns NULL of the target type.
- Machbase treats the empty string literal `''` as SQL `NULL`.
- `''''` is a string containing one single quote, not an empty string.
- A zero-length input or result is distinct from SQL NULL. Truncating at a UTF-8 character boundary can produce an empty value, which stays empty. See [SQLCLI and ODBC](/dbms-v2/connect/cli-odbc/#bind-empty-values-and-null-separately) for binding empty values and checking storage restrictions.

```sql
SELECT CAST(NULL AS INTEGER) AS null_integer;
SELECT CAST('' AS VARCHAR(10)) AS empty_value;
SELECT CAST('''' AS VARCHAR(10)) AS quote_value;
```

### Numeric conversion {#numeric-conversion}

Numeric types can be converted to one another, and numeric strings can be converted to numeric types.

```sql
SELECT CAST('123' AS INTEGER);
SELECT CAST('1.25' AS DOUBLE);
SELECT CAST(12.9 AS SHORT);       -- 12
SELECT CAST(-12.9 AS INTEGER);    -- -12
SELECT CAST('9223372036854775806e0' AS LONG);
```

- Converting a floating-point value to an integer drops the fractional part toward zero without rounding.
- Exponent notation in an integer string is parsed with integer precision.
- Values outside the target type’s range raise an error.
- An unsigned integer conversion cannot produce a negative result. An input that truncates to zero can be converted to 0.
- `NaN`, positive infinity, and negative infinity cannot be converted to integers.

CAST produces the integer ranges below. Values reserved for NULL in each type are excluded
from valid result ranges.

| Target Type | CAST Result Range |
|-----------|----------------|
| `INT16`, `SHORT` | -32,767~32,767 |
| `UINT16`, `USHORT` | 0~65,534 |
| `INT32`, `INT`, `INTEGER` | -2,147,483,647~2,147,483,647 |
| `UINT32`, `UINTEGER` | 0~4,294,967,294 |
| `INT64`, `LONG` | -9,223,372,036,854,775,807~9,223,372,036,854,775,807 |
| `UINT64`, `ULONG` | 0~18,446,744,073,709,551,614 |

### Converting an entire numeric ARRAY {#converting-an-entire-numeric-array}

A numeric `ARRAY` whose actual length is within the target declaration limit retains that length while converting its elements. Target types include
`INT16`, `UINT16`, `INT32`, `UINT32`, `INT64`, `UINT64`, `FLOAT`, `DOUBLE`, and `DECIMAL`, plus
the numeric aliases in the supported type table.

```sql
SELECT CAST([1.9, NULL, -3.9] AS INT32[3]);
SELECT CAST([1.235, NULL, -2.345] AS DECIMAL(6,2)[3]);
```

- A whole-array NULL remains a whole-array NULL after conversion.
- Each element NULL remains NULL at the same position.
- Each non-NULL element follows the corresponding scalar numeric CAST rules for truncation,
  rounding, and range checking.
- If any element cannot be converted, the CAST and its containing statement fail. No partially
  converted elements or rows remain as results.
- `DECIMAL[N]` means `DECIMAL(10,0)[N]`. `DECIMAL(p)[N]` means `DECIMAL(p,0)[N]`.

In a prepared statement, the CAST target also determines the parameter's element type, cardinality,
and DECIMAL precision/scale. The same statement can be rebound with dense ARRAYs, sparse ARRAYs,
and whole-array NULLs.

```sql
SELECT CAST(? AS INT32[3]);
SELECT CAST(? AS DECIMAL(12,4)[3]);
```

A scalar cannot be expanded to an ARRAY, and an ARRAY cannot be reduced to a scalar. Different
cardinalities are not padded or truncated. String, date, IP, BINARY, and JSON ARRAYs are not
supported as targets.

### String and LOB conversion {#string-and-lob-conversion}

Numbers, date/time values, IP addresses, binary values, and JSON can be converted to character types.

- Integers and DECIMAL values are returned in decimal notation.
- `FLOAT` uses up to 9 significant digits. `DOUBLE` uses up to 17.
- `DATETIME` is formatted using the session date format and time zone.
- `IPV4` and `IPV6` use normalized address strings.
- CASTing `BINARY` and `BLOB` to a character type interprets the original bytes as UTF-8.
  Invalid UTF-8 and U+0000 are errors and are not turned into a HEX string.
  For non-UTF-8 sources, state the charset in [BLOB_TO_TEXT](/dbms-v2/sql/functions/blob-to-text/).
- JSON preserves its original JSON representation.

```sql
SELECT CAST(123456 AS VARCHAR(8));
-- 123456

SELECT CAST(CAST('2001:db8::1' AS IPV6) AS VARCHAR(64));

SELECT CAST(CAST('414243' AS BLOB) AS VARCHAR(8));
-- ABC

SELECT TO_HEX(CAST('414243' AS BLOB));
-- 414243: when you need the HEX representation of a small binary
```

To convert a string to `BINARY` or `BLOB`, supply an even number of hexadecimal digits, optionally prefixed with `0x` or `0X`.

```sql
SELECT CAST('414243' AS BINARY(3));
SELECT CAST('0x00ff10' AS BLOB);
SELECT CAST(X'414243' AS VARCHAR(6));
```

`BINARY(n)` keeps the first `n` bytes. A nonhexadecimal character or an odd number of hexadecimal digits causes an error. Use [TEXT_TO_BLOB](/dbms-v2/sql/functions/text-to-blob/) to encode ordinary text.

```sql
SELECT CAST(CAST('4142' AS BLOB) AS VARCHAR(8));
-- AB: the HEX input 41 42 decoded as UTF-8
SELECT CAST(TEXT_TO_BLOB('4142','UTF-8') AS VARCHAR(8));
-- 4142: the characters 4, 1, 4, 2 encoded to bytes and then decoded
```

A VARCHAR conversion of BLOB or BINARY checks the UTF-8 and NUL validity of the whole input and then
truncates at a character boundary. Even when the output length is short, invalid bytes later in the
input are not permitted.
A CAST of TEXT, CLOB, or JSON is an error when it exceeds the 32,767-byte output limit. For a JSON
target, the decoded content must be valid JSON. A client displaying BINARY as HEX and the UTF-8
conversion of a SQL CAST are separate things.

### DATETIME conversion {#datetime-conversion}

Strings and numbers can be converted to `DATETIME`.

- Strings are parsed using the session's default date format and time zone.
- Numbers are interpreted as nanoseconds since the Unix epoch.
- Numeric `-1` is reserved for DATETIME NULL and cannot be converted.
- Converting `DATETIME` to a number returns nanoseconds since the Unix epoch.

```sql
SELECT CAST('2026-08-15 12:34:56' AS DATETIME);
SELECT CAST(1000000000 AS DATETIME);
SELECT CAST(CAST(1000000000 AS DATETIME) AS VARCHAR(40));
```

The same epoch value can display as different dates and times when session time zones
differ.

### IPV4 and IPV6 conversion {#ipv4-and-ipv6-conversion}

Strings can be converted to `IPV4` or `IPV6`. The entire address must be valid.

```sql
SELECT CAST('127.0.0.1' AS IPV4);
SELECT CAST('2001:db8::1' AS IPV6);
```

Invalid addresses and address formats incompatible with the target type cause errors.

### JSON conversion {#json-conversion}

When converting a string to `JSON`, the entire input must be valid JSON. JSON strings, numbers,
`true`, `false`, and `null` are accepted, as well as objects and arrays.

```sql
SELECT CAST('{"ok":true}' AS JSON);
SELECT CAST('[1,2,3]' AS JSON);
SELECT CAST('"abc"' AS JSON);
SELECT CAST(CAST('"abc"' AS JSON) AS VARCHAR(16));
-- "abc"
```

Partially valid JSON or trailing non-JSON characters prevent conversion.

### Expressions and result metadata {#expressions-and-result-metadata}

CAST is an ordinary SQL expression and can be used in WHERE predicates, `CASE`, `UNION ALL`, and
VIEW definitions.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT CASE
         WHEN reading >= 0 THEN CAST(reading AS VARCHAR(32))
         ELSE 'invalid'
       END AS reading_text
  FROM V2F_SENSOR_LOG;

CREATE VIEW V2F_SENSOR_CAST_VIEW AS
SELECT CAST(sensor_id AS VARCHAR(100)) AS sensor_id_text,
       CAST(value AS DECIMAL(12,3)) AS value_decimal
  FROM V2F_SENSOR_LOG;

SELECT * FROM V2F_SENSOR_CAST_VIEW;

```

After checking the query result, drop **only the view you created above**. Skip the following command if the view was not created successfully.

```sql
DROP VIEW V2F_SENSOR_CAST_VIEW;
```

CAST syntax is the same in prepared statements. Supply values through `?` or SDK named markers. Declare the target type and precision/scale in SQL.

```sql
SELECT CAST(? AS DECIMAL(12,2)) AS amount;
```

CAST result type, byte length, and DECIMAL precision/scale are reflected in result metadata and
VIEW column information. Result nullability follows input expression nullability.

To combine ARRAY results in `CASE` or `UNION ALL`, element type, cardinality, and DECIMAL
precision/scale must all match. If they differ, explicitly CAST each result to the same ARRAY
type before combining.

Each SDK exposes CAST results through existing result metadata APIs. No CAST-specific SDK API
is provided.

| SDK | CAST Result Metadata API |
|-----|------------------------|
| Machbase SQLCLI | `SQLDescribeCol()`, `SQLColAttribute()` |
| ODBC | `SQLDescribeCol()`, `SQLColAttribute()` |
| JDBC | `ResultSetMetaData` |
| Python | `cursor.description` |
| Node.js | `ColumnMeta` |
| .NET | `GetSchemaTable()` |
| Go (native) | native column metadata |
| Go (`database/sql`) | `ColumnTypeNullable()` and `ColumnType` APIs |

### Error conditions {#error-conditions}

| Cause | Example |
|------|-----|
| Unsupported target type | `CAST('1' AS UNKNOWN_TYPE)` |
| Invalid length or precision/scale | `CAST('1' AS INTEGER(2))`, `CAST('1' AS DECIMAL(2,3))` |
| Numeric overflow or NULL reserved value | `CAST('65535' AS USHORT)` |
| Negative value converted to unsigned integer | `CAST('-1' AS UINTEGER)` |
| Nonnumeric string | `CAST('12x' AS INTEGER)` |
| Conversion between scalar and ARRAY | `CAST(1 AS INT32[1])`, `CAST([1] AS INT32)` |
| ARRAY declaration limit exceeded | `CAST([1, 2] AS INT32[1])` |
| Unsupported ARRAY target type | `CAST([1] AS VARCHAR[1])` |
| Invalid IP address | `CAST('999.1.1.1' AS IPV4)` |
| A binary string with an odd number of digits or nonhexadecimal characters | `CAST('123' AS BINARY(4))`, `CAST('GG' AS BLOB)` |
| Invalid UTF-8 or NUL in a binary-to-text CAST | `CAST(CAST('FF' AS BLOB) AS TEXT)`, `CAST(CAST('00' AS BLOB) AS VARCHAR(8))` |
| Invalid JSON | `CAST('{bad}' AS JSON)` |
| LOB or JSON result exceeding the allowed size | `TEXT`, `CLOB`, `BLOB`, or `JSON` results exceeding 32,767 bytes |

### Compatibility {#compatibility}

{{< dbms_version_status "changed" "v9.0.0" >}} In DBMS 9.0, casting BLOB or BINARY to a character type decodes the bytes as UTF-8. Earlier versions displayed the hexadecimal representation.
If existing SQL depends on the earlier hexadecimal output, call [TO_HEX](/dbms-v2/sql/functions/to-hex/) explicitly for small values or retrieve the binary data and display it in hexadecimal on the client. Specify the character set for non-UTF-8 data. Length limits now preserve complete UTF-8 character boundaries. A limit smaller than the first character can yield an empty result. Hexadecimal input for a character-to-binary CAST, the CHAR alias, epoch nanoseconds, and the existing CAST limits for LOBs remain unchanged.

Machbase has supported CAST and whole-array casts for numeric ARRAY values since 8.7.0 in both Standard and Cluster Editions. All nodes in a cluster must run the same version with CAST support. A cluster that includes older nodes without CAST support cannot run these conversions.

### Related documentation {#related-documentation}

- [SQL Syntax Dictionary](/dbms-v2/sql/syntax/)
- [Data Type Dictionary](/dbms-v2/sql/types/)
- [Numeric ARRAY Types](/dbms-v2/sql/types/array/)
- [DECIMAL and NUMERIC Fixed-point Types](/dbms-v2/sql/types/decimal-numeric-fixed-point/)
