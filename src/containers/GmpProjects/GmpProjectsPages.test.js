import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import { types as sdkTypes } from '../../util/sdkLoader';

import { GmpProjectPage, GmpWelcomePage } from './GmpProjectsPages';

const { UUID } = sdkTypes;
const { fireEvent, screen } = testingLibrary;

const currentUser = {
  id: new UUID('me'),
  type: 'currentUser',
  attributes: {
    emailVerified: true,
    profile: {
      firstName: 'Sarah',
      displayName: 'Harbour Dental Group',
      publicData: { userType: 'business', country: 'united_kingdom', company_size: 'size_11_50' },
      privateData: {},
    },
  },
};

const listingEntity = (state, publicData = {}) => ({
  id: new UUID('p1'),
  type: 'ownListing',
  attributes: {
    title: 'Monthly bookkeeping on Xero',
    description: 'Bookkeeping',
    state,
    publicData: { listingType: 'project-request', budget: '£25 to £35 / hour', ...publicData },
    privateData: {},
  },
});

const stateFor = (listing, txs = []) => ({
  user: { currentUser },
  marketplaceData: {
    entities: {
      ownListing: { p1: listing },
      user: {
        a1: {
          id: new UUID('a1'),
          type: 'user',
          attributes: {
            profile: {
              displayName: 'Ledgerline Associates',
              abbreviatedName: 'LA',
              publicData: { contact_name: 'Bilal Ahmed', userType: 'agency', country: 'pakistan' },
            },
          },
        },
      },
      transaction: Object.fromEntries(
        txs.map(id => [
          id,
          {
            id: new UUID(id),
            type: 'transaction',
            attributes: {
              createdAt: new Date('2026-11-20'),
              protectedData: { proposal: 'We look after 40 UK clients on Xero.' },
            },
            relationships: {
              customer: { data: { id: new UUID('a1'), type: 'user' } },
              listing: { data: { id: new UUID('p1'), type: 'ownListing' } },
            },
          },
        ])
      ),
    },
  },
  GmpProjects: {
    projectIds: [],
    proposalCounts: {},
    projectId: listing.id,
    proposalIds: txs.map(id => new UUID(id)),
    projectInProgress: false,
    hireInProgress: false,
  },
});

describe('GmpProjectsPages', () => {
  it('welcomes a business and points to the next step', () => {
    render(<GmpWelcomePage />, { initialState: stateFor(listingEntity('published')) });
    expect(screen.getByText('GmpWelcome.title')).toBeInTheDocument();
    expect(screen.getByText('GmpWelcome.task.project.cta')).toBeInTheDocument();
  });

  it('shows the review timeline while GMP reviews the project', () => {
    render(<GmpProjectPage />, { initialState: stateFor(listingEntity('pendingApproval')) });
    expect(screen.getByText('GmpProject.reviewTitle')).toBeInTheDocument();
    expect(screen.getByText('GmpProject.timeline.review.title')).toBeInTheDocument();
  });

  it('lists proposals with the person and company, and opens the hire dialog', () => {
    render(<GmpProjectPage />, {
      initialState: stateFor(listingEntity('published'), ['t1']),
    });
    expect(screen.getByText('Ledgerline Associates')).toBeInTheDocument();
    expect(screen.getByText(/Bilal Ahmed/)).toBeInTheDocument();
    expect(screen.getByText('We look after 40 UK clients on Xero.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('GmpProject.hire'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows the getting started list once someone is hired', () => {
    render(<GmpProjectPage />, {
      initialState: stateFor(
        listingEntity('closed', {
          gmp_hired: { transactionId: 't1', name: 'Ledgerline Associates' },
        }),
        ['t1']
      ),
    });
    expect(screen.getByText('GmpProject.hiredTitle')).toBeInTheDocument();
    expect(screen.getByText('GmpProject.check.contract.title')).toBeInTheDocument();
  });
});
