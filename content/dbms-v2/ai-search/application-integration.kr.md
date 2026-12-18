---
type: dbms-v2
title: 벡터 검색과 재귀 SQL을 앱에 연결하기
weight: 80
toc: true
original: /kr/dbms/ai-search-graphrag/application-integration/
description: SDK의 입력 타입, 모델 차원과 반환 형식을 맞추고 업무 필터를 바인드 변수로 전달합니다.
---

{{< dbms_since "v9.0.0" >}}

## 첫 호출 점검표

- [기본 연결](/kr/dbms-v2/connect/)에서 서버와 클라이언트 조합을 확인합니다.
- 한 문단의 벡터를 넣고 다시 조회해 차원과 순서를 비교합니다.
- 그래프 탐색 전에 한 개의 시작 노드로 결과 ID를 대조하고, 여러 시작점으로 넓힙니다.

## 연동 전제

사용하는 언어의 예제만 선택해 실행합니다. 재귀 Python 예제에는 그래프 실습 테이블이 필요합니다.

SQL에 넣는 ID, KB, 깊이는 문자열로 이어 붙이지 말고 바인딩합니다. `prepared=True` 커서를
재사용하면 같은 SQL을 시작점과 깊이만 바꿔 여러 번 실행할 수 있습니다.

다음 코드를 `89_recursive.py`로 저장합니다. 실행하려면 DBMS 9.0과 Python SDK가 설치되어
있고 [관계 모델](/kr/dbms-v2/ai-search/knowledge-model/)의 테이블이 남아 있어야 합니다.

[전체 코드 다운로드: 89_recursive.py](/assets/dbms-9.0/89_recursive.py)

<details>
<summary>전체 코드 보기</summary>

```python
"""그래프 설정 SQL로 준비한 실습 DB에서 같은 prepared 재귀문을 재실행한다."""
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

행 수는 순서대로 5, 0, 4입니다. 두 번째는 없는 시작점을 넣어 빈 결과를 받은 것이며, 그
다음에도 같은 statement를 그대로 재실행할 수 있습니다.

- 한 커서를 여러 스레드에서 동시에 사용하지 않습니다.
- 값은 바인딩할 수 있지만 테이블명 같은 SQL 식별자와 문법은 바인딩할 수 없습니다. 앱이
  사용하는 테이블명과 술어 정책은 따로 검증해야 합니다.

EXPLAIN은 prepared mode로 실행할 수 없습니다. 계획을 읽을 때는 업무 쿼리용 prepared 커서와
별도로 일반 `conn.cursor()`를 만들어 `EXPLAIN ...` 또는 `EXPLAIN FULL ...`을 실행합니다.

## 언어별 VECTOR 연동

이 절은 모델을 내려받지 않고 native bind와 조회만 확인합니다. 먼저 다음 SQL을 실행합니다.

언어마다 쓰는 ID가 달라서 원하는 언어만 실행해도 되고 전부 실행해도 됩니다. 다시 실행해 PK가
충돌하면 아래 실습 테이블을 직접 정리하고 다시 만드세요.

```sql
CREATE TRANSACTION TABLE M89_SDK(ID INTEGER PRIMARY KEY,V VECTOR(3));
```

### Python: native bind, NULL, APPEND

[문서 RAG](/kr/dbms-v2/ai-search/document-rag/)의 최신 Python SDK를 사용해 `89_sdk_python.py`로 저장하고 `python 89_sdk_python.py`로 실행합니다. 임베딩 패키지는 이 코드에 필요 없습니다.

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

ID1의 값은 `[0.25,-1,0]`, ID11은 `[1,0,0]`, ID12는 SQL NULL입니다.

- bind: list나 tuple을 native VECTOR 대상으로 그대로 넘깁니다. 이름 bind와 `executemany`도
  사용할 수 있습니다.
- 조회: 결과는 list로 돌아옵니다.
- JSON 경로를 쓸 때는 숫자 문자열을 `TO_VECTOR(?,3)`에 넘깁니다.

### JDBC

`JDBC_JAR`에 제공받은 최신 JAR 경로를 지정합니다. 다음 코드를 `SdkVector89.java`로 저장합니다.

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

classpath 구분자는 Linux와 macOS에서 `:`, Windows native Java에서 `;`입니다. 예상 출력은
`[0.25, -1.0, 0.0]`입니다.

- bind/조회: `MachVector`를 사용하며, 내부적으로 FLOAT32 값의 독립 사본을 관리합니다.
- metadata: 타입은 `Types.OTHER`, 타입명은 VECTOR, precision은 차원입니다.
- SQL NULL: `setObject(i,null)` 또는 `setNull(i,Types.OTHER)`로 넣고, 읽을 때는 `getObject`의
  NULL을 확인합니다.

### Node.js / TypeScript

전용 디렉터리를 만들고 DBMS 9.0용 Node.js SDK 패키지를 설치합니다.

```bash
mkdir m89-node
cd m89-node
npm init -y
npm install /path/to/current/machbase-ts-client.tgz
```

다음을 이 디렉터리의 `89_sdk_node.cjs`로 저장해 `node 89_sdk_node.cjs`로 실행합니다.
`M89_*` 환경변수가 같은 shell에 설정되어 있어야 합니다.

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

출력은 `[0.25,-1,0]`입니다.

- bind: `new Vector(number[] | Float32Array | Float64Array)`를 사용합니다.
- 조회: 결과는 `Vector`이고, `toArray()`는 독립 `Float32Array` 사본을 돌려줍니다.
- SQL NULL: VECTOR 대상에 `null`을 넘기면 값 전체가 SQL NULL입니다.
- stream APPEND: `appendOpen(table, columns)` → `stream.append(rows)` → `stream.close()`
  순서로 호출하고, 연결은 `conn.end()`로 닫습니다.

### .NET 4.0/full 또는 Universal

다음은 net8 콘솔 프로젝트에 최신 로컬 Universal nupkg를 참조하는 예시입니다.

`M89_NUGET_VERSION`에는 실제로 받은 nupkg의 패키지 버전을 넣습니다. 프로토콜 버전인
CMI 4.0.5와 NuGet 패키지 버전 문자열은 서로 다른 값입니다.

```bash
dotnet new console --framework net8.0 --output m89-dotnet
export M89_NUGET_VERSION=실제_패키지_버전
dotnet add m89-dotnet package UniMachNetConnector \
  --version "$M89_NUGET_VERSION" --source /path/to/local/nupkg-directory
