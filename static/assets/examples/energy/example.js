const values = [3, 6, 9, 0, 12, 6];
const matches = values.filter(v => v >= 9);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
