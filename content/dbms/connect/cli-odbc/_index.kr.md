---
type: dbms
title: Machbase SQLCLI와 ODBC
weight: 40
toc: true
description: C와 C++에서 SQLCLI와 ODBC를 선택하고, 연결 문자열과 핸들, 조회 결과, NULL 길이 및 오류 진단을 확인합니다.
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/cli-odbc/
  - /dbms/reference/sdk-api/cli-odbc/
  - /dbms-9.0/development-tools-integration/cli-odbc/
  - /dbms-9.0/reference/sdk-api/cli-odbc/
---

{{< dbms_since >}}

**SQLCLI**는 C·C++ 프로그램이 함수 호출로 DB에 연결하고 SQL을 실행하는 인터페이스입니다.
**ODBC**는 여러 데이터베이스에 공통된 호출 규칙을 제공하며, 드라이버 관리자가 연결 요청을 해당 드라이버로
전달합니다. Machbase 전용 확장 함수를 쓸 때는 실행 환경에서 그 함수를 제공하는 드라이버를 확인하세요.

장비에서 수집한 값을 직접 보내는 C·C++ 앱은 [SQLCLI](#first-query)로 시작하세요.
이미 ODBC 드라이버 관리자를 사용하는 도구라면 [등록한 데이터 원본 이름](#연결-문자열)으로 연결합니다.
같은 SQL을 실행해도 사용하는 라이브러리와 확장 함수의 범위가 다릅니다.

{{< dbms-path "한 번의 조회에 사용하는 자원" "환경 할당" "서버 연결" "문장 실행" "행 인출" "역순으로 해제" >}}

## 데이터 변경 없이 첫 연결 확인 {#first-query}

[공통 연결 환경](/kr/dbms/connect/#공통-연결-정보)의 `MACH_HOST`, `MACH_PORT`, `MACH_USER`,
`MACHBASE_PASSWORD`를 프로그램을 실행하는 셸에 설정합니다.
Linux의 [SQLCLI 헤더와 라이브러리](#헤더와-라이브러리)를 준비합니다. 접속 값에 세미콜론이 없는 실습용 예제입니다. SQL을 실행한 뒤 `SQLFetch`로 한 행을 받고, `SQLGetData`로 첫 열을 읽습니다.

**check_server.c**

```c
#include <stdio.h>
#include <stdlib.h>
#include <machbase_sqlcli.h>

int main(void) {
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    SQLLEN size = 0;
    SQLCHAR result[64] = {0};
    char dsn[1024];
    int connected = 0, status = 1;
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 2;
    int n = snprintf(dsn, sizeof dsn,
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (n < 0 || n >= (int) sizeof dsn) return 2;
    if (!SQL_SUCCEEDED(SQLAllocEnv(&env))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLAllocConnect(env, &dbc))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLDriverConnect(dbc, NULL, (SQLCHAR *) dsn,
            SQL_NTS, NULL, 0, NULL, SQL_DRIVER_NOPROMPT))) goto cleanup;
    connected = 1;
    if (!SQL_SUCCEEDED(SQLAllocStmt(dbc, &stmt))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLExecDirect(stmt,
            (SQLCHAR *) "SELECT EDITION FROM V$VERSION", SQL_NTS))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLFetch(stmt))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLGetData(stmt, 1, SQL_C_CHAR,
            result, sizeof result, &size)) || size == SQL_NULL_DATA) goto cleanup;
    puts((char *) result);
    status = 0;
cleanup:
    if (stmt) SQLFreeStmt(stmt, SQL_DROP);
    if (connected) SQLDisconnect(dbc);
    if (dbc) SQLFreeConnect(dbc);
    if (env) SQLFreeEnv(env);
    return status;
}
```

```bash
gcc check_server.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o check_server
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./check_server
```

Standard 서버라면 `STANDARD`가 한 행에 표시됩니다. C++에서도 같은 헤더와 호출 순서를 사용합니다.

| 결과 | 확인할 사항 |
|---|---|
| 컴파일 중 헤더를 찾지 못함 | `MACHBASE_HOME/include`와 `-I` 옵션 |
| 링크 중 `-lmachbasecli_dll`을 찾지 못함 | `MACHBASE_HOME/lib`와 `-L` 옵션 |
| 실행할 때 공유 라이브러리를 못 찾음 | 실행 중인 셸의 `LD_LIBRARY_PATH`와 누락된 의존 라이브러리 |
| 종료 코드 2 | 환경 변수 누락 또는 1,024바이트 연결 문자열 버퍼 초과 |
| 종료 코드 1 | [두 번째 예제](#빠른-시작)로 실패 단계 확인 후 핸들을 해제하기 전에 진단 수집 |

`SQLGetData`의 열 번호는 1부터 시작합니다. 결과 열의 길이와 NULL 여부는 마지막 인자의 `size`로 확인합니다.

<a id="machbase-sqlcli"></a>
<a id="odbc"></a>

Machbase SQLCLI는 C/C++ 애플리케이션에서 사용하는 함수 호출 인터페이스(Call-Level
Interface)입니다. ODBC 드라이버는 표준 ODBC 애플리케이션에서 사용합니다. 두 인터페이스는
환경, 연결, 문장 핸들을 사용하는 실행 흐름을 공유하며, SQLCLI에는 고속 Append를
위한 확장 함수가 추가되어 있습니다.

## 선택 기준

| 요구사항 | 인터페이스 |
|----------|------------|
| Machbase 설치 패키지와 함께 C/C++ 애플리케이션 개발 | SQLCLI |
| 범용 ODBC 도구 또는 드라이버 관리자 사용 | ODBC |
| Append 확장 API로 대량 입력 | SQLCLI |
| 표준 SQL 실행과 결과 조회 | SQLCLI 또는 ODBC |

## 헤더와 라이브러리

설치 디렉터리에서 다음 파일을 확인합니다.

```bash
test -f "$MACHBASE_HOME/include/machbase_sqlcli.h"
test -f "$MACHBASE_HOME/lib/libmachbasecli_dll.so"
```

두 파일이 모두 있을 때 두 `test` 명령은 메시지 없이 성공합니다.
[첫 연결 코드](#first-query)를 `check_server.c`로 저장했다면 해당 절에 있는 명령을 사용합니다.
[두 번째 예제](#빠른-시작)를 `cli_quickstart.c`로 저장했다면 다음처럼 실행하세요.

```bash
gcc cli_quickstart.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o cli_quickstart
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./cli_quickstart
```

운영 빌드는 설치 패키지의 `install/machbase_env.mk`와 플랫폼별 링커 설정을 기준으로
구성합니다.

## 연결 문자열

SQLCLI에서 기본 연결 문자열은 다음 키를 사용합니다.

```text
SERVER=127.0.0.1;PORT_NO=5656;UID=APP_USER;PWD=secret;CONNTYPE=1
```

ODBC는 애플리케이션을 실행하는 컴퓨터의 드라이버 관리자에 Machbase용 드라이버와
데이터 원본(DSN)을 등록한 다음 사용합니다. 아래 `MACHBASE`는 등록한 이름입니다.
서버의 데이터베이스 이름이나 호스트와 별개이므로 실제 환경에 맞게 바꾸세요.

```text
DSN=MACHBASE;UID=APP_USER;PWD=secret
```

다중 데이터베이스 초기값을 지원하는 드라이버에서는 `DATABASE` 또는 `DBNAME`을 사용할 수
있습니다. 실제 배포 드라이버의 지원 여부를 확인하고, 연결 후
`SELECT CURRENT_DATABASE()`로 선택 결과를 검증합니다.

## 빠른 시작

아래 코드를 `cli_quickstart.c`로 저장하고 [컴파일 및 실행 명령](#헤더와-라이브러리)을 사용하세요.
이 예제는 실패 단계를 종료 코드로 구분합니다. 운영환경에서는 SQLSTATE와 네이티브 오류 번호도 기록하세요.

```c
#include <stdio.h>
#include <stdlib.h>
#include <machbase_sqlcli.h>

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    char conn[512];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *password = getenv("MACHBASE_PASSWORD");
    SQLCHAR count[64] = {0};
    SQLLEN length = 0;
    if (!host || !port || !user || !password) {
        fputs("Missing connection settings\n", stderr);
        return 2;
    }
    int n = snprintf(conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1",
        host, port, user, password);
    if (n < 0 || n >= (int)sizeof(conn)) return 2;

    if (SQLAllocEnv(&env) != SQL_SUCCESS) {
        return 3;
    }
    if (SQLAllocConnect(env, &dbc) != SQL_SUCCESS) {
        SQLFreeEnv(env);
        return 4;
    }
    if (SQLDriverConnect(
            dbc, NULL, (SQLCHAR *)conn, SQL_NTS,
            NULL, 0, NULL, SQL_DRIVER_NOPROMPT) != SQL_SUCCESS) {
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 5;
    }
    if (SQLAllocStmt(dbc, &stmt) != SQL_SUCCESS) {
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 6;
    }
    if (!SQL_SUCCEEDED(SQLExecDirect(
            stmt, (SQLCHAR *)"SELECT COUNT(*) FROM V$TABLES", SQL_NTS)) ||
        !SQL_SUCCEEDED(SQLFetch(stmt)) ||
        !SQL_SUCCEEDED(SQLGetData(stmt, 1, SQL_C_CHAR,
            count, sizeof(count), &length)) || length == SQL_NULL_DATA) {
        SQLCHAR state[6] = {0}, message[512] = {0};
        SQLINTEGER code = 0;
        SQLSMALLINT used = 0;
        if (SQL_SUCCEEDED(SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1, state,
                &code, message, sizeof(message), &used))) {
            fprintf(stderr, "%s %d %s\n", (char *)state, (int)code, (char *)message);
        }
        SQLFreeStmt(stmt, SQL_DROP);
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 7;
    }

    printf("query succeeded: %s\n", (char *)count);
    SQLFreeStmt(stmt, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return 0;
}
```

성공하면 `query succeeded: ` 뒤에 현재 `V$TABLES` 건수가 표시됩니다.
종료 코드 2는 연결 설정, 3은 환경 할당, 4는 연결 핸들 할당, 5는 인증과 접속,
6은 문장 핸들 할당, 7은 SQL 실행 또는 결과 수신 실패를 뜻합니다.
연결 실패라면 `SQL_HANDLE_DBC`와 `dbc`로, 실행 실패라면 `SQL_HANDLE_STMT`와 `stmt`로 진단을 요청하세요.

실패 원인을 출력해야 하는 애플리케이션은 `SQLGetDiagRec()` 또는 기존 코드의
`SQLError()`로 SQLSTATE, 네이티브 오류 코드, 메시지를 읽습니다.

## 표준 실행 흐름

1. 환경과 연결 핸들을 할당합니다.
2. `SQLDriverConnect()` 또는 `SQLConnect()`로 연결합니다.
3. 문장 핸들을 할당합니다.
4. `SQLPrepare()`와 `SQLExecute()` 또는 `SQLExecDirect()`로 SQL을 실행합니다.
5. 결과 열을 `SQLBindCol()`로 지정하고 `SQLFetch()`를 호출하거나, 먼저 `SQLFetch()`로 행을 받은 뒤 `SQLGetData()`로 열을 읽습니다.
6. 문장, 연결, 환경 순서로 자원을 해제합니다.

입력값은 문자열로 연결하지 말고 `SQLBindParameter()`로 바인딩합니다. nullable 여부는
`SQLDescribeCol()`의 마지막 인자 또는 `SQLColAttribute(..., SQL_DESC_NULLABLE, ...)`로
확인합니다.

## Named Bind Parameter

서버와 드라이버가 이름 기반 매개변수를 지원하면 `:name` 자리표시자를 사용하고
`SQLBindParameterByName()`으로 바인딩할 수 있습니다. 같은 이름이 여러 번 나오면 하나의
값이 모든 위치에 적용됩니다. 공통 제약과 예제는
[Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를
참고하십시오.

지원 여부를 확인하지 못한 환경에서는 표준 `?` 자리표시자와 `SQLBindParameter()`를 사용합니다.

## INSERT 결과 ROWID

Standard Edition에서 단일 `INSERT ... VALUES`가 성공한 뒤 생성된 ROWID가 필요하면 다음
방식을 사용합니다.

- SQLCLI 확장: `SQLGetGeneratedRowID()`
- 표준 ODBC: generated ROWID 전용 표준 API 없음

배치, Append, `INSERT ... SELECT`, UPSERT에서는 같은 반환을 가정하지 마십시오. 자세한
범위는 [ROWID와 INSERT 결과 ID](/kr/dbms/sql/rowid/)를
참고하십시오.

## Append 확장 API

고속 입력은 일반 문장과 분리된 Append 흐름을 사용합니다.

| 단계 | 주요 함수 |
|------|-----------|
| 열기 | `SQLAppendOpen()`, 선택 컬럼은 `SQLAppendOpenColumns()`/`W()` |
| 단건 입력 | `SQLAppendDataV2()` 또는 지원 버전의 Append 함수 |
| 배치 입력 | `SQLAppendBatch()` |
| 서버 반영 | `SQLAppendFlush()` |
| 오류 콜백 | `SQLAppendSetErrorCallback()` |
| 닫기 | `SQLAppendClose()` |

Append 행의 컬럼 순서와 타입은 대상 테이블 스키마와 정확히 일치해야 합니다. 문자열,
binary, IP, DATETIME, NULL 표현은 설치된 `machbase_sqlcli.h`의 `SQL_APPEND_PARAM` 정의를
기준으로 작성합니다. 오류 콜백에서는 실패한 행과 서버 오류를 기록하되 비밀번호나 원문
민감정보를 로그에 남기지 않습니다.

활성 Append 핸들이 있는 연결은 일반 쿼리와 공유하지 말고, close 결과의 성공과 실패
건수를 확인합니다.

## 멀티스레드와 자원 관리

- 스레드마다 연결과 문장을 분리합니다.
- 하나의 문장 또는 Append 핸들을 여러 스레드가 동시에 사용하지 않습니다.
- 모든 오류 경로에서도 핸들이 역순으로 해제되도록 정리 함수를 둡니다.
- 재시도 전에 이전 연결과 Append 상태가 완전히 닫혔는지 확인합니다.
- 대량 입력은 성공 건수와 실패 건수를 모두 기록합니다.

## API 세부사항 확인

함수 원형, 상수, 구조체는 설치된
`$MACHBASE_HOME/include/machbase_sqlcli.h`가 해당 라이브러리와 일치하는 기준입니다.
샘플을 다른 버전의 헤더와 혼용하지 말고, 컴파일, 링크, 설정한 포트의 연결 테스트를 배포 파이프라인에
포함합니다.

## DECIMAL Append

`SQLAppendDataV2()`와 `SQLAppendBatch()`로 `DECIMAL` 또는 `NUMERIC` 값을 입력할 때는
32바이트 opaque 타입 `SQL_APPEND_NUMERIC`과 공개 생성 함수를 사용합니다. 내부 바이트를
애플리케이션에서 직접 만들거나 수정하지 않습니다.

| 입력 | 함수 |
|---|---|
| UTF-8 숫자 문자열 | `SQLAppendNumericFromString()` |
| signed와 unsigned 정수 | `SQLAppendNumericFromInt64()`, `SQLAppendNumericFromUInt64()` |
| `SQL_NUMERIC_STRUCT` | `SQLAppendNumericFromSQLNumeric()` |
| NULL | `SQLAppendNumericSetNull()` |

정확한 값을 보존하려면 문자열 또는 `SQL_NUMERIC_STRUCT`를 우선 사용합니다. 타입 배열에는
`SQL_APPEND_TYPE_NUMERIC` 또는 `SQL_APPEND_TYPE_DECIMAL`을 지정하고, 대상 컬럼의
전체 자릿수와 소수 자릿수를 기준으로 overflow와 반올림을 확인하십시오.

## ARRAY와 선택 컬럼 Append

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0은 `SQL_MACHBASE_ARRAY_DESC`를 사용한 typed ARRAY 조회, bind와
`SQL_MACHBASE_SPARSE_ARRAY_DESC`를 사용한 희소 입력을 지원합니다. 일반 Open에서도
ARRAY 컬럼에 희소 디스크립터를 전달할 수 있습니다.

```c
SQLAppendOpen(statement, (SQLCHAR *)"ARRAY_APPEND_FULL_EXAMPLE", 0);
row[0].mLong = 1;
row[1].mVar.mData = &sparse;
row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
SQLAppendDataV3(statement, row, 2);
SQLAppendClose(statement, &success, &failure);
```

위 코드는 `ID LONG, A INT32[4]` 테이블의 입력 순서를 따릅니다. 연결, 디스크립터, 버퍼
준비와 오류 처리를 포함한 [일반 Open 전체 예제](/kr/dbms/connect/data-input-load-export/array-append/#c-full-open)를
먼저 확인하십시오. 구형 `SQLAppendData(void *[])`에 디스크립터를 넘기는 방식과는 다릅니다.

일부 컬럼이나 고정 ARRAY 요소만 선택할 때는 `SQLAppendOpenColumns()` 또는
`SQLAppendOpenColumnsW()`를 사용합니다.

```c
SQLCHAR *targets[] = {
    (SQLCHAR *)"ID",
    (SQLCHAR *)"CHANNELS[0]",
    (SQLCHAR *)"CHANNELS[3]",
    NULL
};

SQLAppendOpenColumns(statement, (SQLCHAR *)"SENSOR_ARRAY", targets, 0);
```

ARRAY 요소 대상과 희소 디스크립터의 위치는 0부터 시작하는 인덱스입니다. 컬럼명 목록은
마지막 원소가 `NULL`이어야 합니다. `SQLAppendBatch()`는 ARRAY를 지원하지
않습니다. 디스크립터 정의, 배열 전체 NULL와 요소 NULL 처리, direct ODBC 핸들 제약은
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms/connect/data-input-load-export/array-append/)를
참고하십시오.

## 실제 빈 값과 NULL 바인딩

{{< dbms_since "v9.0.0" >}}

프로토콜 4.0.5를 지원하는 서버와 드라이버에서 가변 길이 입력의 명시적인 길이 indicator 0은
NULL이 아닌 실제 빈 값입니다. SQL_NULL_DATA는 SQL NULL이며, SQL_NTS로 보낸 빈 문자열의
기존 NULL 정책은 유지합니다. 길이 0 값을 보낼 때에도 유효한 값 버퍼와 indicator를 사용합니다.
SQL 리터럴 `''`은 실제 빈 bind를 만드는 방법이 아닙니다.

바이너리는 SQL_C_BINARY로 수신합니다. SQL_C_CHAR의 HEX 표시나 CLI 출력과 SQL의
BLOB→문자 CAST를 혼동하지 마십시오. 결과 indicator 0과 SQL_NULL_DATA도 구분합니다.
BLOB은 SQLDescribeCol에서 SQL_BINARY, SQLColAttribute의 타입 속성에서 SQL_BLOB으로
표시될 수 있으며 두 API의 길이는 같은 결과 payload 한도를 나타냅니다.

BLOB_TO_TEXT의 결과는 TEXT, TEXT_TO_BLOB의 결과는 BLOB입니다. 비상수 결과 선언 길이는
64 MiB이며 상수 folding 결과는 실제 길이로 줄어들 수 있습니다. 값을 저장할 때는 테이블 형식도 확인합니다.

| 바인딩한 값 | 저장·조회 시 구분 |
|---|---|
| 길이 0과 유효한 버퍼 | 실제 빈 값. 9.0 Standard에서 새로 만든 TRANSACTION의 VARCHAR·TEXT·CLOB·BINARY·BLOB에 보존 |
| `SQL_NULL_DATA` | SQL NULL |
| `SQL_NTS`와 빈 문자열 | 기존의 NULL 처리 유지 |

길이 0을 저장할 수 없는 테이블에서는 `INSERT`가 오류로 거절됩니다.
서버만 업그레이드한 이전 형식의 테이블에는 [빈 값과 SQL NULL](/kr/dbms/tables/transaction/table-structure-schema/#empty-values)의
이관 절차를 확인하세요.

[문자셋 변환 함수](/kr/dbms/sql/functions/functions-full/#blob_to_text)와
[서버와 드라이버 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#실제-빈-값의-전송)을 참고하십시오.

## 가변 길이 ARRAY의 버퍼 크기 확인

{{< dbms_since "v9.0.0" >}}

Machbase SQLCLI의 typed bind에 `SQL_C_MACHBASE_ARRAY`와 `SQL_MACHBASE_ARRAY`를 사용합니다.
`SQL_MACHBASE_ARRAY_DESC`의 count는 실제 길이, capacity는 버퍼 원소 수입니다.
원소 NULL은 element_indicators에 SQL_NULL_DATA를 사용합니다. 전체 NULL은 parameter
indicator로 전달하고 빈 값은 count=0으로 전달합니다.

SQLGetData는 count에 실제 길이를, indicator에 payload 바이트 수를 반환합니다.
capacity가 부족하면 SQL_SUCCESS_WITH_INFO를 반환하며 같은 행에서 더 큰 버퍼로 재조회할
수 있습니다. SQLDescribeCol의 컬럼 크기는 선언 상한입니다. SQL_DESC_OCTET_LENGTH는
payload 바이트 상한, SQL_DESC_TYPE_NAME은 `DECIMAL(12,4)[7]`과 같은 선언 타입입니다.
문자 출력 버퍼가 부족하면 01004를 반환합니다. Windows의 SQLColAttributeW와 SQLGetDescFieldW는
UTF-16 바이트 수를 반환하며 종단 NUL 공간을 별도로 확보합니다.

unixODBC에서 표준 문자 bind를 쓰면 `CAST(TO_VECTOR(?,65536) AS FLOAT[65536])`을 사용할 수
있습니다. TO_VECTOR는 NULL 원소를 0으로 변환하므로 NULL 원소 보존에는 typed ARRAY bind를
사용합니다. SQLGetData(SQL_C_CHAR)로 문자 결과를 나누어 읽을 수 있습니다.

## MachCLI

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 애플리케이션은 `machcli.h`를 포함하고 `MachCLI*()`를 호출했습니다. 해당 호출을 Machbase SQLCLI(`machbase_sqlcli.h`) 또는 ODBC로 이관한 뒤 다시 빌드하세요.

[8.5에서 이전하기](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## 타입, 실행 취소와 진단

{{< dbms_since "v9.0.0" >}}

왼쪽부터 BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE 순서입니다.

| 작업 | API 및 값 |
|---|---|
| 타입 | `SQL_BIT, SQL_TYPE_DATE, SQL_TYPE_TIME, SQL_TYPE_TIMESTAMP` |
| 나노초 확인 | `SQL_C_MACHBASE_TIME_NS, SQL_TIMESTAMP_STRUCT.fraction` |
| 입력 타입과 NULL | `SQLDescribeParam, SQL_NULL_DATA` |
| 취소 | `SQLCancel(hstmt)` |
| 오류 진단 | `SQLGetDiagRec, SQLGetDiagField, HY008` |

[취소 결과와 연결 재사용](/kr/dbms/connect/concepts-common/#cancel90) · [오류 위치](/kr/dbms/reference/error-codes/#sqlstate)

시계열 SQL은 실행과 행 수신 중 모두 동률 오류가 발생할 수 있습니다. 다음 요청 전에 `SQLGetDiagRec` (`NativeError`, `SQLState`) 진단을
확인하세요. 오류 번호 2391은 동률 충돌이며 SQLSTATE `21000`은 다른 오류에도 쓰입니다.
[이전 서버와의 호환성](/kr/dbms/reference/error-codes/#tie-conflict)

## 오류 위치를 C에서 읽기

{{< dbms_since "v9.0.0" >}}

별도 연결에서 할당한 문장 핸들을 전달합니다. 존재하지 않는 컬럼을 준비해 `42703 2056 8`을 출력합니다. 핸들을 재사용하기 전에 진단을 읽고 실습 연결을 닫습니다.

```c
#include <stdio.h>
#include <machbase_sqlcli.h>

int diagnose(SQLHSTMT stmt)
{
    SQLCHAR state[6] = {0}, message[1024];
    SQLINTEGER code = 0, position = 0;
    SQLSMALLINT length = 0;
    SQLRETURN rc;
    rc = SQLExecDirect(stmt, (SQLCHAR *)"ALTER SESSION SET DETAILED_ERRORS=ON", SQL_NTS);
    if (!SQL_SUCCEEDED(rc)) return 1;
    rc = SQLPrepare(stmt, (SQLCHAR *)"SELECT wrong_column", SQL_NTS);
    if (rc != SQL_ERROR) return 1;
    rc = SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1, state, &code, message,
                       sizeof(message), &length);
    if (!SQL_SUCCEEDED(rc)) return 1;
    rc = SQLGetDiagField(SQL_HANDLE_STMT, stmt, 1, SQL_DIAG_MACHBASE_POSITION,
                         &position, sizeof(position), &length);
    if (!SQL_SUCCEEDED(rc)) return 1;
    printf("%s %d %d\n", state, (int)code, (int)position);
    return 0;
}
```

`SQLError`와 `SQLGetDiagRec`은 SQLSTATE와 번호를 제공합니다. `SQLGetDiagField`에서 `SQL_DIAG_MACHBASE_COLUMN`과 `SQL_DIAG_MACHBASE_PARAMETER`도 SQLINTEGER로 읽습니다. 값이 없으면 SQL_NO_DATA입니다.

## 실행 중인 조회 취소 {#cancel-example}

{{< dbms_since "v9.0.0" >}}

실습 전용 연결에서 실행 시간이 긴 조회문을 sql에 전달하세요. 이 예제는 200밀리초 뒤에 취소를 요청합니다. 정상 완료와 취소는 원래 실행 결과로 구별합니다. 취소된 경우
오류 3027을 확인한 뒤 같은 연결에서 SELECT 1을 실행합니다. POSIX 환경의 전용 문장 핸들과 스레드를 사용합니다. 반환값 0은 후속 조회 성공입니다.

```c
#include <stdio.h>
#include <pthread.h>
#include <unistd.h>
#include <machbase_sqlcli.h>

static void *cancel_later(void *stmt)
{
    usleep(200000);
    SQLCancel((SQLHSTMT)stmt);
    return NULL;
}

int run(SQLHSTMT stmt, SQLCHAR *sql)
{
    pthread_t worker;
    SQLINTEGER code = 0;
    SQLSMALLINT len;
    SQLCHAR state[6], message[1024];
    if (pthread_create(&worker, NULL, cancel_later, stmt)) return 1;
    SQLRETURN rc = SQLExecDirect(stmt, sql, SQL_NTS);
    pthread_join(worker, NULL);
    if (rc == SQL_ERROR) {
        if (!SQL_SUCCEEDED(SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1,
                state, &code, message, sizeof(message), &len))) return 1;
        printf("%s %d\n", state, (int)code);
        if (code != 3027) return 1;
    } else if (!SQL_SUCCEEDED(rc)) return 1;
    SQLFreeStmt(stmt, SQL_CLOSE);
    if (!SQL_SUCCEEDED(SQLExecDirect(stmt, (SQLCHAR *)"SELECT 1", SQL_NTS))) return 1;
    return !SQL_SUCCEEDED(SQLFetch(stmt));
}
```

## STAGE · PREPARE / EXECDIRECT {#stage-types}

{{< dbms_since "v9.0.0" >}} Standard Edition

| SQL | 문장 유형 |
|---|---:|
| CREATE STAGE | 31 |
| DROP STAGE | 32 |
| ALTER STAGE SET / RENAME TO | 33 |
| GRANT ON STAGE | 34 |
| REVOKE ON STAGE | 35 |
| SHOW STAGES, DESC STAGE, ALTER STAGE … FILE / DIRECTORY | 512 (SELECT) |

기존 30은 사용하지 않습니다. [파일 변경](/kr/dbms/sql/syntax/stage-syntax/#file-actions)은 결과 행을 읽어 STATUS와 MESSAGE를 확인하세요. [JDBC 페이지 처리](/kr/dbms/stage/listing/#jdbc-pages)

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[실습 ZIP과 접속 설정](/kr/dbms/connect/stage-transfer/#run) · [c/transfer.c](/assets/dbms/stage/transfer/c/transfer.c)

SQL이 준비되지 않은 문장 핸들을 사용합니다. ODBC는 Machbase 확장입니다. 반환 코드와 출력 인자(바이트)를 따로 확인하고 실패 시 SQLGetDiagRec으로 진단합니다. UTF-16 경로는 SQLStagePutFileW / SQLStageGetFileW, SQLStagePutOpenW / SQLStageGetOpenW 함수를 사용합니다.

- `SQLStagePutOpen` → `SQLStagePutData` → `SQLStagePutClose`. 예상 크기를 모르면 -1, 빈 파일은 Data 없이 Close합니다.
- `SQLStageGetOpen` → `SQLStageGetData` → `SQLStageGetClose`. SQL_NO_DATA까지 읽습니다. 도중에 포기하면 같은 핸들의 `SQLStageAbort`로 정리합니다.

```c
SQLBIGINT sent = 0, received = 0;
SQLRETURN rc = SQLStagePutFile(stmt, (SQLCHAR *)"sensor.csv",
                              (SQLCHAR *)"@~/c.csv", &sent);
if (SQL_SUCCEEDED(rc)) {
    rc = SQLStageGetFile(stmt, (SQLCHAR *)"@~/c.csv",
                         (SQLCHAR *)"c-copy.csv", &received);
}
```

ZIP을 푼 폴더에서 다음 명령으로 전체 예제를 실행합니다.

```bash
gcc c/transfer.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o stage-c
MACHBASE_CONNECTION_STRING="SERVER=$MACH_HOST;PORT_NO=$MACH_PORT;UID=$MACH_USER;PWD=$MACHBASE_PASSWORD;CONNTYPE=1" \
LD_LIBRARY_PATH="$MACHBASE_HOME/lib" ./stage-c
```

[전송 실패와 복구](/kr/dbms/stage/transfer-errors/)
