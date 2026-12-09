---
type: docs
title: 'VECTOR'
weight: 95
toc: true
aliases:
  - /dbms-8.9/reference/sql/types/vector/
---

{{< dbms_since "v8.9.0" >}}

`VECTOR(n)` は1～65,536個の有限なFLOAT32要素を保存します。
Standard EditionのTRANSACTIONテーブルで使用します。

## 宣言と投入

```sql
CREATE TRANSACTION TABLE VECTOR_DOCS (
 ID LONG PRIMARY KEY,
 EMBEDDING VECTOR(3) PROPERTY(EMBEDDING_SPACE='documents-v1')
);
INSERT INTO VECTOR_DOCS VALUES(1,TO_VECTOR('[1,0,0]',3));
SELECT VECTOR_TO_JSON(EMBEDDING) FROM VECTOR_DOCS WHERE ID=1;
```

`EMBEDDING_SPACE` は、文書と質問に使用する埋め込みの契約を識別します。

## 値の変換と距離関数


| 式 | 結果と規則 |
|---|---|
| `TO_VECTOR(value,n)` | 数値JSONのVARCHAR/TEXT/CLOB、またはFLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | 次元のINTEGER |
| `VECTOR_NORM(v)` | L2ノルムのDOUBLE |
| `VECTOR_NORMALIZE(v)` | 同じ次元の単位ベクトル。ゼロベクトルはエラー |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1−cosine similarity。ゼロベクトルは拒否 |
| `VECTOR_DISTANCE(a,b,'L2')` | 二乗しないEuclidean距離 |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | 内積の符号を反転した値 |
| `VECTOR_TO_JSON(v)` | 数値JSONのTEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | 同じ次元のSQL ARRAY。ARRAY宣言の上限は n≤65536 |

いずれの距離でも小さい値が上位です。距離関数の第三引数は `'L2'` のように文字列です。入力の次元は一致していなければならず、NaN/Infinity、不正な数値JSON、範囲の超過は拒否します。JSONまたは固定VECTOR列の短い入力は後ろを0で埋めますが、次元の超過はエラーです。JSONのNULL要素は0に補正し、列全体のSQL NULLとゼロベクトルは区別します。SDKの要素NULLの方針は言語ごとに異なります。

`TO_VECTOR` は自動的な正規化を行いません。同じモデル、revision、前処理、正規化の方針を文書と質問に適用してください。SPACEはこの契約に付ける名前であり、モデルの実行や検証の機能ではありません。同じ1024次元でも、異なるモデルのベクトルを混ぜると意味検索は壊れます。

VECTOR(4096)は保存できても、SQLのDOUBLE[4096]にCASTすることはできません。大きなベクトルはnative SDKの結果、または `VECTOR_TO_JSON(V)` のTEXTとして読みます。関数への全体としてのSQL NULL入力は、その契約どおりNULLを伝播するものであり、誤った型を許容するという意味ではありません。


[検索の演習とインデックスの選択](/dbms/ai-search-graphrag/search-indexes/)

## 大きなベクトルのJSON出力

`VECTOR_TO_JSON` は、入力の次元に合わせて出力バッファを確保します。JSON表現が32 KiBを
超える大きなベクトルでも、値全体をTEXTとして返します。次元と数値の表現によって出力の長さが変わるため、
アプリケーションでは小さな固定長の文字列として受け取ってはなりません。

SQL ARRAYの要素数の制限と、VECTORの次元の制限は別物です。大きなベクトルはnative VECTORの
API、または `VECTOR_TO_JSON` で読みます。CLIの画面やアプリケーションが出力を省略して表示する
場合は、サーバーの戻り値の長さと、クライアントの表示およびバッファの制限を区別して確認します。
