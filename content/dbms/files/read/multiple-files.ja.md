---
type: dbms
title: 複数ファイルと圧縮ファイルを読み込む
weight: 60
toc: true
description: 複数ファイルを一緒に読み込める条件を確認し、列名での結合、glob、圧縮入力を使い分けます。
nextstep: files/read/remote-read
aliases:
  - /dbms/dfq/multiple-files/
  - /dbms-9.0/dfq/multiple-files/
---

{{< dbms_since "v9.0.0" >}}

午前と午後の記録をまとめるときは、**ソースの場所**、**ファイル形式**、**列構造**を照合します。3 条件をすべて満たせば、Machbase 9.0 Standard Edition の 1 回の `READ` で日ごとの合計を計算できます。

| 2 ファイルの関係 | 推奨する方法 |
|---|---|
| ヘッダーが同じ 2 つの CSV | [2 つのパスを位置引数で渡す](#two-csv) |
| 同じ列名で列順の異なる CSV | `header=true` と `union_by_name=true` を指定 |
| HTTP と HTTPS、CSV と JSON などの異なる入力 | [個別に照会して UNION ALL で結合](/ja/dbms/files/read/remote-read/#https-union) |
| 同じ日付の値がファイル間で重複 | 元ファイルと業務キーを確認し、必要な行を明示的に選択 |

ファイルをまとめるとすべての行が含まれます。同じ観測が複数のファイルに複製されていれば、合計にも重複して加算されます。

## 入力方式の選択 {#input-methods}

`READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')` は[ファイル一覧](/ja/dbms/files/stage/listing/#contents)を返します。ローカルのデータ行をまとめる場合は `READ('@SYS.LIST_LAB/logs/*.csv', 'header=true')` のようにパスに glob を指定します。

1 つのリストのステージ参照はすべて同じステージに限定します。直接パスとは混在できません。異なる場所を比較するには [READ を個別に指定して JOIN](/ja/dbms/files/stage/listing/#join) します。

| パスまたは URI | 単一ファイル | 複数の位置引数 | `sources=` | ファイルの探索 |
|---|:---:|:---:|:---:|---|
| 通常の絶対・相対パス | O | O | O | glob |
| [同じステージ](/ja/dbms/files/stage/listing/#combine) | O | O | O | ローカル glob、S3 Parquet プレフィックス |
| [`file://`](/ja/dbms/files/read/remote-read/file-http/#multi-file-uri) | O | O | O | — |
| [`http://`, `https://`](/ja/dbms/files/read/remote-read/file-http/#multi-http) | O | O | O | — |
| [`ftp://`, `ftps://`, `tftp://`](/ja/dbms/files/read/remote-read/ftp-tftp/#multi-ftp) | O | O | O | — |
| [`s3://`](/ja/dbms/files/read/remote-read/s3/#s3-list) | O | O | O | [Parquet prefix](/ja/dbms/files/read/remote-read/s3/#s3-parquet-prefix) |
| [署名付き HTTPS URL](/ja/dbms/files/read/remote-read/s3/#signed-list) | O | O | O | — |

**1 つのリストには同じアクセス方式、同じ形式、互換性のあるスキーマのファイルを指定します。** 表の同じ行にあっても HTTP と HTTPS、FTP と FTPS は別の方式です。
通常のパスと file URI を混在させることもできません。

URI の `*` はファイル一覧に展開されません。リモートファイルの物理バイト列を読む RAW クエリにはリストを使えません。[方式や形式の異なるファイルを結合する](/ja/dbms/files/read/remote-read/#https-union)

## 2 つの CSV をまとめて読み込む {#two-csv}

[リモートファイル実習](/ja/dbms/files/read/remote-read/#multi-lab)の `multi-1.csv` には ID 1、2 が、`multi-2.csv` には ID 3、4 が入っています。
どちらの先頭行も `id,v` です。次の 2 つの SQL は同じ結果を返します。

```sql
SELECT id, v
FROM READ(
    '/tmp/dfq-read-lab/files/multi-1.csv',
    '/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=/tmp/dfq-read-lab/files/multi-1.csv,/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;
```

| id | v |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |
| 4 | 40 |

どちらの方法でも 4 行で、v の合計は 100 です。明示したリストは指定順に処理します。同じパスを 2 回指定するとエラーになります。異なるファイルにある同じ値はすべて保持されるため、重複行も集計対象になります。
表示順は ORDER BY で指定してください。

### 通常パスでの glob {#use-a-glob-with-ordinary-paths}

```sql
SELECT id, v FROM READ('/tmp/dfq-read-lab/files/multi-[12].csv', 'header=true') ORDER BY id;
```

`multi-[12].csv` は対象の 2 ファイルだけを選びます。`multi-*.csv` は同じディレクトリのほかの実習ファイルまで含めることがあります。

### 基本サンプルでの比較 {#compare-with-the-original-sample-files}

[基本の実習ファイル](/assets/dbms/ja/9.0/dfq/samples.zip)を `/srv/dfq` に展開した場合は、次の 3 文を比較してください。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-1.csv','/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-*.csv','union_by_name=true');
```

サンプルは各ファイル 5 行なので、集計結果は 10 と 300 です。明示リストは入力順、glob は準備したソート順を使います。表示順が必要なら外側に ORDER BY を指定します。
ファイルごとの meta.source と filename の対応も形式ごとに確認してください。

## 形式別の結合規則 {#format-rules}

| 形式 | 複数入力とスキーマの規則 |
|---|---|
| CSV/TSV | union_by_name で列名に基づいて結合。明示した型と欠落列の規則を確認 |
| JSON/JSONL | オブジェクトキーを初出順に統合。type とサンプル範囲を確認 |
| NPY/NPZ/HDF5 | 型、shape、選択対象の互換条件を確認 |
| Parquet | 宣言スキーマの一致が必要。union_by_name=true には非対応 |
| MCAP | 選択したトピックのメッセージのスキーマとフィールド型を確認します。 |
| LeRobot | ルートは 1 つ。複数のデータセットのルートは結合不可 |

通常の複数ファイルは最大 4,096 個、strong source 集合は最大 256 個で、reader がさらに小さい上限を持つ場合はそちらを優先します。
スキーマに互換性がなければ、列名の並べ替えや型の昇格を自動では行いません。

## 外部圧縮とコンテナ内部の圧縮 {#external-compression-and-compression-inside-a-container}

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv.gz',
 'compression=gzip','type.v=LONG','parallel=false');
```

CSV/TSV と JSON/JSONL には compression=auto/none/gzip/zstd を使います。Parquet のコーデック、NPZ メンバーの圧縮、MCAP チャンクの圧縮、HDF5 のフィルターは各コンテナのリーダーが処理します。
一律に compression=gzip を付けないでください。NPY/NPZ を外部から .gz で圧縮した形式には対応していません。物理 stored raw とソースのリビジョンは圧縮された保存バイト列が基準です。

破損は読み込んだ範囲や展開した範囲で初めて検出される場合があります。LIMIT で一部を正常に取得できても、ファイル全体やすべてのメンバーの完全性を確認したことにはなりません。

## 複数ファイルの一括検証 {#validate-files-together}

[VALIDATE COPY](/ja/dbms/sql/syntax/copy-syntax/#copy-from) で複数ファイルをまとめて検査すると、ファイル間の重複も確認できます。`SOURCE_ROW` はファイルをまたいだ通し番号ですが、`START_LINE` はファイルごとに 1 から始まります。

`union_by_name` は複数のファイルの**入力列同士**を対応付けます。格納文の [`BY NAME`](/ja/dbms/sql/syntax/validate/#mapping) は SELECT の結果またはファイルの列を**格納先テーブルの列**に対応付けます。
