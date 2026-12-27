---
type: dbms
title: ARRAY values and element access
weight: 30
toc: true
description: Store several channels in one row and read them starting at A[0]. Distinguish empty arrays, NULL arrays, and missing elements.
aliases:
  - /dbms/reference/sql/types/array/
  - /dbms-9.0/reference/sql/types/array/
---

{{< dbms_since "v8.7.0" >}} Machbase has supported fixed-length numeric arrays since 8.7.0.

{{< dbms_since "v9.0.0" >}} Machbase now supports variable-length arrays and higher limits on declared array length.

The 8.7 series accepts fixed cardinalities from 1 through 1,024. In the 9.0 series, the declaration
limit is 65,536 and each value may have 0 through the declared number of elements.

If an accelerometer sends X, Y, and Z together, declare a column such as `A DOUBLE[3]`. Select `A` to get the entire array for a row, or `A[0]`, `A[1]`, and `A[2]` to read the three axes in separate columns. Positions start at 0.

| Purpose | How to use arrays |
|---|---|
| Check all three axes for missing values | [Query results for four types of input](#checking-an-array-s-length-and-nulls) |
| Count the elements received together | [ARRAY_LENGTH](#array_length) |
| Receive values for selected positions only | [INSERT by position](/dbms/sql/syntax/dml-syntax/#array-element-target) |
| Extract part of an array | [ARRAY_SLICE](#array-functions) |
| Add an array column to an existing table | [Support by edition and column role](#add-column-support) |
| Save an entire array to a file | [Array formats in COPY and READ](#copy-array) |

The 3 in `DOUBLE[3]` is the maximum length. In 9.0, sending two values stores an array of length 2. To make sure all three axes arrived, check both the length and whether any position contains NULL.

For sparse input and selected-column Append APIs, see
[Sparse ARRAY and Selected-column Append APIs](/dbms/connect/data-input-load-export/array-append/).

## Supported types and declaration limits {#supported-types-and-declaration-limits}

In `TYPE[N]`, N is the declared upper bound (cardinality). Each row can store 0 to N elements. The actual length includes NULL elements. A missing array (whole NULL) is distinct from a missing value at a particular position (element NULL).

| Element Type | DDL Example | Description |
|---|---|---|
| `INT16` | `INT16[4]` | Signed 16-bit integer |
| `UINT16` | `UINT16[4]` | Unsigned 16-bit integer |
| `INT32` | `INT32[4]` | Signed 32-bit integer |
| `UINT32` | `UINT32[4]` | Unsigned 32-bit integer |
| `INT64` | `INT64[4]` | Signed 64-bit integer |
| `UINT64` | `UINT64[4]` | Unsigned 64-bit integer |
| `FLOAT` | `FLOAT[4]` | Single-precision floating-point |
| `DOUBLE` | `DOUBLE[4]` | Double-precision floating-point |
| `DECIMAL(p,s)` | `DECIMAL(12,4)[4]` | Fixed-point number |

- The cardinality range is `1..65536`.
- The precision range for `DECIMAL` is `1..65`.
- The scale range for `DECIMAL` is `0..30`. The scale cannot exceed the precision.

In Standard Edition, the same rules for declared and actual length apply to regular columns in LOG, TAG DATA, TAG METADATA, VOLATILE, LOOKUP, and TRANSACTION tables. The conditions below determine when you can add or drop array columns in each table type.

The following aliases map to their canonical element types.

| Alias | Canonical Type |
|---|---|
| `SHORT` | `INT16` |
| `USHORT` | `UINT16` |
| `INT`, `INTEGER` | `INT32` |
| `UINTEGER` | `UINT32` |
| `LONG` | `INT64` |
| `ULONG` | `UINT64` |
| `NUMERIC`, `DEC`, `FIXED`, `NUMBER` | `DECIMAL` |

## Creating tables and adding columns {#creating-tables-and-adding-columns}

This example stores up to four channel readings, three cumulative values, and two fixed-point values. The `SENSOR_ARRAY` table here uses different inputs from [the coordinates and acceleration example in the data type overview](/dbms/sql/types/#array-types). Start in a practice database with no existing table of the same name.

```sql
CREATE LOG TABLE SENSOR_ARRAY
(
    ID       INTEGER,
    CHANNELS DOUBLE[4],
    COUNTERS UINT64[3],
    AMOUNTS  DECIMAL(12,4)[2]
);
```

This separate exercise adds two columns and then drops them. An array default in `ADD COLUMN` supplies a value for existing rows. Specifying `DEFAULT` in an array declaration in `CREATE TABLE` returns `ERR-02010`.

Dropping a column also deletes the values stored in it. The [input example](#inserting-array-values) below uses the four columns from the first `CREATE` statement.

```sql
ALTER TABLE SENSOR_ARRAY
    ADD COLUMN (STATUS_VALUES INT32[3]);

ALTER TABLE SENSOR_ARRAY
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_ARRAY
    DROP COLUMN (STATUS_VALUES);

ALTER TABLE SENSOR_ARRAY
    DROP COLUMN (LIMITS);
```

Omitting scale, as in `DECIMAL(12)[2]`, means `DECIMAL(12,0)[2]`.

For TAG metadata, use `METADATA ADD COLUMN` and `METADATA DROP COLUMN`. Run the following example only if you have already created `SENSOR_TAG` separately.

```sql
ALTER TABLE SENSOR_TAG METADATA
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_TAG METADATA
    DROP COLUMN (LIMITS);
```

`ARRAY` is supported in ordinary data columns in the following locations.

- LOG tables
- Ordinary TAG DATA columns
- Ordinary TAG METADATA columns
- VOLATILE tables
- LOOKUP tables
- Standard Edition TRANSACTION tables

Adding `ARRAY` does not expand a table's existing DML scope. LOG `UPDATE` remains unsupported,
and TAG UPDATE is limited to the existing allowed DATA or
METADATA paths.

### ADD COLUMN support {#add-column-support}

| Edition | Table or column area | ARRAY ADD/DROP |
|---|---|:---:|
| Standard | LOG | O |
| Standard | VOLATILE | O |
| Standard | LOOKUP | O |
| Standard | TRANSACTION | O |
| Standard | TAG METADATA | O |
| Standard | Ordinary TAG DATA columns | X |
| Cluster | LOG | O |
| Cluster | Other tables or TAG METADATA | X |

You can declare a regular ARRAY column in TAG DATA with `CREATE TABLE`. You cannot add it later with ALTER.

<a id="default-and-existing-rows-ref"></a>

### DEFAULT and existing rows {#default-and-existing-rows}

- Without DEFAULT, the new ARRAY column is whole-array NULL for rows existing before ALTER.
- LOG, LOOKUP, TRANSACTION, and TAG METADATA apply an explicit ARRAY DEFAULT to
  existing rows.
- Like scalar `ADD COLUMN`, VOLATILE does not rewrite existing rows with DEFAULT, so the
  new ARRAY column is whole-array NULL.
- Cluster LOG applies an explicit ARRAY DEFAULT to existing rows.
- The array specified as DEFAULT can contain up to the declared maximum number of elements.

If a new tag is registered automatically by TAG DATA INSERT or Append after ALTER, the new
metadata row does not receive the ADD COLUMN DEFAULT. Added ARRAY metadata columns are
whole-array NULL. This DEFAULT applies only to metadata rows that existed before ALTER.

`ARRAY` cannot be used for the following roles.

- PRIMARY KEY, UNIQUE, or ordinary index keys
- `AUTO_INCREMENT`, `SEQUENCE`
- TAG NAME, BASETIME, BASE DISTANCE, or SUMMARIZED columns

TAG METADATA ARRAY columns do not receive automatic indexes, and explicit indexes are
not supported.

### Invalid declarations and version differences {#invalid-declarations-and-version-differences}

{{< dbms_version_status "changed" "v9.0.0" >}}

`INT32[1025]` exceeds the 1,024-element limit in 8.7 but **is valid in 9.0**. Before exchanging physical data with an earlier version, review [ARRAY and META compatibility](/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta).

| Invalid declaration | Reason | Example fix |
|---|---|---|
| `INT32[]`, `INT32[0]` | The upper bound is missing or zero | Declare `INT32[4]` and use `[]` to insert an empty array |
| `INT32[65537]` | Exceeds the 9.0 limit of 65,536 | Store fewer elements per row or split them across rows |
| `VARCHAR[4]` | Only numeric types are supported | Store strings in separate columns |
| `INT32[2][3]` | Only one dimension is supported | If needed, store all six elements in a single array in a defined order |
| `DECIMAL[4](12,4)` | The length and precision are in the wrong order | `DECIMAL(12,4)[4]` |

## Inserting ARRAY values {#inserting-array-values}

Both `ARRAY[...]` and shorthand `[...]` are supported.

```sql
INSERT INTO SENSOR_ARRAY VALUES
    (1,
     ARRAY[1.5, NULL, 3.5, 4.5],
     [1, NULL, 3],
     [12.3400, NULL]);

INSERT INTO SENSOR_ARRAY VALUES
    (2,
     [10.0, 20.0, 30.0, 40.0],
     [4, 5, 6],
     [1.2500, 2.5000]);

INSERT INTO SENSOR_ARRAY VALUES (3, NULL, NULL, NULL);
```

An array constructor must stay within the declared limit. Machbase preserves the actual length. Inserting `[]` or `ARRAY[]` into a typed column stores an array of length 0.

Each element follows the target numeric type's conversion, sign, range, and `DECIMAL`
precision/scale rules. If any element cannot be converted, the entire statement fails. No partial `ARRAY` is stored.

### Checking an array's length and NULLs {#checking-an-array-s-length-and-nulls}

Insert the following four rows, then read the elements and the length together. The [basic exercise script](/assets/dbms-9.0/array-read/array.sql) drops the table at the end. If you run the example below manually, skip the script that creates the same table.

```sql
CREATE LOG TABLE M89_ARRAY_LAB(ID INTEGER, A DOUBLE[65536]);
INSERT INTO M89_ARRAY_LAB VALUES(1,[10.0,NULL,30.0]);
INSERT INTO M89_ARRAY_LAB VALUES(2,[]);
INSERT INTO M89_ARRAY_LAB VALUES(3,NULL);
INSERT INTO M89_ARRAY_LAB VALUES(4,[NULL]);
EXEC TABLE_FLUSH(M89_ARRAY_LAB);
```

```sql
SELECT ID, A[0], A[1], A[2], ARRAY_LENGTH(A) AS N,
       ARRAY_VALID_MASK(A) AS MASK
FROM M89_ARRAY_LAB ORDER BY ID;
```

| ID | Stored array | A[0] | A[1] | A[2] | N | MASK |
|---:|---|---:|---:|---:|---:|---|
| 1 | `[10.0,NULL,30.0]` | 10 | NULL | 30 | 3 | `05` |
| 2 | `[]` | NULL | NULL | NULL | 0 | A 0-byte BINARY |
| 3 | `NULL` | NULL | NULL | NULL | NULL | NULL |
| 4 | `[NULL]` | NULL | NULL | NULL | 1 | `00` |

The three element columns alone cannot distinguish rows 2, 3, and 4. The length `N` shows that row 2 has an empty array, row 3 has no array, and row 4 has one element whose value is NULL. Only row 3 satisfies `A IS NULL`. The mask `05` in row 1 marks positions 0 and 2 as valid.

The next queries inspect just the length and mask, then compare a type conversion, a sparse array, and an array slice. Use `ARRAY_AT` to retrieve an element from a function result.

```sql
SELECT ID,ARRAY_LENGTH(A) AS N,ARRAY_VALID_MASK(A) AS MASK FROM M89_ARRAY_LAB ORDER BY ID;
SELECT ARRAY_LENGTH(CAST([1,2] AS DOUBLE[4])) AS CAST_LENGTH;
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536],65535 => -3),65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ARRAY_LENGTH_65K;
SELECT ARRAY_LENGTH(ARRAY_SLICE(A,0,2,2)) AS SLICE_LENGTH,
       ARRAY_AT(ARRAY_SLICE(A,0,2,2),1) AS SECOND_VALUE
FROM M89_ARRAY_LAB WHERE ID=1;
```

The CAST result has length 2. The sparse array stores -3 at the last position, 65535, and has length 65,536. The slice with a step of two has length 2 and its second value is 30. After checking all four rows, drop only the `M89_ARRAY_LAB` table used in this exercise.

```sql
DROP TABLE M89_ARRAY_LAB;
```

### Numeric ranges {#numeric-ranges}

Integer types cannot store internal NULL sentinel values as actual data.

| Type | Storable Range |
|---|---|
| `INT16` | `-32767..32767` |
| `UINT16` | `0..65534` |
| `INT32` | `-2147483647..2147483647` |
| `UINT32` | `0..4294967294` |
| `INT64` | `-9223372036854775807..9223372036854775807` |
| `UINT64` | `0..18446744073709551614` |

The reserved maximum finite NULL sentinels of `FLOAT` and `DOUBLE` also cannot be actual elements.
Infinity handling for larger inputs follows the corresponding scalar type.

### ARRAY type inference without a target column {#array-type-inference-without-a-target-column}

Without a target column, as in `SELECT [1,2,3]`, a common type is inferred from all elements.

- If all non-NULL elements have one type, preserve that type.
- Promote signed/unsigned integers to the smallest integer type that holds all values.
- Mixing signed integers and `UINT64` yields `DECIMAL(20,0)`.
- For a mix of `DECIMAL` values, the result accommodates the required integer digits and scale.
- If all elements are `FLOAT`, the result stays `FLOAT`. Mixing `FLOAT` with another numeric type promotes the result to `DOUBLE`.
- Type inference fails for an empty array, an array containing only NULLs, a nonnumeric element, or a nested array.

When a target column is known, as in INSERT, UPDATE, or a prepared statement parameter, Machbase validates each element against the column’s element type, cardinality, and `DECIMAL` metadata.

<a id="null-arrays-and-null-elements-ref"></a>

### NULL arrays and NULL elements {#null-arrays-and-null-elements}

A NULL `ARRAY` and an ARRAY containing NULL elements are distinct values.

```sql
-- The entire ARRAY is NULL.
INSERT INTO SENSOR_ARRAY (ID, CHANNELS) VALUES (10, NULL);

-- The ARRAY exists and all four elements are NULL.
INSERT INTO SENSOR_ARRAY (ID, CHANNELS)
VALUES (11, [NULL, NULL, NULL, NULL]);
```

`NOT NULL` constrains only the entire `ARRAY` value. An ARRAY whose elements are all NULL
can therefore be inserted into a NOT NULL column.

### Preserving the INT32 minimum {#array-min}

`-2147483648` is reserved for NULL in `INT32`. An array literal promotes to INT64 to preserve the number.
Actual NULL elements are allowed. Inserting or casting this number as a non-NULL INT32 element fails. Use an INT64 array.

## Querying elements {#querying-elements}

Element positions start at 0. For an array of length 4, valid positions are `0..3`. In row 1 of `SENSOR_ARRAY` above, `FIRST_CHANNEL` is 1.5 and `LAST_CHANNEL` is 4.5. There is no fifth value at `CHANNELS[4]`.

```sql
SELECT CHANNELS,
       CHANNELS[0] AS FIRST_CHANNEL,
       CHANNELS[3] AS LAST_CHANNEL,
       CHANNELS[4] AS OUT_OF_RANGE
  FROM SENSOR_ARRAY;
```

The following cases return SQL `NULL` rather than an error.

- Negative index or index at least equal to the actual length
- SQL NULL index expression
- The entire `ARRAY` is NULL
- NULL element at the position

{{< callout type="warning" >}}
The `[position]` suffix can follow only a simple, unquoted column name. `A[0]` works. Both `T.A[0]` and `"A"[0]` return `ERR-02010`. If column names overlap in a join, give the array a unique alias in a subquery and use that alias in the outer query.
{{< /callout >}}

## ARRAY_LENGTH {#array_length}

`ARRAY_LENGTH()` returns the actual element count as a LONG unless the entire array is NULL.

```sql
SELECT ID, ARRAY_LENGTH(CHANNELS)
  FROM SENSOR_ARRAY;
```

An empty array returns 0. An array whose elements are all NULL also returns its actual length, and a
whole-array NULL returns NULL.
`ARRAY_LENGTH(NULL)` without type information is an error because the argument type cannot be
determined.

## Elements, slices, and the validity mask {#array-functions}

{{< dbms_since "v9.0.0" >}}

| Function | Result and bounds |
|---|---|
| `ARRAY_AT(a,i)` | A 0-based element position. A negative position, or one at or beyond the actual length, is an error. `a[i]` returns SQL NULL out of range. |
| `ARRAY_SLICE(a,start,count[,stride])` | Returns count elements of the same element type. start and count are 0 or greater, stride is 1 or greater, and the default stride is 1. |
| `ARRAY_VALID_MASK(a)` | A BINARY corresponding to the elements from the low bit up. A valid element is 1, while NULLs and the leftover bits of the last byte are 0. |

If a SLICE's last position is at or beyond the actual length, it is an error. When count is 0, an
empty array is returned even if start equals the actual length.
A NULL array returns NULL, while argument errors unrelated to the length are still checked.
An empty array's mask is 0 bytes, and a NULL array's mask is SQL NULL.

For `[1,NULL,-3]`, `A[3]` returns NULL. In contrast, `ARRAY_AT(A,3)` returns `ERR-02229` for an out-of-range position. To continue reading rows when a position is absent, append the position to the column name, as in `A[3]`.

```sql
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536], 65535 => -3), 65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ELEMENT_COUNT;
```

The results are LAST_VALUE = -3 and ELEMENT_COUNT = 65536.

## CAST for an entire ARRAY {#cast-for-an-entire-array}

Convert every element of a numeric `ARRAY` to another numeric type using
`CAST(array_expression AS TYPE[N])`.

```sql
SELECT CAST(CHANNELS AS INT32[4])
  FROM SENSOR_ARRAY;

SELECT CAST(AMOUNTS AS DECIMAL(10,2)[2])
  FROM SENSOR_ARRAY;
```

- The input must be a numeric `ARRAY` or SQL `NULL`.
- The target can use any of the numeric element types and aliases listed on this page.
- If the actual length fits within the declared target limit, the conversion preserves it. Exceeding the limit raises an error.
- Both whole-array NULL and individual NULL elements survive conversion.
- Non-NULL elements follow the numeric conversion rules of the corresponding scalar CAST.
- `DECIMAL[N]` means `DECIMAL(10,0)[N]`. `DECIMAL(p)[N]` means `DECIMAL(p,0)[N]`.
- If any element violates range or conversion rules, CAST and the containing statement fail.

In prepared statements, the CAST target determines parameter and result element types,
cardinality, and DECIMAL precision/scale. Rebind the same statement with ARRAY values,
whole-array NULL, or sparse ARRAYs specifying selected positions.

```sql
SELECT CAST(? AS INT32[3]);
SELECT CAST(? AS DECIMAL(12,4)[3]);
```

To combine ARRAY results in `CASE` and `UNION ALL`, element type, cardinality, and DECIMAL
precision/scale must all match. Otherwise, explicitly CAST to the same ARRAY type
before combining.

When converting one numeric array to another, the following conversions are unsupported.

- Scalar expansion to ARRAY
- ARRAY reduction to scalar
- Padding or truncating the array to fit the declared upper bound
- String, date, IP, BINARY, or JSON ARRAY targets

For full syntax, numeric conversion, and error rules, see
[CAST](/dbms/sql/functions/functions-full/#cast).

## Comparisons and expressions {#comparisons-and-expressions}

Use `=`, `<>`, `IS NULL`, and `IS NOT NULL` on an entire `ARRAY`. When comparing two `ARRAY` values for equality, NULL elements at the same position match. If an array itself is NULL, the usual SQL NULL rules apply.

```sql
SELECT ID
  FROM SENSOR_ARRAY
 WHERE CHANNELS = [1.5, NULL, 3.5, 4.5]
    OR CHANNELS[1] IS NULL;
```

You can use element expressions in the usual calculations and comparisons for their numeric types. The condition `OR CHANNELS[1] IS NULL` above also includes rows with no second value. You cannot use an entire array in the following places.

- `DISTINCT`
- `GROUP BY`
- `ORDER BY`
- DISTINCT arguments to aggregate functions

## VIEW, INSERT SELECT, CASE, and upsert {#view-insert-select-case-and-upsert}

VIEW and `INSERT ... SELECT` preserve element type, cardinality, and `DECIMAL` precision/scale.
When inserting into a different numeric `ARRAY` type, each element converts to the target type. If any conversion fails, the entire statement fails.

The target column’s element type and length limit also apply to `CASE` results in INSERT and UPDATE. The following example uses a separate LOOKUP table with `ID` and `AMOUNTS DECIMAL(12,4)[2]`.

```sql
UPDATE SENSOR_LOOKUP
   SET AMOUNTS = CASE WHEN ID = 1
                     THEN [12345678.1234, NULL]
                     ELSE AMOUNTS
                 END
 WHERE ID = 1;
```

For LOOKUP/VOLATILE duplicate-key upserts, direct `ARRAY` values, constant `CASE` expressions,
and prepared whole-array binds use the same conversion rules. Whether an upsert right-hand
expression can reference existing row columns follows the table's existing policy.

## Metadata and display format {#metadata-and-display-format}

`DESC` and SQL exports show the canonical type name and declared upper bound.

```sql
DESC SENSOR_ARRAY;
```

System catalogs preserve `ARRAY` type code, cardinality, precision, and scale as separate fields.
`SQLColumns()` in SQLCLI or ODBC returns the following.

- `DATA_TYPE`: `SQL_MACHBASE_ARRAY`
- `TYPE_NAME` gives the canonical declaration, such as `INT32[3]` or `DECIMAL(12,4)[2]`.
- `COLUMN_SIZE`: cardinality
- `DECIMAL_DIGITS` gives the scale of a `DECIMAL` element.

Paths requiring textual results, such as `machsql`, generic ODBC text queries, and Go `database/sql`,
use `[value,null,value]`. Lowercase `null` is an element `NULL`. SQL NULL for the column result
is a whole-array NULL.

## Read and write arrays with an SDK {#read-and-write-arrays-with-an-sdk}

First, insert the following two rows in a dedicated database. Set the host, port, and credentials for your practice environment. Each language example starts from this same state. Both C and Go insert a row with ID 3. Running them consecutively in the same database creates two such rows in the LOG table.

```sql
CREATE LOG TABLE SDK_ARRAY_SAMPLE
(
    ID INTEGER,
    A_I32 INT32[3],
    A_U64 UINT64[3],
    A_DEC DECIMAL(12,4)[3]
);

INSERT INTO SDK_ARRAY_SAMPLE VALUES
    (1,
     [1,NULL,-3],
     [1,NULL,18446744073709551614],
     [1.2500,NULL,-3.7500]);
INSERT INTO SDK_ARRAY_SAMPLE (ID) VALUES (2);
```

For ID 1, only the middle of the three elements is NULL. For ID 2, all three array columns are themselves NULL. In each language, distinguish the NULL element in ID 1 from the NULL columns in ID 2. For `UINT64` and `DECIMAL`, use SDK types that preserve precision.

### C SQLCLI {#c-sqlcli}

Use `SQL_C_MACHBASE_ARRAY` and `SQL_MACHBASE_ARRAY_DESC` for typed fetch.

```c
SQLINTEGER values[3] = {0};
SQLLEN elements[3] = {0};
SQLLEN outer = 0;
SQL_MACHBASE_ARRAY_DESC array = {0};

array.struct_size = sizeof(array);
array.element_c_type = SQL_C_SLONG;
array.capacity = 3;
array.values = values;
array.element_indicators = elements;

SQLExecDirect(stmt,
    (SQLCHAR*)"SELECT A_I32 FROM SDK_ARRAY_SAMPLE WHERE ID=1", SQL_NTS);
SQLBindCol(stmt, 1, SQL_C_MACHBASE_ARRAY, &array, sizeof(array), &outer);
SQLFetch(stmt);
/* outer != SQL_NULL_DATA, array.count == 3,
 * values[0] == 1, elements[1] == SQL_NULL_DATA, values[2] == -3 */
```

For whole-array NULL, `outer == SQL_NULL_DATA` and `array.count == 0`. Provide `element_indicators`
to distinguish element NULLs. To fetch `DECIMAL` as strings, set `element_c_type = SQL_C_CHAR`
and `value_stride` to the spacing between element buffers.

For prepared INSERT, `capacity` is the buffer capacity in elements, `count` is the actual length,
and `ColumnSize` is the target declared upper bound.

```c
array.count = 3;
SQLPrepare(stmt,
    (SQLCHAR*)"INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", SQL_NTS);
SQLBindParameter(stmt, 1, SQL_PARAM_INPUT,
    SQL_C_MACHBASE_ARRAY, SQL_MACHBASE_ARRAY, 3, 0,
    &array, sizeof(array), &outer);
SQLExecute(stmt);
```

Set `outer = SQL_NULL_DATA` for whole-array NULL input. ARRAY parameter-set execution is currently
unsupported and returns `HYC00`. Legacy `SQLAppendBatch` also lacks an ARRAY type code and does
not support ARRAY, but does not guarantee the same SQLSTATE.

### C++ {#c}

C++ uses the SQLCLI descriptor ABI directly. Keep `vector` size fixed so its address remains stable
from bind until fetch completes.

```cpp
std::vector<SQLINTEGER> values(3);
std::vector<SQLLEN> indicators(3);
SQLLEN outer = 0;
SQL_MACHBASE_ARRAY_DESC array{};
array.struct_size = sizeof(array);
array.element_c_type = SQL_C_SLONG;
array.capacity = values.size();
array.values = values.data();
array.element_indicators = indicators.data();

SQLBindCol(stmt, 1, SQL_C_MACHBASE_ARRAY,
           &array, sizeof(array), &outer);
```

In the application model, represent whole-array NULL with the outer `optional` in
`std::optional<std::vector<std::optional<T>>>` and element NULL with
an inner optional.

### Machbase ODBC and generic ODBC {#machbase-odbc-and-generic-odbc}

ODBC C programs using Machbase headers use the same ARRAY descriptor as C SQLCLI.
Generic tools that do not recognize the custom type can query canonical text or project
individual elements.

```sql
SELECT ID, A_I32, A_I32[0], A_I32[1], A_I32[2]
  FROM SDK_ARRAY_SAMPLE
 ORDER BY ID;
```

### JDBC {#jdbc}

JDBC returns `java.sql.Array`. `UINT64` uses `BigInteger` and `DECIMAL` uses
`BigDecimal` to preserve precision.

```java
try (Connection con = DriverManager.getConnection(
         "jdbc:machbase://127.0.0.1:5656/machbasedb", "SYS", "MANAGER");
     Statement st = con.createStatement();
     ResultSet rs = st.executeQuery(
         "SELECT A_I32 FROM SDK_ARRAY_SAMPLE ORDER BY ID")) {
    rs.next();
    java.sql.Array sqlArray = rs.getArray(1);
    Object[] values = (Object[])sqlArray.getArray();
    // [Integer(1), null, Integer(-3)]
    rs.next();
    assert rs.getArray(1) == null && rs.wasNull();
}
```

JDBC metadata reports `Types.ARRAY`, precision as cardinality, and `DECIMAL` scale as the element
scale. Pass values created with `Connection.createArrayOf()` to `PreparedStatement.setArray()`.

### Python {#python}

Python returns ARRAY as `list`, element NULL as `None` inside the list, and whole-array NULL
as None for the column. `UINT64` uses arbitrary-precision `int`. `DECIMAL` uses `Decimal`.

```python
from decimal import Decimal
from machbaseAPI import connect

conn = connect(host="127.0.0.1", port=5656,
               user="SYS", password="MANAGER")
try:
    rows = conn.cursor(dictionary=True).execute(
        "SELECT A_I32,A_U64,A_DEC FROM SDK_ARRAY_SAMPLE ORDER BY ID"
    ).fetchall()
    assert rows[0]["A_I32"] == [1, None, -3]
    assert rows[0]["A_U64"][2] == 18446744073709551614
    assert rows[0]["A_DEC"][0] == Decimal("1.2500")
    assert rows[1]["A_I32"] is None
finally:
    conn.close()
```

Prepared `execute()` and `executemany()` encode `list` or `tuple` values as ARRAY.
Check ARRAY type code, cardinality, and `DECIMAL` element metadata in
`cursor.column_metadata`.

### Node.js {#nodejs}

Node.js returns ARRAY as JavaScript `Array`. `INT64` and `UINT64` use `bigint`. `DECIMAL` uses strings to preserve precision.

```javascript
const { createConnection } = require('@machbase/ts-client');
const conn = createConnection({
  host: '127.0.0.1', port: 5656, user: 'SYS', password: 'MANAGER',
});
await conn.connect();
try {
  const [rows] = await conn.query(
    'SELECT A_I32,A_U64,A_DEC FROM SDK_ARRAY_SAMPLE ORDER BY ID',
  );
  console.log(rows[0].A_I32); // [1, null, -3]
  console.log(rows[0].A_U64); // [1n, null, 18446744073709551614n]
  console.log(rows[1].A_I32); // null: whole NULL
} finally {
  await conn.end();
}
```

Convert `bigint` to strings before `JSON.stringify()`, and do not coerce `DECIMAL` strings to `Number`.
A prepared statement's `getColumns()` exposes ARRAY cardinality and element
precision/scale metadata.

### .NET full/legacy provider {#net-fulllegacy-provider}

MachConnector40 full/legacy providers return ARRAY as `object[]`. Element NULL is `null` inside
the array. Use `IsDBNull()` to distinguish whole-array NULL.

```csharp
using Mach.Data.MachClient;
using var conn = new MachConnection(
    "SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD=MANAGER");
conn.Open();
using var cmd = new MachCommand(
    "SELECT A_I32 FROM SDK_ARRAY_SAMPLE ORDER BY ID", conn);
using var reader = cmd.ExecuteReader();
reader.Read();
var values = (object[])reader.GetValue(0);
Console.WriteLine((int)values[0]);
Console.WriteLine(values[1] is null);
reader.Read();
Console.WriteLine(reader.IsDBNull(0));
```

Elements use `short`, `ushort`, `int`, `uint`, `long`, `ulong`, `float`, `double`, or
 `decimal`. Values outside CLR decimal range are returned as invariant strings.
`GetSchemaTable()` provides provider type, cardinality, element scale, and `object[]` field type.

### Go neo-client {#go-neo-client}

This example connects directly to Machbase DBMS with the [Go driver](/dbms/connect/go/) module `github.com/machbase/neo-client/v2`. Verify that your module version provides the zero-based ARRAY API. The v2 API differs from the v1 API. If you received a separate copy of the module, specify its source explicitly in `go.work` or with a `replace` directive.

```go
import (
    "context"
    "database/sql"
    "fmt"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

db, err := sql.Open(client.DefaultDriverName, dsn)
if err != nil { return err }
defer db.Close()

dense, err := api.NewArray(api.SqlTypeInt32,
    int32(10), nil, int32(30))
if err != nil { return err }
if _, err = db.ExecContext(context.Background(),
    "INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", dense); err != nil {
    return err
}

rows, err := db.QueryContext(context.Background(),
    "SELECT A_I32 FROM SDK_ARRAY_SAMPLE WHERE ID=3")
if err != nil { return err }
defer rows.Close()
for rows.Next() {
    var raw sql.NullString
    if err := rows.Scan(&raw); err != nil { return err }
    fmt.Println(raw.String) // [10,null,30]
}
return rows.Err()
```

`database/sql` returns canonical strings. Use `sql.NullString` to check whole-array NULL,
then parse valid values with `array.Scan(raw.String)`, or whole-array NULL with
`array.Scan(nil)`. To preserve original narrow integer and `FLOAT` types, create the receiver
from element metadata first. Set `DECIMAL` precision/scale with
`NewSparseArrayWithMeta()`.

In the metadata from `ColumnTypes()`, `DatabaseTypeName()` provides the ARRAY type name and `DecimalSize()` provides the precision and scale of `DECIMAL` elements. `Length()` reports the encoded payload length in bytes. The standard `database/sql` metadata does not expose cardinality directly, so you cannot use this length as the element limit.

## Command-line tools and data movement {#command-line-tools-and-data-movement}

### machsql {#machsql}

`machsql` prints canonical `ARRAY` strings.

```sql
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

Save the SQL to a file and run it as follows.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -p MANAGER -f array_query.sql
```

### machloader {#machloader}

machloader text input/output uses canonical `[value,null,value]` format. Because delimiters
or quotes may occur within an ARRAY, enclose ARRAY fields
in CSV.

```csv
1,"[1.5,null,3.5,4.5]"
```

Verify by round trip that whole-array NULL and all-element-NULL `ARRAY` remain distinct.
CSV automatic table creation does not infer ARRAY, so create the table explicitly
before importing.

### Backup, restore, and mount {#backup-restore-and-mount}

Backup and restore preserve element types, cardinality, `DECIMAL` precision and scale, and NULL information. Queries on mounted data give the same results and metadata. For data containing arrays, the META major and minor versions on the server and in the physical data must match. A 9.0 server cannot open an 8.7 physical backup directly. For migration, see [Logical export and reload](/dbms/operations/install/upgrade/#storage-format-migration).

## Versions and errors {#versions-and-errors}

- Machbase DBMS has supported `ARRAY` since 8.7.0.
- SQL `A[0]` and the Machbase SDKs use zero-based positions. Subtract 1 only when migrating code that used one-based positions. Leave existing zero-based positions unchanged.
- Variable-length and large arrays require a 9.0 server and SDK supporting Native 4.0.5 or later.
- Unsupported servers or SDKs return errors instead of automatically converting ARRAYs to
  other types.
- If an insert violates the declared limit, specifies an invalid position, or fails to convert an element, the entire statement fails. No partial array is stored. This differs from reading an out-of-range `A[i]` in a query.
- Applications must treat whole-array NULL and all-element-NULL `ARRAY` as distinct values.
- This document covers Machbase DBMS SQL and SDK features. Machbase Neo, HTTP, TQL, and ILP
  are outside its scope.

## Transfer size of a large array {#transfer-size-of-a-large-array}

A dense value of 65,536 elements consists of a 6-byte length header, an 8,192-byte NULL bitmap, and
the elements.
INT32 and FLOAT come to 270,342 bytes, and INT64 and DOUBLE to 532,486 bytes. For DECIMAL, the
element size varies with the declared precision. These are the sizes of an individual ARRAY payload.

See [the SQL that checks the declaration, the input, and the result](/assets/dbms-9.0/array-read/array.sql)
and [the DFQ JOIN exercise](/dbms/files/read/analysis-load/#read-storage-join).

## Native 4.0.5 and APPEND {#native-4-0-5-and-append}

{{< dbms_since "v9.0.0" >}}

The 9.0 server and SDK handle variable lengths and large ARRAY metadata. For SQLCLI APPEND, mBoolean
accepts 0 or 1, mDateOnly counts days since 2000-01-01 and mTimeNanos counts nanoseconds since
midnight.

[SDK coverage](/dbms/connect/sdk-support-scope/)

## Export and restore numeric arrays {#copy-array}

{{< dbms_since "v9.0.0" >}}

Use `SELECT id, a` to preserve each row’s array. Use `SELECT id, a[0], a[1], a[2]` to export
individual measurements as separate columns.

You can copy entire integer and floating-point arrays to a file. This operation does not support DECIMAL arrays. [Save and restore numeric arrays](/dbms/files/export/types/#numeric-arrays) · [COPY / READ](/dbms/files/export/formats/#array-formats)

## Read field bytes as BINARY {#binary-fields}

{{< dbms_since "v9.0.0" >}}

Select a field with `project.image=data` and retrieve bytes with `type.image=BINARY` or
`type.image=VARBINARY`. Use numeric ARRAY for element-wise calculations.
[Read field bytes as BINARY](/dbms/files/read/read-options/#binary-fields)
