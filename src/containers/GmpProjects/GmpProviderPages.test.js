import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import { types as sdkTypes } from '../../util/sdkLoader';

import { GmpWelcomePage } from './GmpProjectsPages';
import {
  GmpHiredPanel,
  GmpMyProposalsPage,
  GmpProjectListing,
  proposalStatus,
} from './GmpProviderPages';

const { UUID } = sdkTypes;
const { screen } = testingLibrary;

const agencyUser = (state = 'active') => ({
  id: new UUID('agency-me'),
  type: 'currentUser',
  attributes: {
    state,
    profile: {
      displayName: 'Ledgerline Associates',
      publicData: { userType: 'agency' },
      privateData: {},
    },
  },
});

const business = {
  id: new UUID('biz'),
  type: 'user',
  attributes: {
    profile: {
      displayName: 'Harbour Dental Group',
      abbreviatedName: 'HD',
      publicData: {
        contact_name: 'Sarah Mitchell',
        country: 'united_kingdom',
        userType: 'business',
      },
    },
  },
};

const project = (publicData = {}, state = 'published') => ({
  id: new UUID('p1'),
  type: 'listing',
  attributes: {
    title: 'Monthly bookkeeping on Xero',
    description: 'Reconcile two bank accounts.',
    state,
    createdAt: new Date(),
    publicData: { listingType: 'project-request', budget: '£25 to £35 / hour', ...publicData },
  },
  author: business,
});

const baseState = currentUser => ({
  user: { currentUser },
  GmpProjects: {
    projectIds: [],
    proposalCounts: {},
    profileIds: [],
    proposalTxIds: [],
    enquiryTxIds: [],
    providerInProgress: false,
  },
});

describe('GmpProviderPages', () => {
  it('works out proposal status without revealing shortlists', () => {
    const tx = { id: new UUID('t1'), listing: project() };
    expect(proposalStatus(tx)).toBe('sent');
    expect(
      proposalStatus({ ...tx, listing: project({ gmp_hired: { transactionId: 't1' } }, 'closed') })
    ).toBe('hired');
    expect(
      proposalStatus({
        ...tx,
        listing: project({ gmp_hired: { transactionId: 'other' } }, 'closed'),
      })
    ).toBe('closed');
  });

  it('welcomes an approved agency with its next steps', () => {
    render(<GmpWelcomePage />, { initialState: baseState(agencyUser()) });
    expect(screen.getByText('GmpProvider.approvedTitle')).toBeInTheDocument();
    expect(screen.getByText('GmpProvider.task.profile.cta')).toBeInTheDocument();
  });

  it('shows the review steps to an agency waiting for approval', () => {
    render(<GmpWelcomePage />, { initialState: baseState(agencyUser('pendingApproval')) });
    expect(screen.getByText('GmpProvider.pendingTitle')).toBeInTheDocument();
  });

  it('shows an empty My proposals page with a way to browse projects', () => {
    render(<GmpMyProposalsPage />, { initialState: baseState(agencyUser()) });
    expect(screen.getByText('GmpProposals.empty')).toBeInTheDocument();
  });

  it('shows the brief and client to an approved agency, and hides it from visitors', () => {
    const { unmount } = render(
      <GmpProjectListing
        listing={project()}
        currentUser={agencyUser()}
        onSendProposal={() => null}
      />,
      { initialState: baseState(agencyUser()) }
    );
    expect(screen.getByText('Reconcile two bank accounts.')).toBeInTheDocument();
    expect(screen.getByText('Harbour Dental Group')).toBeInTheDocument();
    expect(screen.getByText('Sarah Mitchell')).toBeInTheDocument();
    expect(screen.getByText('GmpProjectView.sendProposal')).toBeInTheDocument();
    unmount();

    render(
      <GmpProjectListing listing={project()} currentUser={null} onSendProposal={() => null} />,
      {
        initialState: baseState(null),
      }
    );
    expect(screen.getByText('GmpProjects.gate.anonymous.title')).toBeInTheDocument();
    expect(screen.queryByText('Reconcile two bank accounts.')).not.toBeInTheDocument();
  });

  it('shows the hired panel only on the hired conversation', () => {
    const me = agencyUser();
    const tx = {
      id: new UUID('t1'),
      customer: { id: me.id },
      provider: business,
      listing: project(
        { gmp_hired: { transactionId: 't1', name: 'Ledgerline Associates' } },
        'closed'
      ),
    };
    render(<GmpHiredPanel transaction={tx} currentUser={me} />, { initialState: baseState(me) });
    expect(screen.getByText('GmpHired.title')).toBeInTheDocument();
    expect(screen.getByText('GmpHired.check.contract.title')).toBeInTheDocument();
  });
});
