---
type: dbms-v2
title: ERR-02391 · 같은 시각의 관측 선택
weight: 80
toc: true
description: 같은 키와 시각의 후보 중 어느 값을 남길지 정하고, 중복 관측을 모두 집계해야 하는 경우도 구분합니다.
original: /kr/dbms/troubleshooting/tie-conflict/
---

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition에서 `ERR-02391`은 같은 키와 시각의 관측 중 하나를 선택하거나 윈도 안에서 행 순서를 결정할 수 없을 때 발생합니다.
오류 메시지의 연산 이름을 먼저 확인하세요. 태그와 측정 시각만 같은 두 보정값에서
최종 값을 고르려면 기록 순번을 사용합니다. 순번도 같으면 ID를 함께 지정합니다.
업무상 두 건을 모두 세야 한다면 한 행만 선택하는 정책을 적용하기 전에
[행별 누적과 시각별 누적](#row-order)을 비교하세요.

{{< v2-lab "tie" "같은 시각에 값이 둘일 때의 선택" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

| 연산 | 해결 방법 |
|---|---|
| [LATEST ON](/kr/dbms-v2/query/latest/#example-9), [ASOF](/kr/dbms-v2/query/joins/asof/#example-9), [LT](/kr/dbms-v2/query/joins/lt/#example-9), [NEAREST](/kr/dbms-v2/query/joins/nearest/#example-9), [HORIZON](/kr/dbms-v2/query/joins/horizon/) | `TIE FIRST BY` / `TIE LAST BY` |
| [INTERPOLATE](/kr/dbms-v2/query/joins/interpolate/) | 정확 일치 또는 각 끝점의 후보 확인 |
| [WINDOW JOIN](/kr/dbms-v2/query/joins/window/) | `INCLUDE PREVAILING TIE LAST BY r.SEQ` |
| [SPLICE](/kr/dbms-v2/query/joins/splice/#splice-tie) | `TIE LEFT FIRST BY l.ID` / `TIE RIGHT LAST BY r.ID` |
| [ROWS](/kr/dbms-v2/query/rows/#example-7) | `OVER` 안의 `ORDER BY`에 고유 키 추가 |

[동률 실습 파일](/assets/dbms-9.0/time-series-sql/tie-conflict/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/01-setup.sql) ·
[02-errors.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/02-errors.sql) ·
[기대 결과](/assets/dbms-9.0/time-series-sql/tie-conflict/expected.json)

## 같은 시각의 두 관측으로 재현하기 {#reproduce}

Standard 에디션에서 예제의 두 테이블 이름을 사용하고 있지 않은지 확인합니다. 전용 연결에서 한 문장씩 실행합니다. 이벤트는 21초에 발생하고 관측은 18초에 두 건,
22초에 한 건입니다.

시간은 `FROM_TIMESTAMP(1798729200000000000)`을 기준으로 한 상대 초입니다. `FROM_TIMESTAMP`의 인자는 epoch 나노초입니다.

| ID | 시간(초) | VALUE | SEQ |
|---:|---:|---:|---:|
| 301 | 18 | 324 | 1 |
| 302 | 18 | 325 | 2 |
| 303 | 22 | 484 | 3 |

```text
 ID     18 s             21 s             22 s
301     324                │
302     325                │
303                        │              484
```

`SEQ`가 1인 ID 301과 2인 ID 302가 18초에 함께 기록되었습니다.
`02-errors.sql`에서 오류 세 건이 발생해야 합니다. 오류 발생 시 멈추는 도구에서는 각 문장을
별도로 실행한 뒤 [선택 기준을 붙인 예제](#resolve)로 이동합니다.

```sql
CREATE TAG TABLE T4724_EVENT(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED,ID INTEGER);
INSERT INTO T4724_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729221000000000),2,2);
CREATE LOG TABLE T4724_TIES(ID INTEGER,K INTEGER,TIME DATETIME,VALUE DOUBLE,SEQ INTEGER,NAME VARCHAR(40));
INSERT INTO T4724_TIES VALUES(301,1,FROM_TIMESTAMP(1798729218000000000),324,1,'edu27_main');
INSERT INTO T4724_TIES VALUES(302,1,FROM_TIMESTAMP(1798729218000000000),325,2,'edu27_main');
INSERT INTO T4724_TIES VALUES(303,1,FROM_TIMESTAMP(1798729222000000000),484,3,'edu27_main');
EXEC TABLE_FLUSH(T4724_EVENT);
EXEC TABLE_FLUSH(T4724_TIES);
```

다음 세 문장은 각각 ERR-02391을 반환합니다. 오류 후에도 같은 연결에서 다음 문장을 실행합니다. LATEST와 NEAREST는 20초 미만으로 입력을 제한합니다.
INTERPOLATE는 왼쪽 끝점인 18초에서 충돌합니다. 정책을 생략하면 `TIE ERROR`와 같습니다.

```sql
SELECT l.ID FROM T4724_TIES l TIMESTAMP(TIME)
WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000)
LATEST ON TIME PARTITION BY K;

SELECT r.VALUE FROM T4724_EVENT e
NEAREST JOIN (SELECT * FROM T4724_TIES
WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME)
ON e.NAME=r.NAME
WHERE e.ID=2;

SELECT r.VALUE FROM T4724_EVENT e
INTERPOLATE JOIN T4724_TIES r TIMESTAMP(TIME)
ON e.NAME=r.NAME COLUMNS(r.VALUE) MAX GAP 10s
WHERE e.ID=2;
```

## 고유한 순서 지정하기 {#resolve}

{{< v2-lab "tie" "18초의 두 기록에서 대표 관측 선택하기" >}}

`TIE ERROR`에서 발생한 오류를 확인하고, 순번을 기준으로 최초 기록과 최종 기록을 각각 선택합니다.
SQL 결과의 ID와 해당 행의 측정값을 함께 대조하세요.

가장 큰 순번을 원하면 `TIE LAST BY`, 가장 작은 순번을 원하면 `TIE FIRST BY`를 씁니다. 다음 예제에서 LAST를 FIRST로 바꿔 결과를 비교할 수 있습니다.

[03-first.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/03-first.sql) ·
[04-last.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/04-last.sql)

```sql
SELECT l.ID FROM T4724_TIES l TIMESTAMP(TIME)
WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000)
LATEST ON TIME PARTITION BY K TIE LAST BY l.SEQ;

SELECT r.VALUE FROM T4724_EVENT e
NEAREST JOIN (SELECT * FROM T4724_TIES
              WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME)
ON e.NAME=r.NAME TIE LAST BY r.SEQ
WHERE e.ID=2;

SELECT r.VALUE FROM T4724_EVENT e
INTERPOLATE JOIN T4724_TIES r TIMESTAMP(TIME)
ON e.NAME=r.NAME COLUMNS(r.VALUE) MAX GAP 10s TIE LAST BY (r.SEQ, r.ID)
WHERE e.ID=2;
```

| SQL | TIE FIRST | TIE LAST |
|---|---:|---:|
| LATEST ON · ID | 301 | 302 |
| NEAREST JOIN · VALUE | 324 | 325 |
| INTERPOLATE JOIN · VALUE | 444 | 444.25 |

같은 입력에서 `LATEST ON`은 행 ID를, `NEAREST JOIN`은 선택한 행의 값을 반환합니다.
보간에서는 양 끝의 실측 중 동률인 18초 값만 바뀝니다.

21초는 두 관측 사이의 3/4 지점입니다. LAST의 보간값은 `325 + (484 - 325) × 3/4 = 444.25`입니다.

FIRST를 선택하면 `324 + (484 - 324) × 3/4 = 444`입니다.

## 오류가 계속될 때 {#tie-policies}

- **정렬 키 중복** — 같은 시각의 모든 후보를 구별하도록 `TIE LAST BY (r.SEQ, r.ID)`처럼 보조 키를 추가합니다. 키 누락이나 NULL로 발생한 `E_TIE_ORDER_REQUIRED`는 별도 오류입니다. NULL이 없는 키를 사용합니다.
- **ASOF·LT·NEAREST·HORIZON** — 선택 시각의 적격 후보에 순서를 지정합니다.
- **INTERPOLATE JOIN** — 기준 시각과 정확히 일치하는 관측이 여러 건이면 그 시각에서 동률을 해소합니다. 일치하는 관측이 없으면 이전과 이후 관측을 각각 검사합니다. `left endpoint`는 기준 시각 이하의 관측, `right endpoint`는 이후 관측을 가리킵니다. 이미 `TIE LAST BY r.SEQ`를 지정했어도 SEQ가 중복되면 ID 같은 보조 키를 추가합니다.
- **WINDOW JOIN** — `INCLUDE PREVAILING TIE LAST BY r.SEQ`는 창 밖에서 가져올 한 행을 선택합니다. 창 안의 같은 시각 행은 각각 집계합니다.
- **SPLICE JOIN** — 같은 시각에 양쪽 행을 짝짓거나 이전 관측을 이어 붙일 때 순서가 필요할 수 있습니다. 메시지에서 지목한 입력에 맞춰 `TIE LEFT FIRST BY l.ID`, `TIE RIGHT LAST BY r.ID`를 사용합니다. 양쪽 모두 필요하면 두 절을 함께 씁니다.
- **ROWS** — `OVER` 안의 `ORDER BY`에 고유 키를 추가합니다. 바깥쪽 ORDER BY는 출력 순서만 바꿉니다. RANK, DENSE_RANK, RANGE에서는 동률을 허용합니다.

## 행별 누적과 시각별 누적 {#row-order}

위 예제에서 `SUM(VALUE) OVER (PARTITION BY K ORDER BY TIME)`은 18초의 두 행을 구분할 수 없어 ERR-02391을 반환합니다. 프레임을
생략한 기본 누적도 정렬 순서가 유일해야 합니다. 단, `NULLS FIRST` 또는 `NULLS LAST`를 명시한 기본 누적은 같은 정렬 키를 가진 행을 함께 계산합니다.

행별로 누적하려면 `ROWS`와 고유한 순서를 지정합니다. 시각별로 같은 누적값을 받으려면 `RANGE`를 명시합니다. 아래 두 쿼리의 결과는 ID 301, 302, 303 순서로
각각 **324, 649, 1133**과 **649, 649, 1133**입니다.

```sql
SELECT ID, SUM(VALUE) OVER (
    PARTITION BY K ORDER BY TIME, SEQ
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS S FROM T4724_TIES ORDER BY ID;

SELECT ID, SUM(VALUE) OVER (
    PARTITION BY K ORDER BY TIME
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS S FROM T4724_TIES ORDER BY ID;
```

| ID | ROWS | RANGE |
|---:|---:|---:|
| 301 | 324 | 649 |
| 302 | 649 | 649 |
| 303 | 1133 | 1133 |

[05-rows-range.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/05-rows-range.sql)

## 버전과 애플리케이션 처리 {#compatibility}

| 연산 | 이전 번호 / SQLSTATE | 변경 후 번호 / SQLSTATE |
|---|---|---|
| LATEST ON | ERR-02010 / 42601 · `Syntax error: near token (E_TIE_CONFLICT).` | ERR-02391 / 21000 |
| 시간 JOIN, SPLICE, ROWS | ERR-02037 / 42804 · `Function [E_TIE_CONFLICT] argument data type does not match.` | ERR-02391 / 21000 |

갱신된 SDK에서는 오류 번호 2391로 분기합니다. 21000은 단일 행 하위 질의 오류에도 쓰입니다. 구버전 서버를 함께 지원할 때만 2010 또는 2037과 메시지의
`E_TIE_CONFLICT`를 함께 확인합니다. 실제 문법 오류와 타입 오류의 번호는 유지됩니다.

쿼리를 실행할 때와 결과 행을 읽을 때 모두 동률 오류가 발생할 수 있으므로 두 단계에서 진단을 확인합니다.

`ALTER SESSION SET DETAILED_ERRORS = ON;`을 실행한 뒤 실패한 문장을 다시 실행하면 `[MACHDIAG1 SQLSTATE=21000 ...]`에
원문 위치를 확인할 수 있는 경우에만 `POSITION`이 표시됩니다. OFF에서도 갱신된 SDK는 같은 SQLSTATE를 반환합니다. 다음 요청 전에 SQLCLI의
`SQLGetDiagRec`, JDBC의 `getSQLState()`, Python의 `sqlstate`, Embedded의 `MachErrorSQLState()`로 읽습니다.

인덱스에서 미리 읽은 행의 오류는 그 행을 요청할 때 전달될 수 있습니다. 첫 행이 정상이고 둘째 행이 동률이면 이 경로에서 `LIMIT 1`은 성공할 수 있습니다. 전체 결과를
검사하려면 마지막 행까지 읽고 오류를 확인하세요.

[오류 번호와 SDK별 확인 방법](/kr/dbms-v2/reference/error-codes/#tie-conflict)

[06-diagnostics.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/06-diagnostics.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/07-cleanup.sql)

`06-diagnostics.sql`은 OFF 상태의 전용 연결에서 한 문장씩 실행하세요. 오류 직후 진단을 읽고 마지막 OFF 문장으로 설정을 복원합니다. 마지막으로 실습에서
만든 두 테이블만 삭제하세요.

```sql
DROP TABLE T4724_TIES;
DROP TABLE T4724_EVENT;
```
