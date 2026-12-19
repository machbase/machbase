---
type: dbms
title: ネストしたフィールドと元のバイト列を取り出す
weight: 50
toc: true
description: 必要なフィールドだけで計算したり、画像 1 枚とメッセージ全体をそれぞれの形式で取り出したりします。
nextstep: files/read/clients
aliases:
  - /dbms/dfq/extract/
  - /dbms-9.0/dfq/extract/
---

{{< dbms_since "v9.0.0" >}}

カメラメッセージに含まれる画像とメッセージ全体では、バイト数が異なります。集計には必要な列だけを選び、ファイルを復元するには画像フィールドとメッセージ全体のどちらが必要かを決めます。

{{< dbms-path "フィールドから原文まで" "ファイル" "メッセージ 1 件" "data フィールド" "バイト列または配列" >}}

## 入れ子の JSON から必要な値だけを取り出す {#projection}

[センサーのサンプル](/assets/dbms/ja/9.0/dfq/samples.zip)の `sensor.json` には ID、位置オブジェクト `pose`、配列 `items` が含まれます。`columns=native` は通常の SQL 列を返し、`columns=envelope` は構造と元データの参照も返します。

| 選択方法 | 結果 |
|---|---|
| columns=native | 通常の SQL 型の列 |
| columns=envelope | _ROW、DATA、_META、_REFS などの構造と参照 |
| project.key=id | 元の id を key という名前で選択し、ペイロードを構成 |
| column.copy=data.id | 既存出力の後に元の id を追加 |
| column.pos=meta.row | 元の親行の番号を追加 |

```sql
SELECT key,x FROM READ('/srv/dfq/sensor.json',
 'project.key=id','project.x=pose.x','type.key=LONG');
SELECT key,pos FROM READ('/srv/dfq/sensor.json',
 'project.key=id','column.pos=meta.row');
SELECT DATA FROM READ('/srv/dfq/sensor.json','columns=envelope',
 'target=rows','row=0','field=pose');
SELECT * FROM READ('/srv/dfq/sensor.json','mode=elements',
 'target=rows','row=0','field=items');
```

| 上の例 | 読み取る単位 |
|---|---|
| `project.key=id` と `project.x=pose.x` | 元のオブジェクトごとの ID と位置の x 座標 |
| `column.pos=meta.row` | 選択した ID と元データの行番号 |
| `columns=envelope` と `field=pose` | 先頭行の位置オブジェクト |
| `mode=elements` と `field=items` | 先頭行の配列要素ごとの結果 |

project と column は元の論理行のパスを使います。column がほかの project の別名を参照することはありません。メタデータ列の型は固定のため、変換する場合は外側の SELECT で CAST を使います。
meta.source、meta.row、meta.csv.start_line、MCAP の記録時刻と発行時刻は各リーダーが対応しているかを確認してください。

## 同じメッセージを 4 通りの方法で読む {#binary-or-raw}

