---
type: dbms
title: 에디션별 기능 지원표
weight: 10
toc: true
description: 사용할 테이블을 먼저 고르고 운영 방식과 에디션을 결정하세요.
aliases:
  - /dbms-9.0/reference/support-scope-constraints/edition/
---

{{< dbms_since >}}

에디션을 정하기 전에 **운영에 꼭 필요한 SQL과 복구 방법**을 적습니다.
테이블을 만들 수 있다는 사실만으로 그 테이블에서 필요한 모든 조회와 관리 작업을 할 수 있는 것은 아닙니다.

| 현장 요구 | 먼저 확인할 조합 |
|---|---|
| 모터 이력을 저장하고 분 단위 통계를 반복 조회 | 두 에디션의 시간축 TAG와 기본 [ROLLUP](/kr/dbms/reference/support-scope-constraints/rollup/)을 검토 |
| 잘못 입력한 측정값을 지정한 시간 범위에서 정정 | 8.7부터 Standard의 [TAG 데이터 UPDATE](/kr/dbms/reference/support-scope-constraints/tag-data-update/) |
| 작업 지시와 재고를 한 번에 확정하거나 취소 | 8.7부터 Standard의 [TRANSACTION 테이블](/kr/dbms/reference/support-scope-constraints/rdb/) |
| 경보 시점의 실측을 시간 JOIN으로 찾거나 서버의 파일을 SQL로 분석 | 9.0 Standard의 [시계열 JOIN](/kr/dbms/query/joins/)과 [READ](/kr/dbms/files/read/) |
| 시계열 데이터를 여러 저장 그룹에 분산 | [Cluster의 노드 역할](/kr/dbms/architecture/cluster/)과 아래 기능 제약을 함께 확인 |

