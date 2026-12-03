---
type: docs
title: '12.12 Reading Local URIs and Remote Files'
weight: 120
toc: true
---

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
distributions of Machbase DBMS 8.9 Standard Edition. Even when a location can be read, check which
format readers and options the distribution installs. File access and network connections are made by
the Machbase **server**. Relative paths, credential files, environment variables, and `127.0.0.1`
are all relative to the server too.

State the location in the form `READ('source=<path or URI>', 'format=csv')`. The address can also go
directly in the first positional argument. When a URL has a query containing an equals sign, state it
with `source=`. When the format can be detected automatically, `format` can be omitted.

## Working through the Exercises on the Same Data

1. Download [the full exercise material](/assets/dbms-8.9/dfq/remote-read/samples.zip).
2. Following the bundle's [run instructions](/assets/dbms-8.9/dfq/remote-read/README.md), prepare a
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

One READ call designates **one remote file or object**. A remote glob, a list of remote addresses,
enumerating an S3 prefix, and exploring a remote composite dataset are not supported. For the local
readers that accept a directory, follow that format's usage. The individual READ results can be used
in SQL for [a JOIN or a load](../analysis-load/).

A remote Parquet is also queried after the whole source has been fetched into a temporary file. When
budgeting response time and temporary disk space, check the input file size as well as the returned
row count.
See [transfer and temporary space](../operations/#remote-read-spool).
