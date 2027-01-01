---
type: dbms
title: "最初の実習 · 自分の CSV を作る"
weight: 1
toc: true
description: "テーブルやサーバーのフォルダーを用意せず、42 を保存して読み戻します。"
nextstep: stage/transfer
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Standard に一般アカウントで接続します。続けて実習する場合は USER1 を使います。`@~` はログインした利用者の個人領域で、DB サーバーが管理します。

## 1. ルートを確認する {#check}

```sql
SELECT * FROM '@~/' ORDER BY RELATIVE_PATH;
```

初回は 0 行です。`part-01.csv` または `archive/` が既にあれば別の実習アカウントを使います。同名ファイルへの出力は失敗し、既存の内容は残ります。

## 2. 1 行を保存して読む {#read}

[10-personal.sql](/assets/dbms/stage/10-personal.sql)

```sql
COPY (SELECT CAST(42 AS LONG) AS ID)
TO FILE '@~/part-01.csv' FORMAT CSV;

SELECT ID FROM READ('@~/part-01.csv', 'header=true');
```

| ID |
|---:|
| 42 |

COPY は見出し付きで CSV を保存します。`header=true` は先頭行を列名として読み取ります。フォルダーなら一覧、ファイルならデータを確認できます。

[archive に移動する](/ja/dbms/stage/personal/) · [CSV を Parquet に変換する](/ja/dbms/files/#personal)

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/)