```

`m89-dotnet/Program.cs`를 다음으로 바꾸고 `dotnet run --project m89-dotnet`으로 실행합니다.
4.0이나 full provider를 직접 참조한다면 연결 문자열에서 Universal 전용 `Protocol` 키를
제거합니다.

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

출력은 `0.25,-1,0`입니다.

- bind: `MachVector`와 `MachDBType.VECTOR`를 사용합니다.
- 조회: `GetFieldValue<MachVector>()` 또는 `GetFieldValue<float[]>()`로 읽습니다.
- SQL NULL: `MachDBType=MachDBType.VECTOR`에 `Value=DBNull.Value`를 지정합니다.

구형 2.x와 3.0 provider에는 native VECTOR 지원이 없습니다.

### Go database/sql

DBMS 9.0을 지원하는 `neo-client/v2`를 설치합니다. `M89_GO_SDK_VERSION`에는 사용할 SDK 릴리스 버전을 지정합니다.

```bash
mkdir m89-go
cd m89-go
go mod init example.com/m89-vector
go get "github.com/machbase/neo-client/v2@$M89_GO_SDK_VERSION"
```

아래를 `main.go`로 저장하고 `go mod tidy`를 실행한 뒤 실행합니다.

DSN 형식은 `server=tcp://USER:PASSWORD@HOST:PORT`이고 비밀번호는 URL encoding 규칙을
따릅니다. DSN에 비밀번호가 들어가므로 명령줄에 직접 적지 말고 입력받으세요.

```bash
read -rsp 'Go 실습 DSN: ' M89_DSN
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
	// Go의 고정 VECTOR 컬럼에는 정확히 3차원을 전달한다.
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

Go에서 고정 `VECTOR(3)` 컬럼에는 정확히 3개 요소를 넘겨야 합니다. 짧은 입력을 0으로 채워
주는 다른 SDK와 혼동하지 마십시오.

모델을 다른 프로세스나 서비스에서 실행하는 경우에도 얻은 float32 배열을 `api.Vector(vector)`로
전달하면 됩니다. Go DB client 자체에는 ONNX가 필요하지 않습니다.

### SDK 공통 확인과 C 및 embedded 경계

다섯 언어를 모두 한 번씩 실행했다면 ID1~5는 `[0.25,-1,0]`, ID11은 `[1,0,0]`, ID12는 NULL로 총 7행입니다.

```sql
SELECT ID,VECTOR_TO_JSON(V) AS VJSON FROM M89_SDK ORDER BY ID;
SELECT COUNT(*) AS N FROM M89_SDK;
SELECT COUNT(*) AS NULL_ROWS FROM M89_SDK WHERE V IS NULL;
```

C CLI/ODBC는 `SQL_MACHBASE_VECTOR`를 대상 타입으로 쓰고, 값은 `SQL_C_CHAR`의 숫자 JSON이나
`SQL_C_BINARY`의 little-endian FLOAT32로 넘깁니다.

다음은 이미 연결된 유효한 `SQLHSTMT`에서 ID80을 삽입하는 함수 예시입니다. 연결과 진단,
handle 수명은 기존 C 프로그램이 관리한다고 가정합니다.

```c
#include <machbase_sqlcli.h> /* 배포 SDK에서 SQL_MACHBASE_VECTOR를 선언한 헤더 사용 */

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

V2 APPEND는 payload 길이를 선언 차원 × 4바이트에 맞춰야 합니다. 길이를 받지 않는 구형
`SQLAppendData(void**)`에는 VECTOR를 넘기지 않습니다.

embedded C는 `MachEngineBindParam`과 `MachEngineAppendParam`의 `mVector`,
그리고 `MachBindParam`/`MachAppendData`/`MachColumnDataVector` 경로를 사용합니다.

MachEngine public API는 성공이 0이고 실패는 **양수일 수도 있는 nonzero error code**입니다.
반환값을 `<0`으로만 검사하면 실패를 놓칩니다.

## SDK별 상세 계약

NULL 요소와 SQL NULL, 배열 복사와 메타데이터 처리 규칙은 SDK마다 다릅니다.

- [Python](/kr/dbms-v2/connect/python/#vector-값과-바인딩)
- [JDBC](/kr/dbms-v2/connect/jdbc/#vector-값과-바인딩)
- [Node.js](/kr/dbms-v2/connect/node-js-typescript/#vector-값과-바인딩)
- [.NET](/kr/dbms-v2/connect/net-connector/#vector-값과-바인딩)
- [Go](/kr/dbms-v2/connect/go/#vector-값과-바인딩)
