---
type: dbms-v2
toc: true
title: Cluster에서 요청과 관리 역할 구분
weight: 20
description: 분산 배포에서 접속 지점, 데이터 저장 위치와 관리 경로를 분리해 진단합니다.
---

{{< dbms_since >}}

{{< v2-figure "cluster" >}}

| 역할 | 질문 | 먼저 확인할 항목 |
|---|---|---|
| Broker | 앱에서 접속하고 결과를 받을 수 있나요? | 연결한 주소와 포트, 쿼리의 실행 상태 |
| Warehouse | 데이터가 저장되고 노드별 처리가 진행되나요? | 데이터 접근, 노드 상태, 분포와 복제 상황 |
| Coordinator | 어떤 노드가 구성원인가요? | 노드 등록과 상태, 클러스터 메타데이터 |
| Deployer | 구성한 소프트웨어가 실제로 실행 중인가요? | 배포 결과와 프로세스 |
| Lookup | 기준 정보를 사용할 수 있나요? | 기준 정보와 조회 경로의 상태 |

## 한 노드에서만 조회가 늦을 때

- 같은 SQL의 전체 응답 시간과 노드별 부하를 함께 확인합니다. 한 노드에 데이터가 몰렸거나 복구가 진행 중일 수 있습니다.
- 앱이 연결한 Broker와 실제 데이터를 처리한 노드를 기록합니다. 한 노드의 로그만 보고 전체 성공을 판단하지 않습니다.
- Standard 실습에서 사용한 TRANSACTION, 재귀 CTE, 파일 조회 등의 지원 여부를 [에디션 표](/kr/dbms-v2/reference/support-scope-constraints/edition/)로 먼저 확인합니다.

[설치와 배포](/kr/dbms-v2/operations/install/cluster-edition/) · [노드 운영](/kr/dbms-v2/operations/admin/cluster/) · [장애 진단](/kr/dbms-v2/troubleshooting/cluster/)
