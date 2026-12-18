---
type: dbms-v2
title: CAST
weight: 220
toc: true
hiddenNav: true
funcgroup: 変換
description: 文字列で受け取った装置番号を整数に変換し、数値として比較します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT CAST('007' AS INTEGER);
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `7`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}} Machbase 8.7.0 から利用できます

`CAST` は値、列、式を指定したデータ型に明示的に変換します。`SELECT`、条件式、`CASE`、`UNION ALL`、VIEW 定義やプリペアドステートメントで使えます。

### CAST の構文 {#cast-syntax}

```sql
CAST(expression AS data_type)
CAST(expression AS data_type(length))
CAST(expression AS DECIMAL(precision[, scale]))
CAST(array_expression AS numeric_type[cardinality])
CAST(array_expression AS DECIMAL(precision[, scale])[cardinality])
```

- `expression` は変換する値、列、または SQL 式です。
- `array_expression` は数値 `ARRAY` または SQL `NULL` です。
- `data_type` は次の表の変換先の型または別名です。
- 型名の大文字と小文字は区別しません。
- `length`、`precision`、`scale` は、変換先の型が対応しているときだけ指定できます。
- ARRAY の実際の長さは変換先の宣言上限以内である必要があり、変換後もその長さを保ちます。

### 対応する型と別名 {#supported-types-and-aliases}

| 分類 | 変換先 | 指定できる名前 |
|------|-----------|---------------------|
| 符号付き整数 | 16 ビット | `INT16`, `SHORT` |
|  | 32 ビット | `INT32`, `INT`, `INTEGER` |
|  | 64 ビット | `INT64`, `LONG` |
| 符号なし整数 | 16 ビット | `UINT16`, `USHORT` |
|  | 32 ビット | `UINT32`, `UINTEGER` |
|  | 64 ビット | `UINT64`, `ULONG` |
| 浮動小数点 | 単精度・倍精度 | `FLOAT`, `DOUBLE` |
| 固定小数点 | DECIMAL | `DECIMAL`, `NUMERIC`, `DEC`, `FIXED`, `NUMBER` |
| 文字列 | 可変長と別名 | `CHAR`（VARCHAR の別名）、`VARCHAR` |
| 文字 LOB | テキスト | `TEXT`, `CLOB` |
| 日付と時刻 | ナノ秒精度 | `DATETIME` |
| ネットワークアドレス | IP | `IPV4`, `IPV6` |
| バイナリ | バイナリとバイナリ LOB | `BINARY`, `BLOB` |
| 文書 | JSON | `JSON` |

同じ行の名前は同じ型として動作します。`INTEGER`、`INT`、`INT32` はすべて符号付き 32 ビット整数です。結果列のメタデータには標準の型名が表示される場合があります。

### 長さと精度 {#length-and-precision}

#### CHAR, VARCHAR, BINARY {#char-varchar-binary}

| 型 | 長さ省略時 | 許容長 | 長さを超えた場合 |
|------|-------------------:|-----------|----------------|
| `CHAR(n)` | 1 バイト | 1～32,767 バイト | 上限内で完全な UTF-8 文字の境界まで保持 |
| `VARCHAR(n)` | 32,767 バイト | 1～32,767 バイト | 上限内で完全な UTF-8 文字の境界まで保持 |
| `BINARY(n)` | 1 バイト | 1～67,108,864 バイト | 先頭から `n` バイトを保持 |

長さの単位はバイトです。有効な UTF-8 文字列では、指定されたバイト数に収まる完全な文字だけを残します。1 文字も入らない場合の結果は長さ 0 で、NULL とは区別されます。入力文字列自体が不正な UTF-8 なら従来どおりバイト単位で切り詰めます。この動作を不正な文字列の検証や復元に利用しないでください。BLOB と BINARY の入力には後述の厳密な UTF-8 検査を適用します。

`CHAR` は VARCHAR の別名で、余った領域を空白で埋めません。結果メタデータの型名も VARCHAR です。定数畳み込みで結果が決まれば、宣言長が実際の定数結果の長さに縮まる場合があります。

