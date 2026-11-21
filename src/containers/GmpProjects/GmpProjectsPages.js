import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { createSlug } from '../../util/urlHelpers';
import { ensureCurrentUser } from '../../util/data';
import { getMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { isScrollingDisabled } from '../../ducks/ui.duck';

import { Avatar, LayoutSingleColumn, NamedLink, Page, PrimaryButton } from '../../components';
import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';
import { COUNTRY_LABELS } from '../GmpPages/gmpShared';
import { enumLabel } from '../GmpPages/GmpCards';
import { useConfiguration } from '../../context/configurationContext';

import { hireProvider, saveChecklist, saveShortlist } from './GmpProjects.duck';
import { ProviderWelcome } from './GmpProviderPages';
import css from './GmpProjects.module.css';

// Global Marketplace business journey: Welcome, My projects and the project page.
// The project page changes with the project: in review, live with proposals, or hired.

export const Check = () => (
  <svg
    aria-hidden="true"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="m5 12 5 5 9-10" fill="none" />
  </svg>
);

export const Frame = ({ title, children }) => {
  const scrollingDisabled = useSelector(isScrollingDisabled);
  return (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <LayoutSingleColumn topbar={<TopbarContainer />} footer={<FooterContainer />}>
        <div className={css.page}>{children}</div>
      </LayoutSingleColumn>
    </Page>
  );
};

// Own listings are stored as 'ownListing' entities
export const getOwnListings = (state, ids) =>
  getMarketplaceEntities(state, (ids || []).map(id => ({ id, type: 'ownListing' })));

const statusOf = listing => {
  const state = listing?.attributes?.state;
  if (listing?.attributes?.publicData?.gmp_hired) return 'hired';
  if (state === 'draft') return 'draft';
  if (state === 'pendingApproval') return 'review';
  if (state === 'closed') return 'closed';
  return 'live';
};

const StatusBadge = ({ status }) => (
  <span className={classNames(css.badge, css[`badge_${status}`])}>
    <FormattedMessage id={`GmpProjects.status.${status}`} />
  </span>
);

export const projectFacts = (listing, config) => {
  const pd = listing?.attributes?.publicData || {};
  return [
    pd.engagement_type ? enumLabel(config, 'engagement_type', pd.engagement_type) : null,
    pd.budget || null,
    pd.duration ? enumLabel(config, 'duration', pd.duration) : null,
  ].filter(Boolean);
};

// ================ Welcome ================ //

export const GmpWelcomePage = () => {
  const currentUser = ensureCurrentUser(useSelector(state => state.user.currentUser));
  const userType = currentUser.attributes.profile?.publicData?.userType;
  // Agencies and freelancers get their own welcome
  if (userType === 'agency' || userType === 'freelancer') {
    return <ProviderWelcome currentUser={currentUser} />;
  }
  return <BusinessWelcome currentUser={currentUser} />;
};

const BusinessWelcome = ({ currentUser }) => {
  const intl = useIntl();
  const projects = useSelector(state => getOwnListings(state, state.GmpProjects.projectIds));
  const profile = currentUser.attributes.profile || {};
  const firstName = profile.firstName || '';
  const pd = profile.publicData || {};

  const tasks = [
    { key: 'email', done: !!currentUser.attributes.emailVerified, link: 'ContactDetailsPage' },
    { key: 'company', done: !!(pd.country && pd.company_size), link: 'ProfileSettingsPage' },
    { key: 'project', done: projects.length > 0, link: 'NewListingPage', to: NEW_PROJECT },
    { key: 'logo', done: !!currentUser.profileImage?.id, link: 'ProfileSettingsPage' },
  ];
  const doneCount = tasks.filter(t => t.done).length;
  const nextKey = tasks.find(t => !t.done)?.key;

  return (
    <Frame title={intl.formatMessage({ id: 'GmpWelcome.pageTitle' })}>
      <header className={css.head}>
        <h1 className={css.h1}>
          {firstName ? (
            <FormattedMessage id="GmpWelcome.title" values={{ name: firstName }} />
          ) : (
            <FormattedMessage id="GmpWelcome.titleNoName" />
          )}
        </h1>
        <p className={css.lead}>
          <FormattedMessage id="GmpWelcome.lead" />
        </p>
      </header>

      <div className={css.twoCols}>
        <section className={css.card} aria-labelledby="gmp-setup">
          <div className={css.cardHeadRow}>
            <h2 id="gmp-setup" className={css.h2}>
              <FormattedMessage id="GmpWelcome.setupTitle" />
            </h2>
            <span className={css.tealText}>
              <FormattedMessage
                id="GmpWelcome.done"
                values={{ done: doneCount, total: tasks.length }}
              />
            </span>
          </div>
          <div
            className={css.progress}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={tasks.length}
            aria-valuenow={doneCount}
          >
            <div
              className={css.progressBar}
              style={{ width: `${(doneCount / tasks.length) * 100}%` }}
            />
          </div>
          <ol className={css.taskList}>
            {tasks.map((t, i) => (
              <li
                key={t.key}
                className={classNames(css.task, { [css.taskNext]: t.key === nextKey })}
              >
                <span className={classNames(css.taskDot, { [css.taskDotDone]: t.done })}>
                  {t.done ? <Check /> : i + 1}
                </span>
                <span className={css.taskText}>
                  <strong>
                    <FormattedMessage id={`GmpWelcome.task.${t.key}.title`} />
                  </strong>
                  <span>
                    <FormattedMessage id={`GmpWelcome.task.${t.key}.text`} />
                  </span>
                </span>
                {!t.done ? (
                  <NamedLink
                    name={t.link}
                    to={t.to}
                    className={t.key === nextKey ? css.buttonPrimary : css.buttonOutline}
                  >
                    <FormattedMessage id={`GmpWelcome.task.${t.key}.cta`} />
                  </NamedLink>
                ) : null}
              </li>
            ))}
          </ol>
        </section>

        <aside className={css.sideStack}>
          <section className={css.navyCard} aria-labelledby="gmp-how">
            <h2 id="gmp-how" className={css.navyTitle}>
              <FormattedMessage id="GmpWelcome.howTitle" />
            </h2>
            <ol className={css.howList}>
              {[1, 2, 3, 4].map(n => (
                <li key={n}>
                  <span className={css.howDot}>{n}</span>
                  <span>
                    <strong>
                      <FormattedMessage id={`GmpWelcome.how${n}Title`} />
                    </strong>
                    <span>
                      <FormattedMessage id={`GmpWelcome.how${n}Text`} />
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <NamedLink
            name="SearchPageWithListingType"
            params={{ listingType: 'agency-services' }}
            className={css.linkCard}
          >
            <FormattedMessage id="GmpWelcome.browse" />
            <span aria-hidden="true">→</span>
          </NamedLink>
        </aside>
      </div>
    </Frame>
  );
};

// ================ My projects ================ //

export const GmpMyProjectsPage = () => {
  const intl = useIntl();
  const config = useConfiguration();
  const { projectsInProgress, proposalCounts } = useSelector(state => state.GmpProjects);
  const projects = useSelector(state => getOwnListings(state, state.GmpProjects.projectIds));

  return (
    <Frame title={intl.formatMessage({ id: 'GmpMyProjects.pageTitle' })}>
      <header className={css.headRow}>
        <h1 className={css.h1}>
          <FormattedMessage id="GmpMyProjects.title" />
        </h1>
        <NamedLink name="NewListingPage" to={NEW_PROJECT} className={css.buttonPrimary}>
          <FormattedMessage id="GmpMyProjects.post" />
        </NamedLink>
      </header>

      {projectsInProgress && projects.length === 0 ? (
        <p className={css.muted}>
          <FormattedMessage id="GmpMyProjects.loading" />
        </p>
      ) : null}

      {!projectsInProgress && projects.length === 0 ? (
        <div className={css.empty}>
          <h2 className={css.h2}>
            <FormattedMessage id="GmpMyProjects.emptyTitle" />
          </h2>
          <p className={css.muted}>
            <FormattedMessage id="GmpMyProjects.emptyText" />
          </p>
          <NamedLink name="NewListingPage" to={NEW_PROJECT} className={css.buttonPrimary}>
            <FormattedMessage id="GmpMyProjects.post" />
          </NamedLink>
        </div>
      ) : null}

      <div className={css.projectList}>
        {projects.map(l => {
          const status = statusOf(l);
          const id = l.id.uuid;
          const slug = createSlug(l.attributes.title || 'project');
          const count = proposalCounts[id] || 0;
          const linkProps =
            status === 'draft'
              ? { name: 'EditListingPage', params: { id, slug, type: 'draft', tab: 'details' } }
              : { name: 'GmpProjectPage', params: { id } };
          return (
            <NamedLink key={id} {...linkProps} className={css.projectRow}>
              <span className={css.projectRowMain}>
                <StatusBadge status={status} />
                <strong className={css.projectRowTitle}>{l.attributes.title}</strong>
                <span className={css.muted}>{projectFacts(l, config).join(' · ')}</span>
              </span>
              <span className={css.projectRowCount}>
                <strong>{count}</strong>
                <FormattedMessage id="GmpMyProjects.proposals" values={{ count }} />
              </span>
            </NamedLink>
          );
        })}
      </div>
    </Frame>
  );
};

// ================ Project page ================ //

export const NEW_PROJECT = { search: '?listingType=project-request' };

const TIMELINE = ['submitted', 'review', 'live', 'proposals', 'hire'];

const InReview = ({ listing, config }) => (
  <div className={css.twoCols}>
    <section className={css.card} aria-labelledby="gmp-next">
      <h2 id="gmp-next" className={css.h2}>
        <FormattedMessage id="GmpProject.nextTitle" />
      </h2>
      <ol className={css.timeline}>
        {TIMELINE.map((k, i) => (
          <li key={k} className={css.timelineItem}>
            <span
              className={classNames(css.timelineDot, {
                [css.timelineDotDone]: i === 0,
                [css.timelineDotNow]: i === 1,
              })}
            >
              {i === 0 ? <Check /> : i + 1}
            </span>
            <span className={css.taskText}>
              <strong>
                <FormattedMessage id={`GmpProject.timeline.${k}.title`} />
              </strong>
              <span>
                <FormattedMessage id={`GmpProject.timeline.${k}.text`} />
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
    <aside className={css.sideStack}>
      <section className={css.card}>
        <span className={css.label}>
          <FormattedMessage id="GmpProject.yourProject" />
        </span>
        <p className={css.facts}>{projectFacts(listing, config).join(' · ')}</p>
        <NamedLink
          name="EditListingPage"
          params={{
            id: listing.id.uuid,
            slug: createSlug(listing.attributes.title || 'project'),
            type: 'edit',
            tab: 'details',
          }}
          className={css.buttonOutline}
        >
          <FormattedMessage id="GmpProject.edit" />
        </NamedLink>
      </section>
      <section className={css.navyCard}>
        <strong className={css.navyTitle}>
          <FormattedMessage id="GmpProject.waitTitle" />
        </strong>
        <span className={css.navyText}>
          <FormattedMessage id="GmpProject.waitText" />
        </span>
        <NamedLink
          name="SearchPageWithListingType"
          params={{ listingType: 'agency-services' }}
          className={css.mintButton}
        >
          <FormattedMessage id="GmpProject.findTalent" />
        </NamedLink>
      </section>
    </aside>
  </div>
);

// The proposal is the inquiry's "proposal" transaction field, saved by the provider
export const proposalText = tx => {
  const pd = tx?.attributes?.protectedData || {};
  return pd.customer_proposal || pd.proposal || '';
};

export const personName = user => {
  const p = user?.attributes?.profile || {};
  return { company: p.displayName || '', contact: p.publicData?.contact_name || '' };
};

const ProposalCard = ({ tx, shortlisted, onShortlist, onHire, canHire }) => {
  const intl = useIntl();
  const customer = tx.customer;
  const { company, contact } = personName(customer);
  const pd = customer?.attributes?.profile?.publicData || {};
  const proposal = proposalText(tx);
  const sent = tx.attributes?.createdAt;
  return (
    <article className={css.proposal}>
      <Avatar className={css.proposalAvatar} user={customer} disableProfileLink />
      <div className={css.proposalBody}>
        <div className={css.proposalNameRow}>
          <h3 className={css.proposalName}>{company}</h3>
          <span className={css.vetted}>
            <FormattedMessage id="GmpProject.vetted" />
          </span>
        </div>
        <span className={css.muted}>
          {[
            contact && contact !== company ? contact : null,
            pd.userType
              ? intl.formatMessage({
                  id: `GmpProject.userType.${pd.userType}`,
                  defaultMessage: pd.userType,
                })
              : null,
            COUNTRY_LABELS[pd.country] || null,
            sent ? intl.formatDate(sent, { day: 'numeric', month: 'short' }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {proposal ? <p className={css.proposalText}>{proposal}</p> : null}
      </div>
      <div className={css.proposalActions}>
        <NamedLink name="SaleDetailsPage" params={{ id: tx.id.uuid }} className={css.buttonPrimary}>
          <FormattedMessage id="GmpProject.message" />
        </NamedLink>
        <button
          type="button"
          className={shortlisted ? css.buttonOutlineOn : css.buttonOutline}
          onClick={onShortlist}
          aria-pressed={shortlisted ? 'true' : 'false'}
        >
          <FormattedMessage id={shortlisted ? 'GmpProject.shortlisted' : 'GmpProject.shortlist'} />
        </button>
        {canHire ? (
          <button type="button" className={css.textButton} onClick={onHire}>
            <FormattedMessage id="GmpProject.hire" />
          </button>
        ) : null}
      </div>
    </article>
  );
};

const HireDialog = ({ tx, onCancel, onConfirm, inProgress, hasError }) => {
  const [closeProject, setClose] = useState(true);
  const [notifyOthers, setNotify] = useState(true);
  const { company } = personName(tx.customer);
  return (
    <div className={css.modalBackdrop}>
      <div className={css.modal} role="dialog" aria-modal="true" aria-labelledby="gmp-hire-title">
        <h2 id="gmp-hire-title" className={css.h2}>
          <FormattedMessage id="GmpProject.hireTitle" values={{ name: company }} />
        </h2>
        <p className={css.lead}>
          <FormattedMessage id="GmpProject.hireText" />
        </p>
        {[
          [closeProject, setClose, 'GmpProject.hireClose'],
          [notifyOthers, setNotify, 'GmpProject.hireNotify'],
        ].map(([on, set, id]) => (
          <label key={id} className={css.checkRow}>
            <input type="checkbox" checked={on} onChange={() => set(!on)} />
            <FormattedMessage id={id} />
          </label>
        ))}
        {hasError ? (
          <p className={css.error}>
            <FormattedMessage id="GmpProject.hireError" />
          </p>
        ) : null}
        <div className={css.modalActions}>
          <button type="button" className={css.buttonOutline} onClick={onCancel}>
            <FormattedMessage id="GmpProject.notYet" />
          </button>
          <PrimaryButton
            type="button"
            className={css.confirmButton}
            inProgress={inProgress}
            onClick={() => onConfirm({ closeProject, notifyOthers })}
          >
            <FormattedMessage id="GmpProject.confirmHire" />
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
};

const Proposals = ({ listing, proposals, currentUser }) => {
  const intl = useIntl();
  const dispatch = useDispatch();
  const { hireInProgress, hireError } = useSelector(state => state.GmpProjects);
  const listingId = listing.id.uuid;
  const stored = currentUser.attributes.profile?.privateData?.gmp_shortlist || {};
  const [shortlist, setShortlist] = useState(stored[listingId] || []);
  const [tab, setTab] = useState('all');
  const [compare, setCompare] = useState(false);
  const [hiring, setHiring] = useState(null);
  const canHire = statusOf(listing) === 'live';

  const toggle = id => {
    const next = shortlist.includes(id) ? shortlist.filter(x => x !== id) : shortlist.concat([id]);
    setShortlist(next);
    dispatch(saveShortlist({ listingId, txIds: next, current: stored }));
  };
  const visible =
    tab === 'short' ? proposals.filter(t => shortlist.includes(t.id.uuid)) : proposals;
  const compareRows =
    shortlist.length > 1 ? proposals.filter(t => shortlist.includes(t.id.uuid)) : proposals;

  const confirmHire = ({ closeProject, notifyOthers }) => {
    const { company } = personName(hiring.customer);
    dispatch(
      hireProvider({
        listingId: listing.id,
        tx: hiring,
        otherTxIds: proposals.filter(t => t.id.uuid !== hiring.id.uuid).map(t => t.id),
        hiredName: company,
        closeProject,
        notifyOthers,
        messages: {
          hired: intl.formatMessage(
            { id: 'GmpProject.msgHired' },
            { project: listing.attributes.title }
          ),
          others: intl.formatMessage(
            { id: 'GmpProject.msgOthers' },
            { project: listing.attributes.title }
          ),
        },
      })
    ).then(res => {
      if (!res.error) setHiring(null);
    });
  };

  if (proposals.length === 0) {
    return (
      <div className={css.empty}>
        <h2 className={css.h2}>
          <FormattedMessage id="GmpProject.noProposalsTitle" />
        </h2>
        <p className={css.muted}>
          <FormattedMessage id="GmpProject.noProposalsText" />
        </p>
        <NamedLink
          name="SearchPageWithListingType"
          params={{ listingType: 'agency-services' }}
          className={css.buttonPrimary}
        >
          <FormattedMessage id="GmpProject.findTalent" />
        </NamedLink>
      </div>
    );
  }

  return (
    <>
      <div className={css.toolbar}>
        <div
          className={css.tabs}
          role="tablist"
          aria-label={intl.formatMessage({ id: 'GmpProject.proposalsLabel' })}
        >
          {[
            ['all', 'GmpProject.tabAll', proposals.length],
            [
              'short',
              'GmpProject.tabShort',
              shortlist.filter(id => proposals.some(t => t.id.uuid === id)).length,
            ],
          ].map(([k, id, count]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k ? 'true' : 'false'}
              className={tab === k ? css.tabOn : css.tab}
              onClick={() => {
                setTab(k);
                setCompare(false);
              }}
            >
              <FormattedMessage id={id} values={{ count }} />
            </button>
          ))}
        </div>
        <button
          type="button"
          className={compare ? css.buttonOutlineOn : css.buttonOutline}
          onClick={() => setCompare(!compare)}
          aria-pressed={compare ? 'true' : 'false'}
        >
          <FormattedMessage id={compare ? 'GmpProject.backToList' : 'GmpProject.compare'} />
        </button>
      </div>

      {compare ? (
        <div className={css.tableWrap}>
          <table className={css.table}>
            <thead>
              <tr>
                {['provider', 'contact', 'type', 'location', 'sent', 'proposal'].map(k => (
                  <th key={k} scope="col">
                    <FormattedMessage id={`GmpProject.col.${k}`} />
                  </th>
                ))}
                <th scope="col">
                  <span className={css.visuallyHidden}>
                    <FormattedMessage id="GmpProject.col.actions" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map(t => {
                const { company, contact } = personName(t.customer);
                const pd = t.customer?.attributes?.profile?.publicData || {};
                return (
                  <tr key={t.id.uuid}>
                    <th scope="row">{company}</th>
                    <td>{contact}</td>
                    <td>
                      {pd.userType
                        ? intl.formatMessage({
                            id: `GmpProject.userType.${pd.userType}`,
                            defaultMessage: pd.userType,
                          })
                        : ''}
                    </td>
                    <td>{COUNTRY_LABELS[pd.country] || ''}</td>
                    <td>
                      {t.attributes.createdAt
                        ? intl.formatDate(t.attributes.createdAt, {
                            day: 'numeric',
                            month: 'short',
                          })
                        : ''}
                    </td>
                    <td className={css.tableText}>{proposalText(t)}</td>
                    <td>
                      <NamedLink name="SaleDetailsPage" params={{ id: t.id.uuid }}>
                        <FormattedMessage id="GmpProject.message" />
                      </NamedLink>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={css.proposalList}>
          {visible.length === 0 ? (
            <p className={css.muted}>
              <FormattedMessage id="GmpProject.noShortlist" />
            </p>
          ) : null}
          {visible.map(t => (
            <ProposalCard
              key={t.id.uuid}
              tx={t}
              shortlisted={shortlist.includes(t.id.uuid)}
              onShortlist={() => toggle(t.id.uuid)}
              onHire={() => setHiring(t)}
              canHire={canHire}
            />
          ))}
        </div>
      )}

      {hiring ? (
        <HireDialog
          tx={hiring}
          onCancel={() => setHiring(null)}
          onConfirm={confirmHire}
          inProgress={hireInProgress}
          hasError={!!hireError}
        />
      ) : null}
    </>
  );
};

const CHECKLIST = ['contract', 'kickoff', 'access', 'rhythm'];

const Hired = ({ listing, proposals }) => {
  const dispatch = useDispatch();
  const hired = listing.attributes.publicData.gmp_hired || {};
  const tx = proposals.find(t => t.id.uuid === hired.transactionId);
  const [done, setDone] = useState(listing.attributes.privateData?.gmp_checklist || []);
  const toggle = k => {
    const next = done.includes(k) ? done.filter(x => x !== k) : done.concat([k]);
    setDone(next);
    dispatch(saveChecklist({ listingId: listing.id, done: next }));
  };
  return (
    <>
      <section className={css.hiredBanner}>
        <span className={css.hiredIcon}>
          <Check />
        </span>
        <span className={css.hiredText}>
          <strong>
            <FormattedMessage id="GmpProject.hiredTitle" values={{ name: hired.name }} />
          </strong>
          <span>
            <FormattedMessage id="GmpProject.hiredText" />
          </span>
        </span>
        {tx ? (
          <NamedLink name="SaleDetailsPage" params={{ id: tx.id.uuid }} className={css.mintButton}>
            <FormattedMessage id="GmpProject.messageName" values={{ name: hired.name }} />
          </NamedLink>
        ) : null}
      </section>
      <section className={css.card} aria-labelledby="gmp-start">
        <div className={css.cardHeadRow}>
          <h2 id="gmp-start" className={css.h2}>
            <FormattedMessage id="GmpProject.startTitle" />
          </h2>
          <span className={css.tealText}>
            <FormattedMessage
              id="GmpWelcome.done"
              values={{ done: done.length, total: CHECKLIST.length }}
            />
          </span>
        </div>
        <ul className={css.taskList}>
          {CHECKLIST.map(k => {
            const on = done.includes(k);
            return (
              <li key={k}>
                <button
                  type="button"
                  className={classNames(css.checkTask, { [css.checkTaskDone]: on })}
                  onClick={() => toggle(k)}
                  aria-pressed={on ? 'true' : 'false'}
                >
                  <span className={classNames(css.checkBox, { [css.checkBoxOn]: on })}>
                    {on ? <Check /> : null}
                  </span>
                  <span className={css.taskText}>
                    <strong>
                      <FormattedMessage id={`GmpProject.check.${k}.title`} />
                    </strong>
                    <span>
                      <FormattedMessage id={`GmpProject.check.${k}.text`} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className={css.note}>
          <FormattedMessage id="GmpProject.checkIn" />
        </p>
      </section>
    </>
  );
};

export const GmpProjectPage = () => {
  const intl = useIntl();
  const config = useConfiguration();
  const currentUser = ensureCurrentUser(useSelector(state => state.user.currentUser));
  const { projectId, proposalIds, projectInProgress, projectError } = useSelector(
    state => state.GmpProjects
  );
  const listing = useSelector(state => (projectId ? getOwnListings(state, [projectId])[0] : null));
  const proposals = useSelector(state =>
    getMarketplaceEntities(state, proposalIds.map(id => ({ id, type: 'transaction' })))
  );

  if (!listing) {
    return (
      <Frame title={intl.formatMessage({ id: 'GmpProject.pageTitle' })}>
        <p className={css.muted}>
          <FormattedMessage id={projectError ? 'GmpProject.loadError' : 'GmpProject.loading'} />
        </p>
      </Frame>
    );
  }
  const status = statusOf(listing);

  return (
    <Frame title={listing.attributes.title}>
      <nav
        className={css.breadcrumb}
        aria-label={intl.formatMessage({ id: 'GmpFindTalent.breadcrumb' })}
      >
        <NamedLink name="GmpMyProjectsPage">
          <FormattedMessage id="GmpMyProjects.title" />
        </NamedLink>
        {' / '}
        <span>{listing.attributes.title}</span>
      </nav>
      <section className={css.projectHead}>
        <div className={css.projectHeadMain}>
          <div className={css.projectHeadMeta}>
            <StatusBadge status={status} />
            <span className={css.muted}>{projectFacts(listing, config).join(' · ')}</span>
          </div>
          <h1 className={css.h1Small}>{listing.attributes.title}</h1>
        </div>
        {status !== 'review' ? (
          <div className={css.stats}>
            <span>
              <strong>{proposals.length}</strong>
              <FormattedMessage id="GmpMyProjects.proposals" values={{ count: proposals.length }} />
            </span>
          </div>
        ) : null}
      </section>

      {status === 'review' ? (
        <>
          <section className={css.successCard}>
            <h2 className={css.h2}>
              <FormattedMessage id="GmpProject.reviewTitle" />
            </h2>
            <p className={css.lead}>
              <FormattedMessage id="GmpProject.reviewText" />
            </p>
          </section>
          <InReview listing={listing} config={config} />
        </>
      ) : null}
      {status === 'hired' ? <Hired listing={listing} proposals={proposals} /> : null}
      {status === 'live' || status === 'closed' ? (
        <Proposals listing={listing} proposals={proposals} currentUser={currentUser} />
      ) : null}
      {status === 'draft' ? (
        <div className={css.empty}>
          <p className={css.muted}>
            <FormattedMessage id="GmpProject.draftText" />
          </p>
          <NamedLink
            name="EditListingPage"
            params={{
              id: listing.id.uuid,
              slug: createSlug(listing.attributes.title || 'project'),
              type: 'draft',
              tab: 'details',
            }}
            className={css.buttonPrimary}
          >
            <FormattedMessage id="GmpProject.finish" />
          </NamedLink>
        </div>
      ) : null}
      {projectInProgress ? <span className={css.visuallyHidden}>…</span> : null}
    </Frame>
  );
};
