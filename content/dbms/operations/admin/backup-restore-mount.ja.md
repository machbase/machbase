---
type: dbms
title: "バックアップ、復元、マウントの手順"
weight: 80
toc: true
description: "復旧時点と必要なデータの範囲を決めます。同じバックアップでも、読み取り専用のマウントとサービス復旧では前提条件が異なります。"
aliases:
  - /neo/sql/backup-mount/
  - /dbms/operations-configuration-recovery/backup-restore-mount/
  - /dbms-9.0/operations-configuration-recovery/backup-restore-mount/
---

{{< dbms_since >}}

**先月の数値の確認**には[マウント](#database-mount)を、**インスタンス全体の復旧**には[オフライン復元](#offline-restore)を使います。バックアップ時点の行数と代表値を記録しておくと、復元したデータと現在の運用データを区別して照合できます。

{{< dbms-figure "backup" >}}

[SQL 構文](/ja/dbms/sql/syntax/backup-restore-mount-syntax/) · [エディション別の対応表](/ja/dbms/reference/support-scope-constraints/backup-mount/) · [復元失敗の診断](/ja/dbms/troubleshooting/recovery-backup/)

<a id="backup"></a>

## バックアップ方式の選択 {#choose-a-backup-method}

| 目的 | 方式 |
|------|------|
| インスタンス全体の復旧基準点 | データベースのフルバックアップ |
| 特定テーブルの移動・保持 | テーブルバックアップ |
| 前回バックアップ以降の変更 | 増分バックアップ |
| 特定時間範囲のアーカイブ | 期間バックアップ |
| 稼働中にバックアップを参照 | 読み取り専用マウント |
| 論理データベースを一つ復元 | 8.7.0 以降の Standard Edition の `RESTORE DATABASE` |
| インスタンス全体を復旧 | Standard Edition の `machadmin -r` でオフライン復元 |

方式を選ぶ前に、現行リリースの Edition、テーブルタイプ、増分チェーン、マウント・復元のサポート範囲を確認します。

<a id="backup-full"></a>

## フルバックアップ {#full-backup}

フルバックアップは単独で復旧できる基準点です。イメージに `backup.manifest` が含まれている場合はデータファイルと一緒に保管します。バックアップにも元のデータと同じアクセス制御、暗号化、保持基準を適用します。

- バックアップパスにアクセスするのはサーバープロセスです。
- 保存先ファイルシステムの空き容量とクォータを確認します。
- 開始・終了時刻、エラー、出力サイズを記録します。
- バックアップと元データの唯一のコピーを同じ障害ドメインに置かないでください。
- 定期的に隔離サーバーへ復元し、主要テーブルを検証します。

<a id="backup-table"></a>

<a id="table-backup-ref"></a>

## テーブルバックアップ {#table-backup}

一つのテーブルの履歴を調べるには、テーブル種別の対応状況とバックアップに含まれるインデックスやメタデータの範囲を確認してから、テーブルのバックアップをマウントします。`BACKUP TABLE` のイメージは `machadmin -r` によるインスタンス復旧には使えません。測定値を照合し、キーの重複を確認してから、必要な行だけを別のテーブルに移して検証します。

<a id="backup-incremental-after"></a>

<a id="incremental-backup-and-after-ref"></a>

## 増分バックアップと AFTER {#incremental-backup-and-after}

基準のバックアップとその後の増分を一つのチェーンとして管理します。変更量だけで必要容量を見積もると不足する場合があります。増分にもバックアップ時点の [TRANSACTION テーブル](/ja/dbms/tables/transaction/backup-restore-mount/)の完全なスナップショットが含まれます。

{{< dbms-path "増分バックアップの例" "月曜のフルバックアップ" "火曜の増分" "水曜の増分" "水曜のパスを指定して復元" >}}

水曜の時点まで復旧するには三つとも保管します。火曜のイメージがないとき、水曜のイメージだけで復元できるとは限りません。チェーンがすべてそろい、復元試験に成功した時点を選んでください。

- 各バックアップの基準となるイメージと、作成した順序を記録します。
- 途中のファイルが 1 つ欠けた場合にどの時点まで復旧できるかを確認します。
- 最後の増分だけを残すことは避け、チェーン全体を保管します。
- チェーンが長くなったら、新たにフルバックアップを作成して基準点にします。
- オフライン復元では、`machadmin -r` に最後の増分バックアップのパスを一度だけ指定します。フルバックアップから一つずつ繰り返し適用しないでください。必要なイメージをすべて残したまま、最終時点のデータが復元されたかを確認します。

<a id="backup-period"></a>

## 期間バックアップ {#time-range-backup}

期間を指定する場合は `BACKUP DATABASE FROM ... TO ...` または `BACKUP TABLE ... FROM ... TO ...` を使います。基準となるのは TAG では `BASETIME`、LOG では `_ARRIVAL_TIME` です。昨日発生した警報を今日 LOG に入力すると、警報本文の日付とサーバーの受信日が異なる場合があります。照合用のクエリではバックアップと同じ時刻列を使ってください。

{{< dbms_since "v9.0.0" >}}

Standard Edition では次の条件を確認します。

- 開始時刻が 1970 年 1 月 1 日 00:00:00 UTC の場合、その瞬間の行は除外されます。ほかの境界も、検索結果の最小・最大時刻と行数で確認します。
- 期間指定バックアップ、またはそのイメージから始めた増分の後に TAG を含む増分を作ると、`ERR-01654` が発生します。期間を指定せずにフルバックアップを作成し、`AFTER` に指定します。
- LOG テーブルだけをバックアップする場合は、期間指定イメージの後にも増分を作成できます。
- 過去の TAG データを変更すると、そのファイルが後続の増分に含まれる場合があります。履歴を大量に訂正したときは、新たにフルバックアップを作ることを検討します。

### 実習 — 1 月分の検索と全履歴の復元 {#backup-practice}

ほかのデータがない**実習専用の Standard インスタンス**に SYS で接続します。`sensor_tag`、`ZZ_J`、`ops_jan` が存在せず、サーバー実行ユーザーが `/backup` に書き込めることを確認します。`/backup` の下で出力に指定する名前も未使用である必要があります。日付文字列の解釈に使う書式とタイムゾーンを統一します。

**1. 1 月の 2 行と 2 月の 1 行を準備する**

```sql
CREATE TAG TABLE sensor_tag (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-01-01 00:00:00'), 10);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-01-01 00:00:01'), 11);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-02-01 00:00:00'), 12);
EXEC TABLE_FLUSH(sensor_tag);
```

**2. テーブルを期間指定でバックアップし、読み取り専用で確認する**

```sql
BACKUP TABLE sensor_tag
    FROM TO_DATE('2024-01-01 00:00:00')
    TO TO_DATE('2024-01-31 23:59:59')
    INTO DISK = '/backup/ops-tag-range';
```

バックアップの成功と、別名 `ops_jan` が未使用であることを確認してからマウントします。失敗したときに、接続済みの別のイメージを検索したりマウント解除したりしないでください。

```sql
MOUNT DATABASE '/backup/ops-tag-range' TO ops_jan;
SELECT NAME, PATH, MOUNTDB FROM V$STORAGE_MOUNT_DATABASES;
```

`MOUNTDB` が `OPS_JAN` の行で、`PATH` が作成したイメージと一致するときだけ検索します。`ERR-02839` が出たら、検索先を元の DB に変えずに、まずマウント結果と別名を確認してください。

```sql
SELECT COUNT(*), SUM(value) FROM ops_jan.sys.sensor_tag;
```

`ops_jan.sys.sensor_tag` で **2 行、合計 21** になることを確認します。元の DB から 2 月の値 12 まで読むと 3 行になるため、SQL に別名があるか確認してください。この実習では 1 月最後の 1 秒間に小数秒付きのデータはありません。

検索カーソルを閉じてから、今回接続したイメージだけをマウント解除します。

```sql
UMOUNT DATABASE ops_jan;
```

**3. DB の期間指定バックアップと増分の制約を確認する**

```sql
BACKUP DATABASE
    FROM TO_DATE('2024-01-01 00:00:00')
    TO TO_DATE('2024-01-31 23:59:59')
    INTO DISK = '/backup/ops-db-range';
```

上のイメージを別の空のホームにオフラインで復元すると、`sensor_tag` には **2 行、合計 21** が残ります。次の文は想定されるエラーを確認する例です。正常系の自動処理と分けて一度だけ実行します。

```sql
BACKUP DATABASE AFTER '/backup/ops-db-range'
    INTO DISK = '/backup/ops-reject';
```

ここでは `ERR-01654` が想定どおりの診断です。次のように元のインスタンスで新しいフルバックアップを基準にします。

**4. SQL NULL と JSON 値を用意してフルバックアップと増分を作成する**

```sql
CREATE TRANSACTION TABLE ZZ_J (ID LONG PRIMARY KEY, J JSON);
INSERT INTO ZZ_J VALUES (1, NULL);
INSERT INTO ZZ_J VALUES (2, 'null');
INSERT INTO ZZ_J VALUES (3, '{"k":1}');

BACKUP DATABASE INTO DISK = '/backup/ops-full';
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-02-02 00:00:00'), 13);
EXEC TABLE_FLUSH(sensor_tag);
BACKUP DATABASE AFTER '/backup/ops-full' INTO DISK = '/backup/ops-inc';
```

**5. 別の空のホームに増分を復元し、結果を照合する**

`/backup/ops-full` と `/backup/ops-inc` は一緒に保管します。[オフライン復元の前提条件](#offline-restore)を確認し、`machadmin -r` には最後の増分 `/backup/ops-inc` だけを指定します。期間指定イメージの復元先にはすでに DB があるため、別のホームを使ってください。**成功した場合に限り**復元先のサーバーを起動し、復元先のポートに接続して以下の結果を元のデータと照合します。

```sql
SELECT COUNT(*), SUM(value) FROM sensor_tag;
SELECT COUNT(*) FROM ZZ_J WHERE ID = 1 AND J IS NULL;
SELECT COUNT(*), COUNT(J) FROM ZZ_J;
```

| 確認項目 | 期待する結果 | 解釈 |
|---|---|---|
| `sensor_tag` | 4 行、合計 46 | フルバックアップの 10、11、12 と後続の増分の 13 までを復元 |
| `ZZ_J` の ID 1 | 1 行 | その行の `J` が SQL NULL |
| `COUNT(*)` と `COUNT(J)` | 3, 2 | JSON 値 `null` とオブジェクトは集計対象 |

期待値と異なる場合はサービスの接続先を切り替えず、対象ポート、復元イメージ、ログを照合します。実習後はマウントとセッションを終了し、専用環境の保管手順に従ってテストデータを整理します。運用パスのファイルや増分の親バックアップを個別に削除しないでください。

## SQL BACKUP {#sql-backup}

BACKUP 実行アカウントには必要なデータベース・テーブル権限とサーバーパスへのアクセスが必要です。運用自動化ではパスワードをコマンドラインに固定せず、終了コードとジョブ状態を併せて確認します。

実行前後の確認項目

1. 対象データベース・テーブルとバックアップ方式を確認。
2. 保存先がまだ存在しない一意なパスであることを確認。
3. 空き容量と想定増加量を確認。
4. ジョブの完了とエラーを確認。
5. 出力一覧、サイズ、チェックサムまたはストレージの整合性を検証。
6. マウント・復元によるサンプル検証。

<a id="offline-restore-machadmin-r"></a>

<a id="offline-restore"></a>

## オフライン復元 {#offline-restore-2}

実習やバックアップの検証には**運用 DB と重ならない空の復元用ホーム**を使います。インストール先を変えても `DBS_PATH` が元のデータパスを指すことがあるため、絶対パスとポートを個別に照合します。対象サーバーを停止し、物理 DB がない状態で `machadmin -r` を実行します。先に物理 DB を作成しないでください。

既存のインスタンスを置き換えると現在のデータを失うおそれがあります。元のデータの保全と切り戻し計画を確認してから[インスタンスの置き換え手順](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#offline-instance-restore-machadmin-r)に従ってください。8.7.0 以降の Standard Edition で論理 DB だけを復元するには、[オンラインの RESTORE DATABASE](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#restore) を確認します。

- サービスとクライアントの停止を計画します。8.5 または 8.7 で Collector が稼働している場合は併せて停止します。 ({{< dbms_version_status "unsupported" "v9.0.0" >}})
- 現在データの別バックアップとロールバック経路を確保します。
- 復元する正確なバックアップとチェーンを検証します。
- リリース・Edition・設定の互換性を確認します。
- 対象のインスタンスとパスを再確認します。運用環境を置き換える場合は、別の担当者との相互確認を推奨します。
- 隔離環境の復旧訓練を通過した手順だけを本番に適用します。
- 復元後、スキーマ、行数、時間範囲、アプリケーションクエリを検証します。

{{< callout type="warning" >}}
終了コードが失敗を示す場合やログに復元エラーが残っている場合は、そのホームで起動しないでください。設定とログを保全して[失敗原因を確認](/ja/dbms/troubleshooting/recovery-backup/#restore-failed)します。復元後はサーバーの起動と業務データを個別に確認します。
{{< /callout >}}

<a id="database-mount"></a>

## データベースのマウント {#mount-a-database}

Standard Edition では、バックアップを読み取り専用の別名で接続し、調査や一部のデータの復旧に使えます。現在の DB から `別名.所有者.テーブル` で参照します。`USE` でマウント先の DB に切り替えることはできません。

```text
MOUNT DATABASE '/absolute/backup/path' TO mount_name;
UMOUNT DATABASE mount_name;
```

アクティブな運用データベースと重ならないマウント名を使います。パスと権限はサーバープロセスを基準にします。

<a id="query-database-mount"></a>

<a id="query-a-mounted-database-ref"></a>

## マウントされたデータベースのクエリ {#query-a-mounted-database}

```text
SELECT *
FROM mount_name.SYS.table_name
WHERE _ARRIVAL_TIME >= TO_DATE('2026-01-01', 'YYYY-MM-DD');
```

この例は `_ARRIVAL_TIME` を持つ LOG テーブルを想定しています。TAG の場合は `BASETIME` に指定した実際の列名を使います。最初にテーブル一覧とスキーマを確認し、期間、行数、代表値を検証します。必要な行だけを移す前に、現在のスキーマと重複処理の方針を確認します。

<a id="mounted-db-read-only-refcount-active-same-name"></a>

<a id="read-only-access-and-mounts-in-use-ref"></a>

## 読み取り専用と使用中のマウント {#read-only-access-and-mounts-in-use}

マウントされたデータベースでは DDL・DML を実行しません。開いたカーソルや文があるとアンマウントが拒否される場合があるため、すべての参照を閉じて再試行します。先にアクティブデータベースや他のマウントと名前が衝突していないか確認します。

<a id="unsupported-support-scope-mount-table-umount"></a>

## 非サポートの経路 {#unsupported-paths}

内部構文が成功したように見えても、公開運用 API ではない `MOUNT TABLE`・`UMOUNT TABLE` に依存しないでください。公開された `MOUNT DATABASE` と `UMOUNT DATABASE` を使用します。

<a id="table-types-type-backup-mount"></a>

<a id="scope-by-table-type-and-edition-ref"></a>

## テーブルタイプと Edition 別の範囲 {#scope-by-table-type-and-edition}

LOG、TAG、TRANSACTION、LOOKUP、VOLATILE ではバックアップとマウントの動作が異なります。VOLATILE は再起動後も定義が残りますが行は失われます。サービスで使う前に[キャッシュを再構築して確認](/ja/dbms/tables/volatile/operations-lifecycle/)してください。テーブルとエディション別の範囲は[バックアップとマウントの対応表](/ja/dbms/reference/support-scope-constraints/backup-mount/)を参照してください。

## 復旧検証チェックリスト {#recovery-validation-checklist}

**サービスの接続先を切り替える条件**は、次の結果がバックアップ時点の基準と一致することです。特に TAG の `INDEX_TYPE TAG` インデックスは復元先の起動後にバックグラウンドで再構築されます。完了までは検索が遅くなることがあるので、まず結果の一致を確認します。

[旧バックアップの JSON NULL・TAG・LOG エラーへの対処](/ja/dbms/troubleshooting/recovery-backup/#older-images)

- データベース・所有者・テーブルの数
- 主要テーブルのスキーマとインデックス
- 行数、最小・最大時刻
- NULL・文字列・数値のサンプル
- ユーザー・権限とアプリケーション接続
- ROLLUP・保持ポリシー・ジョブ状態
- バックアップ時点以降のデータ処理
- ロールバック可否と実所要時間

### LOG 増分復元後の索引確認 {#log-increment}

Standard の LOG 増分バックアップを別環境に復元したら、最後の増分で新規行がなかったテーブルも確認します。
起動ログで LSM 索引の再構築を確認します。`EXPLAIN` で全件走査と索引検索を区別し、同じ期間とキーで件数と代表値を照合します。

<a id="retention-backup-schedule"></a>

## 外部ファイルを使用する DB の復元 {#restore-stages}

{{< dbms_since "v9.0.0" >}} Standard Edition

1. バックアップとは別に外部ファイルとサーバープロファイルを保管します。復元先の同じパスが別の保存先を指していないか確認します。
2. 別の論理 DB に復元するとステージは既定で無効です。場所、プロファイル、アカウントを確認した場合だけ SYS が [INCLUDING STAGES](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#restore) を指定します。マウント中のバックアップからはステージのファイルにアクセスできません。
3. 復元した DB を選び、[ENABLED と権限](/ja/dbms/files/stage/operations/#restore)を確認します。実際の利用者で 1 件読み取り、意図した元データと照合します。

## 保持処理の予定をバックアップ・復元する {#back-up-and-restore-the-retention-schedule}

{{< dbms_since "v9.0.0" >}}

物理バックアップにはテーブルごとの保持ジョブの初回基準時刻 START_TIME と次回予定時刻 NEXT_RUN_TIME が含まれます。対応する方法で物理復元した後は、次の規則が適用されます。

- 次回予定時刻がまだ先であれば、その時刻まで待機します。
- すでに過ぎていれば一度実行し、元の周期で次の未来の予定時刻に戻ります。
- 過ぎた回数分を連続して実行することはありません。

DELETE の成功から予定の保存までに障害が起きると、同じ回が再実行される場合があります。必ず 1 回だけ実行されるとは限りません。復元直後に古いデータの削除が始まる可能性があるので、保持する対象とポリシーを確認します。MOUNT した DB では保持処理は実行されません。

Retention を含むイメージの論理 RESTORE には従来の制限があります。物理復元と論理 RESTORE は互換の手順ではありません。 META 不一致を MOUNT で自動更新せず、対応する復元・移行経路を使います。新メタを旧版エンジンで開かないでください。 [全体の予定規則](/ja/dbms/operations/admin/policy-data-retention/#retention-restart)も参照してください。
