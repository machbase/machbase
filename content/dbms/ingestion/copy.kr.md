---
type: dbms
toc: true
title: 파일을 테이블에 직접 적재하기
weight: 30
description: 서버에 있는 파일에서 필요한 열을 그대로 가져올 때 COPY FROM FILE을 사용합니다.
---

[PC 파일 전송과 테이블 적재](/kr/dbms/stage/transfer/#load) · PUT은 파일만 저장합니다. VALIDATE COPY로 검사한 뒤 COPY FROM FILE로 입력하세요.

{{< dbms_since "v9.0.0" >}} Standard

## 파일은 어느 컴퓨터에 있나요?

| 방식 | 파일을 읽는 곳 | 결과 |
|---|---|---|
| READ | DB 서버 | SQL 결과로 반환 |
| COPY FROM FILE | DB 서버 | 대상 테이블의 행으로 추가 |
| machloader | 명령 실행 호스트 | 연결된 서버에 입력 |
| COPY TO FILE | DB 서버가 출력 대상에 접근 | 쿼리 결과를 파일로 저장 |

파일이 개발자 PC에만 있다면 서버의 같은 경로에 파일이 있는지 확인하세요.
[디렉터리와 원격 접근 권한](/kr/dbms/files/read/operations/)은 SQL 테이블 권한과 별도로 검사합니다.

## 공유 파일에서 적재하기 {#stage-input}

관리자가 공유한 파일은 [STAGE 이름과 상대 경로](/kr/dbms/stage/#path)로 지정합니다. 다음 예제는 [실습용 PLC_HISTORY](/kr/dbms/stage/quick-start/#load)가 준비됐을 때 사용합니다. 앞에서 3행을 적재했다면 반복하지 마세요.

```sql
COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.NAME=VARCHAR', 'type.TIME=DATETIME',
                 'type.VALUE=DOUBLE') BY NAME;
```

테이블 종류에 따라 LOG·TAG·VOLATILE·LOOKUP·TRANSACTION의 열 타입과 제약이 적용됩니다. [TRANSACTION에서 적재를 검토한 후 확정하기](/kr/dbms/stage/quick-start/#transaction)

## 헤더로 열 매핑

파일의 첫 줄이 `humidity,temperature`인데 테이블의 순서가 온도, 습도이면
위치순 적재는 65%를 65°C로 잘못 저장할 수 있습니다. 같은 숫자 타입이라 오류도 발생하지 않습니다.

[실습 파일](/assets/dbms/start/weather.csv)을 서버의 `/srv/dfq/weather.csv`에 둡니다.

```sql
CREATE LOG TABLE V2_WEATHER (temperature DOUBLE, humidity DOUBLE);
VALIDATE COPY V2_WEATHER
FROM FILE '/srv/dfq/weather.csv'
FORMAT CSV WITH ('header=true') BY NAME;
```

`VALID_ROWS=1`, `REJECTED_ROWS=0`인지 확인합니다.
검증은 테이블에 쓰지 않습니다. 아래 문장으로 실제 적재하고 결과를 조회합니다.

```sql
COPY V2_WEATHER FROM FILE '/srv/dfq/weather.csv'
FORMAT CSV WITH ('header=true') BY NAME;
SELECT temperature, humidity FROM V2_WEATHER;
```

| temperature | humidity |
|---:|---:|
| 23 | 65 |

헤더가 없으면 대상 열을 파일 순서대로 나열합니다. `BY NAME`과 대상 열 목록은 함께 쓸 수 없습니다.
실습을 끝낸 뒤 직접 만든 테이블만 삭제합니다.

```sql
DROP TABLE V2_WEATHER;
```

[파일 적재 구문도](/kr/dbms/sql/syntax/copy-syntax/#copy-from) · [다중 입력](/kr/dbms/files/read/multiple-files/)

## STAGE → TRANSACTION {#stage-load}

[개인 공간에서 만든 파일을 공유하고 검증하기](/kr/dbms/stage/internal/#load)에서 `@REPORTS/part-01.csv`를 적재합니다. 개인 원본을 사용하려면 검증과 적재 양쪽에 `@~/archive/part-01.csv`를 지정하세요. 실제 COPY 전에 대상이 비어 있는지 확인합니다.
