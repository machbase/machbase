---
type: dbms
title: Query TEXT and BINARY cells with READ
weight: 70
toc: true
description: Read CSV text or Parquet bytes stored in a table column without creating an intermediate file.
nextstep: files/read/analysis-load
aliases:
  - /dbms/dfq/sql-source/
  - /dbms-9.0/dfq/sql-source/
---

{{< dbms_since "v9.0.0" >}}

READ can take TEXT or BINARY cells returned by SELECT as input in place of a file. **Each cell is an independent input.**
The reader does not concatenate strings or byte streams across cells.

| Stored contents | Method |
|---|---|
| A CSV header and several data lines in one cell | Inner SELECT returning TEXT cells with `format=csv` |
| BINARY containing an entire Parquet file | Pass the original bytes unchanged and set `format=parquet` |
| String bytes encoded in CP949 | Specify the character set and decode once |
| One file split across multiple cells | Reassemble externally in the original order first |

{{< dbms-path "Two-stage query" "Inner SELECT" "READ each cell" "Outer SELECT" >}}

## Start with a small CSV cell {#start-with-a-small-csv-cell}

Run this once in a dedicated practice database after checking that no object uses the same name.

```sql
CREATE TRANSACTION TABLE DFQ_PAYLOAD(ID INTEGER PRIMARY KEY,PAYLOAD TEXT);
INSERT INTO DFQ_PAYLOAD VALUES(1,'id,v
1,10
2,20');
SELECT id,v FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD WHERE ID=1',
 'format=csv','header=true','type.id=LONG','type.v=LONG') ORDER BY id;
```

The first INSERT stores **one row** in the table. The CSV inside it contains a header and **two data rows**.
The outer query therefore returns (1,10) and (2,20). The inner SELECT does not pass the original
ID through automatically. If the file is already stored as BINARY or BLOB, READ uses those bytes
directly. It does not decode HEX or Base64 strings automatically. There is no need to export to
a file and read it back.

## Read a Parquet file stored in a BINARY column {#read-a-parquet-file-stored-in-a-binary-column}

This independent exercise stores the small Parquet file from the [sensor sample bundle](/assets/dbms/en/9.0/dfq/samples.zip)
in one cell and reads it back. Use this INSERT unchanged only when the file is smaller than the
1 MiB chunk size. Do not treat separate chunks of a large file as independent Parquet files. Preserve
each complete file’s bytes in one cell.

```sql
CREATE TRANSACTION TABLE DFQ_BINARY(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_BINARY SELECT 1,_CONTENT
FROM READ('/srv/dfq/sensor.parquet','mode=raw','raw.chunk_bytes=1048576');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('SELECT PAYLOAD FROM DFQ_BINARY WHERE ID=1','format=parquet');
```

Remove only the table you created for the binary exercise.

```sql
DROP TABLE DFQ_BINARY;
```

The result is N=5 and TOTAL=150. READ uses the original BINARY bytes without converting them to
the displayed HEX string or creating a temporary Parquet file. For NPY, NPZ, MCAP and HDF5, supply
original bytes with the corresponding format. LeRobot still requires a dataset directory root.

## Inference scope and re-execution {#inference-scope-and-re-execution}

```sql
SELECT /*+ READ_INFER(r,FULL) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
SELECT /*+ READ_INFER(r,SAMPLE,100,50000) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
```

Default inference samples up to 32 input rows and 20,480 logical records in total. NULL cells count
toward the input row limit. FULL uses the entire inner SELECT for schema inference, without guaranteeing
that every payload is valid. To restrict inference, put the filter inside that SELECT. An outer
WHERE or LIMIT has no effect on the sample. Execution reruns the SELECT and compares it with the
prepared schema.

## Permitted input and constraints {#permitted-input-and-constraints}

- The inner SELECT must return a single column of type VARCHAR, TEXT, CLOB, JSON, BINARY or BLOB.
- Only one SELECT or WITH SELECT is allowed. DML, DDL, multiple statements, bind parameters, correlated references to the outer query, recursive SQL sources and SELECT FOR UPDATE are rejected.
- NULL cells are skipped. A zero-length cell follows the format’s empty input rules.
- Supported readers include CSV/TSV, JSON/JSONL, Parquet, NPY/NPZ, MCAP and HDF5. LeRobot directories are unsupported.
- SQL input for CSV/TSV runs sequentially under auto and rejects parallel=true.
- SQL inputs do not support file snapshots, revisions, filename, file-only inspect views or retrieval with persistent tokens.
- The caller’s SELECT privileges and catalog apply. File access checks also apply to any nested file READ.

An empty result cannot supply an inferred schema. For CSV/TSV, specify names, all column types
and the header setting. In an error, SQL source row=N counts the inner SELECT’s result cells from
1, including NULLs. It is independent of the original ID and the record number within a cell. Use
a stable ORDER BY in the inner SELECT to make the order reproducible.

## Pass two files in two cells {#two-cells}

Run the INSERT below once while `DFQ_PAYLOAD` from the first exercise contains only the row with
ID 1. Each cell holds a complete CSV, so the second starts with a header too.

```sql
INSERT INTO DFQ_PAYLOAD VALUES(2,'id,v
3,30
4,40');

SELECT COUNT(*), SUM(v)
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID',
          'format=csv','header=true','type.id=LONG','type.v=LONG');
```

| Input | Data excluding the header | Sum |
|---|---:|---:|
| First cell | 2 rows | 30 |
| Second cell | 2 rows | 70 |
| Result of reading both cells | 4 rows | 100 |

The inner SELECT returns two rows, and the outer query aggregates four data rows. If the second
cell contains a CSV fragment without a header, its first row could be treated as a header. Restore
the original file before querying it with the same options.

When finished, run `DROP TABLE DFQ_PAYLOAD` to remove only the `DFQ_PAYLOAD` you created.

## Binary input and character set conversion options {#binary-input-and-character-set-conversion-options}

READ consumes the original bytes of BINARY or BLOB values. Even if the CLI displays small binary
values as HEX, do not send that string back to READ. For UTF-8 values within the output limit of
CAST, you can decode with a character CAST. For other encodings, specify a charset in BLOB_TO_TEXT.
If the reader supports the encoding option, you can also set it directly.

The following is a CP949 CSV example independent of the Parquet exercise above. Run it in a
dedicated exercise DB that has no DFQ_CP949, and clean up only the table you created at the end.

```sql
CREATE TRANSACTION TABLE DFQ_CP949(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_CP949 VALUES(1,TEXT_TO_BLOB('id,label
1,가','CP949'));
SELECT * FROM READ(
 'SELECT BLOB_TO_TEXT(PAYLOAD,''CP949'') FROM DFQ_CP949 WHERE ID=1',
 'format=csv','header=true');
```

Remove only the table you created for the character set exercise.

```sql
DROP TABLE DFQ_CP949;
```

The result is one row with id=1 and label=가. READ receives TEXT already converted to UTF-8, so
do not apply encoding=cp949 again. For binary formats such as Parquet and NPY, pass the original
BINARY without decoding it as text.

Check the supported types, output size, NULL handling and encoding error rules in [CAST and encoding functions](/dbms/sql/functions/functions-full/#blob_to_text).

## Find the source location for a SQL cell {#find-the-source-location-for-a-sql-cell}

In the source information, `identity.parent_key` is the input SQL row number starting at 1. `origins[].locator`
supplies `sql_source_row` for the input and `decoder_locator` within the cell. SQL NULL cells also
count toward the input position. A SQL cell’s source locator uses best_effort consistency. The
file revision pinning field `replay` is NULL.
