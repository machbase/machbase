---
type: dbms
toc: true
title: 製品バージョン別の変更点と互換性
weight: 10
description: 使用中のバージョン系列から読み、機能ごとに必要なパッチレベルとエディションを確認します。
---

## Machbase 9.0 {#machbase-90}

{{< dbms_since "v9.0.0" >}}

- 作業に合わせて[時系列分析](/ja/dbms/query/)、[ファイル照会・出力](/ja/dbms/files/)、[ベクトル検索と知識検索](/ja/dbms/ai-search/)を確認します。
- Standard Edition に[ステージ](/ja/dbms/files/stage/)を追加しました。保存先を名前で共有し、[READ・WRITE 権限](/ja/dbms/files/stage/privileges/)を管理できます。論理復元時に [INCLUDING STAGES](/ja/dbms/files/stage/operations/#restore) で有効化できます。
- [ファイル一覧の操作](/ja/dbms/files/stage/listing/)では SELECT でステージのフォルダーを開き、ファイル名検索やサイズ集計ができます。
- [SQL の実行単位](/ja/dbms/sql/syntax/#one-statement)、[エラーの分類](/ja/dbms/reference/sqlstate/)、[日付・時刻型](/ja/dbms/sql/types/)、[読み書きの境界](/ja/dbms/architecture/visibility/)を再度テストします。
- [9.0 移行チェックリスト](/ja/dbms/whats-new/upgrade/)に従い、アプリとデータを分けて移行します。

## Machbase 8.7 {#machbase-87}

{{< dbms_since "v8.7.0" >}}

- [TRANSACTION](/ja/dbms/tables/transaction/) では関連する業務上の変更をまとめて処理できます。リリースとエディションを確認してください。
- [CAST](/ja/dbms/sql/functions/cast/)、[数値配列](/ja/dbms/sql/types/array/)、列を選択した Append の対応状況を確認します。
- [従来機能のサポート終了](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)で HTTP、WebAdmin、STREAM、Result Cache、MachCLI の利用箇所と移行方法を確認します。

## Machbase 8.5 系 {#machbase-8-5-series}

{{< dbms_since >}}

既存サーバーの保守には [8.5 マニュアル](/ja/dbms-8.5/)も参照してください。パッチごとの認証方式と SDK の対応範囲は[アカウントと認証](/ja/dbms/operations/security/)、[互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/)で照合します。

パッケージごとの修正内容は、導入した配布版のリリースノートを確認してください。このページでは移行に影響する機能別の変更点をまとめています。
