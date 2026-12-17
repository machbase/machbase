---
type: docs
title: '13.1 はじめに'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfe/getting-started/
---

{{< dbms_since "v9.0.0" >}}

[実習用CSVファイル](/assets/dbms-9.0/dfe/samples.zip) · [SQLとPythonの例](/assets/dbms-9.0/dfe/sql-examples.zip)

DBサーバーで両方のアーカイブを同じ場所に展開します。空の実習用ディレクトリを作成できるサーバー実行ユーザーで、展開先から次を実行します。Windowsでは絶対パスを変更してください。

```bash
mkdir /srv/export && cp samples/*.csv /srv/export/
```

実行ごとに新しいディレクトリを使用します。一般のDBユーザーにはディレクトリのREAD権限とCOPY権限が必要です。設定手順は次の節を参照してください。 [13.11 権限と運用](../operations/)

センサー配列の実習は [SQL と Python の例](../#array-lab)だけを使います。CSV サンプルを置かず、別の空ディレクトリから始めてください。

## 1行を保存して読む

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

machsqlに`1 row(s) saved.`と表示され、再照会すると4659が返ります。
同じパスでCOPYを繰り返すと`DESTINATION_EXISTS`になります。
新しいファイル名を使ってください。

## mixed.csvの確認

```csv
id,v
1,10
2,NULL
3,20
4,0
```

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

期待値は **4、3、30、10** です。COUNT(v)とAVG(v)はNULLを除外し、0を含めます。各形式を再照会したとき、この4つの値を比較します。

## 一括実行

新しいテストDBで本文の例と重複しないようにSQLファイル01〜05を順に実行します。
05は`dfe_events`と`dfe_sensor`を作成します。
06〜07はリモートの宛先を変更してから使用し、08（SYS権限管理）と09（エラー再現）は必要な文だけを実行します。

[01-quickstart.sql](/assets/dbms-9.0/dfe/sql/01-quickstart.sql) · [13.3 ローカルファイルとfile URI](../local/) · [13.4 出力形式別の使い方](../formats/) · [13.8 DFQとDFEによるファイル変換](../conversion/) · [13.9 テーブルデータの抽出と分析結果の保存](../table-export/)
