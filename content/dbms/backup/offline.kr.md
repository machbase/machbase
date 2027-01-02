---
type: dbms
title: "오프라인 인스턴스 복원"
weight: 150
toc: true
description: "별도 홈에서 machadmin으로 서버 복구"
nextstep: backup/transfer
---

{{< dbms_since "v9.0.0" >}} Standard Edition

기본 DB에서 이름을 생략한 인스턴스 이미지에만 사용합니다. 전체·증분·기간 중 필요한 시점을 지정합니다. 먼저 원본에서 다음을 실행하세요. 앞에서 같은 경로를 사용했다면 새 이름으로 바꿉니다.

[06-instance.sql](/assets/dbms/backup/06-instance.sql)

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE AFTER '/backup/server/full' INTO DISK = '/backup/server/inc1';
VERIFY BACKUP '/backup/server/inc1';
```

> **복원용 홈을 원본과 분리합니다.** 대상 서버는 중지하고 물리 DB를 생성하지 않습니다. 외부 경로와 여유 공간, 포트, MACHBASE_HOME을 확인하고 백업 경로의 삭제·회수와 정책 실행을 중지합니다.

```bash
"$MACHBASE_HOME/bin/machadmin" -r /backup/server/inc1 &&
  "$MACHBASE_HOME/bin/machadmin" -u
```

S3에 인스턴스를 백업한 경우 위 DISK 명령 대신 다음 예를 사용하세요. 오프라인에서는 STAGE를 해석할 수 없습니다. `machadmin` 실행 계정에 [실제 URI와 리전, 인증 설정](/kr/dbms/backup/s3/)을 준비합니다.

[VAULT 등록](/kr/dbms/backup/stage/) 후 원본에서 실행합니다. 아래 두 명령의 목적지는 기존 SALES 실습과 별개입니다.

[12-instance-s3.sql](/assets/dbms/backup/12-instance-s3.sql)

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO S3 = '@SYS.VAULT/server/full';
BACKUP DATABASE AFTER '@SYS.VAULT/server/full' INTO S3 = '@SYS.VAULT/server/inc1';
VERIFY BACKUP '@SYS.VAULT/server/inc1';
```

복원용 홈에서 실행합니다.

```bash
"$MACHBASE_HOME/bin/machadmin" -r s3://my-bucket/archives/server/inc1 &&
  "$MACHBASE_HOME/bin/machadmin" -u
```

기동 후 DB별 표본, 사용자와 권한, 쓰기와 재기동을 확인합니다. [STAGE 파일을 재반입](/kr/dbms/stage/restore/#verify)하고 External을 재등록합니다. 복원된 정책은 새 ID로 비활성 상태입니다. 위치를 확인한 뒤 필요한 정책만 켭니다. STAGE ID가 바뀌면 참조 정책을 새로 만듭니다.
