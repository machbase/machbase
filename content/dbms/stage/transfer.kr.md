---
type: dbms
title: "내 PC의 파일 올리고 내려받기 · PUT/GET"
weight: 2
toc: true
description: "machsql에서 CSV를 개인 공간으로 보내고 두 행을 조회한 뒤 다운로드해 원본과 비교합니다."
nextstep: stage/personal
---

{{< dbms_since "v9.0.0" >}} Standard Edition

PC에서 실행한 **machsql**로 파일을 주고받습니다. DB 서버의 OS 계정이나 공유 폴더는 필요 없습니다. `PUT`은 파일을 올리고 `GET`은 내려받습니다. 양쪽 모두 원본을 남깁니다.

{{< dbms-path "CSV 왕복" "내 PC · sensor.csv" "PUT → @~/inbox/" "SELECT · READ" "GET → sensor-copy.csv" >}}

> [전송을 지원하는 서버와 클라이언트](/kr/dbms/stage/transfer-errors/#support)가 필요합니다. 프로그램에서는 [SDK 전송 API](/kr/dbms/connect/stage-transfer/)를 사용하세요. **기존 대상은 덮어쓰지 않습니다.**

## 1. PC에 CSV 준비 {#prepare}

[sensor.csv](/assets/dbms/stage/transfer/sensor.csv)

```csv
DEVICE,TEMP_C
pump01,21.5
pump02,23.0
```

[stage-transfer-examples.zip](/assets/dbms/stage/transfer/stage-transfer-examples.zip)

빈 작업 폴더에 ZIP을 풀고 `sensor.csv`가 있는 위치에서 터미널을 엽니다. 개인 공간의 `inbox/sensor.csv`와 PC의 `sensor-copy.csv`가 모두 없는지 확인하세요.

## 2. 업로드 → 조회 → 다운로드 {#roundtrip}

터미널에서 아래 명령으로 파일 전체를 실행하거나, 접속한 machsql 창에서 그 아래 문장을 한 줄씩 실행합니다. **한 방법만** 선택하세요. 주소·포트·계정은 환경에 맞게 바꿉니다.

`MACHBASE_CONNECTION_STRING`이 설정돼 있다면 먼저 접속 계정을 확인하세요. `.msql`은 이 자료에서 machsql 전용 명령이 들어 있는 파일에 붙인 확장자입니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 01-put-get.msql
```

[01-put-get.msql](/assets/dbms/stage/transfer/01-put-get.msql)

```text
ALTER STAGE @~ ADD DIRECTORY IF NOT EXISTS 'inbox';
PUT ./sensor.csv @~/inbox/sensor.csv;

SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@~/inbox/' ORDER BY RELATIVE_PATH;

SELECT DEVICE, TEMP_C
FROM READ('@~/inbox/sensor.csv', 'header=true', 'type.TEMP_C=DOUBLE')
ORDER BY DEVICE;

GET @~/inbox/sensor.csv ./sensor-copy.csv;
```

`@~`는 접속한 사용자의 개인 공간입니다. `PUT`이 폴더를 자동으로 만들지 않으므로 먼저 `inbox`를 준비합니다. 목록은 파일 하나, `READ`는 측정값 두 행을 반환합니다.

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| inbox/sensor.csv | FILE | 38 |

| DEVICE | TEMP_C |
|---|---:|
| pump01 | 21.5 |
| pump02 | 23.0 |

## 3. 전송 결과 확인 {#verify}

```text
38 bytes uploaded successfully.
38 bytes downloaded successfully.
```

제공한 파일은 UTF-8 BOM 없이 마지막 줄까지 LF를 쓴 38바이트입니다. 직접 만든 파일은 줄바꿈에 따라 크기가 다를 수 있습니다. PC의 터미널에서 원본과 사본을 비교합니다.

```bash
# Linux / macOS
cmp sensor.csv sensor-copy.csv
```

```bat
fc.exe /b sensor.csv sensor-copy.csv
```

## 4. 테이블에 적재하기 (선택) {#load}

`PUT`은 파일만 저장합니다. 테이블 생성과 입력 권한이 있으면 같은 계정으로 새 테이블을 만들고 검사합니다. 이미 STAGE_READINGS가 있다면 실습용 이름으로 모두 바꾸세요.

[02-validate.sql](/assets/dbms/stage/transfer/02-validate.sql)

```sql
CREATE LOG TABLE STAGE_READINGS (DEVICE VARCHAR(32), TEMP_C DOUBLE);

VALIDATE COPY STAGE_READINGS FROM FILE '@~/inbox/sensor.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.DEVICE=VARCHAR', 'type.TEMP_C=DOUBLE') BY NAME;
SELECT COUNT(*) AS LOADED FROM STAGE_READINGS;
```

오류가 없고 LOADED가 0인지 확인한 뒤 다음을 **한 번만** 실행합니다. 같은 COPY를 반복하면 두 행이 더 들어갑니다.

[02-load.sql](/assets/dbms/stage/transfer/02-load.sql)

```sql
COPY STAGE_READINGS FROM FILE '@~/inbox/sensor.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.DEVICE=VARCHAR', 'type.TEMP_C=DOUBLE') BY NAME;

