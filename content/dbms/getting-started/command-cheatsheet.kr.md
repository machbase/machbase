---
type: dbms
title: 기본 명령 치트시트
weight: 30
toc: true
description: 서버에서 실행할 관리 명령, 내 컴퓨터에서 실행할 접속 명령, 접속한 뒤 실행할 SQL을 구분합니다.
nextstep: getting-started/choose-next-doc
aliases:
  - /dbms-9.0/getting-started/command-cheatsheet/
---

{{< dbms_since >}}

## 어디에 입력할까요? {#터미널에서-실행할-명령}

| 화면에 보이는 것 | 입력 위치 | 할 수 있는 일 |
|---|---|---|
| `$`, `C:\>`, `PS>` 등 | 운영체제 터미널 | `machsql`로 DB 접속. 서버 호스트에서는 `machadmin`으로 상태 확인 |
| `Mach>` | machsql | `SHOW TABLES;`, `DESC` 같은 내장 명령과 SQL 실행 |
| [Neo SQL 에디터](/kr/neo/getting-started/sql-editor/) 또는 SDK | SQL 실행 화면이나 프로그램 | 연결된 DB의 SQL 실행. 운영체제 명령은 터미널에서 실행 |

아래 코드는 프롬프트를 제외한 입력 내용입니다.
SQL을 보낼 때는 문장마다 세미콜론으로 끝냅니다.
{{< dbms_version_status "changed" "v9.0.0" >}}
9.0에서는 [한 번의 실행 요청에 SQL 한 문장](/kr/dbms/sql/syntax/#one-statement)을 보냅니다.
`machsql`은 스크립트 안의 여러 문장을 하나씩 서버에 전달합니다.

### 클라이언트에서 접속하기

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

`-s`는 서버 주소, 대문자 `-P`는 포트, `-u`는 DB 계정입니다.
소문자 `-p`는 비밀번호 옵션입니다. 생략하면 비밀번호 입력을 요청합니다.
`127.0.0.1`은 명령을 실행하는 컴퓨터입니다. 원격 서버는 실제 서버 주소로, Cluster는 Broker 주소로 바꾸세요.

이미 작성한 SQL 파일을 실행하려면 `-f`에 **클라이언트 쪽 파일 경로**를 전달합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f file.sql
```

새 실습 DB의 초기 관리자 계정은 `SYS`, 초기 비밀번호는 `MANAGER`입니다.
실제 연결에는 발급받은 계정을 사용하세요. 계정·인증 방법은
[machsql 옵션](/kr/dbms/reference/command-line-tools/machsql/)에서 확인합니다.

### 서버 호스트에서 실행 상태 확인하기

서버를 관리하는 계정으로 대상 인스턴스의 `MACHBASE_HOME`을 확인한 뒤 실행합니다.

```bash
machadmin -e
```

실행 중인 서버라면 PID가 표시됩니다. 이 결과만으로 원격 접속까지 확인할 수는 없습니다.
[설치 검증](/kr/dbms/operations/install/validation-checklist/)에서 접속 경로를 추가로 점검하세요.

## 연결과 현재 시각 확인

`Mach>`에서 아래 SQL을 실행합니다. 빌드와 에디션을 확인한 뒤 버전에 맞는 문장을 사용하세요.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

{{< dbms_since "v8.7.0" >}} Standard Edition에서 현재 선택한 논리 데이터베이스를 확인합니다.

```sql
SELECT CURRENT_DATABASE();
```

{{< dbms_since >}} 테이블이 없어도 접속과 조회를 확인할 수 있습니다. 결과는 1입니다.

```sql
SELECT 1;
```

{{< dbms_since "v9.0.0" >}} 현재 날짜, 현지 시각과 현재 시점을 비교합니다.

```sql
SELECT CURRENT_DATE, LOCALTIME, CURRENT_TIMESTAMP;
```

## machsql에서 실행할 SQL

### 내장 명령

| 작업 | 입력 | 확인할 내용 |
|---|---|---|
| 테이블 목록 | `SHOW TABLES;` | 실습 이름이 이미 있는지 확인 |
| 컬럼과 타입 | `DESC DBMS_GS_QUICK;` | 빠른 시작에서 만든 테이블을 정리하기 전에 실행 |
| 라이선스 | `SHOW LICENSE;` | 라이선스 종류와 날짜 |
| 접속 종료 | `EXIT;` | 터미널로 복귀. 서버는 계속 실행 |

### 자주 쓰는 SQL 틀

`table_name`, `n`, `...`은 실제 값으로 바꿉니다. 예제를 그대로 실행하려면
[10분 빠른 시작](/kr/dbms/getting-started/quick-start/)으로 이동하세요.

| 작업 | SQL 형식 |
|---|---|
| TAG 테이블 생성 | `CREATE TAG TABLE table_name (name VARCHAR(n) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE);` |
| LOG 테이블 생성 | `CREATE LOG TABLE table_name (...);` |
| TRANSACTION 테이블 생성 | `CREATE TRANSACTION TABLE table_name (...);` |
| 데이터 입력 | `INSERT INTO table_name VALUES (...);` |
| 조건에 맞는 데이터 조회 | `SELECT ... FROM table_name WHERE ...;` |
| 조회 결과 정렬 | `SELECT ... FROM table_name ORDER BY ...;` |
| 실습 테이블과 데이터 삭제 | `DROP TABLE table_name;` |

{{< dbms_version_status "changed" "v8.7.0" >}}
기본 테이블 유형은 8.5의 LOG에서 8.7.0부터 TRANSACTION으로 변경되었습니다.
TRANSACTION은 Standard Edition에서 지원합니다. 여러 버전에서 사용할 예제에서는 테이블 유형을 명시합니다.
[DDL 문법](/kr/dbms/sql/syntax/ddl-syntax/#테이블-유형)을 참고하세요.

`DROP TABLE`을 실행하기 전에는 접속한 DB와 테이블 소유자를 확인합니다.
이번 실습에서 자신이 만든 테이블만 삭제하세요.
