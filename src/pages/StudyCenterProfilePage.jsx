import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import UnitMemberCard from "../components/studycenter/UnitMemberCard";
import { units as studyCenterUnits } from "../data/studyCenterData";
import "../styles/pages/study-center.css";

const BackIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
  </svg>
);

const BuildingIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
);

const SendIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
  </svg>
);

const MailIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);

const LinkIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
);

const PersonIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-4a3 3 0 11-3-3" />
  </svg>
);

const MembersIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-4a3 3 0 11-3-3" />
  </svg>
);

export default function StudyCenterProfilePage() {
  const { id } = useParams();
  const [topicsExpanded, setTopicsExpanded] = useState(false);
  const unit = useMemo(() => {
    const center = studyCenterUnits.find((item) => String(item.id) === id);
    if (!center) return null;

    return {
      ...center,
      name: center.title,
      institution: center.facultyFull || "",
      website: center.detailUrl || center.url || "",
      head_name: center.kepalaFull || center.kepala || "",
      head_email: center.detailEmail || center.email || "",
      publication_count: Number(center.stats?.publications ?? center.pubs) || 0,
      project_count: Number(center.stats?.projects ?? center.projects) || 0,
      publication_year_range: center.pubYears || [],
      project_year_range: center.projYears || [],
      sdgs: center.sdgIds || [],
      members: (center.members || []).map((member) => ({
        ...member,
        full_name: member.full_name || member.name || "",
        name: member.name || member.full_name || "",
        role: member.role || String(member.academic_rank || "Researcher").replace(/_/g, " "),
        hindex: Number(member.hindex ?? member.h_index ?? 0),
        department: member.department || member.institution || center.facultyFull || "",
      })),
    };
  }, [id]);

  const members = unit?.members || [];
  const sdgs = useMemo(() => {
    const raw = unit?.sdgs || unit?.sdgIds || unit?.sdg_ids || [];
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.map((sdg) => {
      if (typeof sdg === "object" && sdg !== null) {
        return Number(sdg.num ?? sdg.id ?? sdg.sdg_id);
      }
      return Number(sdg);
    }).filter((goal) => Number.isInteger(goal) && goal >= 1 && goal <= 17))];
  }, [unit]);
  const topics = useMemo(() => {
    const raw = unit?.researchTopics || unit?.research_topics || [];
    if (!Array.isArray(raw)) return [];
    return raw.map((topic) => typeof topic === "string"
      ? { title: topic, description: "" }
      : {
        title: topic.title || topic.name || topic.topic || "",
        description: topic.description || topic.desc || "",
      }).filter((topic) => topic.title);
  }, [unit]);
  const trendData = {
    publications: Array.isArray(unit?.publication_trend) ? unit.publication_trend : [],
    projects: Array.isArray(unit?.project_trend) ? unit.project_trend : [],
  };
  const websiteUrl = unit?.website
    ? (unit.website.toLowerCase().startsWith("http") ? unit.website : `https://${unit.website}`)
    : "";

  if (!unit) {
    return (
      <div className="page-container py-12 text-center">
        <p role="alert" className="mb-4 text-red-600">Pusat studi tidak ditemukan.</p>
        <Link to="/study-center" className="scp-back">
          <BackIcon />
          Back to Study Center
        </Link>
      </div>
    );
  }

  return (
    <div className="page-root">
      <div className="page-container">
        <div className="scp-topbar">
          <Link to="/study-center" className="scp-back">
            <BackIcon />
            Back to Study Center
          </Link>
        </div>
        {/* Header card */}
        <div className="scp-header">
          <div className="scp-header__row">
            <div className="scp-header__id">
              <div className="scp-header__icon">
                <BuildingIcon />
              </div>
              <div>
                <h1 className="scp-header__title">{unit.name}</h1>
                {unit.institution && (
                  <p className="scp-header__faculty">{unit.institution}</p>
                )}
              </div>
            </div>
            <a
              className="scp-contact-btn"
              href={unit.head_email ? `mailto:${unit.head_email}` : (websiteUrl || undefined)}
            >
              <SendIcon />
              Contact Unit Administration
            </a>
          </div>

          {unit.description && <p className="mt-4 text-sm leading-relaxed text-slate-600">{unit.description}</p>}

          <div className="scp-header__bar">
            {unit.head_email && (
              <span className="scp-bar-item">
                <MailIcon />
                <span className="scp-bar-link">{unit.head_email}</span>
              </span>
            )}
            {unit.website && (
              <span className="scp-bar-item">
                <LinkIcon />
                <a className="scp-bar-link" href={websiteUrl} target="_blank" rel="noreferrer">
                  {unit.website}
                </a>
              </span>
            )}
            {unit.head_name && (
              <span className="scp-bar-item scp-bar-item--person">
                <PersonIcon />
                <span className="scp-bar-text">Kepala Pusat Studi: {unit.head_name}</span>
              </span>
            )}
          </div>
        </div>

        {/* Stat cards */}
        <div className="scp-stats">
          {[
            { key: "publications", label: "Publications", value: unit.publication_count, years: unit.publication_year_range },
            { key: "projects", label: "Projects", value: unit.project_count, years: unit.project_year_range },
          ].map((stat) => (
          <div className={`scp-stat scp-stat--${stat.key === "publications" ? "pubs" : "projects"}`} key={stat.key}>
            <p className="scp-stat__label">{stat.label}</p>
            <p className="scp-stat__value">{Number(stat.value || 0).toLocaleString()}</p>
            {trendData[stat.key].length > 1 && (
              <div className="scp-stat__chart">
                <svg viewBox="0 0 400 72" role="img" aria-label={`${stat.label} trend`}>
                  <polyline
                    points={trendData[stat.key].map((point, index) => {
                      const x = index * (400 / (trendData[stat.key].length - 1));
                      const max = Math.max(...trendData[stat.key].map((item) => Number(item.value ?? item) || 0), 1);
                      const y = 64 - ((Number(point.value ?? point) || 0) / max) * 56;
                      return `${x},${y}`;
                    }).join(" ")}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            )}
            {Array.isArray(stat.years) && stat.years.length >= 2 && (
              <div className="scp-stat__years">
                <span>{stat.years[0]}</span><span>{stat.years[stat.years.length - 1]}</span>
              </div>
            )}
          </div>
          ))}
        </div>

        <section className="scp-sdg">
          <h2 className="scp-sdg__header">
            <span aria-hidden="true">◎</span>
            Sustainable Development Goals (SDG) Alignment
          </h2>
          {sdgs.length > 0 ? (
            <div className="scp-sdg__grid">
              {sdgs.map((goal) => (
                <img
                  key={goal}
                  src={`/sdg-image/GOAL${goal}.png`}
                  alt={`Sustainable Development Goal ${goal}`}
                  loading="lazy"
                />
              ))}
            </div>
          ) : (
            <p className="scp-empty">Belum ada SDG yang dipetakan untuk pusat studi ini.</p>
          )}
        </section>

        <section className="scp-topics-section">
          <div className="scp-section-header">
            <h2 className="scp-section-title">
              <span aria-hidden="true">✣</span>
              Research Topics
            </h2>
            {topics.length > 3 && (
              <button
                type="button"
                className="scp-link"
                onClick={() => setTopicsExpanded((expanded) => !expanded)}
              >
                {topicsExpanded ? "Show Less" : "Show More"}
              </button>
            )}
          </div>
          {topics.length > 0 ? (
            <div className="scp-topics">
              {topics.slice(0, topicsExpanded ? topics.length : 3).map((topic, index) => (
                <article className="scp-topic" key={`${topic.title}-${index}`}>
                  <h3 className="scp-topic__title">{topic.title}</h3>
                  {topic.description && <p className="scp-topic__desc">{topic.description}</p>}
                </article>
              ))}
            </div>
          ) : (
            <p className="scp-empty">Belum ada topik penelitian yang terdaftar.</p>
          )}
        </section>

        {/* Members */}
        <div className="scp-section-header">
          <h2 className="scp-section-title">
            <MembersIcon />
            Members ({unit.members.length} Researchers)
          </h2>
        </div>
        {members.length > 0 ? (
          <div className="scp-members">
            {members.map((member) => (
              <UnitMemberCard key={member.id} member={member} />
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-gray-500">Belum ada anggota terdaftar.</p>
        )}
      </div>
    </div>
  );
}
