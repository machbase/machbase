---
type: dbms-v2
toc: true
title: 「ポンプ」と症状の意味を組み合わせて検索する
weight: 220
description: 埋め込みがまだない段落でも、ポンプ点検に関係する語を含んでいれば検索候補に残します。
nextstep: cookbook/graph
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

[検索実習用 SQL](/assets/dbms-v2/ja/9.0/89_quickstart.sql) を一度実行し、`M89_DOCS` とインデックスを準備します。`SPACE` の名前と数値ベクトルはこの例のためのもので、本文や質問から生成した埋め込みではありません。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/ja/cookbook/hybrid-search.sql)

```sql
SELECT R.ID, R.BODY
FROM HYBRID_SEARCH(
    TABLE M89_DOCS, VECTOR V, TEXT BODY,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3), QUERY_TEXT 'ポンプ',
    SPACE 'm89-numeric-v1', MODE AUTO, VECTOR_WEIGHT 0.5,
    VECTOR_CANDIDATES 10, TEXT_CANDIDATES 10,
    FILTER(TENANT=1), TOP_K 3
) R ORDER BY R.__SEARCH_SCORE DESC, R.ID;
```

## 結果の解釈 {#reading-the-result}

| 候補 ID | 内容 | 確認事項 |
|---:|---|---|
| 2 | ポンプの振動・騒音点検 | キーワードとベクトルの両方に該当 |
| 1 | ポンプのバルブと漏れの点検 | 両方の検索順位を考慮 |
| 6 | ポンプ点検の埋め込み待ち | ベクトルが NULL でもテキストで検索可能 |

表は日本語の実習データでの実行例です。検索モード、インデックスの統計、同順位の有無で順序が変わる場合があります。[ベクトル検索だけ](/ja/dbms-v2/cookbook/manual-search/)では見つからなかった ID 6 が含まれる理由を確認してください。

{{< v2-lab "retrieval" "質問に合わせた検索の選択" "" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

テキストスコアとベクトル距離では尺度と大小の意味が違います。元の点数を単純に合算せず、統合した順位と実際の文書を一緒に評価します。

[検索方法とインデックスの選択](/ja/dbms-v2/ai-search/search-indexes/)

ベクトル検索とハイブリッド検索を終えたら[実習の後片付け](/ja/dbms-v2/ai-search/troubleshooting/#cleanup-ref)を確認し、自分で作成した `M89_DOCS` だけを削除してください。
