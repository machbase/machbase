---
type: dbms
title: ARRAY と数値配列の要素の取得
weight: 30
toc: true
description: 複数チャネルの値を 1 行に格納し、A[0]から読み取ります。空配列、配列全体の NULL、要素の欠損を区別します。
aliases:
  - /dbms/reference/sql/types/array/
  - /dbms-9.0/reference/sql/types/array/
---

{{< dbms_since "v8.7.0" >}} 固定長の数値配列は 8.7.0 から利用できます。

{{< dbms_since "v9.0.0" >}} 可変長配列に対応し、宣言できる配列の長さの上限が引き上げられました。

8.7 系では 1～1,024 要素の固定長に対応します。9.0 系では最大 65,536 要素を宣言でき、各値は 0 要素から宣言した要素数まで格納できます。

加速度センサーから X、Y、Z の値をまとめて受け取る場合は、`A DOUBLE[3]` のように列を宣言します。`A` を指定すると、その行の配列全体を取得できます。`A[0]`、`A[1]`、`A[2]` を指定すると、3 軸の値を別々の列で取得できます。位置は 0 から始まります。

| 目的 | 配列の使い方 |
|---|---|
| 3 軸の値と欠損の有無を確認する | [4 種類の入力とクエリ結果](#checking-an-array-s-length-and-nulls) |
| 一度に受信した要素数を確認する | [ARRAY_LENGTH](#array_length) |
| 一部の位置の値だけを受信する | [位置を指定した INSERT](/ja/dbms/sql/syntax/dml-syntax/#array-element-target) |
| 配列の一部を取り出す | [ARRAY_SLICE](#array-functions) |
| 既存のテーブルに配列型の列を追加する | [エディションと列の役割別の対応範囲](#add-column-support) |
| 配列全体をファイルに保存する | [COPY と READ の配列形式](#copy-array) |

`DOUBLE[3]` の 3 は長さの上限です。9.0 では 2 要素だけ送ると長さ 2 で保存されます。3 軸の値がすべて届いたかを判断するには、長さと各位置の NULL の有無を両方確認してください。

一部の位置だけを指定して入力する方法と、列を選択して追加する Append API については、[スパース ARRAY と列指定 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

## 対応する型と宣言範囲 {#supported-types-and-declaration-limits}

`TYPE[N]` の N は宣言した要素数の上限（cardinality）です。各行には 0 から N 個までの要素を保存でき、実際の長さには NULL 要素も含まれます。配列そのものが存在しない場合（whole NULL）と配列内の特定の値だけが存在しない場合（element NULL）は区別されます。

| 要素型 | DDL 例 | 説明 |
|---|---|---|
| `INT16` | `INT16[4]` | 符号付き 16 ビット整数 |
| `UINT16` | `UINT16[4]` | 符号なし 16 ビット整数 |
| `INT32` | `INT32[4]` | 符号付き 32 ビット整数 |
| `UINT32` | `UINT32[4]` | 符号なし 32 ビット整数 |
| `INT64` | `INT64[4]` | 符号付き 64 ビット整数 |
| `UINT64` | `UINT64[4]` | 符号なし 64 ビット整数 |
| `FLOAT` | `FLOAT[4]` | 単精度浮動小数点数 |
| `DOUBLE` | `DOUBLE[4]` | 倍精度浮動小数点数 |
| `DECIMAL(p,s)` | `DECIMAL(12,4)[4]` | 固定小数点数 |

- 要素数の上限（cardinality）には `1..65536` を指定します。
- `DECIMAL` の精度（precision）の範囲は `1..65` です。
- `DECIMAL` の小数部の桁数（scale）の範囲は `0..30` で、精度（precision）を超えることはできません。

Standard Edition では、LOG、TAG DATA、TAG METADATA、VOLATILE、LOOKUP、TRANSACTION の通常の列に、この宣言上限と実際の長さの規則が適用されます。配列型の列を追加または削除できる条件は、以下のようにテーブルごとに異なります。

次の別名は、それぞれ対応する要素型として扱われます。

| 別名 | 正規の要素型 |
|---|---|
| `SHORT` | `INT16` |
| `USHORT` | `UINT16` |
| `INT`, `INTEGER` | `INT32` |
| `UINTEGER` | `UINT32` |
| `LONG` | `INT64` |
| `ULONG` | `UINT64` |
| `NUMERIC`, `DEC`, `FIXED`, `NUMBER` | `DECIMAL` |

## テーブルの作成と列の追加 {#creating-tables-and-adding-columns}

次の例では、最大 4 チャネルの測定値、3 つの累積値、2 つの固定小数点数を保存します。ここで使う `SENSOR_ARRAY` は、[データ型の概要で座標と加速度を保存するテーブル](/ja/dbms/sql/types/#array-types)とは入力内容が異なります。同名のテーブルがない練習用データベースで始めてください。

```sql
CREATE LOG TABLE SENSOR_ARRAY
(
    ID       INTEGER,
    CHANNELS DOUBLE[4],
    COUNTERS UINT64[3],
    AMOUNTS  DECIMAL(12,4)[2]
);
```

次は 2 列を追加してから削除する別の実習です。`ADD COLUMN` で指定する配列のデフォルト値は既存の行に適用されます。`CREATE TABLE` で配列の宣言に `DEFAULT` を指定すると、`ERR-02010` が発生します。

列を削除すると、その列の値も失われます。次の[入力例](#inserting-array-values)では、最初の `CREATE` 文で定義した 4 列を使います。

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

`DECIMAL(12)[2]` のように scale を省略すると、`DECIMAL(12,0)[2]` として扱われます。

TAG のメタデータには `METADATA ADD COLUMN` と `METADATA DROP COLUMN` を使います。次の例は、別途作成した `SENSOR_TAG` がある場合にだけ実行してください。

```sql
ALTER TABLE SENSOR_TAG METADATA
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_TAG METADATA
    DROP COLUMN (LIMITS);
```

次の通常のデータ列で `ARRAY` を使用できます。

- LOG テーブル
- TAG DATA の通常の DATA 列
- TAG METADATA の通常のメタデータ列
- VOLATILE テーブル
- LOOKUP テーブル
- Standard Edition の TRANSACTION テーブル

`ARRAY` を追加しても、各テーブルで使える DML の範囲は変わりません。たとえば、LOG テーブルでは引き続き `UPDATE` を使用できません。TAG テーブルで `UPDATE` を使えるのは、従来から更新が認められている DATA または METADATA に限られます。

### ADD COLUMN の対応範囲 {#add-column-support}

| Edition | テーブルまたは列の区分 | ARRAY ADD/DROP |
|---|---|:---:|
| Standard | LOG | O |
| Standard | VOLATILE | O |
| Standard | LOOKUP | O |
| Standard | TRANSACTION | O |
| Standard | TAG METADATA | O |
| Standard | TAG DATA の通常列 | X |
| Cluster | LOG | O |
| Cluster | その他・TAG METADATA | X |

TAG DATA の通常の ARRAY 列は `CREATE TABLE` で宣言できます。後から ALTER で追加することはできません。

<a id="default-and-existing-rows-ref"></a>

### DEFAULT と既存行 {#default-and-existing-rows}

- DEFAULT を省略した場合、ALTER 前から存在する行では、新しい ARRAY 列の配列全体が NULL になります。
- LOG、LOOKUP、TRANSACTION、TAG METADATA では、明示的に指定した ARRAY の DEFAULT が既存行に適用されます。
- VOLATILE では、単一値の列を `ADD COLUMN` で追加する場合と同様、既存行を DEFAULT で書き換えません。新しい ARRAY 列の配列全体が NULL になります。
- Cluster の LOG では、明示的に指定した ARRAY の DEFAULT が既存行に適用されます。
- DEFAULT に指定する配列の長さは、宣言した上限以内にしてください。

ALTER 後に TAG DATA の INSERT または Append で新しいタグが自動登録されると、新しいメタデータ行に ADD COLUMN の DEFAULT は適用されません。追加した ARRAY メタデータ列は配列全体が NULL になります。この DEFAULT が適用されるのは ALTER 前から存在するメタデータ行だけです。

次の用途に `ARRAY` は使用できません。

- PRIMARY KEY、UNIQUE または通常のインデックスのキー
- `AUTO_INCREMENT`, `SEQUENCE`
- TAG テーブルの NAME、BASETIME、BASE DISTANCE、SUMMARIZED 列

TAG METADATA の ARRAY 列にはインデックスが自動作成されません。明示的なインデックスの作成にも対応していません。

### 無効な宣言とバージョンによる違い {#invalid-declarations-and-version-differences}

{{< dbms_version_status "changed" "v9.0.0" >}}

`INT32[1025]` は 8.7 の上限である 1,024 要素を超えますが、**9.0 では有効**です。旧バージョンと物理データをやり取りする前に、[ARRAY と META の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)を確認してください。

| 無効な宣言 | 理由 | 修正例 |
|---|---|---|
| `INT32[]`, `INT32[0]` | 上限が未指定または 0 | `INT32[4]` と宣言し、空の配列は `[]` で入力 |
| `INT32[65537]` | 9.0 の上限 65,536 を超えている | 1 行の要素数を減らすか、複数行に分けて保存 |
| `VARCHAR[4]` | 数値型のみに対応 | 文字列は別の列に保存 |
| `INT32[2][3]` | 1 次元のみに対応 | 必要に応じて順序を決め、6 要素を 1 つの配列に保存 |
| `DECIMAL[4](12,4)` | 長さと精度を指定する順序が逆 | `DECIMAL(12,4)[4]` |

## ARRAY 値の入力 {#inserting-array-values}

`ARRAY[...]` と短縮形 `[...]` を使えます。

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

配列生成式の長さは宣言上限以内とし、実際の長さがそのまま保存されます。型が決まっている列に `[]` または `ARRAY[]` を入力すると、長さ 0 の配列が保存されます。

要素ごとに、格納先の数値型の変換、符号、範囲、`DECIMAL` の精度と小数部の桁数の規則が適用されます。1 要素でも変換できないと文全体が失敗し、`ARRAY` の一部だけが保存されることはありません。

### 長さと NULL を確認する {#checking-an-array-s-length-and-nulls}

次の 4 行を入力し、要素と長さを一緒に取得します。[基本実習のスクリプト](/assets/dbms-9.0/array-read/array.sql)は最後にテーブルを削除します。次の例を手動で実行する場合は、同じテーブルを作成するスクリプトを重ねて実行しないでください。

```sql
CREATE LOG TABLE M89_ARRAY_LAB(ID INTEGER, A DOUBLE[65536]);
INSERT INTO M89_ARRAY_LAB VALUES(1,[10.0,NULL,30.0]);
INSERT INTO M89_ARRAY_LAB VALUES(2,[]);
INSERT INTO M89_ARRAY_LAB VALUES(3,NULL);
INSERT INTO M89_ARRAY_LAB VALUES(4,[NULL]);
EXEC TABLE_FLUSH(M89_ARRAY_LAB);
```

```sql
SELECT ID, A[0], A[1], A[2], ARRAY_LENGTH(A) AS N,
       ARRAY_VALID_MASK(A) AS MASK
FROM M89_ARRAY_LAB ORDER BY ID;
```

| ID | 保存した配列 | A[0] | A[1] | A[2] | N | MASK |
|---:|---|---:|---:|---:|---:|---|
| 1 | `[10.0,NULL,30.0]` | 10 | NULL | 30 | 3 | `05` |
| 2 | `[]` | NULL | NULL | NULL | 0 | 0 バイトの BINARY |
| 3 | `NULL` | NULL | NULL | NULL | NULL | NULL |
| 4 | `[NULL]` | NULL | NULL | NULL | 1 | `00` |

3 つの要素列だけでは、2、3、4 行目を区別できません。長さ `N` を見ると、2 行目は空の配列、3 行目は配列自体が NULL、4 行目は要素が 1 つだけでその値が NULL とわかります。`A IS NULL` が真になるのは 3 行目だけです。1 行目のマスク `05` は、位置 0 と 2 に有効な値があることを示します。

次のクエリでは長さとマスクだけを確認し、型変換、スパース配列、配列の切り出しの結果を比較します。関数の戻り値から特定の要素を取り出すには、`ARRAY_AT` を使います。

```sql
SELECT ID,ARRAY_LENGTH(A) AS N,ARRAY_VALID_MASK(A) AS MASK FROM M89_ARRAY_LAB ORDER BY ID;
SELECT ARRAY_LENGTH(CAST([1,2] AS DOUBLE[4])) AS CAST_LENGTH;
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536],65535 => -3),65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ARRAY_LENGTH_65K;
SELECT ARRAY_LENGTH(ARRAY_SLICE(A,0,2,2)) AS SLICE_LENGTH,
       ARRAY_AT(ARRAY_SLICE(A,0,2,2),1) AS SECOND_VALUE
FROM M89_ARRAY_LAB WHERE ID=1;
```

CAST の結果は長さ 2 です。スパース配列には最後の位置 65535 に -3 が入り、長さは 65,536 です。2 要素おきに切り出した配列は長さ 2 で、2 番目の値は 30 です。4 行を確認したら、この実習で使った `M89_ARRAY_LAB` だけを削除してください。

```sql
DROP TABLE M89_ARRAY_LAB;
```

### 数値の範囲 {#numeric-ranges}

整数型で NULL を表すために予約された内部値は、実際の要素の値として保存できません。

| 型 | 保存範囲 |
|---|---|
| `INT16` | `-32767..32767` |
| `UINT16` | `0..65534` |
| `INT32` | `-2147483647..2147483647` |
| `UINT32` | `0..4294967294` |
| `INT64` | `-9223372036854775807..9223372036854775807` |
| `UINT64` | `0..18446744073709551614` |

`FLOAT` と `DOUBLE` の最大有限値は NULL を表すために予約されているので、実際の要素値として保存できません。これを超える入力に対する Infinity の扱いは、対応するスカラー型と同じです。

### 格納先の列がない場合の ARRAY の型推論 {#array-type-inference-without-a-target-column}

`SELECT [1,2,3]` のような文脈では全要素から共通型を推論します。

- NULL 以外のすべての要素が同じ型なら、その型を維持します。
- 符号付き・符号なし整数は全値を表せる最小の整数型に昇格します。
- 符号付き整数と `UINT64` が混在する場合は `DECIMAL(20,0)` になります。
- `DECIMAL` 同士の場合は、必要な整数部の桁数と小数部の桁数を組み合わせます。
- 要素がすべて `FLOAT` なら `FLOAT` のままです。他の数値型と混在すると `DOUBLE` に昇格します。
- 空の配列、全要素が NULL の配列、数値以外の要素、入れ子の配列では型推論エラーになります。

INSERT、UPDATE、プリペアドステートメントのパラメーターなどで格納先が決まっている場合は、その列の要素型、要素数の上限、`DECIMAL` のメタデータに従って各要素を検証します。

<a id="null-arrays-and-null-elements-ref"></a>

### 配列全体が NULL の場合と一部の要素が NULL の場合 {#null-arrays-and-null-elements}

`ARRAY` 自体が NULL の場合と、NULL 要素を含む `ARRAY` は別の値です。

```sql
-- ARRAY 自体が NULL です。
INSERT INTO SENSOR_ARRAY (ID, CHANNELS) VALUES (10, NULL);

-- ARRAY は存在し、4 要素すべてが NULL です。
INSERT INTO SENSOR_ARRAY (ID, CHANNELS)
VALUES (11, [NULL, NULL, NULL, NULL]);
```

`NOT NULL` が制限するのは `ARRAY` 全体が NULL の場合だけです。全要素が NULL の `ARRAY` は `NOT NULL` 列にも格納できます。

### INT32 最小値の保持 {#array-min}

`INT32` の `-2147483648` は NULL 予約値です。数値を保持するため、配列リテラルは INT64 に拡張されます。
NULL 要素は使えます。この数値を非 NULL の INT32 要素として挿入または変換するとエラーになります。INT64 配列を使用してください。

## 要素の参照 {#querying-elements}

要素の位置は 0 から始まります。実際の長さが 4 なら有効な位置は `0..3` です。先ほどの `SENSOR_ARRAY` の 1 行目では、`FIRST_CHANNEL` は 1.5、`LAST_CHANNEL` は 4.5 です。5 番目の値 `CHANNELS[4]` は存在しません。

```sql
SELECT CHANNELS,
       CHANNELS[0] AS FIRST_CHANNEL,
       CHANNELS[3] AS LAST_CHANNEL,
       CHANNELS[4] AS OUT_OF_RANGE
  FROM SENSOR_ARRAY;
```

次の場合はエラーにならず、SQL の `NULL` が返ります。

- インデックスが負の値、または実際の長さ以上の場合
- インデックス式が SQL の NULL の場合
- `ARRAY` 全体が NULL の場合
- 指定した要素が NULL の場合

{{< callout type="warning" >}}
要素を指定する `[位置]` は、引用符で囲まない単純な列名の後ろにだけ付けられます。`A[0]` は有効ですが、`T.A[0]` と `"A"[0]` は `ERR-02010` になります。結合で名前が重複する場合は、サブクエリで対象の配列に一意の別名を付け、外側のクエリでその名前を使ってください。
{{< /callout >}}

## ARRAY_LENGTH {#array_length}

`ARRAY_LENGTH()` は、配列全体が NULL でない限り、実際の要素数を LONG で返します。

```sql
SELECT ID, ARRAY_LENGTH(CHANNELS)
  FROM SENSOR_ARRAY;
```

空の配列では 0 が返ります。すべての要素が NULL でも実際の長さが返ります。配列全体が NULL なら結果も NULL です。型情報のない `ARRAY_LENGTH(NULL)` は、引数の型を決定できないためエラーになります。

## 要素、区間、有効マスク {#array-functions}

{{< dbms_since "v9.0.0" >}}

| 関数 | 結果と境界 |
|---|---|
| `ARRAY_AT(a,i)` | 要素の位置は 0 始まり。負数または実際の長さ以上の位置を指定するとエラーになります。`a[i]` は範囲外で SQL の NULL を返します。|
| `ARRAY_SLICE(a,start,count[,stride])` | 同じ要素型で count 個。start/count は 0 以上、stride は 1 以上で既定 1。|
| `ARRAY_VALID_MASK(a)` | 下位ビットから要素に対応する BINARY。有効要素は 1、NULL と末尾余剰ビットは 0。|

SLICE の最後の位置が実際の長さ以上ならエラーです。count が 0 の場合は start が実際の長さと等しくても空の配列を返します。配列全体が NULL の場合は NULL を返しますが、長さとは無関係の引数エラーは検査します。空の配列のマスクは 0 バイトで、配列全体が NULL のときのマスクは SQL の NULL です。

配列が `[1,NULL,-3]` のとき、`A[3]` は NULL を返します。一方、`ARRAY_AT(A,3)` は範囲外を示す `ERR-02229` を返します。指定した位置がなくても行を読み続けたい場合は、`A[3]` のように列名の後ろに位置を付けてください。

```sql
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536], 65535 => -3), 65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ELEMENT_COUNT;
```

LAST_VALUE=−3、ELEMENT_COUNT=65536 になります。

## ARRAY 全体の CAST {#cast-for-an-entire-array}

数値の `ARRAY` は、`CAST(array_expression AS TYPE[N])` で全要素の型をまとめて変換できます。

```sql
SELECT CAST(CHANNELS AS INT32[4])
  FROM SENSOR_ARRAY;

SELECT CAST(AMOUNTS AS DECIMAL(10,2)[2])
  FROM SENSOR_ARRAY;
```

- 入力は数値の `ARRAY` または SQL の `NULL` に限られます。
- 変換先には、このページで説明した数値要素型とその別名を使用できます。
- 配列の実際の長さが変換先の宣言上限以内なら、その長さを維持します。上限を超えた場合はエラーになります。
- 配列全体の NULL と各要素の NULL は変換後も維持されます。
- NULL 以外の各要素には、対応するスカラー型の CAST と同じ数値変換規則が適用されます。
- `DECIMAL[N]` は `DECIMAL(10,0)[N]`、`DECIMAL(p)[N]` は `DECIMAL(p,0)[N]` として扱います。
- 1 要素でも範囲や変換規則に違反すると、CAST とそれを含む文全体が失敗します。

プリペアドステートメントでは、CAST の変換先によってパラメーターと結果の要素型、要素数の上限、DECIMAL の精度と小数部の桁数が決まります。同じ文に ARRAY 値、配列全体の NULL、一部の位置だけを指定したスパース ARRAY を再バインドできます。

```sql
SELECT CAST(? AS INT32[3]);
SELECT CAST(? AS DECIMAL(12,4)[3]);
```

`CASE` や `UNION ALL` で ARRAY の結果を組み合わせるには、要素型、要素数の上限、DECIMAL の精度と小数部の桁数がすべて一致している必要があります。異なる場合は、同じ ARRAY 型に明示的に CAST してから組み合わせてください。

数値配列を別の数値配列に変換する際、次の変換には対応していません。

- スカラー値を ARRAY に展開する
- ARRAY をスカラー値に縮約する
- 宣言上限に合わせて要素を補ったり切り捨てたりする
- 文字列、日付、IP、BINARY、JSON を要素とする ARRAY に変換する

構文の詳細、数値変換、エラーの規則については [CAST 関数](/ja/dbms/sql/functions/functions-full/#cast)を参照してください。

## 比較と式 {#comparisons-and-expressions}

`ARRAY` 全体に `=`、`<>`、`IS NULL`、`IS NOT NULL` を使えます。`ARRAY` 全体の等価比較では、同じ位置の NULL 要素同士は一致します。配列自体が NULL の場合は通常の SQL の NULL 比較規則に従います。

```sql
SELECT ID
  FROM SENSOR_ARRAY
 WHERE CHANNELS = [1.5, NULL, 3.5, 4.5]
    OR CHANNELS[1] IS NULL;
```

要素式は、対応する数値型の通常の計算や比較に使用できます。上の `OR CHANNELS[1] IS NULL` 条件には 2 番目の値がない行も含まれます。配列全体は次の箇所には使えません。

- `DISTINCT`
- `GROUP BY`
- `ORDER BY`
- 集約関数の DISTINCT 引数

## VIEW、INSERT SELECT、CASE、upsert {#view-insert-select-case-and-upsert}

VIEW と `INSERT ... SELECT` は要素型、要素数の上限、`DECIMAL` の精度と小数部の桁数を維持します。別の数値 `ARRAY` 型に入力すると、各要素を格納先の型に変換します。1 要素でも変換できないと、文全体が失敗します。

INSERT と UPDATE の `CASE` の結果にも、格納先の列の要素型と長さの上限が適用されます。次の例では、`ID` と `AMOUNTS DECIMAL(12,4)[2]` を持つ別の LOOKUP テーブルを使います。

```sql
UPDATE SENSOR_LOOKUP
   SET AMOUNTS = CASE WHEN ID = 1
                     THEN [12345678.1234, NULL]
                     ELSE AMOUNTS
                 END
 WHERE ID = 1;
```

LOOKUP や VOLATILE でキーが重複したときの upsert でも、直接指定した `ARRAY`、定数の `CASE`、プリペアドステートメントでバインドした配列全体に同じ変換規則が適用されます。upsert の右辺の式で既存行の列を参照できるかどうかは、各テーブルの従来の規則に従います。

## メタデータと表示形式 {#metadata-and-display-format}

`DESC` と SQL のエクスポートでは、標準の型名と宣言上限が表示されます。

```sql
DESC SENSOR_ARRAY;
```

システムカタログは `ARRAY` の型コード、要素数の上限、精度、小数部の桁数を別々のフィールドに保持します。SQLCLI または ODBC の `SQLColumns()` は次の情報を返します。

- `DATA_TYPE`: `SQL_MACHBASE_ARRAY`
- `TYPE_NAME` は `INT32[3]` や `DECIMAL(12,4)[2]` などの標準形式の型宣言
- `COLUMN_SIZE`: cardinality
- `DECIMAL_DIGITS` は `DECIMAL` 要素の小数部の桁数

`machsql`、汎用 ODBC のテキスト取得、Go の `database/sql` など、文字列の結果が必要な場合は `[value,null,value]` 形式を使います。小文字の `null` は要素の NULL を表し、列の結果が SQL の `NULL` なら配列全体が NULL です。

## SDK で ARRAY を読み書きする {#read-and-write-arrays-with-an-sdk}

最初に、実習専用のデータベースに次の 2 行を用意します。接続先、ポート、アカウント情報は実習環境に合わせて変更してください。各言語の例はそれぞれこの初期状態から始めます。C と Go の追加例はどちらも ID 3 を使うため、同じデータベースで続けて実行すると LOG テーブルに ID 3 の行が 2 行できます。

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

ID 1 は 3 要素のうち中央の値だけが NULL です。ID 2 は 3 つの配列型の列がそれぞれ列全体で NULL です。各言語で ID 1 の配列内の NULL と ID 2 の列全体の NULL を区別して読み取ります。`UINT64` と `DECIMAL` には、SDK が提供する精度を維持できる型を使ってください。

### C SQLCLI {#c-sqlcli}

型を指定して取得するには `SQL_C_MACHBASE_ARRAY` と `SQL_MACHBASE_ARRAY_DESC` を使います。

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

配列全体が NULL の場合は `outer == SQL_NULL_DATA` かつ `array.count == 0` になります。NULL 要素を区別するには `element_indicators` を指定します。`DECIMAL` を文字列で受け取る場合は、`element_c_type = SQL_C_CHAR` と要素バッファー間の間隔 `value_stride` を設定します。

プリペアド INSERT では、`capacity` に値バッファーの容量、`count` に実際の要素数、`ColumnSize` に格納先の宣言上限を設定します。

```c
array.count = 3;
SQLPrepare(stmt,
    (SQLCHAR*)"INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", SQL_NTS);
SQLBindParameter(stmt, 1, SQL_PARAM_INPUT,
    SQL_C_MACHBASE_ARRAY, SQL_MACHBASE_ARRAY, 3, 0,
    &array, sizeof(array), &outer);
SQLExecute(stmt);
```

配列全体の NULL は `outer = SQL_NULL_DATA` で指定します。現在、ARRAY のパラメーターセット実行には対応しておらず、`HYC00` を返します。従来の `SQLAppendBatch` も ARRAY の型コードがなく ARRAY を扱えませんが、同じ SQLSTATE が返る保証はありません。

### C++ {#c}

C++ では SQLCLI の配列記述子の ABI をそのまま使います。バインドからフェッチが完了するまで `vector` のアドレスが変わらないようにサイズを固定してください。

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

アプリケーションでは、`std::optional<std::vector<std::optional<T>>>` の外側の `optional` で配列全体の NULL、内側の `optional` で要素の NULL を表現できます。

### Machbase ODBC と汎用 ODBC {#machbase-odbc-and-generic-odbc}

Machbase 専用ヘッダーを使う ODBC の C プログラムでは、C SQLCLI と同じ ARRAY 記述子を使います。専用型を解釈しない汎用ツールでは、標準形式の文字列として取得するか、各要素を個別に SELECT で取り出します。

```sql
SELECT ID, A_I32, A_I32[0], A_I32[1], A_I32[2]
  FROM SDK_ARRAY_SAMPLE
 ORDER BY ID;
```

### JDBC {#jdbc}

JDBC は `java.sql.Array` を返します。`UINT64` は `BigInteger`、`DECIMAL` は `BigDecimal` として精度を保ちます。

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

JDBC のメタデータでは、型は `Types.ARRAY`、precision は要素数の上限、`DECIMAL` の scale は各要素の小数部の桁数です。`Connection.createArrayOf()` で作成した値を `PreparedStatement.setArray()` に渡せます。

### Python {#python}

Python は ARRAY を `list` として返します。要素の NULL はリスト内の `None`、配列全体の NULL は列自体の `None` です。`UINT64` は任意精度の `int`、`DECIMAL` は `Decimal` です。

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

プリペアドステートメントの `execute()` と `executemany()` は `list` または `tuple` を ARRAY にエンコードします。`cursor.column_metadata` で ARRAY の型コード、要素数の上限、`DECIMAL` 要素のメタデータを確認できます。

### Node.js {#nodejs}

Node.js は ARRAY を JavaScript の `Array` として返します。`INT64` と `UINT64` は `bigint`、`DECIMAL` は精度を保つために文字列として返します。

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

`JSON.stringify()` の前に `bigint` を文字列に変換し、`DECIMAL` の文字列は `Number` に変換しないでください。プリペアドステートメントの `getColumns()` で ARRAY の要素数の上限と各要素の精度・小数部の桁数を確認できます。

### .NET の full/legacy プロバイダー {#net-fulllegacy-provider}

MachConnector40 の full/legacy プロバイダーは ARRAY を `object[]` として返します。要素の NULL は配列内の `null`、配列全体の NULL は `IsDBNull()` で判別します。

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

各要素の型は `short`、`ushort`、`int`、`uint`、`long`、`ulong`、`float`、`double`、`decimal` のいずれかです。CLR の `decimal` の範囲外の値はカルチャに依存しない文字列として返します。`GetSchemaTable()` ではプロバイダーの型、要素数の上限、要素の小数部の桁数、フィールドの型 `object[]` を取得できます。

### Go neo-client {#go-neo-client}

この例では、[Go ドライバー](/ja/dbms/connect/go/)の `github.com/machbase/neo-client/v2` を使って Machbase DBMS に直接接続します。選択したモジュールのバージョンに 0 始まりの ARRAY API があることを確認してください。v1 用のコードと v2 の API は異なります。別途提供されたモジュールを使う場合は、`go.work` または `replace` で参照先のソースを明示してください。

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

`database/sql` から返る値は標準形式の文字列です。`sql.NullString` で配列全体が NULL かどうかを確認し、有効な値なら `array.Scan(raw.String)`、配列全体が NULL なら `array.Scan(nil)` を使用します。元のビット幅の小さい整数型や `FLOAT` 型を維持するには、要素のメタデータから先に受け取り先を作成します。`DECIMAL` の精度と小数部の桁数は `NewSparseArrayWithMeta()` で指定します。

`ColumnTypes()` の `DatabaseTypeName()` は ARRAY の型名を、`DecimalSize()` は `DECIMAL` 要素の精度と小数部の桁数を返します。現在の `Length()` が返すのはエンコード後のペイロードのバイト数であり、要素数の上限としては使えません。標準の `database/sql` のメタデータだけでは要素数の上限を直接取得できません。

## コマンドラインとデータ移動 {#command-line-tools-and-data-movement}

### machsql {#machsql}

`machsql` は標準形式の `ARRAY` 文字列を出力します。

```sql
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

SQL ファイルへ保存して実行できます。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -p MANAGER -f array_query.sql
```

### machloader {#machloader}

machloader のテキスト入出力では標準の `[value,null,value]` 形式を使います。配列内には区切り文字や引用符が含まれるため、CSV では ARRAY フィールド全体を囲み文字で囲んでください。

```csv
1,"[1.5,null,3.5,4.5]"
```

書き出してから再度読み込み、配列全体が NULL の場合と全要素が NULL の `ARRAY` が混同されないことを確認してください。CSV からテーブルを自動作成するときは `ARRAY` を自動推論できないため、あらかじめ明示的にテーブルを作成します。

### バックアップ、リストア、マウント {#backup-restore-and-mount}

バックアップとリストアでは、要素型、要素数の上限、`DECIMAL` の精度と小数部の桁数、NULL の情報が維持されます。マウントしたデータのクエリでも同じ結果とメタデータを取得できます。ARRAY を含むデータでは、サーバーと物理データの META のメジャーおよびマイナーバージョンが一致する必要があります。8.7 の物理バックアップは 9.0 で直接開けません。移行については[論理エクスポートと再ロード](/ja/dbms/operations/install/upgrade/#storage-format-migration)を参照してください。

## バージョンとエラー処理 {#versions-and-errors}

- `ARRAY` 型は Machbase DBMS 8.7.0 から利用できます。
- SQL の `A[0]` と Machbase 専用 SDK は位置を 0 から数えます。1 始まりのコードを移行するときにだけ、位置から 1 を引きます。すでに 0 始まりの場合は変更不要です。
- 可変長配列や大きな配列には、Native 4.0.5 以降に対応した 9.0 サーバーと SDK を組み合わせて使います。
- 対応していないサーバーや SDK では ARRAY を別の型に自動変換せず、エラーを返します。
- 入力時に宣言上限、位置指定、要素の変換に問題があると、文全体が失敗します。配列の一部だけが保存されることはありません。クエリで `A[i]` が範囲外になる場合と区別してください。
- アプリケーションでは、配列全体が NULL の場合と全要素が NULL の `ARRAY` を別の値として扱ってください。
- このページでは Machbase DBMS の SQL と SDK を扱います。Machbase Neo、HTTP、TQL、ILP は対象外です。

## 大きな配列の転送サイズ {#transfer-size-of-a-large-array}

65,536 要素の密な配列は、6 バイトの長さヘッダー、8,192 バイトの NULL ビットマップ、各要素で構成されます。INT32 と FLOAT は 270,342 バイト、INT64 と DOUBLE は 532,486 バイトです。DECIMAL は宣言した精度によって要素のサイズが変わります。これらは ARRAY 1 つ分のペイロードのサイズです。

[宣言・入力・結果を確認する SQL](/assets/dbms-9.0/array-read/array.sql)と [DFQ JOIN の実習](/ja/dbms/files/read/analysis-load/#read-storage-join)を参照してください。

## Native 4.0.5 と APPEND {#native-4-0-5-and-append}

{{< dbms_since "v9.0.0" >}}

9.0 のサーバーと SDK は可変長 ARRAY と大きな ARRAY のメタデータを使います。SQLCLI APPEND の mBoolean は 0 または 1、mDateOnly は 2000-01-01 を基準にした日数、mTimeNanos は午前 0 時からのナノ秒数です。

[SDK の対応範囲](/ja/dbms/connect/sdk-support-scope/)

## 数値配列の保存と復元 {#copy-array}

{{< dbms_since "v9.0.0" >}}

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

配列全体をファイルにコピーできるのは、整数と浮動小数点数の配列です。この方法では DECIMAL 配列は使えません。[数値配列の保存と復元](/ja/dbms/files/export/types/#numeric-arrays) · [COPY / READ](/ja/dbms/files/export/formats/#array-formats)

## フィールドのバイトを BINARY で読む {#binary-fields}

{{< dbms_since "v9.0.0" >}}

`project.image=data` でフィールドを選択し、`type.image=BINARY` または `type.image=VARBINARY` でバイトを取得します。要素の計算には数値
ARRAY を使います。[フィールドのバイトを BINARY で読む](/ja/dbms/files/read/read-options/#binary-fields)
