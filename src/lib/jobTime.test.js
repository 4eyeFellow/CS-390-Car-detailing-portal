// Tests for US 3 (#5): job time estimate
import { describe, expect, it } from 'vitest'
import { getJobMinutes, formatDuration } from './jobTime'

const fullDetail = { name: 'Full Detail', duration_minutes: 180 }
const petHair = { name: 'Pet Hair Removal', duration_minutes: 30 }
const headlights = { name: 'Headlight Restoration', duration_minutes: 45 }

describe('getJobMinutes', () => {
  it('is the package time when there are no add-ons', () => {
    expect(getJobMinutes(fullDetail, [])).toBe(180)
  })

  it('adds the time of every chosen add-on', () => {
    expect(getJobMinutes(fullDetail, [petHair])).toBe(210)
    expect(getJobMinutes(fullDetail, [petHair, headlights])).toBe(255)
  })

  it('is 0 when no package is chosen yet', () => {
    expect(getJobMinutes(undefined, [petHair])).toBe(0)
  })
})

describe('formatDuration', () => {
  it('shows only minutes under an hour', () => {
    expect(formatDuration(45)).toBe('45 min')
  })

  it('shows only hours on a whole hour', () => {
    expect(formatDuration(120)).toBe('2 hr')
  })

  it('shows hours and minutes', () => {
    expect(formatDuration(210)).toBe('3 hr 30 min')
  })
})
