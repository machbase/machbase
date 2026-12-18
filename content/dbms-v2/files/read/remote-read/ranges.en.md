---
type: dbms-v2
toc: true
title: Read byte ranges from remote files
weight: 40
description: See which bytes arrive in the first response and why a three-row SQL result can require a large transfer.
nextstep: files/read/operations
---

{{< dbms_since "v9.0.0" >}} Standard

Suppose you want just the first three rows of a remote meter file. `LIMIT 3` limits the returned
rows, but the bytes needed to identify the file structure depend on the format. For example, a
CSV with known column types can be read from the start, while Parquet locates columns using information
at the end of the file.

{{< v2-lab "ranges" "Which bytes arrived in the first response?" >}}

The colored section shows the **body of the first response** for the SQL and sample below. It excludes
any ranges requested later. Your browser does not connect to a live database or storage service.

## When does READ request a byte range? {#conditions}

These examples use **ordinary data queries on one file** (`mode=data`) over HTTP(S) or S3 with
an explicit format. CSV and JSONL initial range conditions do not apply unchanged to lists of remote
files. For Parquet lists, metadata and column ranges are checked separately for each file. The
server must return exactly the requested byte range and provide a strong ETag to identify the file
version. An ETag indicates whether a file at the same address has changed. A weak ETag prefixed
with `W/` is insufficient.

| File | Setting | First part examined |
|---|---|---|
| [CSV](/dbms-v2/files/read/formats/csv/) | `auto_detect=false` with header, delimiter and column types matching the file | First 64 KiB |
| [JSONL](/dbms-v2/files/read/formats/jsonl/) | Set `sample_size` to a positive value | First 64 KiB |
| [Parquet](/dbms-v2/files/read/formats/parquet/) | Choose the columns for output and conditions | Metadata at the end of the file and required column ranges |
| [MCAP](/dbms-v2/files/read/formats/mcap/) | `topic` and `remote_range=true` on a single file | End of the file, then the necessary chunks |

- Automatic CSV detection and JSONL schema inference over all records require the full file. With a smaller JSONL sample, inference can miss columns or types found only in later records.
- For Parquet, `validate_columns=projected` checks only the columns needed for the result and predicates. Keep the default `all` to check for value errors in other columns too.
- In MCAP, `remote_range` defaults to `false`. Set it to `true` only when reading a topic in a single remote file. Do not use it for local files, queries without a topic or multi-file lists. An incomplete index or a topic spanning many chunks can require more requests. When each request has high latency, downloading the entire file once may be preferable.
- To keep a fixed snapshot of the source, choose `source.consistency=strong`. This downloads the whole file, so check [temporary space on the database server](/dbms-v2/files/read/operations/#remote-read-spool) first.

## Compare 206 and 200 for the same file {#run}

### 1. Prepare an empty working directory {#1-prepare-an-empty-working-directory}

Run [range_lab.py](/assets/dbms-v2/en/range/range_lab.py) with Python 3.10 or later on the database
server’s host. Without requiring any input files, the script serves CSV and JSONL with IDs from
1 to 20,000 and readings equal to 10 times the ID. It listens only on `127.0.0.1`. For a containerized
database, the host and the container may have separate `127.0.0.1` addresses. Start the sample
service in the same network namespace as the database.

```bash
python3 range_lab.py
```

Leave the service running and connect to the practice Machbase database from another terminal.
Regular users should check [remote read privileges](/dbms-v2/files/read/operations/#endpoint-read-permissions)
for the exact address and port. Access to port `18080` in the earlier exercise does not extend
to `18126` here. If the port is busy, choose a free port with `--port` and update the SQL below.

### 2. Check the first three rows {#2-check-the-first-three-rows}

The **first three statements** in the [full exercise SQL](/assets/dbms-v2/en/range/range.sql) run
without additional files.

```sql
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG'
) LIMIT 3;

SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.jsonl', 'format=jsonl',
    'sample_size=100'
) LIMIT 3;
```

Both queries return `(1, 10)`, `(2, 20)` and `(3, 30)`. Check the response ranges in the Python terminal.

```text
GET /meter.csv    bytes=0-65535  →  206  65,536/237,793 B
GET /meter.jsonl  bytes=0-65535  →  206  65,536/517,788 B
```

`0-65535` includes both endpoints and spans 65,536 bytes. `206` indicates a response to a request
for part of the file. Summing the entire JSONL file with `SUM(v)` reads additional ranges and returns
2,000,100,000.

### 3. Compare a fixed copy with a full response {#3-compare-a-fixed-copy-with-a-full-response}

```sql
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG', 'source.consistency=strong'
) LIMIT 3;
```

You get the same three rows. This time the database requests the whole file and receives 237,793
bytes in a `200` response.

You can also simulate a server that ignores range requests. Press `Ctrl+C` in the Python terminal
to stop only the practice service. Restart it with the command below, then run **the first query in step 2**.

```bash
python3 range_lab.py --whole
```

The log changes to `bytes=0-65535 → 200`. The database requested part of the file, but the server
returned all of it. The query results are identical in both cases. Check the first request and
response status together to tell why they differed in transfer size.

## Try Parquet and MCAP {#binary}

Put [measurements.parquet](/assets/dbms-9.0/dfq/remote-read/data/measurements.parquet) and [frame.mcap](/assets/dbms-9.0/dfq/mcap-count/frame.mcap)
in the same directory. The `frame.mcap` used here has **811,715 bytes and 201 messages**. You can
reuse the file from the [message count exercise](/dbms-v2/files/read/formats/mcap/#count-messages).
The first message’s `data` field is only 4 bytes, yet the file also holds other fields, messages
and structural information. Stop the earlier practice service, then specify both files.

```bash
python3 range_lab.py --parquet measurements.parquet --mcap frame.mcap
```

```sql
SELECT id FROM READ(
    'http://127.0.0.1:18126/measurements.parquet',
    'format=parquet', 'validate_columns=projected'
) WHERE v = 20;

SELECT COUNT(*) AS n FROM READ(
    'http://127.0.0.1:18126/frame.mcap',
    'format=mcap', 'topic=/frame', 'remote_range=true'
);
```

The first query returns ID 2. The small Parquet sample is 5,472 bytes, so one `206` response can
contain the entire file. The second query counts 201 messages on the `/frame` topic. For this file,
the reader inspects the end and then requests earlier ranges. Overlapping ranges are read again,
so in this exercise the combined bodies of the `206` responses exceed the file size.

After the exercise, use `Ctrl+C` in the Python terminal to stop only the service you started.

## When transfer size differs from expectations {#when-transfer-size-differs-from-expectations}

| Observation | Check next |
|---|---|
| The first request asks for the whole file | Format settings, inference scope, fixed snapshot and hash verification |
| A range request receives the whole file | Range support in the remote service and any intermediate proxy |
| A partial read is followed by a request for the whole file | Whether a strong ETag is available |
| Repeated reads transfer more bytes than the file size | [Parquet transfer size](/dbms-v2/files/read/operations/#remote-parquet-io) or [MCAP HTTP response logs](/dbms-v2/files/read/remote-read/file-http/#mcap-transfer) and the scope of aggregation |
| The source changes during a read or a response covers the wrong range | Check the source version and response ranges before using the result. For file changes, check for `SOURCE_CHANGED`. |

Range requests let you fetch part of a file first. SQL that sorts or aggregates the entire input
or rereads multiple ranges can transfer about as many bytes as the whole file, or more.
