---
type: dbms
title: READ paths and common options
weight: 30
toc: true
description: Specify a source and an internal object, map column names and types, and return raw bytes or arrays.
nextstep: files/read/formats
aliases:
  - /dbms/dfq/read-options/
  - /dbms-9.0/dfq/read-options/
---

{{< dbms_since "v9.0.0" >}}

The three forms below specify server paths or URIs. The arguments to `READ` are SQL strings. Write **the paths first**,
then put each option in single quotes.

```text
READ('file' [, 'another file' ...] [, 'option=value' ...])
READ('source=file or URI' [, 'option=value' ...])
READ('sources=file1,file2' [, 'option=value' ...])
```

## File arguments and options {#source-list}

For a [stage listing](/dbms/files/stage/listing/#recursive), pass one root or directory ending in
`/`. Use `stage.recursive=true` to descend into subdirectories and `stage.pattern=*.csv` to filter
file names. With neither option, immediate files and directories are listed. Check
[option restrictions](/dbms/sql/syntax/stage-syntax/#directory-options).

For an existing local relative path that starts with `@`, add `./` as in `./@name/file.csv` to distinguish it from a stage reference.

Choose only one input method. Place positional arguments before all `name=value` options. For a
single path containing an equals sign, use `source=`. For multiple addresses, pass signed URL query
strings unchanged.

| Syntax | Behavior |
|---|---|
| `READ('@SYS.PLC_DATA/part-01.csv')` | Read from a [stage](/dbms/files/stage/#path). For paths with `=`, use `source=@SYS.PLC_DATA/day=01/a.csv`. |
| `READ('A')`, `READ('source=A')` | Single input |
| `READ('A','B','format=csv')`, `READ('sources=A,B','format=csv')` | Apply shared options to two files |
| `READ('A,B')`, `READ('source=A,B')` | One path containing a comma |
| `READ('sources="A,B",C')` | Two files, `A,B` and `C` |
| `READ('A','A')` | Duplicate path error |
| `READ('source=A','source=B')`, `READ('A','source=B')`, `READ('A','sources=B,C')` | Conflicting options |

[Supported inputs](/dbms/files/read/multiple-files/#input-methods) · [S3 lists and prefixes](/dbms/files/read/remote-read/s3/#s3-list)
· [SQL input](/dbms/files/read/sql-source/)

## Choose options by task {#pick-options}

For example, given a robot’s operating log as JSON, select just the time and position fields, then
read the timestamp as a SQL date or time type. Add only the conditions you need.

| Order | Selection | Example |
|---|---|---|
| 1. Where is the input? | `source` or positional arguments | Local files, `https://`, `s3://` |
| 2. How should it be interpreted? | `format` and format-specific settings | `format=csv`, `header=true` |
| 3. What should I read? | `target`, `dataset`, `topic` and related options | `target=messages` for MCAP |
| 4. Which columns should I keep? | Select with `project.*` and add with `column.*` | `project.x=pose.x` |
| 5. Which types should be returned? | `type.*` | `type.d=BINARY` or `type.a=DOUBLE[3]` |
| 6. Do I need the full values? | `mode`, `columns` | Check columns with `mode=inspect`, then query with `mode=data` |

Specify input settings as `'name=value'`. Input does not accept a JSON object such as `config={...}`.
The result fields `DATA`, `_META` and `DETAILS` can use JSON. See [Apply paths and aliases to real input](/dbms/files/read/extract/).
For two files without a registered format, see [Check chunk counts and file sizes with RAW](/dbms/files/read/extract/#raw-list).

## Common options {#common-options}

| Option | Default and range | Where it applies and what it means |
|---|---|---|
| source / sources | Required input | A server file, a supported source address or an ordered list of files |
| contract | 1 | Only supported contract versions are allowed |
| format | auto | Select a registered reader. An explicit value pins the reader. |
| profile | Not specified | Fixed settings in name@version form. Repeating a fixed setting can cause a conflict. |
| mode | data | data/list/schema/elements/nodes/raw/inspect |
| columns | native or envelope, depending on the reader | The output form of data and description results |
| target | Default target for this reader | The exact ID returned by list |
| row | Omitted or 0 and above | One original parent row for the explicit target. Its position precedes WHERE and sorting. |
| field | Not specified | The logical path to select. Under elements an array path is required |
| time | A per-mapping value | Time role declared by the reader. Use only for supported formats, not arbitrarily for CSV. |
| axis | 0 on the applicable dense mappings | Select an axis supported by the reader. Arbitrary reshaping is unavailable. |
| view | columns under inspect | Select one of the inspect results provided by the reader |
| describe.mode | data | The READ result mode that inspect describes |
| project.* | Not specified | Map a source field path to an output alias |
| column.* | Not specified | Appends a data.path or a supported meta.key after the existing result |
| source.consistency | best_effort / strong | Source consistency policy |
| source.expected_revision | Not specified | Check the source revision on retrieval |
| source.expected_mapping | Not specified | Checks the reader, the profile, and the effective parsing settings |
| raw.representation | stored | Original bytes or a representation supported by the format. See [Extraction](/dbms/files/read/extract/). |
| raw.chunk_bytes | 65536, 1~1048576 | The chunk byte limit of a raw result |

## Result modes and their conditions {#result-modes-and-their-conditions}

`target` selects **what to read**, `mode` selects **what information to retrieve**, and `columns`
determines **the column layout**. For example, to calculate with a sensor record’s `id` in SQL,
choose regular columns (`native`). Choose `envelope` to examine the source location and structure
together. In this case `DATA` can contain the value, `_META` its description and `_REFS` the information
needed to retrieve it again.

| Mode | Purpose | Key conditions |
|---|---|---|
| data | Regular columns or structure and references | Use the rows and column layout of the selected `target` |
| list | Targets and capabilities | Distinct from a SELECT of the data rows themselves |
| schema | The declared structure | Distinguish source types from native SQL types |
| inspect | A relational description and diagnostics | Applies the input conditions of each view |
| elements | Array elements | Requires an explicit target and an array field |
| nodes | The nodes and paths of the structure | Identify scalars, arrays, objects and the value state |
| raw | Byte chunks | Distinguishes the permitted combinations of stored and logical representations |

Use a field path such as `pose.x` or `items[0]`. To select an original key containing a dot, use `"joint.angle"`.
The whole value is `.`. The numeric object key `"0"` differs from the array index `[0]`. Existing `$`
paths work for compatibility. These examples use SQL-style paths.

## Option names, lists, and precedence {#option-names-lists-and-precedence}

Use exact lowercase names. After interpreting the SQL string, the reader splits an ordinary option
on the first equals sign. Subsequent equals signs and spaces within the value are preserved. Duplicate
or unknown options raise an error. Double any single quote inside a SQL string. For items containing
commas in lists such as names, null_values and sources, use CSV double quotes.

Check precedence among explicit types, fixed profiles and automatic inference for each format.
CSV uses a source column name for type. JSON with project uses an output alias for type. Adjust
the setting when switching between formats. Column-specific date and time formats take precedence
over global formats.

## Types, schema, and values {#types-schema-and-values}

A file’s declared type, such as a NumPy `dtype`, may differ from the type returned to SQL. Automatic
inference chooses result types from the sample read at prepare time. Later values cannot change
those types during execution.

- If later rows contain larger values or a different format, increase the sample size or specify the type explicitly, then prepare the statement again.
- For `SCHEMA_CHANGED`, recheck the [column list](/dbms/files/read/inspect/).
- If the file contents or interpretation settings have changed, see [Check source and mapping changes](/dbms/files/read/operations/#file-changes-and-consistency).

Regular columns have reserved integer values for NULL and result size limits. JSON and VARCHAR
each allow up to 32 KiB, TEXT and BINARY up to 64 MiB each. A format’s record limit or the working
memory limit may apply first. If a value cannot be represented faithfully, see [Structured values and original bytes](/dbms/files/read/extract/)
for alternatives.

## Return a one-dimensional numeric list as an ARRAY {#typed-numeric-array}

For arrays exported by COPY to CSV, TSV, JSON or JSONL, specify the original type and upper bound.
Parquet, HDF5, NPY and NPZ restore both from the file.
[Export and restore numeric arrays](/dbms/files/export/formats/#array-formats)

Select the list with `project.payload=source_field` and set the return type and maximum length
with `type.payload=DOUBLE[65536]`. The actual length and NULL elements are preserved. Nested arrays,
elements that cannot be converted to numbers and lists longer than the declared maximum raise errors.
Check the source, row, field path and element position in the conversion diagnostics.

| Input | Numeric array example |
|---|---|
| CSV and TSV | A JSON numeric array in a cell. Set an array type such as `type.a=DOUBLE[3]` |
| JSON and JSONL | A numeric list. For integers and DECIMAL, state the target numeric type |
| Parquet | One-dimensional numeric LIST |
| LeRobot v3.0 | `project.payload="observation.state"` with `type.payload=DOUBLE[65536]` |
| NPY and NPZ | One-dimensional numeric array in a structured record field |
| HDF5 | A numeric array in a compound, or a variable-length numeric dataset |
| MCAP | A fixed- or variable-length numeric array in a parsed message field |

Download [the exercise SQL and files](/dbms/files/read/analysis-load/#read-storage-join) to confirm.

## Read field bytes as BINARY {#binary-fields}

In Machbase 9.0 Standard Edition, specify `type.output_column=BINARY` or `VARBINARY` to receive
the selected field’s bytes as one BINARY value per row. Omitting the type keeps the usual inference behavior.

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

In the [sample file](/dbms/files/read/#binary-lab), `project.image=data` selects the `data`
field as a column named `image`. `type.image=BINARY` refers to that output name. The first row
contains one JPEG image.

The bytes represent the value after decompression and column decoding. The same number 123 yields
three characters in CSV, whereas HDF5 returns bytes according to the stored type.

| Format | Bytes of the selected value |
|---|---|
| [CSV](/dbms/files/read/formats/csv/#field-bytes), [TSV](/dbms/files/read/formats/tsv/#field-bytes) | Quoting and escapes included |
| [JSON](/dbms/files/read/formats/json/#field-bytes), [JSONL](/dbms/files/read/formats/jsonl/#field-bytes) | Original value token |
| [MCAP](/dbms/files/read/formats/mcap/#byte-sequence) | Message field, attachment or schema data |
| [NPY](/dbms/files/read/formats/npy/#field-bytes), [NPZ](/dbms/files/read/formats/npz/#field-bytes) | dtype width and byte order |
| [HDF5](/dbms/files/read/formats/hdf5/#field-bytes) | File datatype byte order and padding |
| [Parquet](/dbms/files/read/formats/parquet/#field-bytes) | Physical type representation |
| [LeRobot](/dbms/files/read/formats/lerobot/#field-bytes) | Stored path or embedded data |

SQL NULL and missing values yield NULL. A valid zero-byte value yields an empty BINARY. Embedded
and trailing zeros are preserved. [Compare with RAW](/dbms/files/read/extract/#binary-or-raw)
· [Value size and memory](/dbms/files/read/operations/#binary-size)

## Reading array exports {#reading-array-exports}

| Option | Format | Default | Effect |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `arrays_as_columns` | NPZ | false | Combine one-dimensional scalar arrays of equal length by position. This cannot be combined with `array=`. The option also restores numeric arrays written by COPY. |
| `fill_value_as_null` | HDF5 | false | Read a numeric dataset’s explicit `_FillValue` as NULL if the types match. |

[Detailed instructions by output format](/dbms/files/export/formats/) → `out.npz`

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[Convert files with DFQ and DFE](/dbms/files/export/conversion/)

## Choose file column types {#file90}

{{< dbms_version_status "changed" "v9.0.0" >}}

To preserve fractional seconds in a CSV time, specify `type.column_name=TIME`. In Standard Edition,
choose a new file path writable by the server.

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at)
TO FILE '/tmp/doc90_schedule.csv' FORMAT CSV;
SELECT * FROM READ('file:///tmp/doc90_schedule.csv','header=true',
                   'type.enabled=BOOLEAN','type.work_day=DATE','type.starts_at=TIME');
```

The result is `true`, `2024-02-29` and `09:30:00.123456789`. Specify `LOCAL_TIMESTAMP` or `TIMESTAMP WITHOUT TIME ZONE`
for local date and time. Use DATETIME for values with Z or a numeric time zone offset.

If your code previously received BOOL as INTEGER, DATE as DATETIME or TIME as LONG, recheck the
result types in the [migration guide](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90).

### File input and local time {#file-input-and-local-time}

DATETIME auto-detection in files defaults to UTC and honors Z and numeric offsets. It does not infer
region names. `type.ts=LOCAL_TIMESTAMP` preserves local time. Keep the zone separately and apply AT
TIME ZONE to recover an instant.

Per-column dateformat and timestampformat settings override global formats. Explicit formats take
precedence over inference. If day and month order is ambiguous, the type remains VARCHAR. Eight-digit
numbers favor LONG. Supplying a DATE with a time other than midnight or an invalid date can cause
CORRUPT_DATA.

A year read with `dateformat=YYYY` becomes January 1 of that year. DATE supports years 0001–9999.
DATETIME and epoch nanosecond values cannot precede 1970 or exceed the 64-bit range. Reading `12:34:56.123`
as TIME yields `12:34:56.123000000`. SQLCLI returns 45296123000000 for SQL_C_MACHBASE_TIME_NS.
In an envelope, nanoseconds_since_midnight is a numeric string.

## Read errors during loading {#read-errors-during-loading}

In CSV and TSV, `on_error=skip` skips rows with column count or value conversion errors when the
record boundaries can be identified. In [Find a missing row](/dbms/files/read/troubleshooting/#csv-rejected-row),
compare `view=rejects` with load diagnostics. To handle an oversized destination column value or
duplicate key, specify an [ON ERROR policy](/dbms/sql/syntax/validate/#policy).
