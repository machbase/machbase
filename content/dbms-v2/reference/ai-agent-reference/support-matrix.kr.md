---
type: dbms-v2
title: 버전·에디션·SDK 지원 판정
weight: 40
toc: true
original: /kr/dbms/reference/ai-agent-reference/support-matrix/
description: 서버의 문법 지원과 프로그램에서 읽을 수 있는 결과 형태를 따로 확인합니다.
---

서버가 시간대 없는 TIMESTAMP를 지원하더라도 드라이버의 네이티브 타입과 시간 정밀도는 다를 수 있습니다. 서버의 반환값과 사용자가 관찰한 값을 함께 기록합니다.

[호환 범위](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/) · [SDK 지원표](/kr/dbms-v2/connect/sdk-support-scope/)

{{< dbms_since >}}

이 페이지는 지원표를 복제하지 않고 질문의 차원을 확인한 뒤 현재 정본으로 연결합니다.

## 확인 순서

1. [Edition별 지원표](/kr/dbms-v2/reference/support-scope-constraints/edition/)에서 Standard와
   Cluster 범위를 확인합니다.
2. [테이블 타입별 지원표](/kr/dbms-v2/reference/support-scope-constraints/table-types-type/)에서
   대상 테이블의 SQL과 API 범위를 확인합니다.
3. [SDK 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)에서 client API와
   최소 provenance를 확인합니다.
4. 기능별 상세 지원표에서 조건과 예외를 확인합니다.

| 기능군 | 정본 |
|--------|------|
| TAG data UPDATE | [TAG UPDATE 지원표](/kr/dbms-v2/reference/support-scope-constraints/tag-data-update/) |
| ROLLUP | [ROLLUP 지원 범위](/kr/dbms-v2/reference/support-scope-constraints/rollup/) |
| TRANSACTION | [TRANSACTION 지원 범위](/kr/dbms-v2/reference/support-scope-constraints/rdb/) |
| 백업과 MOUNT | [백업/MOUNT 지원표](/kr/dbms-v2/reference/support-scope-constraints/backup-mount/) |
| 권한 | [권한 지원표](/kr/dbms-v2/reference/support-scope-constraints/privileges/) |

지원 여부를 답할 때는 `O/△/X`만 인용하지 말고 Edition, 테이블 타입, 서버와 SDK 버전,
필수 조건을 함께 제시합니다.

## 새 컬럼 타입

{{< dbms_since "v9.0.0" >}}

TAG, LOG, LOOKUP, VOLATILE, TRANSACTION의 일반 컬럼에 BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE을
선언할 수 있습니다. TAG의 BASETIME은 DATETIME으로 유지합니다. TRANSACTION은 Standard에서 사용합니다.

[타입별 범위와 제약](/kr/dbms-v2/sql/types/)
