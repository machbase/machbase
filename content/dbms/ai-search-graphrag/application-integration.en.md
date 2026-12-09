---
type: docs
title: '11.8 Application Integration'
weight: 80
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/application-integration/
---

{{< dbms_since "v8.9.0" >}}

Pick and run only the example for the language you use. The recursive Python example needs the
graph exercise tables.

Bind the IDs, KB, and depth you put into SQL instead of concatenating them into the string.
Reusing a `prepared=True` cursor lets you run the same SQL several times, changing only the start
point and the depth.

Save the following code as `89_recursive.py`. To run it, DBMS 8.9 and the Python SDK must be
installed and the tables from 11.5 must still be in place.

[Download the full code: 89_recursive.py](/assets/dbms-8.9/89_recursive.py)

<details>
<summary>Show the full code</summary>

```python
"""Rerun the same prepared recursive statement on the exercise DB prepared by the graph setup SQL."""
import os
from machbaseAPI import connect

SQL='''WITH RECURSIVE R(NODE_ID,DEPTH) AS (
 SELECT node_id,CAST(0 AS LONG) FROM M89_G_NODE
 WHERE kb_id=:kb AND node_id=:seed
 UNION ALL
 SELECT E.target_id,R.depth+1 FROM M89_G_EDGE E,R
 WHERE E.kb_id=:kb AND E.state='APPROVED'
   AND E.source_id=R.node_id AND R.depth<:max_depth
)
SELECT NODE_ID,DEPTH FROM R ORDER BY DEPTH,NODE_ID'''


def main():
    conn=connect(host=os.environ['M89_HOST'],port=int(os.environ['M89_PORT']),
                 user=os.environ['M89_USER'],password=os.environ['M89_PASSWORD'])
    cur=conn.cursor(prepared=True)
    try:
        for seed,depth in [(2,2),(999,2),(2,1)]:
            cur.execute(SQL,dict(kb=1,seed=seed,max_depth=depth))
            rows=cur.fetchall()
            print('seed=',seed,'depth=',depth,'rows=',rows)
            expected=5 if seed==2 and depth==2 else 4 if seed==2 else 0
            if len(rows)!=expected:raise AssertionError('unexpected recursive row count')
    finally:
        cur.close()
        conn.close()


if __name__=='__main__':main()
```

</details>

```bash
python3 89_recursive.py
```

The row counts are 5, 0, and 4 in order. The second one passed a start point that does not exist
and received an empty result, and the same statement can still be rerun as is afterwards.

- Do not use one cursor from several threads at the same time.
- Values can be bound, but SQL identifiers such as a table name, and syntax, cannot. The table
  names and predicate policy the application uses must be validated separately.

EXPLAIN cannot be run in prepared mode. To read a plan, create a plain `conn.cursor()` separate
from the prepared cursor used for business queries and run `EXPLAIN ...` or `EXPLAIN FULL ...`.

## VECTOR Integration by Language

This section checks only native binding and retrieval, without downloading a model. Run the
following SQL first.

Each language uses a different ID, so you can run just the language you want or all of them. If
a rerun collides on the PK, clean up the exercise table below yourself and create it again.

```sql
CREATE TRANSACTION TABLE M89_SDK(ID INTEGER PRIMARY KEY,V VECTOR(3));
```

### Python: Native Bind, NULL, APPEND

Using the latest Python SDK from 11.3, save this as `89_sdk_python.py` and run it with
`python 89_sdk_python.py`. This code does not need the embedding package.

```python
import os
from machbaseAPI import connect

conn = connect(host=os.environ['M89_HOST'], port=int(os.environ['M89_PORT']),
               user=os.environ['M89_USER'], password=os.environ['M89_PASSWORD'])
cur = conn.cursor(prepared=True)
try:
    cur.execute('INSERT INTO M89_SDK VALUES(?,?)', [1, [0.25, -1]])
    cur.execute('SELECT ID,V FROM M89_SDK WHERE ID=?', [1])
    print(cur.fetchone())
    conn.append('M89_SDK', [[11, [1, 0, 0]], [12, None]], columns=['ID', 'V'])
finally:
    cur.close()
    conn.close()
```

The value of ID1 is `[0.25,-1,0]`, ID11 is `[1,0,0]`, and ID12 is SQL NULL.

- bind: pass a list or tuple directly to a native VECTOR target. Named binding and
  `executemany` can be used as well.
- Retrieval: the result comes back as a list.
- When using the JSON path, pass a numeric string to `TO_VECTOR(?,3)`.

### JDBC

Set `JDBC_JAR` to the path of the latest JAR you were given. Save the following code as
`SdkVector89.java`.

