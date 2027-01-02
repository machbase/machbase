---
type: dbms
title: 개발 및 연동
weight: 110
toc: true
description: 사용하는 언어로 한 행을 읽어 접속을 확인하고, 데이터 입력과 조회에 맞는 API를 선택합니다.
nextstep: connect/selection-integration-method
aliases:
  - /dbms/development-tools-integration/
  - /dbms/reference/sdk-api/
  - /dbms/application-integration/
  - /dbms-9.0/development-tools-integration/
  - /dbms-9.0/reference/sdk-api/
  - /dbms-9.0/application-integration/
---

**데이터베이스 연동**은 수집기나 웹 서비스 같은 응용 프로그램이 서버에 데이터를 보내고 결과를 받아 쓰도록 연결하는
일입니다. 프로그램은 요청을 보내는 **클라이언트**이고, Machbase DBMS는 권한을 확인하고 요청을 실행하는
**서버**입니다.

**드라이버**는 언어별 API 호출을 서버와 주고받는 메시지로 바꾸고, 조회 결과를 프로그램이 읽을 수 있는 행과 열로
돌려줍니다. **SDK**는 드라이버와 데이터 입력·조회 등에 필요한 개발 도구를 제공합니다.

서버와 통신하는 통로를 **연결**(Connection)이라고 합니다. 서버는 로그인 계정과 선택한 DB 같은 정보를
**세션**(Session)에 유지합니다. 여러 변경을 함께 확정해야 하는 트랜잭션은 시작부터 끝까지 같은 연결을
사용합니다.

{{< dbms-figure "client-request" >}}

{{< dbms_since >}}

**테이블 생성 없이 첫 연결을 확인**하려면 아래에서 언어를 선택하세요.
모두 `V$VERSION`에서 접속한 서버의 에디션을 한 행으로 읽습니다.
에디션만으로 접속 대상을 구분할 수는 없습니다. 같은 에디션의 여러 서버나 데이터베이스를 사용한다면
주소와 포트를 대조하고, 해당 연결에서 `SELECT CURRENT_DATABASE()`로 작업 대상도 확인하세요.

## 언어별 첫 조회 {#sdk}

{{< dbms-cards >}}
connect/python|Python|DB-API 커서로 한 행을 읽고 연결 닫기
connect/jdbc|Java와 JDBC|JAR 설정, 드라이버 확인과 ResultSet 처리
connect/node-js-typescript|Node.js와 TypeScript|Node에서 접속하고 결과 행과 메타데이터 구분
connect/go|Go|database/sql 연결 풀과 개별 연결 사용
connect/cli-odbc|C/C++와 ODBC|SQLCLI 헤더, 링크와 첫 행 수신
connect/net-connector|.NET|.NET 8 콘솔에서 통합 커넥터로 조회
{{< /dbms-cards >}}

## 공통 연결 정보 {#공통-연결-정보}

| 입력 항목 | 이 매뉴얼의 첫 연결 예시 | 실제 환경에서 확인할 값 |
|---|---|---|
| `MACH_HOST` | `127.0.0.1` | 앱과 서버가 같은 장비인지 확인합니다. 원격 서버라면 실제 주소를, Cluster라면 Broker 주소를 씁니다. |
| `MACH_PORT` | `5656` | SQL을 수신하는 포트입니다. DB 서버의 `PORT_NO`와 `MACHBASE_PORT_NO`를 확인합니다. |
| `MACH_USER` | `SYS` | 설치 직후의 격리된 실습 계정 예시입니다. 앱에는 필요한 [접속·조회 권한](/kr/dbms/operations/security/)을 부여한 별도 계정을 사용합니다. |
| `MACHBASE_PASSWORD` | 직접 입력 | 해당 사용자 비밀번호입니다. 초기 실습 계정의 비밀번호는 `MANAGER`입니다. |

위 이름은 첫 조회 예제에서 읽는 환경 변수입니다. SDK가 자동으로 같은 환경 변수를 사용하는 것은 아닙니다.
Bash에서는 다음과 같이 **프로그램을 실행할 터미널에서** 준비합니다.

```bash
export MACH_HOST=127.0.0.1
export MACH_PORT=5656
export MACH_USER=SYS
read -r -s -p 'Machbase password: ' MACHBASE_PASSWORD
printf '\n'
export MACHBASE_PASSWORD
```

비밀번호는 소스, 명령 이력, 오류 로그에 남기지 마세요. 확인을 마치면 현재 실습 셸에서 `unset MACHBASE_PASSWORD`를 실행합니다.
운영 앱은 환경에 맞는 비밀 관리 방법으로 주입합니다.

[처음 시작하는 Python 실습](/kr/dbms/getting-started/first-python/)은 `MB_HOST`, `MB_PORT`,
`MB_USER`를 읽고 비밀번호를 실행 중에 묻습니다. 그 코드에서 이 페이지의 SDK 실습으로 옮길 때는
접속 대상이 바뀌지 않도록 위 변수명에 같은 주소·포트·계정을 넣으세요.

## 읽는 순서

