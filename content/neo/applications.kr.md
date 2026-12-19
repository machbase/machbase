---
title: "앱에 조회 결과를 JSON으로 제공하기"
linkTitle: "애플리케이션 개발"
weight: 80
toc: true
---

앱에서 거래량 가중 평균 가격이나 오류율만 필요하다면 서버에서 지표를 계산하고 결과를 JSON으로 반환하세요. 분야별 Python 예제로 응답을 읽어 볼 수 있습니다.

{{< sector-links "api" >}}

## 따라 하기 · 펌프 진동 {#pump}

설비 화면에 최근 실습의 건수와 최고값만 표시하려면 서버에서 먼저 집계하세요.
[저장 실습](/kr/neo/storage/)의 테이블과 [API 토큰](/kr/neo/security/)이 필요합니다.

## TQL 파일을 API로 사용하기 {#endpoint}

새 **TQL** 탭에서 [pump-api.tql](/assets/industrial/pump-api.tql)을 실행합니다. 웹 UI의 파일 탐색기 최상위에 같은 이름으로 저장하세요.
하위 폴더에 저장했다면 요청 경로에도 해당 폴더를 넣습니다.

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS PEAK FROM EDGE_PUMP WHERE NAME = 'PUMP_07'")
JSON()
```

Bash에서 `NEO_TOKEN` 환경 변수를 설정한 뒤 응답을 확인합니다.

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  http://127.0.0.1:5654/db/tql/pump-api.tql
```

`data.columns`가 `N`, `PEAK` 순서이고 `data.rows`는 `[[8,7.8]]`입니다.
새로 들어온 값이 없으면 건수는 0이고 최고값은 NULL일 수 있습니다. 이를 측정값 0과 구분하세요.

## 앱에서 두 값 읽기 {#client}

같은 장비에서 Python 3으로 [pump-client.py](/assets/industrial/pump-client.py)를 실행하면 `8 7.8`이 출력됩니다.

```python
import json
import os
from urllib.request import Request, urlopen

req = Request("http://127.0.0.1:5654/db/tql/pump-api.tql",
              headers={"Authorization": "Bearer " + os.environ["NEO_TOKEN"]})
with urlopen(req, timeout=5) as res:
    result = json.load(res)
if not result["success"]:
    raise RuntimeError(result["reason"])
count, peak = result["data"]["rows"][0]
print(count, peak)
```

토큰은 서버 쪽에 두고 공개 웹 페이지에는 포함하지 마세요.
[HTTP 웹 앱](/kr/neo/tutorials/webapp-http/), [JSH 서비스](/kr/neo/jsh/services/), [프록시](/kr/neo/jsh/proxy/)에서 배포 방식을 선택합니다.
요청이 실패하면 인증 정보, 저장 경로, 연결한 DB와 테이블 이름을 순서대로 확인하세요.
