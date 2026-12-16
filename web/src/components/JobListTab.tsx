import { useState } from "react";
import { useAsyncData } from "../hooks/useAsyncData";
import { api } from "../lib/api";
import { formatTimeAgo } from "../lib/format";
import type { JobSummary } from "../lib/types";
import { Segmented, StateMessage } from "./Controls";
import { Icon } from "./Icon";

interface JobListTabProps {
  /** Changes whenever the user edits a filter, so the list reloads. */
  feedVersion: number;
  onOpenJob: (jobId: number) => void;
}

export function JobListTab({ feedVersion, onOpenJob }: JobListTabProps) {
  const [view, setView] = useState<"new" | "saved">("new");
  const { data: jobs, error, isLoading, reload } = useAsyncData(() => api.listJobs(view), [view, feedVersion]);

  const toggleSaved = async (job: JobSummary) => {
    await api.setJobSaved(job.id, !job.isSaved);
    reload();
  };

  return (
    <>
      <Segmented label="Job list" value={view} onChange={setView} options={[{ value: "new", label: "New" }, { value: "saved", label: "Saved" }]} />
      {error && <StateMessage title="Could not load jobs">{error}</StateMessage>}
      {!jobs && isLoading && <StateMessage>Loading jobs…</StateMessage>}
      {jobs && jobs.length === 0 && (
        <StateMessage title={view === "saved" ? "No saved jobs yet" : "No jobs match right now"}>
          {view === "saved" ? "Tap the bookmark on a job to keep it here." : "Widen your filters or turn on more sources."}
        </StateMessage>
      )}
      {jobs && jobs.length > 0 && (
        <ul className="job-list">
          {jobs.map((job) => (
            <JobRow key={job.id} job={job} onOpen={() => onOpenJob(job.id)} onToggleSaved={() => toggleSaved(job)} />
          ))}
        </ul>
      )}
    </>
  );
}

interface JobRowProps {
  job: JobSummary;
  onOpen: () => void;
  onToggleSaved: () => void;
}

function JobRow({ job, onOpen, onToggleSaved }: JobRowProps) {
  const place = [job.company, job.location].filter(Boolean).join(", ");

  return (
    <li className="job">
      <div className="monogram" aria-hidden="true">{(job.company ?? job.title)[0]}</div>
      <div className="job-body" onClick={onOpen}>
        <h3 className="job-title"><button onClick={onOpen}>{job.title}</button></h3>
        {place && <p className="job-company">{place}</p>}
        <div className="tags">
          <span className="tag level">{job.level}</span>
          {job.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}
        </div>
      </div>
      <div className="job-side">
        <span>{formatTimeAgo(job.publishedAt)}</span>
        <div className="job-actions">
          <button aria-pressed={job.isSaved} aria-label={job.isSaved ? "Remove from saved" : "Save job"} onClick={onToggleSaved}>
            <Icon name="bookmark" filled={job.isSaved} />
          </button>
        </div>
      </div>
    </li>
  );
}
