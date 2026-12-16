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

## Variable-length ARRAY errors {#variable-array}

Compare the same SELECT in machsql and the application. A numeric array declaration sets an upper bound. Rows can have different lengths. Check both [Native versions](../../reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation) and the driver's result decoding.

- `client must support variable-length ARRAY values` (ERR-02848) — The connection lacks variable-length support. Check both server and SDK.
- `invalid ARRAY payload size` — This can occur when the Neo driver expects the declared length but receives a shorter array. See [element extraction and fixed-length conversion](../formats/mcap/#array-client).

## DFE · COPY

Execute COPY as a statement and check the affected row count. The embedded API reports zero result columns. Do not fetch from COPY. To inspect the data, run a separate SELECT with READ.

[13.10 Running COPY in applications](/dbms/dfe/clients/)
