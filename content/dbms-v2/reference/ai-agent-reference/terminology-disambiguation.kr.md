---
type: dbms-v2
title: 혼동하기 쉬운 용어
weight: 70
toc: true
original: /kr/dbms/reference/ai-agent-reference/terminology-disambiguation/
description: 비슷한 용어가 서로 다른 동작을 가리키는 경우를 구별합니다.
---

샘플링은 일정 구간의 새 값을 계산하는 SAMPLE BY와 원본 일부를 선택하는 SUBSAMPLE로 나뉩니다. “한 시간에 한 번 평균”과 “차트에 원본 100개 표시”의 답은 다릅니다.

[시간 구간 집계](/kr/dbms-v2/query/sample/) · [점 선택 비교](/kr/dbms-v2/query/subsample/)

{{< dbms_since >}}

사용자 용어를 일반 데이터베이스 의미로 추측하지 말고 Machbase 정본에서 확인합니다.

| 용어 | 확인할 정본 |
|------|-------------|
| TAG, LOG, LOOKUP, VOLATILE, TRANSACTION | [핵심 개념](/kr/dbms-v2/concepts/)과 [테이블 타입 선택](/kr/dbms-v2/schema-design/) |
| Append와 SQL INSERT | [연동 공통 개념](/kr/dbms-v2/connect/concepts-common/) |
| ROLLUP | [ROLLUP 활용](/kr/dbms-v2/tables/rollup/) |
| BASETIME, BASE DISTANCE, SUMMARIZED | [TAG 구조와 스키마](/kr/dbms-v2/tables/tag/table-structure-schema/) |
| AUTH KEY | [인증과 AUTH KEY](/kr/dbms-v2/operations/security/authentication-auth-key/) |
| Broker, Warehouse | [Edition과 Cluster 개념](/kr/dbms-v2/concepts/concepts-edition/) |
| database, owner, tablespace | [다중 데이터베이스 운영](/kr/dbms-v2/operations/admin/multi-database/) |

답변에서는 제품 객체명과 SQL keyword를 그대로 유지하고, 사용자가 일반 의미로 쓴 용어와
Machbase 객체가 다르면 먼저 구분합니다.

## 상태와 시각 구분하기

{{< dbms_since "v9.0.0" >}}

가동 여부는 BOOLEAN, 생산일은 DATE, 매일 반복되는 시작 시각은 TIME으로 저장합니다. 예약표의 현지 일시는 TIMESTAMP WITHOUT TIME ZONE, 센서가
측정한 순간은 DATETIME을 사용합니다.

[타입별 범위와 제약](/kr/dbms-v2/sql/types/)
