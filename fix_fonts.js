const fs = require('fs');
const path = require('path');

const replacements = {
  'âˆ’': '-',
  'â^\\\'': '-',
  "â^'": "-",
  'â€“': '-',
  'â€”': '-',
  'â€œ': '"',
  'â€ ': '"',
  'â€˜': "'",
  'â€™': "'"
};

function walk(dir) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (full.endsWith('.jsx') || full.endsWith('.js')) {
      let content = fs.readFileSync(full, 'utf8');
      let original = content;
      
      // We also check if there is a literal â^'
      for (const [k, v] of Object.entries(replacements)) {
        if (content.includes(k)) {
            content = content.split(k).join(v);
        }
      }
      
      // In case it's âˆ’ encoded as binary or something
      // The unicode minus is U+2212. In utf8 it's E2 88 92.
      // If it got misinterpreted, it could be other bytes.
      // Let's just blindly replace the string "âˆ’"
      
      if (content !== original) {
        fs.writeFileSync(full, content, 'utf8');
        console.log('Fixed', full);
      }
    }
  }
}

walk('c:/Users/KIIT/MarketPlace/frontend_marketplace/src');
