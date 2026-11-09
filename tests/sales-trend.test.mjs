import test from 'node:test';
import assert from 'node:assert/strict';
import {dailySales} from '../lib/sales-trend.mjs';
test('daily trend counts paid amount once, includes zero days and excludes outside dates',()=>{const data=dailySales([{day:'2026-11-01',total:10000,payments:{cash:4000,card:6000}},{day:'2026-11-01',total:8000},{day:'2026-11-03',total:5000},{day:'2026-10-31',total:9000}], '2026-11-01','2026-11-03');assert.deepEqual(data,[{day:'2026-11-01',revenue:18000},{day:'2026-11-02',revenue:0},{day:'2026-11-03',revenue:5000}]);});
test('calendar trend includes seven days across years and leap February',()=>{assert.equal(dailySales([],'2026-12-28','2027-01-03').length,7);const feb=dailySales([],'2024-02-01','2024-02-29');assert.equal(feb.length,29);assert.equal(feb.at(-1).day,'2024-02-29');assert.ok(feb.every(d=>d.revenue===0));});
test('trend excludes voided sales and keeps zero days',()=>{assert.deepEqual(dailySales([{day:'2026-11-01',total:10000,voidedAt:1},{day:'2026-11-02',total:8000}],'2026-11-01','2026-11-02'),[{day:'2026-11-01',revenue:0},{day:'2026-11-02',revenue:8000}]);});
