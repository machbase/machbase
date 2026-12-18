---
type: dbms-v2
toc: true
title: ベアリングから関連ポンプと点検の根拠をたどる
weight: 230
description: 整備に関する質問に機器の製造番号がなくても、部品につながる設備や症状を探索できます。
nextstep: cookbook/storage-limit
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "rag" >}}

## 入力データと実行条件 {#inputs-and-prerequisites}

[グラフの準備 SQL](/assets/dbms-v2/ja/9.0/89_graph_setup.sql) で `M89_G_` テーブルを一度作成します。ナレッジベース 1 のノード 2 から承認済みの関係をたどり、最終結果には公開済みのノードだけを表示します。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/graph.sql)

```sql
WITH RECURSIVE related(id) AS (
    SELECT node_id FROM M89_G_NODE WHERE kb_id = 1 AND node_id = 2
    UNION
    SELECT e.target_id FROM M89_G_EDGE e, related r
    WHERE e.kb_id = 1 AND e.state = 'APPROVED' AND e.source_id = r.id
)
SELECT n.node_id, n.label
FROM M89_G_NODE n JOIN related r ON n.node_id = r.id
WHERE n.kb_id = 1 AND n.state = 'PUBLISHED'
ORDER BY n.node_id;
```

## 結果の解釈 {#reading-the-result}

| ノード ID | 名前 |
|---:|---|
| 1 | ポンプ P-101 |
| 2 | ベアリング |
| 3 | ベアリングの振動 |

開始ノード 2 も結果に含みます。行全体がノード ID だけなので、重複する関係や循環があっても `UNION` が同じ ID を除きます。深さを加えると同じノードでも別の行になるため、深さを制限するか訪問済みノードを別途確認します。

## 自分のデータに適用するには {#apply-this-to-your-data}

`PUBLISHED` の条件は最終一覧にだけ適用されます。未公開ノードの経由も禁止する場合は、開始ノードと各段階の到達ノードの両方で公開状態と閲覧権限を検査してください。

名前が一致しても整備方法が異なる場合があります。関係の向き、ナレッジベース、公開状態、最新の根拠段落を確認します。

[関係と原文の根拠を結び付ける](/ja/dbms-v2/ai-search/graph-search/)

グラフ実習をすべて終えてから、自分が作成した [`M89_G_` テーブルだけを削除](/ja/dbms-v2/ai-search/troubleshooting/#clean-up)してください。