```sql
SELECT CAST('가나다' AS VARCHAR(4));
-- 가 はUTF-8で3バイト
SELECT LENGTH(CAST('😀A' AS VARCHAR(3)));
-- 0 は1文字も入らないため長さ0になった結果
SELECT CAST('😀A' AS VARCHAR(4));
-- 😀 はUTF-8で4バイト
```

```sql
SELECT '[' || CAST('abc' AS CHAR) || ']' AS char_default;
-- [a]

SELECT '[' || CAST('abc' AS CHAR(5)) || ']' AS char_value;
-- [abc]（空白の埋め込みなし）

SELECT CAST('abcdef' AS VARCHAR(3)) AS varchar_value;
-- abc

SELECT CAST('414243' AS BINARY(2)) AS binary_value;
-- 4142
```

`TEXT`、`CLOB`、`BLOB`、`JSON` には `length` を指定できません。これらの CAST 結果は最大 32,767 バイト です。許容長を超えて結果の意味が失われる場合、自動で切り詰めずエラーを返します。

#### DECIMAL {#decimal}

| 構文 | 解釈 |
|------|------|
| `DECIMAL` | `DECIMAL(10,0)` |
| `DECIMAL(p)` | `DECIMAL(p,0)` |
| `DECIMAL(p,s)` | precision `p`, scale `s` |

- 精度 `p` の範囲は `1～65` です。
- 小数点以下の桁数 `s` は `0～30` で、精度を超えることはできません。
- 入力の小数桁が scale を超える場合、ちょうど半分では 0 から遠ざかる方向に丸めます。
- DECIMAL 系以外には precision や scale を指定できません。

```sql
SELECT CAST('12.34' AS DECIMAL(5,2));
-- 12.34

SELECT CAST(123.456 AS NUMERIC(6,2));
-- 123.46
```

### NULL と空文字列 {#null-and-empty-strings}

