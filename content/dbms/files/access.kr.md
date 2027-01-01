---
type: dbms
title: 파일 경로와 STAGE 선택
weight: 5
toc: true
description: "로컬 경로, 원격 URI, 공유받은 STAGE 중에서 접근할 위치를 선택합니다."
nextstep: files/read
---

{{< dbms_since "v9.0.0" >}} Standard Edition

파일은 DB 서버가 엽니다. 경로나 URI에 직접 접근할 권한이 있다면 STAGE 등록을 생략할 수 있습니다.

| 위치 | READ 입력 | COPY TO FILE 출력 |
|---|---|---|
| Local / NAS | READ ON DIRECTORY | COPY ON DIRECTORY |
| HTTPS / S3 | READ ON ENDPOINT | COPY ON ENDPOINT |
| [USER](/kr/dbms/stage/personal/) | `@~/a.csv` | `@~/b.csv` |
| [Internal](/kr/dbms/stage/internal/) | `@REPORTS/a.csv` · READ | `@REPORTS/b.csv` · WRITE |
| [External](/kr/dbms/stage/manage/) | `@SYS.DATA/a.csv` · READ | `@SYS.REPORTS/b.csv` · WRITE |

## 서버 경로로 바로 시작 {#local}

[CSV 실습](/kr/dbms/files/read/getting-started/)의 파일을 준비합니다. 5행의 합계는 150입니다.

```sql
SELECT COUNT(*) AS N, SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

## 원격 URI {#remote}

아래 예시 주소를 실제 [원격 파일](/kr/dbms/files/read/remote-read/)로 바꾸세요. DB 권한과 별도로 서버의 네트워크 접근과 저장소 인증이 필요합니다.

```sql
SELECT * FROM READ('https://example.com/sensor.csv', 'header=true') LIMIT 5;
```

## 공유받은 이름으로 읽고 쓰기 {#shared}

[08장 실습](/kr/dbms/stage/backup/#backup)의 B는 소유자 SYS를 명시합니다. `@DATA`는 B가 소유한 이름을 찾습니다.

```sql
SHOW STAGES;
SELECT RELATIVE_PATH FROM '@SYS.DATA/2026/' ORDER BY RELATIVE_PATH LIMIT 10;
SELECT * FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true');
COPY (
    SELECT NAME, VALUE FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true')
    WHERE NAME = 'M1'
) TO FILE '@SYS.REPORTS/m1.parquet' FORMAT PARQUET;
SELECT COUNT(*) FROM READ('@SYS.REPORTS/m1.parquet');
```

결과는 2행이므로 COUNT는 2입니다. 다시 실행하려면 두 곳의 출력 파일명을 바꾸세요. 조회와 반출에는 서로 다른 위치 유형을 조합해도 됩니다.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://`는 [machsql PUT·GET](/kr/dbms/reference/command-line-tools/machsql/#transfer-paths)에서 **클라이언트** 경로이고, [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/#paths)에서는 **DB 서버** 경로입니다.

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)
