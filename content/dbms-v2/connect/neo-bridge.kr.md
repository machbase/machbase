---
type: dbms-v2
toc: true
title: Neo에서 DBMS 기능 찾아가기
weight: 115
description: 웹 에디터에서 실행한 SQL과 프로그램이 저장한 데이터가 같은 테이블과 시간 범위를 가리키는지 대조합니다.
---

## 수집과 표시를 연결하는 순서

{{< v2-path "Neo와 DBMS" "장비 메시지" "Neo API" "DBMS 테이블" "분석 SQL" "대시보드" >}}

| Neo 작업 | DBMS 측에서 맞출 항목 |
|---|---|
| [SQL 에디터](/kr/neo/sql/) | [SELECT](/kr/dbms-v2/query/select/)의 시간대와 필터, [분석 SQL](/kr/dbms-v2/query/)의 에디션 |
| [MQTT](/kr/neo/api-mqtt/) | [TAG](/kr/dbms-v2/tables/tag/)의 이름과 측정 시각, [LOG](/kr/dbms-v2/tables/log/)의 수신 시각 |
| [HTTP API](/kr/neo/api-http/) | [NULL과 데이터 타입](/kr/dbms-v2/sql/types/), 시간값과 오류 응답 |
| [대시보드](/kr/neo/dashboard/) | [SAMPLE BY](/kr/dbms-v2/query/sample/)로 구간 통계, [SUBSAMPLE](/kr/dbms-v2/query/subsample/)로 표시점 선택 |
| [TQL](/kr/neo/tql/) | [파일 직접 조회](/kr/dbms-v2/files/read/)와 집계 SQL의 결과 항목 |
| [가져오기와 내보내기](/kr/neo/import-export/) | [COPY FROM FILE](/kr/dbms-v2/ingestion/copy/)의 서버 파일 권한과 [거부 행](/kr/dbms-v2/ingestion/retry/) |
| [JSH](/kr/neo/jsh/) | 반환 타입과 [연결 수명](/kr/dbms-v2/connect/concepts-common/) |
| [Neo 운영](/kr/neo/operations/) | [백업 대상과 복구 점검](/kr/dbms-v2/architecture/recovery/) |

## Neo에서 같은 결과가 나오지 않을 때

1. 접속한 Neo 버전과 실제 내장 또는 연결한 DBMS 버전, 에디션을 확인합니다.
2. 사용자, 접속 DB, 세션 시간대와 입력 파라미터를 같게 맞춥니다.
3. SQL에서 반환한 원본 값과 JSON이나 차트에서 반올림한 표시를 구분합니다.
4. 여러 요청으로 나눠 보내면 같은 연결에 종속된 일시적인 진단 뷰를 유지할 수 있는지 확인합니다.

Neo의 API와 구버전 DBMS의 HTTP 기능은 서로 다른 인터페이스입니다.
[기존 연동의 이전 경로](/kr/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)도 확인하세요.
