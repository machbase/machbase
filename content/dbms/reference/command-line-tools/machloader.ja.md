---
type: dbms
title: "machloader"
description: "クライアント上のファイルと DB テーブルの間でデータを移し、失敗した行を確認します。"
nextstep: troubleshooting/item
weight: 30
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/machloader/
---

{{< dbms_since >}}

`machloader` を実行する **クライアント上のファイル** をインポートしたり、そこにデータをエクスポートしたりします。DB サーバーが直接読み取れるファイルは、9.0 Standard の [VALIDATE COPY](/ja/dbms/ingestion/validate-load/) でテーブルを変更する前に検査することもできます。

| 操作 | 選択するオプション | 結果の確認 |
|---|---|---|
| 既存テーブルに書き込む | `-i -t sensor_data -d data.csv` | 完了時の要約にある成功・失敗件数と実際に保存されたキー |
| 列名のヘッダーを 1 行読み飛ばす | 上記のコマンドに `-H` を追加 | 先頭のデータ行が欠けていないか確認 |
| データをエクスポートする | `-o -t sensor_data -d output.csv` | 生成したファイルの先頭行、列順、件数 |
| 形式ファイルを取得する | `-c -t sensor_data -f sensor_data.fmt` | 列名、型、時刻の精度 |
| 失敗行を記録する | 入力コマンドに `-l import.log -b import.bad` を追加 | ログの失敗件数と元の行を照合 |

以下から必要なコマンドを選んでください。**複数の例で同じ CSV を続けて入力すると、行が重複することがあります。** テーブルとファイルが実際の環境にあるか確認し、例のアドレス、アカウント、パスを置き換えます。

## オプション一覧 {#options}

```bash
machloader -h
```

| オプション | 説明 |
|------|------|
| `-s`, `--server=SERVER` | サーバー IP アドレス（既定値 127.0.0.1） |
| `-P`, `--port=PORT` | サーバーのポート番号（既定値 5656） |
| `-u`, `--user=USER` | ユーザー名（既定値 SYS） |
| `-p`, `--password=PASSWORD` | ユーザーパスワード（既定値 MANAGER） |
| `-i`, `--import` | インポートモード |
| `-o`, `--export` | エクスポートモード |
| `-c`, `--schema` | スキーマファイル生成モード |
| `-t`, `--table=TABLE_NAME` | 対象テーブル名 |
| `-f`, `--form=SCHEMA_FILE` | スキーマファイル名 |
| `-d`, `--data=DATA_FILE` | データファイル名 |
| `-m`, `--mode=MODE` | インポートモード。`append`（既定）または `replace` |
| `-H`, `--header` | ヘッダー行の有無。インポート時は先頭行をヘッダーとして扱い、エクスポート時は列名をヘッダーとして生成 |
| `-D`, `--delimiter=DELIMITER` | フィールド区切り文字（既定値 `,`） |
| `-n`, `--newline=NEWLINE` | レコード区切り文字（既定値 `\n`） |
| `-e`, `--enclosure=ENCLOSURE` | フィールドの囲み文字 |
| `-r`, `--format=FORMAT` | ファイル形式（既定値 csv） |
| `-E`, `--encoding=CHARSET` | ファイルエンコーディング。UTF8（デフォルト）、ASCII、MS949、KSC5601、EUCJP、SHIFTJIS、BIG5、GB231280、UTF16 |
| `-F`, `--dateformat=DATEFORMAT` | datetime 列の日付形式。`unixtimestamp` または `nanotimestamp` を指定可能 |
| `-z`, `--timezone` | タイムゾーンを指定。固定の時差 `+0900`、`-1230` または、9.0 では `UTC` や `Asia/Seoul` などの名前も使用可能 |
| `-a`, `--atime` | `_ARRIVAL_TIME` 列を含めるかどうか（既定では含めない） |
| `-C`, `--create` | インポート時にテーブルがなければ自動作成 |
| `-l`, `--log=LOG_FILE` | 実行ログファイル |
| `-b`, `--bad=BAD_FILE` | 取り込みに失敗した行を記録する bad ファイル |
| `--first=FIRST_ROW` | 入力前に読み飛ばすデータ行数。`-H` によるヘッダーの除外とは別に適用 |
| `-I`, `--silent` | 進行状況の出力を抑制。入力を指定する `-i` とは別のオプション |
| `-S`, `--slash` | バックスラッシュをエスケープ文字に指定。フィールド区切り文字は `-D` |
| `--summary` | 選択したオプションを表示して終了。ファイルのデータや制約条件は検査しない |
| `-h`, `--help` | オプション一覧を表示 |

