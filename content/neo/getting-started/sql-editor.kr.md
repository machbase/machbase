---
title: SQL 에디터
type: docs
weight: 16
toc: true
---

Neo 웹 UI에서 SQL을 실행하고 결과를 차트로 보거나 CSV 파일로 저장할 수 있습니다.
문법과 함수는 [DBMS(통합) SQL 레퍼런스](/kr/dbms/sql/)에서 확인하세요.

## 에디터 열기와 실행 {#run}

[웹 UI](/kr/neo/getting-started/webui/)에 로그인한 뒤 새 탭에서 **SQL** 카드를 선택합니다.

{{< figure src="/images/web-sql-pick.png" alt="새 탭의 SQL 카드" width="600" >}}

1. 에디터 위의 연결 목록에서 실행 대상 데이터베이스를 확인합니다. 아래 화면에서는 `MACHBASEDB`를 선택했습니다.
2. 왼쪽 편집기에 세미콜론으로 끝나는 SQL을 입력합니다.
3. 왼쪽 위의 <img src="/images/neo/sql-editor/sql_run_icon.png" alt="실행" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> 버튼을 클릭하거나 `Ctrl+Enter`를 누릅니다. macOS에서는 `Cmd+Enter`를 사용합니다.
4. 오른쪽 **RESULT** 탭에서 결과를 확인합니다. 실행 로그와 오류는 아래쪽 콘솔에 표시됩니다.

{{< figure src="/images/web-select.png" alt="SQL 에디터와 조회 결과" >}}

## Named Args로 입력값 바꾸기 {#named-args}

