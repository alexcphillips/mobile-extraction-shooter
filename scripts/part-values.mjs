// Attachments' strength, price and vendor level: every part priced by what its points do
// (features/weapon-stats.md → A part's price follows its strength), and where its file or
// `attachments-vendor` differs.
//
//   node scripts/part-values.mjs [--write]
//
// --write puts the price in each part's file. Levels are moved by hand in the vendor's file,
// with the part's barter (content.test.ts holds a barter to its price). The weights are in
// scripts/mapkit/part-values.mjs.
import fs from 'node:fs';
import { contentDir } from './mapkit/loot-math.mjs';
import { PRICED_SLOTS, partLevel, partStrength, partValue } from './mapkit/part-values.mjs';

const write = process.argv.includes('--write');
const vendor = contentDir('vendors').find((v) => v.id === 'attachments-vendor');
const sold = new Map(vendor.sells.map((o) => [o.item, o.level ?? 1]));
const parts = contentDir('items')
  .filter((d) => d.type === 'attachment' && PRICED_SLOTS.includes(d.slot))
  .map((d) => ({ d, value: partValue(d) }))
  .sort((a, b) => a.d.slot.localeCompare(b.d.slot) || a.value - b.value);
for (const { d, value } of parts) {
  const level = sold.get(d.id);
  const notes = [
    d.value !== value && `is ${d.value}`,
    level !== 1 && level !== partLevel(value) && `belongs at level ${partLevel(value)}`,
  ].filter(Boolean);
  console.log(
    `${d.slot.padEnd(9)}${d.id.padEnd(33)}${partStrength(d).toFixed(1).padStart(5)}${String(value).padStart(7)}  L${level ?? '-'}  ${notes.join(', ')}`,
  );
  if (!write || d.value === value) continue;
  const file = new URL(`../content/items/${d.id}.json`, import.meta.url);
  const text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, text.replace(/"value": \d+/, `"value": ${value}`));
}
