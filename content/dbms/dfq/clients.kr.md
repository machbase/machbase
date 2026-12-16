---
type: docs
title: '12.9 애플리케이션에서 결과 받기'
weight: 90
toc: true
aliases:
  - /dbms-9.0/dfq/clients/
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
비 UTF-8 데이터는 [BLOB_TO_TEXT](/kr/dbms/reference/sql/functions/functions-full/#blob_to_text)에
charset을 지정합니다. 실제 빈 결과의 indicator=0은 SQL NULL과 구분하며, 빈 값 전송에는
protocol 4.0.5를 지원하는 서버와 드라이버가 필요합니다.

## 가변 길이 ARRAY 수신 오류 {#variable-array}

같은 SELECT를 machsql과 애플리케이션에서 비교하세요. 숫자 배열의 선언 길이는 상한입니다. 결과마다 원소 수가 다를 수 있으므로 [서버와 SDK의 Native 버전](../../reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)과 실제 결과 디코딩을 모두 확인합니다.

- `client must support variable-length ARRAY values` (ERR-02848) — 연결에 필요한 가변 길이 지원이 없습니다. 서버와 SDK를 함께 확인합니다.
- `invalid ARRAY payload size` — Neo의 드라이버가 실제 길이와 선언 길이가 다른 결과를 읽지 못할 때 발생할 수 있습니다. [원소 추출과 고정 길이 변환](../formats/mcap/#array-client)을 참고하세요.

## DFE · COPY

COPY를 일반 문장으로 실행하고 영향 행 수를 확인합니다. 임베디드 API의 결과 컬럼 수는 0입니다. COPY에 fetch를 호출하면 오류가 발생합니다. 데이터 확인에는 별도의 SELECT와 READ를 사용합니다.

[13.10 애플리케이션에서 COPY 실행하기](/kr/dbms/dfe/clients/)
