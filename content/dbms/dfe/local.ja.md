---
type: docs
title: '13.3 ローカルファイルとfile URI'
weight: 30
toc: true
aliases:
  - /dbms-8.9/dfe/local/
---

{{< dbms_since "v8.9.0" >}}

相対パスはサーバープロセスの作業ディレクトリを基準に解決します。親ディレクトリを先に作成し、絶対パスを使います。サーバー実行ユーザーに書き込み権限が必要です。

```text
/srv/export/top2.tsv
file:///srv/export/top2.tsv
file:///C:/export/top2.tsv
file:///C:/daily%20reports/top2.tsv
```

Unixでは最初の2つは同じファイルを指します。URIの空白は%20とします。最後の2つはWindowsのパスです。

## 上位2件の保存

[13.1 はじめに](../getting-started/) · [02-local.sql](/assets/dbms-8.9/dfe/sql/02-local.sql)

```sql
COPY (
    SELECT id, v AS reading FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    WHERE v IS NOT NULL
    ORDER BY v DESC, id LIMIT 2
)
TO FILE 'file:///srv/export/top2.tsv'
FORMAT TSV;

SELECT id, reading FROM READ('/srv/export/top2.tsv', 'format=tsv',
    'header=true', 'type.id=LONG', 'type.reading=LONG') ORDER BY reading DESC;
```

結果は(3, 20)と(1, 10)です。
別名readingがヘッダーになります。
COPYは親ディレクトリで一時ファイルを完成させてから公開します。
同じ名前で同時に作成すると1件だけが成功し、既存ファイルは保持されます。
