---
type: dbms
title: JDBC · ResultSet, Statement와 LOB
weight: 20
toc: true
description: Java에서 0과 NULL, 길이 0인 값, BLOB과 CLOB을 읽고 조회 커서·커밋·시간 초과의 관계를 확인합니다.
nextstep: connect/jdbc/transaction-pooling
aliases:
  - /dbms/development-tools-integration/jdbc/resultset-lob/
  - /dbms/reference/sdk-api/jdbc/resultset-lob/
  - /dbms-9.0/development-tools-integration/jdbc/resultset-lob/
  - /dbms-9.0/reference/sdk-api/jdbc/resultset-lob/
---

{{< dbms_since >}}

센서 값이 0으로 표시될 때는 실제 값이 0인지 SQL NULL을 숫자 getter로 읽었는지 먼저 확인합니다.
`statement`는 [첫 연결](/kr/dbms/connect/jdbc/#first-query)에서 만든 열린 `Statement`입니다.
다음 코드는 테이블에 데이터가 없어도 실행할 수 있습니다.

```java
try (java.sql.ResultSet rs = statement.executeQuery(
        "SELECT 0 AS measured, CAST(NULL AS INTEGER) AS missing")) {
    if (rs.next()) {
        int measured = rs.getInt(1);
        boolean firstNull = rs.wasNull();
        int missing = rs.getInt(2);
        boolean secondNull = rs.wasNull();
        System.out.println(measured + " " + firstNull);
        System.out.println(missing + " " + secondNull);
    }
}
```

출력은 `0 false`와 `0 true`입니다. `wasNull()`은 **가장 최근에 읽은 컬럼**의 상태이므로
다른 값을 읽기 전에 확인합니다. `getObject(index, Integer.class)`로 읽으면 두 번째 값은 Java `null`입니다.
아래 `sensor_tx` 예제는 [TRANSACTION 실습 테이블](/kr/dbms/connect/jdbc/transaction-pooling/#transaction-테이블-생성)을 사용합니다.

Machbase JDBC ResultSet은 forward-only, 읽기 전용 커서입니다. Connection, Statement와
ResultSet은 try-with-resources로 닫습니다.

```java
statement.getResultSetType();        // ResultSet.TYPE_FORWARD_ONLY
statement.getResultSetConcurrency(); // ResultSet.CONCUR_READ_ONLY
```

scrollable 또는 updateable ResultSet은 지원하지 않습니다. `next()` 전, 마지막 행 이후,
close 이후의 getter 호출과 범위를 벗어난 컬럼 인덱스에는 `SQLException`이 발생합니다.

## 타입 지정 조회

`getObject(index, Class<T>)`와 `getObject(label, Class<T>)`를 지원합니다.

```java
import java.math.BigDecimal;
import java.sql.Timestamp;

try (ResultSet result = statement.executeQuery(
         "SELECT id, value, created_at FROM sensor_tx")) {
    while (result.next()) {
        Integer id = result.getObject("ID", Integer.class);
        BigDecimal value =
            result.getObject("VALUE", BigDecimal.class);
        Timestamp createdAt =
            result.getObject("CREATED_AT", Timestamp.class);
    }
}
```

| Java 타입 | 일반적인 Machbase 타입 |
|-----------|-------------------------|
| `String` | CHAR, VARCHAR, TEXT, IPV4, IPV6, JSON |
| `Short`, `Integer`, `Long` | 정수 타입 |
| `Float`, `Double` | 실수 타입 |
| `BigDecimal` | DECIMAL, NUMERIC |
| `Boolean` | BOOLEAN |
| `Timestamp`, `Date`, `Time` | DATETIME |
| `byte[]` | BINARY |
| `Blob`, `Clob` | BLOB, CLOB |

SQL NULL은 객체 getter에서 Java `null`을 반환합니다. primitive getter는 0 또는 `false`를
반환하며, 바로 뒤의 `wasNull()`로 SQL NULL 여부를 확인합니다. 지원하지 않는 변환과 null
대상 클래스에는 `SQLException`이 발생합니다.

Machbase SQL에서 빈 문자열 리터럴 `''`은 SQL `NULL`입니다. 따라서 해당 결과 컬럼의
`ResultSetMetaData.isNullable()`은 `columnNullable`이고 `getObject()`는 `null`을
반환합니다. `''''`는 작은따옴표 한 글자이므로 NULL이 아닌 문자열입니다.

unsigned 타입의 기본 객체 매핑은 다음과 같습니다.

| Machbase 타입 | `getObject()` 반환 타입 |
|---------------|-------------------------|
| `USHORT` | `Integer` |
| `UINTEGER` | `Long` |
| `ULONG` | `BigInteger` |

`SHORT`는 `Integer`, 32비트 `FLOAT`는 `Float` 객체로 반환합니다. BOOLEAN 문자열은
`true`와 `false`만 허용합니다.

## 문자와 바이너리 stream

`setAsciiStream()`, `setBinaryStream()`과 `setCharacterStream()`은 `int` 길이, `long`
길이와 길이 없는 오버로드를 제공합니다. `setNCharacterStream()`과 `setNString()`은 별도
NCHAR 저장 타입이 아니라 VARCHAR 경로의 별칭입니다.

ResultSet에서는 다음 getter를 인덱스 또는 컬럼 이름으로 사용할 수 있습니다.

- `getAsciiStream()`, `getBinaryStream()`
- `getCharacterStream()`, `getNCharacterStream()`
- `getNString()`

길이를 지정한 입력이 선언한 길이보다 짧거나, 길이가 음수이거나,
`Integer.MAX_VALUE`를 초과하면 `SQLException`이 발생합니다. 현재 스트림은 클라이언트
메모리에 전체 값을 올립니다. 한 번에 처리할 값의 크기와 힙 여유를 먼저 확인하세요.

## BLOB과 CLOB

LOG 테이블의 BLOB/CLOB 컬럼은 표준 `Blob`과 `Clob` 객체로 조회하고 바인딩할 수 있습니다.

```java
import java.io.ByteArrayInputStream;
import java.io.StringReader;
import java.sql.Blob;
import java.sql.Clob;

try (PreparedStatement insert = connection.prepareStatement(
         "INSERT INTO event_log (payload, message) VALUES (?, ?)")) {
    insert.setBlob(1, new ByteArrayInputStream(payload));
    insert.setClob(2, new StringReader(message));
    insert.executeUpdate();
}

try (ResultSet result = statement.executeQuery(
         "SELECT payload, message FROM event_log")) {
    while (result.next()) {
        Blob payloadObject = result.getBlob("PAYLOAD");
        Clob messageObject = result.getClob("MESSAGE");

        byte[] payloadBytes = payloadObject.getBytes(
            1, (int) payloadObject.length());
        String messageText = messageObject.getSubString(
            1, (int) messageObject.length());

        payloadObject.free();
        messageObject.free();
    }
}
```

`Connection.createBlob()`과 `createClob()`으로 mutable 객체를 만들고 `setBytes()`,
`setString()`, `setBinaryStream()`, `setCharacterStream()`과 `truncate()`를 사용할 수
있습니다. 사용을 마치면 `free()`를 호출합니다.

LOB 위치는 JDBC 표준대로 1부터 시작합니다. 부분 스트림의 전체 요청 범위가 실제 값 안에
있어야 하며 끝을 넘어가면 짧게 잘라 반환하지 않고 SQLState `22003`이 발생합니다. 음수
길이 또는 Java 배열로 표현할 수 없는 길이에는 `HY090`이 발생합니다. `free()` 이후 객체를
다시 사용하면 `SQLException`이 발생합니다.

LOB은 전체 값을 클라이언트 메모리에 올립니다. 큰 값을 한꺼번에 읽을 때는 필요한 메모리를 먼저 확인하세요.

## ResultSet 메타데이터

`ResultSetMetaData.isNullable()`로 SELECT 결과 컬럼의 NULL 가능 여부를 확인합니다.
`result`는 조회한 `ResultSet`이고 `columnIndex`는 1부터 시작하는 결과 컬럼 번호입니다.

```java
ResultSetMetaData metadata = result.getMetaData();
int nullable = metadata.isNullable(columnIndex);
```

`columnNullableUnknown`은 NOT NULL을 의미하지 않습니다. 테이블 컬럼의 제약은
`DatabaseMetaData.getColumns()`에서 확인하고 PRIMARY KEY는
`DatabaseMetaData.getPrimaryKeys()`로 별도 조회합니다.

## 행 수와 fetch 설정

JDBC 4.2 large update API는 변경 건수를 `long`으로 반환합니다.
아래 `DELETE`는 조건에 맞는 행을 실제로 지웁니다. 비워도 되는 실습 테이블에서만 실행하세요.
`executeLargeBatch()`는 이전에 `addBatch()`로 등록한 문장을 실행할 때 사용합니다.

```java
long count = statement.executeLargeUpdate(
    "DELETE FROM sensor_tx WHERE id < 100");
long[] counts = statement.executeLargeBatch();
```

`setLargeMaxRows()`와 `getLargeMaxRows()`도 사용할 수 있습니다. `setMaxRows()` 또는
`setLargeMaxRows()`는 ResultSet에서 가져올 최대 행 수를 제한하지만 Statement의
`fetchSize` 값을 변경하지 않습니다.

## Statement 수명주기

- `closeOnCompletion()`을 설정하면 마지막 ResultSet이 닫힐 때 Statement도 닫힙니다.
- 한 Statement의 이전 ResultSet은 재실행 전에 닫습니다.
- 커밋은 ResultSet을 닫지만 Statement와 PreparedStatement는 다시 사용할 수 있습니다.
- 한 ResultSet의 `next()`와 getter를 여러 스레드에서 동시에 호출하지 않습니다.

## 취소와 query timeout

`Statement.cancel()`은 현재 실행 중인 문장을 별도 세션으로 취소합니다. 실행 중인
문장이 없으면 아무 작업도 하지 않으며 PreparedStatement의 bind와 메타데이터는 유지됩니다.

`setQueryTimeout(seconds)`이 만료되면 `SQLTimeoutException`과 SQLState `HYT00`이
발생합니다. 같은 Statement는 예외 처리가 끝난 뒤 다음 쿼리에 재사용할 수 있습니다.
이전 실행의 시간 초과 작업은 다음 실행을 취소하지 않습니다.

독립 쿼리를 병렬 실행하려면 같은 Connection을 여러 worker가 공유하지 말고 커넥션
풀에서 worker별 논리 Connection을 대여합니다. 진행 중 fetch를 종료해야 할 때는 다른
스레드에서 `close()`, `cancel()` 또는 `Connection.abort()`를 호출할 수 있습니다.

## 인코딩 변환 결과와 메타데이터

BLOB_TO_TEXT는 getString 또는 character stream으로 TEXT를, TEXT_TO_BLOB은 getBytes
또는 binary stream으로 BLOB을 읽습니다. 실제 빈 결과는 길이 0인 값과 wasNull()=false,
SQL NULL은 null과 wasNull()=true로 구분합니다.

`CAST(... AS CHAR(n))`은 VARCHAR 별칭이며 공백을 채우지 않습니다. 비상수 인코딩 함수
결과의 선언 길이는 64 MiB이지만 상수 folding으로 결과가 정해지면 메타데이터 길이가
실제 값 길이로 줄어들 수 있습니다. ResultSetMetaData로 타입과 길이를 확인하고 작은
수신 및 표시 버퍼를 결과 전체의 최대 크기로 오해하지 않습니다.

DBMS 9.0의 BLOB/BINARY 문자 CAST는 UTF-8 디코딩입니다. HEX 표시가 필요하면 작은 값의
TO_HEX 또는 클라이언트의 바이너리 표시를 사용합니다.
[함수 사전](/kr/dbms/sql/functions/functions-full/#blob_to_text)을 참고하십시오.
