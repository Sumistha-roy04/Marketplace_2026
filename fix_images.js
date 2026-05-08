const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'frontend_marketplace', 'src');

const regexes = [
  {
    regex: /src=\{([a-zA-Z]+)\.image\}/g,
    replace: 'src={$1.image || $1.images?.[0]?.url}'
  },
  {
    regex: /src=\{([a-zA-Z]+)\.image \|\| ([a-zA-Z]+)\.photos\?\.\[0\] \|\|/g,
    replace: 'src={$1.image || $1.images?.[0]?.url || $2.photos?.[0] ||'
  }
];

function processFile(fullPath) {
  let content = fs.readFileSync(fullPath, 'utf8');
  let originalContent = content;

  for (const { regex, replace } of regexes) {
    content = content.replace(regex, replace);
  }

  // Also fix the mojibake
  content = content.replace(/â­  Featured/g, '⭐ Featured');
  content = content.replace(/ðŸ“‹/g, '📋');

  if (content !== originalContent) {
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log('Fixed', path.basename(fullPath));
  }
}

function walk(directory) {
  const files = fs.readdirSync(directory);
  for (const file of files) {
    const fullPath = path.join(directory, file);
    if (fs.statSync(fullPath).isDirectory()) {
      walk(fullPath);
    } else if (fullPath.endsWith('.jsx')) {
      processFile(fullPath);
    }
  }
}

walk(dir);
