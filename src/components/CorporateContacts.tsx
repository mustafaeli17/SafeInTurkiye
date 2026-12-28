import { ArrowUpRight, Handshake, Headset, Mail, Megaphone, MessagesSquare } from 'lucide-react'
import { corporateContactCopy, type ContactRole } from '../lib/corporateContactCopy'
import { informationUi } from '../lib/informationUi'
import type { SearchLanguage } from '../lib/searchLocales'
import { corporateMailboxes } from '../lib/siteOperator'
import './CorporateContacts.css'

const icons = { info: Mail, support: Headset, partnerships: Handshake, marketing: Megaphone, social: MessagesSquare }

export default function CorporateContacts({ lang }: { lang: string }) {
  const mailboxes = corporateMailboxes
  if (!mailboxes) return null
  const labels = corporateContactCopy[lang as SearchLanguage] ?? corporateContactCopy.en
  const ui = informationUi[lang] ?? informationUi.en
  return <section className="information-panel corporate-contacts" dir={lang === 'ar' ? 'rtl' : 'ltr'}
    aria-labelledby="information-email">
    <h2 id="information-email">{ui[6]}</h2>
    <ul>
      {(Object.keys(mailboxes) as ContactRole[]).map(role => {
        const Icon = icons[role]
        const [label, purpose] = labels[role]
        const address = mailboxes[role]
        return <li key={role}>
          <a href={'mailto:' + address}>
            <span className="corporate-contact-icon"><Icon size={20} aria-hidden="true"/></span>
            <span className="corporate-contact-role"><strong>{label}</strong>{purpose}</span>
            <span className="corporate-contact-address">
              <bdi dir="ltr">{address}</bdi><ArrowUpRight size={16} aria-hidden="true"/>
            </span>
          </a>
        </li>
      })}
    </ul>
  </section>
}
