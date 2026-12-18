---
type: dbms-v2
toc: true
title: リモートファイルの一部を読み込む
weight: 40
description: 最初の応答で受け取るバイト範囲を調べ、SQL の結果が 3 行でも転送量が大きくなる理由を確認します。
nextstep: files/read/operations
---

{{< dbms_since "v9.0.0" >}} Standard

リモートの計量器ファイルで先頭 3 行だけを確認するとします。`LIMIT 3` で結果の行数は制限できますが、ファイル形式を判定するのに必要なバイト数までは決まりません。
たとえば列の型が既知の CSV は先頭から確認できますが、Parquet で列の位置を示す情報は末尾にあります。

{{< v2-lab "ranges" "最初の応答にはファイルのどの範囲が含まれますか？" >}}

色の付いた部分が**最初の応答の本文**です。以下の SQL とサンプルを基に表示し、後から追加で要求した部分は含みません。ブラウザーから実際の DB やストレージには接続しません。

## バイト範囲を要求する条件 {#conditions}

HTTP(S) または S3 で形式を明示した**単一ファイルの通常のデータクエリ**（`mode=data`）の例です。CSV と JSONL の最初の範囲読み込みの条件はリモートファイルのリストにそのまま適用できません。
Parquet のリストではファイルごとにメタデータと列の範囲を確認します。サーバーは要求したバイト範囲を正確に返し、ファイルの版を確認できる強い ETag を提供する必要があります。
ETag は同じアドレスのファイルが変わったかを判定する識別子です。先頭に `W/` が付く弱い ETag では条件を満たしません。

| ファイル | 設定 | 最初に確認する部分 |
|---|---|---|
| [CSV](/ja/dbms-v2/files/read/formats/csv/) | `auto_detect=false` を指定し、ヘッダー、区切り文字、列型を実際のファイルに合わせる | 先頭 64 KiB |
| [JSONL](/ja/dbms-v2/files/read/formats/jsonl/) | `sample_size` に正の値を指定 | 先頭 64 KiB |
| [Parquet](/ja/dbms-v2/files/read/formats/parquet/) | 出力や条件に使う列を選択 | 末尾の構造情報と必要な列の範囲 |
| [MCAP](/ja/dbms-v2/files/read/formats/mcap/) | 単一ファイルに `topic` と `remote_range=true` を指定 | ファイル末尾を確認後、必要なチャンク |

