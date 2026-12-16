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

State the location in the form `READ('source=<path or URI>', 'format=csv')`. The address can also go
directly in the first positional argument. When a URL has a query containing an equals sign, state it
with `source=`. When the format can be detected automatically, `format` can be omitted.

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

## The Unit and Transfer of a Remote Input

A remote URI normally identifies one file or object. For S3 Parquet, one READ can take an explicit
object list or discover files under a prefix. See [Query multiple S3 Parquet objects](./s3/#s3-parquet-multiple).
Use READ results in [joins or table loads](../analysis-load/).

HTTP(S) and S3 Parquet can use partial reads. See [Transfer and temporary space](../operations/#remote-read-spool)
for full-download conditions and transfer statistics.

### Query multiple HTTPS files {#https-union}

Use one HTTPS URL per READ. Passing two HTTPS addresses in `sources=` raises `ERR-02848` before any request is sent. [Multi-object S3 Parquet reads](./s3/#s3-parquet-multiple) do not extend to HTTPS URLs.

Replace the URLs with files containing compatible episode_index columns. The example assumes a
server supporting strong consistency checks. For a private CA set `source.tls.ca_file` on both
reads.

```sql
SELECT COUNT(*) AS n FROM (
    SELECT episode_index FROM READ('source=https://files.example/a.parquet',
        'format=parquet', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=https://files.example/b.parquet',
        'format=parquet', 'source.consistency=strong')
) files;
```

UNION ALL preserves rows even when values repeat across files. Two files with 12,000 rows each
return a count of 24,000.

## DFE · COPY

For S3 use source.s3.profile for READ and target.s3.profile for COPY. COPY supports S3 and HTTPS PUT for remote output.

[13.6 Saving objects to S3](/dbms/dfe/s3/) · [13.7 HTTPS PUT](/dbms/dfe/https/)
