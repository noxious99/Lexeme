import type * as React from 'react'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { Dialog } from 'radix-ui'

import { useWide } from '@/lib/use-wide'

/* A panel that comes up from under the thumb on a phone and in from the
   side on a wide screen. On a phone it is dragged away by its handle.

   With `modal` off, whatever is behind stays live: on the sky you can go
   from star to star with the entry open. */
export function Drawer({
  open,
  onClose,
  title,
  modal = true,
  children,
}: {
  open: boolean
  onClose: () => void
  /** read out when it opens; the visible heading is up to the content */
  title: string
  modal?: boolean
  children: React.ReactNode
}) {
  const wide = useWide()
  const handle = useDragControls()
  const away = wide ? { x: '100%', y: 0 } : { y: '100%', x: 0 }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()} modal={modal}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            {modal && (
              <Dialog.Overlay forceMount asChild>
                <motion.div
                  className="fixed inset-0 z-40 bg-[#050b20]/60"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
              </Dialog.Overlay>
            )}
            <Dialog.Content
              forceMount
              asChild
              aria-describedby={undefined}
              onOpenAutoFocus={(e) => e.preventDefault()}
              onInteractOutside={(e) => !modal && e.preventDefault()}
            >
              <motion.div
                className={
                  wide
                    ? 'bg-surface fixed inset-y-3 right-3 z-50 flex w-[420px] flex-col overflow-hidden rounded-[28px] outline-none'
                    : 'bg-surface fixed inset-x-0 bottom-0 z-50 flex max-h-[82dvh] flex-col overflow-hidden rounded-t-[28px] outline-none'
                }
                initial={away}
                animate={{ x: 0, y: 0 }}
                exit={away}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                drag={wide ? false : 'y'}
                dragListener={false}
                dragControls={handle}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.9 }}
                onDragEnd={(_, i) => (i.offset.y > 110 || i.velocity.y > 600) && onClose()}
              >
                <Dialog.Title className="sr-only">{title}</Dialog.Title>
                {!wide && (
                  <div
                    onPointerDown={(e) => handle.start(e)}
                    className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center"
                  >
                    <span className="bg-control h-1 w-10 rounded-full" />
                  </div>
                )}
                <Dialog.Close
                  aria-label="Close"
                  className="btn btn-icon bg-surface absolute top-3 right-3 z-10"
                >
                  <X className="size-5" />
                </Dialog.Close>
                <div className="scroll min-h-0 flex-1 overflow-y-auto px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] wide:pt-7">
                  {children}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
