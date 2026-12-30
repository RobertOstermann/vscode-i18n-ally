/** Runs a script, printing only the message of any error it throws */
export function run(main: () => Promise<void>) {
  main()
    .then(() => process.exit(0))
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