```java
import java.sql.*;
import java.util.Arrays;
import com.machbase.jdbc.MachVector;

public class SdkVector89 {
    public static void main(String[] args) throws Exception {
        String url = "jdbc:machbase://" + System.getenv("M89_HOST") + ":" +
                     System.getenv("M89_PORT") + "/MACHBASEDB";
        try (Connection c = DriverManager.getConnection(url,
                System.getenv("M89_USER"), System.getenv("M89_PASSWORD"))) {
            try (PreparedStatement p = c.prepareStatement("INSERT INTO M89_SDK VALUES(?,?)")) {
                p.setInt(1, 2);
                p.setObject(2, new MachVector(new double[] {0.25, -1}));
                p.executeUpdate();
            }
            try (PreparedStatement p = c.prepareStatement("SELECT V FROM M89_SDK WHERE ID=?")) {
                p.setInt(1, 2);
                try (ResultSet r = p.executeQuery()) {
                    if (r.next()) {
                        MachVector value = r.getObject(1, MachVector.class);
                        System.out.println(Arrays.toString(value.toArray()));
                    }
                }
            }
        }
    }
}
```

```bash
export JDBC_JAR=/path/to/current/machbase.jar
javac -cp "$JDBC_JAR" SdkVector89.java
java -cp ".:$JDBC_JAR" SdkVector89
```

The classpath separator is `:` on Linux and macOS and `;` on Windows native Java. The expected
output is `[0.25, -1.0, 0.0]`.

- bind and retrieval: use `MachVector`, which internally manages an independent copy of the
  FLOAT32 values.
- metadata: the type is `Types.OTHER`, the type name is VECTOR, and the precision is the
  dimension.
- SQL NULL: insert it with `setObject(i,null)` or `setNull(i,Types.OTHER)`, and when reading,
  check for NULL from `getObject`.

### Node.js / TypeScript

Create a dedicated directory and install the Node.js SDK package for DBMS 8.9.

```bash
mkdir m89-node
cd m89-node
npm init -y
npm install /path/to/current/machbase-ts-client.tgz
```

Save the following as `89_sdk_node.cjs` in this directory and run it with `node 89_sdk_node.cjs`.
The `M89_*` environment variables must be set in the same shell.

```javascript
const {createConnection, Vector} = require('@machbase/ts-client');

async function main() {
  const conn = createConnection({host:process.env.M89_HOST,
    port:Number(process.env.M89_PORT), user:process.env.M89_USER,
    password:process.env.M89_PASSWORD});
  try {
    await conn.execute('INSERT INTO M89_SDK VALUES(?,?)',
      [3, new Vector(new Float64Array([0.25, -1]))]);
    const [rows] = await conn.query('SELECT V FROM M89_SDK WHERE ID=?', [3]);
    console.log(Array.from(rows[0].V.toArray()));
  } finally { await conn.end(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

The output is `[0.25,-1,0]`.

- bind: use `new Vector(number[] | Float32Array | Float64Array)`.
- Retrieval: the result is a `Vector`, and `toArray()` returns an independent `Float32Array`
  copy.
- SQL NULL: passing `null` to a VECTOR target makes the whole value SQL NULL.
- stream APPEND: call `appendOpen(table, columns)` → `stream.append(rows)` →
  `stream.close()` in that order, and close the connection with `conn.end()`.

### .NET 4.0/full or Universal

The following example references the latest local Universal nupkg from a net8 console project.

Put the package version of the nupkg you actually received into `M89_NUGET_VERSION`. The protocol
version CMI 4.0.5 and the NuGet package version string are different values.

```bash
dotnet new console --framework net8.0 --output m89-dotnet
export M89_NUGET_VERSION=actual_package_version
dotnet add m89-dotnet package UniMachNetConnector \
  --version "$M89_NUGET_VERSION" --source /path/to/local/nupkg-directory
```

Replace `m89-dotnet/Program.cs` with the following and run it with
`dotnet run --project m89-dotnet`. If you reference the 4.0 or full provider directly, remove the
Universal-only `Protocol` key from the connection string.

```csharp
using System;
using Mach.Data.MachClient;

string host = Environment.GetEnvironmentVariable("M89_HOST")!;
string port = Environment.GetEnvironmentVariable("M89_PORT")!;
string user = Environment.GetEnvironmentVariable("M89_USER")!;
string password = Environment.GetEnvironmentVariable("M89_PASSWORD")!;
using var conn = new MachConnection(
    $"SERVER={host};PORT_NO={port};UID={user};PWD={password};Protocol=4.0-full");
conn.Open();
using (var cmd = new MachCommand(conn) {
    CommandText = "INSERT INTO M89_SDK VALUES(?,?)" }) {
    cmd.Parameters.Add(new MachParameter {ParameterName="id", Value=4});
    cmd.Parameters.Add(new MachParameter {ParameterName="v",
        Value=new MachVector(new double[] {0.25, -1})});
    cmd.Prepare();
    cmd.ExecuteNonQuery();
}
using (var cmd = new MachCommand(conn) {
    CommandText = "SELECT V FROM M89_SDK WHERE ID=4" })
