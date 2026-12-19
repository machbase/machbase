---
type: dbms
title: Standard와 Cluster 선택
weight: 40
toc: true
description: 배치할 노드 수에 앞서 테이블 종류, 검색 기능, 장애 시 필요한 동작부터 점검합니다.
aliases:
  - /dbms/core-concepts/concepts-edition/
  - /dbms-9.0/core-concepts/concepts-edition/
---

{{< dbms_since >}}

**현장 한 곳**에서 모터 이력과 정비 작업을 직접 조인하고 파일을 조회한다면
Standard의 [단일 서버 구성](/kr/dbms/architecture/standard/)을 먼저 검토하세요.
여러 노드로 시계열 저장과 처리를 분산해야 하면 [Cluster 역할](/kr/dbms/architecture/cluster/)별로 배치합니다.
운영에 필요한 기능이 해당 에디션에 있는지 먼저 확인하세요.

Express는 Standard 엔진의 [라이선스 및 자원 정책](/kr/dbms/operations/license/)에 해당합니다.
에디션별 기능 표의 O 표시는 용량이나 메모리 제한이 없다는 뜻이 아닙니다.

## Standard Edition과 Cluster Edition 차이

### Standard Edition

하나의 DBMS 서버에서 SQL 처리와 데이터 저장을 수행합니다. 분산 노드 간의 배포와 통신을
관리할 필요가 없어 개발과 단일 서버 운영을 시작하기에 적합합니다. TRANSACTION 테이블과
Restore와 Mount 등 Standard 전용 기능이 필요한지도 확인합니다.

단일 서버에서 시작한다고 데이터량이 반드시 작아야 하는 것은 아닙니다. 입력량, 조회
부하와 보관 기간이 해당 서버의 CPU, 메모리, 스토리지 범위에 맞는지를 측정해 판단합니다.

### Cluster Edition

Coordinator, Deployer, Broker, Warehouse와 Lookup 노드가 역할을 나눕니다.

| 노드 유형 | 역할 |
|---|---|
| Coordinator | 클러스터 메타데이터와 노드 상태 관리 |
| Deployer | 패키지 배포와 노드 관리 |
| Broker | 애플리케이션 SQL 접속과 쿼리 분배 |
| Warehouse | 시계열 데이터 저장과 쿼리 실행 |
| Lookup | 클러스터 기준 정보 처리 |

일반적인 SQL 애플리케이션은 Broker에 접속합니다. 관리 도구의 접속 대상과 포트는
역할별로 다르므로 SQL 접속 주소와 관리 주소를 구분합니다.

여러 Warehouse 그룹으로 데이터를 나누는 분산과 같은 그룹 안의 데이터 복제는
서로 다른 목적입니다. 분산은 용량과 처리량 확장에, 복제는 장애 대응에 사용합니다.
노드 수, 복제 상태, 클라이언트 재접속과 장애 시 운영 절차를 함께 설계해야 합니다.

### 기능 지원 차이

다음 표는 **Machbase 9.0** 기준입니다. TRANSACTION은 8.7부터, 시계열 분석 확장과 파일 직접 조회,
벡터·혼합 검색은 9.0부터 해당 에디션에서 사용할 수 있습니다.

| 확인할 항목 | Standard Edition | Cluster Edition |
|---|---|---|
| 주요 배포 구조 | 단일 DBMS 서버 | 역할을 나눈 여러 노드 |
| TRANSACTION 테이블 | 지원 | 미지원 |
| Restore와 Mount | 지원 | 미지원 |
| 시계열 분석 SQL(시간 JOIN, SAMPLE BY, SUBSAMPLE 등) | 지원 | 미지원 |
| DFQ 파일 직접 조회(`READ()`) | 지원 | 미지원 |
| AI 벡터 검색과 Hybrid 검색 | 지원 | 미지원 |
| 용량과 처리 확장 | 서버 자원과 저장 구성 확장 | 분산 그룹과 노드 구성 확장 |
| 장애 대응 설계 | 백업과 복구 절차, 서버 운영 계획 | 노드 및 그룹 복제와 상태, 접속과 복구 절차 |

LOG, TAG, LOOKUP, VOLATILE, ROLLUP과 Retention 등 공통 기능도 세부 DML, DDL, 운영 제약이
모두 같지는 않습니다. 전체 기능 지원 여부는
[Edition 지원 범위](/kr/dbms/reference/support-scope-constraints/edition/)와
[테이블 타입별 지원 범위](/kr/dbms/reference/support-scope-constraints/table-types-type/)를
확인합니다.

### 선택 기준

1. 필수 기능을 확인합니다. TRANSACTION, Restore와 Mount, 시계열 분석 SQL, DFQ, AI 벡터
   검색이 필요하면 Standard 지원 범위를 먼저 검토합니다. 이 기능들은 Cluster Edition에서
   사용할 수 없으므로 분산 확장과 함께 요구할 수는 없습니다.
2. 대표 입력과 조회를 실행합니다. 데이터 타입, 동시 접속, 조회 구간과 보관 기간을
   실제 업무에 가깝게 맞춰 단일 서버의 여유 자원을 확인합니다.
3. 데이터 증가율과 장애 요구사항을 반영합니다. 단일 서버를 넘어 분산이 필요하다면
   Cluster의 네트워크, 복제와 노드 운영 비용까지 검토합니다.
4. 장애 시나리오를 시험합니다. 노드 감시가 된다는 사실과 서비스가 중단 없이 복구되는
   것은 다르므로, 복구 시간과 애플리케이션의 재접속 및 재시도 동작을 확인합니다.

운영 중 Edition을 바꿀 때도 단순히 서버 수만 늘리는 작업으로 생각해서는 안 됩니다.
사용 중인 SQL, SDK와 데이터 이전, 백업, 복구 방법의 호환성을 먼저 확인합니다.

## 관련 문서

- [저장 및 실행 구조](/kr/dbms/architecture/storage/)에서 처리 흐름을 설명합니다.
- [설치, 배포, 업그레이드](/kr/dbms/operations/install/)에서 배포 절차를 안내합니다.
- [버전 및 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/)에서
  버전별 지원 범위를 확인합니다.
- [관계형 업무 모델과 시계열 모델](/kr/dbms/concepts/concepts/#differences-rdbms)에서 데이터 모델의
  선택 기준을 설명합니다.
