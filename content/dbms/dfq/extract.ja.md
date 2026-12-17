---
type: docs
title: '12.5 構造化した値と原文の抽出'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfq/extract/
---

{{< dbms_since "v9.0.0" >}}

出力列を構成することと、元の構造・バイトを保持することは別の作業です。

| 選択方法 | 結果 |
|---|---|
| columns=native | SQL型の通常の列 |
| columns=envelope | _ROW、DATA、_META、_REFSなどの構造と参照 |
| project.key=id | 元のidをkeyとして選び、データ出力を構成 |
| column.copy=data.id | 既存出力の後に元のidを追加 |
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

projectとcolumnは元の論理行のパスを使います。columnが別のproject別名を再参照する
という意味ではありません。メタデータ列の型は固定です。変える場合は外側SELECTで
CASTします。meta.source、meta.row、meta.csv.start_line、MCAPの記録・発行時刻は、
各readerの対応を確認してください。

## 同じメッセージを4通りで読む {#binary-or-raw}

[実習ファイル](../#binary-lab) `frame.mcap` の先頭メッセージは `uint8[] data` を1つ持ちます。計算には数値配列、バイトの保存には BINARY を選びます。

| 目的 | オプション | 先頭行 |
|---|---|---|
| 内容確認 | 型を省略 | TEXT `[255,216,255,224]` |
| 要素の計算 | `type.d=DOUBLE[16]` | 4要素 |
| フィールド保存 | `type.d=BINARY` または `VARBINARY` | `FFD8FFE0` (4バイト) |
| メッセージ解析 | `mode=raw`、`raw.representation=message_bytes` | 12バイト |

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

`00010000 04000000 FFD8FFE0` の先頭4バイトは CDR ヘッダー、次の4バイトは要素数、末尾4バイトは `data` です。ファイル全体には次の `stored`
チャンクを使います。

## 原文表現を選ぶ

| 表現 | 返すバイト |
|---|---|
| stored | 保存ファイルの元のバイト。外部圧縮の展開前 |
| canonical_json | 選択した論理値の正規JSON UTF-8 |
| utf8_text | 対応する文字列をデコードしたUTF-8 |
| numpy_bytes | 対応するNumPy選択値の元の配列表現 |
| hdf5_bytes | 対応するHDF5選択値のバイト |
| message_bytes | 選択したMCAPメッセージのシリアライズ済みpayload |
| payload_bytes | MCAPのスキーマ・添付などの元データ |

すべてのtarget・fieldにすべての表現を適用できるわけではありません。形式ごとの
capabilityと例を確認してください。

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.csv','mode=raw','raw.chunk_bytes=16')
ORDER BY _OFFSET;
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT
FROM READ('/srv/dfq/sensor.mcap','target=messages','row=0','mode=raw',
 'raw.representation=message_bytes','raw.chunk_bytes=16') ORDER BY _OFFSET;
```

_CONTENTはBINARYです。画面のhex表示と元のバイトを区別してください。
source、target、snapshot、mapping、_META.identity.parent_keyごとに分け、
_OFFSET順で結合します。異なる親のチャンクを混ぜないでください。
_OFFSETは返却バイト列内の位置で、元ファイルの物理offsetとは限りません。
チャンク境界が変わっても、親キーとチャンク位置の役割を区別します。

## 参照と大きなメタデータの再照会

大きな値の_REFS、inspectのreferences/ref_operations/ref_argumentsを確認し、
提供された再照会引数またはSQLを使います。tokenを独自に組み立てたり、別のファイルや
ユーザーで再利用したりしないでください。read-contextアドレスはダウンロードURLではなく、
サーバー、DB、原本に依存します。再照会には原本revisionとmappingの検査が適用される
場合があり、SYS専用の境界も維持します。

nativeのNULL、実際の空の値、MISSING、REFERENCEはそれぞれ意味が異なります。
DATA、値ノード、型メタデータを合わせて確認します。正規JSONに変換した値は、
元ファイルの引用符、空白、配列padding、数値のビット表現を再現するものではありません。
バイトを保持するには、対応する原文表現を使います。
