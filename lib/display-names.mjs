// Translate only the original sample names when shown. Saved records and
// custom shop, staff and service names are never rewritten by a language change.
const sampleNames = new Map([
  ['按摩店', 'Massage Shop'],
  ['背部按摩', 'Back massage'],
  ['大力', 'Firm pressure（大力）'],
]);

export function displayName(name) {
  return sampleNames.get(name) ?? name;
}
