import React, { useEffect, useState } from 'react';
import classNames from 'classnames';

import { useConfiguration } from '../../../context/configurationContext';
import { useIntl, FormattedMessage } from '../../../util/reactIntl';

import { NamedLink } from '../../../components';

import {
  AGENCY_SEARCH,
  CATEGORIES,
  Icon,
  ShieldIcon,
  serviceSearch,
} from '../../GmpPages/gmpShared';
import { AgencyCard, getServiceLabels, toAgency } from '../../GmpPages/GmpCards';
import css from './GmpHome.module.css';

export { AGENCY_SEARCH, CATEGORIES, Icon, ShieldIcon, serviceSearch };

// Global Marketplace home page. Copy lives in src/translations/en.json under "GmpHome.*",
// so it can be edited from Console > Marketplace texts without a code change.

const SectionHeader = ({ titleId, subtitleId, link }) => (
  <div className={css.sectionHeader}>
    <div>
      <h2 className={css.sectionTitle}>
        <FormattedMessage id={titleId} />
      </h2>
      {subtitleId ? (
        <p className={css.sectionSubtitle}>
          <FormattedMessage id={subtitleId} />
        </p>
      ) : null}
    </div>
    {link}
  </div>
);

// Cycles 0..count-1 every `ms`. Paused for people who prefer reduced motion.
const useCycle = (count, ms) => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (count < 2 || paused || typeof window === 'undefined') return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) return undefined;
    const t = window.setInterval(() => setActive(i => (i + 1) % count), ms);
    return () => window.clearInterval(t);
  }, [count, ms, paused]);
  return [active, setActive, setPaused];
};

// The highlighted words in the hero title rotate through "GmpHome.heroRotating" (separated by |).
const RotatingWord = ({ words }) => {
  const [active] = useCycle(words.length, 2800);
  return (
    <span className={css.rotator}>
      {words.map((w, i) => (
        <span
          key={w}
          className={classNames(css.heroAccent, css.rotatorWord, {
            [css.rotatorWordActive]: i === active,
          })}
          aria-hidden={i !== active}
        >
          {w}
        </span>
      ))}
    </span>
  );
};

