---
type: dbms
title: JDBC · 트랜잭션과 커넥션 풀
weight: 30
toc: true
description: Java에서 두 변경을 함께 확정하거나 저장점으로 일부분만 되돌리고, 커밋 상태와 연결 반환 시점을 확인합니다.
nextstep: connect/jdbc/database-metadata
aliases:
  - /dbms/development-tools-integration/jdbc/transaction-pooling/
  - /dbms/reference/sdk-api/jdbc/transaction-pooling/
  - /dbms-9.0/development-tools-integration/jdbc/transaction-pooling/
  - /dbms-9.0/reference/sdk-api/jdbc/transaction-pooling/
---

{{< dbms_since >}}

Machbase JDBC는 Standard Edition의 TRANSACTION 테이블에서 표준 JDBC 로컬 트랜잭션을
지원합니다. Cluster Edition에는 TRANSACTION 테이블이 없으므로 이 페이지의 트랜잭션
기능을 적용하지 않습니다.

{{< dbms-path "하나의 요청에서 연결 사용" "연결 대여" "자동 커밋 해제" "여러 문장 실행" "확정 또는 취소" "결과와 연결 닫기" >}}

| 판단할 상황 | 처리 방법 |
|---|---|
| 한 문장이라도 실패하면 요청 전체 취소 | [commit과 rollback](#commit과-rollback) |
| 앞선 변경은 유지하고 마지막 시도만 취소 | [저장점](#savepoint) |
| 테이블 생성과 데이터 입력을 함께 처리 | [DDL의 선행 커밋](#ddl) 확인 |
| 다음 요청이 다른 데이터베이스를 사용 | [풀 반환과 초기화](#connectionpooldatasource) 확인 |

## TRANSACTION 테이블 생성

다음 SQL을 실습 데이터베이스에서 한 번 실행합니다.
Java 코드 조각은 [첫 연결](/kr/dbms/connect/jdbc/#first-query)에서 연 `Connection`을
`connection`이라는 변수로 사용합니다. `import`는 클래스 선언 앞에 둡니다.

```sql
CREATE TRANSACTION TABLE sensor_tx
(
    id         INTEGER PRIMARY KEY,
    parent_id  INTEGER,
    name       VARCHAR(64),
    value      DECIMAL(20, 4),
    created_at DATETIME,
    payload    BINARY
);
```

## commit과 rollback

`setAutoCommit(false)`, `commit()`과 `rollback()`을 사용합니다. 애플리케이션에서 SQL
`BEGIN`을 직접 전송할 필요가 없습니다.

```java
import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.SQLException;

connection.setAutoCommit(false);

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx (id, value) VALUES (?, ?)")) {
    statement.setInt(1, 1);
    statement.setBigDecimal(2, new BigDecimal("10.5000"));
    statement.executeUpdate();
    connection.commit();
} catch (SQLException exception) {
    try {
        connection.rollback();
    } catch (SQLException rollbackException) {
        exception.addSuppressed(rollbackException);
    }
    throw exception;
}
```

정상 실행하면 `id=1` 행의 `value`가 `10.5000`입니다. 같은 예제를 다시 실행하면
기본 키가 중복될 수 있습니다. 이미 확정한 행은 자동으로 삭제되지 않습니다.

`setAutoCommit(false)`는 즉시 `BEGIN`을 보내지 않습니다. 수동 모드의 첫 Statement를
실행할 때 트랜잭션을 시작합니다. 커밋 또는 롤백 뒤에도 auto-commit은 `false`로
유지되며 다음 Statement가 새 트랜잭션을 시작합니다.

- `setAutoCommit(true)`로 전환할 때 활성 트랜잭션이 있으면 먼저 커밋합니다.
- auto-commit이 `true`일 때 `commit()`이나 `rollback()`을 호출하면 SQLState `25000`이
  발생합니다.
- Connection을 닫을 때 완료하지 않은 트랜잭션은 롤백됩니다.
- 커밋과 롤백은 열린 ResultSet을 닫지만 Statement는 재사용할 수 있습니다.

## 저장점으로 일부 변경 취소 {#savepoint}

{{< dbms_since "v9.0.0" >}}

JDBC 3.1.0과 저장점을 지원하는 Standard 서버에서는 `setSavepoint()`를 사용할 수 있습니다.
먼저 `connection.getMetaData().supportsSavepoints()`의 반환값을 확인하세요.
다음 예제는 앞에서 입력한 `id=1` 행이 있는 실습용 `sensor_tx`에 두 번 변경을 적용합니다.
실습 전용 연결에서 실행하고 종료 후 연결을 닫습니다.

```java
if (!connection.getMetaData().supportsSavepoints()) {
    throw new java.sql.SQLFeatureNotSupportedException("Savepoint");
}
connection.setAutoCommit(false);
try (java.sql.Statement st = connection.createStatement()) {
    st.executeUpdate("UPDATE sensor_tx SET value = 11 WHERE id = 1");
    java.sql.Savepoint beforeTrial = connection.setSavepoint("before_trial");
    st.executeUpdate("UPDATE sensor_tx SET value = 99 WHERE id = 1");
    connection.rollback(beforeTrial);
    connection.releaseSavepoint(beforeTrial);
    connection.commit();
} catch (java.sql.SQLException error) {
    try {
        connection.rollback();
    } catch (java.sql.SQLException rollbackError) {
        error.addSuppressed(rollbackError);
    }
    throw error;
}
```

| 시점 | 같은 연결에서 읽는 `value` |
|---|---|
| 변경 전 | 10.5000 |
| 저장점 설정 | 11.0000 |
| 시험 변경 | 99.0000 |
| `rollback(beforeTrial)` | 11.0000 |
| `releaseSavepoint` 후 `commit` | 다른 연결에서도 11.0000 |

저장점까지 되돌려도 저장점은 남습니다. `releaseSavepoint`로 해제한 뒤 전체 변경을 확정하거나
취소하세요. 전체 커밋·롤백 또는 연결 종료 후에는 해당 저장점 객체를 재사용할 수 없습니다.
자동 커밋 중 생성은 SQLState `25000`, 현재 트랜잭션에 속하지 않는 저장점 사용은 `3B001`로 실패합니다.
기존 JDBC 3.0.0은 이 API를 지원하지 않습니다.
[SQL 저장점의 동작](/kr/dbms/tables/transaction/transaction/#transaction-savepoints)도 확인하세요.

## 격리 수준과 cursor

{{< dbms_version_status "changed" "v9.0.0" >}}

`connection.getTransactionIsolation()`으로 **현재 연결이 보고하는** 값을 확인하세요.

| 드라이버와 서버 | JDBC에서 보고하는 격리 수준 |
|---|---|
| JDBC 3.1.0에서 `TX_SAVEPOINTS=1`을 보고한 서버 | `Connection.TRANSACTION_REPEATABLE_READ` |
| JDBC 3.0.0 또는 3.1.0에서 저장점을 지원하지 않는 서버 | `Connection.TRANSACTION_SERIALIZABLE` |

보고된 값과 다른 격리 수준을 요청하면 `SQLFeatureNotSupportedException`이 발생합니다.
지원하는 holdability는 `ResultSet.CLOSE_CURSORS_AT_COMMIT`입니다. 커밋 전에 필요한
ResultSet을 모두 읽거나 커밋 후 다시 조회하세요.

## 테이블 종류별 동작

{{< dbms_version_status "changed" "v9.0.0" >}}

| 작업 | 9.0에서 JDBC 수동 커밋 모드의 처리 |
|---|---|
| TRANSACTION 테이블 DML·SELECT | 같은 트랜잭션에 참여합니다. |
| LOG·TAG 테이블 SELECT | 실행할 수 있습니다. |
| TRANSACTION 변경 전 첫 LOG 쓰기 | 드라이버가 자동 커밋으로 다시 실행할 수 있습니다. 이후 `rollback()`으로 취소할 수 없습니다. |
| TRANSACTION 변경 후 LOG 쓰기 | 오류 2387이 발생할 수 있습니다. |
| TAG 쓰기 | 독립 실행도 오류 2388로 거절됩니다. 자동 커밋을 켠 별도의 연결로 처리하세요. |
| DDL 실행 | [앞선 변경을 확정](#ddl)하므로 데이터 변경과 분리하세요. |

8.7.4의 JDBC에서는 단독 TAG 변경을 수동 커밋 모드에서 롤백할 수 있었습니다.
이전 버전에서 TRANSACTION 변경 직후 DDL이 거절되던 경우에도 9.0에서는 먼저 커밋될 수 있습니다.
기존 앱에서 한 요청으로 묶던 작업은 [트랜잭션 적용 범위](/kr/dbms/tables/transaction/transaction/)를 다시 확인하세요.

여러 TRANSACTION 테이블의 변경은 같은 연결에서 하나의 트랜잭션으로 커밋하거나 롤백합니다.
커밋 응답을 받지 못했다면 새 연결에서 업무 키로 결과를 확인한 뒤 재시도하세요.

## DataSource

`MachDataSource`는 애플리케이션 서버나 프레임워크에 연결 속성을 주입할 때 사용합니다.

```java
import com.machbase.jdbc.MachDataSource;
import java.sql.Connection;

MachDataSource dataSource = new MachDataSource();
dataSource.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
dataSource.setUser(System.getenv("MACH_USER"));
dataSource.setPassword(System.getenv("MACHBASE_PASSWORD"));
dataSource.setLoginTimeout(10);

try (Connection connection = dataSource.getConnection()) {
    // SQL을 실행합니다.
}
```

DataSource는 URL, 사용자, password, login 시간 초과, 로그 writer와 JDBC `Wrapper` 계약을
지원합니다.

## ConnectionPoolDataSource

`MachConnectionPoolDataSource`는 물리 연결을 직접 노출하지 않고 논리 Connection을
반환합니다.

```java
import com.machbase.jdbc.MachConnectionPoolDataSource;
import java.sql.Connection;
import javax.sql.PooledConnection;

MachConnectionPoolDataSource source =
    new MachConnectionPoolDataSource();
source.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
source.setUser(System.getenv("MACH_USER"));
source.setPassword(System.getenv("MACHBASE_PASSWORD"));

PooledConnection pooled = source.getPooledConnection();
try {
    try (Connection logical = pooled.getConnection()) {
        // logical connection을 사용합니다.
    }
} finally {
    pooled.close();
}
```

한 PooledConnection에서는 논리 핸들 하나만 활성화합니다. 논리 Connection을 닫으면
다음 상태를 초기화한 뒤 `connectionClosed` 이벤트가 한 번 발생합니다.

- 완료하지 않은 트랜잭션 롤백
- auto-commit 복원
- URL에서 결정한 초기 카탈로그 복원
- 네트워크 시간 초과 복원

이전 논리 연결의 `close()`가 끝난 다음에 새 연결을 빌리세요. 닫힌
Connection, Statement 또는 DatabaseMetaData는 다음 연결을 대여한 요청에서 재사용할 수 없으며
SQLState `08003`이 발생합니다. Statement pooling은 지원하지 않습니다.

SQLState 클래스 `08`의 치명적 연결 오류는 물리 연결을 폐기하고
`connectionErrorOccurred`를 발생시킵니다. duplicate 키와 같은 클래스 `23` 오류는 연결
손상이 아니므로 연결 오류 이벤트를 발생시키지 않습니다.

## HikariCP

```java
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

HikariConfig config = new HikariConfig();
config.setJdbcUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
config.setUsername(System.getenv("MACH_USER"));
config.setPassword(System.getenv("MACHBASE_PASSWORD"));
config.setMaximumPoolSize(10);
config.setMinimumIdle(2);
config.setConnectionTimeout(30_000);
config.setIdleTimeout(600_000);
config.setMaxLifetime(1_800_000);
config.addDataSourceProperty("TIMEZONE", "+0900");

try (HikariDataSource dataSource = new HikariDataSource(config);
     Connection connection = dataSource.getConnection()) {
    // SQL을 실행합니다.
}
```

논리 Connection은 try-with-resources로 즉시 반환하고 반환한 핸들을 보관하지 않습니다.

## Network timeout

`setNetworkTimeout(executor, milliseconds)`는 소켓 읽기 시간 초과를 밀리초 단위로
설정하며 `0`은 제한 없음입니다. 음수 값, null executor 또는 작업을 거부하는 executor에는
`SQLException`이 발생합니다.

실제 네트워크 시간 초과가 만료되면 SQLState 클래스 `08`의 예외가 발생하고 물리 연결은
유효하지 않은 상태가 됩니다. 해당 연결에서 만든 Statement와 ResultSet을 재사용하지 말고
새 연결을 대여합니다. 활성 트랜잭션의 I/O 실패는 자동으로 재실행하지 않습니다.

## DDL과 선행 커밋 {#ddl}

{{< dbms_version_status "changed" "v9.0.0" >}}

저장점·열린 커서·Append 등으로 실행 전 거절되는 경우를 먼저 확인하세요. 선행 커밋 단계까지
진행한 DDL은 뒤에서 오류가 나더라도 앞선 변경을 확정할 수 있습니다. 예외 후 `rollback()`으로
그 커밋을 취소할 수 없습니다. 트랜잭션을 재개하지 못했으면 연결을 폐기하세요.

[커밋 결과 확인하기](/kr/dbms/tables/transaction/transaction/#ddl90)

## 수동 커밋과 DDL 실습

{{< dbms_since "v9.0.0" >}}

이 실습은 Java 코드가 테이블 두 개를 만들고 다른 연결의 SQL로 결과를 확인합니다.
Standard에서 새 연결 `conn`을 준비하세요. `MB90_j49`와 `MB90_j49_log`가 모두 없는 실습 DB에서
진행합니다. 자바 파일에 `import java.sql.*;`을 선언하고 아래 코드를 연결을 연 메서드 안에서 실행합니다.

두 번째 `CREATE`를 준비할 때는 커밋하지 않습니다. `p.execute()`가 DDL을 실행할 때 1번 행이
확정되고 자동 커밋 설정은 `false`로 유지됩니다. 롤백 후에는 두 테이블과 1번 행만 남습니다.

```java
conn.setAutoCommit(false);
try (Statement s = conn.createStatement()) {
    s.execute("CREATE TABLE MB90_j49(id INTEGER)");
    s.execute("INSERT INTO MB90_j49 VALUES(1)");
    try (PreparedStatement p =
             conn.prepareStatement("CREATE TABLE MB90_j49_log(id INTEGER)")) {
        p.execute();
    }
    s.execute("INSERT INTO MB90_j49 VALUES(2)");
    conn.rollback();
}
```

`MB90_j49_log`라는 이름에도 불구하고 SQL은 `CREATE TABLE`입니다. 9.0의 기본 타입을 사용합니다.
Java 예제가 `conn.rollback()`까지 성공한 후 같은 DB·소유자의 다른 연결에서 아래를 실행하세요.
SQL만 실행해 `ERR-02025`를 받았다면 앞의 Java 코드가 만든 테이블이 있는지부터 확인하세요.

```sql
SELECT id FROM MB90_j49 ORDER BY id;
SELECT COUNT(*) FROM MB90_j49_log;
```

첫 결과는 `1` 한 행이고 다음 결과는 `0`입니다. 결과 확인 후 `MB90_j49_log`와 `MB90_j49`를 삭제하고 연결을 닫으세요. 여러 변경문은 `addBatch()`마다 한 문장씩 등록하고
`executeBatch()`를 호출하세요.
