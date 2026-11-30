// Builds the window poster (poster.svg + poster.html) for print.
// Lives outside public/ and src/ so it never ships with the site.
// Run: npm run poster
import { readFileSync, writeFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'
import * as fontkit from 'fontkit'

const here = (p) => new URL(p, import.meta.url)
const config = readFileSync(here('../src/config.ts'), 'utf8')
const configValue = (name) => config.match(new RegExp(`${name} = '([^']+)'`))[1]

// 36in x 48in portrait; 1 unit = 1/100 inch. Vector, so it scales to any 3:4 window.
const W = 3600
const H = 4800

const C = {
  bg: '#1b1f27',
  gold: '#f9dd9c',
  text: '#f1eee6',
  textDim: '#c4c2bb',
  line: '#3a4150',
}

// Text is converted to outlines so the printer doesn't need Helvetica Neue installed.
const FONT_FILE = '/System/Library/Fonts/HelveticaNeue.ttc'
const fonts = {
  regular: fontkit.openSync(FONT_FILE, 'HelveticaNeue'),
  bold: fontkit.openSync(FONT_FILE, 'HelveticaNeue-Bold'),
}

function textWidth(str, { size, weight = 'regular', tracking = 0 }) {
  const font = fonts[weight]
  const run = font.layout(str)
  const advance = run.positions.reduce((sum, p) => sum + p.xAdvance, 0)
  return (advance / font.unitsPerEm) * size + tracking * size * (run.glyphs.length - 1)
}

// Centered text at baseline y, as a single filled path.
function text(str, { y, size, fill, weight = 'regular', tracking = 0, cx = W / 2 }) {
  const font = fonts[weight]
  const scale = size / font.unitsPerEm
  const run = font.layout(str)
  let x = cx - textWidth(str, { size, weight, tracking }) / 2
  const parts = run.glyphs.map((glyph, i) => {
    const d = glyph.path.toSVG()
    const g = d
      ? `<path transform="translate(${x.toFixed(2)} ${y}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})" d="${d}"/>`
      : ''
    x += run.positions[i].xAdvance * scale + tracking * size
    return g
  })
  return `<g fill="${fill}" aria-label="${str}">${parts.join('')}</g>`
}

function inlineSvg(file, { x, y, size, idPrefix }) {
  const src = readFileSync(here(file), 'utf8')
  const viewBox = src.match(/viewBox="([^"]+)"/)[1]
  const inner = src
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/id="(\w+)"/g, `id="${idPrefix}-$1"`)
    .replace(/url\(#(\w+)\)/g, `url(#${idPrefix}-$1)`)
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}">${inner}</svg>`
}

// Same QR settings as the site's Socials section: level H with the brand logo in the middle.
function qr(url, logoFile, { x, y, size, idPrefix, badgeBg }) {
  // Same logo-to-code ratio as the site (40px logo on a 176px code).
  const logoRatio = 40 / 176
  const markup = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: url,
      size: 512,
      level: 'H',
      marginSize: 0,
      fgColor: '#000000',
      bgColor: '#ffffff',
      // Placeholder image just to excavate the center modules; swapped for vector below.
      imageSettings: { src: 'x', height: 512 * logoRatio, width: 512 * logoRatio, excavate: true },
    }),
  )
  const modules = Number(markup.match(/viewBox="0 0 (\d+)/)[1])
  const scale = size / modules
  const paths = markup.match(/<path[^>]*>(<\/path>)?/g).join('')
  const logoSize = size * logoRatio
  const logoX = x + (size - logoSize) / 2
  const logoY = y + (size - logoSize) / 2
  // A bare logo (no tile of its own) gets a rounded tile like the social badges.
  const tile = badgeBg
    ? `<rect x="${logoX}" y="${logoY}" width="${logoSize}" height="${logoSize}" rx="${logoSize * 0.22}" fill="${badgeBg}"/>`
    : ''
  const inset = badgeBg ? logoSize * 0.08 : 0
  const logo = inlineSvg(logoFile, {
    x: logoX + inset,
    y: logoY + inset,
    size: logoSize - inset * 2,
    idPrefix,
  })
  return `<g transform="translate(${x} ${y}) scale(${scale.toFixed(5)})" shape-rendering="crispEdges">${paths}</g>${tile}${logo}`
}

function pill(label, { cx, y, h, size, fill, stroke, textFill, padX, minW = 0, tracking = 0, weight = 'bold' }) {
  const w = Math.max(minW, textWidth(label, { size, weight, tracking }) + padX * 2)
  const rect = `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${h * 0.07}"` : ''}/>`
  // Cap height of Helvetica Neue is ~0.714em; center it vertically in the pill.
  const baseline = y + h / 2 + size * 0.357
  return rect + text(label, { y: baseline, size, fill: textFill, weight, tracking, cx })
}

const siteDomain = readFileSync(here('../public/CNAME'), 'utf8').trim()

// Short labels so four codes fit across the window.
const socials = [
  { url: `https://${siteDomain}`, logo: './logo.svg', badgeBg: C.bg, cta: 'Website', handle: siteDomain },
  { url: configValue('DISCORD_INVITE_URL'), logo: '../public/social/discord.svg', cta: 'Discord', handle: 'discord.gg/' + configValue('DISCORD_INVITE_URL').split('/').pop() },
  { url: configValue('INSTAGRAM_URL'), logo: '../public/social/instagram.svg', cta: 'Instagram', handle: '@thesubwaytoken' },
  { url: configValue('X_URL'), logo: '../public/social/x.svg', cta: 'X', handle: '@thesubwaytoken' },
]

