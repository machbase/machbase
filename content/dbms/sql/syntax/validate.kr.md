---
type: dbms
title: VALIDATE
weight: 233
toc: true
description: 테이블을 변경하기 전에 파일이나 SELECT 결과에서 읽을 수 없는 값과 대상 제약 위반을 찾습니다.
aliases:
  - /dbms/reference/sql/syntax/validate/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 검사할 **입력 형태**를 먼저 정합니다. 두 구문 모두 테이블에 쓰지 않고
검사 요약 한 행을 반환합니다. 실행 전 대상 테이블과 원본에 접근할 권한을 확인하세요.

| 입력 | 사용할 문장 | 열 이름으로 맞출 때 |
|---|---|---|
| 파일 원본을 그대로 사용 | [VALIDATE COPY](#rail-validate-copy) | 마지막 파일 옵션 뒤에 `BY NAME` |
| SELECT 결과, 필터, 열 변환, 조인, 집계 | [VALIDATE INSERT](#rail-validate-select) | 대상 테이블 뒤, SELECT 앞에 `BY NAME` |

{{< sql_syntax name="validate-copy" >}}

`VALIDATE COPY`에서도 [공유 파일](/kr/dbms/files/stage/quick-start/#load)의 READ와 대상 테이블의 INSERT 권한을 확인합니다. 검증은 행을 삽입하지 않으며 실제 COPY는 원본과 권한을 다시 확인합니다.

{{< sql_syntax name="validate-select" >}}

```text
VALIDATE COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]

VALIDATE INSERT INTO table_name [METADATA] [(column_list) | BY NAME]
SELECT ...
[ON ERROR STOP | ON ERROR IGNORE]
```

[대상 INSERT 권한과 원본 읽기 권한](/kr/dbms/operations/security/privileges/#load-permissions)이 필요합니다.
구문 오류, 잘못된 열 매핑이나 권한 오류는 실행 전에 실패할 수 있어 행별 오류로 수집되지 않습니다.
`INSERT ... VALUES`에는 적용되지 않습니다.
WHERE, JOIN, GROUP BY, LIMIT을 거친 SELECT 출력만 대상 검사를 받습니다.
검증은 키를 예약하지 않으며 파일과 대상이 바뀌면 실제 적재 결과도 달라질 수 있습니다.

## 오류 처리 선택 {#policy}

예를 들어 CSV의 `bad`를 LONG으로 읽을 수 없는 경우는 읽기 오류이고,
입력 ID가 이미 대상에 존재하는 경우는 대상 오류입니다. 두 단계의 정책을 각각 선택합니다.
표의 —는 옵션 생략입니다.

{{< dbms-lab "validate" "센서 파일에서 오류 행을 고쳐 다시 적재하기" >}}

[파일 검사부터 오류 행 재처리까지 따라 하기](/kr/dbms/ingestion/validate-load/)

| 실행 | READ | ON ERROR | 동작 |
|---|---|---|---|
| VALIDATE | — | — | 양쪽 오류 수집, 저장 0건 |
| VALIDATE | `on_error=error` | STOP | 첫 오류에서 중단 |
| LOAD | — | — | 첫 오류에서 중단 |
| LOAD | `on_error=skip` | — | 읽기 오류만 건너뜀. 새 세션 진단 없음 |
| LOAD | — | IGNORE | 대상 오류만 수집, 읽기 오류에서 중단 |
| LOAD | `on_error=skip` | IGNORE | 양쪽 오류 수집, 정상 행 저장 |

LOAD는 `VALIDATE`를 생략한 실제 적재를 뜻합니다.
`ON ERROR STOP`은 대상 오류에 적용됩니다.
레코드 경계가 모호한 인용 오류, 파일 접근 실패, SELECT 식 평가 실패, 메모리 부족 및 취소는 문장을 중단할 수 있습니다.
다른 형식은 해당 READ 규칙을 따릅니다.

## 열 순서와 이름으로 매핑하기 {#mapping}

온도와 습도가 모두 DOUBLE이면 순서가 바뀌어도 타입 검사를 통과합니다.
테이블이 온도, 습도 순이고 입력이 습도 65, 온도 23 순이면 위치순으로는 온도가 65가 됩니다.
`BY NAME`을 사용하면 온도는 23입니다.

[수정 CSV](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv)를 `/srv/dfq/`에 둡니다.
빈 실습 스키마에서 아래 세 검사는 모두 2건이 통과합니다.
[실습 SQL](/assets/dbms-9.0/dfq/validation/mapping.sql)은 다음 트랜잭션과 미리보기 예제도 포함합니다.

```sql
CREATE TRANSACTION TABLE ZZ_MAP (ID LONG PRIMARY KEY, LABEL VARCHAR(4));

VALIDATE COPY ZZ_MAP(LABEL, ID)
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true');

VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors-fixed.csv' FORMAT CSV
WITH ('header=true') BY NAME;

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT * FROM READ('/srv/dfq/sensors-fixed.csv', 'format=csv', 'header=true');
```

- 위치순이 기본입니다. 명시적 대상 열 목록과 `BY NAME`은 함께 지정할 수 없습니다. 생략한 대상 열은 기존 INSERT의 DEFAULT, NULL, 자동증가 규칙을 따릅니다.
- 헤더가 없거나 계산식이면 `AS`로 이름을 지정합니다. 자동 생성된 헤더 이름, 중복 이름, 대상에 없는 이름으로 매핑이 실패하면 IGNORE로 건너뛸 수 없습니다.

```sql
CREATE TRANSACTION TABLE ZZ_SOURCE (
    SEQ INTEGER PRIMARY KEY,
    DEVICE_NO LONG,
    NOTE VARCHAR(16)
);

INSERT INTO ZZ_SOURCE VALUES (1, 10, 'ok');
INSERT INTO ZZ_SOURCE VALUES (2, 10, 'new');
INSERT INTO ZZ_SOURCE VALUES (3, 11, 'longer');

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE
ORDER BY SEQ;

SELECT SELECT_ROW, COLUMN_NAME, REASON,
       DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

첫 행이 통과하고 두 번째는 ID 중복, 세 번째는 LABEL 길이 초과입니다. 한 행에서는 처음 발견한 오류만 기록하므로 수정 후 다시 검사합니다.

## 대상별 검사 범위 {#targets}

- TRANSACTION — PK, 복합 UNIQUE, JSON 경로 UNIQUE를 검사합니다. 생략한 자동증가 값은 예측하지 않습니다.
- LOOKUP, VOLATILE — 기존 키와 입력 내 중복을 확인합니다. IGNORE로 기존 값을 덮어쓰지 않습니다.
- LOG — 타입, 길이와 저장 가능한 값을 확인합니다. 재입력 시 중복을 직접 확인합니다.
- TAG — 같은 이름의 반복 측정은 허용합니다. 상하한과 신규 태그 조건을 검사하되 태그를 등록하지 않습니다. `METADATA`를 지정하면 이름 중복과 상하한을 검사합니다.

## 반영 상태 확인 {#apply}

검증이 끝나면 다음 14개 컬럼을 한 행으로 반환합니다.

```text
EXECUTION_ID, EXECUTION_MODE, OPERATION, TARGET_TABLE, STATUS, APPLY_STATUS,
SELECT_ROWS, VALID_ROWS, READ_REJECTED, TARGET_REJECTED, REJECTED_ROWS,
INSERTED_ROWS, STORED_ERRORS, OMITTED_ERRORS
```

`SELECT_ROWS`는 읽기에 성공해 대상으로 넘어온 출력 행 수입니다.
`REJECTED_ROWS`는 읽기 거부와 대상 거부의 합입니다. `VALID_ROWS`가 양수여도
`VALIDATE`에서는 `INSERTED_ROWS`가 0입니다.

실제 적재에서는 삽입 건수를 확인하고 `ON ERROR IGNORE`를 썼다면 같은 연결에서 [진단 뷰](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors)를 확인합니다.

| STATUS | 처리 결과 |
|---|---|
| VALID / INVALID | 검증 완료, 거부 없음 / 거부 있음. 입력 0건도 VALID 가능 |
| SUCCESS / PARTIAL_SUCCESS / ALL_REJECTED | 전체 성공 / 일부 성공 / 전부 거부 |
| FAILED | 중단. SQL 오류와 FATAL_MESSAGE 확인 |

| APPLY_STATUS | 실제 저장 상태 |
|---|---|
| NOT_APPLIED | 검증만 수행 |
| COMMITTED / PENDING_COMMIT / ROLLED_BACK | 확정 / 명시적 트랜잭션에서 확정 대기 / 취소 |
| APPLIED / PARTIAL / UNKNOWN | 정상 행 반영 / 중단 전 일부 반영 / 대상 직접 확인 필요 |

### 검사 후 실제 적재와 취소 비교

위 예제의 비어 있는 ZZ_MAP과 ZZ_SOURCE로 실행합니다. 지금부터 `VALIDATE`를 생략하므로
실제 변경이 발생합니다. 같은 실습 연결에서 문장별로 실행하고 마지막에 롤백합니다.
결과는 1건 확정 대기, 2건 거부이며 취소 후 ZZ_MAP은 0행입니다.

```sql
BEGIN;

INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE
ORDER BY SEQ
ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;
SELECT ID, LABEL FROM ZZ_MAP ORDER BY ID;

ROLLBACK;

SELECT COUNT(*) FROM ZZ_MAP;
```

진단은 문장 종료 시점의 기록입니다.
이후 COMMIT이나 ROLLBACK으로 갱신되지 않습니다.
중단 전에 `INSERTED_ROWS`가 1이어도 TRANSACTION의 ROLLED_BACK이면 0건, LOG의 PARTIAL이면 1건이 남습니다.
재시도 전에 대상을 조회하세요.

일반 적재나 `ON ERROR STOP` 뒤에는 이전 검증 정보가 남아 있을 수 있습니다. 현재 대상,
실행 모드와 실행 번호를 확인하세요. [앱의 연결 관리](/kr/dbms/files/read/clients/#validate-client) ·
[오류 값 미리보기와 초기화](/kr/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)
