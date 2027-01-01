---
type: dbms
title: Python의 COPY TO FILE 결과 확인
weight: 100
toc: true
description: Python에서 COPY TO FILE을 실행하고 저장 건수와 실제 파일 내용을 각각 확인합니다.
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/clients/
  - /dbms-9.0/dfe/clients/
---

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/) · [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/) · [CSV 업로드부터 Parquet 다운로드까지](/kr/dbms/cookbook/stage-transfer/)

{{< dbms_since "v9.0.0" >}}

같은 `COPY` 키워드라도 파일을 내보내는 문장과 입력을 검증하는 문장의 반환 방식은 다릅니다.

| 명령 | API에서 확인할 값 |
|---|---|
| `COPY (SELECT …) TO FILE` | 파일에 저장한 행 수. Python에서는 `rowcount` 확인 |
| `SELECT … FROM READ(…)` | 파일을 다시 읽은 결과 행 |
| `VALIDATE COPY … FROM FILE` | [검증 결과 한 행과 진단 뷰](/kr/dbms/files/read/clients/#validate-client) |

`COPY TO FILE`은 일반 문장으로 실행합니다. 내용은 별도의 SELECT로 조회하세요.

machsql에는 `N row(s) saved.`가 표시됩니다. 0행이면 `No row saved.`가 표시되며 빈 결과 파일도 생성됩니다.

## Python DB-API

[Python 드라이버](/kr/dbms/connect/python/)를 설치하고 접속할 실습 DB에 맞춰 `DFE_HOST`, `DFE_PORT`, `DFE_USER`, `DFE_PASSWORD` 환경변수를 설정합니다.
호스트와 포트는 DB 접속 주소입니다. `/srv/export/client.csv`는 DB 서버의 비어 있는 출력 경로로 바꾸세요.

```python
import os
from machbaseAPI import connect

conn = connect(host=os.environ['DFE_HOST'], port=int(os.environ['DFE_PORT']),
               user=os.environ['DFE_USER'], password=os.environ['DFE_PASSWORD'])
try:
    cur = conn.cursor()
    try:
        cur.execute("COPY (SELECT CAST(4659 AS LONG) AS id) "
                    "TO FILE '/srv/export/client.csv' FORMAT CSV")
        print(cur.rowcount)
    finally:
        cur.close()
finally:
    conn.close()
```

정상이면 `1`을 출력합니다. 파일이 생성되는 곳은 Python을 실행한 PC가 아니라 DB 서버의
`/srv/export/client.csv`입니다. [CSV 재조회 예제](/kr/dbms/files/export/getting-started/#한-행-저장하고-읽기)에서
`hello.csv` 대신 `client.csv`를 읽으면 ID 4659를 확인할 수 있습니다.
원격 저장 완료 응답이 유실되면 [재시도 전 확인](/kr/dbms/files/export/troubleshooting/#remote-completion)을 따릅니다.

[Python](/kr/dbms/connect/python/) · [문제 해결과 지원 범위](/kr/dbms/files/export/troubleshooting/)
