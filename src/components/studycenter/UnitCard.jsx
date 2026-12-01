import React from "react";
import { Link } from "react-router-dom";

const MailIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);

const ExtIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
  </svg>
);

const PersonIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-4a3 3 0 11-3-3" />
  </svg>
);

const ArrowIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
);

function ContactBox({ unit }) {
  return (
    <div className="sc-contact">
      {unit.email && (
        <div className="sc-contact__row">
          <MailIcon />
          <a className="sc-contact__mono sc-contact__email" href={`mailto:${unit.email}`}>
            {unit.email}
          </a>
        </div>
      )}
      {unit.url && (
        <div className="sc-contact__row">
          <ExtIcon />
          <a
            className="sc-contact__mono sc-contact__link"
            href={unit.url.toLowerCase().startsWith("http") ? unit.url : `https://${unit.url}`}
            target="_blank"
            rel="noreferrer"
          >
            {unit.url}
          </a>
        </div>
      )}
      {unit.kepala && (
        <div className="sc-contact__row">
          <PersonIcon />
          <span className="sc-contact__text">Kepala: {unit.kepala}</span>
        </div>
      )}
    </div>
  );
}

export default function UnitCard({ unit, featured = false }) {
  return (
    <article className={`sc-card ${featured ? "sc-card--featured" : "sc-card--compact"}`}>
      <h3 className="sc-card__title">
        {featured
          ? unit.title
          : <Link to={`/study-center/${unit.id}`}>{unit.title}</Link>}
      </h3>
      <p className="sc-card__faculty">{unit.facultyFull}</p>

      {featured && (
        <div className="sc-stats">
          <div className="sc-stat">
            <p className="sc-stat__value">{unit.stats.members}</p>
            <p className="sc-stat__label">Members</p>
          </div>
          <div className="sc-stat">
            <p className="sc-stat__value">{unit.stats.publications}</p>
            <p className="sc-stat__label">Publications</p>
          </div>
          <div className="sc-stat">
            <p className="sc-stat__value">{unit.stats.projects}</p>
            <p className="sc-stat__label">Projects</p>
          </div>
        </div>
      )}

      <ContactBox unit={unit} />

      {featured && unit.members?.length > 0 && (
        <div className="sc-members">
          <p className="sc-members-label">Members &amp; Principal Investigators</p>
          <div className="sc-chips">
            {unit.members.slice(0, 5).map((name) => (
              <span className="sc-chip" key={name}>{name}</span>
            ))}
            {(unit.moreCount || unit.members.length > 5) && (
              <span className="sc-chip sc-chip--more">
                +{unit.moreCount || unit.members.length - 5} more
              </span>
            )}
          </div>
        </div>
      )}

      {featured && (
        <Link to={`/study-center/${unit.id}`} className="sc-cta">
          View Unit Profile
          <ArrowIcon />
        </Link>
      )}
    </article>
  );
}
