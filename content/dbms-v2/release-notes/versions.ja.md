---
type: dbms-v2
toc: true
title: 製品バージョン別の変更点と互換性
weight: 10
description: 使用中のバージョン系列から読み、機能ごとに必要なパッチレベルとエディションを確認します。
---

## Machbase 9.0 {#machbase-90}

{{< dbms_since "v9.0.0" >}}

- 作業に合わせて[時系列分析](/ja/dbms-v2/query/)、[ファイル照会・出力](/ja/dbms-v2/files/)、[ベクトル検索と知識検索](/ja/dbms-v2/ai-search/)を確認します。
- [SQL の実行単位](/ja/dbms-v2/sql/syntax/#one-statement)、[エラーの分類](/ja/dbms-v2/reference/sqlstate/)、[日付・時刻型](/ja/dbms-v2/sql/types/)、[読み書きの境界](/ja/dbms-v2/architecture/visibility/)を再度テストします。
- [9.0 移行チェックリスト](/ja/dbms-v2/whats-new/upgrade/)に従い、アプリとデータを分けて移行します。

## Machbase 8.7 {#machbase-87}

{{< dbms_since "v8.7.0" >}}

- [TRANSACTION](/ja/dbms-v2/tables/transaction/) では関連する業務上の変更をまとめて処理できます。リリースとエディションを確認してください。
- [CAST](/ja/dbms-v2/sql/functions/cast/)、[数値配列](/ja/dbms-v2/sql/types/array/)、列を選択した Append の対応状況を確認します。
- [従来機能のサポート終了](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)で HTTP、WebAdmin、STREAM、Result Cache、MachCLI の利用箇所と移行方法を確認します。

## Machbase 8.5 系 {#machbase-8-5-series}

{{< dbms_since >}}

既存サーバーの保守には [8.5 マニュアル](/ja/dbms-8.5/)も参照してください。パッチごとの認証方式と SDK の対応範囲は[アカウントと認証](/ja/dbms-v2/operations/security/)、[互換性](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/)で照合します。

パッケージごとの修正内容は、導入した配布版のリリースノートを確認してください。このページでは移行に影響する機能別の変更点をまとめています。
