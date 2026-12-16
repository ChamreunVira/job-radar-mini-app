import { useAsyncData } from "../hooks/useAsyncData";
import { api } from "../lib/api";
import { findContactLink } from "../lib/contactLinks";
import { formatTimeAgo } from "../lib/format";
import type { JobDetail } from "../lib/types";
import { StateMessage } from "./Controls";
import { Icon, type IconName } from "./Icon";

interface JobDetailScreenProps {
  jobId: number;
  onBack: () => void;
}

export function JobDetailScreen({ jobId, onBack }: JobDetailScreenProps) {
  const { data: job, error, isLoading, reload } = useAsyncData(() => api.getJob(jobId), [jobId]);

  const toggleSaved = async () => {
    if (!job) return;
    await api.setJobSaved(job.id, !job.isSaved);
    reload();
  };

  return (
    <>
      <header className="header">
        <button className="icon-button" aria-label="Back to jobs" onClick={onBack}><Icon name="back" /></button>
        <h1 style={{ fontSize: 17 }}>Job details</h1>
        <button className="icon-button" aria-pressed={job?.isSaved ?? false} aria-label={job?.isSaved ? "Remove from saved" : "Save job"} disabled={!job} onClick={toggleSaved}>
          <Icon name="bookmark" filled={job?.isSaved} />
        </button>
      </header>
      <main>
        {error && <StateMessage title="Could not load this job">{error}</StateMessage>}
        {!job && isLoading && <StateMessage>Loading…</StateMessage>}
        {job && <JobDetailContent job={job} />}
      </main>
      {job && (
        <div className="action-bar">
          <div>
            <a className="primary-button" href={job.originalUrl} target="_blank" rel="noopener noreferrer">
              <Icon name="external" />View original on {job.source.name}
            </a>
          </div>
        </div>
      )}
    </>
  );
}

function JobDetailContent({ job }: { job: JobDetail }) {
  const { duties, requirements, howToApply, about, other } = job.sections;
  const hasParsedContent = [duties, requirements, howToApply, about, other].some((lines) => lines.length > 0);
  const metaItems: Array<[IconName, string]> = [
    ["pin", job.location ?? "Location not listed"],
    ["clock", `Posted ${formatTimeAgo(job.publishedAt)}`],
  ];

  return (
    <>
      <div className="detail-top">
        <div className="monogram" aria-hidden="true">{(job.company ?? job.title)[0]}</div>
        <div>
          <h2>{job.title}</h2>
          {job.company && <p className="job-company">{job.company}</p>}
          <div className="tags">
            <span className="tag level">{job.level}</span>
            <span className="tag">{job.category}</span>
          </div>
        </div>
      </div>

      <ul className="meta-list">
        {metaItems.map(([iconName, text]) => <li key={text}><Icon name={iconName} />{text}</li>)}
      </ul>

      {other.length > 0 && <TextSection title="Description" lines={other} />}
      {duties.length > 0 && <BulletSection title="Duties and responsibilities" lines={duties} />}
      {requirements.length > 0 && <BulletSection title="Job requirements" lines={requirements} />}
      {howToApply.length > 0 && <HowToApply lines={howToApply} />}
      {about.length > 0 && <TextSection title={`About ${job.company ?? "the company"}`} lines={about} />}

      {!hasParsedContent && (
        <div className="empty" style={{ marginTop: 24 }}>
          <strong>Full details aren’t available</strong>
          We couldn’t read this post. Open the original to see everything.
        </div>
      )}

      <section className="source-panel">
        <div className="source-title"><Icon name="shield" />Collected from {job.source.name}</div>
        <p>
          Last checked {formatTimeAgo(job.source.lastScanAt)}. Details are copied automatically and can be out of date,
          so confirm them on the original post before you apply.
        </p>
      </section>
    </>
  );
}

function BulletSection({ title, lines }: { title: string; lines: string[] }) {
  return (
    <section className="detail-section">
      <h3>{title}</h3>
      <ul className="bullet-list">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </section>
  );
}

function TextSection({ title, lines }: { title: string; lines: string[] }) {
  return (
    <section className="detail-section">
      <h3>{title}</h3>
      {lines.map((line, index) => <p key={index} style={{ margin: "0 0 8px", color: "var(--muted)" }}>{line}</p>)}
    </section>
  );
}

const CONTACT_ICONS = { mail: "mail", phone: "phone", link: "send" } as const;

function HowToApply({ lines }: { lines: string[] }) {
  return (
    <section className="detail-section">
      <h3>How to apply</h3>
      <div className="panel">
        {lines.map((line, index) => {
          const contact = findContactLink(line);
          return contact ? (
            <a key={index} className="contact-link" href={contact.href} target="_blank" rel="noopener noreferrer">
              <Icon name={CONTACT_ICONS[contact.kind]} />{line}
            </a>
          ) : (
            <p key={index} className="contact-link" style={{ margin: 0 }}>{line}</p>
          );
        })}
      </div>
    </section>
  );
}
