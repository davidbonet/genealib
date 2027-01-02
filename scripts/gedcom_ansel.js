// ANSEL is the encoding GEDCOM used before UTF-8. The table covers bytes 128 to
// 255, with the characters that GEDCOM added. Its numbers count unused bytes.
const anselTable = '33ŁØĐÞÆŒʹ·♭®±ƠƯʼ1ʻłøđþæœʺı£ð1ơư□■°ℓ℗©♯¿¡6eoß16'.replace(/\d+/g, count => '\ufffd'.repeat(count))
  + '\u0309\u0300\u0301\u0302\u0303\u0304\u0306\u0307\u0308\u030c\u030a\ufe20\ufe21\u0315\u030b\u0310'
  + '\u0327\u0328\u0323\u0324\u0325\u0333\u0332\u0326\u031c\u032e\ufe22\ufe23\ufffd\ufffd\u0313\ufffd';

function declaresAnsel(text) {
  // Skip empty lines before HEAD. Stop at the first record after the header.
  const header = text.trimStart().split(/[\r\n][ \t]*0[ \t]/,1)[0];
  const label = /[\r\n][ \t]*1[ \t]+CHAR[ \t]+(\S+)/i.exec(header);
  return label?.[1].toUpperCase() === 'ANSEL';
}

// Takes one character per byte after the user has confirmed the encoding.
function decodeAnsel(bytes) {
  const error = 'Unable to open this file. Try a UTF-8 GEDCOM export.';
  if (!declaresAnsel(bytes)) throw new Error(error);
  let text = bytes.replace(/[\x80-\xff]/g, char => anselTable[char.charCodeAt(0)-128]);
  // ANSEL puts accents before the base, outermost first. A CONC break can
  // separate them. Low lines also occur under digits, e.g. in a year.
  text = text.replace(/(\p{M}(?:\p{M}|[\r\n]\s*\d+[ \t]+CONC[ \t])*)([\p{L}\d]?)/giu,
    (_,accents,base) => {
      const marks = accents.match(/\p{M}/gu).reverse().join('');
      if (!base || (/\d/.test(base) && /[^\u0332\u0333]/.test(marks))) throw new Error(error);
      return base + marks + accents.replace(/\p{M}/gu,'');
    }).normalize('NFC');
  if (text.includes('\ufffd')) throw new Error(error);
  return text;
}

if (typeof module !== 'undefined') module.exports = {decodeAnsel,declaresAnsel};
