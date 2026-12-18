export type Illustration = 'apron' | 'calendar' | 'chat' | 'payment' | 'receipt' | 'remove' | 'shop'

/** Decoration only. The visible heading always names the action. */
export function DialogArt({ name }: { name: Illustration }) {
  return <img className="dialog-art" src={`/art/guide/${name}.svg`} width="46" height="46" alt="" aria-hidden="true" />
}
