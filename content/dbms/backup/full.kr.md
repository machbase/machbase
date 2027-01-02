---
type: dbms
title: "전체 백업과 동시 작업"
weight: 60
toc: true
description: "커밋 시점과 작업 충돌 확인"
nextstep: backup/incremental
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`AFTER`와 `FROM … TO`를 모두 생략하면 선택한 범위 전체를 새 경로에 저장합니다. 다음 예제는 SALES 한 개의 전체 백업입니다. 모든 활성 DB를 보관하려면 [인스턴스 백업](/kr/dbms/backup/offline/)을 선택하세요.

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/baseline';
VERIFY BACKUP '/backup/sales/baseline';
```

| 동시 작업 | 동작 |
|---|---|
| 입력·조회·LOOKUP 수정 | 계속할 수 있습니다. |
| COMMIT / ROLLBACK | 스냅샷 시점까지 커밋한 TRANSACTION 행만 포함합니다. 이후 커밋은 다음 백업에서 확인합니다. |
| DDL | 무관한 테이블은 허용합니다. 원본 DROP이나 TAG·KV 삭제가 충돌하면 완료 후 재시도합니다. |

같은 DB나 같은 위치에 작업을 중복 실행하기 전에 [진행 중인 작업](/kr/dbms/backup/monitor/)을 확인하세요. 복구 검산용 행 수와 합계는 쓰기를 멈춘 실습 환경에서 기록합니다.
