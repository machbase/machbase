---
type: dbms
title: SDK 기능 지원 범위
description: 서버와 드라이버 조합별로 입력 방식, 결과 메타데이터, 트랜잭션과 신형 타입의 지원 조건을 비교합니다.
nextstep: connect/data-input-load-export
weight: 30
toc: true
aliases:
  - /dbms/development-tools-integration/sdk-support-scope/
  - /dbms/development-tools-integration/support-scope-sdk/
  - /dbms/application-integration/support-scope-sdk/
  - /dbms/reference/support-scope-constraints/sdk/
  - /dbms-9.0/development-tools-integration/sdk-support-scope/
  - /dbms-9.0/development-tools-integration/support-scope-sdk/
  - /dbms-9.0/application-integration/support-scope-sdk/
  - /dbms-9.0/reference/support-scope-constraints/sdk/
---

**SDK 기능 지원 범위**는 응용 프로그램에서 어떤 작업을 어떤 서버와 드라이버 조합으로 실행할 수 있는지 나타냅니다.
일반 SQL 조회가 성공해도 배열 값을 바인딩하거나 대량 입력을 처리하는 API는 별도의 지원이 필요할 수 있습니다. 먼저
앱이 호출하는 기능과 실제 로드된 드라이버 버전을 확인하세요.

{{< dbms_since >}}

## 어떤 열을 확인해야 하나요?

