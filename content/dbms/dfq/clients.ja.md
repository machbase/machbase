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

## 可変長 ARRAY の受信エラー {#variable-array}

同じ SELECT を machsql とアプリケーションで比較します。数値配列の宣言長は上限であり、行ごとに要素数が変わります。[Native のバージョン](../../reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)とドライバーの復号処理を確認してください。

- `client must support variable-length ARRAY values` (ERR-02848) — 接続が可変長に対応していません。サーバーと SDK を確認します。
- `invalid ARRAY payload size` — Neo のドライバーが宣言長より短い結果を読めない場合があります。[要素の取得と固定長への変換](../formats/mcap/#array-client)を参照してください。

## DFE · COPY

COPYを文として実行し、影響行数を確認します。組み込みAPIの結果列数は0です。COPYにfetchを呼ぶとエラーになります。内容の確認には別のSELECTとREADを使います。

[13.10 アプリケーションでのCOPY実行](/ja/dbms/dfe/clients/)
