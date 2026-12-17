---
type: docs
title: '12.3 Common READ Usage'
weight: 30
toc: true
aliases:
  - /dbms-9.0/dfq/read-options/
---

{{< dbms_since "v9.0.0" >}}

Each option is passed as a `'name=value'` SQL string. Do not confuse a JSON object of input settings
with the DATA, _META, and DETAILS JSON representations in the result. A `config={...}` input is not
allowed.

```text
READ('file' [, 'additional file' ...] [, 'option=value' ...])
READ('source=file or URI' [, 'option=value' ...])
READ('sources=file1,file2' [, 'option=value' ...])
```

## File arguments and options {#source-list}

Choose one input form. Put positional paths before all `name=value` options. Use `source=` for one
path containing an equals sign. In URL lists preserve each signed query string.

| Syntax | Behavior |
|---|---|
| `READ('A')`, `READ('source=A')` | Single input |
| `READ('A','B','format=csv')`, `READ('sources=A,B','format=csv')` | Two files with shared options |
| `READ('A,B')`, `READ('source=A,B')` | One path containing a comma |
| `READ('sources="A,B",C')` | Two files named `A,B` and `C` |
| `READ('A','A')` | Duplicate path error |
| `READ('source=A','source=B')`, `READ('A','source=B')`, `READ('A','sources=B,C')` | Conflicting options |

