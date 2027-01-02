---
type: dbms
title: "백업·복원과 파일 보존"
weight: 87
toc: true
description: "논리 DB 복원과 전체 복원에서 정의, 권한, 파일이 어떻게 달라지는지 확인합니다."
nextstep: stage/transfer-errors
---

{{< dbms_since "v9.0.0" >}} Standard Edition

> **DB 백업에는 STAGE 파일이 포함되지 않습니다.** 먼저 별도 저장소에 복사하고 실제 내용을 대조하세요. 같은 인스턴스의 Internal 간 복사본도 전체 복원 시 자동으로 돌아오지 않습니다.

## 전환 전 확인 {#format}

전역 STAGE를 사용하는 Standard는 QP 카탈로그 형식 4가 필요합니다. 이전 형식 DB를 직접 열거나 이전 형식의 백업을 복원할 수 없습니다. 원본을 보존하고 기존 서버에서 데이터와 파일, 정의, 권한을 반출한 뒤 별도 새 DB에 옮겨 검증합니다.

## 작업별 결과 {#scope}

| 작업 | 결과 |
|---|---|
| USE · DROP DATABASE · REPLACE | 기존 STAGE와 권한, 파일 유지 |
| 서버 재시작 | 동일 세대와 파일 유지 |
| 논리 DB 백업·복원 | 정의·권한·파일 제외. 현재 인스턴스의 정의와 권한 사용 |
| 전체 인스턴스 복원 | 정의와 명시적 권한 보존. 개인·Internal은 새 세대의 빈 공간, External은 비활성 |
| 백업 마운트 | STAGE와 참조 뷰를 통한 파일 접근 차단 |

논리 복원 시 뷰가 참조한 STAGE의 세대, ID, 이름, 소유자 ID와 이름이 백업 시점과 일치해야 합니다. 같은 이름으로 재생성해도 ID가 다릅니다. `REMAP OWNER`로 뷰 소유자를 바꿔도 STAGE 소유자는 유지됩니다.

## 전체 복원 후 점검 {#verify}

```sql
SELECT STAGE_ID, OWNER_NAME, NAME, STAGE_TYPE, ENABLED, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

1. 개인·Internal 파일은 별도로 보관한 사본에서 [다시 반입](/kr/dbms/stage/backup/#backup)합니다. 이전 세대 디렉터리를 직접 연결하지 마세요.
2. `ENABLED=0`인 External은 SYS도 열 수 없습니다. 서버 경로와 프로필을 확인하고 새로 등록한 뒤 권한을 부여합니다. 같은 이름이 필요하면 의존 뷰의 정의를 먼저 보관하고 뷰와 기존 등록을 정리한 후 STAGE와 뷰를 다시 만듭니다.
3. 실제 사용 계정으로 폴더 목록과 표본 파일의 값을 대조합니다. [이전 문법 전환](/kr/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)

## GET → PUT {#preserve}

복원 전에 [GET](/kr/dbms/stage/transfer/)으로 필요한 파일을 별도 저장소에 보관하고 내용을 대조합니다. 스냅샷 복구 전에는 전송을 완료하거나 취소하세요. 복원 뒤 폴더를 준비하고 PUT으로 다시 올립니다. ROLLBACK은 완료된 전송을 되돌리지 않습니다.

## S3 · BACKUP {#backup-destination}

[온라인 S3 백업](/kr/dbms/backup/stage/)에서 External STAGE를 목적지로 쓸 수 있습니다. 개인·Internal·로컬 경로에는 적용되지 않습니다. 백업 저장소 안의 파일을 ALTER STAGE로 삭제하지 마세요. [시점 삭제](/kr/dbms/backup/cleanup/)
