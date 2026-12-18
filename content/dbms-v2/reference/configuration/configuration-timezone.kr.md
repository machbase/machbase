---
type: dbms-v2
title: 시간대 이름과 시각 해석
weight: 50
toc: true
original: /kr/dbms/reference/configuration/configuration-timezone/
description: 시간대 설정을 바꾸기 전에 입력값에 이미 UTC 오프셋이 있는지 확인합니다.
---

서버 기록이 정확해도 화면에 적용한 시간대에 따라 날짜가 달라집니다.
[지역 시간 변환 실습](/kr/dbms-v2/query/time-zones/)에서 UTC, 서울, 뉴욕을 번갈아 비교해 보세요.

{{< dbms_since "v8.5.0" >}}

Machbase는 클라이언트 접속 옵션으로 타임존을 지정할 수 있습니다. datetime 값은 내부적으로 나노초 값으로 처리되며, 타임존 옵션은 문자열 입출력 변환에 영향을 줍니다.

## 지역별 시간대 설정 {#zone90}

{{< dbms_since "v9.0.0" >}}

Standard와 Cluster에서 접속할 때 또는 접속 후에 UTC, 고정 시차, IANA 지역 이름을 사용할 수 있습니다. `machsql`과 `machloader`의
`-z`에 `Asia/Seoul` 등을 지정합니다. 지역 이름에는 계절별 시차가 적용됩니다.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

현재 연결의 표시와 시차 없는 입력에만 영향을 줍니다. 저장된 순간은 바뀌지 않고 트랜잭션도 커밋되지 않습니다. 잘못된 지역은 3044 오류를 반환하고 이전 설정을 유지합니다.
[계산 결과](/kr/dbms-v2/query/date-arithmetic/)

## 지원 타임존 표현 형식

| 형식 | 예시 | 설명 |
|------|------|------|
| UTC 오프셋 | `+0900`, `-0530` | UTC 기준 시/분 오프셋 |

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

JDBC에서 타임존을 지정해야 하는 경우 드라이버 문서의 연결 옵션을 확인합니다.
이 페이지에서는 `machsql`/`machloader`의 `+-HHMM` 오프셋 형식을 기준으로 설명합니다.

## 타임존 우선순위

클라이언트에서 `-z +0900`처럼 타임존을 명시하면 해당 세션의 입출력 변환에 적용됩니다.

## 타임존 변환 예시

`+0900` 타임존을 사용하는 경우 다음과 같이 접속합니다.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

## 연결과 실행 시점

접속 요청이 시간대를 생략하면 서버 기본 시차를 사용합니다. 일부 도구는 접속 시 자체 시차를 보냅니다. UTC, GMT, Z와 고정 시차는 계절별 변화가 없습니다.
`TIMEZONE_OFFSET`은 조회 시점의 초 단위 시차이므로 과거 시각에 직접 더하지 마세요.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_TIMESTAMP(TO_DATE('2024-07-15 12:00:00')) AS NS;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(FROM_TIMESTAMP(1721059200000000000), 'YYYY-MM-DD HH24:MI:SS') AS T;
```

뉴욕의 여름 정오는 UTC 16시입니다. 준비문은 변경 후 다음 실행부터 새 설정을 사용합니다. 열린 커서의 남은 행은 커서를 열 때의 지역으로 읽습니다. 결과 구조가 달라지면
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
