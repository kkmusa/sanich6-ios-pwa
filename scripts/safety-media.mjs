import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export function includeSafetyMedia(root, dest) {
  const read = file => fs.readFileSync(path.join(dest,file),'utf8');
  const write = (file,data) => fs.writeFileSync(path.join(dest,file),data);
  const media = path.join(root,'safety-media');
  const photos = path.join(media,'photos');
  const index = {};
  const paths = [];
  if (fs.existsSync(photos)) {
    for (const file of fs.readdirSync(photos).sort()) {
      if (file.startsWith('.')) continue;
      const id = file.match(/^([a-z0-9]+)-\d+\.(?:webp|jpg|png)$/)?.[1];
      if (!id || !read('js/safety.js').includes('\n'+id+'|')) throw Error('Unknown safety photo: '+file);
      const data = fs.readFileSync(path.join(photos,file));
      const hash = createHash('sha256').update(data).digest('hex').slice(0,12);
      const url = './assets/'+hash+'-'+file;
      write(url,data);
      paths.push(url);
      (index[id] ||= []).push(url);
    }
  }
  const catalog = JSON.parse(fs.readFileSync(path.join(media,'catalog.json'),'utf8'));
  for (const {id,number} of catalog) {
    const data = fs.readFileSync(path.join(media,'pages',number+'.jpg'));
    const url = './assets/'+createHash('sha256').update(data).digest('hex').slice(0,12)+'-lesson-'+number+'.jpg';
    write(url,data);
    paths.push(url);
    const scene = fs.readFileSync(path.join(media,'scenes',number+'.jpg'));
    const photo = './assets/'+createHash('sha256').update(scene).digest('hex').slice(0,12)+'-scene-'+number+'.jpg';
    write(photo,scene);
    paths.push(photo);
    index[id] = [url,photo];
  }
  const viewer = fs.readFileSync(path.join(media,'viewer.js'),'utf8').replace('/*PHOTO_INDEX*/ {}',JSON.stringify(index));
  const css = fs.readFileSync(path.join(media,'viewer.css'),'utf8');
  const safety = read('js/safety.js').replace('/*CATALOG*/ []', JSON.stringify(catalog)).replace('function renderSafety() {','function renderSafety() {\n  renderSafetyContent();\n  attachSafetyMedia();\n}\nfunction renderSafetyContent() {');
  write('js/safety.js',safety+'\n'+viewer);
  write('styles.css',read('styles.css')+'\n'+css);
  const hash = createHash('sha256').update(safety+viewer+read('styles.css')).digest('hex').slice(0,12);
  for (const file of ['index.html','sw.js']) {
    let source = read(file).replace(/(js\/safety.js|styles.css)\?v=[\d.]+/g,'$1?v='+hash);
    if (file === 'sw.js') source = source.replace('const SHELL = [','const SHELL = [\n'+paths.map(p=>'  '+JSON.stringify(p)+',').join('\n'));
    write(file,source);
  }
}
