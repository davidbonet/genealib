'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {decodeAnsel,declaresAnsel} = require('../scripts/gedcom_ansel.js');

const file = (label, name) => ['0 HEAD',label && '1 CHAR '+label,'0 @I1@ INDI','1 NAME '+name,'0 TRLR'].filter(Boolean).join('\r\n');
const name = bytes => decodeAnsel(file('ANSEL',bytes)).split('1 NAME ')[1].replace('\r\n0 TRLR','');
const refused = (label, bytes) => assert.throws(() => decodeAnsel(file(label,bytes)),/Try a UTF-8 GEDCOM export/);

test('ANSEL accents move after their letter, also when stacked or on a divided line', () => {
  for (const [bytes,text] of [['Jos\xe2e','José'],['M\xe8uller','Müller'],['S\xb2ren','Søren'],['\xa1\xe2od\xe2z','Łódź'],
    ['Stra\xcfe','Straße'],['Fran\xf0cois','François'],['q\xe2q','qq\u0301'],['Hu\xe2\xe3e','Huế'],['Vi\xe3\xf2et','Việt'],
    ['Met \xe2\r\n2 CONC Emile','Met É\r\n2 CONC mile'],['Hu\xe2\r\n2 CONC \xe3e','Huế\r\n2 CONC ']]) {
    assert.equal(name(bytes),text);
  }
});

test('files that are not ANSEL are refused, even when ANSEL appears outside the header', () => {
  refused('ANSEL','Jos\xe9 Garc\xeda');
  refused('ANSEL','M\xfcller');
  for (const label of ['ANSI','ANSI\r\n1 CHAR ANSEL','IBMPC','MACINTOSH','UTF-8',null]) {
    refused(label,'Jos\xe2e');
    refused(label,'Jos\xe2e\r\n1 CHAR ANSEL');
  }
});

test('leading blank lines preserve the header and underlined digits survive CONC', () => {
  const text = '\r\n  \n\t'+file('ANSEL','Jos\xe2e');
  assert.ok(declaresAnsel(text));
  assert.match(decodeAnsel(text),/1 NAME José/);
  assert.equal(name('189\xf65'),'1895\u0332');
  assert.equal(name('189\xf6\r\n2 conc 5'),'1895\u0332\r\n2 conc ');
  refused('ANSEL','\xe21');
  refused('ANSEL','\xe2\n2 CONT A');
});
