---
type: dbms-v2
title: リリースと変更履歴
weight: 170
toc: true
description: 9.0 で使える機能、移行時に変わる動作、マニュアルの修正内容を区別して確認します。
---

## 変更内容を確認する {#what-changed}

| 探している情報 | ドキュメント |
|---|---|
| 新しいバージョンでできること | [Machbase V9 の新機能](/ja/dbms-v2/whats-new/) |
| バージョンごとに確認する動作 | [製品バージョン別の変更](/ja/dbms-v2/release-notes/versions/) |
| サポート終了、無視される設定、移行方法 | [バージョンと互換性](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/) |
| 説明の訂正と新しい実習 | [マニュアルの変更履歴](/ja/dbms-v2/release-notes/documentation/) |

## バージョン表示の見方 {#how-to-read-version-badges}

表示はすぐ近くの説明に適用されます。1 つのページに複数のバージョンの例が含まれることがあります。機能の表示は、このマニュアルの対象範囲で**最初にサポートされたバージョン**を示します。パッケージの配布日は別に確認してください。

| 表示 | 意味 | 例 |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | 8.5 より前から利用できた機能も含む | [TAG](/ja/dbms-v2/tables/tag/) と [LOG](/ja/dbms-v2/tables/log/) |
| {{< dbms_since "v8.7.0" >}} | 8.7.0 からサポート | [数値配列](/ja/dbms-v2/sql/types/array/)、[LOOKUP ・ VOLATILE の自動採番](/ja/dbms-v2/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | 9.0.0 からサポート | [ファイル直接照会](/ja/dbms-v2/files/read/)、[TEXT パーティションキー](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#text-partition)、[MCAP 画像の抽出](/ja/dbms-v2/files/read/formats/mcap/#mcap-images) |
| {{< dbms_version_status "changed" "v9.0.0" >}} | 同じ機能でも動作が変わる | [DDL 前のコミット](/ja/dbms-v2/tables/transaction/transaction/#ddl90) |
| {{< dbms_version_status "unsupported" "v8.7.0" >}} | 最初に非対応となるバージョン | [従来の DB HTTP/REST、WebAdmin、STREAM、Result Cache、MachCLI](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870) |
| {{< dbms_version_status "unsupported" "v9.0.0" >}} | 最初に非対応となるバージョン | [Collector と従来の設定](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900) |

サーバーの正確なバージョンとエディションは[インストールの確認](/ja/dbms-v2/operations/install/validation-checklist/)で調べます。
