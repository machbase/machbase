---
type: dbms-v2
title: 설비·관계·원문 근거 모델링
weight: 50
toc: true
original: /kr/dbms/ai-search-graphrag/knowledge-model/
description: 장비의 다른 이름과 실제 부품 관계를 분리하고, 검색에서 찾은 관계를 원본 문장으로 확인할 수 있게 저장합니다.
---

{{< dbms_since "v9.0.0" >}}

## 검색 가능한 관계와 근거

{{< v2-path "원문으로 추적" "펌프 P-101" "베어링" "진동 증상" "근거 문단" "문서 버전" >}}

같은 명칭이 다른 공장에도 있을 수 있습니다. 검색·조인마다 지식베이스를 제한하고 사용자에게 노출할 상태의 관계만 선택하세요. 새 버전이 올라온 뒤에는 이전 근거가 남지 않는지도 확인합니다.

## 관계 표현

문서에서 추출한 개념과 관계를 원문 근거에 연결합니다. 전용 GRAPH 테이블이 아니라 일반 TRANSACTION 테이블을 사용합니다.

`WITH RECURSIVE`는 이전 반복에서 찾은 행을 다음 반복의 입력으로 사용합니다. 이 성질로
조직과 부품 계층, 관계망에서 도달 가능한 노드, 그 경로를 SQL로 구할 수 있습니다.

온톨로지 RAG에서는 질문과 연결되는 개념에서 출발해 관계를 따라가며 관련 원문 후보를
정합니다.

```text
사용자 질문
 → 이름과 별칭 확인 / 개념 설명의 의미 검색
 → 시작 개념의 실제 ID 결정
 → 관계, 방향, 깊이, 순환 조건으로 탐색
 → 노드와 관계의 근거 청크 집합
 → 후보 집합 안에서 Hybrid 문서 검색
 → 문서, 연결 경로, 관계 원문
 → 외부 LLM의 답변과 인용
```

- Machbase 9.0 Standard Edition에서 초기항과 재귀항이 읽는 테이블은 TRANSACTION으로 제한됩니다.
  탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다. [건물별 센서 집계 실습](/kr/dbms-v2/tables/tag/patterns-scenarios/#building-sensors)
- 그래프는 일반 사용자 테이블에 저장합니다. 전용 GRAPH 테이블 생성이나 그래프 등록이 필요하지 않습니다.
- 관계 코드, 개념 분류, 별칭, 근거는 모두 사용자가 넣는 데이터입니다. SQL 엔진이 `PART_OF`
  같은 코드의 의미를 알거나 OWL 규칙을 자동 추론하지는 않습니다.
- 아래 5개 테이블은 실습용 스키마입니다. 기존 문서, 청크 저장소가 있다면 노드, 관계, 근거를 연결해 재사용할 수 있습니다.

## 실습 준비

DBMS 9.0 Standard **전용 실습 서버**를 준비합니다. 이미 실행 중이라면 DB 생성과 서버 시작을
다시 할 필요가 없습니다.

기존 업무 객체와 이름이 충돌하지 않는지 확인한 뒤, 아래 SQL을 파일로 저장해
`machsql -f`로 실행합니다.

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

예제의 `M89_G_` 객체는 모두 이 절에서 새로 만드는 실습용입니다. 이름이 충돌하면 업무
테이블을 지우는 대신 실습 쪽 이름을 바꾸세요.

벡터에 넣은 세 숫자는 SQL 동작을 확인하기 위한 **합성값**입니다. 문장 의미를 담은 임베딩도,
검색 정확도를 인증하는 자료도 아닙니다.

### 실습의 5개 테이블

| 테이블 | 역할 | 입력 행 수 |
|---|---|---:|
| M89_G_DOCUMENT | 문서 제목, 출처, 현재 버전, 공개 상태 | 4 |
| M89_G_CHUNK | 원문, 위치, 문서 버전, VECTOR(3) | 5 |
| M89_G_NODE | 개념, 별칭, 관계 유형 | 9 |
| M89_G_EDGE | source/predicate/target과 승인 상태 및 범위 | 5 |
| M89_G_EVIDENCE | NODE/EDGE와 원문 청크 및 정확 인용 연결 | 13 |

내부 ID와 참조, kb_id는 모두 LONG(INT64)입니다. 이름, 코드, URI는 문자열로 보존합니다.

M89_G_NODE의 9행은 한 테이블에 세 종류를 함께 담은 것입니다.

- ENTITY 5개: 개념 자체
- RELATION_TYPE 3개: 관계 유형. `predicate_id`가 이 행을 가리킵니다
- ALIAS 1개: 별칭. `canonical_id`가 정규 개념을 가리키므로 별칭마다 개념을 복제하지 않습니다

```text
베어링2 ── PART_OF ──→ 펌프1
베어링2 ── RELATED_TO ──→ 진동3
진동3   ── RELATED_TO ──→ 베어링2       (순환)
점검절차4 ── APPLIES_TO ──→ 베어링2
모터5                                     (연결 없음)
```

이 데이터에는 뒤 절에서 확인할 상황을 일부러 심어 두었습니다.

- PART_OF 관계 101과 105는 같은 두 노드를 연결한 **평행 관계**입니다.
- 문서 30은 **미공개**입니다.
- 문서 40의 청크는 현재 버전 2보다 오래된 **버전 1**입니다.

이 그래프는 학습용 가상 데이터이며, 실제 설비를 판정하는 지식이 아닙니다.


[전체 코드 다운로드: 89_graph_setup.sql](/assets/dbms-9.0/89_graph_setup.sql)

<details>
<summary>전체 코드 보기</summary>

```sql
-- 새 전용 실습 DB에서 한 번 실행한다. 기존 M89_G_ 객체가 있으면 중단한다.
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


스키마의 PK, NOT NULL, 인덱스는 온톨로지의 의미 제약까지 강제하지 못합니다. 다음은 적재기와
검색 SQL에서 직접 검사해야 합니다.

- 노드와 관계의 `kb_id` 일치
- 술어의 `source_kind`와 `target_kind`
- 근거 인용이 실제 원문을 가리키는지
- 승인 상태와 문서 버전

단어가 비슷하다는 이유로 개념을 연결하고 문서와 관계별 근거를 생략하는 것은 온톨로지 검증이
아닙니다.
