---
type: dbms
title: 外部ストレージの登録 · EXTERNAL STAGE
weight: 20
toc: true
description: "管理するアカウントを決め、サーバーのディレクトリを登録します。名前の変更と保存先の切り替えを使い分けます。"
nextstep: stage/storage
aliases:
  - /dbms/files/stage/manage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**誰が利用者を管理しますか。** ファイルの利用だけを許可する場合は SYS を所有者にします。チームが名前や権限を管理する場合は、SYS がチームのアカウントを所有者に指定して登録します。

## 所有者を指定して登録する {#owner}

[センサーの実習](/ja/dbms/stage/quick-start/)とは別の例です。サーバーに `/srv/analyst/inbox` を作成し、`upload.csv` を置きます。SYS で既存の ANALYST を所有者に指定します。

```sql
CREATE STAGE ANALYST.INBOX
    LOCATION '/srv/analyst/inbox'
    READ WRITE
    COMMENT 'Daily CSV';
DESC STAGE ANALYST.INBOX;
```

ANALYST で接続すると追加の `GRANT` なしで次の 2 文を実行できます。自分のステージでは `ANALYST.` を省略できます。

```sql
SELECT * FROM '@INBOX/' ORDER BY RELATIVE_PATH;
SELECT * FROM READ('@INBOX/upload.csv', 'header=true') LIMIT 5;
```

- インスタンス全体で所有者ごとに一意な名前を引用符なしで指定します。
- `LOCATION` にはサーバーから参照できる既存ディレクトリの絶対パス、ローカルの `file://` URI、または[リモートの基準 URL](/ja/dbms/stage/storage/)を指定します。
- `IF NOT EXISTS` は同名のステージの場所と権限を維持します。配備後に `DESC STAGE` で実際の場所を確認します。

## 名前だけを変更する {#rename}

SYS または所有者で実行します。ステージ ID と権限は維持されます。旧名を参照するアプリケーションの SQL も更新します。

```sql
ALTER STAGE ANALYST.INBOX RENAME TO DAILY_INPUT;
DESC STAGE ANALYST.DAILY_INPUT;
```

## 保存先を切り替える {#move}

1. SYS が新しい保存先とプロファイルを別名で登録します。
2. 必要な[アクセス権](/ja/dbms/stage/privileges/)を付与し、実際の利用者で一覧とデータを確認します。
3. ビューとアプリケーションのパスを変更し、開いたカーソルを閉じます。使用中のステージやビューが依存するステージは名前変更も削除もできません。
4. 使わなくなった登録だけを解除します。

```sql
DROP STAGE IF EXISTS ANALYST.DAILY_INPUT;
```

`upload.csv` は残ります。同じ名前で作り直すと新しい ID が割り当てられ、以前の権限は復元されません。アカウントを削除する前に、そのアカウントが所有するステージも整理します。

[CREATE・ALTER・DROP の構文](/ja/dbms/sql/syntax/stage-syntax/#create)
