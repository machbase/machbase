---
type: dbms-v2
title: 실행할 SQL 작성과 검증
weight: 80
toc: true
original: /kr/dbms/reference/ai-agent-reference/sql-generation-rules/
description: 사용 가능한 문법, 입력 제약, 예상 행 수를 확인한 후 실제 문장을 조합합니다.
nextstep: reference/ai-agent-reference/sdk-api-selection-rules
---

{{< dbms_since >}}

AI에게 입력 파일과 테이블 정의를 함께 보여 주면 **실행 가능 여부**와 **올바른 열에 값이 들어가는지**를 따로 확인할 수 있습니다.

> Machbase 9.0 Standard에서 온도와 습도를 저장합니다.
> 테이블은 온도, 습도 순이고 CSV는 습도 65, 온도 23 순입니다.
> 두 열 모두 DOUBLE입니다. 데이터를 쓰지 않고 검사하는 SQL과 열을 올바르게 연결하는 방법을 알려 주세요.

이 예에서는 두 숫자의 타입이 같아 순서가 바뀌어도 변환에 성공할 수 있습니다.
비교할 값은 ‘검사 성공’ 메시지와 **온도 23, 습도 65**입니다.
[이름 매핑 실습](/kr/dbms-v2/sql/syntax/validate/#mapping)에서 같은 문제를 재현할 수 있습니다.

## 생성 전 확인

| 확인할 정보 | 답변에 미치는 영향 |
|---|---|
| 서버 버전과 에디션 | [사용 가능한 기능](/kr/dbms-v2/reference/support-scope-constraints/)과 이전 동작을 구별합니다. |
| 데이터베이스, 소유자와 테이블 종류 | 같은 이름의 다른 객체에 실행하지 않도록 대상을 확인합니다. |
| 열 정의와 입력 한두 행 | `machsql`의 `DESC` 또는 SDK에서 얻은 메타데이터로 열 이름·타입·기본값을 대조합니다. |
| 사용 도구와 요청 형태 | `machsql`의 내장 명령, SQL 문장, 드라이버의 매개변수 지정 코드를 구별합니다. |
| 기대 결과 | 행 수와 대표 값을 정하고 NULL과 0을 구분합니다. |

[구문도](/kr/dbms-v2/sql/grammar/)에서 절의 순서를 본 뒤 [문법 사전](/kr/dbms-v2/sql/syntax/)에서
조합 제약까지 확인합니다. 함수가 들어가면 [함수별 인수와 반환 타입](/kr/dbms-v2/sql/functions/)도 읽습니다.

## 생성 규칙

- SQL 키워드·함수·힌트·트랜잭션 동작은 [Machbase SQL 레퍼런스](/kr/dbms-v2/sql/)에서 확인합니다.
- 값은 바인딩할 수 있습니다. 테이블명과 열 이름 같은 식별자는 스키마에서 확인한 이름을 사용합니다.
- 시간이나 거리 범위는 경계값 포함 여부를 정합니다. `DELETE`와 `UPDATE`는 먼저 같은 조건의 SELECT로 대상과 건수를 확인합니다.
- 표시 순서가 필요한 결과는 `ORDER BY`를 명시합니다. 동률인 행의 순서가 중요하면 구별할 수 있는 키도 지정합니다.
- 실습에서는 생성, 확인, 정리를 구분하고 운영 객체와 이름이 겹치면 대상을 다시 확인합니다.

### 파일 열이 바뀌는 경우

{{< dbms_since "v9.0.0" >}}

[매핑 예제](/kr/dbms-v2/sql/syntax/validate/#mapping)의 `ZZ_MAP`과 수정 CSV를 준비한 경우에는
다음 **두 방법 중 하나**로 검사합니다. 파일은 DB 서버에서 읽을 수 있어야 합니다.

**입력 순서가 LABEL, ID로 고정**이라면 대상 열을 그 순서로 나열합니다.

```sql
VALIDATE COPY ZZ_MAP(LABEL, ID)
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true');
```

**헤더 이름으로 대응**시킬 때는 목록을 생략하고 `BY NAME`을 사용합니다.

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true') BY NAME;
```

두 검사는 각각 2건을 통과시키고 실제 입력은 0건입니다.
명시한 대상 열 목록과 `BY NAME`은 한 문장에서 함께 사용할 수 없습니다.
헤더가 업무상 올바른 뜻인지도 [입력 파일의 실제 값](/kr/dbms-v2/files/read/)으로 확인하세요.

## 9.0 SQL 검증

{{< dbms_since "v9.0.0" >}}

1. 드라이버의 SQL 요청 한 번에 문장 하나를 보냅니다. `machsql`은 파일에 여러 문장이 있으면 개별 요청으로 전송합니다.
2. DML과 DDL이 이어지면 [선행 커밋 결과](/kr/dbms-v2/tables/transaction/transaction/#ddl-outcome)를 확인합니다.
   뒤의 문장이 실패해도 앞의 쓰기가 이미 확정되었을 수 있습니다.
3. TAG의 `BASETIME`에는 `DATETIME`을 사용합니다. 바인딩할 NULL의 타입이 문맥에서 결정되지 않으면 타입을 명시합니다.

오류가 발생한 경우 원래 SQL과 테이블 정의, 오류 전문을
[문제 해결](/kr/dbms-v2/troubleshooting/)과 [9.0 호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)에 맞춰 대조하세요.
