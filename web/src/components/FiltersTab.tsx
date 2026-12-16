import { JOB_CATEGORIES, JOB_LEVELS, LOCATION_OPTIONS, type Subscription } from "../lib/types";
import { ChipGroup, Group, KeywordEditor } from "./Controls";

interface FiltersTabProps {
  subscription: Subscription;
  onChange: (patch: Partial<Subscription>) => void;
}

export function FiltersTab({ subscription, onChange }: FiltersTabProps) {
  return (
    <>
      <Group title="Level" hint="Roles that fit students and new graduates.">
        <ChipGroup options={JOB_LEVELS} selected={subscription.levels} onChange={(levels) => onChange({ levels })} />
      </Group>
      <Group title="Category" hint="What kind of IT work you want.">
        <ChipGroup options={JOB_CATEGORIES} selected={subscription.categories} onChange={(categories) => onChange({ categories })} />
      </Group>
      <Group title="Location" hint="Leave empty to see every location.">
        <ChipGroup options={LOCATION_OPTIONS} selected={subscription.locations} onChange={(locations) => onChange({ locations })} />
      </Group>
      <KeywordEditor title="Must include" hint="Show a job only if it mentions any of these." keywords={subscription.includeKeywords} onChange={(includeKeywords) => onChange({ includeKeywords })} />
      <KeywordEditor title="Never show" hint="Hide a job if it mentions any of these." keywords={subscription.excludeKeywords} onChange={(excludeKeywords) => onChange({ excludeKeywords })} variant="exclude" />
    </>
  );
}
