---
type: dbms-v2
title: Embedded API로 시간 값 바인딩과 조회
weight: 10
toc: true
original: /kr/dbms/development-tools-integration/concepts-common/embedded/
description: 프로그램 안에서 실행하는 MachEngine의 수명과 핸들 순서를 파악하고 TIME의 나노초를 검증합니다.
nextstep: connect/cli-odbc
---

{{< dbms_since "v9.0.0" >}}

애플리케이션 프로세스 안에서 MachEngine을 시작하는 C 개발자를 위한 예입니다.
네트워크에서 이미 실행 중인 DBMS에 연결하려면
[C·C++ SQLCLI의 첫 조회](/kr/dbms-v2/connect/cli-odbc/#first-query)를 사용하세요.

{{< v2-path "내장 엔진의 수명" "환경 초기화" "DB 시작" "연결과 문장 사용" "문장과 연결 해제" "DB 종료와 환경 해제" >}}

## 실행 환경 준비

- 같은 배포본의 `machEngine.h`와 MachEngine 라이브러리를 준비하세요.
  일반 SQLCLI 설치 경로에는 내장 엔진용 헤더가 포함되지 않을 수 있습니다.
- 내장 엔진 전용 실행 홈에 `share/zoneinfo`를 설치합니다.
  운영 서버가 쓰고 있는 홈과 데이터 파일을 동시에 열지 마세요.
- `MachInitialize(home, port, options, &env)`에 성공한 뒤 `MachIsDBCreated(env)`로
  데이터베이스를 확인합니다. 반환값 `1`은 이미 생성됐다는 뜻입니다.
  새 실습 홈을 처음 준비했을 때만 `MachCreateDB(env)`를 사용합니다.
- `MachStartupDB(env)`가 성공한 이후에 연결합니다. 이 글은 시작된 환경의
  문장 핸들을 전달받는 함수 예제입니다.

## 연결과 자원 정리

1. `MachConnectWithTimezone(env, user, password, database, timezone, &conn)`
2. `MachAllocStmt(conn, &stmt)`
3. `read_time(stmt)`
4. `MachFreeStmt(stmt)`
5. `MachDisconnect(conn)`

각 호출의 반환값을 확인하고 실패하면 이미 할당한 자원만 역순으로 정리합니다.
`database`와 `timezone`에 `NULL`을 주면 기본값을 사용합니다.
기존 인증 없는 연결 API를 사용하는 내장 애플리케이션에는
`MachConnectNoAuthWithTimezone(env, user, database, timezone, &conn)`도 있습니다.
이미 열린 세션의 시간대는 `ALTER SESSION`으로 바꿀 수 있습니다.

모든 세션이 끝나고 이 프로세스가 시작한 DB를 종료할 때 `MachShutdownDB(env)`를 호출합니다.
마지막에 `MachFinalize(env)`로 환경을 해제합니다. 이 단계는 각 행을 읽을 때마다 반복하지 않습니다.

## 입력 타입과 나노초 확인

`08:30:00.123456789`를 바인딩한 뒤 다시 읽어 나노초가 유지되는지 검사합니다.
SQLCLI의 `SQLGetData`는 컬럼 번호를 1부터 셉니다. MachEngine의 매개변수와 결과 컬럼 번호는 0부터 시작합니다.
아래 코드가 출력하는 세 값은 준비 시 입력 타입 번호, 실행 뒤 결과 타입 번호, 실제 나노초입니다.
`MachFetch`의 반환값은 호출 성공 여부이고, `end`는 더 읽을 행이 있는지를 나타냅니다.
반환값이 0이어도 `end=1`이면 행이 없으므로 컬럼을 읽지 마세요. `is_null`은 행을 얻은 뒤 확인합니다.

```c
#include <stdio.h>
#include <machEngine.h>

int read_time(void *stmt)
{
    MachEngineTime input = {8, 30, 0, 123456789}, result = {0};
    MachEngineParamInfo info = {0};
    int end = 0, type = 0, size = 0;
    char is_null = 0;
    if (MachPrepare(stmt, "SELECT ? AS start_time") ||
        MachParamInfo(stmt, 0, &info) ||
        MachBindTime(stmt, 0, &input) || MachExecute(stmt) ||
        MachColumnType(stmt, 0, &type, &size) ||
        MachFetch(stmt, &end) || end ||
        MachColumnDataTime(stmt, 0, &result, &is_null) || is_null)
        return 1;
    printf("%d %d %09d\n", info.mType, type, result.mNanosecond);
    return 0;
}
```

출력은 `-1 19 123456789`입니다. 준비 시 `MACH_DATA_TYPE_UNKNOWN`이던 타입이 실행 후 `MACH_DATA_TYPE_TIME`으로 바뀝니다.
파라미터와 컬럼 번호는 0부터 셉니다.

| SQL | C | Bind | Fetch |
|---|---|---|---|
| BOOLEAN | int (0, 1) | MachBindBoolean | MachColumnDataBoolean |
| DATE | MachEngineDate | MachBindDate | MachColumnDataDate |
| TIME | MachEngineTime | MachBindTime | MachColumnDataTime |
| TIMESTAMP WITHOUT TIME ZONE | MachEngineLocalTimestamp | MachBindLocalTimestamp | MachColumnDataLocalTimestamp |

타입 지정 NULL은 `MachEngineBindParam`의 `mType`에 실제 타입을 넣고 `mIsNull=1`로 설정한 뒤 `MachBindParam`에 전달합니다.
APPEND의 `mDateDays`는 2000-01-01 기준 일수, `mTimeNanos`는 자정 이후 나노초, `mBoolean`은 0 또는 1입니다.

## 오류 진단

`read_time`이 1을 반환하면 실패한 호출, 조회 종료와 NULL을 구분합니다. API 호출이 실패했다면
문장을 해제하기 전에 `MachErrorSQLState(stmt)`, `MachErrorCode(stmt)`와 `MachErrorMsg(stmt)`를 읽습니다. `MachErrorPosition`,
`MachErrorColumn`, `MachErrorParameter`는 정보가 없으면 0을 반환합니다. 오류가 없으면 SQLSTATE는 `00000`입니다.

시계열 SQL은 실행과 행 수신 중 모두 동률 오류가 발생할 수 있습니다. 다음 요청 전에 `MachErrorCode(stmt)`, `MachErrorSQLState(stmt)`
진단을 확인하세요. 오류 번호 2391은 동률 충돌이며 SQLSTATE `21000`은 다른 오류에도 쓰입니다.
[이전 서버와의 호환성](/kr/dbms-v2/reference/error-codes/#tie-conflict)
