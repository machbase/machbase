---
type: dbms-v2
title: "조회 지연, 빈 결과와 메모리 오류"
weight: 40
toc: true
description: "요청이 느린지, 정상 완료됐지만 값이 다른지, 오류로 끝났는지에 따라 확인할 자료를 나눕니다."
original: /kr/dbms/troubleshooting/performance/
---

{{< dbms_since >}}

| 증상 | 확인할 지점 |
|---|---|
| 특정 조회만 늦어짐 | [조회 시간과 실행 계획](#slow) |
| 수집 직후 행이 없거나 시각이 어긋남 | [연결 대상과 시간 범위](#search-results) |
| 같은 시각의 행에서 `ERR-02391` | [동률 해소 기준](/kr/dbms-v2/troubleshooting/tie-conflict/) |
| `MAX_QPX_MEM` 관련 오류나 프로세스 메모리 급증 | [메모리 사용처](#memory-out-of) |
| 다른 세션이 쓰는 동안 대기 또는 `ERR-02031` | [TRANSACTION 충돌](#write-conflict) |

<a id="slow"></a>

## 쿼리가 느릴 때

문제가 발생한 SQL, 바인드 값의 범위, 시작과 종료 시각, 기대 행 수와 실제 행 수를 기록합니다.

먼저 다른 관리 연결에서 현재 실행 문장을 확인합니다. 같은 시각 수집기나 앱의 로그에서
대기 시간이 늘어난 구간도 찾습니다.

```sql
SELECT ID, SESS_ID, STATE, QUERY
  FROM V$STMT
 ORDER BY ID;
```

느린 조회의 실제 `SELECT` 앞에 `EXPLAIN`을 붙입니다. 아래는 형식입니다.
[실행 가능한 LOG 예제](/kr/dbms-v2/operations/tuning/performance-query-tuning/#검증-가능한-예제)로 먼저 연습할 수 있습니다.
`EXPLAIN FULL`은 실제로 질의를 실행하므로 운영 중인 무거운 문장에 바로 쓰지 않습니다.

```text
EXPLAIN SELECT ...;
```

실행 계획에서 다음을 확인합니다.

- 시간과 태그 조건이 충분히 이른 단계에서 적용되는가
- 큰 테이블이 불필요하게 반복 스캔되는가
- 조인 키의 타입과 값 형태가 일치하는가
- 필요한 인덱스 또는 ROLLUP이 실제로 사용되는가
- 반환할 필요가 없는 열과 행을 읽고 있지 않은가

MINMAX 캐시를 검토할 때의 현재 속성명은
`DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE`입니다. 값을 바꾸기 전에 현재 값과 실행
계획을 기록하고 격리 환경에서 비교하십시오. 상세 절차는
[성능 튜닝](/kr/dbms-v2/operations/tuning/)을 따릅니다.

<a id="search-results"></a>

## 검색 결과가 예상과 다를 때

예를 들어 설비에서 어제 기록한 이벤트를 오늘 다시 받았다면 이벤트 발생 시각과
LOG의 `_ARRIVAL_TIME`이 다를 수 있습니다. 아래 예제는 서버 수신 시각의 전체 범위를 확인합니다.
`target_log`를 실제 대상 LOG 테이블 이름으로 바꿉니다. 예를 들어 현장 수집 테이블이
`ALARM_LOG`라면 `FROM ALARM_LOG`로 실행합니다. 대상이 없다면 먼저 앱의 설정에서
데이터베이스명과 소유자를 확인하세요. `_ARRIVAL_TIME`은 LOG 테이블의 서버 수신 시각입니다.

```sql
SELECT COUNT(*), MIN(_ARRIVAL_TIME), MAX(_ARRIVAL_TIME)
  FROM target_log;
```

| 결과 | 조치 |
|---|---|
| `ERR-02025` | 테이블을 찾을 수 없습니다. 연결한 DB·소유자·테이블명을 다시 확인합니다. |
| 건수 0 | 테이블은 있지만 조회할 행이 없습니다. 입력 성공 건수와 보존 정책을 점검합니다. |
| 건수가 양수 | 최소·최대 수신 시각과 적용 중인 시간 필터를 비교합니다. |

1. 대상 데이터베이스, 소유자와 테이블 이름을 확인합니다.
2. 필터 없이 소량 조회해 데이터 존재 여부와 실제 시간 값을 봅니다.
3. 연결 시간대와 입력 문자열의 시간대 해석을 확인합니다.
4. 태그 이름, 대소문자, 경계 연산자(`>`, `>=`, `<`, `<=`)를 확인합니다.
5. ROLLUP 결과라면 gap과 갱신 상태를 확인합니다.

UTC 00시와 서울 09시는 같은 순간입니다. [시간대 설정](/kr/dbms-v2/reference/configuration/configuration-timezone/)과
원본의 `Z` 또는 오프셋을 확인한 뒤 같은 조건으로 다시 읽습니다. `DEFAULT_TIMEZONE`이라는
서버 속성을 찾는 대신 연결과 세션에서 지정한 시간대를 확인합니다.

입력 직후라면 APPEND 성공 건수, 오류 통지, 트랜잭션 확정 여부도 봅니다. 한 가지 조회가
비었다는 이유만으로 원본을 재입력하지 않습니다. 집계를 사용한다면
[ROLLUP 상태와 처리 범위](/kr/dbms-v2/troubleshooting/rollup/)까지 확인합니다.
`SHOW ROLLUPGAP`은 machsql 명령입니다.

```sql
SHOW ROLLUPGAP;
SELECT * FROM V$ROLLUP;
```

<a id="memory-out-of"></a>

## 메모리 부족

| 확인할 증상 | 먼저 바꿔 볼 조건 |
|---|---|
| 긴 TEXT 키나 큰 정렬에서 한 문장만 실패 | [키 길이와 입력 범위](/kr/dbms-v2/operations/tuning/performance-query-tuning/#text-window-memory), 출력 열 수 |
| 재귀 탐색의 경로가 급증 | 탐색 깊이와 순환 제외 조건 |
| 동시 실행이 늘 때 서버 전체가 느려짐 | 연결 풀의 동시 요청 수, 임시 정렬과 캐시의 메모리 합계 |
| 결과를 받는 앱의 메모리만 급증 | 클라이언트가 한 번에 보관하는 결과 행 수 |

```sql
SELECT * FROM V$SYSMEM;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
```

운영체제 메모리, swap, OOM 기록과 같은 시각의 Machbase 로그를 함께 확인합니다. 대량 결과를
한 번에 가져오는 쿼리, 넓은 조인과 정렬, 과도한 동시 실행, 클라이언트의 큰 fetch와 Append 버퍼를
각각 분리해 재현합니다.

현재 설정값은 `V$PROPERTY`에서 조회합니다. 허용 범위와 변경 방법은
[설정 사전](/kr/dbms-v2/reference/configuration/configuration/)에서 확인하고, 변경은 하나씩
부하 시험한 뒤 적용합니다.

## 쓰기 잠금과 오래된 읽기 시점 {#write-conflict}

{{< dbms_since "v9.0.0" >}}

TRANSACTION의 같은 행이나 고유 키를 다른 연결에서 변경 중이라면 해당 작업이 끝날 때까지
대기할 수 있습니다. 반면 오래된 읽기 시점에서 발생한 충돌은 대기 시간만 늘려도 해소되지
않습니다. `ERR-02031`은 객체 DDL 충돌에서도 발생하므로 어떤 문장이 실패했는지 확인합니다.

- DDL이면 [대상과 의존 객체의 변경 결과](/kr/dbms-v2/operations/admin/checklist-schema-alter/#ddl-충돌-처리)를 확인하고 재시도합니다.
- DML이면 [두 연결로 재현하는 잠금과 스냅샷](/kr/dbms-v2/tables/transaction/locking-conflict-timeout/)에서
  해당 유형을 찾습니다. 새 읽기 시점이 필요한 경우 이전 작업 전체의 롤백 영향을 확인한 뒤 읽기부터 다시 시작합니다.

조치 후에는 대기한 문장이 종료됐는지, 입력과 조회가 재개됐는지, 동일한 업무 키에 중복된
요청이 남지 않았는지 확인합니다.
