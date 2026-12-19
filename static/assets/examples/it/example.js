const values = [33, 38, 58, 91, 96, 70, 40, 35];
const matches = values.filter(v => v >= 85);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
