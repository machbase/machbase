---
type: docs
title: '11.8 アプリケーション連携'
weight: 80
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/application-integration/
---

{{< dbms_since "v8.9.0" >}}

利用する言語の例題だけを選んで実行します。再帰のPython例題にはグラフ演習のテーブルが必要です。

SQLに入れるID、KB、深さは文字列で連結せずバインドします。`prepared=True` のカーソルを
再利用すれば、同じSQLを開始点と深さだけ変えて何度でも実行できます。

次のコードを `89_recursive.py` として保存します。実行するには、DBMS 8.9とPython SDKがインストールされて
いて、11.5節のテーブルが残っている必要があります。

[コード全体のダウンロード: 89_recursive.py](/assets/dbms-8.9/89_recursive.py)

<details>
<summary>コード全体を見る</summary>

```python
"""グラフ設定SQLで用意した演習DBで、同じprepared再帰文を再実行する。"""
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

行数は順に5、0、4です。二つ目は存在しない開始点を入れて空の結果を受け取ったもので、その
後も同じstatementをそのまま再実行できます。

- 一つのカーソルを複数のスレッドで同時に使用しません。
- 値はバインドできますが、テーブル名のようなSQL識別子や構文はバインドできません。アプリが
  使うテーブル名と述語の方針は別に検証する必要があります。

EXPLAINはprepared modeで実行できません。計画を読むときは、業務クエリ用のprepared カーソルとは
別に通常の `conn.cursor()` を作り、`EXPLAIN ...` または `EXPLAIN FULL ...` を実行します。

## 言語別のVECTOR連携

この節はモデルをダウンロードせず、nativeバインドと照会だけを確認します。まず次のSQLを実行します。

言語ごとに使うIDが異なるため、好きな言語だけ実行してもよく、すべて実行してもかまいません。再実行してPKが
衝突する場合は、下の演習テーブルを自分で整理して作り直してください。

```sql
CREATE TRANSACTION TABLE M89_SDK(ID INTEGER PRIMARY KEY,V VECTOR(3));
```

### Python: native bind, NULL, APPEND

11.3節の最新のPython SDKを使い、`89_sdk_python.py` として保存して `python 89_sdk_python.py` で実行します。埋め込みパッケージはこのコードには必要ありません。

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

ID1の値は `[0.25,-1,0]`、ID11は `[1,0,0]`、ID12はSQL NULLです。

- bind: listやtupleをnative VECTORの対象としてそのまま渡します。名前バインドと `executemany` も
  使用できます。
- 照会: 結果はlistとして返ります。
- JSONの経路を使う場合は、数値文字列を `TO_VECTOR(?,3)` に渡します。

### JDBC

`JDBC_JAR` に、提供された最新のJARのパスを指定します。次のコードを `SdkVector89.java` として保存します。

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

classpathの区切り文字は、LinuxとmacOSでは `:`、Windowsのnative Javaでは `;` です。期待される出力は
`[0.25, -1.0, 0.0]` です。

- bind・照会: `MachVector` を使用し、内部でFLOAT32値の独立した複製を管理します。
- metadata: 型は `Types.OTHER`、型名はVECTOR、precisionは次元です。
- SQL NULL: `setObject(i,null)` または `setNull(i,Types.OTHER)` で入れ、読むときは `getObject` の
  NULLを確認します。

### Node.js / TypeScript

専用のディレクトリを作り、DBMS 8.9用のNode.js SDKパッケージをインストールします。

```bash
mkdir m89-node
cd m89-node
npm init -y
npm install /path/to/current/machbase-ts-client.tgz
```

次をこのディレクトリの `89_sdk_node.cjs` として保存し、`node 89_sdk_node.cjs` で実行します。
`M89_*` の環境変数が同じシェルに設定されている必要があります。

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

出力は `[0.25,-1,0]` です。

- bind: `new Vector(number[] | Float32Array | Float64Array)` を使用します。
- 照会: 結果は `Vector` で、`toArray()` は独立した `Float32Array` の複製を返します。
- SQL NULL: VECTORの対象に `null` を渡すと、値全体がSQL NULLになります。
- stream APPEND: `appendOpen(table, columns)` → `stream.append(rows)` → `stream.close()`
  の順に呼び出し、接続は `conn.end()` で閉じます。

### .NET 4.0/full または Universal

次は、net8のコンソールプロジェクトから最新のローカルUniversal nupkgを参照する例です。

`M89_NUGET_VERSION` には、実際に受け取ったnupkgのパッケージバージョンを入れます。プロトコルバージョンである
CMI 4.0.5とNuGetパッケージのバージョン文字列は、互いに異なる値です。

```bash
dotnet new console --framework net8.0 --output m89-dotnet
export M89_NUGET_VERSION=実際のパッケージバージョン
dotnet add m89-dotnet package UniMachNetConnector \
  --version "$M89_NUGET_VERSION" --source /path/to/local/nupkg-directory
