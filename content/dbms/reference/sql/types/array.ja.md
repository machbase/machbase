---
type: docs
title: '数値ARRAY'
weight: 30
toc: true
aliases:
  - /dbms-9.0/reference/sql/types/array/
---

{{< dbms_since "v8.7.0" >}} 固定長の数値ARRAYは8.7.0から対応します。

{{< dbms_since "v9.0.0" >}} 可変長ARRAYと拡張された宣言上限に対応します。

8.7系では1〜1,024要素の固定長に対応します。9.0系では最大65,536要素を宣言でき、各値は0要素から宣言した要素数まで格納できます。

DBMS 9.0の数値ARRAYは、宣言上限以内で行ごとに長さが異なる1次元配列を保存します。
センサー座標や軸別測定など、複数の数値を1行にまとめ、要素ごとに参照する用途に使います。
一部の位置だけを入力する方法は[Sparse ARRAYと選択列Append](../../../../development-tools-integration/data-input-load-export/array-append/)を参照してください。

## 対応する型と宣言範囲

TYPE[N]のNは宣言上限cardinalityです。各行に0〜N要素を保存でき、実際の長さにはNULL要素も数えます。
配列全体のNULLと、個別要素のNULLは異なります。

| 要素型 | DDL例 | 説明 |
|---|---|---|
| INT16 | INT16[4] | 符号付き16ビット整数 |
| UINT16 | UINT16[4] | 符号なし16ビット整数 |
| INT32 | INT32[4] | 符号付き32ビット整数 |
| UINT32 | UINT32[4] | 符号なし32ビット整数 |
| INT64 | INT64[4] | 符号付き64ビット整数 |
| UINT64 | UINT64[4] | 符号なし64ビット整数 |
| FLOAT | FLOAT[4] | 単精度浮動小数点 |
| DOUBLE | DOUBLE[4] | 倍精度浮動小数点 |
| DECIMAL(p,s) | DECIMAL(12,4)[4] | 固定小数点 |

cardinalityは1〜65536、DECIMALのprecisionは1〜65、scaleは0〜30かつprecision以下です。
StandardのLOG、TAG DATA、TAG METADATA、VOLATILE、LOOKUP、TRANSACTIONの通常列に、この長さ規則を適用します。
列の追加・削除は以下のテーブル別条件に従います。

| 別名 | 正規の要素型 |
|---|---|
| SHORT | INT16 |
| USHORT | UINT16 |
| INT、INTEGER | INT32 |
| UINTEGER | UINT32 |
| LONG | INT64 |
| ULONG | UINT64 |
| NUMERIC、DEC、FIXED、NUMBER | DECIMAL |

## テーブルの作成と列の追加

4つのチャネル、3つの累積値、2つの固定小数点値を保存する例です。

```sql
CREATE LOG TABLE SENSOR_ARRAY
(
    ID       INTEGER,
    CHANNELS DOUBLE[4],
    COUNTERS UINT64[3],
    AMOUNTS  DECIMAL(12,4)[2]
);
```

ADD COLUMN対応テーブルには同じ宣言で列を追加し、DROP COLUMNで削除できます。

```sql
ALTER TABLE SENSOR_ARRAY
    ADD COLUMN (STATUS_VALUES INT32[3]);

ALTER TABLE SENSOR_ARRAY
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_ARRAY
    DROP COLUMN (STATUS_VALUES);

ALTER TABLE SENSOR_ARRAY
    DROP COLUMN (LIMITS);
```

DECIMAL(12)[2]はDECIMAL(12,0)[2]です。TAG METADATAにはMETADATA ADD/DROP COLUMNを使います。

```sql
ALTER TABLE SENSOR_TAG METADATA
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_TAG METADATA
    DROP COLUMN (LIMITS);
```

ARRAYはLOG、TAG DATAの通常DATA列、TAG METADATAの通常メタデータ列、VOLATILE、LOOKUP、
Standard EditionのTRANSACTIONに使えます。
ARRAYによって既存のDML範囲は変わりません。
LOGのUPDATEは使えず、TAGのUPDATEも既存のDATA/METADATA経路に従います。

<a id="add-columnのサポート範囲"></a>

