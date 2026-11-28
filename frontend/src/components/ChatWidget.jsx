import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import { Icon } from './ui'

const STORAGE_KEY = 'shoestore_chat'
const GREETING = {
  role: 'assistant',
  content: 'Xin chào! Mình là trợ lý ảo của ShoeStore 👟\nBạn đang tìm giày cho dịp nào, hay cần tư vấn size, đơn hàng? Cứ hỏi mình nhé!',
}
const SUGGESTIONS = ['Gợi ý giày chạy bộ', 'Cách chọn size giày', 'Phí vận chuyển bao nhiêu?']

const loadHistory = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) && saved.length ? saved : [GREETING]
  } catch {
    return [GREETING]
  }
}

/** Nút nổi "Chat với trợ lý ảo AI" + hộp thoại chat. */
export default function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(loadHistory)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
  }, [messages])

  useEffect(() => {
    if (open) {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
      inputRef.current?.focus()
    }
  }, [open, messages, loading])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const send = async (text) => {
    const content = (text ?? input).trim()
    if (!content || loading) return
    const next = [...messages, { role: 'user', content }]
    setMessages(next)
    setInput('')
    setError('')
    setLoading(true)
    try {
      // Lời chào mở đầu (assistant) sẽ được backend bỏ qua
      const res = await api.post('/chat', { messages: next }, { timeout: 60000 })
      setMessages((m) => [...m, { role: 'assistant', content: res.data.reply }])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setMessages([GREETING])
    setError('')
  }

  return (
    <>
      {/* Hộp thoại chat */}
      {open && (
        <div
          role="dialog"
          aria-label="Chat với trợ lý ảo AI"
          className="fixed inset-x-3 bottom-24 z-50 flex h-[min(560px,calc(100vh-8rem))] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)] sm:inset-x-auto sm:right-6 sm:w-[380px]"
        >
          <div className="flex items-center justify-between bg-gray-900 px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600">
                <Icon name="smart_toy" className="text-xl" />
              </span>
              <div>
                <p className="font-display text-sm font-bold uppercase tracking-[0.08em]">Trợ lý ảo AI</p>
                <p className="flex items-center gap-1 text-[11px] text-gray-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-400" /> Luôn sẵn sàng hỗ trợ
                </p>
              </div>
            </div>
            <div className="flex items-center">
              <button onClick={reset} className="rounded-lg p-1.5 text-gray-300 hover:bg-white/10 hover:text-white" title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới">
                <Icon name="refresh" className="text-xl" />
              </button>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-gray-300 hover:bg-white/10 hover:text-white" aria-label="Đóng">
                <Icon name="close" className="text-xl" />
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-gray-50 px-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    m.role === 'user' ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm bg-white text-gray-800 shadow-sm'
                  }`}
                >
                  {m.role === 'user' ? m.content : <RichText text={m.content} onNavigate={() => setOpen(false)} />}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-700 hover:border-brand-600 hover:text-brand-700">
                    {s}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="flex gap-1 rounded-2xl rounded-bl-sm bg-white px-4 py-3 shadow-sm">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); send() }}
            className="flex items-end gap-2 border-t border-gray-200 bg-white p-3"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
              }}
              placeholder="Nhập câu hỏi của bạn..."
              className="max-h-28 flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-900 text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Gửi"
            >
              <Icon name="send" className="text-lg" />
            </button>
          </form>
        </div>
      )}

      {/* Nút nổi */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-4 z-50 flex items-center rounded-full bg-gray-900 p-3 text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] transition-all hover:bg-brand-600 sm:right-6"
        aria-label={open ? 'Đóng chat' : 'Chat với trợ lý ảo AI'}
        title={open ? 'Đóng chat' : 'Chat với trợ lý ảo AI'}
        aria-expanded={open}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600">
          <Icon name={open ? 'close' : 'smart_toy'} className="text-xl" />
        </span>
      </button>
    </>
  )
}

/** Hiển thị **đậm** và [link](/duong-dan) trong câu trả lời của AI. */
function RichText({ text, onNavigate }) {
  const parts = text.split(/(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)
    if (link) {
      const [, label, href] = link
      if (href.startsWith('/') && !href.startsWith('//')) {
        return <Link key={i} to={href} onClick={onNavigate} className="font-semibold text-brand-700 underline underline-offset-2">{label}</Link>
      }
      if (!/^https?:\/\//.test(href)) return <Fragment key={i}>{label}</Fragment>
      return <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline underline-offset-2">{label}</a>
    }
    const bold = part.match(/^\*\*([^*]+)\*\*$/)
    if (bold) return <strong key={i}>{bold[1]}</strong>
    return <Fragment key={i}>{part}</Fragment>
  })
}
