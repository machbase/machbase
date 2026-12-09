---
type: docs
title: '12.7 SQL結果を入力として照会する'
weight: 70
toc: true
aliases:
  - /dbms-8.9/dfq/sql-source/
---

{{< dbms_since "v8.9.0" >}}

ファイルの代わりに、SELECTが返すTEXT/BINARYセルをREADの入力にできます。
各セルは独立した入力です。セル同士の文字列を連結して解釈することはありません。

## 小さなCSVセルから始める

同名のオブジェクトがない専用実習DBで1回実行します。

```sql
CREATE TRANSACTION TABLE DFQ_PAYLOAD(ID INTEGER PRIMARY KEY,PAYLOAD TEXT);
INSERT INTO DFQ_PAYLOAD VALUES(1,'id,v
1,10
2,20');
SELECT id,v FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD WHERE ID=1',
 'format=csv','header=true','type.id=LONG','type.v=LONG') ORDER BY id;
```

結果は(1,10)と(2,20)です。内側SELECTの元のIDが自動で出力されるわけではありません。
ファイルデータがBINARY/BLOBにある場合は、そのバイトを入力に使います。
HEX/Base64文字列からの自動復元はしません。ファイルに書き出して読み直す必要はありません。

## BINARYに保存したParquetを読む

付属の小さなParquetファイルを1つのセルに保存して再照会する独立した実習です。
ファイルが1 MiBのチャンクより小さい場合に限り、このINSERTをそのまま使ってください。
大きなファイルの各チャンクを独立したParquetファイルとして読んではいけません。
元のファイルのバイトを、セル単位で保持する必要があります。

```sql
CREATE TRANSACTION TABLE DFQ_BINARY(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_BINARY SELECT 1,_CONTENT
FROM READ('/srv/dfq/sensor.parquet','mode=raw','raw.chunk_bytes=1048576');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('SELECT PAYLOAD FROM DFQ_BINARY WHERE ID=1','format=parquet');
DROP TABLE DFQ_BINARY;
```

結果はN=5、TOTAL=150です。BINARYの元のバイトを使用し、画面のHEX文字列へ変換したり
一時Parquetファイルを作ったりしません。NPY、NPZ、MCAP、HDF5も対応する原本バイトと
formatを使います。LeRobotのディレクトリrootはこの入力方式では代替できません。

## 推論範囲と再実行

```sql
SELECT /*+ READ_INFER(r,FULL) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
SELECT /*+ READ_INFER(r,SAMPLE,100,50000) */ *
FROM READ('SELECT PAYLOAD FROM DFQ_PAYLOAD ORDER BY ID','format=csv') r;
```

既定の推論範囲は入力最大32行、論理レコードの合計最大20,480件です。NULLセルも入力行数の
上限に含めます。FULLは内側SELECTの全結果をスキーマ推論に使う指定で、すべてのpayloadの
完全性を保証するものではありません。外側WHERE/LIMITでは推論範囲を減らせないため、
入力フィルターは内側SELECTに置きます。executeではSELECTを再実行し、準備済みスキーマと
比較します。

## 許可される入力と制約

- 内側SELECTはVARCHAR/TEXT/CLOB/JSON/BINARY/BLOBの1列を返します。
- 単一SELECTまたはWITH SELECTを許可します。DML、DDL、複数文、bind、外部相関参照、
  再帰SQL source、SELECT FOR UPDATEは拒否します。
- NULLセルはスキップします。長さ0のセルには、形式ごとの空入力規則を適用します。
- CSV/TSV、JSON/JSONL、Parquet、NPY/NPZ、MCAP、HDF5 readerを使います。LeRobotディレクトリは対象外です。
- CSV/TSVのSQL入力はautoで逐次実行し、parallel=trueは拒否します。
- ファイルsnapshot/revision/filename、ファイル専用inspect、永続tokenの再照会は提供しません。
- 呼び出しユーザーのSELECT権限とcatalogを使用します。内側にファイルREADがあればファイル権限も適用します。

空の結果では自動推論できません。CSV/TSVはnames、全列のtype、headerを明示します。
エラーのSQL source row=Nは、NULLを含めた内側SELECT結果セルの1始まりの番号です。
元のIDやセル内のレコード番号ではありません。順序を再現するには内側SELECTに
安定したORDER BYを指定します。

実習後は、自分で作った`DFQ_PAYLOAD`だけを`DROP TABLE DFQ_PAYLOAD`で削除します。

## バイナリの解釈と文字セット変換

READのBINARY/BLOB入力は元のバイトです。CLIで小さなバイナリがHEX表示されても、
その表示文字列をREADに戻さないでください。UTF-8かつCAST出力上限内なら文字CASTで
デコードできますが、別の符号化ならBLOB_TO_TEXTにcharsetを明示します。
readerに対応するencodingオプションがあれば、そこに直接指定する方法もあります。

以下はParquet実習とは独立したCP949 CSVの例です。専用DBにDFQ_CP949がないときに実行し、
自分で作ったテーブルだけを最後に削除します。

```sql
CREATE TRANSACTION TABLE DFQ_CP949(ID LONG PRIMARY KEY,PAYLOAD BINARY);
INSERT INTO DFQ_CP949 VALUES(1,TEXT_TO_BLOB('id,label
1,가','CP949'));
SELECT * FROM READ(
 'SELECT BLOB_TO_TEXT(PAYLOAD,''CP949'') FROM DFQ_CP949 WHERE ID=1',
 'format=csv','header=true');
DROP TABLE DFQ_CP949;
```

結果はid=1、label=가の1行です。UTF-8に変換したTEXTをREADへ渡すため、
encoding=cp949を再適用しません。ParquetやNPYなどのバイナリ形式は文字にデコードせず、
元のBINARYで渡します。

[CASTと符号化関数](../../reference/sql/functions/functions-full/#blob_to_text)の型、
出力サイズ、NULL、符号化エラーの規則も確認してください。

## SQLセルの出所位置 {#sql-셀의-출처-위치}

出所の`identity.parent_key`は入力SQLの1始まりの行番号です。`origins[].locator`には、
入力の`sql_source_row`とセル内の`decoder_locator`を記録します。SQL NULLセルも入力番号に
含みます。SQLセルの原本位置はbest_effortで、ファイルrevisionを固定する`replay`はNULLです。
