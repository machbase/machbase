---
type: dbms
title: "バックアップ・マウント・復元"
weight: 145
toc: true
description: "復旧目的から対象を選び、DISK と S3 のバックアップを検証します。"
nextstep: backup/first
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**バックアップ**（Backup）は、障害や誤操作に備えて、ある時点のデータとその構造を別の保存先に保管する作業です。保存したファイルと復旧に必要な情報をまとめて**バックアップイメージ**と呼びます。

午前中にセンサーの記録 2 件をバックアップし、午後に 1 件追加したとします。午前の記録を確認するにはイメージを**マウント**（Mount）します。稼働中のサーバーで読み取り専用の別名を付け、保存した 2 件と現在の 3 件を比較できます。

午前の状態から書き込みを再開するには**復元**（Restore）します。個別 DB のイメージを別名で復元すれば、原本とは独立して読み書きできます。利用者と権限を含むインスタンス全体の復旧には、全体のイメージとオフライン復元が必要です。

{{< dbms-figure "backup-choices" >}}

## どの時点のデータを残すか {#points}

**完全バックアップ**は選択した範囲全体を保存します。**増分バックアップ**は前の完全または増分の時点を基準に変更分を保存し、変わらないデータは再利用します。午後の増分時点を復元すると、追加した 1 件を含む 3 件すべてを読めます。

{{< dbms-path "センサー記録の 2 つの復旧時点" "午前の完全 · 2 件" "午後に 1 件追加" "増分を保存" "午後を復元 · 3 件" >}}

特定の期間の観測を保存するには**期間バックアップ**を使います。抽出基準となる時刻はテーブルの種類によって変わります。期間指定のイメージは増分の基準には使えません。

## 復旧目的に合う範囲を選ぶ {#choose-scope}

**対象範囲**は何を保存するか、**方式**はそれをどう保存するかを決めます。例えば SALES だけを選んでも完全バックアップを作成できます。この場合「完全」は SALES 内の全データを指し、ほかの DB は含みません。

Machbase Standard の DISK と S3 のバックアップ形式は共通です。利用できる復旧方法はイメージ作成時に選んだ対象範囲で決まります。

| 目的 | バックアップの先頭 | マウント | 復元 |
|---|---|---|---|
| インスタンス全体 | `BACKUP DATABASE` | 不可 | オフライン `machadmin -r` |
| 既定 DB のみ | `BACKUP DATABASE MACHBASEDB` | DB / TABLE | ユーザー DB に復元 |
| ユーザー DB | `BACKUP DATABASE SALES` | DB / TABLE | `RESTORE DATABASE` |
| テーブル 1 個 | `BACKUP TABLE SYS.SENSOR` | DB / TABLE | マウント後に行をコピー |

> DB が 1 つでも名前を省略すると**インスタンス**全体です。ユーザー DB では省略できません。[旧形式の移行](/ja/dbms/backup/migration/)を確認し、[ステージのファイル](/ja/dbms/stage/restore/)は別に保管します。

[実習 ZIP](/assets/dbms/backup/backup-lab.zip) · [SQL リファレンス](/ja/dbms/sql/syntax/backup-restore-mount-syntax/) · [障害復旧](/ja/dbms/backup/troubleshooting/)

## 準備と保存先 {#start}

{{< dbms-cards >}}
backup/first|最初の実習 · SALES の復元|2 行をバックアップし、マウントと復元先で照合します。
backup/scope|インスタンス・DB・テーブルの選択|名前の省略と対象テーブルの違い
backup/disk|DISK パスと権限|専用フォルダーとパスの制約、権限
backup/s3|S3 と MinIO の設定|エンドポイント、リージョン、認証と条件付き書き込み
backup/stage|S3 ステージへのバックアップ|VAULT の登録と権限の委任
{{< /dbms-cards >}}

## 作成と検証 {#create}

{{< dbms-cards >}}
backup/full|完全バックアップと同時操作|コミット時点と操作の競合
backup/incremental|増分バックアップ · AFTER|同じ親の下に変更分を保存して比較します。
backup/range|期間バックアップ|両端の時刻とテーブルごとの抽出基準
backup/options|圧縮と並列処理|LZ4 と並列数の選択
backup/show|一覧と詳細 · SHOW BACKUP|履歴、一覧、詳細の区別
backup/verify|整合性検証 · VERIFY|共有ブロックの検証と復元テスト
{{< /dbms-cards >}}

## 照会・復元・移行 {#recover}

{{< dbms-cards >}}
backup/mount|DB のマウント|別名で過去のデータを照会
backup/mount-table|テーブルのマウント|現在の DB で過去のテーブルと比較
backup/online|オンライン DB 復元|ユーザー DB の新規作成、所有者の対応付けと置換
backup/offline|オフライン全体復元|別のホームで machadmin を使って復旧
backup/transfer|コピーとサーバー移行|COPY_PATH でコピー範囲を判定
{{< /dbms-cards >}}

## 運用と障害対応 {#operate}

{{< dbms-cards >}}
backup/cleanup|時点の削除と領域回収|共有オブジェクトを保持して不要な時点を削除
backup/policy|自動バックアップポリシー|実行間隔、完全バックアップ周期と保持条件
backup/monitor|監視と容量見積もり|ジョブ・保存先の統計と空き容量
backup/troubleshooting|障害復旧と再試行|失敗した段階を調べて原本を保護
backup/migration|旧バージョンからの移行|旧形式とスクリプトの点検
{{< /dbms-cards >}}
