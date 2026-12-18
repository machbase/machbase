---
type: dbms-v2
title: 시간대 이름과 시각 해석
weight: 50
toc: true
original: /kr/dbms/reference/configuration/configuration-timezone/
description: 세션의 시간대와 시차를 읽고 뉴욕의 하루, 24시간, UTC 날짜가 달라지는 경우를 확인합니다.
nextstep: query/time-zones
---

동일한 장치 경보가 서울에서는 1월 1일, 뉴욕에서는 전날 기록으로 보일 수 있습니다.
입력 문자열에 이미 `Z`나 UTC 시차가 있는지 먼저 확인하고 조회한 연결의 시간대를 확인하세요.
[같은 순간을 다른 지역에서 표시](/kr/dbms-v2/query/time-zones/)하는 실습에서도 날짜가 달라지는 예를 볼 수 있습니다.

{{< dbms_since "v8.5.0" >}}

`DATETIME`은 나노초 단위의 시점을 저장합니다. 시간대는 시차가 없는 입력을 해석하거나 같은 시점을
문자열로 표시할 때 사용합니다.

### 연결이 사용하는 시간대 {#session-zone}

9.0 서버에서 다음 읽기 전용 SQL을 실행하고 장치가 사용하는 연결의 ID와 데이터베이스 이름을 대조하세요.

```sql
SELECT id, current_db_name, timezone, timezone_offset
FROM v$session
WHERE closed = 0 ORDER BY id;
```

예를 들어 `TIMEZONE`이 `+0900`이고 `TIMEZONE_OFFSET`이 32400이면 UTC보다 9시간 앞섭니다.
`TIMEZONE_OFFSET`의 단위는 초입니다. 지역 이름을 사용하는 연결에서는 조회 시점과 과거 측정일의
시차가 다를 수 있으므로 여기 나온 숫자를 과거 값에 일괄 더하지 마세요.
`V$PROPERTY`에서 `TIMEZONE`을 찾아 0행이 나와도 연결의 시간대는 위 조회에서 확인할 수 있습니다.

## 지역별 시간대 설정 {#zone90}

{{< dbms_since "v9.0.0" >}}

Standard와 Cluster에서 접속할 때 또는 접속 후에 UTC, 고정 시차, IANA 지역 이름을 사용할 수 있습니다. `machsql`과 `machloader`의
`-z`에 `Asia/Seoul` 등을 지정합니다. 지역 이름에는 계절별 시차가 적용됩니다.

아래 시간대 변경 실습은 별도 연결에서 실행하세요. 실행 전의 시간대를 기록한 뒤 작업이 끝나면
이전 시간대로 되돌리거나 실습 연결을 닫습니다. 특히 연결 풀에 변경한 설정을 남기지 마세요.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

| 식 | 뉴욕에서 표시하는 결과 | 이유 |
|---|---|---|
| `1 day` | 2024년 3월 10일 12시 | 달력상 다음 날 같은 시각 |
| `24 hours` | 2024년 3월 10일 13시 | 중간에 시계가 한 시간 앞으로 이동한 뒤 24시간 경과 |

시간대를 바꿔도 저장된 순간은 그대로이며 트랜잭션이 커밋되지 않습니다.
잘못된 지역 이름은 `ERR-03044`로 거부되고 이전 설정이 유지됩니다.
[달력 단위와 경과 시간](/kr/dbms-v2/query/date-arithmetic/)에서 가을의 사례도 확인하세요.

## 지원 타임존 표현 형식

| 형식 | 예시 | 설명 |
|------|------|------|
| UTC 오프셋 | `+0900`, `-0530` | UTC 기준 시·분 오프셋. 계절에 따라 변하지 않음 |
| UTC 기준 표시 | `UTC`, `GMT`, `Z` | 9.0의 시간대 이름. 시차 없음 |
| 지역 이름 | `Asia/Seoul`, `America/New_York` | 9.0에서 날짜별 지역 규칙 적용 |

8.5와 8.7에서는 고정 시차를 지정합니다.

## 클라이언트별 타임존 설정

### machsql

`-z` 옵션으로 세션 타임존을 지정합니다.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

### machloader

`-z` 옵션으로 가져오기/내보내기 시 datetime 변환 타임존을 지정합니다.

```bash
machloader -i -d data.csv -t table_name -z +0900
machloader -o -d data.csv -t table_name -z +0900
```

