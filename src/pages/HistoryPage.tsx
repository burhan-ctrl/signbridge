import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { secondaryButton } from '../components/ui/styles'
import { glossLine, speakerLabel, transcriptText, utteranceText, type Utterance } from '../history/transcript'
import type { Tables } from '../lib/database.types'
import { supabase } from '../lib/supabase'

type Conversation = Tables<'conversations'> & { utterances: { count: number }[] }

const lineCount = (n: number) => `${n} line${n === 1 ? '' : 's'}`

const MODE_LABEL: Record<string, string> = { live: 'Live', room: 'Room', watch: 'Watch', ar: 'AR' }

export function HistoryPage() {
  const [conversations, setConversations] = useState<Conversation[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    supabase
      .from('conversations')
      .select('*, utterances(count)')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        // Conversations are created on first use, but hide any that never got a line.
        const withLines = (data ?? []).filter((c) => (c.utterances[0]?.count ?? 0) > 0)
        setConversations(withLines)
        setSelected((s) => s ?? withLines[0]?.id ?? null)
      })
    return () => {
      active = false
    }
  }, [])

  async function remove(id: string) {
    if (!window.confirm('Delete this conversation and its transcript? This cannot be undone.')) return
    const { error: err } = await supabase.from('conversations').delete().eq('id', id)
    if (err) return setError(err.message)
    setConversations((all) => (all ?? []).filter((c) => c.id !== id))
    setSelected(null)
  }

  const current = conversations?.find((c) => c.id === selected) ?? null

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">History</h1>
        <p className="text-lg text-slate-200">Your saved transcripts. Only you can see them.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">{error}</p>}

      {conversations === null ? (
        <p role="status" className="text-slate-300">Loading…</p>
      ) : conversations.length === 0 ? (
        <p className="text-lg text-slate-300">
          No conversations yet. Start one in <Link to="/live" className="font-semibold text-accent underline">Live</Link>.
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(14rem,1fr)_2fr]">
          <nav aria-label="Conversations">
            <ul className="space-y-2">
              {conversations.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(c.id)}
                    aria-current={c.id === selected ? 'true' : undefined}
                    className={`w-full rounded-xl border px-4 py-3 text-left ${c.id === selected ? 'border-accent bg-slate-800' : 'border-slate-700 hover:bg-slate-900'}`}
                  >
                    <span className="block font-semibold">
                      {MODE_LABEL[c.mode] ?? c.mode}
                      {c.room_code ? ` · ${c.room_code}` : ''}
                    </span>
                    <span className="block text-sm text-slate-300">
                      {new Date(c.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {lineCount(c.utterances[0]?.count ?? 0)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {current && <Transcript key={current.id} conversation={current} onDelete={() => void remove(current.id)} />}
        </div>
      )}
    </div>
  )
}

function Transcript({ conversation, onDelete }: { conversation: Conversation; onDelete: () => void }) {
  const [lines, setLines] = useState<Utterance[] | null>(null)
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)

  useEffect(() => {
    let active = true
    supabase
      .from('utterances')
      .select('*')
      .eq('conversation_id', conversation.id)
      .order('created_at')
      .then(({ data }) => {
        if (active) setLines(data ?? [])
      })
    return () => {
      active = false
    }
  }, [conversation.id])

  const title = `SignBridge ${MODE_LABEL[conversation.mode] ?? conversation.mode} conversation, ${new Date(conversation.created_at).toLocaleString()}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(transcriptText(title, lines ?? []))
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
    window.setTimeout(() => setCopied(null), 2500)
  }

  return (
    <section aria-label="Transcript" className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondaryButton} onClick={() => void copy()} disabled={!lines?.length}>
          {copied === 'yes' ? 'Copied ✓' : copied === 'failed' ? 'Copy blocked by the browser' : 'Copy transcript'}
        </button>
        <button type="button" className={`${secondaryButton} border-red-700 text-red-200 hover:bg-red-950`} onClick={onDelete}>
          Delete
        </button>
      </div>
      {lines === null ? (
        <p role="status" className="text-slate-300">Loading transcript…</p>
      ) : (
        <ol className="space-y-3">
          {lines.map((u) => {
            const glosses = glossLine(u)
            const theirs = u.direction === 'speech_to_sign'
            return (
              <li key={u.id} className={`rounded-xl border-l-4 bg-slate-900 px-4 py-3 ${theirs ? 'border-accent-2' : 'border-accent'}`}>
                <p className="text-sm font-semibold text-slate-300">
                  {speakerLabel(u)} · {new Date(u.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="text-xl text-white">{utteranceText(u)}</p>
                {glosses && (
                  <p className="mt-1 font-mono text-sm tracking-wide text-slate-400">
                    {theirs ? 'Signed: ' : 'From signs: '}
                    {glosses}
                  </p>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
