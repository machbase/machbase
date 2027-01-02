---
type: dbms
title: "모니터링과 용량 산정"
weight: 190
toc: true
description: "작업과 저장소 통계, 사용량 예측"
nextstep: backup/troubleshooting
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS로 실행합니다. 이력에서 URI와 성공 여부를 찾고 해당 경로의 [실제 이미지](/kr/dbms/backup/show/)와 비교하세요. [전체 열과 타입](/kr/dbms/reference/system-catalog/backup/)

[11-monitor.sql](/assets/dbms/backup/11-monitor.sql)

```sql
SELECT URI, STATE, FILE_COUNT, LOGICAL_BYTES, UPLOADED_BYTES
    FROM V$BACKUP_JOBS;
SELECT URI, BACKUP_TYPE, STATE, START_TIME, ELAPSED_MS, LAST_ERROR
    FROM V$BACKUP_HISTORY ORDER BY START_TIME DESC;
SELECT URI, LOGICAL_BYTES, REUSED_BYTES, COMPRESSION_RATIO
    FROM V$BACKUP_STORAGE;
SELECT URI, USER_READ_BYTES, USER_UPLOADED_BYTES, META_READ_BYTES,
       TX_ROWS_READ, LOOKUP_ROWS_READ, REUSED_BYTES, REBUILT_BYTES
    FROM V$BACKUP_CHANGE_TRACKING;
SELECT URI, STATE, RECLAIMED_BYTES FROM V$BACKUP_RECLAIM;
SELECT POLICY_NAME, STATE, NEXT_RUN, RUN_COUNT, LAST_ERROR
    FROM V$BACKUP_POLICIES;
```

## 용량 계산 {#space}

예를 들어 논리 크기 100 GiB 중 80 GiB를 재사용하고 10 GiB를 전송하면 압축률은 (100 − 80) ÷ 10 = 2입니다. 여러 시점의 논리 크기를 합한 값은 실제 점유량과 다릅니다.

- 원본 블록은 최대 1 MiB, 객체는 최대 16 MiB입니다. TRANSACTION과 LOOKUP은 행 ID 4,096개 단위로 변경을 추적해 한 행 수정에도 여러 행을 읽을 수 있습니다.
- S3 백업도 TRANSACTION 스냅샷에 로컬 임시 공간이 필요할 수 있습니다. 시험 중 최소 여유 공간을 측정하고 동시 입력과 증가분을 더하세요.
- 마운트한 LOG·TAG·KV·TRANSACTION은 구간별로 읽고 서버가 최대 256 MiB 블록 캐시를 공유합니다. LOOKUP과 TAG 메타는 마운트마다 전체를 메모리에 올립니다.
- RECLAIM 뷰의 END_TIME과 LAST_ERROR는 원래 백업 작업 값입니다. 회수 성공 여부는 회수 명령의 실행 결과로 판단합니다.
