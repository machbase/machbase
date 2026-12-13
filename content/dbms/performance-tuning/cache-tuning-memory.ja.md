---
type: docs
title: '16.6 PVO Cache とメモリのチューニング'
weight: 140
toc: true
aliases:
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-9.0/performance-tuning/cache-tuning-memory/
  - /dbms-9.0/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO Cache の運用

PVO Cache は SQL 実行計画を再利用します。クエリ結果の行を保存するキャッシュではありません。

<a id="tuning-memory-configuration"></a>

## メモリ設定のチューニング

PVO Cache、Min-Max Cache、プロセス上限、クエリの一時メモリを、利用可能な物理メモリの
予算内でまとめて計画します。

## Result Cache

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5では`ALTER SYSTEM FLUSH RESULT_CACHE`でキャッシュした検索結果を消去し、`V$RS_CACHE_LIST`と`V$RS_CACHE_STAT`で状態を確認しました。引き続き利用できるPVO Cacheは実行計画を再利用し、検索結果は保存しません。

[8.5からの移行](../../reference/support-scope-constraints/compatibility-version/#removed-features-870)
