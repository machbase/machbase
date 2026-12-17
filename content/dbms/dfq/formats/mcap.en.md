---
type: docs
title: '12.4.8 MCAP'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfq/formats/mcap/
---

{{< dbms_since "v9.0.0" >}}

Selects the messages, topics, schemas, attachments, and metadata inside a file. The sample has 5 JSON
messages on the /sensor topic, with id and v in their bodies.

To [read multiple files](../../multiple-files/#format-rules), list each URI using the same scheme. Globs apply only to plain paths.
When expanding messages from one topic into columns, check field types across files.

## Exercise Setup

Unpack [the exercise file bundle](/assets/dbms-9.0/dfq/samples.zip) into `/srv/dfq` on **the DB
server**.
If your path differs, replace `/srv/dfq` in the SQL with the actual server path. For connection and
privilege setup, see [Getting Started](../../getting-started/). Every SQL statement uses the same
input with no separate preparation command.
In the sensor sample id runs 1 to 5 and v is id×10, so COUNT=5, SUM(id)=15, and SUM(v)=150.
The LeRobot sample is separate from this sensor file.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| Selecting a topic and querying numeric fields | `format`, `topic` | [Example 1](#example-1) |
| Querying the body together with the log time | `format`, `topic`, `column.time_ns`, `column.seq` | [Example 2](#example-2) |
| Projecting selected message fields | `format`, `topic`, `project.key`, `project.reading`, `type.reading` | [Example 3](#example-3) |
| Inspecting a message as an envelope | `format`, `topic`, `columns`, `target`, `row` | [Example 4](#example-4) |
| Exploring the topic list and the schemas | `format`, `target`, `mode` | [Example 5](#example-5) |
| Checking the columns and SQL types | `format`, `topic`, `mode`, `view` | [Example 6](#example-6) |
| Reading the raw payload in small chunks | `format`, `topic`, `target`, `row`, `mode`, `raw.representation`, `raw.chunk_bytes` | [Example 7](#example-7) |
| Count messages in a topic | `topic`, `COUNT(*)` | [Counting examples](#count-messages) |
| Read a byte array as one value | `project.d=data`, `type.d=BINARY` | [Four-byte sample](#byte-sequence) |
| Save JPEG and PNG files | `target=attachments` or `topic` | [Image lab](#mcap-images) |

## The File and the Query Target

```text
sensor.mcap
 └─ channel: /sensor
     ├─ message 0: sequence=0, log_time=1000000000 → {id:1,v:10}
     ├─ message 1: sequence=1, log_time=1000000001 → {id:2,v:20}
     └─ ... 5 messages

 topic=/sensor                    → native id/v
 target=messages + row=0          → the first message
 raw.representation=message_bytes → the raw payload of the first message
 mode=raw (stored)                → the MCAP file itself
```

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `topic` | Not specified | The string and type rules described below | The exact, case-sensitive MCAP topic name |
| `decode` | Not specified | none,auto | The explicit message parsing policy. Distinct from an automatic native query with it omitted  · [Omitted and explicit options](#count-decode) |
| `sensor` | Not specified | points,pixels,joints | Selects the parsed points, pixels, or joints array |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY | The SQL type per column. Put the column name in place of *  [Read byte arrays](#byte-sequence) |
| `filename` | false | true / false | Adds a column with the source file name |
| `union_by_name` | true | true / false | The column-combining policy across several inputs. Check the per-reader constraints below |
| `on_error` | error | error | How to handle conversion errors in recoverable, complete rows. Not a way to ignore corruption wholesale |
| `max_uncompressed_bytes` | 1073741824 | 1~9223372036854775807 | The decompressed byte limit for a selected compressed chunk or member |
| `max_spool_bytes` | 4294967296 | 1~9223372036854775807 | The spool byte limit per execution |
| `parallel` | auto | auto / false (sequential execution) | The execution policy. Check the supported combinations below |
| `threads` | Not specified | 1~32 | The upper bound on workers. Some readers create no parallel workers |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in native queries are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

topic is an exact, case-sensitive name. Selecting a topic and omitting decode receives the parsable
body as native fields. Check separately the result shape of the common message rows under an explicit
decode=auto. message_bytes is the message payload, while payload_bytes is the raw data of schemas and
attachments. parallel=true is not supported.

## Option Combination Examples

<a id="example-1"></a>

### 1. Selecting a Topic and Querying Numeric Fields

Parses the body of the selected JSON messages into native columns.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor') ;
```

Returned columns: `N`, `TOTAL`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[Download SQL](/assets/dbms-9.0/dfq/mcap/01.sql)

<a id="example-2"></a>

### 2. Querying the Body Together with the Log Time

The log time and a time contained in the body are separate things.

```sql
SELECT id,v,time_ns,seq
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'column.time_ns=meta.mcap.log_time',
 'column.seq=meta.mcap.sequence') ORDER BY id LIMIT 3;
```

Returned columns: `id`, `v`, `time_ns`, `seq`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| id | v | time_ns | seq |
| --- | --- | --- | --- |
| 1 | 10 | 1000000000 | 0 |
| 2 | 20 | 1000000001 | 1 |
| 3 | 30 | 1000000002 | 2 |

[Download SQL](/assets/dbms-9.0/dfq/mcap/02.sql)

<a id="example-3"></a>

### 3. Projecting Selected Message Fields

Projects only the parsable fields of the selected topic.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'project.key=id',
 'project.reading=v',
 'type.reading=DOUBLE') ORDER BY key LIMIT 3;
```

Returned columns: `key`, `reading`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| key | reading |
| --- | --- |
| 1 | 10.0 |
| 2 | 20.0 |
| 3 | 30.0 |

[Download SQL](/assets/dbms-9.0/dfq/mcap/03.sql)

<a id="example-4"></a>

### 4. Inspecting a Message as an Envelope

Inspects the logical structure of the body row by row.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'columns=envelope',
 'target=messages',
 'row=0') ;
```

Returned columns: `DATA`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| DATA |
| --- |
| {"id":1,"v":10} |

[Download SQL](/assets/dbms-9.0/dfq/mcap/04.sql)

<a id="example-5"></a>

### 5. Exploring the Topic List and the Schemas

Reads the file's topic list instead of the message bodies.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'target=topics',
 'mode=data') ;
```

Returned columns: `SOURCE`, `CHANNEL_ID`, `TOPIC`, `SCHEMA_ID`, `SCHEMA_NAME`, `MESSAGE_ENCODING`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| SOURCE | CHANNEL_ID | TOPIC | SCHEMA_ID | SCHEMA_NAME | MESSAGE_ENCODING |
| --- | --- | --- | --- | --- | --- |
| /srv/dfq/sensor.mcap | 1 | /sensor | 1 | Sensor | json |

[Download SQL](/assets/dbms-9.0/dfq/mcap/05.sql)

<a id="example-6"></a>

### 6. Checking the Columns and SQL Types

Checks the returned columns for a given topic selection.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

Returned columns: `COLUMN_NAME`, `SQL_TYPE`. Returned rows: 2.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

[Download SQL](/assets/dbms-9.0/dfq/mcap/06.sql)

<a id="example-7"></a>

### 7. Reading the Raw Payload in Small Chunks

These are the original message payload bytes, not a JSON representation. Reassemble them in _OFFSET
order.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'target=messages',
 'row=0',
 'mode=raw',
 'raw.representation=message_bytes',
 'raw.chunk_bytes=16') ;
```

Returned columns: `_SOURCE`, `_TARGET`, `_ROW`, `_FIELD`, `_OFFSET`, `_LENGTH`, `_TOTAL_SIZE`, `_LAST`, `_CONTENT`, `_META`. Returned rows: 2.

[Download SQL](/assets/dbms-9.0/dfq/mcap/07.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap',
 'format=mcap',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/mcap/08.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/bad.mcap',
 'format=mcap');
```

Expected error: `CORRUPT_DATA`. A corrupted file is not a normal empty result. Check the source
format and the file contents.

[Download the error SQL](/assets/dbms-9.0/dfq/mcap/09.sql)

## Detailed Rules for Types, Structure, and Representation

An MCAP file is a recording that holds messages on several topics. Open the file first, confirm a name
in the topic list, then specify that topic to read the message fields as SQL columns.

The file diagram and examples 1–7 use the supplied sensor.mcap.
For another file, use its actual topic and column names. The default listing does not decode
message bodies; specifying only topic decodes supported bodies into field columns.

### Checking the Messages in the File First

Reading with no options gives **one row per message**. It does not parse the message bodies and returns
the topic, times, types, and a reference for querying the source. The file can be explored even when
several topics are mixed or some types have no decoder. The format is detected automatically from the
content, and can be pinned with `'format=mcap'` when needed. `profile=mcap.standard@1` likewise pins
only the format and does not pin the topic or the message schema.

The output is in the order recorded in the file. Do not assume `LOG_TIME` increases. When you need
chronological order, use a SQL `ORDER BY LOG_TIME`. Several files are likewise read in the requested
source order and are not merged chronologically.

The supplied sensor.mcap contains five JSON messages on /sensor.
A serialized message payload is different from the raw bytes of the whole MCAP file.
Each example above includes the results expected from its SQL.

In the default query the `DATA` is NULL and the status is `NOT_DECODED`. That does not mean the source
message value is NULL. The source payload can be read through `_REFS`.

### Choosing a Topic to Query Its Fields as Columns

Check the topic list first.

Specifying only `topic=` returns the top-level fields of the supported messages as SQL columns.

This exercise contains id=1 through 5 and v=10 through 50; both columns are LONG. Strings come back as TEXT, and nested objects and arrays as TEXT columns holding canonical JSON.
The SQL types are fixed at the prepare stage; nothing is returned as JSON because the first row was
small and then switched to TEXT later. The TEXT limit is 64 MiB in UTF-8 bytes.

A topic name is an exact, case-sensitive name. `/joint_states` and `joint_states` are never treated as
the same name. Real public samples include topics with no leading `/`, such as
`io_teleop/joint_states`.

To alias all the columns, use `names=`. The list order is the original column order and the count must
match.

When incompatible schemas are mixed on the same topic, a native query is a `SCHEMA_CHANGED` error. Even
with the same field names, a differing array length or nested field type can be incompatible. For mere
differences in comments, defaults, or type name aliases, the actual type structure is compared.

### Querying Only the Small Fields of a Large Image

A large byte array is also represented as canonical JSON in the default TEXT, but a JSON number array
can be larger than the original byte array. Specifying only the fields you need with `project` reduces
the output size and the working memory. Query a value beyond 64 MiB through the raw and canonical
chunks.

A string column can be described as TEXT. When an existing SQL function such as MIN requires a VARCHAR
argument, convert it first to a length comfortably larger than the actual values. For example, a format value of jpeg requires room for four characters.

The `format` of a `CompressedImage` and the compressed image bytes can be queried, but decoding JPEG or
PNG into pixels is outside the support scope.

### Seeing the Parsed Result Alongside the Full Listing

`decode=auto` parses the content of the supported messages while keeping the default common columns.
Used together with `topic=/sensor`, it returns only that topic, with the common columns.

An unsupported message or a malformed body does not block the default listing or a raw byte query.
`decode=auto` provides a per-message status and reason. A failure in a native field query or in an
explicitly requested sensor interpretation, by contrast, returns an error. Container structure, CRC,
I/O, memory, and cancellation errors are not hidden behind a message status.

The status path for the common columns is `_META.mcap`. Under `columns=envelope`, which requests the
usual common READ envelope, the same MCAP extension information lives in `_META.extensions.mcap`.

### The SQL Types of DATA and the Native Columns

Returning something as TEXT still keeps its original logical kind, source type, and array shape.
Reading an array as TEXT, for instance, does not turn the original array into a string type in
`_META.types`.

When you need the existing JSON SQL type, state it. The `obj` in the fixed material below is a small
object.

`type.field=...` takes precedence over the automatic choice. For a renamed project column, state it on
the alias, as in `project.payload=obj` with `type.payload=JSON`. The explicit types for a logical DATA
are TEXT and JSON. JSON is 32,768 bytes and TEXT is 67,108,864 bytes.
The actual SQL types and column sizes can be checked with `mode=inspect, view=columns`.

### Extracting a JSON Field from inside TEXT

MCAP TEXT objects and arrays accept JSON_EXTRACT, JSON_EXTRACT_STRING, JSON_EXTRACT_TEXT,
JSON_EXTRACT_INTEGER, and JSON_EXTRACT_DOUBLE.

For example, selecting an array can return [1,2,true] as serialized TEXT. `JSON_EXTRACT_TEXT` returns the content of a JSON
string with the quotes removed, and serialized JSON for objects and arrays. Malformed JSON and a
non-existent path are errors. `JSON_EXTRACT_STRING` returns NULL for a missing path as before.
Exceeding the output limit of a string-returning function is an error and is not turned into an
automatic reference.

The return limits of the two existing VARCHAR functions do not grow just because they accept TEXT
input. INTEGER and DOUBLE keep their existing numeric conversion ranges, and the scope has not been
widened so that every JSON numeric function extracts the large integer sources READ preserved with
full precision.

### Telling NULL, Empty Values, and an Internal NUL Apart

nodes omits the DATA of an object or array and returns the child nodes separately. Do not apply the
object and array representations in native queries to a nodes container row.

The existing NULL behavior of an explicit JSON is kept. A JSON null in the common messages DATA is SQL
NULL, while a scalar JSON null under envelope, elements, and nodes is represented as the `null` JSON
bytes.

The new `JSON_EXTRACT_TEXT` preserves a NUL inside a JSON string, counting it in the length. The
For example, a JSON string containing a, NUL, and b has a length of 3 bytes. The string handling of the
existing `JSON_EXTRACT` and `JSON_EXTRACT_STRING` is unchanged, so for this input they return the 1
byte before the NUL. The internal-NUL error policy for reading an MCAP string directly as native TEXT
is kept.

In a client such as the CLI or JDBC too, use the returned length when reading a value containing a
NUL.
TEXT input support applies to the five functions above and does not imply widened support in the other
JSON functions.
Numeric conversion of strings follows the existing rules as well. `JSON_EXTRACT_DOUBLE`, for example,
converts the string `bad` to 0.0 but can return NULL on an exponent range error, so do not use it as a
function for validating numeric strings.

### Exploring Schemas, Attachments, and Metadata

- `topics` gives one row per channel and `schemas` one row per schema ID. The same definition repeated
  in the Summary is not emitted twice.
- A schema's `DATA` provides the representable UTF-8 source as a JSON string. Query a binary schema or
  a large source through a reference.
- Attachments return their description and size, and the actual content is queried as the raw
  payload.
- Metadata returns a row per key and value of the original record.

A file `DESC` describes the common columns of the default, option-free query.

Check the field types of a particular topic as follows.

The `DETAILS` of `mode=schema` is a fixed JSON column READ generates. `type.details=json` does not set
the type of that column but looks for a column named details in the source MCAP data, so without such
a column it raises `MCAP type.* names an absent output column`.
Do not put a type option in a DETAILS query.

Omitting the topic describes the schema of the default common message columns. When a field definition
exceeds the SQL JSON cell limit, a reference for reading the whole definition is returned in DETAILS'
type.locator.
Read the whole definition with the locator's raw_canonical re-query SQL. When you need only the column
names and SQL types per field, the inspect and columns above are simpler.

### Reaching Nested Fields and Sensor Arrays

`row=` is the **0-based message ordinal** within the result of the selected target and topic.
Distinguish it from MCAP's `SEQUENCE` value or a timestamp. Across several files it is the ordinal over
the whole selected result. Use the usual READ SQL-style path in `field=`.

Check the size of a selected array by specifying the row and reading dimensions. An empty array returns
an axis of extent 0, and a scalar returns no axis.

The `_META.types` of an envelope uses the source field paths. Giving a SQL column alias does not change
the source path. When the field annotations of a wide object exceed the working limit, the annotation
of the whole object is returned instead of the individual field annotations, and
`root_only_size_limit` is shown in `_META.extensions.mcap.type_coverage`.
The shape of an explicitly selected array is provided separately from that abbreviation.

To view a sensor's stored array as actual point, pixel, or joint objects, specify `sensor=`.
It requires `decode=auto`, `target=messages`, and an explicit `row=`.

For example, a PointCloud2 message may hold two points, `{x:1,y:2,z:3,intensity:0.5}` and
`{x:2,y:4,z:6,intensity:0.5}`. Storage padding is not read as a point attribute. The pixels of the
first mono8 Image are 1 and 2. The first JointState has the names left and right with positions 0.5
and 1.0, while velocity and effort are empty in the source.

PointCloud2 uses the original `fields` names, offsets, datatypes, and counts along with the point and
row strides. Do not assume x, y, and z exist. Image pixels are row-major, and several channels are
returned in the raw encoding order. An empty selected array in a JointState appears as NULL in the
per-joint values and leaves information in the metadata that the original array was empty.

Pixel interpretation supports `mono8`, `mono16`, `rgb8`, `bgr8`, `rgba8`, `bgra8`, `16UC1`, and
`32FC1`. Other encodings still preserve the message fields and the raw data.

### Reading Raw Bytes and Large Values in Chunks

For example, a 20-byte payload read in 7-byte chunks is split into 7, 7, and 6 bytes. `_OFFSET` is a
**position within this returned byte stream**. Do not confuse it with a physical offset inside a
compressed MCAP file.
A raw query is possible even when the message body cannot be parsed. `message_bytes` targets the whole
message and does not mean extracting the serialized bytes of an arbitrary sub-`field`.

The default TEXT limit is 64 MiB and the explicit JSON limit is 32 KiB. A native or project value
beyond the TEXT limit is a `LIMIT_EXCEEDED` error, while the common and logical DATA use the existing
reference paths. Exceeding the native or project limit of an explicit JSON is an error too. Read larger
values through the chunk query above. NaN and Infinity cannot be expressed as JSON numbers, so a
canonical conversion returns an explicit error and offers the raw message bytes as the alternative. The
padding and IEEE bits contained in the raw bytes are kept as they are.

### Re-Querying the Same Source and the strong Snapshot

READ_SQL is directly executable. If READ_TOKEN is issued, follow the
[common READ replay procedure](../../inspect/) using the actual returned token.

`_REFS` holds query arguments and example SQL as well. The operation name for a raw message is
`raw_message`, for schema and attachment sources `raw_payload`, and for canonical JSON
`raw_canonical`. A reference keeps the source set, topic, target, row, field, representation, explicit
types, and the mapping and source guards.

The automatic TEXT policy is part of the mapping fingerprint. A token issued under the earlier JSON
default policy, or a `source.expected_mapping` that differs from the new policy, is rejected with a
`MAPPING_CHANGED` error. An old mapping is never accepted as is with only the output type quietly
changed. Issue a fresh reference in the current environment, and state `type.field=JSON` when you need
the JSON type.

`source.consistency=strong` uses a snapshot of the selected source set.

- The remaining rows of an open execution, and rescans within the same execution, read the pinned
  snapshot.
- The next execution, or a re-query through an issued reference, checks the originally selected files
  for changes and deletion.
- Do not mix a file added to the glob later into the source set of an existing prepared statement or
  reference. A new, independent READ can include the new file.

### Support Scope and Limits

The 64 MiB is the representation limit of a single result cell and is separate from the query memory
budget. Not only the result cell but the input, the parsing DOM, the serialization buffers, and the
other columns all draw on `MAX_QPX_MEM`, so even a value under 64 MiB can fail when the query budget
is short. Budget, I/O, and cancellation errors are not hidden behind a reference row.

When reading large values, as in a test, the session budget can be stated explicitly. The value below
is 512 MiB and is not a figure that guarantees sufficient memory for every file and query.

A ROS2 integer can collide with a native type's reserved SQL NULL value. The INT64 minimum
`-9223372036854775808`, for instance, is LONG's reserved NULL value, and the UINT64 maximum
`18446744073709551615` is ULONG's. The original number is reported as an error rather than quietly
turned into NULL. To read such values too, change the type explicitly.

Ordinary int64 and uint64 fields are read as LONG and ULONG respectively, and when you need the full
integer range including the reserved values, use `type.column=DECIMAL(20,0)`. Time metadata is returned
as DECIMAL(20,0) from the outset and so keeps the full uint64 range. Where native representation is
limited — an internal NUL in a string, a large JSON, a non-finite real — use the raw and envelope
paths.

## Returning a Numeric Array

Selects a supported fixed- or variable-length numeric array field from a parsed message.
State the return type as, for example, `type.payload=DOUBLE[65536]`. For how a nested array or an
input beyond the declared bound is handled, see
[READ's numeric list conversion](../../read-options/#typed-numeric-array).


### Read a ROS 2 byte sequence {#byte-sequence}

Extract the [sample](/assets/dbms-9.0/dfq/frame.zip) into `/tmp` on the DB server. The `data` field on topic `/frame` is `uint8[]`. Its first message carries four bytes and the other 200 carry 4,000 each. Adjust the paths if needed.

To count messages, see [topic counts](#count-messages). Both exercises use the same `frame.mcap` file.

| `type.d` | First message |
|---|---|
| Omitted | JSON number list `[255,216,255,224]` as TEXT |
| `BINARY`, `VARBINARY` | Four bytes displayed as `FFD8FFE0` in machsql |
| `DOUBLE[16]` | Numeric ARRAY with limit 16 and actual length 4 |

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data') LIMIT 1;
```

`project.d=data` selects the `data` field and `type.d=BINARY` returns one BINARY value per row. The
first four bytes imitate a JPEG prefix. Use the [image lab](#mcap-images) for complete images.

```sql
SELECT d
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=BINARY'
)
LIMIT 1;

SELECT LENGTH(d) AS bytes, TO_HEX(d) AS hex_value
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=VARBINARY'
)
LIMIT 1;

SELECT COUNT(*) AS cnt, MIN(LENGTH(d)) AS min_bytes,
       MAX(LENGTH(d)) AS max_bytes, SUM(LENGTH(d)) AS total_bytes
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=BINARY'
);
```

`LENGTH` returns 4 and `TO_HEX` returns `FFD8FFE0`. The aggregate covers the entire topic.

| cnt | min_bytes | max_bytes | total_bytes |
|---:|---:|---:|---:|
| 201 | 4 | 4000 | 800004 |

ROS 2 CDR preserves the stored byte order of `uint8[]`, `byte[]`, fixed arrays, scalars and nested
records. Leading field alignment, outer length prefixes and the terminator of a single string are
excluded. Internal padding and trailing zeros in byte arrays are preserved.

JSON messages follow the [JSON token rules](../json/#field-bytes). Schema and attachment `DATA`
returns stored content. For a whole message, use [RAW](../../extract/#binary-or-raw).

### Clients without variable-length ARRAY support {#array-client}

Use `LIMIT 1` to inspect only the first message. For the whole file set the bound to at least 4,000
to cover the longest input.

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

A query that works in machsql can fail if the application driver cannot decode variable-length
results. Extract the first element on the server to receive the scalar 255.

```sql
SELECT ARRAY_AT(d, 0) AS first_byte FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

Use this cast only when every selected row has four elements. It returns `[255,216,255,224]` for the
first message. The rest of the file has different lengths.

```sql
SELECT CAST(d AS DOUBLE[4]) AS four_bytes FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

[Check the client](../../clients/#variable-array) · [Read statistics](../../operations/#source-bytes)

## Count messages in a topic {#count-messages}

In Machbase 9.0 Standard Edition, use `COUNT(*)` with `decode` omitted when you need only the number
of messages in a topic.

[MCAP counting lab](/assets/dbms-9.0/dfq/mcap-count/samples.zip) ·
[01-count.sql](/assets/dbms-9.0/dfq/mcap-count/01-count.sql) ·
[02-decode.sql](/assets/dbms-9.0/dfq/mcap-count/02-decode.sql) ·
[03-filter.sql](/assets/dbms-9.0/dfq/mcap-count/03-filter.sql)

Extract the archive to an empty `/srv/dfq/mcap-count` directory on the DB server. The
[byte array exercise](#byte-sequence) uses the same `frame.mcap`. If you already extracted it to
`/tmp`, change just that path to `/tmp/frame.mcap`.

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

The result is **201**. The first message in `/frame` contains a four-byte ROS 2 `uint8[]` array.
Each of the other 200 contains 4,000 bytes.

For this single-topic count, Machbase checks the CDR array length and bounds and can skip converting
the unused array to TEXT. If the result might exceed the TEXT limit, Machbase performs the
conversion to check its size.

### Count rows or non-NULL values

```sql
SELECT COUNT(data) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS messages, COUNT(reading) AS non_null
FROM READ(
    '/srv/dfq/mcap-count/nullable.mcap', 'format=mcap', 'topic=/sensor'
);
```

`COUNT(data)` skips rows where `data` is NULL. Every row in `frame.mcap` has a value, so the result
is 201. In `nullable.mcap` the readings are 10, NULL and 30.

| messages | non_null |
|---:|---:|
| 3 | 2 |

### Filter by message field length

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
)
WHERE LENGTH(data) > 100;

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.payload=data', 'type.payload=BINARY'
)
WHERE LENGTH(payload) > 100;
```

Both queries return 200. The first tests the length of the TEXT representation of the JSON number
list. The second tests the byte count of the `data` array. Other inputs can give different counts.

`COUNT(data)` and filters on message content require field values. Queries with `WHERE`, `JOIN`,
`GROUP BY` or sorting do not qualify for the same single-count optimization. Use
`COUNT(LENGTH(payload))` to count non-NULL BINARY values.

### Choose a decoding option {#count-decode}

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
```

| Setting | Use case | Count |
|---|---|---:|
| Omitted | Count topic messages or query supported native fields | 201 |
| `decode=auto` | Check decoding status alongside common message columns | 201 |
| `decode=none` | Read common message information without decoding the body | 201 |

The returned columns and detected errors depend on this setting.
[Malformed body example](../../troubleshooting/#mcap-decode-errors) ·
[Read counters](../../operations/#source-bytes) ·
[Count multiple topics](../../analysis-load/#mcap-topic-counts)

## Extract JPEG and PNG images from MCAP {#mcap-images}

The [binary lab](../../#binary-lab) file `robot.mcap` holds the same JPEG and PNG as attachments and
camera messages. First determine where your recording stores the images.

```text
robot.mcap
├── attachments
│   ├── front.jpg
│   └── rear.png
└── /camera/image/compressed
    └── sensor_msgs/msg/CompressedImage
        ├── header
        ├── format
        └── data  →  project.image=data, type.image=BINARY
```

Originals · [front.jpg](/assets/dbms-9.0/dfq/binary/samples/front.jpg) ·
[rear.png](/assets/dbms-9.0/dfq/binary/samples/rear.png)

### Find an attachment by name

```sql
SELECT NAME, MEDIA_TYPE, SIZE, LOG_TIME, CREATE_TIME
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments'
)
ORDER BY LOG_TIME;
```

| NAME | MEDIA_TYPE | SIZE |
|---|---|---:|
| front.jpg | image/jpeg | 10016 |
| rear.png | image/png | 2672 |

`SIZE` counts bytes. `LOG_TIME` and `CREATE_TIME` are recording and creation timestamps in
nanoseconds. For duplicate names, add a condition such as `AND LOG_TIME = 1700000000000000000` to
`WHERE`.

```sql
SELECT DATA
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments',
    'type.DATA=BINARY'
)
WHERE NAME = 'front.jpg'
LIMIT 1;
```

### Read one camera frame

A recording without attachments may contain images in a topic. Find the `TOPIC` whose `SCHEMA_NAME`
is `sensor_msgs/msg/CompressedImage`.

```sql
SELECT TOPIC, SCHEMA_NAME, MESSAGE_ENCODING
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=topics'
);

SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

The first `data` field contains 10,016 JPEG bytes, excluding the CDR header and array length. The
second contains 2,672 PNG bytes. [Save files with Python](../../clients/#save-images) ·
[Load a BINARY column](../../analysis-load/#camera-binary)

## Calculate message intervals by topic {#topic-gap}

The [TEXT partition sample](../../analysis-load/#topic-files) `topics.mcap` alternates between
`/motor/left` and `/motor/right`. Use `TOPIC` as TEXT and find the preceding log time within each
topic. These nanosecond times fit LONG and are unique within each topic.

Machbase 9.0 Standard Edition can subtract the previous time for the same topic directly. Both times
use LONG nanoseconds.

```sql
SELECT topic, CAST(log_time AS LONG) AS ts,
       CAST(log_time AS LONG) - LAG(CAST(log_time AS LONG), 1) OVER (
           PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
       ) AS gap_ns
FROM READ('/srv/dfq/text-partition/topics.mcap',
          'format=mcap', 'target=messages')
ORDER BY ts;
```

[11-files.sql](/assets/dbms-9.0/time-series-sql/window-expression/11-files.sql)

The subquery below returns the same rows. The result table applies to both queries.

```sql
SELECT topic, ts, ts - prev_ts AS gap_ns
FROM (
    SELECT topic, CAST(log_time AS LONG) AS ts,
           LAG(CAST(log_time AS LONG), 1) OVER (
               PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
           ) AS prev_ts
    FROM READ('/srv/dfq/text-partition/topics.mcap',
              'format=mcap', 'target=messages')
) Q
ORDER BY ts;
```

| topic | ts | gap_ns |
|---|---:|---:|
| /motor/left | 1700000000000000000 | NULL |
| /motor/right | 1700000000001000000 | NULL |
| /motor/left | 1700000000005000000 | 5000000 |
| /motor/right | 1700000000009000000 | 8000000 |

The interval is 5 ms for the left motor and 8 ms for the right. The first message in each topic has
no predecessor.

[07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)
