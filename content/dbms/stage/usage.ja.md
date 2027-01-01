---
type: dbms
title: "保存場所と使用量の管理"
weight: 85
toc: true
description: "所有者別の使用量と書き込みの予約量を確認します。"
nextstep: stage/restore
---

{{< dbms_since "v9.0.0" >}} Standard Edition

PUT 開始時と公開直前に使用量を確認し、各チャンク書き込み前にも予約量を含めて上限を検査します。[失敗時の確認](/ja/dbms/stage/transfer-errors/#errors)

WRITE 権限を持つ USER2 が `@USER1.REPORTS/` に書き込むと、所有者 USER1 の使用量に加算されます。個人領域と Internal は合算し、External は保存先で管理します。

## 上限超過を調べる {#quota}

```sql
SELECT OWNER_ID, USED_BYTES, RESERVED_BYTES, USER_QUOTA, TOTAL_QUOTA
FROM M$SYS_STAGE_USAGE ORDER BY OWNER_ID;
```

一般利用者は自分の使用量、SYS は所有者別の使用量を確認できます。`USED_BYTES` は照会時の再集計値、`RESERVED_BYTES` は未公開の書き込みの予約量です。

10 GiB のうち使用済み 8 GiB、予約 1 GiB なら 2 GiB の追加は上限を超えます。`STAGE_QUOTA` 発生時は進行中の書き込みと全体上限を確認し、不要ファイルの整理か上限調整を行います。

初回予約時にサイズを再集計し、チャンクごとに同時予約も確認します。ファイル数が多いと照会と書き込み開始に時間がかかります。

## machbase.conf {#settings}

| 設定 | 既定値 | 対象 |
|---|---|---|
| STAGE_HOME | `$MACHBASE_HOME/stage` | 個人・Internal 専用のローカルパス |
| STAGE_USER_QUOTA | 10 GiB | 所有者別 |
| STAGE_TOTAL_QUOTA | 100 GiB | インスタンス全体 |

バイトまたは K、M、G で指定し、サーバーを再起動します。新規インスタンスの例です。

```ini
DBS_PATH = /data/dbs
STAGE_HOME = /data/stage
STAGE_USER_QUOTA = 10G
STAGE_TOTAL_QUOTA = 100G
```

- 絶対パスを使い、シンボリックリンクと DB パスとの重複・親子関係を避けます。例では `/data` と `/data/dbs/stage` は起動時に拒否されます。
- `STAGE_HOME/<generation>/<ownerID>-<stageID>/` の 64 桁の世代 ID は共通です。起動失敗時は元のマウントと所有権を復旧し、直接編集や空のパスへの置換を避けます。
- ルートと世代ディレクトリはサーバーアカウントが所有し、読み書きと探索が必要です。POSIX は 0700 を推奨し、グループとその他の書き込みは禁止です。Windows はサーバーアカウント、SYSTEM、組み込み Administrators のみ書き込みを許可します。権限は自動修正されません。
