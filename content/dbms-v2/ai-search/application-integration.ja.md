---
type: dbms-v2
title: アプリケーションでのベクトル検索と再帰 SQL
weight: 80
nextstep: ai-search/operations
toc: true
original: /ja/dbms/ai-search-graphrag/application-integration/
description: SDK の入力型、モデルの次元数、戻り値の形式をそろえ、業務上の絞り込み条件はバインド変数で渡します。
---

{{< dbms_since "v9.0.0" >}}

## 初回呼び出しのチェックリスト {#checklist-for-your-first-call}

- [基本の接続確認](/ja/dbms-v2/connect/)でサーバーとクライアントの組み合わせを確認します。
- 1 段落のベクトルを入力し、読み戻して次元数と要素の順序を比較します。
- グラフを探索するときは、開始ノード 1 つで結果の ID を照合してから、開始点を複数に増やします。

## 連携の前提 {#prerequisites}

プログラムを実行するシェルで[検索実習の接続準備](/ja/dbms-v2/ai-search/getting-started/#preparing-the-connection)に従って `M89_HOST`、`M89_PORT`、`M89_USER`、`M89_PASSWORD` を設定します。通常の [SDK の初回クエリ](/ja/dbms-v2/connect/#common-connection-information)とは環境変数名が異なります。両方の例のホスト、SQL ポート、アカウント、作業 DB を照合してください。

| 確認する機能 | 事前に必要なテーブル | モデルの準備 |
|---|---|---|
| Python で開始ノードと深さを変えて検索 | [グラフモデル](/ja/dbms-v2/ai-search/knowledge-model/#setup)で作成した `M89_G_NODE` と `M89_G_EDGE` | 不要 |
| [言語別のベクトルの入力と取得](#sdk-vector) | 以下で一度作成する `M89_SDK` | 不要 |
| 実際の文を数値ベクトルに変換 | [文書埋め込みプログラム](/ja/dbms-v2/ai-search/document-rag/)が作成する `M89_RAG` | CPU 用 BGE-M3 |

**ネイティブの VECTOR バインド** にはサーバーと SDK の両方がプロトコル 4.0.5 に対応している必要があります。通常の SQL でエディションを確認できても、古い SDK には VECTOR API がない場合があります。サーバーが型に対応していて専用 API がない場合は、数値の JSON 配列を `TO_VECTOR(?,3)` で変換し、結果を `VECTOR_TO_JSON(V)` で取得できます。質問文を直接渡してもベクトルには変換されません。

## Python で再帰クエリを実行する {#run-a-recursive-query-in-python}

SQL に入れる ID、KB、深さは文字列で連結せずバインドします。`prepared=True` のカーソルを再利用すれば、同じ SQL を開始点と深さだけ変えて何度でも実行できます。

次のコードを `89_recursive.py` として保存します。DBMS 9.0 と Python SDK をインストールし、[関係モデル](/ja/dbms-v2/ai-search/knowledge-model/)の実習で作ったテーブルを残しておく必要があります。

[89_recursive.py 全文をダウンロード](/assets/dbms-v2/ja/9.0/89_recursive.py)

<details>
<summary>コード全体を表示</summary>

```python
"""グラフ準備 SQL で作成した実習 DB で再帰 SQL の準備文を再実行します。"""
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

| 開始ノードと最大の深さ | 予想行数 | 理由 |
|---|---:|---|
| 2, 2 | 5 | 開始点が 1 行、深さ 1 で 3 行、深さ 2 で 1 行 |
| 999, 2 | 0 | 開始ノードが存在しない |
| 2, 1 | 4 | 空の結果の後に同じ文を再利用し、深さ 1 まで検索 |

この例は `UNION ALL` を使うため、同じノード 1 に向かう 2 つの関係を両方数えます。運用時にはノードと根拠の公開状態や利用者の範囲も確認する[関係の検索](/ja/dbms-v2/ai-search/graph-search/#evidence)を参照してください。

- 一つのカーソルを複数のスレッドで同時に使用しません。
- 値はバインドできますが、テーブル名のような SQL 識別子や構文はバインドできません。アプリが使うテーブル名と述語の方針は別に検証する必要があります。

EXPLAIN は prepared mode で実行できません。計画を読むときは、業務クエリ用の prepared カーソルとは別に通常の `conn.cursor()` を作り、`EXPLAIN ...` または `EXPLAIN FULL ...` を実行します。

<a id="sdk-vector-ref"></a>

## 言語別の VECTOR 連携 {#sdk-vector}

言語は 1 つだけ選んでも構いません。同じ DB と所有者で、以下のテーブルを **1 回だけ** 作成してください。言語ごとに異なる主キーを使います。検索と入力の権限、テーブル作成には DDL 権限が必要です。

| 例 | 入力 ID | 正常終了後に確認する値 |
|---|---|---|
| Python | 1, 11, 12 | `[0.25,-1,0]`, `[1,0,0]`, SQL NULL |
| JDBC | 2 | `[0.25,-1,0]` |
| Node.js | 3 | `[0.25,-1,0]` |
| .NET | 4 | `[0.25,-1,0]` |
| Go | 5 | `[0.25,-1,0]` |
| 任意の C の例 | 80 | `[1,0,0]` |

再実行前に[入力済みの ID](#verify-sdk)を確認します。一部の入力が成功した後に接続が切れた場合、再入力で主キーが重複することがあります。自分で作成し、以前の結果が不要な場合に限り、[この実習テーブルを削除](/ja/dbms-v2/ai-search/troubleshooting/#cleanup)してから作り直してください。

```sql
CREATE TRANSACTION TABLE M89_SDK(ID INTEGER PRIMARY KEY,V VECTOR(3));
```

### Python の VECTOR バインド、NULL、Append {#python-native-bind-null-append}

[9.0 用 Python SDK](/ja/dbms-v2/connect/python/#installation) をインストールした環境で `89_sdk_python.py` として保存し、`python 89_sdk_python.py` を実行します。このコードには埋め込み用のパッケージは不要です。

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

プログラムが表示するのは ID 1 だけで、値は `[0.25,-1,0]` です。準備済みカーソルを閉じた後、同じ接続の Append で送った ID 11 と 12 は[確認用 SELECT](#verify-sdk) で照合します。それぞれ `[1,0,0]` と SQL NULL です。途中でエラーが発生したら、どの ID まで保存されたかを確認してから再入力してください。

- bind: list や tuple を native VECTOR の対象としてそのまま渡します。名前バインドと `executemany` も使用できます。
- 照会: 結果は list として返ります。
- JSON の経路を使う場合は、数値文字列を `TO_VECTOR(?,3)` に渡します。

### JDBC {#jdbc}

[JDBC のインストール](/ja/dbms-v2/connect/jdbc/#install-the-driver)で VECTOR 対応の JAR のパスを確認します。`M89_SDK` を作成した DB が `MACHBASEDB` 以外なら、URL の末尾のパスも変更します。次のコードを `SdkVector89.java` として保存します。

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

classpath の区切り文字は、Linux と macOS では `:`、Windows の native Java では `;` です。期待される出力は `[0.25, -1.0, 0.0]` です。

- bind ・照会: `MachVector` を使用し、内部で FLOAT32 値の独立した複製を管理します。
- metadata: 型は `Types.OTHER`、型名は VECTOR、precision は次元です。
- SQL NULL: `setObject(i,null)` または `setNull(i,Types.OTHER)` で入れ、読むときは `getObject` の NULL を確認します。

### Node.js / TypeScript {#nodejs--typescript}

Node.js 18 以上と `Vector` クラスを提供する[パッケージ](/ja/dbms-v2/connect/node-js-typescript/#installation)を使います。インストールコマンドのファイルパスは入手した `.tgz` の実際のパスに置き換えてください。

```bash
mkdir m89-node
cd m89-node
npm init -y
npm install /path/to/current/machbase-ts-client.tgz
```

次をこのディレクトリの `89_sdk_node.cjs` として保存し、`node 89_sdk_node.cjs` で実行します。 `M89_*` の環境変数が同じシェルに設定されている必要があります。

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

出力は `[0.25,-1,0]` です。

- bind: `new Vector(number[] | Float32Array | Float64Array)` を使用します。
- 照会: 結果は `Vector` で、`toArray()` は独立した `Float32Array` の複製を返します。
- SQL NULL: VECTOR の対象に `null` を渡すと、値全体が SQL NULL になります。
- stream APPEND: `appendOpen(table, columns)` → `stream.append(rows)` → `stream.close()` の順に呼び出し、接続は `conn.end()` で閉じます。

### .NET 統合コネクターと 4.0-full {#net-unified-connector-and-4-0-full}

次の例では .NET 8 のコンソールプロジェクトでローカルの統合コネクターパッケージと `4.0-full` を選びます。DLL だけを入手した場合は[プロジェクトから直接参照](/ja/dbms-v2/connect/net-connector/#install)してください。以下の接続文字列は接続値にセミコロンが含まれないことを前提にしています。

`M89_NUGET_VERSION` には、実際に受け取った nupkg のパッケージバージョンを入れます。プロトコルバージョンである CMI 4.0.5 と NuGet パッケージのバージョン文字列は、互いに異なる値です。

```bash
dotnet new console --framework net8.0 --output m89-dotnet
export M89_NUGET_VERSION=実際のパッケージバージョン
dotnet add m89-dotnet package UniMachNetConnector \
  --version "$M89_NUGET_VERSION" --source /path/to/local/nupkg-directory
```

`m89-dotnet/Program.cs` を次の内容に置き換え、`dotnet run --project m89-dotnet` で実行します。4.0 や full provider を直接参照する場合は、接続文字列から Universal 専用の `Protocol` キーを削除します。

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

旧来の 2.x と 3.0 の provider には native VECTOR のサポートはありません。

### Go database/sql {#go-databasesql}

この例では **VECTOR に対応したモジュール** `neo-client/v2` を使います。[Go の基本クエリ](/ja/dbms-v2/connect/go/#first-query)は `neo-client` v1 を使うため、プロジェクトを分けます。Go 1.22 以上で空のディレクトリから開始します。`M89_GO_SDK_VERSION` にはサーバーと組み合わせて使える実際の v2 リリース番号を設定します。CMI 4.0.5 はプロトコルの版で、Go モジュールの版とは別です。

```bash
mkdir m89-go
cd m89-go
go mod init example.com/m89-vector
read -rp 'VECTOR 対応 neo-client/v2 のバージョン  ' M89_GO_SDK_VERSION
go get "github.com/machbase/neo-client/v2@${M89_GO_SDK_VERSION:?バージョンを指定してください}"
go list -m github.com/machbase/neo-client/v2
```

次のコードを `main.go` として保存します。既定ではほかの言語と同じ `M89_` 環境変数を使います。`url.UserPassword` がユーザー名とパスワードを URL 用に処理します。`M89_DSN` が設定済みの場合はそちらを優先します。このシェルで `unset M89_DSN` を実行すると実習用の接続情報に戻ります。既存の `server=tcp://USER:PASSWORD@HOST:PORT` 形式の DSN を使う場合は、パスワードを URL エンコードした文字列全体を入力し、ソースやログ、コマンド履歴に残さないでください。

```bash
# 別途用意した DSN を使う場合だけ実行
read -rsp 'Go 実習用の DSN  ' M89_DSN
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
			return fmt.Errorf("M89 の接続環境変数を確認してください")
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
	// Go の固定長 VECTOR 列にはちょうど 3 要素を渡します。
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

モジュールを準備したディレクトリで実行します。

```bash
go mod tidy
go run -buildvcs=false .
```

出力は `[0.25 -1 0]` です。`api.Vector` が見つからない場合は、インストールしたモジュールが VECTOR に対応しているか確認します。`driver: bad connection` の場合は、再入力の前に同じホストとポートで[基本の接続確認](/ja/dbms-v2/connect/go/#first-query)を行ってください。

接続確認のコードでもドライバーのインポート先を `github.com/machbase/neo-client/v2` に変更し、VECTOR の実習と**同じバージョン**を使います。v1 で接続できても v2 で `SELECT EDITION FROM V$VERSION` が失敗する場合は、サーバーと v2 ドライバーの互換性を確認してください。

Go では固定の `VECTOR(3)` 列にちょうど 3 要素を渡す必要があります。短い入力を 0 で埋める SDK とは動作が異なります。

モデルを別のプロセスやサービスで実行する場合も、取得した float32 配列を `api.Vector(vector)` で渡せます。Go の DB クライアント自体には ONNX は不要です。

<a id="verify-sdk-ref"></a>

### 入力結果の照合と C 連携 {#verify-sdk}

五つの言語をすべて一度ずつ実行した場合、ID1～5 は `[0.25,-1,0]`、ID11 は `[1,0,0]`、ID12 は NULL で、合計 7 行です。

```sql
SELECT ID,VECTOR_TO_JSON(V) AS VJSON FROM M89_SDK ORDER BY ID;
SELECT COUNT(*) AS N FROM M89_SDK;
SELECT COUNT(*) AS NULL_ROWS FROM M89_SDK WHERE V IS NULL;
```

上の 5 言語をすべて実行した場合は `N=7`、`NULL_ROWS=1` です。以下の C 関数も 1 回実行して再度取得すると `N=8`、`NULL_ROWS=1` になります。一部の言語だけで実行した場合は[言語別の入力 ID](#sdk-vector) と照合してください。

C CLI/ODBC は `SQL_MACHBASE_VECTOR` を対象の型として使い、値は `SQL_C_CHAR` の数値 JSON か `SQL_C_BINARY` の little-endian FLOAT32 として渡します。

次は接続済みの有効な `SQLHSTMT` で ID 80 を入力する関数です。接続、診断、ハンドルの寿命は呼び出し側の C プログラムで管理します。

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

V2 APPEND のペイロード長は、宣言した次元数に 4 バイトを掛けた値に合わせます。長さの指定がない旧 `SQLAppendData(void**)` には VECTOR を渡さないでください。

embedded C は `MachEngineBindParam` と `MachEngineAppendParam` の `mVector`、および `MachBindParam`/`MachAppendData`/`MachColumnDataVector` の経路を使用します。

MachEngine の公開 API は成功時に 0、失敗時に **正の値も含む 0 以外のエラーコード** を返します。`<0` だけで判定すると失敗を見落とします。

## SDK ごとの仕様 {#sdk-specific-behavior}

NULL 要素、SQL NULL、配列のコピーとメタデータの扱いは SDK によって異なります。

- [Python](/ja/dbms-v2/connect/python/#vector-values-and-binding)
- [JDBC](/ja/dbms-v2/connect/jdbc/#vector-values-and-binding)
- [Node.js](/ja/dbms-v2/connect/node-js-typescript/#vector-values-and-binding)
- [.NET](/ja/dbms-v2/connect/net-connector/#vector-values-and-binding)
- [Go](/ja/dbms-v2/connect/go/#vector-values-and-binding)
