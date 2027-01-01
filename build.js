const fs = require('fs');
const path = require('path');
const { minify } = require('terser');
const sass = require('sass');
const postcss = require('postcss');
const autoprefixer = require('autoprefixer');
const cssnano = require('cssnano');
const defaultPreset = require('cssnano/presets/default');
const packageJson = require('./package.json');

const date = new Date().toISOString().split('T')[0];
const banner = `/*! ${packageJson.name} * Version: ${packageJson.version} * Build date: ${date} */\n`;

// Write a built file to dist and copy it to docs, as GitHub Pages only serves that folder
function write(file, content) {
    for (const target of [path.join('dist', file), path.join('docs/dist', path.basename(file))]) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content, 'utf8');
    }
}

async function scripts() {
    console.log('Compiling scripts...');
    const result = await minify(fs.readFileSync('src/js/multiinput.js', 'utf8'), {
        format: { comments: false },
    });
    write('js/multiinput.min.js', banner + result.code);
}

async function styles() {
    console.log('Compiling Sass & processing CSS...');
    const compiled = sass.compile('src/scss/multiinput.scss', { style: 'expanded' });
    const result = await postcss([
        autoprefixer(),
        cssnano({ preset: defaultPreset, options: { discardComments: { removeAll: true } } })
    ]).process(compiled.css, { from: undefined });
    write('css/multiinput.min.css', result.css + '\n' + banner);
}

async function main() {
    const action = process.argv[2];
    if (action !== 'sass') {
        await scripts();
    }
    if (action !== 'scripts') {
        await styles();
    }
    console.log('Done!');
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