[実習ファイル](/ja/dbms/files/read/#binary-lab) `frame.mcap` の最初のメッセージには `uint8[] data` フィールドが 1 つあります。
要素の計算には数値配列として、ファイルに保存するときは BINARY として読み込みます。

| 目的 | オプション | 先頭行 |
|---|---|---|
| 内容確認 | 型を省略 | TEXT `[255,216,255,224]` |
| 要素ごとの計算 | `type.d=DOUBLE[16]` | 4 要素 |
| フィールド保存 | `type.d=BINARY` または `VARBINARY` | `FFD8FFE0` (4 バイト) |
| メッセージ解析 | `mode=raw`, `raw.representation=message_bytes` | 12 バイト |

```sql
SELECT LENGTH(d) AS bytes, TO_HEX(d) AS hex_value
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=VARBINARY'
)
LIMIT 1;

SELECT _OFFSET, _LENGTH, TO_HEX(_CONTENT) AS hex_value
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'target=messages', 'row=0', 'mode=raw',
    'raw.representation=message_bytes', 'raw.chunk_bytes=16'
)
ORDER BY _OFFSET;
```

最初のメッセージの構造は次のとおりです。`message_bytes` は 3 区間を合わせた 12 バイトです。

| 開始位置 | 16 進数 | 意味 |
|---:|---|---|
| 0 | `00010000` | CDR ヘッダー |
| 4 | `04000000` | 要素数 4 |
| 8 | `FFD8FFE0` | `data` のみを BINARY として読み込んだ結果 |

この 4 バイトは実習用のデータです。開ける画像は [`robot.mcap` から実際の JPEG・PNG を抽出する手順](/ja/dbms/files/read/clients/#save-images)を参照してください。
ファイル全体が必要な場合は、次の節の `stored` チャンクを使います。

## 元データの取得形式を選ぶ {#choose-a-raw-representation}

| 表現 | 返すバイト |
|---|---|
| stored | 保存ファイルの元のバイト。外部圧縮の展開前 |
| canonical_json | 選択した論理値の正規 JSON を UTF-8 で表したバイト列 |
| utf8_text | 対応する文字列をデコードした UTF-8 |
| numpy_bytes | 対応する NumPy 選択値の元の配列表現 |
| hdf5_bytes | 対応する HDF5 選択値のバイト |
| message_bytes | 選択した MCAP メッセージのシリアライズ済み payload |
| payload_bytes | MCAP スキーマ、添付ファイルなどの元データ |

表現ごとに適用できる target と field が異なります。ファイル形式ごとの対応機能と例を確認します。

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.csv','mode=raw','raw.chunk_bytes=16')
ORDER BY _OFFSET;
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.mcap','target=messages','row=0','mode=raw',
 'raw.representation=message_bytes','raw.chunk_bytes=16') ORDER BY _OFFSET;
```

_CONTENT は BINARY です。画面の 16 進表示と元のバイト列を区別してください。source、target、snapshot、mapping、_META.identity.parent_key ごとに分け、_OFFSET 順に連結します。
異なる親のチャンクを混ぜないでください。_OFFSET は返されたバイト列内の位置で、元ファイルの物理オフセットとは限りません。チャンク境界が変わっても、親キーとチャンク位置の役割は別です。

## 形式不明の 2 ファイルをバイト列として読む {#raw-list}

同じセンサーから取得したバイナリファイル 2 個について、各ファイルの最終チャンクを数えます。この例のファイルは既知の形式として認識されないため、形式を省略したデフォルトのクエリでは RAW として読み込まれます。
形式やオプションを明示すると解析時にエラーが出る場合があります。格納された物理バイト列が必要なら `mode=raw` を指定します。

以下の実習はサーバーのローカルパスまたは `file` URI だけを使います。1 つのリストでは同じ方式で指定してください。リモートファイルを物理 RAW として読み込むときはファイル別に要求します。

### ファイルの準備 {#prepare-the-files}

実習サーバーの空のディレクトリで次の Python コードを 1 回実行します。既存ファイルは上書きしません。

```python
from pathlib import Path

for name in ("part-a.bin", "part-b.bin"):
    with Path(name).open("xb") as out:
        out.write(bytes(range(256)) * 31)
```

`/srv/dfq/` を上でファイルを作成したディレクトリに変更します。両方の文で結果は同じです。

```sql
SELECT COUNT(*), SUM(_LENGTH), SUM(_LAST)
FROM READ('/srv/dfq/part-a.bin', '/srv/dfq/part-b.bin');

SELECT COUNT(*), SUM(_LENGTH), SUM(_LAST)
FROM READ('sources=file:///srv/dfq/part-a.bin,file:///srv/dfq/part-b.bin',
          'mode=raw');
```

| チャンク数 | 総バイト数 | ファイルごとの最終チャンクの合計数 |
|---:|---:|---:|
| 2 | 15,872 | 2 |

1 ファイルは 256 × 31 = 7,936 バイトで、この例ではファイルごとに 1 チャンクを返します。ファイルが大きい場合や `raw.chunk_bytes` が小さい場合、1 ファイルが複数行に分かれます。
最後のチャンクは各ファイルに 1 つなので `SUM(_LAST)` で両方の終端を確認できます。`_OFFSET` はファイルごとに 0 から始まります。
バイト列をつなぐ場合は `_SOURCE` でファイルを区別し、同じファイル内で `_OFFSET` 順に結合します。

## 参照と大きなメタデータの再取得 {#use-references-to-retrieve-large-metadata}

大きな値の _REFS と inspect の references、ref_operations、ref_arguments を確認し、提供された再取得用の引数または SQL を使います。
自分でトークンを組み立てたり、別のファイルやユーザーで再利用したりしないでください。read-context のアドレスはサーバー、DB、元データに依存し、ダウンロード用 URL としては使えません。
参照の再取得時には元データのリビジョンとマッピングの検査が適用されることがあり、SYS 専用の制限も維持されます。

native の NULL、実際の空の値、MISSING、REFERENCE はそれぞれ意味が異なります。DATA と値ノード、型のメタデータを一緒に確認してください。
正規 JSON はファイルの元の引用符、空白、配列のパディング、数値のビット表現を再現しません。正確なバイト列が必要な場合は対応する元データの表現を使います。
