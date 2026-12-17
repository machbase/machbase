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

`COPY TO FILE` を文として実行し、影響行数を確認します。
組み込みAPIの結果列数は0です。
COPYにfetchを呼ぶとエラーになります。
内容の確認には別のSELECTとREADを使います。

[13.10 アプリケーションでのCOPY実行](/ja/dbms/dfe/clients/)

## 同じ接続でロード結果を確認する {#validate-client}

{{< dbms_since "v9.0.0" >}}

同じユーザーでも物理接続 A と B の診断は独立し、実行番号は接続内でのみ有効です。
[列の対応付け](../../reference/sql/syntax/validate/#mapping)の ZZ_MAP と ZZ_SOURCE を使うと `INVALID`、正常 1 件、拒否 2 件になります。

| 操作 | 診断 |
|---|---|
| VALIDATE / ON ERROR IGNORE | エラー 0 件でも置換 |
| SELECT, COMMIT, ROLLBACK | 保持 |
| 既定ロード、STOP、実行前の失敗 | 前の結果が残る場合あり |
| ユーザー・DB 変更、切断、CLEAR_INSERT_ERRORS | 削除 |

### JDBC

同じ `Connection` で `executeQuery` の要約を読み、結果を閉じて詳細を取得します。
Machbase 9.0 JDBC 内蔵プールは論理接続の返却時に初期化します。
外部プールでは明示的に初期化します。

```java
try (java.sql.Statement st = conn.createStatement()) {
    try {
        try (java.sql.ResultSet rs = st.executeQuery(
                "VALIDATE INSERT INTO ZZ_MAP BY NAME " +
                "SELECT NOTE AS LABEL, DEVICE_NO AS ID FROM ZZ_SOURCE ORDER BY SEQ")) {
            if (rs.next()) System.out.println(rs.getString("STATUS"));
        }
        try (java.sql.ResultSet rs = st.executeQuery(
                "SELECT REASON FROM V$INSERT_ERRORS ORDER BY ERROR_NO")) {
            while (rs.next()) System.out.println(rs.getString("REASON"));
        }
    } finally {
        st.execute("ALTER SESSION SET CLEAR_INSERT_ERRORS=ON");
    }
}
```

### Python

```python
from contextlib import closing

# conn は接続済みの Machbase 接続です。

sql = """
VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE ORDER BY SEQ
"""

with closing(conn.cursor(dictionary=False)) as cur:
    try:
        cur.execute(sql)
        summary = dict(zip((col[0].upper() for col in cur.description),
                           cur.fetchone()))
        print(summary["STATUS"], summary["VALID_ROWS"], summary["REJECTED_ROWS"])

        if summary["REJECTED_ROWS"] > 0:
            cur.execute("""
                SELECT SELECT_ROW, COLUMN_NAME, REASON, HINT
                FROM V$INSERT_ERRORS ORDER BY ERROR_NO
            """)
            for row in cur.fetchall():
                print(row)
    finally:
        cur.execute("ALTER SESSION SET CLEAR_INSERT_ERRORS=ON")
```

### Go

`db.Conn(ctx)` で接続を固定します。neo-client v1.8.4 は VALIDATE の結果列を直接認識できないため、実行後に同じ接続でビューを照会します。

```go
// Imports: context, database/sql, errors, fmt, time
func validateImport(ctx context.Context, db *sql.DB) (err error) {
    conn, err := db.Conn(ctx)
    if err != nil {
        return err
    }
    defer conn.Close()
    defer func() {
        cleanup, cancel := context.WithTimeout(context.Background(), 5*time.Second)
        defer cancel()
        _, clearErr := conn.ExecContext(cleanup, "ALTER SESSION SET CLEAR_INSERT_ERRORS=ON")
        err = errors.Join(err, clearErr)
    }()

    _, err = conn.ExecContext(ctx, `VALIDATE INSERT INTO ZZ_MAP BY NAME
        SELECT NOTE AS LABEL, DEVICE_NO AS ID FROM ZZ_SOURCE ORDER BY SEQ`)
    if err != nil {
        return err
    }

    var status string
    var valid, rejected int64
    err = conn.QueryRowContext(ctx, `SELECT STATUS, VALID_ROWS, REJECTED_ROWS
        FROM V$INSERT_RESULT`).Scan(&status, &valid, &rejected)
    if err != nil {
        return err
    }
    fmt.Println(status, valid, rejected)
    return nil
}
```
