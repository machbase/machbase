---
type: dbms-v2
toc: true
title: 공통 함수 실습 데이터
weight: 1
description: 측정값 10, 20, 20, 50, NULL로 건수, 합계와 순위가 어떻게 달라지는지 비교합니다.
---

{{< dbms_since "v9.0.0" >}} Standard

## 다섯 건으로 시작하기

[준비 SQL](/assets/dbms-v2/functions/setup.sql)을 빈 실습 DB에서 한 번 실행합니다. `V2_FN`이 이미 있다면 원래 테이블을 삭제하지 마세요.
다른 이름을 선택해 예제의 테이블 참조까지 바꿉니다.

```sql
CREATE TRANSACTION TABLE V2_FN (
    id INTEGER PRIMARY KEY, v DOUBLE, label VARCHAR(12)
);
INSERT INTO V2_FN VALUES (1, 10, 'A');
INSERT INTO V2_FN VALUES (2, 20, 'B');
INSERT INTO V2_FN VALUES (3, 20, 'C');
INSERT INTO V2_FN VALUES (4, 50, 'D');
INSERT INTO V2_FN VALUES (5, NULL, 'E');
```

## 예상 결과와 대조

| 알고 싶은 것 | 결과 | 이유 |
|---|---|---|
| [COUNT](/kr/dbms-v2/sql/functions/count/) | 전체 5건, 값 4건 | NULL 측정 1건 |
| [AVG](/kr/dbms-v2/sql/functions/avg/) | 25 | 유효한 네 건의 합계 100을 4로 나눔 |
| [ARG_MAX](/kr/dbms-v2/sql/functions/arg-max/) | ID 4 | 최댓값 50에 해당하는 행 |
| [LAST](/kr/dbms-v2/sql/functions/last/) | NULL | ID 5의 값이 NULL |
| [LAST_NOT_NULL](/kr/dbms-v2/sql/functions/last-not-null/) | 50 | 마지막으로 값이 있는 ID 4 |
| [RANK](/kr/dbms-v2/sql/functions/rank/) | 1, 2, 2, 4, 5 | 같은 값 20의 두 행이 공동 2위 |
| [DENSE_RANK](/kr/dbms-v2/sql/functions/dense-rank/) | 1, 2, 2, 3, 4 | 공동 순위 다음의 번호를 건너뛰지 않음 |

실행 결과의 타입은 입력식과 버전에 따라 달라집니다. 개별 함수의 짧은 예제에는 해당 식으로 얻는 결과 타입을 표시합니다.
근삿값이나 실수의 마지막 자릿수는 출력 정밀도에 따라 다르게 표시될 수 있습니다.

여러 함수의 첫 예제에 같은 테이블이 나옵니다. `V2_FN`을 준비한 후에는 `setup.sql`을 다시 실행할 필요가 없습니다.
한 번에 확인하려면 `SELECT COUNT(*), COUNT(v), SUM(v) FROM V2_FN;`을 실행하세요.
결과는 5, 4, 100입니다.

## 참고 예제의 별도 입력 데이터

첫 예제에 `FROM`이 없으면 준비가 필요 없습니다. `V2_FN`을 읽는 예제는 위의 다섯 건으로 충분합니다.
사전의 **문법과 사용 조건**에서 다른 테이블을 읽을 때만 아래에서 해당 자료를 받으세요.
`Mach>`로 시작하는 블록은 실행 기록입니다. 직접 입력할 때는 프롬프트와 결과 행을 빼고 SQL만 사용하세요.

각 준비 SQL은 빈 실습 환경에서 한 번 실행합니다. 기존에 같은 이름의 테이블이 있으면
다른 실습 환경을 사용하세요. 같은 입력을 공유하는 예제를 마칠 때까지 테이블을 남겨 둡니다.

