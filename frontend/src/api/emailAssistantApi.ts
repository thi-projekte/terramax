import { terramaxFetch } from './terramaxApi'

export type EmailContact = {
  id: number
  name: string
  email: string | null
}

export type EmailDraft = {
  customerId: number
  customerName: string
  contactId: number | null
  contactName: string | null
  recipient: string | null
  subject: string
  body: string
  protocolUsed: boolean
}

export const getEmailContacts = (customerId: number) =>
  terramaxFetch<EmailContact[]>(
    `/email-assistant/contacts/${customerId}`,
  )

export const createEmailDraft = (
  customerId: number,
  contactId: number | null,
  instructions: string,
  useProtocol: boolean,
) => terramaxFetch<EmailDraft>(
  '/email-assistant/draft',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      customerId,
      contactId,
      instructions,
      useProtocol,
    }),
  },
)
