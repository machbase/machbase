---
layout: neo-manual
cascade:
  layout: neo-manual
title: "Machbase Neo 9.0 · リアルタイムデータプラットフォーム活用ガイド"
weight: 10
toc: false
description: "市場データ、サーバーログ、センサー値、移動経路を収集・分析します。サンプルを選び、ダッシュボードを作成してアプリと連携します。"
---

## Neo と DBMS の役割 {#about}

Machbase Neo はエッジ機器から企業サーバーまで導入できる**リアルタイムデータプラットフォーム**です。
内蔵の Machbase DBMS に原本を保存し、Web UI でデータを処理してダッシュボードや API で提供します。
Raspberry Pi でセンサー信号を集める場合も、サーバーで約定履歴やサービスログを調べる場合も同じツールを使えます。

[分野別演習](/ja/neo/cookbook/) · [6 分野のサンプル一式](/assets/examples/all.zip) · [同じデータを SQL で分析](/ja/dbms/cookbook/)

{{< label color="green" >}}基礎演習 · ポンプ{{< /label >}}
{{< button color="green" href="/assets/industrial/pump-preview.dsh" >}}ポンプのダッシュボード (.dsh){{< /button >}}
{{< button color="green" href="/assets/industrial/field-guide.zip" >}}ポンプの例 (.zip){{< /button >}}

[単体 DBMS 技術ガイド](/ja/dbms/) · [同じデータで SQL を実行](/ja/dbms/getting-started/pump/)

### ダウンロード {#다운로드}

{{< tabs >}}
    {{< tab name="Linux/macOS" icon="terminal">}}
    以下のスクリプトをシェルプロンプトに貼り付けると、最新バージョンをインストールできます。

    ```bash
    sh -c "$(curl -fsSL https://docs.machbase.com/install.sh)"
    ```
    {{< /tab >}}

    {{< tab name="Windows" icon="desktop-computer">}}
    GUIを使用する場合は、Windows配布パッケージに含まれる`neow`を起動してください。

    [Windows]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-windows-amd64.zip)用の最新リリースをダウンロードしてください。

    ![interfaces](/images/neow-win.png)
    {{< /tab >}}

    {{< tab name="手動で選択" icon="globe">}}
    [リリース](./releases/)ページで、必要なバージョンとプラットフォームに対応するファイルをダウンロードしてください。
    {{< /tab >}}
{{< /tabs >}}


### データの可視化 {#데이터-시각화}

データの変換と可視化のための言語*TQL*を標準で提供します。

{{< figure src="/images/data-visualization.jpg" width="740" >}}

- [TQL](/neo/tql)は、データ変換のためのドメイン固有言語（DSL）です。
- [CHART()](/neo/tql/chart/)は、データの可視化に対応します。
- [SCRIPT()](/neo/tql/script/)で独自のロジックを実装できます。

<span class="badge-new">NEW!</span> 地理空間データの可視化に対応しています。

{{< figure src="/images/map-visualization.jpg" width="600" >}}

- [GEOMAP()](/neo/tql/geomap/)で地図を可視化できます。

### ダッシュボード {#대시보드}

リアルタイムデータをすぐに監視できます。

{{< media slug="neo-dashboard/statz-board" width="740" >}}

### APIとインターフェース {#api-및-인터페이스}

- [x] HTTP：アプリケーションやエッジデバイスが[HTTP](/neo/api-http) REST APIでデータを読み書きできます。
- [x] MQTT：ロボット、機器、エッジデバイスが[MQTT](/neo/api-mqtt)プロトコル（MQTT v3.1.1およびv5）でデータを送信できます。
- [x] SSH：[ssh](/neo/shell/#remote-access-via-ssh)経由のコマンドラインインターフェースを提供します。
- [x] GUI：[Web](/neo/getting-started/webui/)ユーザーインターフェースを提供します。

{{< figure src="/images/interfaces.jpg" width="600" >}}

### ブリッジ {#브리지}

外部システムと容易に連携できます。

- [x] SQLite
- [x] PostgreSQL
- [x] MySQL
- [x] MS-SQL
- [x] MQTT Broker
- [x] NATS


### 貢献 {#기여}

他の開発者に役立つドキュメントやサンプルの作成への参加を歓迎します。誤字・脱字やリンク切れを見つけた場合は、お知らせください。


[^1]: [TPCx-IoTの性能結果](https://www.tpc.org/tpcx-iot/results/tpcxiot_perf_results5.asp?version=2)
