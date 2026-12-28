---
type: dbms
title: "ファイル一覧の操作"
weight: 40
toc: true
description: "LIST STAGE、SELECT、READ を使って一覧の取得、フォルダーの探索、ファイル名検索、並べ替え、サイズ集計を試します。"
nextstep: stage/privileges
aliases:
  - /dbms/files/stage/listing/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

## 1. 保存先を開いてファイルを選ぶ {#overview}

昨日届いた CSV を探すには、フォルダーを開き、ファイルを選んで測定値を読み取ります。**フォルダーを指定すると一覧、ファイルを指定するとデータ**が返ります。測定値が 3 行の CSV も一覧では 1 行です。

{{< dbms-path "探索の流れ" "SHOW STAGES で確認" "フォルダーを開く" "RELATIVE_PATH を選択" "READ で値を確認" >}}

## 2. 目的に合う照会方法 {#choose}

| 操作 | [LIST STAGE](#list-command) | [SELECT FROM](#browse) | [SELECT FROM READ](#recursive) |
|---|---|---|---|
| 既定の範囲 | 全階層のファイル | 直下の 1 階層 | 直下の 1 階層 |
| ディレクトリ行 | なし | あり | パターン指定時を除き表示 |
| 結果列 | 4 列 | 5 列から選択 | 5 列から選択 |
| パス・名前の絞り込み | `PREFIX` | `WHERE`、`LIKE` | `stage.pattern`、`WHERE`、`LIKE` |
| 下位フォルダー | 常に対象 | 個別に開く | `stage.recursive=true` |
| 並べ替え・集計・結合 | パス昇順のみ。集計・結合は不可 | 可 | 可 |
| ページ送り | `AFTER` と `LIMIT` | `LIMIT` と `OFFSET` | `LIMIT` と `OFFSET` |
| 1 回の取得件数 | 既定 1,000、最大 10,000 | LIST 固有の上限なし | LIST 固有の上限なし |

パス順にファイルを確認するなら `LIST STAGE`、1 階層ずつ開くなら `SELECT`、複数のフォルダーで CSV を探すなら `READ()` を使います。[センサーの実習](#pages)を続けるか、次の LIST_LAB で 3 つの方法を比較できます。

## 3. サブフォルダーを含む一覧の実習 {#list-lab}

[SELECT 実習 SQL](/assets/dbms/stage/select-stage.sql)・[JDBC の例](/assets/dbms/stage/BrowseStage.java)・[ブラウザーで試す](#explorer)

`PLC_DATA` とは独立した実習です。サーバー管理者が [list-lab.zip](/assets/dbms/stage/list-lab.zip) を **DB サーバー**の空のディレクトリ `/data/list-lab` に展開します。`logs-old.csv` が直下にあるディレクトリを登録してください。サーバープロセスにはディレクトリの参照権限とファイルの読み取り権限が必要です。

```text
/data/list-lab/
├── empty/
├── logs-old.csv
├── logs/
│   ├── part-01.csv
│   ├── part-02.csv
│   └── shift-b/
│       ├── part-01.csv
│       └── part-02.csv
└── ready.flag
```

**SYS** で新しい名前を登録し、既存の ANALYST に READ を付与します。展開先が異なる場合は `LOCATION` だけを変更します。

```sql
CREATE STAGE LIST_LAB LOCATION '/data/list-lab';
GRANT READ ON STAGE LIST_LAB TO ANALYST;
```

## 4. LIST STAGE で下位のファイルもまとめて取得する {#list-command}

```text
LIST STAGE [owner.]name [PREFIX 'prefix'] [AFTER 'relative_path'] [LIMIT n];
```

ステージ名に `@` や引用符を付けません。次の 3 文で、利用できる場所、1 件の登録情報、その配下のファイルを順に確認します。[構文図とオプション](/ja/dbms/sql/syntax/stage-syntax/#list)

**ANALYST** で同じ論理 DB に接続します。[一覧確認用 SQL をダウンロード](/assets/dbms/stage/list-files.sql)

`machsql -f` で `LIST STAGE` の成功メッセージしか表示されない場合は [JDBC で同じ一覧を確認](#jdbc-pages)します。SQL ファイルでは LIST 文を 1 行ずつ記述します。`machsql` でフォルダーとファイルを表示するには[第 5 節の SELECT](#browse) を実行します。

```sql
SHOW STAGES;
DESC STAGE SYS.LIST_LAB;
LIST STAGE SYS.LIST_LAB;
```

`CAN_READ=1` を確認します。全 6 行のパスとサイズを抜き出すと次のようになります。更新日時は展開環境によって変わります。ローカルの `VERSION` は NULL です。

| RELATIVE_PATH | SIZE_BYTES |
|---|---:|
| `logs-old.csv` | 123 |
| `logs/part-01.csv` | 123 |
| `logs/part-02.csv` | 74 |
| `logs/shift-b/part-01.csv` | 123 |
| `logs/shift-b/part-02.csv` | 74 |
| `ready.flag` | 0 |

空のディレクトリ `empty/` は一覧に出ません。0 バイトのファイル `ready.flag` は表示されます。`part-01.csv` は 2 つあるので、フォルダーを含む相対パスで区別します。

### PREFIX でフォルダーとファイル名を絞り込む {#prefix}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/part-';
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/';
```

| PREFIX | 行数 | 対象 |
|---|---:|---|
| `'logs'` | 5 | `logs-old.csv` と `logs/` 配下の 4 ファイル |
| `'logs/'` | 4 | `shift-b/` 配下のファイルも含む |
| `'logs/part-'` | 2 | `logs/` 直下で `part-` から始まる 2 ファイル |
| `'logs/shift-b/'` | 2 | B シフトのフォルダー配下だけ |
| `'part-'` | 0 | パスの先頭から比較するため途中のファイル名には一致しない |
| `'LOGS/'` | 0 | 大文字と小文字が異なる |
| `'logs/*.csv'` | 0 | `*` も文字として比較 |

拡張子で選ぶ場合は `PREFIX 'logs/'` で絞り込み、クライアント側で `RELATIVE_PATH` の末尾が `.csv` の行を選びます。ローカルファイルの内容をまとめて読むには [READ の glob](#combine) も使えます。

SQL で拡張子を絞り込むには [stage.pattern](#patterns) を使います。アスタリスクは `PREFIX` では文字、`stage.pattern` ではワイルドカードです。

### AFTER と LIMIT で続きを取得する {#next-page}

`logs` から始まる 5 件を 2 件ずつ取得します。初回は `AFTER` を省略します。次からは**前ページの最後の行の RELATIVE_PATH 全体**を指定します。

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs' LIMIT 2;

LIST STAGE SYS.LIST_LAB PREFIX 'logs' AFTER 'logs/part-01.csv' LIMIT 2;

LIST STAGE SYS.LIST_LAB PREFIX 'logs' AFTER 'logs/shift-b/part-01.csv' LIMIT 2;
```

| ページ | 返される RELATIVE_PATH の順序 | 次の AFTER |
|---:|---|---|
| 1 | `logs-old.csv` → `logs/part-01.csv` | `'logs/part-01.csv'` |
| 2 | `logs/part-02.csv` → `logs/shift-b/part-01.csv` | `'logs/shift-b/part-01.csv'` |
| 3 | `logs/shift-b/part-02.csv` | 1 行だけなので終了 |

- `PREFIX` は変えません。`AFTER` 自身は含まれません。`@SYS.LIST_LAB/` は付けません。
- 件数が `LIMIT` 未満なら終了です。同数なら次を要求します。4 件を 2 件ずつ取得すると 2 行、2 行、0 行になります。
- 各文は実行時点の一覧を取得します。ページ間に追加されたファイルが取得済みの位置より前に並ぶと見落とすことがあります。書き込みが終わったフォルダーを使うか、先頭から再確認します。

`AFTER` は並び順の境界です。実在しないパスも指定できます。次の結果は `logs/part-02.csv` の 1 件です。

```sql
LIST STAGE SYS.LIST_LAB AFTER 'logs/part-01a.csv' LIMIT 1;
```

#### JDBC で最後のパスを自動的に引き継ぐ {#jdbc-pages}

[実行用の ListStage.java](/assets/dbms/stage/ListStage.java) は 2 行ずつ取得します。最後の相対パスを保存して `ResultSet` を閉じてから次の文を実行します。パス内の一重引用符は SQL 文字列内で 2 つ重ねます。

[JDBC の接続準備](/ja/dbms/connect/jdbc/#first-query)に従い、`MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。`MACHBASEDB` の ANALYST で接続します。別の論理 DB に登録した場合は接続 URL を変更します。次は Linux・macOS 用のコマンドです。

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" ListStage.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" ListStage
```

```text
logs-old.csv  123
logs/part-01.csv  123
logs/part-02.csv  74
logs/shift-b/part-01.csv  123
logs/shift-b/part-02.csv  74
```

## 5. SELECT でフォルダーを開く {#browse}

以下は ANALYST で実行します。[select-stage.sql](/assets/dbms/stage/select-stage.sql) をダウンロードすると次のコマンドで実行できます。接続先とポートを実習環境に合わせ、パスワードはシェルの環境変数に設定します。

```bash
machsql -s 127.0.0.1 -P 5656 -u ANALYST -p "$MACHBASE_PASSWORD" -f select-stage.sql
```

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| `empty/` | DIRECTORY | NULL |
| `logs/` | DIRECTORY | NULL |
| `logs-old.csv` | FILE | 123 |
| `ready.flag` | FILE | 0 |

`LIST STAGE` では 6 ファイルが表示されました。ここではルート直下の 2 フォルダーと 2 ファイルが表示されます。空フォルダー `empty/` のサイズは NULL、空ファイル `ready.flag` は 0 バイトです。`empty/` を開いた結果は 0 行です。

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB/logs/'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| `logs/shift-b/` | DIRECTORY | NULL |
| `logs/part-01.csv` | FILE | 123 |
| `logs/part-02.csv` | FILE | 74 |

**ルート末尾の `/` は省略可能です。サブディレクトリの末尾には `/` が必要です。** `RELATIVE_PATH` は常にステージのルート基準です。先頭行を開くには `@SYS.LIST_LAB/` に `logs/shift-b/` をそのまま付けます。`logs/` を重ねないでください。

```sql
SELECT * FROM '@SYS.LIST_LAB/logs/shift-b/' ORDER BY RELATIVE_PATH;
SELECT * FROM READ('@SYS.LIST_LAB/logs/shift-b/') ORDER BY RELATIVE_PATH;
```

どちらも 2 ファイルを返します。`FROM '…'` と同名のテーブルやビューがあればそちらが優先されます。ステージを明示するときは `READ()` を使います。`'@LIST_LAB'` は現在のユーザーが所有するステージです。

### ファイル一覧を操作する {#explorer}

`logs/` を開き、再帰検索を有効にして `*.csv` を選ぶと 4 件になります。ファイルを選択して内容を確認し、SQL をコピーできます。実習は ZIP のサンプルを使ってブラウザー内で動作し、DB には接続しません。

{{< dbms-lab "stage" "LIST_LAB ファイルブラウザー" >}}

## 6. DESC で結果列を確認する {#describe}

```sql
DESC STAGE SYS.LIST_LAB;
DESC '@SYS.LIST_LAB';
DESC '@SYS.LIST_LAB/logs/';
DESC '@SYS.LIST_LAB/logs/part-01.csv';
```

最初の文は登録情報と権限、中央の 2 文は下表の一覧の構造、最後の文は CSV の `NAME`、`TIME`、`VALUE` を示します。一覧の `DESC` は保存先を列挙しません。実際のアクセスは `SELECT` で確認します。

| 列 | 型 | 意味 |
|---|---|---|
| `RELATIVE_PATH` | VARCHAR(4096) | ルート基準のパス。ディレクトリは末尾が `/` |
| `ENTRY_TYPE` | VARCHAR(9) | `FILE` または `DIRECTORY` |
| `SIZE_BYTES` | LONG | ファイルサイズ（バイト）。DESC では INT64 |
| `LAST_MODIFIED` | DATETIME | 最終更新日時 |
| `VERSION` | VARCHAR(4096) | 保存先のバージョン情報。S3 の VersionId や ETag |

ディレクトリのサイズ・更新日時・バージョンはすべて NULL です。取得できないファイル属性も NULL です。

## 7. 再帰検索とファイル名パターン {#recursive}

2 つのオプションは 1 つのルートまたはディレクトリに指定します。既定は `stage.recursive=false` で、パターンの指定はありません。[指定できる値とエラー](/ja/dbms/sql/syntax/stage-syntax/#directory-options)を確認します。

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/logs/', 'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;
```

`stage.recursive` は探索の深さ、`stage.pattern` は末尾のファイル名全体に対する条件を指定します。パターン指定時はディレクトリ行が除かれます。`logs/` での結果を比較します。

| `stage.recursive` | `stage.pattern` | ファイル | ディレクトリ | 合計 |
|---|---|---:|---:|---:|
| `false` | 省略 | 2 | 1 | 3 |
| `false` | `*` | 2 | 0 | 2 |
| `false` | `*.csv` | 2 | 0 | 2 |
| `true` | 省略 | 4 | 1 | 5 |
| `true` | `*` | 4 | 0 | 4 |
| `true` | `*.csv` | 4 | 0 | 4 |

ルートから再帰検索するとディレクトリ 3 件とファイル 6 件の計 9 行です。`stage.pattern=*` は全ファイル 6 件、`stage.pattern=*.csv` は `ready.flag` を除いた 5 件を返します。

### パターンの選び方 {#patterns}

| オプション | ファイル名の条件 |
|---|---|
| `stage.pattern=part-01.csv` | 完全一致。再帰検索では同名の 2 件を返す |
| `stage.pattern=part-*` | `part-` の後に 0 バイト以上 |
| `stage.pattern=part-??.csv` | `part-` と `.csv` の間にちょうど 2 バイト |
| `stage.pattern=part-[0-9][0-9].csv` | 2 桁の数字 |
| `stage.pattern=*.[cC][sS][vV]` | CSV 拡張子の大文字・小文字の組み合わせ |
| `stage.pattern=[!0-9]*` | 最初のバイトが数字以外。`[^0-9]*` も可 |

大文字と小文字を区別します。`?` や角括弧の集合は **1 バイト**単位です。UTF-8 の日本語の文字には `?` 1 個で一致しません。フォルダーは第 1 引数で指定し、パターンに `/` を含めません。

## 8. 絞り込み・並べ替え・集計 {#queries}

### フォルダーだけを表示する {#folders}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB'
WHERE ENTRY_TYPE = 'DIRECTORY' ORDER BY RELATIVE_PATH;
```

`empty/`, `logs/`

### 特定のパスで CSV と TXT を探す {#like}

```sql
SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE'
  AND (RELATIVE_PATH LIKE 'logs/shift-b/%.csv'
       OR RELATIVE_PATH LIKE 'logs/shift-b/%.txt')
ORDER BY RELATIVE_PATH;
```

CSV 2 件が一致します。SQL の `LIKE` は `%` と `_` をルート基準のパスに適用します。別々のフォルダーで同名のファイルを探すときは `stage.pattern` が便利です。

### 空ファイル、大きいファイル、更新が新しいファイルを探す {#sort-files}

```sql
SELECT RELATIVE_PATH FROM '@SYS.LIST_LAB/'
WHERE ENTRY_TYPE = 'FILE' AND SIZE_BYTES = 0;

SELECT RELATIVE_PATH, SIZE_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*')
WHERE SIZE_BYTES >= 1048576
ORDER BY SIZE_BYTES DESC, RELATIVE_PATH LIMIT 20;

SELECT RELATIVE_PATH, LAST_MODIFIED
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY LAST_MODIFIED DESC, RELATIVE_PATH LIMIT 3;
```

最初は `ready.flag` が返ります。1 MiB 以上のファイルはないため 2 番目は 0 行です。`SIZE_BYTES >= 100` に変えると 123 バイトのファイル 3 件が返ります。最後は更新が新しい CSV 3 件を取得し、同時刻ならパス順に並べます。

### ファイル数と合計サイズを確認する {#totals}

```sql
SELECT COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv');

SELECT CASE WHEN RELATIVE_PATH LIKE '%.csv' THEN 'csv'
            WHEN RELATIVE_PATH LIKE '%.flag' THEN 'flag'
            ELSE 'other' END AS EXT,
       COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*')
GROUP BY EXT ORDER BY EXT;
```

最初は CSV 5 件、計 517 バイトです。次は実習の拡張子 2 種類を集計します。ディレクトリを含む一覧でファイルだけを数えるには `WHERE ENTRY_TYPE='FILE'` を指定します。

| EXT | FILE_COUNT | TOTAL_BYTES |
|---|---:|---:|
| csv | 5 | 517 |
| flag | 1 | 0 |

### 2 つの一覧で共通のパスを探す {#compare}

```sql
SELECT A.RELATIVE_PATH
FROM READ('@SYS.LIST_LAB/', 'stage.recursive=true', 'stage.pattern=*.csv') A
JOIN READ('@SYS.LIST_LAB/logs/') B
  ON A.RELATIVE_PATH = B.RELATIVE_PATH
ORDER BY A.RELATIVE_PATH;
```

再帰一覧のうち `logs/` 直下にもある CSV 2 件が残ります。異なるステージで同じパスが見つかっても内容が同一とは限りません。

### SELECT 結果を 2 行ずつ表示する {#offset}

```sql
SELECT * FROM '@SYS.LIST_LAB/' ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT 2 OFFSET 0;
SELECT * FROM '@SYS.LIST_LAB/' ORDER BY ENTRY_TYPE, RELATIVE_PATH LIMIT 2 OFFSET 2;
```

最初は `empty/` と `logs/`、次は `logs-old.csv` と `ready.flag` です。50 行表示の場合は `LIMIT 51 OFFSET 0` で次ページの有無を確認し、最初の 50 行だけ表示します。次は `OFFSET 50` からです。途中で一覧が変わると重複や欠落が生じる場合があります。

### JDBC でフォルダーを移動してプレビューする {#browse-jdbc}

[BrowseStage.java](/assets/dbms/stage/BrowseStage.java) はフォルダーを開くたびに SELECT を実行します。[前述の JDBC 接続設定](#jdbc-pages)を使い、LIST_LAB を削除する前に実行します。

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" BrowseStage.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" BrowseStage
```

- 最初のページで `2` を入力し `logs/` を開きます。`n` で次のページに移動し `1` を選ぶと、`logs/part-02.csv` の M1 が 25.0、M2 が 27.0 と表示されます。
- `p` で前のページ、`u` で上のフォルダーに戻り、`q` で終了します。フォルダーを移動すると `OFFSET` は 0 に戻ります。

## 9. 一覧とファイルの内容を区別する {#contents}

```sql
SELECT * FROM READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;

SELECT * FROM READ('@SYS.LIST_LAB/logs/*.csv', 'header=true')
ORDER BY NAME, TIME LIMIT 10;
```

最初の文は `logs/` 直下の**ファイル一覧 2 行**を返します。次の文はローカルの glob で 2 つの CSV の**測定値 5 行**を読みます。`*.csv` を書く位置で結果が変わります。

| 目的 | 指定方法 |
|---|---|
| ファイル内の照会対象を確認 | [`mode=list`](/ja/dbms/files/read/inspect/) |
| フォルダーの一覧 | `READ('@SYS.LIST_LAB/logs/')` |
| [LeRobot データセット](/ja/dbms/files/read/formats/lerobot/)を読む | `READ('@SYS.MYSTAGE/robot/', 'format=lerobot')` |
| [S3 の Parquet](/ja/dbms/stage/storage/#s3) の行を読む | `READ('@SYS.LAKE/2026/12/', 'format=parquet', 'source.mode=prefix')` |

最後の 2 例には別のデータセットが必要です。末尾が `/` のステージパスで LeRobot の自動判別を利用していた場合は `format=lerobot` を追加してください。

### 一覧からファイルを開く {#open-file}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/part-02.csv';
SELECT NAME, VALUE
FROM READ('@SYS.LIST_LAB/logs/shift-b/part-02.csv', 'header=true')
ORDER BY NAME;
```

最初の文は 1 ファイル、次の文は M1 が 25.0、M2 が 27.0 の 2 行を返します。`PREFIX` にファイル名全体を指定しても末尾に `.bak` などが付いたパスに一致する場合があります。1 件を特定するときはパス全体を照合します。

終了後は **SYS** が `DROP STAGE SYS.LIST_LAB;` で今回の登録だけを解除します。展開したファイルは残ります。以降は最初の実習の `PLC_DATA` と `REPORTS` を使用します。

## 10. 複数ファイルのデータを処理する {#pages}

[最初の実習](/ja/dbms/stage/quick-start/)の `PLC_DATA` に [part-02.csv](/assets/dbms/stage/part-02.csv) を追加します。最初のファイルは 3 行、次は 2 行です。両方を同じディレクトリに置き、ANALYST で実行します。

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 1;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 1;
```

| ページ | RELATIVE_PATH | SIZE_BYTES |
|---:|---|---:|
| 1 | part-01.csv | 123 |
| 2 | part-02.csv | 74 |

サイズはダウンロード時の LF 改行での値です。`LIST` はファイルの内容を読まずに相対パス順で返します。`LAST_MODIFIED` は更新時刻です。`VERSION` は保存先が提供する場合に値が入ります。

- `PREFIX` はパスの先頭に一致する文字列です。`*` は付けません。
- `AFTER` に前ページの最後の相対パスを入れます。その項目は次の結果から除外されます。
- `LIMIT` の既定値は 1,000 件で、1～10,000 件を指定できます。

### 同じステージの行をまとめる {#combine}

```sql
SELECT NAME, COUNT(*) AS N, SUM(VALUE) AS TOTAL
FROM READ('@SYS.PLC_DATA/part-01.csv',
          '@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE')
GROUP BY NAME ORDER BY NAME;
```

| NAME | N | TOTAL |
|---|---:|---:|
| M1 | 3 | 69.0 |
| M2 | 2 | 52.0 |

`sources=` に 2 つのパスをまとめることもできます。ローカルでは glob に一致する全ファイルが対象になります。サンプルだけが一致すれば、次の結果はどちらも 5 です。

```sql
SELECT COUNT(*) FROM READ(
    'sources=@SYS.PLC_DATA/part-01.csv,@SYS.PLC_DATA/part-02.csv',
    'header=true');

SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-*.csv', 'header=true');
```

パスに `=` がある場合は `source=` でオプションと区別します。次の例では `day=2026-12-20` サブディレクトリにも最初のファイルを用意します。

```sql
SELECT * FROM READ('source=@SYS.PLC_DATA/day=2026-12-20/part-01.csv',
                   'header=true') LIMIT 5;
```

1 つの入力リストに同じファイルの重複、別のステージの混在、ステージと直接パスの混在は許されません。[形式・列構成・圧縮の条件](/ja/dbms/files/read/multiple-files/)も確認します。

### 異なるステージの値を比較する {#join}

[最初のレポート](/ja/dbms/stage/quick-start/#export)の平均と新しい測定値を比較します。両ステージの READ 権限が必要です。ファイルごとに `READ()` を使い、センサー名で結合します。

```sql
SELECT P.NAME, P.VALUE, R.AVG_VALUE, P.VALUE - R.AVG_VALUE AS DELTA
FROM READ('@SYS.PLC_DATA/part-02.csv',
          'header=true', 'type.VALUE=DOUBLE') P
JOIN READ('@SYS.REPORTS/avg.parquet') R ON P.NAME = R.NAME
ORDER BY P.NAME;
```

| NAME | VALUE | AVG_VALUE | DELTA |
|---|---:|---:|---:|
| M1 | 25.0 | 22.0 | 3.0 |
| M2 | 27.0 | 25.0 | 2.0 |

## 11. 権限と一覧の欠落を確認する {#listing-errors}

| 現象 | 確認事項 |
|---|---|
| 開けない | `SHOW STAGES` の所有者と `CAN_READ`、指定パス、サーバー実行アカウントの権限を確認します。 |
| 一部のローカル項目がない | SELECT は探索中にアクセスを拒否された個別のファイルとサブフォルダーを集計からも除きます。直接指定すると失敗します。LIST STAGE は全体が失敗する場合があります。 |
| パスエラー | シンボリックリンクはたどりません。`../` など登録範囲外へのパスを除いてください。 |
| S3 の一覧と読み取りが異なる | 一覧取得と個別オブジェクト読み取りの権限を別々に確認します。 |
| HTTP(S)・FTP(S)・TFTP | 一覧には非対応です。既知のファイルパスを指定します。 |
| オプションエラー | [指定規則](/ja/dbms/sql/syntax/stage-syntax/#directory-options)で値、重複、データ用オプションとの混在を確認します。 |

SELECT は文の実行中に一覧をメモリーに保持します。`LIMIT` を小さくしても探索量や S3 リクエスト数は同じ割合では減りません。必要なフォルダーを直接指定してください。
