---
type: dbms
title: "個人領域 · USER STAGE"
weight: 3
toc: true
description: "@~ のファイルを移動し、DB を切り替えたときの動作を確認します。"
nextstep: stage/internal
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [CSV を送り Parquet を取得](/ja/dbms/cookbook/stage-transfer/)

[最初の実習](/ja/dbms/stage/first/)と同じ利用者でファイルを移動します。操作対象は `@~`、パスは単一引用符で囲んだ文字列です。

[11-archive.sql](/assets/dbms/stage/11-archive.sql)

```sql
ALTER STAGE @~ ADD DIRECTORY 'archive';
ALTER STAGE @~ RENAME FILE 'part-01.csv' TO 'archive/part-01.csv';

SELECT RELATIVE_PATH, SIZE_BYTES FROM '@~/archive/' ORDER BY RELATIVE_PATH;
```

| RELATIVE_PATH | SIZE_BYTES |
|---|---:|
| archive/part-01.csv | 8 |

結果はルートからの相対パスです。`@~/` の後に一度だけ付けます。

```sql
SELECT ID FROM READ('@~/archive/part-01.csv', 'header=true');
```

## アカウントと DB の切り替え {#scope}

- 個人領域はインスタンス内でアカウントごとに 1 つです。初回利用時に保存先が作られます。`USE` で別の利用可能な DB に移っても同じ照会は 42 を返します。
- USER2 の `@~` は USER2 の領域です。SYS の個人領域も共有できません。必要なファイルだけを [Internal](/ja/dbms/stage/internal/) にコピーします。
- ファイルとサブフォルダーは操作できます。領域自体の作成・削除・改名・モード変更・権限付与や永続ビューからの参照はできません。
