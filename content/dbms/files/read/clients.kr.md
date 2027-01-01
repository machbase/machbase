---
type: dbms
title: READ 결과 수신과 적재 진단
weight: 90
toc: true
description: Python으로 파일을 나눠 읽고 MCAP 이미지를 추출합니다. JDBC·Python·Go에서는 검증과 오류 진단에 같은 연결을 사용합니다.
nextstep: files/read/operations
aliases:
  - /dbms/dfq/clients/
  - /dbms-9.0/dfq/clients/
---

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/) · [CSV 업로드부터 Parquet 다운로드까지](/kr/dbms/cookbook/stage-transfer/)

{{< dbms_since "v9.0.0" >}}

`READ`의 SELECT 결과, 파일로 내보내는 COPY의 저장 건수, `VALIDATE`의 검증 요약은 받는 방법이 다릅니다.

| 작업 | 애플리케이션이 받는 값 | 확인 방법 |
|---|---|---|
| 파일의 측정값 조회 | SQL 결과 행 | 아래 Python 스트리밍 예제 |
| MCAP 카메라 토픽에서 이미지 추출 | 이미지마다 바이너리 값 하나 | [파일 시그니처, 길이, 해시](#save-images) |
| 쿼리 결과를 파일로 반출 | 저장 건수 | [`COPY TO FILE` 실행](/kr/dbms/files/export/clients/) |
| 적재 전 검사 | 검증 결과 한 행 | [같은 연결의 진단 뷰](#validate-client) |
| 배열을 직접 받을 때 오류 | 서버·SDK·실제 길이에 따른 진단 | [가변 길이 ARRAY](#variable-array) |

## Python에서 한 번에 일부 행만 받기 {#stream}

[접속 예제](/kr/dbms/files/read/getting-started/)의 `DFQ_HOST`, `DFQ_PORT`, `DFQ_USER`, `DFQ_PASSWORD`를 설정하고
[Python SDK](/kr/dbms/connect/python/)를 설치합니다. `fetchmany(1000)`은 한 번에 최대 1,000행을 읽습니다.
`sensor.csv`에는 5행만 있으므로 첫 묶음은 5행이고 다음 호출은 빈 결과입니다.

```python
import os
from machbaseAPI import connect
conn = connect(host=os.environ['DFQ_HOST'],port=int(os.environ['DFQ_PORT']),
               user=os.environ['DFQ_USER'],password=os.environ['DFQ_PASSWORD'])
cur = conn.cursor(stream=True, prepared=True)
try:
    cur.execute("SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id")
    while True:
        rows = cur.fetchmany(1000)
        if not rows:
            break
        print(rows)
finally:
    cur.close()
    conn.close()
```

기본 커서는 전체 결과를 받습니다. `stream=True`로 읽는 동안에는 `rowcount`가 -1이고
끝까지 읽으면 소비한 행 수로 바뀝니다. 스트리밍 중에도 `fetchall()`은 남은 결과를 한꺼번에 받습니다.
메모리 사용량을 제한하려면 묶음 단위로 처리하고 `connection.result()`로 전체 버퍼를 요청하지 마세요.
결과를 중간에 닫으면 활성 문장을 해제합니다.

## 메타데이터와 긴 값

파일에서 `v`가 LONG이어도 `AVG(v)`의 결과는 다른 타입일 수 있습니다.
`mode=inspect`와 `view=columns`는 파일을 읽은 직후의 열을 설명합니다.
바깥 SELECT까지 적용된 최종 결과 열은 `SQLPrepare`와 `SQLDescribeCol` 또는
JDBC `ResultSetMetaData`로 확인하세요.

SQLCLI/ODBC에서 긴 TEXT와 BINARY를 수신할 때는 같은 열에 `SQLGetData`를 반복 호출합니다.
SQL_SUCCESS_WITH_INFO와 01004는 작은 버퍼에 따른 잘림을 뜻합니다. Indicator는 현재
호출 전의 잔여 길이이며 마지막 청크 뒤에는 SQL_NO_DATA입니다. 문자열 terminator 공간도
확보합니다. 행을 바꾸면 이전 행의 offset을 사용하지 않습니다.

빈 값의 indicator=0과 SQL_NULL_DATA를 구분합니다. BINARY의 CHAR 표시인 hex와
SQL_C_BINARY의 실제 바이트도 구분합니다. 큰 파일의 raw 청크는 부모별 offset으로 합칩니다.
기존 바인딩의 숫자, unsigned, LOB 지원 범위와 reader의 타입을 함께 확인합니다.

## 바이너리 표시와 SQL 변환

`SQL_C_BINARY` 또는 JDBC `getBytes`로 받은 원본 바이트와 CHAR 조회나 콘솔에서 보이는 16진수 문자열을 구분합니다.
DBMS 9.0에서 `CAST(binary_value AS TEXT)`는 UTF-8 디코딩이며 HEX 표현이 아닙니다.
비 UTF-8 데이터는 [BLOB_TO_TEXT](/kr/dbms/sql/functions/functions-full/#blob_to_text)에
charset을 지정합니다. 실제 빈 결과의 indicator=0은 SQL NULL과 구분하며, 빈 값 전송에는
protocol 4.0.5를 지원하는 서버와 드라이버가 필요합니다.

## MCAP에서 JPEG와 PNG 추출하기 {#save-images}

[실습 자료](/kr/dbms/files/read/#binary-lab)를 준비하고 [이미지가 있는 토픽이나 첨부 파일](/kr/dbms/files/read/formats/mcap/#mcap-images)을 확인합니다. DB 서버가
MCAP을 읽고 Python을 실행한 컴퓨터가 결과를 저장합니다. 다음 예제는 현재 디렉터리에 `camera.jpg`를 만듭니다.

[Python SDK](/kr/dbms/connect/python/)를 설치하고 연결 주소, 포트와 계정을 맞추세요. machsql의 16진수
표시 대신 SDK가 반환한 바이트를 파일에 직접 씁니다.

{{< dbms-path "카메라 이미지 추출" "서버의 robot.mcap" "data 필드 선택" "SDK 바이트 수신" "분석 PC의 camera.jpg" >}}

```python
from getpass import getpass
from pathlib import Path
from machbaseAPI.connector import connect

conn = connect(host="127.0.0.1", port=5656, user="SYS", password=getpass())
try:
    cur = conn.cursor(dictionary=False, stream=True)
    cur.execute("""SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1""")
    row = cur.fetchone()
    if not row or not row[0]:
        raise ValueError("No image data")
    data = row[0]
    if data.startswith(bytes.fromhex("FFD8FF")):
        suffix = ".jpg"
    elif data.startswith(bytes.fromhex("89504E470D0A1A0A")):
        suffix = ".png"
    else:
        raise ValueError("Expected JPEG or PNG")
    path = Path("camera" + suffix)
    with path.open("xb") as output:
        output.write(data)
    print(path.resolve(), len(data))
finally:
    conn.close()
```

실습에서 첫 이미지의 크기는 10,016바이트입니다. `camera.jpg`가 있으면 `"xb"` 모드가 덮어쓰기를 막으므로 다른 디렉터리에서 실행하세요. 확장자는 파일 시그니처로 선택합니다. 시그니처만으로 파일이 완전한지 확인할 수 없으므로 원본 크기와 해시도 비교하세요.

### 첨부 파일과 여러 프레임 저장하기

압축을 푼 디렉터리에서 실행합니다. 세 프로그램의 접속 기본값은 `--host 127.0.0.1 --port 5656 --user SYS`입니다.
서버 위치는 `--root /srv/dfq/binary`입니다. 서버 주소나 포트, 실습 디렉터리가 다르면 세 명령에 동일하게 적용하세요.
`--limit 0`은 모든 행을 읽습니다. 기존 파일은 덮어쓰지 않습니다.
재실행할 때는 추출 프로그램의 `--out`과 검증 프로그램의 `--images`에 같은 새 디렉터리를 지정합니다.

```bash
python3 extract_images.py attachment --name front.jpg
python3 extract_images.py topic --limit 0
python3 verify_binary.py --images images
```

| images/ | 원본 | 바이트 |
|---|---|---:|
| `attachment-0001.jpg` | `front.jpg` | 10016 |
| `topic-0001.jpg` | `front.jpg` | 10016 |
| `topic-0002.png` | `rear.png` | 2672 |

[추출 프로그램](/assets/dbms-9.0/dfq/binary/extract_images.py)은 각 파일의 SHA-256을 출력합니다.
[검증 프로그램](/assets/dbms-9.0/dfq/binary/verify_binary.py)은 추출 파일과 원본의 바이트를 비교합니다.
[이미지가 열리지 않을 때](/kr/dbms/files/read/troubleshooting/#binary-errors)

## 가변 길이 ARRAY 수신 오류 {#variable-array}

같은 SELECT를 machsql과 애플리케이션에서 비교하세요. 숫자 배열의 선언 길이는 상한입니다. 결과마다 원소 수가 다를 수 있으므로 [서버와 SDK의 Native 버전](/kr/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)과 실제 결과 디코딩을 모두 확인합니다.

- `client must support variable-length ARRAY values` (ERR-02848) — 연결에 필요한 가변 길이 지원이 없습니다. 서버와 SDK를 함께 확인합니다.
- `invalid ARRAY payload size` — Neo의 드라이버가 실제 길이와 선언 길이가 다른 결과를 읽지 못할 때 발생할 수 있습니다. [원소 추출과 고정 길이 변환](/kr/dbms/files/read/formats/mcap/#array-client)을 참고하세요.

<a id="dfe--copy"></a>

## 파일에 저장한 행 수 확인

`COPY TO FILE`을 일반 문장으로 실행하고 영향 행 수를 확인합니다.
데이터 확인에는 별도의 SELECT와 READ를 사용합니다.

[애플리케이션에서 COPY 실행하기](/kr/dbms/files/export/clients/)

## 같은 연결에서 적재 결과 확인 {#validate-client}

{{< dbms_since "v9.0.0" >}}

같은 사용자라도 물리 연결 A와 B의 진단은 독립적입니다.
실행 번호는 연결 안에서만 의미가 있습니다.
[열 매핑 실습](/kr/dbms/sql/syntax/validate/#mapping)의 ZZ_MAP과 ZZ_SOURCE를 사용합니다.
세 예제는 각각 `INVALID`, 정상 1건, 거부 2건이 나옵니다.
두 번째 입력의 ID가 중복이고 세 번째 입력의 LABEL이 저장 한도보다 깁니다.

{{< dbms-path "연결을 반환하기 전 단계" "연결 확보" "검증 실행" "요약과 상세 조회" "진단 초기화" "연결 반환" >}}

일반 적재 후 직전에 수행한 검증 결과를 혼동하지 않도록
[실행 번호와 실제 반영 상태](/kr/dbms/reference/system-catalog/virtual-table-full/#insert-errors)를 대조하세요.
입력값 일부가 필요하면 검증 전에 [미리보기](/kr/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)를 켭니다.

| 동작 | 진단 정보 |
|---|---|
| VALIDATE / ON ERROR IGNORE | 오류가 0건이어도 교체 |
| SELECT, COMMIT, ROLLBACK | 유지 |
| 기본 적재, STOP, 실행 전 실패 | 이전 결과가 남을 수 있음 |
| 사용자·DB 변경, 물리 연결 종료, CLEAR_INSERT_ERRORS | 삭제 |

### JDBC

같은 `Connection`에서 `executeQuery`로 요약 한 행을 읽고 결과를 닫은 뒤 상세를 조회합니다.
Machbase 9.0 JDBC 내장 풀은 논리 연결 반환 시 초기화합니다.
외부 풀에서는 반환 전에 직접 초기화합니다.

```java
try (java.sql.Statement st = conn.createStatement()) {
    try {
        try (java.sql.ResultSet rs = st.executeQuery(
                "VALIDATE INSERT INTO ZZ_MAP BY NAME " +
                "SELECT NOTE AS LABEL, DEVICE_NO AS ID FROM ZZ_SOURCE ORDER BY SEQ")) {
            if (rs.next()) System.out.println(rs.getString("STATUS"));
        }
        try (java.sql.ResultSet rs = st.executeQuery(
                "SELECT REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO")) {
            while (rs.next()) System.out.println(rs.getString("REASON"));
        }
    } finally {
        st.execute("ALTER SESSION SET CLEAR_INSERT_ERRORS=ON");
    }
}
```

### Python

```python
from contextlib import closing

# conn은 열린 Machbase 연결입니다.

sql = """
VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE ORDER BY SEQ
"""

with closing(conn.cursor(dictionary=False)) as cur:
    try:
        cur.execute(sql)
        summary = dict(zip((col[0].upper() for col in cur.description),
                           cur.fetchone()))
        print(summary["STATUS"], summary["VALID_ROWS"], summary["REJECTED_ROWS"])

        if summary["REJECTED_ROWS"] > 0:
            cur.execute("""
                SELECT SELECT_ROW, COLUMN_NAME, REASON, HINT
                FROM V$INSERT_ERRORS ORDER BY ERROR_NO
            """)
            for row in cur.fetchall():
                print(row)
    finally:
        cur.execute("ALTER SESSION SET CLEAR_INSERT_ERRORS=ON")
```

### Go

`database/sql`에서 `db.Conn(ctx)`로 연결을 고정합니다.
neo-client v1.8.4에서는 VALIDATE의 결과 열을 직접 인식하지 못하므로 실행 후 같은 연결에서 뷰를 조회합니다.

```go
// Imports: context, database/sql, errors, fmt, time
func validateImport(ctx context.Context, db *sql.DB) (err error) {
    conn, err := db.Conn(ctx)
    if err != nil {
        return err
    }
    defer conn.Close()
    defer func() {
        cleanup, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        _, clearErr := conn.ExecContext(cleanup, "ALTER SESSION SET CLEAR_INSERT_ERRORS=ON")
        err = errors.Join(err, clearErr)
    }()

    _, err = conn.ExecContext(ctx, `VALIDATE INSERT INTO ZZ_MAP BY NAME
        SELECT NOTE AS LABEL, DEVICE_NO AS ID FROM ZZ_SOURCE ORDER BY SEQ`)
    if err != nil {
        return err
    }

    var status string
    var valid, rejected int64
    err = conn.QueryRowContext(ctx, `SELECT STATUS, VALID_ROWS, REJECTED_ROWS
        FROM V$INSERT_RESULT`).Scan(&status, &valid, &rejected)
    if err != nil {
        return err
    }
    fmt.Println(status, valid, rejected)
    return nil
}
```
