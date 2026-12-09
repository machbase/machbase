---
type: docs
title: '15.6 PVO Cache とメモリのチューニング'
weight: 140
toc: true
aliases:
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-8.9/performance-tuning/cache-tuning-memory/
  - /dbms-8.9/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO Cache の運用

PVO Cache は SQL 実行計画を再利用します。クエリ結果の行を保存するキャッシュではありません。

<a id="tuning-memory-configuration"></a>

## メモリ設定のチューニング

PVO Cache、Min-Max Cache、プロセス上限、クエリの一時メモリを、利用可能な物理メモリの
予算内でまとめて計画します。
