---
type: dbms
title: サーバーのパスや file URI に出力する
weight: 30
toc: true
description: サーバー上の絶対パスと file URI を使い分け、測定値の大きい 2 件を TSV に保存します。
nextstep: files/export/formats/tsv
aliases:
  - /dbms/dfe/local/
  - /dbms-9.0/dfe/local/
---

{{< dbms_since "v9.0.0" >}}

相対パスはサーバープロセスの作業ディレクトリを基準に解決します。親ディレクトリを先に作成し、絶対パスを使います。サーバー実行ユーザーに書き込み権限が必要です。

```text
/srv/export/top2.tsv
file:///srv/export/top2.tsv
file:///C:/export/top2.tsv
file:///C:/daily%20reports/top2.tsv
```

Unix では最初の 2 つのパスが同じファイルを指します。URI 内の空白は %20 にエンコードします。最後の 2 つは Windows のパスです。

同じファイルにパスと URI でそれぞれ出力すると、2 回目は既存ファイルと競合します。[書き込みモード](/ja/dbms/files/export/syntax/#create-or-replace)を確認し、実習ごとに新しいパスを選んでください。

## 測定値の大きい 2 件を保存する {#save-the-two-highest-readings}

[はじめに](/ja/dbms/files/export/getting-started/) · [02-local.sql](/assets/dbms-9.0/dfe/sql/02-local.sql)

`mixed.csv` には 10、NULL、20、0 が入っています。NULL を除き、大きい順に 2 行を選びます。出力のヘッダーは `reading` なので、再読込時には `type.reading=LONG` を指定します。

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

| id | reading |
|---:|---:|
| 3 | 20 |
| 1 | 10 |

COPY は親ディレクトリで一時ファイルを完成させてから最終名で保存します。同じ名前を同時に作成しようとした場合は 1 件だけ成功し、既存ファイルは保持されます。
