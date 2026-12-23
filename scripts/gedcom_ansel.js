// ANSEL is the encoding GEDCOM used before UTF-8. The table covers bytes 128 to
// 255, with the characters that GEDCOM added. Its numbers count unused bytes.
const anselTable = '33ŁØĐÞÆŒʹ·♭®±ƠƯʼ1ʻłøđþæœʺı£ð1ơư□■°ℓ℗©♯¿¡6eoß16'.replace(/\d+/g, count => '\ufffd'.repeat(count))
  + '\u0309\u0300\u0301\u0302\u0303\u0304\u0306\u0307\u0308\u030c\u030a\ufe20\ufe21\u0315\u030b\u0310'
  + '\u0327\u0328\u0323\u0324\u0325\u0333\u0332\u0326\u031c\u032e\ufe22\ufe23\ufffd\ufffd\u0313\ufffd';

// Takes one character per byte. Refuses files that aren't marked ANSEL or use
// other bytes, because reading them with the wrong table would alter names.
function decodeAnsel(bytes) {
  const header = bytes.split(/[\r\n]\s*0\s/,1)[0];
  const label = /[\r\n]\s*1\s+CHAR\s+(\S*)/i.exec(header);
  let text = '\ufffd';
  if (label?.[1].toUpperCase() === 'ANSEL') {
    text = bytes.replace(/[\x80-\xff]/g, char => anselTable[char.charCodeAt(0)-128]);
    // Accents come before their letter here, the top one first. Unicode puts
    // them after it, the nearest first. If a long line breaks in between, the
    // letter moves up to its accents.
    text = text.replace(/(\p{M}(?:\p{M}|\s+\d+ CONC )*)(\p{L}?)/gu, (_,accents,letter) =>
      (letter || '\ufffd') + accents.match(/\p{M}/gu).reverse().join('') + accents.replace(/\p{M}/gu,'')).normalize('NFC');
  }
  if (text.includes('\ufffd')) throw new Error('Unable to open this file. Try a UTF-8 GEDCOM export.');
  return text;
}

if (typeof module !== 'undefined') module.exports = decodeAnsel;
