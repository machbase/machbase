---
type: dbms
title: 서버 운영과 복구
weight: 30
toc: true
description: "서비스 상태 확인부터 설정 변경과 복구 검증까지, 운영 중인 작업에 맞는 절차를 선택하세요."
aliases:
  - /dbms/operations-configuration-recovery/
  - /dbms-9.0/operations-configuration-recovery/
---

{{< dbms_since >}}

**서버 운영**은 인스턴스가 요청을 받고 데이터를 저장하고 있는지 지속적으로 확인하는 일입니다. **복구**는 장애 후
데이터를 다시 사용할 수 있도록 서버와 저장소를 정상 상태로 돌리는 과정입니다. 프로세스가 기동하면 먼저 대상 DB에
접속해 마지막으로 저장한 기록까지 읽히는지 확인합니다.

[서버 기동 실패](/kr/dbms/troubleshooting/server-connection/) · [라이선스 오류](/kr/dbms/troubleshooting/express-3038/) · [복원 실패](/kr/dbms/troubleshooting/recovery-backup/#restore-failed)

<a id="이-장의-구성"></a>

## 작업별 운영 가이드

{{< dbms-cards >}}
operations/admin/server-database|인스턴스 시작과 종료|서버 프로세스와 물리 데이터베이스를 구분하고 접속 검증
operations/admin/diagnosis-observability|서버 점검과 진단|로그, 세션, 실행 SQL, 메모리, 디스크 상태 비교
operations/admin/multi-database|논리 DB 분리|같은 인스턴스의 공장별 데이터와 권한 분리
operations/admin/configuration|서버 설정 변경|실제 설정값, 적용 범위와 재시작 여부 확인
operations/admin/alter-system|실행 중 작업 제어|문장 취소, 체크포인트, 캐시 초기화와 영향 점검
operations/admin/checklist-schema-alter|스키마 변경|DDL 전후의 데이터, 인덱스, 보존 정책과 잠금 확인
operations/admin/policy-data-retention|이력 보존과 자동 삭제|보존 기간과 실제 삭제 시점, 재시작 후 일정 판정
backup|백업·마운트·복원|DISK, S3, 무결성 검증과 자동 정책
operations/admin/cluster|Cluster 운영|노드별 역할, 가용성 확인, 복제와 장애 전환
operations/license|라이선스 관리|적용된 제품과 Express 저장소 기준 확인
{{< /dbms-cards >}}

## 당장 서비스가 멈췄다면

서버 호스트, `MACHBASE_HOME`, 포트와 장애 발생 시각을 기록합니다. 같은 호스트에서 여러
인스턴스를 운영하면 환경 변수와 관리 명령이 가리키는 홈이 같은지 대조하세요.
[서버 기동·연결 실패](/kr/dbms/troubleshooting/server-connection/)나
[기록 수집 순서](/kr/dbms/troubleshooting/troubleshooting/)에서 시작하면 됩니다.

{{< callout type="warning" >}}
서버 기동 실패를 고치기 위해 DB를 초기화하거나 내부 데이터 파일을 지우지 마세요.
복원 작업이 실패했다면 해당 홈의 자동 기동도 중지하고 [복원 대상과 로그](/kr/dbms/troubleshooting/recovery-backup/#restore-failed)를 확인합니다.
{{< /callout >}}

## 데이터를 정리하기 전 확인할 용량

| 알고 싶은 것 | 확인 방법 |
|---|---|
| 파일 시스템에 여유가 있는가 | [실제 DBS 경로와 파일 시스템](/kr/dbms/operations/admin/diagnosis-observability/#capacity-disk) |
| Express에서 조회를 계속할 수 있는가 | [라이선스의 마지막 점검 결과](/kr/dbms/troubleshooting/express-3038/) |
| 어떤 기록을 지워도 되는가 | [백업 검증](/kr/dbms/operations/admin/backup-restore-mount/#복구-검증표)과 [보존 기간](/kr/dbms/operations/admin/policy-data-retention/) |

<a id="dfe--copy"></a>

### 파일 작업의 임시 공간

{{< dbms_since "v9.0.0" >}}

`READ_REMOTE_MAX_SPOOL_BYTES`는 한 문장이 동시에 사용하는 임시 저장량을 제한합니다.
기본값은 1,000,000,000,000바이트입니다. `DBS_PATH` 아래에서 사용하는 원격 READ 입력,
NPY·NPZ·HDF5 작업 파일과 HTTPS 출력을 합산합니다. 백업이나 내보내기 대상 파일 시스템의
여유 공간도 별도로 확인합니다.

[파일 반출 권한과 운영](/kr/dbms/files/export/operations/) · [COPY TO FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-to)
