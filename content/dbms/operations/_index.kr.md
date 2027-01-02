---
type: dbms
title: 운영 및 배포
weight: 140
toc: true
description: 서비스를 올리기 전, 운영 중, 장애가 났을 때 필요한 절차를 분리해서 찾습니다.
---

**배포**는 서버 프로그램을 설치하고 데이터를 둘 위치와 접속 방법을 정해 서비스를 시작하는 과정입니다. **운영**은
서비스가 시작된 뒤에도 수집과 조회가 계속되는지 확인하고, 부하와 장애에 대응하며, 필요할 때 복구할 수 있도록 준비하는
일입니다.

실행 중인 서버를 **인스턴스**라고 합니다. Standard의 한 인스턴스에서 여러 논리 DB를 관리할 수 있습니다.
점검할 때는 먼저 서비스 계정과 설치 홈, 포트를 확인하고 실제 데이터 경로와 로그를 대조합니다. 같은 컴퓨터의 다른
인스턴스를 조작하는 실수를 줄일 수 있습니다.

{{< dbms-path "서비스 운영 과정" "설치와 설정" "기동과 접속 확인" "수집·조회 관찰" "백업과 복구 훈련" >}}

{{< dbms-photo "server" "여러 서버를 관리할 때는 호스트 이름과 실제 데이터 경로를 함께 기록해야 백업 대상과 복원 대상을 구분할 수 있습니다." >}}

독립 서버에서는 [기동과 접속 상태](/kr/dbms/operations/admin/server-database/)를 확인하고
[저장 경로와 설정](/kr/dbms/operations/admin/configuration/)을 기록합니다.
[백업·복원](/kr/dbms/backup/) 후에는 [복원본의 값](/kr/dbms/cookbook/check-restore/)까지 대조하세요.
Neo에서 실행 중인 수집기와 TQL 파일은 [Neo 운영 점검](/kr/neo/operations/)에서 따로 확인합니다.

입력 경로를 바꾸거나 복구 절차를 연습한 후에는 같은 데이터의 건수와 집계값을 비교하세요. 예를 들어 0 kW라는 기록도 한 건이며 누락된 분은 건수에 포함되지 않습니다.

{{< sector-links "verify" >}}

## 운영 단계별 출발점

{{< dbms-cards >}}
operations/install|새로 시작하거나 버전 올리기|Standard와 Cluster 설치, 연결 확인, 업그레이드 점검
operations/license|Express 용량 확인|48·64·80 GiB 기준과 실제 사용량, 조회 제한 해제
operations/admin|서버와 데이터베이스 관리|기동 상태, 로그, 설정, 데이터 보관 기간
operations/security|계정과 권한|사용자별 허용 작업, 파일 접근, 인증키
backup|백업·마운트·복원|DISK, S3, 무결성 검증과 자동 정책
operations/tuning|입력·조회 부하 분리|관심 구간 선택과 실행 계획, 메모리 예산
{{< /dbms-cards >}}

## 장애가 발생했다면

| 먼저 확인할 증상 | 확인 순서 |
|---|---|
| SQL 조회가 안 됨 | [기동 및 접속](/kr/dbms/troubleshooting/server-connection/) → [Express 차단 여부](/kr/dbms/troubleshooting/express-3038/) |
| 적재된 행이 예상보다 적음 | [입력 경로와 오류](/kr/dbms/troubleshooting/item/) → [마지막 적재 결과](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors) |
| 조회만 느려짐 | [실행 계획](/kr/dbms/operations/tuning/performance-query-tuning/) → [캐시 상태](/kr/dbms/operations/tuning/cache-tuning-memory/) |
| 복원한 테이블이 보이지 않음 | [복원 절차 점검](/kr/dbms/troubleshooting/recovery-backup/) → [복원 후 검증](/kr/dbms/cookbook/check-restore/) |

[Cluster 운영](/kr/dbms/operations/admin/cluster/)에서는 관리 노드의 상태뿐 아니라 요청이 실제로 실행되는 노드와 데이터 복제 상태를 함께 확인하세요.
