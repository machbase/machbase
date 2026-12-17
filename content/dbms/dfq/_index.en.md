---
type: docs
title: '12. DFQ(DIRECT FILE QUERY)'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfq/
---

{{< dbms_since "v9.0.0" >}}

DFQ reads external files. To write a query result, combine READ with COPY in [13.8 Converting files with DFQ and DFE](/dbms/dfe/conversion/)

```text
File → READ (DFQ) → SELECT → COPY (DFE) → File
```

DFQ (Direct File Query) explores, queries, and analyzes files directly with SQL, without loading
them into the DB.
Start with a small CSV the first time, and when working with real files consult that format's
option table and combination examples.

```text
server files/datasets and remote file URIs → DESC and exploration → choose target, types, options → READ → SQL analysis / client receive
TEXT/BINARY in the DB → an inner SELECT → a per-cell READ ─┘
```

## Reading Order

- A first query: 12.1 → 12.2 → the relevant format
- File URIs and remote files: 12.12 → the per-protocol exercises → 12.10 Privileges and Operations
- Robot and sensor data: 12.2 → MCAP/HDF5/LeRobot → 12.5
- Applications: a basic query → 12.7 or 12.8 → 12.9 → 12.10

## Contents

| Section | Content |
|---|---|
| [12.1 Getting Started](./getting-started/) | Server exercise files, connection, privileges, and a first SELECT |
| [12.2 Checking File Structure and Columns](./inspect/) | DESC, SOURCE MAP, schema, inspect |
| [12.3 Common READ Usage](./read-options/) | Input syntax, common options, return modes, types |
| [12.4 Per-Format Detail](./formats/) | The full options, combination SQL, and expected results of 10 formats |
| [12.5 Extracting Structured Values and Raw Text](./extract/) | Fields, arrays, nodes, extra columns, raw chunks |
| [12.6 Several Files and Compressed Files](./multiple-files/) | Local paths, URI lists, globs, format rules and compression |
| [12.7 Querying a SQL Result as Input](./sql-source/) | TEXT and BINARY cells, schema inference, READ_INFER |
| [12.8 Analysis and Loading into Tables](./analysis-load/) | Predicates, JOINs, aggregates, TEXT, INSERT SELECT, and time JOINs between file observations and stored tables |
| [12.9 Receiving Results in an Application](./clients/) | Python streaming, metadata, partial reads |
| [12.10 Privileges and Operations](./operations/) | Directory privileges, consistency, resources, cancellation |
| [12.11 Troubleshooting and Support Scope](./troubleshooting/) | Error causes, resolutions, and the format support table |
| [12.12 Reading Local URIs and Remote Files](./remote-read/) | Single and multiple files over file URIs, HTTP(S), FTP(S), TFTP and S3 |
| [12.13 Validate a load and retry rejected rows](./validate-load/) | VALIDATE COPY, BY NAME, ON ERROR IGNORE, V$INSERT_ERRORS |

Begin after placing [the exercise files](/assets/dbms-9.0/dfq/samples.zip) on the server.
Each format has examples by purpose, with downloads for both the working and the error SQL.

[A bundle of all the example SQL](/assets/dbms-9.0/dfq/sql-examples.zip) is provided as well. The
error SQL is the last two files in each format's folder.

## Binary lab {#binary-lab}

Extract the [lab archive](/assets/dbms-9.0/dfq/binary/samples.zip) into an empty `/srv/dfq/binary`
on the DB server. If running Python elsewhere, extract a second copy there. The server account needs
read access.

1. Compare [field and message bytes](./extract/#binary-or-raw) with `01-mcap-binary.sql`. The first four field bytes in `frame.mcap` are test data.
2. Find [complete images](./formats/mcap/#mcap-images) with `02-attachments.sql` and `03-camera.sql`, then [save them with Python](./clients/#save-images).
3. Compare [format-specific bytes](./read-options/#binary-fields) in `04-formats.sql`. `05-insert.sql` creates and drops a [lab table](./analysis-load/#camera-binary). `06-errors.sql` demonstrates [expected errors](./troubleshooting/#binary-errors).

```bash
python3 -m pip install -r requirements.txt
python3 verify_binary.py
```
