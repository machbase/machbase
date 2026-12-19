---
type: dbms
title: Model equipment, relationships, and evidence
weight: 40
nextstep: ai-search/recursive-sql
toc: true
description: Keep equipment aliases separate from real component relationships. Store the evidence that lets readers trace each relationship to the original sentence.
aliases:
  - /dbms/ai-search-graphrag/knowledge-model/
  - /dbms-9.0/ai-search-graphrag/knowledge-model/
---

{{< dbms_since "v9.0.0" >}}

## Searchable relationships and evidence {#searchable-relationships-and-evidence}

{{< dbms-path "Trace a statement to its source" "Pump P-101" "Bearing" "Vibration symptom" "Supporting passage" "Document version" >}}

Different plants may use the same equipment name. Scope every search and join to the correct knowledge base and select only relationships the user may see. After a revision, check that evidence from the previous version no longer appears.

## Represent a relationship {#represent-a-relationship}

While investigating vibration on pump P-101, you find the sentence “The bearing is part of the pump.” The application stores **the pump and bearing** as nodes, **which machine the bearing belongs to** as a relationship, and **the source of the statement** as evidence. All three use ordinary TRANSACTION tables.

`WITH RECURSIVE` uses the rows found in the previous iteration as the input to the next one. That property lets you derive organization and part hierarchies, the nodes reachable in a relationship network, and their paths in SQL.

In ontology RAG you start from the concepts connected to the question, follow relationships, and decide which source candidates are relevant.

```text
User question
 → Match names and aliases or search concept descriptions by meaning
 → Resolve the starting concept to its ID
 → Traverse by relationship, direction, depth, and cycle rules
 → Collect evidence chunks for nodes and relationships
 → Run hybrid document search within those candidates
 → Return documents, paths, and original evidence for each relationship
 → Obtain an answer and citations from an external LLM
```

