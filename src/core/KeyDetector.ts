import { TextDocument, Position, Range, ExtensionContext, workspace } from 'vscode'
import { sortBy } from 'lodash'
import { Global } from './Global'
import { RewriteKeyContext } from './types'
import { Config } from './Config'
import { Loader } from './loaders/Loader'
import { ScopeRange } from '~/frameworks'
import { regexFindKeys } from '~/utils'
import { QUOTE_SYMBOLS } from '~/meta'
import { KeyInDocument, CurrentFile, Analyst } from '~/core'

// a quoted string that looks like a dotted keypath, e.g. "pages.wallet.title"
const KEY_LITERAL_REGEX = /(['"`])([\w\-/:[\]]+(?:\.[\w\-/:[\]]+)+)\1/

export interface KeyUsages {
  type: 'code'| 'locale'
  keys: KeyInDocument[]
  locale: string
  namespace?: string
}

export class KeyDetector {
  static getKeyByContent(text: string) {
    const keys = new Set<string>()
    const regs = Global.getUsageMatchRegex()

    for (const reg of regs) {
      (text.match(reg) || [])
        .forEach(key =>
          keys.add(key.replace(reg, '$1')),
        )
    }

    return Array.from(keys)
  }

  static getKeyRange(document: TextDocument, position: Position, dotEnding?: boolean) {
    if (Config.disablePathParsing)
      dotEnding = true

    const regs = Global.getUsageMatchRegex(document.languageId, document.uri.fsPath)
    for (const regex of regs) {
      const range = document.getWordRangeAtPosition(position, regex)
      if (range) {
        const key = document.getText(range).replace(regex, '$1')

        if (dotEnding) {
          if (!key || key.endsWith('.'))
            return { range, key }
        }
        else {
          return { range, key }
        }
      }
    }

    // fall back to a plain string literal that is an existing key,
    // e.g. `const text: TranslationKey = enabled ? "pages.a.on" : "pages.a.off"`
    // (not for completion, where `dotEnding` expects a partial key)
    if (!dotEnding && Config.usageDetectKeyLiterals) {
      const range = document.getWordRangeAtPosition(position, KEY_LITERAL_REGEX)
      if (range) {
        const literal = document.getText(range).slice(1, -1)
        const key = KeyDetector.resolveKeyLiteral(literal, document.uri.fsPath)
        if (key)
          return { range, key }
      }
    }
  }

  /**
   * Resolve the content of a string literal to an existing key, if it is one.
   */
  static resolveKeyLiteral(literal: string, filepath?: string): string | undefined {
    const keys = Analyst.getNormalizedKeySet()
    if (!keys.size)
      return

    const key = CurrentFile.loader.rewriteKeys(literal, 'reference', { targetFile: filepath })
    if (keys.has(Analyst.normalizeKey(key)))
      return key

    const defaultNamespace = Config.defaultNamespace
    if (defaultNamespace) {
      const namespaced = `${defaultNamespace}.${key}`
      if (keys.has(Analyst.normalizeKey(namespaced)))
        return namespaced
    }
  }

  /**
   * Find string literals that are existing keys but are not matched by the usage regexes,
   * e.g. keys assigned to variables, passed around as props or stored in maps.
   */
  static getKeyLiterals(text: string, found: KeyInDocument[], filepath?: string): KeyInDocument[] {
    const starts = new Set(found.map(k => k.start))
    const literals: KeyInDocument[] = []

    const reg = new RegExp(KEY_LITERAL_REGEX.source, 'g')
    let match: RegExpExecArray | null
    // eslint-disable-next-line no-cond-assign
    while (match = reg.exec(text)) {
      const start = match.index + 1
      if (starts.has(start))
        continue

      const key = KeyDetector.resolveKeyLiteral(match[2], filepath)
      if (!key)
        continue

      literals.push({
        key,
        start,
        end: start + match[2].length,
        quoted: true,
      })
    }

    return literals
  }

  /**
   * The detected key at a position, resolved the same way as for annotations and
   * usage scanning (namespaces, scopes, `withPrefix`, key literals, custom regexes).
   * Falls back to matching the usage regexes around the position.
   */
  static getKeyAt(document: TextDocument, position: Position): KeyInDocument | undefined {
    const offset = document.offsetAt(position)
    const found = KeyDetector.getKeys(document).find(k => k.start <= offset && offset <= k.end)
    if (found)
      return found

    const keyRange = KeyDetector.getKeyRange(document, position)
    if (!keyRange?.key)
      return

    // locate the key text inside the match, e.g. `pages.a` in `t("pages.a")`
    const key = keyRange.key
    const text = document.getText(keyRange.range)
    const matchStart = document.offsetAt(keyRange.range.start)
    const index = text.lastIndexOf(key)
    const start = index >= 0 ? matchStart + index : matchStart
    const end = index >= 0 ? start + key.length : document.offsetAt(keyRange.range.end)
    return {
      key,
      start,
      end,
      quoted: QUOTE_SYMBOLS.includes(document.getText().charAt(start - 1)),
    }
  }

  static isLocaleFile(document: TextDocument) {
    const filepath = document.uri.fsPath
    return CurrentFile.loader.files.some(f => f?.filepath === filepath)
  }

  /**
   * The key defined on the line of `position` in a locale file, including its namespace.
   * `start`/`end` cover the key name when it can be located, otherwise the value.
   */
  static getLocaleKeyAt(document: TextDocument, position: Position): KeyInDocument | undefined {
    const usages = KeyDetector.getUsages(document, CurrentFile.loader, true)
    if (usages?.type !== 'locale')
      return

    const line = position.line
    const match = usages.keys.find(k => (k.line ?? document.positionAt(k.start).line) === line)
    if (!match)
      return

    const key = usages.namespace ? `${usages.namespace}.${match.key}` : match.key

    // prefer the key name, e.g. `"title"` in `"title": "Hello"` or `title: Hello`
    const lineText = document.lineAt(line).text
    const keyName = /^(\s*)(['"]?)([^'":]+)\2\s*:/.exec(lineText)
    if (keyName) {
      const lineOffset = document.offsetAt(new Position(line, 0))
      const start = lineOffset + keyName[1].length + keyName[2].length
      return { ...match, key, start, end: start + keyName[3].length }
    }

    return { ...match, key }
  }

  static getKey(document: TextDocument, position: Position, dotEnding?: boolean) {
    const keyRange = KeyDetector.getKeyRange(document, position, dotEnding)
    return keyRange?.key
  }

  static getScopedKey(document: TextDocument, position: Position) {
    const scopes = Global.enabledFrameworks.flatMap(f => f.getScopeRange(document) || [])
    if (scopes.length > 0) {
      const offset = document.offsetAt(position)
      return scopes.filter(s => s.start < offset && offset < s.end).map(s => s.namespace).join('.')
    }
  }

  static getKeyAndRange(document: TextDocument, position: Position, dotEnding?: boolean) {
    const { range, key } = KeyDetector.getKeyRange(document, position, dotEnding) || {}
    if (!range || !key)
      return

    const end = range.end.character - 1
    const start = end - key.length
    const keyRange = new Range(
      new Position(range.end.line, start),
      new Position(range.end.line, end),
    )
    return {
      range: keyRange,
      key,
    }
  }

  static init(ctx: ExtensionContext) {
    workspace.onDidChangeTextDocument(
      (e) => {
        this.invalidateKeysCacheOf(e.document.uri.fsPath)
      },
      null,
      ctx.subscriptions,
    )
    // detected keys depend on the existing keys (key literals, `ignoreMissingKeys`)
    CurrentFile.loader.onDidChange(
      () => this.invalidateKeysCache(),
      null,
      ctx.subscriptions,
    )
    // only keep keys of open documents, so the cache does not grow unbounded
    workspace.onDidCloseTextDocument(
      (doc) => {
        this.invalidateKeysCacheOf(doc.uri.fsPath)
      },
      null,
      ctx.subscriptions,
    )
  }

  static invalidateKeysCacheOf(filepath: string) {
    delete this._get_keys_cache[filepath]
  }

  static invalidateKeysCache() {
    this._get_keys_cache = {}
  }

  private static _get_keys_cache: Record<string, KeyInDocument[]> = {}

  // HERE: getKeys
  static getKeys(document: TextDocument | string, regs?: RegExp[], dotEnding?: boolean, scopes?: ScopeRange[]): KeyInDocument[] {
    let text = ''
    let rewriteContext: RewriteKeyContext | undefined
    let filepath = ''
    if (typeof document !== 'string') {
      filepath = document.uri.fsPath
      if (this._get_keys_cache[filepath])
        return this._get_keys_cache[filepath]

      regs = regs ?? Global.getUsageMatchRegex(document.languageId, filepath)
      text = document.getText()
      rewriteContext = {
        targetFile: filepath,
      }
      scopes = scopes || Global.enabledFrameworks.flatMap(f => f.getScopeRange(document) || [])
    }
    else {
      regs = Global.getUsageMatchRegex()
      text = document
    }

    // Detect any withPrefix variable names and add them as additional regexes
    // so regexFindKeys can pick up calls like prefix("text")
    const withPrefixRegs = KeyDetector.getWithPrefixRegexes(text)
    const allRegs = withPrefixRegs.length ? [...regs, ...withPrefixRegs] : regs

    const keys = regexFindKeys(text, allRegs, dotEnding, rewriteContext, scopes)
    let resolvedKeys = KeyDetector.resolveWithPrefixKeys(text, keys)

    if (Config.usageDetectKeyLiterals && !dotEnding) {
      const literals = KeyDetector.getKeyLiterals(text, resolvedKeys, filepath || undefined)
      if (literals.length)
        resolvedKeys = sortBy([...resolvedKeys, ...literals], k => k.start)
    }

    if (!Config.ignoreMissingKeys) {
      if (filepath)
        this._get_keys_cache[filepath] = resolvedKeys
      return resolvedKeys
    }

    const allKeys = Analyst.getNormalizedKeySet()
    const filteredKeys = resolvedKeys.filter(({ key }) => allKeys.has(Analyst.normalizeKey(key)))

    if (filepath)
      this._get_keys_cache[filepath] = filteredKeys
    return filteredKeys
  }

  /**
   * Scans the text for `withPrefix(...)` declarations and returns a regex
   * for each variable name that can be used by regexFindKeys to detect calls.
   *
   * e.g. `const prefix = withPrefix("pages.home")`
   * returns: [ /\bprefix\s*\(\s*['"]({key})['"]\s*\)/gm ]
   */
  static getWithPrefixRegexes(text: string): RegExp[] {
    const declarationReg = /\b(const|let|var)\s+([\w$]+)\s*=\s*withPrefix\s*\(\s*['"]\s*([^'"]+?)\s*['"]\s*,?\s*\)/gms
    const regs: RegExp[] = []

    let match: RegExpExecArray | null
    declarationReg.lastIndex = 0
    // eslint-disable-next-line no-cond-assign
    while (match = declarationReg.exec(text)) {
      const varName = match[2]
      regs.push(new RegExp(`\\b${varName}\\s*\\(\\s*[\`'"]([^'\`"]+)[\`'"]\\s*,?\\s*\\)`, 'gms'))
    }

    return regs
  }

  static resolveWithPrefixKeys(text: string, keys: KeyInDocument[]): KeyInDocument[] {
    const declarationReg = /\b(const|let|var)\s+([\w$]+)\s*=\s*withPrefix\s*\(\s*['"]\s*([^'"]+?)\s*['"]\s*,?\s*\)/gms
    const prefixMap: Record<string, string> = {}

    let declMatch: RegExpExecArray | null
    declarationReg.lastIndex = 0
    // eslint-disable-next-line no-cond-assign
    while (declMatch = declarationReg.exec(text)) {
      const varName = declMatch[2]
      const prefixValue = declMatch[3].trim()
      prefixMap[varName] = prefixValue
    }

    if (Object.keys(prefixMap).length === 0)
      return keys

    const result = [...keys]

    for (const [varName, prefix] of Object.entries(prefixMap)) {
      const callReg = new RegExp(`\\b${varName}\\s*\\(\\s*(['\`"])([^'\`"]+)\\1\\s*,?\\s*\\)`, 'gms')
      callReg.lastIndex = 0

      let callMatch: RegExpExecArray | null
      // eslint-disable-next-line no-cond-assign
      while (callMatch = callReg.exec(text)) {
        const suffix = callMatch[2]

        const matchString = callMatch[0]
        const suffixStart = callMatch.index + matchString.lastIndexOf(suffix)
        const suffixEnd = suffixStart + suffix.length

        const existing = result.find(k => k.start === suffixStart && k.end === suffixEnd)
        if (!existing)
          continue

        const existingKey = existing.key
        let namespacePrefix: string | undefined

        if (existingKey !== suffix && existingKey.endsWith(`.${suffix}`))
          namespacePrefix = existingKey.slice(0, existingKey.length - suffix.length - 1)
        else
          namespacePrefix = Config.defaultNamespace

        existing.key = namespacePrefix
          ? `${namespacePrefix}.${prefix}.${suffix}`
          : `${prefix}.${suffix}`
      }
    }

    return result
  }

  static getUsages(document: TextDocument, loader?: Loader, localeFix?: boolean): KeyUsages | undefined {
    if (loader == null)
      loader = CurrentFile.loader

    let keys: KeyInDocument[] = []
    let locale = Config.displayLanguage
    let namespace: string | undefined
    let type: 'locale' | 'code' = 'code'
    const filepath = document.uri.fsPath

    // locale file
    const localeFile = loader.files.find(f => f?.filepath === filepath)
    if (localeFile) {
      type = 'locale'
      const parser = Global.enabledParsers.find(p => p.annotationLanguageIds.includes(document.languageId))
      if (!parser)
        return

      if (Global.namespaceEnabled)
        namespace = loader.getNamespaceFromFilepath(filepath)

      locale = localeFile.locale
      keys = parser.annotationGetKeys(document)
      keys = keys.filter(({ key }) => {
        if (!localeFix) return loader!.getTreeNodeByKey(key)?.type === 'node'

        const namespacedKey = namespace ? `${namespace}.${key}` : key
        const node = loader!.getTreeNodeByKey(namespacedKey)
        return node?.type !== 'tree'
      })
    }
    // code
    else if (Global.isLanguageIdSupported(document.languageId)) {
      keys = KeyDetector.getKeys(document)
    }
    else {
      return
    }

    return {
      type,
      keys,
      locale,
      namespace,
    }
  }
}
