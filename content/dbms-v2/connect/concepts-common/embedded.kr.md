---
type: dbms-v2
title: Embedded API 사용법
weight: 10
toc: true
original: /kr/dbms/development-tools-integration/concepts-common/embedded/
---

{{< dbms_since "v9.0.0" >}}

이 예제는 `machEngine.h`와 MachEngine 라이브러리를 사용합니다. 별도 실행 홈에 `share/zoneinfo`를 설치하고 DB를 시작한 뒤 아래 순서로
연결합니다.

1. `MachConnectWithTimezone(env, user, password, database, timezone, &conn)`
2. `MachAllocStmt(conn, &stmt)`
3. `read_time(stmt)`
4. `MachFreeStmt(stmt)`
5. `MachDisconnect(conn)`

각 호출의 반환값을 확인하세요. database와 timezone의 NULL은 기본값을 사용합니다. 인증 없는 연결에는
`MachConnectNoAuthWithTimezone(env, user, database, timezone, &conn)`을 사용합니다. 기존 연결은 ALTER SESSION으로
지역을 바꿀 수 있습니다.

## 입력 타입과 나노초 확인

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

다음 호출 전에 `MachErrorSQLState(stmt)`와 `MachErrorCode(stmt)`를 읽습니다. `MachErrorPosition`,
`MachErrorColumn`, `MachErrorParameter`는 정보가 없으면 0을 반환합니다. 오류가 없으면 SQLSTATE는 `00000`입니다.

시계열 SQL은 실행과 행 수신 중 모두 동률 오류가 발생할 수 있습니다. 다음 요청 전에 `MachErrorCode(stmt)`, `MachErrorSQLState(stmt)`
진단을 확인하세요. 오류 번호 2391은 동률 충돌이며 SQLSTATE `21000`은 다른 오류에도 쓰입니다.
[이전 서버와의 호환성](/kr/dbms-v2/reference/error-codes/#tie-conflict)
