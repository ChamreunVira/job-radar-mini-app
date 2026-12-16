/**
 * A small robots.txt reader. It supports `User-agent`, `Allow` and `Disallow` with simple
 * prefix matching (no `*` or `$` wildcards), which covers what job sites normally publish.
 */

interface Rule {
  allow: boolean;
  pathPrefix: string;
}

interface Group {
  agents: string[];
  rules: Rule[];
}

function parseGroups(robotsTxt: string): Group[] {
  const groups: Group[] = [];
  let currentGroup: Group | null = null;
  let previousLineWasAgent = false;

  for (const rawLine of robotsTxt.split("\n")) {
    const line = rawLine.split("#")[0].trim();
    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) continue;
    const field = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();

    if (field === "user-agent") {
      if (!previousLineWasAgent || !currentGroup) {
        currentGroup = { agents: [], rules: [] };
        groups.push(currentGroup);
      }
      currentGroup.agents.push(value.toLowerCase());
      previousLineWasAgent = true;
    } else {
      if (currentGroup && (field === "allow" || field === "disallow")) {
        currentGroup.rules.push({ allow: field === "allow", pathPrefix: value });
      }
      previousLineWasAgent = false;
    }
  }
  return groups;
}

export function isPathAllowed(robotsTxt: string, path: string, agentName: string): boolean {
  const groups = parseGroups(robotsTxt);
  const specificGroups = groups.filter((group) => group.agents.includes(agentName.toLowerCase()));
  const applicableGroups = specificGroups.length > 0 ? specificGroups : groups.filter((group) => group.agents.includes("*"));

  const matchingRules = applicableGroups
    .flatMap((group) => group.rules)
    .filter((rule) => rule.pathPrefix !== "" && path.startsWith(rule.pathPrefix));
  if (matchingRules.length === 0) return true;

  // The most specific (longest) rule wins. When equally specific, "Allow" wins.
  const winner = matchingRules.reduce((best, rule) =>
    rule.pathPrefix.length > best.pathPrefix.length || (rule.pathPrefix.length === best.pathPrefix.length && rule.allow) ? rule : best,
  );
  return winner.allow;
}
