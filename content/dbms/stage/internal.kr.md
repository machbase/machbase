---
type: dbms
title: "공유 공간 · INTERNAL STAGE"
weight: 5
toc: true
description: "USER1이 만든 파일 두 개를 USER2가 읽고 한 페이지씩 조회합니다."
nextstep: stage/manage
---

{{< dbms_since "v9.0.0" >}} Standard Edition

팀원이 다른 PC에서 파일을 받으려면 [SYS와 ALICE의 전송 예제](/kr/dbms/stage/transfer/#share)를 확인하세요.

## 1. USER1이 공유 공간 만들기 {#create}

[개인 폴더 실습](/kr/dbms/stage/personal/)을 마친 USER1과 기존 계정 USER2가 필요합니다. `SHOW STAGES`에서 USER1 소유의 REPORTS가 없는지 먼저 확인합니다.

[12-share.sql](/assets/dbms/stage/12-share.sql)

```sql
CREATE STAGE REPORTS;
ALTER STAGE REPORTS COPY FILE '@~/archive/part-01.csv' TO 'part-01.csv';
COPY (SELECT CAST(43 AS LONG) AS ID) TO FILE '@REPORTS/part-02.csv' FORMAT CSV;
GRANT READ ON STAGE REPORTS TO USER2;
```

`LOCATION`을 생략하면 서버가 위치를 관리하며 기본 모드는 `READ WRITE`입니다. 첫 파일은 독립적인 복사본입니다. 이후 개인 파일을 바꿔도 공유 파일은 그대로입니다.

## 2. USER2가 파일 확인과 페이지 이동 {#read}

[13-shared-read.sql](/assets/dbms/stage/13-shared-read.sql)

```sql
SHOW STAGES;
DESC STAGE USER1.REPORTS;
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@USER1.REPORTS/' ORDER BY RELATIVE_PATH;
SELECT ID FROM READ('@USER1.REPORTS/part-01.csv', 'header=true');

SELECT RELATIVE_PATH, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM '@USER1.REPORTS/'
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 1;

SELECT COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM '@USER1.REPORTS/' WHERE ENTRY_TYPE = 'FILE';
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| part-01.csv | FILE | 8 |
| part-02.csv | FILE | 8 |

첫 파일의 ID는 42입니다. 첫 페이지의 마지막 경로를 `>`로 제외하면 `part-02.csv` 한 건이 남습니다. 합계는 2개, 16바이트입니다. USER2는 읽을 수만 있습니다.

## 3. USER1이 적재 전 검증하기 (선택) {#load}

쓰기 가능한 DB에서 테이블 생성 권한이 있고 STAGE_DEMO가 없을 때만 실행합니다. 첫 COUNT는 0이고 실제 적재 후 ID는 42입니다.

```sql
CREATE TRANSACTION TABLE STAGE_DEMO (ID LONG PRIMARY KEY);
VALIDATE COPY STAGE_DEMO FROM FILE '@REPORTS/part-01.csv' FORMAT CSV WITH ('header=true') BY NAME;
SELECT COUNT(*) FROM STAGE_DEMO;
COPY STAGE_DEMO FROM FILE '@REPORTS/part-01.csv' FORMAT CSV WITH ('header=true') BY NAME;
SELECT ID FROM STAGE_DEMO;
```

[개인 폴더 전체를 복사하는 실습](/kr/dbms/stage/directory-actions/#personal-tree)도 진행하려면 정리 전에 실행하세요.

## 4. USER1이 접근 회수 후 정리 {#cleanup}

```sql
ALTER STAGE REPORTS SET READ ONLY;
REVOKE READ ON STAGE REPORTS FROM USER2;
ALTER STAGE REPORTS SET READ WRITE;
```

USER2가 다시 읽으면 `ACCESS_DENIED`가 발생합니다. 모드를 되돌려도 회수한 권한은 복원되지 않습니다.

> **삭제 주의**　아래 작업은 실습 파일만 대상으로 실행하세요. 파일은 ROLLBACK으로 복구할 수 없습니다.

```sql
ALTER STAGE REPORTS DROP FILE 'part-01.csv';
ALTER STAGE REPORTS DROP FILE 'part-02.csv';
DROP STAGE REPORTS;
ALTER STAGE @~ DROP FILE 'archive/part-01.csv';
ALTER STAGE @~ DROP DIRECTORY 'archive';
-- DROP TABLE STAGE_DEMO;
```

3단계에서 만든 테이블만 마지막 줄의 주석을 풀어 삭제하세요. 비어 있지 않은 Internal은 기본 DROP이 실패합니다. `DROP STAGE REPORTS CASCADE`는 **모든 파일과 폴더까지 삭제**합니다.
