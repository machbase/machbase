---
type: dbms-v2
title: Read MCAP files
weight: 80
toc: true
original: /dbms/dfq/formats/mcap/
description: Query readings by topic and distinguish the bytes of a message from an image field or attachment.
nextstep: files/read/clients
---

{{< dbms_since "v9.0.0" >}}

A robot log can contain messages from several topics and attached files. First decide what to aggregate,
whether **channels**, **individual messages** or **bytes in a field**.

| Purpose | File and settings |
|---|---|
| Total sensor readings and recording times | [`sensor.mcap`, `topic=/sensor`](#example-1) |
| Messages per topic | [`topics.mcap`, `target=messages`](/dbms-v2/files/read/analysis-load/#mcap-topic-counts) |
| Time between messages from the same motor | [Compare topics in `topics.mcap`](#topic-gap) |
| Byte array versus message payload | [First message in `frame.mcap`](#byte-sequence) |
| Two images you can open | [Attachment and camera topic in `robot.mcap`](#mcap-images) |

`target=topics` shows channel information. To count measurements, use `target=messages` or select
the `topic` you want.

To read a single topic from remote storage, check [the default for `remote_range` and the role of the index](/dbms-v2/files/read/remote-read/ranges/#conditions).

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms-v2/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms-v2/files/read/getting-started/),
then run one statement at a time.

The `/sensor` topic in the basic sample contains 5 JSON messages. Use the separate files provided
for [message counts and decoding](#count-messages), [ROS 2 arrays](#byte-sequence) and [camera images](#mcap-images).
Even when exercises use the same filename `frame.mcap`, their **extraction paths** on the server differ.

| Bundle | Example path | What to check |
|---|---|---|
| [Sensor sample](/assets/dbms-v2/en/9.0/dfq/samples.zip) | `/srv/dfq/sensor.mcap` | 5 JSON messages on `/sensor` |
| [Array sample](/assets/dbms-9.0/dfq/frame.zip) | `/tmp/frame.mcap` | 4 bytes in the first `data` field |
| [Count messages](#count-messages) | `/srv/dfq/mcap-count/` | 201 messages on `/frame` |
| [Image extraction exercise](/dbms-v2/files/read/#binary-lab) | `/srv/dfq/binary/robot.mcap` | Two images from the attachment and camera topic |

<a id="example-1"></a>

### 1. Select a topic and read numeric fields {#1-select-a-topic-and-read-numeric-fields}

Decode the selected JSON message payloads into native columns.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Selecting a topic and querying numeric fields | `format`, `topic` | [Example 1](#example-1) |
| Read the payload and log time together | `format`, `topic`, `column.time_ns`, `column.seq` | [Example 2](#example-2) |
| Projecting selected message fields | `format`, `topic`, `project.key`, `project.reading`, `type.reading` | [Example 3](#example-3) |
| Inspecting a message as an envelope | `format`, `topic`, `columns`, `target`, `row` | [Example 4](#example-4) |
| Exploring the topic list and the schemas | `format`, `target`, `mode` | [Example 5](#example-5) |
| Checking the columns and SQL types | `format`, `topic`, `mode`, `view` | [Example 6](#example-6) |
| Read the original payload in small chunks | `format`, `topic`, `target`, `row`, `mode`, `raw.representation`, `raw.chunk_bytes` | [Example 7](#example-7) |
| Count messages in a topic | `topic`, `COUNT(*)` | [Counting examples](#count-messages) |
| Read the byte array as a single value | `project.d=data`, `type.d=BINARY` | [4-byte example](#byte-sequence) |
| Save JPEG and PNG files | `target=attachments` or `topic` | [Image lab](#mcap-images) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and schema](#type-structure-and-representation-rules)

Long results show only the first rows. The count refers to all rows returned.

## File and query target {#file-and-query-target}

```text
sensor.mcap
 └─ channel: /sensor
     ├─ message 0: sequence=0, log_time=1000000000 → {id:1,v:10}
     ├─ message 1: sequence=1, log_time=1000000001 → {id:2,v:20}
     └─ ... 5 messages

 topic=/sensor                  → native id/v
 target=messages + row=0         → first message
 raw.representation=message_bytes → original payload of the first message
 mode=raw (stored)              → the MCAP file itself
```

## Combine options {#combine-options}

<a id="example-2"></a>

### 2. Read the payload with the log time {#2-read-the-payload-with-the-log-time}

Log time can differ from a timestamp inside the payload.

```sql
SELECT id,v,time_ns,seq
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'column.time_ns=meta.mcap.log_time',
 'column.seq=meta.mcap.sequence') ORDER BY id LIMIT 3;
```

| id | v | time_ns | seq |
| --- | --- | --- | --- |
| 1 | 10 | 1000000000 | 0 |
| 2 | 20 | 1000000001 | 1 |
| 3 | 30 | 1000000002 | 2 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/02.sql)

<a id="example-3"></a>

### 3. Project selected message fields {#3-project-selected-message-fields}

Project only decodable fields of the selected topic.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'project.key=id',
 'project.reading=v',
 'type.reading=DOUBLE') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10.0 |
| 2 | 20.0 |
| 3 | 30.0 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/03.sql)

<a id="example-4"></a>

### 4. Inspect a message in an envelope {#4-inspect-a-message-in-an-envelope}

Inspect the logical structure of the payload one row at a time.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'columns=envelope',
 'target=messages',
 'row=0') ;
```

| DATA |
| --- |
| {"id":1,"v":10} |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/04.sql)

<a id="example-5"></a>

### 5. Explore topics and schemas {#5-explore-topics-and-schemas}

List the topics in the file without reading message bodies.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'target=topics',
 'mode=data') ;
```

| SOURCE | CHANNEL_ID | TOPIC | SCHEMA_ID | SCHEMA_NAME | MESSAGE_ENCODING |
| --- | --- | --- | --- | --- | --- |
| /srv/dfq/sensor.mcap | 1 | /sensor | 1 | Sensor | json |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/05.sql)

<a id="example-6"></a>

### 6. Check columns and SQL types {#6-check-columns-and-sql-types}

Check the columns returned for the selected topic.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/06.sql)

<a id="example-7"></a>

### 7. Read the raw payload in small chunks {#7-read-the-raw-payload-in-small-chunks}

These are original message payload bytes before any conversion to JSON. Reassemble them in _OFFSET order.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'target=messages',
 'row=0',
 'mode=raw',
 'raw.representation=message_bytes',
 'raw.chunk_bytes=16') ;
```

The result has 2 rows with columns `_SOURCE`, `_TARGET`, `_ROW`, `_FIELD`, `_OFFSET`, `_LENGTH`, `_TOTAL_SIZE`, `_LAST`, `_CONTENT`
and `_META`.

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/mcap/07.sql)

## Return a numeric array {#return-a-numeric-array}

Select a supported fixed- or variable-length numeric array field from a decoded message. Specify
the return type, for example `type.payload=DOUBLE[65536]`. For nested arrays and inputs that exceed
the declared limit, see [Convert numeric lists in READ](/dbms-v2/files/read/read-options/#typed-numeric-array).

### Read ROS 2 byte arrays {#byte-sequence}

Extract the [sample files](/assets/dbms-9.0/dfq/frame.zip) to `/tmp` on the database server. The `/frame`
topic has a `data` field of type `uint8[]`. The first message contains 4 bytes in this field. Each
of the remaining 200 contains 4,000 bytes. If you extract elsewhere, update the path in every example.

To count messages, see [topic counts](#count-messages). Both exercises use the same `frame.mcap` file.

| `type.d` | First message result |
|---|---|
| Omitted | JSON number list `[255,216,255,224]` as TEXT |
| `BINARY`, `VARBINARY` | 4 bytes. machsql displays `FFD8FFE0`. |
| `DOUBLE[16]` | Numeric ARRAY with a maximum of 16 and an actual length of 4 |

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data') LIMIT 1;
```

`project.d=data` selects the `data` field from each message. `type.d=BINARY` returns one BINARY
value per row. The first four bytes are test values that mimic a JPEG header. For a real image,
use the [image extraction exercise](#mcap-images).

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

`LENGTH` returns 4 and `TO_HEX` returns `FFD8FFE0`. The following aggregate covers all messages.

| cnt | min_bytes | max_bytes | total_bytes |
|---:|---:|---:|---:|
| 201 | 4 | 4000 | 800004 |

ROS 2 CDR `uint8[]`, `byte[]`, fixed arrays, scalars and nested records retain their stored byte
order. The reader excludes alignment padding before the field, the outer length prefix and the
terminating NUL of a single string. It retains internal padding in composite values and trailing
zeros in byte arrays.

JSON messages follow the [original JSON token rules](/dbms-v2/files/read/formats/json/#field-bytes).
The `DATA` field of schemas and attachments returns stored content. For a complete message, use [RAW](/dbms-v2/files/read/extract/#binary-or-raw).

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

Use the following conversion only when every selected array has 4 elements. The first message returns `[255,216,255,224]`.
Do not apply this conversion to the entire file, which contains messages of different lengths.

```sql
SELECT CAST(d AS DOUBLE[4]) AS four_bytes FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

[Check the client](/dbms-v2/files/read/clients/#variable-array) · [Read statistics](/dbms-v2/files/read/operations/#source-bytes)

## Count messages in a topic {#count-messages}

In Machbase 9.0 Standard Edition, use `COUNT(*)` with `decode` omitted when you need only the number
of messages in a topic.

[MCAP counting lab](/assets/dbms-v2/en/9.0/dfq/mcap-count/samples.zip) ·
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

The result is **201**. The ROS 2 `uint8[]` array in the first `/frame` message contains 4 bytes.
Each of the other 200 messages contains 4,000 bytes.

When counting rows in just one topic as above, Machbase can validate the length and bounds of the
CDR arrays and skip converting unused arrays to TEXT. If it cannot establish that the result fits
the TEXT size limit, it performs the conversion to check.

### Count rows or non-NULL values {#count-rows-or-non-null-values}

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

`COUNT(data)` excludes rows where `data` is NULL. It returns 201 for `frame.mcap` because every
row has a value. In `nullable.mcap`, the values of `reading` are 10, NULL and 30, in that order.

| messages | non_null |
|---:|---:|
| 3 | 2 |

### Filter by message field length {#filter-by-message-field-length}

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

`COUNT(data)` and queries that filter on the payload must inspect field values. Adding `WHERE`, `JOIN`, `GROUP BY`
or sorting can prevent the optimization available for a single `COUNT(*)`. To count non-NULL BINARY
values, use `COUNT(LENGTH(payload))`.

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
| Omitted | Count messages in the topic or query fields in decodable payloads | 201 |
| `decode=auto` | Check decoding status alongside common message columns | 201 |
| `decode=none` | Read common message information without decoding the payload | 201 |

The returned columns and detected errors depend on this setting.
[Malformed body example](/dbms-v2/files/read/troubleshooting/#mcap-decode-errors) ·
[Read counters](/dbms-v2/files/read/operations/#source-bytes) ·
[Count multiple topics](/dbms-v2/files/read/analysis-load/#mcap-topic-counts)

## Extract JPEG and PNG images from MCAP {#mcap-images}

The [binary lab](/dbms-v2/files/read/#binary-lab) file `robot.mcap` holds the same JPEG and PNG as attachments and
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

| Front camera · JPEG | Rear camera · PNG |
|---|---|
| ![320×240 front camera test pattern starting with white and yellow on the left](/assets/dbms-9.0/dfq/binary/samples/front.jpg) | ![320×240 rear camera test pattern starting with navy and blue on the left](/assets/dbms-9.0/dfq/binary/samples/rear.png) |
| `front.jpg` · 10,016 bytes | `rear.png` · 2,672 bytes |

The two images above are the originals you will extract. The color bands appear in different orders,
so you can spot swapped images at a glance. For an exact comparison, use the [Python check](/dbms-v2/files/read/clients/#save-images).
Each image is stored in two places. Adding the attachment count to the topic’s message count would
count each photo twice.

### Find an attachment by name {#find-an-attachment-by-name}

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

### Read one image from a camera topic {#read-one-image-from-a-camera-topic}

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

The first message’s `data` field contains 10,016 bytes of JPEG data, excluding the CDR header and
array length. The second contains 2,672 bytes of PNG data. [Save the files in Python](/dbms-v2/files/read/clients/#save-images)
· [Load into a BINARY column](/dbms-v2/files/read/analysis-load/#camera-binary)

## Calculate message intervals by topic {#topic-gap}

The [TEXT partition sample](/dbms-v2/files/read/analysis-load/#topic-files) `topics.mcap` alternates between
`/motor/left` and `/motor/right`. Use `TOPIC` as TEXT and find the preceding log time within each
topic. These nanosecond times fit LONG and are unique within each topic.

In Machbase 9.0 Standard Edition, you can directly subtract the previous timestamp for the same
topic. Convert both times to LONG to calculate the difference in nanoseconds.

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

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap',
 'format=mcap',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/mcap/08.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.mcap',
 'format=mcap');
```

Expect a `CORRUPT_DATA` error. The `bad.mcap` sample is intentionally corrupt. Download the original
again or switch to a valid sample and retry the query.

[Download SQL for the error example](/assets/dbms-9.0/dfq/mcap/09.sql)

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `topic` | Not specified | See the format rules | The exact, case-sensitive MCAP topic name |
| `remote_range` | false | true, false | [Read a topic from a single remote file by range](/dbms-v2/files/read/remote-read/ranges/#binary). Strong consistency uses a full copy. |
| `decode` | Not specified | none,auto | Explicit message decoding policy. See [how it differs from the default native query](#count-decode). |
| `sensor` | Not specified | points,pixels,joints | Selects the parsed points, pixels, or joints array |
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY | SQL type per column. Replace `*` with the column name. [Read byte arrays](#byte-sequence) |
| `filename` | false | true / false | Add a column for the source filename |
| `union_by_name` | true | true / false | Column matching across inputs. See the format-specific restrictions. |
| `on_error` | error | error | Handles conversion errors on complete rows. MCAP accepts only error, so corrupt rows cannot be skipped. |
| `max_uncompressed_bytes` | 1073741824 | 1–9223372036854775807 | The decompressed byte limit for a selected compressed chunk or member |
| `max_spool_bytes` | 4294967296 | 1–9223372036854775807 | Maximum spool bytes per execution |
| `parallel` | auto | auto / false (sequential execution) | See supported combinations below |
| `threads` | Not specified | 1–32 | Maximum workers. Some formats may run sequentially. |
| `sources` | Not specified | Comma-separated list. Use double quotes where needed. | Ordered file list. Do not combine with positional paths or `source`. |

See [common READ options](/dbms-v2/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms-v2/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

- Match the exact spelling and case of the topic name.
- When you select a topic and omit `decode`, supported payloads appear as regular columns. [The row structure differs](#count-decode) when you explicitly set `decode=auto`.
- `message_bytes` returns a serialized message. `payload_bytes` returns the original bytes of a schema or attachment.
- `parallel=true` is unsupported.

To [read multiple files](/dbms-v2/files/read/multiple-files/#format-rules), list each URI using
the same scheme. Globs apply only to plain paths. When expanding messages from the same topic into
columns, check that the field types are compatible across files.

## Type, structure and representation rules {#type-structure-and-representation-rules}

An MCAP file records messages on multiple topics. Open the file, find the name in the topic list,
then specify the topic to read the message fields as SQL columns.

The file structure above and examples 1–7 use the supplied sensor.mcap. For another file, substitute
its topic and column names. A default listing leaves the payload undecoded. Specifying only a topic
decodes supported payloads into field columns.

### Check messages in the file first {#check-messages-in-the-file-first}

With no options, the reader returns **one row per message**. It provides the topic, time, type
and a reference to the original bytes without decoding the payload. You can explore a file with
multiple topics, even if some types lack a decoder. Machbase detects the format from the file contents.
Set `'format=mcap'` to force MCAP. `profile=mcap.standard@1` also fixes only the format, leaving
the topic and message schema open.

Rows follow the order recorded in the file. Do not assume `LOG_TIME` increases. Use SQL `ORDER BY LOG_TIME`
to sort by time. Multiple files are read in the requested source order without an automatic chronological merge.

The sample sensor.mcap contains 5 JSON messages on the /sensor topic. The serialized payload of
a message differs from the raw bytes of the whole MCAP file. Each example includes a table showing
the results of the supplied SQL.

In the default query, `DATA` is NULL and the status is `NOT_DECODED`. The original message can
still have a value. Use `_REFS` to retrieve the payload.

### Select a topic to read its fields as columns {#select-a-topic-to-read-its-fields-as-columns}

Check the topic list first.

Specifying only `topic=` returns the top-level fields of supported messages as SQL columns.

The sample JSON messages contain id=1–5 and v=10–50. Both columns are LONG. Strings become TEXT.
Nested objects and arrays become TEXT columns containing canonical JSON. SQL types are fixed at
prepare time. A small first row cannot cause the type to start as JSON and later change to TEXT.
The TEXT limit is 64 MiB of UTF-8 data.

Topic names are exact and case-sensitive. `/joint_states` and `joint_states` are different names.
Some public samples use topics such as `io_teleop/joint_states` without a leading `/`.

To assign aliases to all columns, use `names=`. The list must follow the original column order
and have exactly one entry per column.

A native query returns `SCHEMA_CHANGED` if the same topic contains incompatible schemas. Even when
field names match, differences in array lengths or nested field types can break compatibility.
When only comments, defaults or type aliases differ, Machbase compares the actual type structure.

### Read only small fields from a large image {#read-only-small-fields-from-a-large-image}

Large byte arrays also appear as canonical JSON in a TEXT column by default. A JSON array of numbers
can take more space than the original bytes. Select just the fields you need with `project` to
reduce output size and working memory. For values larger than 64 MiB, retrieve the original or
canonical representation in chunks.

A string column may be described as TEXT. If a SQL function such as MIN requires a VARCHAR argument,
convert it first using a length sufficient for the actual value. For example, when format is jpeg,
allocate enough space to preserve all four characters.

For a `CompressedImage` message, you can query its `format` and compressed image bytes. The reader
does not decode JPEG or PNG into pixels.

### Include decoded values in the full list {#include-decoded-values-in-the-full-list}

`decode=auto` interprets supported messages while retaining the default set of common columns.
Combine it with `topic=/sensor` to return just that topic in the common columns.

You can list messages and retrieve the original bytes even when a message type is unsupported or
its payload is invalid. `decode=auto` reports a status and reason for each message. Failed native
field queries and explicitly requested sensor interpretations return errors. Container structure,
CRC, I/O, memory and cancellation errors always surface as errors.

In the common columns, the status path is `_META.mcap`. When `columns=envelope` requests the standard
READ envelope, the same MCAP extension appears under `_META.extensions.mcap`.

### SQL types for DATA and native columns {#sql-types-for-data-and-native-columns}

A TEXT result retains the original logical kind, source type and array shape. For example, reading
an array as TEXT leaves its original array type in `_META.types`.

To request the SQL JSON type, set type.field=JSON, replacing field with the field name. The example
below uses obj as the name of an object field.

`type.field=...` overrides automatic selection. For a renamed project column, use its alias as
in `project.payload=obj` and `type.payload=JSON`. You can explicitly assign TEXT or JSON to logical
DATA. JSON supports 32,768 bytes and TEXT supports 67,108,864 bytes. Check the actual SQL type
and column size with `mode=inspect, view=columns`.

### Extract a JSON field from TEXT {#extract-a-json-field-from-text}

Use JSON_EXTRACT, JSON_EXTRACT_STRING, JSON_EXTRACT_TEXT, JSON_EXTRACT_INTEGER and JSON_EXTRACT_DOUBLE
on MCAP objects and arrays returned as TEXT.

For example, selecting an array returns serialized TEXT such as [1,2,true]. `JSON_EXTRACT_TEXT`
removes the surrounding quotes from a JSON string and returns serialized JSON for an object or
array. Invalid JSON or a missing path raises an error. `JSON_EXTRACT_STRING` still returns NULL
for a missing path. Exceeding a string function’s output limit raises an error. The result does
not automatically become a reference.

The two existing functions returning VARCHAR keep their original output limits even with TEXT input.
INTEGER and DOUBLE retain their existing numeric conversion ranges. READ can preserve the original
text of large integers, but some JSON numeric functions can still lose precision when extracting them.

### Distinguish NULL, an empty value, and an embedded NUL {#distinguish-null-an-empty-value-and-an-embedded-nul}

In nodes mode, object and array rows omit DATA and return child nodes separately. Native query
rules for representing objects and arrays do not apply directly to container rows in nodes mode.

Explicit JSON retains its existing NULL behavior. A JSON null in the common messages DATA column
yields SQL NULL. In envelope, elements and nodes, a scalar JSON null is represented by the JSON
bytes `null`.

The new `JSON_EXTRACT_TEXT` preserves embedded NUL bytes in JSON strings and includes them in the
length. A string containing a, NUL and b therefore has a length of 3 bytes. `JSON_EXTRACT` and `JSON_EXTRACT_STRING`
retain their existing behavior and return the 1 byte before NUL in this example. Reading an MCAP
string directly as native TEXT still raises an error for an embedded NUL.

In clients such as CLI or JDBC, use the returned length when reading values containing NUL. TEXT
input support applies only to the five functions above and does not extend to other JSON functions.
Numeric conversion of strings follows existing rules. For example, `JSON_EXTRACT_DOUBLE` converts
the string `bad` to 0.0 but may return NULL for an exponent outside the valid range. Do not use
it to validate numeric strings.

### Inspect schemas, attachments and metadata {#inspect-schemas-attachments-and-metadata}

- `topics` returns one row per channel and `schemas` returns one row per schema ID. Repeated definitions in the Summary appear only once.
- Schema `DATA` returns the original UTF-8 text as a JSON string when it can be represented that way. Use a reference to retrieve a binary schema or a large definition.
- Attachments return a description and size. Retrieve the actual contents as the original payload.
- Metadata returns one row per key/value pair in the original record.

File `DESC` describes the common columns returned by a query with no options.

Check the field types of a particular topic as follows.

In `mode=schema`, `DETAILS` is a fixed JSON column generated by READ. `type.details=json` looks
for an MCAP source column named details, so it cannot change the generated column’s type. If that
source column is absent, the error is `MCAP type.* names an absent output column`. Omit the type
option when querying DETAILS.

Omitting the topic describes the default common message columns. If a field definition exceeds
the SQL JSON cell limit, type.locator in DETAILS provides a reference to the full definition. Use
the locator’s raw_canonical retrieval SQL to read it. If you need only the column names and SQL
types for each field, use inspect/columns above.

### Access nested fields and sensor arrays {#access-nested-fields-and-sensor-arrays}

`row=` is the **zero-based position of the message** in the result for the selected target and
topic. This position is independent of the MCAP `SEQUENCE` value and the timestamp. Across multiple
files, it counts through the entire selection. For `field=`, use the SQL-style READ path syntax.

Specify the row and use dimensions to check the selected array size. An empty array returns an
axis with extent 0. A scalar returns no axes.

In an envelope, `_META.types` uses the original field paths. SQL column aliases leave those paths
unchanged. When annotating every field of a wide object would exceed the work limit, the reader
annotates only the object as a whole and sets `_META.extensions.mcap.type_coverage` to `root_only_size_limit`.
The shape of an explicitly selected array remains available separately.

Set `sensor=` to interpret a stored sensor array as points, pixels or joint objects. This requires `decode=auto`, `target=messages`
and an explicit `row=`.

For example, if a PointCloud2 message stores the two points `{x:1,y:2,z:3,intensity:0.5}` and `{x:2,y:4,z:6,intensity:0.5}`,
storage padding does not become a point attribute. The reader also uses the original declarations
to interpret mono8 Image pixel values and JointState names left/right with positions 0.5/1.0. The
following rules describe how to recognize empty velocity and effort arrays.

PointCloud2 uses the names, offsets, datatypes and counts in the original `fields`, along with
the point and row strides. Do not assume x/y/z are present. Image pixels are in row-major order,
with channels in the original encoding order. In JointState, an empty optional array yields NULL
for each joint and metadata records that the source array was empty.

Pixel interpretation supports `mono8`, `mono16`, `rgb8`, `bgr8`, `rgba8`, `bgra8`, `16UC1` and `32FC1`.
Other encodings still preserve the message fields and original data.

### Read raw bytes and large values in chunks {#read-raw-bytes-and-large-values-in-chunks}

For example, a 20-byte payload read in 7-byte chunks yields chunks of 7, 7 and 6 bytes. `_OFFSET`
gives the **position within that returned byte stream**. It is independent of the physical offset
in the compressed MCAP file. You can retrieve the original bytes even if the reader cannot decode
the message. `message_bytes` covers the entire message. It cannot extract the serialized bytes
of an arbitrary nested `field`.

The default TEXT limit is 64 MiB and the explicit JSON limit is 32 KiB. A native or project value
above the TEXT limit raises `LIMIT_EXCEEDED`. Common and logical DATA use the existing reference
path. Exceeding the explicit JSON limit for native or project values also raises an error. Read
larger values in chunks as described above. JSON numbers cannot represent NaN or Infinity. Canonical
conversion reports an explicit error for them, and you can retrieve the original message bytes
instead. Those bytes preserve the original padding and IEEE bit patterns.

### Read the same source again with a strong snapshot {#read-the-same-source-again-with-a-strong-snapshot}

You can execute READ_SQL as returned. If a READ_TOKEN is issued, run it with the actual token using
the [common READ retrieval procedure](/dbms-v2/files/read/inspect/).

`_REFS` also contains query arguments and sample SQL. The operation names are `raw_message` for
original messages, `raw_payload` for raw schemas and attachments, and `raw_canonical` for canonical
JSON. References retain the source set, topic, target, row, field, representation, explicit type,
and mapping and source guards.

The mapping fingerprint includes the automatic TEXT policy. If a token or `source.expected_mapping`
from the former JSON default does not match the new policy, the request fails with `MAPPING_CHANGED`.
This prevents a silent output type change with an old mapping. Generate a new reference in the
current environment. If you need JSON, specify `type.field=JSON`.

`source.consistency=strong` takes a snapshot of the selected sources.

- The remaining rows of an open execution and rescans in the same execution read the pinned snapshot.
- The next execution or a read using an issued reference checks whether any originally selected file has changed or been deleted.
- Keep files that later match the glob out of an existing prepared statement or reference’s source set. A new, independent READ can include them.

### Supported features and limits {#supported-features-and-limits}

The 64 MiB limit applies to one result cell and is separate from the query memory budget. Input,
the parsed DOM, serialization buffers and other columns also consume `MAX_QPX_MEM`. Even a value
of 64 MiB or less can fail if the query budget is insufficient. Budget, I/O and cancellation errors
are reported directly and never hidden in reference rows.

For large values, you can set the session’s execution memory limit. Even a setting of 512 MiB may
be insufficient for some files or queries.

ROS 2 integers can collide with native type values reserved for SQL NULL. For example, LONG reserves
the minimum INT64 value `-9223372036854775808` and ULONG reserves the maximum UINT64 value `18446744073709551615`.
Machbase reports an error to prevent the original number from silently becoming NULL. To read such
values, change the type explicitly.

Read ordinary int64 and uint64 fields as LONG and ULONG, respectively. Use `type.column=DECIMAL(20,0)`
when you need the entire integer range, including reserved values. Time metadata already uses DECIMAL(20,0)
to preserve the full uint64 range. If native representation is limited by an embedded NUL, a large
JSON value or a nonfinite number, use the original bytes or the envelope.

## Related pages {#related-pages}

- [Checking structure and columns](/dbms-v2/files/read/inspect/)
- [Extract structured values and original bytes](/dbms-v2/files/read/extract/)
- [Privileges and operations](/dbms-v2/files/read/operations/)
