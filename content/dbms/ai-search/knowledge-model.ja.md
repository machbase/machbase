---
type: dbms
title: 設備・関係・原文の根拠のモデル化
weight: 40
nextstep: ai-search/recursive-sql
toc: true
description: 機器の別名と実際の部品関係を区別し、検索結果の関係を元の文章までたどって確認できるように保存します。
aliases:
  - /dbms/ai-search-graphrag/knowledge-model/
  - /dbms-9.0/ai-search-graphrag/knowledge-model/
---

{{< dbms_since "v9.0.0" >}}

## 検索できる関係と根拠 {#searchable-relationships-and-evidence}

{{< dbms-path "原文までたどる" "ポンプ P-101" "ベアリング" "振動の症状" "根拠となる段落" "文書の版" >}}

別の工場でも同じ機器名を使うことがあります。検索や結合のたびに対象のナレッジベースを限定し、利用者に公開できる状態の関係だけを選びます。改訂後には旧版の根拠が残っていないことも確認します。

## 関係の表現 {#represent-a-relationship}

ポンプ P-101 の振動を調べると「ベアリングはポンプの部品です」という文が見つかりました。アプリは **ポンプとベアリング** をノード、**どの機器の部品か** を関係、**どの文書で確認した事実か** を根拠として保存します。すべて通常の TRANSACTION テーブルに入れます。

`WITH RECURSIVE` は、前の反復で見つけた行を次の反復の入力として使用します。この性質により、組織や部品の階層、関係網で到達できるノードとその経路を SQL で求められます。

オントロジー RAG では、質問に結び付く概念から出発して関係をたどり、関連する原文の候補を決めます。

```text
利用者の質問
 → 名前・別名の照合と概念の説明の意味検索
 → 開始概念の実際の ID を特定
 → 関係、方向、深さ、循環の条件に沿って探索
 → ノードと関係の根拠チャンクを収集
 → 候補集合内で文書のハイブリッド検索
 → 文書、経路、関係の根拠となる原文
 → 外部 LLM による回答と引用
```

