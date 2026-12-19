---
type: dbms
title: 再帰 SQL で設備の関係をたどる
weight: 50
nextstep: ai-search/graph-search
toc: true
description: ベアリングのノードから始めて、つながっている機器や症状を探し、同じノードに再び到達する場合を処理します。
aliases:
  - /dbms/ai-search-graphrag/recursive-sql/
  - /dbms-9.0/ai-search-graphrag/recursive-sql/
---

{{< dbms_since "v9.0.0" >}}

## 結果の単位を先に選ぶ {#decide-what-each-result-represents}

初めての場合は[グラフの 5 表の準備](/ja/dbms/ai-search/knowledge-model/#setup)を先に済ませます。1 から 5 までの数値を作る最初の SELECT はテーブルがなくても実行できます。

到達した **ノードの一覧** には ID だけを含めて重複を除きます。**経路ごとの結果** が必要な場合、別の経路で同じノードに到達することがあるため、深さの制限と循環を防ぐ条件を合わせて指定します。

[ベアリングから 3 ノードを探す](/ja/dbms/cookbook/graph/) · [階層を探索してから TAG と結合する](/ja/dbms/cookbook/building/)

## 探索の基本構造 {#how-traversal-works}

再帰 CTE は、直前の反復の結果を次の反復の入力として使用します。

下の `cte_name` は 1 文の中だけで使う中間結果の名前です。最初の SELECT で出発点を、次の SELECT で次の段階に進む方法を指定します。

```sql
WITH RECURSIVE cte_name(col1, col2) AS (
    -- 最初の作業集合を作る初期項
    SELECT ...
    UNION ALL
    -- 直前の作業集合を読む再帰項
    SELECT ... FROM cte_name ... WHERE ...
)
SELECT ... FROM cte_name;
```

上のブロックの `...` は構文説明のためのもので、そのまま実行はしません。次の数値例から実行可能な SQL です。

1. 初期項を実行し、最初の作業集合を作ります。
2. 再帰項が直前の作業集合を読み、次の作業集合を作ります。
3. 次の作業集合が空になれば終了します。
4. 最終の SELECT が累積結果を読みます。表示順が必要であれば、最終の `ORDER BY` を指定します。

| 連結演算 | 動作 | 循環での注意点 |
|---|---|---|
| `UNION` | すでに累積した**出力タプル全体**と同じ行は再度追加しない | node_id だけを出力すると、同じノードの再訪が除去される |
| `UNION ALL` | 重複をそのまま追加 | 深さ、訪問経路、業務条件で終了を記述する必要がある |

重複排除は**出力タプル全体**を基準とします。そのため `UNION` で `(node_id,depth)` を出力すると、`(2,0)` と `(2,2)` は互いに異なるタプルとして残ります。深さが増え続ける循環は、 `UNION` を使ったからといって自動的に終わるわけではありません。

NULL も重複排除の対象です。型を指定しない NULL よりも、`CAST(NULL AS LONG)` のように型を明示するほうが安全です。

初期項と再帰項は列数と順序をそろえ、型に互換性を持たせます。文字列で表現する経路と DECIMAL では、両方の項で長さや精度を明示します。

同じ文で同じ再帰 CTE を複数回参照すると、各参照先は計算結果を共有します。通常の非再帰 CTE が常に 1 回だけ実体化されるとは限りません。

## 関係探索の実習 {#relationship-traversal-exercise}

[89_recursive_queries.sql をダウンロード](/assets/dbms/ja/9.0/89_recursive_queries.sql)

`89_graph_setup.sql` を実行した DB に同じアカウントで接続します。以下のファイルは SELECT 8 文をまとめたものなので、テーブルを作り直さずに何度でも実行できます。

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_recursive_queries.sql
```

[以前のファイル名 example-4-1.sql](/assets/dbms/ja/9.0/example-4-1.sql) も同じ SQL です。どちらか 1 つを使ってください。

`UNION` を使う順方向の例では、ベアリング 2 が関係 101 と 105 の両方を通ってポンプ 1 に到達します。結果がノード ID だけなら 1 は 1 回だけ表示されます。`UNION ALL` で深さを制限した例では経路がそれぞれ残り、深さ 1 でポンプが 2 回現れます。

この節の短い例は探索規則を示します。[関係の検索](/ja/dbms/ai-search/graph-search/)では公開状態と現行版の条件も確認します。どちらの実習でも実際の拠点や利用者ごとの ACL はアプリ側で別途適用してください。

<details>
<summary>コード全体を表示</summary>

```sql
-- 1. モデルやテーブルを使わず数列を生成します。
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;

-- 2. ベアリング 2 から順方向に 1、2、3 を探索し、UNION で重複と 2↔3 の循環を除きます。
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION
 SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;

-- 3. UNION ALL の深さを制限します。深さ 0、1、2 でそれぞれ 1、3、1 行です。
WITH RECURSIVE R(NODE_ID,DEPTH) AS (
 SELECT node_id,CAST(0 AS LONG) FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION ALL
 SELECT E.target_id,R.depth+1 FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id AND R.depth<2
) SELECT DEPTH,COUNT(*) AS ROWS_AT_DEPTH FROM R GROUP BY DEPTH ORDER BY DEPTH;

-- 4. 初期項が空なら結果は 0 行です。
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=999
 UNION SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT COUNT(*) AS REACHABLE FROM R;

-- 5. 同じ再帰結果を 2 か所で使います。
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG) UNION ALL SELECT N+1 FROM R WHERE N<3
) SELECT A.N AS A,B.N AS B FROM R A,R B WHERE A.N=B.N ORDER BY A.N;

