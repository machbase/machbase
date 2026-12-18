---
type: dbms-v2
title: 애플리케이션에서 결과 받기
weight: 90
toc: true
original: /kr/dbms/dfq/clients/
---

{{< dbms_since "v9.0.0" >}}

결과가 크면 클라이언트에 전체를 한 번에 쌓지 않고 순차 소비합니다.
기본 Python cursor의 전체 결과 수신과 선택적인 스트리밍을 구분합니다.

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

스트리밍 rowcount는 EOF 전 -1이고 마지막 행 소비 후 소비 행 수로 바뀝니다.
fetchall은 남은 결과를 모두 수신하므로 메모리 사용에 주의합니다. 조기 close는 활성 statement를
해제합니다. 스트리밍 결과를 connection.result()의 전체 버퍼로 사용하지 않습니다.

## 메타데이터와 긴 값

READ는 일반 SELECT처럼 SQLPrepare/SQLDescribeCol 또는 JDBC ResultSetMetaData로
반환 타입을 확인합니다. reader의 mode=inspect/view=columns와 바깥 SELECT의 표현식
결과 타입은 다른 대상입니다.

SQLCLI/ODBC의 긴 TEXT/BINARY는 SQLGetData를 같은 컬럼에 반복 호출해 끝까지 읽습니다.
SQL_SUCCESS_WITH_INFO와 01004는 작은 버퍼에 따른 잘림을 뜻합니다. Indicator는 현재
호출 전의 잔여 길이이며 마지막 청크 뒤에는 SQL_NO_DATA입니다. 문자열 terminator 공간도
확보합니다. 행을 바꾸면 이전 행의 offset을 사용하지 않습니다.

빈 값의 indicator=0과 SQL_NULL_DATA를 구분합니다. BINARY의 CHAR 표시인 hex와
SQL_C_BINARY의 실제 바이트도 구분합니다. 큰 파일의 raw 청크는 부모별 offset으로 합칩니다.
기존 바인딩의 숫자, unsigned, LOB 지원 범위와 reader의 타입을 함께 확인합니다.

## 바이너리 표시와 SQL 변환

SQL_C_BINARY 또는 JDBC getBytes로 읽은 바이트와 CHAR getter 및 CLI의 HEX 표시는 별개입니다.
DBMS 9.0에서 `CAST(binary_value AS TEXT)`는 UTF-8 디코딩이며 HEX 표현이 아닙니다.
비 UTF-8 데이터는 [BLOB_TO_TEXT](/kr/dbms-v2/sql/functions/functions-full/#blob_to_text)에
charset을 지정합니다. 실제 빈 결과의 indicator=0은 SQL NULL과 구분하며, 빈 값 전송에는
protocol 4.0.5를 지원하는 서버와 드라이버가 필요합니다.

## MCAP에서 JPEG와 PNG 추출하기 {#save-images}

[실습 자료](/kr/dbms-v2/files/read/#binary-lab)를 준비하고 [이미지가 있는 토픽이나 첨부 파일](/kr/dbms-v2/files/read/formats/mcap/#mcap-images)을 확인합니다. DB 서버가
MCAP을 읽고 Python을 실행한 컴퓨터가 결과를 저장합니다. 다음 예제는 현재 디렉터리에 `camera.jpg`를 만듭니다.

[Python SDK](/kr/dbms-v2/connect/python/)를 설치하고 연결 주소, 포트와 계정을 맞추세요. machsql의 16진수
표시 대신 SDK가 반환한 바이트를 파일에 직접 씁니다.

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

첫 이미지의 크기는 10,016바이트입니다. 확장자는 파일 시그니처로 선택합니다. 시그니처만으로 파일이 완전한지 확인할 수 없으므로 원본 크기와 해시도 비교하세요.

### 첨부 파일과 여러 프레임 저장하기

압축을 푼 디렉터리에서 실행합니다. `--limit 0`은 모든 행을 읽습니다. 기존 파일은 덮어쓰지 않습니다. 재실행할 때는 `--out`으로 새 디렉터리를 지정합니다.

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
[이미지가 열리지 않을 때](/kr/dbms-v2/files/read/troubleshooting/#binary-errors)

## 가변 길이 ARRAY 수신 오류 {#variable-array}

같은 SELECT를 machsql과 애플리케이션에서 비교하세요. 숫자 배열의 선언 길이는 상한입니다. 결과마다 원소 수가 다를 수 있으므로 [서버와 SDK의 Native 버전](/kr/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)과 실제 결과 디코딩을 모두 확인합니다.

- `client must support variable-length ARRAY values` (ERR-02848) — 연결에 필요한 가변 길이 지원이 없습니다. 서버와 SDK를 함께 확인합니다.
- `invalid ARRAY payload size` — Neo의 드라이버가 실제 길이와 선언 길이가 다른 결과를 읽지 못할 때 발생할 수 있습니다. [원소 추출과 고정 길이 변환](/kr/dbms-v2/files/read/formats/mcap/#array-client)을 참고하세요.

## DFE · COPY

`COPY TO FILE`을 일반 문장으로 실행하고 영향 행 수를 확인합니다.
임베디드 API의 결과 컬럼 수는 0입니다.
COPY에 fetch를 호출하면 오류가 발생합니다.
데이터 확인에는 별도의 SELECT와 READ를 사용합니다.

[애플리케이션에서 COPY 실행하기](/kr/dbms-v2/files/export/clients/)

## 같은 연결에서 적재 결과 확인 {#validate-client}

{{< dbms_since "v9.0.0" >}}

같은 사용자라도 물리 연결 A와 B의 진단은 독립적입니다.
실행 번호는 연결 안에서만 의미가 있습니다.
[열 매핑 실습](/kr/dbms-v2/sql/syntax/validate/#mapping)의 ZZ_MAP과 ZZ_SOURCE를 사용합니다.
예상 결과는 `INVALID`, 정상 1건, 거부 2건입니다.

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