- Machbase 9.0 Standard Edition では初期項と再帰項が読み取れるのは TRANSACTION テーブルです。後続の非再帰 CTE や最後の SELECT では、探索結果を TAG、LOG、LOOKUP、VOLATILE テーブルと結合できます。 [建物別のセンサー集計実習](/ja/dbms/tables/tag/patterns-scenarios/#building-sensors)
- グラフは通常のユーザーテーブルに保存します。専用の GRAPH テーブルの作成やグラフの登録は必要ありません。
- 関係コード、概念の分類、別名、根拠はすべて利用者が入れるデータです。SQL エンジンが `PART_OF` のようなコードの意味を知っていたり、OWL 規則を自動推論したりはしません。
- 以下の 5 つのテーブルは実習用のスキーマです。既存の文書やチャンクの保存先があれば、ノード、関係、根拠を結び付けて再利用できます。

<a id="setup-ref"></a>

## 実習の準備 {#setup}

[9.0 Standard の接続準備](/ja/dbms/ai-search/getting-started/#preparing-the-connection)で `M89_HOST`、`M89_PORT`、`M89_USER`、`M89_PASSWORD` を設定します。起動中の実習サーバーを使えます。先ほどの `M89_DOCS` や実際の埋め込みモデルは不要です。

1. `machsql` の `SHOW TABLES;` で、次の 5 つの名前が未使用か確認します。
2. [89_graph_setup.sql](/assets/dbms/ja/9.0/89_graph_setup.sql) をダウンロードしたディレクトリで、次のコマンドを 1 回実行します。
3. 成功件数とインデックスの状態を確認してから、[関係をたどる SQL](/ja/dbms/ai-search/recursive-sql/) または[グラフ検索](/ja/dbms/ai-search/graph-search/)に進みます。

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_setup.sql
```

すでに 5 表を作成した場合は準備 SQL を再実行しません。`CREATE` 失敗後に `INSERT` を続けると、主キーの重複エラーが続く場合があります。一部だけ作成した場合は、自分が作成したものと既存のものを区別してから[実習の後片付け](/ja/dbms/ai-search/troubleshooting/#clean-up)を確認します。名前を変える場合は準備 SQL、検索 SQL、Python プログラムのすべてで統一します。共有機器では `-p` を省き、パスワードを直接入力してください。

この例の `VECTOR(3)` は検索条件を比較するために決めた数値です。文章の実際の意味や現場設備の状態の判断には使用しないでください。

### 実習で使う 5 つのテーブル {#five-tables-for-the-exercise}

| テーブル | 役割 | 投入行数 |
|---|---|---:|
| M89_G_DOCUMENT | 文書の表題、出典、現在のバージョン、公開状態 | 4 |
| M89_G_CHUNK | 原文、位置、文書バージョン、VECTOR(3) | 5 |
| M89_G_NODE | 概念、別名、関係の種類 | 9 |
| M89_G_EDGE | source/predicate/target と承認状態および範囲 | 5 |
| M89_G_EVIDENCE | NODE/EDGE と原文チャンクおよび正確な引用の結び付け | 13 |

入力後は[開始ノードの検索](/ja/dbms/ai-search/graph-search/#seed)に進みます。本文の検索には 2 つの BM25 インデックス `M89_G_NODE_BM25` と `M89_G_CHUNK_BM25` の準備が必要です。最後の `WAIT` がタイムアウトした場合は、[インデックスのビュー](/ja/dbms/reference/system-catalog/search-indexes/)で `STATE` と `LAST_ERROR` を確認します。

内部 ID と参照、kb_id はすべて LONG（INT64）です。名前、コード、URI は文字列として保存します。

M89_G_NODE の 9 行は、一つのテーブルに三種類を併せて入れたものです。

- 5 つの `ENTITY` はポンプやベアリングなどの概念です。
- `RELATION_TYPE` の 3 行は関係の種類で、`predicate_id` がこれらの行を指します。
- `ALIAS` の 1 行が別名です。`canonical_id` で正規の概念と結び付けるため、別名ごとに概念を複製する必要がありません。

```text
ベアリング 2 ── PART_OF ────→ ポンプ 1
ベアリング 2 ── RELATED_TO ─→ 振動 3
振動 3       ── RELATED_TO ─→ ベアリング 2（循環）
点検手順 4   ── APPLIES_TO ─→ ベアリング 2
モーター 5                    （接続なし）
```

このデータには、後続の節で確認する状況をあえて仕込んであります。

- PART_OF の関係 101 と 105 は、同じ二つのノードを結んだ**平行な関係**です。
- 文書 30 は**未公開**です。
- 文書 40 のチャンクは、現在のバージョン 2 より古い**バージョン 1**です。

### 公開文書の判定基準 {#identify-documents-available-for-search}

| 文書 ID | 公開状態と現行版 | 関連する段落 ID | 公開検索の対象 |
|---|---|---|---|
| 10 | `PUBLISHED`, 1 | 201, 202 | 両方とも現行版 |
| 20 | `PUBLISHED`, 1 | 203 | 現行版。ポンプとのグラフ上の接続は別途確認 |
| 30 | `DRAFT`, 1 | 204 | 未公開のため除外 |
| 40 | `PUBLISHED`, 2 | 205 | 段落が版 1 のため除外 |

204 と 205 もポンプのノード 1 につながり、ベクトルを持っています。関係だけをたどると、未公開の下書きや改訂前の原文まで回答に含めてしまいます。実際の検索では公開状態、版、利用者のアクセス範囲を一緒に確認します。この実習の架空のデータで実際の設備状態を判定しないでください。


[89_graph_setup.sql 全文をダウンロード](/assets/dbms/ja/9.0/89_graph_setup.sql)

<details>
<summary>コード全体を表示</summary>

```sql
-- 新しい実習用 DB で一度だけ実行し、既存の M89_G_ オブジェクトがあれば中止してください。
CREATE TRANSACTION TABLE M89_G_DOCUMENT (
    document_id LONG PRIMARY KEY,
    kb_id LONG NOT NULL,
    title VARCHAR(256) NOT NULL,
    source_uri VARCHAR(1024) NOT NULL,
    current_version LONG NOT NULL,
    state VARCHAR(16) NOT NULL,
    external_key VARCHAR(256)
);

CREATE TRANSACTION TABLE M89_G_CHUNK (
    chunk_id LONG PRIMARY KEY,
    kb_id LONG NOT NULL,
    document_id LONG NOT NULL,
    document_version LONG NOT NULL,
    ordinal INTEGER NOT NULL,
    locator VARCHAR(256) NOT NULL,
    body TEXT NOT NULL,
    embedding VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-g-chunk-v1'),
    analysis_state VARCHAR(16) NOT NULL,
    extractor_version VARCHAR(128),
    fact_count INTEGER
);

CREATE TRANSACTION TABLE M89_G_NODE (
    node_id LONG PRIMARY KEY,
    kb_id LONG NOT NULL,
    node_kind VARCHAR(16) NOT NULL,
    label VARCHAR(256) NOT NULL,
    code VARCHAR(64),
    description VARCHAR(2048),
    search_text TEXT,
    state VARCHAR(16) NOT NULL,
    embedding VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-g-node-v1'),
    canonical_id LONG,
    label_key VARCHAR(256),
    source_kind VARCHAR(16),
    target_kind VARCHAR(16)
);

CREATE TRANSACTION TABLE M89_G_EDGE (
    edge_id LONG PRIMARY KEY,
    kb_id LONG NOT NULL,
    source_id LONG,
    predicate_id LONG,
    target_id LONG,
    state VARCHAR(16) NOT NULL,
    subject_text VARCHAR(256),
    predicate_text VARCHAR(128),
    object_text VARCHAR(256),
    extractor_version VARCHAR(128),
    canonical_edge_id LONG,
    scope_json TEXT
);

CREATE TRANSACTION TABLE M89_G_EVIDENCE (
    evidence_id LONG PRIMARY KEY,
    kb_id LONG NOT NULL,
    target_kind VARCHAR(8) NOT NULL,
    target_id LONG NOT NULL,
    chunk_id LONG NOT NULL,
    quote VARCHAR(2048) NOT NULL
);

CREATE INDEX M89_G_NODE_ALIAS_LOOKUP ON M89_G_NODE(kb_id,node_kind,label_key) INDEX_TYPE BTREE;
CREATE INDEX M89_G_NODE_KIND ON M89_G_NODE(kb_id,node_kind) INDEX_TYPE BTREE;
CREATE INDEX M89_G_NODE_CODE ON M89_G_NODE(kb_id,node_kind,code) INDEX_TYPE BTREE;
CREATE INDEX M89_G_EDGE_OUT ON M89_G_EDGE(kb_id,source_id,predicate_id) INDEX_TYPE BTREE;
CREATE INDEX M89_G_EDGE_IN ON M89_G_EDGE(kb_id,target_id,predicate_id) INDEX_TYPE BTREE;
CREATE INDEX M89_G_EVIDENCE_TARGET ON M89_G_EVIDENCE(kb_id,target_kind,target_id,chunk_id) INDEX_TYPE BTREE;
CREATE INDEX M89_G_EVIDENCE_CHUNK ON M89_G_EVIDENCE(kb_id,chunk_id,target_kind,target_id) INDEX_TYPE BTREE;
CREATE INDEX M89_G_CHUNK_DOCUMENT ON M89_G_CHUNK(kb_id,document_id,document_version) INDEX_TYPE BTREE;

CREATE INDEX M89_G_NODE_BM25 ON M89_G_NODE(search_text) INDEX_TYPE BM25 ANALYZER='CJK_EN';
CREATE INDEX M89_G_CHUNK_BM25 ON M89_G_CHUNK(body) INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_G_NODE_BM25 WAIT TIMEOUT 60;
ALTER INDEX M89_G_CHUNK_BM25 WAIT TIMEOUT 60;

INSERT INTO M89_G_DOCUMENT VALUES(10,1,'ポンプ点検','lab:pump',1,'PUBLISHED','pump');
INSERT INTO M89_G_DOCUMENT VALUES(20,1,'モーター点検','lab:motor',1,'PUBLISHED','motor');
INSERT INTO M89_G_DOCUMENT VALUES(30,1,'未公開の下書き','lab:draft',1,'DRAFT','draft');
INSERT INTO M89_G_DOCUMENT VALUES(40,1,'改訂文書','lab:version',2,'PUBLISHED','version');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(201,1,10,1,1,'paragraph-201','ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(202,1,10,1,2,'paragraph-202','ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。',TO_VECTOR('[0.8,0.2,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(203,1,20,1,1,'paragraph-203','モーターの絶縁点検手順。',TO_VECTOR('[0,1,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(204,1,30,1,1,'paragraph-204','ポンプの振動に関する未公開の下書き。',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(205,1,40,1,1,'paragraph-205','ポンプの振動に関する旧版。',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(1,1,'ENTITY','ポンプ P-101','P101','ポンプ P-101','ポンプ P-101','PUBLISHED',TO_VECTOR('[1,0,0]',3),'ポンプ p-101');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(2,1,'ENTITY','ベアリング','BEARING','ベアリング','ベアリング','PUBLISHED',TO_VECTOR('[0.8,0.2,0]',3),'ベアリング');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(3,1,'ENTITY','ベアリングの振動','VIBRATION','ベアリングの振動','ベアリングの振動','PUBLISHED',TO_VECTOR('[0.7,0.3,0]',3),'ベアリングの振動');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(4,1,'ENTITY','振動点検手順','CHECK','振動点検手順','振動点検手順','PUBLISHED',TO_VECTOR('[0.6,0.4,0]',3),'振動点検手順');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(5,1,'ENTITY','モーター','MOTOR','モーター','モーター','PUBLISHED',TO_VECTOR('[0,1,0]',3),'モーター');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1001,1,'RELATION_TYPE','PART_OF','PART_OF','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1002,1,'RELATION_TYPE','RELATED_TO','RELATED_TO','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1003,1,'RELATION_TYPE','APPLIES_TO','APPLIES_TO','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,state,canonical_id,label_key)
VALUES(2001,1,'ALIAS','P101','PUBLISHED',1,'p101');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(101,1,2,1001,1,'APPROVED','{"assertion":"ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(102,1,2,1002,3,'APPROVED','{"assertion":"ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(103,1,3,1002,2,'APPROVED','{"assertion":"ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(104,1,4,1003,2,'APPROVED','{"assertion":"ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(105,1,2,1001,1,'APPROVED','{"assertion":"ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EVIDENCE VALUES(401,1,'NODE',1,201,'ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。');
INSERT INTO M89_G_EVIDENCE VALUES(402,1,'NODE',2,201,'ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。');
INSERT INTO M89_G_EVIDENCE VALUES(403,1,'NODE',3,202,'ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。');
INSERT INTO M89_G_EVIDENCE VALUES(404,1,'NODE',4,202,'ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。');
INSERT INTO M89_G_EVIDENCE VALUES(405,1,'NODE',5,203,'モーターの絶縁点検手順。');
INSERT INTO M89_G_EVIDENCE VALUES(406,1,'NODE',2001,201,'ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。');
INSERT INTO M89_G_EVIDENCE VALUES(407,1,'NODE',1,204,'ポンプの振動に関する未公開の下書き。');
INSERT INTO M89_G_EVIDENCE VALUES(408,1,'NODE',1,205,'ポンプの振動に関する旧版。');
INSERT INTO M89_G_EVIDENCE VALUES(501,1,'EDGE',101,201,'ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。');
INSERT INTO M89_G_EVIDENCE VALUES(502,1,'EDGE',102,202,'ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。');
INSERT INTO M89_G_EVIDENCE VALUES(503,1,'EDGE',103,202,'ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。');
INSERT INTO M89_G_EVIDENCE VALUES(504,1,'EDGE',104,202,'ベアリングの振動はベアリングに関係します。振動点検手順はベアリングに適用されます。');
INSERT INTO M89_G_EVIDENCE VALUES(505,1,'EDGE',105,201,'ポンプ P-101 にはベアリングが含まれます。ベアリングはポンプの部品です。');
ALTER INDEX M89_G_NODE_BM25 WAIT TIMEOUT 60;
ALTER INDEX M89_G_CHUNK_BM25 WAIT TIMEOUT 60;
```

</details>


## 原文との照合 {#compare-with-the-original-text}

`M89_G_EDGE` の関係 101 は `2 → 1` で、ベアリング 2 がポンプ 1 の一部であることを示します。`M89_G_EVIDENCE` の根拠 501 を見ると、段落 201 と原文の引用につながります。`M89_G_CHUNK` と `M89_G_DOCUMENT` で位置 `paragraph-201`、タイトル「ポンプ点検」、出典 `lab:pump` を照合できます。

主キー、NOT NULL、インデックスだけではオントロジーの意味上の制約までは保証できません。次の項目を取り込みプログラムと検索 SQL で確認してください。

- ノードと関係の `kb_id` の一致
- 述語の `source_kind` と `target_kind`
- 各引用が実際の原文を指すか
- 承認状態と文書バージョン

単語が似ているだけで概念を結び付けず、文書ごと、関係ごとに原文の根拠を確認してオントロジーを検証します。
