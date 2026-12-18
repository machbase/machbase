---
type: dbms-v2
title: 혼동하기 쉬운 용어
weight: 70
toc: true
original: /kr/dbms/reference/ai-agent-reference/terminology-disambiguation/
description: 비슷한 용어가 서로 다른 동작을 가리키는 경우를 구별합니다.
nextstep: reference/ai-agent-reference/sql-generation-rules
---

{{< dbms_since >}}

“샘플링해 주세요”라는 질문을 받으면 **새로운 통계를 계산할지, 관측한 원래 값을 남길지**부터 정합니다.
한 시간에 한 번 평균을 내는 보고서와 차트에 원본 100개를 표시하는 작업은 필요한 SQL이 다릅니다.

| 요청 | 의미 | 검산 방법 |
|---|---|---|
| “5초 단위 평균을 보여 주세요.” | [SAMPLE BY](/kr/dbms-v2/query/sample/)로 구간에 들어간 값을 집계 | 0초의 0과 4초의 16이 첫 구간에 들어가면 평균은 8 |
| “차트의 점을 줄이되 측정한 시각과 값은 유지해 주세요.” | [SUBSAMPLE](/kr/dbms-v2/query/subsample/)로 원본 행 일부를 선택 | 남은 점의 시각·값이 원본의 같은 행에 있는지 대조 |

평균 8은 계산한 값이므로 원본에 8이라는 측정이 없어도 맞습니다.
원본 일부를 선택한 차트에서는 이 두 측정만으로 8이라는 관측을 새로 만들지 않습니다.

## 같은 말이 다른 작업을 뜻할 때

| 용어 | 구분할 질문 | 상세 문서 |
|---|---|---|
| TAG, LOG, LOOKUP, VOLATILE, TRANSACTION | 센서별 이력인가요, 이벤트 기록인가요, 변경할 기준값이나 재생성 가능한 임시 상태인가요? 여러 변경을 함께 확정해야 하나요? | [핵심 개념](/kr/dbms-v2/concepts/)과 [테이블 타입 선택](/kr/dbms-v2/schema-design/) |
| Append와 SQL INSERT | SDK의 연속 입력을 열었나요, SQL 문장 한 건을 실행했나요? 입력 건수와 종료 응답을 어디서 읽나요? | [연동 공통 개념](/kr/dbms-v2/connect/concepts-common/) |
| ROLLUP | 미리 저장한 집계를 읽고 있나요, 조회할 때마다 원본에서 통계를 구하나요? | [ROLLUP 활용](/kr/dbms-v2/tables/rollup/) |
| BASETIME, BASE DISTANCE, SUMMARIZED | 측정 시각을 지정하나요, 거리 축을 지정하나요, 요약할 측정값을 정하나요? | [TAG 구조와 스키마](/kr/dbms-v2/tables/tag/table-structure-schema/) |
| AUTH KEY | 접속할 사용자를 인증하는 키인가요, 테이블의 한 행을 식별하는 키인가요? | [인증과 AUTH KEY](/kr/dbms-v2/operations/security/authentication-auth-key/) |
| Broker, Warehouse | 앱이 접속한 지점의 문제인가요, 데이터를 저장하는 노드의 문제인가요? | [에디션과 Cluster](/kr/dbms-v2/concepts/concepts-edition/) |
| database, owner, tablespace | 접속할 논리 데이터베이스, 객체 소유자, 저장 공간 중 무엇을 바꾸려 하나요? | [다중 데이터베이스](/kr/dbms-v2/operations/admin/multi-database/) |

표에서 의미를 고른 뒤 SQL에 쓰는 실제 객체명과 키워드를 질문에 함께 적으세요.
예를 들어 “키를 바꾸고 싶다”보다 “접속 사용자의 AUTH KEY를 교체하고 싶다”가 정확합니다.
개인키 값 자체는 질문에 넣지 않습니다.

## 상태와 시각 구분하기

{{< dbms_since "v9.0.0" >}}

‘오전 9시부터 가동’이라는 표현에는 여러 값이 들어갑니다.

| 기록 대상 | 사용할 타입 | 예 |
|---|---|---|
| 가동 여부 | `BOOLEAN` | 가동, 정지, 아직 수신하지 못한 상태 |
| 생산일 | `DATE` | 2026년 3월 1일 |
| 매일 반복되는 시작 시각 | `TIME` | 오전 9시 |
| 예약표에 적힌 현지 일시 | `TIMESTAMP WITHOUT TIME ZONE` | 2026년 3월 1일 오전 9시라는 달력상의 일시 |
| 센서가 측정한 실제 순간 | `DATETIME` | 여러 지역에서 같은 사건을 비교할 수 있는 시점 |

[타입별 범위](/kr/dbms-v2/sql/types/)와 [시간대 처리](/kr/dbms-v2/query/time-zones/)를 확인합니다.
가동하지 않는 장비와 상태를 전달받지 못한 장비를 구분할 때는
[BOOLEAN과 NULL](/kr/dbms-v2/sql/types/boolean/)의 조건별 결과를 비교하세요.
