---
type: dbms
title: "インストールの準備"
description: "インストール先、データの保存先、ポート、実行ユーザー、ライセンスを一つの作業表にまとめます。"
nextstep: operations/install/standard-edition
weight: 10
toc: true
aliases:
  - /dbms/installation-deployment-upgrade/pre-install-preparation/
  - /dbms-9.0/installation-deployment-upgrade/pre-install-preparation/
---

{{< dbms_since >}}

パッケージを展開する前に、**どのサーバーのどのディレクトリにデータを残すか**を決めます。初めて導入する場合は、次の作業表に実環境の値を記録します。既存のサーバーに接続するだけの場合は[接続手順](/ja/dbms/getting-started/quick-start/#connect)に進んでください。

| 単一サーバー用の作業表 | 設定例 | 後続の手順での用途 |
|---|---|---|
| サーバーを実行する OS ユーザー | `machbase` | インストールファイル、データ、ログの所有者 |
| インストールホーム | `/home/machbase/machbase_home` | `MACHBASE_HOME` と管理ツールの選択 |
| データパス | `/home/machbase/machbase_home/dbs` | `DBS_PATH=?/dbs` の `?` はインストール先のホーム |
| クライアント接続 | `127.0.0.1:5656` | DB サーバーと同一ホストから接続する例 |
| 検証用の SQL アカウント | 実習用の `SYS` または管理者から指定されたユーザー | 接続、テーブル作成、入力、検索などの権限 |

別サーバーに移行する場合は、実際のデータファイルの場所とバックアップの保管先を別々に記録します。

## 先に決めるデプロイ情報 {#plan-your-deployment}

| 項目 | 決定事項 | 必要な理由 |
|---|---|---|
| Edition とバージョン | Standard または Cluster、サーバー・SDK バージョン | 使用する SQL 機能とデプロイ方式の決定 |
| OS アカウント | サーバー実行アカウントとファイル所有者 | 設定・データ・ログのパスのアクセス権を合わせる |
| インストールホーム | 実行ファイルと設定がある絶対パス | 管理コマンドが操作するインスタンスを識別 |
| データパス | 実際の `DBS_PATH`、ファイルシステム、空き容量 | 再起動・アップグレード時に保持するデータを識別 |
| 接続情報 | サーバーアドレス、SQL ポート、管理ポート、許可クライアント | ポート競合と誤ったインスタンスへの接続を防止 |
| 復旧とライセンス | バックアップ保存先、復元手順、使用ライセンス | 障害対応と運用範囲の確認 |

OS アカウント `machbase` と DB ユーザー `SYS` は異なります。前者はプロセス・ファイルの権限、後者は SQL 接続とデータベース操作の権限を決めます。サーバー起動が成功しても、ファイル権限や SQL 権限が適切でなければロード・バックアップなどが失敗する場合があります。

| 項目 | 説明 |
|------|------|
| [インストール前の要件](/ja/dbms/operations/install/pre-install-preparation/#pre-install-requirements) | OS バージョン、ハードウェア最小要件、ネットワークポート |
| [パッケージ構成の理解](/ja/dbms/operations/install/pre-install-preparation/#package) | パッケージファイルの命名規則、ディレクトリ構造、主な実行ファイル |
| [ライセンスのインストール](/ja/dbms/operations/install/pre-install-preparation/#license) | license.dat の配置方法、ライセンス状態の確認方法 |

---

<a id="pre-install-requirements"></a>

## インストール前の要件 {#pre-installation-requirements}

### OS とパッケージ {#operating-system-and-package}

OS の種類と CPU アーキテクチャがパッケージの表記と一致する必要があります。Linux では次の二つのコマンドで確認します。

```bash
uname -s
uname -m
```

例えば `Linux` と `x86_64` が表示されたら Linux x86-64 パッケージを選びます。対応 OS と最小バージョンはリリースによって変わるため、パッケージに付属のリリース情報で確認してください。

### システムリソース {#system-resources}

CPU、メモリ、ディスク、ネットワークの必要量は入力速度、保持期間、インデックス、ROLLUP の構成に左右されます。インストールに加えて原データ、バックアップ、運用時の余裕も見積もり、実際の負荷で容量と処理能力を検証します。秒間の行数と保持期間から原データの行数を見積もり、代表的なデータを取り込んで行サイズ、圧縮、インデックスの使用容量を測ります。100 台が 1 秒に 1 行ずつ終日送信すると、100 × 86,400 = **1 日あたり 8,640,000 行**です。30 日なら 259,200,000 行です。実際のバイト数は列の長さ、圧縮、インデックスによって異なります。Cluster では複製用の領域も含めます。同じディスク上の別ディレクトリは、I/O デバイスも障害の影響範囲も共通です。

### デフォルトポート {#default-port}

| ポート | 用途 |
|------|------|
| **5656** | SQL クライアント接続（Native TCP） |

ここでの既定ポートは単一サーバーの例です。起動前に `conf/machbase.conf` の `PORT_NO` と、起動シェルまたはサービスの `MACHBASE_PORT_NO` を確認します。環境変数に有効な値があればファイルより優先されます。稼働中のサーバーには次回起動時から適用されます。

```bash
printf 'MACHBASE_PORT_NO=%s\n' "$MACHBASE_PORT_NO"
ss -ltn 'sport = :5656'
```

Linux では `ss` で待ち受け中のポートを調べます。別のポートを使う場合は `5656` を置き換えてください。新規導入で待ち受け中の行が表示されたら、使用中のサービスを確認し、空きポートを選びます。クライアント側の `machsql -P` にも同じ番号を指定します。

別の機器から接続する場合は、接続可能なアドレスで待ち受けているかを確認し、ファイアウォールでそのクライアントに必要なポートだけを許可します。Cluster では[ノード構成](/ja/dbms/operations/install/cluster-edition/#overview)に従って各ノードの SQL、管理、リンク、複製の経路を確認します。

### システムカーネルパラメーター（Linux） {#linux-kernel-and-process-settings}

Linux へのインストールでは、事前に以下を確認します。

#### ファイルディスクリプターの上限 {#file-descriptor-limit}

多数のファイルを同時に開くワークロードでは、ファイルディスクリプターの上限が低いとボトルネックになる場合があります。既定の上限は OS とアカウント設定によって異なるため、サーバー実行アカウントで確認します。

```bash
# 現在値を確認
ulimit -Sn
```

以下は専用の実行ユーザー `machbase` の上限を 65535 にする例です。現在のソフトリミットとハードリミット（`ulimit -Hn`）が十分なら変更は不要です。Linux ではプロセスが開けるファイル数を `HANDLE_LIMIT` 以上にします。9.0 の既定値は 8192 です。コンテナやサービスでもプロセスに実際に適用された上限を確認します。変更が必要な場合は管理者が `/etc/security/limits.conf` とサービス設定を確認します。既存の上限がより高い場合は下げないでください。

```
machbase  hard  nofile  65535
machbase  soft  nofile  65535
```

サーバー実行アカウントで再ログインして値を確認します。サービスマネージャーからサーバーを起動する場合は、そのサービスのファイルディスクリプター上限も別途確認します。

```bash
ulimit -Sn
# 出力は 65535 です。
```

#### ポートの予約 {#reserve-ports}

Machbase のサービスポートが OS の一時ポート範囲と重なる場合、自動割り当ての対象外となるよう予約します。別プロセスによる明示的なポート指定までは防げません。以下は Linux 管理者向けの例です。

```bash
current=$(cat /proc/sys/net/ipv4/ip_local_reserved_ports)
ports=5656
sudo sysctl -w net.ipv4.ip_local_reserved_ports="${current:+$current,}$ports"
```

既存の予約ポートは上書きせず、カンマ区切りで統合します。永続化するには、`/etc/sysctl.conf` の `net.ipv4.ip_local_reserved_ports` に以下の値を追加します。

```
net.ipv4.ip_local_reserved_ports = 5656
```

### 時刻同期 {#time-synchronization}

時系列データを処理するため、サーバー時刻は正確である必要があります。NTP または `chrony` でシステム時刻を同期してください。Cluster Edition は全ノードの時刻を合わせる必要があります。

```bash
# タイムゾーンを確認
ls -l /etc/localtime
date
```

二つのコマンドはタイムゾーンと現在時刻を表示します。時刻が同期しているかは、使用中の同期サービスの状態で確認します。

---

<a id="package"></a>

## パッケージ構成の理解 {#package-layout}

### パッケージファイルの命名規則 {#package-naming}

パッケージのファイル名は Edition に応じて次の形式です。

```
machbase-EDITION-VERSION-OS-CPU-BIT-MODE.EXT
```

| 項目 | 説明 | 例 |
|------|------|------|
| EDITION | Edition の区分 | `SDK`, `cluster` |
| VERSION | バージョン（Major.Minor.Fix.AUX） | `8.7.0.official` |
| OS | オペレーティングシステム | `LINUX`, `WINDOWS` |
| CPU | CPU アーキテクチャー | `X86` |
| BIT | アーキテクチャーのビット数 | `64` |
| MODE | ビルドモード | `release` |
| EXT | 拡張子 | `tgz`（Linux）、`zip` またはインストーラー実行ファイル（Windows） |

Standard Edition の Linux tarball は `machbase-SDK-...tgz` という名前で生成されます。

8.7.0 配布版の例です。実際には導入するバージョンのファイル名を使います。

- Standard Edition — `machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz`
- Cluster Edition — `machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz`

マイナーバージョンが異なると、DB ファイルやプロトコルの互換性が変わる場合があります。 Fix バージョン変更も含む実際のアップグレード経路は、対象リリースの互換性情報と [アップグレード手順](/ja/dbms/operations/install/upgrade/)で確認します。

### インストールディレクトリの構造 {#installation-directories}

tarball を展開すると、`$MACHBASE_HOME` 配下に次の構造が作成されます。

```text
$MACHBASE_HOME/
├── bin/        実行ファイル
├── conf/       設定ファイル（machbase.conf など）
├── dbs/        データ領域
├── doc/        ライセンス文書
├── include/    C/C++ ヘッダーファイル
├── install/    Makefile 用の mk ファイル
├── lib/        共有ライブラリ
├── package/    Cluster Edition の追加パッケージ
├── sample/     サンプルファイル
├── trc/        サーバーログとトレースファイル
├── tutorials/  チュートリアル
├── utility/    ユーティリティ
└── 3rd-party/  Grafana プラグインなど
```

### 主な実行ファイル {#main-executables}

| 実行ファイル | 説明 |
|-----------|------|
| `machbased` | サーバーデーモン |
| `machadmin` | サーバー管理（起動・終了・DB 作成） |
| `machsql` | CLI クエリツール |
| `machloader` | 大容量ファイルのロード・抽出ツール |
| `csvimport` | CSV ファイルのインポート |
| `csvexport` | CSV ファイルのエクスポート |
| `tagmetaimport` | TAG メタデータの一括登録 |

Cluster Edition パッケージには `machcoordinatoradmin`、`machdeployeradmin` などの管理ツールが追加されます。 `machclusterctl` は、そのツールを含めてビルドされたパッケージで使用できます。

### 設定ファイル {#configuration-file}

`$MACHBASE_HOME/conf/` 配下には Edition 別のサンプル設定があります。

```bash
ls "$MACHBASE_HOME/conf/"
# machbase.conf
# machbase.conf.sample.standard
# machbase.conf.sample.edge
# machloader.conf.sample
```

サーバーが読み込む設定は `$MACHBASE_HOME/conf/machbase.conf` です。通常、Standard のフルパッケージには `machbase.conf.sample.standard` をコピーした設定があります。ファイルがなければ、**新規インストール用のホームであることを先に確認**し、該当エディションのサンプルから作成します。データのあるサーバーの既存設定をサンプルで上書きしないでください。

#### 運用前に確認するロック待ち時間 {#lock-wait-times-to-check-before-production}

{{< dbms_since "v9.0.0" >}}
同じ行や一意キーに同時に書き込むと、相手のトランザクション終了まで待つ場合があります。重ならない行とキーは並行して変更できます。ロック待ちの DML にも `QUERY_TIMEOUT`（秒）とキャンセルが適用されます。オブジェクトの DDL ロック待ちには別途 `DDL_LOCK_TIMEOUT`（秒）を使います。[トランザクションのロックと競合](/ja/dbms/tables/transaction/locking-conflict-timeout/)で動作と再試行条件を確認します。

<a id="license"></a>

## ライセンスのインストール {#license-installation}

### ライセンス状態の確認 {#check-license-state}

新しいサーバーに適用するライセンスの種類とリソース制限を確認します。サーバーが起動しても、必要な容量と機能をすべて使えるかはライセンスに依存します。

| 対象 | 既定の動作と確認方法 |
|---|---|
| 8.5 および 8.7 の既存環境 | 既定の `COMMUNITY` と個別に導入したライセンスを区別します。ファイルの有無だけで判断せず、実際の `TYPE` を確認してください。 |
| 9.0 Standard の新規インストール | {{< dbms_version_status "changed" "v9.0.0" >}} `conf/license.dat` がなければ既定の Express で起動します。別途発行されたライセンスは対象と有効期間を確認してください。 |
| Cluster | Standard の既定の Express ポリシーは適用されません。ノードの展開計画に合うライセンスを用意します。 |

既定の Express では、DBS 基準容量 64 GiB の 75% に当たる 48 GiB からログに警告が記録されます。80 GiB までは検索できますが、超えると点検時に `SYS` も新しい SELECT を制限されます。まず[エラー 3038 の対処](/ja/dbms/troubleshooting/express-3038/)でサーバーログの確認方法を参照してください。別途発行された EXPRESS-UP ではその容量基準を適用します。

[ライセンス管理](/ja/dbms/operations/license/)と[バージョンの互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/)も確認します。`license.dat` の内容を編集したり、サポート依頼に添付したりしないでください。

### インストール方法 {#installation-methods}

別のライセンスがある場合は 3 通りから**一つだけ**選びます。ローカル管理コマンドはホームを確認したサーバーの端末から、SQL は権限のある DB アカウントで実行します。

#### 方法 1. 起動前にファイルをコピー {#method-1-copy-the-file-before-startup}

`license.dat` を `$MACHBASE_HOME/conf/` にコピーします。サーバー起動時に自動認識されます。

```bash
cp license.dat "$MACHBASE_HOME/conf/license.dat"
```

#### 方法 2. machadmin を使用 {#method-2-use-machadmin}

`machadmin` でライセンスファイルを検証してインストールします。サーバーが実行中の場合は、ライセンス再読み込み要求も送信します。

```bash
machadmin -t /path/to/license.dat
```

#### 方法 3. 稼働中のサーバーで SQL を使用 {#method-3-use-sql-on-a-running-server}

`/path/to/license.dat` は DB サーバープロセスが読み取れる実際の絶対パスに置き換えます。

```sql
ALTER SYSTEM INSTALL LICENSE = '/path/to/license.dat';
```

### インストールの確認 {#verify-installation}

稼働中のライセンス適用によりエディションを変更した場合、再起動後に新しいリソース設定を確認します。実際の対象サーバーとポートも再確認します。

#### machadmin で確認 {#machadmin}

```bash
machadmin -f
```

#### V$LICENSE_INFO ビューの検索 {#v-license-info}

```sql
SELECT ID, ISSUE_DATE, TYPE, CUSTOMER, VIOLATE_STATUS, VIOLATE_MSG
FROM V$LICENSE_INFO;
```

`VIOLATE_STATUS` が 0 なら直近の判定で違反はありません。`TYPE` が予定の種類かを確かめ、`VIOLATE_MSG` の状態を確認します。検索が制限されている場合は、直近の判定と測定失敗の有無をサーバーログで確認します。

machsql では次のコマンドでもライセンス情報を確認できます。

```sql
SHOW LICENSE;
```

[Standard の導入](/ja/dbms/operations/install/standard-edition/) · [Cluster の導入](/ja/dbms/operations/install/cluster-edition/) · [インストール後の検証](/ja/dbms/operations/install/validation-checklist/)
