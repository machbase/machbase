---
type: dbms
title: "저장 공간과 사용량 관리"
weight: 85
toc: true
description: "관리 파일의 소유자별 사용량과 진행 중인 쓰기 예약량을 확인합니다."
nextstep: stage/restore
---

{{< dbms_since "v9.0.0" >}} Standard Edition

PUT은 시작 시점과 파일 공개 직전에 실제 사용량을 검사합니다. 각 청크를 쓰기 전에도 예약량을 포함해 한도를 확인합니다. [실패 후 점검](/kr/dbms/stage/transfer-errors/#errors)

WRITE를 받은 USER2가 `@USER1.REPORTS/`에 파일을 쓰면 소유자인 USER1의 사용량이 늘어납니다. 개인 공간과 Internal을 합산합니다. External은 저장소에서 용량을 관리합니다.

## 한도 초과 확인 {#quota}

```sql
SELECT OWNER_ID, USED_BYTES, RESERVED_BYTES, USER_QUOTA, TOTAL_QUOTA
FROM M$SYS_STAGE_USAGE ORDER BY OWNER_ID;
```

일반 계정에는 자신의 사용량만, SYS에는 소유자별 사용량이 보입니다. `USED_BYTES`는 조회할 때 파일을 다시 세며 `RESERVED_BYTES`는 아직 공개되지 않은 쓰기 예약량입니다.

예를 들어 10 GiB 중 8 GiB를 사용하고 1 GiB가 예약돼 있으면 추가 2 GiB는 한도를 넘습니다. `STAGE_QUOTA`가 발생하면 진행 중인 작업과 전체 한도도 확인한 뒤 불필요한 파일을 정리하거나 한도를 조정하세요.

최초 예약 시 실제 파일 크기를 다시 합산하고 이후 청크마다 동시 예약량까지 확인합니다. 파일이 많으면 조회와 쓰기 시작이 느려질 수 있습니다.

## machbase.conf {#settings}

| 설정 | 기본값 | 적용 범위 |
|---|---|---|
| STAGE_HOME | `$MACHBASE_HOME/stage` | 개인·Internal 전용 로컬 경로 |
| STAGE_USER_QUOTA | 10 GiB | 소유자별 합계 |
| STAGE_TOTAL_QUOTA | 100 GiB | 인스턴스 전체 |

용량은 바이트 또는 K, M, G로 지정하고 서버를 재시작합니다. 다음은 새 인스턴스의 예입니다.

```ini
DBS_PATH = /data/dbs
STAGE_HOME = /data/stage
STAGE_USER_QUOTA = 10G
STAGE_TOTAL_QUOTA = 100G
```

- DB 경로와 같거나 상하위 관계인 경로, 심볼릭 링크는 금지합니다. 위 예에서 `/data`와 `/data/dbs/stage`는 기동 시 거부됩니다.
- `STAGE_HOME/<generation>/<ownerID>-<stageID>/`의 64자리 세대 ID는 인스턴스에서 공유합니다. 기동 실패 시 원래 마운트와 소유권을 복구하세요. 직접 편집하거나 빈 경로로 바꾸지 마세요.
- 서버 계정이 루트와 세대 디렉터리를 소유하고 읽기·쓰기·탐색할 수 있어야 합니다. POSIX는 0700을 권장하며 그룹과 기타 사용자 쓰기를 금합니다. Windows는 서버 계정, SYSTEM, 기본 Administrators만 쓰기를 허용하세요. 기존 권한은 자동 수정되지 않습니다.
