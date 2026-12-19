const values = [0, 36, 54, 54, 18, 0, 0, 36, 0];
const matches = values.filter(v => v >= 50);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
