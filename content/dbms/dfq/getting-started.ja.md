---
type: docs
title: '12.1 はじめに'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfq/getting-started/
---

{{< dbms_since "v9.0.0" >}}

DFQ（Direct File Query）は、ファイルをDBに取り込まずSQLで照会する機能です。
DBMS 9.0 Standard Editionで`READ()`を使います。ファイルパスは**DBサーバー**で
解釈します。データセットのダウンロードとメディアのデコードはクライアントが行います。

## 1. 実習ファイルの準備

[サンプル一式](/assets/dbms-9.0/dfq/samples.zip)をDBサーバーにダウンロードし、
サーバー管理者が読み取れる専用ディレクトリに展開します。以下の`/srv/dfq`は例です。

```bash
mkdir -p /srv/dfq
unzip samples.zip -d /srv/dfq
```

同名ファイルがない専用ディレクトリを使います。権限がなければ管理者が用意した別の
パスを使い、SQL内の`/srv/dfq`をすべて変更してください。ZIPには小さなセンサーファイルと、
別途LeRobotの学習用データセットが含まれます。破損入力`bad.*`はエラー例に使います。

| センサー入力 | 値 |
|---|---|
| id | 1〜5 |
| v | id×10 |
| label | sensor-1〜sensor-5 |
| day | 2026-11-01 |
| pose.x / items | JSONとParquetの入れ子構造 |

[センサーファイルの生成コード](/assets/dbms-9.0/dfq/generate_samples.py)もあります。
生成にはNumPy、PyArrow、h5py、mcapが必要です。**提供済みファイルをREADで照会する
サーバーに、これらのPythonパッケージは必要ありません。** LeRobotデータセットは
ZIPに別途収録しており、この生成コードの出力には含まれません。

## 2. 接続と権限

```bash
export DFQ_HOST=127.0.0.1 DFQ_PORT=5656 DFQ_USER=SYS
read -rsp 'DB 비밀번호: ' DFQ_PASSWORD
export DFQ_PASSWORD
printf '\n'
machsql -s "$DFQ_HOST" -P "$DFQ_PORT" -u "$DFQ_USER" -p "$DFQ_PASSWORD"
```

一般ユーザーはSYSからディレクトリのREAD権限を取得します。サーバープロセスのOS
読み取り権限も必要です。[権限と運用](../operations/)を参照してください。

## 3. ファイルの照会

```sql
SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

最初の結果は(1,10)から(5,50)までの5行です。集計結果はN=5、TOTAL=150です。

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
DESC '/srv/dfq/sensor.csv';
```

引用したファイル名は、同名のテーブルやVIEWがないときにファイルとして解釈します。
既存リレーションのSELECT権限エラーをファイル読み取りで迂回することはできません。
オプションを指定する場合やファイルを明示する場合はREADを使います。
引用しない名前は従来どおりリレーション名です。

## 4. 次の手順

- 入力構造が分からない場合は[DESCと探索](../inspect/)から確認します。
- [形式別の詳しい使い方](../formats/)で目的とオプションの組み合わせを探します。
- SQLファイルは`machsql ... -f csv.sql`で実行します。エラー例は正常系SQLと分けます。
- この実習ではDBテーブルを作成しません。提供ファイルは必要な間保持し、実習専用の
  ファイルを確認してから片付けます。

file URI、HTTP(S)、FTP(S)、TFTP、S3から始める場合は、
[ローカルURIとリモートファイルの実習](../remote-read/)を参照してください。

## DFE · COPY

SELECTの結果をローカルファイル、S3オブジェクト、HTTPSアップロードのいずれか1つに保存するにはCOPYを使います。

[13.1 はじめに](/ja/dbms/dfe/getting-started/)
