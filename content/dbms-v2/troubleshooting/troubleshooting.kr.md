---
type: dbms-v2
title: "오류 번호와 로그로 원인 찾기"
weight: 10
toc: true
description: "여러 경로에서 같은 시각에 일어난 일을 모으면 서버 중단, 권한 오류, 느린 조회를 구분할 수 있습니다."
original: /kr/dbms/troubleshooting/troubleshooting/
---

{{< dbms_since >}}

예를 들어 10시에 대시보드가 멈췄다면 같은 시각의 수집기와 다른 사용자의 상태부터 확인합니다.
수집은 이어지는데 모든 사용자가 `DBS storage`를 포함한 `ERR-03038`을 받는다면
[Express 저장소 로그](/kr/dbms-v2/troubleshooting/express-3038/)를 확인하세요.
로그인 자체가 안 된다면 [접속 진단](/kr/dbms-v2/troubleshooting/server-connection/)부터 진행합니다.

{{< v2-path "장애 범위 확인" "마지막 성공" "최초 실패" "동시간대 로그" "조치와 재검증" >}}

## SQL 실행 문제 진단

{{< dbms_since "v9.0.0" >}}

| 증상 | 확인할 사항 |
|---|---|
| 2850 | [한 요청에 한 문장](/kr/dbms-v2/sql/syntax/#one-statement)으로 분리하고, 여러 문장 중 일부만 실행됐다고 가정하지 않기 |
| 2851 | 타입을 추론할 수 없는 NULL에 바인드 타입 또는 `CAST`로 목표 타입 지정 |
| 2857–2859 | 저장점, 열린 커서, APPEND 상태를 확인하고 미확정 변경 처리 후 DDL 실행 |
| 3044 | 지역 이름 확인. 이전 시간대 유지 |
| ROLLBACK 후 남은 행 | 중간 DDL의 선행 커밋 확인 |
| 날짜가 하루 다름 | Z, 명시적 시차와 세션 시간대 확인 |

[오류 위치 조회](/kr/dbms-v2/reference/error-codes/#sqlstate) ·
[커밋 결과 확인](/kr/dbms-v2/tables/transaction/transaction/#ddl90) ·
[시간대 선택](/kr/dbms-v2/reference/configuration/configuration-timezone/)

### 날짜와 페이징 오류

| 오류 | 조치 |
|---|---|
| 2135 | 숫자 컬럼을 값과 비교하여 조건식 작성 |
| 2229 | 정밀도 0–9 확인. 기간은 날짜에 더한 후 비교 |
| 300, 2040 | 24시, 시차가 붙은 TIME, DATETIME 변환 범위 확인 |
| 2852, 2853 | FETCH 수량, OFFSET 범위와 인자 순서 확인. 첫 페이지는 OFFSET 0 |
| 2854–2856 | 분 범위, 중복 단위, 소수 초 9자리, 분모 확인 |

## 5단계 문제 해결 절차

1. 실패 시각, 실행한 명령, 전체 오류 메시지와 `ERR-` 코드를 기록합니다.
2. `machadmin -e`와 연결 시험으로 서버, 네트워크, 인증 중 실패 단계를 구분합니다.
3. 같은 시각의 서버 로그와 세션 및 문장 상태를 확인합니다.
4. 한 번에 한 원인만 수정하고 같은 입력으로 재검증합니다.
5. 원인, 조치, 검증 결과와 재발 방지 항목을 남깁니다.

<a id="symptom"></a>

## 증상 확인

| 증상 | 첫 확인 |
|---|---|
| 서버 응답 없음 | `machadmin -e`, 프로세스와 포트, 서버 로그 |
| 연결 거부 | 서버 상태, 수신 주소, 방화벽, 포트 |
| 인증 실패 | 사용자, 인증 방식, 만료 상태, AUTH KEY 상태 |
| SQL 실패 | 전체 SQL, 대상 데이터베이스와 객체, 정확한 오류 코드 |
| 느린 쿼리 | 실행 계획, 시간 범위, 스캔 행 수, 동시 부하 |
| 적재 중단 | 성공과 실패 행 수, bad/log 파일, 마지막 성공 위치 |

문제를 해결하기 전에 서버 재시작이나 설정 변경부터 수행하면 최초 원인의 증거를 잃을 수
있습니다.

<a id="diagnosis-commands"></a>

## 진단 명령어 모음

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

서버가 동작하고 SQL 연결이 가능할 때 아래 문장을 하나씩 실행합니다.
조회가 차단돼 있으면 계정 전환을 반복하지 말고 서버 로그와 요청 시각을 확인합니다.

```sql
SELECT * FROM V$VERSION;
SELECT ID, USER_NAME, CLOSED FROM V$SESSION ORDER BY ID;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
SELECT * FROM V$STORAGE_USAGE;
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

`V$SESSION.ID`와 `V$STMT.SESS_ID`로 어느 연결이 어떤 문장을 실행했는지 확인합니다.
종료된 문장이 뷰에서 보이지 않으면 당시 클라이언트가 남긴 오류와 서버 로그를 대조합니다.
운영 결과에는 SQL 본문, 사용자명, 경로 등이 포함될 수 있으므로 공유 전에 민감한 값을 가립니다.

<a id="log-logs"></a>

## 로그 확인

기본 서버 로그 위치는 `$MACHBASE_HOME/trc/machbase.trc`입니다. 실제 경로와 순환 설정은
`V$PROPERTY`와 설치 설정을 기준으로 확인합니다.

```bash
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
rg -n 'ERR-|ERROR|WARN' "$MACHBASE_HOME/trc/machbase.trc"
```

두 번째 명령은 ripgrep(`rg`)이 설치된 환경에서 실행합니다. 로그가 순환했다면
장애 시각과 겹치는 이전 파일도 확인합니다. 서버와 클라이언트 시각을 같은 시간대로 맞춰 보세요.

로그 레벨이나 파일 수를 바꾸기 전에 현재 `TRACE_LOG_LEVEL`, `TRACE_LOGFILE_SIZE`,
`TRACE_LOGFILE_COUNT`, `TRACE_LOGFILE_PATH`를 조회하십시오. 장애 중 과도한 상세 로그는
디스크와 성능에 영향을 줄 수 있습니다.

<a id="cause-lookup-error-codes"></a>

## 오류 코드로 원인 찾기

정확한 오류 코드를 기록한 뒤
[오류 코드 사전](/kr/dbms-v2/reference/error-codes/)에서 현재 정의를 확인하십시오.
코드가 사전에 없으면 전체 메시지, 서버 빌드, 재현 SQL과 로그 시각을 함께 수집합니다.

## 복구 판단과 인계

같은 사용자와 같은 시간 범위로 실패했던 작업이 성공하는지 확인합니다. 쓰기는 이미 반영된 행을
대조한 뒤 누락분만 재처리합니다. 복구한 시각과 정상으로 판정한 수치, 아직 확인하지 못한 항목을
분리해 적습니다.

| 인계 항목 | 기록 예시 |
|---|---|
| 범위 | 설비 7의 일별 집계만 실패. 실시간 수집은 계속됨 |
| 비교 결과 | 같은 태그·시간대·조회 기간으로 원본과 집계 건수 비교 |
| 조치와 확인 | 변경 항목 한 개, 복구 확인 시각, 같은 현상 재발 여부 |

[상세 진단 자료 목록](/kr/dbms-v2/operations/admin/diagnosis-observability/#failure)
