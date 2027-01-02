---
type: dbms
title: リリースと変更履歴
weight: 170
toc: true
description: 9.0 で使える機能、移行時に変わる動作、マニュアルの修正内容を区別して確認します。
---

**リリース**はある時点で配布された製品のバージョンです。**変更履歴**には新機能や従来のコマンド・設定の動作変更を記録します。同じ SQL でもサーバーとドライバーの組み合わせで動作や対応範囲が変わることがあります。

更新時は現行版から移行先まで順に確認します。例えばバックアップ構文が同じでも、旧イメージを復元できるかは別途確認が必要です。実例が文書に追加された日と、機能の対応開始バージョンも区別します。

## 変更内容を確認する {#what-changed}

| 探している情報 | ドキュメント |
|---|---|
| 新しいバージョンでできること | [Machbase V9 の新機能](/ja/dbms/whats-new/) |
| バージョンごとに確認する動作 | [製品バージョン別の変更](/ja/dbms/release-notes/versions/) |
| サポート終了、無視される設定、移行方法 | [バージョンと互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/) |
| 説明の訂正と新しい実習 | [マニュアルの変更履歴](/ja/dbms/release-notes/documentation/) |

## バージョン表示の見方 {#how-to-read-version-badges}

表示はすぐ近くの説明に適用されます。1 つのページに複数のバージョンの例が含まれることがあります。機能の表示は、このマニュアルの対象範囲で**最初にサポートされたバージョン**を示します。パッケージの配布日は別に確認してください。

| 表示 | 意味 | 例 |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | 8.5 より前から利用できた機能も含む | [TAG](/ja/dbms/tables/tag/) と [LOG](/ja/dbms/tables/log/) |
| {{< dbms_since "v8.7.0" >}} | 8.7.0 からサポート | [数値配列](/ja/dbms/sql/types/array/)、[LOOKUP ・ VOLATILE の自動採番](/ja/dbms/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | 9.0.0 からサポート | [ファイル直接照会](/ja/dbms/files/read/)、[TEXT パーティションキー](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition)、[MCAP 画像の抽出](/ja/dbms/files/read/formats/mcap/#mcap-images) |
| {{< dbms_version_status "changed" "v9.0.0" >}} | 同じ機能でも動作が変わる | [DDL 前のコミット](/ja/dbms/tables/transaction/transaction/#ddl90) |
| {{< dbms_version_status "unsupported" "v8.7.0" >}} | 最初に非対応となるバージョン | [従来の DB HTTP/REST、WebAdmin、STREAM、Result Cache、MachCLI](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| {{< dbms_version_status "unsupported" "v9.0.0" >}} | 最初に非対応となるバージョン | [Collector と従来の設定](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

サーバーの正確なバージョンとエディションは[インストールの確認](/ja/dbms/operations/install/validation-checklist/)で調べます。

## Neo と DBMS の共通リリース {#neo}

Machbase 9.0 では Neo と DBMS に同じリリース番号を使います。
このガイドでは単体 DBMS の SQL、保存、運用、復旧を扱います。
HTTP・MQTT 収集、TQL、Web UI については [Neo リリース](/ja/neo/releases/#release-90)を参照してください。
同じバージョンでも製品構成やエディションにより使える機能は異なります。
