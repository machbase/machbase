---
type: dbms
title: "アップグレードとデータ移行"
description: "実行ファイルの入れ替えで更新できるかを確認します。バックアップとデータの照合を済ませてから切り替えます。"
nextstep: operations/install/validation-checklist
weight: 40
toc: true
aliases:
  - /dbms/installation-deployment-upgrade/upgrade/
  - /dbms-9.0/installation-deployment-upgrade/upgrade/
---

> **グローバルステージへの移行前**　Standard の QP カタログ形式 4 は旧形式の DB とバックアップを直接使用できません。[原本の保管と新規 DB の準備](/ja/dbms/stage/restore/#format)を確認します。

{{< dbms_since >}}

**8.7 から 9.0 に移行する場合、既存の DB ファイルをそのまま開くことはできません。** 旧サーバーと新サーバーを分け、[論理移行手順](#storage-format-migration)から確認してください。以下の 8.7.0 のパッケージ名は手順説明用の例です。実際の移行元と移行先のバージョンで対応しているかを確認してから進めてください。

## まず移行方法を決める {#choose-path}

| 現在の状況 | 手順 | 進める条件 |
|---|---|---|
| 8.7 → 9.0 または物理ファイルに互換性がない場合 | [論理エクスポートと再取り込み](#storage-format-migration) | 新しい DB でスキーマ、データ、権限、業務結果を照合 |
| 8.5 → 8.7 系列 | [サポート終了機能の点検](#upgrade-check-870)後にそのリリースの移行手順を実施 | 従来の依存関係を整理し、実際のバージョンの組み合わせを確認 |
| 既存 DB を直接開ける Standard 環境 | [サーバー停止後にパッケージを入れ替える](#standard-edition) | 物理互換性のある手順と復旧可能なバックアップを確保 |
| 互換性のある Cluster の Broker と Warehouse のみを更新 | [オンラインアップグレード](#cluster-edition-online) | 一時的な接続断と書き込み遅延に備える |
| 互換性のある Cluster の全役割を更新 | [全体停止方式](#cluster-edition-full-stop) | 全役割のパッケージとメンテナンス時間を確保 |

{{< dbms-path "切り替え前後の手順" "現在の状態を記録" "バックアップ・復元試験" "別環境で検証" "切り替え" "結果の照合" >}}

### 切り替え前の記録 {#record-before-switchover}

| 記録 | 切り替え後の確認事項 |
|---|---|
| サーバーの `V$VERSION`、エディション、ドライバーのバージョン | 対象ビルドで必要な SQL と SDK の型が使える |
| インストール先、実際の `DBS_PATH`、ログの場所、ポート | 新しいホームで誤って既存ファイルを使用していない |
| テーブル別の行数、最初・最後の時刻、主な集計値 | 同じ入力締め切り時点で同じ範囲を照会して比較 |
| 書き込みアプリで最後に成功した時刻とキー | 停止中に発生した行の欠落、再処理、重複の有無 |
| 以前のパッケージ、設定、ライセンス、復旧可能なバックアップ | 切り戻せるバージョン、所要時間の見込み、担当者 |

まず[インストール後の確認項目](/ja/dbms/operations/install/validation-checklist/)で対象サーバーと接続経路を確認します。

## アップグレード前の確認事項 {#before-upgrading}

- 現在と対象のバージョンの互換性を確認します。マイナーバージョンが異なると DB ファイル形式が変わる場合があります。
- アップグレード前にバックアップします。[バックアップ方法](/ja/dbms/operations/admin/backup-restore-mount/#backup)を参照してください。
- 実行中の INSERT・APPEND クライアントを確認します。

<a id="upgrade-check-870"></a>

### 8.7.0 アップグレードの事前確認 {#machbase-8-7-0-pre-upgrade-check}

{{< dbms_version_status "unsupported" "v8.7.0" >}} [サポートが終了した 8.5 の設定項目](/ja/dbms/reference/configuration/configuration/#removed-properties-870)

8.5 から 8.7.0 にアップグレードする場合は、バイナリ交換前に次の依存関係を調査し、対応する方式へ移行します。

1. 廃止された `HTTP_AUTH`、`HTTP_ENABLE`、`HTTP_MAX_MEM`、`HTTP_PORT_NO`、`RS_CACHE_*`、 `STREAM_THREAD_COUNT`、`STREAM_WAIT_MS` 設定を現在のファイルで探し、サポート一覧と照合します。廃止設定は削除し、継続設定は保持します。特に Cluster の `HTTP_ADMIN_PORT` は現行の管理ポートのため、 `HTTP_*` という理由で一緒に削除しないでください。
2. `/machbase`、`/machiot` を呼ぶアプリケーションは、対応 SDK を使用するバックエンドへ移行します。
3. `STREAM_*` プロシージャと `FLUSH RESULT_CACHE` を実行する SQL・運用スクリプトを変更します。
4. `machcli.h` と `MachCLI*()` を使用する C/C++アプリケーションを Machbase SQLCLI または ODBC に移行します。 SQLCLI と ODBC は異なる API 集合です。
5. WebAdmin/MWA に依存する運用手順・ダッシュボードは、コマンドラインツールまたは別アプリケーションへ移行します。
6. 8.5.13 以降でソート付き EXTENSION ROLLUP（`EXTENSION ORDER BY`）を作成した場合は、8.7.3 以降にアップグレードします。8.7.0～8.7.2 はソート定義を認識せず、既存 EXT として解釈する可能性があります。詳細は[旧バイナリとロールバック](/ja/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility)を参照してください。

全廃止項目と継続機能は [バージョンと互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)を参照してください。

## 物理ファイルに互換性がある場合のパッケージ入れ替え {#replace-packages-when-physical-files-are-compatible}

| エディション | 方式 | リンク |
|--------|------|------|
| Standard Edition | サーバー終了後にパッケージを交換 | [Standard Edition のアップグレード](/ja/dbms/operations/install/upgrade/#standard-edition) |
| Cluster Edition | Broker/Warehouse を順次アップグレード | [オンラインアップグレード](/ja/dbms/operations/install/upgrade/#cluster-edition-online) |
| Cluster Edition | 全体停止 | [全体停止アップグレード](/ja/dbms/operations/install/upgrade/#cluster-edition-full-stop) |

上の 3 手順は**既存の物理ファイルを引き続き読める場合**に限ります。クラスタ全体を停止してもファイル形式は変換されません。形式が異なる場合は[データ移行](#storage-format-migration)を先に計画します。

---

<a id="standard-edition"></a>

## Standard Edition のアップグレード {#standard-edition-upgrade}

サーバーを終了し、パッケージを交換して再起動します。物理 DB ファイルをそのまま開くことがサポートされるバージョン間経路だけに適用します。データ変換やエクスポート・インポートが必要な経路は、該当リリースの移行手順を先に実行します。

### アップグレード前の準備 {#preparation}

1. **バックアップの検証** — 対応する BACKUP コマンドで取得し、別環境で復元できるかを確認します。稼働中のデータディレクトリをコピーしただけで復旧可能と判断しないでください。

2. **入力の終了** — 実行中の Append または INSERT をすべて完了し、最後に成功した行を記録します。

3. **現在のバージョン確認** — サーバーのホームを指定したターミナルで実行します。
   ```bash
   machbased -v
   ```

### アップグレード手順 {#procedure}

#### 1. サーバーの終了 {#1-stop-the-server}

```bash
machadmin -s
# Machbase server shut down successfully.
```

<a id="2-preserve-the-existing-package-and-configuration-ref"></a>

#### 2. 既存パッケージと設定の保管 {#2-preserve-the-existing-package-and-configuration}

実行ファイルとライブラリだけでなく、現在の設定とライセンスも別の場所に保管します。以下のパスに以前のバックアップがないことを確認して実行します。

```bash
cp -a "$MACHBASE_HOME/bin" "$MACHBASE_HOME/bin.bak"
cp -a "$MACHBASE_HOME/lib" "$MACHBASE_HOME/lib.bak"
cp -a "$MACHBASE_HOME/conf" "$MACHBASE_HOME/conf.bak"
```

**データディレクトリ（`dbs/`）と別途指定した `DBS_PATH` は保持します。** 上記のコピーでは実行ファイルと設定を保管します。データベースのバックアップは別途必要です。新バージョンがデータを変更すると、以前の実行ファイルを戻すだけでは復旧できない場合があります。検証済みの手順でバックアップから復元してください。

#### 3. 新パッケージの展開 {#3-extract-and-apply-the-new-package}

新パッケージは別の作業ディレクトリに展開し、構成と設定の変更点を先に確認します。

```bash
upgrade_stage=$(mktemp -d)
tar zxf machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz -C "$upgrade_stage"
```

展開だけでは既存インストールの実行ファイルは変わりません。以下は `bin/`、`lib/`、`include/` を含む Standard tarball から実行ファイル・ライブラリ・ヘッダーを反映する例です。先にサーバー終了を確認し、コマンドが失敗した場合は次の起動段階に進まないでください。

```bash
(
  set -e
  test -n "$MACHBASE_HOME"
  test -x "$upgrade_stage/bin/machbased"
  test -d "$upgrade_stage/lib"
  test -d "$upgrade_stage/include"
  test -d "$MACHBASE_HOME/bin"
  test -d "$MACHBASE_HOME/lib"
  test -d "$MACHBASE_HOME/include"
  cp -a "$upgrade_stage/bin/." "$MACHBASE_HOME/bin/"
  cp -a "$upgrade_stage/lib/." "$MACHBASE_HOME/lib/"
  cp -a "$upgrade_stage/include/." "$MACHBASE_HOME/include/"
  "$MACHBASE_HOME/bin/machbased" -v
)
```

既存の `conf/machbase.conf`、ライセンス、実際の `DBS_PATH` のデータは保持し、新設定項目を既存設定にマージします。コピーは同名の配布ファイルを交換しますが、旧バージョンにしかないファイルは自動削除しません。 SDK やプラグインは新バージョンに合うファイルを明示的に選び、追加の交換対象と削除項目はリリース情報で確認します。出力されたバイナリバージョンと設定の確認が完了してからサーバーを起動します。

#### 4. サーバーの起動 {#4-start-the-server}

```bash
machadmin -u
# Machbase server started successfully.
```

#### 5. バージョンの確認 {#5-check-the-version}

```bash
machbased -v

# サーバーへ接続
machsql -s 127.0.0.1 -P 5656 -u SYS
```

```sql
SELECT EDITION, BINARY_DB_MAJOR_VERSION, BINARY_DB_MINOR_VERSION FROM V$VERSION;
```

上の二つの数字はファイル形式の情報です。実際のサーバービルドは同じ接続で確認します。

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

バージョンやデータが想定と異なる場合は、入力を再開する前に対象ホーム、復元状態、ログを確認してください。

### 注意事項 {#important-constraints}

- `dbs/` ディレクトリを削除・初期化（`machadmin -d`）しないでください。
- マイナーバージョン間のアップグレードでは DB ファイルの移行が必要な場合があります。必ずリリースノートを確認してください。
- Windows では新パッケージまたはインストーラー適用前に Machbase サービスを停止します。

---

<a id="cluster-edition"></a>

## Cluster Edition のアップグレード {#cluster-edition-upgrade}

サービスを停止できるかに応じて二つの方式から選びます。

| 方式 | サービス停止 | 適している状況 |
|------|-----------|------------|
| [オンラインアップグレード](/ja/dbms/operations/install/upgrade/#cluster-edition-online) | Broker/Warehouse を順次再起動 | Broker と Warehouse だけを交換する本番環境 |
| [全体停止アップグレード](/ja/dbms/operations/install/upgrade/#cluster-edition-full-stop) | あり | 全役割の更新が必要で、物理互換性を確認済みの場合 |

### 共通の事前注意事項 {#common-precautions}

- アップグレード中は DDL または DELETE を実行しないでください。
- アップグレード中にノードの追加・起動・終了・削除を並行して行わないでください。
- オンラインアップグレードは Broker と Warehouse が対象です。Coordinator、Deployer、Lookup も交換する場合は全体停止方式を使用します。
- アップグレード前にバックアップを取り、別環境で復旧を検証することを推奨します。

---

<a id="cluster-edition-online"></a>

### オンラインアップグレード {#online-upgrade}

稼働中のクラスタで Broker と Warehouse を順に更新します。最後の Broker の再起動時に接続が切れたり、Warehouse グループが一時的に読み取り専用になったりする場合があります。Coordinator、Deployer、Lookup を含む全バイナリを入れ替える場合は[全体停止による更新](/ja/dbms/operations/install/upgrade/#cluster-edition-full-stop)を使います。

#### アップグレード手順 {#procedure-2}

##### 1. cluster.yaml のパッケージ変更 {#1-change-the-package-in-cluster-yaml}

`cluster.package.name` と `cluster.package.origin_path` を新パッケージに変更します。パッケージ内容が変わる場合は、パッケージ名とアーカイブ名も一意な新しい名前に変更します。

```yaml
cluster:
  package:
    name: machbase-v8.7.0
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
```

`registered_path` は `machclusterctl export` が記録する Coordinator のパッケージ保存先パスです。アップグレードするアーカイブの指定には `origin_path` を使用します。

##### 2. 実行計画の確認 {#2-inspect-the-execution-plan}

```bash
machclusterctl upgrade -f cluster.yaml --online --dry-run --verbose
```

##### 3. オンラインアップグレードの実行 {#3-run-the-online-upgrade}

```bash
machclusterctl upgrade -f cluster.yaml --online --yes --verbose
```

`--online` を省略してもオンラインモードになりますが、運用手順を明確にするため明示を推奨します。

##### 4. 全体状態の確認 {#4-check-overall-status}

```bash
machclusterctl status
```

#### 手動アップグレードの補足 {#manual-upgrade-reference}

`machcoordinatoradmin --upgrade-node` を直接使用する場合は、対象ノードとパッケージ名をともに指定します。

```bash
machcoordinatoradmin --upgrade-node=192.168.1.11:5401 --package-name=machbase-v8.7.0
```

オンライン更新の対象は Broker と Warehouse だけです。残り 1 台の Broker を更新すると、その間クライアントの接続が切れる場合があります。

オンライン方式でもアプリの再接続、再試行、書き込み遅延を検証します。プロトコルの互換性が変わる場合や全役割のバイナリをそろえる必要がある場合は全体停止方式を使用してください。

全対象ノードの役割状態とバージョンを確認してから、代表的な検索・入力とレプリケーション状態まで検証します。

---

<a id="cluster-edition-full-stop"></a>

### 全体停止アップグレード {#full-stop-upgrade}

クラスタを完全に停止して全ノードを一括更新します。Coordinator、Deployer、Lookup を含む全バイナリの更新が必要で、既存の物理 DB に互換性がある場合に使います。

#### アップグレード手順 {#procedure-3}

##### 1. クライアント接続の終了 {#1-finish-client-activity}

全 INSERT・APPEND・SELECT 操作が完了したことを確認します。

##### 2. cluster.yaml のパッケージ変更 {#2-change-the-package-in-cluster-yaml}

`cluster.package.name` と `cluster.package.origin_path` を新パッケージに変更します。アップグレード前にノード追加・削除・ポート変更などのトポロジー変更を残してはいけません。変更がある場合は先に `apply` で反映してからアップグレードします。

`machclusterctl upgrade --full-stop` は Coordinator と Deployer を含む全ノードホームに同じパッケージを交換反映します。そのため `origin_path` には `machcoordinatoradmin` と `machdeployeradmin` を含む完全な Cluster パッケージを指定します。

##### 3. 実行計画の確認 {#3-inspect-the-execution-plan}

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --dry-run --verbose
```

##### 4. 全体停止アップグレードの実行 {#4-run-the-full-stop-upgrade}

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --yes --verbose
```

`machclusterctl` はクラスタ全体の停止を前提に、パッケージを一時準備パスへ展開してからノードホームへ交換反映します。

#### 手動デプロイの補足 {#manual-deployment-reference}

手動デプロイ環境で直接交換する場合は、Coordinator に新パッケージを登録します。

```bash
machcoordinatoradmin --add-package=machbase-v8.7.0 \
  --file-name=/home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
```

Warehouse → Broker → Lookup → Deployer → Coordinator の順で終了します。

```bash
machcoordinatoradmin --shutdown-node=192.168.1.13:5501
machcoordinatoradmin --shutdown-node=192.168.1.14:5501
machcoordinatoradmin --shutdown-node=192.168.1.11:5401
machcoordinatoradmin --shutdown-node=192.168.1.10:5301
machdeployeradmin --shutdown
machcoordinatoradmin --shutdown
```

各ノードホームを新パッケージに交換する際は、既存の `conf/machbase.conf`、`dbs/`、`meta/`、`package/` を保持します。別の作業パスに新パッケージを展開し、保持対象パスを除いて交換します。

Coordinator → Deployer → Lookup → Broker → Warehouse の順で起動します。

```bash
machcoordinatoradmin --startup
machdeployeradmin --startup
machcoordinatoradmin --startup-node=192.168.1.10:5301
machcoordinatoradmin --startup-node=192.168.1.11:5401
machcoordinatoradmin --startup-node=192.168.1.13:5501
machcoordinatoradmin --startup-node=192.168.1.14:5501
```

再起動後、Broker と Warehouse のパッケージメタデータを新パッケージ名に同期します。

```bash
machcoordinatoradmin --upgrade-node=192.168.1.11:5401 --package-name=machbase-v8.7.0
machcoordinatoradmin --upgrade-node=192.168.1.13:5501 --package-name=machbase-v8.7.0
machcoordinatoradmin --upgrade-node=192.168.1.14:5501 --package-name=machbase-v8.7.0
```

##### 5. 状態の確認 {#5-check-status}

```bash
machclusterctl status
```

ノード状態に加え、Broker 接続、代表データの検索・入力、レプリケーション、ライセンス、設定値を確認してからサービスを再開します。[インストール検証](/ja/dbms/operations/install/validation-checklist/)の結果を変更前の記録と比較し、検証完了まで旧パッケージ・設定とバックアップを保持します。

#### 注意事項 {#important-constraints-2}

- メジャーバージョンのアップグレードでは DB ファイル形式が変わる場合があります。必ずリリースノートを確認し、事前にバックアップしてください。
- `conf/machbase.conf`、`dbs/`、`meta/`、`package/` を削除・初期化しないでください。

## 8.7 から 9.0 へ移行する際の物理 META {#physical-meta-versions-for-an-8-7-to-9-0-upgrade}

{{< dbms_since "v9.0.0" >}}

META はテーブルやインデックスなどの構造を管理する内部形式です。サーバー更新時は物理形式の互換性も確認します。

| 移行元 | 対象 | 既存の物理 DB またはバックアップの直接利用 |
|---|---|---|
| 8.7 META 17.0 | 9.0 Standard META 19.0 | 不可 |
| 8.7 META 17.0 | 9.0 Cluster META 18.0 | 不可 |

8.7 の DB とバックアップは、起動、MOUNT、物理 RESTORE で必要な META のメジャー・マイナーバージョンの一致条件を満たしません。[バージョン別の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)を確認し、新しい実行ファイルを既存 DB に直接接続しないでください。

## ストレージ形式をまたぐデータ移行 {#storage-format-migration}

{{< dbms_version_status "unsupported" "v9.0.0" >}} [9.0.0 からサポートが終了した設定項目](/ja/dbms/reference/configuration/configuration/#removed-properties-900)

旧カタログは自動変換されません。**論理移行**は、旧サーバーから構造と値を取り出し、新バージョンで使うテーブルに再度取り込む作業です。

1. **旧サーバーを保全します。** バージョン、テーブル定義、インデックス、アカウントと権限、基準件数と時間範囲を記録します。変更前のバックアップを旧バージョンで復元できるか別途検証します。
2. **旧サーバーが対応する方法でエクスポートします。** [machloader](/ja/dbms/reference/command-line-tools/machloader/) や対応 SDK の検索機能でデータ型と時刻精度を保ちます。9.0 専用の `COPY TO FILE` は 8.7 では使用できません。
3. **別のホームとデータパスに新しい DB を準備します。** 下記の旧設定を整理し、移行先のエディションで使用するスキーマを作成して列順、キー、制約、既定値を確認します。
4. **まず少量を再取り込みします。** 9.0 Standard の [VALIDATE](/ja/dbms/sql/syntax/validate/) で変換エラー、重複、長さ超過を点検します。空文字列と NULL の違いも確認してください。
5. **書き込みの切り替え時点を決めます。** エクスポート後に追加された行は別途反映し、最終時刻とキーで欠落や重複を点検します。差異があれば原因を解消するまで旧環境と切り戻し手段を維持します。
6. **全体の結果を照合します。** 旧サーバーと同じ範囲で行数、時刻範囲、代表的な集計値、権限、アプリの検索を確認します。Cluster の場合は[グループ別のレプリケーション](/ja/dbms/operations/install/validation-checklist/#cluster)も確認します。

### 以前の設定ファイルを使う場合 {#reusing-an-old-configuration-file}

次の 7 キーは 9.0 で削除されました。新しい `machbase.conf` に残すと不明なキーとして扱われるため、起動前に削除してください。旧バージョンで使う元ファイルは別途保管します。

- `TRANSACTION_BUSY_TIMEOUT_MS`
- `TRANSACTION_SYNCHRONOUS`
- `TRANSACTION_JOURNAL_MODE`
- `META_SYNCHRONOUS`
- `META_JOURNAL_MODE`
- `SQLITE_TRACE_FAILURE`
- `SQLITE_LONG_TERM_INTERVAL`

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5 と 8.7 で `COLLECTOR_TIMEOUT_SEC` は Collector のタイムアウト（既定 30 秒）を設定しました。9.0 でも設定ファイルの互換性のためキーを受け付け、`V$PROPERTY` に表示しますが、値は使用しません。

[9.0.0 以降でサポートされない機能](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)

## 9.0 への移行後の確認 {#upgrade-90-check}

{{< dbms_since "v9.0.0" >}}

- DDL エラー後に同じテーブルで先行 DML がコミットされたか確認します。
- 日付入力の小数秒と `Z`、保存した結果のタイムゾーンと精度を照合します。
- 1 回の実行要求で SQL を 1 文だけ送り、対応 SDK の戻り値の型とエラーコードも確認します。
- 検索結果、書き込み、再試行の動作を確認してからサービスを再開します。

[変更点一覧](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)
