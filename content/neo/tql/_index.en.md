---
title: TQL
type: docs
weight: 70
toc: true
---

Start with [two vibration readings](/neo/processing/#tql) to see how input, filtering and output fit together. Look up individual functions in the [reference](/neo/reference/).

Reading and transforming data sent by sensors into the format you want,
or delivering values stored in the database to other systems in the format they require, calls for a dedicated tool.
TQL is the Machbase transformation language that lets you process such data easily and flexibly.

### Generate example 'signal' data

First, generate sample data for the examples below.

{{< tabs >}}

{{< tab name="SCRIPT" >}}

```js
SCRIPT({
    const m = require('mathx');
    const gen = m.oscillator({
        components: [
            {frequencyHz: 15, amplitude: 1.0},
            {frequencyHz: 24, amplitude: 1.5},
        ],
        timeRange: {from: 'now', to: 'now+10s'},
        sample: "1000Hz",
    });
    gen.forEach((g)=>{ $.yield(g[0], g[1]) });
})
SQL(`insert into example(name,time,value) values('signal',?,?)`, 
    value(0), value(1))
```

{{< /tab >}}

{{< tab name="FAKE" >}}

```js
FAKE(
  oscillator(
    freq(15, 1.0), freq(24, 1.5),
    range('now', '10s', '1ms')
  )
)
SQL(`insert into example(name,time,value) values('signal',?,?)`, 
    value(0), value(1))
```

{{< /tab >}}

{{< /tabs >}}

### Output format independent

{{< tabs >}}

{{< tab name="CSV" >}}

```js {linenos=table,hl_lines=[2],linenostart=1}
SQL( `SELECT TIME, VALUE FROM EXAMPLE WHERE NAME='signal' LIMIT 100` )
CSV( timeformat("Default") )
```

{{< figure src="/neo/tql/img/tql_intro_csv.jpg">}}

{{< /tab >}}

{{< tab name="JSON" >}}

```js {linenos=table,hl_lines=[2],linenostart=1}
SQL( `SELECT TIME, VALUE FROM EXAMPLE WHERE NAME='signal' LIMIT 100` )
JSON( timeformat("Default") )
```

{{< figure src="/neo/tql/img/tql_intro_json.jpg">}}

{{< /tab >}}

{{< tab name="CHART" >}}

```js {linenos=table,hl_lines=[2-9],linenostart=1}
SQL( `SELECT TIME, VALUE FROM EXAMPLE WHERE NAME='signal' LIMIT 100` )
CHART(
    size("600px", "340px"),
    chartOption({
        xAxis:{data:column(0)},
        yAxis:{},
        series:[ { type:"line", data:column(1)} ]
    })
)
```

{{< figure src="/neo/tql/img/tql_intro.jpg">}}

{{< /tab >}}

{{< tab name="HTML" >}}

```html {linenos=table,hl_lines=[2],linenostart=1}
SQL(`SELECT TIME, VALUE FROM EXAMPLE WHERE NAME='signal' LIMIT 100`)
HTML({
  {{if .IsFirst }}
    <table>
    <tr>
        <th>TIME</th><th>VALUE</th>
    </tr>
  {{end}}
    <tr>
        <td>{{.V.TIME}}</td><td>{{.V.VALUE}}</td>
    </tr>
  {{if .IsLast }}
    </table>
  {{end}}
})
```

{{< figure src="/neo/tql/img/tql_intro_html.jpg">}}

{{< /tab >}}

{{< /tabs >}}

### Data source independent

{{< tabs >}}

{{< tab name="JSON" >}}

```js {{linenos="table",hl_lines=["1-5"]}}
FAKE( json({ 
    [ "A", 1.0 ],
    [ "B", 1.5 ],
    [ "C", 2.0 ],
    [ "D", 2.5 ] }))

MAPVALUE(1, value(1) * 10 )

CSV()
```

{{< /tab >}}

{{< tab name="CSV" >}}

```js {{linenos="table",hl_lines=["1-4"]}}
CSV(`A,1.0
B,1.5
C,2.0
D,2.5`, field(1, floatType(), "value"))

MAPVALUE(1, value(1) * 10 )

CSV()
```

{{< /tab >}}

{{< tab name="SQL" >}}

```js  {{linenos="table",hl_lines=[1]}}
SQL(`select time, value from example where name = 'my-car' limit 4`)

MAPVALUE(1, value(1) * 10 )

CSV()
```

{{< /tab >}}

{{< tab name="SCRIPT-json" >}}

```js {{linenos="table",hl_lines=[2]}}
SCRIPT({
    list = JSON.parse(`[["A",1.0], ["B",1.5], ["C",2.0], ["D",2.5]]`);
    for( v of list) {
        $.yield(v[0], v[1])
    }
})
MAPVALUE(1, value(1) * 10 )
CSV()
```

{{< /tab >}}

{{< tab name="SCRIPT-for" >}}

```js {{linenos="table",hl_lines=["1-5"]}}
SCRIPT({
    for (i = 0; i < 10; i++) {
        $.yield("script", Math.random())
    }
})

MAPVALUE(1, value(1) * 10 )

CSV()
```

{{< /tab >}}

{{< /tabs >}}

The purpose of *TQL* is to transform data easily.
This chapter shows how to process data into various formats without developing additional applications.

<!-- ### N:M transforming

{{< figure src="/images/tql-concept.png" caption="TQL Concept" >}}
-->

### Iris Demo

The Iris data examples below give a brief idea of what TQL is used for.

{{< tabs >}}

{{< tab name="AVG" >}}

- Average values of each class

```js {{linenos="table"}}
CSV(file("https://docs.machbase.com/assets/example/iris.csv"))
GROUP( by(value(4), "species"),
    avg(value(0), "Avg. Sepal L."),
    avg(value(1), "Avg. Sepal W."),
    avg(value(2), "Avg. Petal L."),
    avg(value(3), "Avg. Petal W.")
)
CHART(
    chartOption({
        "xAxis":{"type": "category", "data": column(0)},
        "yAxis": {},
        "legend": {"show": true},
        "series": [
            { "type": "bar", "name": "Avg. Sepal L.", "data": column(1)},
            { "type": "bar", "name": "Avg. Sepal W.", "data": column(2)},
            { "type": "bar", "name": "Avg. Petal L.", "data": column(3)},
            { "type": "bar", "name": "Avg. Petal W.", "data": column(4)}
        ]
    })
)
```

{{< figure src="/neo/tql/img/groupbykey_avg.jpg" width="500" >}}

{{< /tab >}}

{{< tab name="STAT" >}}

- Minimum, median, average, maximum and standard deviation of the sepal length of the setosa class

```js {{linenos="table"}}
CSV(file("https://docs.machbase.com/assets/example/iris.csv"))
FILTER( strToUpper(value(4)) == "IRIS-SETOSA")
GROUP( by(value(4)), 
    min(value(0), "Min"),
    median(value(0), "Median"),
    avg(value(0), "Avg"),
    max(value(0), "Max"),
    stddev(value(0), "StdDev.")
)
CHART(
    chartOption({
        "xAxis": { "type": "category", "data": ["iris-setosa"]},
        "yAxis": {},
        "legend": {"show": "true"},
        "series": [
            {"type":"bar", "name": "Min", "data": column(1)},
            {"type":"bar", "name": "Median", "data": column(2)},
            {"type":"bar", "name": "Avg", "data": column(3)},
            {"type":"bar", "name": "Max", "data": column(4)},
            {"type":"bar", "name": "StdDev.", "data": column(5)}
        ]
    })
)
```

{{< figure src="/neo/tql/img/groupbykey_stddev.jpg" width="500" >}}

{{< /tab >}}

{{< tab name="SCRIPT-bar" >}}

- Uses JavaScript to calculate the minimum and maximum values of each species at once.

```js {{linenos="table"}}
CSV(file("https://docs.machbase.com/assets/example/iris.csv"))
SCRIPT({
    var board = {};
},{
    species = $.values[4];
    o = board[species];
    if(o === undefined) {
        o = {
            sepalLength: [],
            sepalWidth: [],
            petalLength: [],
            petalWidth: [],
        };
        board[species] = o;
    }
    o.sepalLength.push(parseFloat($.values[0]));
    o.sepalWidth.push(parseFloat($.values[1]));
    o.petalLength.push(parseFloat($.values[2]));
    o.petalWidth.push(parseFloat($.values[3]))
},{
    chart = {
        xAxis: {type: "category", data:[]},
        yAxis: {},
        legend: {show:true},
        series: [
            {type: "bar", name: "min. sepal L.", data:[]},
            {type: "bar", name: "max. sepal L.", data:[]},
            {type: "bar", name: "min. sepal W.", data:[]},
            {type: "bar", name: "max. sepal W.", data:[]},
            {type: "bar", name: "min. petal L.", data:[]},
            {type: "bar", name: "max. petal L.", data:[]},
            {type: "bar", name: "min. petal W.", data:[]},
            {type: "bar", name: "max. petal W.", data:[]},
        ],
    };
    for( s in board) {
        o = board[s];
        chart.xAxis.data.push(s);
        chart.series[0].data.push(Math.min(...o.sepalLength));
        chart.series[1].data.push(Math.max(...o.sepalLength));
        chart.series[2].data.push(Math.min(...o.sepalWidth));
        chart.series[3].data.push(Math.max(...o.sepalWidth));
        chart.series[4].data.push(Math.min(...o.petalLength));
        chart.series[5].data.push(Math.max(...o.petalLength));
        chart.series[6].data.push(Math.min(...o.petalWidth));
        chart.series[7].data.push(Math.max(...o.petalWidth));
    }
    $.yield(chart);
})
CHART()
```

{{< figure src="/neo/tql/img/iris_script_min_max.jpg" width="500" >}}

{{< /tab >}}

{{< tab name="SCRIPT-boxplot" >}}

- Creates a boxplot based on quartiles.

```js {{linenos="table"}}
CSV(file("https://docs.machbase.com/assets/example/iris.csv"))
SCRIPT({
    var board = {};
},{
    species = $.values[4];
    o = board[species];
    if(o === undefined) {
        o = {
            sepalLength: [],
            sepalWidth: [],
            petalLength: [],
            petalWidth: [],
        };
        board[species] = o;
    }
    o.sepalLength.push(parseFloat($.values[0]));
    o.sepalWidth.push(parseFloat($.values[1]));
    o.petalLength.push(parseFloat($.values[2]));
    o.petalWidth.push(parseFloat($.values[3]))
},{
    chart = {
        title: {text: "Iris Sepal/Petal Length", left: "center"},
        grid: {bottom: "10%"},
        xAxis: {type: "category", data:[], boundaryGap: true},
        yAxis: {type: "value", splitArea:{show:true}},
        legend: {show:true, bottom:"2%"},
        tooltip: {trigger: "item", axisPointer:{type:"shadow"}},
        series: [
            {type: "boxplot", name: "sepal length", data:[]},
            {type: "boxplot", name: "petal length", data:[]},
        ],
    };
    const mx = require("mathx");
    for( s in board) {
        o = board[s];
        chart.xAxis.data.push(s);
        // sepal length
        o.sepalLength = mx.sort(o.sepalLength)
        min = Math.min(...o.sepalLength);
        max = Math.max(...o.sepalLength);
        q1 = mx.quantile(0.25, o.sepalLength);
        q2 = mx.quantile(0.5, o.sepalLength);
        q3 = mx.quantile(0.75, o.sepalLength);
        chart.series[0].data.push([min, q1, q2, q3, max]);
        // petal length
        o.petalLength = mx.sort(o.petalLength)
        min = Math.min(...o.petalLength);
        max = Math.max(...o.petalLength);
        q1 = mx.quantile(0.25, o.petalLength);
        q2 = mx.quantile(0.5, o.petalLength);
        q3 = mx.quantile(0.75, o.petalLength);
        chart.series[1].data.push([min, q1, q2, q3, max]);
    }
    $.yield(chart);
})
CHART()
```

{{< figure src="/neo/tql/img/iris_script_quantile.jpg" width="500" >}}

{{< /tab >}}

{{< /tabs >}}

## In this chapter

{{< children_toc />}}
