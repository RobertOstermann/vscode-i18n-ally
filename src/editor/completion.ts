import { CompletionItemProvider, TextDocument, Position, CompletionItem, CompletionItemKind, languages } from 'vscode'
import { ExtensionModule } from '~/modules'
import { Global, KeyDetector, Loader, CurrentFile, LocaleTree, LocaleNode } from '~/core'

// the translation shown as `detail` is resolved lazily in `resolveCompletionItem`,
// so large key lists don't look up every translation up front
class KeyCompletionItem extends CompletionItem {
  keypath?: string
  node?: LocaleNode
}

class CompletionProvider implements CompletionItemProvider<KeyCompletionItem> {
  public resolveCompletionItem(item: KeyCompletionItem) {
    if (item.keypath)
      item.detail = CurrentFile.loader.getValueByKey(item.keypath)
    else if (item.node)
      item.detail = item.node.getValue()
    return item
  }

  public provideCompletionItems(
    document: TextDocument,
    position: Position,
  ) {
    if (!Global.enabled)
      return

    const loader: Loader = CurrentFile.loader
    const key = KeyDetector.getKey(document, position, true)

    if (key === undefined)
      return

    const scopedKey = KeyDetector.getScopedKey(document, position)

    if (!key) {
      return Object
        .values(CurrentFile.loader.keys)
        .map((key) => {
          let resolvedKey = key
          if (scopedKey)
          {
            resolvedKey = key.replace(`${scopedKey}.`, "")
          }
          const item = new KeyCompletionItem(resolvedKey, CompletionItemKind.Text)
          item.keypath = key
          return item
        })
    }

    let parent = ''

    const parts = key.split(/[.:]/g)

    if (parts.length > 1)
      parent = parts.slice(0, -1).join('.')

    let node: LocaleTree | LocaleNode | undefined

    if (scopedKey && key)
      node = loader.getTreeNodeByKey([scopedKey, key].join('.'))

    if (!key)
      node = loader.root

    if (!node)
      node = loader.getTreeNodeByKey(key)

    if (!node && parent)
      node = loader.getTreeNodeByKey(parent)

    if (!node || node.type !== 'tree')
      return

    return Object
      .values(node.children)
      .map((child) => {
        const item = new KeyCompletionItem(
          child.keyname,
          child.type === 'tree'
            ? CompletionItemKind.Field
            : CompletionItemKind.Text,
        )
        item.commitCharacters = ['.', ':']
        if (child.type === 'node')
          item.node = child
        return item
      })
  }
}

const m: ExtensionModule = () => {
  return languages.registerCompletionItemProvider(
    Global.getDocumentSelectors(),
    new CompletionProvider(),
    '.', '\'', '"', '`', ':',
  )
}

export default m
