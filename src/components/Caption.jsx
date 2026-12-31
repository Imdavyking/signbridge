/** Words appear one at a time; those already spoken are underlined. */
export default function Caption({ text, spokenUpTo = 0 }) {
  let end = 0
  return (
    <p className="font-serif text-2xl leading-snug">
      {text.split(/\s+/).filter(Boolean).map((word, i) => {
        const start = text.indexOf(word, end)
        end = start + word.length
        return (
          <span key={`${i}-${word}`} style={{ animationDelay: `${Math.min(i, 30) * 60}ms` }}
            className={`word-in ${start < spokenUpTo ? 'underline decoration-lime-300 decoration-2 underline-offset-4' : ''}`}>
            {word}{' '}
          </span>
        )
      })}
    </p>
  )
}
