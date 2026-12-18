---
type: dbms-v2
title: SDK와 실행 경로 선택
weight: 90
toc: true
original: /kr/dbms/reference/ai-agent-reference/sdk-api-selection-rules/
description: 연결, 수집, 쿼리 실행과 세션별 진단에 사용할 인터페이스를 비교합니다.
---

오류 상세를 읽는 앱은 적재에 사용한 물리 연결을 유지해야 합니다. 여러 연결이 있는 풀에서 호출별로 연결을 빌리면 같은 사용자라도 진단이 비어 있을 수 있습니다.

[클라이언트별 진단 예제](/kr/dbms-v2/files/read/clients/#validate-client)

{{< dbms_since >}}

SDK 이름만으로 기능을 가정하지 않고 요구사항과 실제 지원 범위를 함께 확인합니다.

## 선택 순서

1. 언어와 표준 인터페이스 요구사항을 [연동 방식 선택](/kr/dbms-v2/connect/selection-integration-method/)에서 확인합니다.
2. Append, transaction, prepared statement, named bind, metadata와 AUTH KEY 요구사항을 정리합니다.
3. [SDK 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)에서 지원 여부와 provenance를 확인합니다.
4. 선택한 SDK 페이지에서 설치, 연결 option, 타입 mapping과 오류 처리를 확인합니다.

| 환경 | 정본 |
|------|------|
| C/C++ SQLCLI와 ODBC | [SQLCLI와 ODBC](/kr/dbms-v2/connect/cli-odbc/) |
| Java | [JDBC](/kr/dbms-v2/connect/jdbc/) |
| Python | [Python](/kr/dbms-v2/connect/python/) |
| Node.js와 TypeScript | [Node.js / TypeScript](/kr/dbms-v2/connect/node-js-typescript/) |
| .NET | [.NET Connector](/kr/dbms-v2/connect/net-connector/) |
| Go | [Go](/kr/dbms-v2/connect/go/) |

서버와 SDK version 조합은 [호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/)을
함께 확인합니다.

## 타입을 결정할 수 없는 입력

{{< dbms_since "v9.0.0" >}}

SQL만으로 타입이 정해지지 않으면 준비 시 UNKNOWN으로 보고됩니다. 실행 때도 타입을 정할 수 없으면 2851이 발생합니다. 타입을 지정한 NULL을 전달하거나 CAST로
대상 타입을 정하세요.

[타입 추론](/kr/dbms-v2/connect/concepts-common/#bind90)
