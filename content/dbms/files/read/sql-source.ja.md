---
type: dbms
title: READ で TEXT・BINARY のセルを読み込む
weight: 70
toc: true
description: テーブルの列に格納した CSV 文字列や Parquet のバイト列を、一時ファイルに書き出さずに読み込みます。
nextstep: files/read/analysis-load
aliases:
  - /dbms/dfq/sql-source/
  - /dbms-9.0/dfq/sql-source/
---

{{< dbms_since "v9.0.0" >}}

ファイルの代わりに SELECT が返す TEXT や BINARY のセルを READ の入力にできます。**1 セルが独立した 1 つの入力**です。複数セルの文字列やバイト列を自動的に連結することはありません。

| 格納した内容 | 選択する方法 |
|---|---|
| 1 セルにヘッダーと複数のデータ行を含む CSV | TEXT セルを返す内側の SELECT と `format=csv` |
| Parquet ファイル全体を格納した BINARY | 元のバイト列をそのまま渡し、`format=parquet` を指定 |
| CP949 でエンコードした文字列のバイト列 | 文字セットを明示して 1 回だけデコード |
| 1 つのファイルを複数セルに分けた断片 | 先に外部で元の順序に復元 |

{{< dbms-path "2 段階のクエリ" "内側の SELECT" "セル別に READ" "外側の SELECT" >}}

## 小さな CSV セルから始める {#start-with-a-small-csv-cell}

実習専用の DB に同名のオブジェクトがないことを確認して 1 回だけ実行します。

```sql
CREATE TRANSACTION TABLE DFQ_PAYLOAD(ID INTEGER PRIMARY KEY,PAYLOAD TEXT);
INSERT INTO DFQ_PAYLOAD VALUES(1,'id,v
1,10
2,20');
SELECT id,v FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD WHERE ID=1',
 'format=csv','header=true','type.id=LONG','type.v=LONG') ORDER BY id;
```

最初の INSERT はテーブルに **1 行**を格納します。その中の CSV にはヘッダーと**データ 2 行**があるので、外側のクエリは (1,10) と (2,20) を返します。
内側の SELECT が元の ID を自動的に出力することはありません。ファイルがすでに BINARY や BLOB にあれば、そのバイト列を入力にします。
HEX や Base64 の文字列は自動では復元しません。一度ファイルに書き出して読み直す必要はありません。

## BINARY に保存した Parquet ファイルを読み込む {#read-a-parquet-file-stored-in-a-binary-column}

次は[センサーファイル一式](/assets/dbms/ja/9.0/dfq/samples.zip)の小さな Parquet ファイルを 1 セルに格納して読み直す独立した実習です。
この INSERT をそのまま使えるのはファイルがチャンクサイズの 1 MiB より小さい場合だけです。大きなファイルのチャンクを個別の Parquet ファイルとして読み込まないでください。
元のファイル全体のバイト列を 1 セルに保持する必要があります。

```sql
CREATE TRANSACTION TABLE DFQ_BINARY(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_BINARY SELECT 1,_CONTENT
FROM READ('/srv/dfq/sensor.parquet','mode=raw','raw.chunk_bytes=1048576');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('SELECT PAYLOAD FROM DFQ_BINARY WHERE ID=1','format=parquet');
```

バイナリの実習で自分が作成したテーブルだけを削除します。

```sql
DROP TABLE DFQ_BINARY;
```

結果は N=5、TOTAL=150 です。BINARY の元のバイト列を使い、画面の HEX 文字列に変換したり、一時 Parquet ファイルを作成したりしません。
NPY、NPZ、MCAP、HDF5 でも元のバイト列と対応する format を指定します。LeRobot のデータセットのルートディレクトリはこの方式で代替できません。

## 推論範囲と再実行 {#inference-scope-and-re-execution}

```sql
SELECT /*+ READ_INFER(r,FULL) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
SELECT /*+ READ_INFER(r,SAMPLE,100,50000) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
```

既定のスキーマ推定は最大 32 入力行、論理レコード合計で最大 20,480 件です。NULL セルも入力行数の上限に含めます。FULL は内側の SELECT の全結果をスキーマ推定に使いますが、すべてのペイロードの完全性まで保証しません。
外側の WHERE や LIMIT では推定範囲が狭まらないので、フィルターは内側の SELECT に指定します。実行時には SELECT を再実行し、準備時のスキーマと比較します。

## 許可される入力と制約 {#permitted-input-and-constraints}

