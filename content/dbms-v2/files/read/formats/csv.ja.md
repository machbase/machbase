---
type: dbms-v2
title: CSV を読み込む
weight: 10
toc: true
original: /ja/dbms/dfq/formats/csv/
description: ヘッダーと列の型を指定し、見当たらない行を元のファイルと行番号から探します。
nextstep: files/export/formats/csv
---

{{< dbms_since "v9.0.0" >}}

1 行に測定値を 1 件記録する場合、最初の行をデータに含めるかを決めます。`sensor.csv` の `id,v,label,day` はヘッダーです。
最初の観測値はその次の行の `1,10,sensor-1,2026-11-01` です。

| 症状 | 最初に確認する設定 |
|---|---|
| ヘッダーなしのファイルで最初の測定値が消えた | [`header=false` と `names`](#example-2) |
| 機器が `1.234,50` と出力する | [列区切りと小数点を別に指定](#example-9) |
| 入力は 5 件だが結果は 4 行 | [`view=rejects` で拒否された行を確認](/ja/dbms-v2/files/read/troubleshooting/#csv-rejected-row) |
| 空欄と NULL が同じに見える | [長さ 0 の保持と欠損値への変換](#empty-load) |

リモート CSV の構造がわかっている場合、`auto_detect=false` を指定してヘッダー、区切り文字、列の型を設定します。[リモート CSV の先頭 3 行を読む実習](/ja/dbms-v2/files/read/remote-read/ranges/#run)で範囲要求の条件を確認できます。

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms-v2/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms-v2/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

ファイル名の末尾の `s` に注意してください。`sensor.csv` には正常な入力が 5 件あり、[欠落行を探す実習](/ja/dbms-v2/files/read/troubleshooting/#csv-rejected-row)で使う `sensors.csv` にはエラーが含まれます。
基本サンプルの `id` は 1～5 で、`v` は ID の 10 倍です。ID の合計は 15、測定値の合計は 150 です。

<a id="example-1"></a>

### 1. ヘッダーと数値型を固定する {#1-set-the-header-and-numeric-types}

ヘッダーを明示して数値の合計を正確に計算します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
 'type.id=LONG',
 'type.v=LONG') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| ヘッダーと数値型を固定する | `format`, `header`, `type.id`, `type.v` | [例 1](#example-1) |
| ヘッダーなしで名前と型を指定する | `format`, `header`, `names`, `type.id`, `type.v` | [例 2](#example-2) |
| 日付形式を指定し、全件をサンプルに使用 | `format`, `type.day`, `dateformat.day`, `sample_size` | [例 3](#example-3) |
| フィールドを選び、別名に対して型を指定 | `format`, `project.key`, `project.reading`, `type.id` | [例 4](#example-4) |
| 元の列にファイル名と物理行番号を加える | `format`, `column.source_file`, `column.line_no` | [例 5](#example-5) |
| 複数ファイルを列名で結合 | `format`, `sources`, `union_by_name`, `filename` | [例 6](#example-6) |
| gzip と固定型で読む | `format`, `compression`, `type.v`, `parallel` | [例 7](#example-7) |
| メモリと戻り値の型を考慮して TEXT を指定 | `format`, `type.label`, `auto_detect`, `header` | [例 8](#example-8) |
| 小数点・桁区切りと明示型を組み合わせる | `format`, `delimiter`, `header`, `type.id`, `type.v`, `decimal_separator`, `thousands` | [例 9](#example-9) |
| NULL マーカー、引用符付き NULL、欠落フィールドを組み合わせる | `format`, `header`, `type.id`, `type.v`, `type.label`, `null_values`, `allow_quoted_nulls`, `null_padding`, `force_not_null` | [例 10](#example-10) |
| コメント・先頭行のスキップ・ヘッダーなしの型を組み合わせる | `format`, `skip`, `comment`, `header`, `names`, `all_varchar`, `type.v` | [例 11](#example-11) |

[全オプション](#all-format-options) · [エラーと対処](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules) · [バイト列の抽出](#field-bytes) · [COPY 出力からの配列復元](#read-copy-array)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## オプションを組み合わせた例 {#combine-options}

複数日分のファイルをまとめて読むときは、[列名による入力列の結合](#example-6)と取り込み文の [BY NAME](/ja/dbms-v2/sql/syntax/validate/#mapping) を区別してください。

<a id="example-2"></a>

### 2. ヘッダーなしで名前と型を指定する {#2-specify-names-and-types-without-a-header}

ヘッダーのない入力の先頭行をデータとして保持します。

```sql
SELECT id,v
FROM READ('/srv/dfq/no-header.csv', 'format=csv', 'header=false',
 'names=id,v,label,day',
 'type.id=LONG',
 'type.v=LONG') ORDER BY id LIMIT 3;
```

| id | v |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/02.sql)

<a id="example-3"></a>

### 3. 日付形式を指定して全件をサンプルに使う {#3-specify-a-date-format-and-sample-the-whole-file}

日付を文字列のままにせず、指定形式で変換します。

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'sample_size=-1') LIMIT 3;
```

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/03.sql)

<a id="example-4"></a>

### 4. フィールドを選び、別名に対して型を指定する {#4-select-fields-and-set-types-for-their-aliases}

CSV/TSV の type には元の入力列名を使い、project で出力の別名を指定します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'project.key=id',
 'project.reading=v',
 'type.id=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/04.sql)

<a id="example-5"></a>

### 5. 元の列にファイル名と物理行番号を加える {#5-add-the-file-name-and-physical-line-to-the-original-columns}

引用内の改行やヘッダーにより、論理行番号と物理行番号は異なることがあります。

```sql
SELECT id,source_file,line_no
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'column.source_file=meta.source',
 'column.line_no=meta.csv.start_line') LIMIT 3;
```

| id | source_file | line_no |
| --- | --- | --- |
| 1 | /srv/dfq/sensor.csv | 2 |
| 2 | /srv/dfq/sensor.csv | 3 |
| 3 | /srv/dfq/sensor.csv | 4 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/05.sql)

<a id="example-6"></a>

### 6. 複数ファイルを列名で結合する {#6-combine-files-by-column-name}

source と sources は併用しないでください。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=csv', 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv',
 'union_by_name=true',
 'filename=true') ;
```

| N | TOTAL |
| --- | --- |
| 10 | 300 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/06.sql)

<a id="example-7"></a>

### 7. 固定した型で gzip を読み込む {#7-read-gzip-files-with-fixed-types}

圧縮入力の解釈と数値型を指定し、逐次実行します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv.gz', 'format=csv', 'compression=gzip',
 'type.v=LONG',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/07.sql)

<a id="example-8"></a>

### 8. メモリと戻り値の型を考慮して TEXT を指定する {#8-choose-text-based-on-memory-and-the-return-type}

明示した TEXT は自動判別より優先します。LENGTH はバイト数です。

```sql
SELECT id,LENGTH(label) AS BYTES
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.label=TEXT',
 'auto_detect=false',
 'header=true') LIMIT 3;
```

| id | BYTES |
| --- | --- |
| 1 | 8 |
| 2 | 8 |
| 3 | 8 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/08.sql)

<a id="example-9"></a>

### 9. 小数点・桁区切りと明示型を組み合わせる {#9-combine-decimal-and-thousands-separators-with-explicit-types}

`locale.csv` の先頭の測定データは `1;1.234,50` です。セミコロンで ID と値を分け、`1.234,50` を 1234.50 として読みます。
桁区切りは 3 桁ずつそろえてください。`decimal_separator=,` ではカンマの後に空白や改行を入れないでください。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/locale.csv',
 'format=csv',
 'delimiter=;',
 'header=true',
 'type.id=LONG',
 'type.v=DOUBLE',
 'decimal_separator=,',
 'thousands=.');
```

| N | TOTAL |
| --- | --- |
| 2 | 3234.75 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-v2/dfq/csv/09.sql)

<a id="example-10"></a>

### 10. NULL マーカー、引用符付き NULL、欠落フィールドを組み合わせる {#10-combine-null-markers-quoted-nulls-and-missing-fields}

1 行目の `NULL` は指定したマーカーと一致します。2 行目の `"NULL"` にも `allow_quoted_nulls=true` の指定により同じマーカーが適用されます。
3 行目は末尾の `label` フィールドがないので `null_padding=true` で補います。いずれも SQL NULL になります。フィールド自体が空の[空文字列の実習](/ja/dbms-v2/files/read/formats/csv/#empty-load)と比べてください。

```sql
SELECT id,label
FROM READ('/srv/dfq/nulls.csv',
 'format=csv',
 'header=true',
 'type.id=LONG',
 'type.v=LONG',
 'type.label=TEXT',
 'null_values=NULL',
 'allow_quoted_nulls=true',
 'null_padding=true',
 'force_not_null=id') ORDER BY id;
```

| id | label |
| --- | --- |
| 1 | NULL |
| 2 | NULL |
| 3 | NULL |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/10.sql)

<a id="example-11"></a>

### 11. コメント・先頭行のスキップ・ヘッダーなしの型を組み合わせる {#11-combine-comments-skipped-lines-and-types-without-a-header}

物理的な先頭行を飛ばし、コメント行を除きます。他の列は文字列で読み、v だけを明示的な LONG に固定します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/comments.csv',
 'format=csv',
 'skip=1',
 'comment=#',
 'header=false',
 'names=id,v,label',
 'all_varchar=true',
 'type.v=LONG');
```

| N | TOTAL |
| --- | --- |
| 2 | 30 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/csv/11.sql)

## 時刻列の読み込み {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

現地の予約日時は `LOCAL_TIMESTAMP` で読みます。時差付きの測定値には DATETIME を指定します。

[列の型指定](/ja/dbms-v2/files/read/read-options/#file90)

### COPY と READ で精度を確認 {#check-precision-with-copy-and-read}

Standard Edition でサーバーが書き込める未使用のパスを両方の文に指定します。

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.csv' FORMAT CSV;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.csv', 'format=csv',
    'header=true','type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[形式別の保存型](/ja/dbms-v2/files/export/types/#file90)

上のファイルで真の行だけを選択します。合計する場合は BOOLEAN を INTEGER に変換します。

```sql
SELECT b, d, t FROM READ('source=/tmp/mb90_round.csv','header=true',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME') WHERE b;
```

## 空フィールドの保存 {#empty-load}

{{< dbms_since "v9.0.0" >}}

[empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv) · [empty.sql](/assets/dbms-9.0/dfq/validation/empty.sql)

空の実習用スキーマで実行します。2 行目はカンマの後が空で、3 行目は引用符で囲まれた空文字列です。両方とも長さ 0 で、`IS NULL` は偽です。

```csv
id,label
1,
2,""
3,abc
```

```sql
SELECT id, label, LENGTH(label), label IS NULL
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;
```

### 空文字列を保持する {#preserve-empty-strings}

```sql
CREATE TRANSACTION TABLE ZZ_BIM_CSV (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_BIM_CSV
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_BIM_CSV;
SELECT ID, LENGTH(LABEL), LABEL IS NULL FROM ZZ_BIM_CSV ORDER BY ID;
```

```sql
SELECT ID FROM ZZ_BIM_CSV WHERE LENGTH(LABEL) = 0 ORDER BY ID;
SELECT ID FROM ZZ_BIM_CSV WHERE LABEL IS NULL ORDER BY ID;
```

新しく作成した TRANSACTION テーブルには全 3 行が入り、`COUNT(LABEL)=3`、長さは 0、0、3 です。長さ 0 の ID は 1 と 2 で、NULL の行はありません。

### 空欄を欠損値とする場合 {#treat-blanks-as-missing-values}

空欄が欠損を表す場合にだけ、2 つのオプションを併用します。結果は 3 行で `COUNT(LABEL)=1` です。ID 1 と 2 は NULL になります。

```sql
CREATE TRANSACTION TABLE ZZ_MISSING (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_MISSING
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
                   'null_values=""', 'allow_quoted_nulls=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_MISSING;
SELECT ID FROM ZZ_MISSING WHERE LABEL IS NULL ORDER BY ID;
```

特定の列だけ変換するには SELECT 式を使います。

```sql
SELECT id, CASE WHEN LENGTH(label) = 0 THEN NULL ELSE label END AS label
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;
```

### 空の値を保存できない場合 {#when-the-target-cannot-store-empty-values}

同じファイルを LOG で検証すると 2 件が `EMPTY_UNSUPPORTED` で拒否されます。1 件は通過しますが、検証のみなので保存は 0 件です。

```sql
CREATE LOG TABLE ZZ_LOG (ID LONG, LABEL VARCHAR(16));
VALIDATE INSERT INTO ZZ_LOG
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT SELECT_ROW, COLUMN_NAME, VALUE_KIND, REASON, HINT
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

[TRANSACTION](/ja/dbms-v2/tables/transaction/table-structure-schema/#empty-values) · [VALIDATE COPY](/ja/dbms-v2/ingestion/validate-load/)

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](/ja/dbms-v2/files/read/#binary-lab)の専用ファイルを用意し、`TO_HEX` でバイト列を確認します。

```sql
SELECT TO_HEX(id), TO_HEX(s)
FROM READ(
    '/srv/dfq/binary/samples/tokens.csv', 'format=csv', 'header=true',
    'type.id=BINARY', 'type.s=VARBINARY'
);
```

NULL オプションを先に適用します。引用符とエスケープを含み、区切りと行末は除きます。`001` は `303031`、`"a""b"` は `226122226222` です。

UTF-8 はトークンを直接読みます。CP949、Latin-1、UTF-16 は解釈した原文を同じ文字セットに再エンコードします。UTF-16 では入力のバイト順を保ちます。
同じ文字を複数の方法で表現できる場合、バイト列が元と異なることがあります。

## COPY で保存した数値配列を読む {#read-copy-array}

この節の入力は `/srv/dfq` の基本センサーサンプルと異なります。次の COPY 例で `/srv/export` に配列ファイルを作成してから進んでください。
[数値配列の保存と復元](/ja/dbms-v2/files/export/formats/csv/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/csv/12.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'header=true',
 'names=id,v,label,day');
```

`INVALID_OPTION` が想定されます。names は header=false と併用します。ヘッダーがある場合は元の列名を使うか、ヘッダーをデータとして読む設定を明示してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/csv/13.sql)

列数が合わない場合や値の変換に失敗した場合は[欠落行の元の行番号を探す手順](/ja/dbms-v2/files/read/troubleshooting/#csv-rejected-row)で `view=rejects` を確認してください。

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `parallel` | auto | auto,true,false | 指定できる組み合わせは下記を参照 |
| `threads` | 未指定 | 1~32 | ワーカー数の上限。形式によっては逐次実行 |
| `header` | 自動検出をオフにした場合は true | true / false | 最初の論理レコードをヘッダーとして使用。[自動検出規則](#automatic-detection-quoting-and-null-rules)を参照 |
| `names` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 元の順序に従って出力列名を指定します。 |
| `delimiter` | カンマ | 形式別の規則を参照 | 区切り文字 1 文字。TSV はタブ固定 |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | 入力文字を厳密にデコードします。 |
| `null_values` | 空リスト | CSV の引用規則を使うカンマ区切りのリスト | 完全一致で判定する引用符なしの NULL マーカーの一覧 |
| `type.*` | 未指定 | string,int64,uint64,float64,bool,int16,int32,uint16,uint32,float32,VARCHAR,LONG,BIGINT,ULONG,UBIGINT,SHORT,SMALLINT,INTEGER,INT,USHORT,USMALLINT,UINTEGER,FLOAT,REAL,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,date,datetime,TIMESTAMP,TIME,TEXT | 列ごとの SQL 型。`*` に列名を指定 |
| `auto_detect` | true | true / false | ヘッダー、区切り、型を推論します。 |
| `all_varchar` | false | true / false | 推定した型の代わりに VARCHAR を使います。明示した型が優先されます。 |
| `sample_size` | 20480 | 形式別の規則を参照 | 正のレコード数、または-1（全件）。 |
| `quote` | 二重引用符 | 形式別の規則を参照 | 引用文字。空値で引用を無効にします。 |
| `escape` | 二重引用符 | 形式別の規則を参照 | エスケープ文字。空値で無効にします。 |
| `dateformat` | 未指定 | 形式別の規則を参照 | 共通の日付解釈形式。 |
| `dateformat.*` | 未指定 | 形式別の規則を参照 | 列ごとの日付形式。共通形式より優先します。 |
| `timestampformat.*` | 未指定 | 形式別の規則を参照 | 列ごとの時刻形式。 |
| `timestampformat` | 未指定 | 形式別の規則を参照 | 共通の時刻解釈形式。 |
| `timezone` | UTC | 形式別の規則を参照 | UTC または数値の時差。地域名は指定不可 |
| `auto_type_candidates` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 型推論の候補群。文字列フォールバックは別に扱います。 |
| `on_error` | error | error,skip | 完全な行で回復可能な変換エラーを処理します。破損全体を無視する設定ではありません。 |
| `null_padding` | false | true / false | 不足する末尾フィールドを SQL NULL で埋めます。 |
| `allow_quoted_nulls` | false | true / false | 引用フィールドにも NULL マーカーを適用します。 |
| `force_not_null` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 値が NULL マーカーと一致しても NULL にしない列 |
| `decimal_separator` | . | 形式別の規則を参照 | 数値の小数点文字。 |
| `thousands` | 未指定 | 形式別の規則を参照 | 数値の桁区切り文字。 |
| `comment` | 未指定 | 形式別の規則を参照 | 引用の外の物理行で、コメントを開始する文字。 |
| `skip` | 0 | 0~9223372036854775807 | ヘッダー検出前に飛ばす物理行数。 |
| `strict_mode` | true | true / false | 不正な引用を厳密に処理します。 |
| `compression` | auto | auto,none,gzip,zstd | 外側のファイル圧縮形式。 |
| `sources` | 未指定 | カンマ区切りのリスト。必要に応じて二重引用符を使用 | 順序付きのファイルリスト。位置引数のパスや `source` との併用不可 |
| `union_by_name` | false | true / false | 複数入力の列の対応付け。形式ごとの制約を確認 |
| `filename` | false | true / false | 元のファイル名の列を追加 |

[READ の共通オプション](/ja/dbms-v2/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms-v2/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

- ヘッダーがない場合は `header=false` と `names` を併用します。
- `type.*` の `*` に元の入力列名を指定します。指定した型は `all_varchar` と自動推論より優先されます。
- `auto_detect=true` では未指定のヘッダー、区切り文字、型を推定します。自動検出をオフにすると `header` のデフォルトは true です。
- 日付形式は列ごとの指定が共通の形式より優先されます。実行中に自動で型を拡張することはありません。

[複数ファイル](/ja/dbms-v2/files/read/multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。
glob は通常パスでのみ使用できます。ヘッダー名で列を揃えるには `header=true` と `union_by_name=true` を指定します。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

オプションはそれぞれ `'名前=値'` の形式で渡します。設定用の JSON オブジェクト `config=JSON` は使用できません。`DATA`、`_META`、`_REFS`、`DETAILS`、`config_schema` の結果に JSON が含まれる場合があります。

- `columns` は `mode=data` の出力形式を選びます。`list` と `schema` はファイル形式の構造を示します。
- `elements`、`nodes`、`raw` には `columns` を指定できません。
- `row` は選択した `target` における元の親の番号で、`field` は元の値のパスです。`native` データには `field` は使えません。
- 保存されたファイル自体をバイト列として読み込むときは、`row`、`field`、`format`、`profile`、CSV オプション、`time`、`axis`、`canonical_json` を省きます。

引用するフィールドはデフォルトで二重引用符で囲み、内部の二重引用符は 2 つ重ねます。空白を取り除く `trim` と行を飛ばす `skip_rows` は登録されていません。
物理行を除外するには `skip`、コメントを除外するには `comment` を指定します。

| 推論された入力 | SQL の結果 |
|---|---|
| string | サイズに応じて VARCHAR または TEXT |
| int64 / uint64 | LONG / ULONG |
| float64 | DOUBLE |
| bool | INTEGER の 0 または 1 |

LONG の最小値（`INT64_MIN`）と ULONG の最大値（`UINT64_MAX`）は、それぞれ SQL NULL の予約値です。通常のクエリやフィールドの選択で `NATIVE_VALUE_UNREPRESENTABLE` が発生する場合があります。`envelope` での 10 進文字列の表現と[結果サイズ・リソースの制限](/ja/dbms-v2/files/read/operations/)を確認してください。

## 自動検出、引用符、NULL の詳細な規則 {#automatic-detection-quoting-and-null-rules}

指定していない区切り文字、ヘッダー、型は auto_detect で推定します。auto_detect=false での既定の区切り文字は CSV ではカンマ、TSV ではタブです。
sample_size はレコード数で、既定値は 20,480、-1 は全件です。非圧縮入力でサンプル数を限定する場合は先頭、中央、末尾から取得します。
サンプルになかった長い値や別の型が実行中に現れても自動で型を昇格しません。

encoding=auto は BOM があれば UTF-8/UTF-16 を選び、なければ厳密な UTF-8 として解釈します。CP949 と Latin-1 は明示してください。
引用内の区切り文字、改行、重ねた二重引用符はセルの一部です。quote と escape には ASCII 文字またはバックスラッシュを指定し、空値でその処理を無効にします。
strict_mode=false でも、すべての壊れたレコード境界を修復するわけではありません。

null_values は既定では空のリストで、引用符なしのマーカーに適用します。引用符で囲んだ空文字列は SQL NULL と区別します。allow_quoted_nulls は引用符付きのフィールド内にもマーカーを適用します。
force_not_null は存在する値の NULL マーカーによる変換を防ぎますが、null_padding が補った欠落値には適用されません。

on_error=skip は境界を特定できる行で列数や値の変換に問題があると、その行をスキップします。エンコーディング、閉じていない引用符、I/O、リソース、キャンセルのエラーは回避できません。
mode=inspect と view=rejects で ROW、START_LINE、COLUMN_NAME、CODE、MESSAGE、RAW_PREFIX_HEX などの診断を取得できます。
このクエリでは過去の実行結果を表示するのではなく、ファイルを読み直します。

文字列のサンプルが UTF-8 で 32 KiB を超えると、自動的に TEXT を選択します。VARCHAR の明示指定と all_varchar は VARCHAR の上限を維持し、明示的な TEXT が優先されます。
TEXT 1 セルの上限 64 MiB とは別に、CSV・TSV の 1 レコードはデコード後の全フィールドと各フィールドの終端 1 バイトを合わせて 64 MiB 以下である必要があります。
そのため、1 フィールドだけでもデータに 64 MiB 全部は使えません。

## 名前のないヘッダーフィールド {#empty-header-names}

ヘッダーの空欄は位置を維持し、1 から数えた列位置に応じて `cN` を付けます。例えば `year,,unit,` の列名は `year,c2,unit,c4` です。
既存名と大文字・小文字を区別せずに比較し、重複すれば `c2_2`、`c2_3` の順で一意な名前にします。SELECT と `type.<列名>` にこの名前を使用します。
[リモート実習](/ja/dbms-v2/files/read/remote-read/)で生成した `/tmp/dfq-read-lab/sql/http.sql` で確認してください。

<a id="dfe--copy"></a>

## 出力ファイルを読み直す {#read-the-exported-file-back}

[COPY → CSV](/ja/dbms-v2/files/export/formats/csv/) · [DFQ と DFE によるファイル変換](/ja/dbms-v2/files/export/conversion/)

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms-v2/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms-v2/files/read/extract/)
- [権限と運用](/ja/dbms-v2/files/read/operations/)