- In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables. A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables. [Building sensor tutorial](/dbms/tables/tag/patterns-scenarios/#building-sensors)
- The graph is stored in ordinary user tables. No dedicated GRAPH table creation or graph registration is required.
- Relationship codes, concept classes, aliases, and evidence are all data you insert. The SQL engine does not know what a code such as `PART_OF` means, nor does it infer OWL rules.
- The five tables below form the practice schema. To reuse existing documents and chunks, link them to the nodes, edges, and evidence.

<a id="setup-ref"></a>

## Exercise Setup {#setup}

Set `M89_HOST`, `M89_PORT`, `M89_USER`, and `M89_PASSWORD` as described in [Connect to 9.0 Standard](/dbms/ai-search/getting-started/#preparing-the-connection). You can use a running practice server. This exercise is independent of `M89_DOCS` and requires no embedding model.

1. In `machsql`, use `SHOW TABLES;` to check that none of the five names below is in use.
2. In the directory where you saved [89_graph_setup.sql](/assets/dbms/en/9.0/89_graph_setup.sql), run the following command once.
3. Check the number of successful inserts and the state of the indexes, then go to [Traverse relationships in SQL](/dbms/ai-search/recursive-sql/) or [graph search](/dbms/ai-search/graph-search/).

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_setup.sql
```

If you already created the five tables, skip setup. Continuing with `INSERT` after a failed `CREATE` may cause repeated primary key conflicts. For a partial setup, identify which objects you created and which predated the exercise before [cleaning up](/dbms/ai-search/troubleshooting/#clean-up). If you rename an object, use the new name throughout the setup SQL, search SQL, and Python program. On a shared computer, omit `-p` and enter your password at the prompt.

The `VECTOR(3)` values are synthetic numbers for comparing search conditions. They cannot tell you the actual meaning of a sentence or the state of real equipment.

### Five tables for the exercise {#five-tables-for-the-exercise}

| Table | Role | Rows inserted |
|---|---|---:|
| M89_G_DOCUMENT | Document title, origin, current version, publication state | 4 |
| M89_G_CHUNK | Source text, locator, document version, VECTOR(3) | 5 |
| M89_G_NODE | Concepts, aliases, relationship types | 9 |
| M89_G_EDGE | source/predicate/target with approval state and scope | 5 |
| M89_G_EVIDENCE | Links NODE and EDGE to source chunks and exact citations | 13 |

After loading, continue to [Find the starting node](/dbms/ai-search/graph-search/#seed). Wait until both BM25 indexes, `M89_G_NODE_BM25` and `M89_G_CHUNK_BM25`, are ready for text search. If the final `WAIT` times out, inspect `STATE` and `LAST_ERROR` in the [index views](/dbms/reference/system-catalog/search-indexes/).

Internal IDs, references, and kb_id are all LONG(INT64). Names, codes, and URIs are preserved as strings.

The 9 rows of M89_G_NODE hold three kinds of entry in one table.

- The five `ENTITY` rows represent concepts such as the pump and bearing.
- Each `predicate_id` points to one of three `RELATION_TYPE` rows.
- The single `ALIAS` row links an alternative name to the canonical concept via `canonical_id`. Each additional alias can reuse that concept.

```text
Bearing 2   ── PART_OF ────→ Pump 1
Bearing 2   ── RELATED_TO ─→ Vibration 3
Vibration 3 ── RELATED_TO ─→ Bearing 2   (cycle)
Procedure 4 ── APPLIES_TO ─→ Bearing 2
Motor 5                                  (no connection)
```

The data deliberately contains the situations you will check in later sections.

- PART_OF relationships 101 and 105 are **parallel relationships** connecting the same two nodes.
- Document 30 is **unpublished**.
- The chunk of document 40 is **version 1**, older than the current version 2.

### Identify documents available for search {#identify-documents-available-for-search}

| Document ID | Publication state and current version | Linked passage ID | Eligible for public search |
|---|---|---|---|
| 10 | `PUBLISHED`, 1 | 201, 202 | Both are current |
| 20 | `PUBLISHED`, 1 | 203 | Current version. Check the graph connection to the pump separately. |
| 30 | `DRAFT`, 1 | 204 | Exclude the unpublished draft |
| 40 | `PUBLISHED`, 2 | 205 | Exclude the passage because it is version 1 |

Passages 204 and 205 also have vectors and links to pump node 1. Following relationships alone could include an unpublished draft or a superseded passage in the answer. In production, check publication state, version, and user access together. This fictional data cannot establish the state of real equipment.


[Download the complete 89_graph_setup.sql](/assets/dbms/en/9.0/89_graph_setup.sql)

<details>
<summary>Show the full code</summary>

```sql
-- Run once in a new practice database. Stop if any M89_G_ object already exists.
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

INSERT INTO M89_G_DOCUMENT VALUES(10,1,'Pump inspection','lab:pump',1,'PUBLISHED','pump');
INSERT INTO M89_G_DOCUMENT VALUES(20,1,'Motor inspection','lab:motor',1,'PUBLISHED','motor');
INSERT INTO M89_G_DOCUMENT VALUES(30,1,'Unpublished draft','lab:draft',1,'DRAFT','draft');
INSERT INTO M89_G_DOCUMENT VALUES(40,1,'Revised document','lab:version',2,'PUBLISHED','version');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(201,1,10,1,1,'paragraph-201','Pump P-101 contains a bearing. The bearing is part of the pump.',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(202,1,10,1,2,'paragraph-202','Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.',TO_VECTOR('[0.8,0.2,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(203,1,20,1,1,'paragraph-203','Procedure for inspecting motor insulation.',TO_VECTOR('[0,1,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(204,1,30,1,1,'paragraph-204','Unpublished draft on pump vibration.',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_CHUNK(chunk_id,kb_id,document_id,document_version,ordinal,locator,body,embedding,analysis_state)
VALUES(205,1,40,1,1,'paragraph-205','Previous version on pump vibration.',TO_VECTOR('[1,0,0]',3),'COMPLETE');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(1,1,'ENTITY','Pump P-101','P101','Pump P-101','Pump P-101','PUBLISHED',TO_VECTOR('[1,0,0]',3),'pump p-101');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(2,1,'ENTITY','Bearing','BEARING','Bearing','Bearing','PUBLISHED',TO_VECTOR('[0.8,0.2,0]',3),'bearing');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(3,1,'ENTITY','Bearing vibration','VIBRATION','Bearing vibration','Bearing vibration','PUBLISHED',TO_VECTOR('[0.7,0.3,0]',3),'bearing vibration');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(4,1,'ENTITY','Vibration inspection procedure','CHECK','Vibration inspection procedure','Vibration inspection procedure','PUBLISHED',TO_VECTOR('[0.6,0.4,0]',3),'vibration inspection procedure');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,description,search_text,state,embedding,label_key)
VALUES(5,1,'ENTITY','Motor','MOTOR','Motor','Motor','PUBLISHED',TO_VECTOR('[0,1,0]',3),'motor');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1001,1,'RELATION_TYPE','PART_OF','PART_OF','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1002,1,'RELATION_TYPE','RELATED_TO','RELATED_TO','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,code,state,source_kind,target_kind)
VALUES(1003,1,'RELATION_TYPE','APPLIES_TO','APPLIES_TO','PUBLISHED','ENTITY','ENTITY');
INSERT INTO M89_G_NODE(node_id,kb_id,node_kind,label,state,canonical_id,label_key)
VALUES(2001,1,'ALIAS','P101','PUBLISHED',1,'p101');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(101,1,2,1001,1,'APPROVED','{"assertion":"Pump P-101 contains a bearing. The bearing is part of the pump.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(102,1,2,1002,3,'APPROVED','{"assertion":"Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(103,1,3,1002,2,'APPROVED','{"assertion":"Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(104,1,4,1003,2,'APPROVED','{"assertion":"Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EDGE(edge_id,kb_id,source_id,predicate_id,target_id,state,scope_json)
VALUES(105,1,2,1001,1,'APPROVED','{"assertion":"Pump P-101 contains a bearing. The bearing is part of the pump.","conditions":[],"polarity":"affirmative"}');
INSERT INTO M89_G_EVIDENCE VALUES(401,1,'NODE',1,201,'Pump P-101 contains a bearing. The bearing is part of the pump.');
INSERT INTO M89_G_EVIDENCE VALUES(402,1,'NODE',2,201,'Pump P-101 contains a bearing. The bearing is part of the pump.');
INSERT INTO M89_G_EVIDENCE VALUES(403,1,'NODE',3,202,'Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.');
INSERT INTO M89_G_EVIDENCE VALUES(404,1,'NODE',4,202,'Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.');
INSERT INTO M89_G_EVIDENCE VALUES(405,1,'NODE',5,203,'Procedure for inspecting motor insulation.');
INSERT INTO M89_G_EVIDENCE VALUES(406,1,'NODE',2001,201,'Pump P-101 contains a bearing. The bearing is part of the pump.');
INSERT INTO M89_G_EVIDENCE VALUES(407,1,'NODE',1,204,'Unpublished draft on pump vibration.');
INSERT INTO M89_G_EVIDENCE VALUES(408,1,'NODE',1,205,'Previous version on pump vibration.');
INSERT INTO M89_G_EVIDENCE VALUES(501,1,'EDGE',101,201,'Pump P-101 contains a bearing. The bearing is part of the pump.');
INSERT INTO M89_G_EVIDENCE VALUES(502,1,'EDGE',102,202,'Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.');
INSERT INTO M89_G_EVIDENCE VALUES(503,1,'EDGE',103,202,'Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.');
INSERT INTO M89_G_EVIDENCE VALUES(504,1,'EDGE',104,202,'Bearing vibration is associated with the bearing. The vibration inspection procedure applies to the bearing.');
INSERT INTO M89_G_EVIDENCE VALUES(505,1,'EDGE',105,201,'Pump P-101 contains a bearing. The bearing is part of the pump.');
ALTER INDEX M89_G_NODE_BM25 WAIT TIMEOUT 60;
ALTER INDEX M89_G_CHUNK_BM25 WAIT TIMEOUT 60;
```

</details>


## Compare with the original text {#compare-with-the-original-text}

Edge 101 in `M89_G_EDGE` points from `2 → 1`. Bearing 2 is a component of pump 1. Evidence 501 in `M89_G_EVIDENCE` links this relationship to passage 201 and the quotation. Check `paragraph-201`, the title “Pump inspection,” and the source `lab:pump` in `M89_G_CHUNK` and `M89_G_DOCUMENT`.

A primary key, NOT NULL constraints, and indexes cannot enforce every semantic rule in the ontology. Check the following in the loader and search SQL.

- Matching `kb_id` values on nodes and edges
- The predicate's `source_kind` and `target_kind`
- Whether each citation points to the actual source
- Approval state and document version

Before accepting a link between concepts, check its supporting text in each document. Similar wording alone is insufficient to validate a relationship.
