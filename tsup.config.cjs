// Four entries: the full barrel (src/index.ts), and ./guide, ./chrome and ./lobby, each of which leaves out peers the barrel needs (see
// package.json's "exports" and the top of each entry file). They build to dist/index.*, dist/guide/index.* and so on (esbuild keeps an
// entry's path relative to the common src/ root).
module.exports = require('@infinitetoken/tsconfig/tsup/lib')(['src/index.ts', 'src/guide/index.ts', 'src/chrome/index.ts', 'src/lobby/index.ts'])
