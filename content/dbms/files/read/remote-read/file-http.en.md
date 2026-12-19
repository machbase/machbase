---
type: dbms
title: Query file and HTTP(S) URIs
weight: 10
toc: true
description: Check path encoding, duplicate rows, byte ranges, and file versions against query results.
nextstep: files/read/multiple-files
aliases:
  - /dbms/dfq/remote-read/file-http/
  - /dbms-9.0/dfq/remote-read/file-http/
---

{{< dbms_since "v9.0.0" >}}

After starting the [dedicated practice service](/dbms/files/read/remote-read/#setup), run `file.sql`
and `http.sql`. The first CSV has 100 rows, and `v` sums to 50,500. Check the CSV first as a server
file, then over HTTP. HTTPS verifies the certificate’s trust chain and hostname. To trust the practice
certificate, specify the generated PEM in a per-call SYS option or use the server’s default CA settings.

| Where do results start to differ? | What to check |
|---|---|
| A file with spaces in its name cannot be found | [How ordinary paths and file URIs handle %20](#local-paths-and-file-uris) |
| Combining two addresses doubles the sensor totals | [Source files and duplicate rows](#multi-http) |
| High network usage despite LIMIT | [Parquet read ranges](/dbms/files/read/operations/#remote-read-spool) |
| The read must fail if the source file is replaced | [Check source identity with SHA-256](#query-scope-and-source-verification) |

## Local paths and file URIs {#local-paths-and-file-uris}

| Input | How it is resolved |
|---|---|
| `/data/a%20b.csv` | The file name contains the literal characters `%20`. |
| `file:///data/a%20b.csv` | Denotes a space in the URI and opens `a b.csv`. |
| `file://localhost/data/events.csv` | Opens a local file on the server. |
| `file:///C:/data/events.csv` | Opens a file on the C drive of a Windows server. |

Ordinary relative paths resolve against the server working directory. For a local file URI, omit
the authority or use `localhost`. Directory privileges and OS permissions apply to the resolved
file. The URI path is decoded once. Encode backslashes in remote object keys as `%5C`. Double any
single quote in a SQL string.

### Read CSV by absolute server path {#read-csv-by-absolute-server-path}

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

### Read the same CSV with a file URI {#read-the-same-csv-with-a-file-uri}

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

**Represent spaces as %20 in a URI**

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

**Use %20 literally in a path**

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

Use the files from the [multi-input lab](/dbms/files/read/remote-read/#multi-lab). The DB
server resolves paths after `file:///`. Each URI in either form follows the same decoding rules
and directory permissions.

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

The first query returns IDs 1–4. The second returns `n=4` and `total=100`. `/data/*.csv` searches
for matching files. `file:///data/*.csv` looks for a single file with an asterisk in its name.

## HTTP CSV and HTTPS Parquet {#http-csv-and-https-parquet}

Set `format` and `type.*` to compare the two sample columns using the same SQL types. Only SYS
can set `source.tls.ca_file` in the HTTPS example. Regular users rely on the CA configured by the
administrator and their remote read privileges.

**Read a CSV file over HTTP**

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

**Read a Parquet file over HTTPS**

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

You can specify the format of the two CSV files or let the reader detect the JSON list automatically.
Both queries below return four rows from (1, 10) through (4, 40).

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

Reading two identical CSV files at different paths retains all 4 rows. The sum is `(10 + 20) × 2 = 60`.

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

[Two Parquet files over HTTPS with a private certificate](/dbms/files/read/remote-read/#https-union)
· [Signed URL lists](/dbms/files/read/remote-read/s3/#signed-list)

### Check MCAP transfer over HTTP {#mcap-transfer}

This example reads `frame.mcap` from the [message count exercise](/dbms/files/read/formats/mcap/#count-messages)
over a local HTTP server. Compare the HTTP server logs for the two consistency settings on the
same file. The results below use the default `remote_range=false`. The [`remote_range=true` exercise](/dbms/files/read/remote-read/ranges/#binary)
requests several ranges of the same file.

| Consistency | Messages | GET requests | Response body |
|---|---:|---:|---:|
| Default | 201 | 1 | 811,715 B |
| `strong` | 201 | 1 | 811,715 B |

[`source_bytes`](/dbms/files/read/operations/#source-bytes) counts repeated reads of the
same range. This counter alone cannot tell you how many downloads occurred. Request counts and
response sizes depend on the server and read path. The `strong` setting checks source consistency.

## Query scope and source verification {#query-scope-and-source-verification}

`LIMIT 1` limits the result to one row. The amount transferred depends on the conditions for partial
reads and the ranges the query needs. See [Remote Parquet transfers](/dbms/files/read/operations/#remote-read-spool).

To verify a specific version of the source, use `source.consistency=strong` with the supplied SHA-256
revision. Specify `sha256:` followed by 64 uppercase hexadecimal digits. A hash mismatch raises `SOURCE_CHANGED`.

**Return one row from Parquet over HTTP**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.parquet',
    'format=parquet'
)
LIMIT 1;
```

### Verify HTTP content with SHA-256 {#verify-http-content-with-sha-256}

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

`http.sql` also includes examples for aggregates, JSONL, RAW stored bytes, empty CSV and TSV headers,
and redirects to an allowed address. RAW returns the original Parquet file size in TOTAL_BYTES.
A URL’s query string is sent to the remote server. Its fragment is omitted. Run `/tmp/dfq-read-lab/sql/http.sql`
for the complete set of queries. If one fails, see [Errors and fixes](/dbms/files/read/troubleshooting/#remote-read-errors).

## Check the server’s internet access with public data {#check-the-servers-internet-access-with-public-data}

If the server has internet access and its CA is configured to trust public certificates, a SYS session
can read Vega's Barley JSON and NOAA GHCN's public S3 data. The NOAA file is a gzip-compressed CSV
with no header.
The queries below use public addresses, so no AWS account is needed.

```sql
-- Count JSON rows in the public Vega dataset
SELECT COUNT(*) AS N
FROM READ('source=https://raw.githubusercontent.com/vega/vega-datasets/main/data/barley.json',
          'format=json');

-- Read a gzipped CSV without a header from a public NOAA GHCN object on S3
SELECT COUNT(*) AS N
FROM READ('source=s3://noaa-ghcn-pds/csv.gz/1763.csv.gz',
          'source.s3.auth=anonymous', 'source.s3.region=us-east-1',
          'source.s3.endpoint=https://s3.us-east-1.amazonaws.com',
          'source.s3.addressing_style=virtual',
          'format=csv', 'compression=gzip', 'header=false', 'auto_detect=false');
```

The Barley JSON query returns 120 rows and the NOAA file 730. When the public files are updated, or
the server's outbound connectivity is restricted, reproduce the results with the local exercises.
[The public data SQL](/assets/dbms/en/9.0/dfq/remote-read/sql/public.sql) ·
[The Vega Barley source](https://github.com/vega/vega-datasets/blob/main/data/barley.json) ·
[NOAA GHCN public data](https://registry.opendata.aws/noaa-ghcn/)
