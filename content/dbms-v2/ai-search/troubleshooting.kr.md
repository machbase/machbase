---
type: dbms-v2
title: 검색 누락과 잘못된 인용 진단
weight: 100
toc: true
original: /kr/dbms/ai-search-graphrag/troubleshooting/
description: SQL 검색에서 누락된 문서와 모델이 답변에 잘못 인용한 문서를 구분합니다.
---

{{< dbms_since "v9.0.0" >}}

## 증상별로 조사할 단계

| 증상 | 먼저 비교할 결과 |
|---|---|
| 검색 결과가 없음 | 원본 행, 현재 문서 버전, 공개 상태, 사용자 필터 |
| 의미 검색 순위가 예상과 다름 | 모델과 벡터 차원, 거리 기준, 정확 검색 후보 |
| 답변이 다른 장비를 인용 | 시작 노드의 지식베이스와 경로, 전달한 원문 문단 |

모델에 보내기 전의 [검색 결과](/kr/dbms-v2/cookbook/manual-search/)와 최종 답변을 따로 기록하면 실패한 단계를 찾기 쉽습니다.

## 오류별 확인 사항

실습 결과가 예상과 다를 때 아래 표에서 증상을 찾습니다. 뒤쪽 정리 명령은 해당 실습으로
직접 만든 객체에만 실행합니다.

| 증상 | 먼저 확인할 것 |
|---|---|
| VECTOR/검색 문법 자체 오류 | 기능 포함 서버인지, Standard TRANSACTION인지, 실제 접속 host/port인지 |
| TO_VECTOR에 문장을 넣어 오류 | 먼저 외부 모델로 문장을 숫자 배열로 임베딩 |
| 차원과 SPACE 오류 | 모델 출력 차원, column dimension, SPACE literal, 동일 revision/정규화 |
| NORMALIZE/COSINE 영벡터 오류 | 빈/실패 임베딩과 전처리, zero padding만으로 된 벡터 검사 |
| INDEX_NOT_READY | BM25 상태와 LAST_ERROR 확인. WAIT timeout은 취소가 아님 |
| AUTO가 Exact 또는 PROBES 변화 효과 없음 | 실제 B-tree Exact 경로인지 EXPLAIN FULL로 확인 |
| 입력 후 CPU와 disk 사용이 증가 | BUILD_PHASE, PENDING, 학습, REBUILD, 남은 공간 점검 |
| 다른 사업장 문서가 반환 | 검색 함수 내부 FILTER에 tenant와 ACL을 넣었는지 |
| 결과는 나오지만 질문에 답할 근거가 없음 | Top-K는 답변 가능성 보장이 아님. evidence와 적절한 abstention 정책 확인 |
| Vector is not a constructor / enum 없음 | 실제 최신 SDK 경로와 로컬 package 확인 |
| VECTOR를 숫자 ARRAY로 변환한 값을 클라이언트에서 받지 못함 | 대상 ARRAY의 선언 상한과 연결의 ARRAY 확장 기능 협상을 확인 |
| 질문마다 모델 로딩이 오래 걸림 | CLI의 새 프로세스 특성. 서비스에서는 모델 인스턴스 재사용 |
| 재실행 시 테이블/PK 충돌 | 앞선 실습 상태 확인. 본인이 만든 M89_ 객체만 명시 정리 |

### 검색 품질을 측정하는 두 방법

**ANN Recall@K**는 인덱스가 Exact 결과를 얼마나 재현하는지 봅니다. **같은 모델, 질문 벡터,
필터, snapshot**에서 Exact Top-K와 AUTO 결과를 비교합니다.

Exact 결과의 ID 집합을 E, AUTO의 집합을 A라고 하면 `|A∩E|/|E|`가 Recall입니다. E가 비어
있으면 N/A로 처리합니다. latency는 execute부터 모든 결과를 fetch할 때까지를 같은 조건에서
측정합니다.

**문서 의미 품질**은 이와 별개로 측정합니다. Recall@K가 100%여도 임베딩, 청킹, 정답 정의가
잘못되면 업무 질문을 해결하지 못합니다.

- 검색을 실행하기 **전에** 질문별 정답 근거와 출처를 고정합니다.
- Hit@K, 누락된 근거, 정답이 없는 질문을 확인합니다.
- 설정은 개발용 질문으로 고르고, 확인은 별도의 평가 질문으로 합니다.
- 검색 결과를 본 뒤에 정답 근거를 추가했다면, 그 점수를 미노출 평가 결과로 쓰지 않습니다.

