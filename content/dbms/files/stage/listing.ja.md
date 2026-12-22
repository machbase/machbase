---
type: dbms
title: "LIST STAGE · 一覧と複数ファイルの照会"
weight: 40
toc: true
description: "LIST STAGE と PREFIX、AFTER、LIMIT でファイルを探し、次のページを取得します。6 ファイルと JDBC で試せます。"
nextstep: files/stage/privileges
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`LIST STAGE` は共有先のファイルを **1 ファイルにつき 1 行**で表示します。測定値が 3 行の CSV も一覧では 1 行です。測定値は一覧の相対パスを `READ()` に渡して確認します。

**初めての方**は LIST_LAB で一覧を確認します。センサー CSV を 2 つ用意済みなら [PLC_DATA の実習](#pages) に進んでください。

{{< dbms-path "一覧からファイルを開く" "SHOW STAGES で名前を確認" "LIST STAGE で検索" "RELATIVE_PATH を選択" "READ で照会" >}}

[構文とオプション](/ja/dbms/sql/syntax/stage-syntax/#list)・[実習用ディレクトリ](#list-lab)・[次のページ](#next-page)・[複数ファイルの照会](#combine)

## サブフォルダーを含む一覧の実習 {#list-lab}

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

**ANALYST** で同じ論理 DB に接続します。[一覧確認用 SQL をダウンロード](/assets/dbms/stage/list-files.sql)

`machsql -f` で成功メッセージだけが表示され、一覧が出ない場合は [JDBC の例](#jdbc-pages)で確認します。SQL ファイルでは各 `LIST STAGE` 文を 1 行で記述します。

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

## PREFIX でフォルダーとファイル名を絞り込む {#prefix}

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

## AFTER と LIMIT で続きを取得する {#next-page}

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

### JDBC で最後のパスを自動的に引き継ぐ {#jdbc-pages}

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

## 一覧からファイルを開く {#open-file}

```sql
LIST STAGE SYS.LIST_LAB PREFIX 'logs/shift-b/part-02.csv';
SELECT NAME, VALUE
FROM READ('@SYS.LIST_LAB/logs/shift-b/part-02.csv', 'header=true')
ORDER BY NAME;
```

最初の文は 1 ファイル、次の文は M1 が 25.0、M2 が 27.0 の 2 行を返します。`PREFIX` にファイル名全体を指定しても末尾に `.bak` などが付いたパスに一致する場合があります。1 件を特定するときはパス全体を照合します。

終了後は **SYS** が `DROP STAGE SYS.LIST_LAB;` で今回の登録だけを解除します。展開したファイルは残ります。以降は最初の実習の `PLC_DATA` と `REPORTS` を使用します。

## PLC_DATA で 1 件ずつ取得する {#pages}

[最初の実習](/ja/dbms/files/stage/quick-start/)の `PLC_DATA` に [part-02.csv](/assets/dbms/stage/part-02.csv) を追加します。最初のファイルは 3 行、次は 2 行です。両方を同じディレクトリに置き、ANALYST で実行します。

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

## 同じステージの行をまとめる {#combine}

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

## 異なるステージの値を比較する {#join}

[最初のレポート](/ja/dbms/files/stage/quick-start/#export)の平均と新しい測定値を比較します。両ステージの READ 権限が必要です。ファイルごとに `READ()` を使い、センサー名で結合します。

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
