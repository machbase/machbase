---
title: "Choose a recipe by field question"
linkTitle: "Industry cookbook"
weight: 110
toc: true
---

The pump recipe uses the table you created earlier. The other three include their own sample rows in TQL.
Paste a complete example into a new tab. Verify the result before changing a threshold.

| Field question | Tools | Expected result |
|---|---|---|
| [When did the pump vibrate most?](/neo/cookbook/pump/) | SQL, TQL, Tag Analyzer | 7.8 mm/s at second 3 |
| [How much energy did the equipment use?](/neo/cookbook/power/) | TQL, interval totals | 0.30 kWh in three minutes |
| [Which current readings crossed the threshold?](/neo/cookbook/motor/) | TQL filter | Two samples |
| [When did the machine stop?](/neo/cookbook/stops/) | State events | 08:02 |

## Adapt to your site {#adapt}

See [tutorials](/neo/tutorials/) for ingestion and apps and [showcases](/neo/showcases/) for equipment and robotics.
Continue with the [DBMS cookbook](/dbms/cookbook/) to analyze stored records with SQL.