- CSV の自動検出や、ファイル全体を使った JSONL の構造推定ではファイル全体を取得します。JSONL のサンプルサイズを小さくすると、後半のレコードにしか現れない列や異なる型を推定できないことがあります。
- Parquet の `validate_columns=projected` は結果と条件に必要な列だけを検査します。ほかの列の値のエラーも確認するには既定値 `all` を維持します。
- MCAP の `remote_range` の既定値は `false` です。`true` は単一のリモートファイルでトピックを指定するときだけ使います。ローカルファイル、トピックを省略したクエリ、複数ファイルのリストには適用しないでください。インデックスが不完全な場合や 1 トピックが多数のチャンクにまたがる場合は、範囲リクエストが増えます。各リクエストの待ち時間が長ければ、ファイル全体を一度に取得するほうが適切な場合があります。
- 元データを固定して使う必要があれば `source.consistency=strong` を選択します。全体をダウンロードするため、先に [DB サーバーの一時領域](/ja/dbms-v2/files/read/operations/#remote-read-spool)を確認してください。

## 同じファイルで 206 と 200 を比較する {#run}

### 1. 空の実習用ディレクトリを用意する {#1-prepare-an-empty-working-directory}

DB サーバーと同じホストで Python 3.10 以上を使って [range_lab.py](/assets/dbms-v2/ja/range/range_lab.py) を実行します。
ファイルを用意しなくても、1～20,000 の ID とその 10 倍の測定値を CSV と JSONL で提供します。スクリプトは `127.0.0.1` だけでリクエストを受け付けます。
DB がコンテナで稼働している場合、ホストとコンテナの `127.0.0.1` が異なる可能性があります。実習サービスは DB と同じネットワーク名前空間で起動してください。

```bash
python3 range_lab.py
```

実習サービスを起動したまま、別のターミナルから実習用 Machbase DB に接続します。一般ユーザーは実習のアドレスとポートに[リモート読み取り権限](/ja/dbms-v2/files/read/operations/#endpoint-read-permissions)があるか確認してください。
先の実習の `18080` に対する権限はここで使う `18126` には適用されません。すでに使用中なら `--port` で空いているポートを指定し、次の SQL でもポートを変更します。

### 2. 先頭 3 行を確認する {#2-check-the-first-three-rows}

[実習 SQL 一式](/assets/dbms-v2/ja/range/range.sql)の**最初の 3 文**は追加ファイルなしで実行できます。

```sql
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG'
) LIMIT 3;

SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.jsonl', 'format=jsonl',
    'sample_size=100'
) LIMIT 3;
```

どちらの結果も `(1, 10)`、`(2, 20)`、`(3, 30)` です。Python のターミナルで応答の範囲を確認します。

```text
GET /meter.csv    bytes=0-65535  →  206  65,536/237,793 B
GET /meter.jsonl  bytes=0-65535  →  206  65,536/517,788 B
```

`0-65535` は両端を含めて 65,536 バイトです。`206` は要求した部分への応答を示します。`SUM(v)` で JSONL 全体を集計すると後続の範囲も読み込まれ、合計は 2,000,100,000 になります。

### 3. 固定したコピーと全体応答を比較する {#3-compare-a-fixed-copy-with-a-full-response}

```sql
SELECT id, v FROM READ(
    'http://127.0.0.1:18126/meter.csv', 'format=csv',
    'header=true', 'auto_detect=false', 'delimiter=,',
    'type.id=LONG', 'type.v=LONG', 'source.consistency=strong'
) LIMIT 3;
```

同じ 3 行が返ります。今回はファイル全体を要求し、`200` 応答で 237,793 バイトを受け取ります。

範囲リクエストに対応しないサーバーも試せます。Python のターミナルで `Ctrl+C` を押して実習サービスだけを停止します。以下のコマンドで再起動してから、**手順 2 の最初のクエリ**を実行してください。

```bash
python3 range_lab.py --whole
```

ログが `bytes=0-65535 → 200` に変わります。DB は一部を要求しましたが、サーバーは全体を返しました。どちらもクエリの結果は同じなので、最初のリクエストと応答ステータスを一緒に確認して原因を判断します。

## Parquet と MCAP でも確認する {#binary}

[measurements.parquet](/assets/dbms-9.0/dfq/remote-read/data/measurements.parquet) と [frame.mcap](/assets/dbms-9.0/dfq/mcap-count/frame.mcap) を同じディレクトリに置きます。
ここで使う `frame.mcap` は **811,715 バイト、201 メッセージ**のファイルです。[メッセージ数の実習](/ja/dbms-v2/files/read/formats/mcap/#count-messages)で同じファイルを取得していればそのまま使えます。
最初のメッセージの `data` は 4 バイトでも、ファイルにはほかのフィールドやメッセージ、構造情報も入っています。先ほどの実習サービスを停止してから 2 ファイルを指定します。

```bash
python3 range_lab.py --parquet measurements.parquet --mcap frame.mcap
```

```sql
SELECT id FROM READ(
    'http://127.0.0.1:18126/measurements.parquet',
    'format=parquet', 'validate_columns=projected'
) WHERE v = 20;

SELECT COUNT(*) AS n FROM READ(
    'http://127.0.0.1:18126/frame.mcap',
    'format=mcap', 'topic=/frame', 'remote_range=true'
);
```

最初のクエリは ID 2 を返します。Parquet サンプルは 5,472 バイトと小さいため、1 回の `206` 応答にファイル全体が含まれることがあります。
2 番目は `/frame` トピックの 201 メッセージを数えます。このファイルでは末尾を確認した後、前方の範囲も要求します。重なる範囲を再び読むので、この実習では `206` 応答の本文をすべて足すとファイルサイズを超えます。

実習後は Python のターミナルで `Ctrl+C` を押し、自分で起動したサービスだけを停止してください。

## 転送量が予想と違う場合 {#when-transfer-size-differs-from-expectations}

| 観察した内容 | 次に確認 |
|---|---|
| 最初から全体を要求 | 形式の設定、自動推定の範囲、固定コピーとハッシュ検証の有無 |
| 一部を要求したのに全体が返る | リモートサービスと中継プロキシの Range 対応 |
| 一部を取得後、全体を要求 | 強い ETag が提供されるか |
| 繰り返し読み込んでファイルサイズを超えるバイト数を転送 | [Parquet の転送量](/ja/dbms-v2/files/read/operations/#remote-parquet-io)または [MCAP の HTTP 応答ログ](/ja/dbms-v2/files/read/remote-read/file-http/#mcap-transfer)と集計の範囲 |
| 読み込み中にファイルが変わる、または不正な範囲を受信 | 結果を使う前に元ファイルの版と応答範囲を確認し、ファイル変更時は `SOURCE_CHANGED` の診断を確認 |

範囲リクエストはファイルの一部を先に取得する方法です。入力全体を並べ替えたり集計したりする SQL や複数の範囲を再度読み込む SQL では、ファイル全体と同程度かそれ以上のデータが転送される場合があります。
