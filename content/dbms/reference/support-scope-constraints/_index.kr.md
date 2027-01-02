---
type: dbms
title: 기능 지원과 제약
weight: 80
toc: true
description: 버전, 에디션, 대상 테이블과 클라이언트를 하나씩 대조해 실제로 사용할 수 있는 기능을 판정합니다.
aliases:
  - /dbms/reference/support-scope-constraints/limitations-functions/
  - /dbms-9.0/reference/support-scope-constraints/
  - /dbms-9.0/reference/support-scope-constraints/limitations-functions/
---

**지원 범위**는 기능이 동작하는 버전과 에디션, 테이블 유형 등의 조합을 뜻합니다. **제약**은 그 조합에서도 지켜야
할 조건입니다. 예를 들어 백업을 만들 수 있어도 마운트할 수 있는지는 백업할 때 선택한 대상 범위에 따라 달라집니다.

{{< dbms-path "검토 순서" "[서버 버전](/kr/dbms/release-notes/)" "[에디션](/kr/dbms/reference/support-scope-constraints/edition/)" "[테이블](/kr/dbms/reference/support-scope-constraints/table-types-type/)" "[SDK](/kr/dbms/connect/sdk-support-scope/)" >}}

{{< dbms_since >}}

‘지원’ 표시를 찾았다면 **어떤 서버에서 어느 테이블에 무슨 작업을 할지**까지 확인하세요.
계정 권한을 추가해도 에디션이나 테이블이 지원하지 않는 작업은 실행할 수 없습니다.

| 지금 확인할 문제 | 먼저 볼 곳 | 다음 판단 |
|---|---|---|
| 8.5 또는 8.7의 데이터와 앱을 9.0으로 옮김 | [저장소와 META](#upgrade-check) | 물리 파일 호환성과 [SDK 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)을 각각 확인 |
| TAG 측정값의 오기 정정 | [에디션](/kr/dbms/reference/support-scope-constraints/edition/) | [태그·시간 범위와 SET 대상](/kr/dbms/reference/support-scope-constraints/tag-data-update/) 확인 후 [집계 재구성](/kr/dbms/reference/support-scope-constraints/rollup/) 검토 |
| 조회는 되지만 입력·변경이 거부됨 | [테이블별 지원 범위](/kr/dbms/reference/support-scope-constraints/table-types-type/) | 지원되는 작업이면 [현재 DB와 대상별 권한](/kr/dbms/reference/support-scope-constraints/privileges/) 확인 |
| 예전 데이터를 잠시 열어 대조 | [백업 이미지 종류](/kr/dbms/reference/support-scope-constraints/backup-mount/#image-type) | 읽기 전용 마운트와 운영 복원 중 목적에 맞는 절차 선택 |

### 이전 작업의 출발점 {#upgrade-check}

예를 들어 8.7 클라이언트가 9.0 서버에 연결되어도 8.7의 물리 백업을 새 서버에서 열 수는 없습니다.
[버전별 형식](/kr/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)을
대조한 뒤 [논리 반출과 재적재](/kr/dbms/operations/install/upgrade/#storage-format-migration)를 계획하세요.

## 이 섹션의 구성

| 페이지 | 내용 |
|--------|------|
| [에디션별 기능 지원표](/kr/dbms/reference/support-scope-constraints/edition/) | Standard와 Cluster의 기능 비교 |
| [테이블 타입별 기능 지원표](/kr/dbms/reference/support-scope-constraints/table-types-type/) | TAG / LOG / LOOKUP / VOLATILE / TRANSACTION 테이블별 지원 기능 |
| [SDK별 기능 지원표](/kr/dbms/connect/sdk-support-scope/) | JDBC, Python, Go, .NET, Node.js 지원 범위 |
| [ROLLUP 지원 범위](/kr/dbms/reference/support-scope-constraints/rollup/) | 에디션과 테이블 유형에 따른 ROLLUP 지원 범위 |
| [백업/마운트 지원표](/kr/dbms/reference/support-scope-constraints/backup-mount/) | BACKUP / MOUNT 기능의 Edition별 지원 여부 |
| [권한별 기능 지원표](/kr/dbms/reference/support-scope-constraints/privileges/) | 데이터베이스 권한 및 테이블 권한 목록 |
| [TRANSACTION 기능 지원표](/kr/dbms/reference/support-scope-constraints/rdb/) | TRANSACTION 테이블 지원 SQL 기능 및 제약 |
| [버전 및 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/) | 지원 종료 항목과 동작이 바뀐 구문, 저장소 호환성 |
| [서버와 SDK 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) | 서버와 SDK 버전 조합별 기능 지원 범위 |
| [LOOKUP SQL/JSON 지원표](/kr/dbms/reference/support-scope-constraints/lookup-sql-json/) | LOOKUP 테이블 SQL/JSON 기능 지원 현황과 제약 |
| [TAG data UPDATE 지원표](/kr/dbms/reference/support-scope-constraints/tag-data-update/) | TAG UPDATE 조건 및 대상 컬럼 지원 현황 |

지원 여부가 모호하면 설치한 서버와 드라이버의 버전, 에디션, 테이블 유형을 함께 기록하세요. 기능별 오류 진단은 [문제 해결](/kr/dbms/troubleshooting/)을
참고하십시오.

## 표기 규칙

<a id="공통-판단-원칙"></a>

이 섹션의 지원 여부 표에서 사용하는 기호는 다음과 같습니다.

| 기호 | 의미 |
|:----:|------|
| O | 표의 대상과 조건에서 지원. 다른 테이블이나 에디션에 동일한 조건을 적용하지 않음 |
| X | 미지원 |
| △ | 조건부 지원. 해당 표의 비고와 상세 제약을 확인 |

예를 들어 `DELETE`가 지원돼도 LOG는 가장 오래된 행부터 연속으로 지웁니다.
특정 장치 한 건만 골라 지우는 일반 `WHERE` 조건에는 사용할 수 없습니다.


## AI 벡터 검색과 재귀 CTE

{{< dbms_since "v9.0.0" >}}

벡터, BM25, Hybrid 검색은 Standard Edition의 TRANSACTION 테이블을 사용합니다.
Machbase 9.0 Standard Edition에서 초기항과 재귀항이 읽는 테이블은 TRANSACTION으로 제한됩니다.
탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다.

- [검색 방식과 지원 조건](/kr/dbms/ai-search/getting-started/)
- [재귀 CTE 지원 범위](/kr/dbms/sql/syntax/cte-syntax/#재귀-cte)
- [언어별 VECTOR 연동](/kr/dbms/ai-search/application-integration/)
