---
type: dbms
title: "시점 조회 · SHOW BACKUP"
weight: 100
toc: true
description: "작업 이력, 저장소 목록과 상세 정보 구분"
nextstep: backup/verify
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS로 접속합니다. 경로를 생략하면 이 서버에서 실행한 이력입니다. 경로를 쓰면 저장소를 직접 읽어 다른 서버에서 복사한 이미지도 찾습니다.

```sql
SHOW BACKUP;
SHOW BACKUP '/backup/sales';
SHOW BACKUP '/backup/sales/inc1';
SHOW BACKUP POLICIES;
```

| 경로 | 결과 |
|---|---|
| sales | 한 단계 아래 게시된 시점 목록. 미완료·삭제된 시점 제외 |
| sales/inc1 | backup.manifest가 있으면 상세 속성. 손상된 경우 오류 |
| POLICIES | 정책과 실행 상태 |

## 상세 결과 읽기 {#detail}

- `BACKUP_SCOPE` (INSTANCE / DATABASE / TABLE), `BACKUP_TYPE` (FULL / INCREMENTAL / RANGE), `DATABASE_NAME`, `OWNER_NAME`, `TABLE_NAME`
- `CREATED_TIME`, `FROM_TIME`, `TO_TIME` · 생성 시각과 기간 경계
- `BACKUP_UUID`, `SOURCE_UUID` · 시점과 원본 ID. `BASE_BACKUP`, `FIRST_BACKUP`은 직전 기준과 최초 전체 시점입니다.
- `LOGICAL_SIZE`, `WRITTEN_SIZE`, `REUSED_SIZE` · 논리·신규 기록·재사용 바이트
- [MANAGEMENT_STATE · COPY_PATH](/kr/dbms/backup/transfer/)

경로가 목록에서 시점으로 바뀌면 반환 열이 달라집니다. 준비문을 다시 준비하세요. 목록에 보인다는 사실만으로는 무결성을 보장할 수 없습니다.