| 필요한 기능 | 해당 표 | 특히 확인할 점 |
|---|---|---|
| 실제 NULL·기본 키 판정 | [결과 컬럼](#support-scope-sdk-nullable-metadata), [키와 인덱스](#support-scope-sdk-primary-key-metadata) | 스키마와 조회 결과는 다를 수 있음 |
| 삽입 직후 생성된 ID | [단건 ROWID](#support-scope-sdk-generated-rowid) | 배치와 APPEND는 별도 처리 |
| 연속 수집과 배열 입력 | [테이블별 APPEND](#append-table-type-matrix) | SDK의 종류와 버전에 따라 별도 확장 사용 |
| 여러 변경을 한 번에 확정 | [트랜잭션과 준비문](#support-scope-sdk-transaction-prepare-bind) | 같은 물리 연결에서 실행 |
| 사용자 인증서 또는 개인키 | [AUTH KEY](#support-scope-sdk-auth-key) | 서버 등록과 드라이버 옵션 모두 확인 |

**표 읽는 법** — O는 해당 API 경로에서 지원, X는 해당 API 경로 없음, △는 별도 확장이나
조건 확인이 필요한 경우입니다. 같은 SDK 이름에도 구버전·제공자별 차이가 있습니다.
특히 Go 네이티브는 v1.8.4의 `machgo` API입니다. v2의 [database/sql과 Appender](/kr/dbms/connect/go/)는
인터페이스가 달라 별도로 확인합니다.

## 9.0 SDK 선택

{{< dbms_since "v9.0.0" >}}

서버와 SDK 모두 Native 4.0.5를 지원하는지 확인합니다. 다음 표는 새 타입과 실행 취소를 사용할 때 확인할 API입니다.

| SDK | TIME | NULL | 취소 |
|---|---|---|---|
| [SQLCLI](/kr/dbms/connect/cli-odbc/) | SQL_C_MACHBASE_TIME_NS | SQL_NULL_DATA | SQLCancel |
| [JDBC](/kr/dbms/connect/jdbc/) | LocalTime | setNull | cancel |
| [Python](/kr/dbms/connect/python/) | NanoTime | TypedNull | cursor.cancel |
| [Node.js](/kr/dbms/connect/node-js-typescript/) | timeNanoseconds | type, value | stmt.cancel |
| [.NET](/kr/dbms/connect/net-connector/) | GetTimeNanoseconds | DBNull.Value | Cancel |

[Native SDK 전송 API](/kr/dbms/connect/stage-transfer/) · 전송을 지원하는 Standard 서버와 클라이언트가 필요합니다. CMI 4.0.5만으로 지원 여부를 판별할 수 없습니다. [로그인 협상과 미지원 오류](/kr/dbms/stage/transfer-errors/#support)

구형 서버에서는 ODBC와 JDBC가 재로그인하고 .NET은 문장을 해제합니다. Python, Node.js, Go의 명시적 취소는 미지원 오류를 반환합니다.
[Go](/kr/dbms/connect/go/)는 SupportsCancel로 확인하세요.

<a id="support-scope-sdk-nullable-metadata"></a>

## Nullable 메타데이터

Machbase는 SELECT 결과 컬럼의 NULL 가능성을 `NO_NULLS`, `NULLABLE`, `UNKNOWN`으로
구분합니다. 애플리케이션은 `NULLABLE`과 `UNKNOWN`을 모두 NULL 처리 대상으로 가정합니다.

| SDK | 조회 방법 |
|---|---|
| JDBC | `ResultSetMetaData.isNullable()` |
| Python | `cursor.description[i][6]` |
| Go 네이티브 | `api.Column.Nullability` |
| Go `database/sql` | `rows.ColumnTypes()`에서 각 `ColumnType.Nullable()` |
| Node.js | `ColumnMeta.nullable` |
| .NET | `GetSchemaTable()`의 `AllowDBNull` |
| SQLCLI와 ODBC | 디스크립터의 nullable 속성 |

표현식, 집계, VIEW와 JOIN 결과는 `UNKNOWN`이 될 수 있습니다. 직접 컬럼의 스키마 제약과
조회 결과 메타데이터를 같은 것으로 가정하지 마십시오.

<a id="support-scope-sdk-primary-key-metadata"></a>

## PRIMARY KEY 메타데이터

| SDK | 결과 컬럼 | 테이블 카탈로그 |
|---|:---:|:---:|
| JDBC | O | `DatabaseMetaData.getPrimaryKeys()` |
| Python | O | 카탈로그 SQL |
| Go 네이티브 | O | 카탈로그 SQL |
| Go `database/sql` | 표준 API 없음 | 카탈로그 SQL |
| Node.js | O | 카탈로그 SQL |
| .NET | O | 카탈로그 SQL |
| ODBC | 별도 결과 API 없음 | `SQLPrimaryKeys()` |

표현식, 집계, 외부 JOIN의 NULL 공급 측은 원본 컬럼의 PK 속성을 그대로 전달하지 않을 수
있습니다.

<a id="support-scope-sdk-generated-rowid"></a>

## INSERT 결과 ROWID

Machbase 8.7.0 Standard Edition에서 성공한 단일 `INSERT ... VALUES`는 지원 SDK에 ROWID를
제공할 수 있습니다.

| SDK와 도구 | 확인 방법 | 값이 없을 때 |
|---|---|---|
| machsql | `SHOW LAST ROWID` | `NULL` |
| Machbase SQLCLI | `SQLGetGeneratedRowID()` | `SQL_NO_DATA` |
| 표준 ODBC | 전용 표준 API 없음 | - |
| JDBC | `Statement.getGeneratedKeys()` | 빈 `ResultSet` |
| Python | `cursor.lastrowid` | `None` |
| .NET | `MachCommand.RowId` | `null` |
| Go `database/sql` | `Result.LastInsertId()` | 오류 |
| Go 네이티브 | 미지원 | - |
| Node.js | 실행 결과 `rowId` | `undefined` |

배치, `executemany()`, Append, loader, `INSERT ... SELECT`와 UPSERT에서는 단일 ROWID를
반환하지 않습니다. SQL 의미와 테이블별 제약은 [ROWID](/kr/dbms/sql/rowid/)를
참고하십시오.

<a id="support-scope-sdk-append"></a>
<a id="append-table-type-matrix"></a>

## 테이블별 Append API {#append-api와-table-type}

| API 경로 | LOG | TAG | LOOKUP | VOLATILE | TRANSACTION | 기준 |
|---|:---:|:---:|:---:|:---:|:---:|---|
| SQLCLI `SQLAppend*` extension | O | O | O | O | O | TRANSACTION은 Standard |
| JDBC `MachStatement.executeAppend*` | O | O | O | O | O | 드라이버 전용 API |
| Python 2.4 `append*` | O | O | O | O | O | Python API 2.4 기준 |
| .NET `MachAppendWriter` | O | O | O | O | O | 제공자의 APPEND 지원 확인 |
| Go v1.8.4 네이티브 `Appender` | O | O | X | X | O | TRANSACTION은 Standard |
| Go `database/sql` 표준 API | X | X | X | X | X | `sql.Conn.Raw()` 확장은 네이티브 계약 |
| Node.js `appendBatch()` | O | △ | △ | △ | O | 실제 클라이언트의 지원 테이블 확인 |
| Node.js `appendOpen()` | O | O | △ | △ | △ | 네이티브 입력 또는 준비문 대체 경로 확인 |

TRANSACTION은 Standard 전용입니다. SDK에서 APPEND를 지원해도 표준 ODBC와 Go의
`database/sql` 인터페이스에서 같은 메서드를 바로 호출할 수 있는 것은 아닙니다.
각 확장 API의 열기·입력·flush·close를 한 연결에서 수행하고 완료 시 성공·실패 건수를 확인하세요.

### ARRAY와 선택 컬럼 Append

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0의 ARRAY 지원 범위는 다음과 같습니다.

| SDK | 밀집 ARRAY 조회와 입력 | 희소 ARRAY | 선택 컬럼 Append |
|---|:---:|:---:|:---:|
| SQLCLI와 C++ | O | O | O |
| Machbase ODBC extension | O | O | O |
| JDBC | O | O | O |
| Python | O | O | O |
| Node.js | O | O | O |
| .NET full/legacy 프로바이더 | O | O | O |
| Go | v2 확장 필요 | v2 확장 필요 | v2 확장 필요 |

Machbase DBMS 8.7.0부터 ARRAY 기능을 제공하는 SDK와 함께 사용합니다.
배열 안의 원소 위치는 0부터 셉니다. 기존 전체 행 입력 API는 유지되며
Node.js의 준비문 대체 경로에서도 `SparseArray`를 사용할 수 있습니다.

Go는 v2에서 선택 컬럼과 희소 ARRAY 입력을 제공하는 빌드가 필요합니다.
모듈 이름만으로 판단하지 말고 [언어별 구문과 제약](/kr/dbms/connect/data-input-load-export/array-append/)을
실제 서버와 SDK 조합에 대조합니다.

<a id="support-scope-sdk-auth-key"></a>

## AUTH KEY

| SDK와 도구 | 지원 |
|---|:---:|
| machsql, Machbase SQLCLI, ODBC, JDBC | O |
| Go 네이티브, Go `database/sql` | O (neo-client v1.5.0+) |
| Python, Node.js, .NET | X |

키 생성, 등록, 교체는 [AUTH KEY 인증](/kr/dbms/operations/security/authentication-auth-key/)을,
연결 옵션은 지원 SDK 페이지를 참고하십시오.

<a id="support-scope-sdk-transaction-prepare-bind"></a>

## 트랜잭션과 준비문 {#transaction-prepare와-bind}

준비문(Prepared Statement)은 같은 SQL을 재사용하고, 트랜잭션은 여러 변경을 함께 확정하거나 취소합니다.
두 기능의 지원 여부는 별개입니다. 이 표에서 트랜잭션은 **Standard의 TRANSACTION 테이블 DML** 기준입니다.

| SDK | 트랜잭션 처리 | 준비문과 매개변수 |
|---|---|---|
| JDBC | `setAutoCommit(false)`, `commit()`, `rollback()`. 3.1.0과 지원 서버에서 [저장점](/kr/dbms/connect/jdbc/transaction-pooling/#savepoint) 사용 | `PreparedStatement`, 이름 기반은 드라이버 확장 |
| Python DB-API | 2.5의 [명시적 트랜잭션](/kr/dbms/connect/python/#transaction). 2.4에서 `begin()`, `commit()`, `rollback()` 미지원 | 2.4부터 `cursor(prepared=True)`, 이름 기반 바인딩 |
| Go v1 네이티브 | 같은 연결에서 트랜잭션 SQL | 준비문 및 이름 기반 바인딩 |
| Go `database/sql` | `BeginTx`로 얻은 `*sql.Tx` | `PrepareContext`, `sql.Named` |
| .NET | 9.0 대응 4.0-full 제공자와 해당 서버에서 [`BeginTransaction()`](/kr/dbms/connect/net-connector/#transaction). 구형·제한 제공자 별도 확인 | 9.0 대응 제공자의 `Prepare()` 경로와 기존 리터럴 변환 경로 구분 |
| Node.js | 1.2.0의 `beginTransaction()`, `commit()`, `rollback()`. [이전 미지원 조합](/kr/dbms/connect/node-js-typescript/#transaction)은 같은 연결로 직접 SQL | `prepare()`, 위치 및 이름 기반 바인딩 |
| SQLCLI | 같은 연결에서 지원되는 트랜잭션 구문 사용 | `SQLPrepare`와 매개변수 바인딩, 이름 기반 확장 |
| ODBC | 사용하는 드라이버의 트랜잭션 처리 방식 확인 | `SQLPrepare` 및 `SQLBindParameter` 순번 바인딩 |

{{< dbms_since "v8.7.0" >}}
Standard의 TAG UPDATE에서 NAME과 BASETIME의 조건값을 C/C++ SQLCLI, Go `database/sql`, JDBC,
Node.js, Python과 .NET에서 바인딩할 수 있습니다. ODBC는 [해당 드라이버](/kr/dbms/connect/cli-odbc/)의
`SQLBindParameter` 지원 범위를 확인하고 등장 순서로 바인딩합니다.
[TAG UPDATE 조건](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)과
[이름 기반 바인딩](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)을 참고하세요.

## 설치한 SDK의 버전 확인 {#최소-확인-version과-provenance}

| SDK | 대조할 기준 |
|---|---|
| SQLCLI | 설치 홈의 헤더와 실제 링크한 라이브러리, 서버의 Native 버전 |
| JDBC | 현재 로드한 드라이버의 `getDriverVersion()`. 배포 JAR 파일명과는 다른 버전 체계 |
| Python | `machbaseAPI.__version__`. 기존 2.4의 준비문과 2.5의 트랜잭션 API 구분 |
| Node.js | 설치된 `@machbase/ts-client`의 버전과 API. 1.0.1 계열은 배포본에 따라 이름 바인딩·PK·ROWID의 차이가 있어 실제 메서드 확인 |
| .NET | 통합 커넥터, 선택한 제공자와 대상 런타임을 함께 확인. 기존 Uni 8.0.55 예제의 limited 3.1.3, full 3.2.2와 9.0용 기능 구분 |
| Go | v1.8.4의 기존 지원표와 v2의 확장 API 구분. v1에서 AUTH KEY는 1.5.0 이상, 데이터베이스 선택은 1.8.3 이상 |

DBMS 릴리스, SDK 패키지와 Native 프로토콜은 별개입니다. 새 API를 사용하기 전에
[실제 앱으로 연결](/kr/dbms/connect/#sdk)하고 필요한 타입과 명령을 소량으로 시험하세요.

<a id="sdk"></a>

## SDK 레퍼런스

| SDK | 상세 문서 |
|---|---|
| Machbase SQLCLI와 ODBC | [SQLCLI와 ODBC](/kr/dbms/connect/cli-odbc/) |
| JDBC | [JDBC](/kr/dbms/connect/jdbc/) |
| Python | [Python](/kr/dbms/connect/python/) |
| Node.js / TypeScript | [Node.js / TypeScript](/kr/dbms/connect/node-js-typescript/) |
| .NET Connector | [.NET Connector](/kr/dbms/connect/net-connector/) |
| Go | [Go](/kr/dbms/connect/go/) |

## 타입 호환성과 정밀도

{{< dbms_since "v9.0.0" >}}

4.0.4 이하에는 기존 BOOL과 DATE·TIME의 ISO 문자열을 반환하며 NULL을 보존합니다. 구형 SHORT 바인드는 BOOLEAN 대상에 0과 1만 허용합니다. 새
타입 APPEND는 양쪽 모두 4.0.5 이상이 필요합니다.

- SQLCLI · SQL_TIME_STRUCT는 초까지, SQL_C_MACHBASE_TIME_NS는 자정 이후 나노초입니다. SQL_C_CHAR의 논리값은 1과 0입니다. SQL_APPEND_TYPE_DATE(11)는 DATETIME입니다.
- JDBC · CMD_DATE_TYPE(6)은 기존 DATETIME입니다. 새 코드에서는 CMD_DATETIME_TYPE과 CMD_DATEONLY_TYPE을 구분합니다.
- .NET · TimeOnly와 DateTime은 7자리입니다. 9자리는 GetTimeNanoseconds 또는 GetString을 사용합니다. .NET 6 이전에는 자정의 Unspecified DateTime과 TimeSpan을 사용합니다.

| TIMESTAMP WITHOUT TIME ZONE | API |
|---|---|
| SQLCLI | `SQL_TIMESTAMP_STRUCT.fraction` (ns) |
| JDBC | `setObject(i, localDateTime)`, `getObject(i, LocalDateTime.class)` |
| Python | `machbaseAPI.LocalTimestamp.parse(text)`, `nanosecond`, `isoformat_ns()` |
| Node.js | `localTimestamp` (ISO) |
| .NET | `DateTimeKind.Unspecified`, `GetString(i)` |
