import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingServices,catalogVersion} from '../lib/booking-catalog.mjs';
test('booking menu keeps every service, duration, cents and extras, exposing menu fields only',async()=>{
 const services=[{id:'back',name:'Back massage',options:[{minutes:30,price:5055},{minutes:60,price:9000}],extras:[{id:'firm',name:'Firm pressure（大力）',price:1025}],private:'do not publish'},{id:'custom',name:'Custom treatment',options:[{minutes:45,price:7500}],extras:[]}];
 const result=bookingServices(services);
 assert.equal(result.length,3);assert.equal(new Set(result.map(x=>x.id)).size,3);
 assert.equal(result[0].priceCents,5055);assert.equal(result[0].price,50.55);assert.equal(result[0].extras[0].priceCents,1025);
 assert.deepEqual(result[0].title,{en:'Back massage',zh:'背部按摩'});assert.equal(result[2].title.zh,'Custom treatment');assert.ok(!JSON.stringify(result).includes('do not publish'));
 const version=await catalogVersion(result);assert.equal(version,await catalogVersion(bookingServices(services)));
 services[0].options[0].price++;assert.notEqual(version,await catalogVersion(bookingServices(services)));
 assert.deepEqual(bookingServices([]),[]);
});
