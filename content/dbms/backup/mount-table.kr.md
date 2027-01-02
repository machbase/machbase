---
type: dbms
title: "테이블 마운트"
weight: 130
toc: true
description: "현재 DB에서 원본과 과거 테이블 비교"
nextstep: backup/online
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[증분 실습](/kr/dbms/backup/incremental/) 후 SALES에서 실행합니다. 이전 시점의 SENSOR는 2행, 현재는 3행입니다. 개별 DB와 TABLE 이미지는 모두 사용할 수 있습니다.

[05-mount-table.sql](/assets/dbms/backup/05-mount-table.sql)

```sql
USE SALES;
MOUNT TABLE SYS.SENSOR AS SENSOR_OLD IN DATABASE '/backup/sales/full';
SELECT COUNT(*) FROM SENSOR_OLD;
SELECT COUNT(*) FROM SYS.SENSOR;
UMOUNT TABLE SENSOR_OLD IN DATABASE '/backup/sales/full';
USE MACHBASEDB;
```

- `SYS.SENSOR`는 백업 안의 테이블입니다. AS를 생략하면 원래 이름을 사용합니다. 같은 DB의 기존 객체와 겹치면 다른 별칭을 선택하세요.
- **마운트한 사용자만** 해당 DB에서 별칭을 읽습니다. 원본 테이블 SELECT가 없어도 읽을 수 있으므로 마운트와 저장소 권한을 함께 관리하세요.
- 필요한 행은 INSERT SELECT로 다른 테이블에 복사합니다. 별칭을 수정·삭제·재백업하거나 영구 뷰로 참조할 수 없습니다. 소유자 삭제나 DB 교체 전에는 같은 DB에서 같은 경로로 해제하세요.
