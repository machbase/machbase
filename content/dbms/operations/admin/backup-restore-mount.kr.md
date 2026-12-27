---
type: dbms
title: 백업·복원·마운트 운영 절차
weight: 80
toc: true
description: 같은 백업이라도 읽기 전용 마운트와 서비스 복원의 전제 조건이 다릅니다. 복구할 시점과 데이터 범위를 먼저 정하세요.
aliases:
  - /neo/sql/backup-mount/
  - /dbms/operations-configuration-recovery/backup-restore-mount/
  - /dbms-9.0/operations-configuration-recovery/backup-restore-mount/
---

{{< dbms_since >}}

**지난달 수치 확인**은 [마운트](#database-mount)로, **인스턴스 복구**는
[오프라인 복원](#offline-restore)으로 시작합니다. 백업 시점의 행 수와 주요 표본을 기록해 두면
복구 결과를 현재 운영 데이터와 혼동하지 않고 대조할 수 있습니다.

{{< dbms-figure "backup" >}}

[SQL 문법](/kr/dbms/sql/syntax/backup-restore-mount-syntax/) ·
[에디션별 지원표](/kr/dbms/reference/support-scope-constraints/backup-mount/) ·
[복원 실패 진단](/kr/dbms/troubleshooting/recovery-backup/)

<a id="backup"></a>

## 백업 선택

| 목적 | 방식 |
|------|------|
| 인스턴스의 전체 복구 기준점 | 데이터베이스 전체 백업 |
| 특정 테이블 이동과 보존 | 테이블 백업 |
| 이전 백업 이후 변경분 | 증분 백업 |
| 특정 시간 범위 보관 파일 | 기간 백업 |
| 운영 중 백업 조회 | 읽기 전용 마운트 |
| 한 논리 데이터베이스 복구 | 8.7.0 이상 Standard의 `RESTORE DATABASE` |
| 인스턴스 전체 복구 | Standard의 `machadmin -r`로 오프라인 복원 |

백업 종류를 선택하기 전에 에디션, 테이블 타입, 증분 체인, 마운트와 복원 지원
범위를 현재 릴리스에서 확인합니다.

<a id="backup-full"></a>

## 전체 백업

전체 백업은 독립 복구 기준점입니다. `backup.manifest`가 포함된 이미지는 해당 파일과 데이터 파일을
함께 보관하세요. 백업 데이터에도 원본과 같은 접근 통제, 암호화와 보존 기준을 적용합니다.

- 백업 경로는 서버 프로세스가 접근합니다.
- 대상 파일 시스템의 여유 공간과 할당량을 확인합니다.
- 실행 시작, 종료, 오류와 결과 크기를 기록합니다.
- 백업과 원본 데이터를 같은 장애 영역에만 두지 않습니다.
- 정기적으로 격리 서버에 복원해 주요 테이블을 검증합니다.

<a id="backup-table"></a>

<a id="table-백업"></a>

## 테이블 백업

테이블 한 개의 이력을 찾아야 한다면 지원되는 타입과 인덱스·메타데이터의 포함 범위를 확인한 뒤
테이블 백업을 마운트합니다. `BACKUP TABLE` 이미지는 `machadmin -r`로 인스턴스를 복구하는 데
사용할 수 없습니다. 관측값과 중복 키가 없는지 대조하고, 필요한 행만 별도의 테이블에 옮겨 검증합니다.

<a id="backup-incremental-after"></a>

<a id="incremental-backup과-after"></a>

## 증분 백업과 AFTER

이전 백업과 그 뒤에 만든 증분 백업을 한 체인으로 관리합니다. 변경량만으로 다음 백업 크기를
예측하면 공간이 부족할 수 있습니다. [TRANSACTION](/kr/dbms/tables/transaction/backup-restore-mount/)은
증분에도 백업 시점의 전체 스냅샷이 포함됩니다.

{{< dbms-path "예시 증분 체인" "월요일 전체" "화요일 증분" "수요일 증분" "수요일 경로로 복원" >}}

수요일까지 복구하려면 세 백업을 모두 보존합니다. 화요일 이미지가 없으면 수요일 이미지만으로
복원할 수 있다고 가정하지 마세요. 완전한 체인 중에서 실제로 복원 검증을 마친 시점을 선택합니다.

- 각 백업의 기준 백업과 생성 순서를 기록합니다.
- 중간 파일 하나가 없을 때 복구 가능한지 점검합니다.
- 마지막 증분만 따로 보관하지 않습니다.
- 체인이 길어지면 새 전체 백업 기준점을 만듭니다.
- 오프라인 복원은 최종 증분 백업 경로를 `machadmin -r`에 한 번 지정합니다.
  전체 백업부터 각각 반복 적용하지 않습니다. 필요한 체인을 모두 보존한 상태에서 최종
  시점의 데이터가 복원되는지 확인합니다.

<a id="backup-period"></a>

## 기간 백업

기간 백업은 `BACKUP DATABASE FROM ... TO ...` 또는 `BACKUP TABLE ... FROM ... TO ...`로 지정합니다.
TAG는 `BASETIME`, LOG는 `_ARRIVAL_TIME` 기준입니다. 예를 들어 어제 발생한 경보를 오늘 LOG에 넣었다면
경보 본문의 날짜와 서버 수신일이 다를 수 있습니다. 조회에 쓴 열과 백업 기준 열을 먼저 맞추세요.

{{< dbms_since "v9.0.0" >}}

Standard에서 다음 조건을 확인합니다.

- 시작 시각이 1970년 1월 1일 00시 00분 00초 UTC이면 정확히 그 시각의 행은 제외됩니다.
  그 밖의 경계도 조회 결과의 최소·최대 시각과 건수로 확인합니다.
- 시간 범위 백업, 또는 그 이미지로 시작한 증분 뒤에 TAG를 포함한 증분을 만들면
  `ERR-01654`가 발생합니다. 기간 조건 없이 전체 백업을 새로 만든 뒤 이를 `AFTER`에 지정합니다.
- LOG 테이블만 백업하는 경우는 시간 범위 이미지 뒤에도 증분을 이을 수 있습니다.
- 과거 TAG 데이터를 변경하면 해당 파일이 이후 증분에 포함될 수 있습니다. 대량으로 과거 이력을
  수정했다면 새 전체 백업 기준점을 검토합니다.

### 실습 · 1월만 조회하고 전체 이력 복원하기 {#backup-practice}

이 실습은 **다른 데이터가 없는 전용 Standard 인스턴스**에서 SYS로 진행합니다.
예제의 `sensor_tag`, `ZZ_J`와 `ops_jan`이 없는지, 서버 계정이 `/backup`에 쓸 수 있는지 확인합니다.
`/backup` 아래 출력 이름들은 아직 존재하지 않아야 합니다. 날짜 문자열은 같은 형식과 시간대로 해석하도록 맞춥니다.

**1. 1월 두 건과 2월 한 건 준비**

```sql
CREATE TAG TABLE sensor_tag (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-01-01 00:00:00'), 10);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-01-01 00:00:01'), 11);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-02-01 00:00:00'), 12);
EXEC TABLE_FLUSH(sensor_tag);
```

**2. 테이블 기간 백업과 읽기 전용 조회**

```sql
BACKUP TABLE sensor_tag
    FROM TO_DATE('2024-01-01 00:00:00')
    TO TO_DATE('2024-01-31 23:59:59')
    INTO DISK = '/backup/ops-tag-range';
```

백업이 성공하고 `ops_jan`이 사용 중인 별칭이 아닌지 확인한 뒤 마운트합니다.
마운트가 실패하면 기존에 연결된 다른 이미지를 조회하거나 해제하지 마세요.

```sql
MOUNT DATABASE '/backup/ops-tag-range' TO ops_jan;
SELECT NAME, PATH, MOUNTDB FROM V$STORAGE_MOUNT_DATABASES;
```

`MOUNTDB`가 `OPS_JAN`인 행의 `PATH`가 방금 생성한 이미지와 일치할 때만 조회합니다.
`ERR-02839`가 나면 원본으로 쿼리 대상을 바꾸지 말고 마운트 결과와 별칭부터 확인하세요.

```sql
SELECT COUNT(*), SUM(value) FROM ops_jan.sys.sensor_tag;
```

`ops_jan.sys.sensor_tag`에서 **2건, 합계 21**을 확인합니다. 원본에서 2월의 12까지 읽으면
3건이므로 SQL에 별칭이 있는지 확인하세요. 실습에는 1월 마지막 초의 소수 초 데이터가 없습니다.

조회 커서를 닫은 뒤 이번에 연결한 이미지만 해제합니다.

```sql
UMOUNT DATABASE ops_jan;
```

**3. DB 기간 백업과 증분 제한 확인**

```sql
BACKUP DATABASE
    FROM TO_DATE('2024-01-01 00:00:00')
    TO TO_DATE('2024-01-31 23:59:59')
    INTO DISK = '/backup/ops-db-range';
```

위 이미지를 별도의 빈 복원 홈에서 오프라인 복원하면 `sensor_tag`에는 **2건, 합계 21**이 남습니다.
다음은 예상 오류를 확인하는 문장입니다. 자동화된 정상 경로와 분리해 한 번만 실행합니다.

```sql
BACKUP DATABASE AFTER '/backup/ops-db-range'
    INTO DISK = '/backup/ops-reject';
```

`ERR-01654`가 정상적인 진단입니다. 원본 인스턴스에서 아래처럼 새 전체 백업을 기준으로 삼습니다.

**4. SQL NULL과 JSON 값을 준비한 뒤 전체 백업과 증분 생성**

```sql
CREATE TRANSACTION TABLE ZZ_J (ID LONG PRIMARY KEY, J JSON);
INSERT INTO ZZ_J VALUES (1, NULL);
INSERT INTO ZZ_J VALUES (2, 'null');
INSERT INTO ZZ_J VALUES (3, '{"k":1}');

BACKUP DATABASE INTO DISK = '/backup/ops-full';
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-02-02 00:00:00'), 13);
EXEC TABLE_FLUSH(sensor_tag);
BACKUP DATABASE AFTER '/backup/ops-full' INTO DISK = '/backup/ops-inc';
```

**5. 다른 빈 홈에서 증분 백업을 복원하고 대조**

`/backup/ops-full`과 `/backup/ops-inc`를 함께 보관합니다. [오프라인 복원 전제](#offline-restore)를
확인한 뒤 `machadmin -r`에 최종 증분 `/backup/ops-inc`만 지정합니다. 이전에 기간 이미지를
복원해 둔 홈은 이미 DB가 있으므로 별도 홈을 사용합니다. **성공한 경우에만** 복원 서버를 기동하고
복원 대상의 포트에 접속해 아래 결과를 원본과 대조합니다.

```sql
SELECT COUNT(*), SUM(value) FROM sensor_tag;
SELECT COUNT(*) FROM ZZ_J WHERE ID = 1 AND J IS NULL;
SELECT COUNT(*), COUNT(J) FROM ZZ_J;
```

| 확인 항목 | 기대 결과 | 해석 |
|---|---|---|
| `sensor_tag` | 4건, 합계 46 | 전체 백업의 10·11·12와 다음 증분의 13까지 모두 복원 |
| `ZZ_J`의 ID 1 | 1건 | 해당 행의 `J`가 SQL NULL |
| `COUNT(*)`와 `COUNT(J)` | 3, 2 | JSON 값 `null`과 객체는 집계에 포함 |

기대값과 다르면 서비스 연결을 전환하지 말고 대상 포트, 복원 이미지와 로그를 대조합니다.
실습이 끝나면 마운트와 세션을 닫고 전용 환경의 보관 절차에 따라 시험 데이터를 정리합니다.
운영 경로의 파일이나 증분 부모를 개별 삭제하지 않습니다.

## SQL BACKUP

BACKUP 실행 계정에는 필요한 데이터베이스 및 테이블 권한과 서버 경로 접근이 필요합니다. 운영
자동화에서는 비밀번호를 명령행에 고정하지 않고, 종료 코드와 작업 상태를 함께
확인합니다.

실행 전후 점검:

1. 대상 데이터베이스, 테이블과 백업 종류 확인
2. 백업 대상 경로가 아직 존재하지 않는 고유한 경로인지 확인
3. 여유 공간과 예상 증가량 확인
4. 백업 작업 완료와 오류 확인
5. 결과 목록, 크기, 체크섬 또는 스토리지 검증
6. 마운트와 복원 표본 검증

<a id="offline-restore-machadmin-r"></a>

<a id="offline-restore"></a>

## 오프라인 복원

실습과 백업 검증에는 **운영 DB와 겹치지 않는 빈 복원 홈**을 사용하세요.
설치 경로를 바꾸더라도 `DBS_PATH`가 원본 데이터 경로를 가리킬 수 있으므로 각각의 절대 경로와
포트를 대조합니다. 대상 서버를 중지하고 물리 DB가 없는 상태에서 `machadmin -r`을 실행합니다.
물리 DB를 먼저 생성하지 않습니다.

기존 인스턴스를 교체하는 작업은 현재 데이터를 잃을 수 있습니다. 원본 보존과 되돌림 계획을
확인한 뒤 [기존 인스턴스 교체 절차](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#기존-인스턴스-오프라인-복원-machadmin--r)를
따릅니다. 8.7.0 이상 Standard에서 논리 DB만 복구할 때는
[온라인 RESTORE DATABASE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#restore)를 확인합니다.

- 서비스와 클라이언트의 중지를 계획합니다. 8.5 또는 8.7에서 Collector를 운용 중이면 함께 중지합니다. ({{< dbms_version_status "unsupported" "v9.0.0" >}})
- 현재 데이터의 별도 백업과 롤백 경로를 확보합니다.
- 복원할 정확한 백업과 체인을 검증합니다.
- 동일 릴리스, 에디션, 설정 호환성을 확인합니다.
- 대상 인스턴스와 경로를 재확인합니다. 운영 교체라면 다른 담당자와 교차 확인하는 것을 권장합니다.
- 격리 복구 훈련을 통과한 운영 절차서만 운영에 적용합니다.
- 복원 뒤 스키마, 행 수, 시간 범위, 애플리케이션 쿼리를 검증합니다.

{{< callout type="warning" >}}
종료 코드가 실패이거나 로그에 복원 오류가 남으면 해당 홈을 기동하지 마세요.
설정과 로그를 보존하고 [실패 원인 확인](/kr/dbms/troubleshooting/recovery-backup/#restore-failed)으로 이동합니다.
복원 후에는 서버 기동 확인과 업무 데이터 확인을 각각 수행합니다.
{{< /callout >}}

<a id="database-mount"></a>

## 데이터베이스 마운트

Standard Edition에서 백업을 읽기 전용 별칭으로 연결해 조사와 선별 복구에 사용합니다.
현재 DB에서 `별칭.소유자.테이블`로 접근합니다. 마운트된 DB에는 `USE`로 전환할 수 없습니다.

```text
MOUNT DATABASE '/absolute/backup/path' TO mount_name;
UMOUNT DATABASE mount_name;
```

운영 활성 데이터베이스와 겹치지 않는 마운트 이름을 사용합니다. 마운트 경로와 권한은 서버
프로세스 기준입니다.

<a id="query-database-mount"></a>

<a id="mounted-database-조회"></a>

## 마운트된 데이터베이스 조회

```text
SELECT *
FROM mount_name.SYS.table_name
WHERE _ARRIVAL_TIME >= TO_DATE('2026-01-01', 'YYYY-MM-DD');
```

위 예제는 `_ARRIVAL_TIME`이 있는 LOG 테이블을 가정합니다. TAG라면 `BASETIME`으로 지정한
실제 열 이름을 사용하세요. 먼저 테이블 목록과 스키마를 확인하고 시간 범위, 행 수, 표본값을 검증합니다. 필요한 데이터는
현재 스키마와 중복 정책을 확인한 뒤 선별 이동합니다.

<a id="mounted-db-read-only-refcount-active-same-name"></a>

<a id="read-only와-사용-중-mount"></a>

## 읽기 전용과 사용 중인 마운트

마운트된 데이터베이스에는 DDL과 DML을 실행하지 않습니다. 열린 커서나 문장이 있으면
마운트 해제가 거부될 수 있으므로 모든 참조를 닫고 재시도합니다. 활성 데이터베이스나 다른 마운트와
이름이 충돌하지 않는지 먼저 확인합니다.

<a id="unsupported-support-scope-mount-table-umount"></a>

## 지원하지 않는 경로

일부 내부 문법이 성공처럼 보이더라도 공개 운영 API가 아닌 `MOUNT TABLE`, `UMOUNT TABLE`에
의존하지 마십시오. 공개 `MOUNT DATABASE`와 `UMOUNT DATABASE`를 사용하십시오.

<a id="table-types-type-backup-mount"></a>

<a id="table-type과-edition-범위"></a>

## 테이블 타입과 에디션별 범위

LOG, TAG, TRANSACTION, LOOKUP, VOLATILE의 백업과 마운트 동작은 동일하지 않습니다.
VOLATILE은 재시작 후 테이블 정의가 남지만 행은 유지되지 않습니다.
서비스에서 사용하기 전에 [캐시를 다시 채우고 확인](/kr/dbms/tables/volatile/operations-lifecycle/)합니다. 테이블과 에디션별 범위는
[백업과 마운트 지원 범위](/kr/dbms/reference/support-scope-constraints/backup-mount/)를
확인합니다.

## 복구 검증표

**서비스 연결 전환 조건**은 백업 기준과 다음 결과가 일치하는 것입니다. 특히 TAG의
`INDEX_TYPE TAG` 인덱스는 복원한 서버가 기동한 뒤 백그라운드에서 다시 구축합니다.
완료 전에는 조회가 느릴 수 있으므로 먼저 결과의 일치 여부를 확인합니다.

[기존 백업의 JSON NULL·TAG·LOG 오류 처리](/kr/dbms/troubleshooting/recovery-backup/#older-images)

- 데이터베이스, 소유자, 테이블 수
- 주요 테이블 스키마와 인덱스
- 행 수와 최소 및 최대 시간
- NULL, 문자열, 숫자 표본
- 사용자, 권한과 애플리케이션 연결
- ROLLUP, 보존 정책, 작업 상태
- 백업 시점 이후 데이터의 처리
- 롤백 가능 여부와 실제 소요 시간

### LOG 증분 복원 후 인덱스 확인 {#log-increment}

Standard에서 LOG 증분 이미지를 별도 환경에 복원한 뒤, 마지막 증분에 새 행이 없던 테이블도 확인하세요.
기동 로그에서 LSM 인덱스 재구성 여부를 확인하고, 동일한 시간 구간과 키에 대해 전체 스캔과 인덱스 조회의 건수와 대표값을 대조합니다. `EXPLAIN`으로 두 실행 경로가 다른지 먼저 확인하세요.

<a id="retention-backup-schedule"></a>

## 외부 파일을 쓰는 DB 복원 {#restore-stages}

{{< dbms_since "v9.0.0" >}} Standard Edition

1. 백업과 별도로 외부 파일과 서버 프로필을 보존합니다. 복원 서버에서 같은 경로가 다른 저장소를 가리키지 않는지 확인합니다.
2. 다른 논리 DB로 복원하면 STAGE는 기본적으로 비활성입니다. 위치·프로필·계정이 맞을 때만 SYS가 [INCLUDING STAGES](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#restore)를 지정합니다. 마운트한 백업에서는 STAGE 파일에 접근할 수 없습니다.
3. 복원한 DB를 선택해 [ENABLED와 권한](/kr/dbms/files/stage/operations/#restore)을 확인합니다. 실제 사용자로 파일을 한 건 조회해 예상한 원본인지 대조합니다.

## Retention 일정의 백업과 복원

{{< dbms_since "v9.0.0" >}}

물리 백업에는 테이블별 Retention의 최초 기준 START_TIME과 다음 예정 NEXT_RUN_TIME이
포함됩니다. 지원되는 물리 복원 경로로 복원한 뒤에는 다음 규칙을 적용합니다.

- 다음 예정 시각이 미래이면 기다립니다.
- 이미 지났으면 한 번 실행한 뒤 최초 기준의 다음 미래 슬롯으로 복귀합니다.
- 놓친 회차 수만큼 연속 실행하지 않습니다.

DELETE 성공과 일정 저장 사이 장애에서는 같은 회차의 재실행이 가능하므로 정확히 한 번
실행을 가정하지 마십시오. 복원 직후 오래된 데이터의 삭제가 시작될 수 있으므로 보존 대상과
정책을 확인합니다. MOUNT한 DB에서는 Retention worker를 실행하지 않습니다.

Retention 작업이 포함된 이미지의 논리 RESTORE에 대한 기존 제한은 유지합니다.
물리 복원과 논리 RESTORE를 대체 가능한 같은 기능으로 안내하지 않습니다. 메타 버전이 맞지
않는 이미지는 MOUNT에서 자동 업그레이드하지 않습니다. 지원되는 복원과 업그레이드 경로를
사용하며, 새 메타를 구버전 엔진으로 열지 않습니다.
[전체 일정 규칙](/kr/dbms/operations/admin/policy-data-retention/#retention-restart)을 참고하십시오.
