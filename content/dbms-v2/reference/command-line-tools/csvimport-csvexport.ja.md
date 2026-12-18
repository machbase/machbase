---
type: dbms-v2
title: "csvimport / csvexport"
description: "CSV をテーブルに追加するときやローカルファイルに出力するときのファイルの場所、ヘッダー、列順を確認します。"
nextstep: reference/command-line-tools/machloader
weight: 40
toc: true
original: /ja/dbms/reference/command-line-tools/csvimport-csvexport/
---

{{< dbms_since >}}

この 2 つのツールで [machloader](/ja/dbms-v2/reference/command-line-tools/machloader/) の CSV 操作を簡単に実行できます。**ファイルパスはコマンドを実行するマシンが基準です。** リモート DB に接続しても `data.csv` はクライアントで探します。

| 目的 | 選択 | 注意事項 |
|---|---|---|
| 作成済みのテーブルに行を追加 | `csvimport` | 入力列の順序と型を照合 |
| ヘッダー付きのファイルをインポート | `csvimport -H` | 先頭行をデータから除外 |
| ヘッダー付きでエクスポート | `csvexport -H` | 先頭行に列名を出力 |
| 列定義や日付形式を維持 | [形式ファイルの使用](/ja/dbms-v2/reference/command-line-tools/machloader/#using-schema-files) | 同じスキーマで入出力 |
| サーバー上のファイルをロード前に検査 | [VALIDATE COPY](/ja/dbms-v2/ingestion/validate-load/) | 9.0 Standard ではサーバーにファイルの読み取り権限が必要 |

以下の例はそれぞれ独立しています。異なるコマンドで同じファイルを繰り返しインポートしないでください。`SYS` と `MANAGER` は初期の実習アカウントの例です。実環境では発行されたアカウントで接続します。

## csvimport {#csvimport}

CSV ファイルを Machbase テーブルにインポートします。

### オプション一覧 {#options}

| オプション | 説明 |
|------|------|
| `-t`, `--table=TABLE_NAME` | 対象テーブル名 |
| `-d`, `--data=DATA_FILE` | インポートする CSV ファイル名 |
| `-s`, `--server=SERVER` | サーバー IP アドレス（既定値 127.0.0.1） |
| `-P`, `--port=PORT` | サーバーのポート番号（既定値 5656） |
| `-u`, `--user=USER` | ユーザー名（既定値 SYS） |
| `-p`, `--password=PASSWORD` | ユーザーパスワード（既定値 MANAGER） |
| `-H` | CSV の先頭行をヘッダーとして扱い、取り込みから除外 |
| `-C` | テーブルがなければ自動作成（`-H` を併用するとヘッダーを列名として使用） |
| `-m`, `--mode=MODE` | インポートモード。`append`（既定）または `replace` |
| `-a`, `--atime` | `_ARRIVAL_TIME` 列を含める |
| `-F`, `--dateformat=DATEFORMAT` | datetime 列の日付形式 |
| `-l`, `--log=LOG_FILE` | 実行ログファイル |
| `-b`, `--bad=BAD_FILE` | 取り込みに失敗した行を記録する bad ファイル |
| `-I`, `--silent` | バナーと状態を表示せずに実行 |

### 基本的な使用方法 {#basic-usage}

ヘッダーのない CSV を既存テーブルに追加します。`table_name` と `data.csv` を実際のテーブル名とファイルパスに置き換えてください。

```bash
csvimport -t table_name -d data.csv
```

次の 2 つは同じ入力を位置引数で指定する方法です。どちらか一方だけを使います。

```bash
csvimport table_name data.csv
csvimport data.csv table_name
```

### ヘッダー行の処理 {#header-handling}

ファイルの先頭に列名があれば `-H` を指定します。たとえば、次のファイルのデータは 2 行です。

```csv
id,label
1,pump
2,fan
```

既存テーブルの `ID` と `LABEL` がこの順に並んでいるか確認してください。`-H` は先頭レコードを読み飛ばすだけで、名前に合わせて並べ替える機能はありません。列順が違う場合は [BY NAME](/ja/dbms-v2/sql/syntax/validate/#mapping) を検討してください。

```bash
csvimport -t table_name -d data.csv -H
```

### テーブルの自動作成 {#automatic-table-creation}

新しいテーブルを作成してよい場合に限り `-C` を使います。ヘッダーのないファイルとあるファイルの例をそれぞれ示します。

```bash
# 列名をc0、c1、...として自動生成
csvimport -t table_name -d data.csv -C

# CSV ヘッダーを列名として使用
csvimport -t table_with_header -d data.csv -C -H
```

上の例では LOG テーブルを作成し、すべての列を `VARCHAR(32767)` にします。ID や測定値に数値計算が必要な場合は、目的の型であらかじめテーブルを作成してください。

### replace モード {#replace-mode}

**既存データを先に空にする操作です。** 行の追加を続けるなら、既定の `append` を使います。置き換えが必要であれば、対象を復元できるバックアップがあり、元ファイルに誤りがないことを確認します。重複行を数件直すために `replace` でファイル全体を再投入すると、既存の記録を失う場合があります。

```bash
csvimport -t table_name -d data.csv -m replace
```

### サーバー接続情報の指定 {#specifying-a-server-connection}

```bash
csvimport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t sensor_data -d data.csv
```

## csvexport {#csvexport}

テーブルをクライアントの CSV ファイルにエクスポートします。入力ファイルと異なる名前を使い、出力先の書き込み権限と空き容量を確認してください。

### オプション一覧 {#options-2}

| オプション | 説明 |
|------|------|
| `-t`, `--table=TABLE_NAME` | エクスポートするテーブル名 |
| `-d`, `--data=DATA_FILE` | 保存する CSV ファイル名 |
| `-s`, `--server=SERVER` | サーバー IP アドレス（既定値 127.0.0.1） |
| `-P`, `--port=PORT` | サーバーのポート番号（既定値 5656） |
| `-u`, `--user=USER` | ユーザー名（既定値 SYS） |
| `-p`, `--password=PASSWORD` | ユーザーパスワード（既定値 MANAGER） |
| `-H` | 列名を CSV ヘッダーとして生成 |
| `-a`, `--atime` | `_ARRIVAL_TIME` 列を含める |
| `-F`, `--dateformat=DATEFORMAT` | datetime 列の日付形式 |
| `-l`, `--log=LOG_FILE` | 実行ログファイル |
| `-I`, `--silent` | バナーと状態を表示せずに実行 |

### 基本的な使用方法 {#basic-usage-2}

```bash
csvexport -t table_name -d output.csv
```

オプションなしで引数だけでも実行できます。

```bash
csvexport table_name output.csv
csvexport output.csv table_name
```

### ヘッダーを含むエクスポート {#exporting-with-a-header}

列名を CSV ファイルの先頭行（ヘッダー）として出力します。

```bash
csvexport -t table_name -d output.csv -H
```

### `_ARRIVAL_TIME` を含むエクスポート {#exporting-arrival-time}

```bash
csvexport -t table_name -d output.csv -a
```

## 使用例 {#examples}

ヘッダーの有無に合わせてインポート方法を選びます。追加する場合は、先に対象テーブルの既存行数を記録してください。

```bash
# 基本的なインポート
csvimport -t sensor_data -d sensor_20240101.csv
```

```bash
# ヘッダー付きCSVのインポート
csvimport -t sensor_data -d sensor_20240101.csv -H

# 全データのエクスポート（ヘッダーを含む）
csvexport -t sensor_data -d export_20240101.csv -H

# ログファイルを指定してインポート
csvimport -t sensor_data -d data.csv -H \
    -l import.log -b import.bad

# リモートサーバーからエクスポート
csvexport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t sensor_data -d remote_export.csv -H -a
```


## 結果の確認 {#verify-results}

- 空のテーブルに上記の `id,label` ファイルを正常に取り込めた場合、結果は **2 行** です。
- 失敗があれば、先に `-l` のログと `-b` ファイルを確認し、保存済みの行を区別してから再処理します。
- エクスポート先ではヘッダーの有無とデータ行数を照合します。`-H` で作られた先頭行は測定値の 1 件に数えません。
