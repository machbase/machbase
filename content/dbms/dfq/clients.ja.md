---
type: docs
title: '12.9 アプリケーションで結果を受け取る'
weight: 90
toc: true
aliases:
  - /dbms-9.0/dfq/clients/
---

{{< dbms_since "v9.0.0" >}}

大きな結果はクライアントに全体を蓄積せず、順次消費します。Pythonの既定cursorによる
全結果受信と、任意指定のストリーミングを区別してください。

```python
import os
from machbaseAPI import connect
conn = connect(host=os.environ['DFQ_HOST'],port=int(os.environ['DFQ_PORT']),
               user=os.environ['DFQ_USER'],password=os.environ['DFQ_PASSWORD'])
cur = conn.cursor(stream=True, prepared=True)
try:
    cur.execute("SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id")
    while True:
        rows = cur.fetchmany(1000)
        if not rows:
            break
        print(rows)
finally:
    cur.close()
    conn.close()
```

ストリーミングのrowcountはEOF前に-1で、最後の行を消費した後は消費行数になります。
fetchallは残りの結果をすべて受信するため、メモリ使用量に注意してください。
途中のcloseはアクティブなstatementを解放します。ストリーミング結果を
connection.result()の全体バッファとして使うことはできません。

## メタデータと長い値

通常のSELECTと同様、SQLPrepare/SQLDescribeColまたはJDBC ResultSetMetaDataで
READの返却型を確認します。readerのmode=inspect/view=columnsと、外側SELECTの
式の結果型は別の対象です。

SQLCLI/ODBCの長いTEXT/BINARYは、同じ列にSQLGetDataを繰り返して最後まで読みます。
SQL_SUCCESS_WITH_INFOと01004は小さなバッファによる切り詰めを表します。
Indicatorは今回の呼び出し前の残りの長さで、最後のチャンクの後はSQL_NO_DATAです。
文字列の終端NULの領域も確保します。行を移動した後は、前行のoffsetを再利用しません。

空の値のindicator=0とSQL_NULL_DATAを区別します。BINARYのCHARによるhex表示と
SQL_C_BINARYの実バイトも区別します。大きなファイルのrawチャンクは親ごとにoffset順で
結合します。既存bindの数値、unsigned、LOBの対応範囲とreaderの型も確認してください。

## バイナリ表示とSQL変換

SQL_C_BINARYやJDBC getBytesで得たバイトと、CHAR getter・CLIのHEX表示は異なります。
DBMS 9.0の`CAST(binary_value AS TEXT)`はUTF-8デコードです。非UTF-8データには
[BLOB_TO_TEXT](../../reference/sql/functions/functions-full/#blob_to_text)でcharsetを指定します。
実際の空結果のindicator=0はSQL NULLと区別します。空の値の転送にはprotocol 4.0.5対応の
サーバーとドライバーが必要です。

## MCAP から JPEG と PNG を取り出す {#save-images}

[実習資料](../#binary-lab)を用意し、[トピックまたは添付](../formats/mcap/#mcap-images)を確認します。DB サーバーが MCAP を読み、Python
を実行する側のカレントディレクトリに `camera.jpg` を作ります。

[Python SDK](../../development-tools-integration/python/)を導入し、ホスト、ポート、ユーザーを設定します。SDK
のバイトを直接保存します。machsql の16進数は表示用です。

```python
from getpass import getpass
from pathlib import Path
from machbaseAPI.connector import connect

conn = connect(host="127.0.0.1", port=5656, user="SYS", password=getpass())
try:
    cur = conn.cursor(dictionary=False, stream=True)
    cur.execute("""SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1""")
    row = cur.fetchone()
    if not row or not row[0]:
        raise ValueError("No image data")
    data = row[0]
    if data.startswith(bytes.fromhex("FFD8FF")):
        suffix = ".jpg"
    elif data.startswith(bytes.fromhex("89504E470D0A1A0A")):
        suffix = ".png"
    else:
        raise ValueError("Expected JPEG or PNG")
    path = Path("camera" + suffix)
    with path.open("xb") as output:
        output.write(data)
    print(path.resolve(), len(data))
finally:
    conn.close()
```

最初の画像は 10,016 バイトです。シグネチャで拡張子を決めます。完全性は元のサイズとハッシュでも確認してください。

### 添付と複数フレームを保存する

展開したディレクトリで実行します。`--limit 0` は全行を読みます。既存ファイルは上書きしません。再実行時は `--out` で新しいディレクトリを指定します。

```bash
python3 extract_images.py attachment --name front.jpg
python3 extract_images.py topic --limit 0
python3 verify_binary.py --images images
```

| images/ | 元ファイル | バイト |
|---|---|---:|
| `attachment-0001.jpg` | `front.jpg` | 10016 |
| `topic-0001.jpg` | `front.jpg` | 10016 |
| `topic-0002.png` | `rear.png` | 2672 |

[抽出スクリプト](/assets/dbms-9.0/dfq/binary/extract_images.py)は各ファイルの SHA-256
を出力し、[検証スクリプト](/assets/dbms-9.0/dfq/binary/verify_binary.py)は抽出ファイルと元ファイルをバイト単位で比較します。[画像が開かない場合](../troubleshooting/#binary-errors)

## 可変長 ARRAY の受信エラー {#variable-array}

同じ SELECT を machsql とアプリケーションで比較します。数値配列の宣言長は上限であり、行ごとに要素数が変わります。[Native のバージョン](../../reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)とドライバーの復号処理を確認してください。

- `client must support variable-length ARRAY values` (ERR-02848) — 接続が可変長に対応していません。サーバーと SDK を確認します。
- `invalid ARRAY payload size` — Neo のドライバーが宣言長より短い結果を読めない場合があります。[要素の取得と固定長への変換](../formats/mcap/#array-client)を参照してください。

## DFE · COPY

COPYを文として実行し、影響行数を確認します。組み込みAPIの結果列数は0です。COPYにfetchを呼ぶとエラーになります。内容の確認には別のSELECTとREADを使います。

[13.10 アプリケーションでのCOPY実行](/ja/dbms/dfe/clients/)
