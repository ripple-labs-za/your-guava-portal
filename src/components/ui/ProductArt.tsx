import { menuProduct } from '@/lib/menuProduct'

/** Always decorative. Keep the POS name visible to identify the actual product. */
export function ProductArt({ name, category, size = 40 }: { name: string; category?: string; size?: number }) {
  const { art } = menuProduct(name, category)
  return (
    <img className="shrink-0 object-contain" alt="" width={size} height={size}
      decoding="async" loading="lazy" src={'/art/' + art + '.webp'}
      onError={event => {
        const image = event.currentTarget
        if (!image.src.endsWith('/art/house.webp')) image.src = '/art/house.webp'
      }} />
  )
}
