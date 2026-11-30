
// @vitest-environment jsdom

/*
Uses Vitest — the JavaScript testing framework
Run tests with:   npx vitest run
*/

import React from 'react';
import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import GetClientDetails from '../src/pages/form/GetClientDetails'

// Who is signed in during the current test. null = signed out (the default).
// vi.hoisted lets the mock below use this variable.
const mockAuth = vi.hoisted(() => ({ user: null }))
// Controls the fake email change. Succeeds by default; a test can make it fail.
const mockUpdateUser = vi.hoisted(() =>
    vi.fn(() => Promise.resolve({ data: {}, error: null }))
)

// Fake sign-in: every page that calls useAuth() gets mockAuth.user
vi.mock('../src/lib/useAuth', () => ({
    useAuth: () => ({
        user: mockAuth.user,
        refreshProfile: vi.fn(),
        signOut: vi.fn(),
    }),
}))

// Fake database: covers the profile load, the profile save, and the email change
vi.mock('../src/lib/supabaseClient', () => ({
    supabase: {
        from: () => ({
            // Profile load: .select(...).eq(...).single()
            select: () => ({
                eq: () => ({
                    single: () => Promise.resolve({
                        data: { full_name: 'Test User', phone: '908-555-1234', email: 'test@example.com' },
                        error: null,
                    }),
                }),
            }),
            // Profile save: .update(...).eq(...).select()
            update: (changes) => ({
                eq: () => ({
                    select: () => Promise.resolve({
                        data: [{ id: 'test-user-id', ...changes }],  // one updated row = save worked
                        error: null,
                    }),
                }),
            }),
        }),
        // Email change: supabase.auth.updateUser(...)
        auth: {
            updateUser: (...args) => mockUpdateUser(...args),
        },
    },
}))

// Call this at the start of any test for a page that needs a signed-in user
function signInTestUser() {
    mockAuth.user = { id: 'test-user-id', email: 'test@example.com' }
}

// After each test: clear the page and sign the fake user back out
afterEach(() => {
    cleanup()
    mockAuth.user = null
})

// Tests by Finch:

//Empty email, phone, or name
test('Empty email box displays an error', async () => {
    signInTestUser()                                   // Fake a signed-in user
    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Clear the email box, then click Save
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    screen.debug()
    expect(screen.getByRole('status')).toHaveTextContent('Please enter your email address.')
})

test('Empty phone box displays an error', async () => {
    signInTestUser()                                   // Fake a signed-in user
    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Clear the phone box, then click Save
    fireEvent.change(screen.getByLabelText('Phone (xxx-xxx-xxxx)'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    screen.debug()
    expect(screen.getByRole('status')).toHaveTextContent('Please enter your phone number.')
})

test('Empty name box displays an error', async () => {
    signInTestUser()                                   // Fake a signed-in user
    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Clear the name box, then click Save
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    screen.debug()
    expect(screen.getByRole('status')).toHaveTextContent('Please enter your name.')
})

//Invalid phone or email
test('Invalid phone number displays an error', async () => {
    signInTestUser()                                   // Fake a signed-in user
    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Set an invalid phone number then hit save
    fireEvent.change(screen.getByLabelText('Phone (xxx-xxx-xxxx)'), { target: { value: '555-9090' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByLabelText('Phone (xxx-xxx-xxxx)')).toBeInvalid()
})

test('Invalid email displays an error', async () => {
    signInTestUser()                                   // Fake a signed-in user
    // Make the next email change fail, the way Supabase does
    mockUpdateUser.mockResolvedValueOnce({
        data: null,
        error: { message: 'Email address not authorized' },
    })

    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Clear the email box, then click Save
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'demo2@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    screen.debug()
    expect(await screen.findByRole('status')).toHaveTextContent('Could not change email:')
})

//Contact information valid
test('User correctly updates information excluding email', async () => {
    signInTestUser()                                   // Fake a signed-in user
    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Update the contact information, then click Save
    fireEvent.change(screen.getByLabelText('Phone (xxx-xxx-xxxx)'), { target: { value: '908-555-9090' } })
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Todd Packer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Saved!')
})

//User gets correct message when they update their email
test('User correctly updates email', async () => {
    signInTestUser()                                   // Fake a signed-in user
    render(<GetClientDetails navigate={vi.fn()} />)

    // Wait for the fake profile to fill in the form
    await screen.findByDisplayValue('Test User')

    // Clear the email box, then click Save
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'demo2@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Saved! Check your email to confirm the new address.')
})