### ADD COLUMNの対応範囲

| Edition | テーブル・列領域 | ARRAY ADD/DROP |
|---|---|---|
| Standard | LOG | 可 |
| Standard | VOLATILE | 可 |
| Standard | LOOKUP | 可 |
| Standard | TRANSACTION | 可 |
| Standard | TAG METADATA | 可 |
| Standard | TAG DATAの通常列 | 不可 |
| Cluster | LOG | 可 |
| Cluster | その他・TAG METADATA | 不可 |

TAG DATAの通常ARRAY列はCREATE TABLEで宣言できますが、ALTERで追加できません。

<a id="default-and-existing-rows"></a>
<a id="default와-기존-row"></a>

### DEFAULTと既存行

DEFAULTがなければ、既存行の新ARRAY列は全体NULLです。
LOG、LOOKUP、TRANSACTION、TAG METADATAとCluster LOGは、明示ARRAY DEFAULTを既存行へ適用します。
VOLATILEは通常列と同様、既存行をDEFAULTで書き直さず、全体NULLのままです。
DEFAULTの長さも宣言上限以内でなければなりません。

ALTER後にTAG DATAのINSERT/Appendで新規タグを自動登録した場合、
新メタデータ行へADD COLUMNのDEFAULTは適用せず、追加ARRAY列は全体NULLです。
このDEFAULTはALTER前のメタデータ行に適用します。

PRIMARY KEY、UNIQUE、通常のインデックスキー、AUTO_INCREMENT、SEQUENCE、
TAGのNAME、BASETIME、BASE DISTANCE、SUMMARIZEDにはARRAYを使えません。
TAG METADATA ARRAYに自動・明示インデックスは作れません。以下の宣言も未対応です。

```sql
INT32[]
INT32[0]
INT32[1025]
VARCHAR[4]
INT32[2][3]
DECIMAL[4](12,4)
```

<a id="array値の取り込み"></a>

## ARRAY値の入力

ARRAY[...]と短縮形[...]を使えます。

```sql
INSERT INTO SENSOR_ARRAY VALUES
    (1,
     ARRAY[1.5, NULL, 3.5, 4.5],
     [1, NULL, 3],
     [12.3400, NULL]);

INSERT INTO SENSOR_ARRAY VALUES
    (2,
     [10.0, 20.0, 30.0, 40.0],
     [4, 5, 6],
     [1.2500, 2.5000]);

INSERT INTO SENSOR_ARRAY VALUES (3, NULL, NULL, NULL);
```

長さは宣言上限以内で、実際の長さを保ちます。型が確定した列の[]やARRAY[]は長さ0として保存します。
各要素に数値変換、符号、範囲、DECIMALのprecision/scaleを適用します。
1要素でも変換できなければ文全体を失敗させ、部分配列は保存しません。

### 長さとNULLを確認する

[作成・入力・後片付けの全SQL](/assets/dbms-9.0/array-read/array.sql)を専用DBで実行します。

```sql
CREATE LOG TABLE M89_ARRAY_LAB(ID INTEGER, A DOUBLE[65536]);
INSERT INTO M89_ARRAY_LAB VALUES(1,[10.0,NULL,30.0]);
INSERT INTO M89_ARRAY_LAB VALUES(2,[]);
INSERT INTO M89_ARRAY_LAB VALUES(3,NULL);
INSERT INTO M89_ARRAY_LAB VALUES(4,[NULL]);
EXEC TABLE_FLUSH(M89_ARRAY_LAB);
SELECT ID,ARRAY_LENGTH(A) AS N,ARRAY_VALID_MASK(A) AS MASK FROM M89_ARRAY_LAB ORDER BY ID;
SELECT ARRAY_LENGTH(CAST([1,2] AS DOUBLE[4])) AS CAST_LENGTH;
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536],65535 => -3),65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ARRAY_LENGTH_65K;
SELECT ARRAY_LENGTH(ARRAY_SLICE(A,0,2,2)) AS SLICE_LENGTH,
       ARRAY_AT(ARRAY_SLICE(A,0,2,2),1) AS SECOND_VALUE
FROM M89_ARRAY_LAB WHERE ID=1;
DROP TABLE M89_ARRAY_LAB;
```

