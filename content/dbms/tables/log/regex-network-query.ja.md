---
type: dbms
title: LOG の IPV4・IPV6 アドレスと CIDR 検索
weight: 120
toc: true
description: アドレス範囲の両端、NULL、CIDR への所属と、ポート 65535 を格納できる型を確認します。
nextstep: tables/log/patterns-scenarios
aliases:
  - /dbms/log-table-usage/regex-network-query/
  - /dbms-9.0/log-table-usage/regex-network-query/
---

{{< dbms_since "v8.5.0" >}}

ログから `192.0.2.0/24` に含まれるアドレスを探します。IP アドレスを文字列で並べ替えると数値比較とは順序が変わる場合があるため、IPv4 と IPv6 はそれぞれ専用の型で保存します。

- [アドレス範囲](#equality-and-range-queries-ref)で先頭と末尾の値、NULL が含まれるかを比較します。
- [CIDR 表記](#check-whether-an-address-is-in-a-cidr-block-ref)で同じネットワークを指定し、イベント 1 と 2 を確認します。
- [元のアドレス表記](#preserve-original-address-notation-ref)が必要なら、比較用のアドレスと表示用の文字列を別々に管理します。

ポート 65535 も格納するには `INTEGER` を使ってください。`USHORT` では 65535 は NULL の予約値です。

<a id="design-type-network-data-types"></a>

<a id="prepare-network-data-ref"></a>

## ネットワークデータの準備 {#prepare-network-data}

```sql
CREATE LOG TABLE ch7_network (
    event_id INTEGER,
    src_ip   IPV4,
    dst_ip   IPV6,
    dst_port INTEGER
);
INSERT INTO ch7_network VALUES (1, '192.0.2.1',   '2001:db8::1', 80);
INSERT INTO ch7_network VALUES (2, '192.0.2.255', '2001:db8::2', 65535);
INSERT INTO ch7_network VALUES (3, '198.51.100.1', '2001:db8::3', 443);
INSERT INTO ch7_network VALUES (4, NULL, NULL, NULL);

SELECT event_id, src_ip, dst_ip, dst_port FROM ch7_network ORDER BY event_id;
```

結果は 4 行です。ポートには INTEGER を使います。USHORT の最大値 65535 は NULL の予約値なので、ポートの全範囲をそのまま表現するには適していません。

<a id="equality-and-range-queries-ref"></a>

## 等価比較と範囲検索 {#equality-and-range-queries}

```sql
SELECT event_id FROM ch7_network
 WHERE src_ip BETWEEN '192.0.2.1' AND '192.0.2.255'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE src_ip IN ('192.0.2.1', '198.51.100.1')
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE dst_ip = '2001:db8::2'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE dst_ip BETWEEN '2001:db8::1' AND '2001:db8::2'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE src_ip IS NULL
 ORDER BY event_id;
```

| 条件 | 選択される event_id |
|---|---|
| IPv4 BETWEEN | 1, 2 |
| IPv4 IN | 1, 3 |
| IPv6 等価比較 | 2 |
| IPv6 BETWEEN | 1, 2 |
| IPv4 IS NULL | 4 |

BETWEEN は両端のアドレスを含みます。この例の IPv4 範囲は指定した 2 つのアドレス間の範囲で、CIDR のネットワーク範囲が自動で適用されるわけではありません。
ネットワークへの所属の判定には次の `CONTAINED` を使います。NULL は `= NULL` ではなく `IS NULL` で検査してください。

<a id="check-whether-an-address-is-in-a-cidr-block-ref"></a>

## CIDR 範囲への所属の判定 {#check-whether-an-address-is-in-a-cidr-block}

アドレスが特定のネットワークに属するかを判定するには `CONTAINED` を使います。ネットワークは必ず `アドレス/prefix` の形式で指定します。IPv4、IPv6 の両方に対応します。

```sql
SELECT event_id FROM ch7_network
 WHERE src_ip CONTAINED '192.0.2.0/24'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE dst_ip CONTAINED '2001:db8::/32'
 ORDER BY event_id;

SELECT event_id FROM ch7_network
 WHERE src_ip NOT CONTAINED '192.0.2.0/24'
 ORDER BY event_id;
```

| 条件 | 選択される event_id |
|---|---|
| IPv4 `CONTAINED '192.0.2.0/24'` | 1, 2 |
| IPv6 `CONTAINED '2001:db8::/32'` | 1, 2, 3 |
| IPv4 `NOT CONTAINED '192.0.2.0/24'` | 3 |

向きを逆にした`'192.0.2.0/24' CONTAINS src_ip`も同じ意味です。左辺にネットワーク、右辺にアドレスを指定する形式が`CONTAINS`で、その逆が`CONTAINED`です。

prefix を省略して`CONTAINED '192.0.2.0'`と書くと、ネットワークとして解釈できずエラーになります。アドレスが NULL のイベント 4 はいずれの条件でも選択されません。
未収集のアドレスも数える場合は、`IS NULL`条件を別途指定してください。

<a id="preserve-original-address-notation-ref"></a>

## アドレス形式と元の表記の保持 {#preserve-original-address-notation}

IPv4 だけを入力する場合は IPV4、IPv6 を入力する場合は IPV6 でスキーマを定義します。両方を扱う場合は、入力変換と列分離のポリシーを先に定め、実際のサンプルで検証してください。
暗黙の変換が常に意図どおりに元のアドレスを正規化するとは限りません。

出力文字列には注意が必要です。同じ IPv6 アドレスでも、元の圧縮表記と検索結果の表記が異なる場合があります。原文を証跡として残す必要がある場合は、アドレス型列と原文列を分離すると明確です。

大量データでは、アドレス条件に加えて`_arrival_time`の範囲を制限し、実行計画を確認してください。メッセージの正規表現検索は[テキスト検索](/ja/dbms/tables/log/text-search-keyword-index/#regex)と [SQL 関数リファレンス](/ja/dbms/sql/functions/)を参照してください。

```sql
DROP TABLE ch7_network;
```

アドレス検索の結果が予想と異なる場合は、元の文字列、入力型、範囲の両端を並べて比較してください。文字列表現の違いか、実際のアドレス範囲の違いかを区別しやすくなります。
