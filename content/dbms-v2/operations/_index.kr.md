---
type: dbms-v2
title: 운영 및 배포
weight: 140
toc: true
description: 서비스를 올리기 전, 운영 중, 장애가 났을 때 필요한 절차를 분리해서 찾습니다.
---

{{< v2-photo "server" "여러 서버를 관리할 때는 호스트 이름과 실제 데이터 경로를 함께 기록해야 백업 대상과 복원 대상을 구분할 수 있습니다." >}}

## 운영 단계별 출발점

{{< v2-cards >}}
operations/install|새로 시작하거나 버전 올리기|Standard와 Cluster 설치, 연결 확인, 업그레이드 점검
operations/license|Express 용량 확인|48·64·80 GiB 기준과 실제 사용량, 조회 제한 해제
operations/admin|서버와 데이터베이스 관리|기동 상태, 로그, 설정, 데이터 보관 기간
operations/security|계정과 권한|사용자별 허용 작업, 파일 접근, 인증키
operations/admin/backup-restore-mount|백업과 복원|백업 범위, 별도 홈의 복구 작업, 원본 대조
operations/tuning|입력·조회 부하 분리|관심 구간 선택과 실행 계획, 메모리 예산
{{< /v2-cards >}}

## 장애가 발생했다면

| 먼저 확인할 증상 | 확인 순서 |
|---|---|
| SQL 조회가 안 됨 | [기동 및 접속](/kr/dbms-v2/troubleshooting/server-connection/) → [Express 차단 여부](/kr/dbms-v2/troubleshooting/express-3038/) |
| 적재된 행이 예상보다 적음 | [입력 경로와 오류](/kr/dbms-v2/troubleshooting/item/) → [마지막 적재 결과](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) |
| 조회만 느려짐 | [실행 계획](/kr/dbms-v2/operations/tuning/performance-query-tuning/) → [캐시 상태](/kr/dbms-v2/operations/tuning/cache-tuning-memory/) |
| 복원한 테이블이 보이지 않음 | [복원 절차 점검](/kr/dbms-v2/troubleshooting/recovery-backup/) → [복원 후 검증](/kr/dbms-v2/cookbook/check-restore/) |

[Cluster 운영](/kr/dbms-v2/operations/admin/cluster/)에서는 관리 노드의 상태뿐 아니라 요청이 실제로 실행되는 노드와 데이터 복제 상태를 함께 확인하세요.
