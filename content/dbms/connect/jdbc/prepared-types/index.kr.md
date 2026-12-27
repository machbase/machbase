---
type: dbms
title: JDBC · PreparedStatement와 타입
weight: 10
toc: true
description: 같은 SQL에 조회 조건을 반복 바인딩하고, 이름과 위치, 타입 지정 NULL, 빈 값과 배열 길이를 구분합니다.
nextstep: connect/jdbc/resultset-lob
aliases:
  - /dbms/development-tools-integration/jdbc/prepared-types/
  - /dbms/reference/sdk-api/jdbc/prepared-types/
  - /dbms-9.0/development-tools-integration/jdbc/prepared-types/
  - /dbms-9.0/reference/sdk-api/jdbc/prepared-types/
---

{{< dbms_since >}}

센서 ID만 바뀌는 조회라면 SQL을 한 번 준비하고 실행 때 값만 바꾸세요.
`connection`은 [서버 연결](/kr/dbms/connect/jdbc/#first-query)로 만든 열린 연결입니다.
이 페이지의 코드 조각은 [sensor_tx 테이블 정의](/kr/dbms/connect/jdbc/transaction-pooling/#transaction-테이블-생성)를
사용합니다. 테이블을 이미 만들었다면 다시 만들지 마세요. Java 예제에는 `java.sql.*`를 가져옵니다.

{{< dbms-path "조건만 바뀌는 반복 조회" "한 번 prepare" "값과 타입 지정" "실행과 결과 읽기" "결과 닫기" "다음 값 지정" >}}

PreparedStatement는 SQL을 서버에서 prepare한 뒤 파라미터만 바꾸어 반복 실행합니다.
Machbase JDBC는 표준 위치 기반 매개변수와 이름 기반 확장 매개변수를 제공합니다.

## ParameterMetaData

`PreparedStatement.getParameterMetaData()`로 실행 전에 파라미터 개수와 타입을 확인할 수
있습니다. INSERT, UPDATE와 SELECT에서 동일하게 사용합니다.

```java
import java.sql.ParameterMetaData;
import java.sql.PreparedStatement;

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx " +
         "(id, value, created_at) VALUES (?, ?, ?)")) {
    ParameterMetaData metadata = statement.getParameterMetaData();

    for (int index = 1; index <= metadata.getParameterCount(); index++) {
        System.out.printf(
            "%d: type=%s precision=%d scale=%d nullable=%d%n",
            index,
            metadata.getParameterTypeName(index),
            metadata.getPrecision(index),
            metadata.getScale(index),
            metadata.isNullable(index));
    }
}
```

이 예제는 문장만 준비합니다. 입력할 값이 없어도 세 파라미터가 각각 `ID`,
`VALUE`, `CREATED_AT`에 대응함을 확인할 수 있고, 새 행은 생기지 않습니다.

파라미터 인덱스는 1부터 시작합니다. 0 또는 파라미터 개수를 초과하는 인덱스에는
`SQLException`이 발생합니다. precision은 타입에 따라 해석합니다. 숫자 타입에서는 저장
바이트 수가 아니라 JDBC의 10진수 자릿수를 나타냅니다. DATETIME은
`java.sql.Types.TIMESTAMP`로 매핑되지만 데이터베이스 타입 이름은
`DATETIME`입니다.

## Named Bind Parameter

`:name` 자리표시자와 `MachPreparedStatement.setObject(String, Object)`는 Machbase 확장
기능입니다. 같은 이름이 여러 번 나오면 해당 이름의 모든 위치에 값이 적용됩니다.

```java
import com.machbase.jdbc.MachPreparedStatement;

try (MachPreparedStatement statement =
         (MachPreparedStatement) connection.prepareStatement(
             "SELECT id FROM sensor_tx " +
             "WHERE id = :id OR parent_id = :id")) {
    statement.setObject("id", Integer.valueOf(10));

    try (ResultSet result = statement.executeQuery()) {
        while (result.next()) {
            System.out.println(result.getInt("ID"));
        }
    }
}
```

`id=10` 또는 `parent_id=10`인 행의 ID가 출력됩니다. 해당 행이 없으면 출력은 비어 있습니다.

- setter에 전달하는 이름은 선행 콜론을 포함하거나 생략할 수 있습니다.
- 이름은 대소문자를 구분합니다.
- 이름 기반 setter와 숫자 인덱스 setter를 한 문장에서 혼용하지 않습니다.
- SQL에 없는 이름 또는 named/positional 혼용에는 SQLState `07009`가 발생합니다.
- 이름 기반 bind를 지원하지 않는 이전 서버에는 SQLState `0A000`이 발생합니다.

이식성이 필요한 애플리케이션은 JDBC 표준인 `?`와 숫자 인덱스 setter를 사용합니다. 공통
이름 문법은 [Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를
참고하십시오.

## Prepared SELECT 재실행

같은 PreparedStatement로 SELECT를 반복 실행할 수 있습니다. 이전 ResultSet을 닫고 값을
다시 바인딩하면 다음 실행에서 새 ResultSet을 반환합니다.

```java
try (PreparedStatement statement = connection.prepareStatement(
         "SELECT id, name FROM sensor_tx WHERE id = ?")) {
    ResultSetMetaData metadata = statement.getMetaData();
    System.out.println(metadata.getColumnCount());

    for (int id = 1; id <= 2; id++) {
        statement.setInt(1, id);
        try (ResultSet result = statement.executeQuery()) {
            while (result.next()) {
                System.out.println(result.getString("NAME"));
            }
        }
    }
}
```

Machbase JDBC는 한 Statement의 multiple open results를 지원하지 않습니다. 각 실행의
ResultSet을 소비하고 닫은 뒤 다음 실행을 시작합니다. prepare 단계의
`ResultSetMetaData`는 Statement가 열려 있는 동안 다시 조회할 수 있습니다.

## JDBC 4.2 SQLType 바인딩

Java 8의 `JDBCType`으로 파라미터의 SQL 타입을 지정할 수 있습니다.
아래 예제는 `id=1`을 실제로 입력합니다. 앞서 [커밋 예제](/kr/dbms/connect/jdbc/transaction-pooling/#commit과-rollback)를 실행했다면
비어 있는 ID로 바꾸세요. 같은 기본 키를 두 번 쓰면 중복 오류가 발생합니다.

```java
import java.math.BigDecimal;
import java.sql.JDBCType;
import java.sql.Timestamp;

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx " +
         "(id, name, value, created_at, payload) " +
         "VALUES (?, ?, ?, ?, ?)")) {
    statement.setObject(1, Integer.valueOf(1), JDBCType.INTEGER);
    statement.setObject(2, "sensor-1", JDBCType.VARCHAR);
    statement.setObject(
        3, new BigDecimal("12.3400"), JDBCType.DECIMAL, 4);
    statement.setObject(
        4, Timestamp.valueOf("2026-07-26 10:00:00"),
        JDBCType.TIMESTAMP);
    statement.setObject(5, new byte[] {1, 2, 3}, JDBCType.BINARY);
    statement.executeUpdate();
}
```

알 수 없는 vendor `SQLType`에는 `SQLFeatureNotSupportedException`이 발생합니다.
DECIMAL과 NUMERIC은 `BigDecimal`을 사용하며 지정한 소수 자릿수에 맞게 바인딩합니다.

### SQL NULL

`setNull()` 또는 `setObject(index, null, JDBCType)`을 사용하면 대상 타입에 맞는 SQL
NULL이 전달됩니다. 다음 타입도 typed NULL을 지원합니다.

- `REAL`, `BIT`, `TINYINT`, `BOOLEAN`
- `VARBINARY`, `LONGVARBINARY`, `BLOB`, `CLOB`
- `LONGVARCHAR`

unsigned 파라미터의 NULL은 ParameterMetaData를 기준으로 네이티브 NULL 값으로 변환됩니다.
unsigned 최대 데이터 값보다 하나 큰 wire NULL sentinel은 실제 데이터로 저장할 수 없으며,
해당 값을 전달하면 SQLState `22003`이 발생합니다.

| Machbase 타입 | Java 타입 | 데이터 범위 |
|---------------|-----------|-------------|
| `USHORT` | `Integer` | 0~65534 |
| `UINTEGER` | `Long` | 0~4294967294 |
| `ULONG` | `BigInteger` | 0~18446744073709551614 |

NULL을 입력할 때 sentinel 값을 직접 전달하지 말고 `setNull()`을 사용합니다.

## Boolean

`setBoolean()`과 `setObject(index, value, JDBCType.BOOLEAN)`은 `true`를 1, `false`를 0으로
전달합니다. 문자열은 대소문자와 관계없이 `true`와 `false`만 허용하며, 그 밖의 값에는
SQLState `22018`이 발생합니다.

## IPv4와 IPv6

IP 주소 컬럼에는 `MachPreparedStatement` 확장 setter를 사용할 수 있습니다.

```java
import com.machbase.jdbc.MachPreparedStatement;

try (MachPreparedStatement statement =
         (MachPreparedStatement) connection.prepareStatement(
             "INSERT INTO net_log(ts, src_ip, dst_ip) VALUES (?, ?, ?)")) {
    statement.setLong(1, System.currentTimeMillis() * 1_000_000L);
    statement.setIpv4(2, "192.168.1.100");
    statement.setIpv6(3, "::1");
    statement.executeUpdate();
}
```

## Nullable 메타데이터

`ParameterMetaData.isNullable()`은 `parameterNoNulls`, `parameterNullable` 또는
`parameterNullableUnknown`을 반환합니다. `parameterNullableUnknown`을 NOT NULL로
해석하지 않습니다. SQL별 판정 규칙은
[Nullable 메타데이터 지원 범위](/kr/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)를
참고하십시오.

## 빈 인코딩 입력을 명시적으로 바인딩

프로토콜 4.0.5를 지원하는 서버와 드라이버를 함께 사용합니다. 기존 setString("")과 setText("")의
NULL 정책은 유지합니다. 실제 빈 텍스트는 길이 0의 character stream으로, 실제 빈 바이너리는
빈 byte 배열 또는 길이 0의 binary stream으로 전달합니다.

다음은 연결된 `connection`에서 실행하는 예입니다.

```java
try (PreparedStatement statement = connection.prepareStatement(
        "SELECT TEXT_TO_BLOB(?, 'UTF-8')")) {
    statement.setCharacterStream(1, new java.io.StringReader(""), 0);
    try (java.sql.ResultSet result = statement.executeQuery()) {
        result.next();
        byte[] bytes = result.getBytes(1);
        System.out.println(bytes.length);       // 0
        System.out.println(result.wasNull());   // false
    }
}
```

같은 파라미터에 `setNull(1, java.sql.Types.LONGVARCHAR)`를 지정하면 결과는 NULL입니다.
새 드라이버가 구서버에 실제 빈 bind를 보낼 수 없으면 전송 전에 미지원 오류를 반환합니다.
NULL로 조용히 바꾸어 보내지 않습니다. 실제 빈 값을 저장할 수 없는 컬럼에 INSERT할 때의
오류와 SELECT 및 함수 변환에서 빈 값을 보존하는 동작을 구분합니다.

## 가변 길이 ARRAY의 선언과 실제 길이

`Connection.createArrayOf()`와 `PreparedStatement.setArray()`로 실제 길이의 배열을
전달합니다. 빈 Java 배열과 `setNull(index, Types.ARRAY)`를 구분합니다.
`result.getArray(1)`로 읽은 `java.sql.Array`의 `getArray()`는 실제 원소를 반환합니다. 먼저 SQL NULL 여부를
확인합니다. `ResultSetMetaData.getPrecision()`은 선언 상한이며 실제 행별 길이는
반환 배열에서 확인합니다. 대형 및 가변 길이에는 ARRAY 확장을 협상하는 서버와 JDBC를 사용합니다.

## 타입을 결정할 수 없는 입력

{{< dbms_since "v9.0.0" >}}

SQL만으로 타입이 정해지지 않으면 준비 시 UNKNOWN으로 보고됩니다. 실행 때도 타입을 정할 수 없으면 2851이 발생합니다. 타입을 지정한 NULL을 전달하거나 CAST로
대상 타입을 정하세요.

[타입 추론](/kr/dbms/connect/concepts-common/#bind90)

## 기간과 페이지 수량 바인드 {#paging90}

행 수는 정수로 전달하세요. 실수 바인드 `2.5`와 `1.5`는 모두 2가 됩니다. [반올림과 범위 오류](/kr/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[실습 데이터 준비](/kr/dbms/connect/concepts-common/#paging90)

열린 연결 conn에서 실행합니다. 첫 결과는 2와 3입니다.

```java
String sql = "SELECT id FROM MB90_Q45S ORDER BY id " +
             "OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";
try (PreparedStatement p = conn.prepareStatement(sql)) {
    p.setLong(1, 1L);
    p.setLong(2, 2L);
    try (ResultSet r = p.executeQuery()) {
        while (r.next()) System.out.println(r.getInt(1));
    }
}
try (PreparedStatement p = conn.prepareStatement(
        "SELECT CAST(? AS INTERVAL) AS span")) {
    p.setString(1, "90 minutes");
    try (ResultSet r = p.executeQuery()) {
        if (r.next()) System.out.println(r.getString(1));
    }
}
```

나머지 결과 · `01:30:00`
