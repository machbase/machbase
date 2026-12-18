---
type: dbms-v2
title: SDK와 실행 경로 선택
weight: 90
toc: true
original: /kr/dbms/reference/ai-agent-reference/sdk-api-selection-rules/
description: 연결, 수집, 쿼리 실행과 세션별 진단에 사용할 인터페이스를 비교합니다.
nextstep: reference/ai-agent-reference/operations-checklist
---

{{< dbms_since >}}

> 파일 검사 결과에는 거부된 행이 세 개 있습니다.
> 같은 사용자로 `V$INSERT_ERRORS`를 읽었는데 왜 아무것도 없나요?

연결 풀을 사용하는 앱에서는 **검사한 연결과 오류를 조회한 연결이 같은지** 먼저 확인하세요.
동일 계정으로 접속해도 연결을 새로 빌리면 앞의 진단이 보이지 않을 수 있습니다.

{{< v2-path "한 요청에서 진단 읽기" "연결 하나 대여" "검사 실행" "요약 읽고 닫기" "거부 사유 확인" "연결 반환" >}}

[클라이언트별 호출 예제](/kr/dbms-v2/files/read/clients/#validate-client)에서
`VALIDATE`의 결과 한 행을 읽고 같은 연결에서 오류를 확인하는 순서를 비교합니다.

## 선택 순서

1. [연동 방식 선택](/kr/dbms-v2/connect/selection-integration-method/)에서 사용하는 언어와 프레임워크에 맞는 API를 찾습니다.
2. 기능을 실행 단위로 정합니다. 지속 수집에는 Append, 여러 변경의 일괄 확정에는 트랜잭션,
   반복 SQL에는 준비문과 위치·이름 기반 바인딩이 필요할 수 있습니다.
3. [SDK 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)에서 메타데이터와 AUTH KEY 등
   사용하는 기능이 **현재 설치된 드라이버**에 포함되는지 확인합니다.
4. 아래 언어별 페이지에서 서버와 연결하는 방법, 옵션, 결과 타입과 오류 처리를 대조합니다.

| 환경 | 연결한 뒤 확인할 동작 |
|---|---|
| [C/C++ SQLCLI와 ODBC](/kr/dbms-v2/connect/cli-odbc/) | SQL을 실행한 문장 핸들과 진단을 읽을 핸들이 맞는지 확인합니다. |
| [Java JDBC](/kr/dbms-v2/connect/jdbc/) | 풀에서 빌린 `Connection` 하나를 유지하고 앞의 `ResultSet`을 닫은 뒤 다음 문장을 보냅니다. |
| [Python](/kr/dbms-v2/connect/python/) | 열린 `conn`으로 커서를 만듭니다. `dictionary=False`이면 열 번호에 따라 튜플에서 값을 읽습니다. |
| [Node.js와 TypeScript](/kr/dbms-v2/connect/node-js-typescript/) | 같은 `conn`에서 `await`로 결과를 받은 다음 진단을 읽고 `end()`를 호출합니다. |
| [.NET](/kr/dbms-v2/connect/net-connector/) | `MachConnection`을 유지하고 각 명령의 리더를 닫습니다. 필요한 기능에 맞는 `PROTOCOL`을 대조합니다. |
| [Go](/kr/dbms-v2/connect/go/#session) | `sql.DB`에서 `db.Conn(ctx)`로 연결 하나를 확보하고 조회가 끝난 뒤 반환합니다. |

[서버와 드라이버 호환성](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/)을 확인할 때는
SDK 패키지 버전, 연결 프로토콜과 서버 버전을 각각 기록하세요.

## 파일 검사 결과를 읽는 예

{{< dbms_since "v9.0.0" >}}

[다섯 행의 입력 실습](/kr/dbms-v2/ingestion/validate-load/#validate)에서
검사를 실행한 앱을 예로 들어 보겠습니다.

| 순서 | 같은 물리 연결에서 할 일 | 실습의 예상 결과 |
|---|---|---|
| 1 | `VALIDATE COPY`의 요약 행 읽기 | 통과 2, 거부 3, 실제 입력 0 |
| 2 | 결과를 닫고 `V$INSERT_ERRORS` 조회 | 길이 초과, 숫자 변환 실패, 중복 키 각 1건 |
| 3 | 원본 위치와 원인을 기록하고 대상 건수 확인 | 빈 테이블에 검사만 했으므로 0행 |
| 4 | 진단 확인 후 연결 반환 | 다음 요청의 결과와 분리 |

다음 검사나 오류를 수집하는 적재가 직전 진단을 대체할 수 있습니다.
일반 적재 후 이전 결과가 남아 있을 수도 있으므로 실제 저장 건수는 해당 실행의 영향 행 수와
대상 테이블 조회로 확인합니다. [오류 행 위치](/kr/dbms-v2/ingestion/validate-load/#locate)를 보존하면
이미 성공한 행을 다시 보내지 않고 잘못된 행만 고칠 수 있습니다.

## 타입을 결정할 수 없는 입력

{{< dbms_since "v9.0.0" >}}

`SELECT ?`처럼 SQL만으로 타입을 정하기 어려우면 준비 시 `UNKNOWN`으로 보일 수 있습니다.
실행할 때도 타입을 정하지 못하면 `ERR-02851`이 발생합니다.

DATE가 필요한 자리라면 JDBC의 `setNull(1, Types.DATE)`처럼 타입이 있는 NULL을 전달하거나,
`CAST(? AS DATE)`처럼 SQL에 타입을 표현합니다. 타입이 실행 값에 따라 달라지는 준비문은
[실행 후 결과 설명](/kr/dbms-v2/connect/concepts-common/#param90)을 다시 확인하세요.
[입력 타입 추론](/kr/dbms-v2/connect/concepts-common/#bind90)에서 같은 문장을 값만 바꾸어 실행한 결과를 볼 수 있습니다.
