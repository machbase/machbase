---
type: docs
title: '11.5 概念、関係、根拠のモデルを作る'
weight: 50
toc: true
aliases:
  - /dbms-9.0/ai-search-graphrag/knowledge-model/
---

{{< dbms_since "v9.0.0" >}}

文書から抽出した概念と関係を、原文の根拠に結び付けます。専用のGRAPHテーブルではなく、通常のTRANSACTIONテーブルを使用します。

`WITH RECURSIVE` は、前の反復で見つけた行を次の反復の入力として使用します。この性質により、
組織や部品の階層、関係網で到達できるノードとその経路をSQLで求められます。

オントロジーRAGでは、質問に結び付く概念から出発して関係をたどり、関連する原文の候補を
決めます。

```text
利用者の質問
 → 名前と別名の確認 / 概念説明の意味検索
 → 開始概念の実際のIDを決定
 → 関係、方向、深さ、循環条件で探索
 → ノードと関係の根拠チャンク集合
 → 候補集合の中でHybrid文書検索
 → 文書、連結経路、関係の原文
 → 外部LLMの回答と引用
```

- Machbase 9.0 Standard Edition では初期項と再帰項が読み取れるのは TRANSACTION テーブルです。後続の非再帰 CTE や最後の SELECT では、探索結果を TAG、LOG、LOOKUP、VOLATILE テーブルと結合できます。 [建物別のセンサー集計実習](../../tag-table-usage/patterns-scenarios/#building-sensors)
- グラフは通常のユーザーテーブルに保存します。専用のGRAPHテーブルの作成やグラフの登録は必要ありません。
- 関係コード、概念の分類、別名、根拠はすべて利用者が入れるデータです。SQLエンジンが `PART_OF`
  のようなコードの意味を知っていたり、OWL規則を自動推論したりはしません。
- 以下の5つのテーブルは演習用のスキーマです。既存の文書やチャンクの保存先があれば、ノード、関係、根拠を結び付けて再利用できます。

## 演習の準備

DBMS 9.0 Standard の**専用演習サーバー**を用意します。すでに稼働している場合は、DBの作成とサーバーの起動を
再度行う必要はありません。

既存の業務オブジェクトと名前が衝突しないことを確認してから、以下のSQLをファイルに保存して
`machsql -f` で実行します。

```bash
export MACHBASE_HOME=/opt/machbase89-lab
export PATH="$MACHBASE_HOME/bin:$PATH"
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp '실습 DB 비밀번호: ' M89_PASSWORD
export M89_PASSWORD
printf '\n'

machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_setup.sql
```

例題の `M89_G_` オブジェクトは、すべてこの節で新しく作る演習用です。名前が衝突する場合は、業務
テーブルを消すのではなく、演習側の名前を変えてください。

ベクトルに入れた三つの数値は、SQLの動作を確認するための**合成値**です。文の意味を表す埋め込みでも、
検索精度を保証する資料でもありません。

### 演習の5つのテーブル

| テーブル | 役割 | 投入行数 |
|---|---|---:|
| M89_G_DOCUMENT | 文書の表題、出典、現在のバージョン、公開状態 | 4 |
| M89_G_CHUNK | 原文、位置、文書バージョン、VECTOR(3) | 5 |
| M89_G_NODE | 概念、別名、関係の種類 | 9 |
| M89_G_EDGE | source/predicate/target と承認状態および範囲 | 5 |
| M89_G_EVIDENCE | NODE/EDGE と原文チャンクおよび正確な引用の結び付け | 13 |

内部IDと参照、kb_idはすべてLONG（INT64）です。名前、コード、URIは文字列として保存します。

M89_G_NODEの9行は、一つのテーブルに三種類を併せて入れたものです。

- ENTITY 5件: 概念そのもの
- RELATION_TYPE 3件: 関係の種類。`predicate_id` がこの行を指します
- ALIAS 1件: 別名。`canonical_id` が正規の概念を指すため、別名ごとに概念を複製しません

```text
ベアリング2 ── PART_OF ──→ ポンプ1
ベアリング2 ── RELATED_TO ──→ 振動3
振動3       ── RELATED_TO ──→ ベアリング2  (循環)
点検手順4   ── APPLIES_TO ──→ ベアリング2
モーター5                                  (連結なし)
```

このデータには、後続の節で確認する状況をあえて仕込んであります。

- PART_OFの関係101と105は、同じ二つのノードを結んだ**平行な関係**です。
- 文書30は**未公開**です。
- 文書40のチャンクは、現在のバージョン2より古い**バージョン1**です。

このグラフは学習用の仮想データであり、実際の設備を判定するための知識ではありません。


[コード全体のダウンロード: 89_graph_setup.sql](/assets/dbms-9.0/89_graph_setup.sql)

<details>
<summary>コード全体を見る</summary>

```sql
-- 新しい専用の演習DBで一度だけ実行する。既存の M89_G_ オブジェクトがあれば中断する。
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

INSERT INTO M89_G_DOCUMENT VALUES(10,1,'펌프 점검','lab:pump',1,'PUBLISHED','pump');
INSERT INTO M89_G_DOCUMENT VALUES(20,1,'모터 점검','lab:motor',1,'PUBLISHED','motor');
INSERT INTO M89_G_DOCUMENT VALUES(30,1,'미공개 초안','lab:draft',1,'DRAFT','draft');
INSERT INTO M89_G_DOCUMENT VALUES(40,1,'개정 문서','lab:version',2,'PUBLISHED','version');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(201,1,10,1,1,'paragraph-201','펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(202,1,10,1,2,'paragraph-202','베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.',TO_VECTOR('[0.8,0.2,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(203,1,20,1,1,'paragraph-203','모터 절연 점검 절차.',TO_VECTOR('[0,1,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(204,1,30,1,1,'paragraph-204','펌프 진동 미공개 초안.',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(205,1,40,1,1,'paragraph-205','펌프 진동 이전 버전.',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(1,1,'ENTITY','펌프 P-101','P101','펌프 P-101','펌프 P-101','PUBLISHED',TO_VECTOR('[1,0,0]',3),'펌프 p-101');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(2,1,'ENTITY','베어링','BEARING','베어링','베어링','PUBLISHED',TO_VECTOR('[0.8,0.2,0]',3),'베어링');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(3,1,'ENTITY','베어링 진동','VIBRATION','베어링 진동','베어링 진동','PUBLISHED',TO_VECTOR('[0.7,0.3,0]',3),'베어링 진동');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(4,1,'ENTITY','진동 점검 절차','CHECK','진동 점검 절차','진동 점검 절차','PUBLISHED',TO_VECTOR('[0.6,0.4,0]',3),'진동 점검 절차');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(5,1,'ENTITY','모터','MOTOR','모터','모터','PUBLISHED',TO_VECTOR('[0,1,0]',3),'모터');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1001,1,'RELATION_TYPE','PART_OF','PART_OF','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1002,1,'RELATION_TYPE','RELATED_TO','RELATED_TO','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1003,1,'RELATION_TYPE','APPLIES_TO','APPLIES_TO','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,state,canonical_id,label_key)
VALUES(2001,1,'ALIAS','P101','PUBLISHED',1,'p101');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(101,1,2,1001,1,'APPROVED','{"assertion":"펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(102,1,2,1002,3,'APPROVED','{"assertion":"베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(103,1,3,1002,2,'APPROVED','{"assertion":"베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(104,1,4,1003,2,'APPROVED','{"assertion":"베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(105,1,2,1001,1,'APPROVED','{"assertion":"펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EVIDENCE VALUES(401,1,'NODE',1,201,'펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.');
INSERT INTO M89_G_EVIDENCE VALUES(402,1,'NODE',2,201,'펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.');
INSERT INTO M89_G_EVIDENCE VALUES(403,1,'NODE',3,202,'베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.');
INSERT INTO M89_G_EVIDENCE VALUES(404,1,'NODE',4,202,'베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.');
INSERT INTO M89_G_EVIDENCE VALUES(405,1,'NODE',5,203,'모터 절연 점검 절차.');
INSERT INTO M89_G_EVIDENCE VALUES(406,1,'NODE',2001,201,'펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.');
INSERT INTO M89_G_EVIDENCE VALUES(407,1,'NODE',1,204,'펌프 진동 미공개 초안.');
INSERT INTO M89_G_EVIDENCE VALUES(408,1,'NODE',1,205,'펌프 진동 이전 버전.');
INSERT INTO M89_G_EVIDENCE VALUES(501,1,'EDGE',101,201,'펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.');
INSERT INTO M89_G_EVIDENCE VALUES(502,1,'EDGE',102,202,'베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.');
INSERT INTO M89_G_EVIDENCE VALUES(503,1,'EDGE',103,202,'베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.');
INSERT INTO M89_G_EVIDENCE VALUES(504,1,'EDGE',104,202,'베어링 진동은 베어링과 관련된다. 진동 점검 절차는 베어링에 적용된다.');
INSERT INTO M89_G_EVIDENCE VALUES(505,1,'EDGE',105,201,'펌프 P-101은 베어링을 포함한다. 베어링은 펌프의 일부이다.');
ALTER INDEX M89_G_NODE_BM25 WAIT TIMEOUT 60;
ALTER INDEX M89_G_CHUNK_BM25 WAIT TIMEOUT 60;
```

</details>


スキーマのPK、NOT NULL、インデックスでは、オントロジーの意味上の制約まで強制できません。次の点は適載器と
検索SQLで直接検査する必要があります。

- ノードと関係の `kb_id` の一致
- 述語の `source_kind` と `target_kind`
- 根拠の引用が実際の原文を指しているか
- 承認状態と文書バージョン

単語が似ているという理由で概念を結び付け、文書や関係ごとの根拠を省くことは、オントロジーの検証では
ありません。
