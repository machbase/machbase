---
type: dbms-v2
toc: true
title: Python でセンサー別の統計を取得する
weight: 33
description: センサー別に SQL で集計し、結果の 2 行だけを Python で受け取って表示します。
nextstep: connect/python
---

[2 台のモーターの実習](/ja/dbms-v2/getting-started/first-query/)を終えてから同じ DB に接続します。プログラムでは Python 3 と [Machbase Python API](/ja/dbms-v2/connect/python/) の `connect` インターフェースを使います。

## 環境を準備する {#prepare-the-environment}

Linux と macOS では実習ディレクトリに以下の方法で仮想環境を作ります。

```bash
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install machbaseapi
```

Windows のコマンドプロンプトでは次のコマンドを実行します。

```bat
py -m venv .venv
.venv\Scripts\activate.bat
python -m pip install machbaseapi
```

製品に同梱の SDK を使う場合は、[SDK のインストール](/ja/dbms-v2/connect/python/)でサーバーとの互換性を確認します。実習用アカウントには `V2_TEMPS` の照会権限が必要です。

## プログラムを実行する {#run-the-program}

[temperatures.py](/assets/dbms-v2/start/temperatures.py) を保存して実行時にパスワードを入力します。この例では既定の DB でテーブルを作成したアカウントを使います。既定値はローカルアドレス `127.0.0.1`、ポート `5656`、ユーザー `SYS` です。異なる項目にはそれぞれ `MB_HOST`、`MB_PORT`、`MB_USER` を設定してください。

先に `USE` で別の論理 DB を選んでいても、このプログラムは新しく接続します。[論理 DB の選択](/ja/dbms-v2/operations/admin/multi-database/)で接続先を確認し、実習に使った DB を選んでから照会してください。テーブル名を変えた場合はプログラムと後片付け用ファイルも更新します。

```python
from contextlib import closing
from getpass import getpass
import os
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MB_HOST", "127.0.0.1"),
    port=int(os.getenv("MB_PORT", "5656")),
    user=os.getenv("MB_USER", "SYS"),
    password=getpass("Machbase password: "),
)) as con:
    with closing(con.cursor(dictionary=False)) as cur:
        cur.execute("""
            SELECT name, COUNT(*), MIN(value), MAX(value)
            FROM V2_TEMPS
            GROUP BY name ORDER BY name
        """)
        for name, count, low, high in cur.fetchall():
            print(name, count, low, high)
```

Linux と macOS では `python3 temperatures.py`、Windows では仮想環境を有効にしたコマンドプロンプトで `python temperatures.py` を実行します。5 件とも入力していれば次の 2 行が表示されます。

```text
motor-A 3 31.0 35.0
motor-B 2 22.0 28.0
```

左からタグ名、測定件数、最低温度、最高温度です。A しか表示されない場合は、前の実習で B の INSERT を実行したか、接続先サーバーが正しいかを確認します。`fetchall()` はこのように結果が小さい場合に使います。大量の履歴は[分割して取得](/ja/dbms-v2/files/read/clients/)してください。

## 実習の後片付け {#clean-up}

`closing` ブロックを抜けるとカーソルと接続が閉じます。確認後、[後片付け用 SQL](/assets/dbms-v2/start/finish-sensor.sql)の内容を確認し、この実習で作成したテーブルだけを削除してください。
