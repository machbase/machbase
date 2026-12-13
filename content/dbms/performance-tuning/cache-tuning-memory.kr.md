---
type: docs
title: '16.6 PVO Cache와 메모리 튜닝'
weight: 140
toc: true
aliases:
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-9.0/performance-tuning/cache-tuning-memory/
  - /dbms-9.0/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO Cache 운영

PVO Cache는 SQL 실행 계획을 재사용합니다. 조회 결과 행을 저장하는 캐시가 아닙니다.

<a id="tuning-memory-configuration"></a>

## 메모리 설정 튜닝

PVO Cache, Min-Max Cache, 프로세스 상한, 쿼리의 일시 메모리를 사용 가능한 물리 메모리
예산 안에서 함께 계획합니다.

## Result Cache

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5에서는 `ALTER SYSTEM FLUSH RESULT_CACHE`로 캐시된 조회 결과를 비웠습니다. `V$RS_CACHE_LIST`와 `V$RS_CACHE_STAT`으로 상태를 확인합니다. 계속 지원되는 PVO Cache는 실행 계획을 재사용하며 조회 결과를 저장하지 않습니다.

[8.5에서 이전하기](../../reference/support-scope-constraints/compatibility-version/#removed-features-870)
