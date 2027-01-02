---
type: dbms
title: "コピーとサーバー移行"
weight: 160
toc: true
description: "COPY_PATH でコピー範囲を判定"
nextstep: backup/cleanup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS で `SHOW BACKUP '/backup/sales/inc1';` を実行し **MANAGEMENT_STATE と COPY_PATH** を確認します。DISK と S3 は同じ形式でコピー後の登録は不要です。

| 状態 | コピー範囲 |
|---|---|
| STANDALONE | 共有前の完全または期間の時点全体 |
| SHARED | 最初の完全と増分を含む親全体 |
| INCOMPLETE | 中止して原本と管理情報を復旧 |

1. 親のバックアップ、削除、回収、ポリシーを停止し、原本と重ならない空の宛先を使います。
2. `.machbase/` と `.machbase-shared` を含め相対パスとバイト列を維持します。他のファイルが完了してから各 backup.manifest を最後に公開します。
3. 保存する全時点を宛先で検証し、別環境で復元、再起動、書き込みを試します。

## DISK → S3 {#copy}

COPY_PATH が `/backup/sales` の AWS CLI 例です。空の宛先で他の処理を止めて実行します。

```bash
src=/backup/sales
dst=s3://my-bucket/archive/sales
aws s3 cp "$src/" "$dst/" --recursive --exclude '*/backup.manifest' &&
  aws s3 cp "$src/" "$dst/" --recursive --exclude '*' --include '*/backup.manifest'
```

```sql
SHOW BACKUP 's3://my-bucket/archive/sales';
VERIFY BACKUP 's3://my-bucket/archive/sales/full';
VERIFY BACKUP 's3://my-bucket/archive/sales/inc1';
```

S3 から DISK または S3 へは src と dst を変更します。DISK 間は非公開の一時フォルダーに隠しファイルもコピーし同じファイルシステム内で改名して公開します。OS 変更時は権限、大小文字、外部ディスクのパスを確認します。

> **1 か所は 1 台で管理**します。別サーバーのマウントや復元は検出できません。個別の期限ルールやステージ操作で削除しないでください。
