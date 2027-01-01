---
type: dbms
title: "ファイルのコピー・移動・削除"
weight: 60
toc: true
description: "元のバイト列をコピーし、パスを変更して確認済みのファイルを 1 つ削除します。"
nextstep: stage/directory-actions
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` は [machsql の PUT・GET](/ja/dbms/reference/command-line-tools/machsql/#transfer-paths) では**クライアント**、[ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/#paths) では **DB サーバー**のパスです。

届いた CSV を残してコピーを操作します。[バックアップ実習の手順 3](/ja/dbms/stage/backup/#prepare) を終えた B で実行します。ここではコピーだけを変更します。

## 1. コピーを作成する {#copy}

```sql
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO '2026/check.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.DATA/2026/' ORDER BY RELATIVE_PATH;
```

2 ファイルのサイズは同じです。拡張子を変えても内容、圧縮形式、文字コードは変わりません。形式の変換には [DFE](/ja/dbms/files/export/conversion/) を使います。

## 2. 同じフォルダーで改名し、ルートに移動する {#rename}

```sql
ALTER STAGE SYS.DATA RENAME FILE '2026/check.csv' TO '2026/review.csv';
ALTER STAGE SYS.DATA RENAME FILE '2026/review.csv' TO 'review.csv';
SELECT RELATIVE_PATH FROM '@SYS.DATA/' WHERE ENTRY_TYPE = 'FILE';
```

```text
@SYS.DATA/
  2026/check.csv  →  2026/review.csv  →  review.csv
  2026/sensor.csv
```

**両方のパスが SYS.DATA のルートから始まります。** 別のステージへ移動する場合は、宛先に所有者と最終ファイル名を含めます。

```sql
ALTER STAGE SYS.DATA RENAME FILE 'review.csv' TO '@SYS.LAB_BACKUP/review.csv';
SELECT RELATIVE_PATH FROM '@SYS.LAB_BACKUP/' WHERE RELATIVE_PATH = 'review.csv';
```

## 3. コピーだけを削除する {#drop}

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

全手順が成功し、今回移動したファイルだと確認してから実行します。`IF EXISTS` はファイルがない場合だけ有効です。権限不足や種類の違いはエラーになります。

```sql
ALTER STAGE SYS.LAB_BACKUP DROP FILE IF EXISTS 'review.csv';
```

## パスを選ぶ {#paths}

| SQL | 元 | 先 |
|---|---|---|
| COPY FILE / RENAME FILE | `'2026/a.csv'` | `'b.csv'`, `'@SYS.LAB_BACKUP/b.csv'` |
| COPY FILE | `'file:///data/lab/import/part-01.csv'` | `'2026/a.csv'` |
| COPY FILE | `'2026/a.csv'` | `'file:///data/lab/export/a.csv'` |

この SQL の `file://` は DB サーバーのパスです。URI 内の空白は `%20` にします。直接 URI は COPY FILE の片側にだけ指定できます。リモートの場所はステージに登録します。

ローカルと NAS では宛先の親が必要です。既存の宛先、空のパス、ルート自体、範囲外への移動、ワイルドカード、同一実体への操作は拒否されます。

[必要な権限](/ja/dbms/stage/privileges/#changes) · [部分成功からの復旧](/ja/dbms/stage/operations/#partial)

## ステージ間のパス {#qualified}

元と先の両方にステージを指定できます。[Internal 実習](/ja/dbms/stage/internal/)の `ALTER STAGE REPORTS COPY FILE '@~/archive/part-01.csv' TO 'part-01.csv';` は個人領域から REPORTS へコピーします。両方とも相対パスの場合は REPORTS が起点です。先頭の @ が名前の一部なら `./@name/file.csv` とします。
