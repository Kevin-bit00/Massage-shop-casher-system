// Translate only the original sample names when shown. Saved records and
// custom shop, staff and service names are never rewritten by a language change.
const sampleNames = new Map([
  ['按摩店', 'Massage Shop'],
  ['背部按摩', 'Back massage'],
  ['大力', 'Firm pressure（大力）'],
]);

const chineseNames = new Map([
  ['按摩店', '按摩店'], ['Massage Shop', '按摩店'],
  ['背部按摩', '背部按摩'], ['Back massage', '背部按摩'],
  ['大力', '大力'], ['Firm pressure（大力）', '大力'],
]);

export function displayName(name, locale='en') {
  return (locale==='zh'?chineseNames:sampleNames).get(name) ?? name;
}
