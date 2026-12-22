import { terramaxFetch } from './terramaxApi'

export type OutlookStatus = {
  configured: boolean
  connected: boolean
  mailbox: string | null
}

export const getOutlookStatus = () =>
  terramaxFetch<OutlookStatus>('/outlook/status')

export const connectOutlook = () =>
  terramaxFetch<{ authorizationUrl: string }>(
    '/outlook/connect',
    {
      method: 'POST',
      credentials: 'include',
    },
  )

export const disconnectOutlook = () =>
  terramaxFetch<OutlookStatus>(
    '/outlook/disconnect',
    { method: 'POST' },
  )

export const sendOutlookTestEmail = (
  subject: string,
  body: string,
) =>
  terramaxFetch<{
    accepted: boolean
    recipient: string
  }>('/outlook/send-test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ subject, body }),
  })


export type OutlookPdfAttachment = {
  name: string
  contentBytes: string
}

export const sendOutlookEmail = (
  customerId: number,
  recipient: string,
  subject: string,
  body: string,
  attachment: OutlookPdfAttachment | null = null,
) =>
  terramaxFetch<{
    accepted: boolean
    recipient: string
    historySaved: boolean
  }>('/outlook/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      recipient,
      subject,
      body,
      customerId,
      confirmed: true,
      attachment,
    }),
  }).then(result => {
  if (result.accepted && !result.historySaved) {
    window.alert(
      'E-Mail angenommen, aber Historie nicht aktualisiert. Nicht erneut versenden.'
    )
  }
  return result
})
