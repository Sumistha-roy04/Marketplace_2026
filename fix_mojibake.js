const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend_marketplace', 'src');

const replacements = {
  'â€™': '’',
  'Ã—': '×',
  'â† ': '←',
  'â€œ': '“',
  'â€ ': '”', // Notice this is Right Double Quotation Mark which gets mangled
  'â€˜': '‘',
  'â€¦': '…',
  'Â©': '©',
  'â€“': '–',
  'â€”': '—',
  'Â°': '°'
};

function processFile(fullPath) {
  let content = fs.readFileSync(fullPath, 'utf8');
  let originalContent = content;
  
  for (const [bad, good] of Object.entries(replacements)) {
    if (content.includes(bad)) {
      content = content.split(bad).join(good);
    }
  }
  
  // also handle "â€ " separately in case it has trailing spaces
  content = content.replace(/â€ /g, '”');
  content = content.replace(/â€œ/g, '“');

  if (content !== originalContent) {
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log('Fixed mojibake in', fullPath);
  }
}

function walk(directory) {
  const files = fs.readdirSync(directory);
  for (const file of files) {
    const fullPath = path.join(directory, file);
    if (fs.statSync(fullPath).isDirectory()) {
      walk(fullPath);
    } else if (fullPath.endsWith('.jsx') || fullPath.endsWith('.js') || fullPath.endsWith('.css')) {
      processFile(fullPath);
    }
  }
}

walk(dir);