-- 6. DECIMAL の精度とスケールを明示します。
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS DECIMAL(12,2))
 UNION ALL SELECT CAST(N+0.25 AS DECIMAL(12,2)) FROM R WHERE N<1.50
) SELECT N FROM R ORDER BY N;

-- 7. 双方向に探索します。ノードの再訪を防ぎ、元の F/R 方向を残します。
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

-- 8. PART_OF を逆向きにたどり、ポンプ 1 とその部品 2 を探します。
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION
 SELECT E.source_id FROM R,M89_G_EDGE E
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.predicate_id=1001 AND E.target_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

</details>

### 結果の確認 {#expected-results}

| 例 | 確認する結果 |
|---|---|
| 数値反復 | 1,2,3,4,5 |
| 順方向の UNION | ノード 1,2,3。同じ 2 点を結ぶ複数のエッジと 2↔3 の循環が累積の重複として除去される |
| 深さ 2 の UNION ALL | 深さ 0/1/2 の行数は 1/3/1。同じノードの複数の経路を保持する |
| 存在しない開始点 999 | COUNT=0 |
| 同じ結果を 2 箇所で参照 | (1,1),(2,2),(3,3) |
| DECIMAL | 1,1.25,1.5。DECIMAL(12,2) のドメインを保持 |
| 双方向の経路 | 9 本の経路、異なるノードは 1、2、3、4。一つの経路内でのノード再訪はない |
| 逆方向の PART_OF | ポンプ 1 とその構成品 2 |

深さ別の行数の合計が 5 行（1 + 3 + 1）でも、SQL が最後に返すのは **深さごとに集計した 3 行** です。[Python の準備済みステートメント](/ja/dbms/ai-search/application-integration/)は集計前の各行を読むので、同じ深さの制限で 5 行を受け取ります。ノード数、経路数、集計後の行数を区別してください。

NODE_PATH の ID を `|1|` のように区切りで囲むと、1 と 11 を区別できます。`INSTR` の確認で
現在の経路内での再訪だけを防ぎ、別の経路で同じノードに到達することは許します。

EDGE_PATH には関係 ID とともに方向を `F` または `R` で記録します。

`F` は保存された source→target の方向に、`R` はその逆方向に**探索したという印**です。 `R` で移動したことが、元の命題の意味を反転させるという意味ではありません。

たとえばポンプからベアリングへ逆方向に進んでも、元の命題は `ベアリング PART_OF ポンプ` のままです。

最短経路を一つだけ示すには、最終結果から深さと安定した経路キーを基準に代表を選びます。最短のノードを一つ見つけることと、すべての経路を列挙することは、コストも結果も異なります。

[関係の検索](/ja/dbms/ai-search/graph-search/)はこの方法で文書ごとの代表経路を決めます。
