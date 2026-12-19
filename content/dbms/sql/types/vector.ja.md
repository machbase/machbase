---
type: dbms
title: VECTOR と固定次元ベクトル
weight: 95
toc: true
description: 埋め込みの次元数と空間を指定します。ゼロベクトル、NULL、要素が足りない入力を区別し、距離の並べ替え方向を確認します。
aliases:
  - /dbms/reference/sql/types/vector/
  - /dbms-9.0/reference/sql/types/vector/
---

{{< dbms_since "v9.0.0" >}}

`VECTOR(n)` は Standard Edition の TRANSACTION テーブルに同じ長さの数値ベクトルを格納します。次元数 `n` の範囲は 1～65,536 で、各要素は有限の FLOAT32 値です。

検索に使う埋め込みは同じモデルと前処理で作成してください。複数チャネルの測定値のように行ごとに要素数が異なる場合や、各要素の NULL を保持したい場合は、[数値 ARRAY](/ja/dbms/sql/types/array/)を使います。

## 宣言と入力 {#declaration-and-insertion}

```sql
CREATE TRANSACTION TABLE VECTOR_DOCS (
 ID LONG PRIMARY KEY,
 EMBEDDING VECTOR(3) PROPERTY(EMBEDDING_SPACE='documents-v1')
);
INSERT INTO VECTOR_DOCS VALUES(1,TO_VECTOR('[1,0,0]',3));
SELECT VECTOR_TO_JSON(EMBEDDING) FROM VECTOR_DOCS WHERE ID=1;
```

結果の 3 要素は 1、0、0 です。`TO_VECTOR` は既存の数値をベクトルに変換します。原文から埋め込みを計算するのはアプリケーションです。

`EMBEDDING_SPACE` は、文書と質問で共通の埋め込み空間を使うための名前です。この列で [VECTOR_SEARCH](/ja/dbms/sql/syntax/search-syntax/) を呼び出すときは `SPACE 'documents-v1'` を指定します。同じ次元数でも、モデル、バージョン、前処理、正規化の基準が異なるベクトルを混在させないでください。空間名だけでは実際のモデルを検証できません。

## 値の変換と距離関数 {#value-conversion-and-distance-functions}


| 式 | 結果と規則 |
|---|---|
| `TO_VECTOR(value,n)` | 数値 JSON の VARCHAR/TEXT/CLOB、または FLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | 次元の INTEGER |
| `VECTOR_NORM(v)` | L2 norm DOUBLE |
| `VECTOR_NORMALIZE(v)` | 同じ次元の単位ベクトル。ゼロベクトルはエラー |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1 からコサイン類似度を引いた値。ゼロベクトルは使用不可 |
| `VECTOR_DISTANCE(a,b,'L2')` | 二乗していないユークリッド距離 |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | 内積の符号を反転した値 |
| `VECTOR_TO_JSON(v)` | 数値 JSON の TEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | 同じ次元の SQL ARRAY。ARRAY 宣言の上限は n≤65536 |

距離が小さいほど近い候補です。距離関数の第 3 引数には `'L2'` のように文字列を指定します。検索関数のオプションには `METRIC L2` と書きます。比較する 2 つのベクトルの次元数は同じにしてください。`TO_VECTOR` では自動的に正規化されません。

```sql
SELECT VECTOR_TO_JSON(TO_VECTOR('[1,null]',4)) AS padded;
SELECT VECTOR_DISTANCE(TO_VECTOR('[3,0]',2),
                       TO_VECTOR('[0,4]',2), 'L2') AS d;
```

最初の結果は `[1,0,0,0]` です。2 番目の結果は 2 点間の直線距離である 5 です。

| 入力 | 処理 |
|---|---|
| 数値の JSON 配列に `null` を含む | 該当要素を 0 に変換。SDK ごとの入力方法は別途確認 |
| JSON で短いベクトルを渡す、または固定次元の列に短いベクトルを入力 | 末尾を 0 で補完 |
| すべての要素が 0 | 値が存在するゼロベクトル。コサイン距離の計算や正規化には使用不可 |
| ベクトル列自体が SQL の NULL | ベクトルがない行。ゼロベクトルと区別 |
| 次元数の超過、NaN、Infinity、不正な数値 JSON | 入力エラー |

## 同じ長さの配列に変換する {#convert-to-an-array-of-the-same-length}

9.0 では `VECTOR(4096)` も同じ長さの `DOUBLE[4096]` または `FLOAT[4096]` 配列に変換できます。大きなベクトルをすべて表示しなくても、要素数だけを確認できます。

```sql
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS DOUBLE[4096])) AS n;
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS FLOAT[4096])) AS n;
```

結果はどちらも 4096 です。数値は 3 つだけ入力しましたが、ベクトル作成時に残りの位置が 0 で補われました。列全体が SQL の NULL の場合は各関数の NULL 伝播規則に従い、不正な型はエラーになります。

[検索の演習とインデックスの選択](/ja/dbms/ai-search/search-indexes/)

## 大きなベクトルの JSON 出力 {#json-output-for-large-vectors}

`VECTOR_TO_JSON` は、入力の次元に合わせて出力バッファーを確保します。JSON 表現が 32 KiB を超える大きなベクトルでも、値全体を TEXT として返します。次元と数値の表現によって出力の長さが変わるため、アプリケーションでは小さな固定長の文字列として受け取ってはなりません。

SQL ARRAY の要素数の制限と、VECTOR の次元の制限は別物です。大きなベクトルは native VECTOR の
API、または `VECTOR_TO_JSON` で読みます。CLI の画面やアプリケーションが出力を省略して表示する場合は、サーバーの戻り値の長さと、クライアントの表示およびバッファーの制限を区別して確認します。
