
// @vitest-environment jsdom

/*
Uses Vitest — the JavaScript testing framework
Run tests with:   npx vitest run tests/packages.test.jsx
*/

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

import SelectPackage from '../src/pages/form/SelectPackage'
import ManageServices from '../src/pages/admin/ManageServices'
import AdminDashboard from '../src/pages/AdminDashboard'

// Mock database and booking draft
const { mockFrom, mockSaveDraft, mockAuth } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockSaveDraft: vi.fn(),
  mockAuth: vi.fn()
}))

vi.mock('../src/lib/supabaseClient', () => ({
  supabase: {
    from: mockFrom
  }
}))

vi.mock('../src/lib/bookingDraft', () => ({
  getBookingDraft: () => ({
    packageId: null,
    addOnIds: []
  }),
  saveBookingDraft: mockSaveDraft
}))

vi.mock('../src/lib/useAuth', () => ({
  useAuth: mockAuth
}))

// Mock layout and unrelated dashboard components
vi.mock('../src/components/SiteLayout', () => ({
  default: ({ children }) => <div>{children}</div>
}))

vi.mock('../src/pages/admin/UpcomingJobs', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/LoyalClients', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/WorkHours', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/BusinessSettings', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/ManageEmployees', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/CalendarConnection', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/NotificationLog', () => ({
  default: () => null
}))

vi.mock('../src/pages/admin/BackupStatus', () => ({
  default: () => null
}))

// Example database records
const testPackages = [
  {
    id: 'p1',
    name: 'Basic Detail',
    description: 'Basic cleaning',
    price_cents: 8000,
    duration_minutes: 60,
    is_active: true,
    image_url: null
  },
  {
    id: 'p2',
    name: 'Full Detail',
    description: 'Complete cleaning',
    price_cents: 16000,
    duration_minutes: 120,
    is_active: true,
    image_url: null
  }
]

const testAddOns = [
  {
    id: 'a1',
    name: 'Pet Hair Removal',
    description: 'Remove pet hair',
    price_cents: 2500,
    duration_minutes: 30,
    is_active: true,
    image_url: null
  },
  {
    id: 'a2',
    name: 'Wax Treatment',
    description: 'Apply wax',
    price_cents: 4000,
    duration_minutes: 30,
    is_active: true,
    image_url: null
  }
]

const mockInsert = vi.fn()
const mockUpdate = vi.fn()
const mockNavigate = vi.fn()

let packages
let addOns

beforeEach(() => {
  cleanup()
  vi.clearAllMocks()

  packages = testPackages.map(item => ({ ...item }))
  addOns = testAddOns.map(item => ({ ...item }))

  mockAuth.mockReturnValue({
    profile: {
      full_name: 'Test Owner',
      role: 'owner'
    },
    isOwner: true,
    signOut: vi.fn()
  })

  // Simulate reading, adding and updating database records
  mockFrom.mockImplementation(table => {
    const records = table === 'packages' ? packages : addOns

    return {
      select: () => ({
        eq: () => ({
          order: async () => ({
            data: records.filter(item => item.is_active),
            error: null
          })
        })
      }),

      insert: async values => {
        mockInsert(table, values)

        records.push({
          id: 'new-service',
          ...values
        })

        return { error: null }
      },

      update: values => ({
        eq: async (column, id) => {
          mockUpdate(table, values, id)

          const item = records.find(item => item.id === id)

          if (item) {
            Object.assign(item, values)
          }

          return { error: null }
        }
      })
    }
  })
})


// Client package and add-on selection