using (var reader = cmd.ExecuteReader()) {
    if (reader.Read()) {
        MachVector value = reader.GetFieldValue<MachVector>(0);
        Console.WriteLine(string.Join(",", value.ToArray()));
    }
}
```

The output is `0.25,-1,0`.

- bind: use `MachVector` and `MachDBType.VECTOR`.
- Retrieval: read with `GetFieldValue<MachVector>()` or `GetFieldValue<float[]>()`.
- SQL NULL: set `Value=DBNull.Value` with `MachDBType=MachDBType.VECTOR`.

The older 2.x and 3.0 providers have no native VECTOR support.

### Go database/sql

Install the `neo-client/v2` that supports DBMS 8.9. Set `M89_GO_SDK_VERSION` to the SDK release
version you will use.

```bash
mkdir m89-go
cd m89-go
go mod init example.com/m89-vector
go get "github.com/machbase/neo-client/v2@$M89_GO_SDK_VERSION"
```

Save the following as `main.go`, run `go mod tidy`, then run it.

The DSN form is `server=tcp://USER:PASSWORD@HOST:PORT`, and the password follows URL encoding
rules. Since the DSN contains the password, read it from input instead of writing it on the
command line.

```bash
read -rsp 'Go exercise DSN: ' M89_DSN
export M89_DSN
printf '\n'
go mod tidy
go run -buildvcs=false .
```

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"

	_ "github.com/machbase/neo-client/v2"
	"github.com/machbase/neo-client/v2/api"
)

func run() error {
	db, err := sql.Open("machbase", os.Getenv("M89_DSN"))
	if err != nil {
		return err
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	// Pass exactly 3 dimensions to Go's fixed VECTOR column.
	if _, err = db.ExecContext(ctx, "INSERT INTO M89_SDK VALUES(?,?)",
		int32(5), api.Vector{0.25, -1, 0}); err != nil {
		return err
	}
	var vector api.Vector
	if err = db.QueryRowContext(ctx, "SELECT V FROM M89_SDK WHERE ID=?", int32(5)).Scan(&vector); err != nil {
		return err
	}
	fmt.Println(vector)
	return nil
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
```

In Go you must pass exactly 3 elements to a fixed `VECTOR(3)` column. Do not confuse this with
other SDKs that pad a short input with zeros.

Even when the model runs in another process or service, you can pass the float32 array you
obtained to `api.Vector(vector)`. The Go DB client itself does not need ONNX.

### Common SDK Check and the C and Embedded Boundary

If you ran all five languages once each, IDs 1 to 5 are `[0.25,-1,0]`, ID11 is `[1,0,0]`, and
ID12 is NULL, for 7 rows in total.

```sql
SELECT ID,VECTOR_TO_JSON(V) AS VJSON FROM M89_SDK ORDER BY ID;
SELECT COUNT(*) AS N FROM M89_SDK;
SELECT COUNT(*) AS NULL_ROWS FROM M89_SDK WHERE V IS NULL;
```

C CLI and ODBC use `SQL_MACHBASE_VECTOR` as the target type and pass the value either as numeric
JSON through `SQL_C_CHAR` or as little-endian FLOAT32 through `SQL_C_BINARY`.

The following is an example function that inserts ID80 using an already connected, valid
`SQLHSTMT`. It assumes the existing C program manages the connection, diagnostics, and handle
lifetime.

```c
#include <machbase_sqlcli.h> /* use the header from the shipped SDK that declares SQL_MACHBASE_VECTOR */

SQLRETURN insert_vector(SQLHSTMT stmt) {
    SQLINTEGER id = 80;
    SQLLEN id_len = sizeof(id), vector_len = 12;
    unsigned char v[12] = {0,0,128,63, 0,0,0,0, 0,0,0,0}; /* [1,0,0] */
    SQLRETURN rc = SQLPrepare(stmt, (SQLCHAR*)"INSERT INTO M89_SDK VALUES(?,?)", SQL_NTS);
    if (!SQL_SUCCEEDED(rc)) return rc;
    rc = SQLBindParameter(stmt,1,SQL_PARAM_INPUT,SQL_C_SLONG,SQL_INTEGER,
                          0,0,&id,sizeof(id),&id_len);
    if (!SQL_SUCCEEDED(rc)) return rc;
    rc = SQLBindParameter(stmt,2,SQL_PARAM_INPUT,SQL_C_BINARY,SQL_MACHBASE_VECTOR,
                          3,0,v,sizeof(v),&vector_len);
    if (!SQL_SUCCEEDED(rc)) return rc;
    return SQLExecute(stmt);
}
```

V2 APPEND requires the payload length to match the declared dimension × 4 bytes. Do not pass a
VECTOR to the older `SQLAppendData(void**)`, which takes no length.

Embedded C uses `mVector` of `MachEngineBindParam` and `MachEngineAppendParam`, together with the
`MachBindParam`, `MachAppendData`, and `MachColumnDataVector` paths.

In the MachEngine public API, success is 0 and failure is a **nonzero error code that may be
positive**. Checking the return value only for `<0` misses failures.

## Detailed Contract per SDK

The rules for NULL elements versus SQL NULL, array copying, and metadata handling differ by SDK.

- [Python](/dbms/development-tools-integration/python/#vector-values-and-binding)
- [JDBC](/dbms/development-tools-integration/jdbc/#vector-values-and-binding)
- [Node.js](/dbms/development-tools-integration/node-js-typescript/#vector-values-and-binding)
- [.NET](/dbms/development-tools-integration/net-connector/#vector-values-and-binding)
- [Go](/dbms/development-tools-integration/go/#vector-values-and-binding)
