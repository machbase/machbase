---
type: dbms
title: "시간 범위 백업"
weight: 80
toc: true
description: "양 끝 시각과 테이블별 필터 기준"
nextstep: backup/options
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[증분 실습](/kr/dbms/backup/incremental/) 이후 같은 세션 시간대에서 실행하세요. 시작과 종료를 **모두 포함**하며 끝은 시작보다 커야 합니다. 다음 예제는 1월 2일과 3일 자정의 두 행, 합계 46을 반환합니다.

[04-range.sql](/assets/dbms/backup/04-range.sql)

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR FROM TO_DATE('2026-01-02 00:00:00') TO TO_DATE('2026-01-03 00:00:00') INTO DISK = '/backup/sensor/range01';
VERIFY BACKUP '/backup/sensor/range01';
MOUNT TABLE SYS.SENSOR AS SENSOR_RANGE IN DATABASE '/backup/sensor/range01';
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR_RANGE;
UMOUNT TABLE SENSOR_RANGE IN DATABASE '/backup/sensor/range01';
USE MACHBASEDB;
```

| 유형 | 포함 기준 |
|---|---|
| LOG | `_ARRIVAL_TIME` |
| TAG / KEYVALUE | BASETIME / DATETIME |
| TAG · BASEDISTANCE | 전체 거리 |
| LOOKUP / TAG METADATA | 전체 스냅샷 |
| TRANSACTION | 커밋된 전체 스냅샷 |

`23:59:59` 뒤의 소수 초는 제외됩니다. 범위는 조회·복원 행에 적용되며 물리 파일에는 범위 밖 바이트가 남을 수 있습니다. 모든 테이블에서 기간 백업과 AFTER의 동시 사용 및 기간 이미지를 기준으로 한 증분은 금지됩니다.
