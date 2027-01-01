---
type: dbms
title: Fetch READ results and diagnose load errors
weight: 90
toc: true
description: Fetch batches and extract MCAP images in Python. Use the same connection for validation and diagnostics in JDBC, Python, and Go.
nextstep: files/read/operations
aliases:
  - /dbms/dfq/clients/
  - /dbms-9.0/dfq/clients/
---

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/) · [Upload CSV and download Parquet](/dbms/cookbook/stage-transfer/)

{{< dbms_since "v9.0.0" >}}

Applications receive SELECT rows from `READ`, the number of rows saved by COPY, and the summary
from `VALIDATE` in different ways.

| Task | What the application receives | How to check |
|---|---|---|
| Query readings in a file | SQL result rows | Python streaming example below |
| Extract images from an MCAP camera topic | One binary value per image | [File signature, size, and hash](#save-images) |
| Export query results to a file | Saved row count | [Execute `COPY TO FILE`](/dbms/files/export/clients/) |
| Validate before loading | One validation result row | [Diagnostic views on the same connection](#validate-client) |
| Error fetching an array directly | Check the server, SDK, and actual array length | [Variable-length ARRAY](#variable-array) |

## Fetch rows in batches from Python {#stream}

Set `DFQ_HOST`, `DFQ_PORT`, `DFQ_USER`, and `DFQ_PASSWORD` as in the [connection example](/dbms/files/read/getting-started/)
and install the [Python SDK](/dbms/connect/python/). `fetchmany(1000)` reads up to 1,000
rows per call. The sample `sensor.csv` contains only 5 rows, so the first batch has 5 and the next
call returns an empty result.

```python
import os
from machbaseAPI import connect
conn = connect(host=os.environ['DFQ_HOST'],port=int(os.environ['DFQ_PORT']),
               user=os.environ['DFQ_USER'],password=os.environ['DFQ_PASSWORD'])
cur = conn.cursor(stream=True, prepared=True)
try:
    cur.execute("SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id")
    while True:
        rows = cur.fetchmany(1000)
        if not rows:
            break
        print(rows)
finally:
    cur.close()
    conn.close()
```

The default cursor buffers the full result. With `stream=True`, `rowcount` stays at -1 until you
reach the end and then shows how many rows you consumed. Even in streaming mode, `fetchall()` fetches
all remaining rows at once. To bound memory use, process rows in batches and avoid requesting the
entire buffer with `connection.result()`. Closing a result early releases the active statement.

## Metadata and long values {#metadata-and-long-values}

Even if `v` in the file is LONG, `AVG(v)` can return another type. `mode=inspect` and `view=columns`
describe the columns immediately after the file is read. For the final result after the outer SELECT,
check `SQLPrepare` and `SQLDescribeCol` or JDBC `ResultSetMetaData`.

To receive long TEXT or BINARY values in SQLCLI/ODBC, call `SQLGetData` repeatedly on the same
column. SQL_SUCCESS_WITH_INFO and 01004 signal truncation by a small buffer. The indicator gives
the remaining length before the current call. After the last chunk, the next call returns SQL_NO_DATA.
Allow room for the string terminator and reset the offset on each new row.

Check for indicator=0 on an empty value and SQL_NULL_DATA on SQL NULL. A CHAR binding displays
BINARY as hexadecimal. SQL_C_BINARY returns the original bytes. For large files, group raw chunks
by parent and join them in offset order. Compare the reader’s types with existing bindings for
numeric, unsigned and LOB values.

## Binary display and SQL conversion {#binary-display-and-sql-conversion}

`SQL_C_BINARY` and JDBC `getBytes` return raw bytes. CHAR queries and the console display hexadecimal
strings. In DBMS 9.0, `CAST(binary_value AS TEXT)` decodes UTF-8 text. It does not produce HEX.
For other encodings, specify the charset in [BLOB_TO_TEXT](/dbms/sql/functions/functions-full/#blob_to_text).
An empty result with indicator=0 differs from SQL NULL. Sending empty values requires a server
and driver that support protocol 4.0.5.

## Extract JPEG and PNG images from MCAP {#save-images}

Prepare the [sample files](/dbms/files/read/#binary-lab) and find the [topic or attachment containing an image](/dbms/files/read/formats/mcap/#mcap-images).
The database server reads the MCAP file. The computer running Python saves the result. This example
creates `camera.jpg` in the current directory.

Install the [Python SDK](/dbms/connect/python/) and set your connection address, port, and
account. Write the bytes returned by the SDK directly to the file. The hexadecimal display in machsql
is for inspection.

{{< dbms-path "Extract a camera image" "robot.mcap on the server" "Select the data field" "Fetch bytes with the SDK" "camera.jpg on the client" >}}

```python
from getpass import getpass
from pathlib import Path
from machbaseAPI.connector import connect

conn = connect(host="127.0.0.1", port=5656, user="SYS", password=getpass())
try:
    cur = conn.cursor(dictionary=False, stream=True)
    cur.execute("""SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1""")
    row = cur.fetchone()
    if not row or not row[0]:
        raise ValueError("No image data")
    data = row[0]
    if data.startswith(bytes.fromhex("FFD8FF")):
        suffix = ".jpg"
    elif data.startswith(bytes.fromhex("89504E470D0A1A0A")):
        suffix = ".png"
    else:
        raise ValueError("Expected JPEG or PNG")
    path = Path("camera" + suffix)
    with path.open("xb") as output:
        output.write(data)
    print(path.resolve(), len(data))
finally:
    conn.close()
```

The first image in this exercise is 10,016 bytes. If `camera.jpg` exists, mode `"xb"` prevents
overwriting it. Choose another directory. Use the file signature to choose the extension, but compare
size and hash with the original too. A signature alone cannot establish that a file is complete.

### Save an attachment and multiple frames {#save-an-attachment-and-multiple-frames}

Run these commands from the directory where you extracted the files. All three programs default
to `--host 127.0.0.1 --port 5656 --user SYS` and use `--root /srv/dfq/binary` on the server. Apply
any changes to the host, port, or exercise directory to all three commands. `--limit 0` reads every
row. Existing files are never overwritten. On rerun, choose the same new directory for the extractor’s `--out`
and the verifier’s `--images`.

```bash
python3 extract_images.py attachment --name front.jpg
python3 extract_images.py topic --limit 0
python3 verify_binary.py --images images
```

| images/ | Original | Bytes |
|---|---|---:|
| `attachment-0001.jpg` | `front.jpg` | 10016 |
| `topic-0001.jpg` | `front.jpg` | 10016 |
| `topic-0002.png` | `rear.png` | 2672 |

The [extractor](/assets/dbms-9.0/dfq/binary/extract_images.py) prints each SHA-256 digest. The
[verifier](/assets/dbms-9.0/dfq/binary/verify_binary.py) compares the extracted files with the
originals byte for byte. [Image troubleshooting](/dbms/files/read/troubleshooting/#binary-errors)

## Errors receiving variable-length ARRAY values {#variable-array}

Compare the same SELECT in machsql and your application. A numeric array declaration sets an upper
bound. The number of elements can differ across rows. Check both [server and SDK Native versions](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)
and how the driver decodes the actual result.

- `client must support variable-length ARRAY values` (ERR-02848) — The connection lacks variable-length support. Check both server and SDK.
- `invalid ARRAY payload size` · This can occur when the Neo driver cannot read a result whose actual length differs from the declared length. See [Element extraction and fixed-length conversion](/dbms/files/read/formats/mcap/#array-client).

<a id="dfe--copy"></a>

## Verify the number of rows saved {#verify-the-number-of-rows-saved}

Execute `COPY TO FILE` as a regular statement and check the affected row count. Inspect the data
separately with SELECT and READ.

[Run COPY from an application](/dbms/files/export/clients/)

## Read load diagnostics on one connection {#validate-client}

{{< dbms_since "v9.0.0" >}}

Even for a single user, physical connections A and B maintain separate diagnostics. Execution numbers
are local to each connection. Use ZZ_MAP and ZZ_SOURCE from the [column mapping exercise](/dbms/sql/syntax/validate/#mapping).
Each of the three examples yields `INVALID` with 1 valid row and 2 rejected rows. The second input
duplicates an ID, and the third LABEL exceeds the storage limit.

{{< dbms-path "Before returning a connection" "Get a connection" "Run validation" "Read summary and details" "Clear diagnostics" "Return connection" >}}

After a normal load, compare [the execution ID and actual write status](/dbms/reference/system-catalog/virtual-table-full/#insert-errors)
to avoid mistaking the previous validation result for the current load. If you need a sample of
the input, enable [preview](/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)
before validation.

| Action | Diagnostics |
|---|---|
| VALIDATE / ON ERROR IGNORE | Replaced even with 0 errors |
| SELECT, COMMIT, ROLLBACK | Retained |
| Default load, STOP or failure before execution | Previous result may remain |
| User or database change, physical connection closed, CLEAR_INSERT_ERRORS | Cleared |

### JDBC {#jdbc}

On the same `Connection`, read the single summary row using `executeQuery`, close the result, then
query the details. The built-in Machbase 9.0 JDBC pool resets diagnostics when a logical connection
returns to the pool. With external pools, clear them before returning the connection.

```java
try (java.sql.Statement st = conn.createStatement()) {
    try {
        try (java.sql.ResultSet rs = st.executeQuery(
                "VALIDATE INSERT INTO ZZ_MAP BY NAME " +
                "SELECT NOTE AS LABEL, DEVICE_NO AS ID FROM ZZ_SOURCE ORDER BY SEQ")) {
            if (rs.next()) System.out.println(rs.getString("STATUS"));
        }
        try (java.sql.ResultSet rs = st.executeQuery(
                "SELECT REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO")) {
            while (rs.next()) System.out.println(rs.getString("REASON"));
        }
    } finally {
        st.execute("ALTER SESSION SET CLEAR_INSERT_ERRORS=ON");
    }
}
```

### Python {#python}

```python
from contextlib import closing

# conn is an open Machbase connection.

sql = """
VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE ORDER BY SEQ
"""

with closing(conn.cursor(dictionary=False)) as cur:
    try:
        cur.execute(sql)
        summary = dict(zip((col[0].upper() for col in cur.description),
                           cur.fetchone()))
        print(summary["STATUS"], summary["VALID_ROWS"], summary["REJECTED_ROWS"])

        if summary["REJECTED_ROWS"] > 0:
            cur.execute("""
                SELECT SELECT_ROW, COLUMN_NAME, REASON, HINT
                FROM V$INSERT_ERRORS ORDER BY ERROR_NO
            """)
            for row in cur.fetchall():
                print(row)
    finally:
        cur.execute("ALTER SESSION SET CLEAR_INSERT_ERRORS=ON")
```

### Go {#go}

In `database/sql`, use `db.Conn(ctx)` to keep a single connection. Since neo-client v1.8.4 does
not recognize the VALIDATE result columns directly, query the diagnostic views on the same connection
after execution.

```go
// Imports: context, database/sql, errors, fmt, time
func validateImport(ctx context.Context, db *sql.DB) (err error) {
    conn, err := db.Conn(ctx)
    if err != nil {
        return err
    }
    defer conn.Close()
    defer func() {
        cleanup, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        _, clearErr := conn.ExecContext(cleanup, "ALTER SESSION SET CLEAR_INSERT_ERRORS=ON")
        err = errors.Join(err, clearErr)
    }()

    _, err = conn.ExecContext(ctx, `VALIDATE INSERT INTO ZZ_MAP BY NAME
        SELECT NOTE AS LABEL, DEVICE_NO AS ID FROM ZZ_SOURCE ORDER BY SEQ`)
    if err != nil {
        return err
    }

    var status string
    var valid, rejected int64
    err = conn.QueryRowContext(ctx, `SELECT STATUS, VALID_ROWS, REJECTED_ROWS
        FROM V$INSERT_RESULT`).Scan(&status, &valid, &rejected)
    if err != nil {
        return err
    }
    fmt.Println(status, valid, rejected)
    return nil
}
```
