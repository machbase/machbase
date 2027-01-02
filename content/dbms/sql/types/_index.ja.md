---
type: dbms
title: データ型の選び方
weight: 20
toc: true
description: センサーの値域と精度、装置の状態、記録時刻、繰り返し予定に合わせて型を選び、テーブルとドライバーの対応範囲を確認します。
aliases:
  - /dbms/reference/sql/types/
  - /dbms-9.0/reference/sql/types/
---

{{< dbms_since >}}

**データ型**は列の値の範囲、精度、比較や計算の方法を決めます。例えば `0012` が機器番号なら先頭の 0 を残す文字列、合計したい部品数なら整数が適しています。

エッジ装置から集めた 1 行の中にも、温度、モーターの状態、現地の作業日、測定時刻など性質の違う値が入ります。まず各値が表す意味と、欠損時の表現を決めます。

| 保存する値 | 選択肢 | 決めること |
|---|---|---|
| 装置番号、累積パルス数 | [整数](#integer-types) | 負数の有無、最大値、NULL の予約値 |
| 温度、振動 | [FLOAT·DOUBLE](#floating-point-types) | 必要な精度と許容できる丸め誤差 |
| 原価と単価 | [DECIMAL](/ja/dbms/sql/types/decimal-numeric-fixed-point/) | 全体の桁数と小数点以下の桁数 |
| 稼働中、停止、応答なし | [BOOLEAN](/ja/dbms/sql/types/boolean/) | `FALSE` と `NULL` の区別 |
| 複数チャネルの測定値 | [ARRAY](/ja/dbms/sql/types/array/) | 要素数、欠損チャネル、空配列 |
| センサーが送信した時点 | [DATETIME](#datetime) | 実際のタイムゾーンと表示用タイムゾーン |
| 生産日または繰り返しの開始時刻 | [DATE](/ja/dbms/sql/types/date/) · [TIME](/ja/dbms/sql/types/time/) | 日付と時刻を個別に使うかどうか |
| 現地の日付と時刻 | [TIMESTAMP WITHOUT TIME ZONE](/ja/dbms/sql/types/local-timestamp/) | 地域名も保存するかどうか |
| 装置設定、生のフレーム、メッセージ | [JSON](#json-type)・[BINARY](#binary)・[文字列](#string-types) | パスごとの検索、バイト列の保持、単語検索 |
| 文書検索用の埋め込み | [VECTOR](/ja/dbms/sql/types/vector/) | モデルと固定の次元数 |

列を宣言する前に[テーブル別の対応表](#supported-data-types-by-table-type)を確認してください。例は型ごとに独立しています。同名のテーブルをすでに使っている場合は、別の実習用データベースを用意します。

保存する値の範囲と精度に合わせて型を選びます。整数の最小値や最大値など、NULL の表現用に予約された値は通常のデータには使えません。次の表の `NULL値` は内部表現です。SQL では `NULL` を入力し、`IS NULL` で判定します。

## データ型の概要 {#data-type-summary}

| 型 | サイズ | 値の範囲 | NULL 値 |
|------|------|---------|---------|
| `SHORT` | 2 バイト | -32,767～32,767 | -32,768 |
| `USHORT` | 2 バイト | 0～65,534 | 65,535 |
| `INTEGER` | 4 バイト | -2,147,483,647～2,147,483,647 | -2,147,483,648 |
| `UINTEGER` | 4 バイト | 0～4,294,967,294 | 4,294,967,295 |
| `LONG` | 8 バイト | -9,223,372,036,854,775,807～9,223,372,036,854,775,807 | -9,223,372,036,854,775,808 |
| `ULONG` | 8 バイト | 0～18,446,744,073,709,551,614 | 18,446,744,073,709,551,615 |
| `FLOAT` | 4 バイト | 32 ビット単精度浮動小数点 | 正の最大値 |
| `DOUBLE` | 8 バイト | 64 ビット倍精度浮動小数点 | 正の最大値 |
| `DECIMAL(M,D)` | 精度に応じて可変 | 10 進固定小数点。M は 1～65、D は 0～30、D≤M | 個別に管理 |
| `ARRAY` | 要素の型と個数に応じて可変 | 9.0 の 1 次元数値配列。宣言上限は 1～65,536 要素 | 配列全体と個々の要素で区別 |
| `VECTOR(n)` {{< dbms_since "v9.0.0" >}} | 次元数による | 1～65,536 個の有限の FLOAT32 要素 | ベクトル全体 |
| `DATETIME` | 8 バイト | 1970-01-01～2262-04-11 (ナノ秒精度) | - |
| [BOOLEAN](/ja/dbms/sql/types/boolean/) {{< dbms_since "v9.0.0" >}} | — | TRUE, FALSE | NULL |
| [DATE](/ja/dbms/sql/types/date/) {{< dbms_since "v9.0.0" >}} | — | 0001-01-01 – 9999-12-31 | NULL |
| [TIME](/ja/dbms/sql/types/time/) {{< dbms_since "v9.0.0" >}} | — | 00:00:00 – 23:59:59.999999999 | NULL |
| [TIMESTAMP WITHOUT TIME ZONE](/ja/dbms/sql/types/local-timestamp/) {{< dbms_since "v9.0.0" >}} | — | DATE + TIME | NULL |
| `VARCHAR(n)` | 可変長 | 最大 n バイト（LOG の宣言範囲は 1～32,767） | - |
| `IPV4` | 4 バイト | 0.0.0.0～255.255.255.255 | - |
| `IPV6` | 16 バイト | 0000:...:0000 ~ FFFF:...:FFFF | - |
| `TEXT` | 可変 | 0～64MB（全文検索インデックス対応） | - |
| `BINARY` | 可変または固定 | LOG は最大 64 MB、TRANSACTION は可変長、TAG は 1～32,767 バイトの固定長 | - |
| `JSON` | 可変長 | 文書は 1～32,768 バイト、パスは 1～512 バイト | - |

---

SPLICE JOIN の装置 ID は左右で同じ型を選びます。単一キー最適化の対象は 9 種類で、整数は符号と幅も揃えます。
[同一キーに観測が集中する場合](/ja/dbms/query/joins/splice/#key-cost)

## 整数型 {#integer-types}

### 整数の結合キーを選ぶ {#integer-join-key}

装置番号に負数があるか、最大値はいくらかを確認し、NULL 予約値を除いた範囲に全 ID が収まる型を選びます。同じ識別子を保存する新規列には共通の型を使います。

既存の `LONG` や `ULONG` キーは `INTEGER` の範囲を超える場合があります。Machbase 9.0 Standard Edition の
[INTERPOLATE JOIN](/ja/dbms/query/joins/interpolate/#integer-keys) は異なる整数型のキーを直接比較できます。

### SHORT {#short}

16 ビット符号付き整数型です。保存サイズは C の `int16_t` と同じですが、最小値（-32,768）は
NULL 表現に予約されています。SQL では別名 `INT16` も使用できます。

```sql
CREATE LOG TABLE t (c1 SHORT);
INSERT INTO t VALUES (-32767);  -- 有効な最小値
INSERT INTO t VALUES (-32768);  -- NULLとして処理
SELECT COUNT(*), COUNT(c1), MIN(c1) FROM t;
```

結果は順に 2、1、−32767 です。行は 2 件ありますが、`c1` に値が入っているのは 1 件です。装置が−32768 を有効な測定値として送る場合は、より広い `INTEGER` 列を使ってください。

### USHORT {#ushort}

16 ビット符号なし整数（`uint16_t`）です。最大値（65,535）は NULL として認識されます。

### INTEGER {#integer}

32 ビット符号付き整数型です。保存サイズは C の `int32_t` と同じですが、最小値は NULL 表現に予約されています。
SQL では別名 `INT32` または `INT` も使用できます。

### UINTEGER {#uinteger}

32 ビット符号なし整数（`uint32_t`）です。

### LONG {#long}

64 ビット符号付き整数型です。保存サイズは C の `int64_t` と同じですが、最小値は NULL 表現に予約されています。
SQL では別名 `INT64` も使用できます。

### ULONG {#ulong}

64 ビット符号なし整数（`uint64_t`）です。

### 整数の格納範囲と NULL 予約値 {#integer-storage}

{{< dbms_since "v9.0.0" >}}

整数を保存するときは **格納先の型** を確認します。次はスカラー整数列に直接入力する場合です。

| 型 | 格納できる数値 | NULL の予約値 |
|---|---:|---:|
| SHORT | −32767 … 32767 | −32768 |
| INTEGER | −2147483647 … 2147483647 | −2147483648 |
| LONG | −9223372036854775807 … 9223372036854775807 | −9223372036854775808 |
| USHORT | 0 … 65534 | 65535 |
| UINTEGER | 0 … 4294967294 | 4294967295 |
| ULONG | 0 … 18446744073709551614 | 18446744073709551615 |

`SHORT` に `-32768` を入れると行は保存され、`IS NULL` に一致します。`32768` は範囲超過エラーです。
`INSERT SELECT`、`UPDATE`、`ADD COLUMN ... DEFAULT` でも格納先の範囲を確認します。[CAST](/ja/dbms/sql/functions/cast/) や [配列](/ja/dbms/sql/types/array/#array-min) では予約値への変換も失敗する場合があります。

**符号が混在する値** に注意してください。`ULONG` は負のリテラルを拒否しますが、式やバインド方法によっては `3 - 8` が大きな正数、`0 - 1` が NULL として保存されます。
負数と大きな符号なし整数を保持するには `NVL(CAST(U AS DECIMAL(20,0)), L)` のように計算前に型を揃え、結果も DECIMAL に保存します。

---

## 浮動小数点型 {#floating-point-types}

### FLOAT {#float}

C 言語の 32 ビット浮動小数点型 `float` と同じです。正の最大値は NULL として認識されます。

### DOUBLE {#double}

C 言語の 64 ビット浮動小数点型 `double` と同じです。正の最大値は NULL として認識されます。

---

## 固定小数点型 {#fixed-point-types}

### DECIMAL / NUMERIC {#decimal--numeric}

宣言した精度と小数桁数の範囲で 10 進数を正確に保存する固定小数点型です。入力値の小数桁数が宣言範囲を超えると丸めが発生する場合があるため、金額や比率を保存する場合は必要な桁数を事前に決めてください。`NUMERIC`、`DEC`、`FIXED`、`NUMBER` は `DECIMAL` の別名です。

```sql
CREATE TRANSACTION TABLE sample_invoice (
    id     LONG PRIMARY KEY,
    amount DECIMAL(18,2),
    rate   NUMERIC(7,4)
);
```

`DECIMAL` は `DECIMAL(10,0)`、`DECIMAL(M)` は `DECIMAL(M,0)` と解釈します。宣言規則、丸め、インデックス、集計、クライアントマッピングは[DECIMAL と NUMERIC 固定小数点型](/ja/dbms/sql/types/decimal-numeric-fixed-point/)を参照してください。

---

## ARRAY 型 {#array-types}

8.7 の数値配列は 1～1,024 要素の固定長です。9.0 では `TYPE[N]` のように宣言し、行ごとに 0 個から N 個までの要素を保存できます。以下の `acceleration` には最大 3 つの値が入ります。先頭の値は `acceleration[0]` です。

```sql
CREATE LOG TABLE sensor_axes (
    id INTEGER,
    location DOUBLE[2],
    acceleration FLOAT[3]
);
```

対応する要素型、NULL の区別、取り込み・参照構文、SDK 別の表現は
[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

---

## 日付/時刻型 {#date-time-types}

`TIMESTAMP` と `TIMESTAMP WITH TIME ZONE` は DATETIME として扱います。現地日時をタイムゾーンなしでそのまま保存するには `TIMESTAMP WITHOUT TIME ZONE` を明示します。TAG の `BASETIME` には DATETIME を使います。

### DATETIME {#datetime}

1970 年 1 月 1 日午前 0 時からの経過時間をナノ秒数で内部に保存します。表現範囲は 1970-01-01 00:00:00 000:000:000 から 2262-04-11 23:47:16.854:775:807 までです。

- ナノ秒単位まで処理可能
- 内部ではエポックからの経過ナノ秒数を 8 バイト整数で表します。
- 文字列表現は `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn` です。

```sql
-- 文字列からDATETIMEへ変換
SELECT TO_DATE('2024-01-15 10:30:00 000:000:000');

-- 同じ時刻を秒単位の文字列で表示
SELECT TO_CHAR(TO_DATE('2024-01-15 10:30:00', 'YYYY-MM-DD HH24:MI:SS'),
               'YYYY-MM-DD HH24:MI:SS');
```

---

## 文字列型 {#string-types}

### VARCHAR(n) {#varcharn}

可変長の文字列型です。`n` は格納可能なバイト数で、LOG での宣言範囲は 1～32,767 です。UTF-8 では文字によってバイト数が異なるため、韓国語や絵文字などを保存するときは実際のエンコードサイズを考慮して長さを決めます。例えば韓国語の `온도` は UTF-8 で 6 バイトです。ファイルの取り込み前に[取り込み先の長さを検証](/ja/dbms/ingestion/validate-load/)して、拒否される行がないか確認してください。

```sql
CREATE LOG TABLE text_label (name VARCHAR(100), description VARCHAR(1000));
```

### TEXT {#text}

VARCHAR のサイズを超える大容量テキストを保存する型で、最大 64MB を保存できます。テキスト保存のサポートと KEYWORD インデックスのサポートは別です。インデックスの使用可否はテーブルタイプによって異なります。

- LOG と Standard Edition の TRANSACTION テーブルでサポート
- LOG テーブルは KEYWORD インデックスと `SEARCH` 演算子でキーワード検索が可能
- TAG、LOOKUP、VOLATILE テーブルでは非対応

Standard Edition は TEXT 値全体の ORDER BY、GROUP BY、DISTINCT に対応します。長い値のソートや集計にはコストがかかるため、装置 ID
やエラーコードの別列も検討してください。Cluster Edition では制約が異なります。
TEXT を VARCHAR へ変更するための `MODIFY COLUMN` もサポートしません。

```sql
CREATE LOG TABLE log_table (ts DATETIME, message TEXT);
-- キーワードインデックスの作成
CREATE INDEX idx_msg ON log_table (message) INDEX_TYPE KEYWORD;
```

Machbase 9.0 Standard Edition のウィンドウ関数は `PARTITION BY` で TEXT 値の長さと全バイトを比較します。短い VARCHAR
への変換で異なるトピックが同じグループになることがあります。
[TEXT でパーティションを分ける](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition)

---

## バイナリ型 {#binary-types}

### BINARY {#binary}

{{< dbms_since "v9.0.0" >}}

`project.image=data` でフィールドを選択し、`type.image=BINARY` または `type.image=VARBINARY` でバイトを取得します。要素の計算には数値
ARRAY を使います。[フィールドのバイトを BINARY で読む](/ja/dbms/files/read/read-options/#binary-fields)

画像や文書などの非構造化バイナリデータを保存する型です。

- **LOG テーブル**は最大 64 MB の可変長の値を格納します。
- Standard Edition の **TRANSACTION テーブル**は可変長のバイナリ値を格納します。
- **TAG テーブル**は 1～32,767 バイトの固定長 `BINARY(n)` を使います。
- LOOKUP、VOLATILE テーブルでは非対応

**TAG テーブルの `BINARY(n)`**
- `X'...'`、`B'...'`、`O'...'` リテラルをサポート（小文字の接頭辞にも対応）
- 互換性のために `'0x...'` 形式もサポート
- 宣言した長さを超えると `ERR-02233` エラーが発生

---

## ネットワークアドレス型 {#network-address-types}

### IPV4 {#ipv4}

IPv4 アドレスを保存する型です。内部で 4 バイトを使用し、`"0.0.0.0"` ~ `"255.255.255.255"` の範囲を表します。

```sql
CREATE LOG TABLE access_log (ts DATETIME, src_ip IPV4, dst_ip IPV4);
INSERT INTO access_log VALUES (NOW, '192.168.0.1', '10.0.0.1');
SELECT * FROM access_log WHERE src_ip = TO_IPV4('192.168.0.1');
```

### IPV6 {#ipv6}

IPv6 アドレスを保存する型です。内部で 16 バイトを使用します。省略表記にも対応します。

- `"::FFFF:1232"` — 先頭の 0 を省略
- `"::FFFF:192.168.0.3"` — IPv4 互換表記
- `"::192.168.3.1"` は IPv4 互換表記です（非推奨）。

```sql
CREATE LOG TABLE v6_log (ts DATETIME, src_ip IPV6);
INSERT INTO v6_log VALUES (NOW, '21DA:D3:0:2F3B:2AA:FF:FE28:9C5A');
```

---

## JSON 型 {#json-type}

温度や湿度など装置ごとに異なる属性を 1 つの文書にまとめ、必要な値だけを[JSON パス](/ja/dbms/sql/functions/operators-json/)で取得できます。

- JSON 文書の最大サイズは 32,768 バイトです。
- JSON パスの最大長は 512 バイトです。
- TAG、LOG、LOOKUP、TRANSACTION テーブルでサポート
- VOLATILE テーブルでは JSON 列の作成不可
- LOOKUP テーブルの JSON 列は主キーとして使用不可

```sql
CREATE LOG TABLE sensor_data (
    ts   DATETIME,
    data JSON
);
INSERT INTO sensor_data VALUES (NOW, '{"temp":23.5,"hum":60}');
SELECT data -> '$.temp' AS temperature FROM sensor_data;
```

結果は 23.5 です。この文書で `data -> 'temp'` のようにルートを省略すると NULL になります。数値で比較するには `JSON_EXTRACT_DOUBLE(data, '$.temp')` のように型を明示した関数を使ってください。

テーブルタイプ別の JSON サポート範囲の詳細は、[JSON 型のテーブルタイプ別サポート範囲](/ja/dbms/sql/types/table-types-type-support-scope-json/)を参照してください。

---

## SQL データ型のマッピング {#sql-data-type-mappings}

Machbase のデータ型と SQL 標準型、C 型の対応関係です。

| Machbase 型 | Machbase CLI 型 | SQL 型 | C 型 | C 基本型 |
|--------------|------------------|----------|--------|------------|
| `short` | SQL_SMALLINT | SQL_SMALLINT | SQL_C_SSHORT | `int16_t` |
| `ushort` | SQL_USMALLINT | SQL_SMALLINT | SQL_C_USHORT | `uint16_t` |
| `integer` | SQL_INTEGER | SQL_INTEGER | SQL_C_SLONG | `int32_t` |
| `uinteger` | SQL_UINTEGER | SQL_INTEGER | SQL_C_ULONG | `uint32_t` |
| `long` | SQL_BIGINT | SQL_BIGINT | SQL_C_SBIGINT | `int64_t` |
| `ulong` | SQL_UBIGINT | SQL_BIGINT | SQL_C_UBIGINT | `uint64_t` |
| `float` | SQL_FLOAT | SQL_REAL | SQL_C_FLOAT | `float` |
| `double` | SQL_DOUBLE | SQL_FLOAT, SQL_DOUBLE | SQL_C_DOUBLE | `double` |
| `decimal` | SQL_DECIMAL | SQL_DECIMAL, SQL_NUMERIC | SQL_C_NUMERIC | 10 進精度を維持できる値 |
| `datetime` | SQL_TIMESTAMP | SQL_TYPE_TIMESTAMP | SQL_C_TYPE_TIMESTAMP | `char *` (YYYY-MM-DD ...) |
| `boolean` | SQL_BIT | SQL_BIT | SQL_C_BIT | SQLCHAR |
| `date` | SQL_TYPE_DATE | SQL_TYPE_DATE | SQL_C_TYPE_DATE | SQL_DATE_STRUCT |
| `time` | SQL_TYPE_TIME | SQL_TYPE_TIME | SQL_C_TYPE_TIME / SQL_C_MACHBASE_TIME_NS | SQL_TIME_STRUCT / SQLBIGINT |
| `timestamp without time zone` | SQL_TYPE_TIMESTAMP | SQL_TYPE_TIMESTAMP | SQL_C_TYPE_TIMESTAMP | SQL_TIMESTAMP_STRUCT |
| `varchar` | SQL_VARCHAR | SQL_VARCHAR | SQL_C_CHAR | `char *` |
| `ipv4` | SQL_IPV4 | SQL_VARCHAR | SQL_C_CHAR | `char *` (IP 文字列) |
| `ipv6` | SQL_IPV6 | SQL_VARCHAR | SQL_C_CHAR | `char *` (IP 文字列) |
| `text` | SQL_TEXT | SQL_LONGVARCHAR | SQL_C_CHAR | `char *` |
| `binary` | SQL_BINARY | SQL_BINARY | SQL_C_BINARY | `char *` |
| `json` | SQL_JSON | SQL_JSON | SQL_C_CHAR | `json_t` |
| [数値 ARRAY](/ja/dbms/sql/types/array/#c-sqlcli) | SQL_MACHBASE_ARRAY | 専用型 | SQL_C_MACHBASE_ARRAY | `SQL_MACHBASE_ARRAY_DESC` |
| [VECTOR](/ja/dbms/ai-search/application-integration/) | SQL_MACHBASE_VECTOR | 専用型 | SQL_C_CHAR または SQL_C_BINARY | 数値 JSON または FLOAT32 のバイト列 |

---

## テーブルタイプ別の対応データ型 {#supported-data-types-by-table-type}

| 型 | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| SHORT | O | O | O | O | O |
| USHORT | O | O | O | O | O |
| INTEGER | O | O | O | O | O |
| UINTEGER | O | O | O | O | O |
| LONG | O | O | O | O | O |
| ULONG | O | O | O | O | O |
| FLOAT | O | O | O | O | O |
| DOUBLE | O | O | O | O | O |
| DECIMAL / NUMERIC | O | O | O | O | O |
| [数値 ARRAY](/ja/dbms/sql/types/array/#add-column-support) | O | O | O | O | O |
| VECTOR (9.0) | X | X | X | X | O |
| DATETIME | O | O | O | O | O |
| BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE (9.0) | O | O | O | O | O |
| VARCHAR | O | O | O | O | O |
| IPV4 | O | O | O | O | O |
| IPV6 | O | O | O | O | O |
| TEXT | X | O | X | X | O |
| JSON | O | O | O | X | O |
| BINARY | O (固定長) | O | X | X | O |

上の表は通常の列として宣言できるかを示します。主キー、時間軸、集計対象、後から追加する列はそれぞれ制約を確認してください。例えば TAG の元データに通常の ARRAY 列は作成時に宣言できますが、`ALTER TABLE` で後から追加することはできません。

DECIMAL は 5 種類すべてのテーブルで使用できます。TRANSACTION テーブル自体は Standard Edition 用です。Cluster Edition は LOG・TAG テーブルの DECIMAL 列と DDL の伝播に対応します。


## AI ベクトル検索 {#ai-vector-search}

{{< dbms_since "v9.0.0" >}}

- [VECTOR 型](/ja/dbms/sql/types/vector/)
- [ベクトル、テキスト、Hybrid 検索](/ja/dbms/sql/syntax/search-syntax/)
- [再帰 CTE](/ja/dbms/sql/syntax/cte-syntax/#recursive-cte)

## DFQ と TEXT の SQL 演算 {#dfq-and-text-sql-operations}

{{< dbms_since "v9.0.0" >}}

READ だけでなく、Standard の TRANSACTION など通常のテーブル、VIEW、CTE でもサポートされる TEXT 文字列関数と、全長でのソート、GROUP BY、DISTINCT を使用します。LENGTH、INSTR、SUBSTR などは既存のバイトの規則を保ち、実際の空の値と SQL NULL を区別します。TEXT を含むサポート対象の文字列結果には
64 MiB の上限を適用し、CSV レコードの予算は別です。GROUP_CONCAT の 32 KiB の結果上限を、この説明で拡張することはありません。
[サポートする関数と実行例](/ja/dbms/files/read/analysis-load/)を参照してください。