[Supported inputs](../multiple-files/#input-methods) · [S3 lists and prefixes](../remote-read/s3/#s3-list) · [SQL input](../sql-source/)

## Common Options

| Option | Default and range | Where it applies and what it means |
|---|---|---|
| source / sources | Required input | A server file, or a supported source address and an ordered file list |
| contract | 1 | Only supported contract versions are allowed |
| format | auto | Selects a registered reader. An explicit value pins that reader |
| profile | Not specified | The fixed settings of name@version. Re-specifying an already fixed setting can conflict |
| mode | data | data/list/schema/elements/nodes/raw/inspect |
| columns | native or envelope, per reader | The output form of data and description results |
| target | The reader's default target | The exact ID returned by list |
| row | Not specified, 0 or more | One original parent row of an explicit target. Not an ordinal after WHERE or sorting |
| field | Not specified | The logical path to select. Under elements an array path is required |
| time | A per-mapping value | The time role the reader declares. Do not apply it arbitrarily to CSV and the like |
| axis | 0 on the applicable dense mappings | The reader's axis selection. Not an arbitrary reshape feature |
| view | columns under inspect | Selects among the inspect results the reader provides |
| describe.mode | data | The READ result mode that inspect describes |
| project.* | Not specified | Binds a declared original field path to an alias and composes the output |
| column.* | Not specified | Appends a data.path or a supported meta.key after the existing result |
| source.consistency | best_effort / strong | The source consistency policy |
| source.expected_revision | Not specified | Checks the source revision on a re-query |
| source.expected_mapping | Not specified | Checks the reader, the profile, and the effective parsing settings |
| raw.representation | stored | The source, or a per-format supported representation. See [Extraction](../extract/) |
| raw.chunk_bytes | 65536, 1~1048576 | The chunk byte limit of a raw result |

## Result Modes and Their Conditions

| Mode | Purpose | Key conditions |
|---|---|---|
| data | Native columns or an envelope | Applies the return contract of the selected target |
| list | Targets and capabilities | Distinct from a SELECT of the data rows themselves |
| schema | The declared structure | Distinguishes source types from native SQL types |
| inspect | A relational description and diagnostics | Applies the input conditions of each view |
| elements | Array elements | Requires an explicit target and an array field |
| nodes | The nodes and paths of the structure | Distinguishes scalar, array, and object, and the value state |
| raw | Byte chunks | Distinguishes the permitted combinations of stored and logical representations |

Write a field path as `pose.x` or `items[0]`, and an original key containing a dot as
`"joint.angle"`.
The whole value is `.`. The numeric object key `"0"` and the array index `[0]` are different. The
existing `$` paths are accepted for compatibility, while the examples prefer the SQL-style paths.

## Option Names, Lists, and Precedence

Write names exactly, in lower case. An ordinary option is split at the first equals sign after the
SQL string is parsed, and later equals signs and whitespace inside the value are preserved.
Duplicate and unregistered options are errors.
Double a single quote inside a SQL string. When a list item of names, null_values, or sources
contains a comma, use CSV double quoting.

Check per format the precedence among explicit types, a fixed profile, and automatic inference.
CSV's type is based on the source input column, while JSON's type under project is based on the
output alias, so do not copy one to the other.
A per-column date or timestamp format takes precedence over the common one.

## Types, Schema, and Values

The original dtype and logical type differ from the SQL carrier. Automatic inference is fixed from
the sample taken at prepare time, and the metadata is never changed quietly because a new value
appeared during execution. Enlarge the sample or state the type, then prepare again. A change in
data values, a change in structure, and a change in the source revision or mapping are different
concepts. On SCHEMA_CHANGED, check the structure again and prepare the statement anew.

The reserved NULL values of native integers, the 32 KiB of JSON, the 32 KiB of VARCHAR, the 64 MiB
of TEXT and BINARY, and each reader's record and task budgets all apply together. For an original
value that native cannot represent, check the supported envelope and raw paths; an error is never
replaced with an arbitrary NULL or a truncated value.

## Returning a One-Dimensional Numeric List as an ARRAY {#typed-numeric-array}

For arrays exported by COPY to CSV, TSV, JSON or JSONL, specify the original type and upper bound.
Parquet, HDF5, NPY and NPZ restore both from the file.
[Export and restore numeric arrays](../../dfe/formats/#array-formats)

Select the list with `project.payload=source_field` and set the return type and bound with
`type.payload=DOUBLE[65536]`. The list's actual length and element NULLs are preserved. A nested
array, an element that cannot be converted to a number, and a list longer than the declared maximum
are errors. Check the source, row, field path, and element position in the conversion diagnostics.

| Input | Numeric array example |
|---|---|
| CSV and TSV | A JSON numeric array in a cell. Set an array type such as `type.a=DOUBLE[3]` |
| JSON and JSONL | A numeric list. For integers and DECIMAL, state the target numeric type |
| Parquet | A one-dimensional numeric LIST |
| LeRobot v3.0 | `project.payload="observation.state"` with `type.payload=DOUBLE[65536]` |
| NPY and NPZ | A one-dimensional numeric array in a structured record field |
| HDF5 | A numeric array in a compound, or a variable-length numeric dataset |
| MCAP | A fixed- or variable-length numeric array in a parsed message field |

Download [the exercise SQL and files](../analysis-load/#read-storage-join) to confirm.

## Read field bytes as BINARY {#binary-fields}

In Machbase 9.0 Standard Edition, set `type.column=BINARY` or `VARBINARY` to receive the selected
field as one BINARY value per row. Omit the type for normal type inference.

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

In the [sample file](../#binary-lab), `project.image=data` selects field `data` as column `image`.
Use this output name in `type.image=BINARY`. The first row contains one JPEG.

Bytes correspond to the value after decompression and column decoding. The number 123 may occupy
three text bytes in CSV, while HDF5 follows the stored datatype.

| Format | Bytes returned |
|---|---|
| [CSV](../formats/csv/#field-bytes), [TSV](../formats/tsv/#field-bytes) | Quoting and escapes included |
| [JSON](../formats/json/#field-bytes), [JSONL](../formats/jsonl/#field-bytes) | Original value token |
| [MCAP](../formats/mcap/#byte-sequence) | Message field, attachment or schema data |
| [NPY](../formats/npy/#field-bytes), [NPZ](../formats/npz/#field-bytes) | dtype width and byte order |
| [HDF5](../formats/hdf5/#field-bytes) | File datatype byte order and padding |
| [Parquet](../formats/parquet/#field-bytes) | Physical type representation |
| [LeRobot](../formats/lerobot/#field-bytes) | Stored path or embedded data |

SQL NULL and missing values yield NULL. A valid zero-byte payload yields an empty BINARY. Embedded
and trailing zeros are preserved. [Compare with RAW](../extract/#binary-or-raw) ·
[Size and memory](../operations/#binary-size)

## Reading array exports

| Option | Format | Default | Effect |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | Convert all NaNs to SQL NULL before type conversion, including genuine NaNs. |
| `arrays_as_columns` | NPZ | false | Join equal-length 1-D scalar arrays by index. Cannot be combined with `array=`. Also restores numeric arrays exported by COPY. |
| `fill_value_as_null` | HDF5 | false | Apply the explicit, same-type `_FillValue` of a numeric dataset. |

[13.4 Output formats](/dbms/dfe/formats/) → `out.npz`

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

## Choose file column types {#file90}

{{< dbms_version_status "changed" "v9.0.0" >}}

Use `type.column=TIME` to keep fractional seconds when reading CSV. On Standard Edition, choose an
unused path writable by the server.

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at)
TO FILE '/tmp/doc90_schedule.csv' FORMAT CSV;
SELECT * FROM READ('file:///tmp/doc90_schedule.csv','header=true',
                   'type.enabled=BOOLEAN','type.work_day=DATE','type.starts_at=TIME');
```

Expect `true`, `2024-02-29` and `09:30:00.123456789`. Specify `LOCAL_TIMESTAMP` or `TIMESTAMP
WITHOUT TIME ZONE` for local date and time. Read values with Z or an offset as DATETIME.

Check result types in older code expecting INTEGER for BOOL, DATETIME for DATE or LONG for TIME.
[Migration](../../reference/support-scope-constraints/compatibility-version/#upgrade90)

### File input and local time

DATETIME auto-detection in files defaults to UTC and honors Z and numeric offsets. It does not infer
region names. `type.ts=LOCAL_TIMESTAMP` preserves local time. Keep the zone separately and apply AT
TIME ZONE to recover an instant.

Column dateformat and timestampformat options override global formats, which override inference.
Ambiguous day/month order stays VARCHAR. Eight-digit numbers favor LONG. Invalid dates and
non-midnight DATE values can cause CORRUPT_DATA.

With `dateformat=YYYY` a year maps to January 1. DATE supports years 0001–9999. DATETIME and epoch
nanoseconds reject pre-1970 instants and 64-bit overflow. TIME reads `12:34:56.123` as
`12:34:56.123000000`. SQLCLI SQL_C_MACHBASE_TIME_NS yields 45296123000000. The envelope represents
nanoseconds_since_midnight as a numeric string.

## Read errors during loading

CSV and TSV `on_error=skip` skips recoverable reader errors.
For target length violations or duplicate keys, set the [ON ERROR policy](../../reference/sql/syntax/validate/#policy).
