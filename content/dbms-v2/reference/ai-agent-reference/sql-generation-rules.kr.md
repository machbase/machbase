---
type: dbms-v2
title: 실행할 SQL 작성과 검증
weight: 80
toc: true
original: /kr/dbms/reference/ai-agent-reference/sql-generation-rules/
description: 사용 가능한 문법, 입력 제약, 예상 행 수를 확인한 후 실제 문장을 조합합니다.
---

[구문도](/kr/dbms-v2/sql/grammar/)에서 선택 경로를 확인한 후 같은 페이지에서 조합 제약까지 읽습니다. 예를 들어 COPY의 대상 열 목록과 BY NAME을 동시에 사용하면 안 됩니다.

[이름 매핑 실습](/kr/dbms-v2/sql/syntax/validate/#mapping)

{{< dbms_since >}}

AI가 SQL을 생성할 때 적용할 검증 순서입니다. 실제 문법은
[SQL 레퍼런스](/kr/dbms-v2/sql/)가 정본입니다.

## 생성 전 확인

1. 서버 버전과 Edition을 확인합니다.
2. 대상 database, owner, 테이블 타입과 `DESC` 결과를 확인합니다.
3. [SQL 문법 사전](/kr/dbms-v2/sql/syntax/)에서 statement 형식을 확인합니다.
4. [함수 사전](/kr/dbms-v2/sql/functions/)에서 인자와 반환 타입을 확인합니다.
5. [지원 범위](/kr/dbms-v2/reference/support-scope-constraints/)에서 Edition과 테이블 제약을 확인합니다.

## 생성 규칙

- 다른 DBMS의 keyword, 함수, hint나 transaction 동작을 추측해 사용하지 않습니다.
- identifier를 parameter marker로 대체하지 않습니다.
- 시간과 거리 범위, DELETE와 UPDATE는 예상 대상 행을 먼저 조회할 수 있게 작성합니다.
- 결과 순서가 필요하면 `ORDER BY`를 명시합니다.
- 변경 예제에는 결과 확인과 cleanup을 포함합니다.

오류가 발생하면 문법을 임의로 변형하지 말고 전체 오류와 schema를
[문제 해결](/kr/dbms-v2/troubleshooting/) 절차로 확인합니다.

## 9.0 SQL 검증

{{< dbms_since "v9.0.0" >}}

한 요청에 한 문장만 전송합니다. DDL과 DML을 함께 생성할 때는 선행 커밋을 설명합니다. TAG BASETIME에는 DATETIME을 사용하고 NULL 바인드 타입을
명시하세요.

[호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)
