---
type: docs
title: '11.2 検索方式とインデックスの選択'
weight: 20
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/search-indexes/
---

{{< dbms_since "v8.9.0" >}}

最初の検索演習を終えたら、検索方式とインデックスを選択します。意味検索は近いベクトルを探し、
BM25はキーワードの関連度を計算し、Hybrid検索は二つの結果を結合します。

以下の `[ ]` は任意項目であることの表示で、実際のSQLには入力しません。

```text
TEXT_SEARCH(TABLE table [AS alias],TEXT column,QUERY_TEXT expression,TOP_K integer
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])

VECTOR_SEARCH(TABLE table [AS alias],VECTOR column,QUERY_VECTOR expression,TOP_K integer
 [,SPACE 'space'] [,METRIC COSINE|L2|INNER_PRODUCT] [,MODE AUTO|EXACT]
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])

HYBRID_SEARCH(TABLE table [AS alias],VECTOR column,TEXT column,TOP_K integer
 [,QUERY_VECTOR expression] [,QUERY_TEXT expression] [,SPACE 'space']
 [,METRIC COSINE|L2|INNER_PRODUCT] [,MODE AUTO|EXACT] [,VECTOR_WEIGHT number]
 [,VECTOR_CANDIDATES integer] [,TEXT_CANDIDATES integer]
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])
```

| 項目 | 使用規則 |
|---|---|
| TABLE, VECTOR, TEXT | テーブル・列の識別子。値バインド `?` でテーブル名を置き換えることはできない |
| QUERY_VECTOR | VECTOR式、JSON変換式、または目標の型が分かっているnativeバインド |
| QUERY_TEXT | 通常の文字列式またはバインド |
| TOP_K | 必須の整数、1～1000。値バインド可 |
| MODE | 既定はAUTO。EXACTはベクトルインデックスなしで動作。Hybridではベクトル分岐に適用 |
| METRIC | 既定はCOSINE。検索オプションは `METRIC COSINE` のように識別子として書く |
| SPACE | 列にEMBEDDING_SPACEが宣言されていれば同じ文字列リテラルが必須。未宣言の列では省略 |
| FILTER | Top-K候補の選定前に適用。通常のSQL条件と相関EXISTSを使用できる |
| RESULT_PREFIX | 既定は `__SEARCH_`。元の列と返却名が衝突する場合に変更する。結果名は大文字に正規化 |
| VECTOR_WEIGHT | Hybridで0～1、既定は0.5。0はテキストのみ、1はベクトルのみを有効にする |
| VECTOR_CANDIDATES と TEXT_CANDIDATES | Hybridの分岐ごとの候補上限。TOP_K以上～10000、既定は max(100,10×TOP_K) |

呼び出し規則は次のとおりです。

- 検索関数はFROM句の関係として呼び出します。`SELECT VECTOR_SEARCH(...)` のようなscalar呼び出しは
  サポートする構文ではありません。
- オプションを重複して書いたり、不明な名前を入れたりするとエラーです。
- テキスト分岐を使うには、準備済みのBM25インデックスが必要です。
- 重みが0ならQUERY_VECTORを、1ならQUERY_TEXTを省略できます。省略しても、列や
  SPACEなどの静的な検査はそのまま行われます。

返却行には、元の列とともに `__SEARCH_TEXT_SCORE`、`__SEARCH_VECTOR_DISTANCE` が、
Hybridでは `__SEARCH_SCORE` が追加されます。Hybridで片方の分岐にだけ入った行は、もう一方の分岐の
スコアがNULLになることがあります。

検索関数は順序を保証しないため、最終的な表示順はORDER BYで指定してください。

Hybridは距離とBM25スコアを単純に合算しません。各分岐のrankを次の式で合成します。

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

`w` はVECTOR_WEIGHTで、行がない分岐の寄与は0です。scoreが大きいほど上位です。

分岐ごとの候補数と最終のTOP_Kは別物です。たとえば分岐ごとに100件を集めて結合し、最終的に
5件だけ返すこともできます。

### VECTORの値と距離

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

三つの距離関数はいずれも**小さい値が上位**です。第三引数は `'L2'` のように文字列で書きます。

