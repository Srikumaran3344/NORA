import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,act,principal,highestPriority,collectionOverlap,validateCollection,communityImpact} from './core.js';
test('priority flags daily closing, short shelf life and tomorrow dates without flagging expired goods',()=>{
 const l={start:'2030-06-01T09:00',end:'2030-06-05T18:00',date:'2030-06-10',dailyOpen:'09:00',dailyClose:'18:00'};
 assert.equal(highestPriority(l,new Date('2030-06-02T17:30')),true);
 assert.equal(highestPriority(l,new Date('2030-06-02T18:30')),false);
 assert.equal(highestPriority(l,new Date('2030-06-02T08:30')),false);
 assert.equal(highestPriority({...l,date:'2030-06-03'},new Date('2030-06-02T10:00')),true);
 assert.equal(highestPriority({...l,manufactureDate:'2030-06-09'},new Date('2030-06-02T10:00')),true);
 assert.equal(highestPriority(l,new Date('2030-06-11T10:00')),false);
});
test('grouping requires overlapping daily hours within the common date range',()=>{
 const a={start:'2030-06-01T09:00',end:'2030-06-05T12:00',date:'2030-06-10'};
 const b={...a,start:'2030-06-01T13:00',end:'2030-06-05T18:00'};
 assert.equal(collectionOverlap([a,b],new Date('2030-06-02T10:00')),false);
 assert.equal(collectionOverlap([a,{...b,start:'2030-06-01T11:00'}],new Date('2030-06-02T10:00')),true);
 assert.equal(collectionOverlap([a],new Date('2030-06-05T13:00')),false);
});
test('listing schedule validates dates and rejects overnight or reversed daily hours',()=>{
 const d={collectionStart:'2099-01-01',collectionEnd:'2099-01-03',dailyOpen:'09:00',dailyClose:'18:00',date:'2099-01-04',manufactureDate:'2020-01-01'};
 assert.equal(validateCollection({...d}).end,'2099-01-03T18:00');
 assert.throws(()=>validateCollection({...d,dailyOpen:'19:00'}));
 assert.throws(()=>validateCollection({...d,collectionEnd:'2099-01-05'}));
 assert.throws(()=>validateCollection({...d,manufactureDate:'2099-01-06'}));
});
test('used inventory needs no reason while disposal still does; all chart units aggregate',()=>{
 const s=seed();s.role='Recipient';s.inventory=[{id:'a',recipientId:principal(s),unit:'packs',received:10,quantity:10,used:0,disposed:0,discardIntent:true},{id:'b',unit:'boxes',received:5,used:2,discardIntent:false}];
 act(s,'adjust',{id:'a',kind:'used',quantity:3});assert.equal(s.inventory[0].used,3);
 assert.throws(()=>act(s,'adjust',{id:'a',kind:'disposed',quantity:1}));
 const impact=communityImpact(s);assert.equal(impact.accepted,15);assert.equal(impact.used,5);assert.equal(impact.estimated,3);
});
