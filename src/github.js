const API = process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql';

export function client(token) {
  if (!token) throw new Error('A GitHub token is required (set GITHUB_TOKEN, or pass `token` to the action).');

  async function gql(query, variables) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'readme-cards' },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.errors) {
      const msg = json.errors?.map((e) => e.message).join('; ') || `${res.status} ${res.statusText}`;
      throw new Error(`GitHub API: ${msg}`);
    }
    return json.data;
  }

  return {
    async repo(owner, name) {
      const data = await gql(
        `query($owner: String!, $name: String!) {
          repository(owner: $owner, name: $name) {
            name nameWithOwner description isFork isArchived stargazerCount forkCount
            primaryLanguage { name color }
            languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
            releases(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) {
              totalCount
              nodes { tagName name publishedAt isDraft isPrerelease releaseAssets(first: 50) { nodes { downloadCount } } }
            }
          }
        }`,
        { owner, name },
      );
      if (!data.repository) throw new Error(`Repository ${owner}/${name} not found`);
      return data.repository;
    },

    async user(login) {
      const data = await gql(
        `query($login: String!) {
          user(login: $login) {
            login name bio websiteUrl avatarUrl(size: 96)
            followers { totalCount }
            contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } } }
            repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: STARGAZERS, direction: DESC }) {
              totalCount
              nodes { stargazerCount languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } }
            }
          }
        }`,
        { login },
      );
      if (!data.user) throw new Error(`User ${login} not found`);
      return data.user;
    },
  };
}

/** Fetch an image and return it as a data: URI, so the SVG works inside GitHub's image proxy. */
export async function dataUri(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || 'image/png';
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}
