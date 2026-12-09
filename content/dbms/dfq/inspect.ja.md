---
type: docs
title: '12.2 ファイル構造と列の確認'
weight: 20
toc: true
aliases:
  - /dbms-8.9/dfq/inspect/
---

{{< dbms_since "v8.9.0" >}}

初めて受け取ったファイルは、内部の対象と実際に返す列を先に確認します。

## DESCとヘルプ

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/arrays.npz';
DESC '/srv/dfq/sensor.h5';
DESC '/srv/dfq/lerobot/v30';
HELP READ;
HELP READ CSV;
HELP READ SQL;
```

HELPはmachsqlの静的ヘルプです。ファイルを開いて検査しないため、サーバーの実際の
対応状況は別途確認します。DESCはサーバーのファイルアクセス権限とreaderを使って
構造を読み取ります。FILE、SOURCE MAP、STRUCTURE、COLUMNS、HELP、NOTESなどを表示します。

```text
ファイル/データセット
 ├─ NPZ: main.npy → array=main
 ├─ HDF5: /records → dataset=/records
 │         /table → group=/table
 └─ LeRobot: data → target=steps
              meta → target=episodes / tasks
              メディア参照 → target=media
```

LeRobotの`[reference; not opened]`は、メディアファイルを実際に開いて確認したことを
表しません。DESCはdatasetの宣言と、すでに開いたmetadata/dataの関連を表示します。

## 目的に応じた探索

| 目的 | 呼び出しオプション | 確認する内容 |
|---|---|---|
| 照会対象の一覧 | mode=list | 正確なtarget ID、capabilityと理由 |
| 論理構造 | mode=schema | 元の型、フィールド、shape、SQL表現 |
| SQL結果の列 | mode=inspect, view=columns | COLUMN_NAME、SQL_TYPE、サイズ、NULLABLE |
| 宣言されたフィールドパス | mode=inspect, view=fields | 元のパス、対応状況、再照会SQL |
| 適用可能なオプション | mode=inspect, view=options | 既定値と許容値 |
| 有効な設定 | mode=inspect, view=option_values | 今回の呼び出しに適用する設定 |
| 読み取り診断 | mode=inspect, view=diagnostics | 非対応や部分探索の理由 |
| 返却できるtarget | mode=inspect, view=targets | target名、種類、既定の対象かどうか |
| 操作ごとの対応状況 | mode=inspect, view=capabilities | 操作ごとのSTATUSと非対応理由 |
| ファイルの説明 | mode=inspect, view=describe | DESCと同じ内容を構造化して返す |
| 表示用の説明 | mode=inspect, view=describe_text | SOURCE MAPを含む説明テキスト1列 |
| 形式内部の構造 | mode=inspect, view=structure | readerが提供する内部構造全体 |
| スキップした行 | mode=inspect, view=rejects | `on_error=skip`で除外した行と理由 |
| 参照から再照会する操作 | mode=inspect, view=ref_operations | `_REFS`でできる操作とSQL例 |

形式固有のviewもあります。NPZでは`view=arrays`で配列一覧、HDF5では`view=datasets`で
datasetとgroupの一覧を確認します。

使えるviewと操作は形式ごとに異なります。適用可能なオプションは`view=options`、
操作ごとの対応状況は`view=capabilities`で確認してください。

```sql
SELECT * FROM READ('/srv/dfq/sensor.csv','mode=list');
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.csv',
 'mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
SELECT * FROM READ('/srv/dfq/arrays.npz','mode=inspect','view=arrays');
SELECT DATASET,KIND,DTYPE,SHAPE FROM READ('/srv/dfq/sensor.h5',
 'mode=inspect','view=datasets');
```

`mode=list`の`ROW_COUNT`がNULLなら、行数を短時間では確定できなかったことを表します。
データが0行であることを意味しません。

- READABLEと操作ごとのcapabilityを合わせて確認し、`unknown`を対応済みと解釈しないでください。
- 次の照会には一覧が返したtargetとパスをそのまま使います。名前の大小文字やスラッシュを
  任意に変えないでください。

## 選択したオプションで列を確認する

```sql
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.h5',
 'dataset=/records','mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
```

既定targetと自分で選んだtargetでは列が異なる場合があります。結果列を一致させるには、
projection、名前、型、targetを**実際の照会と同じ設定**にします。

外側SELECTの集約や式が作る列は、この方法では確認できません。JDBCのメタデータや
`SQLDescribeCol`などのクライアントAPIを使います。

`view=structure`はreaderが提供する場合に使えます。すべての形式に共通する構造照会として
使わないでください。HDF5の内部構造とファイル説明の違いは、
[HDF5](../formats/hdf5/)で説明します。
