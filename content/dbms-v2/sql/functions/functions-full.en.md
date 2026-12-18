---
type: dbms-v2
title: Function reference
weight: 70
toc: true
original: /dbms/reference/sql/functions/functions-full/
description: Compare function arguments, NULL handling, and supported versions on one page. Open a function's example for SQL you can run.
---

[Find a function by name or task](/dbms-v2/sql/functions/) · [Prepare the sample data](/dbms-v2/sql/functions/sample-data/)

{{< dbms_since >}}

## How to use this reference {#how-to-use-this-reference}

- For a single summary value, see [aggregate functions](/dbms-v2/sql/functions/aggregation/). To show a previous value on each row, see [window functions](#window-function).
- To find keys inside a `JSON` document, see the [JSON functions](#json-related-function) and path examples.
- Blocks that include `Mach>` show a console transcript. When `Copy SQL only` is available, use it to copy commands without the prompt or output rows.
- Use the [shared samples](/dbms-v2/sql/functions/sample-data/) to compare `COUNT(*)`, which counts all rows, with `COUNT(value)`, which counts non-NULL values.

## Error handling {#error-handling}

| Error Type | Code | Condition |
|---|---|---|
| Argument type error |`ERR-02036`, `ERR-02037`| Nonnumeric input or arguments supplied to `PI` |
|Execution error|`ERR-02317`|A negative input to `SQRT`, division by zero in `MOD`, an invalid base or input to `LOG`, or an out-of-range result from `EXP` or `POWER`|

NULL handling follows each function's description. The selecting aggregates apply per-function rules
that either exclude NULLs or keep a selected NULL.

## FIRST_NOT_NULL {#first_not_null}

{{< v2-function-part "first-not-null" >}}

## LAST_NOT_NULL {#last_not_null}

{{< v2-function-part "last-not-null" >}}

## ARG_MIN {#arg_min}

{{< v2-function-part "arg-min" >}}

## ARG_MAX {#arg_max}

{{< v2-function-part "arg-max" >}}

## KSUM {#ksum}

{{< v2-function-part "ksum" >}}

## NSUM {#nsum}

{{< v2-function-part "nsum" >}}

## ABS {#abs}

{{< v2-function-part "abs" >}}

## ADD_TIME {#add_time}

{{< v2-function-part "add-time" >}}

<a id="approx_percentile-family"></a>
## APPROX_PERCENTILE {#approx_percentile}

{{< v2-function-part "approx-percentile" >}}

## ARRAY_LENGTH {#array_length}

{{< v2-function-part "array-length" >}}

## ARRAY_AT / ARRAY_SLICE / ARRAY_VALID_MASK {#array_at--array_slice--array_valid_mask}

{{< v2-function-part "array-at" >}}

## ARRAY_SPARSE {#array_sparse}

{{< v2-function-part "array-sparse" >}}

## AREA {#area}

{{< v2-function-part "area" >}}

## AVG {#avg}

{{< v2-function-part "avg" >}}

## BITAND / BITOR {#bitand--bitor}

{{< v2-function-part "bitand" >}}

## BLOB_TO_TEXT {#blob_to_text}

{{< v2-function-part "blob-to-text" >}}

## CAST {#cast}

{{< v2-function-part "cast" >}}

## COUNT {#count}

{{< v2-function-part "count" >}}

## CUME_DIST {#cume_dist}

{{< v2-function-part "cume-dist" >}}

<a id="current-session-user"></a>
<a id="current_user"></a>
<a id="session_user"></a>
<a id="current_user_id"></a>
<a id="session_user_id"></a>
## CURRENT_USER / SESSION_USER / CURRENT_USER_ID / SESSION_USER_ID {#current_user--session_user--current_user_id--session_user_id}

{{< v2-function-part "current-user" >}}

## DATE_TRUNC {#date_trunc}

{{< v2-function-part "date-trunc" >}}

## DATE_BIN {#date_bin}

{{< v2-function-part "date-bin" >}}

## DAYOFWEEK {#dayofweek}

{{< v2-function-part "dayofweek" >}}

## DECODE {#decode}

{{< v2-function-part "decode" >}}

## EXTRACT_* {#extract_}

{{< v2-function-part "extract-bit" >}}

## FIRST / LAST {#first--last}

{{< v2-function-part "first" >}}

## FROM_TIMESTAMP {#from_timestamp}

{{< v2-function-part "from-timestamp" >}}

## FROM_UNIXTIME {#from_unixtime}

{{< v2-function-part "from-unixtime" >}}

## GROUP_CONCAT {#group_concat}

{{< v2-function-part "group-concat" >}}

## INSTR {#instr}

{{< v2-function-part "instr" >}}

## LEAST / GREATEST {#least--greatest}

{{< v2-function-part "least" >}}

## LENGTH {#length}

{{< v2-function-part "length" >}}

## LOWER {#lower}

{{< v2-function-part "lower" >}}

## LPAD / RPAD {#lpad--rpad}

{{< v2-function-part "lpad" >}}

## LTRIM / RTRIM {#ltrim--rtrim}

{{< v2-function-part "ltrim" >}}

## MAX {#max}

{{< v2-function-part "max" >}}

## MEDIAN {#median}

{{< v2-function-part "median" >}}

## MIN {#min}

{{< v2-function-part "min" >}}

## NVL {#nvl}

{{< v2-function-part "nvl" >}}

## NEXTVAL {#nextval}

{{< v2-function-part "nextval" >}}

## ROUND {#round}

{{< v2-function-part "round" >}}

## ROWNUM {#rownum}

{{< v2-function-part "rownum" >}}

## SERIESNUM {#seriesnum}

{{< v2-function-part "seriesnum" >}}

## STDDEV / STDDEV_POP {#stddev--stddev_pop}

{{< v2-function-part "stddev" >}}

## SUBSTR {#substr}

{{< v2-function-part "substr" >}}

## SUBSTRING_INDEX {#substring_index}

{{< v2-function-part "substring-index" >}}

## SUM {#sum}

{{< v2-function-part "sum" >}}

## SUMSQ {#sumsq}

{{< v2-function-part "sumsq" >}}

## SYSDATE / NOW {#sysdate--now}

{{< v2-function-part "sysdate" >}}

## TEXT_TO_BLOB {#text_to_blob}

{{< v2-function-part "text-to-blob" >}}

## TO_CHAR {#to_char}

{{< v2-function-part "to-char" >}}

## TO_DATE {#to_date}

{{< v2-function-part "to-date" >}}

## TO_DATE_SAFE {#to_date_safe}

{{< v2-function-part "to-date-safe" >}}

## TO_HEX {#to_hex}

{{< v2-function-part "to-hex" >}}

## TO_INET_STR {#to_inet_str}

{{< v2-function-part "to-inet-str" >}}

## TO_IPV4 / TO_IPV4_SAFE {#to_ipv4--to_ipv4_safe}

{{< v2-function-part "to-ipv4" >}}

## TO_IPV6 / TO_IPV6_SAFE {#to_ipv6--to_ipv6_safe}

{{< v2-function-part "to-ipv6" >}}

## TO_NUMBER / TO_NUMBER_SAFE {#to_number--to_number_safe}

{{< v2-function-part "to-number" >}}

## TOP_K {#top_k}

{{< v2-function-part "top-k" >}}

## TO_TIMESTAMP {#to_timestamp}

{{< v2-function-part "to-timestamp" >}}

## TRUNC {#trunc}

{{< v2-function-part "trunc" >}}

## TS_CHANGE_COUNT {#ts_change_count}

{{< v2-function-part "ts-change-count" >}}

## UNIX_TIMESTAMP {#unix_timestamp}

{{< v2-function-part "unix-timestamp" >}}

## UPPER {#upper}

{{< v2-function-part "upper" >}}

## VARIANCE / VAR_POP {#variance--var_pop}

{{< v2-function-part "variance" >}}

## YEAR / MONTH / DAY {#year--month--day}

{{< v2-function-part "year" >}}

## ISNAN / ISINF {#isnan--isinf}

{{< v2-function-part "isnan" >}}

## JSON_SET {#json_set}

{{< v2-function-part "json-set" >}}

## JSON_SET_JSON {#json_set_json}

{{< v2-function-part "json-set-json" >}}

## JSON_REMOVE {#json_remove}

{{< v2-function-part "json-remove" >}}

## PI() {#pi}

{{< v2-function-part "pi" >}}

## SQRT() {#sqrt}

{{< v2-function-part "sqrt" >}}

## POWER() {#power}

{{< v2-function-part "power" >}}

## POW() {#pow}

{{< v2-function-part "pow" >}}

## LOG() {#log}

{{< v2-function-part "log" >}}

## LN() {#ln}

{{< v2-function-part "ln" >}}

## EXP() {#exp}

{{< v2-function-part "exp" >}}

## FLOOR() {#floor}

{{< v2-function-part "floor" >}}

## CEIL() {#ceil}

{{< v2-function-part "ceil" >}}

## SIN() {#sin}

{{< v2-function-part "sin" >}}

## SLOPE {#slope}

{{< v2-function-part "slope" >}}

## COS() {#cos}

{{< v2-function-part "cos" >}}

## TAN() {#tan}

{{< v2-function-part "tan" >}}

## MOD() {#mod}

{{< v2-function-part "mod" >}}

## MODE {#mode}

{{< v2-function-part "mode" >}}

<a id="p05-p10-p90-p95"></a>
## P05 / P10 / P90 / P95 {#p05--p10--p90--p95}

{{< v2-function-part "p05" >}}

<a id="percentile_cont-percentile_disc"></a>
## PERCENTILE_CONT / PERCENTILE_DISC {#percentile_cont--percentile_disc}

{{< v2-function-part "percentile-cont" >}}

## QUANTILE {#quantile}

{{< v2-function-part "quantile" >}}

## RAND() {#rand}

{{< v2-function-part "rand" >}}

## REGEXP_LIKE {#regexp_like}

{{< v2-function-part "regexp-like" >}}

## REGEXP_INSTR {#regexp_instr}

{{< v2-function-part "regexp-instr" >}}

## REGEXP_SUBSTR {#regexp_substr}

{{< v2-function-part "regexp-substr" >}}

## REGEXP_REPLACE {#regexp_replace}

{{< v2-function-part "regexp-replace" >}}

<a id="support-type-of-built-in-function"></a>
## Supported types for built-in functions {#supported-types-for-built-in-functions}

The BLOB_TO_TEXT and TEXT_TO_BLOB rows refer to the first data argument. See each function's section for BLOB and CLOB support, which have no separate columns here, and for the required charset argument.

| |Short|Integer|Long|Float|Double|Varchar|Text|Ipv4|Ipv6|Datetime|Binary|
|--|--|--|--|--|--|--|--|--|--|--|--|
|ABS|o|o|o|o|o|x|x|x|x|x|x|
|ADD_TIME|x|x|x|x|x|x|x|x|x|o|x|
|APPROX_PERCENTILE / APPROX_MEDIAN / APPROX_P05 / APPROX_P10 / APPROX_P90 / APPROX_P95|o|o|o|o|o|x|x|x|x|x|x|
|AREA|o|o|o|o|o|x|x|x|x|x|x|
|AVG|o|o|o|o|o|x|x|x|x|x|x|
|BITAND / BITOR|o|o|o|x|x|x|x|x|x|x|x|
|BLOB_TO_TEXT|x|x|x|x|x|x|x|x|x|x|o|
|COUNT|o|o|o|o|o|o|x|o|o|o|x|
|CUME_DIST|o|o|o|o|o|x|x|x|x|x|x|
|DATE_TRUNC|x|x|x|x|x|x|x|x|x|o|x|
|DECODE|o|o|o|o|o|o|x|o|x|o|x|
|FIRST / LAST|o|o|o|o|o|o|x|o|o|o|x|
|FROM_TIMESTAMP|o|o|o|o|o|x|x|x|x|x|x|
|FROM_UNIXTIME|o|o|o|o|o|x|x|x|x|x|x|
|GROUP_CONCAT|o|o|o|o|o|o|x|o|o|o|x|
|INSTR|x|x|x|x|x|o|o|x|x|x|x|
|LEAST / GREATEST|o|o|o|o|o|o|x|x|x|x|x|
|LENGTH|x|x|x|x|x|o|o|x|x|x|o|
|LOWER|x|x|x|x|x|o|x|x|x|x|x|
|LPAD / RPAD|x|x|x|x|x|o|x|x|x|x|x|
|LTRIM / RTRIM|x|x|x|x|x|o|x|x|x|x|x|
|MAX|o|o|o|o|o|o|x|o|o|o|x|
|MEDIAN|o|o|o|o|o|x|x|x|x|x|x|
|MIN|o|o|o|o|o|o|x|o|o|o|x|
|MODE|o|o|o|o|o|x|x|x|x|x|x|
|NVL|x|x|x|x|x|o|x|o|x|x|x|
|P05 / P10 / P90 / P95|o|o|o|o|o|x|x|x|x|x|x|
|PERCENTILE_CONT / PERCENTILE_DISC|o|o|o|o|o|x|x|x|x|x|x|
|QUANTILE|o|o|o|o|o|x|x|x|x|x|x|
|REGEXP_LIKE|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_INSTR|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_SUBSTR|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_REPLACE|x|x|x|x|x|o|x|x|x|x|x|
|SLOPE|o|o|o|o|o|x|x|x|x|x|x|
|TOP_K|o|o|o|o|o|x|x|x|x|x|x|
|ROUND|o|o|o|o|o|x|x|x|x|x|x|
|ROWNUM|o|o|o|o|o|o|o|o|o|o|o|
|SERIESNUM|o|o|o|o|o|o|o|o|o|o|o|
|STDDEV / STDDEV_POP|o|o|o|o|o|x|x|x|x|x|x|
|SUBSTR|x|x|x|x|x|o|x|x|x|x|x|
|SUBSTRING_INDEX|x|x|x|x|x|o|o|x|x|x|x|
|SUM|o|o|o|o|o|x|x|x|x|x|x|
|SYSDATE / NOW|x|x|x|x|x|x|x|x|x|x|x|
|TO_CHAR|o|o|o|o|o|o|x|o|o|o|x|
|TO_DATE / TO_DATE_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TEXT_TO_BLOB|x|x|x|x|x|o|o|x|x|x|x|
|TO_HEX|o|o|o|o|o|o|o|o|o|o|o|
|TO_INET_STR|x|x|x|x|x|x|x|o|x|x|x|
|TO_IPV4 / TO_IPV4_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_IPV6 / TO_IPV6_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_NUMBER / TO_NUMBER_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_TIMESTAMP|x|x|x|x|x|x|x|x|x|o|x|
|TRUNC|o|o|o|o|o|x|x|x|x|x|x|
|TS_CHANGE_COUNT|o|o|o|o|o|x|x|o|o|o|x|
|UNIX_TIMESTAMP|x|x|x|x|x|x|x|x|x|o|x|
|UPPER|x|x|x|x|x|o|x|x|x|x|x|
|VARIANCE / VAR_POP|o|o|o|o|o|x|x|x|x|x|x|
|YEAR / MONTH / DAY|x|x|x|x|x|x|x|x|x|o|x|
|ISNAN / ISINF|o|o|o|o|o|x|x|x|x|x|x|


<a id="json-related-function"></a>
## JSON functions {#json-functions}

Before filling missing temperatures from another source, decide **how to handle a missing path**. If the key is absent, `JSON_EXTRACT` raises `ERR-00501`. For the same input, `JSON_EXTRACT_STRING` and numeric extraction functions return NULL. Use `JSON_TYPEOF` to check whether a path exists. The fourth row of the `jsontbl` example below has no `name` key, so it displays `None`.

`JSON_EXTRACT` reads a JSON Boolean as the string `true` or `false`. `JSON_IS_VALID` uses the numbers 1 and 0 to indicate whether the document is valid.

| Function | Description | Notes |
|--|--|--|
|JSON_EXTRACT(JSON column name, 'json path')| Returns a string.<br>Returns ERROR if the value is missing. | A JSON object or array is serialized as a string.<br>A string is returned unchanged.<br>A number is converted to a string.<br>A Boolean becomes `true` or `false`.|
|JSON_EXTRACT_DOUBLE(JSON column name, 'json path')|Returns a 64-bit double.<br>A missing value returns NULL.|Objects and arrays return NULL.<br>Strings are converted if possible. Otherwise the result is NULL.<br>Numbers return a 64-bit floating-point value.<br>Boolean true returns 1.0 and false returns 0.0.|
|JSON_EXTRACT_INTEGER(JSON column name, 'json path')|Returns a 64-bit integer.<br>A missing value returns NULL.|Objects and arrays return NULL.<br>Strings are converted if possible. Otherwise the result is NULL.<br>Numbers return a 64-bit integer.<br>Boolean true returns 1 and false returns 0.|
|JSON_EXTRACT_STRING(JSON column name, 'json path')| Returns a string.<br>Returns NULL if the value is missing.<br>Same result as the arrow (→) operator. | A JSON object or array is serialized as a string.<br>A string is returned unchanged.<br>A number is converted to a string.<br>A Boolean becomes `true` or `false`.|
|JSON_SET(json_doc, path, scalar)|Returns a new JSON document with a SQL scalar stored as a JSON scalar at the given path.|Specify a full JSONPath for `path`.<br>`NULL` values become JSON `null`.<br>Only object paths are supported.|
|JSON_SET_JSON(json_doc, path, json_text)|Returns a new JSON document with JSON text stored as an object or array subtree at the given path.|Specify a full JSONPath for `path`.<br>If the third argument is SQL `NULL`, the result is SQL `NULL`.<br>Invalid JSON text raises an error.|
|JSON_REMOVE(json_doc, path)|Returns a new JSON document with the member or subtree at the specified path removed.|Specify a full JSONPath for `path`.<br>A missing path leaves the document unchanged.<br>`JSON_REMOVE(..., '$')` is invalid.|
|JSON_IS_VALID('json string')|Checks whether JSON text is valid.|0 means false.<br>1 means true.|
|JSON_TYPEOF(JSON column name, 'json path')|Returns the type of the value.|None for an absent key<br>Object for an object<br>Integer for an integer<br>Real for a floating-point number<br>String for a string<br>True/False for a Boolean<br>Array for an array<br>Null for NULL|

```sql
Mach> CREATE LOG TABLE jsontbl (name VARCHAR(20), jval JSON);
Created successfully.

Mach> INSERT INTO jsontbl VALUES('name1', '{"name":"test1"}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name2', '{"name":"test2", "value":123}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name3', '{"name":{"class1": "test3"}}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name4', '{"myarray": [1, 2, 3, 4]}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name5', '{"name":"error"');
[ERR-02233: Error occurred at column (2): (Error in json load.)]

Mach> SELECT name, JSON_EXTRACT_STRING(jval, '$.name') FROM jsontbl;
name                  JSON_EXTRACT_STRING(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 {"class1": "test3"}
name2                 test2
name1                 test1
[4] row(s) selected.

Mach> SELECT name, JSON_EXTRACT_INTEGER(jval, '$.myarray[1]') FROM jsontbl;
name                  JSON_EXTRACT_INTEGER(jval, '$.myarray[1]')
--------------------------------------------------------------------
name4                 2
name3                 NULL
name2                 NULL
name1                 NULL
[4] row(s) selected.

Mach> SELECT name, JSON_TYPEOF(jval, '$.name') FROM jsontbl;
name                  JSON_TYPEOF(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 None
name3                 Object
name2                 String
name1                 String
[4] row(s) selected.
```


<a id="json-operator"></a>
## JSON operators {#json-operators}

The `->` operator accesses objects in JSON data.

Returns the same result as JSON_EXTRACT_STRING.

```sql
json_col -> 'json path'
```

Access JSON column members with the JSONPath `->` operator or dot shorthand.

```sql
-- JSONPath arrow syntax
jval->'$.sensor.temperature'

-- JSON dot shorthand
jval.sensor.temperature
```

Both expressions retrieve the same JSON value. The existing `->` operator remains available. Dot
notation is additional syntax for a shorter expression.

```sql
Mach> SELECT name, jval->'$.name' FROM jsontbl;
name                  JSON_EXTRACT_STRING(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 {"class1": "test3"}
name2                 test2
name1                 test1
[4] row(s) selected.

Mach> SELECT name, jval->'$.myarray[1]' FROM jsontbl;
name                  JSON_EXTRACT_INTEGER(jval, '$.myarray[1]')
--------------------------------------------------------------------
name4                 2
name3                 NULL
name2                 NULL
name1                 NULL
[4] row(s) selected.

Mach> SELECT name, jval->'$.name.class1' FROM jsontbl;
name                  jval->'$.name.class1'
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 test3
name2                 NULL
name1                 NULL
[4] row(s) selected
```

### JSONPath arrow syntax {#jsonpath-arrow-syntax}

Arrow syntax uses a JSONPath string.

```sql
jval->'$.name'
jval->'$.sensor.temperature'
jval->'$.items[0].name'
```

Brackets can also specify JSON keys directly. Use brackets when a key contains a dot (`.`).

```sql
-- Key named a.b
jval->'$["a.b"]'
jval->'$[a.b]'

-- Multiple key levels with brackets
jval->'$[Plant1][Line1][Temperature]'

-- One key name containing dots
jval->'$[Plant1.Line1.Temperature]'
```

`$[Plant1.Line1.Temperature]` looks up one key named `Plant1.Line1.Temperature`. To traverse `Plant1`,
`Line1`, and `Temperature` separately, use `$[Plant1][Line1][Temperature]` or
`$.Plant1.Line1.Temperature`.

Use quoted bracket syntax for keys that contain special characters or dots.

```sql
jval->'$["a.b"]["c.d"]["e.f"]'
```

The following syntax is not supported.

```sql
jval->'$."a.b"'
```

### JSON dot shorthand {#json-dot-shorthand}

Append member names to a JSON column to query JSON values.

```sql
-- Single member
jval.name

-- Nested member
jval.sensor.temperature

-- Array index
jval.items[0].name

-- Key containing special characters
jval.items[0]."product-id"
```

Double-quoted keys in dot syntax preserve case and special characters.

```sql
SELECT name, jval."Camel-Key", jval.items[0]."product-id"
  FROM jsontbl
 ORDER BY name;
```

### Type comparison in WHERE {#type-comparison-in-where}

JSON member access results display as strings. When compared with SQL numeric values in `WHERE`,
however, JSON values are parsed as numbers and compared numerically.

```sql
SELECT name
  FROM jsontbl
 WHERE jval->'$.value' > 100
 ORDER BY name;

SELECT name
  FROM jsontbl
 WHERE jval.value BETWEEN 10 AND 30
 ORDER BY name;

SELECT name
  FROM jsontbl
 WHERE jval.value IN (10, 20, 30)
 ORDER BY name;
```

**Supported comparisons**

- JSON integer with SQL integer
- JSON real/double with SQL numeric
- JSON numeric string with SQL numeric
- JSON Boolean with strings `'true'` and `'false'`
- `=`, `<>`, `<`, `<=`, `>`, `>=`, `BETWEEN`, literal `IN (...)`

When compared with SQL integers, JSON integers use integer comparison. Values beyond double
precision, such as `9007199254740992` and `9007199254740993`, remain distinguishable.

Comparisons with character values continue to use string comparison.

```sql
SELECT name
  FROM jsontbl
 WHERE jval->'$.name' = 'test1'
 ORDER BY name;
```

In numeric comparisons, JSON values that cannot be parsed as numbers do not match. They do not cause
errors. Ordinary `VARCHAR`-versus-number comparison rules are unchanged. Automatic numeric comparison
applies only to JSON member access expressions.

### Name resolution {#name-resolution}

Ordinary SQL column name resolution takes precedence over JSON dot resolution.

```sql
SELECT t.jval.name
  FROM jsontbl t;
```

The expression above is first resolved as an ordinary column name. If that fails and `jval` is a JSON
column, `jval.name` is treated as JSON member access.

JSON dot access must be rooted in a JSON column.

```sql
-- Not supported
(jval->'$.sensor').temperature
name.member
```

### Constraints {#constraints}

The following syntax is not supported.

- wildcard: `jval.items[*].name`
- recursive descent: `jval..name`
- filter expression: `jval.items[?(@.price > 10)]`
- negative array index: `jval.items[-1]`
- single quoted key: `jval.'product-id'`
- `jval.items->'$.name'` mixes dot and arrow syntax.
- `name.member` applies dot syntax to a non-JSON column.
- `(jval->'$.sensor').temperature` applies dot syntax to an arbitrary expression.
- quoted member arrow path: `jval->'$."a.b"'`

Automatic numeric comparison of JSON members is not supported in subquery `IN`, `IN (SELECT ...)`. Use
literal `IN (...)`.

<a id="window-function"></a>
## Window functions {#window-functions}

To compare today's sensor reading with yesterday's, put each sensor's readings in date order. A window function adds the previous value, next value, or rank to each row while preserving the individual rows. Compare the results for readings 1, 2, and 3 with the same `name`, ordered by `dt`.

| Day | Value | Previous row from LAG | Next row from LEAD |
|---|---:|---:|---:|
| Day 1 | 1 | NULL | 2 |
| Day 2 | 2 | 1 | 3 |
| Day 3 | 3 | 2 | NULL |

Use window functions in a SELECT statement. To filter on the result, [compute the value and filter in separate steps](/dbms-v2/sql/syntax/window-function-over-syntax/).

### Window function syntax {#window-function-syntax}

Window functions must include OVER.

```
WINDOW_FUNCTION (ARGUMENTS) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

* WINDOW_FUNCTION gives the function name.
* ARGUMENTS can contain 0 to N arguments depending on the function.
* The optional PARTITION BY clause divides the input into groups.
* `ORDER BY` defines the order within each partition. Some functions allow it to be omitted. `NTILE` requires it.

### Window function list {#window-function-list}

#### LAG {#lag}

Machbase 9.0 Standard Edition accepts a TEXT column directly in `PARTITION BY topic`.
[Changes per MQTT topic](/dbms-v2/sql/syntax/window-function-over-syntax/#mqtt-lag)

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Subtract the preceding
reading from the current one to find the change.
`value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time)`
[Use window functions in SELECT expressions](/dbms-v2/sql/syntax/window-function-over-syntax/#window-expressions)

Returns the value from N rows before the current row within each partition's window.

Returns NULL if no such row exists.

```
LAG(column_name, N) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

```sql
Mach> CREATE LOG TABLE lag_table (name varchar(10), dt datetime, value INTEGER);
Created successfully.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-01'), 1);
1 row(s) inserted.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-02'), 2);
1 row(s) inserted.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-03'), 3);
1 row(s) inserted.

-- Group by name and sort by date to read the previous value.
Mach> SELECT name, dt, value, LAG(value, 1) OVER(PARTITION BY name ORDER BY dt) FROM lag_table;
name        dt                              value       LAG(value, 1)
---------------------------------------------------------------------------
name1       2024-01-01 00:00:00 000:000:000 1           NULL
name1       2024-01-02 00:00:00 000:000:000 2           1
name1       2024-01-03 00:00:00 000:000:000 3           2
[3] row(s) selected.
```


#### LEAD {#lead}

Machbase 9.0 Standard Edition accepts a TEXT column directly in `PARTITION BY topic`.
[Preceding and following rows and ranks by topic](/dbms-v2/sql/syntax/window-function-over-syntax/#topic-ranks)

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Subtract the current
reading from the next one. The last row has no next value and returns NULL.
`LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) - value`
[Use window functions in SELECT expressions](/dbms-v2/sql/syntax/window-function-over-syntax/#window-expressions)

Returns the value from N rows after the current row within each partition's window.

Returns NULL if no such row exists.

```
LEAD(column_name, N) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

```sql
Mach> CREATE LOG TABLE lead_table (name varchar(10), dt datetime, value INTEGER);
Created successfully.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-01'), 1);
1 row(s) inserted.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-02'), 2);
1 row(s) inserted.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-03'), 3);
1 row(s) inserted.

-- Group by name and sort by date to read the next value.
Mach> SELECT name, dt, value, LEAD(value, 1) OVER(PARTITION BY name ORDER BY dt) FROM lead_table;
name        dt                              value       LEAD(value, 1)
----------------------------------------------------------------------------
name1       2024-01-01 00:00:00 000:000:000 1           2
name1       2024-01-02 00:00:00 000:000:000 2           3
name1       2024-01-03 00:00:00 000:000:000 3           NULL
[3] row(s) selected.
```


#### NTILE {#ntile}

`NTILE(n)` divides ordered rows into `n` buckets as evenly as possible and returns each row's bucket number.

```
NTILE(n) OVER ([PARTITION BY column_name] ORDER BY column_name)
```

- `n` must be a positive constant.
- `ORDER BY` inside `OVER (...)` is required.
- When rows do not divide evenly, earlier buckets each receive one extra row.

Divide six scores into four groups. Run the following statements in order in an empty practice database.

```sql
CREATE LOG TABLE V2RX_EXAM (user_id INTEGER, score INTEGER);
INSERT INTO V2RX_EXAM VALUES (1, 10);
INSERT INTO V2RX_EXAM VALUES (2, 20);
INSERT INTO V2RX_EXAM VALUES (3, 30);
INSERT INTO V2RX_EXAM VALUES (4, 40);
INSERT INTO V2RX_EXAM VALUES (5, 50);
INSERT INTO V2RX_EXAM VALUES (6, 60);

SELECT user_id, score, NTILE(4) OVER (ORDER BY score) AS score_band
FROM V2RX_EXAM
ORDER BY score;
```

| Group | Scores | People |
|---:|---|---:|
| 1 | 10, 20 | 2 |
| 2 | 30, 40 | 2 |
| 3 | 50 | 1 |
| 4 | 60 | 1 |

The first two groups each receive one extra row. When you finish, drop only the table you created for this exercise.

```sql
DROP TABLE V2RX_EXAM;
```

## Time-Series selection window functions {#subsample-functions}

{{< dbms_since "v9.0.0" >}}

- [LTTB(timestamp, value, target[, gap])](/dbms-v2/sql/functions/subsample/#lttb) selects the inflections by triangular area. Preserving both ends of each span divided by gap can exceed the target.
- [MINMAX(timestamp, value, target)](/dbms-v2/sql/functions/subsample/#minmax) selects the minimum and maximum source rows per time span. It does not necessarily preserve the end observations.
- [M4(timestamp, value, target)](/dbms-v2/sql/functions/subsample/#m4) selects the first, last, minimum, and maximum rows per span, leaving the same row only once.
- [UNIFORM(target)](/dbms-v2/sql/functions/subsample/#uniform) selects row positions evenly, regardless of the values. An input of target or fewer rows is preserved entirely, including both ends.
- [CADENCE(stride[, seed])](/dbms-v2/sql/functions/subsample/#cadence) selects by row interval. With seed omitted the offset is 0, and the last row is preserved too. When stride is larger than the input count, only the first row is selected.
- [SDT(timestamp, value, compdev)](/dbms-v2/sql/functions/subsample/#sdt) reduces the observations on a straight span by an allowed deviation in value units. The default is RESPECT NULLS, and IGNORE NULLS can also be stated.

Each function returns a BOOL per row, whether it is selected, over OVER's sorted input. See the call
arguments, ranges, and NULL rules, and [the full BNF](/dbms-v2/sql/syntax/subsample-syntax/).

## Choose a reference time {#choose-a-reference-time}

{{< dbms_since "v9.0.0" >}}

Use CURRENT_TIMESTAMP for transaction start, STATEMENT_TIMESTAMP() for statement start and
CLOCK_TIMESTAMP() for evaluation time. UTC_DATE(), UTC_TIME() and UTC_TIMESTAMP() use UTC.

[Date and time functions](/dbms-v2/sql/functions/datetime/#clocks)
