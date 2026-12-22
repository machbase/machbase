---
type: dbms
title: Read LeRobot datasets
weight: 100
toc: true
description: Distinguish tasks, episodes, and frames, then query the observation and action arrays in an episode.
nextstep: files/read/extract
aliases:
  - /dbms/dfq/formats/lerobot/
  - /dbms-9.0/dfq/formats/lerobot/
---

{{< dbms_since "v9.0.0" >}}

A stage path ending in `/` defaults to a [directory listing](/dbms/files/stage/listing/#contents).
To read the dataset, specify `READ('@SYS.MYSTAGE/robot/', 'format=lerobot')`.

In a training dataset, one task can span several episodes, each with multiple steps. Distinguish
the total step count from a step’s position within an episode. Give `READ` one [prepared dataset root](#prepare-the-exercise)
instead of an individual Parquet file.

| What you need | Target | Example |
|---|---|---|
| State and action per step | [`target=steps`](#example-2) | The first frame of episode 42 has `frame_index=0` and global `index=100`. |
| Episode length | [`target=episodes`](#example-3) | Check counts per episode |
| Task instruction | [`target=tasks`](#example-4) | Text from the task list |
| Video paths and media references | [`target=media`](#example-5) | Identify the file for playback in the application |

The state and action values are synthetic training data. A media reference does not guarantee physical
synchronization between the frame and the measurement time.

## Prepare the exercise {#prepare-the-exercise}

Extract the [exercise files](/assets/dbms/en/9.0/dfq/samples.zip) into an empty `/srv/dfq` directory
on the **DB server**. If you change the directory, replace `/srv/dfq` in the SQL as well. [Check the connection and permissions](/dbms/files/read/getting-started/),
then run one statement at a time.

Keep the original directory structure of `lerobot/v21` and `lerobot/v30`. Each sample contains
2 episodes and 200 steps in total. Start with v3.0, then compare the [counts for v2.1](#example-7).

<a id="example-1"></a>

### 1. Count steps in a v3 dataset {#1-count-steps-in-a-v3-dataset}

Read steps across the entire dataset.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

| N |
| --- |
| 200 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/01.sql)

## Find an example by task {#find-an-example-by-task}

| Purpose | Settings combined | Example |
|---|---|---|
| Count steps in a v3 dataset | `format`, `target`, `parallel` | [Example 1](#example-1) |
| Query steps for a specific episode | `format`, `target`, `parallel` | [Example 2](#example-2) |
| Episode length and source information | `format`, `target`, `columns` | [Example 3](#example-3) |
| Read task text | `format`, `target`, `columns` | [Example 4](#example-4) |
| List media assets | `format`, `target`, `columns` | [Example 5](#example-5) |
| Checking the output columns and types | `format`, `target`, `mode`, `view` | [Example 6](#example-6) |
| Query steps in a v2.1 dataset | `format`, `target`, `parallel` | [Example 7](#example-7) |
| Extract the original bytes of a selected media asset | target, row, mode, media_id and raw representation | [Example 8](#example-8) |
| Read a step’s action array element by element | target, row, mode and field | [Example 9](#example-9) |

[All options](#all-format-options) · [Errors and fixes](#errors-and-fixes) · [Types and schema](#type-structure-and-representation-rules) · [Extract bytes](#field-bytes)

Long results show only the first rows. The count refers to all rows returned.

## File and query target {#file-and-query-target}

```text
dataset root
 ├─ meta/info.json              → version, features, data and media paths
 ├─ episode/task metadata       → target=episodes / tasks
 ├─ Parquet steps in data       → target=steps
 └─ media paths/embedded assets → target=media

 v2.1 uses one file per episode
 v3.0 uses shared shards and row ranges per episode

 Media listings and references do not decode video, audio, or images.
```

## Combine options {#combine-options}

<a id="example-2"></a>

### 2. Query steps for one episode {#2-query-steps-for-one-episode}

Select the episode with a SQL predicate. Row numbers and episode IDs have different meanings.

```sql
SELECT episode_index,frame_index,"index"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') WHERE episode_index=42 ORDER BY "index" LIMIT 3;
```

| episode_index | frame_index | index |
| --- | --- | --- |
| 42 | 0 | 100 |
| 42 | 1 | 101 |
| 42 | 2 | 102 |

3 rows returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/02.sql)

<a id="example-3"></a>

### 3. Episode length and source information {#3-episode-length-and-source-information}

Query per-episode metadata.

```sql
SELECT episode_index,"length"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=episodes',
 'columns=native') ORDER BY episode_index;
```

| episode_index | length |
| --- | --- |
| 10 | 100 |
| 42 | 100 |

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/03.sql)

<a id="example-4"></a>

### 4. Query task text {#4-query-task-text}

Distinguish tasks from steps.

```sql
SELECT task_index,task
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=tasks',
 'columns=native') ORDER BY task_index;
```

| task_index | task |
| --- | --- |
| 0 | pick red block |
| 1 | place blue block |

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/04.sql)

<a id="example-5"></a>

### 5. List media assets {#5-list-media-assets}

When reusing media references from a shared [stage](/dbms/files/stage/#path) view, keep the owner qualifier in `locator.source`, `query_args` and `example_sql`. The caller also needs READ on the source stage.

A media reference alone does not guarantee that the content can be decoded.

```sql
SELECT media_id,path,kind
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=media',
 'columns=native') LIMIT 3;
```

| media_id | path | kind |
| --- | --- | --- |
| videos/observation.images.front/chunk-000/file-000.mp4 | videos/observation.images.front/chunk-000/file-000.mp4 | video |
| videos/observation.images.wrist/chunk-000/file-000.mp4 | videos/observation.images.wrist/chunk-000/file-000.mp4 | video |

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/05.sql)

<a id="example-6"></a>

### 6. Inspect output columns and types {#6-inspect-output-columns-and-types}

Enclose source column names containing a dot in double quotes in SQL.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

These are the first 3 of 9 rows.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| episode_index | LONG |
| frame_index | LONG |
| index | LONG |

9 rows returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/06.sql)

<a id="example-7"></a>

### 7. Query steps in a v2.1 dataset {#7-query-steps-in-a-v2-1-dataset}

Read the per-episode files of v2.1 with the same SQL interface.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v21', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

| N |
| --- |
| 200 |

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/07.sql)

<a id="example-8"></a>

### 8. Extract original bytes from a media asset {#8-extract-original-bytes-from-a-media-asset}

Select the asset by its media_id from the media list, then set row=0. This returns the entire MP4
container as original bytes without clipping an episode or decoding any frames.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=media','media_id=videos/observation.images.front/chunk-000/file-000.mp4','row=0','mode=raw','raw.representation=payload_bytes','raw.chunk_bytes=65536') ORDER BY _OFFSET;
```

The result has 1 row with columns `_OFFSET`, `_LENGTH`, `_LAST` and `_CONTENT`.

Assemble the byte stream in _OFFSET order. The sum of _LENGTH must equal the size of the source
media file provided. Distinguish the hex shown on screen for _CONTENT from the actual BINARY bytes.

1 row returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/08.sql)

<a id="example-9"></a>

### 9. Read a step’s action array element by element {#9-read-a-steps-action-array-element-by-element}

Expand the first step’s action array. Here row=0 is the first logical row across all steps, independent
of the episode ID.

```sql
SELECT * FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=steps','row=0','mode=elements','field=action');
```

The result has 2 rows with columns `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`
and `_INDEX`.

The sample action returns its two components in order.

2 rows returned · [Download SQL](/assets/dbms-9.0/dfq/lerobot/09.sql)

## Return a numeric array {#return-a-numeric-array}

In LeRobot v3.0, use `project.payload="observation.state"` for the original column name containing
a dot. Specify the return type, for example `type.payload=DOUBLE[65536]`. For nested arrays and
inputs that exceed the declared limit, see [Convert numeric lists in READ](/dbms/files/read/read-options/#typed-numeric-array).

## Read field bytes as BINARY {#field-bytes}

Prepare the separate files from the [binary data exercise](/dbms/files/read/#binary-lab)
and use `TO_HEX` to inspect the bytes.

```sql
SELECT TO_HEX(frame_index)
FROM READ(
    '/srv/dfq/binary/samples/lerobot/v21', 'format=lerobot',
    'type.frame_index=BINARY'
)
LIMIT 2;
```

Stored steps columns follow [Parquet rules](/dbms/files/read/formats/parquet/#field-bytes). The first two frame_index
values, 0 and 1, yield `0000000000000000` and `0100000000000000`. Media fields return stored paths
or embedded bytes. External videos are not opened.

## Errors and fixes {#errors-and-fixes}

### Unsupported option {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'unknown_option=true');
```

Expect `INVALID_OPTION`. Remove `unknown_option` and check spelling and case in the [options table](#all-format-options).

[Download SQL for the error example](/assets/dbms-9.0/dfq/lerobot/10.sql)

### Format or selection error {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'parallel=true');
```

Expect `INVALID_OPTION`. The LeRobot reader runs synchronously. Use parallel=auto or parallel=false.

[Download SQL for the error example](/assets/dbms-9.0/dfq/lerobot/11.sql)

## All format options {#all-format-options}

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | See the format rules | SQL type per column. Replace `*` with a column name. |
| `parallel` | auto | auto,false | See supported combinations below |
| `on_error` | error | error | Only error is supported. The reader cannot skip invalid rows. |
| `union_by_name` | false | Only false is supported | Column matching across inputs. See the format-specific restrictions. |
| `media_id` | Not specified | See the format rules | Select a stable media asset identifier |
| `filename` | false | Only false is supported | Adding a source file name column to dataset rows is not supported |
| `sources` | Not specified | Multiple roots cannot be combined. | Select a single LeRobot dataset root. |

See [common READ options](/dbms/files/read/read-options/) for `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`,
and `raw`. Even when `parallel` is available, parallel execution depends on the format and input.
Check [`view=capabilities`](/dbms/files/read/inspect/#inspect-by-task) for the operations supported
by this file.

## Precedence and allowed combinations {#precedence-and-allowed-combinations}

- Specify one dataset root per call. Multiple roots, `filename=true` and `parallel=true` are unsupported.
- Tasks, episodes and steps each have a separate `target`. Do not use an episode ID as the `row` value.
- Reference external files with an allowed relative path under the root. Handle playback, re-encoding and frame decoding on the client.

## Type, structure and representation rules {#type-structure-and-representation-rules}

### Default result columns by target {#default-result-columns-by-target}

| Target | Default native result |
|---|---|
| steps | Step columns from the original Parquet file and media descriptors |
| episodes | episode_index LONG, length LONG, tasks JSON, data JSON, media JSON, details JSON |
| tasks | task_index LONG, task TEXT |
| media | media_id TEXT, path TEXT, kind VARCHAR, feature TEXT, size LONG, details JSON |

`READ()` reads a local LeRobot v2.1 or v3.0 directory on the server as **one logical source**.
You can still read individual JSON or Parquet files in that directory with their usual semantics.

Download the dataset to the server in advance. Use a client or JSH to authenticate with the Hub
and download the files.

`"observation.state"` is **one** source column name containing a dot. Enclose it in double quotes
in SQL so the dot is part of the name. It does not represent a nested path.

Values retain their source representation.

- `timestamp` preserves the original relative time in seconds. Machbase does not assign a Unix epoch or convert the value to DATETIME.
- Arrays retain their order and structure. Metadata supplies the dtype, shape and joint names.

If a v3 task description is stored in the unnamed pandas string index `__index_level_0__`, Machbase
returns it as `task`. The original index row is preserved in the episode’s `details`.

Each range uses its own coordinate system.

- `data.slices` gives a row range for each file. It includes `from_row` and excludes `to_row`.
- The time range in `media` is relative to the original container.
- The logical `row` option selects a row by position. An episode ID cannot be used here.

### Retrieve media bytes {#retrieve-media-bytes}

The default `target=steps` **does not send media bytes with every row**. For video files and embedded
images and audio, it returns descriptors and a way to retrieve each asset.

Use `target=media` to list the assets. Video, image and audio identifiers depend on where the data is stored.

- Shared videos and external files are deduplicated by path.
- The source Parquet location, row and feature identify an embedded asset.

The SQL type of `_CONTENT` is BINARY. The default chunk size is 64 KiB. You can specify a size
from 1 byte to 1 MiB.

`_OFFSET` is the position **within the original byte stream of the selected asset**. It gives neither
a physical offset in compressed Parquet nor a video timestamp. Concatenate chunks in `_OFFSET`
order to restore the exact asset.

For MP4, you receive the **entire original container**, even when it holds several episodes. To
locate, trim or decode one episode, specify its time range on the client.

- Audio tracks remain inside the original container. The server does not extract them separately.
- For embedded assets such as PNG and WAV, the server returns the bytes stored in the Parquet cell unchanged.
- Even when the codec and extension are known, the server does not check whether the asset can be played.

For an embedded asset, `size` is its original length in bytes. Listing external media does not
read the contents, so `size` can be NULL. A reference can remain in the list after a file disappears.
The error occurs when you request the actual file.

To retrieve an asset, use the descriptor or `locator.operations.raw_payload.example_sql` in `_REFS`.
The generated SQL already includes a stable `media_id` and correctly quoted paths.

To write the query yourself, combine `target=media`, `media_id=<returned value>` and `row=0`. After `media_id`
selects one asset, `row=0` points to the first logical row of that result.

### Common READ interface and options {#common-read-interface-and-options}

Use the same interface as for other formats. It supports `name=value` arguments, native and envelope
results, list, schema, inspect, elements, nodes, canonical JSON, extra column/project definitions
and reference retrieval.

Use `mode=inspect, view=targets` to check the available targets.

The LeRobot reader accepts six options, `names`, `type.*`, `parallel`, `on_error`, `union_by_name`
and `media_id`. Each accepts only a limited range of values.

- `parallel` accepts only `auto` and `false`. Both settings read synchronously.
- `on_error` accepts only `error`. The reader stops on a corrupt row.
- `union_by_name` accepts only `false` because all steps are expected to have the same schema.
- Supply one dataset root. You cannot merge several roots with `sources` or use `filename=true`.

Decoder options specific to other formats and the `time` and `axis` options are unsupported.

The schema and type definitions and facts preserve the original `info` metadata, along with the
original contents of `stats.json` and `episodes_stats.jsonl` when present.

- An optional file yields NULL **only if the file is absent (ENOENT)**. The reader reports an error when an existing file is corrupt, access is denied or the file is a link.
- Numeric tokens (lexemes) retain their precision. Array order and string types remain distinct.
- Large descriptions follow the same size limits and catalog and locator rules as other READ formats.

### Consistency, privileges and resource limits {#consistency-privileges-and-resource-limits}

Dataset metadata determines the schema when you prepare the SQL statement. If metadata changes
and execution returns `SCHEMA_CHANGED`, close that prepared statement and prepare the same SQL
again. The new statement uses the updated schema even if other prepared statements remain open
on the connection. For any other error, check the cause first.

`source.consistency` provides two consistency levels.

- `best_effort` checks metadata and the identity of both the open data file and the file its path currently points to. It detects changes during a query, including replacement with another file of the same name.
- `strong` keeps the captured metadata and data for the duration of that dataset read.

Neither level freezes the contents of external files such as videos that have yet to be read. Keep
the original file if you need the video itself.

The following structural limits apply.

| Item | Limit |
|---|---:|
| Metadata index row count | 1,048,576 |
| Feature count | 4,096 |
| shape rank | 64 |
| Number of dependent files open at once | 4,096 |

Memory or temporary disk space for processing SQL, Arrow and JSON structures may run out before
these limits are reached. Listing examines bytes or paths and lengths without duplicating all embedded
media as Base64 strings. Extracting the original asset returns `BINARY` chunks.

Memory used to interpret the schema counts toward the statement’s workload. The reader does not
reserve the peak memory needed to traverse deeply nested structures in advance. For large files,
start by selecting just the tasks, episodes and columns you need.

For a dataset with no rows, behavior depends on whether a Parquet footer exists.

- If a Parquet file with 0 rows has a footer, the reader uses its native schema and `COUNT` returns 0.
- For a dataset with 0 episodes and no Parquet file, metadata and list remain available. The reader cannot infer a SQL step schema from shape alone. Native steps queries and the default DESC return `SCHEMA_UNAVAILABLE`.

Requesting only `COUNT(*)` can reduce unnecessary media reference generation. `COUNT(media_column)`
distinguishes actual values from NULL. Machbase also checks for type errors in unselected columns,
changes to the source and read permissions.

`READ_COMPOSITE` reports counts for processed rows, logical and native values, media references,
source checks, deduplication within a row and reuse of prepared plans.

- `plan_admitted` indicates whether the prepared plan was saved.
- `plan_reuses` counts actual uses of the saved plan. Rescanning within the same execution does not increment it again.

Before reusing a prepared plan, Machbase checks the source, permissions, file list and content
identifiers. If storing the plan or performing additional hashing would exceed the respective limits,
Machbase skips the cache and parses the source again. These limits are separate from file size
limits for normal reads. `source.consistency=strong` reuses the SHA-256 hash of the captured snapshot.

## Related pages {#related-pages}

- [Checking structure and columns](/dbms/files/read/inspect/)
- [Extract structured values and original bytes](/dbms/files/read/extract/)
- [Privileges and operations](/dbms/files/read/operations/)
