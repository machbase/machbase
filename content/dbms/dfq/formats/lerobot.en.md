---
type: docs
title: '12.4.10 LeRobot'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfq/formats/lerobot/
---

{{< dbms_since "v9.0.0" >}}

Reads a LeRobot v2.1 or v3.0 directory placed on the server as a single dataset. The learning sample
included has 200 steps and 2 episodes. The state and action values are synthetic learning data, not
measurements physically synchronized with the video frames. A media reference and media decoding are
separate things.

## Exercise Setup

Unpack [the exercise file bundle](/assets/dbms-9.0/dfq/samples.zip) into `/srv/dfq` on **the DB
server**.
If your path differs, replace `/srv/dfq` in the SQL with the actual server path. For connection and
privilege setup, see [Getting Started](../../getting-started/). Every SQL statement uses the same
input with no separate preparation command.
In the sensor sample id runs 1 to 5 and v is id×10, so COUNT=5, SUM(id)=15, and SUM(v)=150.
The LeRobot sample is separate from this sensor file.

## Read field bytes as BINARY {#field-bytes}

Use the separate [binary lab](../../#binary-lab) samples. Inspect the bytes with `TO_HEX`.

```sql
SELECT TO_HEX(frame_index)
FROM READ(
    '/srv/dfq/binary/samples/lerobot/v21', 'format=lerobot',
    'type.frame_index=BINARY'
)
LIMIT 2;
```

Stored steps columns follow [Parquet rules](../parquet/#field-bytes). The first two frame_index
values, 0 and 1, yield `0000000000000000` and `0100000000000000`. Media fields return stored paths
or embedded bytes. External videos are not opened.

## Quick Lookup by Task

| Purpose | Settings combined | Example |
|---|---|---|
| The step count of a v3 dataset | `format`, `target`, `parallel` | [Example 1](#example-1) |
| Querying the steps of a particular episode | `format`, `target`, `parallel` | [Example 2](#example-2) |
| Episode length and source information | `format`, `target`, `columns` | [Example 3](#example-3) |
| Querying a task's text | `format`, `target`, `columns` | [Example 4](#example-4) |
| Checking the media asset listing | `format`, `target`, `columns` | [Example 5](#example-5) |
| Checking the output columns and types | `format`, `target`, `mode`, `view` | [Example 6](#example-6) |
| Querying the steps of a v2.1 dataset | `format`, `target`, `parallel` | [Example 7](#example-7) |
| Extracting the raw bytes of a selected medium | target, row, and mode with media_id and a raw representation | [Example 8](#example-8) |
| Querying a step's action array element by element | target, row, and mode with field | [Example 9](#example-9) |

## The File and the Query Target

```text
dataset root
 ├─ meta/info.json                    → the version, features, and data/media path declarations
 ├─ meta episode/task info            → target=episodes / tasks
 ├─ data Parquet step info            → target=steps
 └─ media paths / embedded asset refs → target=media

 v2.1: a file per episode
 v3.0: shared shards with a row span per episode

 a media listing or reference ≠ decoding video, audio, or images
```

## All Format Options

| Option | Default | Allowed values and range | Role |
|---|---|---|---|
| `names` | Not specified | A comma-separated list using CSV quoting | Names the output columns in source order |
| `type.*` | Not specified | The string and type rules described below | The SQL type per column. Put the column name in place of * |
| `parallel` | auto | auto,false | The execution policy. Check the supported combinations below |
| `on_error` | error | error | Only error is supported. Skipping error rows is not |
| `union_by_name` | false | Only false is supported | The column-combining policy across several inputs. Check the per-reader constraints below |
| `media_id` | Not specified | The string and type rules described below | Selects a stable media asset identifier |
| `filename` | false | Only false is supported | Adding a source file name column to dataset rows is not supported |
| `sources` | Not specified | A comma-separated list using CSV quoting | An ordered file list. Positional; must not be mixed with source |

The common mode, columns, target, row, field, project, column, source, and raw settings apply
together with [the READ common options](../../read-options/). The value lists in the table above are
input formats; values restricted by the constraints below cannot be executed on that reader. In
particular, the registered value list of parallel does not imply actual parallel processing support.
For per-view detail, check inspect's options and capabilities as well.

## Precedence and Permitted Combinations

The input is a single dataset root. Several roots in sources, filename=true, and parallel=true are not
supported. task, episode, and step are separate targets, and an episode ID is not a row. External files
use a permitted relative path under the root. Playing, re-encoding, and frame-decoding video, audio,
and images are done by the client.

## Option Combination Examples

<a id="example-1"></a>

### 1. The Step Count of a v3 Dataset

Reads the steps of the whole dataset.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

Returned columns: `N`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N |
| --- |
| 200 |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/01.sql)

<a id="example-2"></a>

### 2. Querying the Steps of a Particular Episode

A row number and an episode ID are different, so select the episode with a SQL predicate.

```sql
SELECT episode_index,frame_index,"index"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') WHERE episode_index=42 ORDER BY "index" LIMIT 3;
```

Returned columns: `episode_index`, `frame_index`, `index`. Returned rows: 3.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| episode_index | frame_index | index |
| --- | --- | --- |
| 42 | 0 | 100 |
| 42 | 1 | 101 |
| 42 | 2 | 102 |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/02.sql)

<a id="example-3"></a>

### 3. Episode Length and Source Information

Queries the per-episode metadata.

```sql
SELECT episode_index,"length"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=episodes',
 'columns=native') ORDER BY episode_index;
```

Returned columns: `episode_index`, `length`. Returned rows: 2.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| episode_index | length |
| --- | --- |
| 10 | 100 |
| 42 | 100 |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/03.sql)

<a id="example-4"></a>

### 4. Querying a Task's Text

Distinguishes a task from a step.

```sql
SELECT task_index,task
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=tasks',
 'columns=native') ORDER BY task_index;
```

Returned columns: `task_index`, `task`. Returned rows: 2.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| task_index | task |
| --- | --- |
| 0 | pick red block |
| 1 | place blue block 한글 |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/04.sql)

<a id="example-5"></a>

### 5. Checking the Media Asset Listing

The existence of a media reference and actually decoding it are separate things.

```sql
SELECT media_id,path,kind
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=media',
 'columns=native') LIMIT 3;
```

Returned columns: `media_id`, `path`, `kind`. Returned rows: 2.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| media_id | path | kind |
| --- | --- | --- |
| videos/observation.images.front/chunk-000/file-000.mp4 | videos/observation.images.front/chunk-000/file-000.mp4 | video |
| videos/observation.images.wrist/chunk-000/file-000.mp4 | videos/observation.images.wrist/chunk-000/file-000.mp4 | video |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/05.sql)

<a id="example-6"></a>

### 6. Checking the Output Columns and Types

Select a source column containing a dot with double quotes in SQL.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

Returned columns: `COLUMN_NAME`, `SQL_TYPE`. Returned rows: 9.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| episode_index | LONG |
| frame_index | LONG |
| index | LONG |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/06.sql)

<a id="example-7"></a>

### 7. Querying the Steps of a v2.1 Dataset

Reads v2.1's per-episode files through the same SQL interface.

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v21', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

Returned columns: `N`. Returned rows: 1.

The first up to 3 rows are shown below. Long values are abbreviated in the preview.

| N |
| --- |
| 200 |

[Download SQL](/assets/dbms-9.0/dfq/lerobot/07.sql)

<a id="example-8"></a>

### 8. Extracting the Raw Bytes of a Selected Medium

Select the asset first with the media_id you received from the media listing, then specify row=0. These
are the original bytes of the whole MP4 container; no episode span is clipped and no frame is decoded.

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=media','media_id=videos/observation.images.front/chunk-000/file-000.mp4','row=0','mode=raw','raw.representation=payload_bytes','raw.chunk_bytes=65536') ORDER BY _OFFSET;
```

Returned columns: `_OFFSET`, `_LENGTH`, `_LAST`, `_CONTENT`. Returned rows: 1.

Assemble the byte stream in _OFFSET order. The sum of _LENGTH must equal the size of the source media
file provided. Distinguish the hex shown on screen for _CONTENT from the actual BINARY bytes.

[Download SQL](/assets/dbms-9.0/dfq/lerobot/08.sql)

<a id="example-9"></a>

### 9. Querying a Step's Action Array Element by Element

Expands the action array of the original first step. row=0 is the logical first row of all the steps,
not an episode ID.

```sql
SELECT * FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=steps','row=0','mode=elements','field=action');
```

Returned columns: `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. Returned rows: 2.

The two components of the sample action are returned in order.

[Download SQL](/assets/dbms-9.0/dfq/lerobot/09.sql)

## Errors and Resolutions

### Using an Unsupported Option

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'unknown_option=true');
```

Expected error: `INVALID_OPTION`. An unregistered option is not ignored but rejected with
INVALID_OPTION. Use the names in the option table.

[Download the error SQL](/assets/dbms-9.0/dfq/lerobot/10.sql)

### A Format or Selection Predicate Error

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'parallel=true');
```

Expected error: `INVALID_OPTION`. LeRobot is a synchronous reader. Use parallel=auto or false.

[Download the error SQL](/assets/dbms-9.0/dfq/lerobot/11.sql)

## Detailed Rules for Types, Structure, and Representation

### Default Returned Columns per Target

| Target | Default native result |
|---|---|
| steps | The step columns of the source Parquet and the media descriptors |
| episodes | episode_index LONG, length LONG, tasks JSON, data JSON, media JSON, details JSON |
| tasks | task_index LONG, task TEXT |
| media | media_id TEXT, path TEXT, kind VARCHAR, feature TEXT, size LONG, details JSON |

A LeRobot v2.1 or v3.0 in a server-local directory is read as **a single logical source** of `READ()`.
The meaning of reading the JSON or Parquet files of that same directory separately is unchanged.

The dataset must be downloaded onto the server in advance. Hub authentication and downloading are the
job of the client or of JSH.

`"observation.state"` is **a single** source column name that contains a dot. It is not a nested path,
so wrap it in double quotes when selecting it in SQL.

Values are returned exactly as in the source.

- `timestamp` preserves the original relative seconds. It is never turned into some arbitrary Unix
  epoch DATETIME.
- Arrays keep their original order and structure. The dtype, shape, and joint names are provided as
  metadata.

Even when a v3 task description is stored in pandas' unnamed string index `__index_level_0__`, it is
normalized to `task` on return. The original index row is preserved in the episode's `details`.

The values that denote ranges use different bases.

- `data.slices` is a per-file row range, with `from_row` inclusive and `to_row` exclusive.
- The time range of `media` is a range within the source container.
- The logical `row` option is not an episode ID.

### Obtaining Media Bytes

The default `target=steps` **does not send** the video file or the embedded image and audio bytes **on
every row**. It provides descriptors and a re-query path instead.

Receive the asset listing with `target=media`. Video assets and embedded or external image and audio
assets are listed, and they are identified differently.

- Shared videos and external files are deduplicated by path.
- An embedded asset is identified by its source Parquet location, row, and feature.

`_CONTENT` is a SQL BINARY. No separate BLOB type was introduced for it. The chunk default is 64 KiB
and the permitted range is from 1 byte to 1 MiB.

`_OFFSET` is a position **within the selected source asset's byte stream**. It is neither a physical
compressed offset in a Parquet file nor a video timestamp. Concatenating in `_OFFSET` order restores
the source asset exactly.

An MP4 returns **the whole source container**, which spans several episodes. Seeking, clipping, and
decoding by an episode's time range is the client's job.

- An audio track inside the container is part of the source container too. It is not extracted
  separately.
- An embedded PNG, WAV, and the like return the bytes stored in the Parquet cell as they are.
- Even when the codec and extension are known, the server does not verify playability.

The `size` of an embedded asset is the source byte length. External video, image, and audio files are
not opened during a listing query, so their `size` can be NULL. Missing media is still left in the
reference listing, and an error is returned when the actual payload is requested.

For a re-query, prefer the descriptor or the `locator.operations.raw_payload.example_sql` in `_REFS`.
The generated SQL already carries a stable `media_id` and the path quoting.

Writing it yourself, combine `target=media`, `media_id=<the returned value>`, and `row=0`. It is `row=0`
because that is the logical first row of the result once `media_id` has selected a single asset.

### The Common READ Interface and Options

It uses the same interface as the other formats as it is. The `name=value` arguments, native and
envelope, list, schema, inspect, elements, nodes, canonical JSON, additional column and project, and
reference re-querying are all wired in.

Check the returnable targets with `mode=inspect, view=targets`.

The LeRobot reader accepts six options: `names`, `type.*`, `parallel`, `on_error`, `union_by_name`, and
`media_id`. Each has a narrow permitted range.

- `parallel` accepts only `auto` and `false`, and reads synchronously either way.
- `on_error` accepts only `error`. Corrupted rows are not skipped.
- `union_by_name` accepts only `false`, because the step schemas are taken to be identical.
- The input is a single dataset root. You cannot combine several roots with `sources`, nor use
  `filename=true`.

The dedicated decoder options of other formats, and the `time` and `axis` options, are not supported
either.

The metadata's `info` source, and the sources of `stats.json` and `episodes_stats.jsonl` where present,
are preserved in the schema and type definitions and in the facts.

- An optional file is treated as NULL **only when the file is absent (ENOENT)**. A file that exists but
  is corrupted, permission-denied, or a link is reported as an error rather than ignored.
- Number lexemes preserve their precision, and array order and string types are distinguished.
- When a description is large, it follows the same bounded catalog and locator convention as any other
  READ.

### The Consistency, Privilege, and Resource Contracts

prepare decides the schema from the dataset metadata as of that moment. When the metadata changes
afterwards, Execute fails with `SCHEMA_CHANGED`.

Clean up the failed prepared statement and prepare the same SQL again, and it is prepared from the new
metadata. An Execute of the existing prepared statement does not start succeeding by itself.

- This discard contract applies only to the `SCHEMA_CHANGED` class. It does not mean other SQL errors
  are handled the same way without reason.
- Even with several leased or idle handles on the same SQL and a limited number of cached plans, a
  remaining stale entry does not keep blocking a new prepare.

`source.consistency` offers two levels.

- `best_effort` detects mid-flight modification and atomic renames by checking the metadata files, the
  open FDs of the current data source, and the identity of the file a name points at.
- `strong` preserves the identical source of the captured metadata and data for the Dataset's lifetime,
  and the reader borrows it.

Under either level, external media not yet read is never marked as included in that snapshot. No
guarantee that the media can be re-read from the same snapshot is granted arbitrarily.

The structural limits are as follows.

| Item | Limit |
|---|---:|
| Metadata index row count | 1,048,576 |
| Feature count | 4,096 |
| Shape rank | 64 |
| Open dependent file count | 4,096 |

Before these limits are reached, the actual memory budgets or spool limits of SQL, Arrow, and the
document can apply first.

To save memory, the embedded media asset listing does not duplicate the bytes as base64; it inspects
only the bytes Arrow lent, or the path and length. A raw return likewise delivers the source cell as
BINARY chunks as they are.

The internal Parquet schema is allocated in a scratch arena the Dataset owns and reclaimed each time an
internal reader finishes. The actual owner of the Arrow and JSON inputs and of the DOM budget is the
original statement.

The per-stage schema usage and the schema usage during runtime are charged to the statement's working
budget as well. The instantaneous peak inside an individual recursive field clone is not pre-reserved
with a new allocator, however.

However it ends — success, error, cancellation, or Dataset shutdown — ownership is released in the order
Arrow reader → scratch arena → final document.

A dataset with no rows behaves differently depending on whether a Parquet footer exists.

- When a 0-row Parquet has a footer, its native schema is used and `COUNT` returns 0.
- A 0-episode dataset with no Parquet at all still provides metadata and listings, but no arbitrary SQL
  step schema is invented from the shape alone. A native steps query and the default DESC return
  `SCHEMA_UNAVAILABLE`.

Media references an aggregate does not need are not created where that is possible.
`COUNT(media_column)` checks the actual media values and NULLs, and the existing type error checks on
unselected columns are kept. No option is added that skips the source-change and READ privilege checks
before rows are returned.

`READ_COMPOSITE` shows the rows processed, the logical and native values, the media references, the
source checks and within-row deduplication, and how many times a prepared plan was reused.

- `plan_admitted` is a status value indicating whether the prepared plan was stored.
- `plan_reuses` is the number of times the plan was actually reused. It does not grow redundantly with
  each rescan within the same execution.

A prepared plan is used only after the source, privileges, file list, and content fingerprint have been
checked on each execution.

When the plan storage limit, or the additional hash limit of a weak fingerprint, is exceeded, the cache
is not used and it falls back to the original parsing path. That limit applies to the cache only and is
not a size limit on valid READ input.
`source.consistency=strong` reuses the SHA256 of the snapshot already captured.

## Related Documents

- [Checking structure and columns](../../inspect/)
- [Extracting structured values and raw text](../../extract/)
- [Privileges and operations](../../operations/)

## Returning a Numeric Array

In LeRobot v3.0, state the dotted column name with `project.payload="observation.state"`.
State the return type as, for example, `type.payload=DOUBLE[65536]`. For how a nested array or an
input beyond the declared bound is handled, see
[READ's numeric list conversion](../../read-options/#typed-numeric-array).