- 内側の SELECT は VARCHAR、TEXT、CLOB、JSON、BINARY、BLOB のいずれかの型の列を 1 つ返します。
- 単一の SELECT または WITH SELECT だけを許可します。DML、DDL、複数文、バインド変数、外側のクエリへの相関参照、再帰的な SQL ソース、SELECT FOR UPDATE は拒否されます。
- NULL セルはスキップします。長さ 0 のセルには形式ごとの空入力の規則を適用します。
- CSV/TSV、JSON/JSONL、Parquet、NPY/NPZ、MCAP、HDF5 のリーダーが対象です。LeRobot のディレクトリは対象外です。
- CSV/TSV の SQL 入力は auto で逐次実行し、parallel=true は拒否します。
- ファイルの snapshot、revision、filename、ファイル専用の inspect、永続トークンによる再取得には対応していません。
- 呼び出しユーザーの SELECT 権限とカタログを使用します。内側にファイルを読む READ があればファイル権限もそのまま適用します。

空の結果ではスキーマを自動推定できません。CSV/TSV では names、全列の type、header を明示します。エラーの SQL source row=N は、NULL を含めた内側の SELECT の結果セルに 1 から付けた通し番号です。
元の ID やセル内のレコード番号とは異なります。順序を再現するには内側の SELECT に安定した ORDER BY を指定してください。

## 2 つのファイルを 2 つのセルで渡す {#two-cells}

最初の実習の `DFQ_PAYLOAD` に ID 1 の行だけがある状態で、次の INSERT を 1 回実行します。各セルに完全な CSV が入るので、2 番目のセルもヘッダーで始まります。

```sql
INSERT INTO DFQ_PAYLOAD VALUES(2,'id,v
3,30
4,40');

SELECT COUNT(*), SUM(v)
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID',
          'format=csv','header=true','type.id=LONG','type.v=LONG');
```

| 入力 | ヘッダーを除いたデータ | 合計 |
|---|---:|---:|
| 1 番目のセル | 2 行 | 30 |
| 2 番目のセル | 2 行 | 70 |
| 両方のセルを読み込んだ結果 | 4 行 | 100 |

内側の SELECT が返すのは 2 行で、外側で集計するデータは 4 行です。2 番目のセルがヘッダーのない CSV の断片だと先頭行をヘッダーとして解釈する可能性があります。
元のファイルに復元してから同じオプションで照会してください。

実習後は、自分で作った`DFQ_PAYLOAD`だけを`DROP TABLE DFQ_PAYLOAD`で削除します。

## バイナリの解釈と文字セット変換 {#binary-input-and-character-set-conversion-options}

READ の BINARY/BLOB 入力は元のバイト列です。CLI が小さなバイナリ値を HEX で表示しても、表示文字列を READ に戻さないでください。
元データが UTF-8 で CAST の出力上限内なら文字型への CAST でデコードできます。ほかのエンコーディングでは BLOB_TO_TEXT に charset を明示します。
リーダーが encoding オプションに対応していれば、直接指定する方法もあります。

以下は Parquet 実習とは独立した CP949 CSV の例です。専用 DB に DFQ_CP949 がないときに実行し、自分で作ったテーブルだけを最後に削除します。

```sql
CREATE TRANSACTION TABLE DFQ_CP949(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_CP949 VALUES(1,TEXT_TO_BLOB('id,label
1,가','CP949'));
SELECT * FROM READ(
 'SELECT BLOB_TO_TEXT(PAYLOAD,''CP949'') FROM DFQ_CP949 WHERE ID=1',
 'format=csv','header=true');
```

文字セットの実習で自分が作成したテーブルだけを削除します。

```sql
DROP TABLE DFQ_CP949;
```

結果は id=1、label=가 の 1 行です。UTF-8 に変換済みの TEXT を READ に渡すので、再度 encoding=cp949 を適用しないでください。
Parquet や NPY などのバイナリ形式は文字にデコードせず、元の BINARY のまま渡します。

[CAST と符号化関数](/ja/dbms/sql/functions/functions-full/#blob_to_text)の型、出力サイズ、NULL、符号化エラーの規則も確認してください。

## SQL セルの元データの位置 {#find-the-source-location-for-a-sql-cell}

ソース情報の `identity.parent_key` は入力 SQL の 1 から始まる行番号です。`origins[].locator` には入力の `sql_source_row` とセル内部の `decoder_locator` が含まれます。
SQL NULL のセルも入力の通し番号に含めます。SQL セルの元の位置の整合性は best_effort で、ファイルのリビジョンを固定する `replay` は NULL です。
