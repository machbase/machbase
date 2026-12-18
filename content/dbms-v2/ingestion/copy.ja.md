---
type: dbms-v2
toc: true
title: ファイルをテーブルに直接取り込む
weight: 30
description: サーバー上のファイルから必要な列をそのまま取り込むには COPY FROM FILE を使います。
---

{{< dbms_since "v9.0.0" >}} Standard

## ファイルはどのマシンにあるか {#which-machine-holds-the-file}

| 方式 | ファイルを読む場所 | 結果 |
|---|---|---|
| READ | DB サーバー | SQL の結果として返す |
| COPY FROM FILE | DB サーバー | 格納先テーブルに行を追加 |
| machloader | コマンド実行ホスト | 接続先サーバーへ入力 |
| COPY TO FILE | DB サーバーが出力先にアクセス | クエリ結果をファイルに保存 |

開発用 PC にあるファイルは、サーバーの指定パスにも存在するか確認します。[ディレクトリとリモートアクセスの権限](/ja/dbms-v2/files/read/operations/)は SQL テーブルの権限とは別に検査されます。

## ヘッダーで列を対応付ける {#map-columns-by-header}

ファイルの先頭行が `humidity,temperature` で、テーブルが温度、湿度の順なら、位置で取り込むと湿度 65% を温度 65°C として保存するおそれがあります。数値型が同じためエラーにもなりません。

[実習ファイル](/assets/dbms-v2/start/weather.csv)をサーバーの `/srv/dfq/weather.csv` に置きます。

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

[ファイル取込の構文図](/ja/dbms-v2/sql/syntax/copy-syntax/#copy-from) · [複数入力](/ja/dbms-v2/files/read/multiple-files/)
