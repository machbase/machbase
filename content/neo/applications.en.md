---
title: "Serve query results to an app as JSON"
linkTitle: "Build applications"
weight: 80
toc: true
---

If the app needs VWAP or an error rate, compute the metric on the server and return it as JSON.
Read the response with the Python client in each sample pack.

{{< sector-links "api" >}}

## Worked example · Pump vibration {#pump}

Aggregate on the server when a display needs only a count and a peak. Prepare the [practice table](/neo/storage/) and an [API token](/neo/security/).

## Use a TQL file as an endpoint {#endpoint}

Run [pump-api.tql](/assets/industrial/pump-api.tql) in a **TQL** tab. Save it under the same name at the top of the web UI file explorer.
If you use a subfolder, include it in the request path.

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS PEAK FROM EDGE_PUMP WHERE NAME = 'PUMP_07'")
JSON()
```

Set `NEO_TOKEN` in the Bash environment and check the response.

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  http://127.0.0.1:5654/db/tql/pump-api.tql
```

`data.columns` lists `N` and `PEAK`. Expect `[[8,7.8]]` in `data.rows`.
For an empty set, a count of zero and a NULL peak have a different meaning from a measured zero.

## Read the values in an application {#client}

Run [pump-client.py](/assets/industrial/pump-client.py) in Python 3 on the same host. It prints `8 7.8`.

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

Keep the token on the server, out of public web pages. See the [HTTP web app](/neo/tutorials/webapp-http/),
[JSH services](/neo/jsh/services/) and [proxy](/neo/jsh/proxy/) for deployment options.
If a request fails, check authentication, the file path, the selected database and the table name in order.
