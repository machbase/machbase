---
layout: neo-manual
cascade:
  layout: neo-manual
title: "Machbase Neo 9.0 · Field guide to the industrial data platform at the edge"
weight: 10
toc: false
---

Machbase Neo is an industrial data platform that runs at the edge, from a Raspberry Pi to a server.
It stores readings in the C-based Machbase DBMS. Use the web UI to run queries, build dashboards,
and turn robot and equipment history into maintenance records or datasets for training and inference in physical AI.

{{< label color="green" >}}Practice files{{< /label >}}
{{< button color="green" href="/assets/industrial/pump-preview.dsh" >}}Pump dashboard (.dsh){{< /button >}}
{{< button color="green" href="/assets/industrial/field-guide.zip" >}}All examples (.zip){{< /button >}}

[Standalone DBMS guide](/dbms/) · [Run SQL on the same data](/dbms/getting-started/pump/)

### Download 

{{< tabs >}}
    {{< tab name="Linux/macOS" icon="terminal">}}
    Paste the script below into the shell prompt for the latest version of the platform.

    ```bash
    sh -c "$(curl -fsSL https://docs.machbase.com/install.sh)"
    ```
    {{< /tab >}}

    {{< tab name="Windows" icon="desktop-computer">}}
    If GUI is preferred rather than command line, then execute `neow` included in the Windows release.

    Download the latest release for [Windows]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-windows-amd64.zip)

    ![interfaces](/images/neow-win.png)
    {{< /tab >}}

    {{< tab name="Choose Manually" icon="globe">}}
    Find and download the file for the version and platform from the [releases](./releases/) page.
    {{< /tab >}}
{{< /tabs >}}


### Data Visualization

Data transformation and visualization language *TQL* is supported out of the box.

{{< figure src="/images/data-visualization.jpg" width="740" >}}

- [TQL](/neo/tql) is the DSL for data transformation.
- [CHART()](/neo/tql/chart/) for the data visualization.
- [SCRIPT()](/neo/tql/script/) for implementing custom logic.

Geodetic data visualization.

{{< figure src="/images/map-visualization.jpg" width="600" >}}

- [GEOMAP()](/neo/tql/geomap/) for map visualization.

### Dashboard

Realtime data monitoring on the fly.

{{< media slug="neo-dashboard/statz-board" width="740" >}}

### API and Interfaces

- [x] HTTP : Applications and edge devices read/write data via [HTTP](/neo/api-http) REST API
- [x] MQTT : Robots, machines, and edge devices write data via [MQTT](/neo/api-mqtt) protocol (MQTT v3.1.1 & v5)
- [x] SSH : Command line user interface via [ssh](/neo/shell/#remote-access-via-ssh)
- [x] GUI : [Web](/neo/getting-started/webui/) user interface

{{< figure src="/images/interfaces.jpg" width="600" >}}

### Bridges

Integration with external systems

- [x] SQLite
- [x] PostgreSQL
- [x] MySQL
- [x] MS-SQL
- [x] MQTT Broker
- [x] NATS


### Contributing

We welcome and encourage community contributions to documents and examples for other developers. Typo and broken link fixes are appreciated.


[^1]: [TPCx-IoT Performance Results](https://www.tpc.org/tpcx-iot/results/tpcxiot_perf_results5.asp?version=2)
