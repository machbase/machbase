---
type: dbms-v2
title: Use vector search and recursive SQL in an application
weight: 80
nextstep: ai-search/operations
toc: true
original: /dbms/ai-search-graphrag/application-integration/
description: Match SDK input types to the model dimensions and result format. Use bind parameters for business filters.
---

{{< dbms_since "v9.0.0" >}}

## Checklist for your first call {#checklist-for-your-first-call}

- Use the [basic connection check](/dbms-v2/connect/) to test your server and client combination.
- Insert a vector for one passage. Read it back and compare the dimensions and element order.
- Before traversing from several starting nodes, check the result IDs for one starting node.

## Prerequisites {#prerequisites}

In the shell that runs your program, set `M89_HOST`, `M89_PORT`, `M89_USER`, and `M89_PASSWORD` as described in [Set up search connections](/dbms-v2/ai-search/getting-started/#preparing-the-connection). The [first SDK query](/dbms-v2/connect/#common-connection-information) uses different environment variable names. Compare the host, SQL port, account, and database in the two examples.

| What to test | Tables to prepare | Model required |
|---|---|---|
| Vary the starting node and depth with Python | `M89_G_NODE` and `M89_G_EDGE` from the [graph model](/dbms-v2/ai-search/knowledge-model/#setup) | No |
| [Insert and read vectors by language](#sdk-vector) | Create `M89_SDK` once below | No |
| Convert real text into numeric vectors | `M89_RAG` created by the [document embedding program](/dbms-v2/ai-search/document-rag/) | BGE-M3 on CPU |

**Native VECTOR binding** requires both the server and the SDK to support protocol 4.0.5. Even when a basic SQL query returns the edition, an older SDK may lack a VECTOR API. If the server supports the type and the SDK has no dedicated API, convert a numeric JSON array with `TO_VECTOR(?,3)` and read the result with `VECTOR_TO_JSON(V)`. Passing raw question text does not generate an embedding.

## Run a recursive query in Python {#run-a-recursive-query-in-python}

Bind the IDs, KB, and depth you put into SQL instead of concatenating them into the string. Reusing a `prepared=True` cursor lets you run the same SQL several times, changing only the start point and the depth.

Save the following code as `89_recursive.py`. You need DBMS 9.0, the Python SDK, and the tables from the [relationship model](/dbms-v2/ai-search/knowledge-model/) exercise.

[Download the complete 89_recursive.py](/assets/dbms-v2/en/9.0/89_recursive.py)

<details>
<summary>Show the full code</summary>

```python
"""Reuse a prepared recursive query in the database created by the graph setup SQL."""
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

| Starting node and maximum depth | Expected rows | Explanation |
|---|---:|---|
| 2, 2 | 5 | One starting row, three rows at depth 1, one at depth 2 |
| 999, 2 | 0 | Starting node absent |
| 2, 1 | 4 | Reuse the statement after an empty result and stop at depth 1 |

The example uses `UNION ALL` and counts both relationships leading to node 1. In a service, also check the publication state of nodes and evidence, and the user's scope. See [Search by relationship](/dbms-v2/ai-search/graph-search/#evidence).

- Do not use one cursor from several threads at the same time.
- Values can be bound, but SQL identifiers such as a table name, and syntax, cannot. The table names and predicate policy the application uses must be validated separately.

EXPLAIN cannot be run in prepared mode. To read a plan, create a plain `conn.cursor()` separate from the prepared cursor used for business queries and run `EXPLAIN ...` or `EXPLAIN FULL ...`.

<a id="sdk-vector-ref"></a>

## VECTOR Integration by Language {#sdk-vector}

You can choose just one language. Create this table **once** in the same database under the same owner. Each language uses different primary keys. You need read and insert privileges, plus DDL privileges to create the table.

| Example | ID to insert | Values to check after a successful run |
|---|---|---|
| Python | 1, 11, 12 | `[0.25,-1,0]`, `[1,0,0]`, SQL NULL |
| JDBC | 2 | `[0.25,-1,0]` |
| Node.js | 3 | `[0.25,-1,0]` |
| .NET | 4 | `[0.25,-1,0]` |
| Go | 5 | `[0.25,-1,0]` |
| Optional C example | 80 | `[1,0,0]` |

Before repeating the exercise, [check the IDs already inserted](#verify-sdk). A lost connection after partial success can cause primary key conflicts on retry. If you created the table and no longer need its contents, [remove just this practice table](/dbms-v2/ai-search/troubleshooting/#cleanup) before creating it again.

```sql
CREATE TRANSACTION TABLE M89_SDK(ID INTEGER PRIMARY KEY,V VECTOR(3));
```

### Python VECTOR binding, NULL, and Append {#python-native-bind-null-append}

Install the [Python SDK for 9.0](/dbms-v2/connect/python/#installation), save this code as `89_sdk_python.py`, and run `python 89_sdk_python.py`. You can run it without any embedding packages.

```python
import os
from contextlib import closing
from machbaseAPI import connect

conn = connect(host=os.environ['M89_HOST'], port=int(os.environ['M89_PORT']),
               user=os.environ['M89_USER'], password=os.environ['M89_PASSWORD'])
try:
    with closing(conn.cursor(prepared=True)) as cur:
        cur.execute('INSERT INTO M89_SDK VALUES(?,?)', [1, [0.25, -1]])
        cur.execute('SELECT ID,V FROM M89_SDK WHERE ID=?', [1])
        print(cur.fetchone())
    conn.append('M89_SDK', [[11, [1, 0, 0]], [12, None]], columns=['ID', 'V'])
finally:
    conn.close()
```

The program prints only ID 1, whose vector is `[0.25,-1,0]`. After closing the prepared cursor, it sends IDs 11 and 12 through Append on the same connection. Use the [verification SELECT](#verify-sdk) to check for `[1,0,0]` and SQL NULL, respectively. If the program fails, check which IDs were saved before retrying.

- bind: pass a list or tuple directly to a native VECTOR target. Named binding and `executemany` can be used as well.
- Retrieval: the result comes back as a list.
- When using the JSON path, pass a numeric string to `TO_VECTOR(?,3)`.

### JDBC {#jdbc}

Check the path of the VECTOR-capable JAR in [Install JDBC](/dbms-v2/connect/jdbc/#install-the-driver). If the database containing `M89_SDK` differs from `MACHBASEDB`, change the last path component of the URL. Save the code as `SdkVector89.java`.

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
export JDBC_JAR="$MACHBASE_HOME/lib/machbase.jar"
javac -cp "$JDBC_JAR" SdkVector89.java
java -cp ".:$JDBC_JAR" SdkVector89
```

The classpath separator is `:` on Linux and macOS and `;` on Windows native Java. The expected output is `[0.25, -1.0, 0.0]`.

- bind and retrieval: use `MachVector`, which internally manages an independent copy of the FLOAT32 values.
- metadata: the type is `Types.OTHER`, the type name is VECTOR, and the precision is the dimension.
- SQL NULL: insert it with `setObject(i,null)` or `setNull(i,Types.OTHER)`, and when reading, check for NULL from `getObject`.

### Node.js / TypeScript {#nodejs--typescript}

Use Node.js 18 or later and a [package](/dbms-v2/connect/node-js-typescript/#installation) that provides the `Vector` class. Replace the path in the install command with the actual `.tgz` path.

```bash
mkdir m89-node
cd m89-node
npm init -y
npm install /path/to/current/machbase-ts-client.tgz
```

Save the following as `89_sdk_node.cjs` in this directory and run it with `node 89_sdk_node.cjs`. The `M89_*` environment variables must be set in the same shell.

```javascript
const {createConnection, Vector} = require('@machbase/ts-client');

async function main() {
  const conn = createConnection({host:process.env.M89_HOST,
    port:Number(process.env.M89_PORT), user:process.env.M89_USER,
    password:process.env.M89_PASSWORD});
  await conn.connect();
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
- Retrieval: the result is a `Vector`, and `toArray()` returns an independent `Float32Array` copy.
- SQL NULL: passing `null` to a VECTOR target makes the whole value SQL NULL.
- stream APPEND: call `appendOpen(table, columns)` → `stream.append(rows)` → `stream.close()` in that order, and close the connection with `conn.end()`.

### .NET unified connector and 4.0-full {#net-unified-connector-and-4-0-full}

This .NET 8 console project selects a local unified connector package and `4.0-full`. If you received only a DLL, [reference it directly from your project](/dbms-v2/connect/net-connector/#install). The sample connection string assumes none of the connection values contain a semicolon.

Put the package version of the nupkg you actually received into `M89_NUGET_VERSION`. The protocol version CMI 4.0.5 and the NuGet package version string are different values.

```bash
dotnet new console --framework net8.0 --output m89-dotnet
export M89_NUGET_VERSION=actual_package_version
dotnet add m89-dotnet package UniMachNetConnector \
  --version "$M89_NUGET_VERSION" --source /path/to/local/nupkg-directory
```

Replace `m89-dotnet/Program.cs` with the following and run it with `dotnet run --project m89-dotnet`. If you reference the 4.0 or full provider directly, remove the Universal-only `Protocol` key from the connection string.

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

### Go database/sql {#go-databasesql}

Use `neo-client/v2`, a **module that supports VECTOR**. The [basic Go query](/dbms-v2/connect/go/#first-query) uses `neo-client` v1. Create a separate project in an empty directory with Go 1.22 or later. Set `M89_GO_SDK_VERSION` to the released v2 module version compatible with your server. CMI 4.0.5 identifies the protocol and is independent of the Go module version.

```bash
mkdir m89-go
cd m89-go
go mod init example.com/m89-vector
read -rp 'Version of neo-client/v2 with VECTOR support  ' M89_GO_SDK_VERSION
go get "github.com/machbase/neo-client/v2@${M89_GO_SDK_VERSION:?Specify a version}"
go list -m github.com/machbase/neo-client/v2
```

Save the following code as `main.go`. It uses the same `M89_` variables as the other languages. `url.UserPassword` encodes the user and password for the URL. If set, `M89_DSN` takes precedence. Run `unset M89_DSN` in this shell to use the practice connection settings again. For an existing `server=tcp://USER:PASSWORD@HOST:PORT` DSN, provide the full string with a URL-encoded password. Keep it out of source files, logs, and command history.

```bash
# Use only for a separate DSN that is already prepared
read -rsp 'Go practice DSN  ' M89_DSN
export M89_DSN
printf '\n'
```

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"net"
	"net/url"
	"os"
	"time"

	_ "github.com/machbase/neo-client/v2"
	"github.com/machbase/neo-client/v2/api"
)

func run() error {
	dsn := os.Getenv("M89_DSN")
	if dsn == "" {
		host, port := os.Getenv("M89_HOST"), os.Getenv("M89_PORT")
		user, password := os.Getenv("M89_USER"), os.Getenv("M89_PASSWORD")
		if host == "" || port == "" || user == "" || password == "" {
			return fmt.Errorf("check the M89 connection variables")
		}
		endpoint := url.URL{
			Scheme: "tcp",
			Host:   net.JoinHostPort(host, port),
			User:   url.UserPassword(user, password),
		}
		dsn = endpoint.String()
	}
	db, err := sql.Open("machbase", dsn)
	if err != nil {
		return err
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	// Pass exactly three elements to the fixed-dimension VECTOR column in Go.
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

Run this in the directory where you initialized the module.

```bash
go mod tidy
go run -buildvcs=false .
```

Expect `[0.25 -1 0]`. If `api.Vector` is missing, check whether the installed module provides VECTOR. If you see `driver: bad connection`, start with the [basic connection check](/dbms-v2/connect/go/#first-query) on the same host and port before repeating any inserts.

In the connection test, change the driver import to `github.com/machbase/neo-client/v2`. Use the **same module version** as in the VECTOR exercise. If v1 connects but `SELECT EDITION FROM V$VERSION` fails with v2, check whether your v2 driver is compatible with the server.

Go requires exactly three elements for a fixed `VECTOR(3)` column. Some other SDKs pad shorter input with zeros.

If you run the model in a separate process or service, pass the resulting float32 array as `api.Vector(vector)`. The Go DB client does not require ONNX.

<a id="verify-sdk-ref"></a>

### Verify inserted vectors and connect from C {#verify-sdk}

If you ran all five languages once each, IDs 1 to 5 are `[0.25,-1,0]`, ID11 is `[1,0,0]`, and ID12 is NULL, for 7 rows in total.

```sql
SELECT ID,VECTOR_TO_JSON(V) AS VJSON FROM M89_SDK ORDER BY ID;
SELECT COUNT(*) AS N FROM M89_SDK;
SELECT COUNT(*) AS NULL_ROWS FROM M89_SDK WHERE V IS NULL;
```

After all five languages, expect `N=7` and `NULL_ROWS=1`. Run the C function below once and check again. Expect `N=8` and `NULL_ROWS=1`. If you tried only some languages, compare with the [IDs for each language](#sdk-vector).

C CLI and ODBC use `SQL_MACHBASE_VECTOR` as the target type and pass the value either as numeric JSON through `SQL_C_CHAR` or as little-endian FLOAT32 through `SQL_C_BINARY`.

The following function inserts ID 80 using a valid, connected `SQLHSTMT`. The calling C program manages the connection, diagnostics, and handle lifetime.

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

For V2 APPEND the payload length must equal the declared dimension multiplied by 4 bytes. Never pass a VECTOR to the older `SQLAppendData(void**)` interface, which has no length argument.

Embedded C uses `mVector` of `MachEngineBindParam` and `MachEngineAppendParam`, together with the `MachBindParam`, `MachAppendData`, and `MachColumnDataVector` paths.

In the MachEngine public API, 0 means success. Failures return a **nonzero error code that can be positive**. Checking only for `<0` misses those failures.

## SDK-specific behavior {#sdk-specific-behavior}

Rules for NULL elements, SQL NULL, array copying, and metadata vary by SDK.

- [Python](/dbms-v2/connect/python/#vector-values-and-binding)
- [JDBC](/dbms-v2/connect/jdbc/#vector-values-and-binding)
- [Node.js](/dbms-v2/connect/node-js-typescript/#vector-values-and-binding)
- [.NET](/dbms-v2/connect/net-connector/#vector-values-and-binding)
- [Go](/dbms-v2/connect/go/#vector-values-and-binding)
