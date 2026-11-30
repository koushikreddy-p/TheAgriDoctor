'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Send, Plus, Loader2, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { modelName } from '@/lib/ai-models'
import { AiNotice } from '@/components/ai-notice'
import { Markdown } from '@/components/ui/markdown'
import { VoiceInput } from '@/components/advisor/voice-input'
import type { ChatSession, ChatMessage } from '@/types/chat'
import { useChatStore } from '@/lib/store'
import { formatDate } from '@/lib/format'

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === 'user'
  if (isUser) {
    return (
      <div className="flex justify-end mb-5">
        <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-md bg-emerald-800 text-white text-[15px] leading-relaxed whitespace-pre-wrap">
          {msg.content}
        </div>
      </div>
    )
  }
  // Assistant replies read like a note, not a chat bubble: full width, left rule.
  return (
    <div className="mb-6 pl-4 border-l-2 border-emerald-700/70">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-emerald-800 mb-1.5">Advisor</p>
      <div className="text-[15px] leading-relaxed text-slate-800">
        <Markdown content={msg.content} compact />
      </div>
      {msg.model && <p className="mt-2 text-xs text-slate-500">Answered by {modelName(msg.model)}</p>}
    </div>
  )
}

function StreamingBubble({ content }: { content: string }) {
  return (
    <div className="mb-6 pl-4 border-l-2 border-emerald-700/70">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-emerald-800 mb-1.5">Advisor</p>
      {content ? (
        <div className="text-[15px] leading-relaxed text-slate-800">
          <Markdown content={content} compact />
          <span className="inline-block w-1.5 h-4 bg-emerald-700 ml-0.5 animate-pulse rounded-sm align-middle" />
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Thinking…</p>
      )}
    </div>
  )
}

