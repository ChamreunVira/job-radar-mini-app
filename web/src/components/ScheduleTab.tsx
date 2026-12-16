import { describeSchedule } from "../lib/describeSchedule";
import type { Subscription } from "../lib/types";
import { Segmented, Stepper } from "./Controls";
import { Icon } from "./Icon";

const CHECK_INTERVAL_OPTIONS = [
  { value: 15, label: "15 min" },
  { value: 60, label: "1 hour" },
  { value: 180, label: "3 hours" },
];

interface ScheduleTabProps {
  subscription: Subscription;
  onChange: (patch: Partial<Subscription>) => void;
}

export function ScheduleTab({ subscription, onChange }: ScheduleTabProps) {
  return (
    <>
      <Segmented
        label="Delivery mode"
        value={subscription.deliveryMode}
        onChange={(deliveryMode) => onChange({ deliveryMode })}
        options={[{ value: "digest", label: "Morning digest" }, { value: "instant", label: "Instant alerts" }]}
      />

      <div className="panel" style={{ marginTop: 14 }}>
        {subscription.deliveryMode === "digest" ? (
          <div className="row">
            <span className="row-label">Send at<small>Phnom Penh time</small></span>
            <TimeInput label="Digest time" value={subscription.digestTime} onChange={(digestTime) => onChange({ digestTime })} />
          </div>
        ) : (
          <>
            <div className="row">
              <span className="row-label">Check every</span>
              <Segmented label="Check interval" value={subscription.checkEveryMinutes} options={CHECK_INTERVAL_OPTIONS} onChange={(checkEveryMinutes) => onChange({ checkEveryMinutes })} />
            </div>
            <div className="row">
              <span className="row-label">Quiet hours<small>No messages in this window</small></span>
              <span>
                <TimeInput label="Quiet from" value={subscription.quietFrom} onChange={(quietFrom) => onChange({ quietFrom })} />{" "}
                <TimeInput label="Quiet until" value={subscription.quietTo} onChange={(quietTo) => onChange({ quietTo })} />
              </span>
            </div>
            <div className="row">
              <span className="row-label">Daily limit<small>Maximum alerts per day</small></span>
              <Stepper label="daily limit" value={subscription.dailyCap} min={1} max={50} onChange={(dailyCap) => onChange({ dailyCap })} />
            </div>
          </>
        )}
      </div>

      <div className="summary"><Icon name="bell" /><span>{describeSchedule(subscription)}</span></div>
    </>
  );
}

interface TimeInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function TimeInput({ label, value, onChange }: TimeInputProps) {
  return <input className="time-input" type="time" aria-label={label} value={value} onChange={(event) => event.target.value && onChange(event.target.value)} />;
}