| 지금 하려는 일 | 첫 단계 | 결과를 확인하는 방법 |
|---|---|---|
| 서버 준비 | [설치와 접속 확인](/kr/dbms/operations/install/validation-checklist/) | 앱이 실행될 컴퓨터에서 `machsql`로 대상 서버 확인 |
| 읽기 전용 대시보드 | [첫 번째 Python 프로그램](/kr/dbms/getting-started/first-python/) | 태그별 측정 건수와 최솟값·최댓값 대조 |
| 기준값에 따른 반복 조회 | [준비문과 파라미터](/kr/dbms/connect/concepts-common/#bind90) | 타입·NULL과 시간대 처리 확인 |
| 수집기에서 계속 입력 | [입력 방식](/kr/dbms/ingestion/), [Append 지원표](/kr/dbms/connect/sdk-support-scope/#append-table-type-matrix) | flush·close 후 성공·실패 건수와 저장 행 대조 |
| 파일 데이터 선별 적재 | [검증과 재처리](/kr/dbms/ingestion/validate-load/) | 같은 물리 연결에서 입력과 거부 건수 확인 |
| 업무 변경을 함께 확정하거나 취소 | [트랜잭션](/kr/dbms/connect/concepts-common/#transaction) | 같은 연결에서 처리하고 실제 확정된 행 확인 |
| API가 지원하는 기능 비교 | [연동 방식 선택](/kr/dbms/connect/selection-integration-method/) | 서버와 클라이언트의 기능 조합 대조 |

## SDK별 레퍼런스

아래 링크에서 각 언어의 **연결만 확인하는 예제**로 바로 이동할 수 있습니다.

| 환경 | 확인할 문서 |
|---|---|
| C/C++ 네이티브 또는 ODBC | [SQLCLI](/kr/dbms/connect/cli-odbc/#first-query) |
| Java와 Spring | [JDBC](/kr/dbms/connect/jdbc/#first-query), [커넥션 풀](/kr/dbms/connect/jdbc/transaction-pooling/) |
| Python | [Python DB-API](/kr/dbms/connect/python/#first-query) |
| Node.js와 TypeScript | [TypeScript 클라이언트](/kr/dbms/connect/node-js-typescript/#first-query) |
| C#과 VB.NET | [.NET Connector](/kr/dbms/connect/net-connector/#first-query) |
| Go | [neo-client와 database/sql](/kr/dbms/connect/go/#first-query) |

## 기능별 지원 범위 {#기존-지원-범위-링크}

<a id="support-scope-sdk-nullable-metadata"></a>
<a id="support-scope-sdk-primary-key-metadata"></a>
<a id="support-scope-sdk-generated-rowid"></a>
<a id="support-scope-sdk-append"></a>
<a id="support-scope-sdk-auth-key"></a>
<a id="support-scope-sdk-transaction-prepare-bind"></a>

- 결과에 NULL이 올 수 있는지, 키 속성을 받을 수 있는지는 [메타데이터 지원 범위](/kr/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)에서 확인합니다.
- 단건 입력 후에는 [ROWID](/kr/dbms/sql/rowid/)와 SDK별 반환 규칙을 구분하세요.
- {{< dbms_since "v8.7.0" >}} 배열의 일부 위치만 입력하려면 [Sparse ARRAY와 선택 컬럼 Append](/kr/dbms/connect/data-input-load-export/array-append/)를 확인하세요.
- 인증 방식은 [AUTH KEY 지원표](/kr/dbms/connect/sdk-support-scope/#support-scope-sdk-auth-key)에서 확인합니다.

## 파일 적재와 반출 결과 처리 {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

| Standard Edition에서 실행한 문장 | 애플리케이션에서 읽을 값 |
|---|---|
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | 요약 결과 한 행을 읽고 닫습니다. 저장된 행은 0건입니다. |
| `COPY FROM FILE`, `INSERT ... SELECT` | 영향 행 수를 확인합니다. `ON ERROR IGNORE`로 적재했다면 연결을 반환하기 전에 진단 뷰를 확인합니다. |
| `COPY TO FILE` | 영향 행 수를 읽습니다. 반출 결과는 별도의 `SELECT ... FROM READ(...)`로 확인합니다. |

[Native SDK 전송 API](/kr/dbms/connect/stage-transfer/) · 전송을 지원하는 Standard 서버와 클라이언트가 필요합니다. CMI 4.0.5만으로 지원 여부를 판별할 수 없습니다. [로그인 협상과 미지원 오류](/kr/dbms/stage/transfer-errors/#support)

[입력·반출 API](/kr/dbms/connect/data-input-load-export/) · [검증 결과 읽기](/kr/dbms/files/read/clients/#validate-client) · [COPY TO FILE 실행](/kr/dbms/files/export/clients/)

## DB HTTP/REST

{{< dbms_version_status "unsupported" "v8.7.0" >}}
8.5 서버는 기본 포트 5657의 `/machbase`와 `/machiot`에서 SQL과 Append 요청을 받았습니다.
해당 호출은 지원되는 SDK를 사용하는 백엔드로 이전하세요. Coordinator 관리용 `/admin/`은 계속 지원합니다.
HTTP나 MQTT를 사용하는 경우 [Machbase Neo](/kr/neo/)의 API와 대상 버전을 확인하세요.

[8.5에서 이전하기](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
