---
type: dbms
title: LOG 삭제 경계와 Retention Policy
weight: 70
toc: true
description: OLDEST·EXCEPT·BEFORE로 지워지는 행과 남는 행을 비교하고 주기적인 보관 정책을 적용합니다.
nextstep: tables/log/constraints-errors-troubleshooting
aliases:
  - /dbms/log-table-usage/operations-lifecycle/
  - /dbms-9.0/log-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

1월 2일 0시까지 수집한 로그를 지우려고 합니다. LOG의 `BEFORE`는 지정한 시각과
**정확히 같은 행도 삭제**합니다. 도착 시각 `_arrival_time`이 경계 이하인 행을 먼저 세어 보세요.

{{< callout type="warning" >}}
`event_time`이 어제여도 오늘 도착한 로그는 수집 시각 기준으로 오늘 기록에 속할 수 있습니다.
[두 시각의 차이](/kr/dbms/tables/log/arrival-time-model/)와 [백업에서 다시 읽을 수 있는지](#lifecycle-log-backup)를 확인한 뒤 실행하세요.
{{< /callout >}}

[같은 세 행으로 삭제 방식 비교](#delete-log-examples) · [주기적 삭제](#retention-log-policy) · [삭제 후 디스크 사용량](#lifecycle-log-monitoring)

<a id="original-85-deleting-data"></a>
<a id="delete-log-syntax"></a>

<a id="지우려는-목적에-맞게-명령을-고릅니다"></a>

## 삭제 방법 선택

| 목적 | 명령 | 기준 |
|---|---|---|
| 오래된 N행 삭제 | OLDEST n ROWS | 오래된 입력 행부터 |
| 최근 N행만 남김 | EXCEPT n ROWS | 남길 행 수 |
| 최근 기간만 남김 | EXCEPT n DAY 등 | 서버 현재 시각에서 기간을 뺀 경계 |
| 고정 시각까지 삭제 | BEFORE datetime_expr | 해당 _arrival_time 경계 포함 |
| 전체 데이터 삭제 | 조건 없는 DELETE 또는 TRUNCATE | 전체 행 |
| 주기적인 기간 관리 | Retention Policy | 보존 기간과 실행 주기 |

LOG에서 지운 행은 TRANSACTION의 `ROLLBACK`으로 복원할 수 없습니다. 운영에서는 백업과 실제 대상 범위를 확인한 뒤 실행하세요.

<a id="delete-log-examples"></a>

<a id="같은-원본으로-세-가지-삭제를-비교합니다"></a>

## 삭제 방식 비교

명령을 연속해서 실행하면 앞선 삭제가 다음 결과에 영향을 줍니다.
여기서는 같은 세 행을 서로 다른 테이블에 복사해 비교하겠습니다.

```sql
CREATE LOG TABLE ch7_lifecycle (event_id INTEGER);
CREATE LOG TABLE ch7_oldest (event_id INTEGER);
CREATE LOG TABLE ch7_keep (event_id INTEGER);
CREATE LOG TABLE ch7_before (event_id INTEGER);

INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-01', 'YYYY-MM-DD'), 1);
INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-02', 'YYYY-MM-DD'), 2);
INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-03', 'YYYY-MM-DD'), 3);

INSERT INTO ch7_oldest(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;
INSERT INTO ch7_keep(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;
INSERT INTO ch7_before(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;

SELECT COUNT(*) AS delete_candidates FROM ch7_before
 WHERE _arrival_time <= TO_DATE('2026-01-02', 'YYYY-MM-DD');

DELETE FROM ch7_oldest OLDEST 1 ROWS;
DELETE FROM ch7_keep EXCEPT 1 ROWS;
DELETE FROM ch7_before BEFORE TO_DATE('2026-01-02', 'YYYY-MM-DD');

SELECT event_id FROM ch7_oldest ORDER BY event_id;
SELECT event_id FROM ch7_keep ORDER BY event_id;
SELECT event_id FROM ch7_before ORDER BY event_id;
```

삭제 전 확인 건수는 2입니다. 각 테이블에 남는 이벤트는 다음과 같습니다.

| 테이블 | 남는 event_id |
|---|---|
| ch7_oldest | 2, 3 |
| ch7_keep | 3 |
| ch7_before | 3 |

실수하기 쉬운 부분은 BEFORE라는 이름입니다.
현재 LOG 삭제는 지정한 시각과 같은 행도 포함합니다.
`WHERE _arrival_time < 경계`로 사전 건수를 세면 삭제 대상과 달라질 수 있으므로
위처럼 `<=`로 확인하세요.

```sql
DELETE FROM ch7_lifecycle;
SELECT COUNT(*) AS remaining_rows FROM ch7_lifecycle;

DROP TABLE ch7_before;
DROP TABLE ch7_keep;
DROP TABLE ch7_oldest;
DROP TABLE ch7_lifecycle;
```

전체 DELETE 뒤 건수는 0이고 테이블 정의는 남습니다.

<a id="상대-기간-삭제는-현재-시각을-기준으로-합니다"></a>

## 상대 기간 삭제

```sql
CREATE LOG TABLE ch7_period (event_id INTEGER);
INSERT INTO ch7_period(_arrival_time, event_id) VALUES (SYSDATE - 2d, 1);
INSERT INTO ch7_period(_arrival_time, event_id) VALUES (SYSDATE, 2);

DELETE FROM ch7_period EXCEPT 1 DAY;
SELECT event_id FROM ch7_period ORDER BY event_id;

DROP TABLE ch7_period;
```

생성부터 조회까지 바로 실행하면 2번만 남습니다.
기준은 “마지막으로 들어온 행의 시각”이 아니라 서버 현재 시각입니다.
입력이 멈춰 있어도 시간은 계속 흐른다는 점을 보존 정책에도 반영하세요.

<a id="retention-log-policy"></a>

<a id="반복-삭제는-retention-policy로-관리합니다"></a>

## Retention Policy

다음은 1일 보존과 1분 주기의 검증용 예제입니다.
운영 권장값이 아니며, 정책 생성과 테이블 연결에 필요한 권한이 있는 계정을 사용하세요.

```sql
CREATE LOG TABLE ch7_retention (event_id INTEGER);
INSERT INTO ch7_retention(_arrival_time, event_id) VALUES (SYSDATE - 2d, 1);
INSERT INTO ch7_retention(_arrival_time, event_id) VALUES (SYSDATE, 2);

CREATE RETENTION ch7_policy DURATION 1 DAY INTERVAL 1 MIN;
ALTER TABLE ch7_retention ADD RETENTION ch7_policy;

SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'CH7_POLICY';
SELECT TABLE_NAME, POLICY_NAME, STATE, LAST_DELETED_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
SELECT event_id FROM ch7_retention ORDER BY event_id;
```

`DURATION`은 남길 기간, `INTERVAL`은 삭제를 실행하는 주기입니다.
연결 직후 다음 두 조회까지 한 번에 실행하면 아직 두 행이 보일 수 있습니다.
**한 주기인 1분과 처리 시간이 지난 뒤** 아래 조회만 다시 실행하세요.

| 확인 시점 | 관찰할 내용 |
|---|---|
| 연결 직후 | `M$RETENTION`에 보존 기간 86,400초와 주기 60초. `V$RETENTION_JOB`이 `WAITING`이고 `LAST_DELETED_TIME`이 NULL이면 아직 1, 2번이 모두 보일 수 있음 |
| 첫 삭제가 끝난 뒤 | 이틀 전의 1번이 사라지고 2번만 남는지 확인 |
| 정책 연결을 해제한 뒤 | 작업 조회 결과가 0행인지 확인 |

`WAITING`만으로 완료 여부를 판단하지 마세요. `LAST_DELETED_TIME`은 삭제 기준 시각입니다.
실제 삭제된 범위는 테이블에서 남은 행과 함께 확인합니다.

```sql
SELECT TABLE_NAME, STATE, LAST_DELETED_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
SELECT event_id FROM ch7_retention ORDER BY event_id;
```

실습을 마쳤으면 연결부터 해제한 뒤 정책과 테이블을 삭제합니다.

```sql
ALTER TABLE ch7_retention DROP RETENTION;
SELECT TABLE_NAME FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
DROP RETENTION ch7_policy;
DROP TABLE ch7_retention;
```

해제 후 작업 조회는 0건입니다. 이미 삭제된 행이 복원되는 것은 아닙니다.
한 테이블에는 하나의 정책을 연결하며, 사용 중인 정책은 먼저 해제해야 삭제할 수 있습니다.
전체 운영 기준은 [데이터 보존 정책](/kr/dbms/operations/admin/policy-data-retention/)을
참고하십시오.

<a id="lifecycle-log-backup"></a>

<a id="삭제-전에-조회-가능한-백업인지-확인합니다"></a>

## 삭제 전 백업 검증

백업 파일이 있다는 사실만으로 복구 준비가 끝나지는 않습니다.
삭제할 기간을 Mount 또는 격리된 Restore 환경에서 실제로 조회해 보세요.
원본, 백업, 별도 집계 데이터의 보관 기간도 각각 정해야 합니다.
환경별 명령은 [백업, 복원, 마운트](/kr/dbms/operations/admin/backup-restore-mount/)를
따릅니다.

<a id="lifecycle-log-monitoring"></a>

<a id="조회-건수와-디스크-공간은-별도로-봅니다"></a>

## 데이터와 디스크 공간

행이 조회에서 사라지는 것과 운영체제에서 파일 공간이 회수되는 시점은 같지 않을 수
있습니다. 입력량, 남은 행의 가장 오래된 시각, 인덱스와 저장소 정리 상태, 디스크 사용량을
함께 확인하세요. 삭제 직후 디스크가 줄지 않는다는 이유로 더 넓은 기간을 지우지 마세요.

삭제 결과가 예상과 다르면 경계 시각과 적용된 정책부터 확인해 보세요.
보관 의무가 있는 데이터라면 추가 삭제를 멈추고 담당자와 범위를 먼저 맞추는 것이 좋습니다.

### 최초 삭제 실행을 야간으로 지정

{{< dbms_since "v9.0.0" >}}

위 실습은 START AT을 생략한 기존 방식입니다. 최초 삭제 작업을 야간 등 원하는 시각부터
시작하려면 연결 시 START AT을 지정합니다. 이미 연결된 작업의 시각을 바꾸려면 먼저
연결을 해제해야 합니다.
[시각 지정, 재시작, 상태 조회](/kr/dbms/operations/admin/policy-data-retention/#retention-start-at)를 참고하십시오.
START AT은 LOG의 _ARRIVAL_TIME 삭제 기준이나 DURATION을 바꾸지 않습니다.
