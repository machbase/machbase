---
type: dbms
title: 적재 전 검증과 오류 행 재처리
weight: 60
toc: true
description: 입력 파일의 다섯 행 중 두 건을 먼저 저장하고, 잘못된 두 행을 고친 뒤 중복 한 건을 제외합니다.
aliases:
  - /dbms/dfq/validate-load/
---

{{< dbms_since "v9.0.0" >}}

공유 파일도 같은 연결에서 `VALIDATE COPY` 실행 직후 `V$INSERT_RESULT`와 `V$INSERT_ERRORS`를 확인합니다. [STAGE 입력 3행 검증과 적재](/kr/dbms/files/stage/quick-start/#load)에서 유효 행과 실제 삽입 행의 차이를 비교하세요.

먼저 아래 그림에서 검증과 적재를 차례로 선택해 보세요. 같은 파일을 읽어도 실제로 쓴 행 수가 다릅니다.

{{< dbms-lab "validate" "오류 단계별 행 수 비교" >}}

> 파일을 실행할 때는 한 연결을 유지합니다. 다른 연결에서 `V$INSERT_ERRORS`를 읽으면 이전 검사의 오류가 보이지 않습니다.
> 독립적인 `machsql -f` 호출을 반복하는 대신 같은 세션에서 진단까지 마치세요.

빈 실습 스키마에서 같은 연결로 실행합니다.
CSV를 서버가 읽을 수 있는 디렉터리에 두고 SQL의 `/srv/dfq/`를 실제 경로로 바꾸세요.
검사에도 파일 읽기 권한과 대상 INSERT 권한이 필요합니다.

[sensors.csv](/assets/dbms-9.0/dfq/validation/sensors.csv) · [sensors-fixed.csv](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv) · [validate.sql](/assets/dbms-9.0/dfq/validation/validate.sql) · [load.sql](/assets/dbms-9.0/dfq/validation/load.sql)

## 1. 입력 파일 준비 {#prepare}

[CSV 오류 찾기](/kr/dbms/cookbook/validate-csv/)에서 이미 검사했다면 아래 1~3단계를 건너뛰고
같은 연결에서 [4단계](#load)로 이동합니다.

처음 실습한다면 `validate.sql`로 실습 테이블을 만들고 검사합니다.
`load.sql`은 4단계부터 한 문장씩 실행합니다.
두 파일은 아래 SQL을 모은 것이므로 같은 단계를 두 번 실행하지 마세요.

```csv
label,id
ok,1
longer,2
abc,bad
ok,1
z,3
```

파일은 LABEL, ID 순서이고 테이블은 ID, LABEL 순서입니다.
`BY NAME`으로 헤더에 맞춥니다.
자동 추론은 `bad` 때문에 ID를 문자열로 판단할 수 있으므로 LONG으로 지정합니다.

```sql
CREATE TRANSACTION TABLE ZZ_SENSOR (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(4)
);
```

## 2. 데이터를 쓰지 않고 검사 {#validate}

```sql
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT COUNT(*) FROM ZZ_SENSOR;
```

검증 결과 한 행에서 다음 항목을 확인합니다. 대상 테이블은 0행입니다.

| STATUS | APPLY_STATUS | READ_REJECTED | SELECT_ROWS | TARGET_REJECTED | VALID_ROWS | REJECTED_ROWS | INSERTED_ROWS |
|---|---|---:|---:|---:|---:|---:|---:|
| INVALID | NOT_APPLIED | 1 | 4 | 2 | 2 | 3 | 0 |

## 3. 고칠 행 찾기 {#locate}

```sql
SELECT ERROR_NO, ERROR_STAGE, SOURCE_ROW, START_LINE, SELECT_ROW,
       COLUMN_NAME, REASON, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
ORDER BY ERROR_NO;
```

| START_LINE | SOURCE_ROW | SELECT_ROW | ERROR_STAGE | REASON |
|---:|---:|---:|---|---|
| 3 | 1 | 2 | CONVERT | VALUE_TOO_LONG |
| 4 | 2 | NULL | READ | INVALID_NUMBER |
| 5 | 3 | 3 | INSERT | DUPLICATE_KEY |

- 3행의 `longer`는 6바이트입니다. LABEL은 4바이트까지 저장합니다.
- 4행의 `bad`는 LONG으로 읽을 수 없어 SELECT 결과에 포함되지 않습니다.
- 5행의 ID 1은 2행과 중복입니다. `DUPLICATE_SOURCE=INPUT`, `CONFLICT_SELECT_ROW=1`은 첫 번째 정상 입력과의 충돌입니다. `TARGET`이면 대상에 이미 키가 있습니다.

원인별 건수도 확인합니다. 다음 검사나 오류 수집 적재 전에 필요한 상세 정보를 저장하세요.

```sql
SELECT ERROR_STAGE, COLUMN_NAME, REASON, ERROR_COUNT
FROM V$INSERT_ERROR_SUMMARY
ORDER BY ERROR_COUNT DESC, REASON;
```

## 4. 정상 행만 먼저 적재 {#load}

**여기부터 실제 데이터를 씁니다.** 부분 적재를 허용할 때만 실행하세요.
`on_error=skip`은 CSV 읽기 오류를, `ON ERROR IGNORE`는 대상 행 오류를 건너뜁니다.

```sql
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR', 'on_error=skip')
BY NAME ON ERROR IGNORE;

SELECT STATUS, APPLY_STATUS, SELECT_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS, REJECTED_ROWS
FROM V$INSERT_RESULT;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
```

자동 커밋에서는 `PARTIAL_SUCCESS`, `COMMITTED`입니다. ID 1과 3만 저장되고 3건은 거부됩니다.

## 5. 수정한 두 행 재검사 {#retry}

원본에서 올바른 ID가 4임을 확인했다고 가정합니다. ID 2의 값도 수정하고 중복 행은 제외합니다. 다음은 `sensors-fixed.csv`입니다.

```csv
label,id
long,2
abc,4
```

```sql
VALIDATE COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

`STATUS=VALID`, `VALID_ROWS=2`, `REJECTED_ROWS=0`을 확인한 후 진행합니다.

## 6. 수정 파일 적재 및 대조 {#verify}

```sql
COPY ZZ_SENSOR
FROM FILE '/srv/dfq/sensors-fixed.csv'
FORMAT CSV
WITH ('header=true', 'auto_detect=false',
      'type.id=LONG', 'type.label=VARCHAR')
BY NAME;

SELECT ID, LABEL FROM ZZ_SENSOR ORDER BY ID;
```

| ID | LABEL |
|---:|---|
| 1 | ok |
| 2 | long |
| 3 | z |
| 4 | abc |

마지막 기본 적재 후 `V$INSERT_RESULT`에는 5단계의 검사 결과가 남습니다.
실제 반영은 삽입 건수와 대상 조회로 확인합니다.
LOG와 TAG에 원본을 다시 넣으면 관측값이 중복될 수 있습니다.

## 실습을 마친 뒤 {#cleanup}

결과를 대조한 뒤 이 실습에서 직접 만든 테이블만 삭제하세요. 파일이 남아 있어도 테이블을
다시 만든 뒤 적재하면 새로운 실습을 시작할 수 있습니다.

```sql
DROP TABLE ZZ_SENSOR;
```

[VALIDATE](/kr/dbms/sql/syntax/validate/) · [COPY FROM](/kr/dbms/sql/syntax/copy-syntax/#copy-from) · [V$INSERT_ERRORS](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors) · [CSV](/kr/dbms/files/read/formats/csv/#empty-load)