에디터는 `-- env:` 주석에 지정한 값을 같은 이름의 인자에 적용합니다. 아래 예제는 `EXAMPLE` 테이블에서 `my-car` 태그를 선택합니다. [CSV 가져오기 예제](/kr/neo/import-export/#예제)의 데이터를 사용한다면 `my-car`를 `name-0`으로 바꾸세요.

각 예제는 `-- env:`부터 `-- env: reset`까지 **코드 블록 전체를 선택**한 뒤
`Ctrl+Enter`(macOS는 `Cmd+Enter`)로 실행하세요. 마지막 `reset` 줄에 커서만 두고 실행하면
조회 결과가 표시되지 않을 수 있습니다. 여러 쿼리를 함께 실행하면 **RESULT**에 마지막 결과가 표시됩니다.

```sql
-- env: named.name='my-car'
SELECT * FROM example WHERE name = :name;
-- env: reset
```

설정한 값은 다음 문장에도 적용됩니다. 다른 인자를 추가해도 이전 값이 남으므로 사용을 마치면 `-- env: reset`으로 초기화하세요.

### Named Args에 타입 지정하기 {#named-arg-types}

`-- env:`에 타입을 지정하지 않으면 에디터는 `007`처럼 숫자로 보이는 값도 문자열로 전달합니다.
함수에 정수를 넘기거나 `DATETIME` 컬럼과 시각을 비교하려면 `타입(값)`으로 지정하세요.

```sql
-- env: named.epoch=long(1793577127279628041)
SELECT FROM_TIMESTAMP(:epoch);

-- env: tz=Asia/Seoul named.since=datetime('2026-11-02 10:32:07.197719833')
SELECT name, time, value FROM example
WHERE time >= :since ORDER BY time LIMIT 5;
-- env: reset
```

- `long(...)`은 유닉스 에포크부터 경과한 나노초를 64비트 정수로 전달합니다.
  첫 번째 쿼리는 `FROM_TIMESTAMP`로 이 값을 시각으로 변환합니다.
- `datetime(...)`은 시각을 직접 전달합니다. 두 번째 쿼리는 서울 시각 기준으로
  지정한 시각부터 측정한 데이터 중 처음 5건을 조회합니다.
- 공백이 포함된 날짜와 시각은 괄호 안에서 따옴표로 감싸세요. 오프셋을 생략하면 인자를
  선언할 때의 `tz`를 사용하며, `tz`가 없으면 UTC를 사용합니다.
  `datetime(2026-11-02T10:32:07+09:00)`처럼 오프셋을 명시하면 해당 오프셋이 우선합니다.

| 타입 | 별칭 | 전달할 값 |
|---|---|---|
| `short` | `int16` | 16비트 정수 |
| `ushort` | `uint16` | 부호 없는 16비트 정수 |
| `int` | `integer`, `int32` | 32비트 정수 |
| `uinteger` | `uint32` | `0` ~ `4294967294` |
| `long` | `int64` | 64비트 정수 |
| `ulong` | `uint64` | `0` ~ `18446744073709551614` |
| `float` | `float32` | 단정밀도 실수 |
| `double` | `float64` | 배정밀도 실수 |
| `datetime` | — | 날짜와 시각 |
| `string` | — | 따옴표로 감싼 문자열 |

`uinteger`의 `4294967295`와 `ulong`의 `18446744073709551615`는 Machbase가
`NULL`을 표현하기 위해 예약한 값입니다. 이 값이나 `short(32768)`처럼 허용 범위를
벗어나는 값을 숫자 인자로 전달하면 오류가 발생합니다.

`long(123)`을 문자열로 전달하려면 `named.label="long(123)"`처럼 값 전체를 따옴표로
감싸거나 `named.label=string('long(123)')`을 사용하세요.
[TQL의 `named()`](/kr/neo/tql/src/#named)에서도 같은 타입을 지정할 수 있습니다.

## 같은 인자로 한 행 수정하고 삭제하기 {#modify-data}

[실습용 EXAMPLE 테이블](/kr/neo/api-http/create-drop/#create-table)을 준비하세요.
[TAG 테이블의 시계열 데이터 수정](/kr/dbms/tables/tag/tag-data-update-correction/)은
Machbase **Standard Edition**에서 지원합니다. 모든 문장에서 같은 `:name`과 `:time`을 사용하며
`int64(...)`로 나노초 단위 시각을 정확히 지정합니다.

**1. 실습에 사용할 태그와 시각 확인**

아래 쿼리의 결과가 `0`인지 확인하세요. 이미 데이터가 있으면 아래 예제 모두에서
`my-car`를 새 태그 이름으로 바꾸고 다시 확인하세요.

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
SELECT COUNT(*) AS matches FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

**2. 한 행을 입력하고 값 수정**

같은 태그와 시각의 `value`를 `1.50`에서 `1.61`로 변경합니다.
입력 직후 수정할 수 있도록 [`TABLE_FLUSH`](/kr/dbms/sql/syntax/execute-procedure-syntax/#table_flush)로
실습 테이블의 입력 버퍼를 먼저 비웁니다. 운영 중에는 행을 입력할 때마다 이 명령을 실행할 필요가 없습니다.

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
INSERT INTO example (name, time, value)
VALUES (:name, :time, 1.50);
EXEC TABLE_FLUSH(example);

UPDATE example SET value = 1.61
WHERE name = :name AND time = :time;

SELECT name, time, value FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

**3. 결과를 확인한 뒤 실습 데이터 삭제**

앞의 `SELECT` 결과에 방금 입력한 한 행만 있고 `value`가 `1.61`인지 확인하세요.
`DELETE`의 `WHERE` 조건이 같은 태그와 시각을 가리키는지 확인한 뒤 실행하세요.

```sql
-- env: named.name='my-car' named.time=int64(1793577127279628041)
DELETE FROM example
WHERE name = :name AND time = :time;

SELECT name, time, value FROM example
WHERE name = :name AND time = :time;
-- env: reset
```

삭제 후 마지막 `SELECT`의 결과는 0행입니다. `-- env: reset`은 에디터에 설정한 인자를 초기화합니다.

## 결과를 차트로 보기 {#chart}

시간과 측정값이 포함된 결과에서 **CHART** 탭을 선택하면 첫 번째 열이 X축, 두 번째 열이 Y축으로 표시됩니다. 열 순서가 다르면 **X Axis**에서 시간 열을, **Y Axis**에서 측정값 열을 선택한 뒤 ▶ 버튼을 누르세요.

{{< figure src="/images/web-select-chart.jpg" alt="결과 패널의 선 그래프와 축 선택" width="560" >}}

## CSV 다운로드 {#csv}

결과 패널 오른쪽 위의 <img src="/images/neo/sql-editor/sql_download_icon.png" alt="CSV 다운로드" style="display:inline-block;height:1.6em;width:auto;vertical-align:middle"> 버튼으로 저장합니다. 화면에는 한 번에 50행씩 표시되지만 CSV에는 머리행과 쿼리가 반환한 모든 행이 들어갑니다. 시간 표시는 에디터에서 선택한 형식과 시간대를 따릅니다.

{{< figure src="/images/neo/sql-editor/web-select-download.png" alt="CSV 다운로드 버튼 위치" width="570" >}}

## 에디터 단축 명령 {#commands}

다음은 Neo SQL 에디터에서 사용하는 명령입니다. 다른 SQL 클라이언트에서는 해당 도구의 명령을 확인하세요.

### 테이블 목록 {#show-tables}

```text
show tables;
```

{{< figure src="/images/neo/sql-editor/web-show-tables.png" alt="테이블 목록" >}}

### 컬럼과 인덱스 {#desc}

```text
desc example;
```

{{< figure src="/images/neo/sql-editor/web-desc-table.png" alt="컬럼과 인덱스" >}}

### TAG 테이블의 태그 목록 {#show-tags}

```text
show tags example;
```

{{< figure src="/images/neo/sql-editor/web-show-tags.png" alt="TAG 테이블의 태그 목록" >}}

## DBMS(통합)에서 더 보기 {#dbms}

- [TAG 테이블](/kr/dbms/tables/tag/)
- [태그별 통계](/kr/dbms/tables/tag/query-analysis/#tag별-통계-뷰-vtable_stat)
- [ROLLUP 구간 집계](/kr/dbms/tables/rollup/)
- [자동 중복 제거](/kr/dbms/tables/tag/operations-lifecycle/#자동-중복-제거)
- [LSL·USL로 범위 밖 입력 차단](/kr/dbms/tables/tag/table-structure-schema/#lsl과-usl-설계)
- [데이터 보존 정책](/kr/dbms/operations/admin/policy-data-retention/)
- [백업·복원·마운트](/kr/dbms/operations/admin/backup-restore-mount/)
