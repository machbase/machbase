---
title: "リリースとダウンロード"
type: docs
weight: 10
toc: false
linkTitle: "リリース"
---

## Machbase 9.0 リリース情報 {#release-90}

Neo と DBMS はリリース番号を共通化しています。**9.0** の [JSON 書き込み順序](/ja/neo/api-http/write/#json)と
[HTTP 接続タイムアウト](/ja/neo/operations/command-line/)を確認してください。
[DBMS のリリース情報](/ja/dbms/release-notes/)では SQL、ストレージ、サポート終了と移行手順を確認できます。

以下のリンクは公開済みパッケージを指します。`machbase-neo version` で導入済みのバージョンを確認し、
旧版を使う場合は 9.0 の機能が利用できるか確認してください。

### 公開パッケージ {{< neo_latestver >}} {#latest-version}

使用中のプラットフォームに対応する最新パッケージを選択してください。

| OS         | アーキテクチャ       |  ダウンロード |
|:-----------|:---------------|:----------|
| Linux      | arm64          | [machbase-neo-{{< neo_latestver >}}-linux-arm64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-linux-arm64.zip)   |
| Linux      | x64            | [machbase-neo-{{< neo_latestver >}}-linux-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-linux-amd64.zip)   |
| macOS      | arm64          | [machbase-neo-{{< neo_latestver >}}-darwin-arm64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-darwin-arm64.zip) |
| macOS      | x64            | [machbase-neo-{{< neo_latestver >}}-darwin-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-darwin-amd64.zip) |
| Windows    | x64     | [machbase-neo-{{< neo_latestver >}}-windows-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-windows-amd64.zip) |

### その他のLinuxディストリビューション {#기타-linux-배포판}

提供されているパッケージが使用中のディストリビューションと互換性がない場合は、ソースコードからビルドできます。

1. Go 1.25.12以降とgccがインストールされていることを確認します。
2. [GitHub](https://github.com/machbase/neo-server)から`neo-server`リポジトリをクローンします。
3. `go run mage.go install-neo-web`を実行して、Machbase NeoのWeb UIをダウンロードします。
4. `go run mage.go install-neo-engine`を実行して、Machbase Engineをダウンロードします。
5. `go run mage.go machbase-neo`を実行して、Machbase Neoをビルドします。
6. ビルドした実行ファイルは、`./tmp/machbase-neo`に生成されます。
7. 任意のインストール先に実行ファイルをコピーします。

### 変更内容 {{< neo_latestver >}} {#changes}

変更の詳細は、[変更履歴](https://github.com/machbase/neo-server/releases/tag/{{< neo_latestver >}})で確認できます。

### 以前のバージョン {#이전-버전}

以前のバージョンは、[GitHubのリリースページ](https://github.com/machbase/neo-server/releases)からダウンロードできます。

{{< callout type="warning" emoji="⚠️">}}
**v1.5.0**まで提供していた**Edge / Fogエディション**は、v1.5.0以降、単一の「Standard」エディションに統合されました。<br/>
Raspberry Piなどの小型機器で旧バージョンを実行する場合は、Edgeエディションを選択してください。<br/>
ワークステーションやサーバーなど、メモリとCPUコアが十分にある環境ではFogエディションを選択してください。
{{< /callout >}}

### CLASSIC SDK {#classic-sdk}

CLASSICパッケージには、従来のMACHBASE DBMSと、JDBC、ODBC、Cクライアントライブラリなどのアプリケーションドライバーが含まれています。
Windows x64では個別のODBCインストーラーも提供しています。

| OS         | アーキテクチャ       |  ダウンロード |
|:-----------|:---------------|:----------|
| Linux      | x64            | [machbase-classic-8.7.3.official-LINUX-X86-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-LINUX-X86-64-release.tgz) |
| Linux      | arm64          | [machbase-classic-8.7.3.official-LINUX-ARM_CORTEX_A53-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-LINUX-ARM_CORTEX_A53-64-release.tgz) |
| Windows    | x64            | [machbase-classic-8.7.3.official-WINDOWS-X86-64-release.msi](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-WINDOWS-X86-64-release.msi)<br>[machbase-odbc-8.7.3.official-WINDOWS-X86-64-release.msi](https://github.com/machbase/packages/releases/download/8.7.3/machbase-odbc-8.7.3.official-WINDOWS-X86-64-release.msi) |
| macOS      | arm64          | [machbase-classic-8.7.3.official-DARWIN-ARM_M1-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-DARWIN-ARM_M1-64-release.tgz) |
| macOS      | x64            | [machbase-classic-8.7.3.official-DARWIN-X86-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-DARWIN-X86-64-release.tgz) |
