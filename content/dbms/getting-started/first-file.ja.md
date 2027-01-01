---
type: dbms
toc: true
title: テーブルを作らずに初めての CSV を照会する
weight: 34
description: データを取り込む前に、ファイルの列、数値型、抽出結果を確認します。
nextstep: ingestion/validate-load
---

{{< dbms_since "v9.0.0" >}} この実習では Standard Edition と DB サーバーが読み取れる CSV ファイルを使います。

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/)

サーバーにファイルを置けない場合は[個人領域で CSV を作成](/ja/dbms/stage/first/)できます。

## 1. サーバーにファイルを用意する {#1-prepare-the-file-on-the-server}

[小さな CSV ファイル](/assets/dbms/start/sensor.csv)をダウンロードし、サーバーから読み取れる場所に置いてください。`/srv/dfq/sensor.csv` は **DB サーバー側**のパスです。SQL クライアントが別のマシンにある場合、クライアントのダウンロードフォルダーはサーバーから見えません。[読み取り権限](/ja/dbms/files/read/operations/#load-access)も確認します。

```csv
id,v,label,day
1,10,sensor-1,2026-11-01
2,20,sensor-2,2026-11-01
3,30,sensor-3,2026-11-01
4,40,sensor-4,2026-11-01
5,50,sensor-5,2026-11-01
```

## 2. 値が 30 以上の行を選択する {#2-select-rows-with-values-of-30-or-higher}

[実行用 SQL](/assets/dbms/start/first-file.sql) のパスを実際のファイルに合わせて変更してください。

```sql
SELECT id, v
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30
ORDER BY id;
```

| id | v |
|---:|---:|
| 3 | 30 |
| 4 | 40 |
| 5 | 50 |

`header=true` は先頭行を列名として読み取ります。`type.v=LONG` で数値として比較します。既存のテーブルには行を追加しません。

## 次のステップ {#next-steps}

| 目的 | 次の文書 |
|---|---|
| ファイルを引き続き照会する | [複数のファイルとパス](/ja/dbms/files/read/multiple-files/) |
| 不正なレコードを見つけて修正する | [取込前の検証](/ja/dbms/ingestion/validate-load/) |
| テーブルに取り込む | [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from) |
| 結果を別の形式で保存する | [ファイル形式の変換](/ja/dbms/files/export/conversion/) |
