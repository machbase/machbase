---
type: dbms-v2
title: "tagmetaimport"
description: "複数のセンサーの名前と単位を事前に登録し、重複入力と既存の値の変更を区別します。"
nextstep: tables/tag/tagmetaimport
weight: 50
toc: true
original: /ja/dbms/reference/command-line-tools/tagmetaimport/
---

{{< dbms_since >}}

タグ名、単位、設置場所を CSV からあらかじめ登録します。センサーの時刻と測定値は別の入力手順で扱います。登録済みタグの属性については[メタデータの変更](/ja/dbms-v2/tables/tag/tag-metadata/)を参照してください。

| 区分 | 例で使う名前 | 用途 |
|---|---|---|
| SQL で使う論理 TAG テーブル | `meta_demo_tag` | テーブル定義、メタデータの照会と変更 |
| `tagmetaimport -t` に渡す対象 | `_META_DEMO_TAG_META` | メタデータの入力先を指定 |
| 実行するマシン上の入力ファイル | `tag_meta.csv` | 名前、単位、設置場所の順に記載 |

元のテーブルが `sensor_tag` なら、ツールに指定する対象は `_SENSOR_TAG_META` です。以下は別の実習で作成したテーブルと混同しないように `meta_demo_tag` を使います。実際のテーブル名を変えた場合は、`-t` に渡す名前も変更してください。

元データの行を追加するツールです。既存タグを自動更新することはありません。ファイル全体を単一トランザクションで確定するわけではないため、途中でエラーになっても先に成功した行が残ることがあります。

## オプション一覧 {#options}

```bash
tagmetaimport -h
```

| オプション | 説明 |
|------|------|
| `-s`, `--server=SERVER` | サーバー IP アドレス（既定値 127.0.0.1） |
| `-P`, `--port=PORT` | サーバーのポート番号（既定値 5656） |
| `-u`, `--user=USER` | ユーザー名（既定値 SYS） |
| `-p`, `--password=PASSWORD` | ユーザーパスワード（既定値 MANAGER） |
| `-t`, `--table=TABLE_NAME` | メタデータ格納テーブル名。論理テーブル meta_demo_tag には _META_DEMO_TAG_META を指定 |
| `-d`, `--data=DATA_FILE` | メタデータ CSV ファイルのパス |
| `-l`, `--log=LOG_FILE` | ログファイルのパス |
| `-b`, `--bad=BAD_FILE` | 取り込みに失敗したレコードを保存するファイルのパス |
| `-H`, `--header` | CSV の先頭行をヘッダーとして扱う |
| `-D`, `--delimiter=DELIMITER` | フィールド区切り文字（既定値 `,`） |
| `-E`, `--encoding=CHARSET` | ファイルの文字コード（既定値 UTF8） |
| `-I`, `--silent` | 進行状況の出力を削減。完了サマリーで成功・失敗件数を確認 |
| `-h`, `--help` | オプション一覧を表示 |

## 入力ファイル形式 {#input-file-format}

メタデータ CSV ファイルは、TAG テーブルのメタデータ列の順序に合わせて作成します。

新しい実習用データベースで、最初に次のテーブルを作成します。同名のテーブルがある場合は、既存テーブルを変更せず、実習で使う名前をすべて別名に変更してください。

```sql
CREATE TAG TABLE meta_demo_tag (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE      SUMMARIZED
) METADATA (
    unit   VARCHAR(32),
    location VARCHAR(128)
);
```

作成後は同じ所有者で `machsql` に接続し、`DESC meta_demo_tag;` で `UNIT` と `LOCATION` があるか確認します。`ERR-02024` はすでに同名のテーブルがあるという意味です。このとき作成を飛ばして続けると、メタデータ列がなく `ERR-02030` が発生する場合があります。先に既存の列と列順を確認してください。

次のようにヘッダー付きの `tag_meta.csv` を保存します。データ行は 4 行です。

```
name,unit,location
sensor_001,celsius,Building-A Floor-1
sensor_002,celsius,Building-A Floor-2
sensor_003,bar,Boiler-Room
sensor_004,rpm,Motor-Section
```

ヘッダーなしで使う場合は、以下の内容で `tag_meta_no_header.csv` を用意します。前のファイルとタグ名が重なるので、片方だけを選んでください。

```
sensor_001,celsius,Building-A Floor-1
sensor_002,celsius,Building-A Floor-2
```

## 使用例 {#examples}

OS のシェルで、ファイル形式と接続先サーバーに合うコマンドを以下から **1 つだけ** 選んで実行します。SQL を実行したサーバー、データベース、所有者とツールの接続先が一致することを確認してください。

以下の `SYS` と `MANAGER` は初期の実習環境の例です。運用環境の実際のパスワードをコマンド履歴に残さないでください。

### 基本的なインポート {#basic-import}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta_no_header.csv
```

ヘッダーがないので `-H` を指定しません。上の例では入力対象は 2 行です。

### ヘッダー付き CSV ファイルのインポート {#importing-csv-with-a-header}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.csv -H
```

ここでは `-H` でヘッダー行を除きます。同じ名前のない空の対象なら、期待結果は成功 4 件、失敗 0 件です。以下は、入力環境が異なる場合に選ぶオプションの例です。

### リモートサーバーへのインポート {#importing-to-a-remote-server}

```bash
tagmetaimport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.csv -H
```

### タブ区切りファイル {#tab-delimited-files}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.tsv -D '\t' -H
```

### MS949 で保存したファイル {#file-encoded-in-ms949}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta_kr.csv -E MS949 -H
```

## 動作 {#behavior}

- `-t` は論理 TAG 名を METADATA の対象名に自動変換しません。論理テーブル meta_demo_tag の対象は `_META_DEMO_TAG_META` です。この名前はツールの入力先の指定にだけ使います。
- 既存のタグ名は通常の METADATA INSERT でエラーになります。失敗件数と bad/log ファイルで確認します。
- 測定値が先に到着し、その名前がすでに登録されていれば、メタデータを変更する SQL を選んでください。
- 少数の新しいタグなら、`machsql` で論理 TAG テーブルに `INSERT ... METADATA` を使って入力できます。

```sql
-- machsqlでメタデータを直接挿入
INSERT INTO meta_demo_tag METADATA (name, unit, location)
VALUES ('sensor_005', 'volt', 'Panel-Room');
```

## 入力結果の確認 {#check-import-results}

1. コマンドの完了時に、成功件数と失敗件数の合計をヘッダーを除いた入力行数と照合します。
2. 重複があった場合は、`-l` と `-b` で記録したファイルから該当する名前を確認します。元データ全体を再投入しないでください。
3. 実際に登録されたタグと列の値は[メタデータの照会](/ja/dbms-v2/tables/tag/tagmetaimport/)手順で確認します。

## 注意事項 {#notes}

- 事前に TAG テーブルを作成してください。
- CSV ファイルの列順序は TAG テーブルのメタデータ列の順序に合わせてください。
- `BASETIME` 列（`time`）と `SUMMARIZED` 列（`value`）はメタデータファイルに含めません。

既存値の変更には `UPDATE meta_demo_tag METADATA ...` または明示的な SQL UPSERT を使います。実習後は自分で作成した論理テーブルだけを片付けます。`-t` に指定した内部名でテーブルを削除しないでください。新規入力と再入力時の失敗を再現する例は[メタデータの一括登録](/ja/dbms-v2/tables/tag/tagmetaimport/)を参照してください。`_LAST_UPDATE_TIME` は、新しいメタデータの入力時と実際に値が変わったときにサーバーが管理します。