describe('Client Package Selection', () => {

  // Test 1: Only one package can be selected at a time
  test('Selecting a second package deselects the first', async () => {
    render(<SelectPackage navigate={mockNavigate} />)

    await screen.findByText('Basic Detail')

    const buttons = screen.getAllByRole('button', {
      name: 'Select',
      exact: true
    })

    fireEvent.click(buttons[0])
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(buttons[1])

    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true')
  })


  // Test 2: Multiple add-ons can be selected and deselected
  test('Client can select and deselect multiple add-ons', async () => {
    render(<SelectPackage navigate={mockNavigate} />)

    await screen.findByText('Pet Hair Removal')

    const buttons = screen.getAllByRole('button', {
      name: '+ Add',
      exact: true
    })

    fireEvent.click(buttons[0])
    fireEvent.click(buttons[1])

    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(buttons[0])
    fireEvent.click(buttons[1])

    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
  })


  // Test 3: A package is required before continuing
  test('Client cannot continue without selecting a package', async () => {
    render(<SelectPackage navigate={mockNavigate} />)

    await screen.findByText('Basic Detail')

    fireEvent.click(screen.getByRole('button', {
      name: 'Continue'
    }))

    expect(screen.getByText(
      'Please select a package before continuing.'
    )).toBeInTheDocument()

    expect(mockNavigate).not.toHaveBeenCalled()
    expect(mockSaveDraft).not.toHaveBeenCalled()
  })


  // Test 4: Selected services are saved to the booking draft
  test('Selected package and add-ons are saved before continuing', async () => {
    render(<SelectPackage navigate={mockNavigate} />)

    await screen.findByText('Basic Detail')

    fireEvent.click(screen.getAllByRole('button', {
      name: 'Select',
      exact: true
    })[0])

    fireEvent.click(screen.getAllByRole('button', {
      name: '+ Add',
      exact: true
    })[0])

    fireEvent.click(screen.getByRole('button', {
      name: 'Continue'
    }))

    expect(mockSaveDraft).toHaveBeenCalledWith({
      packageId: 'p1',
      addOnIds: ['a1']
    })

    expect(mockNavigate).toHaveBeenCalledWith('form_selectdate')
  })

})


// Owner package and add-on management

describe('Owner Service Management', () => {

  // Test 1: Owner can add a new package
  test('Owner can add a package with valid information', async () => {
    render(<ManageServices />)

    await screen.findByText('Basic Detail')

    fireEvent.click(screen.getByRole('button', {
      name: '+ Add Package',
      exact: true
    }))

    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Premium Detail' }
    })

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Premium interior and exterior cleaning' }
    })

    fireEvent.change(screen.getByLabelText('Price ($)'), {
      target: { value: '200' }
    })

    fireEvent.change(screen.getByLabelText('Duration (minutes)'), {
      target: { value: '150' }
    })

    fireEvent.click(screen.getByRole('button', {
      name: 'Add Service'
    }))

    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        'packages',
        expect.objectContaining({
          name: 'Premium Detail',
          price_cents: 20000,
          duration_minutes: 150,
          is_active: true
        })
      )
    })

    expect(await screen.findByText('Premium Detail'))
      .toBeInTheDocument()
  })


  // Test 2: Owner can edit an existing add-on
  test('Owner can update the price of an existing add-on', async () => {
    render(<ManageServices />)

    await screen.findByText('Pet Hair Removal')

    // First add-on follows the two packages
    fireEvent.click(screen.getAllByRole('button', {
      name: 'Edit',
      exact: true
    })[2])

    fireEvent.change(screen.getByLabelText('Price ($)'), {
      target: { value: '35' }
    })

    fireEvent.click(screen.getByRole('button', {
      name: 'Save Changes'
    }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith(
        'add_ons',
        expect.objectContaining({
          price_cents: 3500
        }),
        'a1'
      )
    })

    expect(await screen.findByText('$35.00'))
      .toBeInTheDocument()
  })


  // Test 3: Removed packages become inactive
  test('Removing a package hides it from available services', async () => {
    render(<ManageServices />)

    await screen.findByText('Basic Detail')

    const confirmMock = vi.spyOn(window, 'confirm')
      .mockReturnValue(true)

    try {
      fireEvent.click(screen.getAllByRole('button', {
        name: 'Remove',
        exact: true
      })[0])

      await waitFor(() => {
        expect(mockUpdate).toHaveBeenCalledWith(
          'packages',
          { is_active: false },
          'p1'
        )

        expect(screen.queryByText('Basic Detail'))
          .not.toBeInTheDocument()
      })
    } finally {
      confirmMock.mockRestore()
    }
  })


  // Test 4: Service management is only displayed to the owner
  test('Employee cannot access service management section', () => {
    mockAuth.mockReturnValue({
      profile: {
        full_name: 'Test Employee',
        role: 'employee'
      },
      isOwner: false,
      signOut: vi.fn()
    })

    render(<AdminDashboard navigate={mockNavigate} />)

    expect(screen.getByText('Admin Dashboard'))
      .toBeInTheDocument()

    expect(screen.queryByText('Manage Services'))
      .not.toBeInTheDocument()

    expect(screen.queryByText('+ Add Package'))
      .not.toBeInTheDocument()
  })

})