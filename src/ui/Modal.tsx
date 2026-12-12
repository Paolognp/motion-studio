import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Modal({
  show = true,
  children,
  close,
  title,
  wide = false,
}: {
  show?: boolean
  children: ReactNode
  close: () => void
  title?: string
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (show) d.showModal()
    else d.close()
    return () => d.close()
  }, [show])
  return (
    <dialog
      ref={ref}
      className={'sheet ' + (wide ? 'wide' : '')}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      {title && (
        <div className="row sheetHead">
          <h2>{title}</h2>
          <i className="spacer" />
          <button className="icon" aria-label="Cerrar / Close" onClick={close}>
            <X />
          </button>
        </div>
      )}
      {children}
    </dialog>
  )
}
