---
title: "Releases and downloads"
type: docs
weight: 10
toc: false
linkTitle: "Releases"
---

## Machbase 9.0 release notes {#release-90}

Neo and DBMS share a release number. In **9.0**, review the [JSON write order](/neo/api-http/write/#json) and
[HTTP connection timeouts](/neo/operations/command-line/).
The [DBMS release notes](/dbms/release-notes/) cover SQL, storage, retired features and migrations.

The links below identify the available packages. Run `machbase-neo version` to check your installation.
Do not assume an earlier package supports 9.0 features.

### Published packages {{< neo_latestver >}} {#latest-version}

Choose the latest version for your platform.

| OS         | Architecture   |  Download |
|:-----------|:---------------|:----------|
| Linux      | arm64          | [machbase-neo-{{< neo_latestver >}}-linux-arm64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-linux-arm64.zip)   |
| Linux      | x64            | [machbase-neo-{{< neo_latestver >}}-linux-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-linux-amd64.zip)   |
| macOS      | arm64          | [machbase-neo-{{< neo_latestver >}}-darwin-arm64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-darwin-arm64.zip) |
| macOS      | x64            | [machbase-neo-{{< neo_latestver >}}-darwin-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-darwin-amd64.zip) |
| Windows    | x64     | [machbase-neo-{{< neo_latestver >}}-windows-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-windows-amd64.zip) |

### What about other Linux

If the pre-built packages are not compatible with your Linux distribution, you can still build from the source code on your system.

1. Ensure you have Go 1.25.12 or later and gcc installed.
2. Clone the `neo-server` repository from [GitHub](https://github.com/machbase/neo-server).
3. Run `go run mage.go install-neo-web` to download the web UI for Machbase Neo.
4. Run `go run mage.go install-neo-engine` to download the Machbase Engine.
5. Run `go run mage.go machbase-neo` to build Machbase Neo.
6. Locate the executable binary in `./tmp/machbase-neo`.
7. Copy the executable binary to the directory where you want to install.

### What's Changed {{< neo_latestver >}}

See [Changes](https://github.com/machbase/neo-server/releases/tag/{{< neo_latestver >}}) for the details.

### Previous releases

Download previously released versions from the [GitHub releases page](https://github.com/machbase/neo-server/releases).

{{< callout type="warning" emoji="⚠️">}}
**The edge and fog editions** of the previous **v1.5.0** -
Since v1.5.0, the editions are integrated into the single "standard" edition.<br/>
If you plan to run an old version of machbase-neo on a small device such as Raspberry Pi, select the Edge edition.<br/>
For machines with larger memory and more CPU cores, such as a personal workstation or server, choose the Fog edition.
{{< /callout >}}

### SDK with CLASSIC

CLASSIC packages include the legacy MACHBASE DBMS and application drivers such as JDBC, ODBC and the C client library.
The Windows x64 row also provides a separate ODBC installer.

| OS         | Architecture   |  Download |
|:-----------|:---------------|:----------|
| Linux      | x64            | [machbase-classic-8.7.3.official-LINUX-X86-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-LINUX-X86-64-release.tgz) |
| Linux      | arm64          | [machbase-classic-8.7.3.official-LINUX-ARM_CORTEX_A53-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-LINUX-ARM_CORTEX_A53-64-release.tgz) |
| Windows    | x64            | [machbase-classic-8.7.3.official-WINDOWS-X86-64-release.msi](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-WINDOWS-X86-64-release.msi)<br>[machbase-odbc-8.7.3.official-WINDOWS-X86-64-release.msi](https://github.com/machbase/packages/releases/download/8.7.3/machbase-odbc-8.7.3.official-WINDOWS-X86-64-release.msi) |
| macOS      | arm64          | [machbase-classic-8.7.3.official-DARWIN-ARM_M1-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-DARWIN-ARM_M1-64-release.tgz) |
| macOS      | x64            | [machbase-classic-8.7.3.official-DARWIN-X86-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-DARWIN-X86-64-release.tgz) |
