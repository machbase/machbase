---
type: docs
title: '11.4 再帰SQLで関係を探索する'
weight: 40
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/recursive-sql/
---

{{< dbms_since "v8.9.0" >}}

再帰CTEは、直前の反復の結果を次の反復の入力として使用します。

最初の数値反復の例は、テーブルなしでそのまま実行できます。関係探索の例は、
[グラフ演習データ](../knowledge-model/)を準備してから実行します。

```sql
WITH RECURSIVE cte_name(col1, col2) AS (
    -- 最初の作業集合: anchor
    SELECT ...
    UNION ALL
    -- 直前の作業集合を読む recursive term
    SELECT ... FROM cte_name ... WHERE ...
)
SELECT ... FROM cte_name;
```

上のブロックの `...` は構文説明のためのもので、そのまま実行はしません。次の数値例から実行可能なSQLです。

1. anchorを実行して最初の作業集合を作ります。
2. 再帰termが直前の作業集合を読み、次の作業集合を作ります。
3. 次の作業集合が空になれば終了します。
4. 最終のSELECTが累積結果を読みます。表示順が必要であれば、最終の `ORDER BY` を指定します。

| 連結演算 | 動作 | 循環での注意点 |
|---|---|---|
| `UNION` | すでに累積した**出力タプル全体**と同じ行は再度追加しない | node_idだけを出力すると、同じノードの再訪が除去される |
| `UNION ALL` | 重複をそのまま追加 | 深さ、訪問経路、業務条件で終了を記述する必要がある |

重複排除は**出力タプル全体**を基準とします。そのため `UNION` で `(node_id,depth)` を
出力すると、`(2,0)` と `(2,2)` は互いに異なるタプルとして残ります。深さが増え続ける循環は、
`UNION` を使ったからといって自動的に終わるわけではありません。

NULLも重複排除の対象です。型を指定しないNULLよりも、`CAST(NULL AS LONG)` のように
型を明示するほうが安全です。

anchorと再帰termは、列数と順序をそろえ、型が互換になるように記述します。文字列の経路と
DECIMALは、下の例のように両方の幅と精度を併せて明示します。

一つの文の中で同じ再帰CTEを複数回読むと、そのproducerの結果を共有します。通常の非再帰
CTEまで常に一度だけ実体化されるという意味ではありません。

## 関係探索の演習

[関係探索SQLのダウンロード](/assets/dbms-8.9/89_recursive_queries.sql)

次のブロックは、設定ファイルを実行してから `89_recursive_queries.sql` として実行します。最初の数値反復だけは、
テーブルなしでも実行できます。

この節の巡回例は、再帰構文を説明するためのものです。サービスに必要な文書権限とバージョンの
フィルタまで備えたSQLは11.6節にあります。

[コード全体のダウンロード: example-4-1.sql](/assets/dbms-8.9/example-4-1.sql)

<details>
<summary>コード全体を見る</summary>

```sql
-- 1. モデルやテーブルなしで数値反復
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;

-- 2. ベアリング2から順方向: 1,2,3。重複edgeと2↔3の循環をUNIONが除去する。
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION
 SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;

-- 3. UNION ALL の深さ制限: 深さ0/1/2に1/3/1行
WITH RECURSIVE R(NODE_ID,DEPTH) AS (
 SELECT node_id,CAST(0 AS LONG) FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION ALL
 SELECT E.target_id,R.depth+1 FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id AND R.depth<2
) SELECT DEPTH,COUNT(*) AS ROWS_AT_DEPTH FROM R GROUP BY DEPTH ORDER BY DEPTH;

-- 4. 空のanchor: 0行
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=999
 UNION SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT COUNT(*) AS REACHABLE FROM R;

-- 5. 同じ再帰結果を二つのconsumerで使用
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG) UNION ALL SELECT N+1 FROM R WHERE N<3
) SELECT A.N AS A,B.N AS B FROM R A,R B WHERE A.N=B.N ORDER BY A.N;

-- 6. DECIMAL の precision/scale を明示
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS DECIMAL(12,2))
 UNION ALL SELECT CAST(N+0.25 AS DECIMAL(12,2)) FROM R WHERE N<1.50
) SELECT N FROM R ORDER BY N;

-- 7. 双方向探索: nodeの再訪を遮断 + 元のedge方向 F/R を保存
WITH RECURSIVE
ARCS AS (
 SELECT edge_id,source_id AS from_id,target_id AS to_id,'F' AS direction
 FROM M89_G_EDGE WHERE kb_id=1 AND state='APPROVED'
 UNION ALL
 SELECT edge_id,target_id AS from_id,source_id AS to_id,'R' AS direction
 FROM M89_G_EDGE WHERE kb_id=1 AND state='APPROVED'
),
W(NODE_ID,DEPTH,NODE_PATH,EDGE_PATH) AS (
 SELECT node_id,CAST(0 AS LONG),
        CAST('|' || CAST(node_id AS VARCHAR(20)) || '|' AS VARCHAR(1024)),
        CAST('@' AS VARCHAR(1024))
 FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION ALL
 SELECT A.to_id,W.depth+1,
        CAST(W.node_path || CAST(A.to_id AS VARCHAR(20)) || '|' AS VARCHAR(1024)),
        CAST(W.edge_path || '/' || CAST(A.edge_id AS VARCHAR(20)) || A.direction AS VARCHAR(1024))
 FROM W,ARCS A
 WHERE A.from_id=W.node_id AND W.depth<2
   AND INSTR(W.node_path,'|' || CAST(A.to_id AS VARCHAR(20)) || '|')=0
)
SELECT NODE_ID,DEPTH,NODE_PATH,EDGE_PATH FROM W ORDER BY DEPTH,NODE_ID,EDGE_PATH;

-- 8. 逆方向のPART_OFのみ照会: ポンプ1とその構成品2
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION
 SELECT E.source_id FROM R,M89_G_EDGE E
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.predicate_id=1001 AND E.target_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

</details>

### 結果の確認

| 例題 | 確認する結果 |
|---|---|
| 数値反復 | 1,2,3,4,5 |
| 順方向のUNION | ノード1,2,3。平行なedgeと2↔3の循環が累積の重複として除去される |
| 深さ2のUNION ALL | 深さ0/1/2の行数は1/3/1。同じノードの複数の経路を保持する |
| 存在しない開始点999 | COUNT=0 |
| 二つのconsumer | (1,1),(2,2),(3,3) |
| DECIMAL | 1,1.25,1.5。DECIMAL(12,2) のドメインを保持 |
| 双方向の経路 | 9本の経路、異なるノードは1、2、3、4。一つの経路内でのノード再訪はない |
| 逆方向のPART_OF | ポンプ1とその構成品2 |

NODE_PATHを `|1|` のように区切り文字で囲んでおけば、1と11を混同しません。`INSTR` の検査は現在の
経路内の再訪だけを防ぎ、異なる経路で同じノードに到達することはそのまま許します。

EDGE_PATHには、関係IDとともに元の方向を `F` または `R` として残します。

`F` は保存された source→target の方向に、`R` はその逆方向に**探索したという印**です。
`R` で移動したことが、元の命題の意味を反転させるという意味ではありません。

たとえばポンプからベアリングへ逆方向に移動しても、原文の命題は依然として `ベアリング PART_OF ポンプ` です。

最短経路を一つだけ示すには、最終結果から深さと安定した経路キーを基準に代表を
選びます。最短のノードを一つ見つけることと、すべての経路を列挙することは、コストも結果も異なります。

11.6節は、この方式で文書ごとの代表経路を選択します。
