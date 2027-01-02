---
type: dbms
title: 검색 인덱스 운영과 변경 반영
weight: 90
nextstep: ai-search/troubleshooting
toc: true
description: 원본 행의 변경, 인덱스의 준비 상태, 실제 질의가 선택한 검색 경로를 차례대로 확인합니다.
aliases:
  - /dbms/ai-search-graphrag/operations/
  - /dbms-9.0/ai-search-graphrag/operations/
---

{{< dbms_since "v9.0.0" >}}

## 검색 결과에 새 문단이 없을 때

먼저 원본을 직접 조회해 문서 상태와 버전, 벡터의 존재를 확인합니다. 이어 [인덱스 뷰](/kr/dbms/reference/system-catalog/search-indexes/)에서 상태와 미처리 건수를 봅니다.
정확 검색에서는 보이지만 근사 검색에서 보이지 않을 때만 탐색 설정과 후보 수를 조절하세요.

## 검색 상태의 의미

| 확인할 내용 | 필요한 준비 | 먼저 볼 신호 |
|---|---|---|
| 본문 또는 벡터가 검색되지 않음 | [고정 벡터 실습](/kr/dbms/ai-search/getting-started/#run-first)의 `M89_DOCS` | 원본 행, `V$TEXT_INDEXES`와 `V$VECTOR_INDEXES` |
| 색인 설정 변경 | 실습 인덱스가 IVF인지 확인 | `INDEX_TYPE`, `LIST_COUNT`, `PROBE_COUNT` |
| 백업에서 결과가 다름 | 원본과 같은 빌드·형식, 접근 가능한 백업 이미지 | [마운트 별칭·경로](/kr/dbms/reference/system-catalog/vstorage-mount/)와 원본 행 수 |
| 재귀 계획을 읽을 수 없음 | [관계 실습 SQL](/kr/dbms/ai-search/knowledge-model/#setup)의 `M89_G_` 테이블 | 일반 커서에서 실행한 `EXPLAIN` |

조회만 할 때는 [상태 점검](#상태를-먼저-확인)까지 진행하세요. 인덱스 변경과 백업은
해당 작업의 [실행 권한](/kr/dbms/operations/security/privileges/)을 가진 관리자가
별도 실습 환경에서 선택해 진행합니다.

## 변경이 검색에 반영되는 시점

TRANSACTION 테이블의 INSERT/UPDATE/DELETE와 검색은 트랜잭션 수명을 따릅니다.
같은 세션의 미커밋 변경은 자신에게 보이고, 다른 연결에는 COMMIT 후 새 읽기 snapshot에서
반영됩니다.

인덱스 종류에 따라 반영 방식이 다릅니다.

- READY 상태인 BM25의 DML 변경은 원본과 같은 트랜잭션에 포함됩니다. 최초 구축과 REBUILD만
  백그라운드 작업입니다.
- HNSW/IVF는 물리 파일 반영이 백그라운드입니다. 그래도 검색은 같은 snapshot의 미반영
  변경분과 현재 행을 함께 확인하므로, COMMIT마다 REBUILD를 호출할 필요가 없습니다.

`WAIT`와 `REBUILD`는 사용자 트랜잭션 밖에서 호출합니다.

### 본문을 수정할 때

벡터를 만드는 일은 애플리케이션의 몫입니다. 본문을 바꿔도 DB가 새 문장 벡터를 생성하지
않으므로, 새 본문과 함께 같은 모델로 만든 새 벡터를 저장해야 합니다.

문서 전체를 교체할 때는 새 청크 임베딩을 먼저 만든 뒤 다음 순서로 처리합니다.

1. `BEGIN`
2. 해당 tenant/doc_id의 기존 청크 DELETE
3. 새 청크 전체 INSERT
4. `COMMIT`

[문서 RAG](/kr/dbms/ai-search/document-rag/)의 replace 코드가 이 흐름입니다.

### 잠금 경합 대기 제한

같은 행이나 고유 키의 쓰기 잠금은 상대 트랜잭션이 끝날 때까지 대기할 수 있습니다. 서로 겹치지 않는 행과 키는 동시에 변경할 수 있습니다. 잠금을 기다리는 DML에도 `QUERY_TIMEOUT`(초)과 취소가 적용됩니다. 객체의 DDL 잠금 대기는 별도 `DDL_LOCK_TIMEOUT`(초)을 사용합니다.

여러 TRANSACTION 테이블의 변경은 같은 연결에서 하나의 트랜잭션으로 커밋하거나 롤백합니다. 커밋 응답을 받지 못했다면 새 연결에서 업무 키로 결과를 확인한 뒤 재시도하십시오.

## 검색 상태와 성능

### 상태를 먼저 확인

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR
FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,
 PROCESSED_ROWS,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

첫 검색 실습 직후라면 `M89_DOCS_TEXT`와 `M89_DOCS_VECTOR`가 각각 한 행으로 나옵니다.
실습의 최종 구성은 BM25와 IVF입니다. 벡터 인덱스의 목록은 2개이고 `PROBE_COUNT`는 1입니다.
벡터 검색에 쓰는 6행 중 ID 6은 SQL NULL이므로 벡터가 있는 행 수는 5입니다.
두 뷰에서 해당 이름이 없으면 먼저 접속한 데이터베이스와 인덱스 생성 여부를 대조하세요.

- `STATE`는 READY/BUILDING/REBUILDING/FAILED이며, 오류 코드와 메시지를 함께 봅니다.
- `PENDING_VECTOR_ROWS`는 물리 인덱스 반영을 기다리는 **벡터 행 수**입니다. 파일 수가
  아닙니다.
- READY가 된 뒤에도 입력이 계속되면 pending이 다시 생길 수 있습니다.

| 인덱스 | 생성 옵션과 기본값 | 변경 방법 |
|---|---|---|
| BM25 | ANALYZER='CJK_EN' 또는 'KO_EN' | analyzer 변경은 새 인덱스 생성 |
| HNSW | DISTANCE=COSINE, M=16(2–64), EF_CONSTRUCTION=200(M–4096), EF_SEARCH=100(1–10000), STORAGE_PRECISION=FLOAT32/FLOAT16 | 고정 옵션은 재생성 |
| IVF | DISTANCE=COSINE, LISTS 자동, PROBES=min(32,실제 LISTS) | PROBES만 SET으로 동적 변경 |

아래는 **목록 두 개를 가진 실습용 IVF에만** 적용할 예입니다.
첫 검색 파일이 중간에 멈춰 HNSW가 남아 있다면 `SET PROBES`를 적용하지 마세요.
`SET PROBES=2`와 `REBUILD`는 각각 별도의 변경입니다. 탐색량 조절만 필요하면
재구축할 필요가 없습니다.

```sql
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=2;
```

이번에는 재구축 과정을 실습할 때만 아래 두 문장을 실행합니다.

```sql
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

`WAIT`의 기본 대기 시간은 60초이고, `TIMEOUT 0`은 기다리지 않고 현재 상태만 확인합니다.
대기 시간이 끝나도 구축이 취소되지는 않으므로, REBUILD **접수**와 **완료**를 구분해서
확인합니다.

`CREATE INDEX IF NOT EXISTS`는 이름이 같으면 기존 정의를 그대로 둡니다. 새 요청의
거리 함수나 속성이 기존 인덱스와 같은지는 검증하지 않으므로, 실제로 어떤 정의가 살아
있는지 관리 뷰에서 확인하세요.

인덱스 옵션에는 다음 제약이 있습니다.

- HNSW의 FLOAT16은 인덱스 내부 표현입니다. 원본 VECTOR 컬럼은 FLOAT32로 남습니다.
- IVF `LISTS` 자동값은 `min(1024,ceil(sqrt(벡터 행 수)))`를 구한 뒤 메모리 예산에 맞게
  정합니다. 직접 지정한 `LISTS`가 1024 이하로 제한된다는 뜻은 아니며, 명시한 값을 자원
  부족 때문에 조용히 낮추지도 않습니다.
- `PROBES`는 1부터 실제 `LISTS`까지이며, 바꿀 때 REBUILD가 필요하지 않습니다.
- `LISTS`와 HNSW의 `M`/`EF`를 `ALTER ... SET`으로 바꾸는 문법은 없습니다.

### 실제 경로와 비용

- `EXPLAIN`은 실행 전 계획입니다. `EXPLAIN FULL`은 실제 질의를 실행하므로 부하가 발생합니다.
- `BTREE_EXACT`는 조건 인덱스로 좁힌 행의 Exact 계산, `ANN_DIRECT`는 ANN 후보에서
  시작하는 경로입니다. AUTO를 썼다면 어느 경로였는지 먼저 확인합니다.
- `SOURCE_ROWS=0`은 해당 원본을 전수 순회한 횟수가 0이라는 뜻입니다. 후보 원본 fetch,
  인덱스 I/O, 필터 검증이 없었다는 뜻은 아닙니다.
- DELTA/EXACT_REFILL, IVF VISITS, FP64, BLOCK IO/CACHE는 각각 변경분, 보완, 탐색량,
  캐시 영향을 보여 줍니다. BLOCK IO는 물리 SSD read 횟수와 같지 않습니다.
- HNSW는 인덱스로 처리할 수 있는 FILTER에 B-tree Exact를 사용할 수 있습니다. IVF는 조건
  선택도와 사전 탐색 예산을 보고 Exact와 ANN 중 하나를 고릅니다. 복잡한 FILTER에는 일반
  평가 경로가 남습니다.
- 일반 SQL에 `ORDER BY VECTOR_DISTANCE(...)`를 쓰면 ANN 사용이 자동으로 보장되지
  않습니다. ANN이 필요하면 검색 관계 VECTOR_SEARCH를 사용하세요.

### IVF 자원 예산

IVF 메모리는 서버 시작 설정 `VECTOR_IVF_MEMORY_LIMIT`으로 정합니다. 기본값은
1 GiB(`1073741824`)이고 최소값은 1 MiB이며, 실행 중 `ALTER SYSTEM`으로 바꿀 수 없습니다.
기본 1 GiB는 BUILD 512 MiB, CACHE 256 MiB, SEARCH 256 MiB로 나뉩니다. 검색은 동시
8개까지 활성화되고 검색 하나의 기본 예산은 32 MiB입니다.

이 값은 **IVF 전용 예산**입니다. HNSW, 원본 DB 버퍼, 일반 SQL, OS 파일 캐시를 포함한
프로세스 RSS 전체의 상한이 아닙니다.

디스크 여유도 함께 확인합니다.

- 학습 표본이 BUILD 예산보다 크면 임시 디스크를 사용합니다. 중심점과 보조 배열에 필요한
  최소 공간까지 부족하면 오류로 끝납니다.
- 큰 인덱스를 구축하는 동안 정렬 stage와 새 검색 파일이 잠시 함께 존재합니다. 최종 파일
  크기만 보지 말고 그만큼의 여유를 확보합니다.

성능을 측정할 때는 첫 검색의 파일 검증 및 로딩 시간과 warm 반복 지연을 분리합니다. 모델
추론 시간, DB execute와 전체 fetch, rerank, LLM 생성 시간도 나눠 기록하세요.

## 백업과 호환성

### 도구 입출력

`machsql`은 VECTOR를 숫자 JSON으로 표시합니다. 아래는 [첫 검색](/kr/dbms/ai-search/getting-started/) 뒤
클라이언트에서 실행하는 [machloader](/kr/dbms/reference/command-line-tools/machloader/)의 두 작업입니다.
`-c`로 형식 파일을 만든 뒤 `-o`로 내보냅니다. `-I`는 진행 출력을 줄이는 옵션입니다.
기존 파일과 충돌하지 않는 디렉터리에서 실행하고 두 작업의 성공 여부를 각각 확인하세요.
비밀번호를 전달하는 `-p` 인자는 프로세스 목록에 나타날 수 있습니다.

```bash
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -c -t M89_DOCS -f m89_docs.fmt -I
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -o -f m89_docs.fmt -d m89_docs.csv -I
```

별도의 새 실습 DB에 같은 schema와 테이블을 준비했다면 같은 format으로
`-i -f m89_docs.fmt -d m89_docs.csv -I`를 사용해 적재합니다.

- CSV의 벡터 배열에는 쉼표가 들어 있으므로 quoting을 유지하세요.
- format과 CSV는 테이블 DDL, 인덱스, SPACE 설정을 대신하지 않습니다.
- 값의 roundtrip은 출력 문자열 모양만 보지 말고 FLOAT32 값, NULL, 차원까지 확인합니다.

```sql
SAVE DATA INTO '/서버에서_쓰기_가능한_실습_절대경로/m89_docs.csv'
AS SELECT ID,TENANT,DOC_ID,BODY,V FROM M89_DOCS ORDER BY ID;
```

SAVE DATA의 경로는 서버 측 파일시스템입니다. 원격 서버에 쓰인 파일은 클라이언트의 현재
디렉터리에 생기지 않습니다.

### 백업과 읽기 전용 MOUNT

아래는 `SYS` 소유의 `M89_DOCS`가 있는 전용 실습 DB의 예입니다.
다른 사용자가 생성했다면 조회 SQL의 소유자를 바꾸세요. `BACKUP DATABASE`는 해당 DB 전체를
백업합니다. 실습 서버의 백업 권한과 디스크 여유를 확인하고 아직 사용하지 않은 백업 경로를 지정하세요.
`m89_manual_backup`은 서버가 해석하는 이름입니다.

[16장 백업·마운트·복원](/kr/dbms/backup/) · DB가 하나여도 이름을 생략하면 전체 인스턴스입니다. 마운트와 온라인 복원에는 `BACKUP DATABASE MACHBASEDB`처럼 이름을 명시합니다.

예제는 기본 DB에 M89_DOCS가 있다고 가정합니다. 사용자 DB라면 실제 이름을 사용하세요.

```sql
BACKUP DATABASE MACHBASEDB INTO DISK='m89_manual_backup';
```

백업이 성공했고 [기존 마운트 목록](/kr/dbms/reference/system-catalog/vstorage-mount/)에
`M89_BAK`가 없을 때 연결합니다.

```sql
MOUNT DATABASE 'm89_manual_backup' TO M89_BAK;
SELECT NAME, PATH, MOUNTDB FROM V$STORAGE_MOUNT_DATABASES;
```

목록에서 `MOUNTDB`가 `M89_BAK`이고 `PATH`가 방금 만든 이미지와 일치하는지 확인하세요.
마운트가 실패했거나 다른 이미지라면 조회와 해제를 중단합니다.
`ERR-02839`를 받았다면 사용한 별칭을 찾을 수 없는 상태입니다.

```sql
SELECT COUNT(*) AS BACKUP_ROWS FROM M89_BAK.SYS.M89_DOCS;
SELECT ID,BODY,VECTOR_DIM(V) AS DIM FROM M89_BAK.SYS.M89_DOCS ORDER BY ID;
```

[첫 검색](/kr/dbms/ai-search/getting-started/) 직후의 이미지라면 `BACKUP_ROWS`는 6입니다.
ID 1~5는 `DIM=3`이고, ID 6의 `DIM`은 NULL입니다. 마운트한 DB는 읽기 전용이고 벡터 검색은
정확 검색 경로만 사용합니다. 재구축을 시도하지 마세요.

결과를 모두 읽고 커서를 닫은 다음 이번에 연결한 마운트만 해제하세요.

```sql
UMOUNT DATABASE M89_BAK;
```

> 아래 물리 복원에는 [별도 인스턴스 백업](/kr/dbms/backup/offline/)을 사용합니다. 위의 MACHBASEDB 단독 이미지는 온라인 복원 또는 마운트 전용입니다.

물리 복원은 **같은 기능을 포함한 바이너리를 갖춘 새 독립 home**에서 진행합니다.

1. 복원할 DB를 미리 `-c`로 생성하지 않습니다.
2. `machadmin -r <절대 백업 경로>`를 실행합니다. 업무 DB를 덮어쓰지 않도록 대상 home을
   다시 확인합니다.
3. 서버를 기동하고 데이터와 색인 상태를 확인한 뒤 `WAIT`합니다.

백업 범위는 다음과 같습니다.

- TRANSACTION 원본 데이터와 catalog가 백업에 들어갔는지 확인하세요.
- 백업에는 BM25 원문과 인덱스 등록 정보가 포함됩니다.
- HNSW와 IVF는 복원 후 원본 데이터를 바탕으로 인덱스 파일을 다시 만듭니다.
  운영 서버와 복원 서버는 해당 파일을 공유하지 않습니다.
- SQL catalog의 논리 RESTORE는 검색 인덱스의 물리 복원을 대신하지 못합니다.

### 호환성

| 항목 | 지원 내용 |
|---|---|
| DB 형식 | 7.0 |
| 프로토콜 | 4.0.5 |
| META 버전 | Standard 19.0, Cluster 18.0 |
| native VECTOR | VECTOR 타입 코드 173 |
| 신 SDK → 검증된 구형 4.0.4 서버 | 그 서버의 기존 SQL/ARRAY/DECIMAL 기능 유지, native VECTOR는 기능 부족 오류 |
| 구 SDK → 신 서버 | VECTOR SQL 함수가 있는 서버라면 JSON 숫자 문자열/TO_VECTOR와 VECTOR_TO_JSON 경로 사용 |

DB 기동, 백업 MOUNT, 물리 복원에는 서버와 데이터의 META major, minor가 모두 일치해야
합니다. 8.7의 물리 데이터와 백업은 META 버전이 달라 9.0에서 거부되므로, 8.7에서 올라오는
업그레이드는 논리적 데이터 반출과 재적재로 계획하고 전용 환경에서 미리 확인합니다.

이전 저장소 형식의 카탈로그는 새 저장소로 자동 변환되지 않습니다. [저장소 형식 간 데이터 이관](/kr/dbms/operations/install/upgrade/#storage-format-migration)

새 SDK 패키지를 설치해도 다른 경로에 있는 구형 JAR이나 assembly, module을 읽을 수
있습니다. 실제 import 경로, classpath, assembly 위치를 확인하세요.

## 재귀 SQL 지원 범위

| 항목 | 현재 범위 |
|---|---|
| 재귀 구조 | anchor와 직접 자기참조 1개를 가진 recursive term, UNION/UNION ALL |
| 혼합 CTE | 같은 WITH RECURSIVE에 비재귀 CTE와 재귀 CTE를 함께 정의 가능 |
| 여러 consumer | 같은 재귀 producer의 누적 결과를 독립적으로 읽음 |
| 정수 | 반복 중 범위 축소를 피하도록 LONG/ULONG으로 승격. ID 참조의 타입도 일치시킴 |
| DECIMAL | anchor의 precision/scale을 유지하고 재귀 값도 같은 도메인으로 CAST |
| 문자열 경로 | anchor/recursive term에 충분한 VARCHAR 폭을 명시. 긴 경로는 비용과 잘림 여부 확인 |
| 재귀 UNION의 누적 중복 제거 | 정수, 실수, DECIMAL, DATETIME, VARCHAR, BINARY, IP |
| 재귀 UNION의 제외 타입 | TEXT/CLOB/BLOB/JSON/ARRAY/VECTOR는 명시 오류 |
| UNION ALL payload | 누적 중복 제거 없음. 기존 행 운반이 지원하는 타입 범위이며 큰 값, NULL, 타입은 실제 쿼리로 확인 |

**지원하지 않는 범위:** 상호 재귀, producer의 외부 상관 참조, 재귀 term 안의 집계, 윈도,
정렬, LIMIT, 서브쿼리, SEARCH/CYCLE, Cluster 전파.

이 목록은 재귀 term 안에서 금지되는 기능이며, 최종 consumer나 비재귀 CTE까지 제한하지는
않습니다. 예를 들어 최종 consumer의 GROUP BY/ORDER BY와 대표 경로 선택용 NOT EXISTS는
위 실습처럼 사용할 수 있습니다.

다음 세 가지는 자주 오해하는 부분입니다.

- 재귀가 끝나야 하는 깊이와 순환 조건을 SQL에 직접 지정하세요. `MAXRECURSION` 옵션은 지원하지 않습니다.
- 데모 CLI의 depth 0–4 제한은 앱 정책입니다. SQL 엔진의 전역 최대 반복 수가 4라는 뜻이
  아닙니다.
- parser의 CTE 전개 한도와 실행 중 재귀 반복 횟수 및 깊이는 서로 다른 개념입니다.

## 읽기 일관성

재귀 문장이 참조하는 여러 TRANSACTION 파일은 읽기 시점이 서로 섞이지 않도록 고정합니다.
읽기 상태를 잡지 못하면 부분 결과를 성공으로 반환하지 않습니다.

| 오류/상태 | 의미와 처리 |
|---|---|
| RECURSIVE_READ_CAPTURE | 읽기 상태 확보 경합. 변경 빈도, 쿼리 범위, 부하를 확인하고 앱 정책에 따라 재시도 |
| RECURSIVE_READ_CONTEXT | 이미 읽은 사용자 트랜잭션과 새 문장의 읽기 시점을 맞출 수 없음 |
| QUERY_TIMEOUT / 취소 | 쿼리를 실패로 처리하고 같은 요청의 일부 결과를 최종 답변에 쓰지 않음 |
| MAX_QPX_MEM 초과 | 범위, 관계 유형, 깊이, 경로 폭을 줄이고 실행 메모리 확인 |
| 재귀 구문/타입 오류 | 실행하지 않은 branch나 빈 anchor라고 정적 오류를 무시하지 않음 |

`RECURSIVE_READ_CONTEXT`가 나왔다고 해서 미커밋 변경이 자동 rollback된 것은 아닙니다.
트랜잭션을 끝낼지, 명시적으로 ROLLBACK할지, 재시도할지는 앱이 결정해야 합니다.

현재 일관성 epoch는 전역이므로, 무관한 테이블의 commit이나 실패한 commit 시도도 이미
시작한 사용자 트랜잭션과 보수적으로 충돌할 수 있습니다. BEGIN으로 묶었다는 이유만으로
경합이 사라진다고 가정하지 마십시오.

재귀 결과는 실행 메모리에 만들며 디스크 spill을 지원하지 않습니다. 소비자의 LIMIT만으로
producer의 반복이 조기에 끝나지는 않으므로, `UNION ALL`에는 종료 조건을 넣습니다. 경로
수가 급증하는 원인은 순환뿐 아니라 분기와 평행 관계이기도 합니다.

## 재귀 실행 계획

[그래프 실습 테이블](/kr/dbms/ai-search/knowledge-model/#setup)을 만든 곳에서
일반 커서나 `machsql`을 사용합니다. `M89_DOCS`만으로는 이 절의 두 테이블을 읽을 수 없습니다.

다음 두 문장을 따로 실행합니다. FULL은 실제 쿼리를 실행하므로 계획을 확인하는 것만으로도
부하가 발생할 수 있습니다.

```sql
EXPLAIN WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
EXPLAIN FULL WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

계획에서 확인할 것은 다음과 같습니다.

- 일반 EXPLAIN의 연산자 트리에서 `RECURSIVE CTE RESULT`/`WORK`와, 실제 테이블의
  INDEX/FULL SCAN 및 key range를 봅니다.
- 같은 재귀 producer를 읽는 RESULT reader와 직전 작업 집합을 읽는 WORK reader를
  구분합니다. 일반 비재귀 CTE가 반복 인라인 전개되는 비용은 이와 별개입니다.
- 관계의 정방향과 역방향에는 `(kb_id,source_id,predicate_id)`와
  `(kb_id,target_id,predicate_id)`, 근거에는 `(kb_id,target_kind,target_id,chunk_id)`
  같은 인덱스가 유용합니다. 실제 key range가 ID까지 내려가는지 확인합니다.
- EXACT 벡터 후보 점수화와 일반 구조 테이블의 FULL SCAN은 구분해서 봅니다.

다음 세 가지는 계획 출력을 잘못 읽기 쉬운 지점입니다.

- FULL은 실행 통계를 제공하지만 일부 경로는 프로파일만 반환합니다. FULL 출력에 FULL SCAN
  문자열이 없다는 이유만으로 인덱스를 사용했다고 판단하지 않습니다.
- CTE 표시의 ITERATIONS/ROWS/DUPLICATES가 실제 실행 후의 값인지 확인합니다. 일반 EXPLAIN의
  0은 예상 cardinality가 아닙니다. UNION ALL의 `DUPLICATES=0`은 중복이 없다는 뜻이 아니라
  그 중복을 집계하지 않는다는 뜻입니다.
- 인덱스 연산자가 보여도 전체 KB의 인덱스 범위를 반복 순회하면 느릴 수 있습니다. 접근 범위,
  SCAN open/fetch, 전체 실행 시간을 함께 봅니다.

측정은 입력 그래프, 필터, 문서량, 질문을 고정하고 진행합니다. 첫 실행과 warm 반복을 나누고,
execute부터 전체 fetch까지를 재세요.

EXPLAIN의 공개 컬럼 폭은 128바이트입니다. 표시 들여쓰기 16을 넘는 깊이는 `[DEPTH=N]` 행으로
보존하므로, 계획 텍스트를 파싱하는 도구는 이 표시를 처리해야 합니다.

운영에서는 시작점 수, 허용 관계, 방향, 깊이, 방문 조건, 선택 문서 수를 함께 제한합니다.
모든 경로를 출력한 뒤 줄이는 방식과, 필요한 후보나 대표 경로만 남기는 방식은 비용이 다릅니다.
이 실습의 작은 그래프로 측정한 값을 대규모 환경의 지연시간 보장으로 사용하지 않습니다.

## 상세 레퍼런스

- [인덱스 생성, 변경, 완료 대기](/kr/dbms/sql/syntax/index-syntax/#transaction-검색-인덱스)
- [검색 인덱스 상태와 IVF 메모리](/kr/dbms/reference/system-catalog/search-indexes/)
- [IVF 메모리 설정](/kr/dbms/reference/configuration/configuration/#vector_ivf_memory_limit)
- [TRANSACTION 정렬, LIMIT과 재귀 실행 계획](/kr/dbms/operations/tuning/performance-query-tuning/)
