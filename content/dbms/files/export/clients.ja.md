---
type: dbms
title: Python で COPY TO FILE の結果を確認する
weight: 100
toc: true
description: Python から COPY TO FILE を実行し、保存された行数と実際のファイルの内容を確認します。
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/clients/
  - /dbms-9.0/dfe/clients/
---

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/) · [CSV を送り Parquet を取得](/ja/dbms/cookbook/stage-transfer/)

{{< dbms_since "v9.0.0" >}}

同じ `COPY` を使っても、ファイルを出力する文と入力を検証する文では結果の受け取り方が異なります。

| コマンド | API で確認する値 |
|---|---|
| `COPY (SELECT …) TO FILE` | ファイルに保存した行数。Python では `rowcount` を確認 |
| `SELECT … FROM READ(…)` | 保存したファイルを読み直した結果行 |
| `VALIDATE COPY … FROM FILE` | [検証結果 1 行と診断ビュー](/ja/dbms/files/read/clients/#validate-client) |

`COPY TO FILE` は通常の文として実行します。内容は別の SELECT で確認します。

machsql には `N row(s) saved.` と表示されます。0 行のときは `No row saved.` と表示され、空の結果ファイルも作成されます。

## Python DB-API {#python-db-api}

[Python ドライバー](/ja/dbms/connect/python/)をインストールし、実習用 DB に合わせて環境変数 `DFE_HOST`、`DFE_PORT`、`DFE_USER`、`DFE_PASSWORD` を設定します。
ホストとポートは DB の接続先です。`/srv/export/client.csv` は DB サーバー上の未使用の出力パスに置き換えてください。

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

成功すると `1` が出力されます。Python を別の PC で実行しても、ファイルは DB サーバーの `/srv/export/client.csv` に作成されます。
[CSV の再読み込み例](/ja/dbms/files/export/getting-started/#save-and-read-back-one-row)で `hello.csv` の代わりに `client.csv` を指定すると ID 4659 を確認できます。
リモート保存の完了応答が届かない場合は[再試行前の確認](/ja/dbms/files/export/troubleshooting/#remote-completion)に進んでください。

[Python](/ja/dbms/connect/python/) · [トラブルシューティングと対応範囲](/ja/dbms/files/export/troubleshooting/)
