---
type: docs
title: '12.7 Querying a SQL Result as Input'
weight: 70
toc: true
aliases:
  - /dbms-8.9/dfq/sql-source/
---

{{< dbms_since "v8.9.0" >}}

Instead of a file, a TEXT or BINARY cell returned by a SELECT can serve as READ's input.
Each cell is an independent input, and cell strings are never concatenated.

## Starting with a Small CSV Cell

Run this once in a dedicated exercise DB that holds no object of the same name.

```sql
CREATE TRANSACTION TABLE DFQ_PAYLOAD(ID INTEGER PRIMARY KEY,PAYLOAD TEXT);
INSERT INTO DFQ_PAYLOAD VALUES(1,'id,v
1,10
2,20');
SELECT id,v FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD WHERE ID=1',
 'format=csv','header=true','type.id=LONG','type.v=LONG') ORDER BY id;
```

The result is (1,10) and (2,20). The inner SELECT does not emit the original ID automatically.
When the file data is already in a BINARY or BLOB, those bytes are used as input; a HEX or Base64
string is not restored automatically. There is no need to export to a file and read it back.

## Reading a Parquet Stored in a BINARY

The following is a standalone exercise that stores the small provided Parquet file in a single cell
and queries it back.
Use this INSERT as it is only when the file is smaller than the 1 MiB chunk size. The several chunks
of a large file must not be read as independent Parquet files; the original file bytes must be
preserved as one cell.

```sql
CREATE TRANSACTION TABLE DFQ_BINARY(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_BINARY SELECT 1,_CONTENT
FROM READ('/srv/dfq/sensor.parquet','mode=raw','raw.chunk_bytes=1048576');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('SELECT PAYLOAD FROM DFQ_BINARY WHERE ID=1','format=parquet');
DROP TABLE DFQ_BINARY;
```

The result is N=5 and TOTAL=150. The original bytes of the BINARY are used; nothing is converted to
the HEX string shown on screen and no temporary Parquet file is created. NPY, NPZ, MCAP, and HDF5
likewise use their supported source bytes and format, and LeRobot's directory root is not replaced
by this input method.

## Inference Scope and Re-Execution

```sql
SELECT /*+ READ_INFER(r,FULL) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
SELECT /*+ READ_INFER(r,SAMPLE,100,50000) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
```

The default inference uses up to 32 input rows and a total of up to 20,480 logical records. NULL
cells count toward the input row limit too. FULL uses the whole inner SELECT for schema inference
and is not an option that guarantees an integrity check of every payload. An outer WHERE or LIMIT
does not narrow the inference scope, so put the input filter in the inner SELECT. At execute time
the SELECT is run again and compared against the prepared schema.

## Permitted Input and Constraints

- The inner SELECT returns a single column of VARCHAR, TEXT, CLOB, JSON, BINARY, or BLOB.
- Only a single SELECT or a WITH SELECT is allowed. DML, DDL, multiple statements, binds, an outer
  correlated reference, a recursive SQL source, and SELECT FOR UPDATE are rejected.
- NULL cells are skipped. A zero-length cell follows that format's empty-input rule.
- The CSV/TSV, JSON/JSONL, Parquet, NPY/NPZ, MCAP, and HDF5 readers are used; LeRobot directories
  are excluded.
- SQL input for CSV/TSV runs sequentially under auto and rejects parallel=true.
- File snapshot, revision, and filename, file-only inspect, and persistent-token re-querying are
  not provided.
- The calling user's SELECT privileges and catalog are used. If there is a file READ inside, the file
  privileges apply as they are.

Automatic inference is impossible on an empty result. For CSV/TSV, use an explicit schema that states
names and every type, along with the header setting. The SQL source row=N in an error is a
1-based ordinal over the inner SELECT's result cells, NULLs included, and is not the original ID nor
a record number inside a cell.
When you want a reproducible order, give the inner SELECT a stable ORDER BY.

After the exercise, clean up only the `DFQ_PAYLOAD` you created, with `DROP TABLE DFQ_PAYLOAD`.

## Binary Parsing and Choosing a Character Set Conversion

READ's BINARY and BLOB input is the original bytes. Even when a small binary is displayed as HEX in
the CLI, do not pass that displayed string back to READ. When the source is UTF-8 and within CAST's
output limit you can decode it with a character CAST, but for another encoding state a charset to
BLOB_TO_TEXT.
Where READ offers an encoding option, specifying it on the reader directly is another approach.

The following is a CP949 CSV example independent of the Parquet exercise above. Run it in a
dedicated exercise DB that has no DFQ_CP949, and clean up only the table you created at the end.

```sql
CREATE TRANSACTION TABLE DFQ_CP949(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_CP949 VALUES(1,TEXT_TO_BLOB('id,label
1,가','CP949'));
SELECT * FROM READ(
 'SELECT BLOB_TO_TEXT(PAYLOAD,''CP949'') FROM DFQ_CP949 WHERE ID=1',
 'format=csv','header=true');
DROP TABLE DFQ_CP949;
```

The result is one row with id=1 and label=`가`. The TEXT passed to READ has already been converted to
UTF-8, so encoding=cp949 is not applied again. Binary formats such as Parquet and NPY are passed as
the original BINARY rather than decoded into characters.

Check the permitted types, output size, NULL, and encoding error rules of
[CAST and the encoding functions](/dbms/reference/sql/functions/functions-full/#blob_to_text)
as well.

<a id="sql-cell-provenance-locator"></a>

## The Source Locator of a SQL Cell

The provenance's `identity.parent_key` is a 1-based row number over the input SQL.
`origins[].locator` provides the input's `sql_source_row` and the `decoder_locator` within the cell.
SQL NULL cells count in the input ordinal too. The consistency of a SQL cell's source locator is
best_effort, and the `replay` that pins a file revision is NULL.
