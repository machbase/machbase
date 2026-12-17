---
type: docs
title: '12.10 Privileges and Operations'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfq/operations/
---

{{< dbms_since "v9.0.0" >}}

Querying a local file requires both DB and server OS privileges. A remote query uses the privileges
for the actual connection address and the credential source. READ privileges through a VIEW are
checked against the executing user.

## Directory Privileges

SYS grants the privilege on an existing absolute directory. analyst is an example of a user that
already exists.

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

It permits regular files in that directory and its subdirectories, and the same boundary applies to
an explicit READ, a quoted FROM, raw, and inspect. OS read permission is required as well. Several
files and a glob are checked file by file.
A REVOKE takes effect from the next execution and the next open, while an already open cursor runs
out its existing lifetime.

Do not use symbolic links or parent traversal in an authorized path. On Windows, use a local absolute
path including the drive; UNC paths, device paths, junctions and reparse points, and other paths that
cannot be authorized safely are not permitted. A relative path is resolved against the server's
working directory, not the client's.
An unprivileged query made only to learn whether a file exists is not permitted either.

## File Changes and Consistency

best_effort does not guarantee the whole file content as an immutable snapshot during execution.
When you need fixed content, use the supported source.consistency=strong. A large source and multiple
sources incur copying, checking, and temporary space costs, so check the range you need and the
reader's limits.

The source revision and mapping tokens and the structural schema ID are different things. When a
re-query raises SOURCE_CHANGED or MAPPING_CHANGED, explore again rather than reusing a stale token
under different settings. Do not attach file snapshot options to SQL input.

## Parallelism, Memory, and Temporary Disk

The parallel=auto/true/false and the threads bound of CSV/TSV and JSON/JSONL apply according to the
reader.
Check CPU_COUNT and the effective worker count, and do not assume auto is always faster.
Do not read the synchronous execution of Parquet, NumPy, MCAP, HDF5, and LeRobot as the same
parallelism contract.

MAX_QPX_MEM, the type limits of SQL results, and each reader's record, decompression, spool, and
metadata budgets all apply together.
When memory runs short, the supported operations can switch to temporary disk, but the same hard cap
is not guaranteed for every decoder's internal heap. On an error or when disk runs out, a truncated
result is never treated as success.

## Cancellation and Measurement

Use QUERY_TIMEOUT, SQLCancel, or a session cancellation from an administrative connection, and clean
up open cursors.
Do not use some rows from a cancelled request as a complete result.
EXPLAIN FULL runs the query for real and therefore creates load. Separate the times for prepare,
inference, execution, the full fetch, and decoding and post-processing. Do not compare the time of a
simple aggregate with that of transferring the whole raw content.

A successful LIMIT is not a successful check of the whole file. Corruption in a compressed chunk may
only be found when that chunk is read. Listing LeRobot media does not confirm the existence,
content, and temporal consistency of the actual video.

## CSV/TSV Parallelism and Execution Statistics

threads is the bound on concurrently submitted tasks, from 1 to 32, and the default is
min(4,CPU_COUNT).
With the default CPU_COUNT of 1, auto is sequential too, and threads=1 is sequential as well. auto
uses the input size and the measured compression ratio and starts parallel processing once the
decoded input is estimated or observed to be 8 MiB or more.
true requests the parallel path even on a small input but does not guarantee that workers are
actually used.

```sql
EXPLAIN FULL SELECT id,label FROM READ('/srv/dfq/sensor.csv',
 'parallel=auto','threads=4','type.label=TEXT') ORDER BY label LIMIT 3;
```

Check CSV_PARALLEL's requested, effective, used, worker_rows, and auto_decision.
Sequential is normal for a small sample. workers is the number of distinct workers actually used
during execution and may differ from threads. decoded_bytes is the logical bytes after UTF-8
decoding, not physical disk I/O.

TEXT_TOPN shows K=LIMIT+OFFSET, seen, stored, peak_rows, peak_bytes, and transitions.
When candidate memory runs short it switches to a temporary-disk sort, and a small LIMIT does not
remove the reading and expression evaluation of all the input. The 32 KiB limit on a GROUP_CONCAT
result is kept.

