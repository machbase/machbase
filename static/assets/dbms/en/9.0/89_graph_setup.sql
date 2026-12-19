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
