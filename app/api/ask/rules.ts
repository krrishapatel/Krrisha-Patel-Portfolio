// The assistant's rules live in the ASK_RULES environment variable, as a JSON list.
function load(): string[] {
  try {
    const list = JSON.parse(process.env.ASK_RULES || '[]');
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

const RULES = load();
const EXPECTED = 83;

// Without the full list the route answers from the written entries instead.
export const rulesReady = RULES.length === EXPECTED;

export function rule(index: number): string {
  return RULES[index] ?? '';
}
