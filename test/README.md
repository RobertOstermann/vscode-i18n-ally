# Testing

## Unit tests

```bash
npm test
npm run test:watch

# update the snapshots
npm test -- -u
```

They run in Node.js. `test/mocks/vscode.ts` replaces the `vscode` module.

## E2E tests

These open the projects of `examples/` in a real VS Code, by default the oldest version that the extension supports. The first run downloads it to `.vscode-test/`.

```bash
npm run test:e2e

# a single test, `test/e2e/vueI18n.e2e.ts`
npm run test:e2e -- vueI18n

# another version of VS Code
VSCODE_VERSION=stable npm run test:e2e

# update test/e2e/snapshots
UPDATE_SNAPSHOTS=1 npm run test:e2e
```

The name of a test is the name of an example in camelCase.

## Fixture tests

These extract the hard-coded strings of the files in `test/fixtures/**/input` in VS Code, and compare the result with `output`.

```bash
npm run test:fixtures

# only some of them
npm run test:fixtures -- vue/interpolation
```
