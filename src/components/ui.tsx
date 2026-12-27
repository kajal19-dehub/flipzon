import Link from 'next/link'

export function FlipzonLogo() {
  return (
    <Link href="/" className="logo" aria-label="Flipzon home">
      <svg className="wordmark" viewBox="0 0 192 34" fill="currentColor" aria-hidden="true">
        <path d="M5 2H30L26 9H3ZM2 14H23L19 21H10L7 32H0L5 14Z" />
        <text
          x="34"
          y="29"
          textLength="156"
          lengthAdjust="spacingAndGlyphs"
          fontFamily="DM Sans Variable,Arial,sans-serif"
          fontSize="34"
          fontWeight="850"
          letterSpacing="-1.3"
        >
          FLIPZON
        </text>
      </svg>
    </Link>
  )
}
export function CTA({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link className="btn" href={href}>
      {children}
    </Link>
  )
}
