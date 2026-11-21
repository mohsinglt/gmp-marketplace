import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { storableError } from '../../util/errors';
import * as log from '../../util/log';
import { addMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { fetchCurrentUser } from '../../ducks/user.duck';
import { types as sdkTypes } from '../../util/sdkLoader';

// Global Marketplace: a business's projects (project-request listings) and the proposals
// on them. A proposal is an inquiry transaction that an agency or freelancer starts on the
// project, so the business is the transaction's provider ("sale").
// Hiring does not change the transaction process: the project records who was hired in its
// public data and is closed to new proposals. Shortlists live in the business's private data.

export const PROJECT_LISTING_TYPE = 'project-request';
const PER_PAGE = 100;

const userFields = ['profile.displayName', 'profile.abbreviatedName', 'profile.publicData'];
const imageParams = {
  'fields.image': ['variants.square-small', 'variants.square-small2x'],
};

const salesQuery = sdk =>
  sdk.transactions.query({
    only: 'sale',
    perPage: PER_PAGE,
    include: ['customer', 'customer.profileImage', 'listing'],
    'fields.transaction': [
      'processName',
      'lastTransition',
      'lastTransitionedAt',
      'protectedData',
      'createdAt',
    ],
    'fields.user': userFields,
    'fields.listing': ['title'],
    ...imageParams,
  });

const listingIdOfTx = tx => tx.relationships?.listing?.data?.id?.uuid;

// ================ Thunks ================ //

export const fetchMyProjects = createAsyncThunk(
  'GmpProjects/fetchMyProjects',
  async (_, { extra: sdk, dispatch, rejectWithValue }) => {
    try {
      const [listingsRes, salesRes] = await Promise.all([
        sdk.ownListings.query({ pub_listingType: PROJECT_LISTING_TYPE, perPage: PER_PAGE }),
        salesQuery(sdk),
      ]);
      dispatch(addMarketplaceEntities(listingsRes));
      const counts = {};
      salesRes.data.data.forEach(tx => {
        const id = listingIdOfTx(tx);
        if (id) counts[id] = (counts[id] || 0) + 1;
      });
      return { projectIds: listingsRes.data.data.map(l => l.id), proposalCounts: counts };
    } catch (e) {
      log.error(e, 'gmp-fetch-my-projects-failed');
      return rejectWithValue(storableError(e));
    }
  }
);

export const fetchProject = createAsyncThunk(
  'GmpProjects/fetchProject',
  async (listingId, { extra: sdk, dispatch, rejectWithValue }) => {
    try {
      const [listingRes, salesRes] = await Promise.all([
        sdk.ownListings.show({ id: listingId }),
        salesQuery(sdk),
      ]);
      dispatch(addMarketplaceEntities(listingRes));
      dispatch(addMarketplaceEntities(salesRes));
      const proposalIds = salesRes.data.data
        .filter(tx => listingIdOfTx(tx) === listingId.uuid)
        .map(tx => tx.id);
      return { projectId: listingRes.data.data.id, proposalIds };
    } catch (e) {
      log.error(e, 'gmp-fetch-project-failed', { listingId: listingId?.uuid });
      return rejectWithValue(storableError(e));
    }
  }
);

/**
 * Save the business's shortlist for one project in the user's private data.
 */
export const saveShortlist = createAsyncThunk(
  'GmpProjects/saveShortlist',
  async ({ listingId, txIds, current }, { extra: sdk, dispatch, rejectWithValue }) => {
    try {
      await sdk.currentUser.updateProfile({
        privateData: { gmp_shortlist: { ...(current || {}), [listingId]: txIds } },
      });
      await dispatch(fetchCurrentUser({ enforce: true })).catch(() => null);
      return { listingId, txIds };
    } catch (e) {
      return rejectWithValue(storableError(e));
    }
  }
);

/**
 * Hire a provider: record it on the project, optionally close it to new proposals and
 * tell the hired provider and the others by message.
 */
export const hireProvider = createAsyncThunk(
  'GmpProjects/hireProvider',
  async (params, { extra: sdk, dispatch, rejectWithValue }) => {
    const {
      listingId,
      tx,
      otherTxIds = [],
      hiredName,
      closeProject,
      notifyOthers,
      messages,
    } = params;
    try {
      await sdk.ownListings.update({
        id: listingId,
        publicData: {
          gmp_hired: {
            transactionId: tx.id.uuid,
            userId: tx.relationships?.customer?.data?.id?.uuid || null,
            name: hiredName,
            at: new Date().toISOString(),
          },
        },
      });
      if (messages?.hired) {
        await sdk.messages
          .send({ transactionId: tx.id, content: messages.hired })
          .catch(() => null);
      }
      if (notifyOthers && messages?.others) {
        await Promise.all(
          otherTxIds.map(id =>
            sdk.messages.send({ transactionId: id, content: messages.others }).catch(() => null)
          )
        );
      }
      if (closeProject) {
        await sdk.ownListings.close({ id: listingId }).catch(() => null);
      }
      await dispatch(fetchProject(listingId));
      return { listingId: listingId.uuid };
    } catch (e) {
      log.error(e, 'gmp-hire-failed', { listingId: listingId?.uuid });
      return rejectWithValue(storableError(e));
    }
  }
);

/**
 * Tick items on the "Getting started" list after hiring (stored privately on the project).
 */
export const saveChecklist = createAsyncThunk(
  'GmpProjects/saveChecklist',
  async ({ listingId, done }, { extra: sdk, dispatch, rejectWithValue }) => {
    try {
      const res = await sdk.ownListings.update(
        { id: listingId, privateData: { gmp_checklist: done } },
        { expand: true }
      );
      dispatch(addMarketplaceEntities(res));
      return { done };
    } catch (e) {
      return rejectWithValue(storableError(e));
    }
  }
);

/**
 * Agency or freelancer overview: their own profile listing(s), the proposals they sent
 * (inquiries they started on projects) and enquiries businesses sent them.
 */
export const fetchProviderData = createAsyncThunk(
  'GmpProjects/fetchProviderData',
  async (_, { extra: sdk, dispatch, rejectWithValue }) => {
    const txParams = {
      perPage: PER_PAGE,
      'fields.transaction': [
        'processName',
        'lastTransition',
        'lastTransitionedAt',
        'protectedData',
        'createdAt',
      ],
      'fields.user': userFields,
      'fields.listing': ['title', 'publicData', 'state', 'deleted'],
      ...imageParams,
    };
    try {
      const [profileRes, ordersRes, salesRes] = await Promise.all([
        sdk.ownListings.query({ pub_listingType: 'agency-services', perPage: 10 }),
        sdk.transactions.query({
          only: 'order',
          include: ['provider', 'provider.profileImage', 'listing'],
          ...txParams,
        }),
        sdk.transactions.query({
          only: 'sale',
          include: ['customer', 'customer.profileImage', 'listing'],
          ...txParams,
        }),
      ]);
      [profileRes, ordersRes, salesRes].forEach(r => dispatch(addMarketplaceEntities(r)));
      const listingTypeOf = (res, tx) => {
        const id = listingIdOfTx(tx);
        const l = (res.data.included || []).find(e => e.type === 'listing' && e.id.uuid === id);
        return l?.attributes?.publicData?.listingType;
      };
      return {
        profileIds: profileRes.data.data.map(l => l.id),
        proposalTxIds: ordersRes.data.data
          .filter(tx => listingTypeOf(ordersRes, tx) === PROJECT_LISTING_TYPE)
          .map(tx => tx.id),
        enquiryTxIds: salesRes.data.data
          .filter(tx => listingTypeOf(salesRes, tx) === 'agency-services')
          .map(tx => tx.id),
      };
    } catch (e) {
      log.error(e, 'gmp-fetch-provider-data-failed');
      return rejectWithValue(storableError(e));
    }
  }
);

/**
 * Provider's own "Before you start" ticks for a hired project, kept in their private data.
 */
export const saveProviderChecklist = createAsyncThunk(
  'GmpProjects/saveProviderChecklist',
  async ({ txId, done, current }, { extra: sdk, dispatch, rejectWithValue }) => {
    try {
      await sdk.currentUser.updateProfile({
        privateData: { gmp_tx_checklist: { ...(current || {}), [txId]: done } },
      });
      await dispatch(fetchCurrentUser({ enforce: true })).catch(() => null);
      return { txId, done };
    } catch (e) {
      return rejectWithValue(storableError(e));
    }
  }
);

// ================ Slice ================ //

const initialState = {
  projectIds: [],
  proposalCounts: {},
  projectsInProgress: false,
  projectsError: null,
  projectId: null,
  proposalIds: [],
  projectInProgress: false,
  projectError: null,
  hireInProgress: false,
  hireError: null,
  profileIds: [],
  proposalTxIds: [],
  enquiryTxIds: [],
  providerInProgress: false,
  providerError: null,
};

const slice = createSlice({
  name: 'GmpProjects',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchMyProjects.pending, state => {
        state.projectsInProgress = true;
        state.projectsError = null;
      })
      .addCase(fetchMyProjects.fulfilled, (state, action) => {
        state.projectsInProgress = false;
        state.projectIds = action.payload.projectIds;
        state.proposalCounts = action.payload.proposalCounts;
      })
      .addCase(fetchMyProjects.rejected, (state, action) => {
        state.projectsInProgress = false;
        state.projectsError = action.payload;
      })
      .addCase(fetchProject.pending, state => {
        state.projectInProgress = true;
        state.projectError = null;
      })
      .addCase(fetchProject.fulfilled, (state, action) => {
        state.projectInProgress = false;
        state.projectId = action.payload.projectId;
        state.proposalIds = action.payload.proposalIds;
      })
      .addCase(fetchProject.rejected, (state, action) => {
        state.projectInProgress = false;
        state.projectError = action.payload;
      })
      .addCase(fetchProviderData.pending, state => {
        state.providerInProgress = true;
        state.providerError = null;
      })
      .addCase(fetchProviderData.fulfilled, (state, action) => {
        state.providerInProgress = false;
        state.profileIds = action.payload.profileIds;
        state.proposalTxIds = action.payload.proposalTxIds;
        state.enquiryTxIds = action.payload.enquiryTxIds;
      })
      .addCase(fetchProviderData.rejected, (state, action) => {
        state.providerInProgress = false;
        state.providerError = action.payload;
      })
      .addCase(hireProvider.pending, state => {
        state.hireInProgress = true;
        state.hireError = null;
      })
      .addCase(hireProvider.fulfilled, state => {
        state.hireInProgress = false;
      })
      .addCase(hireProvider.rejected, (state, action) => {
        state.hireInProgress = false;
        state.hireError = action.payload;
      });
  },
});

export default slice.reducer;

// ================ Load data ================ //

export const loadMyProjects = () => dispatch => dispatch(fetchMyProjects());

// Welcome works for both businesses and providers, so it loads both overviews.
export const loadWelcome = () => dispatch =>
  Promise.all([
    dispatch(fetchMyProjects()).catch(() => null),
    dispatch(fetchProviderData()).catch(() => null),
  ]);

export const loadMyProposals = () => dispatch => dispatch(fetchProviderData());

export const loadProject = params => dispatch =>
  dispatch(fetchProject(new sdkTypes.UUID(params.id)));
