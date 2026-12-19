---
toc: true
title: "導入から最初のダッシュボードまで"
weight: 20
linkTitle: "はじめに"
---

## 最初のダッシュボードまで {#first-board}

1. [配布ファイル](/ja/neo/getting-started/installation/)を展開するか [Docker](/ja/neo/getting-started/installation-docker/)を使います。
2. [サーバーを起動](/ja/neo/getting-started/start-stop/)して、[Web UI](/ja/neo/getting-started/webui/) で SQL を開きます。
3. 下から分野を選び ZIP を展開します。新しいタブの **Open a file** から `preview.dsh` を開きます。表を作成する前にグラフを確認できます。

インストール前でも各分野のサンプルをブラウザーで操作できます。
パネルを自分で構成するには[最初のダッシュボード](/ja/neo/getting-started/first-dashboard/)を参照してください。

{{< sector-cards >}}

## 動作環境 {#platforms}

Machbase Neoは以下の環境で開発・検証しています。互換性のある他のLinuxディストリビューションでも実行できます。

- **Raspberry Pi**
    - Raspberry Pi 4とUbuntu 22.04の組み合わせで検証しています。

- **Linux arm64**
    - Ubuntu 22.04と24.04で検証しています。

- **Linux amd64**
    - 一般的なデスクトップPCにUbuntu 20.04をインストールして開発・検証しています。
    - Ubuntu 22.04、24.04でもテストしています。

- **macOS（Apple Siliconを含む）**
    - Intel CPU: macOS 13
    - Apple Silicon: macOS 14, macOS 15

- **Windows amd64**
    - Windows 11で開発・検証しています。
    - Windows 10 Fall 2018以降でも動作します。

特定のハードウェアやOSにmachbase-neoをインストールする必要がある場合は、お問い合わせください。

### この章の内容 {#이-장에서-안내하는-내용}

{{< children_toc />}}
