/** Builds the page of the editor webview. This does not import `vscode`. */

/** A random value for the Content Security Policy, so only our script runs. */
export const createNonce = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const escapeHtml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char] ?? char,
  );

export const buildEditorHtml = (options: {
  title: string;
  language: string;
  nonce: string;
  /** `webview.cspSource`: where the styles and script may come from. */
  cspSource: string;
  scriptUri: string;
  styleUri: string;
}): string => {
  const csp = [
    "default-src 'none'",
    `style-src ${options.cspSource}`,
    `script-src 'nonce-${options.nonce}'`,
    `font-src ${options.cspSource}`,
    // `https:` is for the avatars of Gravatar in the reviews
    `img-src ${options.cspSource} https: data:`,
  ].join("; ");
  return `<!DOCTYPE html>
<html lang="${escapeHtml(options.language)}">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="${escapeHtml(options.styleUri)}" />
    <title>${escapeHtml(options.title)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script nonce="${options.nonce}" src="${escapeHtml(options.scriptUri)}"></script>
  </body>
</html>
`;
};
