---
type: dbms
title: File URIs and remote storage
weight: 120
toc: true
description: Read the same sensor data by local path and URI, then compare row counts and totals.
nextstep: files/read/remote-read/file-http
aliases:
  - /dbms/dfq/remote-read/
  - /dbms-9.0/dfq/remote-read/
---

{{< dbms_since "v9.0.0" >}}

A **URI** identifies a resource and the scheme used to access it. An `https://` address refers
to a web resource and an `s3://` address identifies an object in a bucket. Because `READ()` runs
on the database server, that server must be able to reach the destination.

Suppose a sensor writes a file in the same format each day and last month’s files have moved to
remote storage. In `READ`, the path or URI specifies the **file location**, and options such as `format`
determine **how to interpret it**. After moving a CSV to HTTPS, you can query the same columns
if its header and types are unchanged.

To share a base URL, register a [remote stage](/dbms/stage/storage/). HTTP(S), FTP(S) and TFTP require explicit paths. S3 also supports listing.

{{< dbms-path "Read remote files on the server" "Path or URI" "Access and credentials" "File format" "Verify row count" >}}

| Location to read | Example address | Next step |
|---|---|---|
| A local file | `/data/events.csv`, `./data/events.csv`, `file:///data/events.csv` | [File URIs and HTTP(S)](/dbms/files/read/remote-read/file-http/) |
| An HTTP(S) file | `https://files.example/data/events.parquet` | [File URIs and HTTP(S)](/dbms/files/read/remote-read/file-http/) |
| An FTP(S) or TFTP file | `ftp://archive.example/events.csv`, `ftps://archive.example/events.csv`, `tftp://boot.example/events.csv` | [FTP, FTPS, TFTP](/dbms/files/read/remote-read/ftp-tftp/) |
| AWS S3 or a compatible store | `s3://robot-data/episodes/part-001.parquet` | [S3 and compatible stores](/dbms/files/read/remote-read/s3/) |

Machbase DBMS 9.0 Standard Edition supports this feature on Linux x86-64 and ARM64, macOS x86-64
and ARM64, and Windows x86-64. Even if the location is accessible, check that the installed package
supports the reader and options you need. The Machbase **server** opens files and network connections.
Relative paths, credential files, environment variables and `127.0.0.1` all refer to the server.

For one address, use `source=`. For several, list them as positional arguments or pass them in `sources=`.
Keep query strings and equals signs intact in signed URLs. [Input syntax](/dbms/files/read/read-options/#source-list)

If a request for just a few rows downloads a whole large file, check the format-specific read conditions
and first response in the [range request exercise](/dbms/files/read/remote-read/ranges/).

<a id="setup"></a>

## Try the same data through different paths {#try-the-same-data-through-different-paths}

You can run the sample service on a dedicated Linux server without an external storage account. **The full exercise ZIP does not include a virtual environment.**
Install Python 3.10 or later and OpenSSL on Linux. Start in the directory where you extracted the
ZIP. Use a dedicated installation and leave production profiles and privileges unchanged.

1. Download [the full exercise material](/assets/dbms/en/9.0/dfq/remote-read/samples.zip).
2. Open the [setup guide](/assets/dbms/en/9.0/dfq/remote-read/README.md), create a virtual environment in the first terminal and start the service. Use the same host as the Machbase server that will read the files. The path `/tmp/dfq-read-lab` must not already exist.

   ```bash
   python3 -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   .venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
   ```

3. When `DFQ lab ready` appears, leave the first terminal open. In a second terminal, follow the [setup guide](/assets/dbms/en/9.0/dfq/remote-read/README.md) to specify the CA and FTP account files for the dedicated DBMS, apply `server.env` and start the database. If any ports are in use, omit `--example-ports` to allocate other ports and use the generated SQL.
4. Copy the SQL from each section or run `/tmp/dfq-read-lab/sql/file.sql` and `/tmp/dfq-read-lab/sql/http.sql` using `machsql -f`. The paths and ports in this guide assume the commands above.
5. Confirm that `ID` and `V` are both LONG in the shared CSV and Parquet samples. The first row is (1, 10), the last is (100, 1000), and there are 100 rows in total. The sum of `V` is 50500.

| Exercise file | What to verify |
|---|---|
| `file.sql`, `http.sql` | Compare the same data using local paths, file URIs and HTTP(S) |
| `ftp.sql`, `s3.sql` | Authentication settings and reads by storage service |
| `multi.sql` | Syntax and results for multiple files |
| `errors.sql`, `multi-errors.sql` | Compare intentional failures with the diagnostics |

Run the presigned URL exercise within 30 minutes of issuance. Keep SQL and logs containing signed
URLs private. A regular user needs [directory or ENDPOINT read access](/dbms/files/read/operations/#endpoint-read-permissions)
before running the same queries. Run intentional errors separately from successful examples. When
finished, shut down the dedicated database server cleanly first. Then press Ctrl+C in the first
terminal to stop the service.

## Try a list of URLs {#multi-lab}

Run `/tmp/dfq-read-lab/sql/multi.sql` from the service you started above, one statement at a time.
The addresses and files are resolved from the database server. You need access to every input.

| Exercise | Expected result |
|---|---|
| [Local paths and file URIs](/dbms/files/read/remote-read/file-http/#multi-file-uri) | 4 CSV rows, sum 100 |
| [HTTP](/dbms/files/read/remote-read/file-http/#multi-http) · [FTP, FTPS, TFTP](/dbms/files/read/remote-read/ftp-tftp/#multi-ftp) | ID 1, 2, 3, 4 |
| [S3](/dbms/files/read/remote-read/s3/#s3-list) | CSV, JSON, Parquet |
| [Format errors](/dbms/files/read/troubleshooting/#multi-errors) | `multi-errors.sql` |

### Query multiple HTTPS files {#https-union}

Each Parquet file holds 12,000 rows. The `episode_index` ranges are 0–11,999 and 12,000–23,999. The
first query sets the format and the second detects it. Adjust the private CA path for your server.

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'https://127.0.0.1:18443/multi-1.parquet',
    'https://127.0.0.1:18443/multi-2.parquet',
    'format=parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'sources=https://127.0.0.1:18443/multi-1.parquet,https://127.0.0.1:18443/multi-2.parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);
```

| n | total |
|---:|---:|
| 24000 | 287988000 |

Separate reads below give the same result. Use this form when files need different options or
conversions.

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM (
    SELECT episode_index FROM READ('source=https://127.0.0.1:18443/multi-1.parquet',
        'format=parquet', 'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=https://127.0.0.1:18443/multi-2.parquet',
        'format=parquet', 'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem', 'source.consistency=strong')
) files;
```

### Combine different formats or protocols {#combine-different-formats-or-protocols}

For HTTP and HTTPS, or CSV and JSON, use one READ per input and combine compatible columns with
UNION ALL. This preserves duplicates and returns IDs 1–4 here.

```sql
SELECT id, v FROM (
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-2.json', 'format=json')
) files ORDER BY id;
```

[File combination rules by format](/dbms/files/read/multiple-files/#format-rules) · [Privileges and transfer volume](/dbms/files/read/operations/#remote-read-spool)
· [JOIN and ingestion](/dbms/files/read/analysis-load/)

<a id="dfe--copy"></a>

## Send query results to another store {#send-query-results-to-another-store}

Use `source.s3.profile` to read from S3 and `target.s3.profile` to write results to S3. The remote
destinations for `COPY TO FILE` are S3 and HTTPS PUT. Some input protocols are read-only.

[Write objects to S3](/dbms/files/export/s3/) · [HTTPS PUT](/dbms/files/export/https/)
