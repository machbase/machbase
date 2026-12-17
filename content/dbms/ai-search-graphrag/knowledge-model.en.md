---
type: docs
title: '11.5 Modeling Concepts, Relationships, and Evidence'
weight: 50
toc: true
aliases:
  - /dbms-9.0/ai-search-graphrag/knowledge-model/
---

{{< dbms_since "v9.0.0" >}}

Link the concepts and relationships extracted from documents to their source evidence. This uses
ordinary TRANSACTION tables, not a dedicated GRAPH table.

`WITH RECURSIVE` uses the rows found in the previous iteration as the input to the next one.
That property lets you derive organization and part hierarchies, the nodes reachable in a
relationship network, and their paths in SQL.

In ontology RAG you start from the concepts connected to the question, follow relationships, and
decide which source candidates are relevant.

```text
user question
 → exact name and alias lookup / semantic search over concept descriptions
 → decide the actual ID of the starting concept
 → traverse by relationship, direction, depth, and cycle conditions
 → the evidence chunk set for nodes and relationships
 → Hybrid document search within the candidate set
 → documents, connection paths, and relationship sources
 → answer and citations from an external LLM
```

- In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables.
  A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables. [Building sensor tutorial](../../tag-table-usage/patterns-scenarios/#building-sensors)
- The graph is stored in ordinary user tables. No dedicated GRAPH table creation or graph registration is required.
- Relationship codes, concept classes, aliases, and evidence are all data you insert. The SQL
  engine does not know what a code such as `PART_OF` means, nor does it infer OWL rules.
- The five tables below are an exercise schema. If you already have a document or chunk store, you can reuse it by linking nodes, relationships, and evidence to it.

## Preparing the Exercise

Prepare a **dedicated exercise server** running DBMS 9.0 Standard. If one is already running,
you do not need to create the DB or start the server again.

After confirming that the names do not collide with existing business objects, save the SQL
below to a file and run it with `machsql -f`.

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

Every `M89_G_` object in the example is created fresh for this section's exercise. If a name
collides, rename the exercise object instead of dropping a business table.

The three numbers placed in each vector are **synthetic values** for checking SQL behavior. They
are neither embeddings that carry sentence meaning nor material that certifies search accuracy.

### The Five Exercise Tables

| Table | Role | Rows inserted |
|---|---|---:|
| M89_G_DOCUMENT | Document title, origin, current version, publication state | 4 |
| M89_G_CHUNK | Source text, locator, document version, VECTOR(3) | 5 |
| M89_G_NODE | Concepts, aliases, relationship types | 9 |
| M89_G_EDGE | source/predicate/target with approval state and scope | 5 |
| M89_G_EVIDENCE | Links NODE and EDGE to source chunks and exact citations | 13 |

Internal IDs, references, and kb_id are all LONG(INT64). Names, codes, and URIs are preserved as
strings.

The 9 rows of M89_G_NODE hold three kinds of entry in one table.

- 5 ENTITY rows: the concepts themselves
- 3 RELATION_TYPE rows: relationship types. `predicate_id` points at these rows
- 1 ALIAS row: an alias. `canonical_id` points at the canonical concept, so a concept is not
  duplicated per alias

```text
bearing 2   ── PART_OF ──→ pump 1
bearing 2   ── RELATED_TO ──→ vibration 3
vibration 3 ── RELATED_TO ──→ bearing 2     (cycle)
procedure 4 ── APPLIES_TO ──→ bearing 2
motor 5                                     (no connection)
```

The data deliberately contains the situations you will check in later sections.

- PART_OF relationships 101 and 105 are **parallel relationships** connecting the same two nodes.
- Document 30 is **unpublished**.
- The chunk of document 40 is **version 1**, older than the current version 2.

This graph is synthetic learning data, not knowledge for judging real equipment.


[Download the full code: 89_graph_setup.sql](/assets/dbms-9.0/89_graph_setup.sql)

<details>
<summary>Show the full code</summary>

```sql
-- Run once on a new dedicated exercise DB. Stop if M89_G_ objects already exist.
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


The schema's PK, NOT NULL, and indexes cannot enforce the ontology's semantic constraints. The
following must be checked by the loader and the search SQL themselves.

- That `kb_id` matches between nodes and relationships
- The predicate's `source_kind` and `target_kind`
- That an evidence citation points at the actual source
- Approval state and document version

Linking concepts because their words look similar and omitting per-document and per-relationship
evidence is not ontology validation.
