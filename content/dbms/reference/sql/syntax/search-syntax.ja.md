---
type: docs
title: 'ベクトル、テキスト、Hybrid検索'
weight: 95
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/search-syntax/
---

{{< dbms_since "v8.9.0" >}}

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

検索関数はFROM句の関係として呼び出します。`SELECT VECTOR_SEARCH(...)` のようなscalar呼び出しはサポートする構文ではありません。オプションを重複させたり、不明な名前を入れたりするとエラーです。有効なテキスト分岐には、準備済みのBM25インデックスが必要です。重みが0ならQUERY_VECTORを、重みが1ならQUERY_TEXTを省略できますが、列やSPACEなどの静的な検査は維持されます。

返却される元の行に `__SEARCH_TEXT_SCORE`、`__SEARCH_VECTOR_DISTANCE`、Hybridでは `__SEARCH_SCORE` が追加されます。Hybridで片方の分岐にない行は、その距離やテキストのスコアがNULLになることがあります。最終的な表示順はORDER BYで指定してください。

Hybridは距離とBM25スコアを単純に合算しません。各分岐のrankを次の式で合成します。

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

存在しない分岐の寄与は0で、scoreが大きいほど上位です。候補数と最終のTOP_Kは別物です。たとえば分岐ごとに100件を結合し、最終的に5件を返すこともできます。



## 関連文書

- [VECTORの値と距離関数](../../types/vector/)
- [検索の演習とインデックスの選択](/dbms/ai-search-graphrag/search-indexes/)
