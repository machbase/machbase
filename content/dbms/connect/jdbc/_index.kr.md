---
type: dbms
title: JDBC 드라이버와 Java 연결
weight: 50
toc: true
description: 실제로 로드한 JAR 버전을 확인하고, Java로 서버에 접속해 LOG 테이블에 측정값을 입력한 뒤 조회합니다.
nextstep: connect/jdbc/prepared-types
aliases:
  - /dbms/development-tools-integration/jdbc/
  - /dbms/reference/sdk-api/jdbc/
  - /dbms-9.0/development-tools-integration/jdbc/
  - /dbms-9.0/reference/sdk-api/jdbc/
---

{{< dbms_since >}}

**JDBC**(Java Database Connectivity)는 Java 프로그램이 데이터베이스에 연결해 SQL을
실행하고 결과를 읽는 표준 API입니다. Machbase JDBC 드라이버가 Java의 요청을 서버에 전달합니다. 예를
들어 온도 이력을 조회하는 앱은 `Connection`으로 연결을 유지하고 `ResultSet`에서 측정값을 한 행씩
읽습니다.

Java 앱을 배포할 때는 프로그램이 실제로 읽는 `machbase.jar`부터 확인하세요.
같은 서버라도 JAR에 따라 사용할 수 있는 기능이 다릅니다.
처음이라면 [연결 확인](#first-query)을 마치고 [LOG 입력과 조회](#빠른-시작)를 진행합니다.

{{< dbms-cards >}}
connect/jdbc/prepared-types|준비문과 바인딩|반복 실행할 쿼리의 입력 타입과 NULL 지정
connect/jdbc/resultset-lob|조회 결과 읽기|숫자 0과 NULL 구분, 스트림과 LOB 처리
connect/jdbc/transaction-pooling|트랜잭션과 연결 풀|변경 확정·취소, 저장점, 연결 반환
connect/jdbc/append-api|연속 입력|수집한 행을 한 세션에서 전송하고 결과 확인
connect/jdbc/database-metadata|테이블과 지원 기능|현재 연결에서 스키마와 키, 기능 확인
connect/jdbc/migration-troubleshooting|이전 버전과 오류|접속·커밋·시간 초과 문제 진단
{{< /dbms-cards >}}

## 데이터 변경 없이 첫 연결 확인 {#first-query}

[공통 연결 환경](/kr/dbms/connect/#공통-연결-정보)의 `MACH_HOST`, `MACH_PORT`, `MACH_USER`,
`MACHBASE_PASSWORD`를 프로그램을 실행하는 셸에 설정합니다.
[JDBC 드라이버](#드라이버-설치)의 JAR과 JDK를 준비합니다. Linux 또는 macOS 셸에서 컴파일하고 실행합니다. Windows 명령 프롬프트에서는 클래스 경로 구분자로 세미콜론을 쓰고 `%MACHBASE_HOME%`을 사용합니다.

**CheckServer.java**

```java
import java.sql.*;

public class CheckServer {
    public static void main(String[] args) throws SQLException {
        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";
        try (Connection conn = DriverManager.getConnection(
                 url, System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT EDITION FROM V$VERSION")) {
            if (!rs.next()) throw new SQLException("V$VERSION returned no rows");
            System.out.println(rs.getString(1));
            System.out.println(conn.getMetaData().getDriverVersion());
        }
    }
}
```

```bash
javac -encoding UTF-8 -cp "$MACHBASE_HOME/lib/machbase.jar" CheckServer.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" CheckServer
```

Standard 서버라면 `STANDARD`가 한 행에 표시됩니다. 두 번째 줄은 실제 로드된 JDBC 드라이버 버전입니다. SQL이 실행되지 않고 `No suitable driver`가 나오면 URL과 클래스 경로에서 `machbase.jar`를 확인하세요.

## 실행 환경 확인

Machbase JDBC 드라이버는 Java 8을 기준으로 JDBC 4.2 핵심 API를 제공합니다. 표준 JDBC
API로 서버에 연결하고 PreparedStatement, 타입 지정 조회와 바인딩, 데이터베이스
메타데이터, 로컬 트랜잭션과 커넥션 풀을 사용할 수 있습니다.

| 항목 | 값 |
|------|----|
| Java 바이트코드 기준 | Java 8 |
| 드라이버가 보고하는 JDBC 버전 | 4.2 |
| 드라이버 버전 | 9.0 번들의 `3.1.0`과 기존 `3.0.0` 등. `getDriverVersion()`으로 확인 |
| JDBC URL | `jdbc:machbase://<host-list>/[database]` |
| `Driver.jdbcCompliant()` | `false` |

`jdbcCompliant()`는 SQL-92 Entry Level 전체 준수 여부를 나타냅니다.
`false`가 나와도 지원하는 JDBC 4.2 기능을 사용할 수 있습니다. 애플리케이션에서는 필요한 선택 기능을
`DatabaseMetaData`의 기능 메서드로 확인합니다.

## 다중 데이터베이스

URL 경로 또는 `database` 연결 속성으로 초기 데이터베이스를 지정할 수 있습니다.
다음 예제는 `FACTORY_A`에 접근할 수 있는 `APP_A` 계정과 비밀번호 `password`를 사용합니다.

```java
String url = "jdbc:machbase://127.0.0.1:5656/factory_a";
try (Connection conn = DriverManager.getConnection(url, "APP_A", password)) {
    System.out.println(conn.getCatalog());
    conn.setCatalog("FACTORY_A");
}
```

`getCatalog()`와 `setCatalog()`는 서버 현재 데이터베이스와 동기화됩니다. URL 경로와
설정 속성을 동시에 지정하면 값이 같아야 하며, JDBC 메타데이터에서 카탈로그는 데이터베이스,
스키마는 소유자입니다. pooled 연결은 반환 시 초기 카탈로그로 복원되는지 확인하고,
준비된 문장과 append 핸들은 생성 시점 데이터베이스에 고정된다는 점을 고려합니다.

## 드라이버 설치

### JAR 파일 사용

서버 설치 디렉터리의 `lib/machbase.jar`를 Java 애플리케이션을 실행할 컴퓨터의
클래스 경로에 추가합니다. 설치 디렉터리가 없는 컴퓨터에서는 [첫 연결](#first-query)의
두 명령 모두에서 JAR 경로를 복사한 위치로 바꾸세요.

```bash
java -version
javac -version
ls -l "$MACHBASE_HOME/lib/machbase.jar"
```

`javac`가 없으면 컴파일 단계에 사용할 JDK를 먼저 준비하세요.
다음은 이미 작성한 `MyApp.java`를 로컬 JAR로 빌드하는 예입니다.

```bash
javac -classpath ".:$MACHBASE_HOME/lib/machbase.jar" MyApp.java
java -classpath ".:$MACHBASE_HOME/lib/machbase.jar" MyApp
```

JAR에는 `META-INF/services/java.sql.Driver`가 포함되어 있습니다. JDBC 4.0 이후 환경에서는
`Class.forName("com.machbase.jdbc.MachDriver")`를 호출하지 않아도 드라이버가 자동으로
등록됩니다. 기존 애플리케이션의 명시적 호출은 그대로 사용할 수 있습니다.

### Maven

Maven이나 Gradle을 사용할 때는 다음 중 하나로 의존성을 선언합니다. 같은 프로그램에
로컬 JAR과 저장소의 JAR을 동시에 넣으면 의도하지 않은 버전이 로드될 수 있습니다.

```xml
<dependency>
    <groupId>com.machbase</groupId>
    <artifactId>machjdbc</artifactId>
    <version>{{< jdbc_version >}}</version>
</dependency>
```

### Gradle

```groovy
dependencies {
    implementation 'com.machbase:machjdbc:{{< jdbc_version >}}'
}
```

예시의 [Maven 패키지 버전](https://mvnrepository.com/artifact/com.machbase/machjdbc)과
런타임 드라이버 버전(예: `3.0.0`, `3.1.0`)은 따로 관리합니다. 필요한 기능을 제공하는 배포본을
선택하고, 실제 실행 환경의 [드라이버 버전](#버전-확인)과
[지원 메서드](/kr/dbms/connect/jdbc/database-metadata/#지원-범위-확인)를 대조하세요.

## 서버에 연결

사용자 이름과 비밀번호는 소스 코드에 기록하지 않고 환경 변수나 비밀 관리 시스템으로
전달합니다.

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;

String url = "jdbc:machbase://127.0.0.1:5656/machbasedb";

Properties properties = new Properties();
properties.setProperty("user", System.getenv("MACH_USER"));
properties.setProperty("password", System.getenv("MACHBASE_PASSWORD"));

try (Connection connection =
         DriverManager.getConnection(url, properties)) {
    // SQL을 실행합니다.
}
```

### 연결 옵션

연결 옵션은 `Properties` 또는 URL 쿼리 문자열로 지정합니다. `randomHost`는
`Properties`에서 지정하거나 다중 호스트 URL의 `^` 구분자를 사용합니다.

| 옵션 | 설명 |
|------|------|
| `user`, `password` | 비밀번호 인증 정보 |
| `TIMEZONE` | 세션 타임존. `+0900` 형식을 사용합니다. |
| `randomHost` | 호스트 목록에서 첫 연결 대상을 무작위로 선택합니다. |
| `maxStatements` | 풀링 연결의 최대 캐시 Statement 수 |
| `CONNECTION_TIMEOUT` | 소켓 연결 시간 초과(초). `0`은 제한 없음입니다. |
| `SOCKET_TIMEOUT` | 소켓 읽기 시간 초과(초). `0`은 제한 없음입니다. |
| `characterEncoding` | 클라이언트 문자 인코딩 |
| `AUTH_MODE` | `PASSWORD` 또는 `CHALLENGE` |
| `AUTH_SIG_SCHEME` | `ECDSA`, `RSA_PKCS1_V15`, `RSA_PSS` |
| `AUTH_KEY_FILE` | PEM 개인키 파일 경로 |

```java
String url =
    "jdbc:machbase://127.0.0.1:5656/machbasedb?TIMEZONE=+0900";
```

<a id="jdbc-multi-host"></a>

### 다중 호스트 연결

{{< dbms_since "v8.5.0" >}}

하나의 JDBC URL에 여러 호스트를 지정할 수 있습니다.

| 선택 방식 | 지정 방법 | 동작 |
|-----------|-----------|------|
| 순차 선택 | 호스트를 `,`로 구분 | URL에 작성한 순서대로 연결을 시도합니다. |
| 무작위 시작 | 호스트를 `^`로 구분 | 호스트 목록에서 첫 연결 대상을 무작위로 선택합니다. |
| 무작위 시작 | `Properties`에 `randomHost=true` 지정 | `,`로 구분한 목록에서 첫 연결 대상을 무작위로 선택합니다. |

다음 URL은 `db1` 연결에 실패하면 `db2`에 연결을 시도합니다.

```java
String url =
    "jdbc:machbase://db1.example.com:5656,db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

`^` 구분자를 사용하면 첫 연결 대상을 무작위로 선택합니다.

```java
String url =
    "jdbc:machbase://db1.example.com:5656^db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

`randomHost` 설정 속성을 사용하려면 `,`로 호스트를 구분합니다.

```java
Properties properties = new Properties();
properties.setProperty("randomHost", "true");

String url =
    "jdbc:machbase://db1.example.com:5656,db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

- `,`와 `^` 구분자를 하나의 URL에서 함께 사용할 수 없습니다.
- 호스트가 연결을 거부하면 다음 호스트를 시도합니다. 모든 시도가 실패하면 `DriverManager.getConnection()`이 `SQLException`을 발생시킵니다.
- {{< dbms_since "v8.7.0" >}} 연결 시간 초과나 소켓 오류처럼 연결 단계에서 발생하는 다른 I/O 오류에도 다음 호스트를 시도합니다.
- `CONNECTION_TIMEOUT`은 호스트별 연결 시도에 적용됩니다. 따라서 전체 연결 대기 시간은
  호스트 수와 각 호스트의 응답 시간에 따라 길어질 수 있습니다.
- `SOCKET_TIMEOUT`은 연결된 소켓의 읽기 대기 시간을 제한하며 호스트 선택 순서를 변경하지
  않습니다.

다중 호스트 전환은 새 연결 또는 재연결 과정의 소켓 연결에 적용됩니다. 연결이 끊긴 뒤
자동 reconnect가 성공해도 이전 Statement, PreparedStatement와 ResultSet은 재사용하지
않습니다. 진행 중이던 SQL의 성공 여부나 안전한 재실행을 보장하지 않으므로, 활성
트랜잭션에서 연결 오류가 발생하면 연결을 폐기하고 업무의 멱등성 정책에 따라 전체
트랜잭션을 다시 실행합니다.

## AUTH KEY 인증

공개키 기반 challenge 인증에서는 비밀번호 대신 로컬 개인키로 서버 challenge에
서명합니다.

```java
Properties properties = new Properties();
properties.setProperty("user", "app_user");
properties.setProperty("AUTH_MODE", "CHALLENGE");
properties.setProperty("AUTH_SIG_SCHEME", "ECDSA");
properties.setProperty(
    "AUTH_KEY_FILE", "/opt/machbase/keys/app_user_ecdsa.pem");

Connection connection = DriverManager.getConnection(
    "jdbc:machbase://127.0.0.1:5656/machbasedb", properties);
```

- `AUTH_MODE=CHALLENGE`에서는 `password`를 인증에 사용하지 않습니다.
- `AUTH_KEY_FILE`은 필수입니다.
- `AUTH_SIG_SCHEME`을 생략하면 키 종류에 맞는 기본 서명 방식을 선택합니다.
- POSIX 환경에서는 개인키 파일 권한을 `600`으로 제한합니다.

## 빠른 시작

실습 계정에 테이블을 만들고 읽고 쓰는 권한이 필요합니다.
아래 코드는 `JdbcQuickStart.java`로 저장하세요. `JDBC_SENSOR`가 이미 있으면 생성 단계에서
멈추므로 비어 있는 실습 데이터베이스를 선택하거나 예제 전체에서 테이블명을 바꾸세요.

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Properties;

public class JdbcQuickStart {
    public static void main(String[] args) throws Exception {
        Properties properties = new Properties();
        properties.setProperty("user", System.getenv("MACH_USER"));
        properties.setProperty(
            "password", System.getenv("MACHBASE_PASSWORD"));

        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";

        try (Connection connection = DriverManager.getConnection(url, properties);
             Statement statement = connection.createStatement()) {
            statement.execute(
                "CREATE LOG TABLE jdbc_sensor " +
                "(ts DATETIME, name VARCHAR(40), value DOUBLE)");

            try (PreparedStatement insert = connection.prepareStatement(
                     "INSERT INTO jdbc_sensor VALUES (?, ?, ?)")) {
                insert.setLong(1, System.currentTimeMillis() * 1_000_000L);
                insert.setString(2, "sensor-1");
                insert.setDouble(3, 25.3);
                insert.executeUpdate();
            }

            try (ResultSet result = statement.executeQuery(
                     "SELECT name, value FROM jdbc_sensor")) {
                while (result.next()) {
                    System.out.printf(java.util.Locale.ROOT, "%s %.1f%n",
                        result.getString("NAME"),
                        result.getDouble("VALUE"));
                }
            }
        }
    }
}
```

```bash
javac -encoding UTF-8 -cp "$MACHBASE_HOME/lib/machbase.jar" JdbcQuickStart.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" JdbcQuickStart
```

출력은 `sensor-1 25.3`입니다. `System.currentTimeMillis()`의 단위는 밀리초입니다.
DATETIME에는 1,000,000을 곱해 epoch 나노초로 바꾼 `long`을 전달합니다.
아래 ROWID 예제도 이 테이블을 사용합니다. 실습을 마친 후 직접 생성한 테이블만
`DROP TABLE jdbc_sensor`로 정리하세요.

## INSERT 결과 ROWID

아래 조각은 위의 `try (Connection connection = ...)` 블록 안에 추가합니다.
프로그램을 이미 실행했다면 기존 `jdbc_sensor`를 사용할 새 연결에서 실행하세요.

Standard Edition에서 단일 `INSERT ... VALUES`가 성공하면 JDBC 표준 generated keys API로
입력된 행의 ROWID를 확인할 수 있습니다.

```java
String sql = "INSERT INTO jdbc_sensor VALUES (?, ?, ?)";
try (PreparedStatement insert = connection.prepareStatement(
         sql, Statement.RETURN_GENERATED_KEYS)) {
    insert.setLong(1, System.currentTimeMillis() * 1_000_000L);
    insert.setString(2, "sensor-2");
    insert.setDouble(3, 26.1);
    insert.executeUpdate();

    try (ResultSet keys = insert.getGeneratedKeys()) {
        if (keys.next()) {
            java.sql.RowId rowId = keys.getRowId("ROWID");
        }
    }
}
```

결과는 `ROWID` 컬럼 하나와 최대 한 행으로 구성됩니다. 반환할 ROWID가 없으면 빈
`ResultSet`입니다. 지원 여부는 `DatabaseMetaData.supportsGetGeneratedKeys()`로 확인합니다.
배치, Append, `INSERT ... SELECT`, UPSERT의 차이는
[ROWID와 INSERT 결과 ID](/kr/dbms/sql/rowid/)를 참고하십시오.

## 버전 확인

```java
import java.sql.DatabaseMetaData;

DatabaseMetaData metadata = connection.getMetaData();

System.out.println(metadata.getDriverName());
System.out.println(metadata.getDriverVersion());
System.out.println(metadata.getJDBCMajorVersion()); // 4
System.out.println(metadata.getJDBCMinorVersion()); // 2
```

## 관련 문서

| 문서 | 내용 |
|------|------|
| [PreparedStatement와 타입](/kr/dbms/connect/jdbc/prepared-types/) | 매개변수 메타데이터, 이름 기반 bind, SQLType, NULL과 타입 변환 |
| [ResultSet, Statement와 LOB](/kr/dbms/connect/jdbc/resultset-lob/) | typed 조회, 스트림, LOB, 시간 초과와 자원 관리 |
| [트랜잭션과 커넥션 풀](/kr/dbms/connect/jdbc/transaction-pooling/) | Standard 로컬 트랜잭션, DataSource와 연결 풀 |
| [DatabaseMetaData](/kr/dbms/connect/jdbc/database-metadata/) | 테이블, 컬럼, 키, 인덱스와 기능 조회 |
| [Append API](/kr/dbms/connect/jdbc/append-api/) | `MachStatement` 기반 고속 입력 |
| [마이그레이션과 문제 해결](/kr/dbms/connect/jdbc/migration-troubleshooting/) | 이전 드라이버 전환, 미지원 기능과 오류 처리 |

## VECTOR 값과 바인딩

{{< dbms_since "v9.0.0" >}}

VECTOR의 native 바인딩에는 DBMS 9.0 Standard 서버와 CMI 4.0.5를 지원하는 SDK가 필요합니다.
SQL ARRAY와 VECTOR는 별도 타입이며 같은 숫자 배열이라고 같은 전송 형식을 사용하지 않습니다.
구형 서버가 native VECTOR를 지원하는 것으로 가정하지 마십시오.

| 항목 | 계약 |
|---|---|
| 입력 | `MachVector(float[])`, `MachVector(double[])`, VECTOR 대상의 숫자 배열 |
| 조회 | `getObject()`는 MachVector, `getObject(i,float[].class)`는 float 배열, `getString()`은 숫자 JSON |
| 메타데이터 | JDBC 타입 Types.OTHER, 타입 이름 VECTOR, precision은 차원 |
| SQL NULL | `setObject(i,null)` 또는 VECTOR 대상 `setNull(i,Types.OTHER)`; 조회는 null, wasNull()은 true |
| 값 검증 | 빈 배열, NULL 요소, 차원 초과, NaN/Infinity, FLOAT32 범위 초과 거부 |

MachVector 생성과 toArray()는 독립 사본을 만듭니다. 짧은 비어 있지 않은 입력은 고정 차원에
맞춰 0을 채웁니다. VECTOR 대상 문맥이 없는 `SELECT ?` 또는 정수 CAST 자리에 MachVector를
바인딩하면 타입 오류로 거부합니다. ARRAY 대상으로 잘못 보내거나 NULL로 대체하지 않습니다.
`addBatch()`는 각 시점의 값을 복사합니다. APPEND도 VECTOR 대상 메타데이터를 사용합니다.

native VECTOR를 지원하지 않는 클라이언트에서는 숫자 JSON을 `TO_VECTOR(?,n)`으로 변환하고
`VECTOR_TO_JSON(V)`로 읽는 명시적 경로를 사용할 수 있습니다. 이 방법도 VECTOR를 지원하는
서버가 필요합니다.

[언어별 실행 예제](/kr/dbms/ai-search/application-integration/)와
[VECTOR 타입](/kr/dbms/sql/types/vector/)을 함께 참고하십시오.

## DFQ 결과 메타데이터

{{< dbms_since "v9.0.0" >}}

READ 결과도 일반 SELECT처럼 ResultSetMetaData로 실제 반환 타입을 확인합니다.
긴 TEXT, BINARY를 작은 표시 버퍼로 자르지 않고 LOB, stream 등 타입에 맞는 수신 API로
읽습니다. [DFQ 클라이언트 안내](/kr/dbms/files/read/clients/)를 참고하십시오.

## 타입, 실행 취소와 진단

{{< dbms_since "v9.0.0" >}}

왼쪽부터 BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE 순서입니다.

| 작업 | API 및 값 |
|---|---|
| 타입 | `Boolean, LocalDate, LocalTime, LocalDateTime` |
| 나노초 확인 | `getObject(i, LocalTime.class)` |
| 입력 타입과 NULL | `getParameterMetaData(), setNull(1, Types.DATE)` |
| 취소 | `stmt.cancel(), stmt.setQueryTimeout(5)` |
| 오류 진단 | `e.getSQLState(), MachErrorDetails.from(e)` |

[취소 결과와 연결 재사용](/kr/dbms/connect/concepts-common/#cancel90) · [오류 위치](/kr/dbms/reference/error-codes/#sqlstate)

시계열 SQL은 실행과 행 수신 중 모두 동률 오류가 발생할 수 있습니다. 다음 요청 전에 `getErrorCode()`, `getSQLState()` 진단을 확인하세요. 오류
번호 2391은 동률 충돌이며 SQLSTATE `21000`은 다른 오류에도 쓰입니다.
[이전 서버와의 호환성](/kr/dbms/reference/error-codes/#tie-conflict)

## 실행 중인 조회 취소 {#cancel-example}

명시적 트랜잭션에서 취소나 시간 초과가 발생하면 연결을 풀에 반환하기 전에 [트랜잭션과 커서 상태](/kr/dbms/tables/transaction/transaction/#cancel-recovery)를 확인하세요.

{{< dbms_since "v9.0.0" >}}

실습 전용 연결에서 실행 시간이 긴 조회문을 sql에 전달하세요. 이 예제는 200밀리초 뒤에 취소를 요청합니다. 정상 완료와 취소는 원래 실행 결과로 구별합니다. 취소된 경우
오류 3027을 확인한 뒤 같은 연결에서 SELECT 1을 실행합니다.

```java
import java.sql.*;
public class Cancel {
    public static void run(Connection conn, String sql) throws Exception {
        try (Statement stmt = conn.createStatement()) {
            Thread timer = new Thread(() -> {
                try { Thread.sleep(200); stmt.cancel(); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                catch (SQLException e) { throw new RuntimeException(e); }
            });
            timer.start();
            try (ResultSet r = stmt.executeQuery(sql)) {
                System.out.println(r.next());
            } catch (SQLException e) {
                if (e.getErrorCode() != 3027) throw e;
                System.out.println(e.getErrorCode());
            } finally {
                timer.interrupt();
                timer.join();
            }
            try (ResultSet r = stmt.executeQuery("SELECT 1")) {
                if (r.next()) System.out.println(r.getInt(1));
            }
        }
    }
}
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[실습 ZIP과 접속 설정](/kr/dbms/connect/stage-transfer/#run) · [java/StageRoundTrip.java](/assets/dbms/stage/transfer/java/StageRoundTrip.java)

`com.machbase.jdbc.MachStage`와 `java.nio.file.Paths`를 가져옵니다. 풀 연결도 unwrap을 사용하고 전송 종료 후 반납합니다. 별도 스레드에서 `cancelStageTransfer()`를 호출할 수 있습니다. JDBC의 완료 불명은 SQLSTATE 40003을 확인합니다.

```java
MachStage stage = connection.unwrap(MachStage.class);
long sent = stage.putFile(Paths.get("sensor.csv"), "@~/java.csv");
long received = stage.getFile("@~/java.csv", Paths.get("java-copy.csv"));
stage.putStream(input, "@~/java.bin");
stage.getStream("@~/java.bin", output);
```

ZIP을 푼 폴더에서 다음 명령으로 전체 예제를 실행합니다.

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" java/StageRoundTrip.java
java -cp "java:$MACHBASE_HOME/lib/machbase.jar" StageRoundTrip
```

[전송 실패와 복구](/kr/dbms/stage/transfer-errors/)
