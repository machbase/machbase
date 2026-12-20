---
type: dbms
title: READ privileges and remote files
weight: 100
toc: true
description: Check account permissions, temporary storage, and file statistics in execution plans for local and remote reads.
nextstep: files/read/troubleshooting
aliases:
  - /dbms/dfq/operations/
  - /dbms-9.0/dfq/operations/
---

{{< dbms_since "v9.0.0" >}}

A path readable by the database server can still be inaccessible to the current database user.
Check permissions for the input location and the operation you intend to perform.

| Task | Database privileges to check | Server checks |
|---|---|---|
| Read a local file or `file://` URI | [READ ON DIRECTORY](#directory-privileges) | File read access for the server account |
| Read `@owner.name/path` | [READ ON STAGE](/dbms/files/stage/privileges/#actions) | Owner, enabled state and file access |
| Read over HTTP, FTP or S3 | [READ ON ENDPOINT](#endpoint-read-permissions) | Address and [authentication settings](#remote-read-auth) |
| READ inside a VIEW | SELECT on the view and READ on the source for the user querying the view | Source exists and is accessible at execution time |
| Read several URIs together | [Every endpoint](#list-privileges) | Permissions and expiration for each file |
| Check loadability without loading | [READ and destination INSERT](#load-access) | Table owner, name and input location |
| Write results to a file | Read access to inputs and [direct COPY or stage WRITE](/dbms/files/export/operations/) | Storage permissions and free space |

Using `LIMIT` to return fewer rows may have little effect on the transfer volume or temporary space
needed to inspect the source. For remote files, check [downloads and temporary space](#remote-read-spool).
For large camera datasets, check [binary sizes](#binary-size).

## Directory privileges {#directory-privileges}

SYS grants an existing user `analyst` access to a directory. Specify the directory as an absolute
path on the server. The first statement below grants access. **The second revokes it.** Run only
the first to let the user read files.

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

The grant covers regular files in the named directory and all subdirectories. The same access boundary
applies to explicit READ, a quoted FROM, raw and inspect. OS read access is required too. Lists
and globs check each file individually. REVOKE applies on the next execution and new file open.
An already open cursor retains its original lifetime.

Keep symbolic links and parent directory traversal out of approved paths. On Windows, use an absolute
local path with a drive letter. Unsafe paths such as UNC paths, device paths, junctions and reparse
points are rejected. Relative paths resolve against the server’s working directory. Even a file
existence check requires permission.

## File changes and consistency {#file-changes-and-consistency}

If files are replaced periodically, the same SQL statement can return different data.

| Consistency requirement | Method | Considerations |
|---|---|---|
| Query the current file normally | Default `best_effort` | The entire source is not pinned during execution |
| Keep a fixed version throughout a query | `source.consistency=strong` for supported inputs | Requires copying, verification and temporary space |
| Match a file against the supplied original | [Verify SHA-256](/dbms/files/read/remote-read/file-http/#query-scope-and-source-verification) | A hash mismatch raises `SOURCE_CHANGED` |

Distinguish source revision and mapping tokens from the structural schema ID. If reading again
raises SOURCE_CHANGED or MAPPING_CHANGED, repeat discovery with the current settings. Avoid reusing
an old token with changed options. File snapshot options cannot be used for SQL input.

## Parallelism, memory and temporary disk space {#parallelism-memory-and-temporary-disk-space}

| What to check | Scope |
|---|---|
| `parallel`, `threads` | CSV/TSV and JSON/JSONL follow format-specific parallel processing rules. Check `CPU_COUNT` and the actual worker count. |
| Synchronous reads | The CSV worker count rules do not carry over to Parquet, NumPy, MCAP, HDF5 or LeRobot. |
| `MAX_QPX_MEM` | Format-specific limits on record size, decompression, temporary storage and metadata apply in addition to SQL working memory limits. |

Some operations use temporary disk space when memory runs low. Actual memory used by internal decoders
can differ from `MAX_QPX_MEM`. If an error or lack of disk space interrupts a query, you may have
received only some rows.

## Cancellation and measurement {#cancellation-and-measurement}

Set a time limit with `QUERY_TIMEOUT`. To stop a query, use `SQLCancel` or cancel the session from
an administrative connection, then close open cursors. Never use a partial set of rows as the final result.

`EXPLAIN FULL` actually runs the query. File schema inference, query execution and receiving and
decoding all rows on the client are separate stages. Counting rows and transferring the entire
file payload also involve different amounts of work.

A successful query with LIMIT verifies only a subset of the file. Corruption in a compressed chunk
can go undetected until the reader reaches it. Listing LeRobot media does not verify actual video
availability, contents or time alignment.

## CSV/TSV parallelism and execution statistics {#csv-tsv-parallelism-and-execution-statistics}

`threads` limits how many tasks may be submitted concurrently. The range is 1–32 and the default
is `min(4, CPU_COUNT)`. With the default CPU_COUNT of 1, auto runs sequentially. Setting threads=1
also forces sequential execution. Using input size and the observed compression ratio, auto starts
parallel work when decoding input is estimated or observed to be at least 8 MiB. Setting true requests
parallel processing even for small inputs but does not guarantee that workers will be used.

```sql
EXPLAIN FULL SELECT id,label FROM READ('/srv/dfq/sensor.csv',
 'parallel=auto','threads=4','type.label=TEXT') ORDER BY label LIMIT 3;
```

Inspect requested, effective, used, worker_rows and auto_decision in CSV_PARALLEL. Sequential execution
is normal for a small sample. The workers field counts distinct workers used at runtime and can
differ from threads. The decoded_bytes field gives logical bytes after UTF-8 decoding. Physical
disk I/O can differ.

TEXT_TOPN shows K=LIMIT+OFFSET, seen, stored, peak_rows, peak_bytes and transitions. If memory
for candidates runs low, the reader switches to sorting on temporary disk. Even a small LIMIT may
require reading and evaluating expressions across all input. The GROUP_CONCAT result limit remains 32 KiB.

## READ counters in EXPLAIN FULL {#read-counters-in-explain-full}

- `READ_SCAN` counts rows the reader returns during a scan. This includes rows visited before applying `row=`. Rereading the selected position to construct the value leaves the count unchanged.
- `READ_INPUT.source_bytes` measures the bytes returned by the source interface during DATA execution. `decoded_bytes` counts conversion input for CSV and JSON, NPY decoder input for NPY and NPZ, and decoded message input for MCAP. HDF5 and Parquet count logical bytes of numeric values, strings and binary data returned by the decoder. LeRobot sums the counters of the step Parquet files.
- `READ_ARRAY` records the native ARRAY payload delivered to the SQL result.

### When source_bytes exceeds file size {#source-bytes}

The [message count sample](/dbms/files/read/formats/mcap/#count-messages) `frame.mcap` is 811,715 bytes. The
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

This example queries the same file in Machbase 9.0 Standard Edition on Linux x86-64. Change only
the last `READ` option to compare results.

| Setting | Messages | `source_bytes` | `decoded_bytes` |
|---|---:|---:|---:|
| Omitted | 201 | 2,555,244 | 801,612 |
| `decode=auto` | 201 | 2,555,244 | 801,612 |
| `decode=none` | 201 | 2,509,934 | 0 |

`source_bytes` adds up the bytes the input layer returned during execution, counting a reread of
the same range again. MCAP can check chunk CRCs and compare indexed positions and times with the
source. It may reuse message headers already read while still performing those integrity checks.

`decoded_bytes` counts the bytes of messages passed to the decoder. Even if fewer arrays are converted
to TEXT, the input byte count can stay the same. A value of 0 with `decode=none` means payload
decoding was skipped.

Counters depend on the version and read path. Measure elapsed time separately, check physical disk
reads in OS statistics, and use server logs for
[HTTP transfer size](/dbms/files/read/remote-read/file-http/#mcap-transfer).

[04-explain.sql](/assets/dbms-9.0/dfq/mcap-count/04-explain.sql)

## Check BINARY size and memory {#binary-size}

READ can return up to 64 MiB (67,108,864 bytes) in one BINARY value. A reader’s record size or
working memory limit may apply first. Check the actual size with `LENGTH` or the number of bytes
received by the SDK.

```sql
SELECT LENGTH(image) AS bytes
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);
```

The two rows in the [sample file](/dbms/files/read/#binary-lab) contain 10,016 and 2,672
bytes. `LIMIT` limits the row count. To split a single large value, check the format’s [RAW representations](/dbms/files/read/extract/#binary-or-raw).
To process many rows, use [streaming](/dbms/files/read/clients/#stream).

## Remote ENDPOINT read privileges {#endpoint-read-permissions}

Directory privileges apply to local paths and `file://`. SYS grants existing users in the current
database remote access for a specific combination of **actual endpoint and credential source**.
Even when querying through a VIEW, the executing user needs those privileges and SELECT on the
VIEW itself.

| Authentication clause | The authentication used in the actual request |
|---|---|
| Omitted | Public HTTP(S), anonymous S3 and FTP(S), a presigned HTTPS URL, TFTP |
| `PROFILE 'production'` | Keys from the selected profile in the shared AWS file |
| `USING ENVIRONMENT` | The server's AWS credential environment variables |
| `USING NETRC` | FTP and FTPS accounts in the server’s .netrc file |

Create accounts and views and change privileges only in a [dedicated practice environment](/dbms/files/read/remote-read/#setup).
If account `DFQ_REMOTE_LAB` or view name `DFQ_REMOTE_LAB_VIEW` is already in use, prepare a different
practice database. The lab service generates `/tmp/dfq-read-lab/sql/grant.sql` to grant directory
access, public HTTP access, access with two credential sources for the same S3 address, FTPS account
access and SELECT on the view. The remote access grants below use the ports in this guide.

```sql
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' PROFILE 'dfq-lab' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' USING ENVIRONMENT TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'ftps://127.0.0.1:18990' USING NETRC TO DFQ_REMOTE_LAB;
```

- The server normalizes the scheme, host and effective port for comparison. The same grant covers `https://files.example` and `https://files.example:443`. The address cannot contain a path or host pattern to narrow the grant.
- For `s3://`, the grant uses the resolved HTTP(S) address. In virtual style it applies to the host including the bucket. In path style it applies to the endpoint host. If SQL overrides the address, grant access to the new destination.
- Even when connection settings come from `AWS_PROFILE`, keys obtained from environment variables require `USING ENVIRONMENT` access. Grant permission for the actual credential source.
- The server checks permissions before a remote request and at each redirect destination. Authenticated and presigned requests cannot redirect to another endpoint. Redirects from HTTPS to HTTP are also rejected.
- `REVOKE` takes effect on the next execution. Permissions are also rechecked when you rerun a prepared SQL statement.

To test access to both addresses together, wait until you have run `multi-analyst.sql` in the next
section before revoking the following privileges.

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

First check the regular user’s results with `analyst.sql`. After revocation, querying the same
view raises `ACCESS_DENIED`. For syntax, see [ENDPOINT READ privileges](/dbms/sql/syntax/user-auth-syntax/#read-on-endpoint).

### Check access to the second file {#list-privileges}

Each local file requires directory and OS permissions. Each remote address requires access to its
endpoint and authentication method. Permission for the first host does not grant access to others.

In the [practice environment](/dbms/files/read/remote-read/#multi-lab), have the administrator
run `grant.sql` once, then run `multi-analyst.sql` as `DFQ_REMOTE_LAB`. If you created the account
in the preceding section, do not recreate it. With access to both addresses, the result is 4.

```sql
SELECT COUNT(*) AS n
FROM READ(
    'http://127.0.0.1:18081/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'header=true'
);
```

Run `revoke-http.sql` as SYS to revoke access to the second address. The same user’s next execution
fails with ACCESS_DENIED. Prepared SQL statements also recheck permissions at execution time. After
the exercise, run `cleanup.sql` as SYS.

A statement accepts up to 4,096 remote files, or 256 in a strong input set. A smaller reader-specific
limit takes precedence. When rerunning prepared statements whose files could change, check the
source and permissions. If strong consistency detects a change or the transfer is canceled, discard
partial results. See also [transfer and temporary space](#remote-read-spool).

## TLS and the account file {#remote-read-auth}

| Server setting | Role |
|---|---|
| `READ_REMOTE_CA_FILE` | PEM CA bundle path for verifying TLS server certificates |
| `READ_REMOTE_NETRC_FILE` | Path on the server for looking up FTP and FTPS credentials by host |

With the CA bundle omitted, Linux uses `/etc/ssl/certs/ca-certificates.crt`, macOS
`/etc/ssl/cert.pem`, and Windows `MACHBASE_HOME/conf/read-remote-ca.pem`.
HTTPS, HTTPS S3, explicit FTP TLS, and FTPS all check the trust chain and the host name.

The administrator adds a `machine` entry for the target host to .netrc.

```text
machine archive.example
    login read-service
    password <FTP_PASSWORD>
```

Restrict file access so that the server account can read it. Without a specified file or a matching
host entry, the server uses anonymous FTP(S). An unreadable file or incomplete account details
in a matching entry raise an error. A `default` entry cannot substitute credentials for another
host. Never place credentials directly in the URL as `user:password@` or in READ options.

SYS can set `source.tls.ca_file` and `source.ftp.netrc_file` in a READ call to choose server-side
files for that call. Omitting them uses server settings. Regular users cannot specify server file
paths per call, even through a VIEW. See [FTP TLS options](/dbms/files/read/remote-read/ftp-tftp/).

## Remote downloads and temporary space {#remote-read-spool}

To fetch only the needed ranges first over HTTP(S) or S3, the remote service must supply valid
Range responses and a strong ETag. [Compare range requests and full responses for the same SQL](/dbms/files/read/remote-read/ranges/)
to distinguish the first request from the first response.

The CSV, JSONL and MCAP conditions in the table below apply to ordinary data queries on one remote
file. For multiple files, also check the [list restrictions](/dbms/files/read/multiple-files/).

| Single file | When the first read can be partial |
|---|---|
| CSV | Set `auto_detect=false` and match the header, delimiter and column types to the file. |
| JSONL | Set `sample_size` to a positive value |
| MCAP | Select a topic and set `remote_range=true` |
| Parquet | The reader can locate the metadata at the end of the file and the columns needed by the query |

### Parquet column validation and byte ranges {#parquet-column-checks}

Parquet uses metadata at the end of the file to locate row groups and columns. Applicable time
filters use Parquet statistics to select row groups. Without statistics, the reader reads the group
and evaluates the SQL condition. A change in object version during the same query causes `SOURCE_CHANGED`.

The default `validate_columns=all` validates all native columns in each accessed row. In a remote
native Parquet query, `validate_columns=projected` validates the values required for output, filters
and joins. Transfers may still include adjacent columns or metadata. Value errors in unread columns
remain undetected.

Even a small Parquet file can require several Range GET requests if it has many columns and row
groups. Each request adds latency, so similar transfer sizes can take different times. When reading
all columns sequentially, the server reads adjacent ranges ahead to reduce requests. If LIMIT ends
the query early, this may transfer more data than the returned rows need. Nearby column ranges
within a row group can share a request. Up to four disjoint ranges can be requested concurrently.
Even if a small `LIMIT` is satisfied in the first row group, large column chunks or row groups
may require far more bytes than the rows returned. Reads of multiple S3 objects can reuse connections
and file metadata, but access and version checks run each time a file is reopened.

### When a query downloads the whole file {#full-download}

Use `source.consistency=strong` when the contents must stay fixed. This requires a full transfer
and temporary space.

Without Range support or a strong ETag, the server downloads the whole file. Full downloads also
apply to CSV with automatic detection, JSONL inferring a schema from every row, default MCAP reads,
physical RAW reads and queries requesting SHA-256 consistency checks. An incorrect partial response
range or a source change during reading raises an error. Full downloads use private temporary files
under `DBS_PATH`, which defaults to `MACHBASE_HOME/dbs`.

`READ_REMOTE_MAX_SPOOL_BYTES` defaults to **1 TB** (1,000,000,000,000 bytes). Usage includes remote
files, nested SQL sources and other temporary READ storage in the same statement. Failure to create
or write a temporary file causes `IO_ERROR`. Exceeding the limit causes `LIMIT_EXCEEDED`. Query
completion, errors, cancellation or disconnection release the files and reserved space.

| Execution style | Lifetime of the downloaded file |
|---|---|
| Prepare and execute in one request, as for a regular SELECT in `machsql -f` | The same READ passes the file obtained during preparation to execution. |
| PREPARE and EXECUTE separately | Check the schema and close the file during preparation. Each execution downloads the source with current permissions and credentials. |

Setting `source.consistency=strong` or `source.expected_revision=sha256:...` calculates SHA-256
over the original bytes received. A hash mismatch raises `SOURCE_CHANGED`. In default best_effort
mode, temporary files do not expose a SHA-256 revision. Keys are read again at execution, so new
credentials can take effect on the next run. When changing environment variables, make sure the
server process receives the new values.

To stop a statement during transfer, check `V$SESSION.ID` in a separate SYS session and run `ALTER SYSTEM CANCEL SESSION <SID>`.
SQLCLI cancellation or disconnection also stops the transfer and releases temporary space. The
reader never receives an interrupted file. See [Troubleshoot remote READ errors](/dbms/files/read/troubleshooting/#remote-read-errors).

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

<a id="dfe--copy"></a>

## Export privileges and temporary space {#export-privileges-and-temporary-space}

Check input and output separately. Reading requires `READ`. Writing requires `COPY` on a direct destination or `WRITE` on a stage. Exporting
a table or view also requires SELECT access. Permissions are checked on every execution, including
prepared statements.

During file conversion, [temporary input space](#remote-read-spool) can also include NPY, NPZ and
HDF5 work files and HTTPS output. Check [export privileges and temporary space](/dbms/files/export/operations/).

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
