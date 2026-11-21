import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { createSlug } from '../../util/urlHelpers';
import { ensureCurrentUser } from '../../util/data';
import { getMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { useConfiguration } from '../../context/configurationContext';

import { NamedLink, NamedRedirect } from '../../components';
import { COUNTRY_LABELS } from '../GmpPages/gmpShared';
import { getProjectAccess } from '../GmpSearch/GmpBrowseProjects';

import {
  Check,
  Frame,
  getOwnListings,
  personName,
  projectFacts,
  proposalText,
} from './GmpProjectsPages';
import { saveProviderChecklist } from './GmpProjects.duck';
import css from './GmpProjects.module.css';

// Global Marketplace agency and freelancer journey: welcome after approval, My proposals,
// the project page providers see, and the "hired" panel in a conversation.

const NEW_PROFILE = { search: '?listingType=agency-services' };
const BROWSE_PROJECTS = {
  name: 'SearchPageWithListingType',
  params: { listingType: 'project-request' },
};

const txEntities = (state, ids) =>
  getMarketplaceEntities(state, (ids || []).map(id => ({ id, type: 'transaction' })));

const userTypeOf = user => user?.attributes?.profile?.publicData?.userType;

const profileLink = profile =>
  profile
    ? {
        name: 'EditListingPage',
        params: {
          id: profile.id.uuid,
          slug: createSlug(profile.attributes.title || 'profile'),
          type: profile.attributes.state === 'draft' ? 'draft' : 'edit',
          tab: 'details',
        },
      }
    : { name: 'NewListingPage', to: NEW_PROFILE };

/**
 * Status of a proposal for the provider: hired, not selected (someone else hired or the
 * project closed) or sent. Shortlisting is private to the business, so it never shows.
 */
export const proposalStatus = tx => {
  const listing = tx?.listing;
  const hired = listing?.attributes?.publicData?.gmp_hired;
  if (hired?.transactionId === tx?.id?.uuid) return 'hired';
  if (hired || listing?.attributes?.state === 'closed') return 'closed';
  return 'sent';
};

// ================ Welcome ================ //

export const ProviderWelcome = ({ currentUser }) => {
  const intl = useIntl();
  const { profileIds, proposalTxIds } = useSelector(state => state.GmpProjects);
  const profiles = useSelector(state => getOwnListings(state, profileIds));
  const profile = profiles[0];
  const kind = userTypeOf(currentUser) === 'freelancer' ? 'freelancer' : 'agency';
  const name = currentUser.attributes.profile?.displayName || '';
  const pending = currentUser.attributes.state === 'pendingApproval';

  if (pending) {
    return (
      <Frame title={intl.formatMessage({ id: 'GmpProvider.pageTitle' })}>
        <section className={css.successCard}>
          <span className={css.label}>
            <FormattedMessage id="GmpProvider.pendingLabel" />
          </span>
          <h1 className={css.h1}>
            <FormattedMessage id="GmpProvider.pendingTitle" />
          </h1>
          <p className={css.lead}>
            <FormattedMessage id="GmpProvider.pendingText" />
          </p>
        </section>
        <section className={css.card}>
          <h2 className={css.h2}>
            <FormattedMessage id="GmpProvider.pendingListTitle" />
          </h2>
          <ol className={css.timeline}>
            {['assessment', 'interview', 'privacy', 'decision'].map((k, i) => (
              <li key={k} className={css.timelineItem}>
                <span className={classNames(css.timelineDot, { [css.timelineDotNow]: i === 0 })}>
                  {i + 1}
                </span>
                <span className={css.taskText}>
                  <strong>
                    <FormattedMessage id={`GmpProvider.pending.${k}.title`} />
                  </strong>
                  <span>
                    <FormattedMessage id={`GmpProvider.pending.${k}.text`} />
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </Frame>
    );
  }

  const profileState = profile?.attributes?.state;
  const pd = profile?.attributes?.publicData || {};
  const tasks = [
    { key: 'screening', done: true },
    {
      key: 'profile',
      done: profileState === 'published' || profileState === 'pendingApproval',
      link: profileLink(profile),
    },
    { key: 'work', done: !!(pd.past_work || pd.portfolio_url), link: profileLink(profile) },
    { key: 'proposal', done: proposalTxIds.length > 0, link: BROWSE_PROJECTS },
  ];
  const doneCount = tasks.filter(t => t.done).length;
  const nextKey = tasks.find(t => !t.done)?.key;

  return (
    <Frame title={intl.formatMessage({ id: 'GmpProvider.pageTitle' })}>
      <section className={css.hiredBanner}>
        <span className={css.hiredIcon}>
          <Check />
        </span>
        <span className={css.hiredText}>
          <strong>
            <FormattedMessage id="GmpProvider.approvedTitle" values={{ name }} />
          </strong>
          <span>
            <FormattedMessage id="GmpProvider.approvedText" />
          </span>
        </span>
        <NamedLink {...profileLink(profile)} className={css.mintButton}>
          <FormattedMessage id={profile ? 'GmpProvider.editProfile' : 'GmpProvider.buildProfile'} />
        </NamedLink>
      </section>

      <div className={css.twoCols}>
        <section className={css.card} aria-labelledby="gmp-ready">
          <div className={css.cardHeadRow}>
            <h2 id="gmp-ready" className={css.h2}>
              <FormattedMessage id="GmpProvider.readyTitle" />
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
                    <FormattedMessage id={`GmpProvider.task.${t.key}.title`} values={{ kind }} />
                  </strong>
                  <span>
                    <FormattedMessage id={`GmpProvider.task.${t.key}.text`} />
                  </span>
                </span>
                {!t.done && t.link ? (
                  <NamedLink
                    {...t.link}
                    className={t.key === nextKey ? css.buttonPrimary : css.buttonOutline}
                  >
                    <FormattedMessage id={`GmpProvider.task.${t.key}.cta`} />
                  </NamedLink>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
        <aside className={css.sideStack}>
          <section className={css.card} aria-labelledby="gmp-win">
            <h2 id="gmp-win" className={css.h2}>
              <FormattedMessage id="GmpProvider.howTitle" />
            </h2>
            <ol className={css.timeline}>
              {[1, 2, 3, 4].map(n => (
                <li key={n} className={css.timelineItem}>
                  <span className={css.timelineDot}>{n}</span>
                  <span className={css.taskText}>
                    <strong>
                      <FormattedMessage id={`GmpProvider.how${n}Title`} />
                    </strong>
                    <span>
                      <FormattedMessage id={`GmpProvider.how${n}Text`} />
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <NamedLink name="GmpMyProposalsPage" className={css.linkCard}>
            <FormattedMessage id="GmpProvider.toProposals" />
            <span aria-hidden="true">→</span>
          </NamedLink>
        </aside>
      </div>
    </Frame>
  );
};

// ================ My proposals ================ //

const STATUS_BADGE = { sent: 'live', hired: 'hired', closed: 'closed', enquiry: 'review' };

export const GmpMyProposalsPage = () => {
  const intl = useIntl();
  const { proposalTxIds, enquiryTxIds, providerInProgress } = useSelector(
    state => state.GmpProjects
  );
  const proposals = useSelector(state => txEntities(state, proposalTxIds));
  const enquiries = useSelector(state => txEntities(state, enquiryTxIds));
  const [tab, setTab] = useState('active');

  const rows = proposals
    .map(tx => ({
      tx,
      kind: 'proposal',
      status: proposalStatus(tx),
      other: tx.provider,
      route: 'OrderDetailsPage',
    }))
    .concat(
      enquiries.map(tx => ({
        tx,
        kind: 'enquiry',
        status: 'enquiry',
        other: tx.customer,
        route: 'SaleDetailsPage',
      }))
    )
    .sort((a, b) => new Date(b.tx.attributes.createdAt) - new Date(a.tx.attributes.createdAt));

  const groupOf = r =>
    r.status === 'hired' ? 'hired' : r.status === 'closed' ? 'closed' : 'active';
  const counts = {
    active: rows.filter(r => groupOf(r) === 'active').length,
    hired: rows.filter(r => groupOf(r) === 'hired').length,
    closed: rows.filter(r => groupOf(r) === 'closed').length,
    all: rows.length,
  };
  const visible = tab === 'all' ? rows : rows.filter(r => groupOf(r) === tab);

  const stats = [
    ['sent', proposals.length],
    ['enquiries', enquiries.length],
    ['hired', counts.hired],
  ];

  return (
    <Frame title={intl.formatMessage({ id: 'GmpProposals.pageTitle' })}>
      <header className={css.headRow}>
        <h1 className={css.h1}>
          <FormattedMessage id="GmpProposals.title" />
        </h1>
        <NamedLink {...BROWSE_PROJECTS} className={css.buttonPrimary}>
          <FormattedMessage id="GmpProposals.browse" />
        </NamedLink>
      </header>
      <div className={css.statGrid}>
        {stats.map(([k, v]) => (
          <div key={k} className={css.statCard}>
            <strong>{v}</strong>
            <span>
              <FormattedMessage id={`GmpProposals.stat.${k}`} />
            </span>
          </div>
        ))}
      </div>
      <div
        className={css.tabs}
        role="tablist"
        aria-label={intl.formatMessage({ id: 'GmpProposals.title' })}
      >
        {['active', 'hired', 'closed', 'all'].map(k => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k ? 'true' : 'false'}
            className={tab === k ? css.tabOn : css.tab}
            onClick={() => setTab(k)}
          >
            <FormattedMessage id={`GmpProposals.tab.${k}`} values={{ count: counts[k] }} />
          </button>
        ))}
      </div>

      {providerInProgress && rows.length === 0 ? (
        <p className={css.muted}>
          <FormattedMessage id="GmpProposals.loading" />
        </p>
      ) : null}
      {!providerInProgress && visible.length === 0 ? (
        <div className={css.empty}>
          <p className={css.muted}>
            <FormattedMessage id={rows.length ? 'GmpProposals.emptyTab' : 'GmpProposals.empty'} />
          </p>
          {rows.length ? null : (
            <NamedLink {...BROWSE_PROJECTS} className={css.buttonPrimary}>
              <FormattedMessage id="GmpProposals.browse" />
            </NamedLink>
          )}
        </div>
      ) : null}

      <div className={css.projectList}>
        {visible.map(({ tx, kind, status, other, route }) => {
          const { company, contact } = personName(other);
          const country = COUNTRY_LABELS[(other?.attributes?.profile?.publicData?.country)] || null;
          const pd = tx.attributes.protectedData || {};
          const excerpt = kind === 'proposal' ? proposalText(tx) : pd.customer_project_brief || '';
          return (
            <NamedLink
              key={tx.id.uuid}
              name={route}
              params={{ id: tx.id.uuid }}
              className={css.projectRow}
            >
              <span className={css.projectRowMain}>
                <span className={css.projectHeadMeta}>
                  <span className={classNames(css.badge, css[`badge_${STATUS_BADGE[status]}`])}>
                    <FormattedMessage id={`GmpProposals.status.${status}`} />
                  </span>
                  <span className={css.badge}>
                    <FormattedMessage id={`GmpProposals.kind.${kind}`} />
                  </span>
                  <span className={css.muted}>
                    {intl.formatDate(tx.attributes.createdAt, { day: 'numeric', month: 'short' })}
                  </span>
                </span>
                <strong className={css.projectRowTitle}>{tx.listing?.attributes?.title}</strong>
                <span className={css.muted}>
                  {[contact && contact !== company ? contact : null, company, country]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {excerpt ? <span className={css.excerpt}>{excerpt}</span> : null}
              </span>
              <span className={css.buttonOutline}>
                <FormattedMessage id="GmpProposals.open" />
              </span>
            </NamedLink>
          );
        })}
      </div>
      <p className={css.muted}>
        <FormattedMessage id="GmpProposals.privacyNote" />
      </p>
    </Frame>
  );
};

// ================ Project page for providers ================ //

const userFieldLabel = (config, key, value) => {
  const field = (config?.user?.userFields || []).find(f => f.key === key);
  return (field?.enumOptions || []).find(o => o.option === value)?.label || null;
};

/**
 * What an agency or freelancer sees on a project page (project-request listing). Only
 * approved providers see the brief; the business that owns it goes to its project page.
 */
export const GmpProjectListing = props => {
  const { listing, currentUser: rawUser, isOwnListing, onSendProposal } = props;
  const intl = useIntl();
  const config = useConfiguration();
  const currentUser = rawUser?.id ? ensureCurrentUser(rawUser) : null;

  if (isOwnListing) {
    return <NamedRedirect name="GmpProjectPage" params={{ id: listing.id.uuid }} />;
  }

  const access = getProjectAccess(currentUser);
  const { title, description, publicData = {}, state, createdAt } = listing.attributes;
  const author = listing.author;
  const { company, contact } = personName(author);
  const apd = author?.attributes?.profile?.publicData || {};
  const isOpen = state === 'published' && !publicData.gmp_hired;
  const skills = String(publicData.skills_required || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  if (access !== 'allowed') {
    const key = access === 'pending' ? 'pending' : access === 'business' ? 'business' : 'anonymous';
    return (
      <Frame title={intl.formatMessage({ id: 'GmpProjects.title' })}>
        <section className={css.card}>
          <h1 className={css.h1Small}>
            <FormattedMessage id={`GmpProjects.gate.${key}.title`} />
          </h1>
          <p className={css.lead}>
            <FormattedMessage id={`GmpProjects.gate.${key}.text`} />
          </p>
          {key === 'anonymous' ? (
            <NamedLink name="LoginPage" className={css.buttonPrimary}>
              <FormattedMessage id="GmpProjects.gate.logIn" />
            </NamedLink>
          ) : null}
        </section>
      </Frame>
    );
  }

  return (
    <Frame title={title}>
      <nav
        className={css.breadcrumb}
        aria-label={intl.formatMessage({ id: 'GmpFindTalent.breadcrumb' })}
      >
        <NamedLink {...BROWSE_PROJECTS}>
          <FormattedMessage id="GmpProjects.crumb" />
        </NamedLink>
        {' / '}
        <span>{title}</span>
      </nav>
      <div className={css.twoColsWide}>
        <article className={css.card}>
          <div className={css.projectHeadMeta}>
            <span className={classNames(css.badge, css.badge_live)}>
              {projectFacts(listing, config)[0] || <FormattedMessage id="GmpProjects.title" />}
            </span>
            {createdAt ? (
              <span className={css.muted}>
                <FormattedMessage
                  id="GmpProjects.posted"
                  values={{
                    days: Math.max(
                      0,
                      Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000)
                    ),
                  }}
                />
              </span>
            ) : null}
          </div>
          <h1 className={css.h1Small}>{title}</h1>
          <div className={css.factGrid}>
            {[
              ['budget', publicData.budget],
              ['duration', projectFacts(listing, config)[2] || projectFacts(listing, config)[1]],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className={css.factBox}>
                  <span>
                    <FormattedMessage id={`GmpProjects.${k}`} />
                  </span>
                  <strong>{v}</strong>
                </div>
              ))}
          </div>
          <section className={css.briefSection}>
            <h2 className={css.label}>
              <FormattedMessage id="GmpProjectView.brief" />
            </h2>
            <p className={css.briefText}>{description}</p>
          </section>
          {skills.length > 0 ? (
            <section className={css.briefSection}>
              <h2 className={css.label}>
                <FormattedMessage id="GmpProjectView.skills" />
              </h2>
              <div className={css.chipRow}>
                {skills.map(s => (
                  <span key={s} className={css.chip}>
                    {s}
                  </span>
                ))}
              </div>
            </section>
          ) : null}
        </article>

        <aside className={css.sideStack}>
          <section className={css.card}>
            {isOpen ? (
              <button type="button" className={css.buttonPrimaryLarge} onClick={onSendProposal}>
                <FormattedMessage id="GmpProjectView.sendProposal" />
              </button>
            ) : (
              <p className={css.muted}>
                <FormattedMessage id="GmpProjectView.closed" />
              </p>
            )}
            <p className={css.muted}>
              <FormattedMessage id="GmpProjectView.proposalHint" />
            </p>
          </section>
          <section className={css.card}>
            <span className={css.label}>
              <FormattedMessage id="GmpProjectView.client" />
            </span>
            <strong className={css.clientName}>{company}</strong>
            {contact && contact !== company ? <span className={css.muted}>{contact}</span> : null}
            <dl className={css.clientFacts}>
              {[
                ['country', COUNTRY_LABELS[apd.country]],
                ['size', userFieldLabel(config, 'company_size', apd.company_size)],
                ['industry', apd.industry],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <React.Fragment key={k}>
                    <dt>
                      <FormattedMessage id={`GmpProjectView.client.${k}`} />
                    </dt>
                    <dd>{v}</dd>
                  </React.Fragment>
                ))}
            </dl>
            <span className={css.tealText}>
              <FormattedMessage id="GmpProjectView.checked" />
            </span>
          </section>
        </aside>
      </div>
    </Frame>
  );
};

// ================ Hired panel in a conversation ================ //

const PROVIDER_CHECKLIST = ['contract', 'kickoff', 'access', 'invoicing'];

/**
 * Shown at the top of a conversation on a project once the business has hired. The hired
 * agency or freelancer gets a "Before you start" list; the business gets a link back to the
 * project. Nothing shows for other conversations.
 */
export const GmpHiredPanel = props => {
  const { transaction, currentUser: rawUser } = props;
  const dispatch = useDispatch();
  const currentUser = ensureCurrentUser(rawUser);
  const listing = transaction?.listing;
  const hired = listing?.attributes?.publicData?.gmp_hired;
  const txId = transaction?.id?.uuid;
  const stored = currentUser.attributes.profile?.privateData?.gmp_tx_checklist || {};
  const [done, setDone] = useState(stored[txId] || []);

  if (!hired || hired.transactionId !== txId) return null;
  const isHiredProvider = transaction.customer?.id?.uuid === currentUser.id?.uuid;
  const { company, contact } = personName(transaction.provider);

  const toggle = k => {
    const next = done.includes(k) ? done.filter(x => x !== k) : done.concat([k]);
    setDone(next);
    dispatch(saveProviderChecklist({ txId, done: next, current: stored }));
  };

  if (!isHiredProvider) {
    return (
      <div className={css.hiredStrip}>
        <FormattedMessage id="GmpHired.businessText" values={{ name: hired.name }} />
        <NamedLink name="GmpProjectPage" params={{ id: listing.id.uuid }}>
          <FormattedMessage id="GmpHired.openProject" />
        </NamedLink>
      </div>
    );
  }

  return (
    <section className={css.hiredPanel}>
      <div className={css.hiredBanner}>
        <span className={css.hiredIcon}>
          <Check />
        </span>
        <span className={css.hiredText}>
          <strong>
            <FormattedMessage id="GmpHired.title" values={{ company }} />
          </strong>
          <span>
            {[contact && contact !== company ? contact : null, listing.attributes.title]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      </div>
      <div className={css.card}>
        <div className={css.cardHeadRow}>
          <h2 className={css.h2}>
            <FormattedMessage id="GmpHired.startTitle" />
          </h2>
          <span className={css.tealText}>
            <FormattedMessage
              id="GmpWelcome.done"
              values={{ done: done.length, total: PROVIDER_CHECKLIST.length }}
            />
          </span>
        </div>
        <ul className={css.taskList}>
          {PROVIDER_CHECKLIST.map(k => {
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
                      <FormattedMessage id={`GmpHired.check.${k}.title`} />
                    </strong>
                    <span>
                      <FormattedMessage id={`GmpHired.check.${k}.text`} values={{ company }} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};
