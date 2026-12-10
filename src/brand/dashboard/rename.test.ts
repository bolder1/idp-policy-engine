import { describe, expect, it, vi } from 'vitest'

/* Renaming a dashboard on the Design line (rollout.ts dashboardRenameFix). The flag is read once at load, so it is
   mocked before the model is imported. */
vi.mock('../rollout', async (original) => ({ ...(await original<typeof import('../rollout')>()), shows: (change: string) => change === 'dashboardRenameFix' }))

const { addBoard, defaultPrefs, renameBoard } = await import('./model')
const { OVERVIEW } = await import('./templates')

const two = () => addBoard(addBoard({ ...defaultPrefs(), boards: [] }, 'Help desk', OVERVIEW), 'Security watch', OVERVIEW)

describe('renaming a dashboard', () => {
  it('numbers a name another dashboard has, as New and Duplicate do', () => {
    const p = two()
    expect(renameBoard(p, p.active, ' help desk ').boards.map((b) => b.name)).toEqual(['Help desk', 'help desk 2'])
  })

  it('lets a dashboard keep its own name, or change only its capitals', () => {
    const p = two()
    expect(renameBoard(p, p.active, 'Security watch').boards[1].name).toBe('Security watch')
    expect(renameBoard(p, p.active, 'Security Watch').boards[1].name).toBe('Security Watch')
  })
})
