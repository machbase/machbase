---
type: dbms-v2
title: BM25・HNSW・IVF の選び方
weight: 20
nextstep: ai-search/document-rag
toc: true
original: /ja/dbms/ai-search-graphrag/search-indexes/
description: モデルを変える前に、検索候補から漏れた行がないか、権限フィルターが意図どおりに働くかを確認します。
---

{{< dbms_since "v9.0.0" >}}

## 検索経路を決める {#choose-the-search-path}

{{< v2-lab "retrieval" "質問に合わせた検索方法の選択" >}}

同じ質問について、小さな標本で厳密検索した結果を先に保存します。近似インデックスが返す ID と順序を比べ、閲覧できない段落が候補に入っていないことも確認してください。

| 探す情報 | 最初に試す検索 | 確認事項 |
|---|---|---|
| アラームコードや部品名がそのまま記載された段落 | BM25 | インデックスの準備状態と実際の検索語 |
| フィルターに一致する段落のうち最も近いもの | `MODE EXACT` | 同一の埋め込み空間と距離基準 |
| 大量のベクトルから候補を絞りたい場合 | HNSW またはディスク上の IVF と `MODE AUTO` | [選ばれた実行経路](/ja/dbms-v2/ai-search/operations/#the-actual-path-and-its-cost)と厳密検索に比べて漏れた行 |
| キーワードまたは意味が近い段落 | Hybrid | 各候補集合に入った段落と両方に権限条件が適用されたか |

## 検索方法ごとの特徴 {#search-methods-compared}

最初の検索演習を終えたら、検索方式とインデックスを選択します。意味検索は近いベクトルを探し、 BM25はキーワードの関連度を計算し、Hybrid検索は二つの結果を結合します。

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

- 検索関数はFROM句の関係として呼び出します。`SELECT VECTOR_SEARCH(...)` のようなscalar呼び出しは サポートする構文ではありません。
- オプションを重複して書いたり、不明な名前を入れたりするとエラーです。
- テキスト分岐を使うには、準備済みのBM25インデックスが必要です。
- 重みが0ならQUERY_VECTORを、1ならQUERY_TEXTを省略できます。省略しても、列や SPACEなどの静的な検査はそのまま行われます。

返却行には、元の列とともに `__SEARCH_TEXT_SCORE`、`__SEARCH_VECTOR_DISTANCE` が、 Hybridでは `__SEARCH_SCORE` が追加されます。Hybridで片方の分岐にだけ入った行は、もう一方の分岐の スコアがNULLになることがあります。

検索関数は順序を保証しないため、最終的な表示順はORDER BYで指定してください。

### ハイブリッド検索の順位の読み方 {#hybrid-rank}

ハイブリッド検索は Reciprocal Rank Fusion（RRF）で各検索の順位を統合します。ベクトル距離は小さいほど、BM25 スコアは大きいほど関連性が高くなるので、各検索で先に順位を決めます。先頭は 1 位です。

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

`w` はVECTOR_WEIGHTで、行がない分岐の寄与は0です。scoreが大きいほど上位です。

[6 段落の実習](/ja/dbms-v2/ai-search/getting-started/#run-first)で `w=0.5` を使った結果です。

| 段落 | ベクトル順位 | テキスト順位 | 統合スコア（概算） |
|---|---:|---:|---:|
| 2 番の振動と騒音 | 2 | 1 | 0.016261 |
| 1 番のバルブ点検 | 1 | 3 | 0.016133 |
| 6 番の埋め込み待ち | 候補なし | 2 | 0.008065 |

2 番はベクトルで 2 位、テキストで 1 位なので `0.5/62 + 0.5/61` です。6 番はベクトルが NULL でもテキストで 2 位のため `0.5/62` が残ります。このスコアは正解の確率を示すものではありません。

分岐ごとの候補数と最終のTOP_Kは別物です。たとえば分岐ごとに100件を集めて結合し、最終的に 5件だけ返すこともできます。

### VECTORの値と距離 {#vector-values-and-distance}

| 式 | 結果と規則 |
|---|---|
| `TO_VECTOR(value,n)` | 数値JSONのVARCHAR/TEXT/CLOB、またはFLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | 次元のINTEGER |
| `VECTOR_NORM(v)` | L2 norm DOUBLE |
| `VECTOR_NORMALIZE(v)` | 同じ次元の単位ベクトル。ゼロベクトルはエラー |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1−cosine similarity。ゼロベクトルは拒否 |
| `VECTOR_DISTANCE(a,b,'L2')` | 二乗しないEuclidean距離 |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | 内積の符号を反転した値 |
| `VECTOR_TO_JSON(v)` | 数値JSONのTEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | 同じ次元のSQL ARRAY。ARRAY宣言の上限は n≤65536 |

三つの距離関数はいずれも**小さい値が上位**です。第三引数は `'L2'` のように文字列で書きます。

入力値の処理規則は次のとおりです。

- 二つの入力の次元は同じでなければなりません。NaNとInfinity、数値でないJSON、範囲を超える値は 拒否します。
- 宣言した次元より短い JSON や固定 VECTOR 列への入力は末尾が 0 で埋まります。次元数を超えるとエラーになります。
- JSON内のNULL要素は0に補正します。列の値全体がSQL NULLである場合とゼロベクトルは、互いに 異なる値として区別します。
- 要素のNULLをどう扱うかはSDKごとに異なります。

`TO_VECTOR` は自動的に正規化しません。文書と質問に同じモデル、同じrevision、同じ 前処理と正規化の方針を適用するのはアプリケーションの責任です。

SPACEはその約束に名前を付けておく仕組みです。モデルを実行したり、ベクトルが実際にそのモデルから 出たものかを検証したりはしません。次元が同じでも、異なるモデルのベクトルを一つの列に混ぜると意味 検索は壊れます。

### ベクトルの要素数を確認する {#vector-array}

{{< dbms_since "v9.0.0" >}}

9.0 Standard では 4,096 次元のベクトルを同じ長さの数値配列に変換できます。質問ベクトルの次元数がモデルの期待値と合うことを先に確認します。以下は短い入力を 0 で埋めてから **変換後の配列の長さ** を調べる実習です。

```sql
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS DOUBLE[4096])) AS N;
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS FLOAT[4096])) AS N;
```

結果はどちらも 4096 です。先頭 3 個の数値だけに意味がある例なので、実際の埋め込みには使用しないでください。文字列で読む場合は `VECTOR_TO_JSON(V)` を使います。アプリに取得するには [SDK の VECTOR 処理](/ja/dbms-v2/ai-search/application-integration/)を参照します。[数値配列の実際の長さ](/ja/dbms-v2/sql/types/array/)とも比較してください。

入力が全体としてSQL NULLであれば、各関数の契約どおりNULLを伝播します。型が合わない入力まで 許容するという意味ではありません。

## 権限と業務フィルタ {#permissions-and-business-filters}

条件をどこに置くかで結果が変わります。

- `FILTER(TENANT=1)` は**Top-Kを選ぶ前に**絞り込み、tenant 1 の中でTop-Kを求めます。
- 検索の外側の `WHERE R.TENANT=1` は、**すでに選ばれたTop-Kを**後から絞り込みます。そのため結果集合と 件数が変わることがあります。

業務上の権限は後から絞り込んではならないため、アプリケーションが検索関数の中に入れる必要があります。

[最初の検索](/ja/dbms-v2/ai-search/getting-started/)の ACL の例では `D` が検索対象行の別名、`R` が結果の別名です。`FILTER` 内ではまだ結果がないので `D` を使用します。

ユーザーとtenantの値は、認証済みセッションの業務権限から取得してバインドしてください。画面から受け取ったtenant 番号をそのまま信用するAPIにはしません。

### ユーザー 7 が読める段落だけを検索する {#search-only-passages-that-user-7-can-read}

`89_quickstart.sql` は最後に `M89_ACL` を削除します。正常に終わって `M89_DOCS` だけが残っていれば、同じ DB と所有者で以下の実習用アクセスリストを 1 回だけ用意します。同名のものがあれば作成を中止し、対象を確認してください。

```sql
CREATE TRANSACTION TABLE M89_ACL(USER_ID INTEGER, DOC_ID INTEGER);
INSERT INTO M89_ACL VALUES(7,10);
```

[Python 接続例](/ja/dbms-v2/connect/python/#first-query)の開いた `conn` で `cur = conn.cursor(prepared=True, dictionary=False)` としてカーソルを作成します。質問ベクトル、拠点 1、ユーザー 7、最大取得数 3 の順に渡します。

```python
query = """SELECT R.ID,R.BODY FROM VECTOR_SEARCH(TABLE M89_DOCS AS D,VECTOR D.V,
 QUERY_VECTOR TO_VECTOR(?,3),SPACE 'm89-numeric-v1',MODE EXACT,
 FILTER(D.TENANT=? AND EXISTS(SELECT 1 FROM M89_ACL A
 WHERE A.USER_ID=? AND A.DOC_ID=D.DOC_ID)),TOP_K ?) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID"""
cur.execute(query, ['[1,0,0]', 1, 7, 3])
print(cur.fetchall())
```

ユーザー 7 は文書 10 だけを閲覧できます。`TOP_K=3` でも、返るのは 1 番と 2 番の 2 段落だけです。最後に `cur.close()` と `conn.close()` でカーソルと接続を閉じます。自分で作った `M89_ACL` は[実習の後片付け](/ja/dbms-v2/ai-search/troubleshooting/#cleanup)で削除できます。

`M89_ACL` は実習の業務上のアクセスリストです。アプリの DB アカウントには両方のテーブルの読み取り権限が別途必要です。複数の拠点で同じ文書 ID を使う場合は、アクセスリストにも拠点キーを含め、文書と拠点を一緒に照合してください。

tenantや範囲のような単純な条件には、B-treeインデックスを併せて置くと先行フィルタの最適化に役立ち ます。

OR、関数式、相関EXISTSを使った条件も、SQLとしてはすべてサポートします。ただし単純なB-treeの先行経路 ではなく、通常のFILTER評価が選択されることがあります。

一つの文書にACLの行が複数ある場合にJOINを使うと、元のチャンクがその分だけ複製されます。このような場合は EXISTSが適しています。

公開されている検索関数は TEXT_SEARCH、VECTOR_SEARCH、HYBRID_SEARCH の三つだけです。

内部の候補実行器の名前をSQL関数 `SEARCH_CANDIDATES` として呼び出すことはできず、 `CANDIDATES(SELECT...)`、GRAPH_TRAVERSE、`MODE ANN`、VECTOR_TO_STR もサポートする構文では ありません。

## 構文リファレンス {#syntax-reference}

- [VECTOR型](/ja/dbms-v2/sql/types/vector/)
- [検索構文と関数](/ja/dbms-v2/sql/syntax/search-syntax/)
