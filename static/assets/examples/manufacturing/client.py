import json
import os
from urllib.request import Request, urlopen

base = os.environ.get("NEO_URL", "http://127.0.0.1:5654").rstrip("/")
req = Request(base + "/db/tql/manufacturing/api.tql",
              headers={"Authorization": "Bearer " + os.environ["NEO_TOKEN"]})
with urlopen(req, timeout=5) as response:
    reply = json.load(response)
if not reply["success"]:
    raise RuntimeError(reply["reason"])
count, metric = reply["data"]["rows"][0]
print(count, None if metric is None else round(metric, 6))
