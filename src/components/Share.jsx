import { Mail, MessageCircle, Share2 } from 'lucide-react'

export default function Share({ text }) {
  const q = encodeURIComponent(text)
  const links = [
    ['WhatsApp', `https://wa.me/?text=${q}`, MessageCircle],
    ['Email', `mailto:?subject=${encodeURIComponent('Message via SignBridge')}&body=${q}`, Mail],
    ['Post on X', `https://x.com/intent/post?text=${q}`],
  ]

  return (
    <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
      <p className="mb-2 text-sm font-semibold">Send it</p>
      <div className="flex flex-wrap gap-2">
        {links.map(([label, href, Icon]) => (
          <a key={label} className="btn-secondary" href={href} target="_blank" rel="noopener noreferrer">
            {Icon && <Icon aria-hidden className="size-4" />}{label}
          </a>
        ))}
        {navigator.share && (
          <button className="btn-secondary" onClick={() => navigator.share({ text }).catch(() => {})}>
            <Share2 aria-hidden className="size-4" />More
          </button>
        )}
      </div>
      <p className="muted mt-2">Nothing is sent until you press send in that app. Posts on X are public.</p>
      {text.length > 280 && <p className="muted mt-1">This is longer than a standard X post, so you may need to shorten it there.</p>}
    </div>
  )
}
