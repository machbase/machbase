---
type: dbms
title: "LIST STAGE · 화일 목록과 다중 화일 처리"
weight: 40
toc: true
description: "LIST STAGE로 파일을 찾고 PREFIX, AFTER, LIMIT으로 다음 페이지를 조회합니다. 파일 6개와 JDBC로 실습합니다."
nextstep: files/stage/privileges
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`LIST STAGE`는 공유 위치에 있는 파일을 **파일당 한 행**으로 보여 줍니다. 센서 CSV가 3행이어도 목록에는 한 행입니다. 측정값을 보려면 목록의 상대 경로를
`READ()`에 넣습니다.

**처음 실행한다면** LIST_LAB으로 목록을 실습합니다. 기존 센서 CSV 두 개를 준비했다면 [PLC_DATA 실습](#pages)으로 바로 이동하세요.

{{< dbms-path "목록에서 파일 열기" "SHOW STAGES로 이름 확인" "LIST STAGE로 파일 찾기" "RELATIVE_PATH 선택" "READ로 내용 조회" >}}

[명령과 옵션](/kr/dbms/sql/syntax/stage-syntax/#list) · [목록 실습 자료](#list-lab) · [다음 페이지](#next-page) ·
[여러 파일을 함께 읽기](#combine)

## 하위 폴더가 있는 목록 실습 {#list-lab}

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

**ANALYST**로 같은 논리 DB에 접속해 실행합니다. [목록 실습 SQL 다운로드](/assets/dbms/stage/list-files.sql)

`machsql -f`에서 성공 메시지만 나오고 목록이 표시되지 않으면 [JDBC 예제](#jdbc-pages)로 확인하세요. SQL 파일에서는 각 `LIST STAGE` 문장을 한
줄로 작성합니다.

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

## PREFIX로 폴더와 파일 이름 구분하기 {#prefix}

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

## AFTER와 LIMIT으로 이어 읽기 {#next-page}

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

### JDBC에서 마지막 경로를 자동으로 넘기기 {#jdbc-pages}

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

## 목록에서 찾은 파일 열기 {#open-file}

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

## PLC_DATA에서 한 파일씩 조회 {#pages}

[첫 실습](/kr/dbms/files/stage/quick-start/)의 `PLC_DATA`에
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

## 같은 STAGE의 행 합치기 {#combine}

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

## 두 STAGE의 값 비교 {#join}

[첫 실습에서 만든 보고서](/kr/dbms/files/stage/quick-start/#export)의 평균과 새 측정값을 비교합니다. 두 STAGE 모두 READ 권한이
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
