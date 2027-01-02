---
type: dbms
title: "자동 백업 정책"
weight: 180
toc: true
description: "일정, 전체 백업 주기와 보존 조건 설정"
nextstep: backup/monitor
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS가 자동 실행과 보존 규칙을 등록합니다. 실습용 새 폴더를 사용합니다. 아래 예제는 명시적으로 1회 실행한 뒤 자동 실행을 정지합니다.

[07-policy.sql](/assets/dbms/backup/07-policy.sql)

```sql
USE MACHBASEDB;
CREATE BACKUP POLICY SALES_DAILY ON DATABASE SALES INTO DISK = '/backup/schedules' EVERY 1 DAY AT '02:00:00' FULL EVERY 7 RUNS RETAIN 30 DAYS KEEP LAST 7 WITH (COMPRESSION = LZ4, PARALLEL = 4);
EXECUTE BACKUP POLICY SALES_DAILY;
SHOW BACKUP POLICIES;
SHOW BACKUP '/backup/schedules/SALES_DAILY';
ALTER BACKUP POLICY SALES_DAILY DISABLE;
```

{{< dbms-lab "policy" "전체·증분 일정과 보존 시점 계산" >}}

## 일정과 보존 조건 {#schedule}

- `EVERY`는 양의 정수와 SECOND, MINUTE, HOUR, DAY 중 하나입니다. AT는 DAY 전용입니다. 생성 세션의 UTC 오프셋이 고정돼 일광 절약 시간 변경을 자동 반영하지 않습니다. 중지 중 놓친 일정은 가장 최근 한 번만 보충합니다.
- `FULL EVERY 7 RUNS`는 정상적으로 성공한 1·8·15회차에 전체 백업을 만듭니다. 생략하면 매번 전체입니다. 기준이 사라지거나 변경 추적이 끊기면 전체로 전환할 수 있습니다. 실제 BACKUP_TYPE을 확인하세요.
- 최근 30일 **또는** 최근 7개에 속하면 보존합니다. 둘 다 벗어난 시점만 삭제 후보입니다. 두 조건이 모두 없으면 자동 삭제하지 않습니다. 사용 중, 마지막 성공, 다른 정책과 수동 백업은 보호합니다.

## S3 · CRON {#cron}

다음은 서로 독립된 실제 일정입니다. VAULT와 폴더, 용량을 확인한 뒤 필요한 것만 실행하세요.

```sql
USE MACHBASEDB;
CREATE BACKUP POLICY WEEKLY_SERVER ON DATABASE INTO S3 = '@SYS.VAULT/server' CRON '0 3 * * 0' RETAIN 30 DAYS;
CREATE BACKUP POLICY SENSOR_HOURLY ON TABLE SALES.SYS.SENSOR INTO S3 = '@SYS.VAULT/sensor' EVERY 1 HOUR FULL EVERY 24 RUNS KEEP LAST 48;
```

CRON은 분·시·일·월·요일 순입니다. 위 예는 일요일(0 또는 7) 03시입니다. 일과 요일을 모두 제한하면 하나만 일치해도 실행합니다. ON TABLE의 두 부분은 소유자.테이블입니다. 다른 DB는 세 부분을 모두 씁니다.

## ENABLE / DISABLE / DROP {#manage}

```sql
ALTER BACKUP POLICY SALES_DAILY ENABLE;
ALTER BACKUP POLICY SALES_DAILY DISABLE;
DROP BACKUP POLICY SALES_DAILY;
```

EXECUTE도 성공 횟수와 보존 조건에 반영되지만 예약 시각은 유지합니다. 비활성 상태에서는 직접 실행할 수 없습니다. 다시 켜면 성공 횟수를 유지하고 다음 시각을 계산합니다. DROP은 일정만 제거합니다. 같은 이름으로 재생성해도 이전 시점은 자동 삭제되지 않습니다.

## 경로 길이 {#length}

DISK 절대 경로와 S3 객체 키는 UTF-8 1,024바이트 이내로 지정합니다. 시점과 이미지 파일 이름까지 포함합니다. 증분 정책에서는 관리 파일용 149바이트를 남겨 정책 이름까지 875바이트 이내로 정합니다. S3는 버킷을 포함한 시점 URI도 1,024바이트 이내입니다. STAGE는 실제 S3 경로로 계산합니다.
