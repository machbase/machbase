---
type: dbms
title: READ の結果取得と取り込みエラーの診断
weight: 90
toc: true
description: Python で結果を分割して取得し、MCAP の画像を抽出します。JDBC、Python、Go では検証とエラー診断に同じ接続を使います。
nextstep: files/read/operations
aliases:
  - /dbms/dfq/clients/
  - /dbms-9.0/dfq/clients/
---

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/) · [CSV を送り Parquet を取得](/ja/dbms/cookbook/stage-transfer/)

{{< dbms_since "v9.0.0" >}}

`READ` の SELECT 結果、ファイルに出力した COPY の保存件数、`VALIDATE` の検証結果では、アプリケーション側の受け取り方が異なります。

| 操作 | アプリケーションが受け取る値 | 確認方法 |
|---|---|---|
| ファイル内の測定値を取得 | SQL の結果行 | 以下の Python ストリーミング例 |
| MCAP のカメラトピックから画像を抽出 | 画像 1 枚ごとに 1 つのバイナリ値 | [ファイルのシグネチャ、長さ、ハッシュ](#save-images) |
| クエリ結果をファイルに出力 | 保存件数 | [`COPY TO FILE` の実行](/ja/dbms/files/export/clients/) |
| 取り込み前の検証 | 検証結果 1 行 | [同じ接続の診断ビュー](#validate-client) |
| 配列の直接取得でエラー | サーバー、SDK、実際の長さに応じて診断 | [可変長 ARRAY](#variable-array) |

## Python で行を少しずつ取得する {#stream}

[接続例](/ja/dbms/files/read/getting-started/)に従って `DFQ_HOST`、`DFQ_PORT`、`DFQ_USER`、`DFQ_PASSWORD` を設定し、[Python SDK](/ja/dbms/connect/python/) をインストールします。`fetchmany(1000)` は一度に最大 1,000 行を取得します。`sensor.csv` には 5 行しかないため最初のバッチが 5 行になり、次の呼び出しは空の結果を返します。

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

デフォルトのカーソルは結果全体を取得します。`stream=True` で読んでいる間は `rowcount` が -1 で、最後まで読むと取得した行数になります。
ストリーミング中でも `fetchall()` は残りを一括で取得します。メモリ使用量を抑えるにはバッチ単位で処理し、`connection.result()` で全バッファを要求しないでください。
途中で結果を閉じると実行中の文が解放されます。

## メタデータと長い値 {#metadata-and-long-values}

ファイルの `v` が LONG でも `AVG(v)` の結果型は異なる場合があります。`mode=inspect` と `view=columns` はファイルを読み込んだ直後の列を示します。
外側の SELECT まで適用した最終結果の列は `SQLPrepare` と `SQLDescribeCol`、または JDBC の `ResultSetMetaData` で確認します。

SQLCLI/ODBC で長い TEXT や BINARY を受け取る場合は同じ列に `SQLGetData` を繰り返し呼び出します。SQL_SUCCESS_WITH_INFO と 01004 はバッファ不足による切り詰めを示します。
インジケーターは今回の呼び出し前の残りの長さで、最終チャンクの次は SQL_NO_DATA です。文字列の終端分も確保し、行が変わったら前の行のオフセットを使わないでください。

空の値を示す indicator=0 と SQL_NULL_DATA を区別します。BINARY の CHAR による 16 進表示と、SQL_C_BINARY が返す実際のバイト列も区別します。
大きなファイルの raw チャンクは親ごとに分けてオフセット順に結合します。既存のバインドが対応する数値型、符号なし型、LOB とリーダーの型を照合してください。

## バイナリ表示と SQL 変換 {#binary-display-and-sql-conversion}

`SQL_C_BINARY` または JDBC の `getBytes` で取得した元のバイト列と、CHAR クエリやコンソールの 16 進文字列を区別します。
DBMS 9.0 の `CAST(binary_value AS TEXT)` は UTF-8 としてデコードするので、HEX 表記にはなりません。UTF-8 以外は [BLOB_TO_TEXT](/ja/dbms/sql/functions/functions-full/#blob_to_text) で文字セットを指定します。
空の値を示す indicator=0 は SQL NULL と異なります。空の値を転送するにはサーバーとドライバーがプロトコル 4.0.5 に対応している必要があります。

## MCAP から JPEG と PNG を取り出す {#save-images}

[実習ファイル](/ja/dbms/files/read/#binary-lab)を用意し、[画像があるトピックまたは添付ファイル](/ja/dbms/files/read/formats/mcap/#mcap-images)を確認します。
DB サーバーが MCAP を読み込み、Python を実行したコンピューターが結果を保存します。次の例では現在のディレクトリに `camera.jpg` を作成します。

[Python SDK](/ja/dbms/connect/python/) をインストールして接続先のアドレス、ポート、アカウントを指定します。
machsql に表示される 16 進文字列ではなく、SDK が返すバイト列を直接ファイルに書き込みます。

{{< dbms-path "カメラ画像の抽出" "サーバーの robot.mcap" "data フィールドを選択" "SDK でバイト列を受信" "分析用 PC の camera.jpg" >}}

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

実習の最初の画像は 10,016 バイトです。`camera.jpg` がある場合は `"xb"` モードでの上書きが防止されるので、別のディレクトリを使います。
拡張子はシグネチャで判断します。シグネチャだけではファイルの完全性はわからないため、元のサイズやハッシュも照合してください。

### 添付と複数フレームを保存する {#save-an-attachment-and-multiple-frames}

展開したディレクトリで実行します。3 つのプログラムの接続先のデフォルトは `--host 127.0.0.1 --port 5656 --user SYS`、サーバー側の場所は `--root /srv/dfq/binary` です。
サーバー、ポート、実習ディレクトリを変えた場合は 3 コマンドとも同じ値にしてください。`--limit 0` は全行を読みます。既存ファイルは上書きしません。
再実行するときは、抽出プログラムの `--out` と検証プログラムの `--images` に同じ新しいディレクトリを指定します。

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

[抽出スクリプト](/assets/dbms-9.0/dfq/binary/extract_images.py)は各ファイルの SHA-256 を出力し、[検証スクリプト](/assets/dbms-9.0/dfq/binary/verify_binary.py)は抽出ファイルと元ファイルをバイト単位で比較します。
[画像が開かない場合](/ja/dbms/files/read/troubleshooting/#binary-errors)

## 可変長 ARRAY の受信エラー {#variable-array}

同じ SELECT を machsql とアプリケーションで比較してください。数値配列の宣言長は上限です。結果ごとに要素数が異なる場合があるので、[サーバーと SDK の Native バージョン](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#array-extension-negotiation)と実際の結果のデコードの両方を確認します。

- `client must support variable-length ARRAY values` (ERR-02848) — 接続が可変長に対応していません。サーバーと SDK を確認します。
- `invalid ARRAY payload size` · 実際の長さが宣言長と異なる結果を Neo ドライバーが読み取れないときに発生する場合があります。[要素抽出と固定長への変換](/ja/dbms/files/read/formats/mcap/#array-client)を参照してください。

<a id="dfe--copy"></a>

## ファイルに保存した行数を確認する {#verify-the-number-of-rows-saved}

`COPY TO FILE` を通常の文として実行し、影響行数を確認します。
内容の確認には別途 SELECT と READ を使います。

[アプリケーションから COPY を実行する](/ja/dbms/files/export/clients/)

## 同じ接続でロード結果を確認する {#validate-client}

{{< dbms_since "v9.0.0" >}}

同じユーザーでも物理接続 A と B の診断は独立しています。実行番号は接続内でのみ有効です。[列マッピング実習](/ja/dbms/sql/syntax/validate/#mapping)の ZZ_MAP と ZZ_SOURCE を使います。
いずれの例も `INVALID`、正常 1 件、拒否 2 件です。2 番目は ID の重複、3 番目は LABEL の長さ超過です。

{{< dbms-path "接続を返すまでの手順" "接続を取得" "検証を実行" "集計と詳細を取得" "診断をクリア" "接続を返却" >}}

通常の取り込み後は、直前の検証結果との混同を防ぐため[実行番号と実際の反映状態](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors)を照合します。
入力値の一部を確認したい場合は、検証前に[プレビュー](/ja/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)を有効にします。

| 操作 | 診断 |
|---|---|
| VALIDATE / ON ERROR IGNORE | エラー 0 件でも置き換え |
| SELECT, COMMIT, ROLLBACK | 保持 |
| 既定ロード、STOP、実行前の失敗 | 前の結果が残る場合あり |
| ユーザーや DB の変更、物理接続の切断、CLEAR_INSERT_ERRORS | 削除 |

### JDBC {#jdbc}

同じ `Connection` で `executeQuery` を使って要約 1 行を読み、結果を閉じてから詳細を照会します。Machbase 9.0 JDBC の内蔵プールは論理接続の返却時に診断を初期化します。
外部プールでは接続を返却する前に明示的に初期化してください。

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

### Python {#python}

```python
from contextlib import closing

# conn は接続済みの Machbase コネクションです。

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

### Go {#go}

`database/sql` では `db.Conn(ctx)` で接続を固定します。neo-client v1.8.4 は VALIDATE の結果列を直接認識できないので、実行後に同じ接続で診断ビューを照会してください。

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
