export type Illustration = 'apron' | 'calendar' | 'chat' | 'payment' | 'receipt' | 'remove' | 'shop'

const studio: Partial<Record<Illustration, string>> = {
  shop: 'store', chat: 'conversation', payment: 'payment', receipt: 'sales',
}

/** Decoration only. The visible heading always names the action. */
export function DialogArt({ name }: { name: Illustration }) {
  const prop = studio[name]
  const source = prop ? `/art/studio/${prop}.webp` : `/art/guide/${name}.svg`
  return <img className="dialog-art" src={source} width="46" height="46" alt="" aria-hidden="true" />
}