入力値の処理規則は次のとおりです。

- 二つの入力の次元は同じでなければなりません。NaNとInfinity、数値でないJSON、範囲を超える値は
  拒否します。
- 宣言した次元より短いJSONや固定VECTOR列の入力は、後ろを0で埋めます。逆に次元を
  超える場合はエラーです。
- JSON内のNULL要素は0に補正します。列の値全体がSQL NULLである場合とゼロベクトルは、互いに
  異なる値として区別します。
- 要素のNULLをどう扱うかはSDKごとに異なります。

`TO_VECTOR` は自動的に正規化しません。文書と質問に同じモデル、同じrevision、同じ
前処理と正規化の方針を適用するのはアプリケーションの責任です。

SPACEはその約束に名前を付けておく仕組みです。モデルを実行したり、ベクトルが実際にそのモデルから
出たものかを検証したりはしません。次元が同じでも、異なるモデルのベクトルを一つの列に混ぜると意味
検索は壊れます。

VECTOR(4096)は保存できますが、SQLの `DOUBLE[4096]` にCASTすることはできません。ARRAY宣言の
上限が65,536でもCASTできるわけではないため、大きなベクトルはnative SDKの結果や
`VECTOR_TO_JSON(V)` のTEXTとして読みます。

入力が全体としてSQL NULLであれば、各関数の契約どおりNULLを伝播します。型が合わない入力まで
許容するという意味ではありません。

## 権限と業務フィルタ

条件をどこに置くかで結果が変わります。

- `FILTER(TENANT=1)` は**Top-Kを選ぶ前に**絞り込み、tenant 1 の中でTop-Kを求めます。
- 検索の外側の `WHERE R.TENANT=1` は、**すでに選ばれたTop-Kを**後から絞り込みます。そのため結果集合と
  件数が変わることがあります。

業務上の権限は後から絞り込んではならないため、アプリケーションが検索関数の中に入れる必要があります。

11.1節のACLの例では、`D` は検索対象の行の別名、`R` は返却関係の別名です。
`FILTER` の中にはまだ返却関係がないため、`D` を使います。

ユーザーとtenantの値は、認証済みセッションの業務権限から取得してバインドしてください。画面から受け取ったtenant
番号をそのまま信用するAPIにはしません。

Pythonのprepared cursorがすでにあれば、次のように文書の権限も一緒にバインドできます。先に `M89_ACL(USER_ID INTEGER,DOC_ID INTEGER)` と該当する権限行を準備する必要があります。

```python
query = """SELECT R.ID,R.BODY FROM VECTOR_SEARCH(TABLE M89_DOCS AS D,VECTOR D.V,
 QUERY_VECTOR TO_VECTOR(?,3),SPACE 'm89-numeric-v1',MODE EXACT,
 FILTER(D.TENANT=? AND EXISTS(SELECT 1 FROM M89_ACL A
 WHERE A.USER_ID=? AND A.DOC_ID=D.DOC_ID)),TOP_K ?) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID"""
cur.execute(query, ['[1,0,0]', 1, 7, 3])
print(cur.fetchall())
```

tenantや範囲のような単純な条件には、B-treeインデックスを併せて置くと先行フィルタの最適化に役立ち
ます。

OR、関数式、相関EXISTSを使った条件も、SQLとしてはすべてサポートします。ただし単純なB-treeの先行経路
ではなく、通常のFILTER評価が選択されることがあります。

一つの文書にACLの行が複数ある場合にJOINを使うと、元のチャンクがその分だけ複製されます。このような場合は
EXISTSが適しています。

公開されている検索関数は TEXT_SEARCH、VECTOR_SEARCH、HYBRID_SEARCH の三つだけです。

内部の候補実行器の名前をSQL関数 `SEARCH_CANDIDATES` として呼び出すことはできず、
`CANDIDATES(SELECT...)`、GRAPH_TRAVERSE、`MODE ANN`、VECTOR_TO_STR もサポートする構文では
ありません。

## 構文リファレンス

- [VECTOR型](/dbms/reference/sql/types/vector/)
- [検索構文と関数](/dbms/reference/sql/syntax/search-syntax/)