const AVATAR_COLOURS = ['#2F7F72', '#13305E', '#C2410C'];
const initials = name =>
  (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');

const STEP_ICONS = [
  'M12 5v14M5 12h14',
  'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  'M20 6 9 17l-5-5',
];

// Right side of the hero. Live agency cards when there are approved listings,
// otherwise the three steps of how a match works. Cards take turns being highlighted.
const HeroSide = ({ agencies }) => {
  const cards = agencies.slice(0, 3);
  const count = cards.length > 0 ? cards.length : 3;
  const [active, setActive, setPaused] = useCycle(count, 3200);

  const cardProps = i => ({
    className: classNames(css.heroCard, {
      [css.heroCardOffset]: i === 1,
      [css.heroCardActive]: i === active,
    }),
    onMouseEnter: () => {
      setPaused(true);
      setActive(i);
    },
    onMouseLeave: () => setPaused(false),
  });

  return (
    <div className={css.heroSide}>
      <div className={css.heroSideLabel}>
        <span className={css.liveDot} />
        <FormattedMessage
          id={cards.length > 0 ? 'GmpHome.heroSideAgencies' : 'GmpHome.heroSideSteps'}
        />
      </div>
      {cards.length > 0
        ? cards.map((a, i) => (
            <NamedLink
              key={a.id}
              name="ListingPage"
              params={{ id: a.id, slug: a.slug }}
              {...cardProps(i)}
            >
              <span
                className={css.heroInitials}
                style={{ backgroundColor: AVATAR_COLOURS[i % AVATAR_COLOURS.length] }}
              >
                {initials(a.name)}
              </span>
              <div className={css.heroCardBody}>
                <div className={css.heroCardName}>
                  {a.name}
                  <ShieldIcon className={css.tealIcon} size={16} />
                </div>
                <div className={css.heroCardServices}>{a.services.slice(0, 3).join(' · ')}</div>
              </div>
              {a.location ? <div className={css.heroCardLocation}>{a.location}</div> : null}
            </NamedLink>
          ))
        : [1, 2, 3].map((n, i) => (
            <div key={n} {...cardProps(i)}>
              <span className={css.heroStepIcon}>
                <Icon path={STEP_ICONS[i]} size={22} />
              </span>
              <div className={css.heroCardBody}>
                <div className={css.heroCardName}>
                  <FormattedMessage id={`GmpHome.heroStep${n}Title`} />
                </div>
                <div className={css.heroCardServices}>
                  <FormattedMessage id={`GmpHome.heroStep${n}Text`} />
                </div>
              </div>
              <div className={css.heroStepTag}>
                <FormattedMessage id={`GmpHome.heroStep${n}Tag`} />
              </div>
            </div>
          ))}
      <div className={css.heroStats}>
        {[1, 2, 3].map(n => (
          <div key={n} className={css.heroStat}>
            <strong>
              <FormattedMessage id={`GmpHome.heroStat${n}Value`} />
            </strong>
            <span>
              <FormattedMessage id={`GmpHome.heroStat${n}Label`} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const Hero = ({ agencies, intl }) => {
  const rotating = intl
    .formatMessage({ id: 'GmpHome.heroRotating' })
    .split('|')
    .map(w => w.trim())
    .filter(Boolean);
  return (
    <section className={css.hero}>
      <div className={classNames(css.wrap, css.heroInner)}>
        <div className={css.heroMain}>
          <div className={css.heroBadge}>
            <ShieldIcon size={16} className={css.heroBadgeIcon} />
            <FormattedMessage id="GmpHome.heroBadge" />
          </div>
          <h1 className={css.heroTitle}>
            <FormattedMessage
              id="GmpHome.heroTitle"
              values={{
                accent: text =>
                  rotating.length > 1 ? (
                    <RotatingWord words={rotating} />
                  ) : (
                    <span className={css.heroAccent}>{text}</span>
                  ),
              }}
            />
          </h1>
          <p className={css.heroText}>
            <FormattedMessage id="GmpHome.heroText" />
          </p>
          <form className={css.heroSearch} action={AGENCY_SEARCH} method="get" role="search">
            <label htmlFor="gmp-hero-search" className={css.visuallyHidden}>
              <FormattedMessage id="GmpHome.searchLabel" />
            </label>
            <input
              id="gmp-hero-search"
              name="keywords"
              type="search"
              className={css.heroSearchInput}
              placeholder={intl.formatMessage({ id: 'GmpHome.searchPlaceholder' })}
            />
            <button type="submit" className={css.heroSearchButton}>
              <Icon path="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5" size={18} />
              <FormattedMessage id="GmpHome.searchButton" />
            </button>
          </form>
          <div className={css.popular}>
            <span>
              <FormattedMessage id="GmpHome.popular" />
            </span>
            {['digital_marketing', 'accounting', 'web_software_apps', 'ai_automation'].map(k => (
              <a key={k} href={serviceSearch(k)} className={css.popularChip}>
                {CATEGORIES.find(c => c.key === k).label}
              </a>
            ))}
          </div>
        </div>
        <HeroSide agencies={agencies} />
      </div>
    </section>
  );
};

const TrustedBy = () => {
  const names = [
    'Insight Software',
    'Equium Group',
    'Tribes.ai',
    'Shirin Group',
    'CANEI',
    'Generations Calgary',
    'Xola.com',
  ];
  return (
    <section className={css.trusted}>
      <div className={classNames(css.wrap, css.trustedInner)}>
        <h2 className={css.trustedLabel}>
          <FormattedMessage id="GmpHome.trustedBy" />
        </h2>
        {/* Names scroll in a loop: the list is repeated once so the loop has no gap.
            The repeat is hidden from screen readers. Hover pauses it. */}
        <div className={css.marquee}>
          <ul className={css.marqueeTrack}>
            {names.concat(names).map((n, i) => (
              <li
                key={`${n}-${i}`}
                className={css.trustedName}
                aria-hidden={i >= names.length ? 'true' : undefined}
              >
                {n}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

const Categories = ({ counts, labels }) => (
  <section className={classNames(css.wrap, css.section)}>
    <SectionHeader
      titleId="GmpHome.categoriesTitle"
      subtitleId="GmpHome.categoriesSubtitle"
      link={
        <NamedLink name="CMSPage" params={{ pageId: 'services' }} className={css.sectionLink}>
          <FormattedMessage id="GmpHome.categoriesLink" />
        </NamedLink>
      }
    />
    <div className={css.categoryGrid}>
      {CATEGORIES.map((c, i) => (
        <a key={c.key} href={serviceSearch(c.key)} className={css.categoryCard}>
          <span className={classNames(css.categoryIcon, { [css.categoryIconTeal]: i % 2 === 1 })}>
            <Icon path={c.icon} />
          </span>
          <span className={css.categoryName}>{labels[c.key] || c.label}</span>
          <span className={css.categoryCount}>
            <FormattedMessage id="GmpHome.providerCount" values={{ count: counts[c.key] || 0 }} />
          </span>
        </a>
      ))}
    </div>
  </section>
);

const FeaturedAgencies = ({ agencies }) => (
  <section className={classNames(css.wrap, css.section)}>
    <SectionHeader
      titleId="GmpHome.featuredTitle"
      subtitleId="GmpHome.featuredSubtitle"
      link={
        <a href={AGENCY_SEARCH} className={css.sectionLink}>
          <FormattedMessage id="GmpHome.featuredLink" values={{ count: agencies.length }} />
        </a>
      }
    />
    {agencies.length === 0 ? (
      <div className={css.emptyState}>
        <FormattedMessage id="GmpHome.featuredEmpty" />
      </div>
    ) : (
      <div className={css.agencyGrid}>
        {agencies.slice(0, 6).map(a => (
          <AgencyCard key={a.id} agency={a} />
        ))}
      </div>
    )}
  </section>
);

const HowItWorks = () => {
  const [tab, setTab] = useState('biz');
  const steps = [1, 2, 3, 4];
  const prefix = tab === 'biz' ? 'GmpHome.bizStep' : 'GmpHome.talentStep';
  return (
    <section className={css.howBand}>
      <div className={classNames(css.wrap, css.section)}>
        <div className={css.centerHeader}>
          <h2 className={css.sectionTitle}>
            <FormattedMessage id="GmpHome.howTitle" />
          </h2>
          <div className={css.tabs} role="tablist">
            {[['biz', 'GmpHome.howTabBusinesses'], ['talent', 'GmpHome.howTabTalent']].map(
              ([id, msg]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={classNames(css.tab, { [css.tabActive]: tab === id })}
                  onClick={() => setTab(id)}
                >
                  <FormattedMessage id={msg} />
                </button>
              )
            )}
          </div>
        </div>
        <ol className={css.stepGrid}>
          {steps.map(n => (
            <li key={n} className={css.step}>
              <span className={css.stepNumber}>{n}</span>
              <h3 className={css.stepTitle}>
                <FormattedMessage id={`${prefix}${n}Title`} />
              </h3>
              <p className={css.stepText}>
                <FormattedMessage id={`${prefix}${n}Text`} />
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

const EngagementModels = () => {
  const models = [
    ['fixed', 'M3 4h18v16H3zM8 2v4M16 2v4M3 10h18'],
    ['hourly', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'],
    ['staff', 'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M19 8v6M16 11h6'],
  ];
  return (
    <section className={classNames(css.wrap, css.section)}>
      <div className={css.centerHeader}>
        <h2 className={css.sectionTitle}>
          <FormattedMessage id="GmpHome.modelsTitle" />
        </h2>
        <p className={css.sectionSubtitle}>
          <FormattedMessage id="GmpHome.modelsSubtitle" />
        </p>
      </div>
      <div className={css.threeGrid}>
        {models.map(([id, icon]) => (
          <div key={id} className={css.infoCard}>
            <Icon path={icon} size={28} className={css.tealIcon} />
            <h3 className={css.infoTitle}>
              <FormattedMessage id={`GmpHome.model.${id}.title`} />
            </h3>
            <p className={css.infoText}>
              <FormattedMessage id={`GmpHome.model.${id}.text`} />
            </p>
          </div>
        ))}
      </div>
      <div className={css.centerCta}>
        <NamedLink name="NewListingPage" className={css.primaryButton}>
          <FormattedMessage id="GmpHome.postProject" />
        </NamedLink>
      </div>
    </section>
  );
};

const Results = () => (
  <section className={classNames(css.wrap, css.section)}>
    <div className={css.centerHeader}>
      <h2 className={css.sectionTitle}>
        <FormattedMessage id="GmpHome.resultsTitle" />
      </h2>
    </div>
    <div className={css.threeGrid}>
      {[1, 2, 3].map(n => (
        <div key={n} className={css.resultCard}>
          <span className={css.resultFigure}>
            <FormattedMessage id={`GmpHome.result${n}Figure`} />
          </span>
          <span className={css.resultText}>
            <FormattedMessage id={`GmpHome.result${n}Text`} />
          </span>
        </div>
      ))}
    </div>
  </section>
);

const WhyGmp = () => (
  <section className={classNames(css.wrap, css.section)}>
    <div className={css.fourGrid}>
      {[1, 2, 3, 4].map(n => (
        <div key={n}>
          <h3 className={css.whyTitle}>
            <FormattedMessage id={`GmpHome.why${n}Title`} />
          </h3>
          <p className={css.infoText}>
            <FormattedMessage id={`GmpHome.why${n}Text`} />
          </p>
        </div>
      ))}
    </div>
  </section>
);

const CtaBand = () => (
  <section className={classNames(css.wrap, css.ctaSection)}>
    <div className={css.ctaBand}>
      <div className={css.ctaText}>
        <h2 className={css.ctaTitle}>
          <FormattedMessage id="GmpHome.ctaTitle" />
        </h2>
        <p className={css.ctaBody}>
          <FormattedMessage id="GmpHome.ctaText" />
        </p>
      </div>
      <div className={css.ctaButtons}>
        <NamedLink name="NewListingPage" className={css.whiteButton}>
          <FormattedMessage id="GmpHome.postProject" />
        </NamedLink>
        <a href="mailto:mohsin.amir@globalmarketplaceconnect.com" className={css.outlineButton}>
          <FormattedMessage id="GmpHome.emailUs" />
        </a>
      </div>
    </div>
  </section>
);

/**
 * Global Marketplace home page content (everything between the top bar and the footer).
 *
 * @component
 * @param {Object} props
 * @param {Array<Object>} props.agencyListings listing entities of type agency-services, with author
 * @returns {JSX.Element}
 */
const GmpHome = props => {
  const { agencyListings = [] } = props;
  const intl = useIntl();
  const config = useConfiguration();

  const serviceLabels = getServiceLabels(config);
  const categoryLabels = {};

  const listings = agencyListings.filter(l => l?.attributes && !l.attributes.deleted);
  const agencies = listings.map(l => toAgency(l, serviceLabels));
  const counts = listings.reduce((acc, l) => {
    (l.attributes.publicData?.services || []).forEach(k => {
      acc[k] = (acc[k] || 0) + 1;
    });
    return acc;
  }, {});

  return (
    <div className={css.root}>
      <Hero agencies={agencies} intl={intl} />
      <TrustedBy />
      <Categories counts={counts} labels={categoryLabels} />
      <FeaturedAgencies agencies={agencies} />
      <HowItWorks />
      <EngagementModels />
      <Results />
      <WhyGmp />
      <CtaBand />
    </div>
  );
};

export default GmpHome;