| ID | 保存値 | N | MASK |
|---|---|---|---|
| 1 | [10.0,NULL,30.0] | 3 | 05 |
| 2 | [] | 0 | 0バイトBINARY |
| 3 | NULL | NULL | NULL |
| 4 | [NULL] | 1 | 00 |

CAST後の長さは2です。疎配列は位置65535に−3を持ち、長さは65,536です。
stride=2のsliceは長さ2、2番目の値は30です。

### 数値の範囲

内部のNULL予約値は実要素に保存できません。

| 型 | 保存範囲 |
|---|---|
| INT16 | -32767..32767 |
| UINT16 | 0..65534 |
| INT32 | -2147483647..2147483647 |
| UINT32 | 0..4294967294 |
| INT64 | -9223372036854775807..9223372036854775807 |
| UINT64 | 0..18446744073709551614 |

FLOAT/DOUBLEの予約された最大有限NULL値も保存できません。
それより大きな入力のInfinity処理は対応スカラー型と同じです。

<a id="対象列がない場合のarray型推論"></a>

### 対象がない場合の型推論

SELECT [1,2,3]のような文脈では全要素から共通型を推論します。

- 非NULL要素が同型なら維持します。
- 符号付き・符号なし整数は全値を表せる最小の整数型に昇格します。
- 符号付き整数とUINT64の混合はDECIMAL(20,0)です。
- DECIMAL同士は必要な整数桁とscaleを組み合わせます。
- FLOATのみならFLOAT、他の数値との混合ならDOUBLEです。
- 空配列、全要素NULL、非数値、入れ子配列は型推論エラーです。

対象列のあるINSERT、UPDATE、準備済みパラメーターでは、対象の要素型、cardinality、DECIMALメタデータで検証します。

<a id="配列全体のnullと要素のnull"></a>

### 配列全体のNULLと要素NULL

全体NULLとNULL要素を持つ配列は異なります。

```sql
-- ARRAY 자체가 NULL입니다.
INSERT INTO SENSOR_ARRAY (ID, CHANNELS) VALUES (10, NULL);

-- ARRAY는 존재하며 네 요소가 모두 NULL입니다.
INSERT INTO SENSOR_ARRAY (ID, CHANNELS)
VALUES (11, [NULL, NULL, NULL, NULL]);
```

NOT NULLが制約するのは全体NULLです。全要素NULLの配列はNOT NULL列にも入力できます。

## 要素の参照

位置は0基点です。実際の長さが4なら有効位置は0..3です。

```sql
SELECT CHANNELS,
       CHANNELS[0] AS FIRST_CHANNEL,
       CHANNELS[3] AS LAST_CHANNEL,
       CHANNELS[4] AS OUT_OF_RANGE
  FROM SENSOR_ARRAY;
```

位置が負数または実長以上、位置式がNULL、配列全体がNULL、該当要素がNULLの場合は、SQL NULLを返します。

{{< callout type="warning" >}}
位置の[添字]は引用しない単純列名にだけ付けられます。
A[0]は使えますが、T.A[0]と"A"[0]は未対応です。
{{< /callout >}}

## ARRAY_LENGTH

配列全体がNULLでなければ、実際の要素数をLONGで返します。

```sql
SELECT ID, ARRAY_LENGTH(CHANNELS)
  FROM SENSOR_ARRAY;
```

空配列は0、全要素NULLの配列も実長、全体NULLはNULLです。
型情報のないARRAY_LENGTH(NULL)は型を決められずエラーになります。

## 要素、区間、有効マスク {#array-functions}

{{< dbms_since "v9.0.0" >}}

| 関数 | 結果と境界 |
|---|---|
| ARRAY_AT(a,i) | 0基点。負数・実長以上はエラー。a[i]の範囲外NULLとは異なります。 |
| ARRAY_SLICE(a,start,count[,stride]) | 同じ要素型でcount個。start/countは0以上、strideは1以上で既定1。 |
| ARRAY_VALID_MASK(a) | 下位ビットから要素に対応するBINARY。有効要素は1、NULLと末尾余剰ビットは0。 |

