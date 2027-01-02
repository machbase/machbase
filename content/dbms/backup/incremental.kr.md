---
type: dbms
title: "증분 백업 · AFTER"
weight: 70
toc: true
description: "같은 부모 경로에서 변경분을 저장하고 비교합니다."
nextstep: backup/range
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[첫 실습](/kr/dbms/backup/first/)의 SALES에 한 행을 추가합니다. `AFTER`의 기준과 새 시점은 **같은 매체와 같은 실제 부모 바로 아래**의 서로 다른 이름이어야 합니다.

[03-incremental.sql](/assets/dbms/backup/03-incremental.sql)

```sql
USE SALES;
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-03 00:00:00'), 'pump03', 24);
EXEC TABLE_FLUSH(SENSOR);
USE MACHBASEDB;
BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';
VERIFY BACKUP '/backup/sales/inc1';
SHOW BACKUP '/backup/sales/inc1';
MOUNT DATABASE '/backup/sales/inc1' TO SALES_INC;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_INC.SYS.SENSOR;
UMOUNT DATABASE SALES_INC;
```

| 시점 | 행 수 | 합계 |
|---|---:|---:|
| full | 2 | 42 |
| inc1 | 3 | 66 |

## 다음 기준 고르기 {#base}

- 게시가 끝난 전체 또는 증분만 기준으로 사용합니다. 원본 인스턴스, 범위, 대상 ID, 변경 추적 세대가 같아야 합니다. 같은 이름으로 다시 만든 DB·테이블이나 추적 중단 후에는 새 전체 백업이 필요합니다.
- 한 시점에서 분기할 수 있습니다. 첫 증분부터 부모 아래 `.machbase/`에 관리 정보를 기록합니다. 시점이 필요한 객체를 직접 참조하므로 [이전 시점 삭제](/kr/dbms/backup/cleanup/)와 [복사 범위](/kr/dbms/backup/transfer/)를 구분하세요.
- S3는 기준 객체를 확인합니다. 서버 재기동, 위치 이동, ETag 변경 등으로 이전 결과를 재사용하지 못하면 소량만 올려도 전체 기준 이미지를 읽는 비용이 들 수 있습니다.