각 파일을 내려받은 디렉터리에서 다음과 같이 실행할 수 있습니다.
`127.0.0.1`, `5656`, `SYS`는 자신의 실습 DB 주소, 포트와 계정으로 바꿉니다.
다른 파일이 필요하면 `sensors.sql` 대신 해당 파일명을 지정하세요.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f sensors.sql
```

모든 표본 테이블 이름에는 아래 접두어 `V2F_`가 붙습니다. 예를 들어 `SENSOR_LOG`의 실제 이름은 `V2F_SENSOR_LOG`입니다.

| 파일 | `V2F_` 뒤에 오는 이름 |
|---|---|
| `sensors.sql` | SENSOR_LOG, EVENT_LOG, POWER_LOG, API_LOG, WEB_LOG, HOST_METRIC, RAW_TAB, SENSOR_TEXT, LOG_TABLE, USERS |
| `stats.sql` | SUM_TABLE, AVG_TABLE, MIN_TABLE, MAX_TABLE, STDDEV_TABLE, VAR_TABLE, FIRSTLAST_TABLE, SUMSQ_TABLE, CONCAT_TABLE, IPCOUNT_TABLE |
| `clocks.sql` | DATETIME_TABLE, TIME_BINS, EXTRACT_TABLE, DATETIME_TBL, UNIX_TABLE |

### 설비·이벤트 표본 {#sensors}

[설비·이벤트 준비 SQL](/assets/dbms-v2/functions/sensors.sql)

1초 간격으로 얻은 다섯 개의 센서값 20, 25, 27, 20, 28을 저장합니다.
`V2F_SENSOR_LOG`의 한 행에는 같은 장비의 시각, 온도, 상태를 담은 JSON도 들어 있습니다.
정비 로그, API 지연, 전력 등 별도 입력이 필요한 예제도 같은 파일에서 준비합니다.

| 질문 | 테이블 | 확인할 결과 |
|---|---|---|
| 온도의 중앙값은? | `V2F_SENSOR_LOG` | [MEDIAN](/kr/dbms-v2/sql/functions/median/) 25 |
| 24를 넘는 연속 구간은? | `V2F_SENSOR_LOG` | [SERIES BY](/kr/dbms-v2/sql/functions/series/) 2개 구간의 평균 26, 28 |
| 가장 흔한 경보는? | `V2F_EVENT_LOG` | [MODE](/kr/dbms-v2/sql/functions/mode/) 경보 코드 2 |
| 전력 곡선 아래 면적은? | `V2F_POWER_LOG` | [AREA](/kr/dbms-v2/sql/functions/area/) 48 kW·s |

### 집계 검산 표본 {#stats}

[집계 준비 SQL](/assets/dbms-v2/functions/stats.sql)

[집계 함수 선택](/kr/dbms-v2/sql/functions/aggregation/)에서 같은 입력을 여러 방식으로 계산해 보세요.
`V2F_STDDEV_TABLE`의 그룹 1은 1, 2이고 그룹 2는 5, 6입니다. 두 그룹의 평균은 다르지만
값의 간격이 같아 모집단 표준편차는 모두 0.5입니다. 표본 표준편차는 약 0.707107입니다.

### 시각 변환 표본 {#clocks}

[날짜와 시간 구간 준비 SQL](/assets/dbms-v2/functions/clocks.sql)

`V2F_TIME_BINS`의 시각은 09시 00분 00초, 01초, 03초와 09시 01분 03초입니다.
[DATE_TRUNC](/kr/dbms-v2/sql/functions/datetime/#date_trunc)로 2초씩 묶으면 00초와 01초가 같은 구간에 포함됩니다.
같은 네 행을 2분 단위로 묶으면 하나의 구간이 됩니다.

## 정리

실제로 실행한 준비 파일에 맞는 정리 SQL만 선택합니다. 삭제할 테이블 이름을 확인하고
본인이 만든 것만 삭제하세요. `V2F_SENSOR_LOG`를 사용한 뷰가 있다면 뷰를 먼저 정리합니다.

- [기본 다섯 건과 V2_FN](/assets/dbms-v2/functions/cleanup.sql)
- [설비·이벤트 표본 10개 테이블](/assets/dbms-v2/functions/sensors-cleanup.sql)
- [집계 검산 표본 10개 테이블](/assets/dbms-v2/functions/stats-cleanup.sql)
- [시각 변환 표본 5개 테이블](/assets/dbms-v2/functions/clocks-cleanup.sql)
