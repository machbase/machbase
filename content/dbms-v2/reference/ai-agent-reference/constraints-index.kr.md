---
type: dbms-v2
title: 기능별 제약 찾기
weight: 50
toc: true
original: /kr/dbms/reference/ai-agent-reference/constraints-index/
description: 지원 여부를 묻는 질문에는 서버 버전, 대상 테이블과 실제 실행 위치가 필요합니다.
---

예를 들어 재귀 CTE로 TAG를 읽을 수 있는지 묻는 경우, 재귀항에서 TAG를 직접 읽는 경우와 탐색을 끝내고 최종 SELECT에서 TAG를 연결하는 경우를 나눕니다.

[재귀 정의 입력 오류](/kr/dbms-v2/reference/error-codes/#recursive-input) · [올바른 결합 예](/kr/dbms-v2/cookbook/building/)

{{< dbms_since >}}

제약 질문은 기능 이름만으로 답하지 않고 대상 객체와 실행 경로를 함께 확인합니다.

| 제약 범주 | 정본 |
|-----------|------|
| Edition과 테이블 타입 | [지원 범위와 제약](/kr/dbms-v2/reference/support-scope-constraints/) |
| SQL 조건과 SET 대상 | [SQL 문법 사전](/kr/dbms-v2/sql/syntax/) |
| TAG | [TAG 제약과 문제 해결](/kr/dbms-v2/tables/tag/constraints-errors-troubleshooting/) |
| ROLLUP | [ROLLUP 제약과 문제 해결](/kr/dbms-v2/troubleshooting/rollup/) |
| LOG | [LOG 제약과 문제 해결](/kr/dbms-v2/tables/log/constraints-errors-troubleshooting/) |
| TRANSACTION | [TRANSACTION 제약과 문제 해결](/kr/dbms-v2/tables/transaction/constraints-errors-troubleshooting/) |
| LOOKUP | [LOOKUP 제약과 문제 해결](/kr/dbms-v2/tables/lookup/constraints-errors-troubleshooting/) |
| VOLATILE | [VOLATILE 제약과 문제 해결](/kr/dbms-v2/tables/volatile/constraints-errors-troubleshooting/) |

오류가 발생한 경우 전체 SQL, schema, Edition, 서버 버전과 오류 코드를 보존한 뒤 정본의
허용 조건과 비교합니다.

## 9.0 SQL 검증

{{< dbms_since "v9.0.0" >}}

한 요청에 한 문장만 전송합니다. DDL과 DML을 함께 생성할 때는 선행 커밋을 설명합니다. TAG BASETIME에는 DATETIME을 사용하고 NULL 바인드 타입을
명시하세요.

[호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)
