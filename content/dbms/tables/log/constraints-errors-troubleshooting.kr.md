---
type: dbms
title: LOG 입력·검색·삭제 오류 진단
weight: 80
toc: true
description: 시각 보정, 중복 이벤트, KEYWORD 인덱스, 특정 행 삭제 제한과 보존 정책을 증상별로 구분합니다.
nextstep: tables/log/patterns-scenarios
aliases:
  - /dbms/log-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/log-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

로그가 사라진 것처럼 보인다면 입력부터 반복하기 전에 저장한 이벤트 ID와 시간을 확인하세요.
같은 패킷을 다시 보내면 정상적으로 들어간 행까지 중복될 수 있습니다.

| 증상 | 먼저 볼 내용 |
|---|---|
| 발생 시각과 조회 시각이 다름 | [도착 시각과 역전 보정](/kr/dbms/tables/log/arrival-time-model/) |
| 원문은 있는데 단어로 검색되지 않음 | [토큰 분리와 한글 검색](/kr/dbms/tables/log/text-search-keyword-index/#한글은-토큰-분리-방식을-이해하면-편합니다) |
| 수정이나 특정 ID 삭제가 거부됨 | [LOG 기능 범위](#limitations-log) |
| 예상 날짜와 다른 행이 삭제됨 | [보관 경계](#보존-문제는-삭제-경계부터-확인하세요) |

<a id="limitations-log"></a>
<a id="지원하지-않는-기능"></a>

<a id="모델의-제약인지-먼저-확인합니다"></a>

## 기능 지원 범위

| 요청 | LOG 지원 여부 | 대안 |
|---|---|---|
| 일반 UPDATE | 미지원 | 정정 이벤트 설계 또는 변경 가능한 테이블 선택 |
| 임의 조건 DELETE WHERE | 미지원 | BEFORE, OLDEST, EXCEPT 또는 모델 변경 |
| PRIMARY KEY와 UNIQUE 제약 | 미지원 | 수집 단계의 중복 처리 또는 다른 테이블 선택 |
| 값과 범위 인덱스 | LSM 지원 | 타입과 조건에 맞춰 선택 |
| 단어 검색 | KEYWORD 지원 | VARCHAR, TEXT에 생성 후 SEARCH, ESEARCH 사용 |
| BITMAP 분석 인덱스 | 지원 조건 내 사용 | 타입, 인코딩, 값 분포 확인 |
| TEXT 자체의 ORDER BY와 GROUP BY | Standard 지원 | 윈도 내부의 [ORDER BY TEXT](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition)는 ERR-02353. 긴 값의 정렬·집계 비용 확인 |

<a id="증상에서-확인-지점을-찾습니다"></a>

## 증상별 진단

| 증상 | 먼저 확인할 것 | 조치 |
|---|---|---|
| 명시한 도착 시각과 저장 시각이 다름 | 직전 시각과 TIME_INVERSION_MODE | 보정 여부 확인, 발생 시각은 별도 보존 |
| SEARCH에서 인덱스 관련 오류 | 해당 컬럼의 KEYWORD 인덱스 | 타입, 테이블, 인덱스 이름 확인 |
| 단어가 있는데 검색되지 않음 | SEARCH 토큰과 LIKE 부분 문자열의 차이 | 원문 한 행으로 두 결과 비교 |
| 인덱스를 만들었는데 조회가 느림 | 실행 계획, 빌드 상태, 시간 범위 | 반영 상태 확인 후 대표 부하 측정 |
| 컬럼 길이 변경 실패 | 기존 타입과 새 길이 | VARCHAR 확장만 사용, 최대 길이 확인 |
| MINMAX 변경 실패 | 가변 길이 타입 여부 | LOG의 지원 고정 길이 컬럼만 대상 |
| NOT NULL 변경 실패 | 기존 NULL 행 | 기존 데이터 검사와 NOCHECK 의미 구분 |
| 같은 이벤트가 여러 번 보임 | 원본 ID, 재시도, 파일 재처리 | 재전송 정책 점검, 임의 행 삭제로 해결하지 않음 |
| DDL 실행 중 리소스 사용 오류 | 입력 및 조회 작업과 DDL 충돌 | 작업 시점 조정 후 재확인 |

다음 조회로 설정을 확인합니다. `SHOW INDEXES`는 machsql 명령입니다. SDK에서는 앞의 `SELECT`만 실행하세요.

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME IN ('DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE', 'TABLE_SCAN_DIRECTION');
```

```text
SHOW INDEXES;
```

설정값을 확인하는 것과 설정을 바꾸는 것은 별도 작업입니다.
원인 확인 없이 운영 서버의 전역 설정부터 바꾸지 마세요.

<a id="작은-테이블에서-오류와-정상-경로를-비교합니다"></a>

## 오류 재현과 해결

```sql
CREATE LOG TABLE ch7_error (event_id INTEGER, message TEXT);
INSERT INTO ch7_error VALUES (1, 'connection timeout');
SELECT event_id, message FROM ch7_error;
```

한 행이 조회됩니다. 아래는 각각 의도적으로 실패하는 SQL입니다.
정상 실습에 묶어 실행하지 말고 확인하려는 문장만 따로 실행하세요.

```sql
-- KEYWORD 인덱스가 없는 상태입니다.
SELECT event_id FROM ch7_error WHERE message SEARCH 'timeout';

-- LOG는 일반 UPDATE와 조건 DELETE를 지원하지 않습니다.
UPDATE ch7_error SET message = 'fixed' WHERE event_id = 1;
DELETE FROM ch7_error WHERE event_id = 1;

-- TEXT를 VARCHAR로 변환하는 명령이 아닙니다.
ALTER TABLE ch7_error MODIFY COLUMN (message VARCHAR(4096));
```

| 확인할 문장 | 예상 오류 | 원인과 다음 조치 |
|---|---|---|
| `SEARCH 'timeout'` | `ERR-02116` | 단어 인덱스가 없습니다. 아래에서 KEYWORD 인덱스를 만듭니다. |
| `UPDATE … SET message` | `ERR-02278` | LOG의 기존 행은 수정할 수 없습니다. 정정 이벤트와 원본 ID를 함께 남깁니다. |
| `DELETE … WHERE event_id = 1` | `ERR-02189` | LOG는 임의 조건으로 개별 행을 삭제할 수 없습니다. [기간별 정리](/kr/dbms/tables/log/operations-lifecycle/)에서 삭제 범위를 확인합니다. |
| `MODIFY COLUMN … VARCHAR(4096)` | `ERR-02090` | 원래 컬럼이 TEXT입니다. 기존 VARCHAR의 길이를 늘릴 때만 이 구문을 사용합니다. |

이제 인덱스를 만들고 지원되는 검색 경로로 확인합니다.

```sql
CREATE INDEX ch7_error_msg ON ch7_error(message) INDEX_TYPE KEYWORD;
EXEC TABLE_FLUSH(ch7_error);
EXEC INDEX_FLUSH(ch7_error);

SELECT event_id, message FROM ch7_error
 WHERE message SEARCH 'timeout'
 ORDER BY event_id;

DROP TABLE ch7_error;
```

1번 행이 조회되어야 합니다. TEXT 정렬과 그룹화는 Standard에서 지원하지만
KEYWORD 인덱스의 기능과 별개입니다. LOG의 일반 UPDATE는 지원하지 않습니다.

<a id="보존-문제는-삭제-경계부터-확인하세요"></a>

## 보존 정책 진단

기간이 지난 행이 남아 있다면 적용 정책, 실행 주기, LAST_DELETED_TIME과 실제
`_arrival_time`을 함께 확인하세요. `event_time`만 보고 삭제 실패로 판단하지 마세요.
관련 실습은 [운영과 데이터 생명주기](/kr/dbms/tables/log/operations-lifecycle/)에 있습니다.

문제가 계속되면 서버 버전과 Edition, 테이블 DDL, 실패 SQL, 오류 전체와 대표 입력값을
준비해 주세요. 비밀번호와 민감한 로그는 가린 뒤 공유하면 됩니다.
큰 데이터 전체를 보내기보다 같은 증상을 보이는 작은 예제가 원인 파악에 더 도움이 됩니다.
