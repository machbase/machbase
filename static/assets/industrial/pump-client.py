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
