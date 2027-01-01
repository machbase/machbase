#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static void diagnostic(SQLSMALLINT type, SQLHANDLE handle) {
    SQLCHAR state[6], message[SQL_MAX_MESSAGE_LENGTH + 1];
    SQLINTEGER code;
    SQLSMALLINT length;
    if (SQL_SUCCEEDED(SQLGetDiagRec(type, handle, 1, state, &code,
                                    message, sizeof(message), &length)))
        fprintf(stderr, "%s %d %s\n", state, (int)code, message);
}

static int same_files(void) {
    FILE *a = fopen("sensor.csv", "rb"), *b = fopen("c-copy.csv", "rb");
    int x, y, ok = 0;
    if (a && b) {
        do { x = fgetc(a); y = fgetc(b); } while (x == y && x != EOF);
        ok = x == EOF && y == EOF && !ferror(a) && !ferror(b);
    }
    if (a) fclose(a);
    if (b) fclose(b);
    return ok;
}

static int transfer(SQLHSTMT stmt) {
    SQLBIGINT sent, received, size, n, m;
    unsigned char data[] = {97, 98, 99, 0, 100, 101, 102}, buf[4];
    SQLUINTEGER count;
    size_t offset = 0;
    SQLRETURN rc;
    if (!SQL_SUCCEEDED(SQLStagePutFile(stmt, (SQLCHAR *)"sensor.csv",
                                       (SQLCHAR *)"@~/c.csv", &sent))) goto error;
    if (!SQL_SUCCEEDED(SQLStageGetFile(stmt, (SQLCHAR *)"@~/c.csv",
                                       (SQLCHAR *)"c-copy.csv", &received))) goto error;
    if (sent != received || !same_files()) return 1;
    if (!SQL_SUCCEEDED(SQLStagePutOpen(stmt, (SQLCHAR *)"@~/c.bin", sizeof(data)))) goto error;
    if (!SQL_SUCCEEDED(SQLStagePutData(stmt, data, 3)) ||
        !SQL_SUCCEEDED(SQLStagePutData(stmt, data + 3, sizeof(data) - 3)) ||
        !SQL_SUCCEEDED(SQLStagePutClose(stmt, &n))) goto abort_transfer;
    if (!SQL_SUCCEEDED(SQLStageGetOpen(stmt, (SQLCHAR *)"@~/c.bin", &size))) goto error;
    for (;;) {
        rc = SQLStageGetData(stmt, buf, sizeof(buf), &count);
        if (rc == SQL_NO_DATA) break;
        if (!SQL_SUCCEEDED(rc) || !count || count > sizeof(data) - offset ||
            memcmp(buf, data + offset, count) != 0) goto abort_transfer;
        offset += count;
    }
    if (!SQL_SUCCEEDED(SQLStageGetClose(stmt, &m))) goto abort_transfer;
    if (offset != sizeof(data) || n != sizeof(data) || n != m) return 1;
    printf("OK %lld %lld\n", (long long)sent, (long long)n);
    return 0;
abort_transfer:
    diagnostic(SQL_HANDLE_STMT, stmt);
    SQLStageAbort(stmt);
    return 1;
error:
    diagnostic(SQL_HANDLE_STMT, stmt);
    return 1;
}

int main(void) {
    SQLHENV env;
    SQLHDBC dbc;
    SQLHSTMT stmt;
    int result = 1;
    SQLCHAR *dsn = (SQLCHAR *)getenv("MACHBASE_CONNECTION_STRING");
    if (!dsn || !SQL_SUCCEEDED(SQLAllocEnv(&env))) return 1;
    if (SQL_SUCCEEDED(SQLAllocConnect(env, &dbc))) {
        if (SQL_SUCCEEDED(SQLDriverConnect(dbc, NULL, dsn, SQL_NTS, NULL, 0, NULL,
                                           SQL_DRIVER_NOPROMPT))) {
            if (SQL_SUCCEEDED(SQLAllocStmt(dbc, &stmt))) {
                result = transfer(stmt);
                SQLFreeStmt(stmt, SQL_DROP);
            } else diagnostic(SQL_HANDLE_DBC, dbc);
            SQLDisconnect(dbc);
        } else diagnostic(SQL_HANDLE_DBC, dbc);
        SQLFreeConnect(dbc);
    }
    SQLFreeEnv(env);
    return result;
}
