---
type: dbms
title: "앱에서 파일 전송하기"
weight: 83
toc: true
description: "파일, 스트림, 청크 중에서 선택하고 같은 연결로 SQL을 실행할 시점을 확인합니다."
nextstep: stage/usage
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[그대로 실행하는 SDK 예제](/kr/dbms/connect/stage-transfer/) · [machsql 실습](/kr/dbms/stage/transfer/)

| 상황 | 선택 | 이유 |
|---|---|---|
| PC에 CSV가 있음 | File | 파일 경로를 넘기면 큰 파일도 전체를 메모리에 올릴 필요가 없습니다. |
| 앱에서 바이너리 생성 | Stream | 버퍼나 파이프의 바이트를 바로 전송합니다. |
| C에서 버퍼 크기 제어 | Open → Data → Close | 같은 문장 핸들에서 청크를 반복 처리합니다. |

## Python DB-API {#example}

[연결한](/kr/dbms/connect/python/) `conn`과 PC의 [sensor.csv](/assets/dbms/stage/transfer/sensor.csv)를 사용합니다. SDK에는 일반 OS 경로를 전달합니다.

```python
from pathlib import Path

sent = conn.put_file("sensor.csv", "@~/app.csv")
received = conn.get_file("@~/app.csv", "app-copy.csv")
assert sent == received
assert Path("sensor.csv").read_bytes() == Path("app-copy.csv").read_bytes()
```

표본에서는 두 값이 모두 38입니다. 빈 파일은 0바이트여도 성공입니다. 대용량 파일은 비교할 때도 작은 블록으로 나누어 읽으세요.

## 연결과 스트림 수명 {#connection}

1. APPEND를 닫고 한 연결에서 파일 하나를 전송합니다. 병렬 전송은 연결을 분리하세요.
2. 전송 중 같은 연결에서 SQL, APPEND, 다른 전송을 실행하지 마세요. 완료 후 SELECT로 확인하고 풀에 반환합니다.
3. 전달한 스트림의 flush와 종료는 호출자가 담당합니다. GET 실패 시 이미 쓴 바이트가 남을 수 있습니다. 완성된 파일만 필요하면 파일 API를 사용하세요.

[전송 취소와 복구](/kr/dbms/stage/transfer-errors/#cancel)