export default function AdvisorPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [streamingContent, setStreamingContent] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [voiceLang, setVoiceLang] = useState<'English' | 'Hindi' | 'Telugu'>(() => {
    if (typeof window === 'undefined') return 'English'
    const saved = window.localStorage.getItem('advisorVoiceLang')
    return saved === 'Hindi' || saved === 'Telugu' ? saved : 'English'
  })

  const { activeSessionId, setActiveSessionId, setIsStreaming } = useChatStore()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // Preserves typed text when mic starts so interim results append instead of overwriting
  const voiceBaseRef = useRef<string>('')

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Load sessions on mount
  useEffect(() => {
    fetch('/api/chat/sessions')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setSessions(data)
      })
  }, [])

  // Load messages when session changes
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([])
      return
    }
    fetch(`/api/chat/sessions/${activeSessionId}/messages`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setMessages(data)
      })
  }, [activeSessionId])

  useEffect(scrollToBottom, [messages, streamingContent])

  const creatingSessionRef = useRef(false)
  const createNewSession = useCallback(async (): Promise<ChatSession | null> => {
    if (creatingSessionRef.current) return null
    creatingSessionRef.current = true
    try {
      const res = await fetch('/api/chat/sessions', { method: 'POST' })
      if (!res.ok) return null
      const session: ChatSession = await res.json()
      setSessions(prev => [session, ...prev])
      setActiveSessionId(session.id)
      setMessages([])
      setSidebarOpen(false)
      return session
    } finally {
      creatingSessionRef.current = false
    }
  }, [])

  const sendMessage = useCallback(async () => {
    if (!input.trim() || isLoading) return
    
    // Ensure we have an active session
    let sessionId = activeSessionId
    if (!sessionId) {
      const newSession = await createNewSession()
      if (!newSession) return
      sessionId = newSession.id
    }

    const userMsg = input.trim()
    setInput('')
    setIsLoading(true)
    setIsStreaming(true)
    setStreamingContent('')

    // Optimistic UI
    const optimisticMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      session_id: sessionId,
      role: 'user',
      content: userMsg,
      created_at: new Date().toISOString(),
    }
    setMessages(prev => [...prev, optimisticMsg])

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, sessionId }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to send')
      }

      const answeredBy = res.headers.get('X-AI-Model')
      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      // Read the entire stream
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        // stream: true keeps multi-byte characters (Hindi / Telugu) intact across chunk boundaries
        accumulated += decoder.decode(value, { stream: true })
        setStreamingContent(accumulated)
      }
      accumulated += decoder.decode()

      // Ensure we got the complete response
      if (accumulated.trim()) {
        // Commit streamed message with full content
        const aiMsg: ChatMessage = {
          id: `ai-${Date.now()}`,
          session_id: sessionId,
          role: 'assistant',
          content: accumulated,
          model: answeredBy,
          created_at: new Date().toISOString(),
        }
        setMessages(prev => [...prev, aiMsg])
      }
      setStreamingContent('')

      // Update session title in sidebar if it was "New Conversation"
      setSessions(prev =>
        prev.map(s =>
          s.id === sessionId && s.title === 'New Conversation'
            ? { ...s, title: userMsg.length > 50 ? userMsg.slice(0, 50) + '…' : userMsg }
            : s
        )
      )
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        session_id: sessionId,
        role: 'assistant',
        // Server messages are already user-friendly (rate limit, all models busy, …)
        content: `⚠️ ${err instanceof Error && err.message !== 'Failed to fetch' ? err.message : 'Sorry, I encountered an error. Please try again.'}`,
        created_at: new Date().toISOString(),
      }
      setMessages(prev => [...prev, errMsg])
      setStreamingContent('')
    } finally {
      setIsLoading(false)
      setIsStreaming(false)
      textareaRef.current?.focus()
    }
  }, [input, isLoading, activeSessionId, setIsStreaming, createNewSession])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  // Send button handler - just calls sendMessage which handles session creation
  const handleSend = async () => {
    sendMessage()
  }

  const activeTitle = sessions.find((s) => s.id === activeSessionId)?.title

  return (
    // Fills the space between the top bar and the phone tab bar (or the window bottom on desktop).
    <div className="relative flex -mx-4 -mt-4 -mb-28 sm:-mx-6 sm:-mt-6 md:-mb-10 lg:-mx-10 lg:-mt-8 h-[calc(100dvh-3.5rem-4.2rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-4rem)] overflow-hidden bg-slate-50">
      {sidebarOpen && (
        <button type="button" aria-label="Close conversations" className="absolute inset-0 bg-slate-950/30 z-20 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Conversations */}
      <aside
        className={`absolute md:relative inset-y-0 left-0 z-30 w-[85%] max-w-xs md:w-72 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="px-4 h-14 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Conversations</h2>
          <Button size="sm" variant="outline" onClick={() => { createNewSession(); setSidebarOpen(false) }} className="h-9">
            <Plus className="w-4 h-4" /> New
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {sessions.length === 0 ? (
            <p className="px-4 py-6 text-sm text-slate-500">No conversations yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sessions.map((session) => {
                const on = activeSessionId === session.id
                return (
                  <li key={session.id}>
                    <button
                      onClick={() => { setActiveSessionId(session.id); setSidebarOpen(false) }}
                      className={`w-full text-left px-4 py-3 ${on ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
                    >
                      <p className={`text-sm truncate ${on ? 'font-semibold text-emerald-900' : 'font-medium text-slate-800'}`}>{session.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{formatDate(session.created_at)}</p>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-12 md:h-14 px-3 md:px-5 border-b border-slate-200 bg-white flex items-center gap-2 flex-shrink-0">
          <Button variant="ghost" size="sm" className="md:hidden h-9 px-2 -ml-1 text-slate-700" onClick={() => setSidebarOpen(true)}>
            <History className="w-4 h-4" /> Chats
          </Button>
          <p className="flex-1 min-w-0 truncate text-sm font-semibold text-slate-800 md:text-base">
            {activeTitle && activeTitle !== 'New Conversation' ? activeTitle : 'AI advisor'}
          </p>
          <Button variant="ghost" size="sm" className="h-9 px-2 text-emerald-800" onClick={createNewSession} aria-label="New conversation">
            <Plus className="w-4 h-4" /> <span className="hidden sm:inline">New</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-4 md:px-6 py-5">
            {!activeSessionId && messages.length === 0 ? (
              <div className="pt-4 md:pt-10">
                <h1 className="text-[1.75rem] md:text-3xl font-semibold text-slate-900 leading-tight">What would you like to ask?</h1>
                <p className="mt-2 text-slate-600">The advisor knows your farms, crops and latest diagnosis, and answers in your language.</p>
                <p className="mt-6 mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Try asking</p>
                <ul className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
                  {[
                    'How do I treat early blight on my tomatoes?',
                    'Best fertilizer schedule for wheat in November?',
                    'Is it time to harvest my cotton crop?',
                    'How much water does rice need at flowering stage?',
                  ].map((prompt) => (
                    <li key={prompt}>
                      <button onClick={() => { setInput(prompt); textareaRef.current?.focus() }} className="w-full text-left px-4 py-3 text-[15px] text-slate-800 hover:bg-slate-50">
                        {prompt}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                {messages.map((msg) => <MessageBubble key={msg.id} msg={msg} />)}
                {(streamingContent || isLoading) && <StreamingBubble content={streamingContent} />}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white flex-shrink-0">
          <div className="max-w-3xl mx-auto px-3 md:px-6 pt-3 pb-2">
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your question…"
                rows={1}
                className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40 focus:border-emerald-700 max-h-32"
                style={{ minHeight: '48px' }}
                onInput={e => {
                  const el = e.target as HTMLTextAreaElement
                  el.style.height = 'auto'
                  el.style.height = Math.min(el.scrollHeight, 128) + 'px'
                }}
              />
              <VoiceInput
                disabled={isLoading}
                language={voiceLang}
                onStart={() => {
                  voiceBaseRef.current = input
                  textareaRef.current?.focus()
                }}
                onInterim={(text) => {
                  const base = voiceBaseRef.current
                  setInput(base + (base && text ? ' ' : '') + text)
                }}
                onTranscript={() => { /* interim already mirrors the full transcript */ }}
              />
              <Button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="h-12 w-12 flex-shrink-0"
                size="icon"
                aria-label="Send"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <div className="flex items-center gap-1" role="group" aria-label="Voice language">
                <span className="text-xs text-slate-500 mr-1">Voice</span>
                {(['English', 'Hindi', 'Telugu'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={voiceLang === lang}
                    onClick={() => {
                      setVoiceLang(lang)
                      if (typeof window !== 'undefined') window.localStorage.setItem('advisorVoiceLang', lang)
                    }}
                    className={`text-xs px-2 py-1 rounded-md border ${
                      voiceLang === lang ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {lang === 'English' ? 'EN' : lang === 'Hindi' ? 'हिंदी' : 'తెలుగు'}
                  </button>
                ))}
              </div>
              <p className="hidden md:block text-xs text-slate-500">Enter to send · Shift+Enter for a new line</p>
            </div>
            <AiNotice compact className="mt-1.5 text-left" />
          </div>
        </div>
      </div>
    </div>
  )
}
