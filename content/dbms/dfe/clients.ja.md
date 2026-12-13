---
type: docs
title: '13.10 アプリケーションでのCOPY実行'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfe/clients/
---

{{< dbms_since "v9.0.0" >}}

COPYを文として実行し、影響行数を確認します。組み込みAPIの結果列数は0です。COPYにfetchを呼ぶとエラーになります。内容の確認には別のSELECTとREADを使います。

machsqlでは`N row(s) saved.`、0行なら`No row saved.`と表示されます。0行でも成功するとファイルが作成されます。

## Python DB-API

Pythonドライバーを導入し、テストDBのDFE_HOST、DFE_PORT、DFE_USER、DFE_PASSWORDを設定します。パスはサーバー側で、実行ごとに新しいパスを使います。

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

保存行数の期待値は1です。リモートの完了応答を受け取れなかった場合は再試行前に宛先を確認します。

[Python](/ja/dbms/development-tools-integration/python/) · [13.12 トラブルシューティングと制限事項](../troubleshooting/)
