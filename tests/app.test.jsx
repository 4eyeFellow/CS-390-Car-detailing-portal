
// @vitest-environment jsdom

/*
Uses Vitest — the JavaScript testing framework
Run tests with:   npx vitest run
*/

import React from 'react';
import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

import SignIn from '../src/pages/SignIn'; // import page being tested!

// Mock Supabase so tests don't require a database connection
vi.mock('../src/lib/supabaseClient', () => ({
    supabase: {}
}));

// Simulate a user who is not signed in
vi.mock('../src/lib/useAuth', () => ({
    useAuth: () => ({ user: null })
}));

afterEach(cleanup);

// Example test: test signing in with empty fields
test('Empty sign-in form displays an error', () => {        // Define and name the test
    render(<SignIn navigate={vi.fn()} />);                  // Load the SignIn component with a fake navigation function
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));   // Find and click the Sign In button
    expect(screen.getByRole('alert')).toHaveTextContent(                // Find the error message and verify its text
        'Please enter your email and password.'   // Expected error message
    );
});



// Tests by Lily:

// Tests by Finch:
//Empty email, phone, or name
test('Empty email box displays an error', () => {        // Define and name the test
    render(<GetClientDetails navigate={vi.fn()} />);                  // Load the ClientDetails component with a fake navigation function

    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));   // Find and click the Sign In button
    expect(screen.getByRole('infoMessage')).toHaveTextContent(                // Find the info message and verify its text
        'Please enter your email address.'   // Expected error message
    );
});
//Invalid phone or email

//All information valid

// Tests by Jakub:

// Tests by Zeke:

