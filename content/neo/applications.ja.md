---
title: "照会結果を JSON でアプリに提供する"
linkTitle: "アプリ開発"
weight: 80
toc: true
---

アプリで VWAP やエラー率だけを使う場合はサーバーで集計し JSON で返します。分野別の Python 例で応答を読み取れます。

{{< sector-links "api" >}}

## 操作例 · ポンプ振動 {#pump}

設備画面に件数と最大値だけを表示する場合はサーバーで集計します。[演習用テーブル](/ja/neo/storage/)と [API トークン](/ja/neo/security/)を準備します。

## TQL ファイルを API として使う {#endpoint}

**TQL** タブで [pump-api.tql](/assets/industrial/pump-api.tql) を実行し、Web UI のファイル一覧の最上位に同名で保存します。
サブフォルダーを使う場合は、リクエストのパスにもフォルダー名を含めます。

```js
SQL("SELECT COUNT(*) AS N, MAX(VALUE) AS PEAK FROM EDGE_PUMP WHERE NAME = 'PUMP_07'")
JSON()
```

Bash の環境変数 `NEO_TOKEN` を設定して応答を確認します。

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  http://127.0.0.1:5654/db/tql/pump-api.tql
```

`data.columns` の順序は `N`、`PEAK` で、`data.rows` は `[[8,7.8]]` です。
該当行がない場合の件数 0 と最大値 NULL は、測定値の 0 と区別してください。

## アプリで値を読み取る {#client}

同じマシンで Python 3 を使い [pump-client.py](/assets/industrial/pump-client.py) を実行すると `8 7.8` と表示されます。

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

トークンはサーバー側で管理し、公開ページに埋め込まないでください。
[HTTP アプリ](/ja/neo/tutorials/webapp-http/)、[JSH サービス](/ja/neo/jsh/services/)、[プロキシ](/ja/neo/jsh/proxy/)を参照してください。
失敗時は認証、ファイルのパス、接続先 DB、テーブル名の順に確認します。
