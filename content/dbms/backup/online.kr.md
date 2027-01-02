---
type: dbms
title: "온라인 DB 복원"
weight: 140
toc: true
description: "새 사용자 DB 생성과 소유자 매핑, 교체 조건"
nextstep: backup/offline
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS로 [증분 시점](/kr/dbms/backup/incremental/)을 사용하지 않는 새 사용자 DB 이름으로 복원합니다. MACHBASEDB 단독 백업도 대상은 사용자 DB입니다. TABLE과 인스턴스 이미지는 사용할 수 없습니다.

```sql
USE MACHBASEDB;
RESTORE DATABASE SALES_TEST FROM DISK = '/backup/sales/inc1';
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_TEST.SYS.SENSOR;
```

3행과 합계 66을 확인합니다. 복원한 DB는 백업과 독립적으로 읽고 쓸 수 있습니다. 계정과 권한을 대조하세요.

SYS가 온라인 복원합니다. 사용자 DB의 DB·객체 권한은 복원 대상에 연결됩니다. 기본 DB를 사용자 DB로 복원하면 객체 권한은 보존되지만 MACHBASEDB의 서버 관리 권한은 따라가지 않습니다. 애플리케이션 계정으로 실제 접근을 확인하세요.

## 온라인 복원이 거부되는 경우 {#limits}

다음 조건 중 하나라도 있으면 [인스턴스 복구](/kr/dbms/backup/offline/)를 준비합니다.

- 테이블에 연결된 RETENTION 정책 또는 LOG의 INDEX_TYPE KEYWORD
- 다른 DB를 참조하는 뷰
- AUTO_INCREMENT 또는 LOOKUP의 PROPERTY(SEQUENCE=1). 삭제된 행에 발급했던 번호의 재사용을 막기 위한 제약입니다.

## 소유자 변경과 교체 {#replace}

원본 소유자와 권한 수신자가 존재해야 합니다. 필요한 경우 `REMAP OWNER APP_USER TO TEST_USER`를 경로 뒤에 지정합니다. 여러 절을 반복할 수 있지만 권한이 충돌하는 통합은 거부됩니다. [STAGE 참조 뷰](/kr/dbms/stage/restore/)의 등록 ID와 세대도 일치해야 합니다.

> **REPLACE는 기존 대상의 데이터와 권한을 제거합니다.** 대상의 별도 백업을 검증하고 연결과 작업을 종료한 뒤 다른 DB에서 대상을 READ ONLY로 설정합니다. REPLACE는 마지막에 씁니다.

```sql
-- ALTER DATABASE SALES_TEST READ ONLY;
-- RESTORE DATABASE SALES_TEST FROM DISK = '/backup/sales/inc1' REPLACE;
```
