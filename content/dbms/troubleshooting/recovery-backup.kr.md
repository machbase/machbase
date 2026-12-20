---
type: dbms
title: 백업·복원·마운트 실패
weight: 50
toc: true
description: 복원 실패 뒤 빈 데이터베이스가 열리거나 일부 테이블이 보이지 않을 때, 복구 대상과 백업 시점을 먼저 확인합니다.
aliases:
  - /dbms-9.0/troubleshooting/recovery-backup/
---

{{< dbms_since >}}

{{< callout type="warning" >}}
복원 명령이 실패한 홈에서는 서버 기동, 서비스 자동 재시작, 새 DB 초기화를 멈춥니다.
새 DB가 기동되더라도 백업의 기존 데이터가 복원됐다는 의미가 아닙니다.
원본 데이터와 백업 체인, 실패 로그를 그대로 보존하세요.
{{< /callout >}}

| 증상 | 첫 확인 |
|---|---|
| 백업 디렉터리를 만들지 못함 | [경로·권한·저장 공간](#failure-backup-restore) |
| 증분 시 `ERR-01654` | [TAG가 있는 시간 범위 백업](#tag-range) |
| 복원 실패 또는 기동 후 필수 테이블 누락 | [홈·포트와 복원 종료 결과](#restore-failed) |
| `Error in json load.` 또는 이전 백업에서 값 누락 | [이전 형식 백업](#older-images) |
| 마운트나 해제 실패 | [별칭·이미지·열린 참조](#failure-mount) |

<a id="failure-backup-restore"></a>

## 백업과 복원이 실패할 때

백업 실패 시 서버 프로세스 OS 계정의 경로 권한, 사용 가능 공간, 동일 경로의 기존 백업,
서버 로그를 확인합니다.

```sql
SELECT * FROM V$STORAGE_USAGE;
```

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

백업은 DB 서버가 접근하는 디렉터리에 생성됩니다. `V$STORAGE_USAGE`는 DB가 위치한 저장소 기준이므로
백업 디렉터리가 다른 장치라면 해당 파일 시스템의 여유 공간을 따로 확인합니다.

## 증분 백업의 부모가 거부될 때 {#tag-range}

{{< dbms_since "v9.0.0" >}}

TAG가 포함된 시간 범위 백업 또는 이 이미지에서 이어진 증분을 `AFTER`의 부모로 사용하면
[`ERR-01654`](/kr/dbms/reference/error-codes/)가 발생합니다. 같은 명령을 반복하지 말고 기간 조건이 없는 전체 백업을 새로 만든 뒤
그 경로를 사용합니다. LOG 테이블만 백업할 때는 시간 범위 이미지 뒤에도 증분을 연결할 수 있습니다.
[시간 범위와 증분 백업 실습](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)에서
거부되는 입력과 허용되는 입력의 차이를 비교할 수 있습니다.

## 복원 실패 또는 기동 뒤 테이블 누락 {#restore-failed}

다음은 Standard Edition에서 물리 인스턴스를 복구하는 순서입니다.
논리 DB를 복원하는 경우에는 [RESTORE DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#restore)의
제약과 권한을 확인합니다.

1. 실패한 `machadmin -r`의 종료 코드, 원문 오류, `machadmin.trc`와 사용한 백업 경로를 기록합니다.
2. `MACHBASE_HOME`과 `DBS_PATH`, 실제 바이너리, 서비스 설정과 접속 포트를 대조합니다.
   원본이나 다른 인스턴스의 경로를 가리킨다면 복원을 진행하지 않습니다.
3. 부모 백업과 `backup.manifest`, 버전·에디션 및 무결성을 확인합니다.
   마지막 증분만 복사했다면 필요한 부모를 모두 확보합니다.
4. 별도 설치의 **서버가 중지되고 물리 DB가 없는 홈**에서 복원합니다. 테이블 백업은 마운트로 조회합니다.
5. 복원 성공을 확인한 경우에만 기동합니다. 예상 테이블과 행 수, 시간 범위, NULL 및 업무 키를
   [복구 검증표](/kr/dbms/operations/admin/backup-restore-mount/#복구-검증표)와 대조합니다.

기동에 성공했지만 데이터가 보이지 않으면 연결 주소, 현재 논리 DB, 테이블 소유자와 권한을
다시 확인합니다. 원본에 기록이 남아 있다면 검증이 끝날 때까지 기존 보관 정책을 유지하세요.

`machadmin -d`는 현재 인스턴스의 물리 DB를 파기합니다. 원인 확인이나 복원 시험에 사용하지
않습니다. 운영 인스턴스를 직접 교체할 때는 백업 검증, 되돌림 계획과 명시적 승인을 먼저
확인하고 [단계별 교체 절차](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#기존-인스턴스-오프라인-복원-machadmin--r)를 따릅니다.

## 이전 백업으로 복구할 때 {#older-images}

{{< dbms_since "v9.0.0" >}}

### TRANSACTION의 JSON 열에서 복원 실패

JDBC로 SQL NULL을 바인딩한 이전 백업에서는 원본의 `IS NULL`이 참이어도 복원 중
`Error in json load.`가 발생할 수 있습니다. Standard 전체 백업을 9.0의 수정된
`machadmin -r`로 빈 홈에 복원합니다.

서버를 업그레이드해도 기존 행의 저장 표현이 자동으로 바뀌지 않습니다. **업그레이드 후에 새로 만든
백업**에도 이전 형식의 행이 남을 수 있으므로 백업을 만든 날짜만으로 판단하지 마세요.

| 복구 방법 | 이전 형식의 JSON NULL 처리 |
|---|---|
| 별도의 빈 홈에서 `machadmin -r`로 DB 전체 복원 | 아래 조건에 해당하는 값을 SQL NULL로 교정 |
| `MOUNT DATABASE` 또는 SQL `RESTORE DATABASE ... FROM DISK` | 교정하지 않음. JSON 읽기 오류가 발생할 수 있음 |
| 테이블 단위 백업 | 이 방식의 자동 교정을 사용할 수 없음. 검증한 전체 DB 백업 확보 |

- 무결성 검사를 통과한 백업에서 NULL 허용 JSON 열의 길이가 0이고 NULL 표시가 빠진 경우에만
  SQL NULL로 해석합니다. 원본 백업은 바뀌지 않습니다.
- `machadmin.trc`의 `Restore legacy JSON NULL`에서 테이블 ID와 교정 건수를 확인합니다.
  JSON 값 `null`은 그대로 남습니다. 마운트에는 자동 교정이 적용되지 않습니다.
- NOT NULL 열의 0바이트 값, 길이가 0보다 크고 파싱할 수 없는 JSON, 무결성 검사 실패는
  자동 교정 대상이 아닙니다. 오류를 보존하고 검증한 다른 이미지를 확보합니다.

[SQL NULL과 JSON null 비교](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)처럼
테이블 행 수와 해당 열의 비NULL 건수를 각각 대조합니다. 교정과 검증을 끝낸 뒤 새 전체 백업을 만듭니다.

### TAG와 LOG 백업에서 일부 값 누락

다음은 해당 문제가 수정되기 전에 생성한 이미지에서 확인할 사항입니다. 모든 백업에
발생하는 현상은 아닙니다. 원본이 남아 있다면 보존한 사본과 별도로 새 백업을 만들어 비교하세요.

| 이전 이미지의 생성 조건이나 증상 | 조치와 확인 |
|---|---|
| TAG 기간 백업 뒤의 증분 | 기동 실패 또는 누락 위험이 있어 기간 조건 없는 전체 백업부터 새로 생성 |
| TAG 입력 중 생성한 기간 이미지 | 범위 밖 관측이 섞였는지 확인하고 새 백업 생성 |
| TAG 대량 입력 중 만든 전체·증분에서 관측 누락 | 원본이 있으면 새 전체 백업 생성. 없으면 뒤이은 증분까지 연결해 격리 복원 후 누락 확인 |
| TAG 입력 중 만든 이미지로 기동이 끝나지 않음 | 수정된 버전으로 호환되는 백업을 별도 홈에 복원. 필요한 파일이 빠진 경우 다시 백업 |
| 전체 행 삭제 후 백업한 TAG에서 이전 행이 돌아오거나 새 입력이 보이지 않음 | 새 전체 백업을 생성하고 복원 후 기존·신규 데이터를 각각 확인 |
| 이전 백업 뒤 TAG를 DELETE·UPDATE한 증분 | 삭제·보정한 값 대조. 기존 버전에서 과거 행을 보정했다면 업그레이드 뒤 새 전체 체인 시작 |
| 긴 VARCHAR가 있거나 UPDATE로 길어진 TAG 값의 누락, `ERR-01874` | 원본에서 새 백업 생성. 마운트에서 `ERR-01870`이면 지원되는 DB 이미지를 별도 복원하거나 다시 백업 |
| TAG 메타데이터를 삭제하는 동안 만든 백업 | 테이블 누락과 기동 실패 가능성 확인 후 새 백업 생성 |
| `INDEX_TYPE TAG` 인덱스 조회의 `ERR-01882` | 호환되는 수정 버전으로 복원하고 인덱스 재구축 상태와 결과 확인 |
| 인덱스가 있는 LOG의 기간 백업에서 기동 실패 또는 마운트 후 조회 누락 | 수정 버전으로 별도 복원해 인덱스 조건을 지정한 결과와 원본 비교 또는 다시 백업 |
| 과거 `_ARRIVAL_TIME`을 지정한 LOG 입력이 이전 증분 백업에서 누락 | 원본과 복원본의 건수와 과거 시각 표본을 대조하고 원본이 있으면 새 전체 백업 생성 |

원본이 없거나 호환 여부가 불분명하면 기존 이미지를 가공하지 말고 생성·복원 버전, 실패 단계,
테이블 타입, 최초 오류와 로그를 모아 지원 담당자에게 전달합니다.

<a id="failure-mount"></a>

## 복원 후 STAGE를 열 수 없을 때 {#stage-disabled}

{{< dbms_since "v9.0.0" >}} Standard Edition

`M$SYS_STAGES.ENABLED`가 0이면 새 DB의 외부 파일 접근이 비활성입니다. 프로필 재설치나 `SET READ WRITE`로 활성화할 수 없습니다. [위치와 계정을 대조](/kr/dbms/operations/admin/backup-restore-mount/#restore-stages)한 뒤 새 STAGE를 등록하거나 `INCLUDING STAGES`로 복원합니다. 마운트 상태라면 파일 접근이 허용되지 않습니다.

## 마운트가 실패할 때

[지원표](/kr/dbms/reference/support-scope-constraints/backup-mount/)를 확인하고
마운트 목록과 별칭, 백업 경로, 서버 프로세스의 읽기 권한을 대조합니다.
마운트는 읽기 전용 검증입니다. 마운트에 성공해도 별도 복원 시험이 필요합니다.

```sql
SELECT * FROM V$STORAGE_MOUNT_DATABASES;
```

아래는 `SYS` 소유의 `target_table`이 있는 백업 예입니다. 자신의 경로·소유자·테이블명으로
바꿉니다. `USE backup_check`로 전환하지 않고 `별칭.소유자.테이블`로 조회합니다.

```sql
MOUNT DATABASE '/backup/sc15_snapshot' TO backup_check;
```

마운트가 성공한 경우에만 위 [마운트 목록](/kr/dbms/reference/system-catalog/vstorage-mount/#조회)의
`MOUNTDB`와 `PATH`가 예제의 별칭과 실제 이미지 경로에 맞는지 확인하고 다음 단계를 진행합니다.
`ERR-02839`는 별칭과 연결 상태를 확인해야 하는 오류입니다. 백업에 행이 0개라는 뜻으로 해석하지 마세요.

```sql
SELECT COUNT(*) FROM backup_check.sys.target_table;
```

조회한 건수를 백업 당시의 기록과 비교합니다. 확인을 마치고 커서를 닫은 다음
이번에 연결한 별칭만 해제합니다.

```sql
UMOUNT DATABASE backup_check;
```

해제에 실패하면 해당 마운트를 참조하는 커서와 실행 중인 문장을 정리한 다음 다시 시도합니다.
`V$STORAGE_MOUNT_DATABASES`에서 별칭이 사라졌는지 확인합니다. 마운트나 복원에 실패해도
DB 파일이나 서버 메타데이터를 수동으로 변경하지 않습니다.
