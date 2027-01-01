---
type: dbms
title: "파일 반입·반출과 백업 실습"
weight: 80
toc: true
description: "서버의 센서 CSV를 반입하고 다른 STAGE에 백업한 뒤 양쪽 파일을 확인합니다."
nextstep: stage/sdk
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://`는 [machsql PUT·GET](/kr/dbms/reference/command-line-tools/machsql/#transfer-paths)에서 **클라이언트** 경로이고, [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/#paths)에서는 **DB 서버** 경로입니다.

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/)

센서 파일 한 개를 받아 원본을 보관하고 분석용 파일을 준비합니다. **1–3단계**를 마치면 09장에서 같은 파일로 보고서를 만들 수 있습니다.

## 1. 서버에 실습 폴더 준비 {#prepare}

SYS와 기존 사용자 B로 접속합니다. 인스턴스에 SYS 소유의 DATA, LAB_BACKUP, REPORTS가 없어야 합니다. 다른 논리 DB로 바꿔도 이름 충돌은 해결되지 않습니다. [part-01.csv](/assets/dbms/stage/part-01.csv)를 내려받으세요.

DB 서버에서 새 경로를 사용합니다. 서버 프로세스가 import를 읽고 나머지 네 폴더에 읽고 쓸 수 있도록 설정하세요.

```bash
mkdir -p /data/lab/{import,input,backup,export,reports}
cp -n part-01.csv /data/lab/import/
```

## 2. SYS로 위치 등록과 권한 부여 {#register}

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

[06-register.sql](/assets/dbms/stage/06-register.sql)

```sql
CREATE STAGE DATA LOCATION '/data/lab/input' READ WRITE;
CREATE STAGE LAB_BACKUP LOCATION '/data/lab/backup' READ WRITE;
CREATE STAGE REPORTS LOCATION '/data/lab/reports' READ WRITE;
GRANT READ, WRITE ON STAGE DATA TO B;
GRANT READ, WRITE ON STAGE LAB_BACKUP TO B;
GRANT READ, WRITE ON STAGE REPORTS TO B;
GRANT READ ON DIRECTORY '/data/lab/import' TO B;
GRANT COPY ON DIRECTORY '/data/lab/export' TO B;
```

| STAGE | 서버 경로 | 용도 |
|---|---|---|
| `@SYS.DATA` | `/data/lab/input` | 분석할 작업 파일 |
| `@SYS.LAB_BACKUP` | `/data/lab/backup` | 원본과 같은 내용의 복사본 |
| `@SYS.REPORTS` | `/data/lab/reports` | 센서별 평균 보고서 |

`import`와 `export`는 서버의 `file://` URI로 직접 접근하므로 별도로 DIRECTORY 권한을 부여합니다. 이 실습은 같은 서버의 폴더 간 복사입니다. 서버 장애에 대비하려면 LAB_BACKUP을 독립된 저장소에 등록하세요.

## 3. B로 반입하고 백업하기 {#backup}

B로 다시 접속합니다. 세 STAGE 모두 두 권한 값이 1인지 확인하고 한 문장씩 실행하세요. 파일 작업마다 `STATUS`가 `SUCCESS`인지 확인합니다.

[07-backup.sql](/assets/dbms/stage/07-backup.sql)

```sql
SELECT OWNER_NAME, NAME, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES WHERE OWNER_NAME = 'SYS' ORDER BY NAME;
ALTER STAGE SYS.DATA ADD DIRECTORY '2026';
ALTER STAGE SYS.DATA COPY FILE 'file:///data/lab/import/part-01.csv' TO '2026/a.csv';
ALTER STAGE SYS.DATA RENAME FILE '2026/a.csv' TO '2026/sensor.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.DATA/2026/';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'file:///data/lab/export/sensor.csv';
ALTER STAGE SYS.DATA COPY DIRECTORY '2026' TO '@SYS.LAB_BACKUP/2026';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.LAB_BACKUP/2026/';
```

디렉터리를 복사한 결과는 다음과 같습니다.

| OPERATION | SOURCE | TARGET | STATUS | MESSAGE |
|---|---|---|---|---|
| COPY DIRECTORY | `@SYS.DATA/2026` | `@SYS.LAB_BACKUP/2026` | SUCCESS | NULL |

이전 버전의 `machsql`에서는 결과 행 대신 `Altered successfully.`만 보일 수 있습니다. 서버와 같은 버전의 `machsql`로 결과를 확인하세요. 이미 실행한 명령을 반복하기 전에 양쪽 목록을 비교합니다.

두 목록에 `2026/sensor.csv`가 같은 크기로 보여야 합니다. 서버에서 다음 명령으로 원본과 세 복사본의 내용을 비교하세요. 모두 같으면 출력 없이 종료합니다.

```bash
cd /data/lab && cmp import/part-01.csv input/2026/sensor.csv &&
  cmp import/part-01.csv backup/2026/sensor.csv &&
  cmp import/part-01.csv export/sensor.csv
```

여기서 [파일 이동](/kr/dbms/stage/file-actions/)과 [디렉터리 복사](/kr/dbms/stage/directory-actions/)를 연습해도 됩니다. 두 실습은 `2026/sensor.csv`를 유지합니다.

**다음 단계**　[09장에서 센서별 평균을 Parquet로 저장](/kr/dbms/files/stage-analysis/)한 뒤 돌아오세요. 기존 대상이 있으면 덮어쓰지 않으므로 처음부터 다시 실행하지 마세요.

## 4. 실습 후 작업 폴더만 정리 {#cleanup}

백업과 보고서를 확인하고 읽기 작업을 종료합니다. B로 아래 문장을 하나씩 실행하고 오류가 나면 즉시 중단하세요. LAB_BACKUP과 REPORTS는 남습니다.

> **삭제 주의**　아래 SQL은 실제 작업 파일을 삭제합니다. ROLLBACK으로 되돌릴 수 없습니다.

[09-cleanup.sql](/assets/dbms/stage/09-cleanup.sql)

```sql
ALTER STAGE SYS.DATA RENAME DIRECTORY '2026' TO 'archive';
ALTER STAGE SYS.DATA DROP FILE 'archive/sensor.csv';
ALTER STAGE SYS.DATA DROP DIRECTORY 'archive' RESTRICT;
```

## 개인 공간으로 반입·반출 {#personal}

`file://`는 DB 서버를 가리킵니다. 서버에 `/data/import/sensor.csv`와 비어 있는 `/data/export`를 준비하세요. SYS가 실습용으로 새로 부여한 권한만 마지막에 회수합니다.

```sql
-- SYS
GRANT READ ON DIRECTORY '/data/import' TO USER1;
GRANT COPY ON DIRECTORY '/data/export' TO USER1;

-- USER1
ALTER STAGE @~ COPY FILE 'file:///data/import/sensor.csv' TO 'sensor.csv';
ALTER STAGE @~ COPY FILE 'sensor.csv' TO 'file:///data/export/sensor-copy.csv';

-- SYS
REVOKE READ ON DIRECTORY '/data/import' FROM USER1;
REVOKE COPY ON DIRECTORY '/data/export' FROM USER1;
```

서버에서 두 파일을 대조한 뒤 USER1이 실습 사본만 `ALTER STAGE @~ DROP FILE 'sensor.csv';`로 정리합니다.