### 정리

실행한 예제의 객체만 골라서 삭제합니다. Python load가 만든 M89_RAG는 다음 CLI로
정리합니다.

```bash
python 89_rag.py cleanup --yes
```

SQL/SDK 실습 객체는 다음 SQL을 파일로 저장해 실행합니다.

```sql
DROP TABLE IF EXISTS M89_ACL;
DROP TABLE IF EXISTS M89_DOCS;
DROP TABLE IF EXISTS M89_SDK;
```

실습을 위해 직접 시작한 전용 서버만 `machadmin -s`로 종료합니다.

## 그래프 검색 문제 해결

| 증상 | 확인할 내용 |
|---|---|
| WITH RECURSIVE 자체가 거부됨 | WITH RECURSIVE를 지원하는 DBMS 9.0 서버인지, 실제 접속 host/port와 Standard 판인지 |
| [ERR-02392](/kr/dbms-v2/reference/error-codes/#recursive-input) | 초기항과 재귀항에서 참조하는 테이블을 확인합니다. 일반 CTE, VIEW, 하위 질의도 검사 대상입니다. TRANSACTION에서 설비 키를 먼저 찾고 TAG 측정값이나 LOG 경보는 탐색을 마친 뒤 결합합니다. |
| 순환에서 끝나지 않음 | UNION의 전체 튜플에 depth/path를 넣었는지, UNION ALL에 깊이와 방문 조건이 있는지 |
| 같은 노드가 여러 번 나옴 | 평행 edge, 서로 다른 경로, UNION ALL의 의도된 결과인지 |
| 문자열 경로가 잘리거나 타입 오류 | anchor와 recursive term의 CAST와 길이, 정수 ID의 LONG 타입 |
| 빈 anchor인데도 오류 | 정적 검증은 생략되지 않음. 재귀 term의 컬럼, 참조, 타입 확인 |
| Top-K보다 결과 행이 많음 | HIT와 PATH/STEP/EDGE_SOURCE를 구분. 원문 근거 행을 문서 수로 세지 않음 |
| 오래된/미공개 원문이 검색됨 | DOCUMENT.state/current_version과 CHUNK.document_version, 모든 근거 JOIN의 kb_id |
| EXPLAIN을 prepared로 실행해 오류 | 일반 cursor로 계획 실행. 업무 SELECT prepared와 분리 |
| FULL만 보고 인덱스 사용을 판정할 수 없음 | 일반 EXPLAIN의 트리/KEY RANGE와 FULL의 실행 통계를 함께 확인 |
| SQL은 성공했지만 답변 근거가 없음 | 그래프와 검색 점수는 업무 정답 보장이 아님. 원문과 abstention 정책 확인 |

### 의도한 거부 예제

다음 두 쿼리는 **거부되는 것이 정상**이므로 정상 실습과 분리해서 실행합니다. 첫 번째는 열
수가 맞지 않고, 두 번째는 재귀 UNION이 TEXT의 중복 제거를 지원하지 않기 때문입니다.

오류가 난 뒤 같은 연결에서 `SELECT 1 AS N`을 실행해 보면 연결을 그대로 재사용할 수 있음을
확인할 수 있습니다.

```sql
-- 두 SQL 모두 거부되는 것이 정상이다. 정상 예제 실행과 분리한다.
WITH RECURSIVE R(N) AS (SELECT 1 UNION ALL SELECT N,2 FROM R) SELECT * FROM R;
WITH RECURSIVE R(T) AS (SELECT CAST('seed' AS TEXT) UNION SELECT T FROM R) SELECT T FROM R;
```

### 실습 정리

아래는 **이 절로 직접 만든 `M89_G_` 객체임을 확인한 뒤** 실행합니다. 테이블을 삭제하면 그
테이블의 인덱스도 함께 정리됩니다.

다른 실습의 M89_DOCS나 `GRRAG_` 자료까지 삭제하지 않도록 이름을 확인하세요.

```sql
-- 본인이 그래프 실습으로 만든 객체임을 확인한 뒤 실행한다.
DROP TABLE M89_G_EVIDENCE;
DROP TABLE M89_G_EDGE;
DROP TABLE M89_G_NODE;
DROP TABLE M89_G_CHUNK;
DROP TABLE M89_G_DOCUMENT;
```

직접 시작한 실습 서버만 정상 종료합니다. 이미 기동되어 있던 업무 서버를 실습 정리 명령으로
중지하지 않습니다.
