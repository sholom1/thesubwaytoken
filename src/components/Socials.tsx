import { QRCodeSVG } from 'qrcode.react'
import { DISCORD_INVITE_URL, INSTAGRAM_URL, X_URL } from '../config'

const SOCIALS = [
  { name: 'Discord', url: DISCORD_INVITE_URL, logo: '/social/discord.svg', cta: 'Join our Discord' },
  { name: 'Instagram', url: INSTAGRAM_URL, logo: '/social/instagram.svg', cta: 'Follow on Instagram' },
  { name: 'X', url: X_URL, logo: '/social/x.svg', cta: 'Follow on X' },
]

export default function Socials() {
  return (
    <section className="section">
      <h2>Join the Community</h2>
      <p>Don't miss your stop. Scan to follow along.</p>
      <div className="socials">
        {SOCIALS.map(({ name, url, logo, cta }) => (
          <div className="social" key={name}>
            <div className="qr">
              {/* Level H tolerates the logo covering the center modules */}
              <QRCodeSVG
                value={url}
                size={176}
                level="H"
                marginSize={2}
                fgColor="#000000"
                bgColor="#ffffff"
                title={`QR code for our ${name}`}
                imageSettings={{ src: logo, height: 40, width: 40, excavate: true }}
              />
            </div>
            <a className="cta-button" href={url} target="_blank" rel="noopener noreferrer">
              {cta}
            </a>
          </div>
        ))}
      </div>
    </section>
  )
}
