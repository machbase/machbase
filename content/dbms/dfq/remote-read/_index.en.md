---
type: docs
title: '12.12 Reading Local URIs and Remote Files'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfq/remote-read/
---

{{< dbms_since "v9.0.0" >}}

Before loading a file into the DB, check its content and types with `READ()`. Designate the file's
**location** as a path or a URI and its **data format** with `format`. If you were reading a CSV from
a local file and the same CSV is then served over HTTPS, for instance, you can query the same columns
by changing only the location.

| Location to read | Example address | Next step |
|---|---|---|
| A local file | `/data/events.csv`, `./data/events.csv`, `file:///data/events.csv` | [File URIs and HTTP(S)](./file-http/) |
| An HTTP(S) file | `https://files.example/data/events.parquet` | [File URIs and HTTP(S)](./file-http/) |
| An FTP(S) or TFTP file | `ftp://archive.example/events.csv`, `ftps://archive.example/events.csv`, `tftp://boot.example/events.csv` | [FTP, FTPS, TFTP](./ftp-tftp/) |
| AWS S3 or a compatible store | `s3://robot-data/episodes/part-001.parquet` | [S3 and compatible stores](./s3/) |

This feature is available in the Linux x86-64 and ARM64, macOS x86-64 and ARM64, and Windows x86-64
distributions of Machbase DBMS 9.0 Standard Edition. Even when a location can be read, check which
format readers and options the distribution installs. File access and network connections are made by
the Machbase **server**. Relative paths, credential files, environment variables, and `127.0.0.1`
are all relative to the server too.

For one URL use `source=`. Pass several URLs as positional arguments or in `sources=`. Preserve query strings and equals signs in signed URLs. [Input syntax](../read-options/#source-list)

## Working through the Exercises on the Same Data

1. Download [the full exercise material](/assets/dbms-9.0/dfq/remote-read/samples.zip).
2. Following the bundle's [run instructions](/assets/dbms-9.0/dfq/remote-read/README.md), prepare a
   dedicated DBMS on the same host as the Machbase server and start the exercise services with the
   command below.
   `/tmp/dfq-read-lab` must be a path that does not yet exist.

   ```bash
   .venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
   ```

3. Copy the SQL from each section, or run `/tmp/dfq-read-lab/sql/file.sql` and
   `/tmp/dfq-read-lab/sql/http.sql` with `machsql -f`. The paths and ports in the text follow the
   exercise command above.
4. Confirm that `ID` and `V` are both LONG in the common CSV and Parquet. The first row is (1, 10),
   the last is (100, 1000), and there are 100 rows in all. The sum of `V` is 50500.

To run the same queries as an ordinary user, first obtain
[directory or ENDPOINT read privileges](../operations/#endpoint-read-permissions).
Run the error cases separately from the successful queries.

## Try a list of URLs {#multi-lab}

Run `/tmp/dfq-read-lab/sql/multi.sql` from the lab above one statement at a time. Addresses and
files are resolved on the DB server. Each input requires permission.

| Exercise | Expected result |
|---|---|
| [Local and file URIs](./file-http/#multi-file-uri) | 4 CSV rows, sum 100 |
| [HTTP](./file-http/#multi-http) · [FTP, FTPS, TFTP](./ftp-tftp/#multi-ftp) | ID 1, 2, 3, 4 |
| [S3](./s3/#s3-list) | CSV, JSON, Parquet |
| [Format errors](../troubleshooting/#multi-errors) | `multi-errors.sql` |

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

### Combine different formats or protocols

For HTTP and HTTPS, or CSV and JSON, use one READ per input and combine compatible columns with
UNION ALL. This preserves duplicates and returns IDs 1–4 here.

```sql
SELECT id, v FROM (
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-2.json', 'format=json')
) files ORDER BY id;
```

[Schema rules](../multiple-files/#format-rules) · [Permissions and transfers](../operations/#remote-read-spool) · [Joins and loading](../analysis-load/)

## DFE · COPY

For S3 use source.s3.profile for READ and target.s3.profile for COPY. COPY supports S3 and HTTPS PUT for remote output.

[13.6 Saving objects to S3](/dbms/dfe/s3/) · [13.7 HTTPS PUT](/dbms/dfe/https/)
