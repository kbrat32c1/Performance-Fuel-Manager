import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { format, addDays } from 'date-fns';

type Ev = { id: string; name: string; eventDate: string; days: 1 | 2; allowance: number };

const team = vi.hoisted(() => ({
  role: 'coach' as 'coach' | 'athlete',
  events: [] as Ev[],
  skipped: [] as string[],
  saveEvent: vi.fn(async () => null as string | null),
}));

vi.mock('@/hooks/use-team', () => ({
  useTeam: () => ({
    status: 'ready',
    coached: team.role === 'coach'
      ? { team: { id: 't', name: 'Coast Guard', coachId: 'c', joinCode: 'CGW123' }, events: team.events }
      : null,
    membership: team.role === 'athlete'
      ? { team: { id: 't', name: 'Coast Guard', coachId: 'c' }, events: team.events, skipped: team.skipped }
      : null,
    saveEvent: team.saveEvent,
    deleteEvent: vi.fn(),
    createTeam: vi.fn(),
    joinTeam: vi.fn(),
    leaveTeam: vi.fn(),
    setSkipped: vi.fn(async () => null),
  }),
  useTeamRoster: () => ({ roster: [], status: 'ready', retry: vi.fn() }),
}));
vi.mock('@/components/mobile-layout', () => ({
  MobileLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/back-to-today', () => ({ BackToToday: () => null }));

import TeamPage from '../team';

const inDays = (n: number) => format(addDays(new Date(), n), 'yyyy-MM-dd');

beforeEach(() => {
  localStorage.clear();
  team.role = 'coach';
  team.events = [];
  team.skipped = [];
  team.saveEvent.mockClear();
});

describe('team allowance entry', () => {
  it('offers none, +1 and +2, and explains the rules in short', () => {
    render(<TeamPage />);
    expect(screen.getByRole('button', { name: 'None' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+1 lb' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+2 lb' })).toBeInTheDocument();
    expect(screen.getByText(/back-to-back duals \(max 1 lb, Rule 9\.3\.2\)/)).toBeInTheDocument();
    expect(screen.getByText(/day 3, add a 1-day event on that date with \+2/i)).toBeInTheDocument();
    expect(screen.queryByText(/at most 1 lb\./)).not.toBeInTheDocument();
  });

  it('saves a +2 event unchanged', async () => {
    team.events = [{ id: 'e1', name: 'Open day 3', eventDate: inDays(30), days: 1, allowance: 2 }];
    render(<TeamPage />);
    expect(screen.getByText(/\+2 lb/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Open day 3/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(team.saveEvent).toHaveBeenCalledWith('t', expect.objectContaining({ allowance: 2, id: 'e1' })));
  });
});

describe('two meets on the athlete\'s next weigh-in day', () => {
  const day = inDays(3);
  const plus: Ev = { id: 'plus', name: 'Open', eventDate: day, days: 1, allowance: 1 };
  const plain: Ev = { id: 'plain', name: 'Dual', eventDate: day, days: 1, allowance: 0 };

  it('asks the athlete to mark the meet they are not wrestling', () => {
    team.role = 'athlete';
    team.events = [plus, plain];
    render(<TeamPage />);
    expect(screen.getByText(/Two meets are on this day with different allowances\. Using \+0/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /wrestling\. Tap to change/ })).toHaveLength(2);
  });

  it('goes away once one is marked Not wrestling', () => {
    team.role = 'athlete';
    team.events = [plain, plus];
    team.skipped = ['plain'];
    render(<TeamPage />);
    expect(screen.queryByText(/Two meets are on this day/)).not.toBeInTheDocument();
    expect(screen.getByText(/Open, .* · \+1 lb/)).toBeInTheDocument();
  });
});
