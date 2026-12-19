---
type: dbms
title: 全関数リファレンス
weight: 70
toc: true
description: 各関数の引数、NULL の扱い、対応バージョンを 1 ページで比較します。実行用の SQL は各関数の例を参照してください。
aliases:
  - /dbms/reference/sql/functions/functions-full/
  - /dbms-9.0/reference/sql/functions/functions-full/
---

[名前や目的から探す](/ja/dbms/sql/functions/)・[関数のサンプルデータを準備](/ja/dbms/sql/functions/sample-data/)

{{< dbms_since >}}

## このリファレンスの使い方 {#how-to-use-this-reference}

- 集計値を 1 つ求めるには[集約関数](/ja/dbms/sql/functions/aggregation/)、各行に直前の値を付けるには[ウィンドウ関数](#window-function)を参照してください。
- `JSON` 内のキーを探す場合は、[JSON 関数](#json-related-function)とパスの例を確認してください。
- `Mach>` を含むブロックはコンソールの実行記録です。`SQL のみコピー` が表示されていれば、プロンプトと出力行を除いたコマンドをコピーできます。
- [共通サンプルデータ](/ja/dbms/sql/functions/sample-data/)を使い、全行を数える `COUNT(*)` と、NULL でない値だけを数える `COUNT(value)` の違いを比較します。

## エラー処理 {#error-handling}

| エラーの種類 | コード | 発生条件 |
|---|---|---|
| 引数の型エラー |`ERR-02036`, `ERR-02037`| 非数値を渡した場合、または `PI` に引数を渡した場合 |
| 実行エラー |`ERR-02317`| `SQRT` への負数入力、`MOD` の 0 除算、`LOG` の無効な底/値、`EXP`/`POWER` の範囲超過など |

NULL の扱いは各関数の説明を参照してください。選択集約では関数ごとの規則に従い、NULL を除外するか、選ばれた行の NULL を保持します。

## FIRST_NOT_NULL {#first_not_null}

{{< dbms-function-part "first-not-null" >}}

## LAST_NOT_NULL {#last_not_null}

{{< dbms-function-part "last-not-null" >}}

## ARG_MIN {#arg_min}

{{< dbms-function-part "arg-min" >}}

## ARG_MAX {#arg_max}

{{< dbms-function-part "arg-max" >}}

## KSUM {#ksum}

{{< dbms-function-part "ksum" >}}

## NSUM {#nsum}

{{< dbms-function-part "nsum" >}}

## ABS {#abs}

{{< dbms-function-part "abs" >}}

## ADD_TIME {#add_time}

{{< dbms-function-part "add-time" >}}

<a id="approx_percentile-family"></a>
## APPROX_PERCENTILE {#approx_percentile}

{{< dbms-function-part "approx-percentile" >}}

## ARRAY_LENGTH {#array_length}

{{< dbms-function-part "array-length" >}}

## ARRAY_AT / ARRAY_SLICE / ARRAY_VALID_MASK {#array_at--array_slice--array_valid_mask}

{{< dbms-function-part "array-at" >}}

## ARRAY_SPARSE {#array_sparse}

{{< dbms-function-part "array-sparse" >}}

## AREA {#area}

{{< dbms-function-part "area" >}}

## AVG {#avg}

{{< dbms-function-part "avg" >}}

## BITAND / BITOR {#bitand--bitor}

{{< dbms-function-part "bitand" >}}

## BLOB_TO_TEXT {#blob_to_text}

{{< dbms-function-part "blob-to-text" >}}

## CAST {#cast}

{{< dbms-function-part "cast" >}}

## COUNT {#count}

{{< dbms-function-part "count" >}}

## CUME_DIST {#cume_dist}

{{< dbms-function-part "cume-dist" >}}

<a id="current-session-user"></a>
<a id="current_user"></a>
<a id="session_user"></a>
<a id="current_user_id"></a>
<a id="session_user_id"></a>
## CURRENT_USER / SESSION_USER / CURRENT_USER_ID / SESSION_USER_ID {#current_user--session_user--current_user_id--session_user_id}

{{< dbms-function-part "current-user" >}}

## DATE_TRUNC {#date_trunc}

{{< dbms-function-part "date-trunc" >}}

## DATE_BIN {#date_bin}

{{< dbms-function-part "date-bin" >}}

## DAYOFWEEK {#dayofweek}

{{< dbms-function-part "dayofweek" >}}

## DECODE {#decode}

{{< dbms-function-part "decode" >}}

## EXTRACT_* {#extract_}

{{< dbms-function-part "extract-bit" >}}

## FIRST / LAST {#first--last}

{{< dbms-function-part "first" >}}

## FROM_TIMESTAMP {#from_timestamp}

{{< dbms-function-part "from-timestamp" >}}

## FROM_UNIXTIME {#from_unixtime}

{{< dbms-function-part "from-unixtime" >}}

## GROUP_CONCAT {#group_concat}

{{< dbms-function-part "group-concat" >}}

## INSTR {#instr}

{{< dbms-function-part "instr" >}}

## LEAST / GREATEST {#least--greatest}

{{< dbms-function-part "least" >}}

## LENGTH {#length}

{{< dbms-function-part "length" >}}

## LOWER {#lower}

{{< dbms-function-part "lower" >}}

## LPAD / RPAD {#lpad--rpad}

{{< dbms-function-part "lpad" >}}

## LTRIM / RTRIM {#ltrim--rtrim}

{{< dbms-function-part "ltrim" >}}

## MAX {#max}

{{< dbms-function-part "max" >}}

## MEDIAN {#median}

{{< dbms-function-part "median" >}}

## MIN {#min}

{{< dbms-function-part "min" >}}

## NVL {#nvl}

{{< dbms-function-part "nvl" >}}

## NEXTVAL {#nextval}

{{< dbms-function-part "nextval" >}}

## ROUND {#round}

{{< dbms-function-part "round" >}}

## ROWNUM {#rownum}

{{< dbms-function-part "rownum" >}}

## SERIESNUM {#seriesnum}

{{< dbms-function-part "seriesnum" >}}

## STDDEV / STDDEV_POP {#stddev--stddev_pop}

{{< dbms-function-part "stddev" >}}

## SUBSTR {#substr}

{{< dbms-function-part "substr" >}}

## SUBSTRING_INDEX {#substring_index}

{{< dbms-function-part "substring-index" >}}

## SUM {#sum}

{{< dbms-function-part "sum" >}}

## SUMSQ {#sumsq}

{{< dbms-function-part "sumsq" >}}

## SYSDATE / NOW {#sysdate--now}

{{< dbms-function-part "sysdate" >}}

## TEXT_TO_BLOB {#text_to_blob}

{{< dbms-function-part "text-to-blob" >}}

## TO_CHAR {#to_char}

{{< dbms-function-part "to-char" >}}

## TO_DATE {#to_date}

{{< dbms-function-part "to-date" >}}

## TO_DATE_SAFE {#to_date_safe}

{{< dbms-function-part "to-date-safe" >}}

## TO_HEX {#to_hex}

{{< dbms-function-part "to-hex" >}}

## TO_INET_STR {#to_inet_str}

{{< dbms-function-part "to-inet-str" >}}

## TO_IPV4 / TO_IPV4_SAFE {#to_ipv4--to_ipv4_safe}

{{< dbms-function-part "to-ipv4" >}}

## TO_IPV6 / TO_IPV6_SAFE {#to_ipv6--to_ipv6_safe}

{{< dbms-function-part "to-ipv6" >}}

## TO_NUMBER / TO_NUMBER_SAFE {#to_number--to_number_safe}

{{< dbms-function-part "to-number" >}}

## TOP_K {#top_k}

{{< dbms-function-part "top-k" >}}

## TO_TIMESTAMP {#to_timestamp}

{{< dbms-function-part "to-timestamp" >}}

## TRUNC {#trunc}

{{< dbms-function-part "trunc" >}}

## TS_CHANGE_COUNT {#ts_change_count}

{{< dbms-function-part "ts-change-count" >}}

## UNIX_TIMESTAMP {#unix_timestamp}

{{< dbms-function-part "unix-timestamp" >}}

## UPPER {#upper}

{{< dbms-function-part "upper" >}}

## VARIANCE / VAR_POP {#variance--var_pop}

{{< dbms-function-part "variance" >}}

## YEAR / MONTH / DAY {#year--month--day}

{{< dbms-function-part "year" >}}

## ISNAN / ISINF {#isnan--isinf}

{{< dbms-function-part "isnan" >}}

## JSON_SET {#json_set}

{{< dbms-function-part "json-set" >}}

## JSON_SET_JSON {#json_set_json}

{{< dbms-function-part "json-set-json" >}}

## JSON_REMOVE {#json_remove}

{{< dbms-function-part "json-remove" >}}

## PI() {#pi}

{{< dbms-function-part "pi" >}}

## SQRT() {#sqrt}

{{< dbms-function-part "sqrt" >}}

## POWER() {#power}

{{< dbms-function-part "power" >}}

## POW() {#pow}

{{< dbms-function-part "pow" >}}

## LOG() {#log}

{{< dbms-function-part "log" >}}

## LN() {#ln}

{{< dbms-function-part "ln" >}}

## EXP() {#exp}

{{< dbms-function-part "exp" >}}

## FLOOR() {#floor}

{{< dbms-function-part "floor" >}}

## CEIL() {#ceil}

{{< dbms-function-part "ceil" >}}

## SIN() {#sin}

{{< dbms-function-part "sin" >}}

## SLOPE {#slope}

{{< dbms-function-part "slope" >}}

## COS() {#cos}

{{< dbms-function-part "cos" >}}

## TAN() {#tan}

{{< dbms-function-part "tan" >}}

## MOD() {#mod}

{{< dbms-function-part "mod" >}}

## MODE {#mode}

{{< dbms-function-part "mode" >}}

<a id="p05-p10-p90-p95"></a>
## P05 / P10 / P90 / P95 {#p05--p10--p90--p95}

{{< dbms-function-part "p05" >}}

<a id="percentile_cont-percentile_disc"></a>
## PERCENTILE_CONT / PERCENTILE_DISC {#percentile_cont--percentile_disc}

{{< dbms-function-part "percentile-cont" >}}

## QUANTILE {#quantile}

{{< dbms-function-part "quantile" >}}

## RAND() {#rand}

{{< dbms-function-part "rand" >}}

## REGEXP_LIKE {#regexp_like}

{{< dbms-function-part "regexp-like" >}}

## REGEXP_INSTR {#regexp_instr}

{{< dbms-function-part "regexp-instr" >}}

## REGEXP_SUBSTR {#regexp_substr}

{{< dbms-function-part "regexp-substr" >}}

## REGEXP_REPLACE {#regexp_replace}

{{< dbms-function-part "regexp-replace" >}}

<a id="support-type-of-built-in-function"></a>
## 組み込み関数の対応する型 {#supported-types-for-built-in-functions}

BLOB_TO_TEXT と TEXT_TO_BLOB の行は第 1 引数のデータを基準にしています。表に専用の列がない BLOB と CLOB の対応状況や、必須の charset 引数は各関数の節で確認してください。

| |Short|Integer|Long|Float|Double|Varchar|Text|Ipv4|Ipv6|Datetime|Binary|
|--|--|--|--|--|--|--|--|--|--|--|--|
|ABS|o|o|o|o|o|x|x|x|x|x|x|
|ADD_TIME|x|x|x|x|x|x|x|x|x|o|x|
|APPROX_PERCENTILE / APPROX_MEDIAN / APPROX_P05 / APPROX_P10 / APPROX_P90 / APPROX_P95|o|o|o|o|o|x|x|x|x|x|x|
|AREA|o|o|o|o|o|x|x|x|x|x|x|
|AVG|o|o|o|o|o|x|x|x|x|x|x|
|BITAND / BITOR|o|o|o|x|x|x|x|x|x|x|x|
|BLOB_TO_TEXT|x|x|x|x|x|x|x|x|x|x|o|
|COUNT|o|o|o|o|o|o|x|o|o|o|x|
|CUME_DIST|o|o|o|o|o|x|x|x|x|x|x|
|DATE_TRUNC|x|x|x|x|x|x|x|x|x|o|x|
|DECODE|o|o|o|o|o|o|x|o|x|o|x|
|FIRST / LAST|o|o|o|o|o|o|x|o|o|o|x|
|FROM_TIMESTAMP|o|o|o|o|o|x|x|x|x|x|x|
|FROM_UNIXTIME|o|o|o|o|o|x|x|x|x|x|x|
|GROUP_CONCAT|o|o|o|o|o|o|x|o|o|o|x|
|INSTR|x|x|x|x|x|o|o|x|x|x|x|
|LEAST / GREATEST|o|o|o|o|o|o|x|x|x|x|x|
|LENGTH|x|x|x|x|x|o|o|x|x|x|o|
|LOWER|x|x|x|x|x|o|x|x|x|x|x|
|LPAD / RPAD|x|x|x|x|x|o|x|x|x|x|x|
|LTRIM / RTRIM|x|x|x|x|x|o|x|x|x|x|x|
|MAX|o|o|o|o|o|o|x|o|o|o|x|
|MEDIAN|o|o|o|o|o|x|x|x|x|x|x|
|MIN|o|o|o|o|o|o|x|o|o|o|x|
|MODE|o|o|o|o|o|x|x|x|x|x|x|
|NVL|x|x|x|x|x|o|x|o|x|x|x|
|P05 / P10 / P90 / P95|o|o|o|o|o|x|x|x|x|x|x|
|PERCENTILE_CONT / PERCENTILE_DISC|o|o|o|o|o|x|x|x|x|x|x|
|QUANTILE|o|o|o|o|o|x|x|x|x|x|x|
|REGEXP_LIKE|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_INSTR|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_SUBSTR|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_REPLACE|x|x|x|x|x|o|x|x|x|x|x|
|SLOPE|o|o|o|o|o|x|x|x|x|x|x|
|TOP_K|o|o|o|o|o|x|x|x|x|x|x|
|ROUND|o|o|o|o|o|x|x|x|x|x|x|
|ROWNUM|o|o|o|o|o|o|o|o|o|o|o|
|SERIESNUM|o|o|o|o|o|o|o|o|o|o|o|
|STDDEV / STDDEV_POP|o|o|o|o|o|x|x|x|x|x|x|
|SUBSTR|x|x|x|x|x|o|x|x|x|x|x|
|SUBSTRING_INDEX|x|x|x|x|x|o|o|x|x|x|x|
|SUM|o|o|o|o|o|x|x|x|x|x|x|
|SYSDATE / NOW|x|x|x|x|x|x|x|x|x|x|x|
|TO_CHAR|o|o|o|o|o|o|x|o|o|o|x|
|TO_DATE / TO_DATE_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TEXT_TO_BLOB|x|x|x|x|x|o|o|x|x|x|x|
|TO_HEX|o|o|o|o|o|o|o|o|o|o|o|
|TO_INET_STR|x|x|x|x|x|x|x|o|x|x|x|
|TO_IPV4 / TO_IPV4_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_IPV6 / TO_IPV6_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_NUMBER / TO_NUMBER_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_TIMESTAMP|x|x|x|x|x|x|x|x|x|o|x|
|TRUNC|o|o|o|o|o|x|x|x|x|x|x|
|TS_CHANGE_COUNT|o|o|o|o|o|x|x|o|o|o|x|
|UNIX_TIMESTAMP|x|x|x|x|x|x|x|x|x|o|x|
|UPPER|x|x|x|x|x|o|x|x|x|x|x|
|VARIANCE / VAR_POP|o|o|o|o|o|x|x|x|x|x|x|
|YEAR / MONTH / DAY|x|x|x|x|x|x|x|x|x|o|x|
|ISNAN / ISINF|o|o|o|o|o|x|x|x|x|x|x|


<a id="json-related-function"></a>
## JSON 関連関数 {#json-functions}

温度がない列を他のデータで補う前に、**パスが存在しない場合の動作**を選びます。`JSON_EXTRACT` で存在しないキーを指定すると `ERR-00501` が発生します。同じ場合に `JSON_EXTRACT_STRING` と数値抽出関数は NULL を返します。パスの有無を調べるには `JSON_TYPEOF` を使います。以下の `jsontbl` の例では 4 行目に `name` キーがないため、`None` と表示されます。

JSON オブジェクト内の真偽値を `JSON_EXTRACT` で取り出すと、`true` または `false` という文字列になります。`JSON_IS_VALID` は文書が有効かどうかを数値の 1 と 0 で示します。

| 関数名 | 説明 | 備考 |
|--|--|--|
|JSON_EXTRACT(JSON column name, 'json path')| 値を文字列型で返します。<br>値がなければ ERROR を返します。| JSON オブジェクトと配列は文字列に変換して返します。<br>文字列はそのまま返します。<br>数値は文字列に変換します。<br>真偽値は `true` または `false` を返します。|
|JSON_EXTRACT_DOUBLE(JSON column name, 'json path')|64 ビットの double 値を返します。<br>値がなければ NULL を返します。|オブジェクトと配列は NULL を返します。<br>文字列は変換可能であれば変換し、変換できなければ NULL を返します。<br>数値は 64 ビット浮動小数点数を返します。<br>真偽値の true は 1.0、false は 0.0 を返します。|
|JSON_EXTRACT_INTEGER(JSON column name, 'json path')|64 ビット整数を返します。<br>値がなければ NULL を返します。|オブジェクトと配列は NULL を返します。<br>文字列は変換可能であれば変換し、変換できなければ NULL を返します。<br>数値は 64 ビット整数を返します。<br>真偽値の true は 1、false は 0 を返します。|
|JSON_EXTRACT_STRING(JSON column name, 'json path')| 値を文字列型で返します。<br>値がなければ NULL を返します。<br>矢印演算子（→）と同じ結果を返します。| JSON オブジェクトと配列は文字列に変換して返します。<br>文字列はそのまま返します。<br>数値は文字列に変換します。<br>真偽値は `true` または `false` を返します。|
|JSON_SET(json_doc, path, scalar)|指定パスに SQL スカラー値を JSON スカラーとして保存した新しい JSON ドキュメントを返します。| - `path` は完全な JSONPath を使用します。<br> - `NULL` 値は JSON の `null` として保存します。<br> - オブジェクトのパスのみサポートします。|
|JSON_SET_JSON(json_doc, path, json_text)|指定したパスに JSON 文字列をオブジェクトまたは配列のサブツリーとして保存した新しい JSON 文書を返します。| `path` には完全な JSONPath を使います。<br>第 3 引数が SQL `NULL` なら結果も SQL `NULL` です。<br>不正な JSON 文字列はエラーになります。|
|JSON_REMOVE(json_doc, path)|指定パスのメンバーまたはサブツリーを削除した新しい JSON ドキュメントを返します。| - `path` は完全な JSONPath を使用します。<br> - 存在しないパスは何も変更しません。<br> - `JSON_REMOVE(..., '$')` は許可しません。|
|JSON_IS_VALID('json string')|JSON 文字列が正しい形式かを確認します。|0 は偽、1 は真を表します。|
|JSON_TYPEOF(JSON column name, 'json path')|値の型を返します。|None はキーなし<br>Object はオブジェクト<br>Integer は整数<br>Real は浮動小数点数<br>String は文字列<br>True/False は真偽値<br>Array は配列<br>Null は NULL|

```sql
Mach> CREATE LOG TABLE jsontbl (name VARCHAR(20), jval JSON);
Created successfully.

Mach> INSERT INTO jsontbl VALUES('name1', '{"name":"test1"}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name2', '{"name":"test2", "value":123}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name3', '{"name":{"class1": "test3"}}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name4', '{"myarray": [1, 2, 3, 4]}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name5', '{"name":"error"');
[ERR-02233: Error occurred at column (2): (Error in json load.)]

Mach> SELECT name, JSON_EXTRACT_STRING(jval, '$.name') FROM jsontbl;
name                  JSON_EXTRACT_STRING(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 {"class1": "test3"}
name2                 test2
name1                 test1
[4] row(s) selected.

Mach> SELECT name, JSON_EXTRACT_INTEGER(jval, '$.myarray[1]') FROM jsontbl;
name                  JSON_EXTRACT_INTEGER(jval, '$.myarray[1]')
--------------------------------------------------------------------
name4                 2
name3                 NULL
name2                 NULL
name1                 NULL
[4] row(s) selected.

Mach> SELECT name, JSON_TYPEOF(jval, '$.name') FROM jsontbl;
name                  JSON_TYPEOF(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 None
name3                 Object
name2                 String
name1                 String
[4] row(s) selected.
```


<a id="json-operator"></a>
## JSON 演算子 {#json-operators}

`->` 演算子は JSON データのオブジェクトへのアクセスに使用します。

JSON_EXTRACT_STRING 関数と同じ結果を返します。

```sql
json_col -> 'json path'
```

JSON 列のメンバー値には、JSONPath を使用する `->` 演算子とドットの省略構文でアクセスできます。

```sql
-- JSONPathの矢印構文
jval->'$.sensor.temperature'

-- JSONドット省略構文
jval.sensor.temperature
```

2 つの式は同じ JSON 値を取得します。従来の `->` 演算子も引き続き使用できます。ドット構文を使うと同じ値をより短く表現できます。

```sql
Mach> SELECT name, jval->'$.name' FROM jsontbl;
name                  JSON_EXTRACT_STRING(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 {"class1": "test3"}
name2                 test2
name1                 test1
[4] row(s) selected.

Mach> SELECT name, jval->'$.myarray[1]' FROM jsontbl;
name                  JSON_EXTRACT_INTEGER(jval, '$.myarray[1]')
--------------------------------------------------------------------
name4                 2
name3                 NULL
name2                 NULL
name1                 NULL
[4] row(s) selected.

Mach> SELECT name, jval->'$.name.class1' FROM jsontbl;
name                  jval->'$.name.class1'
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 test3
name2                 NULL
name1                 NULL
[4] row(s) selected
```

### JSONPath の矢印構文 {#jsonpath-arrow-syntax}

矢印構文は JSONPath 文字列を使用します。

```sql
jval->'$.name'
jval->'$.sensor.temperature'
jval->'$.items[0].name'
```

角括弧で JSON キーを直接指定することもできます。キー名にドット（`.`）を含む場合は角括弧構文を使用します。

```sql
-- キー名がa.bの場合
jval->'$["a.b"]'
jval->'$[a.b]'

-- 複数階層のキーを角括弧で指定
jval->'$[Plant1][Line1][Temperature]'

-- ドットを含む1つのキー名
jval->'$[Plant1.Line1.Temperature]'
```

`$[Plant1.Line1.Temperature]` は、`Plant1.Line1.Temperature` という 1 つのキーを検索します。`Plant1`、`Line1`、`Temperature` を順にたどるには `$[Plant1][Line1][Temperature]` または `$.Plant1.Line1.Temperature` を使います。

キー名に特殊文字やドットを含む場合は、次のように引用符付きの角括弧構文を推奨します。

```sql
jval->'$["a.b"]["c.d"]["e.f"]'
```

次の構文はサポートしません。

```sql
jval->'$."a.b"'
```

### JSON ドット省略構文 {#json-dot-shorthand}

JSON 列の後にメンバー名を付けて JSON 値を参照できます。

```sql
-- 単一メンバー
jval.name

-- 入れ子のメンバー
jval.sensor.temperature

-- 配列の添字
jval.items[0].name

-- 特殊文字を含むキー
jval.items[0]."product-id"
```

ドット構文で二重引用符で囲んだキーは、大文字小文字と特殊文字をそのまま保持します。

```sql
SELECT name, jval."Camel-Key", jval.items[0]."product-id"
  FROM jsontbl
 ORDER BY name;
```

### WHERE 句での型比較 {#type-comparison-in-where}

JSON メンバーのアクセス結果は参照時に文字列のように表示されます。ただし、`WHERE` 句で数値型の値と比較すると、JSON 値を数値として解析し、数値比較を行います。

```sql
SELECT name
  FROM jsontbl
 WHERE jval->'$.value' > 100
 ORDER BY name;

SELECT name
  FROM jsontbl
 WHERE jval.value BETWEEN 10 AND 30
 ORDER BY name;

SELECT name
  FROM jsontbl
 WHERE jval.value IN (10, 20, 30)
 ORDER BY name;
```

次の比較に対応します。

- JSON integer 値と SQL integer 値の比較
- JSON real/double 値と SQL numeric 値の比較
- JSON 数値文字列と SQL numeric 値の比較
- JSON boolean 値と文字列 `'true'`、`'false'` の比較
- `=`, `<>`, `<`, `<=`, `>`, `>=`, `BETWEEN`, literal `IN (...)`

SQL integer 値との比較では JSON integer を整数として比較するため、`9007199254740992` と `9007199254740993` のように double の精度範囲を超える値も区別できます。

文字型の値との比較では、従来どおり文字列比較を行います。

```sql
SELECT name
  FROM jsontbl
 WHERE jval->'$.name' = 'test1'
 ORDER BY name;
```

数値比較で JSON 値を数値として解釈できない場合、その条件には一致せず、エラーにはなりません。通常の `VARCHAR` 列と数値の比較ポリシーは変更せず、自動数値比較は JSON メンバーアクセス式にのみ適用します。

### 名前解決規則 {#name-resolution}

通常の SQL 列名の解決は、JSON ドットの解釈より優先されます。

```sql
SELECT t.jval.name
  FROM jsontbl t;
```

上記の式は、最初に通常の列名として解決を試みます。通常の列として解決できず、`jval` が JSON 列であれば、`jval.name` を JSON メンバーへのアクセスとして扱います。

JSON ドットアクセスは、JSON 列を基点としてのみ使用できます。

```sql
-- Not supported
(jval->'$.sensor').temperature
name.member
```

### 制約 {#constraints}

次の構文はサポートしません。

- wildcard: `jval.items[*].name`
- 再帰的な探索 `jval..name`
- フィルター式 `jval.items[?(@.price > 10)]`
- 配列の負のインデックス `jval.items[-1]`
- 一重引用符で囲んだキー `jval.'product-id'`
- `jval.items->'$.name'` はドット構文と矢印構文を混在させています。
- `name.member` は JSON 以外の列にドット構文を使っています。
- `(jval->'$.sensor').temperature` は式の後にドット構文を使っています。
- 矢印演算子で引用符付きのメンバーパスを指定 `jval->'$."a.b"'`

`IN (SELECT ...)` 形式のサブクエリ `IN` では、JSON メンバー値の自動数値比較はサポートしません。リテラルの `IN (...)` を使用してください。

<a id="window-function"></a>
## ウィンドウ関数 {#window-functions}

センサーごとに昨日と今日の値を比べるには、日付順に並べます。ウィンドウ関数は元の行を残したまま、各行に前の値、次の値、順位などを表示します。同じ `name` の値 1、2、3 を `dt` 順に読み取った結果を比べてみましょう。

| 日付 | 値 | LAG で読んだ前の行 | LEAD で読んだ次の行 |
|---|---:|---:|---:|
| 1 日 | 1 | NULL | 2 |
| 2 日 | 2 | 1 | 3 |
| 3 日 | 3 | 2 | NULL |

ウィンドウ関数は SELECT 文で使います。結果で行を絞り込むときは[計算と絞り込みを 2 段階に分けて](/ja/dbms/sql/syntax/window-function-over-syntax/)ください。

### ウィンドウ関数の構文 {#window-function-syntax}

ウィンドウ関数には必ず OVER 句を含めます。

```
WINDOW_FUNCTION (ARGUMENTS) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

* WINDOW_FUNCTION はウィンドウ関数名です。
* ARGUMENTS には関数に応じて 0～N 個の引数を指定できます。
* PARTITION BY 句は指定した条件で入力をグループに分けます。省略可能です。
* `ORDER BY` はパーティション内の順序を指定します。省略できるかどうかは関数によります。例えば `NTILE` では必須です。

### ウィンドウ関数一覧 {#window-function-list}

#### LAG {#lag}

Machbase 9.0 Standard Edition では `PARTITION BY topic` に TEXT 列を直接指定できます。
[MQTT トピック別の変化量](/ja/dbms/sql/syntax/window-function-over-syntax/#mqtt-lag)

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。現在値から直前の値を引くと変化量になります。
`value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time)`
[SELECT の結果式でウィンドウ関数を使う](/ja/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

パーティションごとのウィンドウから N 行前の値を取得します。

対象行がなければ NULL を返します。

```
LAG(column_name, N) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

```sql
Mach> CREATE LOG TABLE lag_table (name varchar(10), dt datetime, value INTEGER);
Created successfully.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-01'), 1);
1 row(s) inserted.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-02'), 2);
1 row(s) inserted.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-03'), 3);
1 row(s) inserted.

-- 名前ごとにまとめ、日付順に並べて前の値を読み取ります。
Mach> SELECT name, dt, value, LAG(value, 1) OVER(PARTITION BY name ORDER BY dt) FROM lag_table;
name        dt                              value       LAG(value, 1)
---------------------------------------------------------------------------
name1       2024-01-01 00:00:00 000:000:000 1           NULL
name1       2024-01-02 00:00:00 000:000:000 2           1
name1       2024-01-03 00:00:00 000:000:000 3           2
[3] row(s) selected.
```


#### LEAD {#lead}

Machbase 9.0 Standard Edition では `PARTITION BY topic` に TEXT 列を直接指定できます。
[トピック別の前後の行と順位](/ja/dbms/sql/syntax/window-function-over-syntax/#topic-ranks)

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。次の値から現在値を引きます。最終行は次の値がないため NULL です。
`LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) - value`
[SELECT の結果式でウィンドウ関数を使う](/ja/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

パーティションごとのウィンドウから N 行後の値を取得します。

対象行がなければ NULL を返します。

```
LEAD(column_name, N) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

```sql
Mach> CREATE LOG TABLE lead_table (name varchar(10), dt datetime, value INTEGER);
Created successfully.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-01'), 1);
1 row(s) inserted.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-02'), 2);
1 row(s) inserted.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-03'), 3);
1 row(s) inserted.

-- 名前ごとにまとめ、日付順に並べて次の値を読み取ります。
Mach> SELECT name, dt, value, LEAD(value, 1) OVER(PARTITION BY name ORDER BY dt) FROM lead_table;
name        dt                              value       LEAD(value, 1)
----------------------------------------------------------------------------
name1       2024-01-01 00:00:00 000:000:000 1           2
name1       2024-01-02 00:00:00 000:000:000 2           3
name1       2024-01-03 00:00:00 000:000:000 3           NULL
[3] row(s) selected.
```


#### NTILE {#ntile}

`NTILE(n)` はソートされた行を可能な限り均等に `n` 個のバケットへ分け、各行が属するバケット番号を返します。

```
NTILE(n) OVER ([PARTITION BY column_name] ORDER BY column_name)
```

- `n` は正の定数である必要があります。
- `OVER (...)` 内の `ORDER BY` は必須です。
- 行数を均等に分けられないときは、先頭のバケットから順に 1 行ずつ多く割り当てます。

6 つの点数を 4 グループに分ける例です。空の実習用データベースで以下の文を順番に実行します。

```sql
CREATE LOG TABLE V2RX_EXAM (user_id INTEGER, score INTEGER);
INSERT INTO V2RX_EXAM VALUES (1, 10);
INSERT INTO V2RX_EXAM VALUES (2, 20);
INSERT INTO V2RX_EXAM VALUES (3, 30);
INSERT INTO V2RX_EXAM VALUES (4, 40);
INSERT INTO V2RX_EXAM VALUES (5, 50);
INSERT INTO V2RX_EXAM VALUES (6, 60);

SELECT user_id, score, NTILE(4) OVER (ORDER BY score) AS score_band
FROM V2RX_EXAM
ORDER BY score;
```

| グループ | 点数 | 人数 |
|---:|---|---:|
| 1 | 10, 20 | 2 |
| 2 | 30, 40 | 2 |
| 3 | 50 | 1 |
| 4 | 60 | 1 |

最初の 2 グループには 1 行ずつ多く割り当てられます。実習後は自分で作成したテーブルだけを削除してください。

```sql
DROP TABLE V2RX_EXAM;
```

## 時系列の選択ウィンドウ関数 {#subsample-functions}

{{< dbms_since "v9.0.0" >}}

- [LTTB(timestamp, value, target[, gap])](/ja/dbms/sql/functions/subsample/#lttb)は三角形の面積を使って波形の変化点を選びます。gap で分けた区間の両端を保持すると、選択数が target を超えることがあります。
- [MINMAX(timestamp, value, target)](/ja/dbms/sql/functions/subsample/#minmax)は時間区間ごとに最小・最大の元の行を選びます。最初と最後の観測が必ず残るとは限りません。
- [M4(timestamp, value, target)](/ja/dbms/sql/functions/subsample/#m4)は区間の先頭、末尾、最小、最大の行を選び、重なる行は 1 回だけ残します。
- [UNIFORM(target)](/ja/dbms/sql/functions/subsample/#uniform)は値にかかわらず行の位置を均等に選びます。両端を含み、入力が target 以下なら全行を残します。
- [CADENCE(stride[, seed])](/ja/dbms/sql/functions/subsample/#cadence)は行の間隔で選択します。seed を省略したときのオフセットは 0 で、最後の行も保持します。stride が入力行数より大きい場合は先頭行だけを選びます。
- [SDT(timestamp, value, compdev)](/ja/dbms/sql/functions/subsample/#sdt)は、値の単位で指定する許容偏差を使って直線区間の観測点を減らします。既定は RESPECT NULLS で、IGNORE NULLS も指定できます。

各関数は OVER で並べ替えた入力の各行に対し、選択の有無を BOOL で返します。呼び出しの引数、範囲、NULL の規則は[BNF 全体](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。

## 基準時刻の選択 {#choose-a-reference-time}

{{< dbms_since "v9.0.0" >}}

トランザクション開始は CURRENT_TIMESTAMP、文の開始は STATEMENT_TIMESTAMP()、評価時は CLOCK_TIMESTAMP()
を使います。UTC_DATE()、UTC_TIME()、UTC_TIMESTAMP() は UTC 基準です。

[日時関数](/ja/dbms/sql/functions/datetime/#clocks)
