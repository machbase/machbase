---
type: dbms
title: 연결·바인딩·트랜잭션의 기본 원칙
description: 하나의 요청이 어느 연결에서 시작되고 끝나는지, 실패하면 어디부터 다시 시도할지 정합니다.
nextstep: connect/sdk-support-scope
weight: 20
toc: true
aliases:
  - /dbms/development-tools-integration/concepts-common/
  - /dbms/application-integration/concepts-common/
  - /dbms-9.0/development-tools-integration/concepts-common/
  - /dbms-9.0/application-integration/concepts-common/
---

{{< dbms_since >}}

**연결**은 앱과 서버가 요청을 주고받는 통로이고, **세션**은 그 연결에서 서버가 유지하는 로그인 정보와 현재 DB
등의 상태입니다. **바인딩**은 미리 준비한 SQL의 자리표시자에 실행할 때 값을 넣는 과정입니다.

**트랜잭션**은 여러 변경을 함께 확정하거나 취소하는 단위입니다. 연결 풀이 여러 연결을 재사용하더라도 한 트랜잭션은
시작부터 종료까지 같은 물리 연결에서 처리합니다.

## 연결을 언제까지 유지할까요?

예를 들어 대시보드에서 사용자가 설비 A와 B를 차례로 선택합니다. 한 번 준비한 SQL에 센서명만 바꿔
다시 실행할 수 있습니다. 앞선 조회 결과를 아직 읽는 중이라면 해당 문장의 결과를 먼저 닫아야 합니다.

{{< dbms-path "요청 한 건의 자원 관리" "연결 확보" "SQL 준비와 바인딩" "실행" "결과·진단 읽기" "닫기·반환" >}}

| 작업 | 같은 물리 연결에서 끝낼 범위 | 연결 반환 전 확인 |
|---|---|---|
| 일반 SELECT | 실행부터 마지막 행 수신까지 | 남은 결과와 커서 닫기 |
| 준비문 재사용 | Prepare, Bind, Execute, 결과 읽기 | 이전 결과 종료 후 매개변수 교체 |
| 트랜잭션 | BEGIN부터 COMMIT 또는 ROLLBACK까지 | 미완료 변경, 오류 및 취소된 호출 확인 |
| APPEND | 핸들 생성부터 flush와 close까지 | 서버의 성공·실패 건수와 미전송 행 대조 |
| 적재 전 검증 | VALIDATE 실행, 결과 닫기, 오류 뷰 조회 | 진단 저장 후 세션 초기화 |

