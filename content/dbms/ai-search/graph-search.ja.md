---
type: dbms
title: 関係で候補を絞るハイブリッド検索
weight: 60
nextstep: ai-search/ollama
toc: true
description: 「P-101 の振動を点検するには？」という質問から、設備に関連する資料とそこにたどり着いた経路を取得します。
aliases:
  - /dbms/ai-search-graphrag/graph-search/
  - /dbms-9.0/ai-search-graphrag/graph-search/
---

{{< dbms_since "v9.0.0" >}}

[グラフ用の 5 表を準備](/ja/dbms/ai-search/knowledge-model/#setup)してから 2 つのクエリファイルを実行します。最初のファイルはポンプを見つけ、直接検索した結果を表示します。2 つ目はポンプとの関係を確認できた段落だけを残します。どちらも読み取り専用で、埋め込みモデルは不要です。

{{< dbms-path "ポンプの振動に関する質問の候補範囲" "5 段落" "公開中の現行版 3 段落" "ポンプに関連する 2 段落" "経路と根拠を含む 8 行" >}}

## 回答に添える根拠 {#evidence-to-keep-with-the-answer}

| 情報 | 読者が確認すること |
|---|---|
| 開始ノード | 対象のナレッジベースにある機器が、質問の P-101 と同じか確認 |
| 経路 | 部品や症状につながる関係と探索方向を照合 |
| 原文 | 該当する文のタイトル、改訂版、段落の位置を確認 |

関連候補が見つからない場合は、[検索失敗の診断](/ja/dbms/ai-search/troubleshooting/)でノードの状態とフィルターを先に確認してください。

<a id="seed-ref"></a>

## 開始ノードの選択 {#seed}

[グラフ実習データ](/ja/dbms/ai-search/knowledge-model/)を先に準備します。関係で文書候補を絞り込んだうえで、ハイブリッド検索で順位を決定します。

実際の利用者の質問には node_id は含まれていません。開始概念は、アプリが次の順序で探します。

1. LLM や識別子の抽出で、質問から用語の候補を取り出します。
2. DB の正規名と別名にその候補があるかを確認します。
3. 完全に一致する表現がなければ、概念説明に対するベクトル検索と BM25 検索で候補を補います。

3 段階目で得た検索スコアは順位を決める値であり、正解である確率ではありません。

次の三つの SQL は、それぞれ別名の確認、概念のハイブリッド検索、グラフの制限なしの文書ハイブリッド検索です。例題の質問ベクトルは合成の `[1,0,0]` です。

[89_graph_seeds.sql をダウンロード](/assets/dbms/ja/9.0/89_graph_seeds.sql)

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_seeds.sql
```

結果セットは 3 つです。最初に別名 1 件、次に概念検索と原文検索で各 3 行を確認します。`M89_G_NODE` や `M89_G_CHUNK` が見つからない場合は、準備時と同じサーバー、DB、所有者かを確認してください。

<details>
<summary>コード全体を表示</summary>

```sql
-- 正式名と別名を確認します。
SELECT * FROM (
SELECT N.node_id,N.node_kind,N.label,N.description,
       N.label_key AS matched_alias,CAST(1 AS DOUBLE) AS seed_score,
       'EXACT_NAME' AS match_method
FROM M89_G_NODE N
WHERE N.kb_id=1 AND N.state='PUBLISHED' AND N.label_key IN ('p101')
  AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
  AND EXISTS(SELECT 1 FROM M89_G_EVIDENCE NS,M89_G_CHUNK C,M89_G_DOCUMENT D
      WHERE NS.kb_id=N.kb_id AND NS.target_kind='NODE' AND NS.target_id=N.node_id
        AND C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id
        AND D.document_id=C.document_id AND D.kb_id=C.kb_id
        AND D.state='PUBLISHED' AND D.current_version=C.document_version)
UNION ALL
-- 最初にコードと別名の完全一致を検索します。
-- alias_key は取込時と同じ NFC と大文字小文字の規則で正規化した値です。
SELECT N.node_id,N.node_kind,N.label,N.description,
       A.label_key AS matched_alias,CAST(1 AS DOUBLE) AS seed_score,
       'EXACT_ALIAS' AS match_method
FROM M89_G_NODE A,
     M89_G_NODE N
WHERE (A.node_kind='ALIAS' AND A.state='PUBLISHED' AND A.kb_id=1 AND A.label_key IN ('p101')
  AND N.state='PUBLISHED'
  AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
  AND EXISTS(
      SELECT 1 FROM M89_G_EVIDENCE AE,
     M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (AE.kb_id=A.kb_id AND AE.target_kind='NODE' AND AE.target_id=A.node_id
        AND D.state='PUBLISHED' AND D.current_version=C.document_version)
  AND (C.chunk_id=AE.chunk_id AND C.kb_id=AE.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
)
  AND EXISTS(
      SELECT 1 FROM M89_G_EVIDENCE NS,
     M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (NS.target_kind='NODE' AND NS.kb_id=N.kb_id AND NS.target_id=N.node_id
        AND D.state='PUBLISHED' AND D.current_version=C.document_version)
  AND (C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
))
  AND (N.node_id=A.canonical_id AND N.kb_id=A.kb_id)
) MATCHES
ORDER BY matched_alias,node_id;

-- 質問ベクトルとテキストで概念を検索します。
-- 名前を含まない質問でも、質問全体を使って概念とエンティティの説明を検索します。
SELECT R.node_id,R.node_kind,R.label,R.description,
       R.__SEARCH_VECTOR_DISTANCE,R.__SEARCH_TEXT_SCORE,
       R.__SEARCH_SCORE AS seed_score,'HYBRID' AS match_method
FROM HYBRID_SEARCH(
    TABLE M89_G_NODE AS N,
    VECTOR N.embedding,TEXT N.search_text,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    QUERY_TEXT 'ポンプ 振動',
    SPACE 'm89-g-node-v1',METRIC COSINE,MODE EXACT,
    VECTOR_CANDIDATES 100,TEXT_CANDIDATES 100,
    FILTER(
        N.kb_id=1 AND N.state='PUBLISHED'
        AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
        AND EXISTS(
            SELECT 1 FROM M89_G_EVIDENCE NS,
     M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (NS.target_kind='NODE' AND NS.kb_id=N.kb_id AND NS.target_id=N.node_id
              AND D.state='PUBLISHED' AND D.current_version=C.document_version)
  AND (C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
)
    ),
    TOP_K 3
) R
ORDER BY R.__SEARCH_SCORE DESC,R.node_id;

-- グラフの制約なしで文書を直接検索し、結果を区別して示します。
SELECT R.chunk_id,R.body,R.document_id,R.document_version,R.locator,
       D.title,D.source_uri,R.__SEARCH_SCORE AS document_score
FROM HYBRID_SEARCH(
    TABLE M89_G_CHUNK AS C,VECTOR C.embedding,TEXT C.body,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT 'ポンプ 振動',
    SPACE 'm89-g-chunk-v1',METRIC COSINE,MODE EXACT,
    VECTOR_CANDIDATES 100,TEXT_CANDIDATES 100,
    FILTER(
        C.kb_id=1
        AND EXISTS(
            SELECT 1 FROM M89_G_DOCUMENT D
            WHERE D.document_id=C.document_id AND D.kb_id=C.kb_id
              AND D.state='PUBLISHED' AND D.current_version=C.document_version
        )
    ),
    TOP_K 3
) R,M89_G_DOCUMENT D
WHERE D.document_id=R.document_id AND D.kb_id=1
  AND D.state='PUBLISHED' AND D.current_version=R.document_version
ORDER BY R.__SEARCH_SCORE DESC,R.chunk_id;
```

</details>

- 別名 `p101` は正規の ENTITY ノード 1 を指し、`match_method` は `EXACT_ALIAS` です。
- 概念検索の結果は ID 1（ポンプ P-101）、4（振動点検手順）、3（ベアリングの振動）の順です。候補は ENTITY だけです。同じテーブルにある ALIAS と RELATION_TYPE の行は順位に含めません。
- 原文の直接検索は公開済みで現行版の 201、202、203 を返します。グラフではつながっていないモーターのチャンク 203 も検索範囲に入ります。
- 未公開の 204 と旧バージョンの 205 は、直接検索でも除外されます。

保存するときと質問するときで、同じモデル、revision、前処理、正規化、SPACE のベクトルを使う必要があります。この節の 3 次元の合成ベクトルを、実際の BGE-M3 の 1024 次元ベクトルと混ぜないでください。

`TO_VECTOR` は、数値配列が書かれたテキストを VECTOR に変換する関数です。文を埋め込むわけではありません。

<a id="evidence-ref"></a>

## グラフの候補とハイブリッド検索の組み合わせ {#evidence}

グラフをたどって見つけた原文の ID を `HYBRID_SEARCH` の FILTER に渡すと、**二つの検索分岐が Top-N を選ぶ前に**候補が制限されます。

この例題は値をすべて固定しています。開始点はポンプ 1、最大の深さは 2、文書の Top-K は 3 です。実際のアプリでは、検証した開始点、業務範囲、深さ、質問ベクトルをバインドして渡します。

| CTE | 行うこと |
|---|---|
| readable_chunks | 公開文書の現在バージョンのチャンク |
| readable_nodes / readable_edges | 現在の原文の根拠がある公開ノード、および承認済みの関係と述語の型の確認 |
| seeds / arcs / walk | 開始点、双方向の関係、深さ、経路、循環条件 |
| best_nodes | 開始点ごとの到達ノードの代表経路 |
| candidate_routes / candidate_keys | 連結の理由と、区別された文書候補の集合 |
| hits | 候補の中での Hybrid Top-K |
| picked_routes / path_steps | 最終的な文書の代表経路と各段階 |
| result_rows | HIT/PATH/STEP/EDGE_SOURCE を同じ結果集合として返却 |

次は、グラフ探索から文書検索と根拠の返却までを一つの文で行う全体の SQL です。長いですが省略した部分はないため、`89_graph_rag.sql` として保存すればそのまま実行できます。


[89_graph_rag.sql をダウンロード](/assets/dbms/ja/9.0/89_graph_rag.sql)

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_rag.sql
```

このファイルの `seeds` はノード 1 を直接指定しています。前のファイルの結果を自動では受け取りません。アプリで別の設備を検索するには、開始ノードの特定と値のバインドが必要です。

<details>
<summary>コード全体を表示</summary>

```sql
-- 文脈は双方向に探索し、元の関係の向きは F/R で保持します。
-- 既定では 6 種類のドメイン関係だけをたどります。分類関係は明示的なポリシーで許可します。
-- 確認済みのシード ID の数だけ名前付きバインド変数を展開します。
-- Standard の TRANSACTION テーブルで再帰探索と原文検索を結び付けます。
-- 深さ 2 が 0～4 の範囲にあることを確認し、seed_id の重複はアプリで除きます。
-- 内部キーは LONG です。経路だけを CAST と 19 桁の LPAD で文字列化します。
WITH RECURSIVE
readable_chunks AS (
    SELECT C.chunk_id,C.kb_id,C.document_id,C.document_version,
           C.locator,C.body,D.title,D.source_uri
    FROM M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (C.kb_id=1 AND D.state='PUBLISHED'
      AND C.document_version=D.current_version)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
),
readable_nodes AS (
    SELECT N.node_id,N.node_kind,N.label
    FROM M89_G_NODE N
    WHERE N.kb_id=1 AND N.state='PUBLISHED'
      AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
      AND EXISTS(
          SELECT 1 FROM M89_G_EVIDENCE NS,
     M89_G_CHUNK C,M89_G_DOCUMENT D
WHERE (NS.target_kind='NODE' AND NS.kb_id=1 AND NS.target_id=N.node_id)
  AND (C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id
       AND D.state='PUBLISHED' AND D.current_version=C.document_version)
)
),
readable_edges AS (
    SELECT E.edge_id,E.source_id,E.predicate_id,E.target_id,P.code AS predicate_code
    FROM M89_G_EDGE E,
     readable_nodes S,
     readable_nodes T,
     M89_G_NODE P
WHERE (E.kb_id=1 AND E.state='APPROVED'
      AND EXISTS(
          SELECT 1 FROM M89_G_EVIDENCE ES,
     M89_G_CHUNK C,M89_G_DOCUMENT D
WHERE (ES.target_kind='EDGE' AND ES.kb_id=1 AND ES.target_id=E.edge_id)
  AND (C.chunk_id=ES.chunk_id AND C.kb_id=ES.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id
       AND D.state='PUBLISHED' AND D.current_version=C.document_version)
))
  AND (S.node_id=E.source_id)
  AND (T.node_id=E.target_id)
  AND (P.node_id=E.predicate_id AND P.kb_id=E.kb_id
      AND P.node_kind='RELATION_TYPE' AND P.state='PUBLISHED'
      AND P.source_kind=S.node_kind AND P.target_kind=T.node_kind)
),
seeds AS (
    SELECT N.node_id AS seed_id,CAST(1.0 AS DOUBLE) AS seed_score
    FROM readable_nodes N WHERE N.node_id IN (1)
),
arcs AS (
    SELECT E.edge_id,E.source_id AS from_id,E.target_id AS to_id,
           E.predicate_id,E.predicate_code,'F' AS direction
    FROM readable_edges E
    WHERE E.predicate_code IN ('PART_OF','REQUIRES','APPLIES_TO','SUPPORTS','LIMITED_BY','RELATED_TO')
       OR ('context'='taxonomy' AND E.predicate_code IN ('INSTANCE_OF','SUBCLASS_OF'))
    UNION ALL
    SELECT E.edge_id,E.target_id AS from_id,E.source_id AS to_id,
           E.predicate_id,E.predicate_code,'R' AS direction
    FROM readable_edges E
    WHERE E.predicate_code IN ('PART_OF','REQUIRES','APPLIES_TO','SUPPORTS','LIMITED_BY','RELATED_TO')
       OR ('context'='taxonomy' AND E.predicate_code IN ('INSTANCE_OF','SUBCLASS_OF'))
),
walk(seed_id,node_id,depth,from_id,edge_id,predicate_id,predicate_code,direction,route_key,node_path) AS (
    SELECT S.seed_id,S.seed_id,0,
           CAST(NULL AS LONG),CAST(NULL AS LONG),CAST(NULL AS LONG),
           CAST(NULL AS VARCHAR(64)),CAST(NULL AS VARCHAR(4)),
           CAST('@' AS VARCHAR(1024)),
           CAST('|' || CAST(S.seed_id AS VARCHAR(20)) || '|' AS VARCHAR(1024))
    FROM seeds S

    UNION ALL

    SELECT W.seed_id,A.to_id,W.depth+1,W.node_id,A.edge_id,
           A.predicate_id,A.predicate_code,A.direction,
           CAST(W.route_key || '/' || LPAD(CAST(A.edge_id AS VARCHAR(20)),19,'0')
                || A.direction AS VARCHAR(1024)),
           CAST(W.node_path || CAST(A.to_id AS VARCHAR(20)) || '|' AS VARCHAR(1024))
    FROM walk W,
     arcs A
WHERE (W.depth<2
      AND INSTR(W.node_path,'|' || CAST(A.to_id AS VARCHAR(20)) || '|')=0)
  AND (A.from_id=W.node_id)
),
best_nodes AS (
    SELECT W.*
    FROM walk W
    WHERE NOT EXISTS(
        SELECT 1 FROM walk B
        WHERE B.seed_id=W.seed_id AND B.node_id=W.node_id
          AND (B.depth<W.depth OR
               (B.depth=W.depth AND B.route_key<W.route_key))
    )
),
candidate_routes AS (
    SELECT W.seed_id,W.node_id,W.depth,W.route_key,
           NS.chunk_id,'NODE' AS attachment_kind,
           W.node_id AS attachment_id,NS.evidence_id AS source_ref,NS.quote
    FROM best_nodes W,
     M89_G_EVIDENCE NS,
     readable_chunks C
WHERE (NS.target_id=W.node_id AND NS.target_kind='NODE' AND NS.kb_id=1)
  AND (C.chunk_id=NS.chunk_id)
UNION ALL

    SELECT W.seed_id,W.node_id,W.depth,W.route_key,
           ES.chunk_id,'EDGE' AS attachment_kind,
           W.edge_id AS attachment_id,ES.evidence_id AS source_ref,ES.quote
    FROM walk W,
     M89_G_EVIDENCE ES,
     readable_chunks C
WHERE (ES.target_id=W.edge_id AND ES.target_kind='EDGE' AND ES.kb_id=1)
  AND (C.chunk_id=ES.chunk_id)
),
candidate_keys AS (
    SELECT DISTINCT chunk_id FROM candidate_routes
),
hits AS (
    SELECT R.chunk_id,R.__SEARCH_SCORE AS document_score
    FROM HYBRID_SEARCH(
        TABLE M89_G_CHUNK AS C,
        VECTOR C.embedding,TEXT C.body,
        QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
        QUERY_TEXT 'ポンプ 振動',
        SPACE 'm89-g-chunk-v1',METRIC COSINE,MODE EXACT,
        VECTOR_CANDIDATES 100,TEXT_CANDIDATES 100,
        FILTER(C.kb_id=1 AND C.chunk_id IN (
            SELECT chunk_id FROM candidate_keys
        )),
        TOP_K 3
    ) R
),
picked_routes AS (
    SELECT P.*
    FROM candidate_routes P,
     hits H
WHERE (NOT EXISTS(
        SELECT 1 FROM candidate_routes B
        WHERE B.seed_id=P.seed_id AND B.chunk_id=P.chunk_id
          AND (
              B.depth<P.depth OR
              (B.depth=P.depth AND B.route_key<P.route_key) OR
              (B.depth=P.depth AND B.route_key=P.route_key
               AND B.attachment_kind<P.attachment_kind) OR
              (B.depth=P.depth AND B.route_key=P.route_key
               AND B.attachment_kind=P.attachment_kind AND B.source_ref<P.source_ref)
          )
    ))
  AND (H.chunk_id=P.chunk_id)
),
path_steps AS (
    SELECT P.chunk_id,P.seed_id,P.route_key,
           W.depth AS step_no,W.from_id,W.edge_id,W.predicate_id,W.predicate_code,
           W.node_id AS to_id,W.direction
    FROM picked_routes P,
     walk W
WHERE (W.seed_id=P.seed_id AND W.depth>0
      AND SUBSTR(P.route_key,1,LENGTH(W.route_key))=W.route_key)
),
result_rows AS (
    SELECT 'HIT' AS record_type,H.chunk_id AS hit_chunk_id,H.document_score,
           CAST(NULL AS LONG) AS seed_id,CAST(NULL AS DOUBLE) AS seed_score,
           CAST(NULL AS VARCHAR(1024)) AS path_key,CAST(NULL AS INTEGER) AS step_no,
           CAST(NULL AS LONG) AS from_id,CAST(NULL AS LONG) AS predicate_id,
           CAST(NULL AS VARCHAR(64)) AS predicate_code,CAST(NULL AS LONG) AS to_id,
           CAST(NULL AS VARCHAR(4)) AS direction,CAST(NULL AS LONG) AS edge_id,
           C.chunk_id AS source_chunk_id,C.title,C.source_uri,C.locator,C.body,
           CAST(NULL AS VARCHAR(2048)) AS quote,
           CAST(NULL AS VARCHAR(16)) AS attachment_kind,
           CAST(NULL AS LONG) AS attachment_id,CAST(NULL AS TEXT) AS scope_json
    FROM hits H,
     readable_chunks C
WHERE (C.chunk_id=H.chunk_id)
UNION ALL

    SELECT 'PATH',P.chunk_id,H.document_score,P.seed_id,S.seed_score,
           P.route_key,P.depth,CAST(NULL AS LONG),CAST(NULL AS LONG),
           CAST(NULL AS VARCHAR(64)),P.node_id,CAST(NULL AS VARCHAR(4)),CAST(NULL AS LONG),
           C.chunk_id,C.title,C.source_uri,C.locator,CAST(NULL AS TEXT),
           P.quote,P.attachment_kind,P.attachment_id,CAST(NULL AS TEXT)
    FROM picked_routes P,
     seeds S,
     hits H,
     readable_chunks C
WHERE (S.seed_id=P.seed_id)
  AND (H.chunk_id=P.chunk_id)
  AND (C.chunk_id=P.chunk_id)
UNION ALL

    SELECT 'STEP',P.chunk_id,H.document_score,P.seed_id,S.seed_score,
           P.route_key,P.step_no,P.from_id,P.predicate_id,P.predicate_code,P.to_id,
           P.direction,P.edge_id,CAST(NULL AS LONG),CAST(NULL AS VARCHAR(256)),
           CAST(NULL AS VARCHAR(1024)),CAST(NULL AS VARCHAR(256)),CAST(NULL AS TEXT),
           CAST(NULL AS VARCHAR(2048)),CAST(NULL AS VARCHAR(16)),CAST(NULL AS LONG),E.scope_json
    FROM path_steps P,
     seeds S,
     hits H,M89_G_EDGE E
WHERE (S.seed_id=P.seed_id)
  AND (H.chunk_id=P.chunk_id)
  AND (E.edge_id=P.edge_id AND E.kb_id=1)
UNION ALL

    SELECT 'EDGE_SOURCE',P.chunk_id,H.document_score,P.seed_id,S.seed_score,
           P.route_key,P.step_no,P.from_id,P.predicate_id,P.predicate_code,P.to_id,
           P.direction,P.edge_id,C.chunk_id,C.title,C.source_uri,C.locator,C.body,ES.quote,
           CAST(NULL AS VARCHAR(16)),CAST(NULL AS LONG),E.scope_json
    FROM path_steps P,
     seeds S,
     hits H,
     M89_G_EVIDENCE ES,M89_G_EDGE E,
     readable_chunks C
WHERE (S.seed_id=P.seed_id)
  AND (H.chunk_id=P.chunk_id)
  AND (ES.target_id=P.edge_id AND ES.target_kind='EDGE' AND ES.kb_id=1)
  AND (C.chunk_id=ES.chunk_id)
  AND (E.edge_id=P.edge_id AND E.kb_id=1)
)
SELECT *
FROM result_rows
ORDER BY document_score DESC,hit_chunk_id,seed_id,path_key,record_type,step_no,source_chunk_id;
```

</details>


### 結果の読み方 {#how-to-read-the-result}

| record_type | 意味 |
|---|---|
| HIT | 検索された文書チャンクとスコア |
| PATH | その文書を選んだ連結の理由と原文の引用 |
| STEP | 代表経路の関係 ID、両端点、述語、F/R、scope_json |
| EDGE_SOURCE | 各関係を裏付ける正確な引用と原文の位置 |

### 段落 201 と 202 がつながる理由 {#why-passages-201-and-202-match}

| 検索された段落 | 代表経路 | 確認する原文 |
|---|---|---|
| 201 | ポンプ 1 から直接到達。深さ 0 | `lab:pump` の `paragraph-201`。ベアリングはポンプの一部 |
| 202 | ポンプ 1 → ベアリング 2 → ベアリングの振動 3。深さ 2 | `lab:pump` の `paragraph-202`。ベアリングと振動点検手順の関係 |

段落 202 の最初の `STEP` は関係 101 の `R` です。元の `ベアリング PART_OF ポンプ` を、ポンプからベアリングへ逆にたどります。次は関係 102 の `F` で、ベアリングからベアリングの振動へ進みます。`EDGE_SOURCE` にはそれぞれの根拠となる段落 201、202 が表示されます。表示順だけで行を結び付けず、`hit_chunk_id`、経路、ステップ番号を照合してください。

この実習の **HIT は 201 と 202 の 2 件** です。ほかのチャンクが除外される理由はそれぞれ異なります。

- 203 は公開された現在のバージョンですが、グラフの連結がないため**グラフ候補**から外れます。
- 204 は未公開、205 は旧バージョンのため、**状態とバージョンの条件**で外れます。

全結果は 8 行です。`HIT` と `PATH` が各 2 行あります。2 段階でつながる 202 だけに `STEP` と `EDGE_SOURCE` がそれぞれ 2 行ずつあります。したがって 201 関連は 2 行、202 関連は 6 行です。`TOP_K=3` が制限するのは文書候補数であり、経路と根拠の行がさらに加わります。

Top-K を適用する**順序**が結果を変えます。経路と根拠を JOIN した後に文書の Top-K を適用すると、根拠の多い一つの文書が上位を占めてしまい、他の文書が外れることがあります。

そのためこの SQL は、まず文書を Top-K で選び、その文書の代表経路と関係の根拠を後から結び付けます。

`scope_json` は、命題の範囲、条件、極性、対照となる原文などを入れておくアプリ側のフィールドです。値を保存したからといって、条件の論理判定が自動的に行われるわけではありません。

### 業務権限と原文の改訂版の確認 {#check-access-and-document-revisions}

この SQL は `kb_id=1` の資料で、公開されたノードと関係タイプ、承認済みの関係、公開文書の現行版を確認します。例にはユーザー別のアクセスリストがありません。`kb_id=1` という条件だけでは、利用者がその中のすべての文書を読んでよいかは判断できません。

- **開始候補を選ぶ段階から**、利用者に公開できるノードと別名だけを読み取ります。
- **経路を組み立てるとき** は始点、終点、関係、根拠文書の拠点とアクセス権限を確認します。利用者が読めない文書だけを根拠にする関係は経路からも除外します。
- **検索前と引用を返す前** に同じ許可基準を適用します。[検索関数内に FILTER を指定する方法](/ja/dbms/ai-search/search-indexes/#permissions-and-business-filters)を確認してください。

読み取り一貫性は**一つの文**の中でのみ保証されます。この SQL 一つに含まれる再帰、原文候補、検索は同じ読み取り時点を共有します。

一方、開始概念の発見 SQL、本検索の SQL、追加命題の SQL のように、**アプリが分けて実行した複数の文は一つの snapshot ではありません。**

グラフの結果が空で全文書検索で補う場合も、同じ権限条件を保ち、根拠の出所を GRAPH と DIRECT に分けて表示します。