## CSV ファイルのインポート {#csv-import}

既存の `sensor_data` テーブルとヘッダーのないファイルを使う例です。先に列順、データ型、時刻の形式を合わせます。

```bash
machloader -i -d data.csv -t sensor_data
```

別のホストにサーバーがある場合はアドレスとポートを指定します。以下の `SYS` と `MANAGER` は初期の実習環境の例です。

```bash
machloader -i -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -d data.csv -t sensor_data
```

先頭レコードが列名なら `-H` を追加します。列名に合わせて入力順を自動的に入れ替える機能はありません。

```bash
machloader -i -d data.csv -t sensor_data -H
```

**置き換えモードに注意してください。** `-m replace` は既存データを空にしてからファイルを読み込みます。ファイルに誤りがあると、既存データを削除したあとで一部しか保存されない場合があります。データを保持する必要があるときは新しい実習テーブルで確認し、実際の置き換え前に復元可能なバックアップを確保してください。

```bash
machloader -i -d data.csv -t sensor_data -m replace
```

先頭のデータレコードを 10 件読み飛ばす例です。最初のデータレコードを 1 番とすると、11 番目から読みます。ヘッダーがある場合は `-H` でヘッダーも除外します。失敗後にロードを再開するときは、成功済みのキーと順序を先に照合してください。単なる行番号で一意キーを代用することはできません。

```bash
machloader -i -d data.csv -t sensor_data --first=10
```

## CSV ファイルのエクスポート {#csv-export}

同じファイルを上書きしないよう出力先を選びます。次は先頭行にヘッダーを出力する例です。

```bash
machloader -o -d output.csv -t sensor_data -H
```

ヘッダーが不要なら `machloader -o -d output.csv -t sensor_data` を使います。

サーバーの受信時刻も保持するには、対応するテーブルで `-a` を使います。

```bash
machloader -o -d output.csv -t sensor_data -a
```

### ARRAY 列 {#array-columns}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 の ARRAY 列は `[value,null,value]` 形式でインポート/エクスポートします。 ARRAY 内部にカンマを含むため、CSV フィールドを囲み文字で囲みます。

```csv
1,"[1.5,null,3.5,4.5]"
```

フィールド全体が NULL の配列と `"[null,null]"` は区別されます。後者は両方の要素が NULL でも長さは 2 です。ARRAY 列を含むテーブルでは INSERT 経路を使います。`-I` は出力だけを調整します。`-C` による自動テーブル作成では ARRAY 型を推論しないため、ARRAY 列が必要なテーブルは先に明示的に作成します。型と NULL の規則の詳細は[数値 ARRAY 型](/ja/dbms/sql/types/array/)を参照してください。

## エンコーディングと区切り文字の設定 {#encoding-and-delimiters}

MS949 で保存したタブ区切りテキストの例です。

```bash
machloader -i -d data.txt -t table_name -E MS949 -D '\t'
```

フィールド区切り文字が縦棒（`|`）の場合です。ファイルの入出力の向きに合わせて片方を選びます。

```bash
machloader -i -d data.txt -t table_name -D '|'
machloader -o -d output.txt -t table_name -D '|'
```

## タイムゾーンの指定 {#set-a-time-zone}

ファイルを作成した地域に合わせて片方を選びます。元データの時差を確認せずに両方の例を続けて実行しないでください。

```bash
machloader -i -d data.csv -t sensor_data -z +0900
machloader -i -d data.csv -t sensor_data -z -1230
```

## DATETIME の形式を指定する {#specify-datetime-formats}

列名と入力形式を一緒に指定します。以下はファイルからサーバーの受信時刻を渡す場合です。

```bash
machloader -i -d data.csv -t sensor_data -a \
    -F "_arrival_time YYYY-MM-DD HH24:MI:SS"
```

秒単位の Unix タイムスタンプを入力するには `unixtimestamp` を指定します。

