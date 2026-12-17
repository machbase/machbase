---
type: docs
title: '12.9 Receiving Results in an Application'
weight: 90
toc: true
aliases:
  - /dbms-9.0/dfq/clients/
---

{{< dbms_since "v9.0.0" >}}

When the result is large, consume it sequentially rather than stacking it all in the client at once.
Distinguish the default Python cursor's whole-result fetch from optional streaming.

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

A streaming rowcount is -1 before EOF and changes to the number of consumed rows once the last row
is consumed.
fetchall receives every remaining result, so watch memory use. Closing early releases the active
statement. Do not use a streaming result as the full buffer of connection.result().

## Metadata and Long Values

As with a plain SELECT, READ's return types are inspected through SQLPrepare and SQLDescribeCol, or
JDBC ResultSetMetaData. The reader's mode=inspect with view=columns and the expression result types
of the outer SELECT are different things.

For a long TEXT or BINARY under SQLCLI and ODBC, call SQLGetData repeatedly on the same column to
read to the end.
SQL_SUCCESS_WITH_INFO and 01004 mean truncation due to a small buffer. The indicator is the length
remaining before the current call, and SQL_NO_DATA follows the last chunk. Reserve space for the
string terminator too. Once you move to another row, do not use the previous row's offset.

Distinguish an empty value's indicator=0 from SQL_NULL_DATA. Distinguish the hex that a CHAR getter
shows for a BINARY from the actual bytes of SQL_C_BINARY as well. Assemble the raw chunks of a large
file by per-parent offset.
Check the numeric, unsigned, and LOB support range of your existing bindings together with the
reader's types.

## Binary Display and SQL Conversion

The bytes read through SQL_C_BINARY or JDBC getBytes are separate from the HEX a CHAR getter or the
CLI displays.
In DBMS 9.0, `CAST(binary_value AS TEXT)` is a UTF-8 decoding, not a HEX representation.
For non-UTF-8 data, specify a charset to
[BLOB_TO_TEXT](/dbms/reference/sql/functions/functions-full/#blob_to_text).
A genuinely empty result's indicator=0 is distinct from SQL NULL, and transmitting empty values
requires a server and driver that support protocol 4.0.5.

## Extract JPEG and PNG images from MCAP {#save-images}

Prepare the [lab files](../#binary-lab) and locate the
[topic or attachment](../formats/mcap/#mcap-images). The DB server reads the MCAP. The computer
running Python writes `camera.jpg` in the current directory.

Install the [Python SDK](../../development-tools-integration/python/) and adjust the host, port and
user. Save the bytes returned by the SDK directly. The hex shown in machsql is a display format.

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

The first image is 10,016 bytes. The signature selects an extension. Check size and hash against the
original to confirm the file is complete.

### Save an attachment and multiple frames

Run in the extracted directory. `--limit 0` reads every row. Existing files are protected. Choose a
fresh directory with `--out` to repeat the exercise.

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
originals byte for byte. [Image troubleshooting](../troubleshooting/#binary-errors)

## Variable-length ARRAY errors {#variable-array}

Compare the same SELECT in machsql and the application. A numeric array declaration sets an upper bound. Rows can have different lengths. Check both [Native versions](../../reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation) and the driver's result decoding.

- `client must support variable-length ARRAY values` (ERR-02848) — The connection lacks variable-length support. Check both server and SDK.
- `invalid ARRAY payload size` — This can occur when the Neo driver expects the declared length but receives a shorter array. See [element extraction and fixed-length conversion](../formats/mcap/#array-client).

## DFE · COPY

Execute `COPY TO FILE` as a statement and check the affected row count.
The embedded API reports zero result columns.
Do not fetch from COPY.
To inspect the data, run a separate SELECT with READ.

[13.10 Running COPY in applications](/dbms/dfe/clients/)

## Read load diagnostics on one connection {#validate-client}

{{< dbms_since "v9.0.0" >}}

Connections A and B have separate diagnostics even for the same user.
Execution IDs are connection-local.
Use ZZ_MAP and ZZ_SOURCE from the [mapping exercise](../../reference/sql/syntax/validate/#mapping).
Expect `INVALID`, one valid row and two rejections.

| Action | Diagnostics |
|---|---|
| VALIDATE / ON ERROR IGNORE | Replaced even with zero errors |
| SELECT, COMMIT, ROLLBACK | Retained |
| Default load, STOP or preparation failure | Previous result may remain |
| User or database change, disconnect, CLEAR_INSERT_ERRORS | Cleared |

### JDBC

Read the summary with `executeQuery`, close the result and query details on the same `Connection`.
The Machbase 9.0 JDBC pool clears diagnostics on logical close.
Clear them explicitly with external pools.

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

### Python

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

### Go

Pin a connection with `db.Conn(ctx)`.
Since neo-client v1.8.4 cannot directly recognize VALIDATE result columns, run the command and query the view on that connection.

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
