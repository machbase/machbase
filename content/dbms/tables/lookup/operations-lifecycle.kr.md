---
type: dbms
title: LOOKUP 기준 변경과 재시작·복구
weight: 70
toc: true
description: 센서 상태 변경 전후에 남는 행을 대조하고 영속 저장, 메모리 반영, 백업 후 복원 절차를 확인합니다.
nextstep: tables/lookup/constraints-errors-troubleshooting
aliases:
  - /dbms/lookup-table-usage/operations-lifecycle/
  - /dbms-9.0/lookup-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

서울의 두 센서 중 `TEMP-01`만 비활성화합니다. 변경 후에는 `READY` 상태인 서울 센서가
한 개만 남아야 합니다. 원본 데이터가 그대로여도 기준표를 참조한 보고서 결과가 달라질 수 있습니다.

| 시점 | 확인할 항목 |
|---|---|
| [변경 전후](#operate-lookup-change) | 같은 조건의 행 수, 대상 센서의 이전 값과 새 값 |
| 서버 재시작 | 디스크의 모든 행으로 메모리 테이블과 인덱스를 다시 구성할 공간 |
| [백업 복원](#recovery-support-scope-backup-lookup) | 대표 센서의 위치·상태와 TAG·LOG 조인 결과 |

<a id="lifecycle-lookup-data"></a>

## 데이터 생명주기

LOOKUP 데이터는 생성, 입력, 갱신, 참조, 백업, 복구의 흐름으로 관리합니다.

```
테이블 생성
  └── 기준 데이터 입력
        └── TAG/LOG/TRANSACTION 조회에서 JOIN 또는 참조
              └── 운영 중 UPDATE/DELETE
                    └── 백업 / 복구 / 마운트
```

기준 데이터는 원본 이벤트보다 작지만, 조회 결과 해석에 직접 영향을 줍니다. 따라서 변경 전후의 값과 적용 시점을 기록하는 운영 절차를 둡니다.

<a id="operate-lookup-change"></a>

## 기준 데이터 변경 절차

운영 중 LOOKUP 데이터를 변경할 때는 다음 순서로 진행합니다.

1. 변경 대상 행을 조회합니다.
2. 영향 범위를 확인합니다.
3. UPDATE 또는 DELETE를 실행합니다.
4. 필요한 경우 `EXEC TABLE_REFRESH(table_name)`을 실행합니다.
5. 대표 조회 쿼리로 반영 여부를 확인합니다.

`TABLE_REFRESH`는 디스크에 저장한 LOOKUP 내용을 메모리에 다시 반영할 때 사용합니다.
일반 SQL 변경 뒤에 매번 실행할 필요는 없습니다. 이름과 권한, 오류는
[TABLE_REFRESH 구문](/kr/dbms/sql/syntax/execute-procedure-syntax/#table-refresh)을
참고하십시오.

다음 실습은 한 센서의 상태를 바꿉니다. 일반 `UPDATE` 결과를 확인할 때는 중간의
`EXEC TABLE_REFRESH`를 건너뛰고 바로 다음 `SELECT`를 실행해도 됩니다.

```sql
CREATE LOOKUP TABLE ch9_ops_sensor (
    sensor_id  VARCHAR(32) PRIMARY KEY,
    site       VARCHAR(16),
    status     VARCHAR(16),
    updated_at DATETIME
);

INSERT INTO ch9_ops_sensor VALUES ('TEMP-01', 'SEOUL', 'READY', NOW);
INSERT INTO ch9_ops_sensor VALUES ('TEMP-02', 'SEOUL', 'READY', NOW);
INSERT INTO ch9_ops_sensor VALUES ('TEMP-03', 'BUSAN', 'READY', NOW);

-- 변경 대상을 조회합니다.
SELECT sensor_id, site, status FROM ch9_ops_sensor WHERE sensor_id = 'TEMP-01';

-- 변경합니다.
UPDATE ch9_ops_sensor
   SET status = 'INACTIVE', updated_at = NOW
 WHERE sensor_id = 'TEMP-01';

-- 저장본을 메모리에 다시 반영해야 할 때만 선택적으로 실행합니다.
EXEC TABLE_REFRESH(ch9_ops_sensor);

-- 대표 조회로 확인합니다.
SELECT sensor_id, status FROM ch9_ops_sensor ORDER BY sensor_id;
```

TEMP-01만 `INACTIVE`가 되고 나머지 두 행은 `READY`로 남습니다.

일괄 변경은 반드시 대상 건수를 먼저 확인합니다.

```sql
SELECT COUNT(*) FROM ch9_ops_sensor
 WHERE site = 'SEOUL' AND status = 'READY';
```

TEMP-01이 이미 바뀌었으므로 COUNT는 1입니다. 변경 전에 세지 않으면 대상이 달라집니다.

```sql
DROP TABLE ch9_ops_sensor;
```

<a id="recovery-support-scope-backup-lookup"></a>

<a id="백업복구-지원-범위"></a>

## 백업과 복구 지원 범위

LOOKUP은 디스크에 저장되며 데이터베이스 백업에 포함됩니다. 복원 뒤 모든 행을 메모리에 올리고
인덱스를 다시 구성합니다.
명령과 Edition별 지원 범위는 [백업, 복원, 마운트](/kr/dbms/operations/admin/backup-restore-mount/)를 참고하세요.
복원 후에는 대표 센서의 키와 측정 이력을 연결해 위치와 상태까지 확인합니다.

<a id="lifecycle-lookup-monitoring"></a>

## 운영 점검 항목

- 기준 데이터 변경 이력을 별도 로그나 운영 절차로 남깁니다.
- 대량 UPDATE/DELETE 전에는 대상 건수를 확인합니다.
- 자주 JOIN하는 컬럼에는 인덱스를 검토합니다.
- 서버 기동 시간과 LOOKUP 행 및 인덱스의 메모리 사용량을 실제 데이터 규모로 점검합니다.
- Append 중복 키 처리를 사용하는 경우 `LOOKUP_APPEND_UPDATE_ON_DUPKEY` 설정을 확인합니다.
- 백업 복구 후 대표 JOIN 쿼리로 참조 결과를 확인합니다.

## 재적재 오류 {#reload-failed}

Standard에서 컬럼 추가나 재적재 실패 후 접근이 차단되면 오류 메시지의 복구 명령을 확인하세요. [TABLE_REFRESH로 복구할 수 있는 경우](/kr/dbms/sql/syntax/execute-procedure-syntax/#refresh-recovery)
