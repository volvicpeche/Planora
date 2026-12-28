import { Copy, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Project } from '../../domain/schema'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { toast } from '../../ui/toastStore'
import { QrCode, QR_MAX_LENGTH } from './QrCode'
import { shareUrl } from './shareLink'

/** Link and QR code that open a copy of the plan on any device. */
export function ShareDialog({
  project,
  title,
  intro,
  qr = true,
  onClose,
}: {
  project: Project
  title?: string
  intro?: string
  /** Off when the link is for this same device. */
  qr?: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    shareUrl(project)
      .then((link) => !cancelled && setUrl(link))
      .catch((err: unknown) => {
        console.error(err)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [project])

  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      toast(t('share.copied'), 'success')
      onClose()
    } catch (err) {
      console.error(err)
      toast(t('share.copyError'), 'error')
    }
  }
  const send = async () => {
    if (!url) return
    try {
      await navigator.share({ title: project.name, url })
    } catch (err) {
      // Closing the phone's share sheet is not a failure.
      if ((err as Error).name !== 'AbortError') toast(t('share.copyError'), 'error')
    }
  }

  return (
    <Dialog
      open
      title={title ?? t('share.title')}
      onClose={onClose}
      footer={
        <>
          {typeof navigator.share === 'function' && (
            <Button icon={<Share2 size={16} />} disabled={!url} onClick={() => void send()}>
              {t('share.send')}
            </Button>
          )}
          <Button
            variant="primary"
            icon={<Copy size={16} />}
            disabled={!url}
            onClick={() => void copy()}
          >
            {t('share.copy')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-slate-700">
        <p>{intro ?? t('share.intro')}</p>
        {failed && <p className="text-rose-700">{t('share.error')}</p>}
        {url && (
          <>
            <input
              readOnly
              aria-label={t('share.link')}
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              className="block w-full truncate rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs text-slate-700"
            />
            {!qr ? null : url.length <= QR_MAX_LENGTH ? (
              <div className="flex flex-col items-center gap-1">
                <QrCode text={url} label={t('share.qr')} />
                <p className="text-xs text-slate-500">{t('share.qrHint')}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">{t('share.qrTooLong')}</p>
            )}
          </>
        )}
        <p className="text-xs text-slate-500">{t('share.privacy')}</p>
      </div>
    </Dialog>
  )
}