```bash
machloader -i -d data.csv -t sensor_data \
    -F "time_column unixtimestamp"
```

ナノ秒単位のタイムスタンプを入力するには `nanotimestamp` を指定します。

```bash
machloader -i -d data.csv -t sensor_data \
    -F "time_column nanotimestamp"
```

## スキーマファイルの使用 {#using-schema-files}

サーバー上の既存テーブルから、インポートとエクスポートに使う形式ファイルを取得します。

```bash
machloader -c -t sensor_data -f sensor_data.fmt
```

同じ形式ファイルでインポートとエクスポートを行う例です。

```bash
machloader -i -f sensor_data.fmt -d data.csv
machloader -o -f sensor_data.fmt -d output.csv
```

次は `sensor_data.fmt` の例です。既存テーブルから生成したファイルを基に編集します。

```
table sensor_data
{
    name   varchar(64);
    time   datetime;
    value  double;
}
DATEFORMAT time "YYYY-MM-DD HH24:MI:SS"
```

入力ファイルの不要な列を無視するには `IGNORE` を指定します。

```
table sensor_data
{
    id     integer;
    name   varchar(64);
    extra  varchar(32) IGNORE;
}
```

## ログと bad ファイル {#log-and-bad-files}

```bash
machloader -i -d data.csv -t sensor_data \
    -l import.log -b import.bad
```

- `-l` は実行ログと成功・失敗の統計を記録します。
- `-b` は失敗した行を元の形式で記録します。

たとえば元の 100 行のうち 3 行が失敗した場合、最初に対象テーブルの実際の保存結果を照合します。拒否された行だけを修正して再処理し、ログと bad ファイルへのアクセスを制限します。[ロードエラーの確認](/ja/dbms/troubleshooting/item/)でファイルパス、ヘッダー、文字コードの順に調べてください。

## テーブルの自動作成 {#automatic-table-creation}

`-C` は LOG テーブルを作成します。形式ファイルなしでファイルの列から作成すると、列名は `c0`、`c1`、…となり、型は `VARCHAR(32767)` です。`-C -H` を使うと先頭行の値が列名になります。NUMERIC や ARRAY などの型を維持するには、対象テーブルを先に定義してください。

```bash
machloader -i -d data.csv -t new_table -C
machloader -i -d data.csv -t new_table_with_header -C -H   # ヘッダーを列名として使用
```

## 使用例 {#examples}

`--summary` は指定したオプションを表示します。実際のロードは行わず、元の値の型や重複も検査しません。

```bash
# 実際のインポート前に設定を確認（--summary）
machloader -i -d data.csv -t sensor_data --summary
```

対象と入力元が正しい場合にだけインポートします。最後のコマンドはロード済みのテーブルを別ファイルにエクスポートする例です。

```bash
# 大容量ファイルのインポート（ログとbadファイルを指定）
machloader -i -d bigdata.csv -t sensor_data \
    -H -z +0900 \
    -l import_20240101.log -b import_20240101.bad

# テーブル全体のエクスポート
machloader -o -d export_20240101.csv -t sensor_data -H -a
```

## 時差付きの入力 {#input-with-offsets}

{{< dbms_since "v9.0.0" >}}

まず Z と明示した時差を確認します。時差のない DATETIME は入力セッションの地域に従います。自動認識で .1 は 100 ミリ秒です。

[ISO 8601](/ja/dbms/sql/functions/datetime/#iso90)

## 書式ファイルで日時を保持する {#preserve-dates-and-times-with-a-format-file}

{{< dbms_since "v9.0.0" >}}

`-c` で生成する書式ファイルは boolean、date、time (p)、local_timestamp (p) を使います。出力 (-o) と入力 (-i) に `-f` で同じファイルを指定します。DATEFORMAT は DATETIME だけに適用されます。時差のない値は `-z Asia/Seoul` などで地域を指定します。

## 整数範囲を超えた行の確認 {#integer-load}

`machloader` と `csvimport` は範囲外の整数を含む行を除外して続行します。`-b` ファイルで対象行、`-l` ログで原因を確認します。
[予約値](/ja/dbms/sql/types/#integer-storage) は NULL として格納されるため、除外件数に加えて NULL 件数も確認します。
