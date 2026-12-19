---
type: dbms
title: 숫자 벡터로 첫 문서 검색
weight: 10
nextstep: ai-search/search-indexes
toc: true
description: 세 개의 숫자로 표현한 예제 문단에서 키워드 일치와 거리 순서를 비교합니다.
aliases:
  - /dbms/ai-search-graphrag/getting-started/
  - /dbms-9.0/ai-search-graphrag/getting-started/
---

{{< dbms_since "v9.0.0" >}}

## 모델 설치 전 검색 확인

사업장 1의 담당자가 **펌프**를 검색합니다. `M89_DOCS`의 1번과 4번은 벡터가 같지만
사업장이 다릅니다. 검색 조건 `TENANT=1`을 적용할 때 4번이 빠지는지 확인하세요.
6번은 아직 임베딩이 없어도 본문에 ‘펌프’가 있습니다. [Hybrid 실습](/kr/dbms/cookbook/hybrid-search/)에서
이 행이 텍스트 검색으로 후보에 돌아오는 과정을 볼 수 있습니다.

{{< dbms-path "처음 한 번 실행하는 실습" "서버와 계정 확인" "문단 6개 저장" "키워드·거리 비교" "두 순위 결합" "읽을 수 있는 문단 확인" >}}

문서 검색만 체험할 때는 이 페이지의 [접속 준비](#접속-준비)와 [첫 실습](#run-first)만 진행하면 됩니다.
원문 6행과 인덱스를 그대로 두고 [조회만 반복](#repeat)할 수 있습니다.

## 방식별 준비물

이 절에서는 숫자 벡터로 검색 SQL을 익힙니다. 임베딩 모델과 LLM은 필요하지 않습니다.

| 방식 | 적합한 시작점 | 필요한 준비 | 결과 해석 |
|---|---|---|---|
| BM25 | 제품명, 오류 코드, 정확한 용어, 키워드 | BODY의 BM25 인덱스 | 텍스트 점수가 클수록 앞 |
| Exact vector | 소규모 문서, 좁은 업무 조건, ANN 정확도 비교 | 저장 벡터와 질문 벡터 | 거리가 작을수록 앞 |
| HNSW | 이웃 그래프를 이용한 ANN | VECTOR의 HNSW 인덱스 | 근사 검색, 그래프 자원 고려 |
| 디스크 IVF | 인덱스 전체를 메모리에 두기 어려운 규모 | VECTOR의 IVF 인덱스와 학습 | 일부 목록을 검색, PROBES로 탐색량 조절 |
| Hybrid | 키워드와 의미를 함께 반영 | BM25와 질문/문서 벡터 | 두 분기의 순위를 RRF로 결합 |

- **Standard TRANSACTION 테이블 대상**입니다. LOG/TAG의 벡터 검색이나 Cluster 지원으로 해석하지 않습니다.
- VECTOR 지원 플랫폼은 Linux x86-64, Darwin arm64, Windows x86-64 MinGW UCRT64입니다.
  같은 플랫폼이라도 설치한 패키지에 VECTOR 기능이 포함됐는지 확인합니다.
- `VECTOR(n)`은 유한 FLOAT32 숫자 1~65,536개를 저장합니다. 숫자 ARRAY는 선언 상한 안에서 행마다 실제 길이가 달라질 수 있습니다.
- 문서를 문단/절/표/절차 단위의 **청크**로 나누고 출처를 보존하는 일, 임베딩 모델 실행, 최종 LLM 호출은 애플리케이션이 담당합니다.
- `TO_VECTOR('문장',1024)`는 임베딩 API가 아닙니다. 이 함수는 **숫자 배열 텍스트**를 VECTOR로 바꿉니다.
- HNSW와 IVF는 ANN 방식입니다. `MODE AUTO`는 ANN 강제가 아니며, 인덱스 상태, 거리, 필터에 따라 Exact 경로를 선택할 수 있습니다.

## 접속 준비

이미 실행 중인 **9.0 Standard 실습 서버**를 선택합니다. 테이블·인덱스를 만들고 삭제할 수 있고
데이터를 입력·수정·조회할 수 있는 계정이 필요합니다.
[설치 확인](/kr/dbms/operations/install/validation-checklist/)을 마쳤다면 DB 생성이나 서버 시작은 생략하세요.

아래 Bash 예제의 `MACHBASE_HOME`은 `machsql`이 설치된 로컬 경로입니다.
`M89_HOST`, `M89_PORT`, `M89_USER`는 서버 주소와 SQL 포트 및 사용자로 바꿉니다.
예제의 `SYS`는 격리된 실습 환경에서만 사용하세요. 별도 계정에서는 [필요한 권한](/kr/dbms/operations/security/privileges/)을 확인합니다.

```bash
export MACHBASE_HOME=/opt/machbase
export PATH="$MACHBASE_HOME/bin:$PATH"
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp '실습 DB 비밀번호: ' M89_PASSWORD
export M89_PASSWORD
printf '\n'
```

DB를 새로 만드는 것은 **관리자가 새 전용 설치 home을 준비했고 그 home에 아직 DB가 없을
때만** 해당합니다. 이 경우 해당 home에서 `machadmin -c`로 생성하고 `machadmin -u`로
기동합니다.

`M89_PORT`에는 앱에서 도달할 수 있는 **서버의 실제 SQL 포트**를 씁니다.
서버의 `MACHBASE_PORT_NO`가 설정돼 있으면 `conf/machbase.conf`의 `PORT_NO`보다 우선할 수 있습니다.
포트 매핑을 쓴다면 클라이언트의 접속 포트와 서버 내부 포트가 다를 수 있습니다.
위 `M89_` 변수는 이 실습이 읽는 이름이며 [연동 예제의 변수](/kr/dbms/connect/#공통-연결-정보)와 구분합니다.

먼저 콘솔에서 비밀번호를 입력해 접속합니다.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER"
```

`Mach>`에서 에디션, 현재 데이터베이스, 실습 이름의 중복 여부를 확인합니다.
가져온 프로그램이 어느 데이터베이스에 접속하는지도 같은 방법으로 대조하세요.

```sql
SELECT EDITION FROM V$VERSION;
SELECT CURRENT_DATABASE();
SHOW TABLES;
EXIT;
```

첫 결과가 `STANDARD`이고 `M89_DOCS`와 `M89_ACL`이 모두 없으면 새로 시작할 수 있습니다.
기존 `M89_DOCS`의 출처를 모를 때는 해당 테이블을 지우지 말고 별도 실습 환경을 선택하세요.
`SHOW TABLES`와 `EXIT`는 `machsql` 전용입니다.

| 실습 | 런타임 준비 |
|---|---|
| SQL | DBMS 9.0 Standard 서버, machsql |
| Python RAG | Python 3.10 이상과 [BGE-M3 실습 패키지](/kr/dbms/ai-search/document-rag/#설치) |
| JDBC | Java 8 이상과 VECTOR를 제공하는 `machbase.jar` |
| Node | Node.js 18 이상, VECTOR가 반영된 ts-client |
| Go | Go 1.22 이상, VECTOR가 반영된 neo-client/v2 |
| .NET | 이 예제는 .NET 8과 `4.0-full`을 선택한 통합 커넥터 |

SQL만 실습할 때는 Python 모델, ONNX, LLM이 필요 없습니다.

native VECTOR SDK 실습에는 서버와 SDK 양쪽이 모두 CMI 4.0.5를 지원해야 합니다. 예전에
설치한 wheel, JAR, npm, NuGet 파일이 남아 있을 수 있으므로 실제로 불러오는 파일의 버전을
확인하세요.

<a id="첫-검색-실습"></a>

## 첫 검색 실습 {#run-first}

[89_quickstart.sql 다운로드](/assets/dbms-9.0/89_quickstart.sql)

저장한 디렉터리로 이동해 아래 명령을 **한 번만** 실행합니다. 파일과 본문 전체 코드는 같은 내용입니다.
비밀번호를 명령 인수로 주면 프로세스 목록에 노출될 수 있습니다. 여러 사용자가 공유하는 장비에서는
`-p` 옵션을 빼고 비밀번호를 직접 입력하세요.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_quickstart.sql
```

이미 `M89_DOCS`가 있다면 아래 [반복 조회](#repeat)를 사용하세요. 이 파일은 문단을 입력하고
인덱스를 만들며, 도중에 HNSW 인덱스를 삭제하고 IVF로 교체합니다.
문서별 접근 목록 `M89_ACL`은 중복 행을 확인한 뒤 삭제하고 `M89_DOCS`는 마지막에 남깁니다.
중간에 `ERR-`가 표시되면 처음부터 재실행하지 말고 [남은 객체](/kr/dbms/ai-search/troubleshooting/#cleanup)를 확인하세요.

`VECTOR(3)`에 넣는 세 숫자는 검색 문법과 결과를 비교하기 위해 정한 값입니다.
이 단계에서는 실제 문장을 임베딩하는 모델을 사용하지 않습니다.

<details>
<summary>전체 코드 보기</summary>

```sql
-- 9.0 검색 실습: 새 전용 DB에서 한 번 실행한다. M89_DOCS는 마지막에 남긴다.
CREATE TRANSACTION TABLE M89_DOCS (
 ID INTEGER PRIMARY KEY, TENANT INTEGER, DOC_ID INTEGER, BODY TEXT,
 V VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-numeric-v1')
);
INSERT INTO M89_DOCS VALUES(1,1,10,'펌프 밸브 점검과 누수 확인','[1,0,0]');
INSERT INTO M89_DOCS VALUES(2,1,10,'펌프 진동과 소음 점검',TO_VECTOR('[0.8,0.2,0]',3));
INSERT INTO M89_DOCS VALUES(3,1,20,'모터 베어링 교체',TO_VECTOR('[0,1,0]',3));
INSERT INTO M89_DOCS VALUES(4,2,30,'다른 사업장의 펌프 점검','[1,0,0]');
INSERT INTO M89_DOCS VALUES(5,1,40,'데이터베이스 백업 복원','[0,0,1]');
INSERT INTO M89_DOCS VALUES(6,1,50,'펌프 점검 임베딩 대기',NULL);
SELECT ID,TENANT,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS ORDER BY ID;
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY) INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE FROM TEXT_SEARCH(
 TABLE M89_DOCS,TEXT BODY,QUERY_TEXT '펌프',FILTER(TENANT=1),TOP_K 3) R
 ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE FROM VECTOR_SEARCH(
 TABLE M89_DOCS,VECTOR V,QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
 SPACE 'm89-numeric-v1',METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;
CREATE INDEX M89_DOCS_TENANT ON M89_DOCS(TENANT) INDEX_TYPE BTREE;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V) INDEX_TYPE HNSW DISTANCE=COSINE;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 MODE AUTO,FILTER(TENANT=1),TOP_K 3) R;
DROP INDEX M89_DOCS_VECTOR;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V)
 INDEX_TYPE IVF DISTANCE=COSINE,LISTS=2,PROBES=2;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_SCORE,R.__SEARCH_VECTOR_DISTANCE,R.__SEARCH_TEXT_SCORE
 FROM HYBRID_SEARCH(TABLE M89_DOCS,VECTOR V,TEXT BODY,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT '펌프',SPACE 'm89-numeric-v1',
 MODE AUTO,VECTOR_WEIGHT 0.5,VECTOR_CANDIDATES 10,TEXT_CANDIDATES 10,
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_SCORE DESC,R.ID;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=1;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
CREATE TRANSACTION TABLE M89_ACL(USER_ID INTEGER,DOC_ID INTEGER);
INSERT INTO M89_ACL VALUES(7,10);
INSERT INTO M89_ACL VALUES(7,10);
SELECT R.ID,R.BODY FROM TEXT_SEARCH(TABLE M89_DOCS AS D,TEXT D.BODY,
 QUERY_TEXT '펌프',FILTER(D.TENANT=1 AND EXISTS(
 SELECT 1 FROM M89_ACL A WHERE A.USER_ID=7 AND A.DOC_ID=D.DOC_ID)),TOP_K 10) R
 ORDER BY R.ID;
DROP TABLE M89_ACL;
SELECT R.ID,R.V_VECTOR_DISTANCE FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE EXACT,
 RESULT_PREFIX 'V_',FILTER(TENANT=1),TOP_K 3) R ORDER BY R.V_VECTOR_DISTANCE,R.ID;
BEGIN;
UPDATE M89_DOCS SET BODY='펌프 밸브 점검 절차 개정',V=TO_VECTOR('[0.9,0.1,0]',3) WHERE ID=1;
SELECT ID,BODY,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS WHERE ID=1;
ROLLBACK;
SELECT ID,BODY,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS WHERE ID=1;
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,STATE,BUILD_PHASE,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT
 FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT VECTOR_TO_JSON(TO_VECTOR('[1,null]',4)) AS PADDED;
SELECT VECTOR_DIM(TO_VECTOR('[3,4]',2)) AS DIM,VECTOR_NORM(TO_VECTOR('[3,4]',2)) AS NORM;
SELECT VECTOR_TO_JSON(VECTOR_NORMALIZE(TO_VECTOR('[3,4]',2))) AS UNIT_VECTOR;
SELECT VECTOR_DISTANCE(TO_VECTOR('[3,0]',2),TO_VECTOR('[0,4]',2),'L2') AS D;
SELECT CAST(TO_VECTOR('[1,2,3]',3) AS FLOAT[3]);
-- 정리는 별도 실행: DROP TABLE M89_DOCS;
```

</details>

### 결과 읽기

| `TENANT=1`로 검색한 예제 | 반환 ID 순서 | 확인할 이유 |
|---|---|---|
| 텍스트 검색 | 2, 6, 1 | 6번에도 검색어 ‘펌프’가 있습니다. |
| 벡터 거리순 정확 검색 | 1, 2, 3 | 6번은 벡터가 없고 4번은 사업장이 다릅니다. |
| Hybrid 검색 | 2, 1, 6 | 두 분기에 함께 등장한 2번과 1번이 앞서고 6번은 텍스트 점수로 남습니다. |
| 사용자 7의 접근 목록 적용 | 1, 2 | 접근 목록에 있는 문서 10에 속한 문단만 남습니다. |

표는 위의 여섯 행과 지정한 질문·정렬을 사용한 예입니다. 문단과 색인 상태가 바뀌면 점수·순서도 바뀔 수 있습니다.

1. 첫 조회는 6행입니다. ID6의 벡터 전체는 SQL NULL입니다.
2. `TEXT_SEARCH`는 tenant=1에서 '펌프'가 포함된 ID1, 2, 6을 반환합니다. ID4는 tenant=2라
   제외됩니다. 텍스트 점수와 그 순서는 색인 통계에 따라 달라질 수 있습니다.
3. COSINE Exact 검색에서 ID1의 거리는 0, ID2는 약 0.0298575입니다. ID3과 ID5는 거리가 둘 다
   1이므로, 명시한 `ORDER BY distance,ID`가 표시 순서를 정합니다. 그래서 Top-3은 ID1, 2,
   3입니다. 벡터가 SQL NULL인 ID6은 벡터 검색에서 제외됩니다.
4. HNSW 인덱스가 있어도 tenant 필터가 좁으면 `BTREE_EXACT`로 실행될 수 있습니다. 이 작은
   예제에서 `AUTO`가 잘 동작했다는 것을 대규모 ANN Recall의 근거로 사용하지 않습니다.
5. 같은 VECTOR 인덱스를 DROP한 뒤 IVF로 재생성했습니다. HNSW와 IVF를 나란히 비교하려면
   별도 테이블에 같은 데이터를 적재해야 합니다.
6. ACL 조회는 사용자 7이 읽을 수 있는 문서 10의 ID1과 2를 반환합니다. ACL 행이 중복돼도
   JOIN이 아니라 EXISTS를 썼으므로 원본 청크가 복제되지 않습니다.
7. UPDATE 직후에는 새 값이 보이지만 ROLLBACK 후 ID1의 원문과 벡터가 복구됩니다.

<a id="독립적으로-다시-실행하는-검색-예"></a>

### 독립적으로 다시 실행하는 검색 예 {#repeat}

`M89_DOCS`와 BM25가 남아 있으므로 다음 블록은 따로 실행할 수 있습니다.
아래 두 조회는 사업장 1만 검색합니다. 마지막의 `EXPLAIN FULL`은 필터 없이 실제 검색을 실행하므로
독립된 실습 환경의 계획 확인용으로만 사용하세요.

```sql
-- 키워드만 검색
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE
FROM TEXT_SEARCH(TABLE M89_DOCS,TEXT BODY,QUERY_TEXT '펌프',
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;

-- 벡터만 검색: SQL 문자열 METRIC과 scalar 함수의 metric 인자를 구분한다.
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE
FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;

-- 무필터 계획은 경로 확인용 진단이다. 서비스의 tenant/ACL 필터를 제거하지 않는다.
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE AUTO,TOP_K 3) R;
```

BM25의 기본 analyzer는 `CJK_EN`입니다. 토큰을 다음과 같이 나눕니다.

- 영문, 숫자, 밑줄이 이어진 부분은 하나의 토큰으로 봅니다.
- 한글, 한자, 히라가나, 가타카나는 한 글자 토큰과, 서로 겹치는 두 글자 토큰으로 나눕니다.
- 형태소 분석, 번역, 간체와 번체 변환은 하지 않습니다.

검색어를 공백으로 나누어 쓰면 OR로 결합합니다. `QUERY_TEXT`는 일반 텍스트이므로, FTS의
MATCH 식을 그대로 넣어 실행하는 인터페이스가 아닙니다.

기존 `KO_EN` 인덱스는 그대로 동작하며 REBUILD해도 analyzer가 바뀌지 않습니다. analyzer를
바꾸려면 새 인덱스를 만들고 `WAIT`로 준비를 확인한 뒤 전환합니다.