**Standard**는 한 서버에서 처리합니다. [Express](/kr/dbms/operations/license/)를 사용한다면
기능 지원표와 별도로 라이선스의 저장소·메모리 한도를 확인하세요.
**Cluster**는 역할이 다른 여러 노드에서 저장과 처리를 나눕니다.
[설치한 서버 확인](/kr/dbms/operations/install/validation-checklist/#version)에서
실제 접속 대상의 `EDITION`을 먼저 읽으세요.

## Edition별 기능 비교

| 기능 | Standard | Cluster | 비고 |
|------|:--------:|:-------:|------|
| **테이블 유형** | | | |
| TAG 테이블 | O | O | |
| LOG 테이블 | O | O | |
| LOOKUP 테이블 | O | O | |
| TRANSACTION 테이블 | O | X | {{< dbms_since "v8.7.0" >}} Standard 전용 |
| VOLATILE 테이블 | O | O | 메모리의 행은 재시작 후 다시 적재. Cluster는 노드별 범위 확인 |
| **데이터 관리** | | | |
| TAG 측정 데이터 UPDATE | O | X | 8.7부터 태그 선택과 BASETIME 조건 모두 필요 |
| ROLLUP (기본) | O | O | |
| Custom ROLLUP | O | X | Cluster Edition 미지원 |
| ROLLUP_REBUILD | O | X | Cluster Edition 미지원 |
| **백업 및 복구** | | | |
| 논리 다중 데이터베이스 | O | X | {{< dbms_since "v8.7.0" >}} DB별 CPU·메모리·디스크 할당량은 제공하지 않음 |
| BACKUP DATABASE | O | O | |
| [DISK + S3](/kr/dbms/backup/) · MOUNT TABLE · BACKUP POLICY | O | X | 9.0 Standard 통합 백업 |
| BACKUP TABLE | O | O | |
| MOUNT DATABASE | O | X | Cluster Edition 미지원 |
| UMOUNT DATABASE | O | X | Cluster Edition 미지원 |
| machadmin -r 복구 | O | X | 오프라인 인스턴스 복원 |
| RESTORE DATABASE | O | X | 8.7부터 지원되는 단일 논리 DB 이미지 복원 |
| **9.0 분석 및 검색** | | | |
| 시계열 분석 SQL (시간 JOIN, LATEST ON, SAMPLE BY, SUBSAMPLE, WITH SOURCE) | O | X | Cluster Edition 미지원 |
| [STAGE · 파일 공유와 관리](/kr/dbms/stage/storage/#changes) | O | X | 인스턴스 전체에서 소유자별로 등록. 저장소별 작업 범위 확인 |
| DFQ 파일 직접 조회 (`READ()`) | O | X | DB 서버가 접근할 수 있는 입력 필요 |
| `VALIDATE`와 `COPY ... FROM FILE` | O | X | 원본 읽기와 대상 테이블의 입력 권한 확인 |
| `COPY (SELECT ...) TO FILE` | O | X | 입력 조회와 출력 장소의 권한 확인 |
| VECTOR 타입과 벡터/키워드/Hybrid 검색 | O | X | Cluster Edition 미지원. TRANSACTION 테이블을 사용 |
| 재귀 SQL (`WITH RECURSIVE`) | O | X | Cluster Edition 미지원 |
| **확장성 및 HA** | | | |
| 수평 확장 | X | O | Warehouse 노드 추가로 확장 |
| HA (고가용성) | X | O | Broker/Warehouse 이중화 |
| AUTH KEY 인증 | O | O | Standard 8.5.3부터, Cluster 8.5.0부터. 드라이버별 서명 방식 확인 |

## Cluster Edition 제약 사항 요약

위 표에서 `BACKUP`이 두 에디션 모두 O여도 `MOUNT`와 `machadmin -r`은 Standard 전용입니다.
Cluster의 [노드 복구](/kr/dbms/troubleshooting/cluster/)와
[Standard 이미지 복원](/kr/dbms/reference/support-scope-constraints/backup-mount/)을 구분하세요.

- **업무 변경**을 여러 문장에 걸쳐 확정하거나 취소해야 한다면 Standard의 TRANSACTION 테이블이나
  별도 업무 DB에서 처리하세요. Cluster의 LOG와 TAG에는 이 트랜잭션을 적용할 수 없습니다.
- **VOLATILE 테이블**의 행은 저장한 노드의 메모리에 있습니다. 앱의 접속 Broker나 요청 경로가
  바뀌었을 때 조회되는 행과 재시작 후 [재적재 절차](/kr/dbms/tables/volatile/operations-lifecycle/)를 확인하세요.
- **MOUNT와 UMOUNT**를 사용해 백업을 연결하고 해제하는 방식은 Cluster에서 지원하지 않습니다.
- **Custom ROLLUP** 생성과 **ROLLUP_REBUILD**는 Standard 전용입니다.
- **시계열 분석 SQL** 중 시간 JOIN, `LATEST ON`, `SAMPLE BY`, `SUBSAMPLE`, 출처 추적 구문은
  Standard Edition에서만 제공합니다.
- **파일 조회**에서 `READ()`로 서버 파일을 직접 읽는 기능은 Standard 전용입니다.
- **문서 검색**의 VECTOR 타입과 BM25, HNSW, IVF 인덱스는 Standard의 TRANSACTION 테이블에서 사용합니다.
  LOG의 [KEYWORD 인덱스](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/)를 사용하는 단어 검색과 구분하세요.
- Machbase 9.0 Standard Edition에서 초기항과 재귀항이 읽는 테이블은 TRANSACTION으로 제한됩니다.
  탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다.

## Edition 선택 기준

| 요구 사항 | 권장 Edition |
|-----------|-------------|
| 단일 서버의 처리량과 저장 용량으로 운영 가능한 워크로드 | Standard Edition |
| 단일 서버 범위를 넘어 수평 확장이 필요한 워크로드 | Cluster Edition |
| 복제 그룹을 둬 노드 장애에 대응해야 함 | Cluster Edition. 복제 상태와 앱의 재연결·재시도는 별도 검증 |
| TRANSACTION 테이블 또는 MOUNT 기능 필요 | Standard Edition |
| 실시간 수집량이 단일 서버 용량을 넘어 노드 추가가 필요한 경우 | Cluster Edition |
