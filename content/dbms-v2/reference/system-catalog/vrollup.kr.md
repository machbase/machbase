---
type: dbms-v2
title: V$ROLLUP · 집계가 늦을 때
weight: 30
toc: true
original: /kr/dbms/reference/system-catalog/vrollup/
description: 원본, 하위 집계와 처리 위치를 구분해 새 입력의 지연과 과거 보정 후 재계산을 판단합니다.
nextstep: tables/rollup/ingestion-control-rollup
---

실시간 화면에는 새 온도가 보이는데 시간별 보고서는 비어 있습니다.
먼저 실제 측정이 들어간 **원본 테이블**과 보고서가 선택한 **집계 작업**을 구분하세요.

{{< dbms_since >}}

{{< v2-path "집계가 따라가지 못할 때" "원본 이름" "DB와 소유자" "작업별 활성 상태" "소스별 처리 위치" "원본과 결과 비교" >}}

### 원본 이름으로 조회하기

다음은 [집계 제어 실습](/kr/dbms-v2/tables/rollup/ingestion-control-rollup/)의 테이블을 대상으로 한 9.0 예입니다.
실습 테이블을 만들지 않았거나 이미 정리했다면 0행입니다.
이 경우 `CH6_CONTROL`을 실제 원본의 이름으로 바꿔 확인하세요.

```sql
SELECT database_name, owner_name, rollup_name, root_table,
       source_table, rollup_table, ext_type, enabled, run_state,
       interval_time, wakeup_interval, end_rid
FROM v$rollup
ORDER BY database_name, owner_name, rollup_name, source_table;
```

```sql
SELECT database_name, rollup_name, root_table, source_table,
       ext_type, enabled, run_state, end_rid
FROM v$rollup
WHERE root_table = 'CH6_CONTROL'
ORDER BY database_name, rollup_name, source_table;
```

| 관찰한 내용 | 의미와 다음 확인 |
|---|---|
| 같은 `ROLLUP_NAME`이 여러 행 | 소스 파티션마다 상태가 다를 수 있습니다. `SOURCE_TABLE`별로 비교하세요. 이름만 보고 중복 작업이라고 판단하지 마세요. |
| `ENABLED=0` | 비활성 상태입니다. 유지보수로 중지한 작업인지 먼저 확인합니다. |
| `ENABLED=1`, `RUN_STATE=S` | 다음 주기를 기다리는 상태일 수 있습니다. `LAST_WAKEUP_TIME`과 처리 위치의 변화를 같이 봅니다. |
| 새 원본이 들어왔지만 보고서에 없음 | [제어와 처리 완료](/kr/dbms-v2/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup)에서 각 계층의 처리 위치를 확인합니다. |
| 과거 값만 고친 뒤 집계가 그대로임 | 밀린 행이 없어도 이전 집계는 그대로일 수 있습니다. [재구성 대상과 버킷 경계](/kr/dbms-v2/tables/rollup/rollup-rebuild/)를 대조하세요. |

한 번의 조회로 추세를 판단하기 어렵습니다. 같은 소스를 시간 간격을 두고 다시 읽어 보세요.
[원본과 집계 대조](/kr/dbms-v2/cookbook/energy-rollup/)에서 표본도 비교합니다.

## 컬럼 상세