## READ Execution Counters in EXPLAIN FULL

- `READ_SCAN` counts the rows the reader returned during traversal. It includes rows traversed before
  a `row=` selection, and the count does not grow when the position of the selected row is re-read to
  compose the value.
- `READ_INPUT.source_bytes` is the bytes the source interface returned during DATA execution.
  `decoded_bytes` counts the conversion input of CSV and JSON, the NPY decoder input of NPY and NPZ,
  and the decoded message input of MCAP. For HDF5 and Parquet it counts the numeric values the
  decoder delivered along with the logical bytes of strings and binaries. LeRobot sums the counters
  of the step Parquet files.
- `READ_ARRAY` records the native ARRAY payload delivered to the SQL result.

### When source_bytes exceeds file size {#source-bytes}

The [message count sample](../formats/mcap/#count-messages) `frame.mcap` is 811,715 bytes. The
following statement executes the query and reports its counters.

```sql
EXPLAIN FULL SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

Look for `READ_SCAN` and `READ_INPUT` in the default query plan.

```text
READ_SCAN rows=201
READ_INPUT source_bytes=2555244 decoded_bytes=801612
```

This example uses the same file on Machbase 9.0 Standard Edition for Linux x86-64. Only the final
`decode` option varies.

| Setting | Messages | `source_bytes` | `decoded_bytes` |
|---|---:|---:|---:|
| Omitted | 201 | 2,555,244 | 801,612 |
| `decode=auto` | 201 | 2,555,244 | 801,612 |
| `decode=none` | 201 | 2,509,934 | 0 |

`source_bytes` sums bytes returned by the input layer during execution. Reading the same region
again adds to the total. MCAP can check chunk CRCs and compare indexed offsets and timestamps
against the source. Reusing message headers already read for these checks preserves integrity
checks.

`decoded_bytes` counts the message bytes entering the decoder. Skipping array conversion to TEXT may
leave this input count unchanged. Zero with `decode=none` indicates that body decoding was disabled.

Counters depend on the version and read path. Measure elapsed time separately, check physical disk
reads in OS statistics, and use server logs for
[HTTP transfer size](../remote-read/file-http/#mcap-transfer).

[04-explain.sql](/assets/dbms-9.0/dfq/mcap-count/04-explain.sql)

## Check BINARY size and memory {#binary-size}

Each READ BINARY value is limited to 64 MiB (67,108,864 bytes). Reader record limits or memory
budgets may apply first. Check the actual byte count with `LENGTH` or the SDK.

```sql
SELECT LENGTH(image) AS bytes
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);
```

The two [sample](../#binary-lab) rows hold 10,016 and 2,672 bytes. `LIMIT` restricts row count.
Check supported [RAW representations](../extract/#binary-or-raw) to split a large value.
[Stream](../clients/#save-images) multiple rows.

## Remote ENDPOINT Read Privileges {#endpoint-read-permissions}

Directory privileges apply to local paths and `file://`. For a remote request, SYS permits an
existing user of the current database a combination of **the actual connection address and the
credential source**.
When reading through a VIEW, the executing user's privileges are checked too. SELECT privilege on
the VIEW itself is also required.

| Authentication clause | The authentication used in the actual request |
|---|---|
| Omitted | Public HTTP(S), anonymous S3 and FTP(S), a presigned HTTPS URL, TFTP |
| `PROFILE 'production'` | The keys of that profile in the AWS shared file |
| `USING ENVIRONMENT` | The server's AWS credential environment variables |
| `USING NETRC` | The FTP and FTPS accounts in the server's .netrc |

The `/tmp/dfq-read-lab/sql/grant.sql` created by the exercise service sets up, in turn, the
directory, public HTTP, two credential sources for the same S3 address, an FTPS account, and SELECT
privilege on the VIEW. Below is the remote-privilege portion, based on the exercise ports used in
this document.

```sql
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' PROFILE 'dfq-lab' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' USING ENVIRONMENT TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'ftps://127.0.0.1:18990' USING NETRC TO DFQ_REMOTE_LAB;
```

