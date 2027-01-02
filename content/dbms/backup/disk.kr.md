---
type: dbms
title: "DISK 경로와 권한"
weight: 30
toc: true
description: "전용 폴더, 경로 제약과 계정 권한"
nextstep: backup/s3
---

{{< dbms_since "v9.0.0" >}} Standard Edition

서버가 절대 경로 또는 **서버 DB 디렉터리 기준** 상대 경로를 해석합니다. 마지막 요소가 시점 이름입니다. `/backup/sales/full`에서 부모는 `/backup/sales`입니다. 서버 실행 계정에 부모 목록 조회와 읽기·쓰기 권한을 준비합니다.

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/disk01';
```

- 루트 바로 아래, 상위 이동, 심볼릭 링크, DB 데이터와 겹치는 위치를 피합니다. `STAGE_HOME=/data/stage`라면 `/data/full`은 부모가 관리 경로를 포함해 거부됩니다. `/data/backups/full`을 사용하세요.
- 시점 이름에는 `/ \ : % ? # @`, 제어 문자, 끝 공백과 끝 마침표를 쓰지 않습니다. `.machbase`와 `.machbase-shared`는 내부용입니다.

## SQL 권한 {#grants}

| 작업 | 권한 |
|---|---|
| INSTANCE | MACHBASEDB · BACKUP |
| DATABASE | 대상 DB의 BACKUP |
| TABLE | BACKUP + SELECT, 사용자 DB는 CONNECT도 필요 |
| MOUNT | MACHBASEDB · MOUNT |
| SHOW · VERIFY · RESTORE · DROP BACKUP · RECLAIM · POLICY | SYS |

```sql
GRANT BACKUP ON DATABASE SALES TO BACKUP_USER;
GRANT MOUNT ON MACHBASEDB TO BACKUP_USER;
```

기존 계정에 필요한 권한만 부여하세요. MACHBASEDB의 BACKUP은 인스턴스 전체를 백업할 수 있습니다. [S3 권한](/kr/dbms/backup/s3/)도 별도로 확인합니다.
