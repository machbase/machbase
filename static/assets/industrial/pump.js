const values = [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6];
const hits = values.filter(v => v >= 4);
console.println(JSON.stringify({ count: hits.length, peak: Math.max(...hits) }));