### JDBC

9.0을 지원하는 JDBC 드라이버는 연결 옵션에 `TIMEZONE=Asia/Seoul`처럼 지역을 지정할 수 있습니다.
연결한 뒤 [V$SESSION](#session-zone)에서 적용한 지역을 확인하세요. 구형 클라이언트의 제한은
[연결과 실행 시점](#연결과-실행-시점)에서 확인합니다.

## 타임존 우선순위

1. 입력에 `Z`나 시차를 명시하면 그 시차로 시점을 해석합니다.
2. 시차가 없는 입력은 현재 연결의 시간대를 사용합니다. 접속할 때는 `-z +0900`처럼 지정하고 이후에는 `ALTER SESSION`으로 바꿀 수 있습니다.
3. 연결 요청에 시간대 정보가 없다면 서버 기본 시차를 사용합니다. 도구가 자체 시간대를 보내는지 확인하세요.

## 타임존 변환 예시

`+0900` 타임존을 사용하는 경우 다음과 같이 접속합니다.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

## 연결과 실행 시점

같은 시점을 뉴욕과 UTC로 표시합니다. 아래의 `NS`는 첫 조회가 반환하는 나노초 값으로, 두 번째 조회에 그대로 사용합니다.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_TIMESTAMP(TO_DATE('2024-07-15 12:00:00')) AS NS;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(FROM_TIMESTAMP(1721059200000000000), 'YYYY-MM-DD HH24:MI:SS') AS T;
```

첫 결과 `NS`는 1721059200000000000입니다. 두 번째 결과는 `2024-07-15 16:00:00`입니다.
준비문은 변경 후 다음 실행부터 새 설정을 사용합니다. 열린 커서의 남은 행은 커서를 열 때의 지역으로 읽습니다. 결과 구조가 달라지면
다시 준비하세요.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
```

같은 순간의 날짜는 뉴욕에서 2023-12-31, UTC에서 2024-01-01입니다. 시간대를 바꾸어도 트랜잭션의 기준 순간과 저장된 DATE와 TIME은 유지됩니다.

| SDK | 설정 |
|---|---|
| Native, JDBC, .NET 40 | `TIMEZONE=America/New_York` |
| Python | `connect(timezone='Asia/Seoul', …)` |
| Node.js | `createConnection({timezone: 'Asia/Seoul', …})` |
| [Embedded](/kr/dbms-v2/connect/concepts-common/embedded/) | `MachConnectWithTimezone` |

Python의 시간대 없는 datetime과 .NET의 Unspecified 입력은 DATETIME 변환 시 세션 지역을 사용합니다. 순간을 직접 지정하려면 UTC 또는 시차를
명시합니다. Node.js DATETIME 결과는 UTC 나노초입니다.

### 설치된 지역 목록 확인

다음은 GNU find를 사용할 수 있는 Linux 예제입니다. 서버를 기동한 설치 홈을 기준으로 확인합니다.

```bash
cat "$MACHBASE_HOME/share/zoneinfo/tzdata.version"
find "$MACHBASE_HOME/share/zoneinfo" \( -type f -o -type l \) \
  ! -name LICENSE ! -name tzdata.version -printf '%P\n' | sort
```

Native 4.0.5에서는 연결 및 시간대 변경 시 지역 규칙을 전달합니다. 4.0.4 이하 클라이언트는 연결할 때 5자리 시차만 받습니다. 계절 변화나 변경된 지역을 반영하려면
SDK를 갱신하거나 서버의 TO_DATE와 TO_CHAR로 변환하세요. 구형 서버는 지역 이름을 지원하지 않습니다. Cluster는 Broker와 실행 노드의 tzdata를 맞추고
갱신 후 모두 재시작합니다. 버전이 다르면 분산 실행 준비가 실패합니다.

9.0의 tzdata 2026f에는 별칭을 포함한 지역 이름 597개가 있습니다. 서버는 설치 홈의 데이터를 사용합니다. [지역 이름 전체 목록](/dbms/timezones-2026f.txt)과 설치본의 버전을 비교하세요.

Standard에서 SAMPLE BY의 ALIGN TO CALENDAR에 지역을 생략하면 세션 달력을 따릅니다. TIME ZONE 'UTC'는 해당 집계의 경계만 바꿉니다. 임의
시차 문자열은 허용되지 않으며 WITH OFFSET은 경계를 옮기는 옵션입니다.
