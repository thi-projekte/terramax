import { terramaxFetch } from './terramaxApi'

export type FollowUpTask = {
  id: number
  protocolId: number
  customerId: number
  customerName: string
  title: string
  dueOn: string | null
  status: 'OPEN' | 'COMPLETED'
  createdAt: string
  completedAt: string | null
}

export type FollowUpSelection = {
  title: string
  dueOn: string | null
}

export const getFollowUpTasks = () =>
  terramaxFetch<FollowUpTask[]>('/follow-up-tasks')

export const createFollowUpTasks = (
  protocolId: number,
  tasks: FollowUpSelection[],
) => terramaxFetch<FollowUpTask[]>(
  `/follow-up-tasks/from-protocol/${protocolId}`,
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tasks }),
  },
)

export const completeFollowUpTask = (id: number) =>
  terramaxFetch<FollowUpTask>(
    `/follow-up-tasks/${id}/complete`,
    { method: 'POST' },
  )
