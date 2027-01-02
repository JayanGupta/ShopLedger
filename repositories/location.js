'use strict';
const path = require('node:path');
const fs = require('node:fs');

exports.privateDirectory = function (dir) {
  if (!dir || !path.isAbsolute(dir)) return false;
  const web = fs.realpathSync(path.join(__dirname,'../public'));
  const outside = file => {
    const relative = path.relative(web, fs.realpathSync(file));
    return relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative);
  };
  return outside(dir) && ['shop.sqlite','backups'].every(name => {
    const file = path.join(dir,name);
    return !fs.existsSync(file) || outside(file);
  });
};
