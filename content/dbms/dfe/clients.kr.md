---
type: docs
title: '13.10 애플리케이션에서 COPY 실행하기'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfe/clients/
---

{{< dbms_since "v9.0.0" >}}

COPY를 일반 문장으로 실행하고 영향 행 수를 확인합니다. 임베디드 API의 결과 컬럼 수는 0입니다. COPY에 fetch를 호출하면 오류가 발생합니다. 데이터 확인에는
별도의 SELECT와 READ를 사용합니다.

machsql에는 `N row(s) saved.`가 표시됩니다. 0행이면 `No row saved.`가 표시되며 빈 결과 파일도 생성됩니다.

## Python DB-API

Python 드라이버를 설치하고 테스트 DB의 DFE_HOST, DFE_PORT, DFE_USER, DFE_PASSWORD 환경변수를 설정합니다. 경로는 서버 기준이며 실행마다
새 경로를 사용합니다.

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

기대 저장 행 수는 1입니다. 원격 완료 응답이 유실되면 재시도 전에 대상을 확인하세요.

[Python](/kr/dbms/development-tools-integration/python/) · [13.12 문제 해결과 지원 범위](../troubleshooting/)
