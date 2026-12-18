---
type: dbms-v2
toc: true
title: 整備の質問に近い段落を検索する
weight: 210
description: ポンプ点検を想定したベクトルで、同じ拠点の段落だけを比較します。埋め込みモデルを使わずに距離を確認できます。
nextstep: cookbook/hybrid-search
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[検索実習用 SQL](/assets/dbms-v2/ja/9.0/89_quickstart.sql) を一度実行し、`M89_DOCS` とインデックスを準備します。`SPACE` の名前と数値ベクトルはこの例のためのもので、本文や質問から生成した埋め込みではありません。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/manual-search.sql)

```sql
SELECT R.ID, R.BODY, R.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE M89_DOCS, VECTOR V, QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    SPACE 'm89-numeric-v1', METRIC COSINE, MODE EXACT,
    FILTER(TENANT=1), TOP_K 3
) R ORDER BY R.__SEARCH_VECTOR_DISTANCE, R.ID;
```

## 結果の解釈 {#reading-the-result}

| 段落 ID | 段落 | コサイン距離 |
|---:|---|---:|
| 1 | ポンプのバルブと漏れの点検 | 0 |
| 2 | ポンプの振動・騒音点検 | 約 0.02986 |
| 3 | モーターのベアリング交換 | 1 |

距離が短い順に並べます。ID 4 は質問と同じベクトルですが、別拠点のため除外されます。ID 6 のベクトルは NULL です。

## 自分のデータに適用するには {#apply-this-to-your-data}

実際の文書では質問と本文に同じ埋め込みモデルと次元数を使います。候補選択の前に閲覧権限を適用し、原文と改訂版を再確認してください。

[文書分割と埋め込みモデルの連携](/ja/dbms-v2/ai-search/document-rag/)

ベクトル検索とハイブリッド検索を終えたら[実習の後片付け](/ja/dbms-v2/ai-search/troubleshooting/#cleanup-ref)を確認し、自分で作成した `M89_DOCS` だけを削除してください。
