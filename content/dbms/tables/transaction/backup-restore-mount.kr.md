---
type: dbms
title: TRANSACTION 백업 마운트와 복원 확인
weight: 120
toc: true
description: 운영 값 99.00과 백업 값 10.25를 비교하고 복원 뒤 제약, 인덱스와 자동 번호를 점검합니다.
nextstep: tables/transaction/constraints-errors-troubleshooting
aliases:
  - /dbms/rdb-table-usage/backup-restore-mount/
  - /dbms-9.0/rdb-table-usage/backup-restore-mount/
---

{{< dbms_since "v8.7.0" >}}

같은 주문을 조회했는데 한쪽은 10.25, 다른 쪽은 99.00입니다. 백업을 만든 뒤 운영 값을 의도적으로
바꾸면 지금 읽은 데이터가 백업 시점의 값인지 구분할 수 있습니다.

| 확인할 일 | 방법 |
|---|---|
| 백업 파일을 보존 | 완료된 `backup.manifest`와 증분 백업의 모든 부모 보관 |
| 운영 중 과거 값을 확인 | [읽기 전용 마운트](#backup-rdb)에서 백업과 운영 값을 각각 조회 |
| 별도 서버에서 복구 가능성을 확인 | DB를 생성하지 않은 대상의 서버를 중지하고 `machadmin -r`로 오프라인 복원 |
| 복원 결과 검증 | [기본 키, 고유 인덱스와 자동 번호](#복원-검증에서는-데이터뿐-아니라-제약도-확인합니다)까지 확인 |

<a id="support-scope-backup-rdb"></a>

<a id="백업-범위와-복원-경로를-구분합니다"></a>

<a id="백업복원-지원-범위"></a>

## 백업과 복원 지원 범위

| 작업 | TRANSACTION 관련 기준 |
|---|---|
| BACKUP DATABASE | 대상 범위의 영속 TRANSACTION 데이터 포함 |
| BACKUP TABLE | 지정한 테이블과 필요한 메타데이터 백업 |
| 증분 백업 | TRANSACTION 저장소는 그 백업 시점의 전체 스냅샷으로 포함 |
| MOUNT DATABASE | 백업을 읽기 전용으로 조회 |
| 오프라인 인스턴스 복원 | 서버를 중단하고 machadmin -r 사용 |
| 온라인 논리 데이터베이스 복원 | 지원되는 논리 백업을 RESTORE DATABASE로 복원 |

증분 백업의 TRANSACTION 데이터를 변경 행만의 델타라고 계산하지 마세요.
내부 파일을 직접 복사하는 대신 지원되는 백업 명령을 사용해야 합니다.
TRANSACTION이 포함된 백업을 Cluster에서 사용하기 위한 우회 경로로 삼을 수도 없습니다.

<a id="backup-rdb"></a>
<a id="design-backup-mount-rdb"></a>

<a id="운영-값과-백업-값을-다르게-만들어-확인합니다"></a>

## 백업과 마운트 검증

이 실습은 검증용 Standard 환경의 SYS 계정을 기준으로 합니다.
백업 및 마운트 권한과 서버 파일 접근 권한이 필요합니다.
경로는 서버 기준 예시이며 실행할 때마다 존재하지 않는 새 경로로 바꾸세요.
상위 디렉터리와 여유 공간을 확인하고, 경로를 재사용하려고 기존 백업을 삭제하지 마세요.

```sql
CREATE TRANSACTION TABLE ch8_backup (
    id     LONG PRIMARY KEY,
    code   VARCHAR(32) NOT NULL,
    amount DECIMAL(18,2)
);
CREATE UNIQUE INDEX ch8_backup_code ON ch8_backup(code);
INSERT INTO ch8_backup VALUES (1, 'A', 10.25);
INSERT INTO ch8_backup VALUES (2, 'B', 20.50);

BACKUP TABLE ch8_backup INTO DISK = '/backup/ch8_table_20260907_a';
```

백업이 완료됐는지 먼저 확인하세요. **백업 성공 후에만** 원본 1번의 금액을 99.00으로 변경합니다.
마운트할 때는 위 백업에서 실제로 사용한 경로를 그대로 지정합니다.

```sql
UPDATE ch8_backup SET amount = 99.00 WHERE id = 1;
MOUNT DATABASE '/backup/ch8_table_20260907_a' TO ch8_bak;
```

마운트가 성공하면 아래 두 조회를 차례로 실행하세요. `ERR-02839`로 `CH8_BAK`을 찾을 수 없다고 나오면
마운트 성공 여부와 별칭을 대조합니다. 접두어를 제거하면 운영 데이터만 읽게 됩니다.

```sql
SELECT id, code, amount FROM ch8_bak.SYS.ch8_backup ORDER BY id;
SELECT id, code, amount FROM ch8_backup ORDER BY id;
```

백업 쪽은 10.25와 20.50, 운영 쪽은 99.00과 20.50입니다.
마운트 조회는 `마운트명.소유자.테이블명`의 세 부분 이름을 사용합니다.
다른 소유 계정으로 실습했다면 SYS 부분도 실제 소유자에 맞춰야 합니다.

실수하기 쉬운 부분은 `SELECT ... FROM ch8_backup`만 실행하는 것입니다.
이것은 마운트 백업 검증이 아니라 현재 연결의 운영 테이블 조회입니다.
백업에 포함하지 않은 다른 테이블이 당연히 있어야 한다고 기대하지도 마세요.

마운트는 읽기 전용이며 UPDATE와 DDL을 수행하는 복구 환경이 아닙니다.
검증을 마치고 열린 커서를 정리한 뒤 마운트를 해제합니다.

```sql
UMOUNT DATABASE ch8_bak;
DROP TABLE ch8_backup;
```

이 정리는 실습 테이블과 마운트만 제거합니다.
백업 디렉터리는 남겨 두었으므로 이후 보관 정책에 따라 별도로 관리하세요.

<a id="복원-검증에서는-데이터뿐-아니라-제약도-확인합니다"></a>

## 복원 검증 항목

격리된 복원 환경에서는 소유자, 행 수, 업무 키, 금액 합계와 대표 JSON 값을 확인하세요.
PRIMARY KEY와 UNIQUE INDEX가 남아 있는지, 필요한 권한과 애플리케이션의
COMMIT과 ROLLBACK 흐름이 정상인지도 점검합니다.
마운트 조회만으로 실제 쓰기 복구 검증까지 완료한 것은 아닙니다.

온라인 RESTORE DATABASE는 논리 백업과 대상 데이터베이스 조건을 따릅니다.
여러 데이터베이스를 포함한 전체 인스턴스 이미지와 혼동하지 마세요.
기존 인스턴스를 지우는 오프라인 복원이나 REPLACE는 이 실습에 포함하지 않습니다.
[복원 문법](/kr/dbms/sql/syntax/backup-restore-mount-syntax/)과
[운영 절차](/kr/dbms/operations/admin/backup-restore-mount/)에서
권한, 중단, 대상 교체 조건을 확인한 뒤 별도로 실행하세요.

여러 테이블의 업무 일관성까지 검증해야 한다면 백업 명령의 성공만으로 판단하지 마세요.
쓰기 중단 및 업무 기준 시점과 교차 테이블 검증 기준을 함께 정하는 것이 좋습니다.
