---
type: dbms
title: "DB 마운트"
weight: 120
toc: true
description: "별칭으로 과거 데이터 조회"
nextstep: backup/mount-table
---

{{< dbms_since "v9.0.0" >}} Standard Edition

개별 DB와 테이블 이미지에 읽기 전용 별칭을 붙입니다. 인스턴스는 제외합니다. 경로 끝에 `backup.manifest`나 `objects/`를 붙이지 마세요.

```sql
MOUNT DATABASE '/backup/sales/inc1' TO SALES_OLD;
SELECT DEVICE, TEMP_C FROM SALES_OLD.SYS.SENSOR ORDER BY DEVICE;
UMOUNT DATABASE SALES_OLD;
```

일반 계정은 MOUNT 외에 별칭의 USAGE와 테이블 SELECT가 필요합니다. 다음은 마운트 후 해제 전에 SYS로 부여합니다. 해제하면 별칭의 권한도 사라집니다.

```sql
GRANT USAGE ON DATABASE SALES_OLD TO BACKUP_USER;
GRANT SELECT ON TABLE SALES_OLD.SYS.SENSOR TO BACKUP_USER;
```

- `USE`로 전환하지 않고 별칭.소유자.테이블로 읽습니다. 다른 DB를 참조하는 뷰는 조회할 수 없습니다.
- S3는 캐시에 있어도 마운트 실행자의 저장소 READ를 재확인합니다. 회수하면 SYS 조회도 실패할 수 있습니다.
- 두 종류의 마운트 모두 연결 종료 후 유지되지만 서버 재기동 후에는 다시 설정합니다. 해제할 때는 커서를 먼저 닫습니다.
