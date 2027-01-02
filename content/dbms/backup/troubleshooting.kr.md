---
type: dbms
title: "장애 복구와 재시도"
weight: 200
toc: true
description: "실패한 단계별로 원본을 보존하며 복구"
nextstep: backup/migration
---

{{< dbms_since "v9.0.0" >}} Standard Edition

실패한 시점의 경로와 로그를 보존합니다. 상태가 불분명하면 기존 경로를 비우지 말고 새 경로를 사용하세요.

```sql
SHOW BACKUP '/backup/sales';
SELECT URI, STATE, LAST_ERROR FROM V$BACKUP_HISTORY
WHERE URI LIKE '/backup/sales/%' ORDER BY START_TIME DESC;
SELECT URI, STATE FROM V$BACKUP_JOBS;
```

| 증상 | 다음 조치 |
|---|---|
| PENDING | 게시·정리 여부를 경로와 이력에서 대조합니다. 저장소 연결을 복구하고 정책을 멈춘 뒤 재확인합니다. |
| ACCESS_DENIED · STAGE_CHANGED | DB 권한과 등록 ID, 프로필 주소, 실제 저장소 권한을 확인합니다. |
| 사용 중 | 마운트와 조회 커서를 확인합니다. 검증·복원·증분 작업 종료 후 재시도합니다. |
| SOURCE_CHANGED · 체크섬 오류 | 정상 사본에서 COPY_PATH 전체를 복구하고 시점마다 VERIFY를 실행합니다. |
| S3 request failed | 로그의 operation과 http를 저장소 로그와 대조합니다. 401·403은 인증 출처와 권한을 확인합니다. |
| 자동 백업 실패 | V$BACKUP_POLICIES의 LAST_ERROR와 원본 ID를 확인합니다. 활성 상태에서 EXECUTE 후 결과를 대조합니다. |

예약 표식, 매니페스트, 공유 객체를 직접 삭제하거나 편집하지 마세요. [복원 진단](/kr/dbms/troubleshooting/recovery-backup/)

## 실행 중 확인한 오류 {#diagnostics}

| 진단 | 확인할 조건 |
|---|---|
| `ERR-02317` | 사용자 DB에서 이름을 생략했거나 AFTER의 두 부모 경로가 다릅니다. |
| `ERR-02848` · INVALID_OPTION | 인스턴스 마운트, 기간 기준 증분, 손상된 매니페스트, 잘못된 S3 STAGE 등 상세 메시지를 구분합니다. |
| `ERR-02031` · Resource busy | 같은 원본의 다른 작업을 확인하고 종료 후 순차 실행합니다. |