- 入力が `NULL` なら変換先型の NULL を返します。
- 長さ 0 の文字列リテラル `''` は SQL `NULL` として扱います。
- `''''` は一重引用符 1 文字を表す文字列です。空文字列ではありません。
- 実際の長さ 0 の入力・結果は SQL NULL と区別します。UTF-8 文字境界で切った結果が空でも
  NULL にはしません。bind と保存の条件は
  [SQLCLI/ODBC](/ja/dbms-v2/connect/cli-odbc/#bind-empty-values-and-null-separately)を参照してください。

```sql
SELECT CAST(NULL AS INTEGER) AS null_integer;
SELECT CAST('' AS VARCHAR(10)) AS empty_value;
SELECT CAST('''' AS VARCHAR(10)) AS quote_value;
```

### 数値変換 {#numeric-conversion}

数値型同士、または数値として解釈できる文字列から数値型へ変換できます。

```sql
SELECT CAST('123' AS INTEGER);
SELECT CAST('1.25' AS DOUBLE);
SELECT CAST(12.9 AS SHORT);       -- 12
SELECT CAST(-12.9 AS INTEGER);    -- -12
SELECT CAST('9223372036854775806e0' AS LONG);
```

- 浮動小数点から整数へは小数部を 0 方向に切り捨てます。
- 指数表記の整数文字列は整数精度を保って解釈します。
- 変換先の範囲を超える値はエラーです。
- 符号なし整数への変換で負の結果は許可しません。小数部の切り捨て後が 0 なら 0 に変換できます。
- `NaN`、正・負の無限大は整数へ変換できません。

各型の NULL 予約値を除いた CAST の整数結果範囲は次のとおりです。

| 変換先の型 | CAST の結果の範囲 |
|-----------|----------------|
| `INT16`, `SHORT` | -32,767～32,767 |
| `UINT16`, `USHORT` | 0～65,534 |
| `INT32`, `INT`, `INTEGER` | -2,147,483,647～2,147,483,647 |
| `UINT32`, `UINTEGER` | 0～4,294,967,294 |
| `INT64`, `LONG` | -9,223,372,036,854,775,807～9,223,372,036,854,775,807 |
| `UINT64`, `ULONG` | 0～18,446,744,073,709,551,614 |

### 数値 ARRAY の全要素変換 {#converting-an-entire-numeric-array}

数値 `ARRAY` の実際の長さが変換先の宣言上限以内なら、長さを保ったまま要素型を変換します。変換先には `INT16`、`UINT16`、`INT32`、`UINT32`、`INT64`、`UINT64`、`FLOAT`、`DOUBLE`、`DECIMAL` と、対応する型の表にある数値型の別名を使えます。

```sql
SELECT CAST([1.9, NULL, -3.9] AS INT32[3]);
SELECT CAST([1.235, NULL, -2.345] AS DECIMAL(6,2)[3]);
```

- 配列全体が NULL なら変換後も配列全体が NULL です。
- NULL 要素は変換後も同じ位置の NULL 要素として維持されます。
- NULL でない各要素に、対応する数値スカラーの CAST と同じ切り捨て・丸め・値域の規則を適用します。
- 1 要素でも変換できない場合は CAST を含む文全体が失敗します。変換できた一部の要素や行だけを結果として残すことはありません。
- `DECIMAL[N]` は `DECIMAL(10,0)[N]`、`DECIMAL(p)[N]` は `DECIMAL(p,0)[N]` として扱います。

プリペアドステートメントでも、CAST の変換先によりパラメーターの要素型、要素数の上限、DECIMAL の精度と小数部の桁数が決まります。同じ文に密な ARRAY、スパース ARRAY、配列全体の NULL を再バインドできます。

```sql
SELECT CAST(? AS INT32[3]);
SELECT CAST(? AS DECIMAL(12,4)[3]);
```

スカラーを ARRAY に展開したり、ARRAY をスカラーに縮小したりすることはできません。異なる宣言上限への変換でパディングや切り詰めはせず、実際の長さを保持します。文字列、日付、IP、BINARY、JSON の ARRAY は変換先に指定できません。

### 文字列と LOB の変換 {#string-and-lob-conversion}

数値、日時、IP、バイナリ、JSON を文字型に変換できます。

- 整数と DECIMAL は 10 進表現を返します。
- `FLOAT` は最大 9 桁、`DOUBLE` は最大 17 桁の有効数字で表します。
- `DATETIME` はセッションの日付形式とタイムゾーンに従います。
- `IPV4` と `IPV6` は正規化した文字列表現です。
- `BINARY` と `BLOB` を文字型に CAST すると元のバイト列を UTF-8 として解釈します。無効な UTF-8 と U+0000 はエラーになり、16 進文字列には変換されません。UTF-8 以外の原文は[BLOB_TO_TEXT](/ja/dbms-v2/sql/functions/blob-to-text/)で文字セットを指定します。
- JSON は元の JSON 表現を保持します。

```sql
SELECT CAST(123456 AS VARCHAR(8));
-- 123456

SELECT CAST(CAST('2001:db8::1' AS IPV6) AS VARCHAR(64));

SELECT CAST(CAST('414243' AS BLOB) AS VARCHAR(8));
-- ABC

SELECT TO_HEX(CAST('414243' AS BLOB));
-- 小さなバイナリ値を16進表記で確認する場合の結果は414243
```

文字列を `BINARY` または `BLOB` に変換するには、偶数桁の 16 進数を使います。接頭辞 `0x` または `0X` を付けることもできます。

```sql
SELECT CAST('414243' AS BINARY(3));
SELECT CAST('0x00ff10' AS BLOB);
SELECT CAST(X'414243' AS VARCHAR(6));
```

`BINARY(n)` は先頭から `n` バイトを保持します。16 進数以外の文字や奇数桁の 16 進数はエラーになります。通常の文章をエンコードする場合は[TEXT_TO_BLOB](/ja/dbms-v2/sql/functions/text-to-blob/)を使います。

```sql
SELECT CAST(CAST('4142' AS BLOB) AS VARCHAR(8));
-- 16進入力41 42をUTF-8でデコードした結果はAB
SELECT CAST(TEXT_TO_BLOB('4142','UTF-8') AS VARCHAR(8));
-- 文字4、1、4、2をバイト列に変換してからデコードした結果は4142
```

BLOB/BINARY から VARCHAR へは入力全体の UTF-8 と NUL を検査してから文字境界で切ります。出力長が短くても入力後半の不正バイトは許可しません。TEXT/CLOB/JSON への CAST は出力上限 32,767 バイト を超えるとエラーです。JSON への変換ではデコード結果が有効な JSON である必要があります。クライアントの HEX 表示と SQL CAST の UTF-8 変換は区別します。

### DATETIME 変換 {#datetime-conversion}

文字列または数値を `DATETIME` に変換できます。

- 文字列はセッションの既定日付形式とタイムゾーンを使います。
- 数値は Unix epoch からのナノ秒として解釈します。
- `-1` は DATETIME の NULL 予約値で、変換できません。
- `DATETIME` から数値への変換は Unix epoch からのナノ秒です。

```sql
SELECT CAST('2026-08-15 12:34:56' AS DATETIME);
SELECT CAST(1000000000 AS DATETIME);
SELECT CAST(CAST(1000000000 AS DATETIME) AS VARCHAR(40));
```

同じエポック値でも、セッションのタイムゾーンが異なると、文字列で表示される日付と時刻が変わる場合があります。

### IPV4 と IPV6 への変換 {#ipv4-and-ipv6-conversion}

文字列を `IPV4` または `IPV6` に変換できます。アドレス全体が正しい形式である必要があります。

```sql
SELECT CAST('127.0.0.1' AS IPV4);
SELECT CAST('2001:db8::1' AS IPV6);
```

不正なアドレスや対象型に合わないアドレス形式はエラーになります。

### JSON への変換 {#json-conversion}

入力全体が有効な `JSON` である必要があります。オブジェクト、配列だけでなく、JSON 文字列、数値、`true`、`false`、`null` も使えます。

```sql
SELECT CAST('{"ok":true}' AS JSON);
SELECT CAST('[1,2,3]' AS JSON);
SELECT CAST('"abc"' AS JSON);
SELECT CAST(CAST('"abc"' AS JSON) AS VARCHAR(16));
-- "abc"
```

一部だけが有効な JSON や、末尾に JSON 以外の文字が残る入力は変換できません。

### 式と結果のメタデータ {#expressions-and-result-metadata}

CAST は通常の SQL 式なので、WHERE 条件、`CASE`、`UNION ALL`、VIEW 定義でも使えます。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT CASE
         WHEN reading >= 0 THEN CAST(reading AS VARCHAR(32))
         ELSE 'invalid'
       END AS reading_text
  FROM V2F_SENSOR_LOG;

CREATE VIEW V2F_SENSOR_CAST_VIEW AS
SELECT CAST(sensor_id AS VARCHAR(100)) AS sensor_id_text,
       CAST(value AS DECIMAL(12,3)) AS value_decimal
  FROM V2F_SENSOR_LOG;

SELECT * FROM V2F_SENSOR_CAST_VIEW;

```

結果を確認したら、**上で自分が作ったビューだけ**を削除してください。ビューの作成に失敗した場合は次のコマンドを実行しないでください。

```sql
DROP VIEW V2F_SENSOR_CAST_VIEW;
```

プリペアドステートメントでも CAST の構文は同じです。入力値は `?` または SDK の名前付きマーカーで渡し、変換先の型と精度・小数部の桁数は SQL に明記します。

```sql
SELECT CAST(? AS DECIMAL(12,2)) AS amount;
```

CAST の結果型、バイト長、DECIMAL の精度と小数点以下の桁数は、結果メタデータとビューの列情報に反映されます。結果の NULL 許容性は入力式の NULL 許容性に従います。

`CASE` または `UNION ALL` で ARRAY の結果を組み合わせるには、要素型、要素数の宣言上限、DECIMAL の精度と小数点以下の桁数がすべて一致する必要があります。異なる場合は、各結果を明示的に同じ ARRAY 型に CAST してから組み合わせます。

各 SDK では既存の結果メタデータ API から CAST の結果を確認します。CAST 専用の SDK API はありません。

| SDK | CAST 結果のメタデータ API |
|-----|------------------------|
| Machbase SQLCLI | `SQLDescribeCol()`, `SQLColAttribute()` |
| ODBC | `SQLDescribeCol()`, `SQLColAttribute()` |
| JDBC | `ResultSetMetaData` |
| Python | `cursor.description` |
| Node.js | `ColumnMeta` |
| .NET | `GetSchemaTable()` |
| Go（ネイティブ） | ネイティブの列メタデータ |
| Go (`database/sql`) | `ColumnTypeNullable()` および `ColumnType` API |

### エラーになる場合 {#error-conditions}

| 原因 | 例 |
|------|-----|
| 非対応の変換先型 | `CAST('1' AS UNKNOWN_TYPE)` |
| 不正な長さ・precision/scale | `CAST('1' AS INTEGER(2))`, `CAST('1' AS DECIMAL(2,3))` |
| 数値範囲外または NULL 予約値 | `CAST('65535' AS USHORT)` |
| 符号なし整数への負数 | `CAST('-1' AS UINTEGER)` |
| 数値にできない文字列 | `CAST('12x' AS INTEGER)` |
| スカラーと ARRAY 間の変換 | `CAST(1 AS INT32[1])`, `CAST([1] AS INT32)` |
| ARRAY の宣言上限を超過 | `CAST([1, 2] AS INT32[1])` |
| 非対応の ARRAY 要素型 | `CAST([1] AS VARCHAR[1])` |
| 不正な IP | `CAST('999.1.1.1' AS IPV4)` |
| 桁数が奇数または 16 進数以外の文字を含むバイナリ文字列 | `CAST('123' AS BINARY(4))`、`CAST('GG' AS BLOB)` |
| バイナリ→文字の不正 UTF-8・NUL | `CAST(CAST('FF' AS BLOB) AS TEXT)`, `CAST(CAST('00' AS BLOB) AS VARCHAR(8))` |
| 不正 JSON | `CAST('{bad}' AS JSON)` |
| LOB・JSON の CAST 上限 | `TEXT`/`CLOB`/`BLOB`/`JSON` の結果が 32,767 バイト を超える |

### 互換性 {#compatibility}

{{< dbms_version_status "changed" "v9.0.0" >}} DBMS 9.0 では、BLOB や BINARY を文字型に CAST すると UTF-8 としてデコードします。従来は 16 進表記でした。
以前の 16 進表記を利用していた SQL では、小さい値には明示的に[TO_HEX](/ja/dbms-v2/sql/functions/to-hex/)を使うか、クライアントでバイナリを受信して 16 進表示します。UTF-8 以外の入力には文字セットを指定します。有効な UTF-8 文字列に長さの制限を適用するときは、文字の境界を保持します。1 文字より短い指定では長さ 0 の結果になる場合があります。文字からバイナリへの CAST の 16 進入力、CHAR の別名、エポックからのナノ秒、CAST の既存の LOB 上限は従来どおりです。

CAST と数値 ARRAY 全体の CAST は、Machbase 8.7.0 から Standard Edition と Cluster Edition で使用できます。Cluster Edition では全ノードを CAST に対応する同じバージョンにそろえてください。CAST 非対応の旧バージョンのノードを混在させた実行はできません。

### 関連ドキュメント {#related-documentation}

- [SQL 構文](/ja/dbms-v2/sql/syntax/)
- [データ型](/ja/dbms-v2/sql/types/)
- [数値 ARRAY](/ja/dbms-v2/sql/types/array/)
- [DECIMAL と NUMERIC](/ja/dbms-v2/sql/types/decimal-numeric-fixed-point/)
