import type { JSX } from 'react'
import tailwindConfig from '../../tailwind.config'

export type CoverTone = 'indigo' | 'teal' | 'amber' | 'coral' | 'ink'

export interface CoverArtProps {
  seed: string
  tone?: CoverTone
  label?: string
  className?: string
}

const TONES: readonly CoverTone[] = ['indigo', 'teal', 'amber', 'coral', 'ink']

const { brand, ink } = tailwindConfig.theme.extend.colors

const PALETTE: Record<CoverTone, readonly [string, string, string]> = {
  indigo: [brand.inkDeep, brand.indigo, ink.inverse],
  teal: [brand.inkDeep, brand.teal, ink.inverse],
  amber: [brand.inkDeep, brand.amber, ink.inverse],
  coral: [brand.inkDeep, brand.coral, ink.inverse],
  ink: [brand.inkDeep, brand.ink, ink.inverse],
}

/** 确定性 FNV-1a 哈希：同一 seed 始终得到相同几何构图与渐变色。 */
function hashSeed(seed: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash
}

export function coverToneForIndex(index: number): CoverTone {
  return TONES[((index % TONES.length) + TONES.length) % TONES.length]
}

export function CoverArt({ seed, tone, label, className = '' }: CoverArtProps): JSX.Element {
  const hash = hashSeed(seed)
  const resolvedTone = tone ?? coverToneForIndex(hash % TONES.length)
  const [dark, mid, light] = PALETTE[resolvedTone]
  const variant = hash % 4
  const gradientId = `cover-${hash.toString(36)}-${resolvedTone}`
  const shift = hash % 60
  const accessibleLabel = label ?? `图文封面：${seed}`

  return (
    <svg
      role="img"
      aria-label={accessibleLabel}
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      className={`block h-full w-full rounded-card ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={dark} />
          <stop offset="60%" stopColor={mid} />
          <stop offset="100%" stopColor={light} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={`url(#${gradientId})`} />
      <g fill="none" stroke={light} strokeOpacity="0.35" strokeWidth="1.5">
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`v-${i}`} x1={i * 80 + shift} y1="0" x2={i * 80 + shift} y2="360" />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <line key={`h-${i}`} x1="0" y1={i * 80} x2="640" y2={i * 80} />
        ))}
      </g>
      {variant === 0 ? (
        <g fill="none" stroke={light} strokeOpacity="0.85" strokeWidth="3">
          <circle cx={420 + shift / 2} cy="180" r="110" />
          <circle cx={420 + shift / 2} cy="180" r="72" />
          <circle cx={420 + shift / 2} cy="180" r="34" />
          <path d={`M 60 280 L ${420 + shift / 2} 180`} stroke={light} strokeWidth="2" />
        </g>
      ) : null}
      {variant === 1 ? (
        <g fill={light} fillOpacity="0.75">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={64 + i * 88}
              y={250 - ((hash >> (i * 3)) % 11) * 16}
              width="52"
              height={((hash >> (i * 3)) % 11) * 16 + 24}
              rx="6"
            />
          ))}
        </g>
      ) : null}
      {variant === 2 ? (
        <g fill="none" stroke={light} strokeOpacity="0.8" strokeWidth="2.5">
          <polygon points={`${100 + shift},260 ${320},60 ${560},260`} />
          <polygon points={`${180 + shift},260 ${320},120 ${480},260`} />
          <line x1="320" y1="60" x2="320" y2="300" />
        </g>
      ) : null}
      {variant === 3 ? (
        <g fill={light} fillOpacity="0.7">
          <circle cx={130 + shift} cy="110" r="48" />
          <circle cx={330 + shift / 2} cy="240" r="72" fillOpacity="0.45" />
          <rect x="470" y="80" width="110" height="110" rx="16" fillOpacity="0.55" />
          <path d="M 40 320 L 220 200 L 400 320 Z" fillOpacity="0.25" />
        </g>
      ) : null}
    </svg>
  )
}
