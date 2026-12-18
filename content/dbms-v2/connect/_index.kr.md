---
type: dbms-v2
title: 개발 및 연동
weight: 110
toc: true
original: /kr/dbms/development-tools-integration/
---

{{< dbms_since >}}

애플리케이션 요구사항에 맞는 연동 방식을 선택하고, SDK별 설치, API와 공통 운영 원칙을
확인합니다. 언어별 구현은 SDK 페이지를, 여러 SDK에 공통인 판단 기준은 선택, 개념, 지원 범위
페이지를 참고하십시오.

## 읽는 순서

1. [연동 방식 선택](/kr/dbms-v2/connect/selection-integration-method/)에서 언어와 입력 방식에 맞는 인터페이스를
   고릅니다.
2. [공통 연동 개념](/kr/dbms-v2/connect/concepts-common/)에서 인증, 시간값, 바인딩, 트랜잭션과 재시도를
   확인합니다.
3. [SDK 기능 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)에서 필요한 기능의 실제 지원 여부를 비교합니다.
4. 해당 언어의 SDK 페이지에서 설치, 연결과 실행 코드를 확인합니다.
5. [데이터 입력과 반출](/kr/dbms-v2/connect/data-input-load-export/)에서 작업별 절차를 적용합니다. SQL의 ROWID
   의미는 [ROWID](/kr/dbms-v2/sql/rowid/)를 참고하십시오. Machbase DBMS 8.7.0의 ARRAY
   부분 입력은 [Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms-v2/connect/data-input-load-export/array-append/)를
   참고하십시오.

## SDK별 레퍼런스

| 환경 | 문서 |
|---|---|
| C/C++ 네이티브 또는 ODBC | [Machbase SQLCLI와 ODBC](/kr/dbms-v2/connect/cli-odbc/) |
| Java와 Spring | [JDBC](/kr/dbms-v2/connect/jdbc/) |
| Python | [Python](/kr/dbms-v2/connect/python/) |
| Node.js와 TypeScript | [Node.js / TypeScript](/kr/dbms-v2/connect/node-js-typescript/) |
| C#과 VB.NET | [.NET Connector](/kr/dbms-v2/connect/net-connector/) |
| Go 네이티브와 `database/sql` | [Go](/kr/dbms-v2/connect/go/) |

## 공통 연결 정보

| 항목 | 기본값 | 설명 |
|---|---|---|
| HOST | `127.0.0.1` | Machbase 서버 호스트명 또는 IP |
| PORT | `5656` | Machbase 서버 포트 (`machbase.conf`의 `PORT_NO`) |
| USER | `SYS` | 사용자 ID |
| PASSWORD | `MANAGER` | 사용자 비밀번호 |

운영 환경에서는 별도 사용자와 필요한 최소 권한을 사용합니다. 계정과 인증 설정은
[계정, 권한, 접속 제어](/kr/dbms-v2/operations/security/)를 참고하십시오.

## 기존 지원 범위 링크

NULL과 PRIMARY KEY 메타데이터, ROWID, Append와 AUTH KEY의 SDK별 지원 여부는
[SDK 기능 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)에서 확인하십시오.

<a id="support-scope-sdk-nullable-metadata"></a>
<a id="support-scope-sdk-primary-key-metadata"></a>
<a id="support-scope-sdk-generated-rowid"></a>
<a id="support-scope-sdk-append"></a>
<a id="support-scope-sdk-auth-key"></a>
<a id="support-scope-sdk-transaction-prepare-bind"></a>
<a id="sdk"></a>

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

COPY를 일반 문장으로 실행하고 영향 행 수를 확인합니다. 임베디드 API의 결과 컬럼 수는 0입니다. COPY에 fetch를 호출하면 오류가 발생합니다. 데이터 확인에는 별도의 SELECT와 READ를 사용합니다.

[애플리케이션에서 COPY 실행하기](/kr/dbms-v2/files/export/clients/) · [COPY TO FILE](/kr/dbms-v2/sql/syntax/copy-syntax/)

## DB HTTP/REST

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 서버는 기본 포트 5657의 `/machbase`와 `/machiot`에서 SQL과 Append 요청을 받았습니다. 해당 호출은 지원되는 SDK로 이전하세요. Coordinator 관리용 `/admin/`은 계속 지원합니다.

[8.5에서 이전하기](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)