EXEC TABLE_FLUSH(STAGE_READINGS);
SELECT DEVICE, TEMP_C FROM STAGE_READINGS ORDER BY DEVICE;
```

결과는 앞의 pump01, pump02 두 행입니다. [CSV를 Parquet로 변환해 받기](/kr/dbms/cookbook/stage-transfer/)는 테이블 없이도 가능합니다.

## 5. SYS에서 ALICE에게 공유 {#share}

독립된 예제입니다. SYS 소유의 MYSTAGE가 없고 ALICE 계정이 있는 실습 인스턴스에서 시작합니다. SYS가 공유할 Internal을 만듭니다. 개인 공간은 공유할 수 없습니다.

> WRITE에는 경로를 아는 파일의 삭제 권한도 포함됩니다. 권한은 파일 한 개가 아니라 공간 전체에 적용됩니다.

[04-share.sql](/assets/dbms/stage/transfer/04-share.sql)

```sql
CREATE STAGE MYSTAGE;
GRANT READ, WRITE ON STAGE MYSTAGE TO ALICE;
```

ALICE의 PC에서 같은 CSV를 준비하고 아래를 실행합니다. 두 권한이 모두 1이어야 합니다.

[05-shared.msql](/assets/dbms/stage/transfer/05-shared.msql)

```text
SELECT OWNER_NAME, NAME, STAGE_TYPE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES WHERE OWNER_NAME = 'SYS' AND NAME = 'MYSTAGE';
PUT ./sensor.csv @SYS.MYSTAGE/sensor.csv;
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.MYSTAGE/';
GET @SYS.MYSTAGE/sensor.csv ./shared-copy.csv;
```

SYS로 다음 권한을 회수하면 ALICE는 더 이상 파일을 받을 수 없습니다. 저장된 파일은 남습니다. [개별 권한 회수](/kr/dbms/stage/privileges/#share)

```sql
REVOKE READ, WRITE ON STAGE MYSTAGE FROM ALICE;
```

SYS가 공유 실습도 정리하려면 `@SYS.MYSTAGE/` 목록을 먼저 확인하세요. 이번에 만든 sensor.csv만 `ALTER STAGE SYS.MYSTAGE DROP FILE 'sensor.csv';`로 지우고, 새로 만든 공간이 비었을 때만 `DROP STAGE SYS.MYSTAGE;`를 실행하세요.

### 두 PC 사이에서 전달하기 {#other-pc}

[USER1의 REPORTS를 USER2와 공유](/kr/dbms/stage/internal/#create)한 경우에는 다음 두 명령을 각자의 PC에서 따로 실행합니다. USER2는 READ만 있으면 됩니다.

```text
-- USER1
PUT ./sensor.csv @REPORTS/team.csv;
-- USER2
GET @USER1.REPORTS/team.csv ./team-copy.csv;
```

USER1이 `REVOKE READ ON STAGE REPORTS FROM USER2;`를 실행하면 USER2의 다음 GET은 거부됩니다. 실습용 team.csv를 삭제한 후에만 빈 STAGE를 정리하세요.

## 6. 정리 {#cleanup}

개인 실습을 진행한 계정으로 `ALTER STAGE @~ DROP FILE 'inbox/sensor.csv';`를 실행하면 STAGE 사본만 삭제됩니다. PC의 파일과 테이블 행은 유지됩니다. 실습에서 직접 만든 파일만 정리하세요.

[06-cleanup.sql](/assets/dbms/stage/transfer/06-cleanup.sql) · [machsql](/kr/dbms/reference/command-line-tools/machsql/#put) · [SDK](/kr/dbms/stage/sdk/) · [COMPLETION_UNKNOWN](/kr/dbms/stage/transfer-errors/#unknown)
