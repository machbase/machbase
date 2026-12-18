---
type: dbms-v2
title: "Standard Edition のインストール"
description: "Linux パッケージ、Docker、Windows のいずれかを選び、新しいインスタンスを起動して SQL で動作を確認します。"
nextstep: operations/install/validation-checklist
weight: 20
toc: true
original: /ja/dbms/installation-deployment-upgrade/standard-edition/
---

{{< dbms_since >}}

Standard Edition は 1 台のサーバーで SQL 処理とデータ保存を行います。以下は**新規インストール**用の手順です。初めてサーバーを導入する場合と既存の DB に接続する場合で開始箇所が異なります。

- サーバーが稼働中の場合は[接続と最初の SQL](/ja/dbms-v2/getting-started/quick-start/#connect)に進みます。
- 既存環境を新しいバージョンに移す場合は、まず[アップグレード経路](/ja/dbms-v2/operations/install/upgrade/)を確認します。
- 新規導入では専用ホームとデータパスを準備し、以下の手順から一つだけ選んで実行します。

{{< v2-path "新規導入の流れ" "パッケージの確認" "ホームと設定の指定" "DB の作成" "サーバー起動" "テストデータの検索" >}}

## インストール経路 {#installation-paths}

パッケージによってインストールと起動の方法が異なります。受け取った配布物に合う手順を選択します。

| OS | インストール方式 | リンク |
|----|-----------|------|
| Linux | Tarball (.tgz) | [Tarball インストール](/ja/dbms-v2/operations/install/standard-edition/#linux-tarball) |
| Linux | Docker コンテナー | [Docker インストール](/ja/dbms-v2/operations/install/standard-edition/#linux-docker) |
| Windows | ZIP またはインストーラー実行ファイル | [Windows パッケージインストール](/ja/dbms-v2/operations/install/standard-edition/#windows-package) |

事前に[Linux 環境の準備](/ja/dbms-v2/operations/install/standard-edition/#linux-preparation-environment-linux)または [Windows 環境の準備](/ja/dbms-v2/operations/install/standard-edition/#windows-preparation-environment-windows)を確認してください。

---

<a id="linux"></a>

## Linux へのインストール {#linux-installation}

Linux での Standard Edition の導入方法は 2 通りあります。

| 方式 | 適している状況 |
|------|------------|
| [Tarball インストール](/ja/dbms-v2/operations/install/standard-edition/#linux-tarball) | 実サーバー環境、データディレクトリを直接管理する場合 |
| [Docker インストール](/ja/dbms-v2/operations/install/standard-edition/#linux-docker) | 開発・テスト環境、すぐに起動する必要がある場合 |

Tarball のインストールは[インストール前の準備](/ja/dbms-v2/operations/install/pre-install-preparation/)を先に完了します。 Docker では Docker Engine とボリューム・ポートの権限を準備してください。

---

<a id="linux-preparation-environment-linux"></a>

### Linux 環境の準備 {#linux-preparation}

ファイルディスクリプター上限、時刻同期、ポート予約、ファイアウォール設定は Edition 共通です。 [インストール前の準備](/ja/dbms-v2/operations/install/pre-install-preparation/)でサーバー実行アカウントと運用環境に合わせて設定してから、次の手順に進みます。

---

<a id="linux-tarball"></a>

### Tarball インストール {#tarball-installation}

インストールパッケージの `.tgz` を展開し、サーバー実行ユーザーのホームディレクトリの下にインストールします。ここでは 8.7.0 のファイル名を例に使います。**9.0 の実習には実際に受け取った 9.0 のファイル名**を指定してください。[パッケージ名の確認](/ja/dbms-v2/operations/install/pre-install-preparation/#package)で OS と CPU の表記を照合できます。

#### 1. ユーザーの作成 {#1-create-an-os-user}

サーバーを実行する OS ユーザーがいない場合は、管理者権限で作成します。すでに用意してある場合はこの手順を省略します。

```bash
sudo useradd -m -d /home/machbase machbase
sudo passwd machbase
```

以降はサーバー実行ユーザー `machbase` でログインします。手順 2～6 は同じターミナルで実行してください。

#### 2. パッケージのダウンロードと展開 {#2-download-and-extract-the-package}

例ではパッケージを `/home/machbase/packages/` にダウンロード済みとします。以下のパッケージ名を実際の配布物に置き換え、インスタンスがまだない新しいインストールディレクトリに展開します。既存インストールの更新は[アップグレード](/ja/dbms-v2/operations/install/upgrade/)手順を使用します。

```bash
machbase_package=/home/machbase/packages/machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz
test -r "$machbase_package" &&
mkdir /home/machbase/machbase_home &&
tar zxf "$machbase_package" -C /home/machbase/machbase_home &&
cd /home/machbase/machbase_home
```

上のコマンドでエラーが出たら次の手順に進まないでください。`test -r` の失敗時はダウンロード先と権限、`mkdir` の失敗時は既存環境の有無と新しいホームの場所を確認します。正常に展開できたら、次のコマンドでホーム直下に `bin` と `conf` が表示されます。

```bash
ls -l
# bin/  conf/  dbs/  doc/  include/  lib/  trc/  ...
```

#### 3. 環境変数の設定 {#3-set-environment-variables}

現在の Bash シェルでホーム、実行ファイルの検索パス、ライブラリパスを設定します。

```bash
export MACHBASE_HOME=/home/machbase/machbase_home
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

新しいシェルでも設定を維持するには、上の 3 行を `~/.bashrc` に一度だけ追加し、再読み込みします。

```bash
source ~/.bashrc
```

#### 4. ホームを確認して DB を作成する {#4-check-the-installation-home-and-create-the-database}

まず実行ファイルと設定ファイルの場所を確認します。

```bash
printf 'MACHBASE_HOME=%s\nMACHBASE_PORT_NO=%s\n' "$MACHBASE_HOME" "$MACHBASE_PORT_NO"
command -v machadmin
command -v machsql
machbased -v
grep -E '^[[:space:]]*(PORT_NO|DBS_PATH)[[:space:]]*=' "$MACHBASE_HOME/conf/machbase.conf"
```

| 対象 | この例での値 | 異なる値が表示された場合 |
|---|---|---|
| 実行ファイル | `/home/machbase/machbase_home/bin/` の下 | `PATH` で別のバージョンが優先されていないか確認 |
| 設定ファイル | `$MACHBASE_HOME/conf/machbase.conf` | ファイルがなければ [Standard のサンプル設定](/ja/dbms-v2/operations/install/pre-install-preparation/#configuration-file)を確認 |
| データパス | `?/dbs` は `$MACHBASE_HOME/dbs` を指す | 指定先に既存の DB ファイルがないことを確認 |
| SQL ポート | `5656` | 有効な環境変数 `MACHBASE_PORT_NO` とポートの競合を確認 |

別途ライセンスを用意した場合は[インストール手順](/ja/dbms-v2/operations/install/pre-install-preparation/#license)に従って起動前にファイルを準備します。9.0 Standard は `conf/license.dat` がなければ既定の Express で起動します。

`machadmin -c` は新しいインスタンスの物理 DB ファイルを作成します。論理 DB を追加する SQL の [CREATE DATABASE](/ja/dbms-v2/sql/syntax/database-syntax/) と区別してください。物理 DB の作成は**新規インスタンスで一度だけ**実行します。すでに DB があると表示された場合は削除や再作成をせず、ホームとデータパスを再確認します。

```bash
machadmin -c
# Database created successfully.
```

#### サーバー起動前の設定とライセンス確認 {#check-configuration-and-licensing-before-startup}

上の成功メッセージが表示されたら DB は作成済みです。`PORT_NO` と実際の `DBS_PATH` を記録します。別のライセンスを使う場合は `machadmin -t` またはファイルのコピーで導入し、`machadmin -f` で種類を確認します。接続できるよう、続けてサーバーを起動します。

#### 5. サーバーの起動 {#5-start-the-server}

```bash
machadmin -u
# Machbase server started successfully.
```

起動後、今回選んだホームからサーバーの状態を確認します。

```bash
machadmin -e
```

稼働中のサーバーの PID が表示されたら次に進みます。起動に失敗した場合は `$MACHBASE_HOME/trc/machbase.trc` の最初のエラーと[サーバーの診断](/ja/dbms-v2/troubleshooting/server-connection/)を確認してください。

#### 6. 接続テスト {#6-test-the-connection}

`machsql` で接続します。同一サーバーの初期実習環境では、アドレスとユーザー名で Enter を押して既定値を選び、パスワードを入力します。初期管理者は `SYS`、初期パスワードは `MANAGER` です。異なるポートやリモートアドレスを使う場合は[接続オプション](/ja/dbms-v2/getting-started/command-cheatsheet/)を指定します。

```bash
machsql
# Machbase server address (Default:127.0.0.1) :
# Machbase user ID  (Default:SYS)
# Machbase User Password :
# MACHBASE_CONNECT_MODE=INET, PORT=5656 EDITION=STANDARD
# Mach>
```

`Mach>` が表示されたら、まずビルドとエディションを確認します。エディションには `STANDARD` と表示されます。

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

**書き込みを試す場合**は `SHOW TABLES;` で `install_check` が存在しないことを確認します。すでにある場合、以下の 3 手順の全コマンドで新しい名前に置き換えます。作成に失敗したら入力も削除も行わないでください。

```sql
CREATE LOG TABLE install_check (id INTEGER, val DOUBLE);
```

```sql
INSERT INTO install_check (id, val) VALUES (1, 3.14);
SELECT id, val FROM install_check;
```

| id | val |
|---:|---:|
| 1 | 3.14 |

1 行を確認し、**自分で作成した実習用テーブルだけ**を削除します。

```sql
DROP TABLE install_check;
```

`EXIT;` で SQL 接続を終了し、[インストールの検証](/ja/dbms-v2/operations/install/validation-checklist/)または [10 分の SQL 実習](/ja/dbms-v2/getting-started/quick-start/)へ進みます。実習を続ける場合はサーバーを起動したままにします。

#### サーバーの終了 {#stop-the-server}

点検や設定変更のために停止が必要なときだけ、**サーバーのターミナル**で以下を実行します。

```bash
machadmin -s
# Machbase server shut down successfully.
```

#### ポートの変更 {#change-the-port}

既定の 5656 の代わりに 7878 を使う例です。`conf/machbase.conf` の `PORT_NO` を変更するか環境変数を設定します。環境変数に有効な値があればそちらが優先されます。

```bash
export MACHBASE_PORT_NO=7878
```

サーバーを終了した状態で設定を適用し、再起動します。この環境変数は現在のシェルだけに適用されるため、サービスとして起動する場合はサービスの環境にも反映します。接続には `machsql -s 127.0.0.1 -P 7878 -u SYS` のように変更したポートを指定します。

---

<a id="linux-docker"></a>

### Docker インストール {#docker-installation}

コンテナの作成前に、ホスト側のパス、コンテナ内の DB サーバーのパス、両方のポートの対応を確認します。

{{< v2-path "Docker での SQL 接続経路" "ホストの machsql" "ホストポート 5656" "コンテナポート 5656" "DBMS" >}}

Docker イメージではサーバーと実行環境をコンテナーとしてデプロイできます。開発・テスト環境でも、ホストの Docker Engine、保存ボリューム、ポート、ファイルディスクリプター上限を準備する必要があります。

Docker を事前にインストールしてください。デプロイチュートリアルは `machbase/machbase` イメージを使用します。ソースから Docker イメージを直接ビルドした場合は、ローカルイメージ名（`machbase:latest` など）に置き換えます。

#### イメージの確認 {#check-the-image}

```bash
docker pull machbase/machbase
docker image ls machbase/machbase
```

#### コンテナの作成 {#create-the-container}

ホストの `/data/machbase` には実習専用の空ディレクトリを使います。先にイメージ内の `MACHBASE_HOME` とデータパスが以下の例と同じか確認します。既存データがある場合は、バージョンとバックアップを確認するまでそのディレクトリを接続しないでください。この例ではローカル接続のみ許可するホストアドレスを指定します。

```bash
docker create \
  --name machbase \
  --ulimit nofile=65535 \
  -p 127.0.0.1:5656:5656 \
  -v /data/machbase:/home/machbase/machbase/dbs \
  machbase/machbase
```

| オプション | 説明 |
|------|------|
| `-p 127.0.0.1:5656:5656` | ホストのアドレスとポート 5656 をコンテナの 5656 に接続します。ホストの 5656 が使用中なら、`127.0.0.1:7878:5656` のようにホスト側のポートだけ変更します。 |
| `--ulimit nofile=65535` | コンテナー内のサーバーのファイルディスクリプター上限 |
| `-v /data/machbase:...` | データディレクトリをホストに保持するボリュームマウント |

データがコンテナーの書き込み層だけにあると、コンテナー削除時に一緒に削除されます。実際のデータパスがボリュームに接続されているか確認し、ボリューム自体の削除やディスク障害に備えてバックアップも準備します。

`docker create` の時点ではまだサーバーは起動しません。`/data/machbase` にコンテナ内の実行ユーザーが書き込める必要があります。既存の DB ファイルがあればバージョンとインスタンスを確認します。イメージの実際のバージョンと `MACHBASE_HOME` のパスを調べ、運用環境では検証したタグかダイジェストに固定します。タグを指定しない公開イメージでは導入後に `V$VERSION` でバージョンを確認してください。

別途ライセンスを使用する場合は、起動前に準備したファイルを次のようにコピーします。

```bash
docker cp /path/to/license.dat machbase:/home/machbase/machbase/conf/license.dat
```

準備ができたらコンテナーを起動します。

```bash
docker start machbase
```

#### コンテナー状態の確認 {#check-container-state}

```bash
docker ps
docker logs machbase
```

#### 接続テスト {#test-the-connection}

`docker ps` の稼働状態と `docker logs` の起動メッセージを確認し、以下のどちらかで接続します。

##### machsql（コンテナー内部） {#machsql-inside-the-container}

```bash
docker exec -it machbase machsql
# Mach>
```

##### ホストからの接続 {#from-the-host}

ホストに `machsql` があればホスト側のポートを指定します。ホストポートを 7878 にした場合は `-P 7878` を使います。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

パスワード入力後に `Mach>` が表示されたら、`SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;` でビルドとエディションを確認して[検証チェックリスト](/ja/dbms-v2/operations/install/validation-checklist/)へ進みます。

#### コンテナーの終了と再起動 {#stop-and-restart-the-container}

```bash
docker stop machbase
docker start machbase
```

#### ライセンスのインストール {#license-installation}

実行中にライセンスを更新する場合は、コンテナーにファイルをコピーしてからライセンスインストールコマンドを実行します。コンテナーの設定ファイルとライセンスはデータボリュームとは別のため、コンテナー再作成時にも再適用できるよう元のファイルを保持します。

```bash
docker cp /path/to/license.dat machbase:/tmp/license.dat
docker exec machbase machadmin -t /tmp/license.dat
docker exec machbase machadmin -f
```

---

<a id="windows"></a>

## Windows へのインストール {#windows-installation}

### インストール前の確認 {#before-you-start}

- **対応 OS**。入手した Windows パッケージのリリース情報で対応バージョンを確認してください。
- **アーキテクチャ**。パッケージのビット数を OS のアーキテクチャに合わせてください。

先に[Windows 環境の準備](/ja/dbms-v2/operations/install/standard-edition/#windows-preparation-environment-windows)を完了してください。

### インストール方式 {#method}

| 受け取ったファイル | 使用する手順 | インストールホーム |
|---|---|---|
| ZIP | [展開と初期化](#initialize-a-zip-installation) | `bin` と `conf` がある展開先 |
| インストール用実行ファイル | [インストールウィザード](#windows-package) | 選択したパスの下の `machbase_home` |

どちらか一つの方法で進めます。以下のパッケージ名は 8.7.0 の例です。9.0 の実習では、入手した 9.0 のファイル名に置き換えます。

---

<a id="windows-preparation-environment-windows"></a>

### Windows 環境の準備 {#windows-preparation}

Windows にインストールする前にファイアウォール設定を確認します。

#### ファイアウォールで SQL ポートを開く {#open-the-sql-port-in-the-firewall}

ほかのコンピューターから接続する場合だけ受信規則を確認してください。同じコンピューターで実習する場合は省略します。

| ポート | プロトコル | 用途 |
|------|---------|------|
| 5656 | TCP | SQL クライアント接続 |

##### 設定方法 {#configure-through-the-ui}

1. **コントロールパネル → Windows Defender ファイアウォール → 詳細設定**を開きます。

2. 左ペインの**受信の規則**を選び、右ペインで**新しい規則**をクリックします。

3. 規則の種類に**ポート**を選び、**次へ**をクリックします。

4. **TCP**を選び、**特定のローカルポート**に `5656` を入力して**次へ**をクリックします。

5. **接続を許可する**を選び、**次へ**をクリックします。

6. 接続を許可するネットワークプロファイル（**ドメイン**、**プライベート**、**パブリック**）だけを選び、**次へ**をクリックします。

7. `Machbase` のような規則名を入力し、**完了** をクリックします。

規則の作成後、プロパティのリモートアドレス範囲も実際のクライアントアドレスに制限します。リモート接続を使用しない環境では、受信許可規則は不要です。

##### 管理者権限で PowerShell から設定する {#configure-the-firewall-in-powershell-as-an-administrator}

PowerShell を使用する場合はリモートアドレスを実際のクライアントアドレスに置き換えます。以下はプライベートネットワークのプロファイルに適用する例です。

```powershell
New-NetFirewallRule -DisplayName "Machbase SQL" -Direction Inbound -Protocol TCP -LocalPort 5656 -RemoteAddress 192.168.1.25 -Profile Private -Action Allow
```

#### Visual C++再頒布可能パッケージ {#visual-c-redistributable}

実行には Visual C++ Redistributable が必要です。インストーラーでは自動処理される場合がありますが、問題が発生した場合は Microsoft 公式サイトから最新バージョンを手動インストールしてください。

---

<a id="windows-package"></a>

### Windows パッケージインストール {#windows-package-installation}

Windows 版は ZIP パッケージまたはインストーラー実行ファイルで提供されます。ZIP はアーカイブルートに `bin\`、`conf\`、`dbs\`、`trc\` などを含み、インストーラーはインストールパス配下に `machbase_home\` を作成して環境変数と実行ショートカットを生成します。

#### インストール手順 {#installation-procedure}

**ZIP** を受け取ったら Windows のコマンドプロンプトで展開します。実際の配布物があるフォルダーから開始し、`C:\machbase` が新規導入用の空のパスであることを確認します。

```cmd
mkdir C:\machbase
tar -xf machbase-SDK-8.7.0.official-WINDOWS-X86-64-release.zip -C C:\machbase
```

以下の ZIP の初期化手順へ進みます。

**インストール用実行ファイル**を受け取ったら、ウィザードで **Next** を選んでインストール先を指定します。既定のパスは `C:\machbase-<short_version>\` の形式です。完了後に **Next** と **Close** を選びます。ウィザードが DB を作成済みの場合は[サーバーの起動と停止](#start-and-stop-the-server)に進んでください。

#### ZIP パッケージの初期化 {#initialize-a-zip-installation}

ZIP を展開した場合は、コマンドプロンプトでそのディレクトリをインストールホームに指定します。以下は `C:\machbase` へ新規インストールした例です。実際の設定ファイルとライセンスを先に確認し、既存 DB のない新規インスタンスだけで `-c` を実行します。

```cmd
set "MACHBASE_HOME=C:\machbase"
set "PATH=%MACHBASE_HOME%\bin;%PATH%"
where machadmin.exe
machbased.exe -v
```

実行場所が実際のホームの下であることを確認します。指定した `DBS_PATH` に既存 DB がなければ一度だけ作成します。

```cmd
machadmin.exe -c
```

成功したらライセンスを確認して起動します。状態表示にサーバーの PID が出ることを確認します。

```cmd
machadmin.exe -f
machadmin.exe -u
machadmin.exe -e
```

上記の `set` は現在のウィンドウに適用されます。他のウィンドウやサービスから実行する場合も、同じインストールホームと実行ファイルパスを使用する必要があります。インストーラーがすでにデータベースを作成した場合は、ZIP 用の作成コマンドを繰り返さないでください。

#### サーバーの起動と停止 {#start-and-stop-the-server}

インストーラーを使用すると、デスクトップとスタートメニューにショートカットが作成されます。

- **start Machbase** は `machadmin.exe -u` でサーバーを起動します。
- **stop Machbase** は `machadmin.exe -s` でサーバーを停止します。
- **machsql** は SQL コンソールを開きます。

#### コマンドライン接続 {#connect-from-the-command-line}

導入後にコマンドプロンプトで `machsql` を起動し、サーバーに接続します。実行ファイルで導入した場合はシステムの `PATH` に `<インストール先>\machbase_home\bin` が追加されます。ZIP で導入した場合は展開先の `bin\` を `PATH` に追加するか、フルパスで起動します。

```cmd
machsql -s 127.0.0.1 -P 5656 -u SYS
```

実習用の初期管理者は `SYS`、初期パスワードは `MANAGER` です。`Mach>` で `SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;` を実行してバージョンとエディションを確かめ、[最初のデータ入力](/ja/dbms-v2/getting-started/quick-start/#store-and-read-one-event)に進みます。

#### インストールパスの構造 {#installation-layout}

ZIP パッケージは展開先直下に `bin\`、`conf\`、`dbs\`、`trc\` などを配置します。インストーラーはインストールパス配下の `machbase_home\` に同じ構成を作成します。 [パッケージ構成](/ja/dbms-v2/operations/install/pre-install-preparation/#package)を参照してください。
