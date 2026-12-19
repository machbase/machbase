---
type: dbms
title: Design TAG names, axes, and value columns
weight: 20
toc: true
description: Define tag identities and an axis, then choose a representative value, LSL and USL limits, BINARY fields, and metadata.
nextstep: tables/tag/create-alter-drop
aliases:
  - /neo/sql/outlier-remove/
  - /dbms/tag-table-usage/table-structure-schema/
  - /dbms/tag-table-usage/time-distance-axis/
  - /dbms-9.0/tag-table-usage/table-structure-schema/
  - /dbms-9.0/tag-table-usage/time-distance-axis/
---

{{< dbms_since >}}

Temperature, pressure and vibration from the same machine may have different sampling periods and
missing readings. If they arrive at different rates, record each sensor by its own name and axis.
Values acquired together can share a row with their quality code.

| Design question | Item to check |
|---|---|
| Do different plants reuse sensor IDs? | [Naming scope](#tag-name-column-design) and plant, line and equipment IDs |
| When and where was the reading taken? | [Time axis](#time-axis-design-tag) or [distance axis](#distance-axis-design-tag) and the unit |
| Do historical readings need their original state too? | [Values stored with each reading](#tag-table-design-design-column) and [current attributes](#metadata-column-design-summary) |
| What if a reading falls outside the sensor’s allowed range? | [LSL and USL](#original-85-lsl-usl-limits) support and handling violations |
| Do I need to keep the original bytes? | [BINARY](#original-85-binary-columns) lengths and input notation |

<a id="tag-table-design"></a>

## Design a TAG table {#design-a-tag-table}

See [Create, alter and drop](/dbms/tables/tag/create-alter-drop/#original-85-creating-tag-tables)
for the roles assigned by column position, axis column types and unsupported types.

The DDL on this page contains independent model examples. Sections explain required
creation order for exercises. Use different names if objects already exist.

Check the following decisions as you design the schema.

- [Use cases](#tag-schema-use-case-summary)
- [Tag name column](#tag-name-column-design)
- [Choose a time or distance axis](#time-axis-design-tag)
- [Design value columns](#tag-table-design-design-column)
- [Design METADATA columns](#metadata-column-design-summary)
- [Design JSON METADATA columns](#json-metadata-column-design-summary)
- [Design columns for binary data](#tag-table-design-design-column-binary)
- [VARCHAR storage optimization](#tag-table-design-storage-varchar)
- [Storage strategy](#tag-table-design-strategy)
- [Design LSL and USL limits](#tag-table-design-lsl-usl)
- [Corrections and duplicate handling](#correction-duplication-policy-summary)
- [Restrictions and support](#tag-schema-limitations-summary)

<a id="tag-schema-use-case-summary"></a>

### Use cases {#use-cases}

TAG suits repeated observations with a shared structure across many subjects. Identify
the observed entity, such as a sensor, equipment item, vehicle, or inspection run,
then check whether its history can be queried along time or distance. Decide here
whether to model it as TAG or split it into other table types. See
[Use Cases](/dbms/tables/tag/patterns-scenarios/#use-cases-tag) for business models.

<a id="tag-name-column-design"></a>

### Tag name column {#tag-name-column}

First decide whether a tag identifies a sensor, a piece of equipment or an inspection run. A finer
split creates more tags and increases metadata and index overhead. A broader grouping can mix histories
from different subjects within a tag. See [VARCHAR storage optimization](#tag-table-design-storage-varchar)
for naming guidelines.

<a id="time-axis-design-tag"></a>

### Choose a time or distance axis {#choose-a-time-or-distance-axis}

Choose the axis according to what your queries use as a range. Use a time axis for measurement
times or a distance axis for positions along a path. A TAG table can only have one axis. To change
it later, recreate the table.

```sql
-- Time-axis TAG with ranges based on measurement timestamps.
CREATE TAG TABLE time_sensor (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
```

<a id="distance-axis-design-tag"></a>
<a id="distance-axis-query-range"></a>

```sql
-- Distance-axis TAG with ranges based on distance or position.
CREATE TAG TABLE rail_sensor (
    name     VARCHAR(40) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

For a TAG table, specify a time range on the BASETIME column in `WHERE`. The `DURATION` clause
filters LOG arrival times. Using it on a TAG table raises `ERR-02281`. Time-based ROLLUPs also
use BASETIME. For distance ranges, use comparison operators or `BETWEEN` in WHERE. See [Queries and analysis](/dbms/tables/tag/query-analysis/)
for examples.

<a id="tag-table-design-design-column"></a>

### Design value columns {#design-value-columns}

Value columns are ordinary data columns other than the tag name and axis columns.
They store values that change per measurement row, such as readings, status, and quality codes.

#### Supported types {#supported-types}

Common types are listed below. See the [Data Type Reference](/dbms/sql/types/)
for full support, including JSON, BINARY, DECIMAL, and numeric ARRAY.

| Type | Description | Storage size |
|------|------|---------|
| `DOUBLE` | 64-bit floating point | 8 bytes |
| `FLOAT` | 32-bit floating point | 4 bytes |
| `LONG` | 64-bit integer | 8 bytes |
| `INTEGER` (`INT`) | 32-bit integer | 4 bytes |
| `SHORT` | 16-bit integer | 2 bytes |
| `VARCHAR(n)` | Variable-length string | Up to n bytes |

#### Recommended types {#recommended-types}

| Data | Recommended type |
|--------|---------|
| Analog values such as temperature, humidity and pressure | `DOUBLE` |
| Counters, status codes | `INTEGER` |
| Flags, binary states | `SHORT` |
| Cumulative energy or flow | `DOUBLE` or `LONG` |
| Tag string values | `VARCHAR(n)` |

#### Store multiple measurements in one row {#store-multiple-measurements-in-one-row}

Storing multiple metrics together in one table can introduce NULL values. This design suits metrics
collected at the same time.

```sql
CREATE TAG TABLE weather_station (
    name        VARCHAR(64) PRIMARY KEY,
    time        DATETIME    BASETIME,
    temperature DOUBLE,     -- Always collected
    humidity    DOUBLE,     -- Always collected
    wind_speed  DOUBLE,     -- Optional
    rainfall    DOUBLE      -- Optional
);
```

#### Allow NULL values {#allow-null-values}

TAG value columns allow NULL by default. If a tag collects only some measurements,
insert NULL into the remaining columns.

```sql
-- Without wind_speed and rainfall
INSERT INTO weather_station VALUES ('WS-01', NOW, 22.5, 65.0, NULL, NULL);
```

<a id="metadata-column-design-summary"></a>

### Design METADATA columns {#design-metadata-columns}

Use METADATA for current attributes shared by all readings of a tag, such as installation location,
units, device settings and management status. Keeping DATA and METADATA separate lets you read
or change the current attributes while preserving observation history. Decide which attributes
belong in each area. Store values that change per observation in DATA. Use METADATA for attributes
that usually remain stable throughout a tag’s lifetime. See [Use METADATA](/dbms/tables/tag/tag-metadata/#original-85-tag-metadata)
for examples of insertion, retrieval and changes.

<a id="json-metadata-column-design-summary"></a>

### Design JSON METADATA columns {#design-json-metadata-columns}

Consider a JSON METADATA column for nested tag attributes or sets of attributes that change frequently.
For instance, store equipment location, manufacturer details and installation options in one JSON
document and query selected paths. Decide here whether to use individual METADATA columns or one
JSON document. Individual columns suit a stable set of attributes that you filter often. JSON works
well when attributes vary by tag. Consider indexing paths used frequently in predicates. For syntax
and examples, see [JSON METADATA](/dbms/tables/tag/tag-metadata/#metadata-design-json).

<a id="tag-table-design-design-column-binary"></a>

### Design columns for binary data {#design-columns-for-binary-data}

Use `BINARY(n)` in TAG tables for sensor frames from 1 through 32767 bytes. See [BINARY columns](#original-85-binary-columns)
for input literals, length limits and driver behavior. For large images and waveforms, consider
external storage and save just a reference key in the table.

<a id="tag-table-design-storage-varchar"></a>

### VARCHAR storage optimization {#varchar-storage-optimization}

Declare `VARCHAR` according to the actual maximum length. See the
[DDL Reference](/dbms/sql/syntax/ddl-syntax/) for storage-option syntax.
Combine site, equipment, and sensor identifiers with consistent separators in tag
names to support range queries.

<a id="tag-table-design-strategy"></a>

### Storage strategy {#storage-strategy}

Data is stored in column storage separated by tag. Choose a strategy based on volume and query patterns.

#### One table or multiple tables {#one-table-or-multiple-tables}

##### One TAG table (recommended) {#one-tag-table-recommended}

Group sensors of the same kind in one TAG table.

```sql
-- Keep all temperature sensors in one table.
CREATE TAG TABLE temperature_sensor (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    value DOUBLE
);
```

**Benefits**
- Fewer objects to manage
- Easier cross-tag aggregation
- Simpler operations

##### Multiple TAG tables {#multiple-tag-tables}

Consider separate tables for different column layouts, retention periods, privileges,
or operational cycles. Do not create one table per sensor merely because sensor
counts increase.

```sql
-- Temperature/humidity sensors (DOUBLE values)
CREATE TAG TABLE thermo_sensor (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    temp  DOUBLE,
    humid DOUBLE
);

-- Vibration sensors (DOUBLE + BINARY waveform)
CREATE TAG TABLE vibration_sensor (
    name     VARCHAR(64) PRIMARY KEY,
    time     DATETIME    BASETIME,
    rms      DOUBLE,
    waveform BINARY(4096)
);
```

#### Manage tag counts {#manage-tag-counts}

- Measure tag-index and metadata memory growth with production-scale data.
- Encode sensor hierarchies in tag names.
- Avoid designs where every record has a unique tag name (an antipattern).

#### Partition strategy {#partition-strategy}

Limit time-axis TAG queries by `BASETIME`. Do not depend on internal storage objects
or partition names. Manage retention through
[Data Retention Policies](/dbms/operations/admin/policy-data-retention/).

<a id="tag-table-design-lsl-usl"></a>
<a id="original-85-lsl-usl-limits"></a>

<a id="design-lsl-and-usl-limits-ref"></a>

### Design LSL and USL limits {#design-lsl-and-usl-limits}

LSL (Lower Specification Limit) and USL (Upper Specification Limit) define acceptable
value bounds. Setting per-tag bounds in METADATA can reject out-of-range DATA input,
allowing different ingestion quality rules for each tag.

Out-of-range readings are not automatically clamped to the limit. Have the collector record rejected
measurements and reasons, then decide whether to reprocess them.

#### Constraints {#constraints}

- In both Standard and Cluster editions, you can define limit columns at table creation and set values by tag. Both `INSERT` and Append enforce these limits. The `ALTER` exercise below adds limit columns to existing METADATA in Standard Edition.
- Specify `SUMMARIZED` on the third column, which holds the measured value.
- When specifying both limits, the lower limit must be less than or equal to the upper limit. Both endpoints are included. Values satisfying `LSL ≤ value ≤ USL` are accepted.
- Limits do not apply retroactively to readings stored before you set them.

| Lower limit (LSL) | Upper limit (USL) | Range checked |
|---|---|---|
| 100 | 200 | 100 through 200 inclusive |
| 100 | NULL or omitted | Only values at least 100 |
| NULL or omitted | 200 | Only values at most 200 |
| NULL | NULL | Neither limit checked |

#### Supported data types {#supported-data-types}

Limit columns must have the same type as the target __Value__ column. The following covers bounds
for basic numeric types. SUMMARIZED itself also supports JSON, so SUMMARIZED eligibility and numeric
limit configuration are separate requirements.

|Type|Description|Range|Significant digits|
|----|------|-----|----|
|short|Signed 16-bit integer|-32767 ~ 32767|-|
|ushort|Unsigned 16-bit integer|0 ~ 65534|-|
|integer|Signed 32-bit integer|-2147483647 ~ 2147483647|-|
|uinteger|Unsigned 32-bit integer|0 ~ 4294967294|-|
|long|Signed 64-bit integer|-9223372036854775807 ~ 9223372036854775807|-|
|ulong|Unsigned 64-bit integer|0~18446744073709551614|-|
|float|32-bit floating point|-|6[^1]|
|double|64-bit floating point|-|15[^1]|

#### Configure and use LSL/USL {#configure-and-use-lsl-usl}

These CREATE examples show alternatives. Only the main `example` table is used in the subsequent
INSERT and UPDATE exercises. Create any alternative tables separately.

Specify `LOWER LIMIT` (LSL) or `UPPER LIMIT` (USL) on tag metadata columns, either when
creating the TAG table or adding metadata columns.

##### CREATE {#create}

```sql
CREATE TAG TABLE example (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED)
METADATA (
    lsl     INTEGER LOWER LIMIT,
    usl     INTEGER UPPER LIMIT
);
```

You may use both columns or just one. With LSL alone, Machbase checks `Value >= LSL` and leaves
the upper bound open. This has the same effect as setting USL to `NULL`.

```sql
CREATE TAG TABLE example_lower_only (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED)
METADATA (
    lsl    INTEGER LOWER LIMIT
);
```

##### ADD COLUMN {#add-column}

When you use `ADD COLUMN` after inserting data, the default is **NULL**.

```sql
CREATE TAG TABLE example_alter_limits (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED
);

ALTER TABLE example_alter_limits METADATA ADD COLUMN (lsl INTEGER LOWER LIMIT);
ALTER TABLE example_alter_limits METADATA ADD COLUMN (usl INTEGER UPPER LIMIT);
```

As with [CREATE](#create), you can choose to add just one of the two limit attributes.

```sql
CREATE TAG TABLE example_alter_upper (
    tag_id  VARCHAR(50) PRIMARY KEY,
    time    DATETIME    BASETIME,
    value   INTEGER     SUMMARIZED
);

ALTER TABLE example_alter_upper METADATA ADD COLUMN (usl INTEGER UPPER LIMIT);
```

##### INSERT {#insert}

Set LSL/USL values for a specific TAG ID.

```sql
INSERT INTO example metadata VALUES ('TAG_01', 100, 200);
```

<figure class="dbms-figure">
<figcaption>TAG_01 accepts values from 100 through 200</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="The table stores 100, 150, and 200 and rejects 95 and 205 as out of range." viewBox="0 0 760 184" xmlns="http://www.w3.org/2000/svg">
<title>TAG_01 accepts values from 100 through 200</title>
<rect x="20" y="47" width="205" height="65" rx="8" fill="var(--pale)"/>
<rect x="225" y="47" width="310" height="65" rx="8" fill="var(--tint)"/>
<rect x="535" y="47" width="205" height="65" rx="8" fill="var(--pale)"/>
<text x="116" y="31" class="flow-detail">Below limit</text>
<text x="380" y="31" class="flow-label">Valid · both ends included</text>
<text x="643" y="31" class="flow-detail">Above limit</text>
<path d="M38 80 H722" fill="none" stroke="var(--dim)" stroke-width="1"/>
<path d="M225 80 H535" fill="none" stroke="var(--a)" stroke-width="4"/>
<path d="M225 47 V114 M535 47 V114" fill="none" stroke="var(--a)" stroke-width="2" stroke-dasharray="4 4"/>
<circle cx="108" cy="80" r="7" fill="var(--c)"/>
<text x="108" y="137">95</text>
<circle cx="225" cy="80" r="7" fill="var(--a)"/>
<text x="225" y="137">100</text>
<circle cx="380" cy="80" r="7" fill="var(--a)"/>
<text x="380" y="137">150</text>
<circle cx="535" cy="80" r="7" fill="var(--a)"/>
<text x="535" y="137">200</text>
<circle cx="651" cy="80" r="7" fill="var(--c)"/>
<text x="651" y="137">205</text>
<text x="108" y="161" class="flow-detail">ERR-02342</text>
<text x="225" y="161" class="flow-label">LSL</text>
<text x="380" y="161" class="flow-label">In range</text>
<text x="535" y="161" class="flow-label">USL</text>
<text x="651" y="161" class="flow-detail">ERR-02341</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>Below limit</strong><br>Inserting 95 returns ERR-02342.</div>
<div><strong>Valid range</strong><br>The table accepts 100, 150 and 200, including both limits.</div>
<div><strong>Above limit</strong><br>Inserting 205 returns ERR-02341.</div>
</div>
<p>Five attempts store three rows. Resending an invalid reading with the same limits gives the same error.</p>
</figure>

Now insert 95, 100, 150, 200 and 205 for the same tag in order. Rejection of 95 and 205 is intentional.
After each error, continue with the next statement and verify the three rows that remain.

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 95);  -- Failure
```

```text
[ERR-02342: SUMMARIZED value is less than LOWER LIMIT.]
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 100); -- Success (Inclusive)
```

```text
1 row(s) inserted.
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 150); -- Success
```

```text
1 row(s) inserted.
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 200); -- Success (Inclusive)
```

```text
1 row(s) inserted.
```

```sql
INSERT INTO example VALUES ('TAG_01', NOW, 205); -- Failure
```

```text
[ERR-02341: SUMMARIZED value is greater than UPPER LIMIT.]
```

Querying the TAG table shows that only values within the specification range were inserted.

```sql
SELECT * FROM example;
```

```text
TAG_ID                                              TIME                            VALUE       LSL         USL
------------------------------------------------------------------------------------------------------------------------------
TAG_01                                              2023-09-12 09:31:27 923:289:631 100         100         200
TAG_01                                              2023-09-12 09:31:27 929:013:232 150         100         200
TAG_01                                              2023-09-12 09:31:27 939:209:248 200         100         200
[3] row(s) selected.
```

##### UPDATE {#update}

Update LSL/USL column values. These changes do not apply retroactively to existing data.

```sql
UPDATE example metadata SET lsl = 10, usl = 100 WHERE tag_id = 'TAG_01';
```

```text
1 row(s) updated.
```

```sql
SELECT tag_id, lsl, usl FROM example METADATA;
```

```text
TAG_ID                                              LSL         USL
----------------------------------------------------------------------------------------
TAG_01                                              10          100
[1] row(s) selected.
```

##### DELETE {#delete}

Set the LSL/USL values to NULL to remove the limits. Do not drop these columns using `DROP COLUMN`.

```sql
UPDATE EXAMPLE METADATA SET lsl = NULL, usl = NULL WHERE tag_id = 'TAG_01';
```

```text
1 row(s) updated.
```

```sql
SELECT tag_id, lsl, usl FROM example METADATA;
```

```text
TAG_ID                                              LSL         USL
----------------------------------------------------------------------------------------
TAG_01                                              NULL        NULL
[1] row(s) selected.
```

#### Check TRACE logs for LSL and USL violations {#check-trace-logs-for-lsl-and-usl-violations}
Check the latest 20 lines containing `LIMIT_DROP` in `$MACHBASE_HOME/trc/machbase.trc`.

- Command
  ```bash
  grep LIMIT_DROP $MACHBASE_HOME/trc/machbase.trc | tail -n 20
  ```
- The log format is `LIMIT_DROP (TYPE=<UPPER|LOWER>) TABLE=<table_name> TAG=<tag name> <column_name=value ...>`.
  - TYPE=LOWER/UPPER identifies the violated bound.
  - DATETIME uses `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`.
- Sample log entries below the lower limit and above the upper limit
  ```
  [2025-11-29 13:50:34 P-151395 T-126343511537344][QP-INFO] LIMIT_DROP (TYPE=LOWER) TABLE=TAG3 TAG=tag-1  TIME=2020-01-01 00:00:00 000:000:000 VALUE=5.55
  [2025-11-29 13:50:34 P-151395 T-126343511537344][QP-INFO] LIMIT_DROP (TYPE=UPPER) TABLE=TAG3 TAG=tag-1  TIME=2020-01-01 00:00:04 000:000:000 VALUE=30.55
  [2025-11-29 13:50:35 P-151395 T-126344475694784][QP-INFO] LIMIT_DROP (TYPE=LOWER) TABLE=TAG3 TAG=tag-2  TIME=1998-12-24 09:00:00 000:000:000 VALUE=0
  [2025-11-29 13:50:35 P-151395 T-126344475694784][QP-INFO] LIMIT_DROP (TYPE=UPPER) TABLE=TAG3 TAG=tag-2  TIME=1998-12-24 09:00:00 000:000:008 VALUE=45
  ```
- Usage
  - Identify LOWER/UPPER violation times and values by tag.
  - Filter further by TAG/table name with grep to trace specific targets.
- Each line can be about 4 KB long. With many columns, the end may be truncated. Just after startup, the log can show a table ID in place of the name until the metadata cache is ready.

[^1]: [IEEE 754](https://en.wikipedia.org/wiki/IEEE_754)

<a id="correction-duplication-policy-summary"></a>
<a id="tag-table-design-duplication-removal"></a>

### Correction and duplicate policies {#correction-and-duplicate-policies}

Plan correction and deduplication rules during schema design. Decide which value columns may change,
whether to preserve originals in other columns or tables and how to rebuild ROLLUPs afterward.
DATA UPDATE is available only in Standard Edition. For Cluster Edition, plan reingestion and reaggregation.
See [Data correction](/dbms/tables/tag/tag-data-update-correction/#design-correction-tag).

If the same tag/axis value can be inserted repeatedly, decide whether to allow
duplicates, remove them during collection, or use Machbase automatic deduplication.
See [Automatic Deduplication](/dbms/tables/tag/operations-lifecycle/#original-85-duplication-removal)
for configuration and operational validation.

<a id="tag-schema-limitations-summary"></a>

### Constraints and support {#constraints-and-support}

TAG tables are designed for repeated observations and do not support every SQL
feature of ordinary relational tables. Check axis, METADATA, correction, ROLLUP, and
Edition support before implementation. Verify that the design fits the supported
scope and revisit affected decisions if needed. See
[Constraints and Precautions](/dbms/tables/tag/constraints-errors-troubleshooting/#limitations-tag)
for unsupported features and common errors.

<a id="original-85-binary-columns"></a>

## BINARY columns {#binary-columns}

`BINARY(n)` stores fixed-length sensor-frame binary values in TAG tables. TAG
`BINARY` without a length uses 32767 bytes. Specify the required frame size to make
storage and transmission size clear. The length-qualified `BINARY(n)` form cannot
be declared in other table types. Valid lengths are 1–32K-1 (1–32767) bytes.
Binary columns cannot be indexed.

Insert `BINARY` values with explicit binary literals.

### DDL rules {#ddl-rules}

```sql
CREATE TAG TABLE t1(
  name VARCHAR(32) PRIMARY KEY,
  time DATETIME BASETIME,
  frame BINARY(4)
);
```

- Valid lengths satisfy `1 <= n <= 32767` (32K-1).
- Out-of-range lengths, such as `BINARY(0)`, fail at creation.
- `DESC` and table metadata show the declared length in bytes, independently of the display width in hexadecimal. The SQL expression `LENGTH(binary_col)` returns the displayed value length excluding trailing zero padding added to a short input.

### Supported input formats {#supported-input-formats}

The next six lines show **value notation** for `INSERT`. Do not run them as individual statements.
The `t_bin` example below includes complete statements you can run.

```text
X'hex_digits'
x'hex_digits'
B'bit_digits'
b'bit_digits'
O'octal_digits'
o'octal_digits'
```

| Format | Meaning | Unit |
| --- | --- | --- |
| `X'...'`, `x'...'` | Hexadecimal literal | 2 hexadecimal digits = 1 byte |
| `B'...'`, `b'...'` | Binary literal | 8 bits = 1 byte |
| `O'...'`, `o'...'` | Octal literal | 3 octal digits = 1 byte |

Prefixes are case-insensitive.

```sql
CREATE TAG TABLE t_bin (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(4)
);

INSERT INTO t_bin VALUES('hex1', '2024-01-01 00:00:00', X'0A');
INSERT INTO t_bin VALUES('hex2', '2024-01-01 00:00:01', x'00010203');
INSERT INTO t_bin VALUES('bit1', '2024-01-01 00:00:02', B'00001010');
INSERT INTO t_bin VALUES('oct1', '2024-01-01 00:00:03', O'012');
```

`X'0A'`, `B'00001010'` and `O'012'` all represent the 1-byte value `0x0A`.

### Binary literal rules {#binary-literal-rules}

{{< dbms_since "v8.5.1" >}} Supported in Cluster Edition.

{{< dbms_since "v8.5.6" >}} Supported in Standard Edition.

#### Hexadecimal literals {#hexadecimal-literals}

`X'...'` and `x'...'` accept `0-9`, `A-F`, and `a-f`.

```text
X'00'
X'0AFF'
x'abcdef'
```

Use an even number of hexadecimal digits. Every pair represents 1 byte.

#### Binary literals {#binary-literals}

`B'...'` and `b'...'` accept only `0` and `1`.

```text
B'00000000'  -- 0x00
B'00001010'  -- 0x0A
b'11111111'  -- 0xFF
```

The number of bits must be a multiple of 8. Each group of 8 digits is 1 byte.

#### Octal literals {#octal-literals}

`O'...'` and `o'...'` accept only `0-7`.

```text
O'000'  -- 0x00
O'012'  -- 0x0A
o'377'  -- 0xFF
```

Use groups of 3 octal digits. Each 3-digit group must fit in 1 byte, from `000` through `377`.

#### Empty values {#empty-values}

Leave the single quotes empty for a zero-length binary value.

```text
X''
B''
O''
```

### Length limits {#length-limits}

A `BINARY(n)` column accepts at most `n` bytes.

```sql
CREATE TAG TABLE t_limit (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(2)
);

INSERT INTO t_limit VALUES('ok_hex', '2024-01-01 00:00:00', X'0AFF');
INSERT INTO t_limit VALUES('ok_bit', '2024-01-01 00:00:01', B'0000101011111111');
INSERT INTO t_limit VALUES('ok_oct', '2024-01-01 00:00:02', O'012377');
```

Each of the three rows has 2 input bytes. The next **intentional failure** tries to insert 3 bytes.
Expect `ERR-02233`. Run it separately from the valid input.

```sql
INSERT INTO t_limit VALUES('bad_hex', '2024-01-01 00:00:03', X'000102'); -- A 3-byte input fails here.
```

Regardless of input notation, values whose final byte count exceeds the destination `BINARY(n)`
length are rejected. The same rule applies to binary literals, regular strings, legacy `'0x...'`
strings and values copied from another `BINARY` column using `INSERT ... SELECT`.

```sql
CREATE TAG TABLE t_src (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(8)
);

CREATE TAG TABLE t_dst (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    value BINARY(4)
);

INSERT INTO t_src VALUES('k1', '2024-01-01 00:00:00', X'0102030405060708');
```

The destination `t_dst` accepts at most 4 bytes. The following copy also exceeds the length and
raises `ERR-02233`.

```sql
INSERT INTO t_dst SELECT name, time, value FROM t_src; -- Inserting an 8-byte value into BINARY(4) fails.
```

The same destination limit applies to values from `CASE` expressions and views.

### Invalid input {#invalid-input}

Each of these inputs is invalid.

```text
X'0'        -- Odd number of hexadecimal digits
X'0G'       -- G is not a hexadecimal digit.
B'0101'     -- Bit count is not a multiple of 8
B'00000002' -- 2 is not a binary digit.
O'12'       -- Octal digits must come in groups of three.
O'400'      -- Exceeds one byte
X'0102      -- Missing closing single quote
```

In this exercise, both oversized inputs produce the following error on the third column. Syntax
errors such as a missing closing quote may cause an earlier rejection during parsing.

```text
[ERR-02233: Error occurred at column (n): (Invalid insert value.)]
```

### Differences from legacy string input {#differences-from-legacy-string-input}

For compatibility, you can still supply a string such as `'0x...'`. The string form `'0x...'` is
converted to a `BINARY` column value. The SQL binary literals `X'...'`, `B'...'` and `O'...'` specify
binary values explicitly.

Ordinary strings can also be inserted into `BINARY(n)`, but fail if their byte
length exceeds `n`. Prefer explicit binary literals in new SQL for clarity.

`'0b...'`, `'0o...'`, and unquoted `0x...`, `0b...`, `0o...` are not supported
as binary literals.

### Output and tools {#output-and-tools}

- machsql displays uppercase hexadecimal without `0x`. Text output omits the trailing zero padding added to short input.
- In machloader, declare `BINARY(n)` in the schema. Invalid or oversized values cause an error.
- Machbase SQLCLI, ODBC, Java, C# and Node.js drivers use fixed-length buffers for sending and receiving data. The metadata field `LENGTH` gives the length in bytes.

## Clean up examples {#clean-up-examples}

Drop only tables actually created on this page. If you did not execute an
alternative DDL statement, do not run its DROP statement.

```sql
DROP TABLE time_sensor;
DROP TABLE rail_sensor;
DROP TABLE weather_station;
DROP TABLE temperature_sensor;
DROP TABLE thermo_sensor;
DROP TABLE vibration_sensor;
DROP TABLE example;
DROP TABLE example_lower_only;
DROP TABLE example_alter_limits;
DROP TABLE example_alter_upper;
DROP TABLE t1;
DROP TABLE t_bin;
DROP TABLE t_limit;
DROP TABLE t_dst;
DROP TABLE t_src;
```

## Status and schedule columns {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

Keep DATETIME for the measurement instant in BASETIME. Store the inspection DATE and daily start
TIME in separate data or metadata columns.

[Type ranges and constraints](/dbms/sql/types/)
