import type { View } from '../types/navigation'

export const pageDetails: Record<View, { title: string; description: string }> = {
  Overview: {
    title: 'A little clarity. A lot less surprise.',
    description: 'All your recurring payments, comfortably in one place.',
  },
  Subscriptions: {
    title: 'Your subscriptions, in one place.',
    description: 'A clear view of what you pay for. And what you actually use.',
  },
  Calendar: {
    title: 'Know what’s coming.',
    description: 'Your recurring payments, one month at a time.',
  },
  'Shared subscriptions': {
    title: 'Good things are better shared.',
    description: 'Keep track of shared plans and everyone’s equal share.',
  },
}
