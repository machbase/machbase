---
type: docs
title: '12.12.1 File URIs and HTTP(S)'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfq/remote-read/file-http/
---

{{< dbms_since "v9.0.0" >}}

Check the same CSV as a server file first, then query it over HTTP. Under HTTPS the server
certificate's trust chain and host name are verified. To trust the exercise certificate, specify the
generated PEM through a per-call option as SYS, or use the server's default CA setting.

## Local Paths and file URIs

| Input | How it is resolved |
|---|---|
| `/data/a%20b.csv` | The file name contains the literal characters `%20`. |
| `file:///data/a%20b.csv` | Denotes a space in the URI and opens `a b.csv`. |
| `file://localhost/data/events.csv` | Opens a local file on the server. |
| `file:///C:/data/events.csv` | Opens a file on the C drive of a Windows server. |

An ordinary relative path is resolved against the server's working directory. For a local file URI,
omit the authority or use `localhost`. Directory privileges and OS permissions apply to the resolved
file.
A URI path is decoded once, and a backslash in a remote object key is encoded as `%5C`.
Double a single quote inside a SQL string.

**Reading a CSV by an ordinary server path**

```sql
SELECT id, v
FROM READ(
    'source=/tmp/dfq-read-lab/files/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**Reading the same CSV by a file URI**

```sql
SELECT id, v
FROM READ(
    'source=file:///tmp/dfq-read-lab/files/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**Denoting a space as %20 in a URI**

```sql
SELECT id, v
FROM READ(
    'source=file:///tmp/dfq-read-lab/files/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**Using %20 literally in a path**

```sql
SELECT id, v
FROM READ(
    'source=/tmp/dfq-read-lab/files/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

## Read two file URIs {#multi-file-uri}

Use the files from the [multi-input lab](../#multi-lab). The DB server resolves paths after `file:///`. Each URI in either form follows the same decoding rules and directory permissions.

```sql
SELECT id, v
FROM READ(
    'file:///tmp/dfq-read-lab/files/multi-1.csv',
    'file:///tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'sources=file:///tmp/dfq-read-lab/files/multi-1.csv,file:///tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
);
```

The first query returns IDs 1–4. The second returns `n=4` and `total=100`. The path `/data/*.csv`
expands a glob, while `file:///data/*.csv` addresses one file with a literal asterisk.

## HTTP CSV and HTTPS Parquet

Specifying `format` and `type.*` lets you compare the exercise's two columns in the same SQL types.
The `source.tls.ca_file` in the HTTPS example can be specified only by SYS. An ordinary user relies on
the server CA the administrator configured and on remote read privileges.

**Reading a CSV over HTTP**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**Reading a Parquet over HTTPS**

```sql
SELECT id, v
FROM READ(
    'source=https://127.0.0.1:18443/measurements.parquet',
    'format=parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
)
ORDER BY id;
```

## HTTP lists and duplicate rows {#multi-http}

Specify CSV explicitly or let READ detect a list of JSON files. Both queries return four rows from
(1, 10) to (4, 40).

```sql
SELECT id, v
FROM READ(
    'http://127.0.0.1:18080/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'format=csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=http://127.0.0.1:18080/multi-1.json,http://127.0.0.1:18080/multi-2.json'
)
ORDER BY id;
```

Two different paths with identical contents still yield four rows. The sum is `(10 + 20) × 2 = 60`.

```sql
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'http://127.0.0.1:18080/multi-1.csv',
    'http://127.0.0.1:18080/multi-repeat.csv',
    'header=true'
);
```

Use `filename=true` to inspect the origin of each row. IDs 3 and 4 come from multi-2.csv and IDs 1
and 2 from multi-1.csv.

```sql
SELECT id, filename
FROM READ(
    'http://127.0.0.1:18080/multi-2.csv',
    'http://127.0.0.1:18080/multi-1.csv',
    'header=true',
    'filename=true'
);
```

[Two HTTPS Parquet files and a private CA](../#https-union) · [Signed URLs](../s3/#signed-list)

### Check HTTP transfer size for MCAP {#mcap-transfer}

This example serves [the counting lab](../../formats/mcap/#count-messages) file `frame.mcap` over
local HTTP. We ran the count once with default consistency and once with
`source.consistency=strong`, checking the HTTP server log after each run.

| Consistency | Messages | GET requests | Response body |
|---|---:|---:|---:|
| Default | 201 | 1 | 811,715 B |
| `strong` | 201 | 1 | 811,715 B |

[`source_bytes`](../../operations/#source-bytes) includes repeated reads of the same range. Use HTTP
logs to count downloads. Request counts and response sizes depend on the server and read path. The
`strong` setting checks source consistency.

## Query Scope and Verifying the Source

`LIMIT 1` limits the result to one row. Transfer volume depends on whether partial reads are available and which data the query needs. See [Remote Parquet transfer](../../operations/#remote-read-spool).

To verify a fixed source, use `source.consistency=strong` together with the SHA-256 revision you were
given. Write the revision as 64 upper-case hexadecimal digits after `sha256:`.
A file whose hash differs shows up as `SOURCE_CHANGED`.

**Returning one row from an HTTP Parquet**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.parquet',
    'format=parquet'
)
LIMIT 1;
```

**Verifying an HTTP source by SHA-256**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.parquet',
    'format=parquet',
    'source.consistency=strong',
    'source.expected_revision=sha256:451626398ABD8635EB32FDAC6CA854748A80EDDDFCCDBD33DE31F9AFA4D5BB34'
)
ORDER BY id;
```

`http.sql` also holds examples for aggregates, JSONL, RAW stored bytes, an empty CSV and TSV header,
and a redirect to a permitted address. The TOTAL_BYTES of RAW is the byte length of the source
Parquet. A query in the URL is used in the remote request, while a fragment is not sent with it.
For all the queries, run `/tmp/dfq-read-lab/sql/http.sql`. On failure, see
[errors and resolutions](../../troubleshooting/#remote-read-errors).

## Checking the Server's Internet Connectivity with Public Data

If the server has internet access and its CA is configured to trust public certificates, a SYS session
can read Vega's Barley JSON and NOAA GHCN's public S3 data. The NOAA file is a gzip-compressed CSV
with no header.
The queries below use public addresses, so no AWS account is needed.

```sql
-- The JSON row count of the public Vega data
SELECT COUNT(*) AS N
FROM READ('source=https://raw.githubusercontent.com/vega/vega-datasets/main/data/barley.json',
          'format=json');

-- Reading a headerless gzip CSV from the public NOAA GHCN S3 object
SELECT COUNT(*) AS N
FROM READ('source=s3://noaa-ghcn-pds/csv.gz/1763.csv.gz',
          'source.s3.auth=anonymous', 'source.s3.region=us-east-1',
          'source.s3.endpoint=https://s3.us-east-1.amazonaws.com',
          'source.s3.addressing_style=virtual',
          'format=csv', 'compression=gzip', 'header=false', 'auto_detect=false');
```

The Barley JSON query returns 120 rows and the NOAA file 730. When the public files are updated, or
the server's outbound connectivity is restricted, reproduce the results with the local exercises.
[The public data SQL](/assets/dbms-9.0/dfq/remote-read/sql/public.sql) ·
[The Vega Barley source](https://github.com/vega/vega-datasets/blob/main/data/barley.json) ·
[NOAA GHCN public data](https://registry.opendata.aws/noaa-ghcn/)