| 컬럼 이름 | 타입 | 설명 |
|----------|------|------|
| `DATABASE_ID` | ULONG | 논리 데이터베이스 식별자 |
| `DATABASE_NAME` | VARCHAR | 논리 데이터베이스 이름 |
| `TABLESPACE_ID` | LONG | 물리 테이블스페이스 식별자 |
| `ID` | INTEGER | ROLLUP 작업 ID |
| `USER_ID` | INTEGER | 소유자 식별자 |
| `OWNER_NAME` | VARCHAR | 소유자 이름 |
| `ROLLUP_NAME` | VARCHAR | Rollup 작업 이름 |
| `ROLLUP_TABLE` | VARCHAR | Rollup 결과가 저장되는 테이블 이름 |
| `ROOT_TABLE` | VARCHAR | 계층의 시작점인 원본 TAG 이름 |
| `SOURCE_TABLE` | VARCHAR | 이 작업이 직접 읽는 소스. TAG 파티션 또는 하위 ROLLUP 등 |
| `EXT_TYPE` | UINTEGER | 0은 일반, 1은 EXTENSION, 2는 Custom |
| `PREDICATE` | VARCHAR | 조건 ROLLUP의 필터 또는 Custom의 SELECT 본문 |
| `END_RID` | LONG | 해당 소스에서 이미 처리한 위치. 시각이나 대기 초 단위가 아님 |
| `COLUMN_NAME` | VARCHAR | 집계 대상 컬럼 이름 |
| `INTERVAL_TIME` | ULONG | 데이터 집계 간격 (밀리초) |
| `WAKEUP_INTERVAL` | ULONG | Rollup 작업의 실행 주기 (밀리초) |
| `LAST_WAKEUP_TIME` | DATETIME | 마지막으로 작업이 깨어난 시각 |
| `NEXT_WAKEUP_TIME` | DATETIME | 다음 실행 예정 시각 |
| `ENABLED` | INTEGER | 활성화 여부 (1: 활성, 0: 비활성) |
| `LAST_ELAPSED_MSEC` | DOUBLE | 직전 실행에 걸린 시간 (밀리초) |
| `RUN_STATE` | VARCHAR | 스레드 상태 (I: 초기화, S: 대기, R: 실행중) |

예를 들어 `INTERVAL_TIME=60000`과 `WAKEUP_INTERVAL=10000`은 1분 구간의
통계를 10초마다 처리하도록 설정한 것입니다. 10초마다 결과가 한 행씩 나온다는 뜻은 아닙니다.
[세 가지 간격 비교](/kr/dbms-v2/tables/rollup/#먼저-구분할-세-가지-간격)에서 조회 구간까지 확인하세요.

## RUN_STATE 값

| 값 | 설명 |
|----|------|
| `I` | 초기화(Initializing) 중 |
| `S` | 다음 실행을 대기(Sleeping) 중 |
| `R` | 현재 실행(Running) 중 |

## SQL 예제

```sql
-- Rollup 작업 전체 상태 확인
SELECT rollup_name, rollup_table, source_table, column_name,
       interval_time, wakeup_interval, enabled, last_elapsed_msec, run_state
  FROM v$rollup
 ORDER BY rollup_table;

-- 마지막 실행 시각 확인
SELECT rollup_name, rollup_table, last_wakeup_time, last_elapsed_msec, run_state
  FROM v$rollup;

-- 비활성화된 Rollup 확인
SELECT rollup_name, rollup_table, source_table, enabled
  FROM v$rollup
 WHERE enabled = 0;

-- 실행 시간이 오래 걸리는 Rollup 확인
SELECT rollup_name, rollup_table, wakeup_interval, last_elapsed_msec,
       last_elapsed_msec * 100.0 / wakeup_interval AS usage_ratio
  FROM v$rollup
 WHERE last_elapsed_msec > 0
   AND wakeup_interval > 0
 ORDER BY last_elapsed_msec DESC;
```

마지막 조회의 `usage_ratio`는 처리 시간과 실행 주기의 비율입니다.
100을 넘으면 직전 처리에 주기보다 긴 시간이 걸렸다는 뜻입니다.
이 비율만으로 누락 행 수나 특정 센서의 지연 시간을 알 수는 없습니다.

## 주의 사항

- `INTERVAL_TIME`은 데이터 집계 간격이며, `WAKEUP_INTERVAL`은 Rollup 작업의 실행 주기입니다.
- `LAST_ELAPSED_MSEC`가 `WAKEUP_INTERVAL`보다 크면 직전 실행에 걸린 시간이 설정된 실행 주기를 초과한 것입니다.
  집계 대상 데이터 양과 실행 주기를 점검하십시오. 예제의 `usage_ratio`는 실행 주기 대비 직전 실행 소요시간의 비율(%)입니다.
- `ENABLED = 0`이면 Rollup이 비활성화된 상태입니다. `ALTER ROLLUP rollup_name START` 명령으로 다시 활성화합니다.
  `rollup_name`에는 조회한 `ROLLUP_NAME` 값을 지정합니다.
- Rollup 생성과 관리는 [TAG 테이블과 Rollup](/kr/dbms-v2/tables/rollup/overview-use-criteria/#rollup) 섹션을 참고하십시오.
