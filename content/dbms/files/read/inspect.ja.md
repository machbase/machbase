---
type: dbms
title: ファイル構造と出力列を確認する
weight: 20
toc: true
description: DESC で元の構造を調べ、選択したデータセットの SQL 列と利用できる操作を確認します。
nextstep: files/read/read-options
aliases:
  - /dbms/dfq/inspect/
  - /dbms-9.0/dfq/inspect/
---

{{< dbms_since "v9.0.0" >}}

1 台の機器が複数のセンサーの時系列を 1 つの HDF5 ファイルに記録したとします。まずファイル内で読み出す**対象**を選び、次に SQL で使う**列名と型**を確認します。
DB サーバーの `/srv/dfq` に[基本の実習ファイル](/assets/dbms/ja/9.0/dfq/samples.zip)を用意してください。

{{< dbms-path "READ の入力調査" "DESC で構造を確認" "target とパスを選択" "view=columns" "SELECT で値を確認" >}}

| 確認したい内容 | 調べる方法 | 次の操作 |
|---|---|---|
| ファイル内のどこを読むか | `DESC` または `mode=list` | 大文字と小文字を区別して名前をそのままコピー |
| 実際に返る列はどれか | `mode=inspect`, `view=columns` | 元の入力型と SQL の戻り値型を比較 |
| 期待した行がないのはなぜか | `mode=inspect`, `view=rejects` | [問題のあるレコード](/ja/dbms/files/read/troubleshooting/#csv-rejected-row)の開始行を確認 |

## DESC とヘルプ {#desc-and-help}

`DESC STAGE SYS.PLC_DATA` は登録と権限、`DESC '@SYS.PLC_DATA/'` は[一覧の 5 列](/ja/dbms/files/stage/listing/#describe)、`DESC '@SYS.PLC_DATA/part-01.csv'` は CSV 内の列を示します。ファイル内の照会対象には `mode=list` を使います。

共有ビューで DESCRIBE が返した SQL を実行するときは `@SYS.PLC_DATA/…` の所有者も残します。[ステージのパス解決](/ja/dbms/files/stage/#path)で所有者と名前の関係を確認できます。

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/arrays.npz';
DESC '/srv/dfq/sensor.h5';
DESC '/srv/dfq/lerobot/v30';
HELP READ;
HELP READ CSV;
HELP READ SQL;
```

HELP は machsql の静的なヘルプです。ファイルを開いて検査したり、サーバーの実際の対応状況を確認したりするものではありません。DESC はサーバーのファイルアクセス権とリーダーを使って実際の構造を読み込みます。
説明には FILE、SOURCE MAP、STRUCTURE、COLUMNS、HELP、NOTES などが表示されます。

```text
ファイルまたはデータセット
 ├─ NPZ: main.npy → array=main
 ├─ HDF5: /records → dataset=/records
 │         /table → group=/table
 └─ LeRobot: data → target=steps
              meta → target=episodes / tasks
              メディア参照 → target=media
```

LeRobot の `[reference; not opened]` はメディアファイルを開いて検証したことを示すものではありません。DESC はデータセットの宣言と、すでに開いたメタデータやデータファイルとの関係を示します。

| 入力元 | 構造内で探す値 | 選択後の実習 |
|---|---|---|
| `arrays.npz` | `main.npy` | [`array=main` で 1 つの配列を選択](/ja/dbms/files/read/formats/npz/#example-1) |
| `sensor.h5` | `/records` または `/table` | [データセットとグループの選択](/ja/dbms/files/read/formats/hdf5/) |
| `lerobot/v30` | `steps`, `episodes`, `tasks`, `media` | [ステップとメディア参照の確認](/ja/dbms/files/read/formats/lerobot/) |

## 目的別の調べ方 {#inspect-by-task}

| 目的 | 呼び出しオプション | 確認する内容 |
|---|---|---|
| 照会対象の一覧 | mode=list | 正確なターゲット ID、対応機能と理由 |
| 論理構造 | mode=schema | 元の型、フィールド、shape、SQL 表現 |
| SQL 結果の列 | mode=inspect, view=columns | COLUMN_NAME、SQL_TYPE、サイズ、NULLABLE |
| 宣言されたフィールドパス | mode=inspect, view=fields | 元のパス、対応状況、再取得用 SQL |
| 適用可能なオプション | mode=inspect, view=options | 既定値と許容値 |
| 有効な設定 | mode=inspect, view=option_values | 今回の呼び出しに適用する設定 |
| 読み取り診断 | mode=inspect, view=diagnostics | 非対応や部分的な探索の理由 |
| 取得できるターゲット | mode=inspect, view=targets | ターゲット名、種類、既定の対象かどうか |
| 操作ごとの対応状況 | mode=inspect, view=capabilities | 操作ごとの STATUS と非対応の理由 |
| ファイルの説明 | mode=inspect, view=describe | DESC と同じ内容を構造化して返す |
| 画面表示用の説明 | mode=inspect, view=describe_text | SOURCE MAP を含む説明テキスト 1 列 |
| 形式内部の構造 | mode=inspect, view=structure | 該当するリーダーが提供する内部構造全体 |
| スキップした行 | mode=inspect, view=rejects | `on_error=skip`で除外した行と理由 |
| 参照先の再取得操作 | mode=inspect, view=ref_operations | `_REFS`でできる操作と SQL 例 |

形式固有のビューもあります。NPZ では `view=arrays` で配列一覧、HDF5 では `view=datasets` でデータセットとグループの一覧を確認します。

形式ごとに使えるビューと操作は異なります。適用可能なオプションは `view=options`、操作ごとの対応状況は `view=capabilities` で確認してください。

```sql
SELECT * FROM READ('/srv/dfq/sensor.csv','mode=list');
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.csv',
 'mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
SELECT * FROM READ('/srv/dfq/arrays.npz','mode=inspect','view=arrays');
SELECT DATASET,KIND,DTYPE,SHAPE FROM READ('/srv/dfq/sensor.h5',
 'mode=inspect','view=datasets');
```

`mode=list` の `ROW_COUNT` が NULL なら、行数がまだ確定していない状態です。結果が空のときの 0 行と区別してください。

- READABLE と操作ごとの対応状況を併せて確認します。`unknown` を対応済みと解釈しないでください。
- 次の照会には一覧が返した target とパスをそのまま使います。名前の大小文字やスラッシュを任意に変えないでください。

## 選択したオプションで列を確認する {#check-columns-with-the-same-selection-options}

```sql
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.h5',
 'dataset=/records','mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
```

この結果は `/records` データセットが対象です。`group=/table` を選ぶとグループ直下のデータセットをそれぞれ列として読み込むため、結果の列が変わることがあります。
実際のクエリと同じ `target`、パス、`project.*`、`type.*` を維持して確認してください。

外側 SELECT の集約や式が作る列は、この方法では確認できません。JDBC のメタデータや `SQLDescribeCol`などのクライアント API を使います。

`view=structure` はリーダーが対応している場合だけ使えます。すべての形式に共通する構造照会ではありません。HDF5 の内部構造とファイル説明の違いは [HDF5](/ja/dbms/files/read/formats/hdf5/) を参照してください。
