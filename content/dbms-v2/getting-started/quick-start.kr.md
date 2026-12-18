---
type: dbms-v2
title: 10분 빠른 시작
weight: 20
toc: true
original: /kr/dbms/getting-started/quick-start/
description: 실행 중인 서버에 접속해 서비스 시작 이벤트를 저장하고, 발생 시각과 수신 시각을 구분합니다.
nextstep: getting-started/first-sensor
---

{{< dbms_since >}}

서버가 준비됐다면 **읽기 전용 확인**부터 시작하세요. 계정에 쓰기 권한이 있으면 실습용 LOG 테이블에
한 건을 추가한 뒤 `service started`가 보이는지 확인합니다. 설치 시간은 10분에 포함되지 않습니다.

{{< v2-path "실습 순서" "서버 접속" "버전 확인" "테이블 생성" "한 행 입력" "두 시각 비교" >}}

## 시작 위치 선택 {#실행-전제}

| 지금 상황 | 시작할 단계 |
|---|---|
| 아직 서버가 없음 | [Linux 설치](/kr/dbms-v2/operations/install/standard-edition/#linux), [Windows 설치](/kr/dbms-v2/operations/install/standard-edition/#windows) 또는 [설치 방식 선택](/kr/dbms-v2/operations/install/) |
| 서버가 있고 터미널을 사용 중 | 아래의 [1. 접속](#connect) |
| 이미 `Mach>`가 표시됨 | [2. 버전 확인](#read-only) |
| Neo에서 SQL 편집기를 사용 중 | [연결 대상 확인](/kr/neo/sql/) 후 [2. 버전 확인](#read-only). `SHOW`, `DESC`, `EXIT`는 machsql에서만 따라 합니다. |

예시는 같은 컴퓨터에서 실행 중인 서버 `127.0.0.1:5656`을 사용합니다. 서버가 다른 장비에 있으면
그 장비의 주소와 SQL 포트를 지정하세요. Cluster에서는 **Broker**에 연결합니다.

### 1. 터미널에서 접속하기 {#connect}

Linux 터미널이나 Windows 명령 프롬프트에서 실행합니다. `-P`는 대문자이며 포트 번호를 지정합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

비밀번호를 묻는 프롬프트에 실습 계정의 비밀번호를 입력합니다. 새 설치의 초기 관리자 계정은 `SYS`,
초기 비밀번호는 `MANAGER`입니다. 다른 계정을 받았다면 `-u SYS`를 바꾸세요. 운영 환경에서는
발급받은 계정을 사용하고 실제 비밀번호를 명령 이력에 남기지 마세요.

```text
Machbase User Password:
...
Mach>
```

**`Mach>`는 입력을 기다리는 표시**입니다. 다음 단계에서 `Mach>`를 제외한 SQL만 입력합니다.
각 문장 끝의 세미콜론(`;`)까지 입력하고 Enter를 누르세요.

### 2. 데이터 변경 없이 서버 확인하기 {#read-only}

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

한 행에 서버의 빌드 정보와 에디션이 보이면 SQL 요청과 응답이 모두 동작합니다. 표시된 환경이
실습용 서버와 다른 경우 여기서 멈추세요. 조회 권한만 있는 계정이라면 여기까지 확인한 뒤
[기본 명령 치트시트](/kr/dbms-v2/getting-started/command-cheatsheet/)를 참고하세요.

`BINARY_SIGNATURE`에는 설치본에 따라 빌드 식별자가 표시될 수 있습니다.
DB와 META의 저장 형식 번호는 제품 릴리스 번호와 다릅니다.
[설치 패키지와 서버 정보 대조](/kr/dbms-v2/operations/install/validation-checklist/#version)도 참고하세요.

## 이벤트 한 건을 저장하고 조회하기 {#대표-실행-예제}

테이블을 생성하고 입력·조회·삭제할 수 있는 **실습용 DB와 계정**을 사용합니다.
아래 3~5단계를 한 문장씩 실행하거나 [SQL 파일 실행](#script) 중 하나를 선택하세요.
`machsql`에서 `SHOW TABLES;`로 `DBMS_GS_QUICK`이 없는지 먼저 확인하세요.
같은 이름의 테이블이 있으면 모든 예제에서 이름을 일관되게 바꿉니다.

### 3. 이벤트를 담을 LOG 테이블 만들기

```sql
CREATE LOG TABLE DBMS_GS_QUICK (
  EVENT_ID INTEGER,
  EVENT_TIME DATETIME,
  LEVEL VARCHAR(10),
  MESSAGE VARCHAR(40)
);
```

생성에 성공한 경우에만 다음 단계로 진행합니다. `machsql`에서 `DESC DBMS_GS_QUICK;`을 실행하면
직접 선언한 네 컬럼과 타입을 확인할 수 있습니다. LOG에 자동으로 추가되는 `_arrival_time`은 5단계에서 직접 조회합니다.

{{< dbms_version_status "changed" "v8.7.0" >}}
테이블 유형을 생략하면 8.5에서는 LOG, 8.7.0부터는 TRANSACTION이 기본입니다.
로그를 저장할 때는 [CREATE LOG TABLE](/kr/dbms-v2/sql/syntax/ddl-syntax/#테이블-유형)로 유형을 명시하세요.

### 4. 서비스 시작 이벤트 입력하기

```sql
INSERT INTO DBMS_GS_QUICK (EVENT_ID, EVENT_TIME, LEVEL, MESSAGE)
VALUES (
  1,
  TO_DATE('2026-07-02 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
  'INFO',
  'service started'
);
```

`TO_DATE`가 예제의 날짜와 시각을 `DATETIME` 값으로 바꿉니다. 입력 결과가 1행인지 확인하세요.
입력 성공 후 이 코드를 다시 실행하면 같은 이벤트가 한 행 더 생깁니다.

### 5. 두 시각 비교하기 {#결과-확인}

```sql
SELECT _arrival_time, EVENT_ID, EVENT_TIME, LEVEL, MESSAGE
FROM DBMS_GS_QUICK
ORDER BY EVENT_ID;
```

처음 만든 테이블에 한 번만 입력하면 다음과 같은 한 행이 반환됩니다. 소수 초는 생략했습니다.

| _arrival_time | EVENT_ID | EVENT_TIME | LEVEL | MESSAGE |
|---|---:|---|---|---|
| 서버가 입력을 받은 시각 | 1 | 2026-07-02 09:00:00 | INFO | service started |

`EVENT_TIME`은 장비나 애플리케이션이 기록한 **발생 시각**입니다.
`_arrival_time`은 이 SQL에서 DBMS가 자동으로 기록한 **수신 시각**입니다.
어제 발생한 경보를 오늘 수집했다면 발생 날짜는 어제, 수신 날짜는 오늘입니다.
질문에 따라 [어느 시간으로 조회할지](/kr/dbms-v2/tables/log/arrival-time-model/) 결정하세요.

### 6. 실습 테이블 정리 후 접속 종료 {#cleanup}

추가 조회를 마친 뒤 **방금 직접 만든 테이블**에만 아래 명령을 사용합니다.
이름을 바꿨다면 `DROP TABLE`에도 바꾼 이름을 사용하세요. 저장된 행도 함께 삭제됩니다.

```sql
DROP TABLE DBMS_GS_QUICK;
```

`machsql`에서 `EXIT;`로 접속을 종료합니다. 다른 실습을 이어갈 때는 DBMS 서버를 계속 실행해 두세요.

## SQL 파일로 실행하기 {#script}

[첫 번째 LOG 실습 파일 다운로드](/assets/dbms-v2/start/first-log.sql)

3~5단계의 세 문장만 담은 파일입니다. **사용할 DB에 `DBMS_GS_QUICK`이 없는지 먼저 확인하고 한 번만 실행하세요.**
기존 테이블과 이름이 겹치면 파일을 실행하지 마세요. Linux에서는 내려받은 파일을 예를 들어
`/tmp/dbms_gs_quick.sql`로 저장합니다. Windows에서는 `-f` 뒤에 실제 파일 경로를 지정하세요.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f /tmp/dbms_gs_quick.sql
```

`-f`는 클라이언트 컴퓨터에 저장한 SQL 파일을 읽습니다. 실행 결과를 확인한 뒤 실습 테이블은
[6단계](#cleanup)에서 별도로 정리합니다. 대화형 예제를 이미 끝냈다면 이 파일을 다시 실행할 필요가 없습니다.

## 진행이 막힐 때 {#이-예제에서-확인한-것}

| 증상 | 다음 조치 |
|---|---|
| `machsql`을 찾지 못함 | 명령을 실행한 컴퓨터의 설치 홈과 `PATH`를 확인합니다. Linux에서는 `"$MACHBASE_HOME/bin/machsql"`로 실행할 수 있습니다. |
| 연결 또는 인증 실패 | [서버 상태, 포트, 계정](/kr/dbms-v2/troubleshooting/server-connection/)을 순서대로 확인합니다. |
| 테이블이 이미 존재함 | 다음 INSERT를 실행하지 마세요. `DESC DBMS_GS_QUICK;`으로 확인하고 직접 만든 실습 테이블만 정리하거나 새 이름으로 다시 시작합니다. |
| 같은 행이 여러 건 표시됨 | 같은 INSERT를 반복했는지 확인합니다. LOG는 입력마다 이력을 추가합니다. |
| 결과가 보이지 않음 | 같은 서버와 데이터베이스에 연결했는지, INSERT가 성공했는지 확인합니다. [입력 문제 진단](/kr/dbms-v2/troubleshooting/item/)을 참고하세요. |

이제 [센서 데이터 저장](/kr/dbms-v2/getting-started/first-sensor/)이나
[CSV 조회](/kr/dbms-v2/getting-started/first-file/)로 이어가세요.
