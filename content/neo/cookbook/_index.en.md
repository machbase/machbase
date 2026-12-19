---
title: "Choose one of six datasets"
linkTitle: "Cookbook by use case"
weight: 110
toc: true
---

**What would you like to investigate?** Explore a sample and open a working dashboard in Neo.
Follow the same dataset through collection, storage, TQL and JSH, SQL analysis, an API and scheduled checks.

[All examples in one ZIP](/assets/examples/all.zip) · [DBMS exercises with the same data](/dbms/cookbook/)

{{< sector-cards >}}

## Short exercises on pumps, power, motors and stops {#quick}

The pump recipe uses the table you created earlier. The other three include their own sample rows in TQL.
Paste a complete example into a new tab. Verify the result before changing a threshold.

| Question | Tools | Expected result |
|---|---|---|
| [When did the pump vibrate most?](/neo/cookbook/pump/) | SQL, TQL, Tag Analyzer | 7.8 mm/s at second 3 |
| [How much energy did the equipment use?](/neo/cookbook/power/) | TQL, interval totals | 0.30 kWh in three minutes |
| [Which current readings crossed the threshold?](/neo/cookbook/motor/) | TQL filter | Two samples |
| [When did the machine stop?](/neo/cookbook/stops/) | State events | 08:02 |

## Adapt the example {#adapt}

Match your identifiers, units and timestamp precision to the sample first.
See [tutorials](/neo/tutorials/) for connections and apps,
[showcases](/neo/showcases/) for use cases and the [DBMS cookbook](/dbms/cookbook/) for SQL on the
stored rows.