SLICEの最終位置が実長以上ならエラーです。count=0ではstartが実長と等しくても空配列になります。
NULL配列はNULLですが、長さと無関係な引数エラーは検査します。
空配列のmaskは0バイト、NULL配列のmaskはSQL NULLです。

```sql
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536], 65535 => -3), 65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ELEMENT_COUNT;
```

LAST_VALUE=−3、ELEMENT_COUNT=65536になります。

## ARRAY全体のCAST

CAST(array_expression AS TYPE[N])で要素型をまとめて変換できます。

```sql
SELECT CAST(CHANNELS AS INT32[4])
  FROM SENSOR_ARRAY;

SELECT CAST(AMOUNTS AS DECIMAL(10,2)[2])
  FROM SENSOR_ARRAY;
```

入力は数値ARRAYまたはSQL NULL、対象はこの文書の数値要素型と別名です。
実長が対象上限以内なら長さを保持し、超えるとエラーです。
全体NULLと要素NULLを維持し、非NULL要素には対応スカラーCASTの規則を適用します。
DECIMAL[N]はDECIMAL(10,0)[N]、DECIMAL(p)[N]はDECIMAL(p,0)[N]です。
1要素でも規則違反ならCASTと文全体を失敗させます。

準備済み文ではCAST対象が、パラメーターと結果の要素型、上限、DECIMAL precision/scaleを決めます。
同じ文へARRAY、全体NULL、一部位置だけの疎ARRAYを再バインドできます。

```sql
SELECT CAST(? AS INT32[3]);
SELECT CAST(? AS DECIMAL(12,4)[3]);
```