- The scheme, host, and effective port are normalized before comparison. `https://files.example` and
  `https://files.example:443` are the same privilege target. Privileges are not subdivided by putting
  a path or a host pattern in the address.
- `s3://` uses the actual HTTP(S) address after translation. Under the virtual style the privilege
  target is the host that includes the bucket; under the path style it is the endpoint host. When the
  SQL overrides the address, grant the privilege for the changed address.
- Even when the connection settings come from `AWS_PROFILE`, taking the keys from environment
  variables requires the `USING ENVIRONMENT` privilege. Authorize according to the actual credential
  source.
- Privileges are checked before the remote request and at each redirect destination. A request using
  credentials or a presigned URL cannot be redirected to a different connection address. A switch
  from HTTPS to HTTP is rejected as well.
- A `REVOKE` applies to the next execution and is checked again when an already prepared SQL
  statement is re-executed.

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

Check the result after applying the privileges with `analyst.sql`. Querying the same VIEW after
revoking those privileges raises `ACCESS_DENIED`. For the syntax, see
[ENDPOINT READ privileges](/dbms/reference/sql/syntax/user-auth-syntax/#read-on-endpoint).

### Check access to the second file {#list-privileges}

Each local file requires directory and OS permissions. Each remote address requires access to its
endpoint and authentication method. Permission for the first host does not grant access to others.

In the [lab](../remote-read/#multi-lab), run `grant.sql` as SYS, then `multi-analyst.sql` as DFQ_REMOTE_LAB. With both grants the count is 4.

```sql
SELECT COUNT(*) AS n
FROM READ(
    'http://127.0.0.1:18081/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'header=true'
);
```

Run `revoke-http.sql` as SYS to remove the second grant. Repeating the query as the same user now
returns ACCESS_DENIED. Prepared statements also recheck privileges at execution. Finish with
`cleanup.sql` as SYS.

One statement can reference at most 4,096 remote files and a strong set can contain at most 256. Lower reader limits take precedence. Check sources and permissions on re-execution. Discard incomplete results after a strong consistency error or cancellation. Check [transfer and spool usage](#remote-read-spool) across the statement.

## TLS and the Account File {#remote-read-auth}

| Server setting | Role |
|---|---|
| `READ_REMOTE_CA_FILE` | The path of the PEM CA bundle used to verify server certificates under TLS |
| `READ_REMOTE_NETRC_FILE` | The server-side file path where per-host FTP and FTPS account details are looked up |

With the CA bundle omitted, Linux uses `/etc/ssl/certs/ca-certificates.crt`, macOS
`/etc/ssl/cert.pem`, and Windows `MACHBASE_HOME/conf/read-remote-ca.pem`.
HTTPS, HTTPS S3, explicit FTP TLS, and FTPS all check the trust chain and the host name.

The administrator registers a `machine` entry for the target host in the .netrc file.

```text
machine archive.example
    login read-service
    password <FTP_PASSWORD>
```

Restrict the file permissions so that only the server's execution account can read it. When no file
is specified, or no entry matches the host, anonymous FTP(S) is used. If reading the file fails, or
the account in that entry is incomplete, an error is raised. A `default` entry does not substitute
for another host's account. Do not put an account directly in a URL's `user:password@` or in a READ
option.

SYS can specify `source.tls.ca_file` and `source.ftp.netrc_file` on a READ call to choose the server
files that call will use. When omitted, the server settings apply.
An ordinary user cannot specify per-call server file paths, and the same restriction applies through
a VIEW. See [the FTP TLS options](../remote-read/ftp-tftp/).

## Remote Downloads and Temporary Space {#remote-read-spool}

For HTTP(S) and S3 Parquet, a valid Range response and a strong ETag allow the server to read the
footer and required ranges. Eligible time predicates use Parquet statistics to skip row groups.
Groups without usable statistics are read and filtered in SQL. If the object version changes
during the query, READ returns `SOURCE_CHANGED`.

The default, `validate_columns=all`, validates all native columns in accessed rows.
For remote native Parquet, `validate_columns=projected` reads and validates only the columns
needed for output, filters, and joins. Value errors in unread columns are outside this validation scope.

Even a small Parquet file can require many Range GETs when it contains many columns and row groups.
Request latency can make scans with similar transfer sizes take different amounts of time.
For sequential scans of all columns, the server reads ahead to reduce requests. A query that stops
early with LIMIT may therefore transfer more data than the returned rows require. Consider
`validate_columns=projected` if validating selected columns is sufficient. Use
`source.consistency=strong` when you need a fixed snapshot. It requires a full download and temporary space.

The server downloads the whole file when Range is unavailable or a strong ETag is missing.
CSV, physical RAW, and queries requesting SHA-256 consistency verification also use full downloads.
These downloads use private temporary files under `DBS_PATH`, which defaults to `MACHBASE_HOME/dbs`.

The default of `READ_REMOTE_MAX_SPOOL_BYTES` is **1 TB (1,000,000,000,000 bytes)**.
It sums the remote files, nested SQL sources, and other READ temporary storage of the same SQL
statement.
Failing to create or write the temporary file is an `IO_ERROR`, and exceeding the limit is a
`LIMIT_EXCEEDED`.
When the query ends, or on an error, a cancellation, or a closed connection, the files and the
reserved space are released.

| Execution style | Download lifetime |
|---|---|
| Prepare and execute within one request, as with a plain SELECT under `machsql -f` | The file from the same READ's prepare stage is handed to the execution. |
| PREPARE and EXECUTE separately | The schema is confirmed at prepare time and the file is then closed. Each execution fetches the source with the current privileges and credentials. |

Specifying `source.consistency=strong` or `source.expected_revision=sha256:...` computes the SHA-256
of the source bytes received. A differing hash is a `SOURCE_CHANGED`.
No public SHA-256 revision is issued for a default best_effort temporary file.
The keys are read again at execution time, so new credentials can apply to the next execution.
To change an environment variable, arrange for the changed value to reach the server process.

To stop a SQL statement mid-transfer, check `V$SESSION.ID` from a separate SYS session and run
`ALTER SYSTEM CANCEL SESSION <SID>`. A SQLCLI cancellation or a closed connection also cleans up the
transfer in progress and the temporary space. An aborted file is never handed to the reader.
See [resolving remote READ errors](../troubleshooting/#remote-read-errors).

### Check transfer volume {#remote-parquet-io}

{{< dbms_since "v9.0.0" >}}

This public S3 example runs without AWS credentials. Ordinary database users need the ENDPOINT
grant for anonymous requests. `EXPLAIN FULL` executes the query.

```sql
EXPLAIN FULL
SELECT VendorID
FROM READ(
    's3://athena-examples-us-east-1/notebooks/yellow_tripdata_2016-01.parquet',
    'format=parquet', 'source.s3.region=us-east-1',
    'source.s3.auth=anonymous', 'validate_columns=projected'
)
LIMIT 5;
```

Check the following fields in `PARQUET_IO`. Remove `EXPLAIN FULL` to see the actual rows.
Transfer volume depends on file layout, column selection, and predicates.

| Field | Meaning |
|---|---|
| list_requests | Number of S3 object-list requests |
| selected_files | Number of selected files |
| row_groups | Number of row groups read |
| transferred_bytes | Bytes transferred from remote sources |

## DFE · COPY

In the current database, SYS grants COPY on the destination to an existing user. Table and view inputs require query privileges. READ sources need their own READ grant. Each execution checks the grant again, even for prepared statements.

READ_REMOTE_MAX_SPOOL_BYTES limits concurrent temporary storage per statement (default 1,000,000,000,000 bytes). Add together remote READ inputs, NPY/NPZ/HDF5 work files and HTTPS output under DBS_PATH. Check free space on the destination filesystem too.

[13.11 Privileges and operations](/dbms/dfe/operations/)

## Access for validation and loading {#load-access}

Even `VALIDATE COPY` requires file read access and INSERT on the target.
For an existing LOADER account and SYS-owned ZZ_MAP, an administrator can grant access to the required directory and table.

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO LOADER;
GRANT INSERT ON SYS.ZZ_MAP TO LOADER;
```

Qualify another owner's table as `SYS.ZZ_MAP`.
Revoking READ blocks both validation and loading.
COPY TO requires separate output permissions.
