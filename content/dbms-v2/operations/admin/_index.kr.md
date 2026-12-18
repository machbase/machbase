---
type: dbms-v2
title: 서버 운영과 복구
weight: 30
toc: true
original: /kr/dbms/operations-configuration-recovery/
---

{{< dbms_since >}}

Machbase 서버의 시작과 종료, 설정 변경, 관측, 백업과 복원, Cluster 운영 절차를
다룹니다. 일상 운영 절차를 먼저 정립하고, 변경과 복구 작업은 계획에 따라 수행합니다.

## 이 장의 구성

| 순서 | 섹션 | 내용 |
|-----:|------|------|
| 17.1 | [서버와 데이터베이스 운영](/kr/dbms-v2/operations/admin/server-database/) | 서버 시작과 종료, 데이터베이스 생성과 삭제, 라이선스 |
| 17.2 | [다중 데이터베이스](/kr/dbms-v2/operations/admin/multi-database/) | 논리 데이터베이스, 권한, 백업과 복원, 클라이언트 연동 |
| 17.3 | [설정 운영](/kr/dbms-v2/operations/admin/configuration/) | 설정 파일, 메모리, 네트워크, 스토리지, 타임존 |
| 17.4 | [ALTER SYSTEM 운영](/kr/dbms-v2/operations/admin/alter-system/) | 런타임 설정 변경과 시스템 제어 |
| 17.5 | [데이터 보존 정책](/kr/dbms-v2/operations/admin/policy-data-retention/) | 보존 기간, 실행 주기, 최초 시각, 일정 점검과 해제 |
| 17.6 | [관측과 진단](/kr/dbms-v2/operations/admin/diagnosis-observability/) | 시스템 뷰, 로그, 세션, 용량과 장애 징후 |
| 17.7 | [스키마 변경 체크리스트](/kr/dbms-v2/operations/admin/checklist-schema-alter/) | DDL 전후 영향 분석과 검증 절차 |
| 17.8 | [백업, 복원, 마운트](/kr/dbms-v2/operations/admin/backup-restore-mount/) | 온라인 백업, 오프라인 복원, 읽기 전용 마운트 |
| 17.9 | [Cluster 운영](/kr/dbms-v2/operations/admin/cluster/) | 토폴로지, 노드 추가와 제거, 상태 관리 |

일상 점검에는 [서버와 데이터베이스 운영](/kr/dbms-v2/operations/admin/server-database/), [설정 운영](/kr/dbms-v2/operations/admin/configuration/),
[관측과 진단](/kr/dbms-v2/operations/admin/diagnosis-observability/)을 사용합니다. 다중 데이터베이스를 도입할 때는
[다중 데이터베이스](/kr/dbms-v2/operations/admin/multi-database/)를 먼저 확인합니다. 스키마 또는 설정을 변경할 때는
[ALTER SYSTEM 운영](/kr/dbms-v2/operations/admin/alter-system/)과 [스키마 변경 체크리스트](/kr/dbms-v2/operations/admin/checklist-schema-alter/)를,
장애 복구와 백업 검증에는 [백업, 복원, 마운트](/kr/dbms-v2/operations/admin/backup-restore-mount/)를 확인합니다.

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

READ_REMOTE_MAX_SPOOL_BYTES는 한 문장이 동시에 사용하는 임시 저장량을 제한합니다(기본 1,000,000,000,000바이트). DBS_PATH 아래의 원격 READ 입력, NPY·NPZ·HDF5 작업 파일, HTTPS 출력을 합산합니다. 대상 파일시스템의 여유 공간도 확인합니다.

[권한과 운영](/kr/dbms-v2/files/export/operations/) · [COPY TO FILE](/kr/dbms-v2/sql/syntax/copy-syntax/)
