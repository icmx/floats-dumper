const url =
  'https://api.github.com/repos/icmx/floats-dumper/actions/workflows/update.yml/dispatches';

export default {
  async scheduled(_controller, env) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'floats-dumper-trigger',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ ref: 'master' }),
    });

    if (!res.ok) {
      throw new Error(`${res.status} ${await res.text()}`);
    }
  },
} satisfies ExportedHandler<Env>;
