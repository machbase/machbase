---
type: dbms
title: "障害復旧と再試行"
weight: 200
toc: true
description: "失敗した段階を調べて原本を保護"
nextstep: backup/migration
---

{{< dbms_since "v9.0.0" >}} Standard Edition

失敗したパスとログを保管します。結果が不明なら新しい保存先を使います。

```sql
SHOW BACKUP '/backup/sales';
SELECT URI, STATE, LAST_ERROR FROM V$BACKUP_HISTORY
WHERE URI LIKE '/backup/sales/%' ORDER BY START_TIME DESC;
SELECT URI, STATE FROM V$BACKUP_JOBS;
```

| 症状 | 対処 |
|---|---|
| PENDING | 公開先と履歴を比較し、接続を復旧、予定を停止して再確認します。 |
| ACCESS_DENIED · STAGE_CHANGED | DB 権限、登録 ID、プロファイルの接続先と保存先権限を確認します。 |
| 使用中 | マウントとカーソルを確認し、検証・復元・増分の終了を待ちます。 |
| SOURCE_CHANGED・チェックサムエラー | 正常なコピーから COPY_PATH 全体を復旧し、各時点を検証します。 |
| S3 request failed | operation と http を保存先ログと照合し、401・403 では認証元と権限を確認します。 |
| 自動バックアップ失敗 | LAST_ERROR と元 ID を確認し、有効な状態で EXECUTE 後に照合します。 |

予約情報、マニフェスト、共有オブジェクトを手動で変更・削除しないでください。[復元の診断](/ja/dbms/troubleshooting/recovery-backup/)

## 診断例 {#diagnostics}

| 診断 | 確認内容 |
|---|---|
| `ERR-02317` | ユーザー DB の名前省略、または AFTER の親の不一致。 |
| `ERR-02848` · INVALID_OPTION | 全体のマウント、期間の基準、破損、S3 ステージ指定を詳細メッセージで区別します。 |
| `ERR-02031` · Resource busy | 同じ原本の処理終了後に順番に実行します。 |
