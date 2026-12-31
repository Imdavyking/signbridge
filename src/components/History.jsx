import { Trash2 } from 'lucide-react'
import ReadAloud from './ReadAloud.jsx'
import Share from './Share.jsx'

export default function History({ entries, onClear }) {
  if (!entries.length) return null
  return (
    <section className="card mt-6" aria-labelledby="history">
      <div className="flex items-center justify-between gap-3">
        <h2 id="history" className="text-lg font-semibold">Conversation</h2>
        <button className="btn-secondary" onClick={onClear}><Trash2 aria-hidden className="size-4" />Clear</button>
      </div>
      <ol className="mt-4 grid gap-3" aria-live="polite">
        {entries.map((e, i) => (
          <li key={e.id} className={`drop-in max-w-[85%] rounded-2xl p-4 ${e.from === 'signer' ? 'justify-self-start bg-slate-100 dark:bg-slate-800' : 'justify-self-end bg-teal-50 dark:bg-teal-950'}`}>
            <p className="muted font-semibold">{e.from === 'signer' ? 'Signer' : 'Reply'}</p>
            <p className="mt-1 text-lg break-words">{e.text}</p>
            <ReadAloud text={e.text} className="btn-secondary mt-2" />
            {e.from === 'signer' && i === entries.length - 1 && <Share text={e.text} />}
          </li>
        ))}
      </ol>
      <p className="muted mt-4">Kept only on this screen. Closing or reloading the page erases it.</p>
    </section>
  )
}
