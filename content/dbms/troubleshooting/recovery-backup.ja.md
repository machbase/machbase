---
type: dbms
title: "バックアップ、復元、マウントの失敗"
weight: 50
toc: true
description: "復元後に空のデータベースが開いたり一部のテーブルが見えなかったりする場合は、復元先とバックアップ時点を先に確認します。"
aliases:
  - /dbms-9.0/troubleshooting/recovery-backup/
---

{{< dbms_since >}}

{{< callout type="warning" >}}
復元コマンドが失敗したホームでは、サーバーの起動、サービスの自動再起動、新しい DB の初期化を止めます。新しい DB が起動してもバックアップの既存データが復元されたことにはなりません。元データ、バックアップチェーン、失敗ログをそのまま保全してください。
{{< /callout >}}

| 症状 | 最初に確認 |
|---|---|
| バックアップディレクトリを作成できない | [パス、権限、保存領域](#failure-backup-restore) |
| 増分バックアップで `ERR-01654` | [TAG を含む期間バックアップ](#tag-range) |
| 復元に失敗する、または起動後に必要なテーブルがない | [ホーム、ポート、復元の終了結果](#restore-failed) |
| `Error in json load.` または以前のバックアップで値が欠落 | [旧形式のバックアップ](#older-images) |
| マウントや解除が失敗 | [別名、イメージ、開いたままの参照](#failure-mount) |

<a id="failure-backup-restore"></a>

[SHOW · VERIFY · RECLAIM](/ja/dbms/backup/troubleshooting/) · [旧形式](/ja/dbms/backup/migration/)

## バックアップ・復元が失敗する場合 {#backup-or-restore-fails}

バックアップ失敗時は、サーバープロセスの OS アカウントのパス権限、空き容量、同じパスの既存バックアップ、サーバーログを確認します。

```sql
SELECT * FROM V$STORAGE_USAGE;
```

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

バックアップは DB サーバーがアクセスするディレクトリに作成されます。`V$STORAGE_USAGE` は DB があるストレージの使用状況です。バックアップ先が別のデバイスなら、そのファイルシステムの空き容量を別途確認します。

## 増分バックアップの親が拒否される場合 {#tag-range}

{{< dbms_since "v9.0.0" >}}

統合形式では LOG を含むすべての期間指定を基準にできません。旧 TAG エラー ERR-01654 のほか INVALID_OPTION も確認し、[完全から再開](/ja/dbms/backup/incremental/)します。

## 復元の失敗または起動後のテーブル欠落 {#restore-failed}

以下は Standard Edition で物理インスタンスを復旧する手順です。論理 DB を復元する場合は [RESTORE DATABASE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#restore) の制約と権限を確認します。

1. 失敗した `machadmin -r` の終了コード、エラー原文、`machadmin.trc`、使用したバックアップパスを記録します。
2. `MACHBASE_HOME` と `DBS_PATH`、実際のバイナリ、サービス設定、接続ポートを照合します。復元元やほかのインスタンスのパスを指している場合は、復元を進めません。
3. [COPY_PATH](/ja/dbms/backup/transfer/) 全体を保管し、時点を VERIFY BACKUP で検証します。
4. 別のインストール先で **サーバーが停止し、物理 DB がないホーム** に復元します。テーブルバックアップはマウントして照会します。
5. 復元の成功を確認した場合だけ起動します。期待するテーブルと行数、時間範囲、NULL、業務キーを[復旧検証表](/ja/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist)に照らして確認します。

起動に成功してもデータが見えない場合は、接続先、現在の論理 DB、テーブル所有者、権限を再確認します。元データが残っている場合は検証が終わるまで従来の保管方針を維持してください。

`machadmin -d` は現在のインスタンスの物理 DB を破棄します。原因の確認や復元テストには使いません。本番インスタンスを直接置き換える場合は、バックアップの検証、切り戻し計画、明示的な承認を先に確認し、[段階別の置き換え手順](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#offline-instance-restore-machadmin-r)に従います。

## 以前のバックアップから復旧する場合 {#older-images}

{{< dbms_since "v9.0.0" >}}

### TRANSACTION の JSON 列で復元が失敗する {#restore-fails-on-a-json-column-in-a-transaction-table}

JDBC で SQL NULL をバインドした以前のバックアップでは、元データで `IS NULL` が真でも復元中に `Error in json load.` が発生することがあります。Standard の全体バックアップを、9.0 で修正された `machadmin -r` を使って空のホームに復元します。

サーバーをアップグレードしても、既存行の格納表現は自動では変わりません。**アップグレード後に新しく作成したバックアップ** にも以前の形式の行が残る場合があるので、作成日だけでは判断しないでください。

| 復旧方法 | 旧形式の JSON NULL の扱い |
|---|---|
| 別の空のホームで `machadmin -r` により DB 全体を復元 | 以下の条件に該当する値を SQL NULL に修正 |
| `MOUNT DATABASE` または SQL の `RESTORE DATABASE ... FROM DISK` | 修正なし。JSON 読み取りエラーの可能性あり |
| テーブル単位のバックアップ | この方式の自動修正は不可。検証済みの DB 全体のバックアップを用意 |

- 整合性検査に合格したバックアップで、NULL を許可する JSON 列の値が長さ 0 かつ NULL 表示が欠けている場合だけ SQL NULL として解釈します。元のバックアップは変更されません。
- `machadmin.trc` の `Restore legacy JSON NULL` でテーブル ID と修正件数を確認します。JSON 値の `null` はそのまま残ります。マウントには自動修正が適用されません。
- NOT NULL 列の 0 バイト値、長さが 0 より大きく解析できない JSON、整合性検査の失敗は自動修正の対象外です。エラーを保存して、検証済みの別のイメージを用意します。

[SQL NULL と JSON null の比較](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)のように、テーブルの行数と該当列の非 NULL 件数をそれぞれ照合します。修正と検証を終えたら、新しい全体バックアップを作成します。

### TAG と LOG のバックアップで一部の値が欠ける {#missing-values-in-tag-and-log-backups}

以下は該当する問題が修正される前に作成したイメージで確認する項目です。すべてのバックアップで発生する現象ではありません。元データが残っていれば、保管したコピーとは別に新しいバックアップを作成して比較してください。

| 以前のイメージの作成条件または症状 | 対処と確認 |
|---|---|
| TAG 期間バックアップの後の増分 | 起動失敗や欠落の危険があるため、期間条件のない全体バックアップから作り直す |
| TAG 入力中に作成した期間イメージ | 範囲外の観測が混ざっていないか確認し、新しいバックアップを作成 |
| TAG の大量入力中に作成した全体・増分バックアップで観測が欠落 | 元データがあれば全体バックアップを作り直す。なければ後続の増分までつなぎ、隔離環境に復元して欠落を確認 |
| TAG 入力中に作成したイメージで起動が完了しない | 修正済みバージョンで互換性のあるバックアップを別ホームに復元。必要なファイルが欠けていれば再バックアップ |
| 全行削除後にバックアップした TAG で以前の行が復活する、または新しい入力が見えない | 全体バックアップを新しく作成し、復元後に既存データと新規データを個別に確認 |
| 前回のバックアップ後に TAG を DELETE・UPDATE した増分 | 削除・補正した値を照合。旧バージョンで過去の行を補正していたら、アップグレード後に新しい全体バックアップからチェーンを開始 |
| 長い VARCHAR や UPDATE で長くなった TAG 値の欠落、`ERR-01874` | 元データからバックアップを作り直す。マウントで `ERR-01870` が出た場合は、対応する DB イメージを別途復元するか再バックアップ |
| TAG メタデータの削除中に作成したバックアップ | テーブルの欠落や起動失敗の有無を確認後、新しいバックアップを作成 |
| `INDEX_TYPE TAG` インデックスの検索で `ERR-01882` | 互換性のある修正済みバージョンで復元し、インデックスの再構築状態と結果を確認 |
| インデックス付き LOG の期間バックアップで起動失敗、またはマウント後の検索結果が欠落 | 修正済みバージョンで別途復元し、インデックス条件を指定した結果と元データを比較するか、バックアップを再作成 |
| 過去の `_ARRIVAL_TIME` を指定した LOG 入力が以前の増分バックアップで欠落 | 元 DB と復元先の件数と過去時刻のサンプルを照合し、元データがあれば新しい全体バックアップを作成 |

元データがない場合や互換性が不明な場合は、既存イメージを加工せず、作成時と復元時のバージョン、失敗段階、テーブルの種類、最初のエラー、ログをまとめてサポート担当者に伝えてください。

<a id="failure-mount"></a>

## 復元後にステージを開けない場合 {#stage-disabled}

{{< dbms_since "v9.0.0" >}} Standard Edition

論理復元は現在のステージと権限を維持します。全体復元では個人・Internal は空になり External は無効になります。ファイルは別途保管してください。マウント時はアクセスできません。[復元後の確認](/ja/dbms/stage/restore/#verify)

## マウントが失敗する場合 {#mounting-fails}

[対応表](/ja/dbms/reference/support-scope-constraints/backup-mount/)を確認し、マウント一覧、別名、バックアップパス、サーバープロセスの読み取り権限を照合します。マウントは読み取り専用の検証です。マウントに成功しても別途復元テストが必要です。

```sql
SELECT * FROM V$STORAGE_MOUNT_DATABASES;
```

以下は `SYS` 所有の `target_table` があるバックアップの例です。自分のパス、所有者、テーブル名に置き換えます。`USE backup_check` で切り替えずに `別名.所有者.テーブル` で照会します。

```sql
MOUNT DATABASE '/backup/sc15_snapshot' TO backup_check;
```

マウントが成功した場合だけ、上記の[マウント一覧](/ja/dbms/reference/system-catalog/vstorage-mount/#query)の `MOUNTDB` と `PATH` が例の別名と実際のイメージパスに一致することを確認してから次に進みます。`ERR-02839` は別名と接続状態の確認が必要なエラーです。バックアップに行が 0 件という意味ではありません。

```sql
SELECT COUNT(*) FROM backup_check.sys.target_table;
```

照会した件数をバックアップ時の記録と比較します。確認を終えてカーソルを閉じてから、今回接続した別名だけを解除します。

```sql
UMOUNT DATABASE backup_check;
```

解除に失敗したら、対象のマウントを参照するカーソルを閉じ、実行中の文を終了してから再試行します。`V$STORAGE_MOUNT_DATABASES` から別名が消えたことを確認します。マウントや復元に失敗しても DB ファイルやサーバーのメタデータを手動で変更しないでください。
