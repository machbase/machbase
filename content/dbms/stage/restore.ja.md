---
type: dbms
title: "バックアップ・復元とファイルの保護"
weight: 87
toc: true
description: "論理復元と全体復元での定義・権限・ファイルの違いを確認します。"
nextstep: stage/transfer-errors
---

{{< dbms_since "v9.0.0" >}} Standard Edition

> **DB バックアップにステージのファイルは含まれません。** 独立した保存先にコピーして内容を照合します。同じインスタンスの別の Internal に複製しても全体復元では戻りません。

## 移行前の確認 {#format}

グローバルステージを使う Standard は QP カタログ形式 4 が必要です。旧形式 DB の直接オープンと旧形式バックアップの復元はできません。元を保管し、旧環境でデータ、ファイル、定義、権限を出力して別の新規 DB で検証します。

## 操作ごとの結果 {#scope}

| 操作 | 結果 |
|---|---|
| USE · DROP DATABASE · REPLACE | 既存のステージ、権限、ファイルを維持 |
| 再起動 | 同じ世代とファイルを維持 |
| 論理バックアップ・復元 | 定義・権限・ファイルを除外し、現在のインスタンスの定義と権限を使用 |
| 全体復元 | 定義と明示的な権限を維持。個人・Internal は新しい世代で空になり External は無効 |
| マウント | ステージと依存ビューからのファイルアクセスを遮断 |

論理復元ではビューが参照するステージの世代、ID、名前、所有者 ID と名前がバックアップ時と一致する必要があります。同名で再作成しても ID は変わります。`REMAP OWNER` でビュー所有者を変更してもステージ所有者は変わりません。

## 全体復元後の点検 {#verify}

```sql
SELECT STAGE_ID, OWNER_NAME, NAME, STAGE_TYPE, ENABLED, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

1. 個人・Internal は別途保管したファイルを[再搬入](/ja/dbms/stage/backup/#backup)します。旧世代を直接接続しないでください。
2. `ENABLED=0` の External は SYS も開けません。パスとプロファイルを確認し、新規登録して権限を付与します。同名を使う場合は依存ビューの定義を保存し、ビューと旧登録を削除してからステージとビューを再作成します。
3. 実際のアカウントで一覧とサンプル値を照合します。[旧構文からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)

## GET → PUT {#preserve}

復元前に [GET](/ja/dbms/stage/transfer/) で必要なファイルを別の保存先に保管し照合します。スナップショット復旧前に転送を完了または中断します。復元後はフォルダーを作り PUT で戻します。ROLLBACK で完了済み転送は戻せません。

## S3 · BACKUP {#backup-destination}

[オンライン S3 バックアップ](/ja/dbms/backup/stage/)は External S3 ステージを保存先に指定できます。個人・Internal・ローカルは不可です。ALTER STAGE でバックアップのファイルを削除せず[時点単位で削除](/ja/dbms/backup/cleanup/)します。
