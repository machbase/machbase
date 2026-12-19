---
type: dbms
title: 설비·관계·원문 근거 모델링
weight: 40
nextstep: ai-search/recursive-sql
toc: true
description: 장비의 다른 이름과 실제 부품 관계를 분리하고, 검색에서 찾은 관계를 원본 문장으로 확인할 수 있게 저장합니다.
aliases:
  - /dbms/ai-search-graphrag/knowledge-model/
  - /dbms-9.0/ai-search-graphrag/knowledge-model/
---

{{< dbms_since "v9.0.0" >}}

## 검색 가능한 관계와 근거

{{< dbms-path "원문으로 추적" "펌프 P-101" "베어링" "진동 증상" "근거 문단" "문서 버전" >}}

같은 명칭이 다른 공장에도 있을 수 있습니다. 검색·조인마다 지식베이스를 제한하고 사용자에게 노출할 상태의 관계만 선택하세요. 새 버전이 올라온 뒤에는 이전 근거가 남지 않는지도 확인합니다.

## 관계 표현

펌프 P-101의 진동을 조사할 때 ‘베어링은 펌프의 일부’라는 문장이 있습니다.
앱은 **펌프와 베어링**을 노드로, **어느 장비의 부품인지**를 관계로,
**어느 문서에서 읽은 사실인지**를 근거로 저장합니다. 모두 일반 TRANSACTION 테이블에 넣습니다.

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
  탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다. [건물별 센서 집계 실습](/kr/dbms/tables/tag/patterns-scenarios/#building-sensors)
- 그래프는 일반 사용자 테이블에 저장합니다. 전용 GRAPH 테이블 생성이나 그래프 등록이 필요하지 않습니다.
- 관계 코드, 개념 분류, 별칭, 근거는 모두 사용자가 넣는 데이터입니다. SQL 엔진이 `PART_OF`
  같은 코드의 의미를 알거나 OWL 규칙을 자동 추론하지는 않습니다.
- 아래 5개 테이블은 실습용 스키마입니다. 기존 문서, 청크 저장소가 있다면 노드, 관계, 근거를 연결해 재사용할 수 있습니다.

<a id="실습-준비"></a>

## 실습 준비 {#setup}

[9.0 Standard 접속 준비](/kr/dbms/ai-search/getting-started/#접속-준비)에서
`M89_HOST`, `M89_PORT`, `M89_USER`와 `M89_PASSWORD`를 설정합니다.
이미 실행 중인 서버에서 진행할 수 있습니다. 앞의 `M89_DOCS`나 실제 임베딩 모델은 필요하지 않습니다.

1. `machsql`에서 `SHOW TABLES;`로 아래 다섯 이름이 없는지 확인합니다.
2. [89_graph_setup.sql](/assets/dbms-9.0/89_graph_setup.sql)을 내려받은 디렉터리에서 아래 명령을 한 번 실행합니다.
3. 먼저 성공 건수와 색인 상태를 확인하고, [관계를 따라가는 SQL](/kr/dbms/ai-search/recursive-sql/)이나
   [그래프 검색](/kr/dbms/ai-search/graph-search/)으로 이동하세요.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_setup.sql
```

이미 다섯 테이블을 만들었다면 설정 SQL을 다시 실행하지 않습니다. `CREATE`가 실패한 뒤
`INSERT`를 계속하면 기본 키 충돌이 잇따를 수 있습니다. 일부만 생성되었다면 직접 만든
객체와 이미 사용 중인 객체를 구분한 뒤 [실습 정리](/kr/dbms/ai-search/troubleshooting/#실습-정리)를 확인하세요.
이름을 바꿔야 한다면 설정 SQL과 뒤의 검색 SQL, Python 프로그램에서 일관되게 바꿉니다.
여러 사용자가 공유하는 컴퓨터에서는 `-p` 옵션을 빼고 비밀번호를 직접 입력하세요.

이 예제의 `VECTOR(3)` 값은 검색 조건을 비교하기 위해 만든 숫자입니다.
문장의 실제 의미나 현장 설비의 상태를 평가하는 데 사용하지 마세요.

### 실습의 5개 테이블

| 테이블 | 역할 | 입력 행 수 |
|---|---|---:|
| M89_G_DOCUMENT | 문서 제목, 출처, 현재 버전, 공개 상태 | 4 |
| M89_G_CHUNK | 원문, 위치, 문서 버전, VECTOR(3) | 5 |
| M89_G_NODE | 개념, 별칭, 관계 유형 | 9 |
| M89_G_EDGE | source/predicate/target과 승인 상태 및 범위 | 5 |
| M89_G_EVIDENCE | NODE/EDGE와 원문 청크 및 정확 인용 연결 | 13 |

입력 후에는 [시작 노드 검색](/kr/dbms/ai-search/graph-search/#seed)으로 이어갑니다.
두 BM25 인덱스 `M89_G_NODE_BM25`와 `M89_G_CHUNK_BM25`는 준비가 끝나야 본문 검색에 사용할 수 있습니다.
마지막 `WAIT`에서 시간이 만료되면 [인덱스 뷰](/kr/dbms/reference/system-catalog/search-indexes/)로
`STATE`와 `LAST_ERROR`를 확인하세요.

내부 ID와 참조, kb_id는 모두 LONG(INT64)입니다. 이름, 코드, URI는 문자열로 보존합니다.

M89_G_NODE의 9행은 한 테이블에 세 종류를 함께 담은 것입니다.

- `ENTITY` 5개는 펌프와 베어링 같은 개념입니다.
- `RELATION_TYPE` 3개는 관계 유형이고 `predicate_id`가 이 행을 가리킵니다.
- `ALIAS` 1개는 별칭입니다. `canonical_id`로 정규 개념과 연결하므로 별칭마다 개념을 복제하지 않습니다.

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

### 게시된 문서를 가려내는 기준

| 문서 ID | 문서 상태·현재 버전 | 연결한 문단 ID | 공개 검색 대상 |
|---|---|---|---|
| 10 | `PUBLISHED`, 1 | 201, 202 | 둘 다 현재 버전 |
| 20 | `PUBLISHED`, 1 | 203 | 현재 버전. 펌프와 그래프로 연결되어 있는지는 별도로 검사 |
| 30 | `DRAFT`, 1 | 204 | 미공개이므로 제외 |
| 40 | `PUBLISHED`, 2 | 205 | 문단은 버전 1이므로 제외 |

204와 205도 펌프 노드 1에 연결되어 있고 벡터가 있습니다.
관계만 따라가면 미공개 초안이나 개정 전 원문까지 답변에 넣을 수 있습니다.
실제 검색에서는 문서의 게시 상태, 버전과 사용자별 접근 범위를 함께 확인하세요.
이 실습의 가상 데이터로 실제 설비 상태를 판정하지 마세요.


[89_graph_setup.sql 전체 코드 다운로드](/assets/dbms-9.0/89_graph_setup.sql)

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


## 원문과 대조하기

`M89_G_EDGE`의 101번 관계는 `2 → 1`입니다. 2번 베어링이 1번 펌프의 일부라는 뜻입니다.
`M89_G_EVIDENCE`에서 501번 근거를 찾으면 201번 문단과 원문 인용이 연결됩니다.
이제 `M89_G_CHUNK`와 `M89_G_DOCUMENT`에서 문단 위치 `paragraph-201`,
제목 ‘펌프 점검’, 출처 `lab:pump`를 대조할 수 있습니다.

스키마의 PK, NOT NULL, 인덱스는 온톨로지의 의미 제약까지 강제하지 못합니다. 다음은 적재기와
검색 SQL에서 직접 검사해야 합니다.

- 노드와 관계의 `kb_id` 일치
- 술어의 `source_kind`와 `target_kind`
- 근거 인용이 실제 원문을 가리키는지
- 승인 상태와 문서 버전

단어가 비슷하다는 이유로 개념을 연결하고 문서와 관계별 근거를 생략하는 것은 온톨로지 검증이
아닙니다.
