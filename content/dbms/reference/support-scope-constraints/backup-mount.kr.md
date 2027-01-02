---
type: dbms
title: "백업·복원·마운트 지원표"
weight: 80
toc: true
description: "복구할 단위가 인스턴스 전체인지, 한 논리 데이터베이스인지, 표본을 읽는 것인지에 따라 먼저 백업 이미지를 선택하세요."
aliases:
  - /dbms-9.0/reference/support-scope-constraints/backup-mount/
---

{{< dbms_since >}}

지난달 이력 한 건만 확인할 때는 운영 DB를 유지한 채 지원되는 이미지를 읽기 전용으로
마운트합니다. 장애가 난 인스턴스로 서비스를 재개해야 한다면 복원 대상과 백업 체인을
따로 준비하고 복원 결과를 대조합니다.

1. 아래 에디션 표에서 **백업을 만들 서버와 읽을 서버**를 각각 확인합니다.
2. [이미지 종류](#image-type)에서 DB 전체인지, 특정 테이블인지, 어느 시점까지 포함하는지 확인합니다.
3. [물리 형식](/kr/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)이 맞지 않으면
   직접 마운트하거나 복원하지 말고 원래 지원 버전에서 [논리 반출](/kr/dbms/operations/install/upgrade/#storage-format-migration)을 검토하세요.

{{< dbms-path "복구 경로 선택" "원본 보존" "이미지 종류 확인" "에디션 대조" "격리 환경 검증" >}}

## Edition별 지원 여부

| 기능 | Standard | Cluster | 비고 |
|------|:--------:|:-------:|------|
| 논리 다중 데이터베이스 | O | X | 8.7.0부터 Standard Edition에서 사용 |
| BACKUP DATABASE | O | O | 전체 데이터베이스 백업 |
| [DISK + S3](/kr/dbms/backup/) · MOUNT TABLE · BACKUP POLICY | O | X | 9.0 Standard 통합 백업 |
| BACKUP TABLE | O | O | 특정 테이블만 백업 |
| MOUNT DATABASE / TABLE | O | X | [Standard](/kr/dbms/backup/mount/) |
| UMOUNT DATABASE | O | X | Cluster Edition 미지원 |
| `RESTORE DATABASE` | O | X | 8.7.0부터 Standard Edition의 지원되는 논리 백업에 사용 |
| `machadmin -r` 복구 | O | X | 빈 물리 DB 경로에 인스턴스 복원 |

### 이미지별 사용 경로 {#image-type}

{{< dbms_since "v9.0.0" >}} Standard Edition

논리 DB 복원은 현재 인스턴스의 STAGE와 권한을 유지합니다. 전체 복원은 개인·Internal 공간을 비우고 External을 비활성화합니다. 파일은 별도로 보관하세요. 마운트에서는 파일 접근이 차단됩니다. [복원 후 점검](/kr/dbms/stage/restore/#verify)

다음 표는 Standard의 사용 경로입니다. Cluster에서 백업이 가능해도
같은 이미지에 아래의 Standard 전용 마운트와 복원 명령을 적용할 수 있다는 뜻은 아닙니다.

| 범위 | 마운트 | 복원 |
|---|---|---|
| INSTANCE | — | machadmin -r |
| DATABASE | MOUNT DATABASE / TABLE | RESTORE DATABASE |
| TABLE | MOUNT DATABASE / TABLE | — |

[백업 범위 선택](/kr/dbms/backup/scope/) · 기본 DB에서 이름 생략은 인스턴스 전체입니다. 마운트나 온라인 복원이 목적이면 DB 이름을 명시합니다.

[증분 백업](/kr/dbms/backup/incremental/)은 같은 부모의 공유 객체를 참조합니다. 복원 시 최종 시점만 지정합니다. 복사는 [COPY_PATH](/kr/dbms/backup/transfer/) 전체를 대상으로 하고 삭제는 [DROP BACKUP](/kr/dbms/backup/cleanup/)을 사용합니다.

[기간 백업](/kr/dbms/backup/range/)은 시작과 끝을 포함합니다. 모든 테이블 유형에서 기간 시점은 증분 기준으로 사용할 수 없습니다.

일반 사용자가 마운트한 데이터를 읽으려면 마운트된 DB의 `USAGE`와 대상 테이블의 `SELECT`가 필요합니다.
`USE`로 이동하거나 쓰기를 실행할 수 없습니다. 연결한 별칭을 포함해 `별칭.소유자.테이블`로 읽습니다.

**조회만 필요한 경우 원본 DB를 삭제하지 마세요.** 복원 대상에 이미 물리 DB가 있거나
백업 체인이 불완전하면 다음 작업으로 넘어가지 않습니다. [복원 실패 점검표](/kr/dbms/troubleshooting/recovery-backup/#restore-failed)에서
필요한 자료를 확인하세요.

## 테이블 타입별 백업 지원

첫 번째 표에서 해당 에디션이 지원하는 작업인지 확인한 뒤 읽으세요.
아래의 ‘MOUNT 후 조회’는 마운트할 수 있는 Standard 이미지의 경우입니다.

| 테이블 유형 | BACKUP 지원 | MOUNT 후 조회 | 비고 |
|------------|:-----------:|:------------:|------|
| TAG 테이블 | O | O | |
| LOG 테이블 | O | O | |
| LOOKUP 테이블 | O | O | |
| TRANSACTION 테이블 | O | O | |
| VOLATILE 테이블 | X | X | 메모리의 데이터 행은 백업·마운트 대상에서 제외 |

VOLATILE은 서버를 다시 시작하면 테이블 정의가 남아도 행이 사라집니다.
[원본에서 상태를 재구성하는 방법](/kr/dbms/tables/volatile/operations-lifecycle/)을 준비하세요.

시간 범위가 있는 백업과 최종 증분을 비교할 때는 **기대하는 값도 다릅니다**.
[복원 확인 실습](/kr/dbms/cookbook/check-restore/)에서 1월 기간 이미지는 2행과 합계 21,
나중의 전체 백업과 증분은 4행과 합계 46입니다. 결과가 다르면 먼저 복원한 이미지 종류와
끝 시점을 대조하고 원본을 유지하세요.


<a id="정본"></a>

## 목적별 상세 절차

- [BACKUP · RESTORE · MOUNT 문법과 실행 전제](/kr/dbms/sql/syntax/backup-restore-mount-syntax/)
- [TAG 기간 백업에서 전체·증분 복구까지](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)
- [TRANSACTION의 데이터와 고유 키 복구 검증](/kr/dbms/tables/transaction/backup-restore-mount/)

## Retention 일정 보존

{{< dbms_since "v9.0.0" >}}

물리 백업 및 복원에는 START AT 작업의 최초 기준과 다음 예정 시각이 포함됩니다.
복원 후 다음 예정이 지났으면 한 번 실행하고 원래 주기의 다음 미래 슬롯으로 돌아갑니다.
MOUNT는 Retention worker를 실행하지 않습니다. Retention 작업이 포함된 이미지에 대한
기존 논리 RESTORE 제한은 그대로이며, MOUNT에서 메타를 자동 업그레이드하지 않습니다.

[일정 복원과 점검 절차](/kr/dbms/operations/admin/backup-restore-mount/#retention-backup-schedule)를 참고하십시오.