언어별 최소 프로그램은 [첫 연결 예제](/kr/dbms/connect/#sdk)를 참고하세요.

## TCP 데이터 전송과 연결 종료 {#tcp-transfer}

대시보드가 센서 측정값을 반복 조회할 때 한 번의 응답이 여러 조각으로 나뉠 수 있습니다.
Machbase는 지원되는 환경에서 CMI TCP 연결에 `TCP_NODELAY`를 자동으로 적용합니다.
앞서 보낸 데이터의 수신 확인을 기다리느라 작은 후속 응답의 전송이 늦어지는 현상을 줄입니다.

| 항목 | 적용 시점 | 동작 |
|---|---|---|
| `TCP_NODELAY` | 데이터 송신 중 | 작은 데이터를 지체 없이 보내도록 요청합니다. 서버 설정이 필요 없습니다. |
| [`TCP_LINGER_TIMEOUT`](/kr/dbms/reference/configuration/configuration/#tcp-linger-timeout) | 서버가 TCP 연결을 닫을 때 | 남은 데이터를 보내기 위해 기다릴 시간을 정합니다. |
| `SESSION_QUERY_TIMEOUT_SEC` | SQL 실행 중 | 쿼리 실행 시간을 제한합니다. |
| `SESSION_IDLE_TIMEOUT_SEC` | 세션 유휴 상태 | 사용하지 않는 세션의 유지 시간을 제한합니다. |

마지막 행까지 읽고 결과를 닫은 뒤 연결을 풀에 반환하세요. 풀이 물리 연결을 유지하면 반환 시점에는
`TCP_LINGER_TIMEOUT`이 적용되지 않습니다. 결과를 다 읽기 전에 연결을 끊으면 종료 대기 시간을 늘려도
누락된 행을 복구할 수 없습니다.

<a id="connection-string-authentication"></a>

## 연결 문자열과 인증

연결에는 호스트, 네이티브 포트, 사용자, 인증 정보를 사용합니다. 기본 포트는 `5656`이지만
배포 환경의 `machbase.conf` 설정을 확인합니다.

| 항목 | 확인 사항 |
|------|-----------|
| 호스트와 포트 | 애플리케이션 실행 위치에서 TCP 연결 가능 여부 |
| 사용자 | 대상 데이터베이스와 테이블에 필요한 최소 권한 |
| 비밀번호 | 환경 변수나 비밀 관리 시스템으로 주입 |
| 데이터베이스 | SDK가 초기 데이터베이스 선택을 지원하는지 확인 |
| 시간 초과 | 연결, 명령, 읽기 제한을 워크로드에 맞게 설정 |
| 시간대 | SDK와 서버가 지원하는 옵션명과 적용 범위 확인 |

예제의 `SYS`/`MANAGER`는 로컬 검증용입니다. 운영 애플리케이션에는 전용 계정을 만들고
소스, 명령 이력, 로그에 비밀번호를 기록하지 않습니다.

AUTH KEY는 비밀번호 대신 개인키로 challenge에 서명하는 방식입니다. 키 형식, 파일 권한,
SDK별 옵션은 [AUTH KEY 인증](/kr/dbms/operations/security/authentication-auth-key/)과
해당 드라이버 문서를 함께 확인합니다.

연결 풀에서 빌린 연결이 이전 사용자의 DB나 시간대를 유지할 수 있습니다.
풀의 초기화 범위를 확인하고 [다중 데이터베이스 선택](/kr/dbms/operations/admin/multi-database/),
열린 문장, 세션 설정을 점검하세요. 요청마다 새로운 연결을 받으면 같은 이름으로 접속해도
앞선 연결의 세션 진단은 볼 수 없습니다.

<a id="timezone-connection"></a>

## 타임존과 시간값

Machbase `DATETIME`은 나노초 정밀도를 지원합니다. 애플리케이션에서는 시간값의 의미와
표현을 분리해 관리합니다.

- 수집 시각의 기준대(UTC 또는 업무 지역)를 명시합니다.
- 문자열을 바인딩할 때 형식과 시간대를 함께 고정합니다.
- epoch 값을 전달할 때 SDK가 요구하는 단위가 초, 밀리초, 마이크로초, 나노초 중 무엇인지
  확인합니다.
- 조회 문자열의 시간대는 연결 옵션이나 `TO_CHAR()` 등 실제 사용 경로에서
  왕복 테스트합니다.
- `NOW`와 `SYSDATE`를 업무 규칙에 혼용하지 말고 필요한 의미를 SQL 레퍼런스에서 확인합니다.

문자열 왕복 검증은 동일한 연결에서 입력값, 조회값, 시간대 변경 후 조회값을
비교합니다. 상세 함수는 [SQL 함수](/kr/dbms/sql/functions/functions-full/)를
참고하십시오.

<a id="prepared-statement"></a>

## 같은 SQL을 여러 번 실행하기 {#prepared-reuse}

준비된 문장(prepared statement)은 SQL 구조와 값을 분리하고 같은 SQL을 반복 실행할 때
사용합니다.

```text
INSERT INTO sensor_data VALUES (?, ?, ?)
SELECT value FROM sensor_data WHERE name = ? AND time >= ?
```

문장을 준비한 연결과 현재 데이터베이스가 바뀌지 않았는지 확인하고, 사용 후 닫습니다.
문장 캐시를 제공하는 SDK는 캐시 범위와 항목 제거 정책, 데이터베이스 전환 시 초기화
동작을 확인합니다.

CTE, LIMIT 등 문법 위치에 따라 매개변수 자리표시자가 허용되지 않을 수 있습니다. 문법 오류가
나면 값을 문자열로 합치기 전에 [Named Bind Parameter](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)와
해당 SDK의 자리표시자 지원 범위를 확인합니다.

<a id="parameter-binding"></a>

## 매개변수 타입과 바인딩 {#bind-types}

| 값 종류 | 권장 방식 |
|---------|-----------|
| 정수와 실수 | 언어의 고정 폭 타입과 SQL 타입 범위를 맞춤 |
| 문자열 | 인코딩과 최대 길이를 확인 |
| DATETIME | SDK의 시간 객체 또는 명시된 epoch 단위 사용 |
| NULL | 언어별 NULL 표현과 SQL 타입을 함께 지정 |
| DECIMAL | 문자열 변환보다 SDK의 정확한 고정소수 타입을 우선 |
| binary와 IP | SDK가 요구하는 바이트 배열 또는 전용 타입 사용 |

위치 기반 자리표시자 `?`는 등장 순서대로 값을 바인딩합니다. 이름 기반 자리표시자 `:name`은 지원하는
서버와 SDK에서만 사용하며, 같은 이름의 반복 처리 규칙을 확인합니다. 식별자나 SQL keyword는
값 매개변수로 바인딩할 수 없으므로 허용 목록으로 검증한 뒤 SQL을 구성합니다.

<a id="dml-affected-rows"></a>

## DML 영향 행 수

`INSERT`, `UPDATE`, `DELETE` 뒤에는 SDK가 반환한 영향 행 수를 확인합니다. 성공 응답만으로
업무 대상이 실제 변경됐다고 가정하지 마십시오.

- 단건 변경은 기대값이 1인지 확인합니다.
- 0건이면 조건에 맞는 행이 없는지, 이미 같은 변경이 반영되었는지 확인합니다.
- 권한 부족이나 지원하지 않는 DML은 영향 행 수와 별도로 오류 코드와 예외를 확인합니다.
- 일괄 변경은 실행 전 같은 조건의 `COUNT(*)`로 범위를 확인합니다.
- Append는 SQL 영향 행 수 대신 close 및 서버 처리 응답의 성공 건수와 실패 건수를 확인합니다.

<a id="transaction"></a>

## 트랜잭션

{{< dbms_version_status "changed" "v9.0.0" >}}
9.0 Standard에서 대상 DDL은 선행 DML을 먼저 커밋할 수 있습니다.
명시적 트랜잭션이라도 스키마 변경 오류 후 모든 DML이 취소됐다고 가정하지 마세요.
[DDL과 트랜잭션 경계](/kr/dbms/tables/transaction/transaction/#ddl90)에서 확인합니다.

명시적 `BEGIN`, `COMMIT`, `ROLLBACK`은 TRANSACTION 테이블의 관계형 DML에 사용합니다.
LOG와 TAG Append를 같은 롤백 단위로 가정하지 마십시오.

1. 실제 SDK가 트랜잭션 API를 제공하는지 확인합니다.
2. 제공하지 않으면 지원되는 SQL 제어 구문을 같은 연결에서 실행합니다.
3. 오류 경로에서 롤백하고 연결을 재사용할 수 있는지 확인합니다.
4. 연결 풀 반환 전에 미완료 트랜잭션이 남지 않도록 합니다.
5. 여러 테이블 타입을 섞은 작업은 각 문장의 커밋 범위를 사전 검증합니다.

완전한 SQL 예제는
[TRANSACTION 테이블의 트랜잭션](/kr/dbms/tables/transaction/transaction/)을 참고하십시오.

<a id="append-api-batch"></a>

## Append와 SQL 배치 {#append-batch}

입력 방식 선택과 결과 확인 항목은 [데이터 입력과 반출](/kr/dbms/connect/data-input-load-export/)에서,
클라이언트와 테이블 유형별 Append 지원 여부는
[SDK Append 지원표](/kr/dbms/connect/sdk-support-scope/#append-table-type-matrix)에서 다룹니다.
Append 연결은 일반 쿼리 연결과 분리하고 flush, close와
실패 행을 확인합니다.

## 검증 결과와 적재 건수 {#validation}

{{< dbms_since "v9.0.0" >}}

파일을 검사한 뒤 다른 연결에서 진단을 읽으면 결과가 비어 있거나 다른 실행을 가리킬 수 있습니다.
다음 작업을 같은 연결에서 마치세요.

1. `VALIDATE COPY` 또는 `VALIDATE INSERT`의 요약 한 행을 읽고 닫습니다. 검증에서는 실제로 저장하는 행이 없습니다.
2. [진단 뷰](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors)에서 `EXECUTION_ID`,
   `TARGET_TABLE`, `STATUS`와 거부 행을 확인합니다. SQL 오류가 있었다면 준비 단계에서 실패해 이전 결과가 남았을 수 있습니다.
3. 실제로 `ON ERROR IGNORE`를 사용해 적재했다면 `APPLY_STATUS`로 커밋 상태까지 확인합니다.
   일반 적재나 `ON ERROR STOP`은 이전 진단이 남을 수 있습니다.
4. 필요한 내용을 기록하고 연결을 반환하기 전에 `ALTER SESSION SET CLEAR_INSERT_ERRORS=ON`을 실행합니다.
   새 진단이 필요하면 다시 실행하세요.

오류 미리보기는 입력값을 추가로 수집하는 옵션입니다. 기본 진단에는 미리보기가 필요하지 않습니다.
[JDBC·Python·Go에서 확인하는 코드](/kr/dbms/files/read/clients/#validate-client)를 참고하세요.

<a id="error-handling-retry"></a>

## 오류 처리와 재시도

오류는 연결, 인증과 권한, SQL과 스키마, 데이터, 자원 부족으로 분류합니다.

- 연결 단절과 일시적 시간 초과만 제한된 횟수와 재시도 대기 시간으로 재시도합니다.
- 인증 실패, 권한 부족, 문법 오류, 타입 오류는 수정 전 자동 재시도하지 않습니다.
- 재시도 전에 문장, 커서, Append 핸들과 연결을 정리합니다.
- INSERT 재시도는 업무 키나 중복 처리 정책으로 멱등성을 확보합니다.
- 서버 오류 코드와 메시지는 기록하되 자격 증명과 원문 민감 데이터는 제거합니다.
- 연결 풀에서 오류가 난 연결은 유효성 검사 후 반환하거나 폐기합니다.

| 증상 | 다음에 할 일 |
|---|---|
| 연결 전 시간 초과 | IP, 네이티브 포트, Broker 상태부터 확인 |
| SQL 실행 중 취소 요청 | 원래 호출의 종료와 오류 번호를 확인한 뒤 연결 재사용 결정 |
| 전송 후 응답이 오지 않음 | 서버에 일부 행이 저장됐을 수 있으므로 업무 키로 대조한 후 누락된 행만 재전송 |
| 문법·권한·타입 오류 | 입력과 권한을 수정한 뒤 같은 범위의 소량 요청으로 재검증 |

[증상별 진단](/kr/dbms/troubleshooting/)과 [SQLSTATE 분류](/kr/dbms/reference/sqlstate/)를 참고하세요.

## 준비문과 타입 추론 {#bind90}

{{< dbms_since "v9.0.0" >}}

한 요청에 한 문장을 전송합니다. 준비 단계에서 각 물음표의 주변 식으로 입력 타입을 정합니다. 아래에서 id는 INTEGER, tm은 DATETIME입니다.

| SQL | 입력 타입 |
|---|---|
| `id = ?` | INTEGER |
| `tm BETWEEN ? AND ?` | DATETIME, DATETIME |
| `LIMIT ? OFFSET ?` | LONG, LONG |
| `CAST(? AS TIME(6))` | TIME(6) |
| `? + ?` | UNKNOWN, UNKNOWN |

UNKNOWN은 실행할 때 값으로 결정합니다. 같은 준비문도 실행마다 결과 타입이 바뀔 수 있으므로 실행 후 메타데이터를 읽습니다. NULL만으로 결정할 수 없으면 드라이버에서
타입을 지정하거나 CAST를 사용합니다. [Python 실습](/kr/dbms/connect/python/#bind90)

## 실행 취소와 연결 재사용 {#cancel90}

명시적 트랜잭션에서 취소나 시간 초과가 발생하면 연결을 풀에 반환하기 전에 [트랜잭션과 커서 상태](/kr/dbms/tables/transaction/transaction/#cancel-recovery)를 확인하세요.

{{< dbms_since "v9.0.0" >}}

동기 실행은 다른 스레드에서 취소를 요청합니다. 취소 API가 반환되어도 원래 호출이 끝날 때까지 연결과 문장을 유지합니다. 원래 호출이 3027을 반환하면 취소된 것입니다. 이미
완료됐다면 정상 결과를 사용합니다.

Native 4.0.5 이상에서 취소 키를 받은 연결은 재로그인 없이 다음 문장을 실행할 수 있습니다. 배열 실행은 처리된 행이 남을 수 있으므로 재시도 전에 행별 결과를
확인하세요. 연결 풀에는 실행 종료를 확인하고 세션 설정을 복원한 뒤 반환합니다.

### 실행 단계별 취소 확인

준비, 실행, 배열 실행, FETCH 중에 취소할 수 있습니다. 늦게 도착한 요청은 다음 문장에 적용되지 않습니다. 문장을 지정해 취소하면 다른 문장은 계속 실행됩니다. 연결
취소는 현재 요청을 대상으로 합니다. SQLCLI의 취소된 실행은 HY008을 반환합니다. JDBC는 실행 전에 setQueryTimeout(5)로 5초 제한을 지정할 수
있습니다.

[SQLCLI](/kr/dbms/connect/cli-odbc/#cancel-example) · [JDBC](/kr/dbms/connect/jdbc/#cancel-example) · [Node.js](/kr/dbms/connect/node-js-typescript/#cancel-example) · [.NET](/kr/dbms/connect/net-connector/#cancel-example) · [Go](/kr/dbms/connect/go/#cancel-example)

## 입력과 결과 메타데이터 {#param90}

{{< dbms_since "v9.0.0" >}}

id는 INTEGER, price는 DECIMAL(12,3)입니다. 이름이 같아도 SQL에 나타난 위치별로 타입을 확인합니다. 이름으로 한 값을 전달하면 각 위치에서 검증합니다.

| SQL | Prepare |
|---|---|
| `id = :x OR price = :x` | INTEGER, DECIMAL(12,3) |
| `id + 1 = ?` | LONG |
| `price IN (?, ?)` | DECIMAL(12,3), DECIMAL(12,3) |
| `TO_DATE(?, ?)` | VARCHAR, VARCHAR |
| `? + 1` | INTEGER |
| `ABS(?)`, `? IS NULL` | UNKNOWN |

INSERT와 UPDATE의 입력 위치는 대상 컬럼 타입을 확인합니다. 다음 실행은 직전 실행의 타입을 상속하지 않습니다. Native 4.0.4 이하에서는 미정 입력이
VARCHAR(255)로 표시되거나 준비에 실패할 수 있으므로 각 피연산자에 CAST를 사용합니다.

| SQL | 값 | 결과 |
|---|---|---|
| `SELECT ? + ?` | 1, NULL | NULL |
| `SELECT ? IS NULL` | NULL | TRUE |
| `SELECT ?` | NULL | 2851 / 42P18 |
| `SELECT ?` | TypedNull("DATE") | DATE NULL |
| `SELECT CAST(? AS INTEGER)` | NULL | INTEGER NULL |

| SDK | Prepare | Execute |
|---|---|---|
| SQLCLI | SQLDescribeParam, SQL_UNKNOWN_TYPE | SQLDescribeCol |
| JDBC | getParameterMetaData(), UNKNOWN, Types.OTHER | ResultSet.getMetaData() |
| Python | describe_parameters(sql) | cur.column_metadata |
| Node.js | stmt.getParameters(), spinerType | stmt.getColumns() |
| .NET | Prepare(), GetParameterType(0), MachDBType.UNKNOWN | reader.GetFieldType(0) |

SQLCLI와 JDBC의 파라미터는 1부터, 나머지 표의 위치는 0부터 셉니다. JDBC Types.OTHER에는 VECTOR도 있으므로 타입명을 확인합니다. .NET은 명시적으로
Prepare한 파라미터 질의에서 Native 바인드를 사용합니다.

## 기간과 페이징 바인드 {#paging90}

{{< dbms_since "v9.0.0" >}}

[공통 데이터](/kr/dbms/sql/syntax/select-syntax/#order90)를 준비하고 각 언어의 예제를 실행합니다. 첫 페이지 요청은 한 행을 건너뛰고 2, 3을 반환합니다.

[JDBC](/kr/dbms/connect/jdbc/prepared-types/#paging90) · [Python](/kr/dbms/connect/python/#paging90) · [Node.js](/kr/dbms/connect/node-js-typescript/#paging90) · [.NET](/kr/dbms/connect/net-connector/#paging90)

각 드라이버에서 정수로 전달하면 행 수가 그대로 적용됩니다. 실수로 전달할 때는 [페이징 반올림 규칙](/kr/dbms/sql/syntax/select-syntax/#page-binds)을 확인하세요.
