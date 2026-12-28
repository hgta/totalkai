'use client'

import { useState } from 'react'

export function CopyLinkButton({ url }: { url: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function handleCopy() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard) {
        throw new Error('clipboard unavailable')
      }
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      // 浏览器不支持或拒绝剪贴板权限时，保留可见 URL 供读者手动复制。
      setStatus('failed')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-11 items-center rounded-card bg-brand-ink px-4 text-body-sm font-medium text-ink-inverse hover:bg-brand-indigo focus-ring"
      >
        复制链接
      </button>
      {status === 'copied' ? <span role="status" className="text-body-sm font-medium text-brand-teal">已复制</span> : null}
      {status === 'failed' ? <span role="alert" className="text-body-sm text-brand-coral">复制失败，请手动复制链接</span> : null}
    </div>
  )
}
