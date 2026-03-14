const esbuild = require('esbuild');
const path = require('path');

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

async function main() {
    const ctx = await esbuild.context({
        entryPoints: ['src/index.tsx'],
        bundle: true,
        format: 'iife',
        minify: production,
        sourcemap: !production,
        outfile: path.resolve(__dirname, '../media/main.js'),
        define: {
            'process.env.NODE_ENV': production ? '"production"' : '"development"',
        },
        logLevel: 'info',
        plugins: watch ? [watchPlugin] : [],
    });
    if (watch) {
        await ctx.watch();
    } else {
        await ctx.rebuild();
        await ctx.dispose();
    }
}

const watchPlugin = {
    name: 'watch-plugin',
    setup(build) {
        build.onEnd(result => {
            if (result.errors.length > 0) {
                console.error('Webview build failed');
            } else {
                console.log('Webview build succeeded');
            }
        });
    },
};

main().catch(e => {
    console.error(e);
    process.exit(1);
});
