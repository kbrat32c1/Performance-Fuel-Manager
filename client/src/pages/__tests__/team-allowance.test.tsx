import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { format, addDays } from 'date-fns';

const team = vi.hoisted(() => ({
  events: [] as Array<{ id: string; name: string; eventDate: string; days: 1 | 2; allowance: number }>,
  saveEvent: vi.fn(async () => null as string | null),
}));

vi.mock('@/hooks/use-team', () => ({
  useTeam: () => ({
    status: 'ready',
    coached: {
      team: { id: 't', name: 'Coast Guard', coachId: 'c', joinCode: 'CGW123' },
      events: team.events,
    },
    membership: null,
    saveEvent: team.saveEvent,
    deleteEvent: vi.fn(),
    createTeam: vi.fn(),
    joinTeam: vi.fn(),
    leaveTeam: vi.fn(),
    setSkipped: vi.fn(),
  }),
  useTeamRoster: () => ({ roster: [], status: 'ready', retry: vi.fn() }),
}));
vi.mock('@/components/mobile-layout', () => ({
  MobileLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/back-to-today', () => ({ BackToToday: () => null }));

import TeamPage from '../team';

beforeEach(() => {
  localStorage.clear();
  team.events = [];
  team.saveEvent.mockClear();
});

describe('team allowance entry', () => {
  it('offers none or +1 lb and not +2', () => {
    render(<TeamPage />);
    expect(screen.getByRole('button', { name: 'None' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+1 lb' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+2 lb' })).not.toBeInTheDocument();
  });

  it('shows an old allowance above 1 lb and does not save until the coach picks 0 or 1', async () => {
    const eventDate = format(addDays(new Date(), 30), 'yyyy-MM-dd');
    team.events = [{ id: 'e1', name: 'Duals', eventDate, days: 1, allowance: 2 }];
    render(<TeamPage />);
    expect(screen.getByText(/scale limit uses \+1/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Duals/ }));
    expect(screen.getByText(/Saved allowance is \+2 lb/)).toBeInTheDocument();
    expect(screen.getByText(/not changed/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(team.saveEvent).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/none or \+1/);

    fireEvent.click(screen.getByRole('button', { name: '+1 lb' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(team.saveEvent).toHaveBeenCalledWith('t', expect.objectContaining({ allowance: 1, id: 'e1' })));
  });
});
