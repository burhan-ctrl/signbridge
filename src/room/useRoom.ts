import type { RealtimeChannel } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { PlanToken } from '../sign/types'

export type RoomRole = 'speak' | 'sign'
export type Peer = { id: string; name: string; role: RoomRole }
export type RoomStatus = 'connecting' | 'connected' | 'error'

/** Everything sent over the room channel. */
export type RoomEvents = {
  caption: { id: string; text: string; final: boolean }
  sign_plan: { id: string; caption: string; tokens: PlanToken[]; fallback: boolean; failed?: boolean }
  signed_text: { text: string; alternatives: string[]; fallback: boolean }
}
type Handlers = { [K in keyof RoomEvents]: (payload: RoomEvents[K]) => void }

/**
 * Joins the Realtime channel `room:CODE`: presence shows who's here and what
 * they're doing; broadcast carries captions, sign plans and signed text.
 */
export function useRoom(code: string | null, me: { id: string; name: string; role: RoomRole } | null, handlers: Handlers) {
  const [status, setStatus] = useState<RoomStatus>('connecting')
  const [peers, setPeers] = useState<Peer[]>([])
  const channelRef = useRef<RealtimeChannel | null>(null)
  const handlersRef = useRef(handlers)
  useEffect(() => {
    handlersRef.current = handlers
  })
  const meRef = useRef(me)
  useEffect(() => {
    meRef.current = me
  })

  const userId = me?.id
  useEffect(() => {
    if (!code || !userId) return
    const channel = supabase.channel(`room:${code}`, {
      config: { presence: { key: userId }, broadcast: { self: false } },
    })
    channelRef.current = channel
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<{ name: string; role: RoomRole }>()
      setPeers(Object.entries(state).map(([id, metas]) => ({ id, name: metas[0]?.name ?? 'Guest', role: metas[0]?.role ?? 'speak' })))
    })
    for (const event of ['caption', 'sign_plan', 'signed_text'] as const) {
      channel.on('broadcast', { event }, ({ payload }) => {
        const handler = handlersRef.current[event] as (p: unknown) => void
        handler(payload)
      })
    }
    channel.subscribe((s) => {
      if (s === 'SUBSCRIBED') {
        setStatus('connected')
        const current = meRef.current
        if (current) void channel.track({ name: current.name, role: current.role })
      } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
        setStatus('error')
      }
    })
    return () => {
      channelRef.current = null
      void supabase.removeChannel(channel)
      setStatus('connecting')
      setPeers([])
    }
  }, [code, userId])

  // Re-announce when my name or role changes.
  const name = me?.name
  const role = me?.role
  useEffect(() => {
    const channel = channelRef.current
    if (channel && status === 'connected' && name && role) void channel.track({ name, role })
  }, [name, role, status])

  const send = useCallback(<K extends keyof RoomEvents>(event: K, payload: RoomEvents[K]) => {
    void channelRef.current?.send({ type: 'broadcast', event, payload })
  }, [])

  return { status, peers, send }
}
