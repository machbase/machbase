---
type: dbms
title: "첫 번째 STAGE 실습"
weight: 10
toc: true
description: "CSV 3행을 공유하고 센서별 평균 2행을 Parquet로 반출합니다. 이력이 필요하면 TAG 테이블에 적재합니다."
nextstep: stage/manage
aliases:
  - /dbms/files/stage/quick-start/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-path "실습 순서" "SYS가 위치 공유" "ANALYST가 조회" "M1 · 22.0 / M2 · 25.0" "avg.parquet 저장" >}}

같은 논리 DB에서 SYS와 기존 사용자 ANALYST로 각각 접속합니다. 이름이 겹치지 않는 실습 DB에서 시작하세요. 본문과 같은 SQL 파일을 단계별로 제공합니다.

## 1. 서버에 원본 준비 {#prepare}

서버 관리자가 [part-01.csv](/assets/dbms/stage/part-01.csv)를 **DB 서버**에 저장합니다. 두 디렉터리를 미리 만들고 서버 실행 계정의
권한을 확인하세요. 경로를 바꾸면 2단계의 `LOCATION` 두 곳만 수정합니다.

| 서버 경로 | 준비할 내용 |
|---|---|
| `/data/factory/plc` | `part-01.csv`를 두고 파일 읽기와 목록 조회 허용 |
| `/data/reports` | 비어 있는 출력 폴더에 파일 생성과 읽기 허용 |

```csv
NAME,TIME,VALUE
M1,2026-12-20T00:00:00.123456789Z,21.5
M1,2026-12-20T00:01:00.000000001Z,22.5
M2,2026-12-20T00:00:00Z,25.0
```

## 2. SYS로 두 위치 공유 {#register}

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

[01-register.sql](/assets/dbms/stage/01-register.sql) · SYS

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc' READ ONLY;
CREATE STAGE REPORTS LOCATION '/data/reports' READ WRITE;
GRANT READ ON STAGE PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE REPORTS TO ANALYST;
```

입력 위치는 읽기 전용입니다. REPORTS에는 작성한 보고서를 다시 읽어 확인할 수 있도록 두 권한을 부여합니다.

## 3. ANALYST로 목록과 데이터 확인 {#read}

[02-read.sql](/assets/dbms/stage/02-read.sql) · ANALYST

```sql
SHOW STAGES;
DESC STAGE SYS.PLC_DATA;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 100;
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.PLC_DATA/' ORDER BY RELATIVE_PATH;
```

`LIST STAGE`는 접두어가 맞는 하위 파일 전체를 대상으로 합니다. 마지막 `SELECT`는 폴더를 포함한 첫 단계만 보여 줍니다. `part-01.csv`의
`ENTRY_TYPE`은 `FILE`입니다. [폴더별 비교](/kr/dbms/stage/listing/#browse)

`SHOW STAGES`에서 다음 열을 비교합니다. `DESC`의 `LOCATION`과 `PROFILE`은 권한만 받은 사용자에게 표시되지 않습니다. `machsql -f`에서 `LIST` 결과가 표시되지 않으면 마지막 `SELECT`의 `RELATIVE_PATH`에서 `part-01.csv`를 확인하세요.

| OWNER_NAME | NAME | ACCESS_MODE | CAN_READ | CAN_WRITE |
|---|---|---|---:|---:|
| SYS | PLC_DATA | READ ONLY | 1 | 0 |
| SYS | REPORTS | READ WRITE | 1 | 1 |

```sql
SELECT COLUMN_NAME, SQL_TYPE
FROM READ('@SYS.PLC_DATA/part-01.csv',
          'header=true', 'mode=inspect', 'view=columns')
ORDER BY COLUMN_ORDINAL;

SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 10;
```

`header=true`로 첫 줄을 열 이름으로 사용합니다. 실습 파일에서는 `NAME`은 VARCHAR, `TIME`은 DATETIME, `VALUE`는 DOUBLE로 판정되며
두 번째 조회가 3행을 반환합니다.

```sql
SELECT NAME, COUNT(*) AS N, AVG(VALUE) AS AVG_VALUE
FROM READ('@SYS.PLC_DATA/part-01.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME
ORDER BY NAME;
```

| NAME | N | AVG_VALUE |
|---|---:|---:|
| M1 | 2 | 22.0 |
| M2 | 1 | 25.0 |

M1의 두 값 21.5와 22.5를 평균하면 22.0입니다. **보고서만 필요하면 [5단계](#export)로 이동**하세요.

## 4. 선택 실습 · 원본을 TAG 테이블에 보관 {#load}

ANALYST에게 테이블 생성 권한이 필요합니다. [03-validate.sql](/assets/dbms/stage/03-validate.sql)은 빈 테이블을 만들고 열 이름
기준으로 검증합니다. 테이블은 한 번만 생성하세요.

```sql
CREATE TAG TABLE PLC_HISTORY (
    NAME VARCHAR(80) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);

VALIDATE COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;

SELECT STATUS, APPLY_STATUS, VALID_ROWS, READ_REJECTED,
       TARGET_REJECTED, INSERTED_ROWS
FROM V$INSERT_RESULT;
```

| 확인할 열 | 값 | 해석 |
|---|---|---|
| `STATUS` | `VALID` | 검증 통과 |
| `APPLY_STATUS` | `NOT_APPLIED` | 검증만 실행 |
| `VALID_ROWS` | 3 | 유효한 행 |
| `READ_REJECTED` | 0 | 읽기 단계에서 거부된 행 |
| `TARGET_REJECTED` | 0 | 대상 제약에 맞지 않는 행 |
| `INSERTED_ROWS` | 0 | 실제 삽입한 행 |

검증만 했으므로 삽입 건수는 0입니다. 거부된 행이 있으면 **같은 연결**에서 다음 쿼리로 원인을 찾고
[오류를 수정한 뒤 재검증](/kr/dbms/ingestion/validate-load/)하세요.

```sql
SELECT ERROR_STAGE, SELECT_ROW, REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

결과를 확인한 뒤 [04-load.sql](/assets/dbms/stage/04-load.sql)을 **한 번만** 실행하세요. 실제 적재 시 파일과 권한을 다시 확인합니다.
같은 파일을 반복 적재하면 중복 행이나 키 충돌이 생길 수 있습니다.

```sql
COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;

EXEC TABLE_FLUSH(PLC_HISTORY);
SELECT NAME, TO_TIMESTAMP(TIME) AS NS, VALUE
FROM PLC_HISTORY ORDER BY NAME, TIME;
```

| NAME | NS | VALUE |
|---|---:|---:|
| M1 | 1797724800123456789 | 21.5 |
| M1 | 1797724860000000001 | 22.5 |
| M2 | 1797724800000000000 | 25.0 |

두 번째 M1 행의 마지막 1은 정각에서 1나노초 지난 시각을 나타냅니다.

## 5. 평균을 Parquet로 반출하고 다시 읽기 {#export}

[05-export.sql](/assets/dbms/stage/05-export.sql) · ANALYST

```sql
COPY (
    SELECT NAME, AVG(VALUE) AS AVG_VALUE
    FROM READ('@SYS.PLC_DATA/part-01.csv',
              'header=true', 'type.VALUE=DOUBLE')
    GROUP BY NAME
) TO FILE '@SYS.REPORTS/avg.parquet' FORMAT PARQUET;

SELECT * FROM READ('@SYS.REPORTS/avg.parquet') ORDER BY NAME;
```

`/data/reports/avg.parquet`에서 M1 22.0과 M2 25.0, 총 2행을 확인합니다. 기존 파일은 덮어쓰지 않습니다. 재실행할 때는 두 경로에 같은 새 이름을 쓰세요.

Parquet를 지원하지 않는 빌드라면 출력과 조회 경로를 `@SYS.REPORTS/avg.csv`로 바꾸고 `FORMAT CSV`를 사용하세요.

## 6. 심화 실습 · 적재를 취소하거나 확정하기 {#transaction}

ANALYST의 같은 연결에서 실행합니다. `part-01.csv`는 세 시각이 모두 달라 TIME을 기본 키로 쓸 수 있습니다. 여러 센서가 같은 시각을 기록하는 데이터에는 다른 키를 선택하세요.

```sql
CREATE TRANSACTION TABLE PLC_TX (
    TIME DATETIME PRIMARY KEY, NAME VARCHAR(80), VALUE DOUBLE
);

BEGIN;
SAVEPOINT before_copy;
VALIDATE COPY PLC_TX FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;
SELECT COUNT(*) FROM PLC_TX;
```

검증 직후에는 0행입니다. 아래 두 문장을 실행하면 현재 연결에서 3행이 보입니다.

```sql
COPY PLC_TX FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH (
    'header=true', 'auto_detect=false',
    'type.NAME=VARCHAR', 'type.TIME=DATETIME', 'type.VALUE=DOUBLE'
) BY NAME;
SELECT NAME, TO_TIMESTAMP(TIME) AS NS, VALUE FROM PLC_TX ORDER BY TIME;
```

| 원하는 결과 | 다음에 실행할 문장 |
|---|---|
| 3행을 확정하고 다른 연결에서도 조회 | `COMMIT;` |
| 이번 적재만 취소하고 0행인지 확인 | `ROLLBACK TO SAVEPOINT before_copy;` 후 `SELECT COUNT(*) FROM PLC_TX;` |
| 트랜잭션 전체 취소 | `ROLLBACK;` |

저장점으로 돌아갔다면 `ROLLBACK;`으로 트랜잭션을 끝내세요. 기본 키나 UNIQUE 위반 시 기본 동작은 해당 COPY에서 먼저 넣은 행까지 취소합니다.
`ON ERROR IGNORE`로 적재한 정상 행도 커밋 전에는 취소할 수 있습니다. 검토 중에는 암묵적 커밋을 일으키는 DDL을 실행하지 마세요.

## 7. 실습 정리 {#cleanup}

[여러 파일 실습](/kr/dbms/stage/listing/#pages)을 계속하려면 등록을 유지하세요. 모든 실습이 끝나면 SYS가 **이번에 만든 STAGE만** 해제합니다.

```sql
DROP STAGE IF EXISTS REPORTS;
DROP STAGE IF EXISTS PLC_DATA;
```

원본 CSV, 보고서, `PLC_HISTORY`와 `PLC_TX`는 남습니다. 필요 없으면 각 소유자가 실습용 테이블과 파일을 별도로 정리하세요.
