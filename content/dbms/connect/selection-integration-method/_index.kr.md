---
type: dbms
title: 연동 방식 선택
description: 앱이 실행되는 위치와 결과를 처리하는 방법부터 정하고, 팀의 언어에 맞는 인터페이스를 고릅니다.
nextstep: connect/concepts-common
weight: 10
toc: true
aliases:
  - /dbms/development-tools-integration/selection-integration-method/
  - /dbms/application-integration/selection-integration-method/
  - /dbms/application-integration/guide-drivers/
  - /dbms-9.0/development-tools-integration/selection-integration-method/
  - /dbms-9.0/application-integration/selection-integration-method/
  - /dbms-9.0/application-integration/guide-drivers/
---

{{< dbms_since >}}

연동 방식을 선택할 때는 **데이터를 누가 보내고 누가 결과를 받는지**부터 정합니다. 연결을 유지하는 수집기는 SDK로
측정값을 연속해서 보낼 수 있습니다. 하루에 한 번 도착하는 파일은 파일 단위로 검사하고 적재하면 실패한 범위를 다시 찾기
쉽습니다.

## 먼저 앱이 하는 일을 정하세요

| 현장 작업 | 권장 경로 | 성공을 판단할 근거 |
|---|---|---|
| 현장 장비의 연속 측정 | [Append API](/kr/dbms/connect/data-input-load-export/#append) | 전송 횟수와 서버 처리 결과 대조 |
| 대시보드에 조건별 그래프 표시 | [준비문](/kr/dbms/connect/concepts-common/#prepared-statement) | 시간대, 조회 범위, NULL 처리와 결과 타입 |
| 한 작업의 여러 변경을 확정 또는 취소 | [TRANSACTION 트랜잭션](/kr/dbms/tables/transaction/transaction/) | 같은 물리 연결에서 시작과 종료 확인 |
| 앱이 보유한 CSV 일괄 입력 | [machloader](/kr/dbms/reference/command-line-tools/machloader/) | 클라이언트 입력 파일, 로그와 실패 행 대조 |
| DB 서버가 읽는 파일 사전 검사 | [VALIDATE COPY](/kr/dbms/ingestion/validate-load/) | 검증 후 저장 0건과 정상·거부 건수 확인 |

예를 들어 생산 라인의 입력기와 그래프 앱을 함께 만든다면 입력기에는 Append 전용 연결,
그래프 앱에는 읽기 전용 연결을 배정합니다. 하나의 연결에서 수집과 오래 걸리는 보고서 조회를 번갈아 실행하지 마세요.

<a id="selection-guide-integration-method"></a>

## 선택 기준

| 요구사항 | 우선 검토할 방식 |
|----------|------------------|
| C/C++ 네이티브 수집기 | SQLCLI |
| ODBC 관리자와 DSN 기반 애플리케이션 | ODBC |
| Java와 Spring | JDBC |
| Python 분석과 자동화 | `machbaseapi` |
| C#과 VB.NET | .NET Connector |
| Go 수집기와 서비스 | [neo-client](/kr/dbms/connect/go/)의 `database/sql`. 기존 v1의 `machgo`는 v2와 구분 |
| Node.js와 TypeScript 백엔드 | `@machbase/ts-client` |
| R 분석 환경 | Machbase ODBC 드라이버와 RODBC |
| 큰 파일의 일괄 입력과 반출 | machloader, csvimport, csvexport |
| 지속적인 TAG와 LOG 대량 입력 | 선택한 SDK의 Append API |

브라우저에서 5656 포트로 직접 연결하지 않습니다. 백엔드에서 필요한 쿼리만 실행하고
결과를 웹 화면에 전달합니다. [Neo HTTP](/kr/neo/api-http/)와 [Neo MQTT](/kr/neo/api-mqtt/)는
Neo의 서비스입니다. DBMS의 네이티브 포트와 구분하세요.

## 결정 순서

1. 애플리케이션 언어에서 유지보수 가능한 공식 드라이버를 고릅니다.
2. 5656 포트 연결, 운영체제와 실행 시점 호환성을 확인합니다.
3. SQL, 준비된 문장, Append, 트랜잭션 중 필요한 기능을 정합니다.
4. [SDK 기능 지원표](/kr/dbms/connect/sdk-support-scope/)에서 실제 지원 여부를
   확인합니다.
5. 표본 데이터로 타임스탬프, NULL, 숫자, 문자열을 왕복 검증합니다.
6. 목표 행 크기, 동시 연결, 배치 크기로 부하 테스트합니다.

Append는 flush 시점, 서버 응답, 재연결과 실패 행 처리까지 실제 SDK에서 확인합니다. TRANSACTION DML에는 명시적 트랜잭션 지원 범위를
확인하고, TAG와 LOG Append를 같은 롤백 단위로 가정하지 마십시오.

<a id="distinction-sdk-api-canonical-owner"></a>

<a id="정본-구분"></a>

## 주제별 상세 문서

| 내용 | 상세 문서 |
|------|------|
| SDK 설치, 연결, API, 완전한 코드 | [언어별 첫 조회](/kr/dbms/connect/#sdk) |
| 공통 인증, 바인딩, 트랜잭션, 재시도 | [공통 연동 개념](/kr/dbms/connect/concepts-common/) |
| SDK별 기능 지원 여부 | [SDK 기능 지원 범위](/kr/dbms/connect/sdk-support-scope/) |
| SQL, 설정, 명령줄 상세 | [SQL 레퍼런스](/kr/dbms/sql/), [시스템 레퍼런스](/kr/dbms/reference/) |
| 입력과 반출 방식 선택 | [데이터 입력과 반출](/kr/dbms/connect/data-input-load-export/) |

연동 방식을 선택한 뒤에는 해당 SDK 페이지에서 설치와 연결 예제를 실행합니다.
기능 지원 여부는 문서에 표시된 버전과 실제 배포 산출물을 함께 확인합니다.
