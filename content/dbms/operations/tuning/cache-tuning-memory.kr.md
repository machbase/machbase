---
type: dbms
title: "PVO 캐시와 메모리 사용량 진단"
weight: 60
toc: true
description: "같은 SQL이 반복돼도 실행 계획을 다시 만드는 비용과 매번 데이터를 읽는 비용은 별개입니다. 먼저 어느 쪽이 문제인지 확인합니다."
aliases:
  - /dbms/performance-tuning/cache-tuning-memory/
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-9.0/performance-tuning/cache-tuning-memory/
  - /dbms-9.0/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO Cache 운영

Standard Edition의 PVO 캐시는 SQL을 파싱하고 검증·최적화한 실행 계획을 재사용합니다.
예를 들어 대시보드가 같은 조회를 반복하면 처음 만든 계획을 다음 실행에 쓸 수 있습니다.
실제 결과 행은 각 조회가 읽는 데이터에 따라 달라집니다.

{{< dbms-path "반복 SQL의 처리 과정" "쿼리 요청" "계획 생성 또는 재사용" "데이터 읽기" "결과 반환" >}}

| 증상 | 어디를 볼까? | 해석 |
|---|---|---|
| 같은 조회를 반복해도 계획 생성이 늘어남 | `V$PVO_CACHE_STAT`의 `CACHE_HIT`, `CACHE_MISS`, `BUILD_COUNT` | 같은 시간 구간의 증가량을 비교하고 SQL·파라미터 타입이 같은지 확인 |
| 캐시의 사용량이 한도에 근접 | `CACHE_MEMORY_USAGE`, `CACHE_MAX_MEMORY_SIZE`, `EVICT_COUNT` | 실제로 자주 재사용하는 계획이 밀려나는지 대조 |
| 특정 SQL에서만 캐시 사용이 적음 | `V$PVO_CACHE_LIST`의 `HANDLE_COUNT`, `HIT_COUNT` | 바인드 타입, 날짜 형식, 세션 시간대 등 계획을 구분하는 조건 확인 |
| 캐시는 적중하는데 조회가 느림 | [실행 계획](/kr/dbms/operations/tuning/performance-query-tuning/#explain-사용) | 시간 범위, 읽은 행, 정렬과 결과 전송량을 우선 확인 |

두 시점 사이에 재시작이나 통계 초기화가 있었는지 확인하고 비교하세요. SQL 본문에 포함된
식별정보와 실제 입력값을 가린 뒤 자료를 공유합니다.
[가상 테이블 컬럼](/kr/dbms/reference/system-catalog/virtual-table-full/#pvo-statement-cache) ·
[PVO 설정](/kr/dbms/reference/configuration/pvo-cache/)

[FLUSH PVO_CACHE](/kr/dbms/operations/admin/alter-system/#flush-pvo-cache)는
이후 조회에서 계획 생성 작업을 유발할 수 있습니다. 새 데이터가 늦게 보인다면 먼저 입력 완료,
트랜잭션의 읽기 시점과 ROLLUP 상태를 확인합니다.

<a id="tuning-memory-configuration"></a>

## 메모리 설정 튜닝

물리 메모리에서 운영체제와 다른 서비스에 필요한 양을 고려하고, DB 프로세스의 실제 사용량과
동시에 실행되는 작업의 일시 메모리를 함께 기록합니다.

| 범위 | 확인할 설정 | 잘못 판단하기 쉬운 점 |
|---|---|---|
| 프로세스 | `PROCESS_MAX_SIZE` | [에디션별 고정값](/kr/dbms/operations/license/)이 있을 수 있음 |
| 계획 캐시 | `PVO_CACHE_MAX_MEMORY_SIZE` | 샤드별 한도와 전체 캐시 예산을 혼동 |
| TAG 캐시 | `TAG_CACHE_MAX_MEMORY_SIZE`, `TAG_CACHE_POOL_COUNT` | 전자는 풀 한 개의 한도. 총 한도는 풀 수와 함께 계산 |
| Min-Max 캐시 | `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 조회하려는 열과 실제 설정 대상을 먼저 확인 |
| TRANSACTION | [`TX_TABLE_BUFFER_SIZE`](/kr/dbms/reference/configuration/configuration/#tx-table-buffer-size) | 기동 시 프로세스당 한 번 확보합니다. 연결 수를 곱하지 마세요. 줄인 뒤에는 같은 작업에서 디스크 I/O가 늘었는지 확인하세요. |
| 정렬과 집계 | `MAX_QPX_MEM` | 한 쿼리의 정렬 문제와 동시 요청에 의한 메모리 부족을 구분 |

설정 한도를 모두 합한 값은 현재 사용량이 아닙니다.
[OS와 서버 메모리](/kr/dbms/operations/admin/diagnosis-observability/#memory-capacity)를 같은 시각에 관측하고
[메모리 부족 대처](/kr/dbms/troubleshooting/performance/#memory-out-of)를 참고하세요.

### 변경 전후 확인

1. 같은 SQL, 입력 범위, 동시 요청 수를 정합니다.
2. 새로 실행한 첫 조회와 반복 조회를 따로 비교합니다. 운영 서버의 캐시를 비우지 않고
   분리된 환경에서 비교합니다.
3. 한 항목씩 조정하고 계획 재사용, 결과 건수, 정렬과 메모리 사용량을 함께 확인합니다.
4. 응답이 빨라져도 입력이나 다른 화면 조회에 부담이 크면 변경 전 값으로 되돌립니다.

## Result Cache

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5에서는 `ALTER SYSTEM FLUSH RESULT_CACHE`로 캐시된 조회 결과를 비웠습니다. `V$RS_CACHE_LIST`와 `V$RS_CACHE_STAT`으로 상태를 확인합니다. 계속 지원되는 PVO Cache는 실행 계획을 재사용하며 조회 결과를 저장하지 않습니다.

[8.5에서 이전하기](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
