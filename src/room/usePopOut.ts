import { useCallback, useEffect, useState } from 'react'

type DocumentPictureInPicture = { requestWindow: (options: { width: number; height: number }) => Promise<Window> }

/**
 * Opens a small always-on-top window (Document Picture-in-Picture, or a popup where
 * that's unavailable) to render into with a React portal. Interactive controls don't
 * work inside it (React events stay in the main window), so it shows content only.
 */
export function usePopOut(title: string) {
  const [target, setTarget] = useState<{ win: Window; container: HTMLElement } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const open = useCallback(async () => {
    setError(null)
    const pip = (window as Window & { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture
    let win: Window | null = null
    try {
      win = pip ? await pip.requestWindow({ width: 380, height: 620 }) : window.open('', 'signbridge-avatar', 'popup,width=380,height=620')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      return
    }
    if (!win) {
      setError('The browser blocked the pop-out window. Allow pop-ups for this site and try again.')
      return
    }
    const doc = win.document
    doc.title = title
    doc.head.replaceChildren()
    doc.body.replaceChildren()
    // Copy the app's styles (with absolute URLs) and display settings.
    for (const node of document.head.querySelectorAll('style, link[rel="stylesheet"]')) {
      const copy = node.cloneNode(true) as HTMLElement
      if (copy instanceof HTMLLinkElement) copy.href = (node as HTMLLinkElement).href
      doc.head.appendChild(copy)
    }
    doc.documentElement.style.cssText = document.documentElement.style.cssText
    if (document.documentElement.dataset.contrast) doc.documentElement.dataset.contrast = document.documentElement.dataset.contrast
    const container = doc.createElement('div')
    container.className = 'p-3'
    doc.body.appendChild(container)
    win.addEventListener('pagehide', () => setTarget(null), { once: true })
    setTarget({ win, container })
  }, [title])

  const close = useCallback(() => target?.win.close(), [target])

  // Close the pop-out when leaving the page.
  useEffect(() => () => target?.win.close(), [target])

  return { container: target?.container ?? null, isOpen: target !== null, open, close, error }
}