const parts = []
parts.push(`<rect width="${W}" height="${H}" fill="${C.bg}"/>`)

// Hero: logo, wordmark, tagline, coming soon badge.
const logoSize = 1450
parts.push(inlineSvg('./logo.svg', { x: (W - logoSize) / 2, y: 300, size: logoSize, idPrefix: 'logo' }))
parts.push(text('THE SUBWAY TOKEN', { y: 1990, size: 200, weight: 'bold', tracking: 0.12, fill: C.textDim }))
parts.push(text('A NYC subway-themed board game cafe', { y: 2170, size: 120, fill: C.text }))
parts.push(pill('COMING SOON', { cx: W / 2, y: 2270, h: 250, size: 110, stroke: C.gold, textFill: C.gold, padX: 150, tracking: 0.1 }))

// Socials section, separated by a rule like the site's sections.
parts.push(`<rect x="300" y="2720" width="${W - 600}" height="6" fill="${C.line}"/>`)
parts.push(text('JOIN THE COMMUNITY', { y: 2950, size: 150, weight: 'bold', tracking: 0.04, fill: C.gold }))
parts.push(text("Don't miss your stop. Scan to follow along.", { y: 3090, size: 90, fill: C.text }))

const card = 720
const gap = 140
const cardsLeft = (W - (card * socials.length + gap * (socials.length - 1))) / 2
const cardTop = 3260
const qrPad = 45
socials.forEach((s, i) => {
  const x = cardsLeft + i * (card + gap)
  const cx = x + card / 2
  parts.push(`<rect x="${x}" y="${cardTop}" width="${card}" height="${card}" rx="40" fill="#ffffff"/>`)
  parts.push(qr(s.url, s.logo, { x: x + qrPad, y: cardTop + qrPad, size: card - qrPad * 2, idPrefix: `social${i}`, badgeBg: s.badgeBg }))
  parts.push(pill(s.cta, { cx, y: cardTop + card + 90, h: 170, size: 80, fill: C.gold, textFill: C.bg, padX: 80, minW: 580, tracking: 0.02 }))
  parts.push(text(s.handle, { y: cardTop + card + 370, size: 62, fill: C.textDim, cx }))
})

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36in" height="48in" viewBox="0 0 ${W} ${H}">
<title>The Subway Token: Coming Soon window poster</title>
${parts.join('\n')}
</svg>
`
writeFileSync(here('./poster.svg'), svg)

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Window Poster</title>
<style>
  @page { size: 36in 48in; margin: 0; }
  html, body { margin: 0; background: ${C.bg}; }
  svg { display: block; width: 100%; height: auto; max-width: calc(100vh * 3 / 4); margin: 0 auto; }
  @media print {
    html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    svg { width: 36in; height: 48in; max-width: none; }
  }
</style>
</head>
<body>
${svg.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="The Subway Token, coming soon. Scan to visit our website, join our Discord, or follow us on Instagram and X.">`)}</body>
</html>
`
writeFileSync(here('./poster.html'), html)
console.log('Wrote poster/poster.svg and poster/poster.html')
