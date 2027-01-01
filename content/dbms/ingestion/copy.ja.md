---
type: dbms
toc: true
title: ファイルをテーブルに直接取り込む
weight: 30
description: サーバー上のファイルから必要な列をそのまま取り込むには COPY FROM FILE を使います。
---

[PC ファイルの転送と取り込み](/ja/dbms/stage/transfer/#load) · PUT はファイルを保存します。VALIDATE COPY で検証し、COPY FROM FILE で取り込みます。

{{< dbms_since "v9.0.0" >}} Standard

## ファイルはどのマシンにあるか {#which-machine-holds-the-file}

| 方式 | ファイルを読む場所 | 結果 |
|---|---|---|
| READ | DB サーバー | SQL の結果として返す |
| COPY FROM FILE | DB サーバー | 格納先テーブルに行を追加 |
| machloader | コマンド実行ホスト | 接続先サーバーへ入力 |
| COPY TO FILE | DB サーバーが出力先にアクセス | クエリ結果をファイルに保存 |

開発用 PC にあるファイルは、サーバーの指定パスにも存在するか確認します。[ディレクトリとリモートアクセスの権限](/ja/dbms/files/read/operations/)は SQL テーブルの権限とは別に検査されます。

## 共有された場所から取り込む {#stage-input}

共有ファイルは[ステージ名と相対パス](/ja/dbms/stage/#path)で指定します。次の例は[実習用の PLC_HISTORY](/ja/dbms/stage/quick-start/#load) を使用します。すでに 3 行を取り込んだ場合は繰り返さないでください。

```sql
COPY PLC_HISTORY FROM FILE '@SYS.PLC_DATA/part-01.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.NAME=VARCHAR', 'type.TIME=DATETIME',
                 'type.VALUE=DOUBLE') BY NAME;
```

LOG・TAG・VOLATILE・LOOKUP・TRANSACTION の各テーブルの列型と制約が適用されます。[TRANSACTION で取り込み後に確認して確定する](/ja/dbms/stage/quick-start/#transaction)

## ヘッダーで列を対応付ける {#map-columns-by-header}

ファイルの先頭行が `humidity,temperature` で、テーブルが温度、湿度の順なら、位置で取り込むと湿度 65% を温度 65°C として保存するおそれがあります。数値型が同じためエラーにもなりません。

[実習ファイル](/assets/dbms/start/weather.csv)をサーバーの `/srv/dfq/weather.csv` に置きます。

```sql
CREATE LOG TABLE V2_WEATHER (temperature DOUBLE, humidity DOUBLE);
VALIDATE COPY V2_WEATHER
FROM FILE '/srv/dfq/weather.csv'
FORMAT CSV WITH ('header=true') BY NAME;
```

`VALID_ROWS=1`、`REJECTED_ROWS=0` を確認します。検証では書き込みません。次の文で実際に取り込み、結果を照会します。

```sql
COPY V2_WEATHER FROM FILE '/srv/dfq/weather.csv'
FORMAT CSV WITH ('header=true') BY NAME;
SELECT temperature, humidity FROM V2_WEATHER;
```

| temperature | humidity |
|---:|---:|
| 23 | 65 |

ヘッダーがなければ格納先の列をファイル順に列挙します。`BY NAME` と格納先の列リストは併用できません。実習後は自分で作成したテーブルだけを削除します。

```sql
DROP TABLE V2_WEATHER;
```

[ファイル取込の構文図](/ja/dbms/sql/syntax/copy-syntax/#copy-from) · [複数入力](/ja/dbms/files/read/multiple-files/)

## STAGE → TRANSACTION {#stage-load}

[共有ファイルの検証](/ja/dbms/stage/internal/#load)では `@REPORTS/part-01.csv` を取り込みます。個人の原本では検証と取り込みの両方に `@~/archive/part-01.csv` を指定します。COPY 前に対象が空か確認します。