CASE/UNION ALLのARRAY結果は、要素型、cardinality、DECIMAL precision/scaleを合わせます。
異なる場合は明示的に同型へCASTしてください。
スカラーとARRAY間の変換、異なる上限間のpadding/truncation、文字列・日付・IP・BINARY・JSON ARRAY対象は未対応です。
[CASTリファレンス](../../functions/functions-full/#cast)も参照してください。

## 比較と式

配列全体に=、<>、IS NULL、IS NOT NULLを使えます。
同じ位置のNULL要素は全体の等価比較で一致します。全体NULLは通常のSQL NULL規則です。

```sql
SELECT ID
  FROM SENSOR_ARRAY
 WHERE CHANNELS = [1.5, NULL, 3.5, 4.5]
    OR CHANNELS[1] IS NULL;
```

要素式は通常の数値式・条件式で使えます。
配列全体のDISTINCT、GROUP BY、ORDER BY、集計のDISTINCT引数は未対応です。

## VIEW、INSERT SELECT、CASE、upsert

VIEWとINSERT SELECTは要素型、上限、DECIMAL精度を保持します。
別の数値ARRAY型への入力は要素ごとに変換し、1要素でも変換不能なら文全体を失敗させます。
INSERT/UPDATEのCASE結果にも対象ARRAYの規則を適用します。

```sql
UPDATE SENSOR_LOOKUP
   SET AMOUNTS = CASE WHEN ID = 1
                     THEN [12345678.1234, NULL]
                     ELSE AMOUNTS
                 END
 WHERE ID = 1;
```

LOOKUP/VOLATILEのduplicate-key upsertでも、直接ARRAY、定数CASE、準備済み全体bindに同じ規則を適用します。
upsertの右辺から既存列を参照できるかは、テーブルの既存規則に従います。

## メタデータと表示形式

DESCとSQL exportはcanonical宣言を表示します。

```sql
DESC SENSOR_ARRAY;
```

カタログはtype code、cardinality、precision、scaleを個別に保持します。
SQLCLI/ODBCのSQLColumns()はDATA_TYPE=SQL_MACHBASE_ARRAY、
TYPE_NAMEにINT32[3]などの宣言、COLUMN_SIZEに上限、DECIMAL_DIGITSに要素scaleを返します。
machsql、汎用ODBC text、Go database/sqlなどの文字列結果は[value,null,value]形式です。
小文字nullは要素NULL、列のSQL NULLは全体NULLです。

<a id="sdkでのarrayの読み書き"></a>

## SDKでの読込と書込

次の例は共通データを使います。

```sql
CREATE LOG TABLE SDK_ARRAY_SAMPLE
(
    ID INTEGER,
    A_I32 INT32[3],
    A_U64 UINT64[3],
    A_DEC DECIMAL(12,4)[3]
);

INSERT INTO SDK_ARRAY_SAMPLE VALUES
    (1,
     [1,NULL,-3],
     [1,NULL,18446744073709551614],
     [1.2500,NULL,-3.7500]);
INSERT INTO SDK_ARRAY_SAMPLE (ID) VALUES (2);
```

全体NULLはSDKのNULL、要素NULLはコレクション内部のNULLで表します。
UINT64/DECIMALには精度を保つ型を使ってください。

### C SQLCLI

typed fetchにはSQL_C_MACHBASE_ARRAYとSQL_MACHBASE_ARRAY_DESCを使います。

```c
SQLINTEGER values[3] = {0};
SQLLEN elements[3] = {0};
SQLLEN outer = 0;
SQL_MACHBASE_ARRAY_DESC array = {0};

array.struct_size = sizeof(array);
array.element_c_type = SQL_C_SLONG;
array.capacity = 3;
array.values = values;
array.element_indicators = elements;

SQLExecDirect(stmt,
    (SQLCHAR*)"SELECT A_I32 FROM SDK_ARRAY_SAMPLE WHERE ID=1", SQL_NTS);
SQLBindCol(stmt, 1, SQL_C_MACHBASE_ARRAY, &array, sizeof(array), &outer);
SQLFetch(stmt);
/* outer != SQL_NULL_DATA, array.count == 3,
 * values[0] == 1, elements[1] == SQL_NULL_DATA, values[2] == -3 */
```

全体NULLはouter == SQL_NULL_DATA、array.count == 0です。
要素NULLにはelement_indicatorsを用意します。
DECIMALを文字列で読む場合はelement_c_type=SQL_C_CHARとvalue_strideを指定します。
準備済みINSERTではcapacityがバッファー容量、countが実長、ColumnSizeが宣言上限です。

```c
array.count = 3;
SQLPrepare(stmt,
    (SQLCHAR*)"INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", SQL_NTS);
SQLBindParameter(stmt, 1, SQL_PARAM_INPUT,
    SQL_C_MACHBASE_ARRAY, SQL_MACHBASE_ARRAY, 3, 0,
    &array, sizeof(array), &outer);
SQLExecute(stmt);
```

全体NULLはouter = SQL_NULL_DATAです。
ARRAYのparameter-set executeは未対応でHYC00です。
従来SQLAppendBatchもARRAY type codeがなく未対応ですが、同じSQLSTATEを保証するものではありません。

### C++

SQLCLI descriptor ABIを使います。bindからfetch終了までvectorのアドレスが変わらないようにサイズを固定します。

```cpp
std::vector<SQLINTEGER> values(3);
std::vector<SQLLEN> indicators(3);
SQLLEN outer = 0;
SQL_MACHBASE_ARRAY_DESC array{};
array.struct_size = sizeof(array);
array.element_c_type = SQL_C_SLONG;
array.capacity = values.size();
array.values = values.data();
array.element_indicators = indicators.data();

SQLBindCol(stmt, 1, SQL_C_MACHBASE_ARRAY,
           &array, sizeof(array), &outer);
```

モデルでは `std::optional<std::vector<std::optional<T>>>` の外側optionalで全体NULL、内側で要素NULLを表せます。

### Machbase ODBCと汎用ODBC

専用ヘッダーを使うODBC CはSQLCLIと同じdescriptorです。
専用型を理解しないツールはcanonical textまたは要素ごとのprojectionを使います。

```sql
SELECT ID, A_I32, A_I32[1], A_I32[2], A_I32[3]
  FROM SDK_ARRAY_SAMPLE
 ORDER BY ID;
```

### JDBC

java.sql.Arrayを返し、UINT64はBigInteger、DECIMALはBigDecimalで保ちます。

```java
try (Connection con = DriverManager.getConnection(
         "jdbc:machbase://127.0.0.1:5656/machbasedb", "SYS", "MANAGER");
     Statement st = con.createStatement();
     ResultSet rs = st.executeQuery(
         "SELECT A_I32 FROM SDK_ARRAY_SAMPLE ORDER BY ID")) {
    rs.next();
    java.sql.Array sqlArray = rs.getArray(1);
    Object[] values = (Object[])sqlArray.getArray();
    // [Integer(1), null, Integer(-3)]
    rs.next();
    assert rs.getArray(1) == null && rs.wasNull();
}
```

JDBC型はTypes.ARRAY、precisionは上限、DECIMAL scaleは要素scaleです。
Connection.createArrayOf()で作成した配列をPreparedStatement.setArray()へ渡せます。

### Python

listを返し、要素NULLは内部None、全体NULLは列自体のNoneです。
UINT64は任意精度int、DECIMALはDecimalです。

```python
from decimal import Decimal
from machbaseAPI import connect

conn = connect(host="127.0.0.1", port=5656,
               user="SYS", password="MANAGER")
try:
    rows = conn.cursor(dictionary=True).execute(
        "SELECT A_I32,A_U64,A_DEC FROM SDK_ARRAY_SAMPLE ORDER BY ID"
    ).fetchall()
    assert rows[0]["A_I32"] == [1, None, -3]
    assert rows[0]["A_U64"][2] == 18446744073709551614
    assert rows[0]["A_DEC"][0] == Decimal("1.2500")
    assert rows[1]["A_I32"] is None
finally:
    conn.close()
```

準備済みexecute()/executemany()はlist/tupleをARRAYへエンコードします。
cursor.column_metadataでtype code、上限、DECIMAL要素メタデータを確認できます。

### Node.js

JavaScript Arrayを返し、INT64/UINT64はbigint、DECIMALは精度保持の文字列です。

```javascript
const { createConnection } = require('@machbase/ts-client');
const conn = createConnection({
  host: '127.0.0.1', port: 5656, user: 'SYS', password: 'MANAGER',
});
await conn.connect();
try {
  const [rows] = await conn.query(
    'SELECT A_I32,A_U64,A_DEC FROM SDK_ARRAY_SAMPLE ORDER BY ID',
  );
  console.log(rows[0].A_I32); // [1, null, -3]
  console.log(rows[0].A_U64); // [1n, null, 18446744073709551614n]
  console.log(rows[1].A_I32); // null: whole NULL
} finally {
  await conn.end();
}
```

JSON.stringify()前にbigintを文字列にし、DECIMALをNumberへ強制しないでください。
準備済み文のgetColumns()で上限と要素精度を確認できます。

### .NET full/legacy provider

MachConnector40 full/legacyはobject[]を返します。要素NULLは配列内のnull、全体NULLはIsDBNull()で判別します。

```csharp
using Mach.Data.MachClient;
using var conn = new MachConnection(
    "SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD=MANAGER");
conn.Open();
using var cmd = new MachCommand(
    "SELECT A_I32 FROM SDK_ARRAY_SAMPLE ORDER BY ID", conn);
using var reader = cmd.ExecuteReader();
reader.Read();
var values = (object[])reader.GetValue(0);
Console.WriteLine((int)values[0]);
Console.WriteLine(values[1] is null);
reader.Read();
Console.WriteLine(reader.IsDBNull(0));
```

要素はshort、ushort、int、uint、long、ulong、float、double、decimalです。
CLR decimal範囲外はinvariant文字列で返します。
GetSchemaTable()はprovider type、上限、要素scale、object[] field typeを提供します。

### Go neo-client

ここではNeoサーバーではなく、neo-clientがDBMSへ直接接続する経路を説明します。
0基点ARRAY APIは[neo-client PR #17](https://github.com/machbase/neo-client/pull/17)以降のv2モジュールソースにあります。
公開v2版が指定されるまでは、そのcheckoutをgo.workやreplaceで明示的に参照する必要があります。
公開v1に機能があるとは仮定しないでください。

```go
import (
    "context"
    "database/sql"
    "fmt"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

db, err := sql.Open(client.DefaultDriverName, dsn)
if err != nil { return err }
defer db.Close()

dense, err := api.NewArray(api.SqlTypeInt32,
    int32(10), nil, int32(30))
if err != nil { return err }
if _, err = db.ExecContext(context.Background(),
    "INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", dense); err != nil {
    return err
}

rows, err := db.QueryContext(context.Background(),
    "SELECT A_I32 FROM SDK_ARRAY_SAMPLE WHERE ID=3")
if err != nil { return err }
defer rows.Close()
for rows.Next() {
    var raw sql.NullString
    if err := rows.Scan(&raw); err != nil { return err }
    fmt.Println(raw.String) // [10,null,30]
}
return rows.Err()
```

database/sqlの結果はcanonical文字列です。
sql.NullStringで全体NULLを判別し、有効ならarray.Scan(raw.String)、NULLならarray.Scan(nil)を使います。
狭い整数とFLOATも保つ場合は要素メタデータからreceiverを作り、DECIMAL精度はNewSparseArrayWithMeta()に指定します。
ColumnTypes().DatabaseTypeName()はARRAY型名、DecimalSize()は要素precision/scaleを返します。
Length()は上限ではなくエンコード済みpayloadバイト長です。
標準database/sqlメタデータだけで上限は直接取得できません。

<a id="コマンドラインツールとデータ移動"></a>

## コマンドラインとデータ移動

### machsql

canonical文字列を出力します。

```sql
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

SQLファイルへ保存して実行できます。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -p MANAGER -f array_query.sql
```

### machloader

text入出力は[value,null,value]形式です。区切りや引用が内部にあるため、CSVではARRAYフィールドをenclosureで囲みます。

```csv
1,"[1.5,null,3.5,4.5]"
```

全体NULLと全要素NULLが入れ替わらないかround tripで確認してください。
CSV自動作成ではARRAYを推論しないため、テーブルを先に明示作成します。

<a id="バックアップ復元マウント"></a>

### backup、restore、mount

要素型、上限、DECIMAL精度、NULL情報を保持し、mountも同じ値とメタデータです。
サーバーと物理データのMETA major/minorは一致する必要があります。

## バージョンとエラー処理

ARRAYは8.7.0で導入されました。
SQL要素位置と専用SDK positionは0基点で、以前の1基点呼出しは1を引いて移行します。
可変長と大きな配列にはNative 4.0.5 以上に対応した 9.0サーバー/SDKが必要です。
未対応のサーバーやSDKへ他型で代用せず、エラーを返します。
上限・位置・要素変換のエラーは文全体を失敗させます。全体NULLと全要素NULLは区別してください。
この節はDBMSのSQL/SDKを対象とし、Neo、HTTP、TQL、ILPは対象外です。

## 大きな配列の転送サイズ

65,536要素のdense値は、6バイト長ヘッダー、8,192バイトNULLビットマップと要素からなります。
INT32/FLOATは270,342、INT64/DOUBLEは532,486バイトです。
DECIMALの要素サイズは宣言精度によります。これは個々のARRAY payloadのサイズです。
[宣言・入力・結果のSQL](/assets/dbms-9.0/array-read/array.sql)と
[DFQ JOIN実習](../../../../dfq/analysis-load/#read-storage-join)も参照してください。

## Native 4.0.5 と APPEND

{{< dbms_since "v9.0.0" >}}

9.0 のサーバーと SDK は可変長と大きな ARRAY のメタデータを扱います。SQLCLI APPEND の mBoolean は 0 または 1、mDateOnly は 2000-01-01
からの日数、mTimeNanos は午前0時からのナノ秒です。

[SDK の対応範囲](../../../../development-tools-integration/sdk-support-scope/)

## 数値配列の保存と復元 {#copy-array}

{{< dbms_since "v9.0.0" >}}

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

整数と浮動小数点数の配列に対応します。DECIMAL 配列は対象外です。 [数値配列の保存と復元](../../../../dfe/types/#numeric-arrays) ·
[COPY / READ](../../../../dfe/formats/#array-formats)

## フィールドのバイトを BINARY で読む {#binary-fields}

{{< dbms_since "v9.0.0" >}}

`project.image=data` でフィールドを選択し、`type.image=BINARY` または `type.image=VARBINARY` でバイトを取得します。要素の計算には数値
ARRAY を使います。 [フィールドのバイトを BINARY で読む](../../../../dfq/read-options/#binary-fields)
