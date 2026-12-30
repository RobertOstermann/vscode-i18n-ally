// Loads a JS/TS locale file through ts-node and prints its messages as JSON.
// Run by `EcmascriptParser` in a child process, see src/parsers/ecmascript.ts
(async () => {
  // keep anything the locale file prints out of the result
  const write = process.stdout.write;
  process.stdout.write = () => true;

  const module = require(process.argv.at(-1));
  let messages = module.default || module;
  if (typeof messages === "function") messages = messages();
  messages = await messages;

  process.stdout.write = write;
  console.log(JSON.stringify(messages));
})();
