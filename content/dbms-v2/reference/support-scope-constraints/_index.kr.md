---
type: dbms-v2
title: 기능 지원과 제약
weight: 80
toc: true
original: /kr/dbms/reference/support-scope-constraints/
description: 버전, 에디션, 대상 테이블과 클라이언트를 하나씩 대조해 실제로 사용할 수 있는 기능을 판정합니다.
---

{{< v2-path "검토 순서" "[서버 버전](/kr/dbms-v2/release-notes/)" "[에디션](/kr/dbms-v2/reference/support-scope-constraints/edition/)" "[테이블](/kr/dbms-v2/reference/support-scope-constraints/table-types-type/)" "[SDK](/kr/dbms-v2/connect/sdk-support-scope/)" >}}

예를 들어 에디션별 표에서 TAG를 지원하더라도 정정할 열과 조건의 제약이 별도로 존재합니다.
[측정값 UPDATE](/kr/dbms-v2/reference/support-scope-constraints/tag-data-update/)와 메타데이터 변경 권한을 나눠 확인합니다.

{{< dbms_since >}}

Machbase의 Edition별, 테이블 타입별, SDK별 기능 지원 범위와 알려진 제약 사항을 정리한 빠른 참조 모음입니다. 기능의 동작 원리나 사용 예시는 각 기능 장을, 특정 환경에서의 지원 여부 확인에는 이 섹션을 활용하십시오.

## 이 섹션의 구성

| 페이지 | 내용 |
|--------|------|
| [Edition별 기능 지원표](/kr/dbms-v2/reference/support-scope-constraints/edition/) | Standard Edition vs Cluster Edition 기능 비교 |
| [테이블 타입별 기능 지원표](/kr/dbms-v2/reference/support-scope-constraints/table-types-type/) | TAG / LOG / LOOKUP / VOLATILE / TRANSACTION 테이블별 지원 기능 |
| [SDK별 기능 지원표](/kr/dbms-v2/connect/sdk-support-scope/) | JDBC, Python, Go, .NET, Node.js 지원 범위 |
| [ROLLUP 지원 범위](/kr/dbms-v2/reference/support-scope-constraints/rollup/) | Edition별과 테이블 타입별 ROLLUP 지원 범위 |
| [백업/마운트 지원표](/kr/dbms-v2/reference/support-scope-constraints/backup-mount/) | BACKUP / MOUNT 기능의 Edition별 지원 여부 |
| [권한별 기능 지원표](/kr/dbms-v2/reference/support-scope-constraints/privileges/) | 데이터베이스 권한 및 테이블 권한 목록 |
| [TRANSACTION 기능 지원표](/kr/dbms-v2/reference/support-scope-constraints/rdb/) | TRANSACTION 테이블 지원 SQL 기능 및 제약 |
| [버전 및 호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/) | 업그레이드 시 주의사항, 지원 OS/플랫폼 |
| [서버와 SDK 호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/) | 서버와 SDK 버전 조합별 기능 지원 범위 |
| [LOOKUP SQL/JSON 지원표](/kr/dbms-v2/reference/support-scope-constraints/lookup-sql-json/) | LOOKUP 테이블 SQL/JSON 기능 지원 현황과 제약 |
| [TAG data UPDATE 지원표](/kr/dbms-v2/reference/support-scope-constraints/tag-data-update/) | TAG UPDATE 조건 및 대상 컬럼 지원 현황 |

지원표에 없는 내부 object, flag, protocol 동작에 의존하지 말고, SDK 기능은 server와 client
version을 함께 확인합니다. 기능별 오류 진단은 [문제 해결](/kr/dbms-v2/troubleshooting/)을
참고하십시오.

## 표기 규칙

<a id="공통-판단-원칙"></a>

이 섹션의 지원 여부 표에서 사용하는 기호는 다음과 같습니다.

| 기호 | 의미 |
|:----:|------|
| O | 완전 지원 |
| X | 미지원 |
| △ | 일부 지원 또는 제약 있음 |


## AI 벡터 검색과 재귀 CTE

{{< dbms_since "v9.0.0" >}}

벡터, BM25, Hybrid 검색은 Standard Edition의 TRANSACTION 테이블을 사용합니다.
Machbase 9.0 Standard Edition에서 초기항과 재귀항이 읽는 테이블은 TRANSACTION으로 제한됩니다.
탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다.

- [검색 방식과 지원 조건](/kr/dbms-v2/ai-search/getting-started/)
- [재귀 CTE 지원 범위](/kr/dbms-v2/sql/syntax/cte-syntax/#재귀-cte)
- [언어별 VECTOR 연동](/kr/dbms-v2/ai-search/application-integration/)
