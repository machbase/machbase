---
type: dbms
title: TEXT_SEARCH・VECTOR_SEARCH・HYBRID_SEARCH
weight: 95
toc: true
description: キーワードや近いベクトルで文書を探します。候補の絞り込みと最終的な表示順の指定を区別します。
aliases:
  - /dbms/reference/sql/syntax/search-syntax/
  - /dbms-9.0/reference/sql/syntax/search-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition の TRANSACTION テーブルで検索関数を `FROM` に指定します。単語で文書を探すか、質問ベクトルとの距離で探すか、両方の順位を組み合わせるかを選んでください。

| 関数 | 検索前の準備 | 先に表示する結果 |
|---|---|---|
| `TEXT_SEARCH` | テキスト列の BM25 インデックスが `READY` | `__SEARCH_TEXT_SCORE` が大きい行 |
| `VECTOR_SEARCH` | 同じ次元・空間の質問ベクトル。`EXACT` には検索インデックス不要 | `__SEARCH_VECTOR_DISTANCE` が小さい行 |
| `HYBRID_SEARCH` | 有効にした各検索の入力とインデックス | `__SEARCH_SCORE` が大きい行 |

LOG でスコアを付けずに単語の有無だけを調べるには[SEARCH と ESEARCH](/ja/dbms/sql/syntax/search-esearch-regexp-syntax/)を使います。

## 呼び出し構文 {#call-syntax}

{{< sql_syntax name="search" >}}

以下の `[ ]` は任意項目であることの表示で、実際の SQL には入力しません。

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
| QUERY_VECTOR | VECTOR 式、JSON 変換式、または目標の型が分かっている native バインド |
| QUERY_TEXT | 通常の文字列式またはバインド |
| TOP_K | 必須の整数、1～1000。値バインド可 |
| MODE | 既定は AUTO。EXACT はベクトルインデックスなしで動作。Hybrid ではベクトル分岐に適用 |
| METRIC | 既定は COSINE。検索オプションは `METRIC COSINE` のように識別子として書く |
| SPACE | 列に EMBEDDING_SPACE が宣言されていれば同じ文字列リテラルが必須。未宣言の列では省略 |
| FILTER | Top-K 候補の選定前に適用。通常の SQL 条件と相関 EXISTS を使用できる |
| RESULT_PREFIX | 既定は `__SEARCH_`。元の列と返却名が衝突する場合に変更する。結果名は大文字に正規化 |
| VECTOR_WEIGHT | Hybrid で 0～1、既定は 0.5。0 はテキストのみ、1 はベクトルのみを有効にする |
| VECTOR_CANDIDATES と TEXT_CANDIDATES | Hybrid の分岐ごとの候補上限。TOP_K 以上～10000、既定は max(100,10×TOP_K) |

## フィルターと結果列 {#filters-and-result-columns}

検索関数に別名を付けると、元の列と検索結果の列を一緒に読み取れます。`SELECT VECTOR_SEARCH(...)` のようなスカラー呼び出しには対応していません。オプションの重複や不明な名前はエラーになります。テキスト検索を有効にする場合、準備済みの BM25 インデックスが必要です。重みが 0 なら QUERY_VECTOR を、1 なら QUERY_TEXT を省略できますが、列や SPACE などの静的検査は行われます。

返却される元の行に `__SEARCH_TEXT_SCORE`、`__SEARCH_VECTOR_DISTANCE`、Hybrid では `__SEARCH_SCORE` が追加されます。Hybrid で片方の分岐にない行は、その距離やテキストのスコアが NULL になることがあります。最終的な表示順は ORDER BY で指定してください。

## ベクトル検索の例 {#vector-search-example}

[最初の検索実習](/ja/dbms/ai-search/getting-started/)の `M89_DOCS` を使います。特定の事業所の文書だけを検索するには、関数内に `FILTER` を置きます。関数の外の `WHERE` で他の事業所を除外すると、選択済みの候補が消えて 3 件未満になることがあります。

```sql
SELECT R.ID, R.BODY, R.__SEARCH_VECTOR_DISTANCE
  FROM VECTOR_SEARCH(
    TABLE M89_DOCS, VECTOR V, QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    SPACE 'm89-numeric-v1', METRIC COSINE, MODE EXACT,
    FILTER(TENANT=1), TOP_K 3
  ) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE, R.ID;
```

1 番の距離は 0、2 番は約 0.02986 です。3 番と 5 番はどちらも距離が 1 です。4 番は事業所フィルターで、6 番はベクトルが NULL のため候補から外れます。`ORDER BY` は選択された行の表示順を決めます。

## 2 つの検索順位を組み合わせる {#combine-two-search-rankings}

`HYBRID_SEARCH` は各検索の順位から最終スコアを計算します。`w` は `VECTOR_WEIGHT` です。

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

存在しない分岐の寄与は 0 で、score が大きいほど上位です。候補数と最終の TOP_K は別物です。たとえば分岐ごとに 100 件を結合し、最終的に 5 件を返すこともできます。



## 関連文書 {#related-documents}

- [VECTOR の値と距離関数](/ja/dbms/sql/types/vector/)
- [検索の演習とインデックスの選択](/ja/dbms/ai-search/search-indexes/)
