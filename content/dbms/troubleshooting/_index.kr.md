---
type: dbms
title: 문제 해결
weight: 150
toc: true
description: "접속이 안 되거나 값이 예상과 다를 때, 처음 실패한 단계에서 원인을 좁히고 같은 조건으로 복구를 확인합니다."
aliases:
  - /dbms-9.0/troubleshooting/
---

**문제 해결**의 첫 단계는 예상한 결과와 실제 결과가 처음 달라진 지점을 찾는 것입니다. 예를 들어 대시보드의 온도가
10분 전 값에 멈췄다면 센서가 전송을 멈췄을 수도 있고, 새 데이터가 다른 테이블에 들어갔거나 조회 시간 범위에서 빠졌을
수도 있습니다.

발생 시각, 접속한 서버와 DB, 실행한 명령, 첫 오류 메시지를 기록합니다. 수집기의 마지막 전송 시각을 테이블의 최신
기록과 비교한 뒤 화면이 사용한 쿼리를 같은 계정으로 실행하면 어디부터 조사할지 좁힐 수 있습니다.

{{< dbms_since >}}

[오류 번호 찾기](/kr/dbms/reference/error-codes/) · [자주 묻는 질문](/kr/dbms/troubleshooting/faq/) · [진단 명령](/kr/dbms/troubleshooting/troubleshooting/#diagnosis-commands)

<a id="이-장의-구성"></a>

## 지금 어떤 작업이 막혔나요?

{{< dbms-cards >}}
troubleshooting/server-connection|서버 기동·연결·인증 실패|로컬 접속과 원격 접속의 차이, 계정과 인증 방식 확인
troubleshooting/express-3038|오류 3038로 SELECT 차단|Express에서 SYS로도 조회할 수 없을 때 로그로 판정
troubleshooting/item|입력은 끝났는데 행이 누락됨|APPEND, machloader, COPY에서 거부된 원본을 찾고 재처리
stage/operations|STAGE 파일을 열거나 저장할 수 없음|공유 위치, 계정별 권한, 파일 충돌과 복원 상태 확인
troubleshooting/performance|조회 지연·빈 결과·메모리 부족|시간 범위, 실행 계획, 트랜잭션 경합과 자원 확인
troubleshooting/rollup|원본과 ROLLUP 결과 불일치|새 입력의 처리 지연과 과거 데이터 보정 구분
troubleshooting/tie-conflict|시계열 SQL 동률 오류 2391|같은 시각의 두 후보에서 선택할 행을 정하는 방법
troubleshooting/recovery-backup|백업·복원·마운트 실패|실패 단계부터 확인하고 원본을 보존하면서 재검증
troubleshooting/cluster|Cluster 노드 상태 이상|최초 이상 노드 확인과 서비스 복귀 기준
{{< /dbms-cards >}}

## 특정 SQL만 실패할 때

| 증상 | 가장 먼저 확인할 항목 |
|---|---|
| SQL 요청, 바인딩, 날짜, 페이지 조건 오류 | [오류 번호별 진단](/kr/dbms/troubleshooting/troubleshooting/#sql-실행-문제-진단) |
| `ROLLBACK` 뒤에 행이 남음 | [DDL 직전의 선행 커밋](/kr/dbms/tables/transaction/transaction/#ddl90) |
| TAG 또는 LOOKUP의 UPDATE·DELETE 실패 | [TAG 변경 조건](/kr/dbms/tables/tag/constraints-errors-troubleshooting/) · [LOOKUP 조건](/kr/dbms/tables/lookup/constraints-errors-troubleshooting/) |
| `ERR-02392`로 재귀 탐색 실패 | [초기항과 재귀항의 입력 제한](/kr/dbms/reference/error-codes/#recursive-input) |

<a id="dfe--copy"></a>

### 파일 전송 오류

{{< dbms_since "v9.0.0" >}}

[PUT · GET · COMPLETION_UNKNOWN](/kr/dbms/stage/transfer-errors/#unknown)

[파일 반출](/kr/dbms/sql/syntax/copy-syntax/#copy-to)이 `COMPLETION_UNKNOWN`을 반환하면 원격 객체의 존재와 내용을
먼저 확인합니다. 결과를 확인하기 전에 같은 요청을 다시 보내면 기존 업로드와 충돌할 수 있습니다.
[원격 반출 오류와 처리 방법](/kr/dbms/files/export/troubleshooting/)을 참고하세요.

## 원인을 바로 알 수 없을 때

{{< dbms-path "진단 순서" "증상과 시각 기록" "최초 실패 단계 확인" "한 가지 원인 조치" "같은 조건으로 재확인" >}}

운영 중인 서버를 재시작하기 전에 **처음 실패한 시각과 시간대, 마지막 성공 시각, 전체 오류 코드**를 남겨 두세요.
여러 설비가 한 번에 멈췄는지, 특정 수집기나 특정 태그에만 문제가 있는지도 확인합니다.

서버 호스트에서 `machadmin -e`로 응답을 확인합니다. 기본 로그는
`$MACHBASE_HOME/trc/machbase.trc`입니다. 실제 설치의 로그 경로를 확인하고 장애 전후의 기록을
[단계별 진단 절차](/kr/dbms/troubleshooting/troubleshooting/)에 따라 비교하세요.
조치한 뒤에는 문제가 발생한 계정과 입력으로 다시 확인하고, 정상으로 판단한 근거와 재발 방지 방법을 기록합니다.
