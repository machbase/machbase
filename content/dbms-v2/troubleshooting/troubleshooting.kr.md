---
type: dbms-v2
title: 문제 해결 접근법
weight: 170
toc: true
original: /kr/dbms/troubleshooting/troubleshooting/
---

{{< dbms_since >}}

문제를 재현하기 전에 상태와 증거를 보존하고, 가장 작은 범위부터 원인을 좁힙니다.

## SQL 실행 문제 진단

{{< dbms_since "v9.0.0" >}}

| 증상 | 확인할 사항 |
|---|---|---|
| 2850 | 요청을 한 문장씩 분리 |
| 2851 | NULL의 타입 지정 |
| 2857–2859 | 저장점, 커서, APPEND 정리 |
| 3044 | 지역 이름 확인. 이전 시간대 유지 |
| ROLLBACK 후 남은 행 | 중간 DDL의 선행 커밋 확인 |
| 날짜가 하루 다름 | Z, 명시적 시차와 세션 시간대 확인 |

[오류 위치 조회](/kr/dbms-v2/reference/error-codes/#sqlstate) · [커밋 결과
확인하기](../../rdb-table-usage/transaction/#ddl90)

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

```sql
SELECT * FROM V$VERSION;
SELECT ID, USER_NAME, CLOSED FROM V$SESSION ORDER BY ID;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
SELECT * FROM V$STORAGE_USAGE;
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

운영 환경에서는 결과에 SQL 본문, 사용자명, 경로 등 민감한 정보가 포함될 수 있으므로 공유
전에 검토하십시오.

<a id="log-logs"></a>

## 로그 확인

기본 서버 로그 위치는 `$MACHBASE_HOME/trc/machbase.trc`입니다. 실제 경로와 순환 설정은
`V$PROPERTY`와 설치 설정을 기준으로 확인합니다.

```bash
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
rg -n 'ERR-|ERROR|WARN' "$MACHBASE_HOME/trc/machbase.trc"
```

로그 레벨이나 파일 수를 바꾸기 전에 현재 `TRACE_LOG_LEVEL`, `TRACE_LOGFILE_SIZE`,
`TRACE_LOGFILE_COUNT`, `TRACE_LOGFILE_PATH`를 조회하십시오. 장애 중 과도한 상세 로그는
디스크와 성능에 영향을 줄 수 있습니다.

<a id="cause-lookup-error-codes"></a>

## 오류 코드로 원인 찾기

정확한 오류 코드를 기록한 뒤
[오류 코드 사전](/kr/dbms-v2/reference/error-codes/)에서 현재 정의를 확인하십시오.
코드가 사전에 없으면 전체 메시지, 서버 빌드, 재현 SQL과 로그 시각을 함께 수집합니다.
