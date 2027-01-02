---
type: dbms
title: "S3 STAGE로 백업"
weight: 50
toc: true
description: "VAULT를 등록하고 권한을 나누는 방법"
nextstep: backup/full
---

{{< dbms_since "v9.0.0" >}} Standard Edition

온라인 SQL은 **S3 External STAGE**를 사용할 수 있습니다. 개인 공간·Internal·로컬 STAGE, `INTO DISK`와 오프라인 복원에서는 이 표기를 사용할 수 없습니다. STAGE는 저장 위치를 지정합니다. STAGE의 기존 파일은 DB 백업에서 제외됩니다.

`~/.aws/config`의 `[profile vault]`에 리전과 필요시 HTTPS 엔드포인트를 설정합니다. 자격 증명 파일의 `[vault]`에 해당 키를 설정합니다. 사설 CA는 `READ_REMOTE_CA_FILE`로 지정합니다. SYS로 실행하세요.

[09-vault.sql](/assets/dbms/backup/09-vault.sql)

```sql
USE MACHBASEDB;
CREATE STAGE VAULT LOCATION 's3://my-bucket/archives/' PROFILE 'vault' READ WRITE;
BACKUP DATABASE SALES INTO S3 = '@SYS.VAULT/sales/full';
BACKUP DATABASE SALES AFTER '@SYS.VAULT/sales/full' INTO S3 = '@SYS.VAULT/sales/inc1';
SHOW BACKUP '@SYS.VAULT/sales';
VERIFY BACKUP '@SYS.VAULT/sales/inc1';
MOUNT DATABASE '@SYS.VAULT/sales/inc1' TO SALES_BK;
SELECT COUNT(*) FROM SALES_BK.SYS.SENSOR;
UMOUNT DATABASE SALES_BK;
```

두 번째 시점의 실제 URI는 `s3://my-bucket/archives/sales/inc1`입니다. LOCATION은 /로 끝내고 하위 경로에 와일드카드를 쓰지 마세요. 등록과 프로필의 대상 주소를 유지하세요. 같은 이름으로 다시 만들어도 ID가 바뀝니다.

[DB 권한](/kr/dbms/backup/disk/#grants)을 받은 계정에 SYS가 다음 권한을 부여합니다. 증분에는 READ와 WRITE가 모두 필요합니다. 직접 URI의 ENDPOINT 권한과 별개입니다. 정책·삭제·회수도 읽기와 쓰기가 필요합니다.

```sql
GRANT READ, WRITE ON STAGE VAULT TO BACKUP_USER;
```
