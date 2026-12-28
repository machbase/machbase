---
type: dbms
title: "파일 목록 처리"
weight: 40
toc: true
description: "LIST STAGE로 하위 파일을 확인하고 SELECT와 READ로 폴더 탐색, 파일명 검색, 정렬과 용량 집계를 실습합니다."
nextstep: stage/privileges
aliases:
  - /dbms/files/stage/listing/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

## 1. 위치를 열고 파일을 선택하는 순서 {#overview}

어제 들어온 CSV를 찾으려면 먼저 폴더를 열고, 파일을 고른 뒤 측정값을 읽습니다. **폴더를 지정하면 목록을, 파일을 지정하면 데이터를** 가져옵니다. 목록의 한 행은 항목
하나입니다. 측정값이 3행인 CSV도 목록에서는 한 행입니다.

{{< dbms-path "파일 탐색 순서" "SHOW STAGES로 위치 확인" "목록에서 폴더 열기" "RELATIVE_PATH 선택" "READ로 값 확인" >}}

## 2. 목적에 맞는 조회 방법 {#choose}

| 필요한 작업 | [LIST STAGE](#list-command) | [SELECT FROM](#browse) | [SELECT FROM READ](#recursive) |
|---|---|---|---|
| 기본 범위 | 모든 깊이의 파일 | 바로 아래 한 단계 | 바로 아래 한 단계 |
| 디렉터리 행 | 없음 | 포함 | 패턴을 지정하지 않으면 포함 |
| 결과 열 | 4개 | 5개 중 선택 | 5개 중 선택 |
| 경로·파일명 필터 | `PREFIX` | `WHERE`, `LIKE` | `stage.pattern`, `WHERE`, `LIKE` |
| 하위 폴더 탐색 | 기본 포함 | 폴더별 조회 | `stage.recursive=true` |
| 정렬·집계·JOIN | 경로 오름차순 고정, 집계·JOIN 불가 | 가능 | 가능 |
| 페이지 이동 | `AFTER`와 `LIMIT` | `LIMIT`과 `OFFSET` | `LIMIT`과 `OFFSET` |
| 한 번에 반환할 수 있는 건수 | 기본 1,000, 최대 10,000 | LIST 전용 상한 없음 | LIST 전용 상한 없음 |

경로순으로 파일을 훑을 때는 `LIST STAGE`, 폴더를 한 단계씩 열 때는 `SELECT`, 여러 폴더에 흩어진 CSV만 모을 때는 `READ()`를 선택하세요.
[기존 센서 실습](#pages)을 이어 가거나 아래 LIST_LAB으로 세 방법을 비교할 수 있습니다.

## 3. 하위 폴더가 있는 목록 실습 {#list-lab}

[SELECT 실습 SQL](/assets/dbms/stage/select-stage.sql) ·
[JDBC 탐색 예제](/assets/dbms/stage/BrowseStage.java) · [브라우저에서 바로 실습](#explorer)

이 실습은 `PLC_DATA`와 별개입니다. 서버 관리자가 [list-lab.zip](/assets/dbms/stage/list-lab.zip)을 **DB 서버**의 빈 디렉터리
`/data/list-lab`에 풉니다. 아래처럼 `logs-old.csv`가 바로 보이는 폴더를 등록하세요. 서버 프로세스에 폴더 탐색과 파일 읽기 권한이 필요합니다.

```text
/data/list-lab/
├── empty/
├── logs-old.csv
├── logs/
│   ├── part-01.csv
│   ├── part-02.csv
│   └── shift-b/
│       ├── part-01.csv
│       └── part-02.csv
└── ready.flag
```

**SYS**로 새 이름을 등록하고 기존 계정 ANALYST에 읽기 권한을 줍니다. 서버 경로가 다르면 `LOCATION`만 바꾸세요.

```sql
CREATE STAGE LIST_LAB LOCATION '/data/list-lab';
GRANT READ ON STAGE LIST_LAB TO ANALYST;
```

## 4. LIST STAGE로 하위 파일까지 한 번에 찾기 {#list-command}

```text
LIST STAGE [owner.]name [PREFIX 'prefix'] [AFTER 'relative_path'] [LIMIT n];
```

명령에는 `@`와 따옴표 없이 STAGE 이름을 씁니다. 다음 세 문장은 차례로 사용 가능한 위치, 하나의 등록 정보, 그 아래의 파일을 보여 줍니다.
[명령별 구문도와 옵션](/kr/dbms/sql/syntax/stage-syntax/#list)

**ANALYST**로 같은 논리 DB에 접속해 실행합니다. [목록 실습 SQL 다운로드](/assets/dbms/stage/list-files.sql)

`machsql -f`에서 `LIST STAGE`가 성공 메시지만 표시하면 [JDBC로 같은 목록을 확인](#jdbc-pages)하세요. SQL 파일에서는 각 LIST 문장을 한
줄로 작성합니다. `machsql`에서 폴더와 파일을 함께 보려면 [5절의 SELECT](#browse)를 실행하세요.

```sql
SHOW STAGES;
DESC STAGE SYS.LIST_LAB;
LIST STAGE SYS.LIST_LAB;
```

`CAN_READ=1`을 확인합니다. 아래는 전체 6행 중 경로와 크기 열입니다. 변경 시각은 압축 해제 환경에 따라 달라지고 로컬 파일의 `VERSION`은 NULL입니다.

| RELATIVE_PATH | SIZE_BYTES |
|---|---:|
| `logs-old.csv` | 123 |
| `logs/part-01.csv` | 123 |
| `logs/part-02.csv` | 74 |
| `logs/shift-b/part-01.csv` | 123 |
| `logs/shift-b/part-02.csv` | 74 |
| `ready.flag` | 0 |

`empty/`는 빈 디렉터리여서 행이 없습니다. `ready.flag`는 크기가 0인 파일이므로 표시됩니다. `part-01.csv`라는 이름이 두 번 나타나므로 폴더 이름까지
포함한 경로로 구분하세요.

### PREFIX로 폴더와 파일 이름 구분하기 {#prefix}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/part-';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/';
```

| PREFIX | 결과 | 선택되는 경로 |
|---|---:|---|
| `'logs'` | 5 | `logs-old.csv`와 `logs/` 아래 파일 4개 |
| `'logs/'` | 4 | 하위 폴더 `shift-b/`까지 포함 |
| `'logs/part-'` | 2 | `logs/` 바로 아래에서 `part-`로 시작하는 두 파일 |
| `'logs/shift-b/'` | 2 | 교대조 B 폴더만 선택 |
| `'part-'` | 0 | 경로 첫 글자부터 비교하므로 중간의 파일 이름과 일치하지 않음 |
| `'LOGS/'` | 0 | 대소문자 불일치 |
| `'logs/*.csv'` | 0 | `*`도 문자 그대로 비교 |

확장자로 고르려면 `PREFIX 'logs/'`로 후보를 좁힌 다음 클라이언트에서 `RELATIVE_PATH`가 `.csv`로 끝나는지 검사합니다. 로컬 파일의 데이터를 곧바로
합치려면 [READ의 glob](#combine)을 사용할 수 있습니다.

SQL로 확장자별 목록만 받으려면 [stage.pattern](#patterns)을 사용하세요. `PREFIX`의 별표는 문자 그대로 비교하고 `stage.pattern`의 별표는 0바이트 이상과 일치합니다.

### AFTER와 LIMIT으로 이어 읽기 {#next-page}

`logs`로 시작하는 파일 5개를 두 개씩 확인합니다. 첫 페이지에는 `AFTER`를 쓰지 않습니다. 두 번째부터는 **직전 결과 마지막 행의 RELATIVE_PATH 전체**를
지정합니다.

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs' LIMIT 2;

LIST STAGE SYS.LIST_LAB PREFIX 'logs' AFTER 'logs/part-01.csv' LIMIT 2;

LIST STAGE SYS.LIST_LAB PREFIX 'logs' AFTER 'logs/shift-b/part-01.csv' LIMIT 2;
```

| 페이지 | 반환된 RELATIVE_PATH 순서 | 다음 AFTER |
|---:|---|---|
| 1 | `logs-old.csv` → `logs/part-01.csv` | `'logs/part-01.csv'` |
| 2 | `logs/part-02.csv` → `logs/shift-b/part-01.csv` | `'logs/shift-b/part-01.csv'` |
| 3 | `logs/shift-b/part-02.csv` | 1행만 반환되어 종료 |

- `PREFIX`는 그대로 유지합니다. `AFTER`의 경로 자체는 제외합니다. `@SYS.LIST_LAB/`는 붙이지 않습니다.
- 반환 건수가 `LIMIT`보다 작으면 끝입니다. 정확히 같으면 한 번 더 요청합니다. 4개를 2개씩 읽으면 2행, 2행, 0행입니다.
- 각 문장은 그 시점의 파일을 확인합니다. 페이지 사이에 추가된 파일의 경로가 이미 지난 위치보다 앞서면 이번 순회에서 놓칠 수 있습니다. 수집이 끝난 폴더를 사용하거나 처음부터 다시 대조하세요.

`AFTER`는 경로를 정렬할 때의 경계입니다. 해당 이름의 파일이 없어도 사용할 수 있습니다. 다음 결과는 `logs/part-02.csv` 한 건입니다.

```sql
LIST STAGE SYS.LIST_LAB AFTER 'logs/part-01a.csv' LIMIT 1;
```

#### JDBC에서 마지막 경로를 자동으로 넘기기 {#jdbc-pages}

[실행 가능한 ListStage.java](/assets/dbms/stage/ListStage.java)는 한 번에 2행씩 읽습니다. `ResultSet`에서 마지막 상대 경로를
저장하고 결과를 닫은 뒤 다음 문장을 실행합니다. 작은따옴표가 포함된 경로는 SQL 문자열 안에서 두 번 씁니다.

[JDBC 연결 준비](/kr/dbms/connect/jdbc/#first-query)에 따라 `MACH_HOST`, `MACH_PORT`, `MACH_USER`,
`MACHBASE_PASSWORD`를 설정하세요. 이 예제는 `MACHBASEDB`의 ANALYST로 실행합니다. 다른 논리 DB에서 등록했다면 코드의 접속 URL도 변경하세요.
다음은 Linux와 macOS용입니다.

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" ListStage.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" ListStage
```

```text
logs-old.csv  123
logs/part-01.csv  123
logs/part-02.csv  74
logs/shift-b/part-01.csv  123
logs/shift-b/part-02.csv  74
```

## 5. SELECT로 폴더 열기 {#browse}

다음 예제는 ANALYST로 실행합니다. 명령 파일을 사용한다면 [select-stage.sql](/assets/dbms/stage/select-stage.sql)을 내려받아
아래와 같이 실행하세요. 접속 주소와 포트는 실습 DB에 맞추고 비밀번호는 셸 환경 변수로 준비합니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u ANALYST -p "$MACHBASE_PASSWORD" -f select-stage.sql
```

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| `empty/` | DIRECTORY | NULL |
| `logs/` | DIRECTORY | NULL |
| `logs-old.csv` | FILE | 123 |
| `ready.flag` | FILE | 0 |

`LIST STAGE`에서는 파일 6개가 보였습니다. 위 결과는 루트 바로 아래의 폴더 2개와 파일 2개입니다. 빈 폴더 `empty/`의 크기는 NULL이고, 비어 있는 파일
`ready.flag`는 0바이트입니다. `empty/`를 열면 0행입니다.

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB/logs/'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| `logs/shift-b/` | DIRECTORY | NULL |
| `logs/part-01.csv` | FILE | 123 |
| `logs/part-02.csv` | FILE | 74 |

**루트의 마지막 `/`는 생략할 수 있습니다. 하위 디렉터리는 `/`로 끝내세요.** `RELATIVE_PATH`는 언제나 STAGE 루트 기준입니다. 첫 행을 열 때
`@SYS.LIST_LAB/`에 `logs/shift-b/`를 그대로 붙입니다. `logs/`를 두 번 쓰지 마세요.

```sql
SELECT * FROM '@SYS.LIST_LAB/logs/shift-b/' ORDER BY RELATIVE_PATH;
SELECT * FROM READ('@SYS.LIST_LAB/logs/shift-b/') ORDER BY RELATIVE_PATH;
```

두 문장 모두 파일 2개를 반환합니다. 인용한 이름과 같은 테이블이나 뷰가 있으면 `FROM '…'`은 그 객체를 우선합니다. 이때는 `READ()`로 STAGE를 명시하세요.
소유자를 생략한 `'@LIST_LAB'`은 현재 사용자 소유입니다.

### 직접 탐색해 보기 {#explorer}

`logs/`를 열어 재귀 탐색을 켜고 `*.csv`를 선택하세요. 파일 4개가 남습니다. 파일을 선택해 내용을 미리 보고 SQL을 복사하세요. 이 실습은 ZIP의 예시 데이터로
브라우저에서 동작하며 DB에 접속하지 않습니다.

{{< dbms-lab "stage" "LIST_LAB 파일 탐색기" >}}

## 6. DESC로 반환 컬럼 구별하기 {#describe}

```sql
DESC STAGE SYS.LIST_LAB;
DESC '@SYS.LIST_LAB';
DESC '@SYS.LIST_LAB/logs/';
DESC '@SYS.LIST_LAB/logs/part-01.csv';
```

첫 문장은 등록 정보와 권한, 가운데 두 문장은 아래 목록 구조, 마지막 문장은 CSV의 `NAME`, `TIME`, `VALUE`를 설명합니다. 목록의 `DESC`는 저장소를
열거하지 않습니다. 실제 접근 가능 여부는 `SELECT`로 확인하세요.

| 컬럼 | 타입 | 의미 |
|---|---|---|
| `RELATIVE_PATH` | VARCHAR(4096) | 루트 기준 경로. 디렉터리는 `/`로 끝남 |
| `ENTRY_TYPE` | VARCHAR(9) | `FILE` 또는 `DIRECTORY` |
| `SIZE_BYTES` | LONG | 파일 크기(바이트). DESC에서는 INT64 |
| `LAST_MODIFIED` | DATETIME | 최종 수정 시각 |
| `VERSION` | VARCHAR(4096) | 저장소 버전 정보. S3의 VersionId 또는 ETag |

디렉터리는 크기·수정 시각·버전이 모두 NULL입니다. 확인할 수 없는 파일 속성도 NULL입니다.

## 7. 재귀 탐색과 파일명 패턴 {#recursive}

두 옵션은 STAGE 루트나 디렉터리 한 곳에만 사용합니다. 기본값은 `stage.recursive=false`이며 패턴 필터는 없습니다.
[목록 옵션의 허용값과 오류](/kr/dbms/sql/syntax/stage-syntax/#directory-options)를 확인하세요.

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/logs/', 'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;
```

`stage.recursive`는 탐색 깊이를, `stage.pattern`은 마지막 파일명 전체에 적용할 조건을 정합니다. 패턴을 주면 디렉터리 행은 제외됩니다. `logs/`를
기준으로 결과를 비교하세요.

| `stage.recursive` | `stage.pattern` | 파일 | 디렉터리 | 합계 |
|---|---|---:|---:|---:|
| `false` | 생략 | 2 | 1 | 3 |
| `false` | `*` | 2 | 0 | 2 |
| `false` | `*.csv` | 2 | 0 | 2 |
| `true` | 생략 | 4 | 1 | 5 |
| `true` | `*` | 4 | 0 | 4 |
| `true` | `*.csv` | 4 | 0 | 4 |

루트에서 재귀 탐색하면 디렉터리 3개와 파일 6개로 총 9행입니다. `stage.pattern=*`는 파일 6개, `stage.pattern=*.csv`는 `ready.flag`를
제외한 5개를 반환합니다.

### 패턴을 고르는 법 {#patterns}

| 옵션 예 | 파일명 조건 |
|---|---|
| `stage.pattern=part-01.csv` | 이름 전체가 일치. 재귀 탐색 시 같은 이름의 두 경로 모두 반환 |
| `stage.pattern=part-*` | `part-` 뒤에 0바이트 이상 |
| `stage.pattern=part-??.csv` | 두 자리가 각각 1바이트 |
| `stage.pattern=part-[0-9][0-9].csv` | 두 자리 모두 숫자 |
| `stage.pattern=*.[cC][sS][vV]` | 확장자의 대소문자 조합 허용 |
| `stage.pattern=[!0-9]*` | 첫 바이트가 숫자가 아닌 이름. `[^0-9]*`도 가능 |

대소문자를 구분합니다. `?`와 문자 집합은 **1바이트** 단위입니다. UTF-8 한글 한 글자는 `?` 하나와 일치하지 않습니다. 폴더는 첫 인자에 지정하고 패턴에는 `/`를 넣지 마세요.

## 8. 조건 검색·정렬·집계 {#queries}

### 폴더만 표시하기 {#folders}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB'
WHERE ENTRY_TYPE = 'DIRECTORY' ORDER BY RELATIVE_PATH;
```

`empty/`, `logs/`

### 특정 경로에서 CSV와 TXT 찾기 {#like}

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE'
  AND (RELATIVE_PATH LIKE 'logs/shift-b/%.csv'
       OR RELATIVE_PATH LIKE 'logs/shift-b/%.txt')
ORDER BY RELATIVE_PATH;
```

두 CSV가 일치합니다. `LIKE`의 `%`와 `_`는 루트 기준 경로에 적용합니다. `stage.pattern`은 파일명만 비교하므로 서로 다른 폴더의 같은 이름을 찾을 때 유용합니다.

### 빈 파일, 큰 파일, 최근 변경 파일 찾기 {#sort-files}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB/'
WHERE ENTRY_TYPE = 'FILE' AND SIZE_BYTES = 0;

SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*')
WHERE SIZE_BYTES >= 1048576
ORDER BY SIZE_BYTES DESC, RELATIVE_PATH LIMIT 20;

SELECT RELATIVE_PATH, LAST_MODIFIED
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY LAST_MODIFIED DESC, RELATIVE_PATH LIMIT 3;
```

첫 결과는 `ready.flag`입니다. 실습에는 1 MiB 이상인 파일이 없어 두 번째 결과는 0행입니다. 조건을 `SIZE_BYTES >= 100`으로 바꾸면 123바이트 파일
3개가 나옵니다. 마지막 쿼리는 최근 CSV 3개를 반환하며 수정 시각이 같으면 상대 경로로 순서를 정합니다.

### 파일 수와 용량을 확인하기 {#totals}

```sql
SELECT COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv');

SELECT CASE WHEN RELATIVE_PATH LIKE '%.csv' THEN 'csv'
            WHEN RELATIVE_PATH LIKE '%.flag' THEN 'flag'
            ELSE 'other' END AS EXT,
       COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*')
GROUP BY EXT ORDER BY EXT;
```

첫 쿼리는 CSV 5개, 517바이트입니다. 두 번째 쿼리는 실습의 두 확장자를 구분합니다. 디렉터리를 포함하는 목록에서 파일 수만 세려면
`WHERE ENTRY_TYPE='FILE'`을 추가하세요.

| EXT | FILE_COUNT | TOTAL_BYTES |
|---|---:|---:|
| csv | 5 | 517 |
| flag | 1 | 0 |

### 두 목록에서 공통 경로 찾기 {#compare}

```sql
SELECT A.RELATIVE_PATH
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv') A
JOIN READ('@SYS.LIST_LAB/logs/') B
  ON A.RELATIVE_PATH = B.RELATIVE_PATH
ORDER BY A.RELATIVE_PATH;
```

루트 전체의 CSV 중 `logs/` 바로 아래에도 있는 두 경로가 남습니다. 다른 STAGE끼리 비교할 때도 경로가 같다는 사실만으로 파일 내용까지 같다고 판단할 수는 없습니다.

### SELECT 결과를 두 행씩 표시하기 {#offset}

```sql
SELECT * FROM '@SYS.LIST_LAB/' ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT 2 OFFSET 0;
SELECT * FROM '@SYS.LIST_LAB/' ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT 2 OFFSET 2;
```

첫 페이지는 `empty/`, `logs/`이고 다음은 `logs-old.csv`, `ready.flag`입니다. 50행씩 표시할 때는 `LIMIT 51 OFFSET 0`으로 한
행을 더 요청해 다음 페이지 유무를 파악합니다. 처음 50행만 표시하고 다음 요청은 `OFFSET 50`으로 시작합니다. 목록이 바뀌면 페이지 사이에 중복이나 누락이 생길 수
있습니다.

### JDBC로 폴더 이동과 미리보기 {#browse-jdbc}

[BrowseStage.java](/assets/dbms/stage/BrowseStage.java)는 폴더를 열 때마다 SELECT를 실행합니다.
[앞의 JDBC 연결 설정](#jdbc-pages)을 사용하고 LIST_LAB을 해제하기 전에 실행합니다.

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" BrowseStage.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" BrowseStage
```

- 첫 페이지의 `2`를 입력해 `logs/`를 엽니다. `n`으로 다음 페이지에 가서 `1`을 선택하면 `logs/part-02.csv`의 M1 25.0과 M2 27.0을 확인할 수 있습니다.
- `p`는 이전 페이지, `u`는 상위 폴더, `q`는 종료입니다. 폴더를 바꿀 때마다 `OFFSET`은 0으로 돌아갑니다.

## 9. 목록과 파일 내용 구별하기 {#contents}

```sql
SELECT * FROM READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;

SELECT * FROM READ('@SYS.LIST_LAB/logs/*.csv', 'header=true')
ORDER BY NAME, TIME LIMIT 10;
```

첫 문장은 `logs/` 바로 아래의 **파일 목록 2행**입니다. 두 번째 문장은 로컬 glob에 맞는 두 CSV 안의 **측정값 5행**입니다. 같은 `*.csv`라도 패턴이
들어가는 자리가 다릅니다.

| 목적 | 지정 방법 |
|---|---|
| 파일 내부의 조회 대상 확인 | [`mode=list`](/kr/dbms/files/read/inspect/) |
| 디렉터리의 파일 목록 | `READ('@SYS.LIST_LAB/logs/')` |
| [LeRobot 데이터셋](/kr/dbms/files/read/formats/lerobot/) 읽기 | `READ('@SYS.MYSTAGE/robot/', 'format=lerobot')` |
| [S3 Parquet 행](/kr/dbms/stage/storage/#s3) 읽기 | `READ('@SYS.LAKE/2026/12/', 'format=parquet', 'source.mode=prefix')` |

마지막 두 예시는 해당 데이터셋을 별도로 준비한 경우입니다. 이전에 `/`로 끝나는 STAGE 경로로 LeRobot을 자동 감지했다면 `format=lerobot`을 추가하세요.

### 목록에서 찾은 파일 열기 {#open-file}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/part-02.csv';
SELECT NAME, VALUE
FROM READ('@SYS.LIST_LAB/logs/shift-b/part-02.csv', 'header=true')
ORDER BY NAME;
```

첫 문장은 파일 1개, 두 번째 문장은 M1 25.0과 M2 27.0 두 행을 반환합니다. `PREFIX`에 파일명 전체를 넣어도 접두어 비교이므로 `.bak` 등이 뒤에 붙은
경로까지 반환될 수 있습니다. 정확히 한 파일을 고를 때는 경로 전체가 같은지 확인하세요.

실습을 마치면 **SYS**가 `DROP STAGE SYS.LIST_LAB;`으로 이번 등록만 해제합니다. 압축을 푼 파일은 남습니다. 아래 예제부터는 첫 실습에서 만든
`PLC_DATA`와 `REPORTS`를 사용합니다.

## 10. 여러 파일의 데이터 처리 {#pages}

[첫 실습](/kr/dbms/stage/quick-start/)의 `PLC_DATA`에
[part-02.csv](/assets/dbms/stage/part-02.csv)를 추가합니다. 첫 파일은 3행, 두 번째 파일은 2행입니다. 두 파일이 있는 같은 폴더를 계속
사용하며 ANALYST로 실행합니다.

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 1;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 1;
```

| 페이지 | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

크기는 다운로드한 원본의 LF 줄바꿈 기준입니다. `LIST`는 본문을 읽지 않고 상대 경로 순으로 목록을 반환합니다. `LAST_MODIFIED`는 변경 시각이고
`VERSION`은 저장소가 제공할 때만 표시됩니다.

- `PREFIX`는 경로의 시작 문자열입니다. `*`를 붙이지 않습니다.
- `AFTER`에는 직전 페이지의 마지막 상대 경로를 넣습니다. 그 항목은 다음 결과에서 제외됩니다.
- `LIMIT`은 기본 1,000건, 최소 1건, 최대 10,000건입니다.

### 같은 STAGE의 행 합치기 {#combine}

```sql
SELECT NAME, COUNT(*) AS N, SUM(VALUE) AS TOTAL
FROM READ('@SYS.PLC_DATA/part-01.csv',
          '@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME ORDER BY NAME;
```

| NAME | N | TOTAL |
|---|---:|---:|
| M1 | 3 | 69.0 |
| M2 | 2 | 52.0 |

같은 두 파일을 `sources=` 목록으로 지정할 수도 있습니다. 로컬 디렉터리에서는 glob 패턴이 일치하는 모든 파일을 선택합니다. 아래 두 쿼리는 예제 파일만 있으면 각각 5를 반환합니다.

```sql
SELECT COUNT(*) FROM READ(
    'sources=@SYS.PLC_DATA/part-01.csv,@SYS.PLC_DATA/part-02.csv',
    'header=true');

SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-*.csv', 'header=true');
```

경로에 `=`가 들어가면 옵션과 구분하기 위해 `source=`를 사용합니다. 다음 예제는 `day=2026-12-20` 하위 폴더에도 첫 파일을 준비한 경우입니다.

```sql
SELECT * FROM READ('source=@SYS.PLC_DATA/day=2026-12-20/part-01.csv',
                   'header=true') LIMIT 5;
```

한 입력 목록에 같은 파일을 두 번 넣거나, 서로 다른 STAGE 또는 STAGE와 직접 경로를 섞으면 오류가 발생합니다.
[형식·열 구성과 압축 조건](/kr/dbms/files/read/multiple-files/)도 함께 확인하세요.

### 두 STAGE의 값 비교 {#join}

[첫 실습에서 만든 보고서](/kr/dbms/stage/quick-start/#export)의 평균과 새 측정값을 비교합니다. 두 STAGE 모두 READ 권한이
필요합니다. 파일마다 `READ()`를 하나씩 열고 센서 이름으로 연결합니다.

```sql
SELECT P.NAME, P.VALUE, R.AVG_VALUE, P.VALUE - R.AVG_VALUE AS DELTA
FROM READ('@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE') P
JOIN READ('@SYS.REPORTS/avg.parquet') R ON P.NAME = R.NAME
ORDER BY P.NAME;
```

| NAME | VALUE | AVG_VALUE | DELTA |
|---|---:|---:|---:|
| M1 | 25.0 | 22.0 | 3.0 |
| M2 | 27.0 | 25.0 | 2.0 |

## 11. 권한과 목록 누락 진단 {#listing-errors}

| 현상 | 확인할 사항 |
|---|---|
| 위치를 열 수 없음 | `SHOW STAGES`의 소유자와 `CAN_READ`, 직접 지정한 경로와 서버 실행 계정의 접근 권한을 확인합니다. |
| 일부 로컬 항목만 누락 | SELECT는 탐색 중 접근이 거부된 개별 파일과 하위 폴더를 건너뜁니다. 집계도 제외합니다. 직접 지정하면 실패합니다. LIST STAGE는 전체가 실패할 수 있습니다. |
| 경로 오류 | 심볼릭 링크를 따라가지 않습니다. `../` 등 등록 범위를 벗어난 경로를 제거하세요. |
| S3 목록과 다운로드 결과가 다름 | 목록 권한과 개별 객체 읽기 권한은 따로 확인합니다. |
| HTTP(S)·FTP(S)·TFTP | 목록 조회를 지원하지 않습니다. 알려진 파일 경로를 직접 지정하세요. |
| 목록 옵션 오류 | [옵션 작성 규칙](/kr/dbms/sql/syntax/stage-syntax/#directory-options)에서 값, 중복, 데이터 옵션 혼용을 확인하세요. |

SELECT는 한 문장을 실행하는 동안 목록을 메모리에 보관합니다. `LIMIT`은 반환 행 수를 줄여도 탐색량과 S3 요청 수를 같은 비율로 줄이지 않습니다. 필요한 경로를 알면
루트 전체를 재귀 조회하기보다 해당 폴더부터 시작하세요.