```

`m89-dotnet/Program.cs` を次の内容に置き換え、`dotnet run --project m89-dotnet` で実行します。
4.0やfull providerを直接参照する場合は、接続文字列からUniversal専用の `Protocol` キーを
削除します。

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

出力は `0.25,-1,0` です。

- bind: `MachVector` と `MachDBType.VECTOR` を使用します。
- 照会: `GetFieldValue<MachVector>()` または `GetFieldValue<float[]>()` で読みます。
- SQL NULL: `MachDBType=MachDBType.VECTOR` に `Value=DBNull.Value` を指定します。

旧来の2.xと3.0のproviderにはnative VECTORのサポートはありません。

### Go database/sql

DBMS 8.9をサポートする `neo-client/v2` をインストールします。`M89_GO_SDK_VERSION` には、使用するSDKのリリースバージョンを指定します。

```bash
mkdir m89-go
cd m89-go
go mod init example.com/m89-vector
go get "github.com/machbase/neo-client/v2@$M89_GO_SDK_VERSION"
```

以下を `main.go` として保存し、`go mod tidy` を実行してから実行します。

DSNの形式は `server=tcp://USER:PASSWORD@HOST:PORT` で、パスワードはURLエンコーディングの規則に
従います。DSNにパスワードが含まれるため、コマンドラインに直接書かず入力させてください。

```bash
read -rsp 'Go 演習DSN: ' M89_DSN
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
	// Goの固定VECTOR列には、ちょうど3次元を渡す。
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

Goでは、固定の `VECTOR(3)` 列にはちょうど3要素を渡す必要があります。短い入力を0で埋めて
くれる他のSDKと混同しないでください。

モデルを別のプロセスやサービスで実行する場合でも、得られたfloat32の配列を `api.Vector(vector)` で
渡せば済みます。Go DB client自体にONNXは必要ありません。

### SDK共通の確認と、Cおよびembeddedの境界

五つの言語をすべて一度ずつ実行した場合、ID1～5は `[0.25,-1,0]`、ID11は `[1,0,0]`、ID12はNULLで、合計7行です。

```sql
SELECT ID,VECTOR_TO_JSON(V) AS VJSON FROM M89_SDK ORDER BY ID;
SELECT COUNT(*) AS N FROM M89_SDK;
SELECT COUNT(*) AS NULL_ROWS FROM M89_SDK WHERE V IS NULL;
```

C CLI/ODBCは `SQL_MACHBASE_VECTOR` を対象の型として使い、値は `SQL_C_CHAR` の数値JSONか
`SQL_C_BINARY` のlittle-endian FLOAT32として渡します。

次は、すでに接続済みの有効な `SQLHSTMT` でID80を挿入する関数の例です。接続と診断、
ハンドルの寿命は既存のCプログラムが管理すると想定します。

```c
#include <machbase_sqlcli.h> /* 配布SDKで SQL_MACHBASE_VECTOR を宣言したヘッダーを使用 */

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

V2 APPENDは、payloadの長さを宣言した次元×4バイトに合わせる必要があります。長さを受け取らない旧来の
`SQLAppendData(void**)` にVECTORを渡してはなりません。

embedded Cは `MachEngineBindParam` と `MachEngineAppendParam` の `mVector`、
および `MachBindParam`/`MachAppendData`/`MachColumnDataVector` の経路を使用します。

MachEngineのpublic APIは、成功が0で、失敗は**正の値であり得るnonzeroのerror code**です。
戻り値を `<0` だけで検査すると失敗を見落とします。

## SDKごとの詳細な契約

NULL要素とSQL NULL、配列の複製とメタデータの扱いの規則は、SDKごとに異なります。

- [Python](/dbms/development-tools-integration/python/#vector-values-and-binding)
- [JDBC](/dbms/development-tools-integration/jdbc/#vector-values-and-binding)
- [Node.js](/dbms/development-tools-integration/node-js-typescript/#vector-values-and-binding)
- [.NET](/dbms/development-tools-integration/net-connector/#vector-values-and-binding)
- [Go](/dbms/development-tools-integration/go/#vector-values-and-binding)
