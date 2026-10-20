import test from 'node:test';
import assert from 'node:assert/strict';
import {translate,validLanguage,LANGUAGE_KEY} from '../lib/i18n.mjs';
import {displayName} from '../lib/display-names.mjs';

test('English stays simple and keeps the existing Chinese pay hints',()=>{
  for(const text of ['Staff','New sale','50% share（提成）','Daily minimum（保底）'])assert.equal(translate(text,'en'),text);
});
test('all main menus and key actions have Chinese labels',()=>{
  for(const [english,chinese] of [['Home','营业首页'],['New sale','开单收款'],['Staff','员工'],['Sales','订单记录'],['Reports','统计报表'],['Settings','店铺设置'],['Clock in','上班打卡'],['Clock out','下班打卡'],['Confirm payment','确认收款'],['Start service','项目开始']])assert.equal(translate(english,'zh'),chinese);
});
test('Chinese explains pay and payment terms',()=>{
  assert.equal(translate('50% share（提成）','zh'),'50% 提成');
  assert.equal(translate('Extra pay（补足）','zh'),'保底补足');
  assert.equal(translate('Pay due（应得工资）','zh'),'应得工资');
  assert.equal(translate('Cash + Card','zh'),'现金 + 刷卡');
  assert.equal(translate('Transfer（转账） amount','zh'),'转账金额');
});
test('dynamic labels keep names, money and numbers intact',()=>{
  assert.equal(translate('Amy clocked in','zh'),'Amy 已上班打卡');
  assert.equal(translate('小李 Clock out?','zh'),'小李 下班打卡？');
  assert.equal(translate('3  ready · 2 busy','zh'),'3 位空闲 · 2 位服务中');
  assert.equal(translate('1 paid sale','zh'),'1 笔已收款订单');
  assert.equal(translate('2 paid sales','zh'),'2 笔已收款订单');
  assert.equal(translate('Includes extra pay（补足） $130.00','zh'),'含保底补足 $130.00');
  assert.equal(translate('In: 09:00 · Out: 18:00','zh'),'上班 09:00 · 下班 18:00');
  assert.equal(translate('Sale 12ab34cd receipt','zh'),'订单 12ab34cd 收据');
});
test('server errors are translated at display time and keep their original value',()=>{
  const error='Account or password is wrong. Please try again.';
  assert.equal(translate(error,'zh'),'账号或密码不正确，请重试。');
  assert.equal(translate(error,'en'),error);
});
test('React children and unknown text pass through without data changes',()=>{
  const object={type:'sample'},array=[object];
  for(const item of [object,array,3,false,null,undefined])assert.equal(translate(item,'zh'),item);
  assert.equal(translate('Custom staff name','zh'),'Custom staff name');
  assert.equal(translate(' · ','zh'),' · ');
});
test('only supported language preferences are accepted',()=>{
  assert.equal(LANGUAGE_KEY,'shop-language');
  for(const language of ['en','zh'])assert.equal(validLanguage(language),true);
  for(const language of [null,undefined,'zh-CN','EN','<script>',''])assert.equal(validLanguage(language),false);
});
test('sample names switch both ways, while custom names stay unchanged',()=>{
  for(const [english,chinese] of [['Massage Shop','按摩店'],['Back massage','背部按摩'],['Firm pressure（大力）','大力']]){
    assert.equal(displayName(english,'zh'),chinese);assert.equal(displayName(chinese,'en'),english);
  }
  assert.equal(displayName('Monica','zh'),'Monica');assert.equal(displayName('悦来按摩','en'),'悦来按摩');
});
