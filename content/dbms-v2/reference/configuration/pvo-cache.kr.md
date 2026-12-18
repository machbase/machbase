---
type: dbms-v2
title: PVO 문장 캐시 설정과 상태 확인
weight: 40
toc: true
original: /kr/dbms/reference/configuration/pvo-cache/
description: 적용된 한도와 실제 캐시 사용량, SQL별 계획 수와 실행 중인 핸들을 구분합니다.
nextstep: reference/system-catalog/virtual-table-full
---

같은 화면을 새로 고쳤는데 이전 온도가 계속 보이나요? PVO 문장 캐시는 SQL을 파싱·검증·최적화한 실행 계획을
재사용합니다. 결과 행은 현재 조건과 [트랜잭션의 읽기 시점](/kr/dbms-v2/architecture/visibility/)에 따라 다시 읽습니다.
값이 갱신되지 않으면 바인드 값, 시간 범위와 연결의 트랜잭션부터 확인하세요.

{{< dbms_since >}}

**Standard Edition**의 전역 캐시입니다. 8.5의 결과 캐시와는 대상이 다릅니다.
[8.7에서 종료된 결과 캐시](/kr/dbms-v2/reference/configuration/configuration/#removed-properties-870)의 설정을 옮길 때는 용도부터 확인합니다.

| 질문 | 확인할 곳 |
|---|---|
| 어떤 한도가 설정돼 있나? | [V$PROPERTY](#캐시-상태-확인)에서 키별 적용값과 내장 기본값 대조 |
| 계획을 재사용하고 있나? | [V$PVO_CACHE_STAT](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vpvo_cache_stat)의 `CACHE_HIT`와 `CACHE_MISS` 변화 |
| 한 SQL에 계획이 여러 개 필요한가? | [V$PVO_CACHE_LIST](/kr/dbms-v2/reference/system-catalog/virtual-table-full/#vpvo_cache_list)의 `HANDLE_COUNT`와 `BUSY_COUNT` |
| 다시 할당될 때 항목이 자주 제거되나? | `EVICT_COUNT`와 메모리·엔트리 한도를 함께 확인 |

## 프로퍼티 목록

| 프로퍼티 | 기본값 | 범위 | 동적 변경 | 설명 |
|----------|--------|------|----------|------|
| `PVO_CACHE_ENABLE` | 1 | 0~1 | 가능 | PVO Cache 활성화 여부. 0=비활성, 1=활성 |
| `PVO_CACHE_MAX_MEMORY_SIZE` | 268435456 | 32768~2^64-1 | 가능 | PVO Cache 전체 최대 메모리(바이트). 기본 256 MiB |
| `PVO_CACHE_SHARD_COUNT` | 16 | 1~256 | 불가 | Cache 샤드 수. 변경 시 서버 재시작 필요 |
| `PVO_CACHE_MAX_SQL_ENTRIES` | 0 | 0~2^64-1 | 가능 | Cache에 보관할 최대 SQL 엔트리 수. 0=무제한 |
| `PVO_CACHE_MAX_PLANS_PER_SQL` | 512 | 1~512 | 가능 | SQL 1개당 최대 플랜(핸들) 수 |

## 프로퍼티 상세

### PVO_CACHE_ENABLE

PVO Statement Cache 사용 여부를 설정합니다.

```
PVO_CACHE_ENABLE = 1
```

### PVO_CACHE_MAX_MEMORY_SIZE

PVO Cache 전체가 사용할 최대 메모리 크기(바이트)입니다. 설정된 값은 `PVO_CACHE_SHARD_COUNT`에 따라 균등 분배됩니다.

```
PVO_CACHE_MAX_MEMORY_SIZE = 536870912   # 512MB
```

### PVO_CACHE_SHARD_COUNT

Cache 내부 샤드 수입니다. 초기화 시점에만 적용되므로 변경 시 서버 재시작이 필요합니다. 동시 접속이 많은 환경에서 샤드 수를 늘리면 잠금 경합을 줄일 수 있습니다.

```
PVO_CACHE_SHARD_COUNT = 32
```

### PVO_CACHE_MAX_SQL_ENTRIES

PVO Cache에 보관할 수 있는 SQL 엔트리의 최대 개수입니다. 0은 무제한을 의미합니다. 값이 설정된 경우 샤드 수에 따라 분배되어 적용됩니다.

```
PVO_CACHE_MAX_SQL_ENTRIES = 10000
```

### PVO_CACHE_MAX_PLANS_PER_SQL

하나의 SQL에 대해 보관할 수 있는 최대 플랜 수입니다. 동일 SQL이라도 바인드 파라미터 타입에 따라 다른 플랜이 생성될 수 있습니다.

```
PVO_CACHE_MAX_PLANS_PER_SQL = 256
```

## 동적 변경

{{< callout type="warning" >}}
아래 명령은 같은 서버의 다른 사용자가 이용하는 캐시에도 영향을 줍니다.
상태 확인이 목적이면 [읽기 전용 조회](#캐시-상태-확인)로 이동하세요.
변경할 때는 `ALTER SYSTEM` 권한과 이전 적용값을 확인하고 필요한 항목만 실행합니다.
{{< /callout >}}

서버 재시작 없이 변경 가능한 프로퍼티는 `ALTER SYSTEM SET`으로 적용합니다.

```sql
-- PVO Cache 활성화
ALTER SYSTEM SET PVO_CACHE_ENABLE = 1;

-- 최대 메모리 512MB로 변경
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;

-- SQL 엔트리 수 제한
ALTER SYSTEM SET PVO_CACHE_MAX_SQL_ENTRIES = 5000;
```

## 캐시 초기화

아래 명령은 PVO에 저장된 실행 계획을 정리합니다. 캐시를 비우면 다음 조회부터 필요한 계획을 다시 준비합니다.
기존 연결에서 조회한 값이 바뀌지 않는 현상을 해결하려고 먼저 초기화하지 마세요.

```sql
ALTER SYSTEM FLUSH PVO_CACHE;
```

## 캐시 상태 확인

서버 시작 이후 실행 중 변경한 값이 있으면 `VALUE`와 `DEFLT`가 다를 수 있습니다.
아래의 첫 번째 조회는 적용값, 두 번째 조회는 기본값과의 비교입니다.

```sql
SELECT name, value
  FROM v$property
 WHERE name LIKE 'PVO_CACHE%'
 ORDER BY name;
```

```sql
SELECT name, value, deflt
FROM v$property
WHERE name LIKE 'PVO_CACHE%'
ORDER BY name;
```

### 전체 캐시와 SQL별 상태를 함께 확인하기

```sql
SELECT cache_entry_count, cache_handle_count, cache_memory_usage,
       cache_max_memory_size, cache_hit, cache_miss,
       build_fail, evict_count, flush_count
FROM v$pvo_cache_stat;

SELECT handle_count, busy_count, hit_count, build_in_progress
FROM v$pvo_cache_list
ORDER BY hit_count DESC LIMIT 5;
```

| 관측 | 해석과 다음 확인 |
|---|---|
| `CACHE_ENTRY_COUNT`보다 `CACHE_HANDLE_COUNT`가 큼 | SQL 하나가 여러 실행 계획을 보유할 수 있습니다. SQL별 `HANDLE_COUNT`를 대조합니다. |
| `CACHE_HIT`와 `CACHE_MISS`가 모두 큼 | 누적 건수만으로 최근 변화를 판단하기 어렵습니다. 같은 서버에서 관측 구간 전후의 차이를 비교하세요. |
| `EVICT_COUNT` 증가 | `CACHE_MEMORY_USAGE`와 `CACHE_MAX_MEMORY_SIZE`를 같은 단위로 비교하고 엔트리 한도도 확인합니다. |
| `FLUSH_COUNT` 증가 | 관리자가 직접 비웠는지뿐 아니라 같은 시점에 DDL이 수행됐는지 확인하세요. |

두 번째 조회는 SQL별 보유 계획 수와 사용 중인 수를 보며 SQL 본문은 출력하지 않습니다.
특정 문장을 구분하려면 필요한 범위에서만 `QUERY`를 확인하고 공유 자료에는 입력값을 가리세요.
재시작 후에도 변경을 유지하려면 해당 서버의 설정 파일에 기록합니다.
